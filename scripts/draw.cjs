// Draws every character body in the app: an outline, then thousands of dots for shade.
// Run: node scripts/draw.cjs (needs Playwright). Faces are live SVG, see components/faces.tsx.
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
  window.draw = ({ w, h, d, base, dark, hi, dx, dy, r, size }) => {
    const S = 2, c = document.createElement("canvas");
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
    for (let i = 0; i < w * h * 1.5; i++) {
      const X = rnd() * w, Y = rnd() * h, q = ((Y | 0) * w + (X | 0)) * 4 + 3;
      const isDark = rnd() < Math.pow(D[q] / 255, 1.5);
      if (!isDark && rnd() >= Math.pow(H[q] / 255, 2) * 0.6) continue;
      x.fillStyle = isDark ? dark : hi;
      x.beginPath(); x.arc(X, Y, size * (0.6 + rnd() * 0.8), 0, 7); x.fill();
    }
    return c.toDataURL("image/webp", 0.7);
  };
  const pink = { base: "#ff6a86", dark: "#c3123f", hi: "#ffd0d6" };
  const blue = { base: "#8ea6ff", dark: "#2c3fb0", hi: "#dfe6ff" };
  const green = { base: "#2c8a68", dark: "#06291e", hi: "#a5e3c9" };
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
    examiner: { w: 340, h: 1000, d: "M8 1080V64Q14 6 78 6H262Q326 6 332 64V1080Z", ...green, r: 60, dx: -34, dy: -38, size: 0.54 },
  };
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.evaluate(lib);
  for (const n of await p.evaluate(() => Object.keys(window.all))) {
    const url = await p.evaluate((k) => window.draw(window.all[k]), n);
    writeFileSync(`${__dirname}/../public/um/${n}.webp`, Buffer.from(url.split(",")[1], "base64"));
  }
  await b.close();
})();
