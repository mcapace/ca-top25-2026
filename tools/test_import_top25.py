"""Check release boundaries and lossless updates without a network or a publishing clock override."""
from datetime import date
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import import_top25 as sync
from neptune_link import product_url

BASE = sync.PUBLISHER
INDEX = BASE + "/top25/2026"


def listing(*ranks):
    cards = "".join(f'<section class="top25-thumbs_item top25-thumbs_item-{r}"><a href="/top25cigar/cigar-{r}-2026">Cigar</a></section>'
                    for r in ranks)
    return f"<h1>Top 25 Cigars of 2026</h1>{cards}".encode()


def article(rank, score=95, year=2026, film=False):
    player = '<div class="video-player-container"><script src="//content.jwplatform.com/players/ATPqLxY3-lzLQn5xD.js"></script></div>' if film else ""
    return f'''<h1 class="top25-detail-title">Cigar {rank}</h1><span class="top25-detail-year">{year}</span>
      <div class="top25-detail-attributes"><div><strong>Rank:</strong> {rank}</div><div><strong>Rating:</strong> {score}</div></div>
      <figure class="top25-detail-cigar"><img src="https://mshanken.imgix.net/current-rating.jpg"></figure>
      <div class="top25-detail-body"><p>First <strong>complete</strong> paragraph.</p><p>Second.</p><p>—Writer</p><ul><li>Next review</li></ul></div>{player}'''.encode()


class ImportTests(unittest.TestCase):
    def test_calendar(self):
        for day, expected in [(13, []), (14, [10,9,8]), (15, range(5,11)), (16, range(2,11)),
                              (17, range(1,11)), (18, range(1,26))]:
            self.assertEqual(sync.allowed(2026, date(2026, 12, day)), set(expected))

    def test_unpublished_or_wrong_edition(self):
        valid = sync.index_links(listing(1, 9), 2026, {9,10,8})
        self.assertEqual(list(valid.values()), [9])
        self.assertFalse(sync.index_links(listing(9), 2026, set()))
        with self.assertRaises(ValueError):
            sync.index_links(b"<h1>Maintenance</h1>", 2026, {9})
        with self.assertRaises(ValueError):
            sync.review(article(9, year=2025), 2026, BASE+"/top25cigar/cigar-9-2026")

    def test_resume_corrections_and_idempotence(self):
        def addr(rank): return BASE + f"/top25cigar/cigar-{rank}-2026"
        responses = {INDEX: listing(10, 9, 1), addr(10): article(10), addr(9): b"Unavailable"}

        def photo(cigar, year, temp, output):
            cigar["profile"] = f"editions/{year}/photos/{cigar['rank']}.webp"
            (temp / (str(cigar["rank"]) + ".webp")).write_bytes(b"image")

        with TemporaryDirectory() as folder, patch.object(sync, "fetch", side_effect=responses.__getitem__), patch.object(sync, "save_photo", photo):
            dest = Path(folder)
            def run(): return sync.synchronize(2026, dest, date(2026,12,14))
            def records(): return json.loads((dest / "manifest.json").read_text())["cigars"]
            self.assertEqual(run(), 1)
            self.assertEqual([r["rank"] for r in records()], [10])
            responses[addr(10)] = article(10, score=96, film=True)
            responses[addr(9)] = article(9)
            self.assertEqual(run(), 0)
            last = records()[-1]
            self.assertEqual((last["score"],last["by"],last["video"],last["note"]),
                             (96,"Writer","ATPqLxY3",["First complete paragraph.","Second."]))
            before = (dest / "manifest.json").stat().st_mtime_ns
            self.assertEqual(run(), 0)
            self.assertEqual(before, (dest / "manifest.json").stat().st_mtime_ns)
            responses[INDEX] = listing()
            self.assertEqual(run(), 0)
            self.assertEqual(len(records()), 2)

    def test_store_specific_product(self):
        ok = "https://www.neptunecigar.com/cigars/exact-product"
        self.assertEqual(product_url(ok), ok)
        for bad in [BASE, "https://www.neptunecigar.com/", "https://other.example/cigars/foo",
                    "https://www.neptunecigar.com@other.example/cigars/foo"]:
            with self.assertRaises(ValueError):
                product_url(bad)


if __name__ == "__main__":
    unittest.main()
