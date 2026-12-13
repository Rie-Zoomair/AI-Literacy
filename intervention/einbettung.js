// Einbettung (Figma 141:545): Gegenstand beschreiben, Foto hochladen und dann über den
// Umschalter zuordnen – drückt er Femininität oder Maskulinität aus?
// Wer möchte, macht beides: Auf der anderen Seite des Umschalters gibt es ein eigenes,
// leeres Formular für einen zweiten Gegenstand. Alles bleibt für die Sitzung im Browser
// (sessionStorage), auch beim Weiter-/Zurückgehen; die Collage startet mit der gewählten Seite.
(() => {
  "use strict";

  const TOPICS = { feminin: "Femininität", maskulin: "Maskulinität" };
  const KEY_TOPIC = "ki-thema";
  const KEY_DATA = "ki-einbettung";
  const PHOTO_MAX = 1600; // längste Kante des gespeicherten Fotos in px

  const $ = (s) => document.querySelector(s);
  const topicEl = $("#topic"), topicKnob = $("#topicKnob");
  const hint = $("#topicHint"), hintText = $("#topicHintText");
  const nameEl = $("#objName"), whyEl = $("#objWhy");
  const upload = $("#upload"), input = $("#uploadInput");
  const preview = $("#uploadPreview"), removeBtn = $("#uploadRemove");
  const nextBtn = $(".next");

  /* ---------------- Zustand ---------------- */
  // data.draft: Eingaben, solange noch nicht zugeordnet; data.feminin / data.maskulin: zugeordnet
  const empty = () => ({ name: "", why: "", photo: null });
  const filled = (e) => !!(e && (e.name.trim() || e.why.trim() || e.photo));

  let data = {};
  try { data = JSON.parse(sessionStorage.getItem(KEY_DATA)) || {}; } catch (e) {}
  // aktuelle Seite; null = noch nicht zugeordnet
  let topic = Object.keys(TOPICS).find((t) => filled(data[t])) ? (() => {
    try { const t = sessionStorage.getItem(KEY_TOPIC); return TOPICS[t] ? t : null; } catch (e) { return null; }
  })() : null;

  const slot = () => topic || "draft";
  const entry = () => (data[slot()] = data[slot()] || empty());
  const other = () => (topic === "feminin" ? "maskulin" : "feminin");

  function save() {
    try {
      if (topic) sessionStorage.setItem(KEY_TOPIC, topic);
      sessionStorage.setItem(KEY_DATA, JSON.stringify(data));
    } catch (e) {
      // Speicher voll (großes Foto): Text trotzdem behalten
      try {
        const light = {};
        Object.keys(data).forEach((t) => { light[t] = { ...data[t], photo: null }; });
        sessionStorage.setItem(KEY_DATA, JSON.stringify(light));
      } catch (e2) {}
    }
  }

  /* ---------------- Anzeige ---------------- */
  function showPhoto(src) {
    upload.classList.toggle("has-photo", !!src);
    preview.hidden = !src;
    removeBtn.hidden = !src;
    if (src) preview.src = src; else preview.removeAttribute("src");
  }

  function placeKnob() {
    const b = topicEl.querySelector(".topic-opt.active");
    if (!b) return;
    topicKnob.style.width = b.offsetWidth + "px";
    topicKnob.style.transform = `translateX(${b.offsetLeft}px)`;
  }

  // Hinweis mit Pfeil:
  //  – nach dem Upload, solange nicht zugeordnet: zur Zuordnung auffordern
  //  – auf der noch leeren zweiten Seite: zweiter Gegenstand – oder den ersten hierher verschieben
  function updateHint() {
    hintText.textContent = "";
    if (!topic) {
      if (!entry().photo) { hint.hidden = true; return; }
      hintText.textContent = "Femininität oder Maskulinität? Ordne deinen Gegenstand hier zu";
    } else if (!filled(data[topic]) && filled(data[other()])) {
      hintText.append(`Zweiter Gegenstand für ${TOPICS[topic]} – oder `);
      const move = document.createElement("button");
      move.type = "button";
      move.className = "topic-hint-move";
      move.textContent = "deinen Gegenstand hierher verschieben";
      move.addEventListener("click", () => {
        data[topic] = data[other()];
        data[other()] = empty();
        render();
        save();
      });
      hintText.append(move);
    } else {
      hint.hidden = true;
      return;
    }
    hint.hidden = false;
  }

  function render() {
    const e = entry();
    nameEl.value = e.name;
    whyEl.value = e.why;
    showPhoto(e.photo);
    topicEl.classList.toggle("none", !topic);
    topicEl.querySelectorAll(".topic-opt").forEach((b) => {
      const on = b.dataset.topic === topic;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", String(on));
    });
    placeKnob();
    updateHint();
  }

  /* ---------------- Umschalter: zuordnen bzw. Seite wechseln ---------------- */
  function setTopic(t) {
    if (!TOPICS[t] || t === topic) return;
    if (!topic) {
      // erste Wahl: bisherige Eingaben gehören jetzt zu dieser Seite
      if (filled(data.draft) || !filled(data[t])) data[t] = data.draft || empty();
      delete data.draft;
    }
    topic = t;
    render();
    save();
  }
  topicEl.querySelectorAll(".topic-opt").forEach((b) => b.addEventListener("click", () => setTopic(b.dataset.topic)));

  // Weiter erst, wenn der Gegenstand zugeordnet ist
  nextBtn.addEventListener("click", (e) => {
    if (topic) return;
    e.preventDefault();
    hintText.textContent = "Femininität oder Maskulinität? Ordne deinen Gegenstand hier zu";
    hint.hidden = false;
    hint.classList.remove("nudge");
    void hint.offsetWidth;
    hint.classList.add("nudge");
  });

  /* ---------------- Textfelder ---------------- */
  nameEl.addEventListener("input", () => { entry().name = nameEl.value; save(); updateHint(); });
  whyEl.addEventListener("input", () => { entry().why = whyEl.value; save(); updateHint(); });
  nameEl.addEventListener("keydown", (e) => { if (e.key === "Enter") whyEl.focus(); });

  /* ---------------- Foto ---------------- */
  // Bild verkleinern, damit es in den Sitzungsspeicher passt
  function readPhoto(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const f = Math.min(1, PHOTO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * f);
        c.height = Math.round(img.naturalHeight * f);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(); };
      img.src = url;
    });
  }
  function takeFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const forSlot = slot();
    readPhoto(file).then((src) => {
      data[forSlot] = data[forSlot] || empty();
      data[forSlot].photo = src;
      if (forSlot === slot()) { showPhoto(src); updateHint(); }
      save();
    }).catch(() => {});
  }

  upload.addEventListener("click", (e) => { if (e.target !== removeBtn) input.click(); });
  upload.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); }
  });
  input.addEventListener("change", () => { takeFile(input.files[0]); input.value = ""; });
  removeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    entry().photo = null;
    showPhoto(null);
    updateHint();
    save();
  });

  // Drag & Drop
  let depth = 0;
  upload.addEventListener("dragenter", (e) => { e.preventDefault(); depth++; upload.classList.add("drop-hover"); });
  upload.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; upload.classList.remove("drop-hover"); } });
  addEventListener("dragover", (e) => e.preventDefault());
  addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    upload.classList.remove("drop-hover");
    if (e.dataTransfer.files.length) takeFile(e.dataTransfer.files[0]);
  });

  /* ---------------- Start ---------------- */
  render();
  document.fonts && document.fonts.ready.then(placeKnob);
})();
