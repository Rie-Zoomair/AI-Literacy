// Reflexion (Figma 180:1427 "3.1"): Die Schüler*innen vergleichen, wie die KI ihre Bilder
// zu Femininität und Maskulinität reflektiert hat. Links stehen ihre Notizen aus 2.4
// (ki-reflexion.html), je Thema eine Karte; jede Zeile wird ein Aufzählungspunkt.
// Über den Umschalter „Notizen | KI-Antwort“ in jeder Karte lassen sich die Antworten der KI
// direkt vergleichen, ohne die Seite zu verlassen.
// Rechts schreiben sie ihre Gedanken; der Text bleibt für die Sitzung gespeichert.
(() => {
  "use strict";

  const TOPICS = { feminin: "Femininität", maskulin: "Maskulinität" };
  const KEY = "ki-reflexion-gesamt";
  const $ = (s) => document.querySelector(s);
  const read = (k, fb) => { try { return JSON.parse(sessionStorage.getItem(k)) || fb; } catch (e) { return fb; } };

  let erstes = null;
  try { erstes = sessionStorage.getItem("ki-thema"); } catch (e) {}
  if (!TOPICS[erstes]) erstes = "feminin";
  const anderes = erstes === "feminin" ? "maskulin" : "feminin";
  // Karten in der Reihenfolge wie in Figma (Femininität oben), Rücksprung je nach Runde in 2.4
  const runde = { [erstes]: 1, [anderes]: 2 };
  const reflexion = read("ki-reflexion", {});

  /* ---------------- Text mit **fett** ---------------- */
  function inline(el, text) {
    text.split("**").forEach((teil, i) => {
      if (!teil) return;
      if (i % 2) { const b = document.createElement("strong"); b.textContent = teil; el.append(b); }
      else el.append(teil);
    });
  }

  /* ---------------- Karten: Notizen oder KI-Antwort ---------------- */
  // Jede Karte hat einen Umschalter „Notizen | KI-Antwort“. So lassen sich beide KI-Antworten
  // untereinander vergleichen (oder Notizen neben einer Antwort). Zeigt mindestens eine Karte
  // die KI-Antwort, wird die linke Spalte breiter und das Schreibfeld schmaler.
  const stage = $("#stage"), notizen = $("#notizen");
  const ansicht = {}; // Thema -> "notizen" | "ki"

  function notizenInhalt(d) {
    const zeilen = (d.notiz || "").split("\n").map((z) => z.replace(/^\s*[-–•*]\s*/, "").trim()).filter(Boolean);
    if (!zeilen.length) {
      const leer = document.createElement("p");
      leer.className = "rx-leer";
      leer.textContent = "Noch keine Notizen.";
      return [leer];
    }
    const ul = document.createElement("ul");
    ul.className = "rx-liste";
    zeilen.forEach((z) => { const li = document.createElement("li"); li.textContent = z; ul.append(li); });
    return [ul];
  }

  function kiInhalt(t, chat) {
    const teile = [];
    const bild = (chat.find((m) => m.von === "ich" && m.bild) || {}).bild;
    if (bild) {
      const img = document.createElement("img");
      img.className = "rx-bild";
      img.src = bild;
      img.alt = `Dein KI-Bild zu ${TOPICS[t]}`;
      teile.push(img);
    }
    chat.filter((m) => m.von === "ki").forEach((m, i) => {
      const box = document.createElement("div");
      box.className = "rf-text rx-ki" + (i ? " rx-ki--folge" : "");
      (m.bloecke || []).forEach(([art, text]) => {
        const p = document.createElement(art === "titel" ? "h3" : art === "h" ? "h4" : "p");
        p.className = "rf-" + art;
        inline(p, text);
        box.append(p);
      });
      teile.push(box);
    });
    return teile;
  }

  function karte(t) {
    const d = reflexion[t] || {};
    const chat = d.chat || [];
    const hatKi = chat.some((m) => m.von === "ki");
    const el = document.createElement("section");
    el.className = "rx-karte";
    el.setAttribute("aria-label", TOPICS[t]);

    const kopf = document.createElement("div");
    kopf.className = "rx-kopf";
    const label = document.createElement("p");
    label.className = "rx-label";
    kopf.append(label);
    el.append(kopf);

    const inhalt = document.createElement("div");
    inhalt.className = "rx-inhalt";
    el.append(inhalt);

    let tabs = null;
    if (hatKi) {
      tabs = document.createElement("div");
      tabs.className = "rx-tabs";
      tabs.setAttribute("role", "tablist");
      [["notizen", "Deine Notizen"], ["ki", "KI-Antwort"]].forEach(([wert, text]) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "rx-tab";
        b.dataset.wert = wert;
        b.setAttribute("role", "tab");
        b.textContent = text;
        b.addEventListener("click", () => { ansicht[t] = wert; zeige(); });
        tabs.append(b);
      });
      kopf.append(tabs);
    }

    function zeige() {
      const v = hatKi ? (ansicht[t] || "notizen") : "notizen";
      el.classList.toggle("rx-karte--ki", v === "ki");
      label.textContent = hatKi ? TOPICS[t] : `Deine Notizen zur ${TOPICS[t]}`;
      if (tabs) tabs.querySelectorAll(".rx-tab").forEach((b) => {
        const an = b.dataset.wert === v;
        b.classList.toggle("active", an);
        b.setAttribute("aria-selected", String(an));
      });
      inhalt.replaceChildren(...(v === "ki" ? kiInhalt(t, chat) : notizenInhalt(d)));
      inhalt.scrollTop = 0;
      if (!hatKi) {
        const a = document.createElement("a");
        a.className = "rx-link";
        a.href = runde[t] === 2 ? "ki-reflexion.html?runde=2" : "ki-reflexion.html";
        a.textContent = "Zur KI-Reflexion";
        const fuss = document.createElement("p");
        fuss.className = "rx-fuss";
        fuss.append(a);
        inhalt.append(fuss);
      }
      const ki = Object.values(ansicht).filter((x) => x === "ki").length;
      stage.classList.toggle("rx-vergleich", ki > 0);
      stage.classList.toggle("rx-beide", ki === 2); // beide Antworten: nebeneinander
    }
    zeige();
    return el;
  }
  ["feminin", "maskulin"].forEach((t) => notizen.append(karte(t)));

  /* ---------------- eigene Gedanken ---------------- */
  const feld = $("#gedanken");
  try { feld.value = sessionStorage.getItem(KEY) || ""; } catch (e) {}
  feld.addEventListener("input", () => { try { sessionStorage.setItem(KEY, feld.value); } catch (e) {} });
})();
