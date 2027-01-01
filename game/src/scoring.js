// 计分：离圆心最近的壶所属队得分，得分壶数 = 比对方最近壶更近的壶数
import { HOUSE, STONE_RADIUS } from "./config.js";

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= HOUSE.rings[0] + STONE_RADIUS;
}

// 返回 { team, points, counting }；无壶进营或并列最近时 team 为 -1（空局）
export function scoreEnd(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!inPlay.length) return { team: -1, points: 0, counting: [] };
  const best = inPlay[0];
  const rival = inPlay.find((s) => s.team !== best.team);
  const limit = rival ? distanceToButton(rival) : Infinity;
  const counting = inPlay.filter((s) => s.team === best.team && distanceToButton(s) < limit - 0.5);
  return { team: best.team, points: counting.length, counting };
}

export function shotComment(before, after, teamName) {
  if (after.team === -1) return "大本营空空如也，这一壶没进营。";
  if (before.team !== after.team) return `${teamName}抢下营心，形势反转！`;
  if (after.points > before.points) return `${teamName}再添一分壶，营里占优。`;
  return "壶停稳了，看看下一壶怎么打。";
}
