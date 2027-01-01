// 渲染：俯视冰道、大本营、冰壶、扫冰刷痕、计分牌与提示
import { VIEW, SHEET, HOUSE, HACK, HOG_LINE_X, BACK_LINE_X, STONE_RADIUS, TEAMS, TOTAL_ENDS, weightLabel } from "./config.js";

const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';

export function drawGame(ctx, state) {
  drawBackdrop(ctx);
  drawSheet(ctx, state);
  drawTrails(ctx, state);
  if (state.phase === "aim" && state.aim) drawAim(ctx, state);
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, state);
  drawBrush(ctx, state);
  drawScoreboard(ctx, state);
  drawHud(ctx, state);
  if (state.phase === "title") drawTitle(ctx, state);
  if (state.phase === "endSummary" || state.phase === "matchEnd") drawSummary(ctx, state);
}

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, "#0d2138"); g.addColorStop(1, "#071526");
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.font = `700 26px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText("🧊 冰壶大作战 · 武夷冰场", 40, 44);
  ctx.font = `15px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.fillText("鼠标瞄准 · 按住蓄力松手投壶 · Q/E 选旋转 · 滑行时按住空格或快速晃鼠标扫冰", 40, 70);
}

function drawSheet(ctx, state) {
  const { x, y, width, height } = SHEET;
  const ice = ctx.createLinearGradient(x, y, x, y + height);
  ice.addColorStop(0, "#eaf6ff"); ice.addColorStop(0.5, "#d7ecfb"); ice.addColorStop(1, "#c4e2f6");
  ctx.fillStyle = ice;
  roundRect(ctx, x, y, width, height, 18); ctx.fill();
  // 冰面纹理：细横纹 + 随机冰点（固定种子感，用伪随机表）
  ctx.strokeStyle = "rgba(120,170,210,.18)"; ctx.lineWidth = 1;
  for (let i = 1; i < 14; i++) { ctx.beginPath(); ctx.moveTo(x + 8, y + (height / 14) * i); ctx.lineTo(x + width - 8, y + (height / 14) * i); ctx.stroke(); }
  ctx.fillStyle = "rgba(255,255,255,.5)";
  for (let i = 0; i < 260; i++) {
    const px = x + ((i * 173) % width), py = y + ((i * 291) % height);
    ctx.fillRect(px, py, 2, 2);
  }
  // 边线与中心线
  ctx.strokeStyle = "rgba(30,90,150,.55)"; ctx.lineWidth = 3;
  roundRect(ctx, x, y, width, height, 18); ctx.stroke();
  ctx.strokeStyle = "rgba(30,90,150,.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, HOUSE.y); ctx.lineTo(x + width, HOUSE.y); ctx.stroke();
  // 前掷线（hog line）与底线
  ctx.strokeStyle = "#2e7d32"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(HOG_LINE_X, y); ctx.lineTo(HOG_LINE_X, y + height); ctx.stroke();
  ctx.strokeStyle = "#b71c1c";
  ctx.beginPath(); ctx.moveTo(BACK_LINE_X, y); ctx.lineTo(BACK_LINE_X, y + height); ctx.stroke();
  ctx.fillStyle = "rgba(20,60,100,.75)"; ctx.font = `14px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("前掷线", HOG_LINE_X, y + height - 10);
  ctx.fillText("底线", BACK_LINE_X - 4, y + 22);
  // 踏板（hack）
  ctx.fillStyle = "#37474f";
  roundRect(ctx, HACK.x - 26, HACK.y - 7, 52, 14, 6); ctx.fill();
  drawHouse(ctx);
  // 剩余壶数小图标（冰道下方）
  drawStoneDots(ctx, state);
}

function drawHouse(ctx) {
  const colors = ["#1565c0", "#ffffff", "#c62828", "#ffffff"];
  HOUSE.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = colors[i]; ctx.fill();
    ctx.strokeStyle = "rgba(20,60,100,.35)"; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#263238"; ctx.fill();
  ctx.strokeStyle = "rgba(20,60,100,.4)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.y); ctx.lineTo(HOUSE.x, SHEET.y + SHEET.height); ctx.stroke();
}

function drawStoneDots(ctx, state) {
  TEAMS.forEach((team, t) => {
    const left = state.stonesLeft[t];
    ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.font = `15px ${FONT}`; ctx.textAlign = "left";
    ctx.fillText(`${team.name}剩壶`, 40, 648 + t * 34);
    for (let i = 0; i < 8; i++) {
      ctx.beginPath(); ctx.arc(150 + i * 34, 642 + t * 34, 11, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? team.color : "rgba(255,255,255,.18)"; ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.stroke();
    }
  });
}

function drawTrails(ctx, state) {
  for (const s of state.stones) {
    if (s.trail.length < 2) continue;
    ctx.strokeStyle = "rgba(90,150,200,.35)"; ctx.lineWidth = 10; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  // 扫冰刷痕：亮白色宽痕
  for (const b of state.brushMarks) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, b.life) * 0.55})`;
    ctx.lineWidth = 26; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
  }
}

function drawAim(ctx, state) {
  const { angle, power, spin, charging, path } = state.aim;
  ctx.fillStyle = "rgba(20,60,100,.8)"; ctx.font = `16px ${FONT}`; ctx.textAlign = "left";
  ctx.fillText(`旋转：${spin < 0 ? "↺ 左旋（向左弯）" : spin > 0 ? "↻ 右旋（向右弯）" : "直行"}`, 470, 648);
  if (path && path.length) {
    ctx.fillStyle = "rgba(21,101,192,.75)";
    for (const p of path) { ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill(); }
  }
  // 瞄准线
  ctx.strokeStyle = "rgba(21,101,192,.8)"; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(HACK.x, HACK.y);
  ctx.lineTo(HACK.x + Math.cos(angle) * 240, HACK.y + Math.sin(angle) * 240); ctx.stroke();
  ctx.setLineDash([]);
  // 蓄力条
  const ratio = Math.min(1, Math.max(0, (power - 190) / 270));
  ctx.fillStyle = "rgba(255,255,255,.25)"; roundRect(ctx, 470, 662, 420, 22, 10); ctx.fill();
  const grad = ctx.createLinearGradient(470, 0, 890, 0);
  grad.addColorStop(0, "#66bb6a"); grad.addColorStop(0.6, "#ffb300"); grad.addColorStop(1, "#e53935");
  ctx.fillStyle = grad; roundRect(ctx, 470, 662, 420 * ratio, 22, 10); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `700 17px ${FONT}`;
  ctx.fillText(charging ? `力量 ${Math.round(power)} · ${weightLabel(power)}` : "按住鼠标蓄力，松手投壶", 470, 702);
}

export function drawStone(ctx, s, state) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.beginPath(); ctx.ellipse(3, 5, STONE_RADIUS, STONE_RADIUS * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(20,50,80,.28)"; ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, STONE_RADIUS + 2);
  body.addColorStop(0, "#fafafa"); body.addColorStop(0.65, "#cfd8dc"); body.addColorStop(1, "#78909c");
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = "rgba(38,50,56,.6)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -3.5, 22, 7, 3.5); ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -11, -3.5, 22, 3, 1.5); ctx.fill();
  ctx.restore();
  if (state && state.counting && state.counting.includes(s)) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_RADIUS + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,193,7,.95)"; ctx.lineWidth = 3; ctx.stroke();
  }
}

function drawBrush(ctx, state) {
  if (!state.sweeping || !state.activeStone || state.activeStone.out) return;
  const s = state.activeStone;
  const wiggle = Math.sin(state.time * 40) * 14;
  ctx.save();
  ctx.translate(s.x + 34, s.y + wiggle);
  ctx.rotate(0.5);
  ctx.fillStyle = "#8d6e63"; roundRect(ctx, -4, -52, 8, 52, 4); ctx.fill();
  ctx.fillStyle = "#ffca28"; roundRect(ctx, -20, 0, 40, 16, 5); ctx.fill();
  ctx.fillStyle = "#fff8e1";
  for (let i = 0; i < 6; i++) ctx.fillRect(-18 + i * 7, 16, 4, 9);
  ctx.restore();
  ctx.fillStyle = "#fff"; ctx.font = `700 20px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("扫冰中！摩擦减小，壶滑得更远更直", VIEW.width / 2, 648);
}

function drawScoreboard(ctx, state) {
  const x = 930, y = 14;
  ctx.fillStyle = "rgba(6,24,42,.82)"; roundRect(ctx, x, y, 322, 66, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.stroke();
  ctx.font = `700 16px ${FONT}`; ctx.textAlign = "left"; ctx.fillStyle = "#fff";
  ctx.fillText(`第 ${Math.min(state.end, TOTAL_ENDS)} / ${TOTAL_ENDS} 局`, x + 14, y + 24);
  ctx.fillText(`后手 🔨 ${TEAMS[state.hammer].name}`, x + 150, y + 24);
  TEAMS.forEach((team, t) => {
    ctx.fillStyle = team.color;
    ctx.beginPath(); ctx.arc(x + 22, y + 46 + t * 0, 8, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = "#fff"; ctx.font = `700 19px ${FONT}`;
  const endsText = state.endScores.map((e) => (e.team === -1 ? "0" : String(e.points))).join(" · ");
  ctx.fillText(`黄 ${state.totalScore[0]}  :  ${state.totalScore[1]} 红`, x + 40, y + 53);
  ctx.font = `13px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.65)";
  ctx.fillText(endsText ? `各局得分 ${endsText}` : "各局得分 —", x + 190, y + 53);
}

function drawHud(ctx, state) {
  if (state.message) {
    ctx.fillStyle = "rgba(6,24,42,.78)";
    const w = Math.min(760, 40 + state.message.length * 19);
    roundRect(ctx, (VIEW.width - w) / 2, 622 - 34, w, 34, 17); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `600 18px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(state.message, VIEW.width / 2, 622 - 11);
  }
  ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.font = `14px ${FONT}`; ctx.textAlign = "right";
  ctx.fillText(state.mode === "ai" ? `模式：人机对战（${state.difficultyName}）· T 切换双人 · M 静音 · R 重开` : "模式：双人对战 · T 切换人机 · M 静音 · R 重开", VIEW.width - 40, 702);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(4,18,34,.72)"; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = "center"; ctx.fillStyle = "#fff";
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText("🧊 冰壶大作战", VIEW.width / 2, 240);
  ctx.font = `22px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.88)";
  const lines = [
    "4 局比赛 · 每局每队 8 壶 · 离营心最近的队得分",
    "鼠标瞄准，按住蓄力松手投壶；Q / E 选左旋右旋，弧线绕开守卫",
    "壶滑行时按住空格扫冰：滑得更远、弯得更少",
    "后手（🔨）最后一壶占便宜，空局或得分方下一局交出后手",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 310 + i * 40));
  ctx.font = `700 26px ${FONT}`; ctx.fillStyle = "#ffd54f";
  ctx.fillText("点击任意处开始 · 你执黄队，先手开局", VIEW.width / 2, 540);
}

function drawSummary(ctx, state) {
  ctx.fillStyle = "rgba(4,18,34,.66)"; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = "center"; ctx.fillStyle = "#fff";
  ctx.font = `800 46px ${FONT}`;
  ctx.fillText(state.summaryTitle, VIEW.width / 2, 280);
  ctx.font = `24px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.9)";
  state.summaryLines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 340 + i * 42));
  ctx.font = `700 24px ${FONT}`; ctx.fillStyle = "#ffd54f";
  ctx.fillText(state.phase === "matchEnd" ? "点击或按 R 再来一局" : "点击继续下一局", VIEW.width / 2, 560);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
