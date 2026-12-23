import { W, H } from "./world.js";

export function weather(ctx, t, region, reduced) {
  if (reduced) return;
  const snow = region === 1,
    ash = region === 3;
  const phase = t % 52;
  const rain = !snow && !ash;
  const strength = rain
    ? Math.max(0, Math.min(1, (phase - 6) / 6, (42 - phase) / 9))
    : 0.68 + 0.24 * Math.sin(t * 0.24);
  if (!strength) return;
  ctx.save();
  if (rain) {
    ctx.fillStyle = "rgba(17,30,81," + strength * 0.25 + ")";
    ctx.fillRect(0, 0, W, H);
    for (const start of [16, 31]) {
      const age = phase - start;
      if (age < 0 || age > 0.55) continue;
      ctx.globalAlpha = 0.38 * (1 - age / 0.55);
      ctx.fillStyle = "#bddcff";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#ecffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const x = start === 16 ? 175 : 1050;
      ctx.moveTo(x, 0);
      for (let i = 1; i < 15; i++) ctx.lineTo(x + Math.sin(i * 16) * 32 + i * 6, i * 17);
      ctx.stroke();
    }
  }
  ctx.fillStyle = ash ? "#ffb558" : "#e1faff";
  for (let i = 0; i < 175; i++) {
    const size = 1 + (i % 3);
    const y = (i * 73 + t * (rain ? 500 + size * 85 : 24 + size * 17)) % H;
    const x = (i * i * 17.3 + i * 201 + W + (rain ? y * 0.25 : Math.cos(t + i) * 22)) % W;
    ctx.globalAlpha = strength * (0.22 + size * 0.17);
    if (rain) {
      ctx.fillRect(x, y, 1, 5);
      ctx.fillRect(x + 1, y + 5, 1, 5);
    } else ctx.fillRect(x, ash ? H - y : y, size, size);
  }
  ctx.restore();
}
