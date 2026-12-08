"""Bundle the lounge, its local typeface and its public 2025 photography for offline viewing."""

import base64
import json
import mimetypes
import re
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def data_url(content, mime):
    return f"data:{mime};base64," + base64.b64encode(content).decode("ascii")


@cache
def asset(path):
    mime = mimetypes.guess_type(path)[0] or "application/octet-stream"
    return data_url(path.read_bytes(), mime)


@cache
def module(path):
    source = path.read_text(encoding="utf-8")

    def import_url(match):
        dependency = (path.parent / match[1]).resolve()
        return json.dumps(module(dependency))

    source = re.sub(r'"(\.{1,2}/[^"]+\.js)"', import_url, source)
    return data_url(source.encode("utf-8"), "text/javascript")


def stylesheet(path):
    css = path.read_text(encoding="utf-8")
    return re.sub(r"url\(([^)]+)\)", lambda m: f'url("{asset(path.parent / m[1])}")', css)


def build():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    # Inline assets need no preload or additional requests.
    html = re.sub(r'  <link rel="preload"[^>]*>\n', "", html)
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">',
                  lambda m: "<style>" + stylesheet(ROOT / m[1]) + "</style>", html)
    html = re.sub(r'src="((?:assets|passage)/[^"]+\.(?:png|webp))"',
                  lambda m: 'src="' + asset(ROOT / m[1]) + '"', html)
    html = re.sub(r'<script defer src="([^"]+)"></script>',
                  lambda m: "<script>" + (ROOT / m[1]).read_text(encoding="utf-8") + "</script>", html)

    dynamic = ["passage/lounge.webp", "passage/wall.webp"]
    for rank in range(1, 26):
        directory = "assets/hi/" if rank <= 2 else "assets/"
        dynamic.extend(f"{directory}{kind}{rank}.webp" for kind in ("k", "b"))
    images = {name: asset(ROOT / name) for name in dynamic}
    modules = re.compile(r'<script type="module" src="([^"]+)"></script>')
    html = modules.sub(lambda m: "<script>window.CA_ASSETS=" + json.dumps(images) +
                       ';</script><script type="module" src="' + module(ROOT / m[1]) + '"></script>', html)
    destination = ROOT / "top25-standalone.html"
    destination.write_text(html, encoding="utf-8")
    print(f"Wrote {destination.name} ({destination.stat().st_size / 1_048_576:.1f} MiB)")


if __name__ == "__main__":
    build()
