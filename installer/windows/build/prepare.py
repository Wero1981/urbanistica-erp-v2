"""Preparar el árbol del instalador desde una lista cerrada, sin archivos locales del ERP."""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile

WINDOWS = Path(__file__).resolve().parents[1]
ROOT = WINDOWS.parents[1]
LOCK = json.loads((WINDOWS / "build/dependencies.json").read_text())


def dependencies(cache):
    cache.mkdir(exist_ok=True, parents=True)
    subprocess.run([
        sys.executable, "-m", "pip", "download", "--only-binary=:all:", "--platform", "win_amd64",
        "--python-version", "3.12", "--abi", "cp312", "--implementation", "cp",
        "--dest", str(cache), "-r", str(ROOT / "backend/requirements-windows.txt"),
    ], check=True)
    if {p.name for p in cache.glob("*.whl")} != {n for n in LOCK if n.endswith(".whl")}:
        raise RuntimeError("Los wheels no coinciden con el inventario aprobado.")
    for name, record in LOCK.items():
        path = cache / name
        if not path.exists():
            print(f"Descargando {name}", flush=True)
            urls = [record["url"]]
            if name.startswith("mariadb-"):
                urls.extend([f"https://mirror.mariadb.org/mariadb-10.11.18/winx64-packages/{name}",
                             f"https://downloads.mariadb.org/rest-api/mariadb/10.11.18/{name}"])
            for url in urls:
                download = subprocess.run(["curl", "-fsSL", "--proto", "=https", "--max-time", "240",
                                           "--retry", "2", "--output", str(path), url])
                if not download.returncode:
                    break
            download.check_returncode()
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != record["sha256"]:
                raise RuntimeError(f"Integridad incorrecta: {name}")


def prepare(cache, target):
    dependencies(cache)
    target.mkdir(parents=True)
    runtime = target / "Python"
    for name in LOCK:
        source = cache / name
        if name.endswith(".exe"):
            shutil.copy2(source, target)
            continue
        with ZipFile(source) as archive:
            if name.startswith("mariadb-"):
                archive.extractall(target)
                (target / source.stem).rename(target / "MariaDB")
            elif name.startswith("caddy_"):
                archive.extractall(target / "Caddy")
            elif name.startswith("openssl-"):
                for file in archive.namelist():
                    if file == "LICENSE.txt" or file.startswith("x64/bin/") and file.endswith((".exe", ".dll")):
                        archive.extract(file, target / "OpenSSL")
            else:
                archive.extractall(runtime / "packages" if name.endswith(".whl") else runtime)
    (runtime / "python312._pth").write_text("python312.zip\n.\npackages\n../backend\n", encoding="ascii")
    files = subprocess.check_output(["git", "ls-files", "-z", "backend/apps", "backend/config",
                                     "backend/manage.py", "installer/windows/config",
                                     "installer/windows/scripts"], cwd=ROOT).decode().split("\0")
    for file in filter(None, files):
        if not file.endswith((".py", "CPdescarga.txt", ".template", ".ps1")):
            continue
        dest = target / file.removeprefix("installer/windows/")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / file, dest)
    shutil.copytree(ROOT / "frontend/dist", target / "Web", ignore=shutil.ignore_patterns("*.map"))
    for file in ("Web/index.html", "Web/manifest.webmanifest", "Caddy/caddy.exe", "Python/python.exe",
                 "MariaDB/bin/mariadb-install-db.exe", "backend/apps/locations/management/commands/CPdescarga.txt",
                 "backend/manage.py", "OpenSSL/x64/bin/openssl.exe", "scripts/Install.ps1"):
        if not (target / file).is_file():
            raise RuntimeError(f"Falta {file}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cache", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    prepare(args.cache, args.target)
