"""Import only linked, released editorial pages from Cigar Aficionado's public Top 25."""
import argparse
from datetime import datetime
from fractions import Fraction
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory
from time import sleep, time
from urllib.error import HTTPError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from lxml import html
from PIL import Image

from cutouts import cut
from neptune_link import CONFIG, product_url, with_confirmed_tracking

ROOT = Path(__file__).resolve().parents[1]
PUBLISHER = "https://www.cigaraficionado.com"
CALENDAR = json.loads((ROOT / "editions/2026/calendar.json").read_text())
ZONE = ZoneInfo(CALENDAR["timezone"])
UA = "CigarAficionado-Top25-Beta/1.0 (editorial edition sync)"
MEDIA_HOSTS = {"mshanken.imgix.net", "assets.mshanken.com", "www.cigaraficionado.com",
               "cigaraficionado.com", "s3.amazonaws.com"}
PLAYER = re.compile(r"^https://(?:content\.jwplatform\.com|cdn\.jwplayer\.com)/players/([a-zA-Z0-9]{8})-([a-zA-Z0-9]{8})\.(?:js|html)$")


def allowed(year, today):
    if year == 2025:
        return set(range(1, 26))
    if year != CALENDAR["year"]:
        raise ValueError("Unknown edition")
    return {r for day in CALENDAR["days"] if day["date"] <= today.isoformat() for r in day["ranks"]}


def fetch(url):
    # Space out requests to editorial pages during the release-week polls.
    if url.startswith(PUBLISHER + "/top25cigar/"):
        sleep(2)
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": UA}), timeout=25) as response:
                if urlsplit(response.geturl()).hostname != urlsplit(url).hostname:
                    raise ValueError("Unexpected redirect for " + url)
                return response.read()
        except HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except OSError:
            if attempt == 2:
                raise
        sleep(2 ** attempt)


def page(raw):
    return html.fromstring(raw, parser=html.HTMLParser(encoding="utf-8"))


def clean(node):
    return " ".join(node.text_content().split())


def index_links(raw, year, eligible):
    doc = page(raw)
    headings = [clean(h) for h in doc.xpath("//h1")]
    canonical = doc.xpath('//link[@rel="canonical"]/@href')
    archive = "Top 25 Archive" in headings and canonical and urlsplit(canonical[0]).path.rstrip("/") == f"/top25/{year}"
    if not archive and not any(re.search(rf"\bTop 25 Cigars of {year}\b", h, re.I) for h in headings):
        raise ValueError("Legacy page does not identify the requested Top 25 edition")
    links = {}
    for anchor in doc.xpath('//a[contains(@href, "/top25cigar/")]'):
        url = urlsplit(urljoin(PUBLISHER, anchor.get("href")))
        if url.scheme != "https" or url.hostname != "www.cigaraficionado.com":
            continue
        if not re.fullmatch(r"/top25cigar/[\w%-]+", url.path.rstrip("/")):
            continue
        # Related stories and navigation can point at a previous year's edition.
        slug_year = re.search(r"-(20\d\d)/?$", url.path)
        if slug_year and int(slug_year[1]) != year:
            continue
        cards = anchor.xpath('ancestor::*[contains(concat(" ",normalize-space(@class)," "), " top25-thumbs_item ")][1]')
        if not cards and not slug_year:
            continue
        number = re.search(r"(?:^|\s)top25-thumbs_item-(\d+)\b", cards[0].get("class", "")) if cards else None
        rank = int(number[1]) if number else None
        if eligible and (rank is None or rank in eligible):
            links[PUBLISHER + url.path.rstrip("/")] = rank
    return links


def published_links(year, eligible):
    url = f"{PUBLISHER}/top25/{year}"
    links = index_links(fetch(url), year, eligible)
    if year != 2026 or eligible.issubset(links.values()):
        return links
    # A cached countdown or yesterday's index can still respond with HTTP 200.
    # Keep the importer's pre-release checks out of the cache used by readers.
    try:
        fresh = index_links(fetch(f"{url}?sync={int(time()) // 300}"), year, eligible)
    except (OSError, ValueError) as error:
        print(f"Could not refresh the public index ({error}). Using the original listing.", file=sys.stderr)
        return links
    if len(fresh) > len(links):
        print(f"Refreshed public index lists {len(fresh)} eligible reviews instead of {len(links)}.")
        return fresh
    return links


def classic_release(ranks):
    """Give each published group its own cache key, even if it arrives in parts."""
    for day in reversed(CALENDAR["days"]):
        published = ranks.intersection(day["ranks"])
        if published:
            if len(published) == len(day["ranks"]):
                return day["date"]
            return f"{day['date']}-{len(published)}"
    return None


def update_classic_links(home, release, published):
    # Keep the initial HTML and the no-JavaScript link in step with the manifest.
    base = f"{PUBLISHER}/top25/2026"
    source = home.read_text()
    updated = re.sub(r'href="' + re.escape(base) + r'(?:\?release=[\d-]+(?:&amp;published=\d+)?)?"',
                     f'href="{base}?release={release}&amp;published={published}"', source)
    if updated != source:
        home.write_text(updated)


def neptune_offer(doc):
    # The legacy title, specifications and story share the review column. Its ad rail is outside.
    columns = doc.xpath('//h1[contains(@class,"top25-detail-title")]/parent::*')
    if not columns:
        return {}
    recognized = False
    urls = set()
    for anchor in columns[0].xpath('.//a'):
        label = clean(anchor).rstrip(" ↗→").casefold()
        if anchor.get("data-retailer") != "neptune" and label != "buy now at neptune cigars":
            continue
        recognized = True
        try:
            urls.add(product_url((anchor.get("href") or "").strip()))
        except ValueError:
            pass
        # If the CMS puts the button in the rich text, keep it out of the review and byline.
        anchor.drop_tree()
    if not recognized:
        return {}
    if len(urls) > 1:
        print("Conflicting Neptune product links on " + clean(columns[0].xpath(".//h1")[0]), file=sys.stderr)
    return {"neptuneUrl": urls.pop() if len(urls) == 1 else None}


def review(raw, year, source):
    doc = page(raw)
    def one(selector):
        nodes = doc.xpath(selector)
        return clean(nodes[0]) if nodes else ""
    if one('//*[@class="top25-detail-year"]') != str(year):
        raise ValueError("Review has a different edition")
    name = one('//h1[contains(@class,"top25-detail-title")]')
    fields = {}
    for row in doc.xpath('//*[contains(@class,"top25-detail-attributes")]/div[strong]'):
        label = clean(row.find("strong"))
        fields[label.rstrip(":").lower()] = clean(row)[len(label):].strip()
    rank, score = int(fields["rank"]), int(fields["rating"])
    if not 1 <= rank <= 25 or not 1 <= score <= 100 or not name:
        raise ValueError("Missing or invalid rating identity")
    offer = neptune_offer(doc) if year == 2026 else {}
    paras = [clean(n) for n in doc.xpath('//*[contains(@class,"top25-detail-body")]/p') if clean(n)]
    by = paras.pop().lstrip("—–- ").strip() if paras and re.match(r"^[—–-]\s*\S", paras[-1]) else None
    if not paras:
        raise ValueError("Missing review text")
    imgs = doc.xpath('//figure[contains(@class,"top25-detail-cigar")]/img/@src')
    photo = urljoin(PUBLISHER, imgs[0]) if imgs else ""
    image_url = urlsplit(photo)
    if (image_url.scheme != "https" or image_url.hostname not in MEDIA_HOSTS
            or any(x in image_url.path.lower() for x in ("silo-", "no-thumbnail", "placeholder"))):
        raise ValueError("Missing published cigar photograph")
    cigar = {"rank": rank, "slug": source.rsplit("/", 1)[1], "name": name, "score": score,
             "note": paras, "by": by, "source": source, "imageSource": photo, **offer}
    for key, field in {"maker": "made by", "country": "factory location", "dimensions": "dimensions",
                       "filler": "filler", "binder": "binder", "wrapper": "wrapper", "strength": "strength",
                       "priceText": "price"}.items():
        if fields.get(field):
            cigar[key] = fields[field]
    size = re.fullmatch(r'([\d /\.]+)["″]\s*by\s*(\d+)\s*ring gauge', fields.get("dimensions", ""), re.I)
    if size:
        cigar["len"] = float(sum(Fraction(n) for n in size[1].split()))
        cigar["ring"] = int(size[2])
    if rank <= 10:
        for src in doc.xpath('//*[contains(@class,"video-player-container")]//script/@src | //iframe/@src'):
            match = PLAYER.fullmatch(urljoin(PUBLISHER, src).split("?")[0])
            if match:
                cigar["video"], cigar["player"] = match.groups()
                break
    return cigar


def save_photo(cigar, year, temp, output):
    raw = fetch(cigar["imageSource"])
    name = f"{cigar['rank']:02}-{sha256(raw).hexdigest()[:16]}.webp"
    destination = temp / name
    previous = output / "photos" / name
    if not previous.is_file():
        with Image.open(BytesIO(raw)) as im:
            if not (im.width >= 200 and im.height >= 40 and im.width * im.height <= 30_000_000):
                raise ValueError("Unexpected photograph dimensions")
            im.thumbnail((1800, 1000))
            # Apply the studio cutout only to horizontal white-background plates.
            rgb = im.convert("RGB")
            corners = [rgb.getpixel((x, y)) for x in (0, rgb.width-1) for y in (0, rgb.height-1)]
            if "A" in im.getbands() and im.getchannel("A").getextrema()[0] == 0:
                im.save(destination, "WEBP", quality=93)
            elif im.width >= im.height * 2 and all(min(color) >= 235 for color in corners):
                plate = temp / "studio.png"
                rgb.save(plate)
                cut(plate, destination)
            else:
                rgb.save(destination, "WEBP", quality=93)
    with Image.open(previous if previous.is_file() else destination) as ready:
        cigar["relief"] = "A" in ready.getbands() and ready.getchannel("A").getextrema()[0] == 0
    cigar["profile"] = f"editions/{year}/photos/{name}"


def synchronize(year, output, today, check=False):
    eligible = allowed(year, today)
    links = published_links(year, eligible)
    manifest = output / "manifest.json"
    previous = json.loads(manifest.read_text()) if manifest.exists() else {"year": year, "cigars": []}
    if previous.get("year") != year:
        raise ValueError("Destination belongs to another edition")
    records = {c["rank"]: c for c in previous["cigars"]}
    partner = json.loads(CONFIG.read_text()) if year == 2026 else {}
    confirmed = partner.get(str(year), {})
    rejected = partner.get("rejectedPaths", {})
    output.mkdir(parents=True, exist_ok=True)
    failures, changes, collisions, seen = [], {}, set(), {}
    with TemporaryDirectory(dir=output, prefix=".import-") as staging:
        temp = Path(staging)
        for url, advertised in links.items():
            try:
                c = review(fetch(url), year, url)
                rank = c["rank"]
                if rank not in eligible:
                    continue
                if advertised is not None and advertised != rank:
                    raise ValueError("Listing and review ranks disagree")
                if rank in seen and seen[rank] != url:
                    collisions.add(rank)
                    raise ValueError(f"Two reviews claim rank {rank}")
                seen[rank] = url
                previous_cigar = records.get(rank, {})
                if year == 2026 and previous_cigar.get("slug") == c["slug"] and "neptuneUrl" in previous_cigar:
                    # Removing the button on a verified legacy page also withdraws the beta link.
                    c.setdefault("neptuneUrl", None)
                if c.get("neptuneUrl"):
                    # A cached Classic page can still advertise the wrong size. Omit
                    # that exact pairing so the Lounge can use a confirmed fallback.
                    if urlsplit(c["neptuneUrl"]).path.rstrip("/") == rejected.get(c["slug"]):
                        del c["neptuneUrl"]
                    else:
                        c["neptuneUrl"] = with_confirmed_tracking(c["neptuneUrl"], confirmed.get(c["slug"]))
                if c.get("video"):
                    if records.get(rank, {}).get("video") == c["video"] and records[rank].get("duration"):
                        c["duration"] = records[rank]["duration"]
                    else:
                        try:
                            video = json.loads(fetch("https://cdn.jwplayer.com/v2/media/" + c["video"]))["playlist"][0]
                            if video.get("mediaid") == c["video"] and isinstance(video.get("duration"), (float, int)):
                                c["duration"] = round(video["duration"])
                        except (KeyError, IndexError, ValueError, OSError):
                            pass
                save_photo(c, year, temp, output)
                changes[rank] = c
            except HTTPError as exc:
                failures.append(f"{url}: {exc} fetching from {urlsplit(exc.url).hostname}")
            except (ValueError, KeyError, OSError) as exc:
                failures.append(f"{url}: {exc}")
        for rank in collisions:
            changes.pop(rank, None)
        records.update(changes)
        payload = {"year": year, "cigars": [records[r] for r in sorted(records)]}
        release = classic_release(set(records)) if year == 2026 else None
        if release:
            payload["classicRelease"] = release
        if not check:
            for c in changes.values():
                name = c["profile"].split("/")[-1]
                photo = temp / name
                if photo.exists():
                    (output / "photos").mkdir(exist_ok=True)
                    photo.replace(output / "photos" / name)
            if previous != payload or not manifest.exists():
                staged = temp / "manifest.json"
                staged.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
                staged.replace(manifest)
            if release and output.resolve() == ROOT / "editions" / "2026":
                update_classic_links(ROOT / "index.html", release, len(records))
    if eligible and not links:
        print("The index currently lists no eligible reviews. Previously published entries were retained.")
    print(f"{year}: {len(links)} linked reviews checked, {len(records)}/25 available, "
          f"{sum(bool(c.get('video')) for c in records.values())} Top 10 films, {len(failures)} errors.")
    for error in failures:
        print(error, file=sys.stderr)
    return 1 if failures else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", type=int, choices=[2025, 2026], default=2026)
    parser.add_argument("--output", type=Path, help="Destination edition directory")
    parser.add_argument("--check", action="store_true", help="Validate all data and photos without publishing")
    args = parser.parse_args()
    sys.exit(synchronize(args.year, args.output or ROOT / "editions" / str(args.year),
                         datetime.now(ZONE).date(), args.check))
