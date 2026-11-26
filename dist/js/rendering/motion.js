export const clamp01 = (value) => Math.max(0, Math.min(1, value));

export function easeOutCubic(value) {
  const progress = clamp01(value);
  return 1 - (1 - progress) ** 3;
}

export function easeOutBack(value) {
  const progress = clamp01(value);
  const overshoot = 1.70158;
  return 1 + (overshoot + 1) * (progress - 1) ** 3 + overshoot * (progress - 1) ** 2;
}

export function pulse(time, speed = 1) {
  const wave = 0.5 + Math.sin(time * speed) * 0.5;
  return wave * wave;
}
