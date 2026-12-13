// KI-Reflexion (Figma 180:1267 "2.4"): Die (simulierte) KI reflektiert ihr eigenes Bild
// (neutral, ohne Wertung von uns). Angehängt ist das Bild, das auf der Prototyping-Seite zuletzt ausgewählt war.
// Rechts notieren die Schüler*innen, was die KI benennt.
//
// Ablauf: nach den Skalen. Runde 1 = zuerst gewähltes Thema, Runde 2 (?runde=2) = das andere
// (KI-Bilder gibt es für beide Themen). Über den Umschalter kann man jederzeit wechseln;
// jedes Thema hat eigenen Chat und eigene Notizen. Texte kommen aus ki-reflexionen.js.
(() => {
  "use strict";

  const TOPICS = { feminin: "Femininität", maskulin: "Maskulinität" };
  const KEY = "ki-reflexion";
  const ANTWORT_DAUER = [2200, 3200]; // so lange „denkt“ die KI (ms)

  const $ = (s) => document.querySelector(s);
  const read = (k, fb) => { try { return JSON.parse(sessionStorage.getItem(k)) || fb; } catch (e) { return fb; } };
  const log = $("#chatLog"), form = $("#chatForm"), field = $("#chatField"), send = $("#chatSend");
  const notiz = $("#notiz");
  const topicEl = $("#topic"), topicKnob = $("#topicKnob");

  /* ---------------- Runde ---------------- */
  let erstes = null;
  try { erstes = sessionStorage.getItem("ki-thema"); } catch (e) {}
  if (!TOPICS[erstes]) erstes = "feminin";
  const anderes = erstes === "feminin" ? "maskulin" : "feminin";
  const runde = new URLSearchParams(location.search).get("runde") === "2" ? 2 : 1;
  let topic = runde === 1 ? erstes : anderes;

  // Zurück aus Runde 1: letzte Skalen-Runde (eine pro gemachter Collage, wie in skalen.js)
  const collagen = read("ki-collagen", {});
  const skalenRunden = Math.max(1, [erstes, anderes].filter((t) => collagen[t]).length);
  $("#backLink").href = runde === 2 ? "ki-reflexion.html" : (skalenRunden > 1 ? `skalen.html?runde=${skalenRunden}` : "skalen.html");
  $("#nextLink").href = runde === 1 ? "ki-reflexion.html?runde=2" : "reflexion.html"; // danach: 3.1 Reflexion

  /* ---------------- angehängtes KI-Bild ---------------- */
  const chats = read("ki-prototyping", {});
  const auswahl = read("ki-auswahl", {});
  function kiBild(t) {
    const verlauf = chats[t] || [];
    const gewaehlt = verlauf[auswahl[t]];
    const m = gewaehlt && gewaehlt.von === "ki" ? gewaehlt : [...verlauf].reverse().find((x) => x.von === "ki");
    return m && m.bild;
  }

  /* ---------------- Daten ---------------- */
  const alle = read(KEY, {});
  const daten = (t) => (alle[t] = alle[t] || { chat: [], notiz: "" }); // chat: [{ von, text | bloecke }]
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(alle)); } catch (e) {} };
  const wartet = {};
  const prompt0 = (t) => `Reflektiere dieses Bild zur ${TOPICS[t]}.`;

  /* ---------------- Nachrichten ---------------- */
  // Text mit **fett** sicher in Knoten umwandeln
  function inline(el, text) {
    text.split("**").forEach((teil, i) => {
      if (!teil) return;
      if (i % 2) { const b = document.createElement("strong"); b.textContent = teil; el.append(b); }
      else el.append(teil);
    });
  }

  // Miniatur des KI-Bilds (im Eingabefeld und später an der eigenen Nachricht); Klick = groß
  function miniatur(src, t, klasse) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rf-anhang " + klasse;
    btn.innerHTML = '<img class="rf-anhang-icon" src="assets/icon-bild.svg" alt="" width="20" height="20" />';
    if (src) {
      const img = document.createElement("img");
      img.className = "rf-anhang-img";
      img.src = src;
      img.alt = `Dein KI-Bild zu ${TOPICS[t]}`;
      img.onload = () => btn.classList.add("has-image");
      img.onerror = () => img.remove();
      btn.append(img);
      btn.setAttribute("aria-label", "KI-Bild groß anzeigen");
      btn.addEventListener("click", () => { if (btn.classList.contains("has-image")) zeigeGross(img); });
    } else {
      btn.disabled = true;
      btn.title = "Noch kein KI-Bild generiert";
    }
    return btn;
  }

  // Anhang im Eingabefeld: zu Beginn schon angehängt, lässt sich entfernen und wieder anhängen.
  // Nach dem Senden wandert er mit der Nachricht in den Chat.
  const slot = $("#anhangSlot"), addBtn = $("#anhangAdd");
  const angehaengt = {}; // Thema -> true/false
  function anhangImFeld(t) {
    const src = kiBild(t);
    if (angehaengt[t] === undefined) angehaengt[t] = !!src && !daten(t).chat.length;
    const an = !!src && angehaengt[t];
    slot.replaceChildren();
    slot.hidden = !an;
    form.classList.toggle("has-anhang", an);
    addBtn.hidden = !src || an;
    if (!an) return;
    const wrap = document.createElement("span");
    wrap.className = "rf-anhang-wrap";
    const x = document.createElement("button");
    x.type = "button";
    x.className = "rf-anhang-x";
    x.setAttribute("aria-label", "Bild entfernen");
    x.title = "Bild entfernen";
    x.addEventListener("click", () => { angehaengt[t] = false; anhangImFeld(t); field.focus(); });
    wrap.append(miniatur(src, t, "rf-anhang--feld"), x);
    slot.append(wrap);
  }
  addBtn.addEventListener("click", () => { angehaengt[topic] = true; anhangImFeld(topic); field.focus(); });

  function bubble(msg) {
    const el = document.createElement("div");
    if (msg.von === "ich") {
      el.className = "msg msg--ich";
      if (msg.bild !== undefined) {
        el.classList.add("msg--mit-bild");
        el.append(miniatur(msg.bild, topic, "rf-anhang--chat"));
      }
      const b = document.createElement("p");
      b.className = "msg-bubble";
      b.textContent = msg.text;
      el.append(b);
    } else if (msg.von === "tippt") {
      el.className = "msg msg--ki msg--tippt";
      el.innerHTML = '<p class="msg-name">KI</p><p class="msg-text"><span></span><span></span><span></span></p>';
    } else {
      el.className = "msg msg--ki";
      el.innerHTML = '<p class="msg-name">KI</p><div class="msg-text rf-text"></div>';
      const box = el.querySelector(".rf-text");
      (msg.bloecke || []).forEach(([art, text]) => {
        const p = document.createElement(art === "titel" ? "h3" : art === "h" ? "h4" : "p");
        p.className = "rf-" + art;
        inline(p, text);
        box.append(p);
      });
    }
    log.append(el);
    return el;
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
    anhangImFeld(topic);
    daten(topic).chat.forEach(bubble);
    if (wartet[topic]) bubble({ von: "tippt" });
    log.scrollTop = log.scrollHeight;

    notiz.value = daten(topic).notiz;
    // Prompt vorausgefüllt (darf geändert werden); eigene Eingaben bleiben stehen
    const v = field.value.trim();
    if (!daten(topic).chat.length && (!v || Object.keys(TOPICS).some((t) => v === prompt0(t)))) field.value = prompt0(topic);
    else if (Object.keys(TOPICS).some((t) => v === prompt0(t))) field.value = "";
    updateSend();
  }

  topicEl.querySelectorAll(".topic-opt").forEach((b) => b.addEventListener("click", () => {
    if (!TOPICS[b.dataset.topic] || b.dataset.topic === topic) return;
    topic = b.dataset.topic;
    render();
  }));

  /* ---------------- Senden ---------------- */
  function updateSend() { send.disabled = !!wartet[topic] || !field.value.trim(); }

  // mit Bild: Reflexion zu diesem Bild; ohne Bild: Hinweis (falls noch keins gesendet wurde)
  // oder eine der Nachfragen-Antworten, der Reihe nach
  function antwortFuer(t, mitBild) {
    const R = window.KI_REFLEXIONEN || {};
    if (mitBild) return R[kiBild(t)] || R[t] || [["p", "…"]];
    const chat = daten(t).chat;
    if (!chat.some((m) => m.von === "ich" && m.bild)) {
      return [["p", "Ich sehe in deiner Nachricht kein Bild. **Hänge dein KI-Bild an**, dann kann ich es reflektieren."]];
    }
    const N = (window.KI_NACHFRAGEN || {})[t] || [];
    const schon = chat.filter((m) => m.von === "ki" && m.nachfrage).length;
    return N.length ? N[schon % N.length] : [["p", "…"]];
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = field.value.trim();
    const t = topic; // die Antwort gehört zu diesem Thema, auch wenn inzwischen umgeschaltet wird
    if (!text || wartet[t]) return;
    const ich = { von: "ich", text };
    const mitBild = !!kiBild(t) && !!angehaengt[t];
    if (mitBild) ich.bild = kiBild(t); // der Anhang geht mit der Nachricht in den Chat
    const bloecke = antwortFuer(t, mitBild);
    daten(t).chat.push(ich);
    angehaengt[t] = false;
    anhangImFeld(t);
    bubble(ich);
    field.value = "";
    wartet[t] = true;
    updateSend();
    save();
    const tipp = bubble({ von: "tippt" });
    log.scrollTop = log.scrollHeight;

    const dauer = ANTWORT_DAUER[0] + Math.random() * (ANTWORT_DAUER[1] - ANTWORT_DAUER[0]);
    setTimeout(() => {
      const ki = { von: "ki", bloecke };
      if ((window.KI_NACHFRAGEN?.[t] || []).includes(bloecke)) ki.nachfrage = true;
      daten(t).chat.push(ki);
      wartet[t] = false;
      save();
      if (topic === t) {
        tipp.remove();
        const el = bubble(ki);
        // lange Antwort: an ihren Anfang scrollen, nicht ans Ende
        log.scrollTop = el.offsetTop - log.offsetTop - 8;
        updateSend();
      }
    }, dauer);
  });
  field.addEventListener("input", updateSend);

  /* ---------------- Notizen ---------------- */
  notiz.addEventListener("input", () => { daten(topic).notiz = notiz.value; save(); });

  /* ---------------- Großansicht ---------------- */
  const box = $("#lightbox"), boxImg = $("#lightboxImg");
  function zeigeGross(img) { boxImg.src = img.src; boxImg.alt = img.alt; box.hidden = false; }
  box.addEventListener("click", () => { box.hidden = true; });
  addEventListener("keydown", (e) => { if (e.key === "Escape") box.hidden = true; });

  /* ---------------- Start ---------------- */
  render();
  document.fonts && document.fonts.ready.then(placeKnob);
})();
