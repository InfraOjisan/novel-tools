// 人物の影絵。ピッペのほかは顔を描かない。背景に重ねて使う（透明の PNG、700×1000、足もとは y=980）
const FW = 700, FH = 1000;

// 左右対称の輪郭を、右半分の点（中心からの距離と高さ）で書く。u で少し崩す
function shape(pts, c, cx = 350, skew = 0) {
  const all = [...pts.map(([x, y]) => [cx + x + skew * (980 - y) / 980, y]), ...pts.slice().reverse().map(([x, y]) => [cx - x + skew * (980 - y) / 980, y])];
  g.beginPath(); g.moveTo((all[0][0] + all[all.length - 1][0]) / 2, (all[0][1] + all[all.length - 1][1]) / 2);
  for (let i = 0; i < all.length; i++) { const n = all[(i + 1) % all.length]; g.quadraticCurveTo(all[i][0], all[i][1], (all[i][0] + n[0]) / 2, (all[i][1] + n[1]) / 2); }
  g.closePath(); g.fillStyle = typeof c === 'string' ? c : rgba(c); g.fill();
}
function head(x, y, r, c) { g.fillStyle = rgba(c); g.beginPath(); g.ellipse(x, y, r * .82, r, 0, 0, 7); g.fill(); }
function limb(pts, w, c) { g.strokeStyle = rgba(c); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else pts.slice(1).forEach(p => g.lineTo(...p)); g.stroke(); }
function legs(c, spread = 46, top = 720, w = 50) { for (const s of [-1, 1]) { limb([[350 + s * spread * .8, top], [350 + s * spread, 940]], w, c); g.fillStyle = rgba(c); g.beginPath(); g.ellipse(350 + s * (spread + 9), 960, 38, 19, 0, 0, 7); g.fill(); } }
// 片側からの灯の照り返しと、足もとへ沈む暗がり
function shade(side, c = [255, 176, 100], a = .3) {
  g.save(); g.globalCompositeOperation = 'source-atop';
  const l = g.createLinearGradient(side > 0 ? 540 : 160, 0, 350, 0); l.addColorStop(0, rgba(c, a)); l.addColorStop(1, rgba(c, 0)); g.fillStyle = l; g.fillRect(0, 0, FW, FH);
  const d = g.createLinearGradient(0, 560, 0, FH); d.addColorStop(0, 'rgba(6,8,12,0)'); d.addColorStop(1, 'rgba(6,8,12,.6)'); g.fillStyle = d; g.fillRect(0, 0, FW, FH); g.restore();
}

function basket(x, y, w, h) {
  poly([[x - w / 2, y], [x + w / 2, y], [x + w * .4, y + h], [x - w * .4, y + h]], [112, 86, 58]); g.strokeStyle = 'rgba(52,38,28,.6)'; g.lineWidth = 3;
  for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x - w * (.5 - k * .02), y + h * k / 5); g.lineTo(x + w * (.5 - k * .02), y + h * k / 5); g.stroke(); } for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(x + k * w * .14, y); g.lineTo(x + k * w * .115, y + h); g.stroke(); }
}

// ---------- ピッペの顔。原点は両目のあいだの少し下、s=1 で顔の幅がおよそ 190
const STRAW = [212, 176, 108], STRAW_D = [158, 120, 68];
function curve(pts, c) { g.fillStyle = typeof c === 'string' ? c : rgba(c); g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach(p => g.bezierCurveTo(...p)); g.closePath(); g.fill(); }
function at(x, y, s, f) { g.save(); g.translate(x, y); g.scale(s, s); f(); g.restore(); }
function hairBack(x, y, s) {
  at(x, y, s, () => {
    curve([[0, -138], [-96, -140, -128, -60, -122, 30], [-120, 90, -140, 130, -116, 176], [-84, 196, -40, 176, 0, 170], [40, 176, 84, 196, 116, 176], [140, 130, 120, 90, 122, 30], [128, -60, 96, -140, 0, -138]], STRAW_D);
    g.strokeStyle = 'rgba(104,74,40,.5)'; g.lineWidth = 3; for (const k of [-1, 1]) for (const d of [96, 108, 118]) { g.beginPath(); g.moveTo(k * d, 10); g.quadraticCurveTo(k * (d + 6), 90, k * (d - 8), 172); g.stroke(); }
  });
}
function face(x, y, s, mood, skin = [222, 176, 144]) {
  const warau = mood === 'warau', miru = mood === 'miru', ara = mood === 'ara';
  at(x, y, s, () => {
    // 付け耳。右は途中で折れて垂れる
    curve([[-66, -110], [-104, -200, -108, -300, -78, -348], [-40, -320, -22, -210, -30, -118]], [232, 226, 216]); curve([[-60, -130], [-84, -210, -86, -280, -75, -316], [-52, -280, -40, -200, -42, -130]], [206, 156, 148]);
    curve([[30, -118], [28, -200, 40, -262, 74, -286], [120, -300, 160, -250, 166, -186], [168, -164, 150, -160, 138, -178], [124, -206, 108, -216, 96, -206], [84, -180, 76, -150, 68, -110]], [232, 226, 216]); curve([[76, -262], [112, -276, 146, -236, 154, -186], [136, -220, 112, -236, 90, -226]], [206, 156, 148]);
    // 顔と耳
    for (const k of [-1, 1]) { g.fillStyle = rgba(mix(skin, [120, 60, 40], .16)); g.beginPath(); g.ellipse(k * 92, 26, 14, 24, k * -.15, 0, 7); g.fill(); }
    curve([[0, -118], [-74, -118, -96, -56, -92, 12], [-90, 62, -58, 98, -24, 118], [-10, 126, 10, 126, 24, 118], [58, 98, 90, 62, 92, 12], [96, -56, 74, -118, 0, -118]], skin);
    for (const k of [-1, 1]) { g.save(); g.translate(k * 56, 54); g.scale(1, .6); const l = g.createRadialGradient(0, 0, 0, 0, 0, 30); l.addColorStop(0, 'rgba(214,92,76,.42)'); l.addColorStop(1, 'rgba(214,92,76,0)'); g.fillStyle = l; g.fillRect(-30, -30, 60, 60); g.restore(); }
    // 目
    const open = ara ? 1.16 : miru ? .74 : .96, dx = miru ? 5 : 0, dy = miru ? 9 : 0;
    for (const k of [-1, 1]) {
      g.save(); g.translate(k * 42, 14);
      const lid = () => { g.beginPath(); g.moveTo(-25, 5); g.bezierCurveTo(-16, -23 * open, 14, -24 * open, 25, 0); g.bezierCurveTo(16, 18, -12, 20, -25, 5); g.closePath(); };
      lid(); g.fillStyle = 'rgb(246,238,226)'; g.fill(); g.save(); lid(); g.clip();
      g.fillStyle = 'rgb(84,104,84)'; g.beginPath(); g.ellipse(dx, dy - 1, 14.5, 17, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(132,152,108)'; g.beginPath(); g.ellipse(dx, dy + 5, 10, 9, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(28,24,24)'; g.beginPath(); g.ellipse(dx, dy - 1, 7, 8.5, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(60,30,24,.28)'; g.fillRect(-30, -30, 60, 16 + 4 * open); g.fillStyle = 'rgb(255,248,232)'; g.beginPath(); g.arc(dx + 5, dy - 7, 4, 0, 7); g.fill(); g.restore();
      g.strokeStyle = 'rgb(58,36,28)'; g.lineCap = 'round'; g.lineWidth = 5; g.beginPath(); g.moveTo(-26, 5); g.bezierCurveTo(-16, -24 * open, 14, -25 * open, 26, 0); g.stroke(); g.lineWidth = 3.4; g.beginPath(); g.moveTo(k * 25, k > 0 ? 0 : 4); g.lineTo(k * 33, k > 0 ? -7 : -4); g.stroke();
      g.strokeStyle = 'rgba(120,66,50,.5)'; g.lineWidth = 2; if (!ara) { g.beginPath(); g.moveTo(-18, -20 * open - 3); g.quadraticCurveTo(0, -30 * open - 1, 20, -17 * open - 3); g.stroke(); }
      // 眉
      const by = ara ? -48 : miru ? -34 : -40; g.strokeStyle = rgba(mix(STRAW_D, [70, 44, 26], .4)); g.lineWidth = 6; g.beginPath(); g.moveTo(k * -20, by + (miru ? 0 : 5)); g.quadraticCurveTo(k * 4, by - 8, k * 27, by + 5); g.stroke(); g.restore();
    }
    // 鼻と口
    g.strokeStyle = 'rgba(150,84,62,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, 54); g.quadraticCurveTo(1, 60, 8, 53); g.stroke();
    if (warau) { curve([[-27, 76], [-12, 82, 12, 82, 27, 74], [22, 100, -18, 104, -27, 76]], [126, 44, 42]); curve([[-22, 79], [-10, 84, 10, 84, 22, 77], [18, 87, -14, 90, -22, 79]], [248, 240, 228]); }
    else if (miru) { g.strokeStyle = 'rgb(152,68,58)'; g.lineWidth = 4.4; g.beginPath(); g.moveTo(-17, 84); g.quadraticCurveTo(4, 92, 21, 80); g.stroke(); }
    else { g.fillStyle = 'rgb(126,44,42)'; g.beginPath(); g.ellipse(0, 86, 10, 12, 0, 0, 7); g.fill(); }
    // 前髪と、付け耳の帯
    curve([[-4, -136], [-88, -140, -116, -70, -106, 34], [-100, 52, -92, 50, -90, 30], [-88, -8, -74, -38, -48, -58], [-54, -44, -56, -36, -54, -26], [-30, -40, -8, -56, 8, -78], [26, -52, 58, -40, 76, -22], [86, 0, 88, 24, 92, 40], [98, 54, 106, 44, 108, 24], [114, -74, 86, -140, -4, -136]], STRAW);
    g.strokeStyle = 'rgba(150,110,58,.6)'; g.lineWidth = 2.6; for (const [a, b, d, e, f, h] of [[-20, -130, -74, -96, -92, -8], [-8, -128, -48, -96, -58, -48], [6, -128, 14, -100, 4, -78], [22, -128, 44, -84, 78, -40], [36, -124, 84, -84, 98, 6]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(d, e, f, h); g.stroke(); }
    g.strokeStyle = 'rgb(240,234,224)'; g.lineWidth = 11; g.beginPath(); g.moveTo(-104, -52); g.bezierCurveTo(-84, -134, 84, -134, 104, -52); g.stroke();
  });
}
// 上半身。盆を胸に抱える
function bust(mood) {
  const c = [122, 74, 66], skin = [222, 176, 144], X = 350, Y = 440, S = 1.12;
  hairBack(X, Y, S);
  curve([[X - 34, Y + 90], [X - 30, Y + 150, X - 40, Y + 186, X - 90, Y + 208], [X - 30, Y + 280, X + 30, Y + 280, X + 90, Y + 208], [X + 40, Y + 186, X + 30, Y + 150, X + 34, Y + 90]], mix(skin, [120, 60, 40], .2));
  curve([[X - 74, Y + 196], [X - 150, Y + 216, X - 212, Y + 244, X - 226, Y + 330], [X - 244, Y + 430, X - 250, Y + 520, X - 250, FH], [X - 80, FH, X + 80, FH, X + 250, FH], [X + 250, Y + 520, X + 244, Y + 430, X + 226, Y + 330], [X + 212, Y + 244, X + 150, Y + 216, X + 74, Y + 196], [X + 40, Y + 252, X - 40, Y + 252, X - 74, Y + 196]], c);
  g.strokeStyle = 'rgb(226,216,200)'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(X - 78, Y + 200); g.bezierCurveTo(X - 40, Y + 258, X + 40, Y + 258, X + 78, Y + 200); g.stroke();
  poly([[X - 116, Y + 300], [X + 116, Y + 300], [X + 150, FH], [X - 150, FH]], [214, 204, 188]); for (const k of [-1, 1]) poly([[X + k * 116, Y + 304], [X + k * 88, Y + 304], [X + k * 104, Y + 218], [X + k * 130, Y + 226]], [214, 204, 188]);
  // 盆と両の腕
  g.fillStyle = 'rgb(112,80,54)'; g.beginPath(); g.ellipse(X, Y + 480, 176, 150, 0, 0, 7); g.fill(); g.strokeStyle = 'rgb(84,58,40)'; g.lineWidth = 13; g.beginPath(); g.ellipse(X, Y + 480, 168, 142, 0, 0, 7); g.stroke(); g.strokeStyle = 'rgba(70,48,32,.4)'; g.lineWidth = 3; for (const y of [420, 470, 520]) { g.beginPath(); g.moveTo(X - 140, Y + y); g.quadraticCurveTo(X, Y + y + 8, X + 140, Y + y); g.stroke(); }
  for (const k of [-1, 1]) { limb([[X + k * 214, Y + 330], [X + k * 262, Y + 500], [X + k * 150, Y + 520]], 66, mix(c, [0, 0, 0], .05)); limb([[X + k * 160, Y + 520], [X + k * 118, Y + 506]], 40, skin); for (const d of [-20, -5, 10, 24]) limb([[X + k * 120, Y + 506 + d], [X + k * 84, Y + 498 + d]], 13, mix(skin, [255, 230, 200], .1)); }
  g.save(); g.globalAlpha = .28; g.filter = 'blur(9px)'; g.fillStyle = 'rgb(70,30,20)'; g.beginPath(); g.ellipse(X, Y + 150, 62, 24, 0, 0, 7); g.fill(); g.restore();
  face(X, Y, S, mood, skin);
  g.save(); g.globalCompositeOperation = 'source-atop'; let l = g.createLinearGradient(80, 0, 640, 0); l.addColorStop(0, 'rgba(30,18,20,.42)'); l.addColorStop(.5, 'rgba(60,34,24,.1)'); l.addColorStop(1, 'rgba(255,176,96,.22)'); g.fillStyle = l; g.fillRect(0, 0, FW, FH); l = g.createLinearGradient(0, 700, 0, FH); l.addColorStop(0, 'rgba(10,8,10,0)'); l.addColorStop(1, 'rgba(10,8,10,.55)'); g.fillStyle = l; g.fillRect(0, 0, FW, FH); g.restore();
}

const FIGURES = {
  // 元マスター。うしろ姿。背負い袋、靴紐に赤い実がひとつ
  master() {
    const c = [40, 42, 49]; legs([27, 28, 33], 44, 740, 54); head(350, 208, 58, [31, 30, 33]);
    shape([[34, 250], [58, 278], [128, 300], [146, 420], [142, 620], [152, 800], [60, 812]], c); limb([[232, 332], [196, 470], [214, 610]], 48, c); limb([[468, 332], [506, 470], [486, 610]], 48, c);
    shape([[52, 306], [98, 326], [108, 470], [92, 566], [30, 578]], [66, 58, 50]); shape([[56, 306], [92, 320], [96, 368], [40, 392]], [80, 70, 59]); limb([[268, 296], [440, 296]], 34, [87, 77, 66]);
    g.fillStyle = 'rgb(190,34,30)'; g.beginPath(); g.arc(298, 946, 7, 0, 7); g.fill(); shade(1);
  },
  // 城壁の家の老人。鍵の輪と長い外套、少し前かがみ
  roujin() {
    const c = [44, 47, 56]; legs([26, 28, 34], 36, 800, 40); shape([[30, 296], [98, 330], [116, 470], [126, 700], [140, 890], [50, 900]], c, 350, 26); head(392, 262, 50, [122, 122, 124]); shape([[14, 288], [32, 300], [22, 356], [4, 382]], [136, 136, 138], 400);
    limb([[468, 372], [520, 500], [474, 590]], 42, c); limb([[478, 540], [492, 960]], 13, [23, 22, 25]); limb([[282, 374], [240, 500], [262, 610]], 42, c); g.strokeStyle = 'rgb(140,120,88)'; g.lineWidth = 6; g.beginPath(); g.arc(262, 654, 27, 0, 7); g.stroke(); limb([[250, 678], [242, 728]], 7, [140, 120, 88]); limb([[270, 680], [276, 734]], 7, [140, 120, 88]); shade(1);
  },
  // ゴルム。毛皮の肩、片目の布、腰の斧
  gorm() {
    const c = [49, 45, 45]; legs([28, 27, 30], 66, 720, 66); shape([[44, 250], [150, 290], [180, 400], [150, 600], [168, 780], [60, 796]], c); head(350, 200, 64, [76, 66, 60]); shape([[30, 206], [56, 214], [50, 290], [14, 326]], [34, 30, 30]); limb([[296, 176], [404, 196]], 15, [22, 21, 24]);
    limb([[196, 350], [130, 480], [186, 610]], 62, c); limb([[504, 350], [572, 480], [512, 610]], 62, c); g.strokeStyle = 'rgb(84,76,71)'; g.lineWidth = 5; for (let i = 0; i < 210; i++) { const u = rnd() * 2 - 1, x = 350 + u * 176, y = 274 + Math.abs(u) * 58 + range(-10, 62); g.beginPath(); g.moveTo(x, y); g.lineTo(x + u * 18 + range(-6, 6), y + range(18, 40)); g.stroke(); }
    limb([[214, 640], [486, 640]], 23, [27, 23, 22]); limb([[462, 612], [492, 806]], 13, [72, 57, 45]); poly([[456, 626], [528, 606], [534, 676], [466, 662]], [104, 108, 114]); shade(-1, [200, 210, 224], .22);
  },
  // 頭巾の旅人。つばの硬い茶色の頭巾、裾の濡れた長い外套
  zukin() {
    const c = [58, 53, 52]; legs([27, 27, 31], 30, 850, 36); shape([[30, 306], [92, 338], [112, 480], [120, 700], [146, 912], [54, 924]], c); limb([[268, 384], [246, 520], [300, 616]], 42, [52, 47, 47]); limb([[432, 384], [454, 520], [400, 616]], 42, [52, 47, 47]);
    shape([[16, 158], [62, 184], [78, 256], [92, 340], [40, 362]], [92, 67, 49]); g.fillStyle = 'rgb(13,12,14)'; g.beginPath(); g.ellipse(350, 270, 43, 53, 0, 0, 7); g.fill(); limb([[278, 232], [350, 196], [422, 232]], 17, [112, 83, 60]); g.save(); g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, 810, 0, 930); l.addColorStop(0, 'rgba(18,24,34,0)'); l.addColorStop(1, 'rgba(18,24,34,.85)'); g.fillStyle = l; g.fillRect(0, 800, FW, 200); g.restore(); shade(1, [190, 204, 224], .2);
  },
  // ゲルダ。石橋の宿の女主人。前掛けと鍋
  gerda() {
    const c = [70, 57, 58]; shape([[36, 270], [106, 300], [120, 400], [100, 520], [150, 720], [186, 950], [70, 964]], c); shape([[44, 520], [78, 532], [104, 720], [114, 890], [40, 902]], [134, 126, 114]); head(350, 216, 55, [96, 78, 68]); shape([[18, 146], [56, 172], [62, 226], [48, 256], [36, 214], [8, 190]], [124, 108, 92]);
    limb([[252, 352], [212, 470], [290, 548]], 46, c); limb([[448, 352], [488, 470], [410, 548]], 46, c); shape([[70, 520], [84, 532], [78, 612], [34, 634]], [25, 25, 29]); limb([[262, 530], [438, 530]], 13, [43, 43, 49]); for (let i = 0; i < 12; i++) glow(350 + Math.sin(i) * 16, 500 - i * 15, 24 + i * 2, [226, 220, 212], .055); shade(1);
  },
  // 白い衣の者（白塔）。袖に手を入れ、札を下げる
  shiroi_koromo() {
    const c = [186, 189, 193]; shape([[34, 280], [92, 316], [108, 460], [118, 700], [150, 940], [60, 966]], c); limb([[270, 372], [244, 500], [330, 566]], 58, [172, 176, 181]); limb([[430, 372], [456, 500], [370, 566]], 58, [172, 176, 181]); shape([[14, 146], [58, 176], [74, 254], [82, 330], [38, 350]], [204, 206, 208]); g.fillStyle = 'rgb(40,44,53)'; g.beginPath(); g.ellipse(350, 258, 38, 50, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(110,116,128,.55)'; g.lineWidth = 3; for (const x of [286, 326, 376, 418]) { g.beginPath(); g.moveTo(x, 626); g.quadraticCurveTo(x + (x - 350) * .1, 780, 350 + (x - 350) * 1.42, 946); g.stroke(); } limb([[316, 350], [350, 442], [384, 350]], 4, [104, 92, 70]); poly([[330, 436], [370, 436], [370, 492], [330, 492]], [122, 102, 74]); shade(-1, [80, 96, 124], .42);
  },
  // ピッペ。白い兎の付け耳、前掛け、網の靴下、盆。この人だけ顔がある
  pippe() {
    const c = [104, 66, 60], skin = [206, 160, 130]; for (const s of [-1, 1]) { limb([[350 + s * 28, 740], [350 + s * 32, 942]], 34, [150, 112, 92]); g.save(); g.beginPath(); g.rect(350 + s * 30 - 22, 730, 44, 206); g.clip(); g.strokeStyle = 'rgba(25,18,18,.75)'; g.lineWidth = 2; for (let y = 700; y < 960; y += 15) { g.beginPath(); g.moveTo(350 + s * 30 - 24, y); g.lineTo(350 + s * 30 + 24, y + 34); g.moveTo(350 + s * 30 + 24, y); g.lineTo(350 + s * 30 - 24, y + 34); g.stroke(); } g.restore(); g.fillStyle = 'rgb(30,22,21)'; g.beginPath(); g.ellipse(350 + s * 36, 958, 32, 17, 0, 0, 7); g.fill(); }
    hairBack(350, 236, .5); limb([[350, 280], [350, 318]], 30, mix(skin, [0, 0, 0], .18));
    shape([[28, 300], [74, 316], [84, 400], [60, 500], [116, 640], [142, 766], [50, 780]], c); shape([[28, 494], [50, 502], [76, 640], [84, 734], [30, 744]], [206, 196, 180]);
    face(350, 236, .5, 'warau', skin);
    limb([[284, 350], [234, 446], [270, 540]], 32, c); limb([[416, 350], [500, 420], [520, 338]], 32, c); head(520, 330, 17, skin); g.fillStyle = 'rgb(92,68,48)'; g.beginPath(); g.ellipse(522, 312, 88, 14, 0, 0, 7); g.fill(); poly([[482, 306], [482, 246], [524, 246], [524, 306]], [132, 104, 74]); g.fillStyle = 'rgb(226,216,196)'; g.beginPath(); g.ellipse(503, 246, 25, 10, 0, 0, 7); g.fill(); poly([[546, 306], [546, 262], [580, 262], [580, 306]], [112, 88, 64]); shade(1, [255, 176, 100], .2);
  },
  // ピッペの上半身。台詞の場面で使う。表情は三つ
  pippe_warau() { bust('warau'); },   // 迎えの笑顔
  pippe_miru() { bust('miru'); },     // 足もとの赤い実に気づく
  pippe_ara() { bust('ara'); },       // 目を丸くする
  // ---------- 村人。顔は描かない
  // 籠の女。市の帰り
  mura_onna() {
    const c = [78, 72, 82]; shape([[34, 278], [96, 306], [108, 410], [92, 520], [136, 720], [166, 940], [66, 956]], c); shape([[34, 510], [60, 520], [86, 720], [92, 850], [34, 860]], [116, 112, 108]); head(350, 226, 50, [112, 92, 80]); shape([[20, 160], [54, 180], [62, 240], [58, 300], [34, 330], [40, 250], [30, 206], [8, 200]], [124, 88, 74]);
    limb([[258, 356], [226, 470], [250, 580]], 40, c); limb([[442, 356], [486, 460], [452, 540]], 40, c); basket(430, 560, 150, 86); for (const [x, y] of [[384, 548], [420, 538], [458, 542], [490, 552]]) { g.fillStyle = 'rgb(122,64,58)'; g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill(); } shade(1);
  },
  // 子ども。大きすぎる上着、手に木の実の枝
  mura_kodomo() {
    const c = [74, 80, 78]; legs([40, 38, 40], 26, 840, 32); shape([[26, 566], [78, 590], [92, 700], [104, 850], [40, 866]], c); limb([[278, 624], [246, 720], [262, 790]], 36, c); limb([[422, 624], [470, 690], [476, 620]], 36, c); head(350, 512, 50, [124, 102, 88]); shape([[16, 446], [52, 464], [58, 512], [44, 506], [10, 486]], [70, 54, 44]);
    limb([[476, 640], [500, 500]], 5, [52, 42, 38]); g.fillStyle = 'rgb(178,34,30)'; for (const [x, y] of [[492, 510], [510, 528], [484, 546], [506, 562]]) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } shade(1);
  },
  // 粉屋。前掛けと麦袋
  mura_konaya() {
    const c = [70, 72, 80]; legs([36, 37, 43], 56, 740, 60); shape([[40, 254], [130, 292], [152, 410], [146, 600], [140, 790], [54, 802]], c); shape([[46, 400], [92, 420], [106, 600], [104, 800], [40, 812]], [164, 158, 146]); head(350, 206, 58, [118, 98, 86]); shape([[20, 140], [62, 152], [66, 186], [30, 192]], [168, 162, 150]);
    shape([[30, 262], [74, 284], [92, 360], [84, 440], [40, 458]], [146, 126, 94], 508); limb([[470, 280], [548, 280]], 8, [96, 80, 58]); limb([[442, 326], [566, 420], [486, 462]], 50, c); limb([[232, 336], [186, 470], [226, 610]], 50, c); shade(-1, [200, 210, 224], .22);
  },
  // 羊飼い。つば広の帽子、曲がった杖、毛皮の外套
  mura_hitsujikai() {
    const c = [86, 80, 72]; legs([38, 35, 34], 40, 830, 46); shape([[34, 276], [104, 312], [128, 460], [140, 700], [150, 840], [60, 856]], c); g.strokeStyle = 'rgba(150,142,128,.5)'; g.lineWidth = 4; for (let k = 0; k < 170; k++) { const y = range(320, 830), u = range(-1, 1) * (96 + (y - 320) * .07); g.beginPath(); g.moveTo(350 + u, y); g.quadraticCurveTo(350 + u + 8, y + 10, 350 + u - 2, y + 20); g.stroke(); }
    head(350, 226, 50, [106, 86, 74]); shape([[34, 134], [48, 150], [54, 196], [20, 202]], [48, 42, 40]); g.fillStyle = 'rgb(48,42,40)'; g.beginPath(); g.ellipse(350, 200, 104, 17, 0, 0, 7); g.fill(); limb([[446, 370], [520, 460], [534, 400]], 44, c); g.strokeStyle = 'rgb(74,58,44)'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(544, 964); g.lineTo(534, 250); g.arc(502, 246, 32, 0, Math.PI, true); g.stroke(); shade(-1, [200, 210, 224], .22);
  },
  // 糸を紡ぐ老婆。背が丸い
  mura_rouba() {
    const c = [66, 62, 74]; shape([[30, 420], [104, 450], [124, 560], [130, 740], [170, 944], [70, 960]], c, 350, 34); head(408, 372, 46, [122, 106, 96]); shape([[18, 312], [52, 330], [58, 380], [48, 430], [30, 440], [34, 376], [8, 352]], [140, 136, 134], 404);
    limb([[462, 510], [520, 600], [470, 640]], 38, c); limb([[300, 510], [276, 620], [360, 660]], 38, c); shape([[36, 440], [88, 470], [98, 580], [44, 620]], [104, 98, 106], 366); limb([[474, 640], [506, 400]], 10, [84, 66, 50]); shape([[12, 366], [34, 390], [36, 440], [14, 470]], [196, 190, 178], 508); g.strokeStyle = 'rgba(206,200,188,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(500, 460); g.quadraticCurveTo(430, 580, 372, 740); g.stroke(); shape([[8, 730], [20, 752], [8, 790]], [84, 66, 50], 372); shade(1);
  },
  // 礼拝所の堂守。灯の皿を捧げ持つ
  mura_doumori() {
    const c = [92, 90, 92]; shape([[34, 276], [88, 308], [102, 440], [110, 700], [134, 930], [56, 950]], c); limb([[262, 356], [236, 470], [326, 498]], 46, mix(c, [0, 0, 0], .12)); limb([[438, 356], [464, 470], [374, 498]], 46, mix(c, [0, 0, 0], .12)); head(350, 226, 51, [116, 98, 88]); shape([[34, 176], [52, 206], [50, 250], [40, 226], [30, 196]], [150, 146, 142]); limb([[300, 640], [400, 640]], 10, [64, 54, 46]); limb([[378, 646], [384, 780]], 8, [64, 54, 46]);
    shade(1); poly([[310, 486], [390, 486], [374, 508], [326, 508]], [128, 108, 78]); g.save(); g.globalCompositeOperation = 'source-atop'; glow(350, 460, 210, [255, 170, 90], .42); g.restore(); lamp(350, 470, 1.6);
  },
  // 行商人。背より高い荷
  mura_gyoushou() {
    const c = [84, 70, 60]; shape([[60, 130], [112, 146], [120, 300], [116, 560], [70, 576]], [66, 56, 50], 330); for (const y of [214, 330, 450]) limb([[216, y], [440, y + 4]], 7, [104, 88, 66]); legs([36, 33, 34], 46, 740, 52); shape([[36, 292], [96, 322], [114, 440], [110, 620], [128, 786], [56, 800]], c, 364); head(368, 252, 51, [114, 92, 78]); shape([[22, 190], [58, 206], [60, 232], [20, 238]], [122, 58, 50], 368);
    limb([[448, 372], [520, 440], [560, 372]], 42, c); limb([[290, 372], [252, 490], [296, 590]], 42, c); for (const [x, l] of [[540, 66], [560, 84], [582, 58]]) { limb([[x, 366], [x, 366 + l]], 2.5, [150, 140, 120]); g.fillStyle = 'rgb(150,128,84)'; g.beginPath(); g.arc(x, 372 + l, 9, 0, 7); g.fill(); } shade(1);
  },
  // 川舟の船頭。竿と丸い帽子
  mura_sendou() {
    const c = [56, 68, 80]; legs([34, 38, 46], 54, 730, 56); shape([[38, 262], [122, 298], [140, 420], [122, 600], [134, 780], [54, 792]], c); head(350, 210, 55, [108, 88, 76]); shape([[24, 146], [58, 162], [60, 192], [22, 196]], [38, 44, 54]); shape([[30, 262], [70, 276], [64, 312], [20, 322]], [126, 66, 56]);
    limb([[546, 40], [566, 972]], 13, [92, 74, 56]); limb([[456, 340], [520, 420], [552, 372]], 48, c); limb([[244, 340], [204, 470], [240, 600]], 48, c); limb([[262, 640], [438, 640]], 14, [92, 78, 58]); shade(-1, [200, 210, 224], .24);
  },
};

function drawFigure(canvas, name) { seed = 312; canvas.width = FW; canvas.height = FH; g = canvas.getContext('2d'); FIGURES[name](); }
