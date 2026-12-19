#!/usr/bin/env python3
"""Embed Vazirmatn woff2 as base64 data-URIs into any project HTML — standalone output."""
import base64, re, sys, pathlib

WOFF = pathlib.Path("/home/z/my-project/public/fonts")
WEIGHTS = {
    "400": "Vazirmatn-Regular.woff2",
    "500": "Vazirmatn-Medium.woff2",
    "600": "Vazirmatn-SemiBold.woff2",
    "700": "Vazirmatn-Bold.woff2",
    "900": "Vazirmatn-Black.woff2",
}

def embed(html_path: str):
    html = pathlib.Path(html_path)
    text = html.read_text(encoding="utf-8")
    pattern = re.compile(r"@font-face\s*\{[^}]*\}\s*", re.MULTILINE)
    faces = []
    for w, fname in WEIGHTS.items():
        b64 = base64.b64encode((WOFF / fname).read_bytes()).decode("ascii")
        faces.append(
            "@font-face { font-family:'Vazirmatn'; "
            f"src:url(data:font/woff2;base64,{b64}) format('woff2'); "
            f"font-weight:{w}; font-style:normal; font-display:swap; }}"
        )
    n = len(pattern.findall(text))
    text = pattern.sub("", text, count=n)
    text = text.replace("<style>", "<style>\n" + "\n".join(faces) + "\n", 1)
    html.write_text(text, encoding="utf-8")
    kb = html.stat().st_size / 1024
    print(f"OK {html.name} → {kb:.0f} KB | embedded {len(faces)} | leftover ttf refs: {text.count('.ttf') + text.count('fonts-ttf')}")

for f in sys.argv[1:]:
    embed(f)
