/*
 * Mosaic Fabric prototype: animation engine.
 * Every visual is a pure function of one clock `T` (seconds), so the browser
 * preview and the exported video are identical. Content lives in config.js.
 *
 * Controls in the browser: Space = pause/play, ← / → = previous/next scene,
 * 1–5 = jump to scene.  URL options: ?t=12 (freeze at 12 s), ?record (export mode).
 */
(() => {
  const C = window.MOSAIC_CONFIG;
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  // 0 → ramp up over [a, a+f] → 1 → ramp down over [b-f, b] → 0
  const win = (x, a, b, f = 0.35) => ease((x - a) / f) * ease((b - x) / f);
  const noise = (t, s) => 0.5 * Math.sin(t * 1.7 + s) + 0.3 * Math.sin(t * 2.9 + s * 2.1) + 0.2 * Math.sin(t * 0.6 + s * 3.7);
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // ---------- config → DOM bindings ----------
  document.querySelectorAll("[data-bind]").forEach((el) => {
    const v = el.dataset.bind.split(".").reduce((o, k) => (o ? o[k] : undefined), C);
    if (v !== undefined) el.textContent = v;
  });
  // ---------- colorway (palette + onesie image) ----------
  const qs = new URLSearchParams(location.search);
  const CW_NAME = [qs.get("colorway"), location.hash.slice(1), C.colorway, "original"]
    .find((n) => n && C.colorways && C.colorways[n]) || "original";
  const CW = (C.colorways && C.colorways[CW_NAME]) || { colors: C.colors || {} };
  const K = { ...((C.colorways && C.colorways.original && C.colorways.original.colors) || {}), ...(CW.colors || {}) };
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(K)) root.setProperty("--" + k, v);
  document.body.dataset.colorway = CW_NAME;
  if (CW.onesieImage) {
    $("onesieImg").setAttribute("href", CW.onesieImage);
    $("babyImg").setAttribute("href", CW.onesieImage);
    $("thumbImg").setAttribute("src", CW.onesieImage);
  }
  const CHEST = CW.chestOffset || 0;

  // ---------- timeline ----------
  let acc = 0;
  const scenes = C.scenes.map((s, i) => { const o = { ...s, i, start: acc, end: acc + s.duration }; acc += s.duration; return o; });
  const TOTAL = acc;
  const byId = Object.fromEntries(scenes.map((s) => [s.id, s]));
  const FADE = 0.5;
  let T = 0;
  // Visibility weight of a scene (0..1), cross-fading at boundaries and across the loop seam.
  function vis(id) {
    const s = byId[id]; if (!s) return 0;
    let best = 0;
    for (const off of [-TOTAL, 0, TOTAL]) {
      const a = s.start + off, b = s.end + off;
      const v = ease((T - (a - FADE / 2)) / FADE) * ease((b + FADE / 2 - T) / FADE);
      best = Math.max(best, v);
    }
    return best;
  }
  // Local time inside a scene (wrap-aware: near the loop seam, "live" is slightly negative).
  function loc(id) {
    const s = byId[id]; let l = T - s.start;
    if (l > TOTAL / 2) l -= TOTAL;
    return l;
  }
  const current = () => scenes.find((s) => T >= s.start && T < s.end) || scenes[scenes.length - 1];

  // ---------- header chips ----------
  const chipsEl = $("chips");
  const chipEls = scenes.map((s, i) => {
    const d = document.createElement("div");
    d.className = "chip"; d.innerHTML = `<i>${i + 1}</i>${s.chip}`;
    chipsEl.appendChild(d); return d;
  });
  if (!C.showSceneChips) chipsEl.style.display = "none";
  if (!C.showCaptions) $("caption").style.display = "none";

  // ---------- vitals ----------
  const fmtTemp = (c) => (C.tempUnit === "C" ? c.toFixed(1) : (c * 9 / 5 + 32).toFixed(1));
  const unitTemp = C.tempUnit === "C" ? "°C" : "°F";
  setText($("tU"), unitTemp);
  const HR = (t) => C.vitals.heartRate + 3 * Math.sin(t * 0.31) + 2 * Math.sin(t * 1.13 + 1);
  const RR = (t) => C.vitals.breathingRate + 1.2 * Math.sin(t * 0.21 + 2);
  const TEMP = (t) => C.vitals.skinTempC + 0.08 * Math.sin(t * 0.17);
  const breath = (t) => Math.sin((2 * Math.PI * C.vitals.breathingRate / 60) * t); // −1..1

  // ---------- onesie geometry (coordinates in assets/onesie.png, 692×750) ----------
  // A colorway may supply its own `geometry` (node positions drawn on its render);
  // otherwise the original fiber layout below is used.
  const GEO = CW.geometry || null;
  const HUB = GEO ? { x: GEO.hub[0], y: GEO.hub[1] } : { x: 346, y: 246 + CHEST };
  ["hubHalo", "hubCore"].forEach((id) => $(id).setAttribute("cy", HUB.y + 4));
  $("hubText").setAttribute("y", HUB.y + 13);
  const FIB = {
    rarm:  { p: [[214, 92], [148, 172], [84, 266]], label: "R arm" },
    larm:  { p: [[478, 92], [544, 172], [608, 266]], label: "L arm" },
    torso: { p: [[192, 258 + CHEST], [346, 232 + CHEST], [500, 258 + CHEST]], label: "Chest" },
    rleg:  { p: [[270, 470], [258, 590], [250, 700]], label: "R leg" },
    lleg:  { p: [[422, 470], [434, 590], [442, 700]], label: "L leg" },
  };
  const ORDER = ["rarm", "larm", "torso", "rleg", "lleg"];
  const qpt = (p, s) => {
    const [a, b, c] = p, u = 1 - s;
    return [u * u * a[0] + 2 * u * s * b[0] + s * s * c[0], u * u * a[1] + 2 * u * s * b[1] + s * s * c[1]];
  };
  const qpath = (p) => `M${p[0]} Q${p[1]} ${p[2]}`;
  // Smooth path through every node (Catmull-Rom → cubic Bézier).
  const spath = (P) => {
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6}, ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6}, ${p2[0]} ${p2[1]}`;
    }
    return d;
  };
  const gF = $("fibers"), gN = $("nodes"), gL = $("links"), gP = $("packets"), gS = $("shimmer"), gC = $("callouts");
  const FV = {};
  for (const id of ORDER) {
    const f = FIB[id], nodes = GEO && GEO.fibers[id];
    const d = nodes ? spath(nodes) : qpath(f.p);
    const glow = svgEl("path", { d, class: "fiberBase", stroke: K.teal, "stroke-width": 20, filter: "url(#glow)", opacity: 0 }, gF);
    svgEl("path", { d, class: "fiberBase", stroke: K.fiberBase, "stroke-width": 12 }, gF);
    const c1 = svgEl("path", { d, class: "fiberBase", stroke: K.coral, "stroke-width": 7, "stroke-dasharray": "9 9" }, gF);
    const c2 = svgEl("path", { d, class: "fiberBase", stroke: K.teal, "stroke-width": 7, "stroke-dasharray": "9 9", "stroke-dashoffset": 9 }, gF);
    const pts = nodes || [0.18, 0.5, 0.82].map((s) => qpt(f.p, s));
    const mainIdx = nodes ? Math.floor((nodes.length - 1) / 2) : 1;
    const beads = pts.map(([x, y], k) => {
      if (nodes && id === "torso" && Math.abs(x - HUB.x) < 8) return null; // the hub sits on this node
      const big = k === mainIdx;
      const halo = svgEl("circle", { cx: x, cy: y, r: big ? 26 : 16, fill: K.teal, opacity: 0, filter: "url(#glow)" }, gN);
      const b = svgEl("circle", { cx: x, cy: y, r: big ? 12 : nodes ? 9 : 7.5, fill: "#fff", stroke: K.tealDeep, "stroke-width": 3.5 }, gN);
      return { x, y, halo, b, main: big };
    }).filter(Boolean);
    const main = id === "torso" ? (nodes ? pts[0] : [HUB.x - 90, qpt(f.p, 0.22)[1]]) : nodes ? pts[mainIdx] : qpt(f.p, 0.5);
    const link = id === "torso" ? null : svgEl("line", { x1: main[0], y1: main[1], x2: HUB.x, y2: HUB.y, stroke: K.tealDeep, "stroke-width": 3, "stroke-dasharray": "3 9", "stroke-linecap": "round", opacity: 0 }, gL);
    const packet = id === "torso" ? null : svgEl("circle", { r: 9, fill: K.coral, stroke: "#fff", "stroke-width": 3, opacity: 0 }, gP);
    FV[id] = { glow, c1, c2, beads, main, link, packet };
  }
  // Brachial pulse sensor: a coral bead on the upper left arm.
  const BR = GEO ? GEO.brachial : qpt(FIB.larm.p, 0.3);
  const brHalo = svgEl("circle", { cx: BR[0], cy: BR[1], r: 20, fill: K.coral, opacity: 0.3 }, gN);
  svgEl("circle", { cx: BR[0], cy: BR[1], r: 11, fill: K.coral, stroke: "#fff", "stroke-width": 4 }, gN);
  // Battery bead sealed in the right-leg fiber.
  const BAT = GEO ? GEO.battery : qpt(FIB.rleg.p, 0.12);
  const batG = svgEl("g", { transform: `translate(${BAT[0]},${BAT[1]})` }, gN);
  svgEl("rect", { x: -11, y: -20, width: 22, height: 40, rx: 7, fill: K.fiberBase, stroke: K.ink, "stroke-width": 3.5 }, batG);
  const batFill = svgEl("rect", { x: -6, y: -15, width: 12, height: 30, rx: 3, fill: K.tealDeep }, batG);

  // Mosaic shimmer stitches (shown when the camera reads the weave).
  const R = rng(7);
  const inside = (x, y) =>
    (x > 196 && x < 496 && y > 110 && y < 470) || // torso
    (y > 470 && y < 690 && ((x > 196 && x < 322) || (x > 370 && x < 496))); // legs
  const stitches = [];
  while (stitches.length < 150) {
    const x = 190 + R() * 312, y = 100 + R() * 600;
    if (!inside(x, y)) continue;
    const col = [K.coral, K.teal, "#FFFFFF", K.coralTint2][Math.floor(R() * 4)];
    const e = svgEl("rect", { x: x - 9, y: y - 4, width: 18, height: 8, rx: 4, fill: col, opacity: 0 }, gS);
    stitches.push({ e, x, y, ph: R() * 6.28 });
  }

  // Callout tags (scene 1).
  function tag(parent, x, y, text, opts = {}) {
    const g = svgEl("g", { transform: `translate(${x},${y})` }, parent);
    const fs = opts.fs || 30, w = text.length * fs * 0.54 + 34;
    svgEl("rect", { x: 0, y: -fs * 0.95, width: w, height: fs * 1.55, rx: fs * 0.77, fill: opts.fill || K.card, stroke: opts.stroke || K.coral, "stroke-width": 3 }, g);
    const tx = svgEl("text", { x: 17, y: fs * 0.12, "font-size": fs, "font-weight": 700, fill: opts.color || K.ink, "font-family": "Avenir Next, Avenir, Nunito, Segoe UI, sans-serif" }, g);
    tx.textContent = text;
    return { g, w };
  }
  const callouts = [
    { anchor: BR, at: [560, 40], text: "♥ Brachial pulse" },
    { anchor: [HUB.x, HUB.y], at: [420, 390], text: "Chest hub · breathing, temp" },
    { anchor: BAT, at: [-125, 560], text: "Sealed battery" },
  ].map((c) => {
    const g = svgEl("g", { opacity: 0 }, gC);
    svgEl("line", { x1: c.anchor[0], y1: c.anchor[1], x2: c.at[0] + 30, y2: c.at[1], stroke: K.ink, "stroke-width": 2.5 }, g);
    svgEl("circle", { cx: c.anchor[0], cy: c.anchor[1], r: 6, fill: K.ink }, g);
    tag(g, c.at[0], c.at[1], c.text);
    return g;
  });

  // ---------- network card rows ----------
  const rowsEl = $("netRows");
  const NETF = Object.fromEntries(C.network.fibers.map((f) => [f.id, f]));
  const rows = ORDER.map((id) => {
    const r = document.createElement("div"); r.className = "nrow";
    r.innerHTML = `<span class="nd"></span><span class="nl">${(NETF[id] || {}).label || FIB[id].label}</span><span class="nb"><i></i></span><span class="nt"></span>`;
    rowsEl.appendChild(r);
    return { r, dot: r.children[0], bar: r.children[2].firstChild, txt: r.children[3] };
  });
  setText($("cmpSingle"), C.network.singleFiberAccuracy);
  setText($("cmpNet"), C.network.networkAccuracy);
  setText($("cmpCite"), C.network.citation);
  $("facts").innerHTML = C.fiberFacts.map((f) => `<div class="fact"><b>${f.big}</b><span>${f.small}</span></div>`).join("");

  // ---------- phone: movement bars, caregivers, hypnogram ----------
  const mvBars = ORDER.map((id) => {
    const d = document.createElement("div"); d.className = "mb";
    d.innerHTML = `<div class="bar"><i></i></div><span>${FIB[id].label}</span>`;
    $("mvBars").appendChild(d); return d.querySelector("i");
  });
  const cgEls = C.alert.caregivers.map((c) => {
    const d = document.createElement("div"); d.className = "cg";
    const quiet = /quiet|summary/i.test(c.status + c.channel);
    d.innerHTML = `<div class="cgAv">${c.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</div><div><div class="cgN">${c.name}</div><div class="cgC">${c.channel}</div></div><div class="cgS${quiet ? " q" : ""}">${c.status}</div>`;
    $("cgRows").appendChild(d); return d;
  });
  setText($("bTime"), C.alert.time); setText($("bT"), C.alert.title); setText($("bS"), C.alert.body);
  setText($("evtT"), C.network.event); setText($("evtS"), C.network.verdict); setText($("evtPct"), C.network.consensus + "%");
  const S = C.summary;
  setText($("sumDate"), S.date); setText($("sumTotal"), S.totalSleep); setText($("sumNote"), S.note);
  setText($("ssHR"), String(S.avgHeartRate)); setText($("ssRR"), String(S.avgBreathing)); setText($("ssW"), String(S.wakings));
  setText($("shareN"), `${C.alert.caregivers.length} people ✓`);
  setText($("hypStart"), S.start); setText($("hypEnd"), S.end);
  const hyp = $("hypSvg");
  const totalMin = S.hypnogram.reduce((a, [, m]) => a + m, 0);
  const LV = { awake: 16, active: 56, quiet: 96 }, COL = { awake: K.amber, active: K.coral, quiet: K.tealDeep };
  svgEl("clipPath", { id: "hypClip" }, hyp).appendChild(svgEl("rect", { id: "hypClipR", x: 0, y: 0, width: 0, height: 120 }));
  const hg = svgEl("g", { "clip-path": "url(#hypClip)" }, hyp);
  for (const y of Object.values(LV)) svgEl("line", { x1: 0, x2: 340, y1: y + 7, y2: y + 7, stroke: K.line, "stroke-width": 1.5 }, hg);
  let x = 0, prevY = null, step = "";
  for (const [st, m] of S.hypnogram) {
    const w = (m / totalMin) * 340, y = LV[st];
    svgEl("rect", { x, y, width: Math.max(1, w - 1.5), height: 14, rx: 4, fill: COL[st] }, hg);
    step += prevY === null ? `M${x} ${y + 7}` : ` L${x} ${y + 7}`;
    step += ` L${x + w} ${y + 7}`; prevY = y; x += w;
  }
  svgEl("path", { d: step, fill: "none", stroke: K.ink, "stroke-width": 1.2, opacity: 0.35 }, hg);

  // ---------- camera feed ----------
  const slats = $("slats");
  for (let i = 0; i < 9; i++) svgEl("rect", { x: 70 + i * 59, y: 0, width: 14, height: 12, fill: "#3e403d" }, slats);
  for (let i = 0; i < 9; i++) svgEl("rect", { x: 70 + i * 59, y: 300, width: 14, height: 12, fill: "#3e403d" }, slats);
  const track = $("track");
  // Torso of babyImg in baby-local coordinates (image px × 208/692, offset −104, −56).
  const toB = (x, y) => [x * 208 / 692 - 104, y * 225 / 750 - 56];
  const tdots = [];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) {
    const [bx, by] = toB(215 + i * 43, 140 + j * 58);
    tdots.push({ e: svgEl("circle", { cx: bx, cy: by, r: 2.8, fill: "#8FF0E4" }, track), bx, by, k: i * 0.45 + j * 0.3 });
  }
  const [ra, rb] = [toB(196, 120), toB(496, 470)];
  const roi = svgEl("path", {
    d: `M${ra[0]} ${ra[1] + 18}V${ra[1]}H${ra[0] + 18} M${rb[0] - 18} ${ra[1]}H${rb[0]}V${ra[1] + 18} M${rb[0]} ${rb[1] - 18}V${rb[1]}H${rb[0] - 18} M${ra[0] + 18} ${rb[1]}H${ra[0]}V${rb[1] - 18}`,
    fill: "none", stroke: "#8FF0E4", "stroke-width": 3,
  }, track);
  const roiChip = $("roiChip");
  roiChip.setAttribute("transform", "translate(14,42)");
  const waveBg = svgEl("rect", { x: 14, y: 252, width: 210, height: 46, rx: 10, fill: "#000", opacity: 0.45 });
  $("feedSvg").insertBefore(waveBg, $("feedWave"));

  // ---------- connectors between panels ----------
  const stage = $("stage");
  let scale = 1;
  const wireBle = $("wireBle"), wireCam = $("wireCam"), bleTag = $("wireBleTag");
  function layoutWires() {
    const sr = stage.getBoundingClientRect();
    const os = $("onesieSvg"), m = os.getScreenCTM();
    const p = os.createSVGPoint(); p.x = HUB.x + 30; p.y = HUB.y; const h = p.matrixTransform(m);
    const hx = (h.x - sr.left) / scale, hy = (h.y - sr.top) / scale;
    const px = 742, py = 300;
    wireBle.setAttribute("d", `M${hx} ${hy} C ${hx + 150} ${hy - 90}, ${px - 120} ${py - 60}, ${px} ${py}`);
    bleTag.setAttribute("transform", `translate(${px - 175},${py - 72})`);
    bleTag.querySelector("text").setAttribute("x", 12); bleTag.querySelector("text").setAttribute("y", 17);
    wireCam.setAttribute("d", `M1222 330 C 1190 420, 1196 640, 1160 700`);
  }

  // ---------- fit stage to window (preview mode) ----------
  const params = new URLSearchParams(location.search);
  const RECORD = params.has("record");
  if (RECORD) document.body.classList.add("record");
  function fit() {
    scale = RECORD ? 1 : Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = RECORD ? "" : `scale(${scale})`;
    layoutWires();
  }
  addEventListener("resize", fit);

  // ---------- per-frame render ----------
  const panelFocus = {
    live:    { pOnesie: 1, pPhone: 1, pCam: 0 },
    network: { pOnesie: 1, pPhone: 1, pCam: 0 },
    alerts:  { pOnesie: 0.35, pPhone: 1, pCam: 1 },
    camera:  { pOnesie: 1, pPhone: 1, pCam: 1 },
    summary: { pOnesie: 1, pPhone: 1, pCam: 0 },
  };
  const op = (el, v) => { el.style.opacity = v.toFixed(3); };
  const ROLL_DEG = 35; // baby turns the same way, by the same angle, on the phone and in the camera

  function render(t) {
    T = ((t % TOTAL) + TOTAL) % TOTAL;
    const cur = current();
    const vLive = vis("live"), vNet = vis("network"), vAl = vis("alerts"), vCam = vis("camera"), vSum = vis("summary");
    const lNet = loc("network"), lAl = loc("alerts"), lCam = loc("camera"), lSum = loc("summary");

    // header + caption
    chipEls.forEach((c, i) => c.classList.toggle("on", scenes[i] === cur));
    setText($("capText"), cur.caption);
    $("caption").style.opacity = win(T - cur.start, 0, cur.duration, 0.4).toFixed(3);

    // panel focus (dim what isn't being talked about)
    for (const pid of ["pOnesie", "pPhone", "pCam"]) {
      let w = 0;
      for (const s of scenes) w += vis(s.id) * ((panelFocus[s.id] || {})[pid] ?? 1);
      op($(pid), 0.4 + 0.6 * w);
    }

    // ---- simulated signals ----
    const fiberOn = 1 - vCam;                       // fibers "off" during the camera scene
    const startle = vNet > 0 ? 1 : 0;
    const act = {};
    for (const [k, id] of ORDER.entries()) {
      let a = 0.08 + 0.05 * (noise(T, k * 1.9) + 1) / 2;
      if (startle) {
        const arms = id === "rarm" || id === "larm";
        const legs = id === "rleg" || id === "lleg";
        a += (arms ? 0.95 : legs ? 0.75 : 0.3) * bump(lNet, arms ? 1.3 : 1.55, 0.45);
      }
      if (vAl > 0) a += ((id === "torso" || id === "rarm" || id === "rleg") ? 0.7 : 0.25) * bump(lAl, 0.9, 0.45);
      act[id] = clamp(a) * fiberOn;
    }
    const hr = HR(Math.floor(T)), rr = RR(Math.floor(T * 0.5) * 2), tc = TEMP(T);

    // ---- onesie ----
    const voteK = vNet * ease((lNet - 2.0) / 0.6);               // votes flowing
    const consK = vNet * ease((lNet - 3.0) / 0.5);               // consensus reached
    for (const id of ORDER) {
      const f = FV[id], a = act[id];
      f.glow.setAttribute("opacity", (0.15 + 0.85 * a) * fiberOn);
      const grey = 1 - fiberOn;
      f.c1.setAttribute("stroke", grey > 0.5 ? K.off : K.coral);
      f.c2.setAttribute("stroke", grey > 0.5 ? K.off2 : K.teal);
      for (const b of f.beads) {
        b.halo.setAttribute("opacity", (a * 0.9) * fiberOn);
        const uncertain = voteK > 0.5 && consK < 0.5 && NETF[id] && NETF[id].conf < 60;
        b.b.setAttribute("stroke", grey > 0.5 ? K.off3 : uncertain ? K.coral : K.tealDeep);
      }
      if (f.link) {
        f.link.setAttribute("opacity", (0.2 * fiberOn + 0.8 * voteK) * (1 - vSum));
        const s = ((lNet - 2.0) / 1.0 + ORDER.indexOf(id) * 0.08);
        const pk = vNet > 0 && s > 0 && s < 1;
        const tt = ease(s);
        f.packet.setAttribute("cx", lerp(f.main[0], HUB.x, tt));
        f.packet.setAttribute("cy", lerp(f.main[1], HUB.y, tt));
        f.packet.setAttribute("opacity", pk ? 1 : 0);
      }
    }
    // hub
    const beat = 0.5 + 0.5 * Math.sin(T * 2 * Math.PI * (hr / 60));
    $("hubHalo").setAttribute("r", 34 + 10 * beat * fiberOn + 22 * consK);
    $("hubHalo").setAttribute("opacity", (0.18 + 0.2 * consK) * (0.3 + 0.7 * fiberOn));
    setText($("hubText"), consK > 0.5 ? C.network.consensus + "%" : fiberOn < 0.5 ? "off" : "AI");
    brHalo.setAttribute("r", 14 + 12 * beat * fiberOn);
    brHalo.setAttribute("opacity", 0.35 * fiberOn);
    batFill.setAttribute("height", 30 * (fiberOn > 0.5 ? 0.8 : 0.04));
    batFill.setAttribute("y", -15 + 30 * (1 - (fiberOn > 0.5 ? 0.8 : 0.04)));
    batFill.setAttribute("fill", fiberOn > 0.5 ? K.tealDeep : K.coralDeep);
    // callouts (scene 1, and again in summary)
    const callK = vLive * win(loc("live"), 0.6, byId.live.duration + 1, 0.5);
    callouts.forEach((g, i) => g.setAttribute("opacity", (callK * ease((loc("live") - 0.6 - i * 0.35) / 0.4)).toFixed(3)));
    // shimmer: the passive weave lighting up with each breath
    const shimK = vCam;
    const br = breath(T);
    for (const s of stitches) {
      const v = shimK * clamp(0.15 + 0.85 * (0.5 + 0.5 * Math.sin(T * 2 * Math.PI * C.vitals.breathingRate / 60 - s.y / 90 + s.ph * 0.25)));
      s.e.setAttribute("opacity", v.toFixed(3));
    }

    // ---- network card ----
    const facts = vSum;
    op($("netRows"), 1 - facts); op($("consensus"), 1 - facts); op($("facts"), facts);
    op($("netCompare"), vNet * ease((lNet - 3.3) / 0.5));
    const nt = $("netTitle"), nb = $("netBadge");
    if (vSum > 0.5) { setText(nt, "Built to be worn & washed"); setText(nb, "Lab-proven"); nb.className = "badge coral"; }
    else if (vCam > 0.5) { setText(nt, "Fiber network · battery empty"); setText(nb, "Weave still works"); nb.className = "badge grey"; }
    else if (vNet > 0.5) { setText(nt, "Fiber network · voting"); setText(nb, "Weighted vote"); nb.className = "badge coral"; }
    else { setText(nt, "Fiber network · live"); setText(nb, "On-body AI"); nb.className = "badge teal"; }
    ORDER.forEach((id, k) => {
      const r = rows[k], nf = NETF[id];
      let w, txt, col = K.teal;
      if (vNet > 0.5 && voteK > 0.5 && nf) {
        w = nf.conf / 100; txt = `${nf.guess} ${nf.conf}%`;
        col = consK > 0.5 ? K.teal : nf.conf < 60 ? K.coral : K.teal;
      } else if (vCam > 0.5) { w = 0; txt = "Battery empty"; col = K.off; }
      else {
        w = act[id];
        txt = id === "larm" ? `Pulse ${Math.round(hr)} bpm` : id === "torso" ? `Breaths ${Math.round(rr)}/min` : act[id] > 0.45 ? "Moving" : "Still";
      }
      r.bar.style.width = (Math.max(0.03, w) * 100).toFixed(1) + "%";
      r.bar.style.background = col; r.dot.style.background = col;
      setText(r.txt, txt);
    });
    let cT = "Asleep · calm", cP = "";
    if (vNet > 0.5) { cT = consK > 0.5 ? `${C.network.event}: normal` : lNet > 0.8 ? "Movement detected…" : "Asleep · calm"; cP = consK > 0.5 ? C.network.consensus + "%" : ""; }
    else if (vAl > 0.5) { cT = lAl > 0.7 ? "Rolled onto side" : "Asleep · calm"; }
    else if (vCam > 0.5) { cT = "Camera tracks breathing via the weave"; }
    setText($("cText"), cT); setText($("cPct"), cP);

    // ---- phone ----
    setText($("sbTime"), cur.clock || "2:14");
    op($("liveView"), 1 - vSum); op($("sumView"), vSum);
    const rolled = vAl > 0.5 && lAl > 0.9;
    const hero = $("hero");
    hero.classList.toggle("warn", rolled);
    const sinceMidnight = (() => { const [h, m] = (cur.clock || "2:11").split(":").map(Number); return (h % 12) * 60 + m; })();
    const asleepMin = sinceMidnight + 2; // fell asleep 11:58 PM
    const asleep = `${Math.floor(asleepMin / 60)}h ${String(asleepMin % 60).padStart(2, "0")}m`;
    if (rolled) { setText($("heroT"), C.alert.title); setText($("heroS"), `Breathing steady · ${Math.round(rr)}/min`); }
    else if (vCam > 0.5) { setText($("heroT"), "Sleeping peacefully"); setText($("heroS"), "Camera backup · quiet sleep"); }
    else if (vNet > 0.5) { setText($("heroT"), "Sleeping peacefully"); setText($("heroS"), `Active sleep · asleep ${asleep}`); }
    else { setText($("heroT"), "Sleeping peacefully"); setText($("heroS"), `Quiet sleep · asleep ${asleep}`); }
    // battery pill
    setText($("battTxt"), fiberOn > 0.5 ? "Onesie 82%" : "Onesie 0%");
    $("battFill").style.width = fiberOn > 0.5 ? "80%" : "6%";
    $("battFill").style.background = fiberOn > 0.5 ? "" : K.coralDeep;
    // vitals
    const off = vCam > 0.5;
    $("vcHR").classList.toggle("off", off); $("vcT").classList.toggle("off", off);
    setText($("hrV"), off ? "--" : String(Math.round(hr)));
    setText($("hrS"), off ? "Fiber battery empty" : vNet > 0.5 && lNet > 1 && lNet < 4.5 ? "Motion artifact filtered ✓" : "Brachial fiber · upper arm");
    setText($("rrV"), String(Math.round(rr)));
    setText($("rrS"), off ? "Via camera + weave" : "Chest fiber");
    setText($("tV"), off ? "--" : fmtTemp(tc));
    setText($("tS"), off ? "Fiber battery empty" : "Comfortable");
    $("tMark").style.left = clamp((tc - 35.5) / 2.5) * 100 + "%";
    // sparklines
    let hp = "", rp = "", raw = "";
    for (let i = 0; i <= 50; i++) {
      const tt = T - (50 - i) * 0.25, xx = i * 3;
      const v = HR(tt);
      hp += (i ? "L" : "M") + xx + " " + (17 - (v - C.vitals.heartRate) * 2.6).toFixed(1);
      const art = vNet > 0 ? 22 * bump(tt - byId.network.start, 1.4, 0.5) * Math.sin(tt * 23) : 0;
      raw += (i ? "L" : "M") + xx + " " + clamp(17 - (v - C.vitals.heartRate) * 2.6 - art, -6, 40).toFixed(1);
      rp += (i ? "L" : "M") + xx + " " + (17 - 12 * breath(tt)).toFixed(1);
    }
    $("hrLine").setAttribute("d", hp); $("rrLine").setAttribute("d", rp); $("hrRaw").setAttribute("d", raw);
    $("hrRaw").style.opacity = (vNet * win(lNet, 0.6, 5, 0.5) * 0.9).toFixed(3);
    // position
    const rollK = vAl * ease((lAl - 0.5) / 0.8);
    $("posG").setAttribute("transform", `rotate(${ROLL_DEG * rollK}) scale(${1 - 0.3 * rollK},1)`);
    setText($("posTxt"), rolled ? "On side" : "On back");
    setText($("posS"), rolled ? `${C.circleName || "Family circle"} alerted` : off ? "Via camera" : "Safe sleep position");
    $("vcP").style.boxShadow = rolled ? `0 0 0 3px ${K.amber} inset` : "";
    // movement
    mvBars.forEach((b, k) => { b.style.height = (16 + 84 * act[ORDER[k]]).toFixed(1) + "%"; b.style.background = off ? K.off2 : act[ORDER[k]] > 0.45 ? K.coral : K.teal; });
    setText($("mvState"), off ? "Fibers off" : vNet > 0.5 && lNet > 0.8 ? (consK > 0.5 ? "Startle · normal" : "Analyzing…") : rolled || (vAl > 0.5 && lAl > 0.4) ? "Rolling" : "Calm");
    // event / camera cards
    const evK = vNet * win(lNet, 3.1, byId.network.duration + 1, 0.25);
    op($("evtCard"), evK); op($("slot"), 1 - Math.max(evK, vCam * win(lCam, 0.8, byId.camera.duration + 1, 0.45))); $("evtCard").style.transform = `translateY(${(1 - evK) * 24}px)`;
    const ccK = vCam * win(lCam, 0.8, byId.camera.duration + 1, 0.45);
    op($("camCard"), ccK); $("camCard").style.transform = `translateY(${(1 - ccK) * 24}px)`;
    // alerts: banner + caregiver sheet
    const bK = vAl * win(lAl, 1.2, 3.6, 0.35);
    op($("banner"), bK); $("banner").style.transform = `translateY(${(1 - bK) * -60}px)`;
    const shK = vAl * win(lAl, 3.3, byId.alerts.duration + 1, 0.5);
    $("sheet").style.transform = `translateY(${(1 - shK) * 110}%)`;
    cgEls.forEach((e, i) => op(e, shK * ease((lAl - 3.6 - i * 0.35) / 0.3)));
    // summary hypnogram reveal
    $("hypClipR").setAttribute("width", (340 * ease((lSum - 0.3) / 1.6)).toFixed(1));

    // ---- camera panel ----
    const bt = `translate(308,148) scale(0.88) rotate(${ROLL_DEG * rollK}) scale(${1 - 0.3 * rollK},1)`;
    $("baby").setAttribute("transform", bt); track.setAttribute("transform", bt);
    $("babyImg").setAttribute("transform", `translate(0,30) scale(${1 + 0.012 * br}) translate(0,-30)`);
    const trackK = 0.55 + 0.45 * Math.max(vCam, vAl);
    track.setAttribute("opacity", trackK.toFixed(3));
    for (const d of tdots) {
      const s = 1 + 0.05 * br;
      d.e.setAttribute("cx", (d.bx * s).toFixed(2));
      d.e.setAttribute("cy", (15 + (d.by - 15) * s).toFixed(2));
      d.e.setAttribute("opacity", (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(T * 2 * Math.PI * C.vitals.breathingRate / 60 - d.k))).toFixed(3));
    }
    setText($("roiTxt"), `Breathing ${Math.round(rr)}/min · weave`);
    let wp = "";
    for (let i = 0; i <= 60; i++) { const tt = T - (60 - i) * 0.1; wp += `${24 + i * 3.2},${(275 - 14 * breath(tt)).toFixed(1)} `; }
    $("feedWave").setAttribute("points", wp);
    const secs = Math.floor(T * 1) % 60;
    const [ch, cm] = (cur.clock || "2:11").split(":");
    setText($("osdTime"), `${ch.padStart(2, "0")}:${cm}:${String(secs).padStart(2, "0")}`);
    // partner strip with Mosaic vitals
    setText($("psHR"), off ? "--" : String(Math.round(hr)));
    setText($("psRR"), String(Math.round(rr)));
    setText($("psT"), off ? "--" : fmtTemp(tc) + "°");
    setText($("psPos"), rolled ? "Side" : "Back");
    $("psHR").parentElement.classList.toggle("dim", off); $("psT").parentElement.classList.toggle("dim", off);
    const pc = $("psConn"); pc.classList.toggle("off", off); setText(pc, off ? "● Weave only (no battery)" : "● Fibers connected");
    // integration card
    $("srcFiber").classList.toggle("off", off); setText($("srcFiberTag"), off ? "BATTERY EMPTY" : "ON");
    setText($("srcWeaveTag"), off ? "ON · NO POWER NEEDED" : "ON");

    // ---- wires ----
    op(wireBle, fiberOn * (1 - vSum * 0.8) * 0.9);
    op(bleTag, fiberOn * (vLive + vNet));
    wireBle.style.strokeDashoffset = (-T * 40).toFixed(1);
    op(wireCam, Math.max(vAl, vCam) * 0.9);
    wireCam.style.strokeDashoffset = (T * 40).toFixed(1);
  }

  // ---------- run ----------
  fit();
  window.MOSAIC = { render, TOTAL, scenes };
  window.renderAt = (t) => { render(t); return true; };
  if (RECORD) { render(0); return; }
  const tFix = params.get("t");
  if (tFix !== null) { render(parseFloat(tFix)); return; }
  let paused = false, base = performance.now(), tPaused = 0;
  const now = () => (paused ? tPaused : (performance.now() - base) / 1000);
  const jump = (t) => { base = performance.now() - t * 1000; tPaused = t; };
  addEventListener("keydown", (e) => {
    const t = now(), cur = (((t % TOTAL) + TOTAL) % TOTAL);
    const idx = scenes.findIndex((s) => cur >= s.start && cur < s.end);
    if (e.code === "Space") { if (paused) { paused = false; jump(tPaused); } else { tPaused = t; paused = true; } e.preventDefault(); }
    else if (e.key === "ArrowRight") jump(scenes[(idx + 1) % scenes.length].start + 0.01);
    else if (e.key === "ArrowLeft") jump(scenes[(idx - 1 + scenes.length) % scenes.length].start + 0.01);
    else if (e.key === "c" || e.key === "C") { const names = Object.keys(C.colorways || {}); location.hash = names[(names.indexOf(CW_NAME) + 1) % names.length]; location.reload(); }
    else if (/^[1-9]$/.test(e.key) && scenes[+e.key - 1]) jump(scenes[+e.key - 1].start + 0.01);
  });
  const loop = () => { render(now()); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
})();
