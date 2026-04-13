"""
Vehicle Tracker Module.
Tracks vehicles across frames using centroid-based tracking.
Maintains position history for speed estimation and trajectory analysis.
"""

import math
from collections import OrderedDict, deque


class VehicleTracker:
    def __init__(self, max_disappeared=30, max_history=60):
        """
        Args:
            max_disappeared: Frames before a tracked object is removed.
            max_history: Number of past positions to keep per object.
        """
        self.next_id = 0
        self.objects = OrderedDict()       # id -> centroid (cx, cy)
        self.labels = OrderedDict()        # id -> vehicle label
        self.bboxes = OrderedDict()        # id -> (x1, y1, x2, y2)
        self.disappeared = OrderedDict()   # id -> frames since last seen
        self.history = OrderedDict()       # id -> deque of (cx, cy, timestamp)
        self.max_disappeared = max_disappeared
        self.max_history = max_history

    def _register(self, centroid, label, bbox):
        obj_id = self.next_id
        self.objects[obj_id] = centroid
        self.labels[obj_id] = label
        self.bboxes[obj_id] = bbox
        self.disappeared[obj_id] = 0
        self.history[obj_id] = deque(maxlen=self.max_history)
        self.history[obj_id].append(centroid)
        self.next_id += 1
        return obj_id

    def _deregister(self, obj_id):
        del self.objects[obj_id]
        del self.labels[obj_id]
        del self.bboxes[obj_id]
        del self.disappeared[obj_id]
        del self.history[obj_id]

    def update(self, detections):
        """
        Update tracker with new detections.

        Args:
            detections: list of dicts with 'bbox' [x1,y1,x2,y2] and 'label'.

        Returns:
            dict mapping track_id -> {centroid, label, bbox, history}
        """
        if len(detections) == 0:
            for obj_id in list(self.disappeared.keys()):
                self.disappeared[obj_id] += 1
                if self.disappeared[obj_id] > self.max_disappeared:
                    self._deregister(obj_id)
            return self._get_tracked()

        input_centroids = []
        input_labels = []
        input_bboxes = []
        for det in detections:
            x1, y1, x2, y2 = det["bbox"]
            cx = (x1 + x2) // 2
            cy = (y1 + y2) // 2
            input_centroids.append((cx, cy))
            input_labels.append(det["label"])
            input_bboxes.append(tuple(det["bbox"]))

        if len(self.objects) == 0:
            for i in range(len(input_centroids)):
                self._register(input_centroids[i], input_labels[i], input_bboxes[i])
        else:
            obj_ids = list(self.objects.keys())
            obj_centroids = list(self.objects.values())

            # Compute distance matrix
            distances = []
            for oc in obj_centroids:
                row = []
                for ic in input_centroids:
                    d = math.dist(oc, ic)
                    row.append(d)
                distances.append(row)

            # Greedy assignment
            used_rows = set()
            used_cols = set()
            assignments = []

            flat = []
            for r in range(len(distances)):
                for c in range(len(distances[r])):
                    flat.append((distances[r][c], r, c))
            flat.sort(key=lambda x: x[0])

            for dist, r, c in flat:
                if r in used_rows or c in used_cols:
                    continue
                if dist > 100:  # max distance threshold
                    break
                assignments.append((r, c))
                used_rows.add(r)
                used_cols.add(c)

            # Update matched
            for r, c in assignments:
                obj_id = obj_ids[r]
                self.objects[obj_id] = input_centroids[c]
                self.labels[obj_id] = input_labels[c]
                self.bboxes[obj_id] = input_bboxes[c]
                self.disappeared[obj_id] = 0
                self.history[obj_id].append(input_centroids[c])

            # Handle unmatched existing objects
            for r in range(len(obj_ids)):
                if r not in used_rows:
                    obj_id = obj_ids[r]
                    self.disappeared[obj_id] += 1
                    if self.disappeared[obj_id] > self.max_disappeared:
                        self._deregister(obj_id)

            # Register new detections
            for c in range(len(input_centroids)):
                if c not in used_cols:
                    self._register(input_centroids[c], input_labels[c], input_bboxes[c])

        return self._get_tracked()

    def _get_tracked(self):
        result = {}
        for obj_id in self.objects:
            result[obj_id] = {
                "centroid": self.objects[obj_id],
                "label": self.labels[obj_id],
                "bbox": self.bboxes[obj_id],
                "history": list(self.history[obj_id]),
            }
        return result

    def get_speed(self, obj_id, fps, pixels_per_meter):
        """
        Estimate speed of a tracked vehicle in km/h.
        Uses last N positions to smooth the estimate.
        """
        if obj_id not in self.history:
            return 0.0

        history = list(self.history[obj_id])
        if len(history) < 2:
            return 0.0

        # Use the last 5 frames for smoothing
        n = min(5, len(history))
        recent = history[-n:]

        total_px = 0.0
        for i in range(1, len(recent)):
            total_px += math.dist(recent[i - 1], recent[i])

        total_time = (len(recent) - 1) / max(fps, 1)
        if total_time == 0:
            return 0.0

        speed_mps = (total_px / pixels_per_meter) / total_time
        speed_kmh = speed_mps * 3.6
        return round(speed_kmh, 2)

    def get_direction(self, obj_id):
        """
        Get the dominant movement direction of a tracked vehicle.
        Returns angle in degrees (0=right, 90=down, 180=left, 270=up).
        """
        if obj_id not in self.history:
            return None

        history = list(self.history[obj_id])
        if len(history) < 5:
            return None

        start = history[0]
        end = history[-1]
        dx = end[0] - start[0]
        dy = end[1] - start[1]

        if abs(dx) < 5 and abs(dy) < 5:
            return None

        angle = math.degrees(math.atan2(dy, dx)) % 360
        return round(angle, 1)
