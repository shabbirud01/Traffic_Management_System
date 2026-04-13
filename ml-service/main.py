"""
Dual-Video ML Processing Service.
Processes TWO video feeds simultaneously:

  Feed 1 — DENSITY MONITOR (aerial/overhead 4-road intersection):
    - Detects and counts vehicles (car, bike, bus, truck)
    - Classifies traffic density (Low / Medium / High)
    - Suggests adaptive green-light timing per road
    - Streams annotated video to dashboard

  Feed 2 — VIOLATION & CHALLAN (close-up street view):
    - Detects traffic violations (wrong lane, illegal turn, overspeeding)
    - Captures vehicle image + reads number plate (EasyOCR)
    - Generates challan (fine ticket) and sends to backend
    - Streams annotated video to dashboard
"""

import cv2
import time
import threading
import requests
import os
from dotenv import load_dotenv

from detector import VehicleDetector
from density_classifier import DensityClassifier
from tracker import VehicleTracker
from violation_detector import ViolationDetector
from redlight_detector import RedLightDetector
from stream_server import StreamServer

load_dotenv()

# ── Configuration ──────────────────────────────────────────────
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:5000/api")
JUNCTION_ID = os.getenv("JUNCTION_ID", "")
SEND_INTERVAL = int(os.getenv("SEND_INTERVAL", "10"))
CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.5"))
SPEED_LIMIT = int(os.getenv("SPEED_LIMIT", "60"))
PIXELS_PER_METER = float(os.getenv("PIXELS_PER_METER", "15"))
STREAM_PORT = int(os.getenv("STREAM_PORT", "5002"))
ENABLE_DISPLAY = os.getenv("ENABLE_DISPLAY", "true").lower() == "true"
FRAME_SKIP = int(os.getenv("FRAME_SKIP", "1"))

# Two video sources
DENSITY_VIDEO = os.getenv("DENSITY_VIDEO", "density_video.mp4")
VIOLATION_VIDEO = os.getenv("VIOLATION_VIDEO", "violation_video.mp4")

# ── API helpers ────────────────────────────────────────────────

def _to_evidence_url(file_path):
    if not file_path:
        return None
    return f"http://localhost:{STREAM_PORT}/evidence/{os.path.basename(file_path)}"


def send_traffic_data(counts, density, green_time):
    payload = {
        "junction_id": JUNCTION_ID,
        "cars": counts["car"],
        "bikes": counts["bike"],
        "buses": counts["bus"],
        "trucks": counts["truck"],
        "total": counts["total"],
        "density": density,
        "green_time": green_time,
    }
    try:
        r = requests.post(f"{BACKEND_URL}/traffic", json=payload, timeout=5)
        if r.status_code == 201:
            print(f"[DENSITY] Sent: {density} density, {counts['total']} vehicles")
        else:
            print(f"[DENSITY][ERR] {r.status_code}")
    except requests.RequestException as e:
        print(f"[DENSITY][ERR] {e}")


def send_violation(violation):
    """Send violation to backend AND auto-create a challan (fine ticket)."""
    image_url = _to_evidence_url(violation.get("snapshot_path"))
    vehicle_image_url = _to_evidence_url(violation.get("vehicle_image_path"))

    # 1. Send violation record
    v_payload = {
        "junction_id": JUNCTION_ID,
        "vehicle_type": violation["vehicle_type"],
        "violation_type": violation["violation_type"],
        "number_plate": violation.get("number_plate"),
        "speed_kmh": violation.get("speed_kmh"),
        "image_url": image_url,
        "vehicle_image_url": vehicle_image_url,
    }
    violation_id = None
    try:
        r = requests.post(f"{BACKEND_URL}/violations", json=v_payload, timeout=5)
        if r.status_code == 201:
            data = r.json()
            violation_id = data.get("id")
            plate = violation.get("number_plate") or "unknown"
            print(f"[VIOLATION] Sent: {violation['violation_type']} | Plate: {plate}")
        else:
            print(f"[VIOLATION][ERR] {r.status_code}")
    except requests.RequestException as e:
        print(f"[VIOLATION][ERR] {e}")

    # 2. Auto-create challan (fine ticket)
    c_payload = {
        "junction_id": JUNCTION_ID,
        "violation_id": violation_id,
        "vehicle_type": violation["vehicle_type"],
        "violation_type": violation["violation_type"],
        "number_plate": violation.get("number_plate"),
        "vehicle_image_url": vehicle_image_url,
        "snapshot_url": image_url,
    }
    try:
        r = requests.post(f"{BACKEND_URL}/challans", json=c_payload, timeout=5)
        if r.status_code == 201:
            fine = r.json().get("fine_amount", 0)
            print(f"[CHALLAN] Issued: Rs {fine} | {violation['violation_type']}")
        else:
            print(f"[CHALLAN][ERR] {r.status_code}")
    except requests.RequestException as e:
        print(f"[CHALLAN][ERR] {e}")


# ── Video opener ───────────────────────────────────────────────

def open_video(source_path, label):
    source = source_path
    if source_path.isdigit():
        source = int(source_path)
    cap = cv2.VideoCapture(source)
    if not cap.isOpened():
        print(f"[{label}][ERR] Cannot open: {source_path}")
        return None
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    print(f"[{label}] Opened: {w}x{h} @ {fps:.0f} FPS")
    return cap


# ── Per-road vehicle counting ──────────────────────────────────

def count_per_road(detections, w, h):
    """Count vehicles in each road quadrant (North/South/East/West)."""
    cx, cy = w // 2, h // 2
    roads = {"North": 0, "South": 0, "East": 0, "West": 0}
    for det in detections:
        x1, y1, x2, y2 = det["bbox"]
        vx = (x1 + x2) // 2
        vy = (y1 + y2) // 2
        # Determine which road quadrant the vehicle is in
        if vy < cy and abs(vx - cx) < abs(vy - cy):
            roads["North"] += 1
        elif vy > cy and abs(vx - cx) < abs(vy - cy):
            roads["South"] += 1
        elif vx < cx:
            roads["West"] += 1
        else:
            roads["East"] += 1
    return roads


class SignalController:
    """
    Timer-based traffic signal controller.
    Once a road gets GREEN, it stays GREEN for the full assigned duration.
    After timer expires, the next busiest road gets GREEN.
    """

    def __init__(self):
        self.current_green = None       # road name that is currently GREEN
        self.green_duration = 0          # total green time assigned (seconds)
        self.green_start = 0.0           # time.time() when green started
        self.cycle_order = []            # ordered list of roads for this cycle

    def update(self, road_counts):
        """
        Call every frame with current road counts.
        Returns list of (road, count, signal, remaining_seconds).
        """
        now = time.time()

        # Calculate green time for each road based on vehicle count
        def calc_green(count):
            if count > 8:
                return 60
            elif count > 4:
                return 40
            elif count > 0:
                return 20
            return 0

        # If no current green, or timer expired → pick next road
        if self.current_green is None or (now - self.green_start) >= self.green_duration:
            self._pick_next_green(road_counts, calc_green, now)

        # Build result with remaining time
        elapsed = now - self.green_start
        remaining = max(0, self.green_duration - elapsed)

        result = []
        for road, count in road_counts.items():
            if road == self.current_green:
                result.append((road, count, "GREEN", int(remaining)))
            else:
                result.append((road, count, "RED", 0))
        return result

    def _pick_next_green(self, road_counts, calc_green, now):
        """Pick the next road that should get GREEN."""
        # Sort by vehicle count (busiest first), skip roads with 0 vehicles
        candidates = sorted(
            [(r, c) for r, c in road_counts.items() if c > 0],
            key=lambda x: x[1],
            reverse=True
        )

        if not candidates:
            # No vehicles anywhere — give green to first road by default
            self.current_green = "North"
            self.green_duration = 20
            self.green_start = now
            return

        # Pick the busiest road that is NOT the one that just finished
        # (so we cycle through roads, not keep giving green to the same one)
        next_road = None
        for road, count in candidates:
            if road != self.current_green:
                next_road = road
                break

        # If all candidates are the same road, just give it green again
        if next_road is None:
            next_road = candidates[0][0]

        self.current_green = next_road
        self.green_duration = calc_green(road_counts[next_road])
        self.green_start = now
        print(f"[SIGNAL] GREEN -> {next_road} ({self.green_duration}s) | "
              f"Vehicles: N={road_counts['North']} S={road_counts['South']} "
              f"E={road_counts['East']} W={road_counts['West']}")


def draw_road_labels(frame, road_counts, signal_state, w, h):
    """Draw per-road density labels with GREEN/RED signals and countdown timer."""
    cx, cy = w // 2, h // 2
    scale = max(w, h) / 1080

    positions = {
        "North": (cx - int(80*scale), int(50*scale)),
        "South": (cx - int(80*scale), h - int(60*scale)),
        "West":  (int(15*scale), cy + int(5*scale)),
        "East":  (w - int(200*scale), cy + int(5*scale)),
    }

    # Build a lookup from signal_state list
    signal_map = {}
    for road, count, signal, remaining in signal_state:
        signal_map[road] = (signal, remaining)

    for road, count in road_counts.items():
        tx, ty = positions[road]
        signal, remaining = signal_map.get(road, ("RED", 0))
        is_green = signal == "GREEN"

        # Big colored badge
        bg_color = (0, 180, 0) if is_green else (0, 0, 200)
        pill_w = int(180 * scale)
        pill_h = int(40 * scale)
        cv2.rectangle(frame, (tx - 5, ty - pill_h + 5), (tx + pill_w, ty + 10), bg_color, -1)
        cv2.rectangle(frame, (tx - 5, ty - pill_h + 5), (tx + pill_w, ty + 10), (255, 255, 255), 2)

        # Road name + count
        font_size = 0.6 * scale
        cv2.putText(frame, f"{road}: {count} vehicles", (tx + 3, ty - int(10*scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, font_size * 0.7, (255, 255, 255), 2)

        if is_green:
            # Show GREEN with countdown
            cv2.putText(frame, f"GREEN {remaining}s", (tx + 3, ty + 5),
                        cv2.FONT_HERSHEY_SIMPLEX, font_size * 0.6, (0, 255, 255), 2)
        else:
            cv2.putText(frame, "RED", (tx + 3, ty + 5),
                        cv2.FONT_HERSHEY_SIMPLEX, font_size * 0.6, (200, 200, 200), 2)

    # Draw intersection center crosshair
    r = int(30 * scale)
    cv2.circle(frame, (cx, cy), r, (0, 255, 255), 2)
    cv2.line(frame, (cx - r, cy), (cx + r, cy), (0, 255, 255), 1)
    cv2.line(frame, (cx, cy - r), (cx, cy + r), (0, 255, 255), 1)

    return frame


# ── Pipeline 1: Density Monitor ───────────────────────────────

def run_density_pipeline(stream_server, detector, classifier):
    cap = open_video(DENSITY_VIDEO, "DENSITY")
    if cap is None:
        print("[DENSITY] Pipeline disabled — no video source.")
        return

    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    tracker = VehicleTracker(max_disappeared=30, max_history=60)
    signal = SignalController()
    last_send = time.time()
    frame_count = 0

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                continue

            frame_count += 1

            # Skip frames for performance (60 FPS video → process every Nth)
            if FRAME_SKIP > 1 and frame_count % FRAME_SKIP != 0:
                continue

            # Detect & count
            detections = detector.detect(frame)
            counts = detector.count_vehicles(detections)
            tracked = tracker.update(detections)

            # Per-road counting + signal controller (timer-based)
            road_counts = count_per_road(detections, w, h)
            signal_state = signal.update(road_counts)

            # Overall density
            density = classifier.classify(
                counts["car"], counts["bike"],
                counts["bus"], counts["truck"]
            )

            # Find current green road info from signal state
            green_road_name = "—"
            green_remaining = 0
            for road, cnt, sig, rem in signal_state:
                if sig == "GREEN":
                    green_road_name = road
                    green_remaining = rem
                    break

            # Send data at intervals
            now = time.time()
            if now - last_send >= SEND_INTERVAL:
                if JUNCTION_ID:
                    send_traffic_data(counts, density, green_remaining)
                else:
                    print(f"[DENSITY] {density} | {counts} | GREEN: {green_road_name} ({green_remaining}s)")
                last_send = now

            # Annotate frame
            annotated = detector.draw_detections(frame.copy(), detections)

            # Draw per-road labels with GREEN/RED + countdown
            annotated = draw_road_labels(annotated, road_counts, signal_state, w, h)

            # Bottom HUD
            hud_y = h - 60
            cv2.rectangle(annotated, (0, hud_y - 10), (w, h), (0, 0, 0), -1)
            cv2.putText(annotated,
                        f"Cars:{counts['car']}  Bikes:{counts['bike']}  "
                        f"Buses:{counts['bus']}  Trucks:{counts['truck']}  "
                        f"Total:{counts['total']}",
                        (10, hud_y + 12),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 2)

            density_colors = {"Low": (0, 200, 0), "Medium": (0, 200, 255), "High": (0, 0, 255)}
            color = density_colors.get(density, (255, 255, 255))
            cv2.putText(annotated,
                        f"Density: {density}  |  GREEN -> {green_road_name} ({green_remaining}s remaining)",
                        (10, hud_y + 38),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)

            # Title bar
            cv2.rectangle(annotated, (0, 0), (w, 30), (0, 0, 0), -1)
            cv2.putText(annotated, "DENSITY MONITOR - Adaptive Green Light",
                        (10, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 255, 255), 2)

            # Stream
            stream_server.update_frame("density", annotated)

            if ENABLE_DISPLAY:
                cv2.imshow("Density Monitor", annotated)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break

    except Exception as e:
        print(f"[DENSITY][ERR] {e}")
    finally:
        cap.release()
        print(f"[DENSITY] Stopped after {frame_count} frames.")


# ── Pipeline 2: Violation & Challan ───────────────────────────

def draw_violation_alert(frame, violation_alerts, w, h):
    """Draw big number plate + violation banner when a violation is detected."""
    if not violation_alerts:
        return frame

    scale = max(w, h) / 1080

    # Show up to 3 recent alerts stacked on the right side
    banner_w = int(380 * scale)
    banner_h = int(85 * scale)

    for i, alert in enumerate(violation_alerts[:3]):
        y_start = int(40 * scale) + i * (banner_h + int(10 * scale))
        plate = alert.get("number_plate") or "PLATE N/A"
        v_type = alert["violation_type"].replace("_", " ").upper()
        vehicle = alert["vehicle_type"].upper()
        speed = alert.get("speed_kmh")

        # Red alert banner with border
        x1 = w - banner_w - 10
        cv2.rectangle(frame, (x1, y_start), (w - 10, y_start + banner_h), (0, 0, 180), -1)
        cv2.rectangle(frame, (x1, y_start), (w - 10, y_start + banner_h), (0, 0, 255), 3)

        # "CHALLAN" header
        fs = 0.5 * scale
        cv2.putText(frame, "CHALLAN ISSUED", (x1 + 10, y_start + int(20 * scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, fs * 0.7, (200, 200, 200), 1)

        # Violation type
        cv2.putText(frame, v_type, (x1 + 10, y_start + int(42 * scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, fs * 0.9, (255, 255, 255), 2)

        # Number plate (big yellow)
        cv2.putText(frame, plate, (x1 + 10, y_start + int(68 * scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, fs * 1.2, (0, 255, 255), 2)

        # Vehicle + speed on right
        info = vehicle
        if speed:
            info += f" | {speed:.0f}km/h"
        cv2.putText(frame, info, (x1 + banner_w - int(150 * scale), y_start + int(20 * scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, fs * 0.5, (180, 180, 180), 1)

    return frame


def run_violation_pipeline(stream_server, detector):
    cap = open_video(VIOLATION_VIDEO, "VIOLATION")
    if cap is None:
        print("[VIOLATION] Pipeline disabled — no video source.")
        return

    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    tracker = VehicleTracker(max_disappeared=30, max_history=60)

    # Red light violation detector (reads signal from video overlay)
    rld = RedLightDetector(w, h, fps=fps, snapshot_dir="snapshots")

    frame_count = 0
    total_violations = 0

    # Keep recent violation alerts visible for ~3 seconds
    recent_alerts = []

    try:
        while True:
            ret, frame = cap.read()
            if not ret:
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                continue

            frame_count += 1

            if FRAME_SKIP > 1 and frame_count % FRAME_SKIP != 0:
                continue

            # Detect & track vehicles
            detections = detector.detect(frame)
            tracked = tracker.update(detections)

            # Check for red light violations
            violations = rld.check_violations(frame, tracked, tracker)
            for v in violations:
                total_violations += 1
                if JUNCTION_ID:
                    send_violation(v)
                plate = v.get("number_plate") or "—"
                print(f"[CHALLAN] RED LIGHT | {v['vehicle_type']} | Plate: {plate}")
                recent_alerts.append((v, 90))

            # Decay alert timers
            recent_alerts = [(v, t - 1) for v, t in recent_alerts if t > 1]

            # Annotate frame
            annotated = detector.draw_detections(frame.copy(), detections)
            annotated = rld.draw_overlay(annotated, tracked, tracker)

            # Draw challan alert banners
            active_alerts = [v for v, t in recent_alerts]
            annotated = draw_violation_alert(annotated, active_alerts, w, h)

            # Bottom HUD
            hud_y = h - 40
            cv2.rectangle(annotated, (0, hud_y - 10), (w, h), (0, 0, 0), -1)
            signal = rld.current_signal
            cv2.putText(annotated,
                        f"Signal: {signal}  |  Violations: {total_violations}  |  "
                        f"Tracked: {len(tracked)}",
                        (10, hud_y + 15),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 200, 255), 2)

            # Title bar
            cv2.rectangle(annotated, (0, 0), (w, 30), (0, 0, 0), -1)
            cv2.putText(annotated, "RED LIGHT VIOLATION DETECTOR - Challan System",
                        (10, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 100, 255), 2)

            # Stream
            stream_server.update_frame("violation", annotated)

            if ENABLE_DISPLAY:
                cv2.imshow("Violation Detector", annotated)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break

    except Exception as e:
        print(f"[VIOLATION][ERR] {e}")
    finally:
        cap.release()
        print(f"[VIOLATION] Stopped after {frame_count} frames, {total_violations} violations.")


# ── Main ──────────────────────────────────────────────────────

def main():
    print("=" * 60)
    print("  Smart Traffic Enforcement - Dual Video ML Service")
    print("=" * 60)

    # Shared detector (one YOLO model for both pipelines)
    detector = VehicleDetector(confidence=CONFIDENCE_THRESHOLD)
    classifier = DensityClassifier()

    # Start stream server (serves both feeds + evidence images)
    stream_server = StreamServer(port=STREAM_PORT, snapshot_dir="snapshots")
    stream_server.start()

    print(f"[INFO] Backend: {BACKEND_URL}")
    print(f"[INFO] Junction: {JUNCTION_ID or '(local mode)'}")
    print(f"[INFO] Density video: {DENSITY_VIDEO}")
    print(f"[INFO] Violation video: {VIOLATION_VIDEO}")
    print(f"[INFO] Density stream:   http://localhost:{STREAM_PORT}/stream/density")
    print(f"[INFO] Violation stream: http://localhost:{STREAM_PORT}/stream/violation")
    print(f"[INFO] Display windows: {'ON' if ENABLE_DISPLAY else 'OFF'}")
    print("-" * 60)

    # Run both pipelines in parallel threads
    t1 = threading.Thread(
        target=run_density_pipeline,
        args=(stream_server, detector, classifier),
        daemon=True,
        name="density-pipeline",
    )
    t2 = threading.Thread(
        target=run_violation_pipeline,
        args=(stream_server, detector),
        daemon=True,
        name="violation-pipeline",
    )

    t1.start()
    t2.start()

    try:
        while t1.is_alive() or t2.is_alive():
            t1.join(timeout=1)
            t2.join(timeout=1)
    except KeyboardInterrupt:
        print("\n[INFO] Shutting down...")

    if ENABLE_DISPLAY:
        cv2.destroyAllWindows()
    print("[INFO] Done.")


if __name__ == "__main__":
    main()
