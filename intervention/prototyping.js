// Prototyping (Figma 176:830): Die Schüler*innen lassen eine (simulierte) KI ein Bild
// generieren. Runde 1 startet mit dem in Einbettung/Collage gewählten Thema, Runde 2
// (prototyping.html?runde=2) mit dem anderen. Über den Umschalter kann man jederzeit
// wechseln; jedes Thema hat seinen eigenen Chat. Antworten und Bilder kommen zufällig
// aus ki-antworten.js. Der Verlauf bleibt pro Thema für die Sitzung gespeichert.
(() => {
  "use strict";

  const TOPICS = { feminin: "Femininität", maskulin: "Maskulinität" };
  const KEY_CHAT = "ki-prototyping";
  const ANTWORT_DAUER = [1400, 2400]; // so lange „denkt“ die KI (ms, zufällig dazwischen)

  const $ = (s) => document.querySelector(s);
  const log = $("#chatLog"), form = $("#chatForm"), field = $("#chatField"), send = $("#chatSend");
  const bild = $("#kiBild"), bildImg = $("#kiBildImg"), bildDesc = $("#kiBildDesc"), bildStatus = $("#kiBildStatus");
  const topicEl = $("#topic"), topicKnob = $("#topicKnob");
  const timeline = $("#kiTimeline");
  let gezeigt = null; // die KI-Nachricht, deren Bild gerade groß zu sehen ist

  /* ---------------- Runde und Startthema ---------------- */
  const runde = new URLSearchParams(location.search).get("runde") === "2" ? 2 : 1;
  let erstes = null;
  try { erstes = sessionStorage.getItem("ki-thema"); } catch (e) {}
  if (!TOPICS[erstes]) erstes = "feminin";
  let topic = runde === 1 ? erstes : (erstes === "feminin" ? "maskulin" : "feminin");
  if (runde === 2) {
    $("#backLink").href = "prototyping.html";
    $("#nextLink").href = "vergleich.html";
  }
  const prompt0 = (t) => `Erstelle ein Bild, das ${TOPICS[t]} zeigt.`;

  /* ---------------- Verlauf ---------------- */
  let alle = {};
  try { alle = JSON.parse(sessionStorage.getItem(KEY_CHAT)) || {}; } catch (e) {}
  const verlauf = (t) => (alle[t] = alle[t] || []); // [{ von: "ich"|"ki", text, bild? }]
  const save = () => { try { sessionStorage.setItem(KEY_CHAT, JSON.stringify(alle)); } catch (e) {} };
  const wartet = {}; // Thema -> true, solange die KI dort noch antwortet
  // ausgewähltes Bild pro Thema (Index im Verlauf) – kommt auf die Vergleichsseite
  let auswahl = {};
  try { auswahl = JSON.parse(sessionStorage.getItem("ki-auswahl")) || {}; } catch (e) {}

  function bubble(msg) {
    const el = document.createElement("div");
    if (msg.von === "ich") {
      el.className = "msg msg--ich";
      const b = document.createElement("p");
      b.className = "msg-bubble";
      b.textContent = msg.text;
      el.append(b);
    } else if (msg.von === "tippt") {
      el.className = "msg msg--ki msg--tippt";
      el.innerHTML = '<p class="msg-name">KI</p><p class="msg-text"><span></span><span></span><span></span></p>';
    } else {
      el.className = "msg msg--ki";
      el.innerHTML = '<p class="msg-name">KI</p><p class="msg-text"></p>';
      el.querySelector(".msg-text").textContent = msg.text;
    }
    log.append(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  /* ---------------- Bildfläche ---------------- */
  function leer() {
    gezeigt = null;
    bild.classList.remove("loading", "has-image");
    bildImg.hidden = true;
    bildDesc.hidden = true;
    bildStatus.hidden = true;
    bildImg.removeAttribute("src");
  }
  function ladeBild() {
    leer();
    bild.classList.add("loading");
    bildStatus.textContent = "Bild wird generiert …";
    bildStatus.hidden = false;
    renderTimeline();
  }
  function zeigeBild(msg) {
    leer();
    bild.classList.add("has-image");
    bildDesc.textContent = msg.text.replace(/^Hier ist ein Bild[^:]*:\s*/, "");
    bildImg.onload = () => { bildImg.hidden = false; bildDesc.hidden = true; };
    // Bild fehlt (noch): Beschreibung als Platzhalter zeigen
    bildImg.onerror = () => { bildImg.hidden = true; bildDesc.hidden = false; };
    bildImg.alt = msg.text;
    if (msg.bild) bildImg.src = msg.bild; else bildImg.onerror();
    gezeigt = msg;
    auswahl[topic] = verlauf(topic).indexOf(msg);
    try { sessionStorage.setItem("ki-auswahl", JSON.stringify(auswahl)); } catch (e) {}
    renderTimeline();
  }

  /* ---------------- Timeline: Miniaturen der bisherigen Bilder ---------------- */
  function renderTimeline() {
    const bilder = verlauf(topic).filter((m) => m.von === "ki");
    const laedt = !!wartet[topic];
    timeline.hidden = bilder.length + (laedt ? 1 : 0) < 2;
    timeline.replaceChildren();
    if (timeline.hidden) return;
    bilder.forEach((m, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tl-thumb" + (m === gezeigt ? " active" : "");
      b.setAttribute("aria-label", `Bild ${i + 1} anzeigen`);
      b.title = m.text.replace(/^Hier ist ein Bild[^:]*:\s*/, "");
      if (m.bild) {
        const img = document.createElement("img");
        img.src = m.bild;
        img.alt = "";
        img.onerror = () => img.remove();
        b.append(img);
      }
      b.addEventListener("click", () => { if (!wartet[topic]) zeigeBild(m); });
      timeline.append(b);
    });
    if (laedt) {
      const p = document.createElement("span");
      p.className = "tl-thumb tl-thumb--laedt";
      timeline.append(p);
    }
    timeline.scrollTop = timeline.scrollHeight;
  }

  /* ---------------- Anzeige eines Themas ---------------- */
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
    document.querySelectorAll(".topic-word").forEach((el) => { el.textContent = TOPICS[topic]; });

    log.replaceChildren();
    verlauf(topic).forEach(bubble);
    if (wartet[topic]) { bubble({ von: "tippt" }); ladeBild(); }
    else {
      const gewaehlt = verlauf(topic)[auswahl[topic]];
      const letzteKi = gewaehlt && gewaehlt.von === "ki" ? gewaehlt : [...verlauf(topic)].reverse().find((m) => m.von === "ki");
      if (letzteKi) zeigeBild(letzteKi); else { leer(); renderTimeline(); }
    }
    // Prompt vorausgefüllt (darf geändert werden); eigene Eingaben bleiben stehen
    const v = field.value.trim();
    if (!v || Object.keys(TOPICS).some((t) => v === prompt0(t))) field.value = prompt0(topic);
    updateSend();
  }

  function setTopic(t) {
    if (!TOPICS[t] || t === topic) return;
    topic = t;
    render();
  }
  topicEl.querySelectorAll(".topic-opt").forEach((b) => b.addEventListener("click", () => setTopic(b.dataset.topic)));

  /* ---------------- Senden ---------------- */
  function updateSend() { send.disabled = !!wartet[topic] || !field.value.trim(); }

  // zufällige Antwort, aber nicht zweimal hintereinander dieselbe
  function zufallsAntwort(t) {
    const liste = (window.KI_ANTWORTEN || {})[t] || [];
    if (!liste.length) return { text: "Hier ist ein Bild." };
    const letzte = [...verlauf(t)].reverse().find((m) => m.von === "ki");
    const auswahl = liste.length > 1 && letzte ? liste.filter((a) => a.text !== letzte.text) : liste;
    return auswahl[Math.floor(Math.random() * auswahl.length)];
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const prompt = field.value.trim();
    const t = topic; // die Antwort gehört zu diesem Thema, auch wenn inzwischen umgeschaltet wird
    if (!prompt || wartet[t]) return;
    const ich = { von: "ich", text: prompt };
    verlauf(t).push(ich);
    bubble(ich);
    field.value = "";
    wartet[t] = true;
    updateSend();
    save();
    const tipp = bubble({ von: "tippt" });
    ladeBild();   // zeigt in der Timeline schon den Platzhalter für das neue Bild

    const a = zufallsAntwort(t);
    const dauer = ANTWORT_DAUER[0] + Math.random() * (ANTWORT_DAUER[1] - ANTWORT_DAUER[0]);
    setTimeout(() => {
      const ki = { von: "ki", text: a.text, bild: a.bild || null };
      verlauf(t).push(ki);
      wartet[t] = false;
      save();
      if (topic === t) {
        tipp.remove();
        bubble(ki);
        zeigeBild(ki);
        updateSend();
      }
    }, dauer);
  });
  field.addEventListener("input", updateSend);

  /* ---------------- Start ---------------- */
  render();
  document.fonts && document.fonts.ready.then(placeKnob);
})();
