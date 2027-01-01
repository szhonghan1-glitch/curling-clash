// 冰壶物理：滑动摩擦、旋转弧线（curl）、壶与壶弹性碰撞、出界判定
import { SHEET, BACK_LINE_X, STONE_RADIUS, FRICTION, SWEEP_FRICTION_FACTOR, CURL_STRENGTH } from "./config.js";

// 停止阈值（px/s）：低于此速度视为停稳，避免冰壶无限缓慢蠕动
const STOP_SPEED = 4;

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * Math.PI * 2, moving: false, out: false, trail: [] };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// 推进一步物理；sweeping 表示正在扫冰（减小摩擦并减弱弧线）
export function stepPhysics(stones, dt, sweeping, events) {
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const speed = speedOf(s);
    if (speed < STOP_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const ux = s.vx / speed, uy = s.vy / speed;
    // 弧线：速度越慢弯得越明显，这正是冰壶的魅力
    const curl = s.spin * CURL_STRENGTH * Math.min(1.4, 200 / Math.max(speed, 80)) * (sweeping ? 0.35 : 1);
    s.vx += -uy * curl * dt;
    s.vy += ux * curl * dt;
    const friction = FRICTION * (sweeping ? SWEEP_FRICTION_FACTOR : 1);
    const next = Math.max(0, speed - friction * dt);
    const scale = speed > 0 ? next / speed : 0;
    s.vx *= scale; s.vy *= scale;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    s.trail.push({ x: s.x, y: s.y });
    if (s.trail.length > 90) s.trail.shift();
    if (s.x > BACK_LINE_X + STONE_RADIUS || s.y < SHEET.y - 6 || s.y > SHEET.y + SHEET.height + 6 || s.x < SHEET.x - 30) {
      s.out = true; s.moving = false; events.push({ type: "out", stone: s });
    }
  }
  // 碰撞：等质量弹性碰撞，交换法线方向速度分量并留一点能量损失
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = STONE_RADIUS * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = -rel * 0.94;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      b.spin += a.spin * 0.25; a.spin *= 0.55;
      a.moving = speedOf(a) >= STOP_SPEED; b.moving = speedOf(b) >= STOP_SPEED;
      events.push({ type: "hit", power: Math.abs(rel), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export function anyMoving(stones) { return stones.some((s) => s.moving && !s.out); }

// 预测轨迹（瞄准辅助，只画前段）：用同样的摩擦与弧线公式粗算
export function predictPath(x, y, angle, power, spin) {
  const probe = [makeStone(0, x, y)];
  probe[0].vx = Math.cos(angle) * power; probe[0].vy = Math.sin(angle) * power;
  probe[0].spin = spin; probe[0].moving = true;
  const points = [];
  const events = [];
  for (let i = 0; i < 150 && probe[0].moving && !probe[0].out; i++) {
    stepPhysics(probe, 1 / 30, false, events);
    if (i % 4 === 0) points.push({ x: probe[0].x, y: probe[0].y });
  }
  return points;
}
