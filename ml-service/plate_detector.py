"""
High-Accuracy Number Plate Detection and OCR Module.
Uses EasyOCR with multiple preprocessing pipelines for maximum plate read accuracy.
Tries 5 different image processing strategies and picks the best result.
"""

import cv2
import os
import numpy as np
import re

try:
    import easyocr
    EASYOCR_AVAILABLE = True
except ImportError:
    EASYOCR_AVAILABLE = False
    print("[WARN] easyocr not installed. Number plate detection disabled.")


class PlateDetector:
    def __init__(self, languages=None, enable_ocr=None):
        if languages is None:
            languages = ["en"]

        if enable_ocr is None:
            enable_ocr = os.getenv("ENABLE_OCR", "true").lower() == "true"

        self.reader = None
        if not enable_ocr:
            print("[INFO] EasyOCR disabled (ENABLE_OCR=false). Number plate detection skipped.")
        elif EASYOCR_AVAILABLE:
            try:
                print("[INFO] Initializing EasyOCR (first run downloads models)...")
                self.reader = easyocr.Reader(languages, gpu=False)
                print("[INFO] EasyOCR ready.")
            except Exception as e:
                print(f"[WARN] EasyOCR initialization failed: {e}")

        # Plate patterns (sorted by specificity — most specific first)
        self.plate_patterns = [
            re.compile(r"[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{1,4}"),  # Indian: MH 12 AB 1234
            re.compile(r"[A-Z]{2}\s?\d{4}"),                             # Hong Kong: YB 6433
            re.compile(r"[A-Z]{1,3}\s?\d{3,4}\s?[A-Z]{0,3}"),           # Generic: AB 1234 CD
            re.compile(r"\d{1,4}\s?[A-Z]{1,3}\s?\d{1,4}"),              # Numeric-first
            re.compile(r"[A-Z0-9]{4,10}"),                               # Any alphanumeric 4-10 chars
        ]

    # ── Multiple crop regions to try ──────────────────────────

    def _get_crop_regions(self, frame, bbox):
        """Return multiple crop regions where plate might be located."""
        x1, y1, x2, y2 = bbox
        fh, fw = frame.shape[:2]
        bh = y2 - y1
        bw = x2 - x1
        pad = 15

        regions = []

        # Region 1: Bottom 35% of vehicle (rear plate for cars moving away)
        r1_y1 = max(0, y1 + int(bh * 0.65) - pad)
        r1 = frame[r1_y1:min(fh, y2 + pad), max(0, x1 - pad):min(fw, x2 + pad)]
        if r1.size > 0:
            regions.append(("bottom_35", r1))

        # Region 2: Bottom 50% of vehicle (wider search)
        r2_y1 = max(0, y1 + int(bh * 0.5) - pad)
        r2 = frame[r2_y1:min(fh, y2 + pad), max(0, x1 - pad):min(fw, x2 + pad)]
        if r2.size > 0:
            regions.append(("bottom_50", r2))

        # Region 3: Front plate — top 35% (for vehicles coming toward camera)
        r3_y2 = min(fh, y1 + int(bh * 0.35) + pad)
        r3 = frame[max(0, y1 - pad):r3_y2, max(0, x1 - pad):min(fw, x2 + pad)]
        if r3.size > 0:
            regions.append(("top_35", r3))

        # Region 4: Full vehicle bbox with padding
        r4 = frame[max(0, y1 - pad):min(fh, y2 + pad), max(0, x1 - pad):min(fw, x2 + pad)]
        if r4.size > 0:
            regions.append(("full_bbox", r4))

        # Region 5: Center horizontal strip (plates often in middle for front view)
        r5_y1 = max(0, y1 + int(bh * 0.3))
        r5_y2 = min(fh, y1 + int(bh * 0.7))
        r5 = frame[r5_y1:r5_y2, max(0, x1 - pad):min(fw, x2 + pad)]
        if r5.size > 0:
            regions.append(("center_strip", r5))

        return regions

    # ── Multiple preprocessing pipelines ──────────────────────

    def _preprocess_pipelines(self, img):
        """Return multiple preprocessed versions of the image for OCR."""
        if img is None or img.size == 0:
            return []

        h, w = img.shape[:2]
        if w < 30 or h < 10:
            return []

        # Upscale small images
        scale = max(1.0, 300 / max(w, 1), 80 / max(h, 1))
        if scale > 1:
            img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)

        results = []

        # Pipeline 1: Grayscale + CLAHE + bilateral filter
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)
        filtered = cv2.bilateralFilter(enhanced, 11, 17, 17)
        results.append(("clahe_bilateral", filtered))

        # Pipeline 2: Adaptive threshold (good for night/low contrast)
        thresh = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                       cv2.THRESH_BINARY, 11, 2)
        results.append(("adaptive_thresh", thresh))

        # Pipeline 3: Otsu threshold (good for clean plates)
        blur = cv2.GaussianBlur(gray, (5, 5), 0)
        _, otsu = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        results.append(("otsu", otsu))

        # Pipeline 4: Inverted threshold (white text on dark plate)
        _, otsu_inv = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
        results.append(("otsu_inv", otsu_inv))

        # Pipeline 5: Original color (EasyOCR sometimes works better on color)
        results.append(("color", img))

        # Pipeline 6: High contrast grayscale
        high_contrast = cv2.convertScaleAbs(gray, alpha=2.0, beta=-100)
        results.append(("high_contrast", high_contrast))

        # Pipeline 7: Sharpen + CLAHE (for blurry plates)
        kernel = np.array([[-1, -1, -1], [-1, 9, -1], [-1, -1, -1]])
        sharpened = cv2.filter2D(enhanced, -1, kernel)
        results.append(("sharpened", sharpened))

        return results

    # ── Main read function ────────────────────────────────────

    def read_plate(self, frame, bbox, fast=True):
        """
        Try multiple crop regions x multiple preprocessing pipelines.
        Pick the result with highest confidence.
        fast=True uses top 3 pipelines (for real-time), fast=False uses all 7.
        """
        if self.reader is None:
            return None

        best_result = None
        best_confidence = 0.0

        # In fast mode, only try bottom_35 and bottom_50 regions
        regions = self._get_crop_regions(frame, bbox)
        if fast:
            regions = regions[:3]  # bottom_35, bottom_50, top_35

        for region_name, region_img in regions:
            pipelines = self._preprocess_pipelines(region_img)
            if fast:
                # Only use the 3 most effective pipelines
                pipelines = [p for p in pipelines if p[0] in ("clahe_bilateral", "adaptive_thresh", "color")]

            for pipe_name, processed in pipelines:
                try:
                    ocr_results = self.reader.readtext(processed, detail=1,
                                                        paragraph=False,
                                                        min_size=10,
                                                        text_threshold=0.5)
                    if not ocr_results:
                        continue

                    # Combine text from all detections
                    full_text = " ".join([r[1] for r in ocr_results])
                    avg_conf = sum(r[2] for r in ocr_results) / len(ocr_results)

                    # Clean and validate
                    cleaned = self._clean_plate_text(full_text)

                    if cleaned and len(cleaned) >= 4 and avg_conf > best_confidence:
                        best_confidence = avg_conf
                        best_result = {
                            "text": cleaned,
                            "confidence": round(avg_conf, 2),
                            "region": region_name,
                            "pipeline": pipe_name,
                        }

                        # If confidence is very high, stop early
                        if avg_conf > 0.8:
                            return best_result

                except Exception:
                    continue

        # Return best result if confidence is reasonable
        if best_result and best_confidence > 0.2:
            return best_result

        return None

    def _clean_plate_text(self, text):
        """Clean OCR output and extract valid plate number."""
        # Common OCR substitutions
        text = text.upper().strip()
        text = text.replace("O", "0").replace("I", "1").replace("S", "5").replace("B", "8")

        # Remove special characters
        cleaned = re.sub(r"[^A-Z0-9\s]", "", text).strip()

        # Undo substitutions for letter-only positions
        # (first 2 chars of Indian plates are letters)
        chars = list(cleaned)
        for i in range(min(2, len(chars))):
            if chars[i] == "0":
                chars[i] = "O"
            elif chars[i] == "1":
                chars[i] = "I"
            elif chars[i] == "5":
                chars[i] = "S"
            elif chars[i] == "8":
                chars[i] = "B"
        cleaned = "".join(chars)

        # Try matching known plate patterns
        for pattern in self.plate_patterns:
            match = pattern.search(cleaned)
            if match:
                plate = match.group().strip()
                if len(plate) >= 4:
                    return plate

        # Fallback: return if reasonable length
        cleaned_nospace = cleaned.replace(" ", "")
        if 4 <= len(cleaned_nospace) <= 12:
            return cleaned

        return None

    def capture_vehicle_image(self, frame, bbox, padding=20):
        """Capture a clear cropped image of the violating vehicle."""
        x1, y1, x2, y2 = bbox
        fh, fw = frame.shape[:2]
        x1 = max(0, x1 - padding)
        y1 = max(0, y1 - padding)
        x2 = min(fw, x2 + padding)
        y2 = min(fh, y2 + padding)
        return frame[y1:y2, x1:x2].copy()
