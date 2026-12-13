// Gemeinsame Skalierung für die Intervention (wie in collage.js):
// Inhalt im 1440×1024-Raster des Figma-Frames, skaliert und mittig;
// Header über die volle Breite, gelbe Hintergrundfläche (falls vorhanden) füllt das Fenster.
(() => {
  "use strict";

  const STAGE_W = 1440, STAGE_H = 1024;

  // Ecken der gelben Fläche (Vector 2, assets/background.svg) im 1440×1024-Frame:
  // im Frame bei (-20.05, -5.83) platziert und um -0.75° um seine Mitte gedreht.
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

  const stage = document.getElementById("stage");
  const bgShape = document.getElementById("bgShape");
  const bgPoly = document.getElementById("bgPoly");

  function fit() {
    const vw = innerWidth, vh = innerHeight;
    const scale = Math.min(vw / STAGE_W, vh / STAGE_H);
    const ox = (vw - STAGE_W * scale) / 2;
    stage.style.transform = `translate(${ox}px, 0px) scale(${scale})`;


    if (bgShape && bgPoly) {
      bgShape.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
      bgPoly.setAttribute("points", BG_CORNERS.map(([x, y]) => {
        const px = (x / STAGE_W) * vw;
        const py = y < STAGE_H / 2 ? y * scale : vh - (STAGE_H - y) * scale;
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      }).join(" "));
    }
  }
  addEventListener("resize", fit);
  fit();
})();
