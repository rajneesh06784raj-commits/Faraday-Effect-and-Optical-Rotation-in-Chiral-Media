"""
Local Python Web Server & Physics API Launcher for:
Faraday-Effect-and-Optical-Rotation-in-chiral-Media

Usage:
    python server.py
    python server.py --port 8000 --no-browser
"""

from __future__ import annotations

import argparse
import json
import sys
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "python"))

from physics_engine import CHIRAL_MEDIA, FARADAY_MEDIA, simulate_polarimetry  # noqa: E402


class VirtualLabHandler(SimpleHTTPRequestHandler):
    """Serves static Virtual Lab files plus JSON physics endpoints."""

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/api/constants":
            self._send_json(
                200,
                {
                    "chiral_media": CHIRAL_MEDIA,
                    "faraday_media": FARADAY_MEDIA,
                },
            )
            return
        super().do_GET()

    def do_POST(self) -> None:  # noqa: N802
        if self.path == "/api/simulate":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
                params = json.loads(raw)
                res = simulate_polarimetry(
                    mode=params.get("mode", "chiral"),
                    chiral_key=params.get("chiral_key", "sucrose"),
                    faraday_key=params.get("faraday_key", "sf57"),
                    wavelength_nm=float(params.get("wavelength_nm", 589.0)),
                    concentration_g_ml=float(params.get("concentration_g_ml", 0.25)),
                    b_field_tesla=float(params.get("b_field_tesla", 0.50)),
                    length_cm=float(params.get("length_cm", 15.0)),
                    analyzer_deg=float(params.get("analyzer_deg", 0.0)),
                    double_pass=bool(params.get("double_pass", False)),
                )
                self._send_json(200, res.to_dict())
            except Exception as exc:
                self._send_json(400, {"error": str(exc)})
            return
        self._send_json(404, {"error": "Endpoint not found"})


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Virtual Lab Local Server")
    parser.add_argument("--host", default="127.0.0.1", help="Host interface (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port number (default: 8000)")
    parser.add_argument("--no-browser", action="store_true", help="Do not open browser automatically")
    args = parser.parse_args()

    handler = partial(VirtualLabHandler, directory=str(ROOT))
    server = ThreadingHTTPServer((args.host, args.port), handler)
    url = f"http://{args.host}:{args.port}/"
    print(f"Serving Virtual Lab at {url}")
    print("Press Ctrl+C to stop.")

    if not args.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    main()
