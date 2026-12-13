(() => {
  "use strict";

  const STAGE_W = 1440, STAGE_H = 1024;
  const SHEET_W = 296, SHEET_H = 420;     // Blatt im Stapel (aus Figma)
  const RES = 2;                          // Pixeldichte der Seiten-Canvas
  const DEFAULT_ASPECT = SHEET_W / SHEET_H;
  const COLLAGE_HOME = { x: 185 + 2, y: 320 + 2 };   // Innenkante der Collage-Fläche
  const READ_SHIFT = 145;                             // so weit rückt die linke Spalte beim Lesen nach links
  const collageOrigin = () => ({ x: COLLAGE_HOME.x - (stage.classList.contains("reading") ? READ_SHIFT : 0), y: COLLAGE_HOME.y });
  const COLLAGE_SIZE = { w: 686 - 4, h: 450 - 4 };
  const SPREAD_MIN_ASPECT = 1.1;                     // breiter als hoch: Seite ist eine ganze Doppelseite
  const PANEL = { w: 680, h: 450 };                  // Leseansicht rechts: so hoch wie die Collage-Fläche
  const PDFJS_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
  const PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

  // Lage der vier Blätter im Stapel (173:820 … 173:823), unterstes zuerst
  const SLOTS = [
    { cx: 22.28 + 296 / 2, cy: 25.15 + 420 / 2, rot: 0 },
    { cx: 8.41 + 355.818 / 2, cy: 5.08 + 459.752 / 2, rot: 8.65 },
    { cx: 0 + 372.648 / 2, cy: 0 + 469.91 / 2, rot: -11.31 },
    { cx: 37.28 + 297.785 / 2, cy: 44.15 + 421.256 / 2, rot: 0.24 },
  ];

  const $ = (s) => document.querySelector(s);
  const stage = $("#stage");
  const material = $("#material");
  const collageEl = $("#collage");
  const collageInner = $("#collageInner");
  const tray = $("#tray");
  const btnScissors = $("#toolScissors");
  const btnUndo = $("#toolUndo");
  const btnRedo = $("#toolRedo");
  const btnDelete = $("#toolDelete");
  const panel = $("#matPanel");
  const reader = $("#reader");
  const spreadEl = $("#spread");
  const bpages = { left: spreadEl.querySelector('[data-side="left"]'), right: spreadEl.querySelector('[data-side="right"]') };
  const rPrev = $("#rPrev");
  const rNext = $("#rNext");
  const rClose = $("#rClose");

  /* ---------------- Skalierung ---------------- */
  let scale = 1;

  // Ecken der gelben Fläche (173:686, Vector 2) im 1440×1024-Frame: Pfad aus background.svg,
  // im Frame bei (-13.30, 4.02) platziert und um -0.75° um seine Mitte gedreht.
  const BG_CORNERS = (() => {
    const pts = [[1441.68, 0], [0, 80.0456], [23.4363, 1035.44], [1505.16, 989.921]];
    const cx = -20.052 + 1518.651 / 2, cy = -5.83 + 1055.143 / 2;
    const ox = cx - 1505.163 / 2, oy = cy - 1035.436 / 2;
    const a = (-0.75 * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
    return pts.map(([x, y]) => {
      const dx = ox + x - cx, dy = oy + y - cy;
      return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
    });
  })();
  const bgShape = $("#bgShape"), bgPoly = $("#bgPoly");

  function fit() {
    const vw = innerWidth, vh = innerHeight;
    scale = Math.min(vw / STAGE_W, vh / STAGE_H);
    const ox = (vw - STAGE_W * scale) / 2;
    const oy = 0; // oben ausgerichtet, damit der Abstand zum Header wie im Design bleibt
    stage.style.transform = `translate(${ox}px, ${oy}px) scale(${scale})`;

    // Gelbe Fläche füllt das Fenster: Breite gestreckt, Ränder oben/unten so dick wie im Design (skaliert)
    bgShape.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    bgPoly.setAttribute("points", BG_CORNERS.map(([x, y]) => {
      const px = (x / STAGE_W) * vw;
      const py = y < STAGE_H / 2 ? y * scale : vh - (STAGE_H - y) * scale;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    }).join(" "));
  }
  addEventListener("resize", fit);
  fit();
  function toStage(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    return { x: (clientX - r.left) / scale, y: (clientY - r.top) / scale };
  }

  /* ---------------- Zustand ---------------- */
  const mags = [];
  let order = [];                          // Reihenfolge im Stapel, letzter = oben
  const baseCache = new Map();             // "mag:page" -> Canvas (Original, ohne Löcher)
  const pieceCanvas = new Map();           // piece id -> { canvas, alpha }

  // holes: "mag:page" -> Liste von Polygonen in Seitenkoordinaten 0…1
  let state = { pieces: [], holes: {} };
  // piece: { id, place: "tray"|"collage", x, y, w, h, rot, s, z }
  let history = [], hIndex = -1;
  let zCounter = 1, idCounter = 1;
  let selectedId = null;
  let scissors = false;
  let topic = "feminin";                   // aktuelles Thema; jedes Thema hat seine eigene Collage
  const TOPICS = { feminin: "Femininität", maskulin: "Maskulinität" };
  const topicPieces = () => state.pieces.filter((p) => (p.topic || "feminin") === topic);
  let view = null;                         // null | "reader"
  let current = null;                      // Magazin in der Leseansicht
  let flipping = false;
  let dragFlip = null;                     // laufendes Ziehen zum Umblättern

  const key = (m, p) => `${m}:${p}`;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function commit() {
    history = history.slice(0, hIndex + 1);
    history.push(clone(state));
    hIndex = history.length - 1;
    updateHistoryButtons();
    speichernBald();   // Collage bleibt über Seitenwechsel erhalten (siehe „Collage erhalten“)
  }
  function restore(snap) {
    state = clone(snap);
    if (selectedId && !state.pieces.some((p) => p.id === selectedId)) selectedId = null;
    renderPieces();
    refreshAll();
  }
  function undo() { if (hIndex > 0) { hIndex--; restore(history[hIndex]); updateHistoryButtons(); } }
  function redo() { if (hIndex < history.length - 1) { hIndex++; restore(history[hIndex]); updateHistoryButtons(); } }
  function updateHistoryButtons() {
    btnUndo.disabled = hIndex <= 0;
    btnRedo.disabled = hIndex >= history.length - 1;
    const img = btnRedo.querySelector("img");
    img.src = btnRedo.disabled ? img.dataset.off : img.dataset.on;
  }

  /* ---------------- Magazine & Quellen ---------------- */
  let pdfjsPromise = null;
  function getPdfjs() {
    if (!pdfjsPromise) {
      pdfjsPromise = import(PDFJS_URL).then((lib) => {
        lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        return lib;
      });
    }
    return pdfjsPromise;
  }

  function addMagazine(cfg) {
    const mag = {
      id: mags.length,
      title: cfg.title || `Magazin ${mags.length + 1}`,
      pdf: cfg.pdf, pdfData: cfg.pdfData, images: cfg.images,
      count: cfg.images ? cfg.images.length : (cfg.pages || 12),
      aspect: DEFAULT_ASPECT,
      spread: 0,
      loading: !!(cfg.pdf || cfg.pdfData || cfg.images),
      error: null,
    };
    buildSpreads(mag);
    mags.push(mag);
    order.unshift(mag.id);
    buildSheet(mag);
    if (mag.loading) loadMag(mag);
    return mag;
  }

  async function loadMag(mag) {
    try {
      if (mag.pdf || mag.pdfData) {
        const lib = await getPdfjs();
        const doc = await lib.getDocument(mag.pdfData ? { data: mag.pdfData } : { url: mag.pdf }).promise;
        mag.doc = doc;
        mag.count = doc.numPages;
        // Format jeder Seite: Querformat-Seiten sind im PDF schon fertige Doppelseiten
        mag.pageAspects = await Promise.all(Array.from({ length: doc.numPages }, (_, i) =>
          doc.getPage(i + 1).then((pg) => { const v = pg.getViewport({ scale: 1 }); return v.width / v.height; })));
        mag.aspect = mag.pageAspects.find((a) => a <= SPREAD_MIN_ASPECT) || mag.pageAspects[0] / 2;
      } else if (mag.images) {
        mag.imgs = await Promise.all(mag.images.map((src) => new Promise((res, rej) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = () => rej(new Error("Bild nicht gefunden: " + src));
          img.src = src;
        })));
        mag.pageAspects = mag.imgs.map((im) => im.naturalWidth / im.naturalHeight);
        mag.aspect = mag.pageAspects.find((a) => a <= SPREAD_MIN_ASPECT) || mag.pageAspects[0] / 2;
      }
    } catch (err) {
      console.error(err);
      mag.error = "Konnte nicht geladen werden";
    }
    mag.loading = false;
    buildSpreads(mag);
    for (const k of [...baseCache.keys()]) if (k.startsWith(mag.id + ":")) baseCache.delete(k);
    layoutStack();
    refreshAll();
  }

  /*
   * Doppelseiten-Modell: Titel allein rechts, danach hochformatige Seiten paarweise (links, rechts).
   * Eine Querformat-Seite (Seitenverhältnis > SPREAD_MIN_ASPECT) ist schon eine ganze Doppelseite (full).
   * pos[p] = { s: Index der Doppelseite, side: "left" | "right" | "full" }
   */
  function buildSpreads(mag) {
    const isSpread = (p) => pageAspect(mag, p) > SPREAD_MIN_ASPECT;
    const spreads = [];
    if (mag.count > 0) spreads.push(isSpread(0) ? { full: 0 } : { left: null, right: 0 });
    let p = 1;
    while (p < mag.count) {
      if (isSpread(p)) { spreads.push({ full: p }); p++; continue; }
      const sp = { left: p, right: null };
      p++;
      if (p < mag.count && !isSpread(p)) { sp.right = p; p++; }
      spreads.push(sp);
    }
    const pos = [];
    spreads.forEach((sp, s) => {
      if (sp.full != null) pos[sp.full] = { s, side: "full" };
      if (sp.left != null) pos[sp.left] = { s, side: "left" };
      if (sp.right != null) pos[sp.right] = { s, side: "right" };
    });
    mag.spreads = spreads;
    mag.pos = pos;
  }

  const pageAspect = (mag, p) => (mag.pageAspects && mag.pageAspects[p]) || mag.aspect;
  const sideOf = (mag, p) => (mag.pos && mag.pos[p] ? mag.pos[p].side : "right");

  /** Größe einer (hochformatigen) Seite in der Leseansicht (Bühnen-px) */
  function bigSize(mag) {
    const maxW = PANEL.w / 2, maxH = PANEL.h;
    let h = maxH, w = h * mag.aspect;
    if (w > maxW) { w = maxW; h = w / mag.aspect; }
    return { w: Math.round(w), h: Math.round(h) };
  }
  /** Größe, in der Seite p gerendert wird: Doppelseiten doppelt so breit */
  function pageBox(mag, p) {
    const b = bigSize(mag);
    return sideOf(mag, p) === "full" ? { w: b.w * 2, h: b.h } : b;
  }

  /*
   * PDF-Seiten werden nacheinander über eine Warteschlange gerendert: die sichtbare Seite zuerst,
   * danach die Nachbarseiten im Voraus, damit Umblättern ohne Wartezeit klappt.
   * Der Cache ist begrenzt (Titelseiten und Seiten um die aktuelle bleiben erhalten).
   */
  const MAX_CACHED = 40;
  const renderQueue = [];
  let renderBusy = false;

  function getBase(m, p, prefetch = false) {
    const k = key(m, p);
    let c = baseCache.get(k);
    if (c) {
      baseCache.delete(k); baseCache.set(k, c);          // zuletzt benutzt
      if (!c.ready && !prefetch) enqueue(k, true);       // wird jetzt gebraucht: nach vorne
      return c;
    }
    const mag = mags[m];
    const { w, h } = pageBox(mag, p);
    c = document.createElement("canvas");
    c.width = w * RES; c.height = h * RES;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fdfdfd"; ctx.fillRect(0, 0, c.width, c.height);
    c.ready = true;
    if (mag.doc) {
      c.ready = false;
      baseCache.set(k, c);
      enqueue(k, !prefetch);
    } else {
      if (mag.imgs && mag.imgs[p]) {
        const img = mag.imgs[p];
        const s = Math.min(c.width / img.naturalWidth, c.height / img.naturalHeight);
        const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
        ctx.drawImage(img, (c.width - iw) / 2, (c.height - ih) / 2, iw, ih);
      }
      baseCache.set(k, c);
    }
    evict();
    return c;
  }

  function enqueue(k, front) {
    const i = renderQueue.indexOf(k);
    if (i >= 0) renderQueue.splice(i, 1);
    front ? renderQueue.unshift(k) : renderQueue.push(k);
    pump();
  }

  async function pump() {
    if (renderBusy) return;
    let k, c;
    while ((k = renderQueue.shift())) { c = baseCache.get(k); if (c && !c.ready) break; }
    if (!k) return;
    renderBusy = true;
    const [m, p] = k.split(":").map(Number);
    try {
      const page = await mags[m].doc.getPage(p + 1);
      const vp0 = page.getViewport({ scale: 1 });
      const s = Math.min(c.width / vp0.width, c.height / vp0.height);
      const vp = page.getViewport({ scale: s });
      const dx = (c.width - vp.width) / 2, dy = (c.height - vp.height) / 2;
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp, transform: [1, 0, 0, 1, dx, dy] }).promise;
      page.cleanup();
    } catch (err) {
      console.error(err);
    }
    c.ready = true;
    renderBusy = false;
    scheduleRefresh();
    pump();
  }

  function evict() {
    if (baseCache.size <= MAX_CACHED) return;
    for (const k of [...baseCache.keys()]) {
      if (baseCache.size <= MAX_CACHED) break;
      const [m, p] = k.split(":").map(Number);
      if (p === 0) continue;
      if (current && current.id === m && Math.abs(p - firstPage(current, current.spread)) <= 8) continue;
      baseCache.delete(k);
    }
  }

  function prefetch(mag) {
    // Seiten der nächsten zwei und der vorigen Doppelseite
    for (const d of [1, 2, -1]) {
      const sp = mag.spreads[mag.spread + d];
      if (!sp) continue;
      for (const p of [sp.full, sp.left, sp.right]) if (p != null) getBase(mag.id, p, true);
    }
  }

  function polyPath(ctx, pts, ox, oy, sx, sy) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(ox + x * sx, oy + y * sy) : ctx.moveTo(ox + x * sx, oy + y * sy)));
    ctx.closePath();
  }

  /** Seite p von Magazin m (mit Löchern) eingepasst in die Canvas zeichnen */
  // Seite 0 und gerade Seiten liegen rechts, ungerade links (Doppelseiten 2–3, 4–5, …)
  /** Rückseite desselben Blatts (nur bei Einzelseiten): rechts → links der nächsten, links → rechts der vorigen */
  function backPage(m, p) {
    const mag = mags[m], ps = mag.pos && mag.pos[p];
    if (!ps || ps.side === "full") return null;
    const sp = mag.spreads[ps.s + (ps.side === "right" ? 1 : -1)];
    const b = sp && (ps.side === "right" ? sp.left : sp.right);
    return b == null ? null : b;
  }
  /** Seite, die unter diesem Blatt liegt: rechts → rechts der nächsten, links → links der vorigen Doppelseite */
  function underPage(m, p) {
    const mag = mags[m], ps = mag.pos && mag.pos[p];
    if (!ps) return null;
    const dir = ps.side === "left" ? -1 : 1;
    const sp = mag.spreads[ps.s + dir];
    if (!sp) return null;
    if (sp.full != null) return ps.side === "full" ? sp.full : null;
    const u = ps.side === "left" ? sp.left : sp.right;
    return u == null ? null : u;
  }

  /**
   * Seite p von Magazin m eingepasst in die Canvas zeichnen. Ausgeschnittene Löcher sind durchsichtig;
   * mit under = true scheint durch sie die darunterliegende Seite durch (leicht abgedunkelt).
   */
  function renderPage(target, m, p, outlines = true, under = true, depth = 0) {
    const ctx = target.getContext("2d");
    ctx.clearRect(0, 0, target.width, target.height);
    if (p == null || p < 0 || p >= mags[m].count) return;
    const a = pageAspect(mags[m], p);
    let w = target.width, h = w / a;
    if (h > target.height) { h = target.height; w = h * a; }
    const ox = (target.width - w) / 2, oy = (target.height - h) / 2;
    ctx.drawImage(getBase(m, p), ox, oy, w, h);
    const holes = state.holes[key(m, p)] || [];
    if (!holes.length) return;
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    holes.forEach((pts) => { polyPath(ctx, pts, ox, oy, w, h); ctx.fill(); });
    ctx.restore();
    const u = underPage(m, p);
    if (under && depth < 3 && u != null) {
      const tmp = document.createElement("canvas");
      tmp.width = target.width; tmp.height = target.height;
      renderPage(tmp, m, u, false, true, depth + 1);
      ctx.save();
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "rgba(40, 10, 30, 0.07)";      // Tiefe: darunterliegende Seite etwas dunkler
      ctx.fillRect(ox, oy, w, h);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
    }
    if (outlines) {
      ctx.save();
      ctx.strokeStyle = "rgba(99, 6, 62, 0.2)";
      ctx.lineWidth = Math.max(1, target.width / 500);
      holes.forEach((pts) => { polyPath(ctx, pts, ox, oy, w, h); ctx.stroke(); });
      ctx.restore();
    }
  }

  let refreshQueued = false;
  function scheduleRefresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(() => { refreshQueued = false; refreshAll(); });
  }
  function refreshAll() {
    mags.forEach((m) => drawSheet(m.id));
    if (view === "reader" && !flipping && !dragFlip) renderReader();
  }

  /* ---------------- Stapel ---------------- */
  const sheets = new Map();

  function buildSheet(mag) {
    const el = document.createElement("div");
    el.className = "sheet";
    el.innerHTML = `<canvas></canvas>`;
    material.appendChild(el);
    sheets.set(mag.id, { el, canvas: el.querySelector("canvas") });
    el.addEventListener("click", () => openReader(mag));
    el.addEventListener("mouseenter", () => { if (fanned) { hoverId = mag.id; layoutStack(); } });
    drawSheet(mag.id);
  }
  /** Blattgröße im Stapel: Höhe wie im Design, Breite nach Seitenformat des Hefts */
  function sheetSize(mag) {
    const a = mag ? mag.aspect : DEFAULT_ASPECT;
    return { w: Math.round(SHEET_H * a), h: SHEET_H };
  }
  function drawSheet(m) {
    const s = sheets.get(m);
    if (!s) return;
    const { w, h } = sheetSize(mags[m]);
    if (s.canvas.width !== w * RES) { s.canvas.width = w * RES; s.canvas.height = h * RES; }
    renderPage(s.canvas, m, 0);
  }
  const topId = () => order[order.length - 1];

  // Fährt die Maus über den Stapel, fächern sich die Hefte auf: jedes Cover ist sichtbar und anklickbar
  let fanned = false, hoverId = null;
  material.addEventListener("mouseenter", () => { fanned = true; layoutStack(); });
  material.addEventListener("mouseleave", () => { fanned = false; hoverId = null; layoutStack(); });

  /*
   * Aufgefächerte Anordnung je nach Anzahl der Hefte: [dx, dy, Drehung] relativ zur Mitte des
   * Materialbereichs, dazu die Blattgröße. Bei 5 Heften: drei hinten, zwei vorne (lose verstreut).
   */
  const FAN_LAYOUTS = {
    1: { f: 0.9, pos: [[0, 0, 0]] },
    2: { f: 0.75, pos: [[-95, -10, -5], [95, 10, 6]] },
    3: { f: 0.66, pos: [[-140, 10, -6], [0, -20, 3], [140, 15, 10]] },
    4: { f: 0.58, pos: [[-110, -75, -6], [110, -80, 8], [-75, 95, -9], [85, 100, 10]] },
    5: { f: 0.56, pos: [[-155, -60, -6.5], [0, -95, 3.8], [155, -50, 18], [70, 95, 11], [-90, 90, -9]] },   // 4. Heft (Cats) vorne rechts
  };
  const FAN_CENTER = { x: 235, y: 235 };   // Material-Koordinaten (Bühne: x 1157, y 545)

  function layoutFan() {
    material.querySelectorAll(".sheet.filler").forEach((f) => f.remove());
    const ids = mags.map((m) => m.id);
    const n = ids.length;
    let layout = FAN_LAYOUTS[n];
    if (!layout) {
      // mehr als 5 Hefte: zwei Reihen, gleichmäßig verteilt
      const back = Math.ceil(n / 2), front = n - back;
      const row = (k, dy, off) => Array.from({ length: k }, (_, i) => {
        const t = k > 1 ? i / (k - 1) - 0.5 : 0;
        return [t * 320, dy + Math.abs(t) * 20, t * 18 + off];
      });
      layout = { f: 0.5, pos: [...row(back, -80, 0), ...row(front, 90, 2)] };
    }
    ids.forEach((id, i) => {
      const s = sheets.get(id);
      const sz = sheetSize(mags[id]);
      const [dx, dy, rot] = layout.pos[i];
      const hov = id === hoverId;
      s.el.classList.remove("hidden", "top");
      s.el.style.width = sz.w + "px"; s.el.style.height = sz.h + "px";
      s.el.style.left = FAN_CENTER.x + dx - sz.w / 2 + "px";
      s.el.style.top = FAN_CENTER.y + dy - sz.h / 2 + "px";
      s.el.style.transform = `translateY(${hov ? -12 : 0}px) rotate(${rot}deg) scale(${hov ? layout.f * 1.06 : layout.f})`;
      s.el.style.zIndex = hov ? 50 : i + 1;   // vordere Reihe liegt über der hinteren
    });
  }

  function layoutStack() {
    material.classList.toggle("fanned", fanned);
    if (fanned) return layoutFan();
    const visible = order.slice(-SLOTS.length);
    const offset = SLOTS.length - visible.length;
    // weniger Hefte als Plätze: leere Blätter darunter, damit der Stapel wie im Design aussieht
    material.querySelectorAll(".sheet.filler").forEach((f) => f.remove());
    for (let i = 0; i < offset; i++) {
      const f = document.createElement("div");
      f.className = "sheet filler";
      const fs = sheetSize(mags[topId()]);
      f.style.width = fs.w + "px"; f.style.height = fs.h + "px";
      f.style.left = SLOTS[i].cx - fs.w / 2 + "px";
      f.style.top = SLOTS[i].cy - fs.h / 2 + "px";
      f.style.transform = `rotate(${SLOTS[i].rot}deg)`;
      f.style.zIndex = 0;
      f.addEventListener("click", () => openReader(mags[topId()]));
      material.prepend(f);
    }
    order.forEach((id) => {
      const s = sheets.get(id);
      const vi = visible.indexOf(id);
      if (vi < 0) { s.el.classList.add("hidden"); return; }
      const slot = SLOTS[vi + offset];
      s.el.classList.remove("hidden");
      const sz = sheetSize(mags[id]);
      s.el.style.width = sz.w + "px"; s.el.style.height = sz.h + "px";
      s.el.style.left = slot.cx - sz.w / 2 + "px";
      s.el.style.top = slot.cy - sz.h / 2 + "px";
      s.el.style.transform = `rotate(${slot.rot}deg)`;
      s.el.style.zIndex = vi + 1;
      s.el.classList.toggle("top", id === topId());
    });
  }

  /* ---------------- Leseansicht: Doppelseite neben der Collage ---------------- */
  const spreadCount = (mag) => (mag.spreads ? mag.spreads.length : 1);
  /** erste Seite einer Doppelseite */
  function firstPage(mag, s) {
    const sp = mag.spreads && mag.spreads[s];
    if (!sp) return 0;
    return sp.full != null ? sp.full : sp.left != null ? sp.left : sp.right;
  }
  /*
   * Die beiden Hälften einer Doppelseite, wie sie beim Umblättern gebraucht werden:
   * { p } eine Einzelseite, { p, crop: 0 | 1 } linke/rechte Hälfte einer Querformat-Doppelseite.
   */
  function spreadHalves(mag, s) {
    const sp = mag.spreads && mag.spreads[s];
    if (!sp) return { left: null, right: null };
    if (sp.full != null) return { left: { p: sp.full, crop: 0 }, right: { p: sp.full, crop: 1 } };
    return { left: sp.left == null ? null : { p: sp.left }, right: sp.right == null ? null : { p: sp.right } };
  }
  /** Eine Hälfte in eine einseitige Canvas zeichnen */
  function drawHalf(target, m, half, under = true) {
    if (!half) { target.getContext("2d").clearRect(0, 0, target.width, target.height); return; }
    if (half.crop == null) return renderPage(target, m, half.p, true, under);
    const tmp = document.createElement("canvas");
    tmp.width = target.width * 2; tmp.height = target.height;
    renderPage(tmp, m, half.p, true, under);
    const ctx = target.getContext("2d");
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(tmp, half.crop * target.width, 0, target.width, target.height, 0, 0, target.width, target.height);
  }

  function openReader(mag) {
    if (!mag || mag.error) return;
    panel.hidden = false;
    material.classList.add("away");
    stage.classList.add("reading");      // linke Spalte rückt zur Seite, damit die Doppelseite Platz hat
    view = "reader";
    fanned = false; hoverId = null;
    current = mag;
    order = [...order.filter((x) => x !== mag.id), mag.id]; // geöffnetes Heft liegt danach oben
    layoutStack();
    spreadEl.style.animation = "none"; void spreadEl.offsetWidth; spreadEl.style.animation = "";
    renderReader();
    updateScissorsUI();
    setTimeout(updateRotHandle, 480);   // Collage ist mitgerückt
  }

  function closeReader() {
    panel.hidden = true;
    material.classList.remove("away");
    stage.classList.remove("reading");
    view = null;
    current = null;
    setScissors(false);
    flushTrayToCollage();
    setTimeout(updateRotHandle, 480);
  }

  function sizePage(el, w, h) {
    el.style.width = w + "px";
    el.style.height = h + "px";
    const c = el.querySelector("canvas");
    if (c.width !== w * RES || c.height !== h * RES) { c.width = w * RES; c.height = h * RES; }
    el.querySelector("svg").setAttribute("viewBox", `0 0 ${w} ${h}`);
  }

  function showPage(side, p) {
    showHalf(side, p == null ? null : { p });
  }
  /** Seite oder Hälfte einer Doppelseite anzeigen (Ausschneiden nur auf ganzen Seiten) */
  function showHalf(side, half) {
    const el = bpages[side];
    el.dataset.page = half && half.crop == null ? half.p : "";
    el.classList.toggle("empty", !half);
    drawHalf(el.querySelector("canvas"), current.id, half);
    el.classList.toggle("loading", !!half && !getBase(current.id, half.p).ready);
  }

  function renderReader() {
    if (!current) return;
    const mag = current;
    mag.spread = Math.max(0, Math.min(mag.spread || 0, spreadCount(mag) - 1));
    const { w, h } = bigSize(mag);
    const sp = mag.spreads[mag.spread] || {};
    const full = sp.full != null;              // Querformat-Seite: eine Canvas über beide Seiten
    spreadEl.classList.toggle("full", full);
    if (full) {
      sizePage(bpages.left, w * 2, h);
      showPage("left", sp.full);
      showPage("right", null);
    } else {
      sizePage(bpages.left, w, h);
      sizePage(bpages.right, w, h);
      showPage("left", sp.left);
      showPage("right", sp.right);
    }
    rPrev.disabled = mag.spread === 0;
    rNext.disabled = mag.spread >= spreadCount(mag) - 1;
    prefetch(mag);
  }

  /*
   * Umblättern: ein Blatt mit Vorder- und Rückseite dreht sich um den Bund.
   * Vorwärts klappt die rechte Seite nach links, rückwärts die linke nach rechts.
   * Per Klick läuft das animiert ab, beim Ziehen folgt das Blatt der Maus.
   */
  const canFlip = (dir) => current && current.spread + dir >= 0 && current.spread + dir < spreadCount(current);
  const setLeaf = (leaf, dir, t) => { leaf.style.transform = `rotateY(${dir > 0 ? -180 * t : 180 * t}deg)`; };

  function makeFace(cls, half, w, h) {
    const f = document.createElement("div");
    f.className = "face " + cls + (!half ? " blank" : "");
    const c = document.createElement("canvas");
    c.width = w * RES; c.height = h * RES;
    drawHalf(c, current.id, half, false);   // echtes Loch: beim Umklappen sieht man durch das Blatt hindurch
    f.appendChild(c);
    return f;
  }

  function startLeaf(dir) {
    const mag = current;
    const { w, h } = bigSize(mag);
    const from = mag.spread, to = from + dir;
    const cur = spreadHalves(mag, from), nxt = spreadHalves(mag, to);
    // während des Blätterns zwei Einzelseiten, auch wenn eine Seite eine Querformat-Doppelseite ist
    spreadEl.classList.remove("full");
    sizePage(bpages.left, w, h);
    sizePage(bpages.right, w, h);
    const leaf = document.createElement("div");
    leaf.className = "leaf";
    leaf.style.width = w + "px";
    leaf.style.height = h + "px";
    if (dir > 0) {
      leaf.style.left = w + "px";
      leaf.style.transformOrigin = "0 50%";
      leaf.append(makeFace("front", cur.right, w, h), makeFace("back", nxt.left, w, h));
      showHalf("left", cur.left);
      showHalf("right", nxt.right);             // darunter liegt schon die nächste rechte Seite
    } else {
      leaf.style.left = "0px";
      leaf.style.transformOrigin = "100% 50%";
      leaf.append(makeFace("front", cur.left, w, h), makeFace("back", nxt.right, w, h));
      showHalf("right", cur.right);
      showHalf("left", nxt.left);
    }
    setLeaf(leaf, dir, 0);
    spreadEl.appendChild(leaf);
    return { leaf, dir, from, to };
  }

  /** Blatt zu Ende klappen (complete) oder zurücklegen */
  function finishLeaf(f, complete, t0 = 0) {
    flipping = true;
    const dur = 0.55 * (complete ? 1 - t0 : t0) + 0.12;
    f.leaf.style.transition = `transform ${dur}s cubic-bezier(.3,.6,.4,1)`;
    requestAnimationFrame(() => requestAnimationFrame(() => setLeaf(f.leaf, f.dir, complete ? 1 : 0)));
    setTimeout(() => {
      current.spread = complete ? f.to : f.from;
      f.leaf.remove();
      flipping = false;
      renderReader();
    }, dur * 1000 + 30);
  }

  function flip(dir) {
    if (flipping || dragFlip || !canFlip(dir)) return;
    finishLeaf(startLeaf(dir), true, 0);
  }

  // Klicken (linke/rechte Seite) oder Ziehen zum Blättern
  spreadEl.addEventListener("pointerdown", (e) => {
    if (scissors || flipping || e.button !== 0 || !current) return;
    try { spreadEl.setPointerCapture(e.pointerId); } catch (_) { /* kein aktiver Zeiger */ }
    dragFlip = { x0: e.clientX, moved: false, f: null, t: 0 };
  });
  spreadEl.addEventListener("pointermove", (e) => {
    if (!dragFlip) return;
    const dx = e.clientX - dragFlip.x0;
    if (!dragFlip.moved && Math.abs(dx) < 6) return;
    dragFlip.moved = true;
    const dir = dx < 0 ? 1 : -1;
    if (!dragFlip.f || dragFlip.f.dir !== dir) {
      if (dragFlip.f) { dragFlip.f.leaf.remove(); dragFlip.f = null; renderReader(); }
      if (!canFlip(dir)) return;
      dragFlip.f = startLeaf(dir);
    }
    const pageW = spreadEl.getBoundingClientRect().width / 2;
    dragFlip.t = Math.max(0, Math.min(1, Math.abs(dx) / (pageW * 1.6)));
    setLeaf(dragFlip.f.leaf, dir, dragFlip.t);
  });
  const endFlipDrag = (e) => {
    if (!dragFlip) return;
    const d = dragFlip;
    dragFlip = null;
    if (!d.moved) {
      const r = spreadEl.getBoundingClientRect();
      flip(e.clientX > r.left + r.width / 2 ? 1 : -1);
    } else if (d.f) {
      finishLeaf(d.f, d.t > 0.25, d.t);
    }
  };
  spreadEl.addEventListener("pointerup", endFlipDrag);
  spreadEl.addEventListener("pointercancel", endFlipDrag);

  setupLasso();
  rPrev.addEventListener("click", () => flip(-1));
  rNext.addEventListener("click", () => flip(1));
  rClose.addEventListener("click", closeReader);

  /* ---------------- Schere / Lasso ---------------- */
  function setScissors(on) {
    scissors = on;
    updateScissorsUI();
  }
  function updateScissorsUI() {
    btnScissors.setAttribute("aria-pressed", String(scissors));
    reader.classList.toggle("scissors", scissors);
    stage.classList.toggle("scissors-on", scissors);
  }

  // Lasso über die ganze Fläche: Man kann auch neben der Zeitung anfangen. Beim Loslassen
  // wird die Form auf jede sichtbare Seite zugeschnitten (über den Falz: ein Stück pro Seite).
  const SVG_NS = "http://www.w3.org/2000/svg";
  const lassoSvg = document.createElementNS(SVG_NS, "svg");
  lassoSvg.setAttribute("class", "lasso-layer lasso-global");
  lassoSvg.setAttribute("viewBox", `0 0 ${STAGE_W} ${STAGE_H}`);
  stage.appendChild(lassoSvg);
  // hier startet kein Lasso: Bedienelemente und die Collage-Fläche
  const NO_LASSO = "button, a, .topic, .tools, .collage, .rot-handle, .piece";

  function setupLasso() {
    let pts = null, line = null;
    stage.addEventListener("pointerdown", (e) => {
      if (!scissors || view !== "reader" || flipping || e.button !== 0) return;
      if (e.target.closest(NO_LASSO)) return;
      e.preventDefault(); e.stopPropagation();
      try { stage.setPointerCapture(e.pointerId); } catch (_) { /* kein aktiver Zeiger */ }
      const sp = toStage(e.clientX, e.clientY);
      pts = [[sp.x, sp.y]];
      line = document.createElementNS(SVG_NS, "polyline");
      lassoSvg.appendChild(line);
    });
    stage.addEventListener("pointermove", (e) => {
      if (!pts) return;
      const sp = toStage(e.clientX, e.clientY), last = pts[pts.length - 1];
      if (Math.hypot(sp.x - last[0], sp.y - last[1]) < 1.5) return;
      pts.push([sp.x, sp.y]);
      line.setAttribute("points", pts.map((q) => q.join(",")).join(" "));
    });
    const end = () => {
      if (!pts) return;
      const poly = pts; pts = null;
      if (polyArea(poly) <= 80) { line.remove(); return; }
      const shape = document.createElementNS(SVG_NS, "polygon");
      shape.setAttribute("points", poly.map((q) => q.join(",")).join(" "));
      line.replaceWith(shape);
      setTimeout(() => shape.remove(), 220);
      // Stage-Koordinaten -> Bildschirm -> Koordinaten der jeweiligen Seite
      const r = stage.getBoundingClientRect();
      const screen = poly.map(([x, y]) => [r.left + x * scale, r.top + y * scale]);
      [bpages.left, bpages.right].forEach((pageEl) => {
        if (pageEl.dataset.page === "" || pageEl.classList.contains("loading") || !pageEl.offsetParent) return;
        const svg = pageEl.querySelector("svg");
        const ctm = svg.getScreenCTM();
        if (!ctm) return;
        const inv = ctm.inverse(), pt = svg.createSVGPoint();
        const size = { w: parseFloat(pageEl.style.width), h: parseFloat(pageEl.style.height) };
        const local = screen.map(([x, y]) => { pt.x = x; pt.y = y; const q = pt.matrixTransform(inv); return [q.x, q.y]; });
        const clipped = clipToRect(local, size.w, size.h);
        if (clipped.length >= 3 && polyArea(clipped) > 80) cut(Number(pageEl.dataset.page), clipped, svg, size);
      });
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
  }

  /** Polygon auf das Rechteck 0…w × 0…h zuschneiden (Sutherland–Hodgman) */
  function clipToRect(poly, w, h) {
    const edges = [
      [(p) => p[0] >= 0, (a, b) => a[0] / (a[0] - b[0])],
      [(p) => p[0] <= w, (a, b) => (a[0] - w) / (a[0] - b[0])],
      [(p) => p[1] >= 0, (a, b) => a[1] / (a[1] - b[1])],
      [(p) => p[1] <= h, (a, b) => (a[1] - h) / (a[1] - b[1])],
    ];
    let out = poly;
    for (const [inside, t] of edges) {
      const src = out; out = [];
      for (let i = 0; i < src.length; i++) {
        const a = src[i], b = src[(i + 1) % src.length];
        const ia = inside(a), ib = inside(b);
        if (ia) out.push(a);
        if (ia !== ib) { const k = t(a, b); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
      }
      if (!out.length) break;
    }
    return out.map(([x, y]) => [Math.max(0, Math.min(w, x)), Math.max(0, Math.min(h, y))]);
  }

  function polyArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      a += x1 * y2 - x2 * y1;
    }
    return Math.abs(a / 2);
  }

  function cut(p, poly, svg, { w: pw, h: ph }) {
    const m = current.id;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    poly.forEach(([x, y]) => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); });
    const w = maxX - minX, h = maxY - minY;

    const page = document.createElement("canvas");
    page.width = pw * RES; page.height = ph * RES;
    renderPage(page, m, p, false, false);   // nur diese Seite, ohne das Durchscheinende

    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w * RES)); c.height = Math.max(1, Math.ceil(h * RES));
    const ctx = c.getContext("2d");
    ctx.translate(-minX * RES, -minY * RES);
    polyPath(ctx, poly, 0, 0, RES, RES);
    ctx.save(); ctx.clip();
    ctx.drawImage(page, 0, 0);
    ctx.restore();
    let alpha;
    try {
      alpha = ctx.getImageData(0, 0, c.width, c.height).data;
    } catch (err) {
      console.warn("Ausschneiden nicht möglich (Datei fremder Herkunft). Seite über einen lokalen Server öffnen.", err);
      return;
    }
    let filled = 0;
    for (let i = 3; i < alpha.length; i += 16) if (alpha[i] > 20) filled++;
    if (filled < 20) return; // nur in ein Loch geschnitten

    const id = idCounter++;
    pieceCanvas.set(id, { canvas: c, alpha });

    const pt = svg.createSVGPoint();
    pt.x = minX + w / 2; pt.y = minY + h / 2;
    const cp = pt.matrixTransform(svg.getScreenCTM());
    const sc = toStage(cp.x, cp.y);

    const k = key(m, p);
    const norm = poly.map(([x, y]) => [+(x / pw).toFixed(4), +(y / ph).toFixed(4)]);
    state.holes[k] = [...(state.holes[k] || []), norm];
    // Das Blatt ist durchgeschnitten: auf seiner Rückseite fehlt dieselbe Stelle (gespiegelt)
    const b = backPage(m, p);
    if (b != null) {
      const kb = key(m, b);
      state.holes[kb] = [...(state.holes[kb] || []), norm.map(([x, y]) => [+(1 - x).toFixed(4), y])];
    }
    const piece = { id, topic, place: "tray", x: sc.x - w / 2, y: sc.y - h / 2, w, h, rot: 0, s: 1, z: zCounter++ };
    state.pieces.push(piece);
    renderReader();
    drawSheet(m);
    renderPieces(id);

    // leicht anheben, damit klar ist: das kann man jetzt ziehen
    requestAnimationFrame(() => requestAnimationFrame(() => {
      piece.x -= 18; piece.y -= 18; piece.rot = -5 + Math.random() * 10;
      const el = pieceEls.get(id);
      el.classList.add("animate");
      applyPose(el, piece);
      setTimeout(() => el.classList.remove("animate"), 380);
      commit();
    }));
  }

  /** Beim Schließen: noch nicht platzierte Stücke landen auf der Collage */
  function flushTrayToCollage() {
    const loose = topicPieces().filter((p) => p.place === "tray");
    if (!loose.length) return;
    loose.forEach((p, i) => {
      const maxW = COLLAGE_SIZE.w * 0.45, maxH = COLLAGE_SIZE.h * 0.6;
      p.s = Math.min(p.s, maxW / p.w, maxH / p.h);
      const co = collageOrigin();
      const cx = co.x + COLLAGE_SIZE.w * (0.25 + Math.random() * 0.5);
      const cy = co.y + COLLAGE_SIZE.h * (0.3 + Math.random() * 0.4);
      const el = pieceEls.get(p.id);
      p.x = cx - p.w / 2; p.y = cy - p.h / 2;
      el.classList.add("animate");
      applyPose(el, p);
      setTimeout(() => el.classList.remove("animate"), 380);
    });
    setTimeout(() => {
      const co = collageOrigin();
      loose.forEach((p) => { p.place = "collage"; p.x -= co.x; p.y -= co.y; });
      renderPieces();
      commit();
    }, 400);
  }

  /* ---------------- Stücke ---------------- */
  const pieceEls = new Map();

  function applyPose(el, p) {
    el.style.width = p.w + "px";
    el.style.height = p.h + "px";
    el.style.zIndex = p.z;
    el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg) scale(${p.s})`;
    if (p.id === selectedId) updateRotHandle();
  }

  /* Dreh-Griff: sitzt über dem ausgewählten Stück, Ziehen dreht es (Shift rastet in 15°-Schritten ein) */
  const rotHandle = document.createElement("div");
  rotHandle.className = "rot-handle";
  rotHandle.textContent = "↻";
  rotHandle.title = "Ziehen zum Drehen";
  const rotStem = document.createElement("div");
  rotStem.className = "rot-stem";
  tray.append(rotStem, rotHandle);
  const ROT_GAP = 30;

  function pieceCenter(p) {
    const o = originOf(p.place);
    return { x: o.x + p.x + p.w / 2, y: o.y + p.y + p.h / 2 };
  }
  function updateRotHandle() {
    const p = selectedId && state.pieces.find((q) => q.id === selectedId);
    rotHandle.classList.toggle("show", !!p);
    rotStem.classList.toggle("show", !!p);
    if (!p) return;
    const c = pieceCenter(p);
    const a = (p.rot * Math.PI) / 180;
    const top = (p.h * p.s) / 2;
    const ux = Math.sin(a), uy = -Math.cos(a);           // "oben" im gedrehten Stück
    rotHandle.style.transform = `translate(${c.x + ux * (top + ROT_GAP)}px, ${c.y + uy * (top + ROT_GAP)}px)`;
    rotStem.style.height = ROT_GAP - 13 + "px";
    rotStem.style.transform = `translate(${c.x + ux * top - 1}px, ${c.y + uy * top}px) rotate(${p.rot + 180}deg)`;
  }

  function renderPieces(freshId) {
    const ids = new Set(topicPieces().map((p) => p.id));   // nur die Collage des aktuellen Themas
    for (const [id, el] of pieceEls) if (!ids.has(id)) { el.remove(); pieceEls.delete(id); }
    topicPieces().forEach((p) => {
      let el = pieceEls.get(p.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "piece";
        el.appendChild(pieceCanvas.get(p.id).canvas);
        pieceEls.set(p.id, el);
        if (p.id === freshId) {
          el.classList.add("fresh");
          el.addEventListener("animationend", () => el.classList.remove("fresh"), { once: true });
        }
      }
      const parent = p.place === "collage" ? collageInner : tray;
      if (el.parentNode !== parent) parent.appendChild(el);
      el.classList.toggle("selected", p.id === selectedId);
      applyPose(el, p);
    });
    updateRotHandle();
  }

  const originOf = (place) => (place === "collage" ? collageOrigin() : { x: 0, y: 0 });

  /** Oberstes Stück unter dem Punkt; transparente Bereiche zählen nicht */
  function pieceAt(sx, sy) {
    const sorted = topicPieces()
      .sort((a, b) => (a.place !== b.place ? (a.place === "tray" ? -1 : 1) : b.z - a.z));
    for (const p of sorted) {
      const o = originOf(p.place);
      const lx = sx - o.x, ly = sy - o.y;
      if (p.place === "collage" && (lx < 0 || ly < 0 || lx > COLLAGE_SIZE.w || ly > COLLAGE_SIZE.h)) continue;
      const dx = lx - (p.x + p.w / 2), dy = ly - (p.y + p.h / 2);
      const a = (-p.rot * Math.PI) / 180;
      const u = (dx * Math.cos(a) - dy * Math.sin(a)) / p.s + p.w / 2;
      const v = (dx * Math.sin(a) + dy * Math.cos(a)) / p.s + p.h / 2;
      if (u < 0 || v < 0 || u >= p.w || v >= p.h) continue;
      const pc = pieceCanvas.get(p.id);
      const px = Math.min(pc.canvas.width - 1, Math.floor(u * RES)), py = Math.min(pc.canvas.height - 1, Math.floor(v * RES));
      if (pc.alpha[(py * pc.canvas.width + px) * 4 + 3] > 20) return p;
    }
    return null;
  }

  const inCollage = (sx, sy) => {
    const o = collageOrigin();
    return sx >= o.x && sy >= o.y && sx <= o.x + COLLAGE_SIZE.w && sy <= o.y + COLLAGE_SIZE.h;
  };

  function select(id) {
    selectedId = id;
    pieceEls.forEach((el, pid) => el.classList.toggle("selected", pid === id));
    updateRotHandle();
  }

  let drag = null, rotDrag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const sp = toStage(e.clientX, e.clientY);
    if (e.target === rotHandle) {
      const p = state.pieces.find((q) => q.id === selectedId);
      if (!p) return;
      e.preventDefault(); e.stopPropagation();
      const c = pieceCenter(p);
      rotDrag = { p, c, a0: Math.atan2(sp.y - c.y, sp.x - c.x), r0: p.rot };
      document.body.classList.add("rotating");
      stage.setPointerCapture(e.pointerId);
      return;
    }
    const p = pieceAt(sp.x, sp.y);
    if (!p) {
      if (!e.target.closest(".tool, .round-btn")) select(null);
      return;
    }
    e.preventDefault(); e.stopPropagation();
    const o = originOf(p.place);
    const before = { place: p.place, x: p.x, y: p.y };
    p.place = "tray"; p.x += o.x; p.y += o.y; p.z = zCounter++;
    select(p.id);
    renderPieces();
    const el = pieceEls.get(p.id);
    el.classList.add("dragging");
    document.body.classList.add("dragging-piece");
    drag = { p, el, before, dx: sp.x - p.x, dy: sp.y - p.y, moved: false };
    stage.setPointerCapture(e.pointerId);
  }, true);

  stage.addEventListener("pointermove", (e) => {
    const sp = toStage(e.clientX, e.clientY);
    if (rotDrag) {
      const { p, c, a0, r0 } = rotDrag;
      let r = r0 + ((Math.atan2(sp.y - c.y, sp.x - c.x) - a0) * 180) / Math.PI;
      if (e.shiftKey) r = Math.round(r / 15) * 15;
      p.rot = r;
      applyPose(pieceEls.get(p.id), p);
      return;
    }
    if (!drag) {
      document.body.classList.toggle("over-piece", !!pieceAt(sp.x, sp.y));
      return;
    }
    if (!drag.moved && Math.hypot(sp.x - drag.dx - drag.p.x, sp.y - drag.dy - drag.p.y) < 3) return;
    drag.moved = true;
    drag.p.x = sp.x - drag.dx; drag.p.y = sp.y - drag.dy;
    applyPose(drag.el, drag.p);
    collageEl.classList.toggle("drop-hover", inCollage(sp.x, sp.y));
  });

  function endDrag(e) {
    if (rotDrag) {
      rotDrag = null;
      document.body.classList.remove("rotating");
      commit();
      return;
    }
    if (!drag) return;
    const { p, el, before } = drag;
    const sp = toStage(e.clientX, e.clientY);
    el.classList.remove("dragging");
    document.body.classList.remove("dragging-piece");
    collageEl.classList.remove("drop-hover");
    if (drag.moved && inCollage(sp.x, sp.y)) {
      const co = collageOrigin();
      p.place = "collage"; p.x -= co.x; p.y -= co.y;
      renderPieces();
      commit();
    } else if (before.place === "tray") {
      renderPieces();
      if (drag.moved) commit();
    } else if (!drag.moved) {
      Object.assign(p, before);
      renderPieces();
    } else {
      // aus der Collage gezogen und daneben losgelassen: zurückschnappen
      const o = originOf(before.place);
      el.classList.add("animate");
      p.x = before.x + o.x; p.y = before.y + o.y;
      applyPose(el, p);
      setTimeout(() => { el.classList.remove("animate"); Object.assign(p, before); renderPieces(); }, 360);
    }
    drag = null;
  }
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  // Drehen (Mausrad) und Skalieren (Shift + Mausrad)
  let wheelTimer = null;
  stage.addEventListener("wheel", (e) => {
    const sp = toStage(e.clientX, e.clientY);
    const p = pieceAt(sp.x, sp.y);
    if (!p) return;
    e.preventDefault();
    const d = e.deltaY || e.deltaX;
    if (e.shiftKey || e.altKey) p.s = Math.max(0.15, Math.min(5, p.s * Math.exp(-d * 0.0025)));
    else p.rot += d * 0.15;
    select(p.id);
    applyPose(pieceEls.get(p.id), p);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(commit, 300);
  }, { passive: false });

  /* ---------------- Werkzeuge ---------------- */
  btnScissors.addEventListener("click", () => {
    if (!view) { setScissors(true); openReader(mags[topId()]); }
    else setScissors(!scissors);
  });
  btnUndo.addEventListener("click", undo);
  btnRedo.addEventListener("click", redo);
  btnDelete.addEventListener("click", deleteAction);

  function deleteAction() {
    if (selectedId) {
      state.pieces = state.pieces.filter((p) => p.id !== selectedId);
      selectedId = null;
    } else {
      const n = state.pieces.length;
      state.pieces = state.pieces.filter((p) => p.place !== "collage" || p.topic !== topic);
      if (state.pieces.length === n) return;
    }
    renderPieces();
    commit();
  }

  addEventListener("keydown", (e) => {
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    if (mod && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && k === "y") { e.preventDefault(); redo(); }
    else if (e.key === "Delete" || e.key === "Backspace") { if (selectedId) { e.preventDefault(); deleteAction(); } }
    else if (e.key === "Escape") {
      if (scissors && view === "reader") setScissors(false);
      else if (view) closeReader();
      else select(null);
    }
    else if (k === "s" && !mod && view) setScissors(!scissors);
    else if (e.key === "ArrowRight" && view === "reader") flip(1);
    else if (e.key === "ArrowLeft" && view === "reader") flip(-1);
  });

  /* ---------------- Hochladen ---------------- */
  async function addFiles(files) {
    files = [...files];
    const pdfs = files.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    const imgs = files.filter((f) => f.type.startsWith("image/"))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const f of pdfs) {
      addMagazine({ title: f.name.replace(/\.pdf$/i, ""), pdfData: new Uint8Array(await f.arrayBuffer()) });
    }
    if (imgs.length) addMagazine({ title: imgs[0].name.replace(/\.[^.]+$/, ""), images: imgs.map((f) => URL.createObjectURL(f)) });
    if (pdfs.length || imgs.length) {
      layoutStack();
      openReader(mags[mags.length - 1]);
    }
  }
  addEventListener("dragover", (e) => e.preventDefault());
  addEventListener("drop", (e) => {
    e.preventDefault();
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  });

  /* ---------------- Thema-Umschalter ---------------- */
  const topicEl = $("#topic"), topicKnob = $("#topicKnob"), topicWord = $("#topicWord");
  function placeKnob() {
    const b = topicEl.querySelector(".topic-opt.active");
    topicKnob.style.width = b.offsetWidth + "px";
    topicKnob.style.transform = `translateX(${b.offsetLeft}px)`;
  }
  function setTopic(t) {
    if (t === topic || !TOPICS[t]) return;
    const loose = topicPieces().some((p) => p.place === "tray");
    flushTrayToCollage();          // lose Stücke gehören noch zur bisherigen Collage
    topic = t;
    topicEl.querySelectorAll(".topic-opt").forEach((b) => {
      const on = b.dataset.topic === t;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", String(on));
    });
    topicWord.textContent = TOPICS[t];
    placeKnob();
    select(null);
    if (loose) setTimeout(renderPieces, 420); else renderPieces();
  }
  topicEl.querySelectorAll(".topic-opt").forEach((b) => b.addEventListener("click", () => {
    setTopic(b.dataset.topic);
    try { sessionStorage.setItem("ki-thema", topic); } catch (e) {}
  }));
  // Thema aus der Einbettung (einbettung.html) übernehmen
  try { const saved = sessionStorage.getItem("ki-thema"); if (saved) setTopic(saved); } catch (e) {}
  placeKnob();
  document.fonts && document.fonts.ready.then(placeKnob);

  /* ---------------- Collagen als Bild sichern (für den Vergleich, vergleich.html) ---------------- */
  // Pro Thema ein JPEG der Collage-Fläche in sessionStorage "ki-collagen"; null = keine Collage.
  function collageBild(t) {
    const pieces = state.pieces
      .filter((p) => p.place === "collage" && (p.topic || "feminin") === t && pieceCanvas.has(p.id))
      .sort((a, b) => a.z - b.z);
    if (!pieces.length) return null;
    const c = document.createElement("canvas");
    c.width = COLLAGE_SIZE.w * RES; c.height = COLLAGE_SIZE.h * RES;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fdfdfd";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(RES, RES);
    pieces.forEach((p) => {
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.scale(p.s, p.s);
      ctx.drawImage(pieceCanvas.get(p.id).canvas, -p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    try { return c.toDataURL("image/jpeg", 0.85); } catch (e) { return null; }
  }
  function collagenSichern() {
    const out = {};
    Object.keys(TOPICS).forEach((t) => { out[t] = collageBild(t); });
    try { sessionStorage.setItem("ki-collagen", JSON.stringify(out)); } catch (e) {}
  }
  // Weiter: lose Stücke erst auf die Collage legen, dann sichern und weitergehen
  document.querySelector(".next").addEventListener("click", (e) => {
    e.preventDefault();
    const href = e.currentTarget.href;
    const lose = topicPieces().some((p) => p.place === "tray");
    const offen = !!view;
    if (offen) closeReader(); else if (lose) flushTrayToCollage();
    setTimeout(async () => { collagenSichern(); await jetztSpeichern(); location.href = href; }, offen || lose ? 450 : 0);
  });

  /* ---------------- Collage erhalten ---------------- */
  // Zustand (Stücke, Löcher in den Heften) und die ausgeschnittenen Stücke als Bilder liegen in
  // IndexedDB (für sessionStorage zu groß). Wie die übrigen Eingaben der Intervention gilt das
  // für die Browser-Sitzung: In einer neuen Sitzung startet die Collage leer.
  const DB_NAME = "ki-collage";
  const SITZUNG = "ki-collage-sitzung";
  let neueSitzung = false;
  try {
    if (!sessionStorage.getItem(SITZUNG)) { sessionStorage.setItem(SITZUNG, "1"); neueSitzung = true; }
  } catch (e) {}

  let dbPromise = null;
  function db() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("bilder"); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return dbPromise;
  }
  const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const fertig = (tx) => new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(tx.error); });

  let saveTimer = null, bereit = false;
  const gespeichert = new Set();   // Stücke, deren Bild schon in der Datenbank liegt
  function speichernBald() {
    if (!bereit) return;           // erst nach dem Wiederherstellen
    clearTimeout(saveTimer);
    saveTimer = setTimeout(speichern, 300);
  }
  // vor einem Seitenwechsel: ausstehendes Speichern sofort erledigen
  function jetztSpeichern() {
    if (!saveTimer) return Promise.resolve();
    clearTimeout(saveTimer);
    return speichern();
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || a.classList.contains("next") || !saveTimer || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    jetztSpeichern().then(() => { location.href = a.href; });
  });

  async function speichern() {
    saveTimer = null;
    try {
      const snap = clone(state);
      const ids = new Set(snap.pieces.map((p) => p.id));
      const neu = await Promise.all([...ids].filter((id) => !gespeichert.has(id) && pieceCanvas.has(id)).map((id) =>
        new Promise((resolve) => pieceCanvas.get(id).canvas.toBlob((b) => resolve([id, b]), "image/png"))));
      const d = await db();
      const tx = d.transaction(["kv", "bilder"], "readwrite");
      const bilder = tx.objectStore("bilder");
      neu.forEach(([id, b]) => { if (b) { bilder.put(b, id); gespeichert.add(id); } });
      [...gespeichert].filter((id) => !ids.has(id)).forEach((id) => { bilder.delete(id); gespeichert.delete(id); });
      tx.objectStore("kv").put({ state: snap, idCounter, zCounter }, "collage");
      await fertig(tx);
    } catch (e) {
      console.warn("Collage konnte nicht gespeichert werden.", e);
    }
  }

  async function wiederherstellen() {
    const d = await db();
    if (neueSitzung) {
      const tx = d.transaction(["kv", "bilder"], "readwrite");
      tx.objectStore("kv").clear(); tx.objectStore("bilder").clear();
      await fertig(tx);
      return;
    }
    const tx = d.transaction(["kv", "bilder"], "readonly");
    const daten = await req(tx.objectStore("kv").get("collage"));
    if (!daten || !daten.state) return;
    const bilder = tx.objectStore("bilder");
    const blobs = await Promise.all(daten.state.pieces.map((p) => req(bilder.get(p.id)).then((b) => [p, b])));

    const pieces = [];
    for (const [p, blob] of blobs) {
      if (!blob) continue;
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = bmp.width; c.height = bmp.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(bmp, 0, 0);
      pieceCanvas.set(p.id, { canvas: c, alpha: ctx.getImageData(0, 0, c.width, c.height).data });
      gespeichert.add(p.id);
      // lose Stücke (Leseansicht war offen) landen auf der Collage
      if (p.place === "tray") {
        p.s = Math.min(p.s, (COLLAGE_SIZE.w * 0.45) / p.w, (COLLAGE_SIZE.h * 0.6) / p.h);
        p.x = COLLAGE_SIZE.w * (0.25 + Math.random() * 0.5) - p.w / 2;
        p.y = COLLAGE_SIZE.h * (0.3 + Math.random() * 0.4) - p.h / 2;
        p.place = "collage";
      }
      pieces.push(p);
    }
    // Löcher nur für die festen Hefte; hochgeladene Hefte gibt es nach dem Neuladen nicht mehr
    const holes = {};
    Object.entries(daten.state.holes || {}).forEach(([k, v]) => { if (+k.split(":")[0] < mags.length) holes[k] = v; });

    // bereits begonnene Arbeit (falls schon geschnitten wurde) nicht überschreiben
    if (state.pieces.length) return;
    state = { pieces, holes };
    idCounter = Math.max(daten.idCounter || 1, ...pieces.map((p) => p.id + 1));
    zCounter = Math.max(daten.zCounter || 1, ...pieces.map((p) => p.z + 1));
    history = []; hIndex = -1;
    renderPieces();
    refreshAll();
  }

  /* ---------------- Start ---------------- */
  (window.MAGAZINES || []).forEach(addMagazine);
  layoutStack();
  updateScissorsUI();
  wiederherstellen()
    .catch((e) => console.warn("Collage konnte nicht wiederhergestellt werden.", e))
    .finally(() => { bereit = true; commit(); });
})();
