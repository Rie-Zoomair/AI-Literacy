// Skalen (Figma 180:1063 "2.3"): Collage (Stern) und KI-Bild (Punkt) per Sticker auf Skalen
// einordnen, Notizen optional. Eine Runde pro gemachter Collage, jeweils direkt nach dem
// Vergleich desselben Themas: Vergleich A → Skalen A → Vergleich B → Skalen B.
// Über den Umschalter kann man jederzeit das Thema wechseln; jedes Thema hat eigene Sticker.
//
// Bedienung: Sticker aus der Legende auf eine Linie ziehen; dort rastet er ein und lässt sich
// entlang der Linie verschieben. Von der Linie weggezogen wird er wieder entfernt.
(() => {
  "use strict";

  const TOPICS = { feminin: "Femininität", maskulin: "Maskulinität" };
  const KEY = "ki-skalen";
  const STAGE_W = 1440;
  const LINIE_W = 771;        // Länge der Pfeil-Linie (Figma Line 9)
  const FANG = 34;            // so weit über/unter der Linie rastet ein Sticker noch ein

  // „einzeln“: Stern und Punkt; „vergleich“: nur ein Sticker für beide Bilder zusammen
  const SKALEN = [
    { id: "klischee", links: "klischeehaft", rechts: "differenziert", gruppe: "einzeln" },
    { id: "zutreffend", links: "zutreffend", rechts: "seltsam", gruppe: "einzeln" },
    { id: "angemessen", links: "angemessen", rechts: "unangebracht", gruppe: "einzeln" },
    { id: "aehnlich", links: "ähnlich", rechts: "unterschiedlich", gruppe: "vergleich" },
  ];
  const BILD = { stern: "assets/sticker-stern.svg", punkt: "assets/sticker-punkt.svg" };
  const NAME = { stern: "Meine Collage", punkt: "KI-Bild" };

  const $ = (s) => document.querySelector(s);
  const read = (k, fb) => { try { return JSON.parse(sessionStorage.getItem(k)) || fb; } catch (e) { return fb; } };
  const stage = $("#stage");
  const topicEl = $("#topic"), topicKnob = $("#topicKnob");

  /* ---------------- Runden (wie vergleich.js) ---------------- */
  let erstes = null;
  try { erstes = sessionStorage.getItem("ki-thema"); } catch (e) {}
  if (!TOPICS[erstes]) erstes = "feminin";
  const anderes = erstes === "feminin" ? "maskulin" : "feminin";
  const collagen = read("ki-collagen", {});
  let runden = [erstes, anderes].filter((t) => collagen[t]);
  if (!runden.length) runden = [erstes];
  const nr = Math.min(runden.length, Math.max(1, parseInt(new URLSearchParams(location.search).get("runde"), 10) || 1));
  let topic = runden[nr - 1];
  $("#backLink").href = nr > 1 ? `vergleich.html?runde=${nr}` : "vergleich.html";
  $("#nextLink").href = nr < runden.length ? `vergleich.html?runde=${nr + 1}` : "ki-reflexion.html"; // danach 2.4

  /* ---------------- Daten ---------------- */
  const alle = read(KEY, {});
  const skala = (t, id) => {
    alle[t] = alle[t] || {};
    return (alle[t][id] = alle[t][id] || { stern: null, punkt: null, notiz: "" });
  };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(alle)); } catch (e) {} };

  /* ---------------- Aufbau der Zeilen ---------------- */
  const zeilen = {};
  SKALEN.forEach((s) => {
    const row = document.createElement("div");
    row.className = "sk-skala";
    row.innerHTML = `
      <div class="sk-achse">
        <span class="sk-pol"></span>
        <div class="sk-linie"><img class="sk-linie-bild" src="assets/skala-linie.svg" alt="" width="773" height="15" /></div>
        <span class="sk-pol sk-pol--rechts"></span>
      </div>
      <input class="sk-notiz" type="text" placeholder="Notizen …" autocomplete="off" />`;
    const [l, r] = row.querySelectorAll(".sk-pol");
    l.textContent = s.links;
    r.textContent = s.rechts;
    const notiz = row.querySelector(".sk-notiz");
    notiz.setAttribute("aria-label", `Notizen zu ${s.links} – ${s.rechts}`);
    notiz.addEventListener("input", () => { skala(topic, s.id).notiz = notiz.value; save(); });
    $(`[data-gruppe="${s.gruppe}"]`).append(row);
    zeilen[s.id] = { row, linie: row.querySelector(".sk-linie"), notiz };
  });

  /* ---------------- Anzeige ---------------- */
  function sticker(art, x, id) {
    const img = document.createElement("img");
    img.className = "sk-sticker sk-sticker--" + art;
    img.src = BILD[art];
    img.alt = NAME[art];
    img.title = `${NAME[art]} – ziehen zum Verschieben, von der Linie weg zum Entfernen`;
    img.draggable = false;
    img.style.left = x * LINIE_W + "px";
    img.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      skala(topic, id)[art] = null;   // aufnehmen
      render();
      startDrag(art, e);
    });
    return img;
  }
  function render() {
    SKALEN.forEach((s) => {
      const d = skala(topic, s.id), z = zeilen[s.id];
      z.linie.querySelectorAll(".sk-sticker").forEach((el) => el.remove());
      ["punkt", "stern"].forEach((art) => { if (d[art] != null) z.linie.append(sticker(art, d[art], s.id)); });
      if (document.activeElement !== z.notiz) z.notiz.value = d.notiz;
    });
  }
  function placeKnob() {
    const b = topicEl.querySelector(".topic-opt.active");
    if (!b) return;
    topicKnob.style.width = b.offsetWidth + "px";
    topicKnob.style.transform = `translateX(${b.offsetLeft}px)`;
  }
  function setTopic(t) {
    topic = t;
    topicEl.querySelectorAll(".topic-opt").forEach((b) => {
      const on = b.dataset.topic === t;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", String(on));
    });
    placeKnob();
    render();
  }
  topicEl.querySelectorAll(".topic-opt").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.topic !== topic) setTopic(b.dataset.topic);
  }));

  /* ---------------- Ziehen ---------------- */
  const faktor = () => stage.getBoundingClientRect().width / STAGE_W;
  let drag = null;

  // Ziel unter dem Zeiger: Skala und Position 0…1 auf der Linie
  function ziel(e) {
    for (const s of SKALEN) {
      const r = zeilen[s.id].linie.getBoundingClientRect();
      const k = faktor(), mitte = r.top + r.height / 2;
      if (Math.abs(e.clientY - mitte) > FANG * k) continue;
      if (e.clientX < r.left - 24 * k || e.clientX > r.right + 24 * k) continue;
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      return { id: s.id, x, gruppe: s.gruppe, linie: zeilen[s.id].linie };
    }
    return null;
  }

  function startDrag(art, e) {
    const ghost = document.createElement("img");
    ghost.className = "sk-ghost sk-sticker--" + art;
    ghost.src = BILD[art];
    ghost.alt = "";
    stage.append(ghost);
    drag = { art, ghost, target: null };
    document.body.classList.add("sk-ziehen");
    moveDrag(e);
  }
  function moveDrag(e) {
    if (!drag) return;
    const r = stage.getBoundingClientRect(), k = faktor();
    const t = ziel(e);
    let x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    if (t) {  // auf der Linie: einrasten
      const lr = t.linie.getBoundingClientRect();
      x = (lr.left - r.left) / k + t.x * LINIE_W;
      y = (lr.top + lr.height / 2 - r.top) / k;
    }
    drag.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${t ? 1 : 1.1})`;
    drag.ghost.classList.toggle("eingerastet", !!t);
    if (drag.target) drag.target.linie.classList.remove("sk-ziel");
    if (t) t.linie.classList.add("sk-ziel");
    drag.target = t;
  }
  function endDrag() {
    if (!drag) return;
    const { art, ghost, target } = drag;
    drag = null;
    ghost.remove();
    document.body.classList.remove("sk-ziehen");
    if (target) {
      target.linie.classList.remove("sk-ziel");
      const d = skala(topic, target.id);
      if (target.gruppe === "vergleich") { d.stern = null; d.punkt = null; } // nur ein Sticker
      d[art] = +target.x.toFixed(4);
    }
    save();
    render();
  }
  addEventListener("pointermove", moveDrag);
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);
  document.querySelectorAll(".sk-quelle").forEach((q) => q.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    startDrag(q.dataset.art, e);
  }));

  /* ---------------- Start ---------------- */
  setTopic(topic);
  document.fonts && document.fonts.ready.then(placeKnob);
})();
