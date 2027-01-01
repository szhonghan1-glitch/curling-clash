// 主流程：回合轮换、后手规则、瞄准蓄力、扫冰、AI 回合、结算
import { VIEW, HACK, TEAMS, STONES_PER_END, TOTAL_ENDS } from "./config.js";
import { makeStone, stepPhysics, anyMoving, predictPath, speedOf } from "./physics.js";
import { scoreEnd, shotComment } from "./scoring.js";
import { planAiShot } from "./ai.js";
import { drawGame } from "./render.js";
import { playHit, playRelease, setSlideLevel, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW.width; canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const state = {
  phase: "title", // title | aim | sliding | aiWait | endSummary | matchEnd
  mode: "ai", difficulty: 1, difficultyName: "普通",
  end: 1, hammer: 1, turn: 0, // 红队先拿后手，黄队先投
  stones: [], stonesLeft: [STONES_PER_END, STONES_PER_END],
  totalScore: [0, 0], endScores: [],
  aim: null, activeStone: null, sweeping: false, brushMarks: [],
  message: "", counting: [], time: 0, aiTimer: 0, summaryTitle: "", summaryLines: [],
  mouse: { x: 900, y: 352, down: false, lastX: 0, speed: 0 },
  beforeShot: { team: -1, points: 0 },
};

function resetMatch() {
  state.end = 1; state.hammer = 1; state.totalScore = [0, 0]; state.endScores = [];
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = [STONES_PER_END, STONES_PER_END];
  state.turn = 1 - state.hammer; // 无后手方先投
  state.counting = []; state.brushMarks = [];
  beginTurn();
  state.message = `第 ${state.end} 局开始，${TEAMS[state.hammer].name}握后手 🔨，${TEAMS[state.turn].name}先投。`;
}

function isHumanTurn() { return state.mode === "2p" || state.turn === 0; }

function beginTurn() {
  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) return finishEnd();
  state.beforeShot = scoreEnd(state.stones);
  state.counting = state.beforeShot.counting;
  if (isHumanTurn()) {
    state.phase = "aim";
    state.aim = { angle: 0, power: 300, spin: 1, charging: false, chargeDir: 1, path: [] };
    state.message = `${TEAMS[state.turn].name}投壶：瞄准后按住鼠标蓄力。`;
  } else {
    state.phase = "aiWait"; state.aiTimer = 0.9;
    state.message = "AI 正在思考这一壶……";
  }
}

function throwStone(angle, power, spin) {
  const stone = makeStone(state.turn, HACK.x, HACK.y);
  stone.vx = Math.cos(angle) * power;
  stone.vy = Math.sin(angle) * power;
  stone.spin = spin; stone.moving = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.stonesLeft[state.turn]--;
  state.phase = "sliding";
  playRelease();
}

function finishShot() {
  setSlideLevel(0);
  const after = scoreEnd(state.stones);
  state.counting = after.counting;
  state.message = shotComment(state.beforeShot, after, TEAMS[state.turn].name);
  state.turn = 1 - state.turn;
  // 某队壶投完则另一队连投（正常轮换下不会发生，兜底）
  if (state.stonesLeft[state.turn] === 0 && state.stonesLeft[1 - state.turn] > 0) state.turn = 1 - state.turn;
  setTimeout(beginTurn, 650);
  state.phase = "pause";
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting;
  state.endScores.push(result);
  if (result.team >= 0) state.totalScore[result.team] += result.points;
  const nextHammer = result.team === -1 ? state.hammer : 1 - result.team;
  if (state.end >= TOTAL_ENDS) {
    state.phase = "matchEnd";
    const [a, b] = state.totalScore;
    state.summaryTitle = a === b ? "🤝 平局！势均力敌" : `🏆 ${TEAMS[a > b ? 0 : 1].name}获胜！`;
    state.summaryLines = [
      `总比分 黄队 ${a} : ${b} 红队`,
      `各局：${state.endScores.map((e, i) => `第${i + 1}局 ${e.team === -1 ? "空局" : TEAMS[e.team].name + "得" + e.points + "分"}`).join(" · ")}`,
    ];
  } else {
    state.phase = "endSummary";
    state.summaryTitle = result.team === -1 ? `第 ${state.end} 局 · 空局` : `第 ${state.end} 局 · ${TEAMS[result.team].name}得 ${result.points} 分`;
    state.summaryLines = [
      `总比分 黄队 ${state.totalScore[0]} : ${state.totalScore[1]} 红队`,
      `下一局后手 🔨 交给${TEAMS[nextHammer].name}`,
    ];
    state.pendingHammer = nextHammer;
  }
}

function update(dt) {
  state.time += dt;
  state.brushMarks = state.brushMarks.filter((b) => (b.life -= dt * 0.7) > 0);
  if (state.phase === "aim" && state.aim) {
    const aim = state.aim;
    aim.angle = Math.atan2(state.mouse.y - HACK.y, Math.max(60, state.mouse.x - HACK.x));
    aim.angle = Math.max(-0.32, Math.min(0.32, aim.angle));
    if (aim.charging) {
      aim.power += aim.chargeDir * dt * 380;
      if (aim.power > 460) { aim.power = 460; aim.chargeDir = -1; }
      if (aim.power < 190) { aim.power = 190; aim.chargeDir = 1; }
    }
    aim.path = predictPath(HACK.x, HACK.y, aim.angle, aim.power, aim.spin);
  }
  if (state.phase === "aiWait") {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = planAiShot(state.stones, state.turn, state.stonesLeft[state.turn], state.difficulty);
      state.message = shot.plan;
      throwStone(shot.angle, shot.power, shot.spin);
    }
  }
  if (state.phase === "sliding") {
    const humanSweep = isHumanTurn() || state.mode === "2p";
    state.sweeping = humanSweep && (keys.has(" ") || state.mouse.speed > 900);
    if (state.sweeping && state.activeStone && !state.activeStone.out) {
      const s = state.activeStone;
      state.brushMarks.push({ x1: s.x + 18, y1: s.y - 16, x2: s.x + 52, y2: s.y + 16, life: 1 });
    }
    const events = [];
    stepPhysics(state.stones, dt, state.sweeping, events);
    for (const e of events) if (e.type === "hit") playHit(e.power);
    const active = state.activeStone;
    setSlideLevel(active && active.moving ? Math.min(1, speedOf(active) / 500) * (state.sweeping ? 1.4 : 1) : 0);
    if (!anyMoving(state.stones)) { state.sweeping = false; finishShot(); }
  }
}

const keys = new Set();
addEventListener("keydown", (e) => {
  keys.add(e.key.toLowerCase());
  if (e.key === " ") e.preventDefault();
  if (state.phase === "aim" && state.aim) {
    if (e.key.toLowerCase() === "q") state.aim.spin = -1;
    if (e.key.toLowerCase() === "e") state.aim.spin = 1;
    if (e.key.toLowerCase() === "w") state.aim.spin = 0;
  }
  if (e.key.toLowerCase() === "m") state.message = toggleMute() ? "已静音。" : "声音已打开。";
  if (e.key.toLowerCase() === "r") resetMatch();
  if (e.key.toLowerCase() === "t") {
    state.mode = state.mode === "ai" ? "2p" : "ai";
    state.message = state.mode === "ai" ? "切换为人机对战，你执黄队。" : "切换为双人对战，轮流投壶。";
    if (state.phase === "aiWait") beginTurn();
  }
  if (["1", "2", "3"].includes(e.key)) {
    const levels = [[0.6, "简单"], [1, "普通"], [1.6, "困难"]];
    [state.difficulty, state.difficultyName] = levels[Number(e.key) - 1];
    state.message = `AI 难度：${state.difficultyName}（按 1/2/3 切换）。`;
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) * VIEW.width / rect.width, y: (e.clientY - rect.top) * VIEW.height / rect.height };
}
canvas.addEventListener("mousemove", (e) => {
  const p = canvasPos(e);
  state.mouse.speed = Math.abs(p.x - state.mouse.lastX) * 60;
  state.mouse.lastX = p.x; state.mouse.x = p.x; state.mouse.y = p.y;
});
canvas.addEventListener("mousedown", (e) => {
  const p = canvasPos(e); state.mouse.x = p.x; state.mouse.y = p.y; state.mouse.down = true;
  if (state.phase === "title") { resetMatch(); return; }
  if (state.phase === "endSummary") { state.end++; state.hammer = state.pendingHammer; startEnd(); return; }
  if (state.phase === "matchEnd") { resetMatch(); return; }
  if (state.phase === "aim" && state.aim) { state.aim.charging = true; state.aim.power = 190; state.aim.chargeDir = 1; }
});
addEventListener("mouseup", () => {
  state.mouse.down = false;
  if (state.phase === "aim" && state.aim && state.aim.charging) {
    const { angle, power, spin } = state.aim;
    state.aim.charging = false;
    throwStone(angle, power, spin);
    state.message = "壶出手了！按住空格扫冰能让它滑得更远。";
  }
});

// 截图模式：?shot=play 预置一局精彩局面（双方壶、刷痕、计分齐全）
function setupShot(kind) {
  resetMatch();
  const placed = [
    [0, 1040, 330], [1, 1088, 378], [0, 1012, 402], [1, 1120, 300],
    [0, 880, 300], [1, 960, 452], [0, 760, 380],
  ];
  for (const [team, x, y] of placed) {
    const s = makeStone(team, x, y);
    s.trail = Array.from({ length: 26 }, (_, i) => ({ x: x - (26 - i) * 9, y: y + Math.sin(i / 4) * 7 }));
    state.stones.push(s);
    state.stonesLeft[team]--;
  }
  const sliding = makeStone(0, 620, 330);
  sliding.vx = 210; sliding.vy = 12; sliding.spin = 1; sliding.moving = true;
  sliding.trail = Array.from({ length: 30 }, (_, i) => ({ x: 620 - (30 - i) * 11, y: 330 + Math.sin(i / 5) * 9 }));
  state.stones.push(sliding); state.stonesLeft[0]--;
  state.activeStone = sliding;
  state.totalScore = [3, 2];
  state.endScores = [{ team: 0, points: 2 }, { team: 1, points: 2 }];
  state.end = 3; state.hammer = 0; state.turn = 0;
  state.counting = scoreEnd(state.stones).counting;
  state.brushMarks = Array.from({ length: 9 }, (_, i) => ({ x1: 600 + i * 16, y1: 306, x2: 640 + i * 16, y2: 348, life: 1 - i * 0.07 }));
  state.sweeping = true;
  state.phase = kind === "aim" ? "aim" : "sliding";
  if (kind === "aim") {
    state.sweeping = false;
    state.aim = { angle: -0.03, power: 395, spin: 1, charging: true, chargeDir: 1, path: predictPath(HACK.x, HACK.y, -0.03, 395, 1) };
    state.mouse.x = 1000; state.mouse.y = 330;
  }
  state.message = kind === "aim" ? "黄队投壶：击打壶，瞄准红壶！" : "扫冰！黄壶滑向营心，红壶守在营里。";
  if (kind === "title") state.phase = "title";
}
if (params.get("shot")) setupShot(params.get("shot"));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!params.get("shot")) update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
