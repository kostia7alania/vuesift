from pathlib import Path
import base64
import importlib.util
import json
import socket
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("vuesift_dev", ROOT / "scripts/dev.py")
dev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dev)


class DevTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "dev").mkdir()
        (self.root / "dev/reload.js").write_bytes((ROOT / "dev/reload.js").read_bytes())
        (self.root / "popup.js").write_text("console.log('first');")
        self.manifest = {"manifest_version": 3, "name": "Fixture", "version": "1.0", "minimum_chrome_version": "106", "permissions": ["activeTab", "scripting"]}
        (self.root / "manifest.json").write_text(json.dumps(self.manifest))
        self.builder = dev.Builder(self.root)

    def test_build_is_separate_and_noop_digest(self):
        self.assertTrue(self.builder.update())
        first = self.builder.revision
        generated = json.loads((self.builder.output / "manifest.json").read_text())
        self.assertEqual(json.loads((self.root / "manifest.json").read_text()), self.manifest)
        self.assertEqual(generated["background"], {"service_worker": "dev/reload.js"})
        self.assertEqual(generated["minimum_chrome_version"], "116")
        self.assertIn("alarms", generated["permissions"])
        self.assertIn("[DEV]", generated["name"])
        self.assertFalse(self.builder.update())
        (self.root / "popup.js").write_text("console.log('next');")
        self.assertTrue(self.builder.update())
        self.assertNotEqual(first, self.builder.revision)
        worker = (self.builder.output / "dev/reload.js").read_text()
        self.assertIn(self.builder.revision, worker)
        self.assertNotIn("__VUESIFT_", worker)
        self.assertNotIn("tabs.reload", worker)
        self.assertNotIn("location.reload", worker)

    def test_invalid_manifest_preserves_previous_build(self):
        self.builder.update()
        old = (self.builder.output / "manifest.json").read_bytes()
        (self.root / "manifest.json").write_text("{")
        with self.assertRaises(ValueError):
            self.builder.update()
        self.assertEqual((self.builder.output / "manifest.json").read_bytes(), old)

    def test_production_zip_has_no_dev_worker_or_permissions(self):
        self.builder.update()
        (self.root / "scripts").mkdir()
        shutil.copyfile(ROOT / "scripts/package.py", self.root / "scripts/package.py")
        (self.root / "README.md").write_text("Fixture")
        (self.root / "VALIDATION.md").write_text("Fixture validation")
        subprocess.run([sys.executable, "scripts/package.py"], cwd=self.root, check=True, capture_output=True)
        with zipfile.ZipFile(self.root / "dist/vuesift-1.0.zip") as archive:
            manifest = json.loads(archive.read("manifest.json"))
            self.assertNotIn("background", manifest)
            self.assertNotIn("alarms", manifest["permissions"])
            self.assertNotIn("host_permissions", manifest)
            self.assertFalse(any(name.startswith("dev/") for name in archive.namelist()))

    def test_websocket_revision_and_rejected_website_origin(self):
        self.builder.port = 0
        server = dev.ReloadServer(self.builder)
        self.builder.port = server.server_port
        self.builder.update()
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        self.addCleanup(server.stopping.set)
        with socket.create_connection(server.server_address, timeout=2) as client:
            client.sendall(b"GET /vuesift HTTP/1.1\r\nHost: localhost\r\nOrigin: https://example.test\r\n\r\n")
            self.assertIn(b"403", client.recv(1024))
        with socket.create_connection(server.server_address, timeout=3) as client:
            key = base64.b64encode(b"1234567890abcdef").decode()
            request = f"GET /vuesift HTTP/1.1\r\nHost: localhost\r\nOrigin: chrome-extension://{'a'*32}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: {key}\r\n\r\n"
            client.sendall(request.encode())
            stream = client.makefile("rb")
            self.assertIn(b"101", stream.readline())
            while stream.readline() != b"\r\n":
                pass
            def read_revision():
                self.assertEqual(stream.read(1), b"\x81")
                length = stream.read(1)[0]
                self.assertLess(length, 126)
                return json.loads(stream.read(length))["revision"]
            self.assertEqual(read_revision(), self.builder.revision)
            (self.root / "popup.js").write_text("console.log('second');")
            self.builder.update()
            self.assertEqual(read_revision(), self.builder.revision)
            stream.close()


if __name__ == "__main__":
    unittest.main()
