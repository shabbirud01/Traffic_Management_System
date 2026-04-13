"""
Dual-Feed Video Stream Server.
Serves two MJPEG video streams over HTTP:
  /stream/density    — density monitoring feed (aerial intersection view)
  /stream/violation  — violation detection feed (close-up street view)
Also serves saved violation evidence images.
"""

import cv2
import os
import threading
import time
from flask import Flask, Response, send_from_directory, abort
from flask_cors import CORS


class StreamServer:
    def __init__(self, host="0.0.0.0", port=5002, snapshot_dir="snapshots"):
        self.host = host
        self.port = port
        self.snapshot_dir = os.path.abspath(snapshot_dir)

        # Separate frames for each feed
        self.frames = {"density": None, "violation": None}
        self.locks = {"density": threading.Lock(), "violation": threading.Lock()}

        self.app = Flask(__name__)
        CORS(self.app)
        self._setup_routes()

    def _setup_routes(self):

        # ── Dual video streams ──────────────────────────────
        @self.app.route("/stream/density")
        def density_feed():
            return Response(
                self._generate_frames("density"),
                mimetype="multipart/x-mixed-replace; boundary=frame"
            )

        @self.app.route("/stream/violation")
        def violation_feed():
            return Response(
                self._generate_frames("violation"),
                mimetype="multipart/x-mixed-replace; boundary=frame"
            )

        # Legacy single-stream endpoint (serves density by default)
        @self.app.route("/stream")
        def legacy_feed():
            return Response(
                self._generate_frames("density"),
                mimetype="multipart/x-mixed-replace; boundary=frame"
            )

        # ── Snapshots ──────────────────────────────────────
        @self.app.route("/snapshot/<feed>")
        def snapshot(feed):
            if feed not in self.frames:
                abort(404)
            with self.locks[feed]:
                if self.frames[feed] is None:
                    return "", 204
                _, buf = cv2.imencode(".jpg", self.frames[feed],
                                      [cv2.IMWRITE_JPEG_QUALITY, 85])
                return Response(buf.tobytes(), mimetype="image/jpeg")

        # ── Evidence images ────────────────────────────────
        @self.app.route("/evidence/<filename>")
        def serve_evidence(filename):
            if ".." in filename or "/" in filename or "\\" in filename:
                abort(400)
            if not filename.lower().endswith((".jpg", ".jpeg", ".png")):
                abort(400)
            if not os.path.isfile(os.path.join(self.snapshot_dir, filename)):
                abort(404)
            return send_from_directory(self.snapshot_dir, filename,
                                      mimetype="image/jpeg")

        @self.app.route("/evidence")
        def list_evidence():
            if not os.path.isdir(self.snapshot_dir):
                return {"images": []}
            files = [f for f in os.listdir(self.snapshot_dir)
                     if f.lower().endswith((".jpg", ".jpeg", ".png"))]
            files.sort(reverse=True)
            return {"images": files[:100]}

        # ── Health ─────────────────────────────────────────
        @self.app.route("/health")
        def health():
            return {
                "status": "streaming",
                "feeds": {
                    "density": self.frames["density"] is not None,
                    "violation": self.frames["violation"] is not None,
                },
            }

    def _generate_frames(self, feed):
        while True:
            with self.locks[feed]:
                if self.frames[feed] is None:
                    time.sleep(0.05)
                    continue
                _, buf = cv2.imencode(".jpg", self.frames[feed],
                                      [cv2.IMWRITE_JPEG_QUALITY, 70])
                data = buf.tobytes()

            yield (
                b"--frame\r\n"
                b"Content-Type: image/jpeg\r\n\r\n"
                + data + b"\r\n"
            )
            time.sleep(0.033)  # ~30 FPS cap

    def update_frame(self, feed, frame):
        if feed not in self.locks:
            return
        with self.locks[feed]:
            self.frames[feed] = frame.copy()

    def start(self):
        thread = threading.Thread(
            target=self.app.run,
            kwargs={
                "host": self.host,
                "port": self.port,
                "debug": False,
                "use_reloader": False,
                "threaded": True,
            },
            daemon=True,
        )
        thread.start()
        print(f"[INFO] Stream server at http://{self.host}:{self.port}")
        print(f"[INFO]   Density:   /stream/density")
        print(f"[INFO]   Violation: /stream/violation")
        return thread
