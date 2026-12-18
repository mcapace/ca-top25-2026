"""Check release boundaries and lossless updates without a network or a publishing clock override."""
from datetime import date
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import import_top25 as sync
from neptune_link import product_url, set_link, with_confirmed_tracking

BASE = sync.PUBLISHER
INDEX = BASE + "/top25/2026"


def listing(*ranks):
    cards = "".join(f'<section class="top25-thumbs_item top25-thumbs_item-{r}"><a href="/top25cigar/cigar-{r}-2026">Cigar</a></section>'
                    for r in ranks)
    return f"<h1>Top 25 Cigars of 2026</h1>{cards}".encode()


def article(rank, score=95, year=2026, film=False, retailer=""):
    player = '<div class="video-player-container"><script src="//content.jwplatform.com/players/ATPqLxY3-lzLQn5xD.js"></script></div>' if film else ""
    return f'''<h1 class="top25-detail-title">Cigar {rank}</h1><span class="top25-detail-year">{year}</span>
      <div class="top25-detail-attributes"><div><strong>Rank:</strong> {rank}</div><div><strong>Rating:</strong> {score}</div></div>
      <figure class="top25-detail-cigar"><img src="https://mshanken.imgix.net/current-rating.jpg"></figure>
      <div class="top25-detail-body"><p>First <strong>complete</strong> paragraph.</p><p>Second.</p><p>—Writer</p>{retailer}<ul><li>Next review</li></ul></div>{player}'''.encode()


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

    def test_index_refresh_preserves_release_boundaries(self):
        eligible = {10, 9, 8}
        for stale in [listing(), listing(10, 9)]:
            with patch.object(sync, "fetch", side_effect=[stale, listing(10, 9, 8, 7, 1)]) as fetch:
                links = sync.published_links(2026, eligible)
                self.assertEqual(set(links.values()), eligible)
                self.assertEqual(fetch.call_args_list[0].args, (INDEX,))
                self.assertTrue(fetch.call_args_list[1].args[0].startswith(INDEX + "?sync="))
        with patch.object(sync, "fetch", return_value=listing(10, 9, 8)) as fetch:
            sync.published_links(2026, eligible)
            fetch.assert_called_once_with(INDEX)

    def test_refresh_never_discards_good_listing(self):
        for fallback in [listing(), b"<h1>Top 25 Cigars of 2025</h1>", OSError("unavailable")]:
            with patch.object(sync, "fetch", side_effect=[listing(10), fallback]):
                self.assertEqual(list(sync.published_links(2026, {10, 9, 8}).values()), [10])

    def test_classic_link_advances_only_with_published_reviews(self):
        ranks = set()
        self.assertIsNone(sync.classic_release(ranks))
        for day in sync.CALENDAR["days"]:
            ranks.add(day["ranks"][0])
            if len(day["ranks"]) > 1:
                self.assertEqual(sync.classic_release(ranks), day["date"] + "-1")
            ranks.update(day["ranks"])
            self.assertEqual(sync.classic_release(ranks), day["date"])
        with TemporaryDirectory() as folder:
            home = Path(folder) / "index.html"
            home.write_text(f'<a href="{INDEX}"></a><noscript><a href="{INDEX}"></a></noscript>'
                            f'<a href="{BASE}/top25/2025"></a>')
            for release, count in [("2026-12-14", 3), ("2026-12-15-1", 4), ("2026-12-15", 6)]:
                sync.update_classic_links(home, release, count)
                self.assertEqual(home.read_text().count(f'href="{INDEX}?release={release}&amp;published={count}"'), 2)
                self.assertEqual([a.get("href") for a in sync.page(home.read_bytes()).xpath("//a")][:2],
                                 [f"{INDEX}?release={release}&published={count}"] * 2)
                self.assertIn(f'href="{BASE}/top25/2025"', home.read_text())

    def test_resume_corrections_and_idempotence(self):
        def addr(rank): return BASE + f"/top25cigar/cigar-{rank}-2026"
        responses = {INDEX: listing(10, 9, 1), addr(10): article(10), addr(9): b"Unavailable"}

        def photo(cigar, year, temp, output):
            cigar["profile"] = f"editions/{year}/photos/{cigar['rank']}.webp"
            (temp / (str(cigar["rank"]) + ".webp")).write_bytes(b"image")

        def fetch(url):
            if url.startswith(INDEX + "?sync="):
                return responses[INDEX]
            return responses[url]

        with TemporaryDirectory() as folder, patch.object(sync, "fetch", side_effect=fetch), patch.object(sync, "save_photo", photo):
            dest = Path(folder)
            def run(): return sync.synchronize(2026, dest, date(2026,12,14))
            def records(): return json.loads((dest / "manifest.json").read_text())["cigars"]
            self.assertEqual(run(), 1)
            self.assertEqual([r["rank"] for r in records()], [10])
            product = "https://www.neptunecigar.com/cigars/exact-product"
            responses[addr(10)] = article(10, score=96, film=True, retailer=f'<p><a data-retailer="neptune" href="{product}">Buy now</a></p>')
            responses[addr(9)] = article(9)
            self.assertEqual(run(), 0)
            last = records()[-1]
            self.assertEqual((last["score"],last["by"],last["video"],last["note"]),
                             (96,"Writer","ATPqLxY3",["First complete paragraph.","Second."]))
            self.assertEqual(last["neptuneUrl"], product)
            before = (dest / "manifest.json").stat().st_mtime_ns
            self.assertEqual(run(), 0)
            self.assertEqual(before, (dest / "manifest.json").stat().st_mtime_ns)
            replacement = product + "-correct-size"
            responses[addr(10)] = article(10, retailer=f'<p><a href="{replacement}">Buy now at Neptune Cigars ↗</a></p>')
            self.assertEqual(run(), 0)
            self.assertEqual(records()[-1]["neptuneUrl"], replacement)
            responses[addr(10)] = article(10)
            self.assertEqual(run(), 0)
            self.assertIsNone(records()[-1]["neptuneUrl"])
            responses[INDEX] = listing()
            self.assertEqual(run(), 0)
            self.assertEqual(len(records()), 2)

    def test_wrong_product_is_skipped_only_for_its_review(self):
        wrong = "https://www.neptunecigar.com/cigars/other-size/?src=old"
        correct = "https://www.neptunecigar.com/cigars/right-size"
        def offer(rank, url):
            return article(rank, retailer=f'<a data-retailer="neptune" href="{url}">Buy now</a>')

        def photo(cigar, year, temp, output):
            cigar["profile"] = f"editions/{year}/photos/{cigar['rank']}.webp"

        links = {BASE + f"/top25cigar/cigar-{r}-2026": r for r in (13, 15, 20)}
        pages = {url: offer(rank, wrong) for url, rank in links.items()}
        with TemporaryDirectory() as folder:
            dest = Path(folder)
            config = dest / "neptune.json"
            config.write_text(json.dumps({
                "2026": {"cigar-15-2026": correct + "?src=confirmed"},
                "rejectedPaths": {f"cigar-{r}-2026": "/cigars/other-size" for r in (15, 20)}
            }))
            def run():
                with patch.object(sync, "CONFIG", config), patch.object(sync, "published_links", return_value=links), \
                     patch.object(sync, "fetch", side_effect=pages.__getitem__), patch.object(sync, "save_photo", photo):
                    self.assertEqual(sync.synchronize(2026, dest, date(2026, 12, 18)), 0)
                return json.loads((dest / "manifest.json").read_text())["cigars"]

            original, fallback, pending = run()
            self.assertEqual(original["neptuneUrl"], wrong)
            self.assertNotIn("neptuneUrl", fallback)
            self.assertNotIn("neptuneUrl", pending)
            pages[BASE + "/top25cigar/cigar-15-2026"] = offer(15, correct)
            pages[BASE + "/top25cigar/cigar-20-2026"] = offer(20, correct + "?src=replacement")
            _, updated, available = run()
            self.assertEqual(updated["neptuneUrl"], correct + "?src=confirmed")
            self.assertEqual(available["neptuneUrl"], correct + "?src=replacement")

    def test_store_specific_product(self):
        ok = "https://www.neptunecigar.com/cigars/exact-product"
        self.assertEqual(product_url(ok), ok)
        for bad in [BASE, "https://www.neptunecigar.com/", "https://other.example/cigars/foo",
                    "https://www.neptunecigar.com/cigar/collection",
                    "https://www.neptunecigar.com@other.example/cigars/foo"]:
            with self.assertRaises(ValueError):
                product_url(bad)

    def test_neptune_tracking_matches_the_exact_product(self):
        product = "https://www.neptunecigar.com/cigars/specific-size"
        confirmed = product + "?src=CA601Maduro"
        self.assertEqual(with_confirmed_tracking(product, confirmed), confirmed)
        self.assertEqual(with_confirmed_tracking(product + "?box=10#detail", confirmed),
                         product + "?box=10&src=CA601Maduro#detail")
        for changed in [None, product + "-other", product + "?src=new", product.replace("www.", "")]:
            self.assertEqual(with_confirmed_tracking(changed, confirmed), changed)
        self.assertEqual(with_confirmed_tracking(product, None), product)

    def test_retailer_requires_an_intentional_2026_review_button(self):
        product = "https://www.neptunecigar.com/cigars/confirmed"
        logo = '<a href="https://www.neptunecigar.com/">Presented by Neptune Cigars</a>'
        marked = f'<a data-retailer="neptune" href="{product}">Buy now</a>'
        source = BASE + "/top25cigar/example-2026"
        separate_ad = b"<main><article>" + article(10) + b"</article><aside>" + marked.encode() + b"</aside></main>"
        self.assertNotIn("neptuneUrl", sync.review(separate_ad, 2026, source))
        self.assertNotIn("neptuneUrl", sync.review(article(10, retailer=logo), 2026, source))
        self.assertNotIn("neptuneUrl", sync.review(article(10, year=2025, retailer=marked), 2025, source))
        for markup in [marked + marked.replace(product, product+"-other"), marked.replace(product, BASE)]:
            self.assertIsNone(sync.review(article(10, retailer=markup), 2026, source)["neptuneUrl"])
        with self.assertRaisesRegex(ValueError, "only to the 2026 edition"):
            set_link(2025, 10, product)


if __name__ == "__main__":
    unittest.main()
