# Mosaic Fabric

A newborn onesie woven with stretchable, machine-washable computing fibers that monitor heart rate, breathing, skin temperature, movement, position and sleep. The fibers work with a companion app and with existing baby cameras. This repository holds the visual prototype for the course pitch.

## App prototype (`prototype/`)

A 32-second animated walkthrough that plays behind the team on the pitch slide. It has five scenes:

1. Live vitals
2. Whole-body AI (fibers vote together to avoid false alarms)
3. Family circle alerts
4. Camera link (the mosaic weave lets a camera read breathing with no battery)
5. Morning summary

All data is simulated. There are two colorways: the original blush/coral onesie and an MIT cardinal-red onesie (`--colorway mit`).

- **Preview:** open `prototype/index.html` in Chrome. Space pauses; the arrow keys or 1–5 jump between scenes.
- **Edit:** all wording, numbers, names and timing are in `prototype/config.js`.
- **Export video:** run `.venv/bin/python prototype/record.py`, adding `--colorway mit` for the MIT version. Setup steps are in [`prototype/README.md`](prototype/README.md).
- **Google Slides:** upload the MP4 to Drive, share it as "Anyone with the link → Viewer", then use **Insert → Video → Google Drive** and set playback to **Play (automatically)**. Slides can't loop a video, so use the 2× export if the slide stays up longer than about 30 seconds.

Rendered videos (`prototype/out/`) and course reference materials are git-ignored. Share them through Google Drive.

Technical basis: Gupta et al., "A single-fibre computer enables textile networks and distributed inference," *Nature* 639, 79–86 (2025).
