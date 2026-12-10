# Mosaic Fabric: app prototype

A 32-second animated prototype that plays behind the team during the pitch:

1. **Live vitals:** heart rate from the brachial fiber, breathing, skin temperature, position and sleep stage.
2. **Whole-body AI:** five fibers vote on what a movement was, so a normal startle doesn't trigger a false alarm (56–76% accuracy for one fiber vs. 95% networked; Gupta et al., *Nature* 2025).
3. **Family circle:** the baby rolls onto their side, and a calm alert goes to the chosen caregivers, with a delivery log.
4. **Camera link:** the onesie battery is empty, but the mosaic weave still lets an existing baby camera ("Baby Cam Co.", a made-up brand) read breathing.
5. **Morning:** the night's sleep stages, plus washable, stretchable and lightweight fiber facts.

All data is simulated.

**Two colorways:** `original` (blush/coral) and `mit` (cardinal-red "MIT Future Grad" onesie on a white page). Each one changes the onesie image and the whole palette. Choose one with `colorway` in `config.js`, add `?colorway=mit` or `#mit` to the page URL, or press **C** in the browser preview to switch.

## Files

| File | What it is |
|---|---|
| `config.js` | **Edit this.** All wording, numbers, scene lengths, caregiver names, colorways |
| `index.html` / `styles.css` / `app.js` | Layout, styling, animation engine |
| `assets/onesie.png`, `assets/onesie-mit.png` | Onesies cut out from our product renders (original and MIT) |
| `record.py` | Exports the MP4 |
| `out/` | Rendered video (git-ignored; share it through Google Drive) |

## Preview

Open `index.html` in Chrome. **Space** pauses, **← / →** step through scenes, **1–5** jump to a scene, **C** switches colorway.

## Re-export the video after editing `config.js`

```bash
# once
python3 -m venv .venv
.venv/bin/pip install playwright imageio-ffmpeg
.venv/bin/playwright install chromium

# each time (about 3 minutes)
.venv/bin/python prototype/record.py              # → prototype/out/mosaic-fabric-prototype.mp4
.venv/bin/python prototype/record.py --loops 2   # → …-2x.mp4
.venv/bin/python prototype/record.py --colorway mit             # → …-mit.mp4
.venv/bin/python prototype/record.py --colorway mit --loops 2   # → …-mit-2x.mp4
.venv/bin/python prototype/record.py --stills     # one PNG per scene, for quick review
```

## Put it in Google Slides

1. Upload the MP4 to Google Drive.
2. Share it: **Anyone with the link → Viewer**, or with everyone who might present from the shared deck. Otherwise the video shows "You need access" for them.
3. In Slides, choose **Insert → Video → Google Drive**, then pick the file and stretch it to fill the slide (16:9).
4. Under **Format options → Video playback**, choose **Play (automatically)**.
5. Give Drive a few minutes to process the upload, then test it in **Present** mode on the projector laptop. Google Slides can't loop a video, so use the 2× version if the slide stays up for more than 30 seconds.
