"""Regression checks for the 2025 plates and the white-background artifacts reported by editorial."""
from pathlib import Path
import unittest

import numpy as np
from PIL import Image

ASSETS = Path(__file__).resolve().parents[1] / "assets"


class ArchiveCutouts(unittest.TestCase):
    def test_photographed_ends(self):
        for folder, ranks in ((ASSETS, range(1, 26)), (ASSETS / "hi", (1, 2))):
            for rank in ranks:
                with self.subTest(folder=folder.name, rank=rank):
                    with Image.open(folder / f"c{rank}.webp") as photo:
                        src = np.asarray(photo.convert("RGB"))
                    with Image.open(folder / f"k{rank}.webp") as cut:
                        rgba = np.asarray(cut.convert("RGBA"))
                    h, w = src.shape[:2]
                    self.assertEqual(rgba.shape, (h, w, 4))
                    alpha = rgba[:, :, 3]
                    self.assertFalse(alpha[:h // 10].any() or alpha[-h // 10:].any())
                    # In this edition the tips are leaf. Look for white studio
                    # tabs, and also catch a "fix" that simply trims the tip.
                    tip = rgba[:, int(w * 0.90):]
                    white = (tip[:, :, :3].min(axis=2) > 202) & (np.ptp(tip[:, :, :3], axis=2) < 15)
                    self.assertFalse((white & (tip[:, :, 3] > 200)).any())
                    ends = (np.arange(w) > w * 0.90) | (np.arange(w) < w * 0.055)
                    leaf = ends & (np.ptp(src, axis=2) > 55) & (src.max(axis=2) < 230)
                    self.assertGreater(np.mean(alpha[leaf] > 127), 0.995)

    def test_white_paper_is_opaque(self):
        # Coordinates sit in actual white sleeves and badges, including parts
        # that have the same colour as the studio background.
        for rank, points in {
            6: [(48, 172), (790, 85), (963, 245)],
            15: [(844, 74), (853, 261)],
            17: [(940, 73), (985, 268)],
            21: [(122, 175), (360, 87), (640, 251)],
            24: [(151, 85), (330, 243)],
        }.items():
            with self.subTest(rank=rank), Image.open(ASSETS / f"k{rank}.webp") as image:
                alpha = image.getchannel("A")
                for point in points:
                    self.assertEqual(alpha.getpixel(point), 255, point)


if __name__ == "__main__":
    unittest.main()
