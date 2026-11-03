// Draws one frame of the star-race animation onto a canvas. Kept separate from React so
// the same function powers the live preview and the video export.

import { compact } from './shared.js';
import { starsAt } from './stars.js';

export const FORMATS = {
  wide: { w: 1280, h: 720, label: '16:9 · YouTube' },
  tall: { w: 1080, h: 1920, label: '9:16 · Shorts/Reels' },
  square: { w: 1080, h: 1080, label: '1:1 · LinkedIn' },
};
export const DRAW_MS = 7000;
export const HOLD_MS = 2600;
export const COLORS = ['#ffd166', '#58a6ff', '#ff5e9a'];
const SAMPLES = 360;

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtMonth = (t) => { const d = new Date(t); return `${MONTH[d.getMonth()]} ${d.getFullYear()}`; };
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Pre-sample every series on one shared time grid so drawing is cheap. */
export function prepare(repos, now = Date.now()) {
  const t0 = Math.min(...repos.map((r) => (r.series[0] ? r.series[0].t : now)));
  const t1 = now;
  const times = Array.from({ length: SAMPLES }, (_, i) => t0 + ((t1 - t0) * i) / (SAMPLES - 1));
  const lines = repos.map((r, i) => ({ ...r, color: COLORS[i % COLORS.length], vals: times.map((t) => starsAt(r.series, t)) }));
  const yMax = Math.max(10, ...lines.map((l) => l.total)) * 1.08;
  return { t0, t1, times, lines, yMax };
}

function niceStep(max) {
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
}

/** @param elapsed ms since the animation started */
export function drawFrame(ctx, W, H, P, elapsed) {
  const s = Math.min(W, H) / 720;
  const tall = H > W * 1.2;
  const p = ease(Math.min(1, elapsed / DRAW_MS));
  const T = P.t0 + (P.t1 - P.t0) * p;
  const idx = Math.max(1, Math.round(p * (SAMPLES - 1)));

  // background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b0a14'); bg.addColorStop(1, '#1b1033');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, W * 0.7);
  glow.addColorStop(0, `${P.lines[0].color}33`); glow.addColorStop(1, '#0000');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

  const pad = tall ? { l: 70 * s, r: 70 * s, t: 640 * s, b: 260 * s } : { l: 80 * s, r: 170 * s, t: 210 * s, b: 80 * s };
  const cw = W - pad.l - pad.r, ch = H - pad.t - pad.b;
  const X = (t) => pad.l + ((t - P.t0) / Math.max(1, P.t1 - P.t0)) * cw;
  const Y = (n) => pad.t + ch - (n / P.yMax) * ch;

  // header
  const lead = P.lines[0];
  const cur = lead.vals[idx];
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#a59cc9'; ctx.font = `700 ${22 * s}px 'JetBrains Mono', monospace`;
  ctx.fillText('⭐ STAR HISTORY', pad.l, (tall ? 120 : 62) * s);
  ctx.fillStyle = '#fff'; ctx.font = `800 ${(tall ? 150 : 92) * s}px 'Bricolage Grotesque', sans-serif`;
  ctx.fillText(cur.toLocaleString('en-US'), pad.l - 4 * s, (tall ? 290 : 150) * s);
  ctx.font = `700 ${(tall ? 34 : 26) * s}px 'Bricolage Grotesque', sans-serif`;
  ctx.fillStyle = lead.color;
  const nameY = (tall ? 350 : 188) * s;
  ctx.fillText(P.lines.length > 1 ? 'stars · race' : lead.label, pad.l, nameY);
  ctx.textAlign = 'right'; ctx.fillStyle = '#d9d3f0'; ctx.font = `700 ${(tall ? 34 : 26) * s}px 'JetBrains Mono', monospace`;
  ctx.fillText(fmtMonth(T), W - (tall ? pad.r : 60 * s), (tall ? 120 : 62) * s);
  ctx.textAlign = 'left';

  // legend for races
  if (P.lines.length > 1) {
    P.lines.forEach((l, i) => {
      const y = tall ? (420 + i * 52) * s : (62 + i * 34) * s + 40 * s;
      const x = tall ? pad.l : W - 420 * s;
      ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(x + 9 * s, y - 8 * s, 9 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `700 ${(tall ? 30 : 22) * s}px 'Bricolage Grotesque', sans-serif`;
      const label = l.label.length > 26 ? `${l.label.slice(0, 25)}…` : l.label;
      ctx.fillText(`${label}  ${compact(l.vals[idx])}`, x + 28 * s, y);
    });
  }

  // grid
  const step = niceStep(P.yMax);
  ctx.strokeStyle = '#ffffff14'; ctx.lineWidth = 1.5 * s;
  ctx.fillStyle = '#8c84ad'; ctx.font = `500 ${18 * s}px 'JetBrains Mono', monospace`; ctx.textAlign = 'right';
  for (let v = 0; v <= P.yMax; v += step) {
    const y = Y(v);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + cw, y); ctx.stroke();
    ctx.fillText(compact(v), pad.l - 12 * s, y + 6 * s);
  }
  ctx.textAlign = 'center';
  const y0 = new Date(P.t0).getFullYear(), y1 = new Date(P.t1).getFullYear();
  const every = Math.max(1, Math.ceil((y1 - y0 + 1) / 6));
  for (let yr = y0 + 1; yr <= y1; yr += every) {
    const x = X(+new Date(yr, 0, 1));
    if (x > pad.l + 20 * s && x < pad.l + cw) ctx.fillText(String(yr), x, pad.t + ch + 34 * s);
  }
  ctx.textAlign = 'left';

  // lines (back to front so the lead repo is on top)
  [...P.lines].reverse().forEach((l) => {
    const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ch);
    grad.addColorStop(0, `${l.color}55`); grad.addColorStop(1, `${l.color}00`);
    ctx.beginPath(); ctx.moveTo(X(P.times[0]), Y(0));
    for (let i = 0; i <= idx; i++) ctx.lineTo(X(P.times[i]), Y(l.vals[i]));
    ctx.lineTo(X(P.times[idx]), Y(0)); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= idx; i++) i ? ctx.lineTo(X(P.times[i]), Y(l.vals[i])) : ctx.moveTo(X(P.times[i]), Y(l.vals[i]));
    ctx.strokeStyle = l.color; ctx.lineWidth = 6 * s; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.shadowColor = l.color; ctx.shadowBlur = 18 * s; ctx.stroke(); ctx.shadowBlur = 0;
    const hx = X(P.times[idx]), hy = Y(l.vals[idx]);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 9 * s, 0, 7); ctx.fill();
    ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(hx, hy, 6 * s, 0, 7); ctx.fill();
    ctx.font = `800 ${24 * s}px 'Bricolage Grotesque', sans-serif`; ctx.fillStyle = '#fff';
    ctx.fillText(compact(l.vals[idx]), Math.min(hx + 16 * s, W - 90 * s), hy - 12 * s);
  });

  // milestone toast (lead repo): show for ~1.2s of animation after crossing
  const ms = (lead.milestones || []).filter((m) => m.t <= T).pop();
  if (ms) {
    const progressAt = (ms.t - P.t0) / Math.max(1, P.t1 - P.t0);
    const since = p - progressAt;
    const alpha = elapsed > DRAW_MS ? 0 : Math.max(0, Math.min(1, since < 0.02 ? since / 0.02 : 1 - (since - 0.1) / 0.06));
    if (alpha > 0) {
      ctx.globalAlpha = alpha;
      const text = `🎉 ${ms.n.toLocaleString('en-US')} stars · ${fmtMonth(ms.t)}`;
      ctx.font = `800 ${(tall ? 40 : 30) * s}px 'Bricolage Grotesque', sans-serif`;
      const tw = ctx.measureText(text).width;
      const bx = (W - tw) / 2 - 24 * s, by = tall ? H - 210 * s : pad.t + 12 * s;
      ctx.fillStyle = lead.color; roundRect(ctx, bx, by, tw + 48 * s, (tall ? 72 : 56) * s, 28 * s); ctx.fill();
      ctx.fillStyle = '#1b0f2a'; ctx.fillText(text, bx + 24 * s, by + (tall ? 50 : 39) * s);
      ctx.globalAlpha = 1;
    }
  }

  // final card
  if (elapsed > DRAW_MS) {
    const a = Math.min(1, (elapsed - DRAW_MS) / 500);
    ctx.globalAlpha = a;
    const text = P.lines.length > 1 ? `👑 ${P.lines.slice().sort((x, y) => y.total - x.total)[0].label} wins` : `${compact(lead.total)} stars and counting`;
    ctx.font = `800 ${(tall ? 46 : 32) * s}px 'Bricolage Grotesque', sans-serif`;
    const tw = ctx.measureText(text).width;
    const bx = (W - tw) / 2 - 26 * s, by = tall ? H - 210 * s : pad.t + 12 * s;
    ctx.fillStyle = '#fff'; roundRect(ctx, bx, by, tw + 52 * s, (tall ? 76 : 58) * s, 30 * s); ctx.fill();
    ctx.fillStyle = '#1b0f2a'; ctx.fillText(text, bx + 26 * s, by + (tall ? 53 : 40) * s);
    ctx.globalAlpha = 1;
  }

  // watermark
  ctx.fillStyle = '#ffffff66'; ctx.font = `600 ${18 * s}px 'JetBrains Mono', monospace`; ctx.textAlign = 'right';
  ctx.fillText('made with GitPulse', W - 24 * s, H - 22 * s);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
