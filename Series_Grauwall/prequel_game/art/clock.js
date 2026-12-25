// 右上に出す刻み蝋燭。八つの線で一日（移動 4、食事 1、会話 1）。透明の PNG、240×400
// used は使った線の数（0〜8）。lit=false は火の消えた蝋燭（尋問部屋など、刻の分からない所）
function drawClock(canvas, used, lit = true) {
  seed = 88 + used; canvas.width = 240; canvas.height = 400; g = canvas.getContext('2d');
  const x = 120, base = 330, step = 29, w = 40, top = base - 14 - (8 - used) * step;
  // 灯の皿
  g.fillStyle = 'rgb(58,46,36)'; g.beginPath(); g.ellipse(x, base + 12, 82, 17, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(104,82,56)'; g.beginPath(); g.ellipse(x, base + 6, 82, 16, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(66,52,38)'; g.beginPath(); g.ellipse(x, base + 6, 66, 11, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgb(104,82,56)'; g.lineWidth = 8; g.beginPath(); g.arc(x + 92, base + 6, 16, -2, 2.4); g.stroke();
  // 垂れた蝋は、燃えた分だけ皿にたまる
  g.fillStyle = 'rgb(206,192,160)'; g.beginPath(); g.ellipse(x, base + 4, 24 + used * 3.6, 6 + used * .5, 0, 0, 7); g.fill();
  const l = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); l.addColorStop(0, 'rgb(158,142,114)'); l.addColorStop(.45, 'rgb(236,224,196)'); l.addColorStop(1, 'rgb(186,168,134)');
  g.fillStyle = l; g.beginPath(); g.moveTo(x - w / 2, base + 4); g.lineTo(x - w / 2, top + 5); g.quadraticCurveTo(x - 6, top - 5, x + w / 2, top + 3); g.lineTo(x + w / 2, base + 4); g.closePath(); g.fill();
  // 残りの線。まんなか（昼）だけ赤く長い
  for (let k = used + 1; k <= 8; k++) { const y = base - 14 - (8 - k) * step, noon = k === 4; if (k === 8) break; g.strokeStyle = noon ? 'rgb(150,44,36)' : 'rgba(70,46,32,.85)'; g.lineWidth = noon ? 5 : 3; g.beginPath(); g.moveTo(x - w / 2 - (noon ? 5 : 0), y); g.quadraticCurveTo(x, y + 5, x + w / 2 + (noon ? 5 : 0), y); g.stroke(); }
  if (used > 0 && used < 8) { g.strokeStyle = 'rgb(226,212,182)'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + w / 2 - 3, top + 6); g.lineTo(x + w / 2 - 1, Math.min(base, top + 34)); g.stroke(); }
  g.strokeStyle = 'rgb(34,26,24)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + 2, top - 8, x + 1, top - 13); g.stroke();
  if (lit && used < 8) {
    g.save(); g.globalCompositeOperation = 'lighter'; glow(x, top - 32, 108, [230, 130, 50], .5); g.restore();
    const flame = (h, ww, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + 2, top - 8 - h); g.bezierCurveTo(x + ww * .5, top - 8 - h * .55, x + ww, top - 14, x, top - 6); g.bezierCurveTo(x - ww, top - 14, x - ww * .45, top - 8 - h * .5, x + 2, top - 8 - h); g.fill(); };
    flame(50, 17, 'rgb(250,160,64)'); flame(34, 10, 'rgb(255,232,176)');
  } else { g.strokeStyle = 'rgba(196,198,206,.4)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 1, top - 18); g.bezierCurveTo(x - 20, top - 44, x + 24, top - 62, x + 2, top - 94); g.stroke(); }
}
