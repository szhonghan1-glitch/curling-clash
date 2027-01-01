// 合成音效：滑行噪声、碰撞脆响、扫冰沙沙声（WebAudio，无外部文件）
let ctx = null, slideGain = null, muted = false;

function ensure() {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass"; filter.frequency.value = 900; filter.Q.value = 0.6;
  slideGain = ctx.createGain(); slideGain.gain.value = 0;
  src.connect(filter).connect(slideGain).connect(ctx.destination);
  src.start();
  return ctx;
}

export function setSlideLevel(level) { // 0 静音 ~ 1 快速滑行/扫冰
  if (!ctx || muted) return;
  slideGain.gain.setTargetAtTime(Math.min(0.16, level * 0.16), ctx.currentTime, 0.08);
}

export function playHit(power) {
  if (muted) return;
  ensure();
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(2100 + Math.min(900, power * 3), ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.09);
  gain.gain.setValueAtTime(Math.min(0.35, 0.08 + power / 900), ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
  osc.connect(gain).connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + 0.18);
}

export function playRelease() {
  if (muted) return;
  ensure();
  if (ctx.state === "suspended") ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (muted && slideGain) slideGain.gain.value = 0;
  return muted;
}
