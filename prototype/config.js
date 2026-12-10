/*
 * ============================================================
 *  MOSAIC FABRIC — PROTOTYPE CONFIG  (edit me!)
 * ============================================================
 *  Everything a teammate is likely to want to change lives here:
 *  wording, numbers, timing, names, colors.
 *
 *  How to preview a change: save this file, then refresh index.html
 *  in Chrome. To re-export the video, see prototype/README.md.
 *
 *  Rules of thumb:
 *   - Keep text inside the quotes. Keep the commas at line ends.
 *   - Durations are in seconds. The video length = sum of scene durations.
 * ============================================================
 */
window.MOSAIC_CONFIG = {
  brand: {
    name: "Mosaic Fabric",
    tagline: "App prototype",
    disclaimer: "Simulated data · wellness concept, not a medical device",
  },

  // Fictional partner camera company (do NOT use a real brand's name or look).
  partner: {
    name: "Baby Cam Co.",
    room: "Nursery",
  },

  // Name for the people who get alerts (parents, grandparents, nanny...).
  // Used on the tab bar, the alert sheet and the morning summary.
  circleName: "Family circle",

  // Show the caption line along the bottom? (true / false)
  showCaptions: true,
  // Show the 1–5 scene chips in the top-right? (true / false)
  showSceneChips: true,

  // Temperature units: "F" or "C"
  tempUnit: "F",

  // Baseline (simulated) readings while asleep. Newborn-typical ranges.
  vitals: {
    heartRate: 128,       // beats per minute
    breathingRate: 38,    // breaths per minute
    skinTempC: 36.6,      // stored in °C; shown in tempUnit
  },

  // The story, in order. Each scene plays for `duration` seconds.
  // `caption` shows along the bottom; `chip` is the short label top-right.
  scenes: [
    {
      id: "live",
      clock: "2:11",   // time shown on the phone
      duration: 6.5,
      chip: "Live vitals",
      caption: "Heart rate from the brachial fiber, plus breathing, skin temperature, position and sleep stage, all live",
    },
    {
      id: "network",
      clock: "2:12",   // time shown on the phone
      duration: 7.5,
      chip: "Whole-body AI",
      caption: "Five fibers vote together: a normal startle is recognized, so there's no false alarm",
    },
    {
      id: "alerts",
      clock: "2:14",   // time shown on the phone
      duration: 6.5,
      chip: "Family circle",
      caption: "Rolled onto side → a calm alert to the caregivers you choose, with a full delivery log",
    },
    {
      id: "camera",
      clock: "3:40",   // time shown on the phone
      duration: 6.5,
      chip: "Camera link",
      caption: "Battery empty? The mosaic weave still lets an existing baby camera read breathing",
    },
    {
      id: "summary",
      clock: "6:52",   // time shown on the phone
      duration: 5.5,
      chip: "Morning",
      caption: "Morning summary: the whole night's sleep at a glance, from a onesie you machine-wash",
    },
  ],

  // Scene 2: what each fiber "thinks" happened during the startle.
  // The network combines these with weighted voting (Gupta et al., Nature 2025).
  network: {
    event: "Startle reflex",
    verdict: "Normal movement · no alert",
    consensus: 95, // %
    fibers: [
      { id: "rarm", label: "Right arm", guess: "Distress?", conf: 48 },
      { id: "larm", label: "Left arm", guess: "Startle", conf: 57 },
      { id: "torso", label: "Chest", guess: "Breathing steady", conf: 91 },
      { id: "rleg", label: "Right leg", guess: "Kick", conf: 52 },
      { id: "lleg", label: "Left leg", guess: "Startle", conf: 61 },
    ],
    singleFiberAccuracy: "56–76%",
    networkAccuracy: "95%",
    citation: "Activity classification, 4 limb fibers · Gupta et al., Nature 2025",
  },

  // Scene 3: the alert and who receives it.
  alert: {
    time: "2:14 AM",
    title: "Rolled onto side",
    body: "Breathing steady. Tap to view camera.",
    caregivers: [
      { name: "Parent 1", channel: "Push + sound", status: "Seen 2:14" },
      { name: "Parent 2", channel: "Push", status: "Delivered" },
      { name: "Grandparent", channel: "Morning summary only", status: "Quiet hours" },
      { name: "Night nanny", channel: "Push + sound", status: "Delivered" },
    ],
  },

  // Scene 5: morning summary.
  summary: {
    date: "Last night",
    totalSleep: "9h 48m",
    wakings: 2,
    avgHeartRate: 126,
    avgBreathing: 37,
    note: "Calm night · 1 position alert",
    // Night hypnogram: [stage, minutes]. Stages: "awake" | "active" | "quiet"
    hypnogram: [
      ["awake", 15], ["active", 40], ["quiet", 70], ["active", 45], ["quiet", 60],
      ["awake", 20], ["active", 50], ["quiet", 65], ["active", 40], ["quiet", 55],
      ["awake", 15], ["active", 45], ["quiet", 50], ["active", 35],
    ],
    start: "7:30 PM",
    end: "6:45 AM",
  },

  // Facts shown in the morning scene (from the fiber-computer paper).
  fiberFacts: [
    { big: "10×", small: "machine washes, still working" },
    { big: ">60%", small: "stretch, so it fits a growing baby" },
    { big: "<5 g", small: "per fiber computer" },
  ],

  // ------------------------------------------------------------
  // COLORWAYS: which onesie + palette to show.
  // Pick one here, or add ?colorway=mit to the page URL (or #mit),
  // or export with:  record.py --colorway mit
  // ------------------------------------------------------------
  colorway: "original",

  colorways: {
    // Blush / coral onesie, matched to the original product render.
    original: {
      label: "Original",
      onesieImage: "assets/onesie.png",
      chestOffset: 0,           // move the chest fiber + hub down (px) if a logo is in the way
      colors: {
        bg: "#F7E4DA", bg2: "#FBEDE5", bg3: "#F2D9CD",   // page background gradient
        card: "#FFF9F4", screen: "#FFF7F2",              // cards, phone screen
        ink: "#4A3B32", muted: "#8E776A", muted2: "#A88E80",
        tint: "#FBEEE6", line: "#F3E8E1", sand: "#EBD5C6", sand2: "#CBB8AC",
        coral: "#E5806A", coralDeep: "#CF6450", coralTint: "#FBE1D9", coralTint2: "#F2B39F", // main accent
        teal: "#79C2BA", tealDeep: "#3B958C", tealDark: "#2f6f68",                          // "all good" accent
        tealTint: "#DDF1EE", tealTint2: "#EEF7F5",
        amber: "#E2A13A", warnTint: "#FCE7CF", warnTint2: "#FDF1E4",                        // alerts
        fiberBase: "#FFF6EE", off: "#CDBFB6", off2: "#DCD2CB", off3: "#BFB0A6",            // fibers / powered-off
        shadow: "150,95,70",
      },
    },

    // MIT "Future Grad" cardinal-red onesie on a white page.
    mit: {
      label: "MIT",
      onesieImage: "assets/onesie-mit.png",
      // This render has its fibers drawn on it, so the animated nodes sit on
      // those drawn nodes (pixel positions in onesie-mit.png, 692×750).
      geometry: {
        hub: [345, 293],
        brachial: [553, 173],
        battery: [250, 473],
        fibers: {
          rarm:  [[217, 72], [169, 133], [135, 177], [96, 235]],
          larm:  [[475, 73], [553, 173], [600, 234]],
          torso: [[225, 293], [345, 293], [475, 294]],
          rleg:  [[257, 439], [243, 507], [236, 585], [236, 651]],
          lleg:  [[427, 441], [445, 508], [448, 590], [448, 651]],
        },
      },
      colors: {
        bg: "#FFFFFF", bg2: "#FFFFFF", bg3: "#FFFFFF",   // plain white page
        card: "#FFFFFF", screen: "#FCFAF9",
        ink: "#2E2426", muted: "#7A6D6F", muted2: "#A0979A",
        tint: "#F7F1F0", line: "#EFE8E7", sand: "#E6DCDB", sand2: "#CFC4C3",
        coral: "#A31F34", coralDeep: "#7A1124", coralTint: "#F5DEE1", coralTint2: "#E7B9C0",
        teal: "#7DB9AE", tealDeep: "#2F7D72", tealDark: "#245F57",
        tealTint: "#DDEFEB", tealTint2: "#EEF6F4",
        amber: "#D9982B", warnTint: "#FAE8CC", warnTint2: "#FDF3E5",
        fiberBase: "#F7F0E6", off: "#C9BDBD", off2: "#DAD1D0", off3: "#B9ACAC",
        shadow: "80,40,45",
      },
    },
  },
};
