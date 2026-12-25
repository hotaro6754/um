// Draws every character body in the app, and the landscape of the front page: an outline, then thousands of dots for shade.
// Run: node scripts/draw.cjs [names] (needs Playwright). Faces are live SVG, see components/faces.tsx.
const { chromium } = require("playwright");
const { writeFileSync } = require("fs");

function lib() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647), seed / 2147483647);
  window.oval = (cx, cy, rx, ry, t) => {
    const a = (t * Math.PI) / 180, X = rx * Math.cos(a), Y = rx * Math.sin(a);
    return `M${cx - X} ${cy - Y}A${rx} ${ry} ${t} 1 1 ${cx + X} ${cy + Y}A${rx} ${ry} ${t} 1 1 ${cx - X} ${cy - Y}Z`;
  };
  // The um is a fat letter m: two humps, three legs.
  window.m = (w, h, leg, extra = 0) => {
    const X = (v) => ((v * w) / 300).toFixed(1), t = h + extra, L = t * (1 - leg);
    return `M${X(4)} ${t - 14}V${h * 0.42}C${X(4)} ${h * 0.14} ${X(48)} 3 ${X(98)} 3C${X(126)} 3 ${X(144)} ${h * 0.05} ${X(152)} ${h * 0.12}C${X(160)} ${h * 0.05} ${X(178)} 3 ${X(206)} 3C${X(256)} 3 ${X(296)} ${h * 0.14} ${X(296)} ${h * 0.42}V${t - 14}Q${X(296)} ${t - 2} ${X(282)} ${t - 2}H${X(236)}Q${X(222)} ${t - 2} ${X(222)} ${t - 14}V${L + 12}Q${X(222)} ${L} ${X(208)} ${L}H${X(200)}Q${X(186)} ${L} ${X(186)} ${L + 12}V${t - 14}Q${X(186)} ${t - 2} ${X(172)} ${t - 2}H${X(128)}Q${X(114)} ${t - 2} ${X(114)} ${t - 14}V${L + 12}Q${X(114)} ${L} ${X(100)} ${L}H${X(92)}Q${X(78)} ${L} ${X(78)} ${L + 12}V${t - 14}Q${X(78)} ${t - 2} ${X(64)} ${t - 2}H${X(18)}Q${X(4)} ${t - 2} ${X(4)} ${t - 14}Z`;
  };
  window.draw = ({ w, h, d, base, dark, hi, dx, dy, r, size, S = 2, q: quality = 0.7, rows = [], more = 1 }) => {
    const c = document.createElement("canvas");
    c.width = w * S; c.height = h * S;
    const x = c.getContext("2d");
    x.scale(S, S);
    const p = new Path2D(d);
    x.fillStyle = base; x.fill(p);
    const shade = (ox, oy, rad) => {
      const m = document.createElement("canvas"), t = document.createElement("canvas");
      m.width = w; m.height = h; t.width = w + 400; t.height = h + 400;
      const a = m.getContext("2d"), b = t.getContext("2d");
      b.fillRect(0, 0, w + 400, h + 400);
      b.globalCompositeOperation = "destination-out";
      b.translate(200 + ox, 200 + oy); b.fill(p);
      a.filter = `blur(${rad}px)`; a.drawImage(t, -200, -200);
      return a.getImageData(0, 0, w, h).data;
    };
    const D = shade(dx, dy, r), H = shade(-dx * 0.55, -dy * 0.55, r * 0.55);
    x.clip(p);
    // lines along the land
    x.strokeStyle = dark; x.lineCap = "round";
    for (const [line, width, alpha] of rows) { x.globalAlpha = alpha; x.lineWidth = width; x.stroke(new Path2D(line)); }
    x.globalAlpha = 1;
    for (let i = 0; i < w * h * 1.5 * more; i++) {
      const X = rnd() * w, Y = rnd() * h, q = ((Y | 0) * w + (X | 0)) * 4 + 3;
      const isDark = rnd() < Math.pow(D[q] / 255, 1.5);
      if (!isDark && rnd() >= Math.pow(H[q] / 255, 2) * 0.6) continue;
      x.fillStyle = isDark ? dark : hi;
      x.beginPath(); x.arc(X, Y, size * (0.6 + rnd() * 0.8), 0, 7); x.fill();
    }
    return c.toDataURL("image/webp", quality);
  };
  const pink = { base: "#ff6a86", dark: "#c3123f", hi: "#ffd0d6" };
  const blue = { base: "#8ea6ff", dark: "#2c3fb0", hi: "#dfe6ff" };
  const green = { base: "#2c8a68", dark: "#06291e", hi: "#a5e3c9" };
  // A skyline through points, closed at the bottom.
  const hill = (w, h, pts) => {
    const P = [[-120, pts[0][1]], ...pts, [w + 120, pts.at(-1)[1]]];
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, e] = P[i + 1], m = (a + c) / 2; d += `C${m} ${b} ${m} ${e} ${c} ${e}`; }
    return `${d}V${h + 200}H-120Z`;
  };
  // Lines that follow the shape of the hill, further apart as they come closer.
  const contours = (pts, n) => Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n, low = pts.map(([x, y], k) => [x + (k % 2 ? -1 : 1) * t * 70, y * (1 - t * 0.55) + 26 + Math.pow(t, 1.5) * 340]);
    return [hill(1400, 0, low).split("V")[0], 3 + t * 7, 0.34];
  });
  const land = { w: 1400, S: 1, q: 0.5, size: 0.9, more: 0.5, dx: 0, dy: -46, r: 40 };
  const cut = { w: 300, h: 300, S: 1.4, q: 0.6, r: 38, dx: -22, dy: -26, size: 0.55 };
  const yellow = { base: "#ffd23f", dark: "#e87f0c", hi: "#fff6cf" };
  const petals = (n, a, b, off) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return oval(150 + Math.cos(t) * off, 150 + Math.sin(t) * off, a, b, (t * 180) / Math.PI); }).join("") + oval(150, 150, off * 0.6, off * 0.6, 0);
  const ears = (o) => oval(112 * o, 158 * o, 56 * o, 158 * o, -13) + oval(330 * o, 158 * o, 56 * o, 158 * o, 15);
  window.all = {
    big: { w: 494, h: 700, d: m(494, 480, 0.01, 260), ...pink, r: 74, dx: -44, dy: -54, size: 0.56 },
    talk: { w: 550, h: 800, d: m(550, 800, 0.01), ...pink, r: 80, dx: -44, dy: -54, size: 0.56 },
    push: { w: 270, h: 188, d: m(270, 188, 0.22), ...pink, r: 34, dx: -20, dy: -24, size: 0.44 },
    tiny: { w: 108, h: 92, d: m(108, 92, 0.2), ...pink, r: 16, dx: -9, dy: -11, size: 0.36 },
    peek: { w: 150, h: 170, d: m(150, 170, 0.02), ...pink, r: 26, dx: -14, dy: -18, size: 0.44 },
    plug: { w: 112, h: 41, d: m(112, 41, 0.24), ...pink, r: 10, dx: -6, dy: -8, size: 0.36 },
    plugwide: { w: 214, h: 41, d: m(214, 41, 0.24), ...pink, r: 10, dx: -6, dy: -8, size: 0.36 },
    ears: { w: 440, h: 700, d: ears(1) + "M0 780V420C0 300 86 238 220 238S440 300 440 420V780Z", ...blue, r: 62, dx: -34, dy: -40, size: 0.54 },
    bun: { w: 440, h: 1000, d: "M0 1080V420C0 300 86 238 220 238S440 300 440 420V1080Z", ...blue, r: 62, dx: -34, dy: -40, size: 0.54 },
    ear: { w: 130, h: 330, d: oval(65, 165, 56, 158, 0), ...blue, r: 40, dx: -22, dy: -26, size: 0.54 },
    earswhite: { w: 170, h: 200, d: oval(50, 50, 20, 48, -13) + oval(122, 50, 20, 48, 15) + "M10 230V126C10 92 40 76 85 76S160 92 160 126V230Z", base: "#ffffff", dark: "#5f79ec", hi: "#ffffff", r: 26, dx: -14, dy: -18, size: 0.44 },
    sheet: { w: 340, h: 700, d: "M6 780V40Q6 6 40 6H246L334 94V780Z", base: "#fffaf0", dark: "#5f79ec", hi: "#ffffff", r: 60, dx: -34, dy: -38, size: 0.54 },
    // the front page
    nightfar: { ...land, h: 330, d: hill(1400, 330, [[90, 130], [330, 40], [560, 120], [760, 66], [1010, 150], [1250, 30]]), base: "#1c6e57", dark: "#0a3327", hi: "#58b899" },
    nightnear: { ...land, h: 280, d: hill(1400, 280, [[200, 30], [520, 96], [760, 60], [1100, 110], [1330, 20]]), base: "#0a3328", dark: "#04130f", hi: "#2a7f66" },
    dawnfar: { ...land, h: 400, d: hill(1400, 400, [[150, 70], [420, 190], [640, 110], [860, 200], [1150, 40], [1380, 150]]), base: "#d8305a", dark: "#8b0a30", hi: "#ffa6b5" },
    dunes: { ...land, h: 400, d: hill(1400, 400, [[60, 96], [380, 26], [700, 70], [1010, 20], [1340, 100]]), ...yellow, rows: contours([[60, 96], [380, 26], [700, 70], [1010, 20], [1340, 100]], 7) },
    dusk: { ...land, h: 300, d: hill(1400, 300, [[120, 20], [400, 110], [700, 74], [980, 120], [1290, 10]]), base: "#4d0a20", dark: "#17110f", hi: "#b02a4c" },
    dayland: { ...land, h: 360, d: hill(1400, 360, [[100, 110], [420, 40], [700, 20], [990, 44], [1300, 120]]), base: "#2c8a68", dark: "#0b3f31", hi: "#a5e3c9", rows: contours([[100, 110], [420, 40], [700, 20], [990, 44], [1300, 120]], 6) },
    sun: { w: 420, h: 420, S: 1.6, q: 0.6, d: oval(210, 210, 206, 206, 0), ...yellow, r: 74, dx: -44, dy: -50, size: 0.6 },
    tree: { w: 150, h: 230, S: 1.4, q: 0.6, d: oval(75, 88, 68, 84, 0) + "M67 150H83V240H67Z", base: "#1f7557", dark: "#06291e", hi: "#a5e3c9", r: 30, dx: -18, dy: -22, size: 0.55 },
    cutflower: { ...cut, d: petals(7, 52, 34, 88), ...yellow },
    cutblob: { ...cut, d: "M60 90C80 20 190 0 236 56C292 118 250 150 276 206C296 262 220 306 158 276C110 254 98 296 50 262C-4 220 40 160 60 90Z", ...blue },
    cutwave: { ...cut, d: "M18 196C18 120 70 128 84 82C98 36 168 30 172 88C176 132 214 104 234 64C254 28 296 46 288 100C274 188 216 210 196 246C170 292 118 282 112 236C108 206 88 226 74 248C52 278 18 252 18 196Z", ...pink },
    cutleaf: { ...cut, d: "M150 8C196 40 176 84 176 84C230 62 268 92 268 92C262 144 204 148 204 148C256 160 270 212 270 212C212 230 178 190 178 190C186 250 150 292 150 292C114 250 122 190 122 190C88 230 30 212 30 212C44 160 96 148 96 148C38 144 32 92 32 92C70 62 124 84 124 84C124 84 104 40 150 8Z", ...green },
    cutstone: { ...cut, d: "M44 60L150 14L262 70L286 188L210 280L78 262L14 160Z", base: "#fff6e6", dark: "#e7a6b0", hi: "#ffffff" },
    cutpebble: { ...cut, d: "M150 22C236 18 288 76 282 152C278 232 222 284 146 280C66 278 14 224 18 146C22 72 72 26 150 22Z", ...green },
    cutshell: { ...cut, d: "M24 210C16 104 78 22 156 24C238 26 292 108 280 212C250 196 238 236 206 220C184 208 172 250 148 234C122 218 112 252 88 228C66 210 48 236 24 210Z", base: "#d8305a", dark: "#7d0628", hi: "#ffb3c0" },
    cutmoon: { ...cut, d: "M34 84C96 10 214 6 268 92C292 134 262 168 270 206C250 262 176 290 118 266C70 286 20 236 34 186C14 152 16 112 34 84Z", ...yellow },
    cutarch: { ...cut, d: "M30 290V150C30 60 84 10 150 10S270 60 270 150V290H196V158C196 118 178 96 150 96S104 118 104 158V290Z", base: "#e8365d", dark: "#7d0628", hi: "#ffb3c0" },
    examiner: { w: 340, h: 1000, d: "M8 1080V64Q14 6 78 6H262Q326 6 332 64V1080Z", ...green, r: 60, dx: -34, dy: -38, size: 0.54 },
  };
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.evaluate(lib);
  for (const n of await p.evaluate(() => Object.keys(window.all))) {
    if (process.argv[2] && !process.argv.slice(2).includes(n)) continue;
    const url = await p.evaluate((k) => window.draw(window.all[k]), n);
    writeFileSync(`${__dirname}/../public/um/${n}.webp`, Buffer.from(url.split(",")[1], "base64"));
  }
  await b.close();
})();
