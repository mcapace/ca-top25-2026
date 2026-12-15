"""Manage a confirmed fallback Neptune product link for a published 2026 review."""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, urlencode, urlsplit

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "partners/neptune.json"


def product_url(address):
    url = urlsplit(address)
    if (url.scheme != "https" or url.netloc not in {"neptunecigar.com", "www.neptunecigar.com"}
            or not re.fullmatch(r"/cigars/[^/]+/?", url.path)):
        raise ValueError("Use the confirmed HTTPS Neptune /cigars/ product URL")
    return address


def with_confirmed_tracking(address, confirmed):
    """Restore a missing source code only for the same confirmed product."""
    if not address or not confirmed or address == confirmed:
        return address
    current = urlsplit(address)
    tracked = urlsplit(confirmed)
    if (current.scheme, current.netloc, current.path) != (tracked.scheme, tracked.netloc, tracked.path):
        return address
    sources = parse_qs(tracked.query).get("src", [])
    if len(sources) != 1 or "src" in parse_qs(current.query, keep_blank_values=True):
        return address
    query = (current.query + "&" if current.query else "") + urlencode({"src": sources[0]})
    return current._replace(query=query).geturl()


def set_link(year, rank, address):
    if year != 2026:
        raise ValueError("Neptune’s presenting sponsorship applies only to the 2026 edition")
    cigars = json.loads((ROOT / "editions/2026/manifest.json").read_text())["cigars"]
    record = next((c for c in cigars if c["rank"] == rank), None)
    if record is None:
        raise ValueError(f"No published {year} review at rank {rank}")
    if address and "neptuneUrl" in record:
        raise ValueError("Update the Neptune product URL on this cigar’s legacy review")
    links = json.loads(CONFIG.read_text())
    products = links.setdefault(str(year), {})
    if products.get(record["slug"]) == address:
        return
    if address:
        products[record["slug"]] = product_url(address)
    else:
        products.pop(record["slug"], None)
    links["revision"] = links.get("revision", 0) + 1
    CONFIG.write_text(json.dumps(links, indent=2, sort_keys=True, ensure_ascii=False) + "\n")
    print(f"{year} No. {rank}: {record['name']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--year", type=int, choices=[2026], default=2026)
    parser.add_argument("--rank", type=int, required=True, choices=range(1, 26), metavar="1…25")
    choice = parser.add_mutually_exclusive_group(required=True)
    choice.add_argument("--url")
    choice.add_argument("--remove", action="store_true")
    args = parser.parse_args()
    try:
        set_link(args.year, args.rank, args.url)
    except ValueError as error:
        parser.error(str(error))
