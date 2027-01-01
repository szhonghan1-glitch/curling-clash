// AI 对手：看营心形势决定投进、守卫还是击打，带可调失误
import { HOUSE, HACK } from "./config.js";
import { distanceToButton, inHouse, scoreEnd } from "./scoring.js";

// 返回 { angle, power, spin, plan }；difficulty 0.6 简单 / 1 普通 / 1.5 困难（失误越小）
export function planAiShot(stones, team, stonesLeft, difficulty = 1) {
  const err = (spread) => (Math.random() * 2 - 1) * spread / difficulty;
  const score = scoreEnd(stones);
  const rivalBest = stones.filter((s) => s.team !== team && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
  const aimAt = (tx, ty, power, spin) => ({
    angle: Math.atan2(ty - HACK.y, tx - HACK.x) + err(0.012),
    power: power + err(16), spin, plan: "",
  });

  // 对方占营且是最后一壶或营心很近：击打
  if (rivalBest && (stonesLeft <= 2 || distanceToButton(rivalBest) < 46) && score.team !== team) {
    const shot = aimAt(rivalBest.x, rivalBest.y, 395, Math.random() < 0.5 ? -0.4 : 0.4);
    shot.plan = "AI 选择击打，要把对方的壶打出去！";
    return shot;
  }
  // 自己占营且壶多：守卫，停在大本营前方
  if (score.team === team && score.points >= 1 && stonesLeft > 2) {
    const shot = aimAt(HOUSE.x - 215, HOUSE.y + err(40), 262, Math.random() < 0.5 ? -1 : 1);
    shot.plan = "AI 放了一只守卫壶，护住营心。";
    return shot;
  }
  // 其余情况投进营心，带弧线绕开守卫
  const spin = Math.random() < 0.5 ? -1 : 1;
  const shot = aimAt(HOUSE.x - 6, HOUSE.y - spin * 34, 302, spin);
  shot.plan = "AI 投进壶，瞄准营心。";
  return shot;
}
