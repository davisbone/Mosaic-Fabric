"""Export the prototype to an MP4 for Google Slides.

Renders index.html frame-by-frame in headless Chromium at 1920x1080 and
encodes H.264 with ffmpeg. Output: prototype/out/mosaic-fabric-prototype.mp4

Setup (once):
    python3 -m venv .venv && .venv/bin/pip install playwright imageio-ffmpeg
    .venv/bin/playwright install chromium
Run:
    .venv/bin/python prototype/record.py            # full video, 30 fps
    .venv/bin/python prototype/record.py --loops 2  # play the story twice
    .venv/bin/python prototype/record.py --stills   # one PNG per scene (for review)
    .venv/bin/python prototype/record.py --colorway mit   # MIT onesie colorway
"""
import argparse
import subprocess
from pathlib import Path

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--loops", type=int, default=1)
    ap.add_argument("--stills", action="store_true")
    ap.add_argument("--colorway", default="", help="colorway name from config.js, e.g. mit")
    ap.add_argument("--out", default="")
    a = ap.parse_args()
    OUT.mkdir(exist_ok=True)
    suffix = (f"-{a.colorway}" if a.colorway else "") + (f"-{a.loops}x" if a.loops > 1 else "")
    a.out = a.out or str(OUT / f"mosaic-fabric-prototype{suffix}.mp4")
    query = "?record" + (f"&colorway={a.colorway}" if a.colorway else "")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto((HERE / "index.html").as_uri() + query)
        page.wait_for_function("window.MOSAIC && document.fonts.status === 'loaded'")
        page.wait_for_timeout(300)
        total = page.evaluate("window.MOSAIC.TOTAL")
        stage = page.locator("#stage")

        if a.stills:
            scenes = page.evaluate("window.MOSAIC.scenes.map(s => [s.id, s.start, s.end])")
            for sid, s, e in scenes:
                for k, frac in enumerate((0.45, 0.85)):
                    page.evaluate(f"window.renderAt({s + (e - s) * frac})")
                    path = OUT / f"still{suffix}-{sid}-{k}.png"
                    stage.screenshot(path=str(path))
                    print(path)
            browser.close()
            return

        n = int(round(total * a.loops * a.fps))
        ff = subprocess.Popen(
            [imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
             "-f", "image2pipe", "-framerate", str(a.fps), "-c:v", "png", "-i", "-",
             "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
             "-movflags", "+faststart", a.out],
            stdin=subprocess.PIPE,
        )
        for i in range(n):
            page.evaluate(f"window.renderAt({i / a.fps})")
            ff.stdin.write(stage.screenshot(type="png"))
            if i % (a.fps * 5) == 0:
                print(f"frame {i}/{n}", flush=True)
        ff.stdin.close()
        ff.wait()
        browser.close()
    print("wrote", a.out)


if __name__ == "__main__":
    main()
