"""
Traffic Violation Detection Module.
Detects: wrong lane usage, illegal turns, and overspeeding.
No traffic signal simulation — works with natural traffic footage.
"""

import cv2
import os
import math
from datetime import datetime

from plate_detector import PlateDetector


class ViolationDetector:
    def __init__(self, frame_width, frame_height, fps=30, snapshot_dir="snapshots"):
        """
        Initialize violation detector for a 4-road intersection.

        Args:
            frame_width: Width of video frame.
            frame_height: Height of video frame.
            fps: Video frames per second (for speed calculation).
            snapshot_dir: Directory to save violation evidence.
        """
        self.frame_width = frame_width
        self.frame_height = frame_height
        self.fps = fps
        self.snapshot_dir = snapshot_dir
        self.reported_violations = {}  # track_id -> set of violation types reported

        # Speed limit in km/h (configurable)
        self.speed_limit = 60

        # Pixels per meter calibration (adjust based on camera setup)
        # Default assumes 1 meter ~ 15 pixels at typical surveillance height
        self.pixels_per_meter = 15

        # Number plate detector
        self.plate_detector = PlateDetector()

        os.makedirs(snapshot_dir, exist_ok=True)

        # Define lane zones for a 4-road intersection
        # Use proportional sizing based on frame dimensions (not fixed pixels)
        cx = frame_width // 2
        cy = frame_height // 2

        # Intersection zone margin: ~15% of the smaller dimension
        margin_x = int(frame_width * 0.15)
        margin_y = int(frame_height * 0.15)

        # Intersection zone (center area where turns happen)
        self.intersection_zone = (
            cx - margin_x, cy - margin_y,
            cx + margin_x, cy + margin_y,
        )

        # Lane definitions: each lane has a region and expected direction
        # Direction is the angle vehicles should be moving (0=right, 90=down, 180=left, 270=up)
        # Lanes extend from frame edges to the intersection zone
        self.lanes = [
            # Top road - vehicles entering from top, should move downward (90 deg)
            {"name": "North-Inbound",
             "region": (cx - margin_x, 0, cx + margin_x, cy - margin_y),
             "expected_dir": 90, "dir_tolerance": 50},
            # Bottom road - vehicles entering from bottom, should move upward (270 deg)
            {"name": "South-Inbound",
             "region": (cx - margin_x, cy + margin_y, cx + margin_x, frame_height),
             "expected_dir": 270, "dir_tolerance": 50},
            # Left road - vehicles entering from left, should move rightward (0 deg)
            {"name": "West-Inbound",
             "region": (0, cy - margin_y, cx - margin_x, cy + margin_y),
             "expected_dir": 0, "dir_tolerance": 50},
            # Right road - vehicles entering from right, should move leftward (180 deg)
            {"name": "East-Inbound",
             "region": (cx + margin_x, cy - margin_y, frame_width, cy + margin_y),
             "expected_dir": 180, "dir_tolerance": 50},
        ]

    def check_violations(self, frame, tracked_objects, tracker):
        """
        Check all tracked vehicles for violations.

        Args:
            frame: Current video frame.
            tracked_objects: dict from tracker.update() {id -> {centroid, label, bbox, history}}.
            tracker: VehicleTracker instance (for speed/direction queries).

        Returns:
            List of violation dicts.
        """
        violations = []

        for track_id, obj in tracked_objects.items():
            if track_id not in self.reported_violations:
                self.reported_violations[track_id] = set()

            centroid = obj["centroid"]
            label = obj["label"]
            bbox = obj["bbox"]
            history = obj["history"]

            # Need enough history for meaningful analysis
            if len(history) < 10:
                continue

            # --- 1. Speed violation ---
            speed = tracker.get_speed(track_id, self.fps, self.pixels_per_meter)
            if speed > self.speed_limit and "overspeeding" not in self.reported_violations[track_id]:
                violation = self._create_violation(
                    frame, track_id, label, bbox,
                    "overspeeding", speed_kmh=speed
                )
                if violation:
                    violations.append(violation)
                    self.reported_violations[track_id].add("overspeeding")

            # --- 2. Wrong lane detection ---
            direction = tracker.get_direction(track_id)
            if direction is not None:
                lane = self._get_lane(centroid)
                if lane and "wrong_lane" not in self.reported_violations[track_id]:
                    expected = lane["expected_dir"]
                    tolerance = lane["dir_tolerance"]
                    if not self._direction_within_tolerance(direction, expected, tolerance):
                        violation = self._create_violation(
                            frame, track_id, label, bbox,
                            "wrong_lane"
                        )
                        if violation:
                            violations.append(violation)
                            self.reported_violations[track_id].add("wrong_lane")

            # --- 3. Illegal turn detection ---
            if len(history) >= 15 and "illegal_turn" not in self.reported_violations[track_id]:
                if self._detect_illegal_turn(history):
                    violation = self._create_violation(
                        frame, track_id, label, bbox,
                        "illegal_turn"
                    )
                    if violation:
                        violations.append(violation)
                        self.reported_violations[track_id].add("illegal_turn")

        # Clean up old tracked violation records
        active_ids = set(tracked_objects.keys())
        stale = [k for k in self.reported_violations if k not in active_ids]
        for k in stale:
            del self.reported_violations[k]

        return violations

    def _get_lane(self, centroid):
        """Determine which lane a vehicle is in based on its centroid."""
        cx, cy = centroid
        for lane in self.lanes:
            x1, y1, x2, y2 = lane["region"]
            if x1 <= cx <= x2 and y1 <= cy <= y2:
                return lane
        return None

    def _direction_within_tolerance(self, actual, expected, tolerance):
        """Check if actual direction is within tolerance of expected."""
        diff = abs(actual - expected)
        if diff > 180:
            diff = 360 - diff
        return diff <= tolerance

    def _detect_illegal_turn(self, history):
        """
        Detect sudden illegal turn by analyzing trajectory curvature.
        A sharp direction change (> 70 degrees) outside the intersection zone
        indicates an illegal turn.
        """
        if len(history) < 15:
            return False

        # Check direction change between first half and second half
        mid = len(history) // 2
        first_half = history[:mid]
        second_half = history[mid:]

        dx1 = first_half[-1][0] - first_half[0][0]
        dy1 = first_half[-1][1] - first_half[0][1]
        dx2 = second_half[-1][0] - second_half[0][0]
        dy2 = second_half[-1][1] - second_half[0][1]

        # Need significant movement
        if math.hypot(dx1, dy1) < 20 or math.hypot(dx2, dy2) < 20:
            return False

        angle1 = math.degrees(math.atan2(dy1, dx1))
        angle2 = math.degrees(math.atan2(dy2, dx2))

        diff = abs(angle2 - angle1)
        if diff > 180:
            diff = 360 - diff

        # Sharp turn threshold (> 70 degrees)
        if diff > 70:
            # Check if the turn happened outside the intersection zone
            turn_point = history[mid]
            ix1, iy1, ix2, iy2 = self.intersection_zone
            if not (ix1 <= turn_point[0] <= ix2 and iy1 <= turn_point[1] <= iy2):
                return True

        return False

    def _create_violation(self, frame, track_id, label, bbox, violation_type, speed_kmh=None):
        """Create a violation record with evidence capture."""
        timestamp = datetime.now()
        ts_str = timestamp.strftime("%Y%m%d_%H%M%S_%f")

        # Capture vehicle image
        vehicle_img = self.plate_detector.capture_vehicle_image(frame, bbox)
        vehicle_path = os.path.join(
            self.snapshot_dir,
            f"vehicle_{violation_type}_{track_id}_{ts_str}.jpg"
        )
        cv2.imwrite(vehicle_path, vehicle_img)

        # Capture full frame snapshot
        snapshot_path = os.path.join(
            self.snapshot_dir,
            f"snapshot_{violation_type}_{track_id}_{ts_str}.jpg"
        )
        cv2.imwrite(snapshot_path, frame)

        # Attempt number plate detection
        plate_result = self.plate_detector.read_plate(frame, bbox)
        number_plate = plate_result["text"] if plate_result else None

        violation = {
            "track_id": track_id,
            "vehicle_type": label,
            "violation_type": violation_type,
            "number_plate": number_plate,
            "speed_kmh": speed_kmh,
            "snapshot_path": snapshot_path,
            "vehicle_image_path": vehicle_path,
            "timestamp": timestamp.isoformat(),
        }

        plate_info = f" | Plate: {number_plate}" if number_plate else ""
        speed_info = f" | Speed: {speed_kmh} km/h" if speed_kmh else ""
        print(f"[VIOLATION] {violation_type.upper()} - {label} (ID:{track_id}){plate_info}{speed_info}")

        return violation

    def draw_zones(self, frame):
        """Draw lane zones and intersection area on frame for visualization."""
        overlay = frame.copy()

        # Draw intersection zone
        ix1, iy1, ix2, iy2 = self.intersection_zone
        cv2.rectangle(overlay, (ix1, iy1), (ix2, iy2), (255, 255, 0), -1)
        cv2.addWeighted(overlay, 0.15, frame, 0.85, 0, frame)

        cv2.rectangle(frame, (ix1, iy1), (ix2, iy2), (255, 255, 0), 2)
        cv2.putText(frame, "INTERSECTION", (ix1 + 5, iy1 + 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 0), 1)

        # Draw lane boundaries
        for lane in self.lanes:
            x1, y1, x2, y2 = lane["region"]
            cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 200, 200), 1)

        return frame

    def draw_violations(self, frame, tracked_objects, tracker):
        """Draw violation indicators on tracked vehicles."""
        for track_id, obj in tracked_objects.items():
            cx, cy = obj["centroid"]
            bbox = obj["bbox"]
            label = obj["label"]

            # Draw track ID
            cv2.putText(frame, f"ID:{track_id}", (cx - 15, cy - 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)

            # Show speed
            speed = tracker.get_speed(track_id, self.fps, self.pixels_per_meter)
            if speed > 0:
                color = (0, 0, 255) if speed > self.speed_limit else (0, 255, 0)
                cv2.putText(frame, f"{speed:.0f}km/h", (bbox[0], bbox[1] - 25),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.4, color, 1)

            # Mark violating vehicles
            if track_id in self.reported_violations and self.reported_violations[track_id]:
                x1, y1, x2, y2 = bbox
                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 0, 255), 3)
                v_types = ", ".join(self.reported_violations[track_id])
                cv2.putText(frame, v_types, (x1, y2 + 15),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.35, (0, 0, 255), 1)

        return frame
