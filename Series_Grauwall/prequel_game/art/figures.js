// 顔のない人物の影絵。背景に重ねて使う（透明の PNG、700×1000、足もとは y=980）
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
  // ピッペ。白い兎の付け耳、前掛け、網の靴下、盆
  pippe() {
    const c = [82, 60, 56], skin = [116, 92, 80]; for (const s of [-1, 1]) { limb([[350 + s * 28, 740], [350 + s * 32, 942]], 34, skin); g.save(); g.beginPath(); g.rect(350 + s * 30 - 22, 730, 44, 206); g.clip(); g.strokeStyle = 'rgba(25,18,18,.75)'; g.lineWidth = 2; for (let y = 700; y < 960; y += 15) { g.beginPath(); g.moveTo(350 + s * 30 - 24, y); g.lineTo(350 + s * 30 + 24, y + 34); g.moveTo(350 + s * 30 + 24, y); g.lineTo(350 + s * 30 - 24, y + 34); g.stroke(); } g.restore(); g.fillStyle = 'rgb(30,22,21)'; g.beginPath(); g.ellipse(350 + s * 36, 958, 32, 17, 0, 0, 7); g.fill(); }
    for (const s of [-1, 1]) { g.save(); g.translate(350 + s * 25, 192); g.rotate(s * .17 + (s > 0 ? .14 : 0)); g.fillStyle = 'rgb(224,218,208)'; g.beginPath(); g.ellipse(0, -74, 18, 82, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(190,150,142)'; g.beginPath(); g.ellipse(0, -66, 8, 58, 0, 0, 7); g.fill(); g.restore(); }
    head(350, 236, 51, skin); shape([[20, 172], [52, 186], [62, 250], [54, 310], [40, 262], [34, 212], [6, 206]], [158, 128, 82]); shape([[28, 292], [74, 312], [84, 400], [60, 500], [116, 640], [142, 766], [50, 780]], c); shape([[28, 494], [50, 502], [76, 640], [84, 734], [30, 744]], [192, 182, 166]);
    limb([[284, 344], [234, 446], [270, 540]], 32, c); limb([[416, 344], [500, 420], [520, 330]], 32, c); g.fillStyle = 'rgb(92,68,48)'; g.beginPath(); g.ellipse(522, 312, 88, 14, 0, 0, 7); g.fill(); poly([[482, 306], [482, 246], [524, 246], [524, 306]], [132, 104, 74]); g.fillStyle = 'rgb(226,216,196)'; g.beginPath(); g.ellipse(503, 246, 25, 10, 0, 0, 7); g.fill(); poly([[546, 306], [546, 262], [580, 262], [580, 306]], [112, 88, 64]); shade(1, [255, 176, 100], .34);
  },
};

function drawFigure(canvas, name) { seed = 312; canvas.width = FW; canvas.height = FH; g = canvas.getContext('2d'); FIGURES[name](); }
