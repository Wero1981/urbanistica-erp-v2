import socket
import subprocess
import sys
import unittest
from pathlib import Path

deployment = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(deployment))
from validate import validate_sites


class Sites(unittest.TestCase):
    def configure(self, hosts, separator=","):
        self.env = {"ERP_REDIRECT": "false"}
        self.caddy = {"environment": self.env, "ports": []}
        origins = []
        for scheme, port in (("http", "8083"), ("https", "8444")):
            sites = [f"{scheme}://{host}:{port}" for host in hosts]
            self.env[f"ERP_{scheme.upper()}_SITES"] = separator.join(sites)
            self.env[f"ERP_{scheme.upper()}_PORT"] = port
            self.caddy["ports"].append({"target": int(port), "published": port})
            origins.extend(sites)
        self.backend = {
            "DJANGO_HTTPS_REQUIRED": "false",
            "DJANGO_ALLOWED_HOSTS": ",".join(dict.fromkeys(hosts + [socket.gethostbyname("localhost")])),
            "DJANGO_CSRF_TRUSTED_ORIGINS": ",".join(origins),
            "ERP_PUBLIC_URL": origins[-1],
        }

    def setUp(self):
        self.configure(["localhost"])

    def test_localhost(self):
        validate_sites(self.caddy, self.backend)
        self.assertEqual(self.env["ERP_DEFAULT_SNI"], "localhost")
        self.assertEqual(self.env["ERP_HTTP_SITES"], "http://localhost:8083")

    def test_multiple(self):
        for separator in [",", ", ", "  ,   "]:
            self.configure(["localhost", socket.gethostbyname("localhost"), "erp.test"], separator)
            original = self.backend.copy()
            validate_sites(self.caddy, self.backend)
            self.assertEqual(self.env["ERP_DEFAULT_SNI"], socket.gethostbyname("localhost"))
            self.assertEqual(self.backend, original)
            for scheme in ["HTTP", "HTTPS"]:
                self.assertEqual(self.env[f"ERP_{scheme}_SITES"].count(", "), 2)

    def test_invalid_sites(self):
        valid = self.env["ERP_HTTP_SITES"]
        for value in ("", valid + ",", "," + valid, valid + ",," + valid, valid + "," + valid.upper(),
                      valid + ";http://erp.test:8083", valid + "/", "https://localhost:8083",
                      "http://localhost:8444", "http://localhost:0", "http://localhost:65536",
                      "http://user@localhost:8083", "http://localhost:8083\n{"):
            with self.subTest(value=value), self.assertRaises(SystemExit):
                self.env["ERP_HTTP_SITES"] = value
                validate_sites(self.caddy, self.backend)

    def test_default_certificate_ambiguity(self):
        self.configure(["localhost", socket.gethostbyname("localhost"), "[::1]"])
        with self.assertRaisesRegex(SystemExit, "SNI"):
            validate_sites(self.caddy, self.backend)

    def test_redirect(self):
        self.env["ERP_REDIRECT"] = self.backend["DJANGO_HTTPS_REQUIRED"] = "true"
        self.backend["DJANGO_CSRF_TRUSTED_ORIGINS"] = self.env["ERP_HTTPS_SITES"]
        validate_sites(self.caddy, self.backend)

    def test_invalid_hosts(self):
        for host in ("999.1.2.3", "123", "a..b", "-host", "a-", "*", "a_b", "x" * 64, "[::]"):
            self.configure(["localhost", host])
            with self.subTest(host=host), self.assertRaises(SystemExit):
                validate_sites(self.caddy, self.backend)

    def test_mismatches(self):
        for field, value in (("ERP_PUBLIC_URL", "https://other.test:8444"),
                             ("DJANGO_CSRF_TRUSTED_ORIGINS", "https://localhost:8444"),
                             ("DJANGO_ALLOWED_HOSTS", "localhost")):
            self.setUp()
            self.backend[field] = value
            with self.subTest(field=field), self.assertRaises(SystemExit):
                validate_sites(self.caddy, self.backend)
        self.setUp()
        self.caddy["ports"][0]["published"] = "1234"
        with self.assertRaises(SystemExit):
            validate_sites(self.caddy, self.backend)

    def test_port_range(self):
        for port in ("0", "65536", "9090", "8444", "abc"):
            self.env["ERP_HTTP_PORT"] = port
            with self.assertRaisesRegex(SystemExit, "puerto"):
                validate_sites(self.caddy, self.backend)

    def test_safe_diagnostics(self):
        output = subprocess.check_output([sys.executable, deployment / "diagnostics.py"],
            input="permission denied token=private-value\nunhealthy Authorization: Bearer hidden\n",
            text=True)
        self.assertIn("permisos", output)
        self.assertIn("salud", output)
        self.assertNotIn("private-value", output)
        self.assertNotIn("hidden", output)
