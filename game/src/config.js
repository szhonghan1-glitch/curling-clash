// 冰面尺寸、队伍与比赛规则常量（俯视图，横向冰道）
export const VIEW = { width: 1280, height: 720 };
export const SHEET = { x: 40, y: 92, width: 1200, height: 520 };
export const HOUSE = { x: 1062, y: 352, rings: [150, 104, 58, 20] };
export const HACK = { x: 150, y: 352 };
export const HOG_LINE_X = 330;
export const BACK_LINE_X = 1218;
export const STONE_RADIUS = 17;
export const STONES_PER_END = 8; // 每队每局 8 壶
export const TOTAL_ENDS = 4;
export const FRICTION = 46; // px/s^2 冰面摩擦减速
export const SWEEP_FRICTION_FACTOR = 0.42; // 扫冰后摩擦降至 42%
export const CURL_STRENGTH = 5; // 旋转带来的横向加速度
export const TEAMS = [
  { id: 0, name: "黄队", short: "黄", color: "#f6c90e", dark: "#9a7b00", handle: "#ffe066" },
  { id: 1, name: "红队", short: "红", color: "#d7263d", dark: "#7f1220", handle: "#ff8fa3" },
];
export const WEIGHT_LABELS = [
  [272, "守卫壶 · 停在大本营前"],
  [330, "投进壶 · 停进大本营"],
  [400, "击打壶 · 打走对方壶"],
  [9999, "重击壶 · 清营！"],
];
export function weightLabel(power) {
  for (const [limit, label] of WEIGHT_LABELS) if (power < limit) return label;
  return WEIGHT_LABELS.at(-1)[1];
}
