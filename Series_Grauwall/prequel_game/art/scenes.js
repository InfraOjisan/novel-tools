// 『二十日あまり』の背景画。表紙と同じ画風（霧・影絵・灯ひとつ）をコードで描く。
// 下の四分の一は文字の窓が載る所なので、どの場面も暗く静かに保つ。
const W = 1920, H = 1080;
let g, seed;

const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const range = (a, b) => a + rnd() * (b - a);
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

// ---------- なめらかな一次元ノイズ
function noise1(cell) {
  const v = Array.from({ length: Math.ceil(W / cell) + 4 }, rnd);
  return x => {
    const p = Math.max(0, x + cell) / cell, i = Math.min(v.length - 2, Math.floor(p)), f = p - i;
    const s = f * f * (3 - 2 * f);
    return v[i] + (v[i + 1] - v[i]) * s;
  };
}
function fbm(cell, octaves = 5) {
  const ns = Array.from({ length: octaves }, (_, k) => noise1(cell / 2 ** k));
  return x => ns.reduce((s, n, k) => s + (n(x) - .5) / 2 ** k, 0);
}

// ---------- 空・霧・灯
function sky(stops) {
  const l = g.createLinearGradient(0, 0, 0, H);
  stops.forEach(([p, c]) => l.addColorStop(p, rgba(c)));
  g.fillStyle = l; g.fillRect(0, 0, W, H);
}
function glow(x, y, r, c, a) {
  const l = g.createRadialGradient(x, y, 0, x, y, r);
  l.addColorStop(0, rgba(c, a)); l.addColorStop(.35, rgba(c, a * .35)); l.addColorStop(1, rgba(c, 0));
  g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function mist(y, h, c, a, n = 26) {
  for (let i = 0; i < n; i++) {
    const x = range(-200, W + 200), yy = y + range(-h / 2, h / 2), rx = range(260, 620), ry = range(.12, .3) * h + 12;
    g.save(); g.translate(x, yy); g.scale(1, ry / rx);
    const l = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    l.addColorStop(0, rgba(c, a)); l.addColorStop(1, rgba(c, 0));
    g.fillStyle = l; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
  }
}
function clouds(c, a, yMax) { mist(yMax / 2, yMax, c, a, 34); }
const AMBER = [255, 186, 104];
function lamp(x, y, s = 1, a = 1) {
  g.save(); g.globalCompositeOperation = 'lighter';
  glow(x, y, 150 * s, [230, 130, 50], .34 * a); glow(x, y, 42 * s, AMBER, .75 * a);
  g.restore();
  g.fillStyle = rgba([255, 232, 190], a); g.beginPath(); g.ellipse(x, y, 3.2 * s, 5 * s, 0, 0, 7); g.fill();
}

// ---------- 地形
function ridge(base, amp, cell, c, bottom, f = fbm(cell)) {
  const top = x => base + f(x) * amp;
  const l = g.createLinearGradient(0, base - amp * .6, 0, H);
  l.addColorStop(0, rgba(c)); l.addColorStop(1, rgba(bottom || c));
  g.fillStyle = l; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 3) g.lineTo(x, top(x));
  g.lineTo(W, H); g.fill();
  return top;
}
function conifers(top, c, n, hMin, hMax, x0 = 0, x1 = W) {
  g.fillStyle = rgba(c);
  for (let i = 0; i < n; i++) {
    const x = range(x0, x1), h = range(hMin, hMax), y = top(x) + 6, w = h * range(.2, .3);
    g.beginPath(); g.moveTo(x, y - h);
    const k = 6;
    for (let j = 1; j <= k; j++) { const yy = y - h + h * j / k, ww = w * j / k; g.lineTo(x + ww, yy); g.lineTo(x + ww * .5, yy - h * .03); }
    for (let j = k; j >= 1; j--) { const yy = y - h + h * j / k, ww = w * j / k; g.lineTo(x - ww * .5, yy - h * .03); g.lineTo(x - ww, yy); }
    g.fill();
  }
}
function grass(top, c, n, hMin, hMax, x0 = 0, x1 = W) {
  g.strokeStyle = rgba(c); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = range(x0, x1), h = range(hMin, hMax), y = top(x) + 5, lean = range(-.35, .5) * h;
    g.lineWidth = range(1, 2.4); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * .2, y - h * .6, x + lean, y - h); g.stroke();
  }
}
// 赤い棘草：曲がった茎、互い違いの棘、赤い実
function thorn(x, y, h, c, berry = [178, 34, 30]) {
  const lean = range(-.5, .5) * h, berries = [];
  const bez = t => { const u = 1 - t; return [x + 2 * u * t * lean * .1 + t * t * lean, y - 2 * u * t * h * .7 - t * t * h]; };
  g.strokeStyle = rgba(c); g.lineCap = 'round'; g.lineWidth = Math.max(1.4, h * .013);
  g.beginPath(); g.moveTo(x, y); for (let t = 0; t <= 1; t += .05) g.lineTo(...bez(t)); g.stroke();
  for (let t = .18, s = 1; t < 1; t += .075, s = -s) {
    const [px, py] = bez(t), l = h * .06;
    g.lineWidth = Math.max(1, h * .006); g.beginPath(); g.moveTo(px, py); g.lineTo(px + s * l, py - l * .55); g.stroke();
    if (rnd() < .42) berries.push([px + s * l * 1.5, py - l * .2]);
  }
  berries.forEach(([bx, by]) => {
    const r = Math.max(1.8, h * .017);
    g.fillStyle = rgba(berry); g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,170,150,.55)'; g.beginPath(); g.arc(bx - r * .3, by - r * .35, r * .28, 0, 7); g.fill();
  });
}

// ---------- 建てもの
function poly(pts, c) { g.fillStyle = typeof c === 'string' ? c : rgba(c); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); }
function win(x, y, w, h, a = 1) {
  g.save(); g.globalCompositeOperation = 'lighter'; glow(x + w / 2, y + h / 2, Math.max(w, h) * 3.4, [230, 130, 50], .3 * a); g.restore();
  const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, rgba([255, 206, 132], a)); l.addColorStop(1, rgba([226, 134, 58], a));
  g.fillStyle = l; g.fillRect(x, y, w, h);
}
// 切妻の家。y は地面の線
function house(x, y, w, h, c, { roof = .6, lit = [], chimney = 0, eave = .08 } = {}) {
  const roofC = mix(c, [0, 0, 0], .28), top = y - h, rh = w * roof;
  if (chimney) poly([[x + w * chimney, top - rh * .95], [x + w * chimney + w * .09, top - rh * .95], [x + w * chimney + w * .09, top], [x + w * chimney, top]], roofC);
  poly([[x, y + 8], [x, top], [x + w / 2, top - rh], [x + w, top], [x + w, y + 8]], c);
  poly([[x - w * eave, top + h * .06], [x + w / 2, top - rh + 9], [x + w * (1 + eave), top + h * .06], [x + w * (1 + eave), top - 2], [x + w / 2, top - rh - 13], [x - w * eave, top - 2]], roofC);
  lit.forEach(([u, v, ww = .13, hh = .24, a = 1]) => win(x + w * u, top + h * v, w * ww, h * hh, a));
}
function smoke(x, y, h, c, a = .1) {
  for (let i = 0; i < 26; i++) { const t = i / 26; glow(x + Math.sin(t * 5 + x) * 22 * t + t * 60, y - h * t, 14 + 46 * t, c, a * (1 - t)); }
}
function stones(x, y, w, h, c, size = 30) { // 石積みの目地
  g.strokeStyle = rgba(c); g.lineWidth = 1.3;
  for (let r = 0, yy = y; yy < y + h; yy += size * .62, r++) {
    g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy + range(-1.5, 1.5)); g.stroke();
    for (let xx = x + (r % 2 ? size * .5 : 0) + range(0, 8); xx < x + w; xx += size * range(.8, 1.4)) { g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx, Math.min(y + h, yy + size * .62)); g.stroke(); }
  }
}
// 帆を下ろした川舟
function boat(x, y, l, c, { mast = 0, flip = 1, lampOn = 0 } = {}) {
  g.save(); g.translate(x, y); g.scale(flip, 1); g.fillStyle = rgba(c);
  g.beginPath(); g.moveTo(-l / 2, -l * .085); g.quadraticCurveTo(0, l * .012, l / 2, -l * .12); g.quadraticCurveTo(l * .42, l * .03, l * .3, l * .035); g.lineTo(-l * .36, l * .035); g.quadraticCurveTo(-l * .46, l * .02, -l / 2, -l * .085); g.fill();
  if (mast) { g.strokeStyle = rgba(c); g.lineWidth = Math.max(2, l * .014); g.beginPath(); g.moveTo(-l * .02, 0); g.lineTo(-l * .02, -mast); g.stroke();
    g.lineWidth = Math.max(4, l * .035); g.beginPath(); g.moveTo(-l * .3, -mast * .24); g.lineTo(l * .26, -mast * .3); g.stroke();
    g.lineWidth = 1; g.beginPath(); g.moveTo(-l * .02, -mast); g.lineTo(l * .46, -l * .1); g.moveTo(-l * .02, -mast); g.lineTo(-l * .46, -l * .07); g.stroke(); }
  g.restore(); if (lampOn) lamp(x + flip * l * .36, y - l * .16, .8);
}
// 水面：上の絵を裏返してぼかし、横のさざ波を入れる
function water(y, c, { mirror = .5, ripple = .1, tint = .45 } = {}) {
  const copy = new OffscreenCanvas(W, H); copy.getContext('2d').drawImage(g.canvas, 0, 0);
  g.save(); g.beginPath(); g.rect(0, y, W, H - y); g.clip();
  g.fillStyle = rgba(c); g.fillRect(0, y, W, H - y);
  g.globalAlpha = mirror; g.filter = 'blur(5px)';
  for (let yy = y; yy < H; yy += 4) { const sy = y - (yy - y) * 1.05 - 4; if (sy < 0) break; g.drawImage(copy, 0, sy, W, 4, Math.sin(yy * .21) * 2 + Math.sin(yy * .063) * (yy - y) * .025, yy, W, 5); }
  g.filter = 'none'; g.globalAlpha = 1;
  const l = g.createLinearGradient(0, y, 0, H); l.addColorStop(0, rgba(c, 0)); l.addColorStop(1, rgba(mix(c, [0, 0, 0], .5), tint + .4)); g.fillStyle = l; g.fillRect(0, y, W, H - y);
  for (let i = 0; i < 420; i++) { const t = rnd() ** 1.4, yy = y + t * (H - y), w = 20 + t * 190 * rnd(); g.fillStyle = `rgba(200,214,226,${ripple * (1 - t * .6) * rnd()})`; g.fillRect(range(-50, W), yy, w, 1 + t * 1.6); }
  g.restore();
}
function shimmer(x, y, len, a = .5) { // 灯の映り
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < len / 7; i++) { const t = i * 7 / len, w = (8 + 24 * t) * range(.4, 1.2); g.fillStyle = `rgba(245,160,80,${a * (1 - t) * range(.3, 1)})`; g.fillRect(x - w / 2 + range(-5, 5) * (1 + t), y + i * 7, w, 2.2); }
  g.restore();
}
function crow(x, y, s, c) { g.strokeStyle = rgba(c); g.lineWidth = s * .13; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s, y - s * .28); g.quadraticCurveTo(x - s * .4, y - s * .5, x, y); g.quadraticCurveTo(x + s * .45, y - s * .55, x + s, y - s * .18); g.stroke(); g.fillStyle = rgba(c); g.beginPath(); g.ellipse(x, y + s * .03, s * .24, s * .1, .2, 0, 7); g.fill(); }
function snow(n, a = .6) { for (let i = 0; i < n; i++) glow(range(0, W), range(0, H * .9), rnd() ** 2 * 6 + 1.5, [245, 248, 255], range(.2, 1) * a); }

// ---------- 仕上げ：絵の具のむら、下の暗がり、四隅
function finish(dark = .55) {
  const n = new OffscreenCanvas(480, 270), q = n.getContext('2d'), d = q.createImageData(480, 270);
  for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (rnd() - .5) * 150; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  q.putImageData(d, 0, 0);
  g.save(); g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = .16; g.filter = 'blur(1px)'; g.drawImage(n, 0, 0, W, H);
  g.globalAlpha = .3; g.filter = 'blur(26px)'; g.drawImage(n, 0, 0, 60, 34, -40, -40, W + 80, H + 80); g.restore();
  let l = g.createLinearGradient(0, H * .6, 0, H); l.addColorStop(0, 'rgba(6,8,12,0)'); l.addColorStop(1, `rgba(6,8,12,${dark})`); g.fillStyle = l; g.fillRect(0, 0, W, H);
  l = g.createRadialGradient(W / 2, H * .45, H * .45, W / 2, H * .5, H * 1.15); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = l; g.fillRect(0, 0, W, H);
}

// ==================== 場面
const SCENES = {
  // 1 北門の内側。夜明けの光が開いた門から入る
  '01_kitamon'() {
    sky([[0, [44, 52, 66]], [.45, [104, 112, 124]], [1, [150, 146, 142]]]); clouds([170, 176, 186], .07, 380);
    const wall = [38, 42, 50], seam = [28, 31, 38];
    poly([[0, 300], [W, 300], [W, 850], [0, 850]], wall);
    for (let x = -20; x < W; x += 92) poly([[x, 302], [x, 262], [x + 54, 262], [x + 54, 302]], wall);
    g.save(); g.globalAlpha = .75; stones(0, 312, W, 520, seam, 46); g.restore();
    for (const x of [520, 1120]) { const c = [31, 34, 42]; poly([[x, 150], [x + 280, 150], [x + 292, 850], [x - 12, 850]], c); for (let i = 0; i < 4; i++) poly([[x - 8 + i * 80, 152], [x - 8 + i * 80, 108], [x + 48 + i * 80, 108], [x + 48 + i * 80, 152]], c); g.save(); g.globalAlpha = .6; stones(x - 6, 165, 292, 680, [22, 25, 31], 44); g.restore(); poly([[x + 128, 300], [x + 152, 300], [x + 152, 380], [x + 128, 380]], [16, 18, 23]); }
    // 門の口と外の光
    g.save(); g.beginPath(); g.moveTo(815, 850); g.lineTo(815, 560); g.arc(960, 560, 145, Math.PI, 0); g.lineTo(1105, 850); g.clip();
    const l = g.createLinearGradient(0, 420, 0, 850); l.addColorStop(0, '#c9ccd0'); l.addColorStop(.6, '#e6dfd2'); l.addColorStop(1, '#a9a49b'); g.fillStyle = l; g.fillRect(800, 400, 320, 460);
    poly([[815, 745], [900, 722], [1010, 736], [1105, 718], [1105, 860], [815, 860]], [128, 128, 128]); poly([[925, 860], [957, 728], [966, 728], [1015, 860]], [186, 180, 170]); g.restore();
    g.strokeStyle = 'rgb(22,25,31)'; g.lineWidth = 18; g.beginPath(); g.moveTo(815, 850); g.lineTo(815, 560); g.arc(960, 560, 145, Math.PI, 0); g.lineTo(1105, 850); g.stroke();
    poly([[815, 560], [745, 520], [745, 880], [815, 850]], [20, 18, 18]); poly([[1105, 560], [1175, 520], [1175, 880], [1105, 850]], [20, 18, 18]);
    const gl = g.createLinearGradient(0, 838, 0, H); gl.addColorStop(0, '#4a4c50'); gl.addColorStop(1, '#17191d'); g.fillStyle = gl; g.fillRect(0, 838, W, H - 838);
    poly([[815, 850], [1105, 850], [1420, H], [500, H]], 'rgba(222,214,198,.17)');
    house(1470, 868, 250, 120, [24, 26, 32], { roof: .42, lit: [[.17, .3, .13, .28]], chimney: .72 }); smoke(1665, 640, 260, [180, 184, 190], .08);
    mist(840, 90, [200, 200, 202], .06); finish(.5);
  },
  // 2 北街道、三つ目の一里塚
  '02_kitakaido'() {
    sky([[0, [120, 128, 138]], [.5, [186, 189, 192]], [1, [150, 152, 154]]]); clouds([214, 216, 220], .12, 480);
    ridge(500, 120, 700, [158, 164, 171]); mist(520, 120, [204, 207, 210], .16); ridge(570, 70, 520, [128, 133, 140]); mist(600, 90, [200, 203, 206], .14);
    const t = ridge(655, 34, 900, [98, 100, 104], [40, 41, 44]);
    poly([[905, 652], [925, 650], [1240, H], [420, H]], 'rgba(166,163,156,.5)'); g.strokeStyle = 'rgba(66,66,66,.55)'; g.lineWidth = 7; g.beginPath(); g.moveTo(912, 654); g.quadraticCurveTo(880, 780, 640, H); g.moveTo(920, 654); g.quadraticCurveTo(960, 790, 1040, H); g.stroke();
    grass(t, [72, 72, 74], 900, 8, 26);
    for (let i = 0; i < 130; i++) { const u = rnd() ** .7, y = 665 + u * 250, side = rnd() < .5 ? range(-30, 760 - u * 420) : range(1010 + u * 260, W + 30); thorn(side, y, 22 + u * 105, mix([84, 82, 82], [36, 34, 36], u)); }
    // 塚
    poly([[1222, 868], [1262, 838], [1400, 834], [1452, 872]], [46, 47, 51]); g.fillStyle = 'rgb(40,42,47)'; g.beginPath(); g.moveTo(1272, 856); g.lineTo(1284, 560); g.quadraticCurveTo(1330, 522, 1378, 556); g.lineTo(1392, 856); g.fill();
    poly([[1378, 556], [1392, 856], [1366, 856], [1356, 540]], 'rgba(12,13,16,.45)'); g.strokeStyle = 'rgba(150,152,156,.55)'; g.lineWidth = 7; for (const y of [622, 654, 686]) { g.beginPath(); g.moveTo(1306, y); g.lineTo(1350, y - 3); g.stroke(); }
    crow(560, 250, 30, [62, 65, 72]); mist(690, 70, [205, 207, 210], .08); finish(.6);
  },
  // 3 棘草の荒れ野（東へ逸れる）
  '03_areno'() {
    sky([[0, [70, 76, 90]], [.55, [160, 150, 144]], [1, [120, 112, 108]]]); g.save(); g.globalCompositeOperation = 'lighter'; glow(1380, 520, 620, [210, 150, 100], .36); g.restore(); clouds([176, 172, 172], .08, 430);
    ridge(560, 110, 620, [124, 118, 120]); mist(590, 100, [184, 172, 164], .17); ridge(640, 60, 460, [88, 84, 88]); mist(680, 90, [170, 158, 152], .14);
    const t = ridge(735, 44, 640, [52, 50, 54], [18, 18, 21]); grass(t, [40, 38, 42], 900, 12, 42);
    for (let i = 0; i < 60; i++) { const x = range(0, W); thorn(x, t(x) + range(10, 70), range(50, 120), [40, 36, 39], [150, 36, 32]); }
    for (let i = 0; i < 46; i++) { const u = rnd(), x = u < .5 ? range(-40, 640) : range(1270, W + 40); thorn(x, H - range(-20, 90), range(210, 520), [15, 14, 17], [190, 32, 28]); }
    finish(.55);
  },
  // 4 東の村
  '04_higashi_mura'() {
    sky([[0, [48, 56, 74]], [.6, [128, 126, 134]], [1, [92, 90, 96]]]); clouds([150, 152, 164], .07, 400);
    ridge(440, 190, 640, [100, 104, 118]); mist(500, 130, [146, 148, 158], .15); const m = ridge(560, 110, 560, [74, 78, 90]); conifers(m, [68, 72, 84], 110, 26, 60); mist(620, 90, [136, 138, 148], .16);
    const c = [46, 48, 57];
    [[240, 724, 170, 66, .66], [500, 706, 140, 58, .7], [1010, 700, 150, 60, .7], [1490, 716, 190, 70, .62]].forEach(([x, y, w, h, r], i) => { house(x, y, w, h, mix(c, [80, 84, 96], .3), { roof: r, lit: i % 2 ? [[.42, .32]] : [[.2, .32], [.62, .32]], chimney: .68 }); smoke(x + w * .72, y - h - w * r * .9, 210, [176, 178, 188], .075); });
    const t = ridge(742, 34, 800, [44, 45, 52], [15, 16, 20]); 
    grass(x => t(x) + 50, [30, 31, 36], 500, 8, 24);
    house(690, 806, 300, 112, [30, 31, 38], { roof: .55, lit: [[.14, .32, .1, .26], [.66, .32, .1, .26]], chimney: .74 }); smoke(925, 510, 300, [176, 178, 188], .09);
    house(1260, 836, 230, 92, [27, 28, 35], { roof: .6, lit: [[.4, .3, .13, .3]] });
    // 羊の囲い
    g.strokeStyle = 'rgb(20,21,26)'; g.lineWidth = 6; for (let x = 130; x < 620; x += 62) { g.beginPath(); g.moveTo(x, 900); g.lineTo(x + range(-4, 4), 838); g.stroke(); } g.lineWidth = 4; for (const y of [852, 876]) { g.beginPath(); g.moveTo(112, y); g.lineTo(600, y - 4); g.stroke(); }
    for (let i = 0; i < 9; i++) { const x = range(170, 560), y = range(846, 878); g.fillStyle = 'rgb(112,112,116)'; for (let j = 0; j < 7; j++) { g.beginPath(); g.arc(x + range(-15, 15), y + range(-7, 5), 9, 0, 7); g.fill(); } g.fillStyle = 'rgb(28,28,32)'; g.beginPath(); g.ellipse(x + 23, y - 5, 7, 5, .4, 0, 7); g.fill(); g.fillRect(x - 10, y + 8, 3, 12); g.fillRect(x + 9, y + 8, 3, 12); }
    finish(.6);
  },
  // 5 石橋の宿。石を四枚並べただけの橋
  '05_ishibashi'() {
    sky([[0, [30, 36, 50]], [.6, [84, 90, 104]], [1, [60, 64, 74]]]); clouds([112, 118, 134], .07, 380);
    const m = ridge(400, 260, 560, [66, 72, 86]); conifers(m, [60, 66, 80], 160, 30, 74); mist(520, 160, [112, 118, 132], .16);
    const n = ridge(585, 120, 420, [44, 49, 60]); conifers(n, [38, 43, 53], 120, 60, 150); mist(660, 100, [104, 110, 124], .15);
    ridge(752, 26, 700, [32, 35, 42], [13, 15, 19]);
    house(1090, 800, 470, 190, [28, 29, 36], { roof: .36, lit: [[.1, .22, .075, .2], [.27, .22, .075, .2], [.77, .22, .075, .2], [.1, .62, .075, .2], [.27, .62, .075, .2], [.77, .62, .075, .2]], chimney: .8 }); smoke(1486, 440, 300, [150, 156, 170], .09);
    poly([[1320, 808], [1320, 712], [1382, 712], [1382, 808]], [72, 44, 24]); win(1326, 720, 50, 88, .55); lamp(1296, 700, 1.3);
    // 小川
    g.fillStyle = 'rgb(58,66,80)'; g.beginPath(); g.moveTo(560, 762); g.bezierCurveTo(690, 820, 560, 890, 500, H); g.lineTo(960, H); g.bezierCurveTo(900, 900, 800, 830, 640, 760); g.fill();
    for (let i = 0; i < 90; i++) { const u = rnd(), y = 790 + u * 280; g.fillStyle = `rgba(176,188,206,${range(.06, .26)})`; g.fillRect(range(600, 760) - u * 60, y, range(16, 90) * (.4 + u), 1.8); }
    for (let i = 0; i < 4; i++) { const x = 436 + i * 132, y = 872 - i * 5; poly([[x, y], [x + 124, y - 6], [x + 128, y + 22], [x + 4, y + 30]], [74, 78, 84]); poly([[x + 4, y + 30], [x + 128, y + 22], [x + 126, y + 42], [x + 8, y + 50]], [26, 28, 33]); g.fillStyle = 'rgba(74,92,66,.75)'; for (let j = 0; j < 14; j++) { g.beginPath(); g.ellipse(x + range(4, 122), y + range(16, 28), range(4, 13), 3.4, 0, 0, 7); g.fill(); } }
    mist(800, 70, [120, 128, 142], .07); finish(.55);
  },
  // 6 白塔（外から。中は描かない）
  '06_shiroto'() {
    sky([[0, [84, 94, 112]], [.55, [170, 176, 186]], [1, [130, 136, 146]]]); clouds([206, 212, 222], .13, 520);
    ridge(430, 330, 620, [148, 156, 170]); mist(500, 170, [196, 202, 212], .18); const m = ridge(560, 220, 480, [112, 120, 134]); conifers(m, [104, 112, 126], 140, 24, 56); mist(620, 130, [190, 196, 206], .15);
    // 塔
    poly([[830, 720], [900, 640], [1080, 632], [1160, 720]], [92, 99, 112]); const l = g.createLinearGradient(935, 0, 1045, 0); l.addColorStop(0, '#f0f0ec'); l.addColorStop(.55, '#d3d6d9'); l.addColorStop(1, '#8f97a4');
    g.fillStyle = l; g.beginPath(); g.moveTo(930, 650); g.lineTo(946, 190); g.lineTo(1034, 190); g.lineTo(1050, 650); g.fill(); g.fillRect(934, 172, 112, 24); g.beginPath(); g.moveTo(950, 172); g.lineTo(990, 78); g.lineTo(1030, 172); g.fill();
    g.fillStyle = 'rgba(70,78,92,.75)'; for (const [x, y] of [[986, 260], [972, 350], [1000, 440], [978, 530]]) g.fillRect(x, y, 9, 26); lamp(990, 222, .55, .8);
    g.fillStyle = 'rgb(176,182,190)'; g.fillRect(860, 640, 260, 34); for (let x = 860; x < 1110; x += 26) g.fillRect(x, 628, 14, 14);
    mist(690, 110, [206, 211, 219], .2); const n = ridge(745, 90, 520, [62, 68, 78], [17, 20, 25]); conifers(n, [50, 56, 66], 90, 60, 150, 0, 620); conifers(n, [50, 56, 66], 80, 60, 150, 1300, W);
    path([[985, 738], [1075, 775], [900, 850], [1010, 960], [860, H]], 8, 120, [150, 155, 161], .5);
    finish(.6);
  },
  // 7 川上の村ハウゼン。朝の霧の桟橋と燻製小屋
  '07_hausen'() {
    sky([[0, [108, 120, 134]], [.55, [186, 190, 192]], [1, [160, 166, 170]]]); clouds([216, 218, 220], .12, 420);
    ridge(420, 260, 620, [152, 161, 170]); mist(470, 150, [200, 205, 208], .16); const m = ridge(540, 130, 460, [118, 127, 136]); conifers(m, [110, 119, 128], 150, 30, 70); mist(600, 110, [198, 203, 206], .18);
    [[1180, 662, 150, 62], [1370, 668, 190, 70], [1620, 660, 160, 62]].forEach(([x, y, w, h]) => { house(x, y, w, h, [82, 89, 98], { roof: .62, chimney: .66 }); smoke(x + w * .7, y - h - w * .56, 200, [220, 222, 224], .09); });
    house(1500, 706, 210, 116, [58, 63, 71], { roof: .6, lit: [[.4, .34, .12, .2, .8]] }); smoke(1604, 470, 250, [226, 226, 226], .16);
    ridge(690, 12, 700, [92, 99, 106]); water(702, [128, 136, 143], { mirror: .5, ripple: .32, tint: .3 }); mist(720, 100, [212, 215, 217], .2);
    poly([[1100, 712], [W, 694], [W, 800], [1420, 770], [1180, 744]], [52, 55, 61]);
    // 桟橋
    const p = [32, 33, 37]; poly([[1300, 742], [1410, 756], [770, 958], [560, 926]], p); g.strokeStyle = 'rgba(100,104,110,.6)'; g.lineWidth = 2; for (let i = 0; i <= 26; i++) { const u = i / 26; g.beginPath(); g.moveTo(1300 - 740 * u, 742 + 184 * u); g.lineTo(1410 - 640 * u, 756 + 202 * u); g.stroke(); }
    [[572, 926, 16], [762, 956, 18], [832, 862, 13], [1006, 882, 15], [1050, 806, 10], [1212, 818, 11]].forEach(([x, y, w]) => { g.fillStyle = rgba([24, 25, 29]); g.fillRect(x - w / 2, y - 70, w, 150); });
    boat(430, 860, 420, [30, 32, 37], { mast: 230 }); finish(.45);
  },
  // 8 夜の舟から見るネーベルの灯
  '08_yoru_no_fune'() {
    sky([[0, [7, 10, 20]], [.6, [24, 32, 50]], [1, [18, 24, 38]]]); clouds([44, 54, 78], .08, 420);
    ridge(470, 90, 700, [21, 28, 44]); mist(520, 90, [46, 56, 80], .13); hill(0); water(672, [14, 19, 31], { mirror: .8, ripple: .13, tint: .35 }); 
    for (let i = 0; i < 26; i++) shimmer(range(960, W), 672, range(60, 190), range(.18, .5));
    // 川の真ん中の、灯を並べた平底の大舟
    poly([[250, 668], [560, 668], [540, 690], [270, 690]], [8, 10, 16]); poly([[276, 600], [405, 566], [534, 600]], [8, 10, 16]); for (let x = 286; x <= 524; x += 59) { g.fillStyle = 'rgb(8,10,16)'; g.fillRect(x - 2, 598, 5, 72); } for (let x = 292; x <= 520; x += 38) { lamp(x, 654, .5); shimmer(x, 692, 130, .4); }
    mist(640, 50, [60, 70, 96], .08);
    // 手前の舟縁
    g.fillStyle = 'rgb(7,8,12)'; g.beginPath(); g.moveTo(0, 930); g.quadraticCurveTo(900, 850, W, 962); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.strokeStyle = 'rgba(96,104,124,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 930); g.quadraticCurveTo(900, 850, W, 962); g.stroke();
    finish(.35);
  },
  // 9 塩の関の町ゾルム
  '09_zolm'() {
    sky([[0, [66, 74, 92]], [.5, [160, 146, 140]], [1, [120, 108, 106]]]); g.save(); g.globalCompositeOperation = 'lighter'; glow(560, 560, 560, [214, 140, 88], .4); g.restore(); clouds([176, 166, 166], .08, 400);
    ridge(545, 60, 800, [130, 122, 124]); mist(570, 90, [182, 166, 156], .16);
    const c = [62, 60, 68]; [[1010, 250, 150], [1230, 210, 190], [1420, 290, 170], [1690, 260, 160]].forEach(([x, w, h], i) => house(x, 680, w, h, mix(c, [90, 86, 92], i % 2 * .3), { roof: .42, lit: i % 2 ? [[.2, .3, .08, .14], [.6, .3, .08, .14]] : [[.45, .4, .09, .16]] }));
    [[60, 170, 90], [250, 130, 74]].forEach(([x, w, h]) => house(x, 672, w, h, [84, 80, 86], { roof: .55 }));
    // 関の櫓と、川を渡す鎖
    const k = [34, 34, 41]; for (const x of [420, 940]) { poly([[x, 690], [x + 8, 440], [x + 82, 440], [x + 90, 690]], k); poly([[x - 12, 442], [x + 45, 372], [x + 102, 442]], [24, 24, 30]); win(x + 36, 476, 18, 28, .9); }
    ridge(676, 6, 700, [58, 56, 63]); water(686, [104, 98, 100], { mirror: .55, ripple: .2, tint: .4 });
    g.strokeStyle = 'rgb(22,22,27)'; g.setLineDash([15, 7]); g.lineWidth = 8; g.beginPath(); g.moveTo(500, 640); g.quadraticCurveTo(725, 742, 950, 640); g.stroke(); g.setLineDash([]);
    boat(690, 800, 300, [34, 33, 39], { mast: 190 }); boat(300, 770, 220, [46, 45, 51], { mast: 140, flip: -1 });
    // 岸の荷揚げ場、塩の俵、滑車
    poly([[1150, 822], [W, 770], [W, H], [1010, H]], [27, 27, 32]); g.strokeStyle = rgba(k); g.lineWidth = 15; g.beginPath(); g.moveTo(1290, 830); g.lineTo(1290, 540); g.lineTo(1120, 500); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(1290, 640); g.lineTo(1190, 522); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(1128, 502); g.lineTo(1128, 690); g.stroke(); sack(1128, 726, 62);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r * 1.6; i++) sack(1480 + i * 78 + r * 40, 868 - r * 44, 78); finish(.55);
  },
  // 10 師走三日の夕方、ネーベルの船着き場
  '10_nebel'() {
    sky([[0, [28, 34, 48]], [.55, [90, 94, 106]], [1, [70, 74, 84]]]); clouds([116, 122, 138], .08, 400);
    ridge(500, 60, 760, [72, 78, 91]); mist(530, 90, [112, 118, 132], .15); hill(1);
    water(672, [60, 66, 78], { mirror: .62, ripple: .22, tint: .35 }); for (let i = 0; i < 16; i++) shimmer(range(960, W), 676, range(50, 130), range(.15, .4));
    poly([[-20, 690], [300, 684], [420, 696], [-20, 712]], [112, 114, 118]); boat(560, 790, 330, [27, 29, 36], { mast: 230 }); boat(250, 830, 380, [21, 23, 29], { mast: 260, flip: -1 }); boat(900, 754, 240, [35, 38, 46], { mast: 165 });
    // 石段と荷揚げ場
    for (let i = 0; i < 7; i++) { const x = 760 + i * 52, y = 1040 - i * 27; poly([[x, y], [W, y - 78], [W, H], [x - 10, H]], mix([36, 39, 46], [58, 62, 71], i / 6)); poly([[x, y], [W, y - 78], [W, y - 70], [x, y + 11]], mix([22, 24, 29], [34, 37, 44], i / 6)); }
    for (const [x, y] of [[1130, 856], [1400, 832]]) { g.fillStyle = 'rgb(15,16,20)'; g.fillRect(x, y - 96, 22, 120); } g.fillStyle = 'rgb(15,16,20)'; g.fillRect(1640, 560, 13, 290); g.fillRect(1590, 566, 60, 8); lamp(1594, 602, 1.5); finish(.55);
  },
  // 11 川沿いの酒場の中
  '11_sakaba'() {
    sky([[0, [28, 20, 16]], [.6, [62, 42, 28]], [1, [30, 21, 16]]]); g.save(); g.globalCompositeOperation = 'lighter'; glow(420, 560, 760, [190, 98, 40], .5); glow(1240, 330, 480, [180, 98, 40], .32); g.restore();
    for (let x = 0; x < W; x += 74) { g.fillStyle = `rgba(12,8,6,${range(.12, .3)})`; g.fillRect(x, 120, 3, 640); }
    // 窓の外は青い川
    const l = g.createLinearGradient(0, 270, 0, 560); l.addColorStop(0, '#2b3850'); l.addColorStop(.6, '#5a6a80'); l.addColorStop(1, '#27324a'); g.fillStyle = l; g.fillRect(1430, 270, 300, 270); g.fillStyle = 'rgba(16,20,30,.75)'; g.fillRect(1430, 430, 300, 12); lamp(1508, 424, .45); lamp(1650, 427, .35);
    g.strokeStyle = 'rgb(21,14,11)'; g.lineWidth = 18; g.strokeRect(1430, 270, 300, 270); g.lineWidth = 9; g.beginPath(); g.moveTo(1580, 270); g.lineTo(1580, 540); g.moveTo(1430, 405); g.lineTo(1730, 405); g.stroke();
    // 炉
    poly([[180, 780], [200, 420], [640, 420], [660, 780]], [38, 30, 28]); g.save(); g.globalAlpha = .6; stones(196, 425, 448, 350, [20, 15, 14], 54); g.restore(); poly([[150, 430], [170, 392], [670, 392], [690, 430]], [20, 14, 12]); g.fillStyle = 'rgb(13,8,7)'; g.beginPath(); g.moveTo(290, 780); g.lineTo(290, 590); g.quadraticCurveTo(420, 505, 550, 590); g.lineTo(550, 780); g.fill();
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) glow(range(355, 485), range(660, 760), range(26, 76), [255, 120, 40], .3); glow(420, 742, 70, [255, 214, 140], .7); g.restore(); g.strokeStyle = 'rgb(15,9,7)'; g.lineWidth = 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(340, 772); g.lineTo(500, 752); g.moveTo(350, 750); g.lineTo(496, 778); g.stroke();
    // 棚と樽、カウンター
    const d = [20, 13, 11]; poly([[800, 372], [1330, 372], [1330, 388], [800, 388]], d); poly([[800, 480], [1330, 480], [1330, 496], [800, 496]], d); for (let x = 818; x < 1310; x += 38) for (const y of [372, 480]) if (rnd() < .82) { const h = range(38, 72), w = range(15, 26); poly([[x, y], [x, y - h * .66], [x + w * .34, y - h * .8], [x + w * .34, y - h], [x + w * .66, y - h], [x + w * .66, y - h * .8], [x + w, y - h * .66], [x + w, y]], [30, 21, 17]); g.fillStyle = 'rgba(240,160,84,.35)'; g.fillRect(x + 3, y - h * .6, 2, h * .5); }
    poly([[760, 640], [1390, 640], [1390, 664], [760, 664]], [58, 37, 24]); poly([[776, 664], [1374, 664], [1374, 790], [776, 790]], [27, 18, 14]);
    // 梁と吊り灯
    for (const y of [0, 92]) poly([[0, y], [W, y], [W, y + 46], [0, y + 46]], [14, 9, 8]); for (const x of [90, 720, 1370, 1830]) poly([[x, 40], [x + 40, 40], [x + 40, 800], [x, 800]], [17, 11, 9]); for (const [x, y] of [[960, 230], [1240, 250]]) { g.strokeStyle = 'rgb(14,9,8)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 130); g.lineTo(x, y - 14); g.stroke(); lamp(x, y, 1.9); }
    const f = g.createLinearGradient(0, 780, 0, H); f.addColorStop(0, '#3a261a'); f.addColorStop(1, '#120c0a'); g.fillStyle = f; g.fillRect(0, 780, W, H - 780); poly([[250, 780], [590, 780], [820, H], [60, H]], 'rgba(230,120,46,.1)');
    table(1090, 862, 420); table(240, 930, 420); finish(.5);
  },
  // 12 灰色山脈の古砦。門柱に三つの鋲の穴、鴉の見張り台
  '12_kitatoride'() {
    sky([[0, [92, 102, 118]], [.5, [170, 176, 184]], [1, [140, 146, 154]]]); clouds([212, 217, 224], .13, 480);
    ridge(330, 420, 520, [158, 166, 177]); mist(440, 200, [204, 209, 216], .16); ridge(470, 300, 420, [122, 130, 142]); mist(570, 160, [200, 205, 212], .16);
    poly([[300, 800], [430, 690], [700, 640], [1300, 630], [1560, 700], [1760, 800], [W, 860], [W, H], [0, H], [0, 860]], [70, 76, 85]);
    const c = [66, 71, 80], s = [48, 52, 60]; poly([[560, 668], [560, 456], [1400, 448], [1400, 660]], c); for (let x = 560; x < 1390; x += 64) poly([[x, 460], [x, 428], [x + 38, 428], [x + 38, 460]], c); g.save(); g.globalAlpha = .7; stones(560, 466, 840, 196, s, 40); g.restore();
    poly([[1230, 660], [1242, 220], [1388, 220], [1400, 660]], [56, 61, 70]); poly([[1218, 224], [1412, 224], [1412, 196], [1218, 196]], [44, 48, 56]); g.fillStyle = 'rgb(26,29,35)'; for (let y = 250; y < 420; y += 30) for (let x = 1258; x < 1376; x += 26) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    poly([[1240, 196], [1315, 120], [1390, 196]], [40, 44, 52]); [[1180, 250, 26], [1452, 170, 30], [1520, 300, 22], [1110, 150, 20]].forEach(([x, y, r]) => crow(x, y, r, [36, 39, 46]));
    // 正門
    poly([[840, 670], [840, 480], [1080, 480], [1080, 670]], [50, 54, 62]); g.fillStyle = 'rgb(23,25,30)'; g.beginPath(); g.moveTo(890, 672); g.lineTo(890, 580); g.arc(960, 580, 70, Math.PI, 0); g.lineTo(1030, 672); g.fill(); g.fillStyle = 'rgb(20,22,27)'; for (const x of [925, 960, 995]) { g.beginPath(); g.arc(x, 496, 5.5, 0, 7); g.fill(); } lamp(866, 590, 1.2); lamp(1054, 590, 1.2);
    // 雪の積もった岩と道
    g.fillStyle = 'rgba(206,212,220,.6)'; g.beginPath(); g.moveTo(430, 694); g.bezierCurveTo(700, 640, 1260, 640, 1560, 704); g.bezierCurveTo(1480, 742, 1300, 706, 1160, 724); g.bezierCurveTo(960, 742, 760, 700, 640, 730); g.bezierCurveTo(560, 742, 480, 712, 430, 694); g.fill();
    path([[960, 672], [975, 716], [1090, 770], [900, 850], [820, 930]], 44, 150, [176, 182, 191], .55); const n = ridge(890, 80, 460, [40, 44, 51], [16, 18, 22]); conifers(n, [31, 35, 42], 34, 120, 260, 0, 480); conifers(n, [31, 35, 42], 34, 120, 260, 1450, W); snow(420, .55); finish(.5);
  },
  // 13 尋問部屋。床から見上げる目の高さ。出口は一つ、扉の格子の外にだけ灯がある
  '13_jinmon'() {
    const back = [44, 46, 54], ink = [15, 15, 19];
    sky([[0, [16, 17, 22]], [1, [20, 21, 26]]]);
    // 左右の壁・天井・奥の壁
    poly([[0, 0], [430, 150], [430, 720], [0, 1010]], [27, 28, 34]); poly([[W, 0], [1490, 150], [1490, 720], [W, 1010]], [23, 24, 30]);
    poly([[430, 150], [1490, 150], [1490, 720], [430, 720]], back); g.save(); g.globalAlpha = .75; stones(430, 150, 1060, 570, [20, 21, 26], 78); g.restore();
    g.strokeStyle = 'rgba(10,10,14,.55)'; g.lineWidth = 2;
    for (const [x0, x1] of [[0, 430], [W, 1490]]) for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(x0, 1010 * k / 10); g.lineTo(x1, 150 + 570 * k / 10); g.stroke(); }
    for (const [x0, x1] of [[0, 430], [W, 1490]]) for (let k = 0; k < 10; k++) for (let m = 0; m < 4; m++) { const u = (m + (k % 2 ? .5 : 0) + range(.1, .3)) / 4; if (u >= 1) continue; const x = x0 + (x1 - x0) * u, a = 150 * u, b = 1010 - 290 * u, y = a + (b - a) * k / 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (b - a) / 10); g.stroke(); }
    // 床
    const f = g.createLinearGradient(0, 720, 0, H); f.addColorStop(0, '#2c2c33'); f.addColorStop(1, '#0d0d11'); g.fillStyle = f; g.beginPath(); g.moveTo(430, 720); g.lineTo(1490, 720); g.lineTo(W, 1010); g.lineTo(W, H); g.lineTo(0, H); g.lineTo(0, 1010); g.fill();
    g.strokeStyle = 'rgba(8,8,11,.6)'; for (let k = -7; k <= 7; k++) { g.beginPath(); g.moveTo(960 + k * 76, 720); g.lineTo(960 + k * 210, H); g.stroke(); } for (const y of [748, 790, 850, 935]) { const x = Math.max(0, 430 * (1 - (y - 720) / 290)); g.beginPath(); g.moveTo(x, y); g.lineTo(W - x, y); g.stroke(); }
    // 天井の梁
    poly([[0, 0], [W, 0], [1490, 150], [430, 150]], [12, 12, 16]); for (const [y, x] of [[104, 296], [40, 110]]) poly([[x, y], [W - x, y], [W - x, y + 26], [x, y + 26]], [20, 18, 19]);
    // 扉と格子窓
    poly([[1130, 720], [1130, 370], [1160, 330], [1350, 330], [1380, 370], [1380, 720]], ink); poly([[1152, 720], [1152, 378], [1172, 350], [1338, 350], [1358, 378], [1358, 720]], [40, 29, 24]);
    g.strokeStyle = 'rgba(14,9,8,.8)'; g.lineWidth = 3; for (let x = 1186; x < 1350; x += 34) { g.beginPath(); g.moveTo(x, 352); g.lineTo(x, 720); g.stroke(); }
    for (const y of [402, 640]) poly([[1152, y], [1330, y], [1330, y + 20], [1152, y + 20]], ink); g.strokeStyle = rgba(ink); g.lineWidth = 7; g.beginPath(); g.arc(1328, 568, 15, 0, 7); g.stroke();
    win(1203, 452, 104, 74); g.fillStyle = rgba(ink); for (let k = 1; k < 5; k++) g.fillRect(1203 + 104 * k / 5 - 3.5, 448, 7, 82); g.strokeStyle = rgba(ink); g.lineWidth = 9; g.strokeRect(1203, 452, 104, 74);
    g.fillStyle = 'rgb(236,150,72)'; g.fillRect(1158, 714, 196, 5);
    // 格子を抜けた灯が床に落ちる
    g.save(); g.globalCompositeOperation = 'lighter'; glow(1255, 490, 420, [220, 120, 48], .3); g.filter = 'blur(5px)';
    for (let k = 0; k < 4; k++) { const a = k / 4 + .03, b = (k + 1) / 4 - .03, top = 1010, bot = 770; poly([[top + 200 * a, 782], [top + 200 * b, 782], [bot + 330 * b, 930], [bot + 330 * a, 930]], 'rgba(226,130,58,.2)'); }
    g.restore();
    // 机と、背の高い椅子
    const d = [13, 12, 15];
    poly([[700, 612], [1010, 612], [1036, 636], [674, 636]], [38, 29, 26]); poly([[674, 636], [1036, 636], [1036, 652], [674, 652]], d); for (const x of [690, 1000]) poly([[x, 652], [x + 20, 652], [x + 20, 772], [x, 772]], d);
    poly([[806, 612], [806, 594], [872, 588], [872, 612]], [92, 84, 74]); poly([[912, 612], [918, 580], [938, 580], [944, 612]], d);
    poly([[520, 470], [536, 462], [540, 800], [522, 800]], d); poly([[622, 462], [638, 470], [636, 800], [618, 800]], d); for (const y of [482, 532, 582]) poly([[528, y], [630, y], [630, y + 24], [528, y + 24]], d); poly([[508, 662], [650, 662], [664, 690], [496, 690]], d); for (const x of [500, 644]) poly([[x, 690], [x + 17, 690], [x + 17, 836], [x, 836]], d);
    // 壁の鎖（空の枷）
    const chain = (x, y, n, r) => { g.strokeStyle = 'rgb(12,12,15)'; g.lineWidth = r * .42; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(x + Math.sin(i * .5) * 3, y + i * r * 1.55, i % 2 ? r * .3 : r * .62, r, 0, 0, 7); g.stroke(); } g.lineWidth = r * .6; g.beginPath(); g.arc(x, y + n * r * 1.55 + r * 1.1, r * 1.9, 0, 7); g.stroke(); };
    chain(730, 270, 9, 10); chain(860, 270, 7, 10); for (const x of [730, 860]) { g.fillStyle = rgba(ink); g.beginPath(); g.arc(x, 262, 13, 0, 7); g.fill(); }
    mist(700, 120, [120, 112, 108], .035, 12); finish(.6);
  },
};
function sack(x, y, w) {
  const h = w * .52; g.fillStyle = 'rgb(118,112,110)'; g.beginPath(); g.moveTo(x - w * .46, y + h * .5); g.bezierCurveTo(x - w * .6, y + h * .1, x - w * .5, y - h * .5, x - w * .3, y - h * .46); g.quadraticCurveTo(x, y - h * .62, x + w * .3, y - h * .46); g.bezierCurveTo(x + w * .5, y - h * .5, x + w * .6, y + h * .1, x + w * .46, y + h * .5); g.closePath(); g.fill();
  const l = g.createLinearGradient(0, y - h * .5, 0, y + h * .5); l.addColorStop(0, 'rgba(24,22,28,0)'); l.addColorStop(1, 'rgba(24,22,28,.75)'); g.fillStyle = l; g.fill();
  g.strokeStyle = 'rgba(24,22,28,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - w * .24, y - h * .44); g.quadraticCurveTo(x - w * .16, y, x - w * .26, y + h * .46); g.moveTo(x + w * .24, y - h * .44); g.quadraticCurveTo(x + w * .16, y, x + w * .26, y + h * .46); g.stroke();
}
// 遠くが細い道。点をなめらかにつなぐ
function path(pts, w0, w1, c, a) {
  const P = [pts[0], ...pts, pts[pts.length - 1]], L = [], R = [], n = (pts.length - 1) * 24, at = [];
  for (let i = 0; i <= n; i++) { const s = Math.min(pts.length - 2, Math.floor(i / 24)), u = i / 24 - s, q = k => { const [p0, p1, p2, p3] = [0, 1, 2, 3].map(j => P[s + j][k]); return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3); }; at.push([q(0), q(1)]); }
  const y0 = at[0][1], y1 = at[n][1]; at.forEach(([x, y]) => { const w = w0 + (w1 - w0) * ((y - y0) / (y1 - y0)) ** 1.3; L.push([x - w / 2, y]); R.unshift([x + w / 2, y]); }); poly([...L, ...R], rgba(c, a));
}
function table(x, y, w) { poly([[x, y], [x + w, y], [x + w + 26, y + 26], [x - 26, y + 26]], [56, 35, 23]); poly([[x - 26, y + 26], [x + w + 26, y + 26], [x + w + 26, y + 40], [x - 26, y + 40]], [22, 14, 11]); for (const u of [.06, .9]) poly([[x + w * u, y + 40], [x + w * u + 20, y + 40], [x + w * u + 20, H], [x + w * u, H]], [17, 11, 9]); poly([[x + w * .4, y + 12], [x + w * .4, y - 26], [x + w * .4 + 26, y - 26], [x + w * .4 + 26, y + 12]], [30, 20, 15]); lamp(x + w * .66, y - 14, 1.1); poly([[x + w * .66 - 5, y + 10], [x + w * .66 - 5, y - 8], [x + w * .66 + 5, y - 8], [x + w * .66 + 5, y + 10]], [120, 96, 70]); }
// ネーベルの坂の町。day=1 は夕方、0 は夜
function hill(day) {
  const near = day ? [44, 49, 60] : [10, 14, 24], far = day ? [92, 98, 112] : [24, 31, 48], fog = day ? [122, 128, 142] : [44, 54, 80];
  const edge = x => 1 / (1 + Math.exp(-(x - 1010) / 150)), rows = 7, f = fbm(420);
  for (let r = 0; r < rows; r++) {
    const u = r / (rows - 1), rise = 300 * (1 - u) ** .9, ground = x => 668 - (rise + f(x) * 34 * (1 - u)) * edge(x - (1 - u) * 190) + (1 - edge(x)) * 6, c = mix(far, near, u);
    poly([...Array.from({ length: 97 }, (_, i) => [i * 20, ground(i * 20)]), [W, 684], [0, 684]], mix(c, [0, 0, 0], .1));
    for (let x = 800 + (1 - u) * 330 + range(0, 50); x < W; x += range(58, 128) * (.75 + u * .35)) {
      const w = range(40, 66) * (.62 + u * .6), lit = rnd() < .62 ? [[range(.2, .6), .3, .15, .36, range(.65, 1)]] : [];
      if (rnd() < .16) { conifers(ground, mix(c, [0, 0, 0], .25), 3, 26 + 20 * u, 50 + 26 * u, x, x + w); continue; }
      house(x, ground(x + w / 2) + 5, w, w * range(.5, .72), mix(c, [0, 0, 0], range(.05, .25)), { roof: range(.45, .7), lit, chimney: rnd() < .3 ? .7 : 0 });
    }
    mist(ground(1500) + 16, 34, fog, .05, 12);
  }
}

function draw(canvas, name) {
  seed = [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  canvas.width = W; canvas.height = H; g = canvas.getContext('2d'); SCENES[name]();
}
