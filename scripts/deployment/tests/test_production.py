"""Pruebas del flujo de producción sin acceso al daemon."""
from pathlib import Path
import subprocess
import unittest


class Production(unittest.TestCase):
    def shell(self, script):
        return subprocess.run(["bash", "-c", "set -euo pipefail\nsource scripts/deployment/production.sh\n" + script],
                              cwd=Path(__file__).resolve().parents[3], capture_output=True, text=True)

    def test_missing_image(self):
        result = self.shell("""
            fake_docker() {
                case $1 in
                    image) return 1 ;;
                    info) return 0 ;;
                    pull) echo descargada ;;
                    run) echo 'unrecognized directive Caddyfile:43'; return 1 ;;
                esac
            }
            DOCKER=(fake_docker)
            caddy_env=()
            caddy_image=caddy
            validate_caddy config
            validate_caddy init
            echo base-iniciada
        """)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Pendiente", result.stdout)
        self.assertIn("descargada", result.stdout)
        self.assertIn("línea 43", result.stdout)
        self.assertNotIn("base-iniciada", result.stdout)
        self.assertNotIn("Caddyfile validado", result.stdout)

    def test_unhealthy(self):
        result = self.shell("""
            fake_compose() {
                case $1 in
                    up) echo 'unhealthy'; return 1 ;;
                    ps) echo '{"State":"running","Health":"unhealthy","ExitCode":0}' ;;
                    logs) echo 'permission denied token=never-print' ;;
                esac
            }
            COMPOSE=(fake_compose)
            ACTION=init
            wait_service caddy --no-deps
        """)
        self.assertNotEqual(result.returncode, 0)
        for message in ("caddy estado: running", "salud: unhealthy", "permisos", "prod up"):
            self.assertIn(message, result.stdout)
        self.assertNotIn("never-print", result.stdout + result.stderr)
