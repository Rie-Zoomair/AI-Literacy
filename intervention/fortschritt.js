// Fortschritt (Pills 1–4) als Navigation: Klick auf eine Phase springt zu ihrer ersten Seite,
// beim Überfahren (Touch: erstes Antippen) klappen die Unterseiten als Nummern-Pills auf.
// Die aktuelle Unterseite ist markiert. Auf allen Seiten mit .progress eingebunden.
// Erreichbar sind nur Seiten, die man in dieser Sitzung schon erreicht hat (über „Weiter“);
// alles danach bleibt ausgegraut, bis die Aufgaben davor gemacht sind.
(() => {
  "use strict";

  const PHASEN = [
    ["1.1", "einbettung.html", "Gegenstand"],
    ["1.2", "collage.html", "Collage"],
    null,
    ["2.1", "prototyping.html", "KI-Bild"],
    ["2.2", "vergleich.html", "Vergleich"],
    ["2.3", "skalen.html", "Skalen"],
    ["2.4", "ki-reflexion.html", "KI-Reflexion"],
    null,
    ["3.1", "reflexion.html", "Reflexion"],
    null,
    // 4 Transformation: folgt
  ].reduce((phasen, s) => {
    if (s === null) phasen.push([]); else phasen[phasen.length - 1].push(s);
    return phasen;
  }, [[]]);
  while (PHASEN.length < 4) PHASEN.push([]);

  const progress = document.querySelector(".progress");
  if (!progress) return;
  const hier = location.pathname.split("/").pop() || "index.html";
  const touch = matchMedia("(hover: none)").matches;

  // bisher erreichte Seiten (pro Sitzung); die aktuelle zählt dazu
  const KEY = "ki-erreicht";
  let erreicht = [];
  try { erreicht = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) {}
  if (!erreicht.includes(hier)) {
    erreicht.push(hier);
    try { sessionStorage.setItem(KEY, JSON.stringify(erreicht)); } catch (e) {}
  }
  const offen = (href) => erreicht.includes(href);

  progress.querySelectorAll(".step").forEach((step, i) => {
    const seiten = PHASEN[i] || [];
    const wrap = document.createElement("div");
    wrap.className = "step-wrap";
    step.replaceWith(wrap);

    if (!seiten.length || !offen(seiten[0][1])) {
      step.classList.add("step--folgt");
      step.title = seiten.length ? "Noch nicht erreicht" : "Folgt";
      wrap.append(step);
      return;
    }

    const link = document.createElement("a");
    link.className = step.className;
    link.href = seiten[0][1];
    link.innerHTML = step.innerHTML;
    link.setAttribute("aria-haspopup", "true");
    wrap.append(link);

    const menu = document.createElement("div");
    menu.className = "step-menu";
    // Name der Unterseite erscheint klein unter den Nummern, solange man darüberfährt
    const name = document.createElement("span");
    name.className = "step-name";
    name.setAttribute("aria-hidden", "true");
    const zeigeName = (txt) => { name.textContent = txt || ""; name.classList.toggle("an", !!txt); };
    seiten.forEach(([nr, href, titel]) => {
      if (!offen(href)) {
        const g = document.createElement("span");
        g.className = "step-item gesperrt";
        g.textContent = nr;
        g.setAttribute("aria-disabled", "true");
        g.setAttribute("aria-label", `${nr} ${titel} – noch nicht erreicht`);
        menu.append(g);
        return;
      }
      const a = document.createElement("a");
      a.className = "step-item";
      a.href = href;
      a.textContent = nr;
      a.setAttribute("aria-label", `${nr} ${titel}`);
      a.addEventListener("pointerenter", () => zeigeName(titel));
      a.addEventListener("focus", () => zeigeName(titel));
      if (href === hier) { a.classList.add("current"); a.setAttribute("aria-current", "page"); }
      menu.append(a);
    });
    menu.addEventListener("pointerleave", () => zeigeName(""));
    menu.addEventListener("focusout", () => zeigeName(""));
    menu.append(name);
    wrap.append(menu);

    // Touch: erstes Antippen öffnet das Menü, zweites folgt dem Link
    link.addEventListener("click", (e) => {
      if (!touch || wrap.classList.contains("open")) return;
      e.preventDefault();
      progress.querySelectorAll(".step-wrap.open").forEach((w) => w.classList.remove("open"));
      wrap.classList.add("open");
    });
  });

  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".step-wrap")) progress.querySelectorAll(".step-wrap.open").forEach((w) => w.classList.remove("open"));
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      progress.querySelectorAll(".step-wrap.open").forEach((w) => w.classList.remove("open"));
      if (progress.contains(document.activeElement)) document.activeElement.blur();
    }
  });
})();
