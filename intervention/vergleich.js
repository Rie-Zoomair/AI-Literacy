// Vergleich (Figma 179:970 "2.2"): KI-Bild beschreiben und mit der eigenen Collage vergleichen.
// Eine Runde pro gemachter Collage: hat jemand nur eine Collage, gibt es eine Runde,
// bei zwei Collagen zwei (vergleich.html?runde=2). Jede Runde startet auf ihrem Thema;
// über den Umschalter kann man jederzeit wechseln, jedes Thema hat eigene Bilder und Antworten.
// Verglichen wird immer mit dem KI-Bild desselben Themas, und zwar mit dem, das auf der
// Prototyping-Seite ausgewählt war. Danach folgen die Skalen (skalen.html) desselben Themas.
(() => {
  "use strict";

  const TOPICS = { feminin: "Femininität", maskulin: "Maskulinität" };
  const KEY_ANTWORT = "ki-vergleich";
  const $ = (s) => document.querySelector(s);
  const read = (k, fb) => { try { return JSON.parse(sessionStorage.getItem(k)) || fb; } catch (e) { return fb; } };
  const topicEl = $("#topic"), topicKnob = $("#topicKnob");

  /* ---------------- Runden ---------------- */
  let erstes = null;
  try { erstes = sessionStorage.getItem("ki-thema"); } catch (e) {}
  if (!TOPICS[erstes]) erstes = "feminin";
  const anderes = erstes === "feminin" ? "maskulin" : "feminin";
  const collagen = read("ki-collagen", {});
  // Themen mit Collage, das zuerst gewählte zuerst; ohne Collage: das gewählte Thema
  let runden = [erstes, anderes].filter((t) => collagen[t]);
  if (!runden.length) runden = [erstes];

  const nr = Math.min(runden.length, Math.max(1, parseInt(new URLSearchParams(location.search).get("runde"), 10) || 1));
  let topic = runden[nr - 1];
  // Ablauf: Vergleich A → Skalen A → Vergleich B → Skalen B
  if (nr > 1) $("#backLink").href = `skalen.html?runde=${nr - 1}`;
  $("#nextLink").href = nr > 1 ? `skalen.html?runde=${nr}` : "skalen.html";

  /* ---------------- Daten ---------------- */
  const chats = read("ki-prototyping", {});
  const auswahl = read("ki-auswahl", {});
  function kiBild(t) {
    const verlauf = chats[t] || [];
    const gewaehlt = verlauf[auswahl[t]];
    const m = gewaehlt && gewaehlt.von === "ki" ? gewaehlt : [...verlauf].reverse().find((x) => x.von === "ki");
    return m && m.bild;
  }
  const antworten = read(KEY_ANTWORT, {});
  const antwort = (t) => (antworten[t] = antworten[t] || { beschreibung: "", vergleich: "" });

  /* ---------------- Anzeige ---------------- */
  function fuelle(btn, src) {
    const img = btn.querySelector(".vg-img");
    btn.classList.remove("has-image");
    btn.disabled = true;
    img.hidden = true;
    img.onload = null;
    img.removeAttribute("src");
    if (!src) return; // kein Bild: Platzhalter-Icon bleibt
    img.onload = () => { img.hidden = false; btn.classList.add("has-image"); btn.disabled = false; };
    img.src = src;
  }

  const felder = [["#fBeschreibung", "beschreibung"], ["#fVergleich", "vergleich"]];
  function placeKnob() {
    const b = topicEl.querySelector(".topic-opt.active");
    if (!b) return;
    topicKnob.style.width = b.offsetWidth + "px";
    topicKnob.style.transform = `translateX(${b.offsetLeft}px)`;
  }
  function render() {
    topicEl.querySelectorAll(".topic-opt").forEach((b) => {
      const on = b.dataset.topic === topic;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", String(on));
    });
    placeKnob();
    fuelle($("#bildKi"), kiBild(topic));
    fuelle($("#bildCollage"), collagen[topic]);
    felder.forEach(([sel, key]) => { $(sel).value = antwort(topic)[key]; });
  }
  topicEl.querySelectorAll(".topic-opt").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.topic === topic) return;
    topic = b.dataset.topic;
    render();
  }));

  /* ---------------- Antworten (pro Thema, für die Sitzung) ---------------- */
  felder.forEach(([sel, key]) => {
    $(sel).addEventListener("input", (e) => {
      antwort(topic)[key] = e.target.value;
      try { sessionStorage.setItem(KEY_ANTWORT, JSON.stringify(antworten)); } catch (err) {}
    });
  });

  /* ---------------- Großansicht ---------------- */
  const box = $("#lightbox"), boxImg = $("#lightboxImg");
  document.querySelectorAll(".vg-bild").forEach((btn) => btn.addEventListener("click", () => {
    const img = btn.querySelector(".vg-img");
    if (img.hidden) return;
    boxImg.src = img.src;
    boxImg.alt = img.alt;
    box.hidden = false;
  }));
  box.addEventListener("click", () => { box.hidden = true; });
  addEventListener("keydown", (e) => { if (e.key === "Escape") box.hidden = true; });

  /* ---------------- Start ---------------- */
  render();
  document.fonts && document.fonts.ready.then(placeKnob);
})();
