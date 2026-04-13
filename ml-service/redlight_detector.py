"""
Red Light Violation Detector.
Detects the traffic signal state (RED/GREEN/YELLOW) from the video overlay,
and flags any vehicle that crosses the stop line during a RED signal.

Signal detection calibrated for this video:
  - RED active:   red_pixels ~2800, green_pixels ~70   (ratio > 10:1)
  - GREEN active: red_pixels ~0,    green_pixels ~337  (ratio < 1:4)
  - Uses ratio-based detection to avoid flicker from background noise.
"""

import cv2
import os
import numpy as np
from datetime import datetime

from plate_detector import PlateDetector


class RedLightDetector:
    def __init__(self, frame_width, frame_height, fps=30, snapshot_dir="snapshots"):
        self.w = frame_width
        self.h = frame_height
        self.fps = fps
        self.snapshot_dir = snapshot_dir
        os.makedirs(snapshot_dir, exist_ok=True)

        self.plate_detector = PlateDetector()

        # Traffic light ROI (top-right corner overlay)
        self.light_roi = (frame_width - 160, 0, frame_width, 160)

        # Signal state
        self.current_signal = "UNKNOWN"
        self.signal_frame_count = 0   # how many frames current signal has been active
        self.total_violations = 0

        # Stop line at 65% of frame height
        self.stop_line_y = int(frame_height * 0.65)

        # Tracking
        self.reported_ids = set()
        self.prev_positions = {}

    def detect_signal(self, frame):
        """
        Detect traffic light using ratio-based approach.
        RED:   red_pixels > 500 AND red_pixels > green_pixels * 5
        GREEN: green_pixels > 150 AND red_pixels < 50
        This eliminates flicker from background noise.
        """
        x1, y1, x2, y2 = self.light_roi
        roi = frame[y1:y2, x1:x2]
        if roi.size == 0:
            return self.current_signal

        # Count pure RED pixels (R > 150, G < 80, B < 80)
        red_count = int(((roi[:, :, 2] > 150) & (roi[:, :, 1] < 80) & (roi[:, :, 0] < 80)).sum())

        # Count pure GREEN pixels (G > 100, R < 100, B < 100)
        green_count = int(((roi[:, :, 1] > 100) & (roi[:, :, 2] < 100) & (roi[:, :, 0] < 100)).sum())

        # Ratio-based detection (eliminates flicker)
        new_signal = self.current_signal
        if red_count > 500 and red_count > green_count * 5:
            new_signal = "RED"
        elif green_count > 150 and red_count < 50:
            new_signal = "GREEN"

        # Update state
        if new_signal == self.current_signal:
            self.signal_frame_count += 1
        else:
            # Signal changed — reset counter
            self.current_signal = new_signal
            self.signal_frame_count = 1
            if new_signal == "RED":
                print(f"[SIGNAL] Changed to RED")
            elif new_signal == "GREEN":
                print(f"[SIGNAL] Changed to GREEN")

        return self.current_signal

    def check_violations(self, frame, tracked_objects, tracker):
        """Check for red light violations."""
        signal = self.detect_signal(frame)
        violations = []

        # Only flag violations when RED has been stable for 15+ frames (~0.6s)
        # This gives vehicles time to stop and avoids flagging yellow-light entries
        if signal != "RED" or self.signal_frame_count < 15:
            for track_id, obj in tracked_objects.items():
                self.prev_positions[track_id] = obj["centroid"][1]
            return violations

        for track_id, obj in tracked_objects.items():
            cx, cy = obj["centroid"]
            label = obj["label"]
            bbox = obj["bbox"]
            history = obj.get("history", [])

            prev_y = self.prev_positions.get(track_id, cy)
            self.prev_positions[track_id] = cy

            # Need tracking history to confirm real movement
            if len(history) < 5:
                continue

            # Vehicle crossed stop line (moving toward camera = increasing Y)
            crossed = prev_y < self.stop_line_y and cy >= self.stop_line_y

            if crossed and track_id not in self.reported_ids:
                self.reported_ids.add(track_id)
                self.total_violations += 1
                violation = self._create_violation(frame, track_id, label, bbox)
                if violation:
                    violations.append(violation)

        # Cleanup stale tracks
        active_ids = set(tracked_objects.keys())
        for k in [k for k in self.prev_positions if k not in active_ids]:
            del self.prev_positions[k]
        self.reported_ids -= (self.reported_ids - active_ids)

        return violations

    def _create_violation(self, frame, track_id, label, bbox):
        """Create violation record with evidence capture + plate OCR."""
        timestamp = datetime.now()
        ts_str = timestamp.strftime("%Y%m%d_%H%M%S_%f")

        # Capture vehicle image
        vehicle_img = self.plate_detector.capture_vehicle_image(frame, bbox)
        vehicle_path = os.path.join(self.snapshot_dir, f"vehicle_redlight_{track_id}_{ts_str}.jpg")
        cv2.imwrite(vehicle_path, vehicle_img)

        # Capture full scene
        snapshot_path = os.path.join(self.snapshot_dir, f"snapshot_redlight_{track_id}_{ts_str}.jpg")
        cv2.imwrite(snapshot_path, frame)

        # Read number plate (fast mode for real-time)
        plate_result = self.plate_detector.read_plate(frame, bbox, fast=True)
        number_plate = plate_result["text"] if plate_result else None
        plate_conf = plate_result["confidence"] if plate_result else 0

        violation = {
            "track_id": track_id,
            "vehicle_type": label,
            "violation_type": "red_light",
            "number_plate": number_plate,
            "speed_kmh": None,
            "snapshot_path": snapshot_path,
            "vehicle_image_path": vehicle_path,
            "timestamp": timestamp.isoformat(),
        }

        plate_info = f" | Plate: {number_plate} ({plate_conf:.0%})" if number_plate else ""
        print(f"[RED LIGHT VIOLATION] {label} (ID:{track_id}){plate_info}")

        return violation

    def draw_overlay(self, frame, tracked_objects, tracker):
        """Draw signal indicator, stop line, violation count, and markers on frame."""
        signal = self.current_signal
        scale = max(self.w, self.h) / 1080

        # ── Stop line ──
        line_color = (0, 0, 255) if signal == "RED" else (0, 200, 0)
        thickness = max(2, int(3 * scale))
        cv2.line(frame, (0, self.stop_line_y), (self.w, self.stop_line_y), line_color, thickness)

        # Stop line label
        label_bg_w = int(140 * scale)
        cv2.rectangle(frame, (5, self.stop_line_y - int(25*scale)), (5 + label_bg_w, self.stop_line_y - 2), (0, 0, 0), -1)
        cv2.putText(frame, "STOP LINE", (10, self.stop_line_y - int(8*scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5 * scale, line_color, 2)

        # ── Signal status badge (top-left below title) ──
        signal_colors = {"RED": (0, 0, 220), "GREEN": (0, 200, 0), "YELLOW": (0, 200, 255), "UNKNOWN": (128, 128, 128)}
        badge_color = signal_colors.get(signal, (128, 128, 128))
        badge_w = int(250 * scale)
        badge_h = int(35 * scale)
        cv2.rectangle(frame, (5, 35), (5 + badge_w, 35 + badge_h), badge_color, -1)
        cv2.rectangle(frame, (5, 35), (5 + badge_w, 35 + badge_h), (255, 255, 255), 2)
        cv2.putText(frame, f"SIGNAL: {signal} ({self.signal_frame_count}f)",
                    (12, 35 + int(24*scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55 * scale, (255, 255, 255), 2)

        # ── Violation counter badge ──
        v_y = 35 + badge_h + 8
        cv2.rectangle(frame, (5, v_y), (5 + badge_w, v_y + badge_h), (0, 0, 150), -1)
        cv2.rectangle(frame, (5, v_y), (5 + badge_w, v_y + badge_h), (255, 255, 255), 2)
        cv2.putText(frame, f"VIOLATIONS: {self.total_violations}",
                    (12, v_y + int(24*scale)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55 * scale, (0, 200, 255), 2)

        # ── Vehicle tracking + violation markers ──
        for track_id, obj in tracked_objects.items():
            cx, cy = obj["centroid"]
            bbox = obj["bbox"]
            x1, y1, x2, y2 = bbox

            # Track ID label
            cv2.putText(frame, f"ID:{track_id}", (cx - 15, cy - 8),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.35 * scale, (255, 255, 255), 1)

            # Violating vehicles — thick red box + label
            if track_id in self.reported_ids:
                cv2.rectangle(frame, (x1 - 2, y1 - 2), (x2 + 2, y2 + 2), (0, 0, 255), 4)
                # Red violation banner below vehicle
                banner_h = int(22 * scale)
                cv2.rectangle(frame, (x1, y2 + 2), (x2, y2 + 2 + banner_h), (0, 0, 200), -1)
                cv2.putText(frame, "VIOLATION", (x1 + 4, y2 + 2 + int(16*scale)),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.4 * scale, (255, 255, 255), 2)

        return frame
