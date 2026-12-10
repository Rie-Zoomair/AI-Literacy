// Animationen: Inhalte blenden beim Laden nacheinander ein, Hover mit leicht
// zufälliger Höhe. Kein Seitenübergang – Links öffnen ganz normal.
// Wird im <head> geladen, damit der Anfangszustand steht, bevor die Seite gezeichnet wird.
(function () {
  var html = document.documentElement;
  var reduziert = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduziert) return;

  // Dauer in Millisekunden – hier zentral anpassen
  var DAUER_EINBLENDEN = 650;  // ein Element blendet ein
  var ABSTAND_EINBLENDEN = 80; // Versatz zwischen den Elementen

  html.classList.add("einblenden");

  function zufall(a, b) {
    return a + Math.random() * (b - a);
  }

  // ---------- Inhalte einblenden ----------
  // Jedes Element kommt ruhig von unten, nacheinander – ohne Kippen.

  function einblenden(start) {
    var elemente = document.querySelectorAll(
      ".headline, .infotext, .meta-row, .subhead, .tile, .card"
    );
    elemente.forEach(function (el, i) {
      var a = el.animate(
        [
          { opacity: 0, transform: "translateY(14px)" },
          { opacity: 1, transform: "translateY(0)" }
        ],
        {
          duration: DAUER_EINBLENDEN,
          delay: start + Math.min(i, 12) * ABSTAND_EINBLENDEN,
          easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
          fill: "backwards"
        }
      );
      a.onfinish = function () {
        el.style.opacity = "1";
      };
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    einblenden(100);
  });

  // ---------- Hover ----------
  // Bei jedem Drüberfahren eine leicht andere Höhe – ohne Kippen.
  var HOVER_ZIELE = ".tile:not(.tile--empty), .card, .themenblock--start .subhead";

  function hoverWuerfeln(e) {
    var el = e.target.closest && e.target.closest(HOVER_ZIELE);
    if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
    el.style.setProperty("--hover-hoch", (-zufall(4, 8)).toFixed(1) + "px");
  }

  document.addEventListener("mouseover", hoverWuerfeln);
  document.addEventListener("focusin", hoverWuerfeln);

  // Zurück-Taste des Browsers (Seite aus dem Cache): alles sichtbar lassen
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) html.classList.remove("einblenden");
  });
})();
