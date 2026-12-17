#!/usr/bin/env python3
"""Build/watch a separate unpacked extension and notify its dev-only worker."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import argparse
import base64
import hashlib
import json
import os
import re
import struct
import threading
import time

ROOT = Path(__file__).resolve().parents[1]


def runtime_files(root):
    paths = {root / "manifest.json", root / "dev/reload.js"}
    for pattern in ("*.js", "*.html", "*.css"):
        paths.update(root.glob(pattern))
    for directory in ("icons", "_locales"):
        paths.update(path for path in (root / directory).rglob("*") if path.is_file())
    for path in paths:
        if path.is_symlink() or not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
            raise ValueError(f"Unsafe runtime file: {path.name}")
    return sorted(paths)


def snapshot(root, port):
    files = {path.relative_to(root).as_posix(): path.read_bytes() for path in runtime_files(root)}
    digest = hashlib.sha256(str(port).encode())
    for name, content in files.items():
        digest.update(name.encode() + b"\0" + content + b"\0")
    return files, digest.hexdigest()


class Builder:
    def __init__(self, root=ROOT, port=8765):
        self.root = Path(root).resolve()
        self.output = self.root / "dist/dev"
        self.port = port
        self.revision = ""
        self.lock = threading.Lock()

    def update(self):
        files, revision = snapshot(self.root, self.port)
        if revision == self.revision:
            return False
        manifest = json.loads(files["manifest.json"])
        if manifest.get("manifest_version") != 3:
            raise ValueError("Development mode requires Manifest V3")
        manifest["minimum_chrome_version"] = str(max(116, int(manifest.get("minimum_chrome_version", "116"))))
        manifest["background"] = {"service_worker": "dev/reload.js"}
        manifest["permissions"] = list(dict.fromkeys(manifest.get("permissions", []) + ["alarms"]))
        manifest["host_permissions"] = list(dict.fromkeys(manifest.get("host_permissions", []) + [f"http://127.0.0.1:{self.port}/*"]))
        manifest["version_name"] = manifest["version"] + " dev"
        if not manifest.get("default_locale"):
            manifest["name"] += " [DEV]"
        for name in list(files):
            if name.startswith("_locales/") and name.endswith("/messages.json"):
                messages = json.loads(files[name])
                if "appName" in messages:
                    messages["appName"]["message"] += " [DEV]"
                files[name] = (json.dumps(messages, ensure_ascii=False, indent=2) + "\n").encode()
        files["dev/reload.js"] = files["dev/reload.js"].replace(b"__VUESIFT_REVISION__", revision.encode()).replace(b"__VUESIFT_PORT__", str(self.port).encode())
        files["manifest.json"] = (json.dumps(manifest, indent=2) + "\n").encode()
        if self.output.is_symlink() or not self.output.resolve().is_relative_to(self.root):
            raise ValueError("Unsafe development output directory")
        self.output.mkdir(parents=True, exist_ok=True)
        # Publish the manifest last and notify only after every file is replaced.
        for name in sorted(files, key=lambda name: name == "manifest.json"):
            target = self.output / name
            target.parent.mkdir(parents=True, exist_ok=True)
            temporary = target.with_name(target.name + ".vuesift-next")
            temporary.write_bytes(files[name])
            os.replace(temporary, target)
        for path in self.output.rglob("*"):
            if path.is_file() and path.relative_to(self.output).as_posix() not in files:
                path.unlink()
        with self.lock:
            self.revision = revision
        return True


def websocket_frame(payload):
    data = payload.encode()
    if len(data) < 126:
        return b"\x81" + bytes([len(data)]) + data
    return b"\x81\x7e" + struct.pack("!H", len(data)) + data


class ReloadHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        if self.path != "/vuesift":
            self.send_error(404)
            return
        if not re.fullmatch(r"chrome-extension://[a-p]{32}", self.headers.get("Origin", "")):
            self.send_error(403)
            return
        key = self.headers.get("Sec-WebSocket-Key", "")
        try:
            valid_key = len(base64.b64decode(key, validate=True)) == 16
        except ValueError:
            valid_key = False
        if (self.headers.get("Upgrade", "").lower() != "websocket" or
                "upgrade" not in self.headers.get("Connection", "").lower() or
                self.headers.get("Sec-WebSocket-Version") != "13" or not valid_key):
            self.send_error(400)
            return
        accept = base64.b64encode(hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
        self.send_response(101)
        self.send_header("Upgrade", "websocket")
        self.send_header("Connection", "Upgrade")
        self.send_header("Sec-WebSocket-Accept", accept)
        self.end_headers()
        self.close_connection = True
        self.connection.settimeout(2)
        try:
            last = None
            sent_at = 0
            while not self.server.stopping.is_set():
                with self.server.builder.lock:
                    revision = self.server.builder.revision
                # Data messages keep Chrome 116+ service workers active.
                if revision != last or time.monotonic() - sent_at >= 10:
                    self.connection.sendall(websocket_frame(json.dumps({"revision": revision})))
                    last, sent_at = revision, time.monotonic()
                self.server.stopping.wait(.2)
        except (OSError, TimeoutError):
            pass

    def log_message(self, *_args):
        pass


class ReloadServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, builder):
        self.builder = builder
        self.stopping = threading.Event()
        super().__init__(("127.0.0.1", builder.port), ReloadHandler)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--once", action="store_true", help="Build dist/dev without starting the watcher")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("port must be between 1 and 65535")
    builder = Builder(port=args.port)
    try:
        server = None if args.once else ReloadServer(builder)
        builder.update()
    except (OSError, ValueError) as error:
        parser.exit(1, f"VueSift dev: {error}\n")
    print(f"Load unpacked: {builder.output}", flush=True)
    if args.once:
        return
    print(f"Watching runtime sources; reload channel ws://127.0.0.1:{args.port}/vuesift", flush=True)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        while True:
            time.sleep(.4)
            try:
                if builder.update():
                    print(f"Updated {builder.revision[:12]}; extension reload notified", flush=True)
            except (OSError, ValueError) as error:
                print(f"Build unchanged: {error}", flush=True)
    except KeyboardInterrupt:
        print("\nVueSift dev stopped.", flush=True)
    finally:
        server.stopping.set()
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
