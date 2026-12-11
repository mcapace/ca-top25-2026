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


def collect_module(path, imports):
    name = "ca-top25/" + path.relative_to(ROOT).as_posix()
    if name in imports:
        return name
    imports[name] = ""

    def import_name(match):
        dependency = (path.parent / match[1]).resolve()
        return json.dumps(collect_module(dependency, imports))

    source = re.sub(r'"(\.{1,2}/[^"]+\.js)"', import_name, path.read_text(encoding="utf-8"))
    imports[name] = data_url(source.encode("utf-8"), "text/javascript")
    return name


def stylesheet(path):
    css = path.read_text(encoding="utf-8")
    return re.sub(r"url\(([^)]+)\)", lambda m: f'url("{asset(path.parent / m[1])}")', css)


def build():
    html = (ROOT / "2025/index.html").read_text(encoding="utf-8")
    # The downloadable edition works offline and does not send analytics.
    html = re.sub(r"^ *<!-- (Google Tag Manager(?: \(noscript\))?) -->.*?<!-- End \1 -->\n",
                  "", html, flags=re.MULTILINE | re.DOTALL)
    # Inline assets need no preload or additional requests.
    html = re.sub(r'  <link rel="preload"[^>]*>\n', "", html)
    html = re.sub(r'<link rel="stylesheet" href="/?([^"]+)">',
                  lambda m: "<style>" + stylesheet(ROOT / m[1]) + "</style>", html)
    html = re.sub(r'src="/?((?:assets|passage)/[^"]+\.(?:png|webp))"',
                  lambda m: 'src="' + asset(ROOT / m[1]) + '"', html)
    html = re.sub(r'<script defer src="/?([^"]+)"></script>',
                  lambda m: "<script>" + (ROOT / m[1]).read_text(encoding="utf-8") + "</script>", html)

    dynamic = ["passage/lounge.webp", "passage/wall.webp"]
    dynamic.extend(f"assets/process/step{step}.png" for step in range(1, 5))
    dynamic.extend(f"editions/2025/films/{rank:02}.webp" for rank in range(1, 11))
    for rank in range(1, 26):
        directory = "assets/hi/" if rank <= 2 else "assets/"
        dynamic.extend(f"{directory}{kind}{rank}.webp" for kind in ("k", "b"))
    images = {name: asset(ROOT / name) for name in dynamic}
    images["passage/player.html"] = (ROOT / "passage/player.html").read_text()
    modules = re.compile(r'<script type="module" src="/?([^"]+)"></script>')
    # The reveal and manual viewer share Three.js. Include each module once in the offline file.
    imports = {}
    html = modules.sub(lambda m: '<script type="module">import ' +
                       json.dumps(collect_module(ROOT / m[1], imports)) + ';</script>', html)
    setup = "<script>window.CA_ASSETS=" + json.dumps(images).replace("</", "<\\/") + ";</script>"
    setup += '<script type="importmap">' + json.dumps({"imports": imports}) + "</script>"
    entry_tag = '<script type="module">'
    html = html.replace(entry_tag, setup + entry_tag, 1)
    destination = ROOT / "top25-standalone.html"
    destination.write_text(html, encoding="utf-8")
    print(f"Wrote {destination.name} ({destination.stat().st_size / 1_048_576:.1f} MiB)")


if __name__ == "__main__":
    build()
