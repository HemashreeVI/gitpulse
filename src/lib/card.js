// Dev Card: data → SVG string. Pure, so the browser preview and the GitHub Action
// produce byte-identical cards.

import { compact } from './shared.js';

export const THEMES = {
  midnight: { bg1: '#0d1117', bg2: '#1a1236', border: '#30363d', text: '#e6edf3', muted: '#8b949e', accent: '#a371f7', accent2: '#3fb950' },
  light: { bg1: '#ffffff', bg2: '#f3f0ff', border: '#d0d7de', text: '#1f2328', muted: '#656d76', accent: '#8250df', accent2: '#1a7f37' },
  neon: { bg1: '#0a0a12', bg2: '#04263a', border: '#00e5ff55', text: '#f0fdff', muted: '#7dd3e0', accent: '#00e5ff', accent2: '#ff4fd8' },
  sunset: { bg1: '#2b0f2e', bg2: '#5c1a2b', border: '#ff8a5c55', text: '#fff4ec', muted: '#ffc9b0', accent: '#ffb03b', accent2: '#ff5e7e' },
  forest: { bg1: '#0b1f14', bg2: '#123524', border: '#2ea04355', text: '#e8f5ec', muted: '#9cc7a8', accent: '#3fb950', accent2: '#d29922' },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * @param {object} d  { login, name, avatar (data URI or URL), followers, stars, repos, contributions, currentStreak, longestStreak, langs:[{name,pct,color}], persona:{emoji,title} }
 * @param {object} opts { theme, animate }
 */
export function renderCard(d, { theme = 'midnight', animate = true } = {}) {
  const t = THEMES[theme] || THEMES.midnight;
  const W = 495, H = 245;
  const stats = [
    { label: 'Stars earned', value: compact(d.stars || 0), icon: '★' },
    { label: 'Followers', value: compact(d.followers || 0), icon: '◉' },
    { label: 'Contributions (1y)', value: d.contributions == null ? '—' : compact(d.contributions), icon: '▦' },
    { label: 'Streak (now / best)', value: d.currentStreak == null ? '—' : `${d.currentStreak} / ${d.longestStreak}d`, icon: '🔥' },
  ];
  const langs = (d.langs || []).slice(0, 5);
  const fade = (i) => (animate ? ` class="f" style="animation-delay:${(0.1 + i * 0.12).toFixed(2)}s"` : '');

  // language bar
  let x = 0;
  const barW = W - 50;
  const bar = langs.map((l, i) => {
    const w = Math.max(3, (l.pct / 100) * barW);
    const r = `<rect x="${(25 + x).toFixed(1)}" y="0" width="${(i === langs.length - 1 ? barW - x : w - 2).toFixed(1)}" height="8" fill="${l.color}"/>`;
    x += w;
    return r;
  }).join('');
  let lx = 25;
  const legend = langs.slice(0, 4).map((l) => {
    const label = `${clip(l.name, 14)} ${l.pct}%`;
    const out = `<g transform="translate(${lx.toFixed(0)},0)"><circle cx="5" cy="-4" r="5" fill="${l.color}"/><text x="14" y="0" class="s">${esc(label)}</text></g>`;
    lx += 26 + label.length * 6.4;
    return out;
  }).join('');

  const avatar = d.avatar
    ? `<clipPath id="av"><circle cx="57" cy="57" r="32"/></clipPath><circle cx="57" cy="57" r="34" fill="${t.accent}"/><image href="${esc(d.avatar)}" x="25" y="25" width="64" height="64" clip-path="url(#av)"/>`
    : `<circle cx="57" cy="57" r="32" fill="${t.accent}"/><text x="57" y="66" text-anchor="middle" class="h" fill="${t.bg1}">${esc((d.login || '?')[0].toUpperCase())}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(d.name || d.login)}'s GitHub dev card">
<title>${esc(d.name || d.login)} · GitPulse Dev Card</title>
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg1}"/><stop offset="1" stop-color="${t.bg2}"/></linearGradient>
<clipPath id="bar"><rect x="25" y="0" width="${barW}" height="8" rx="4"/></clipPath>
</defs>
<style>
text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;fill:${t.text}}
.h{font-size:22px;font-weight:700}.u{font-size:13px;fill:${t.muted}}.v{font-size:19px;font-weight:700}.l{font-size:11px;fill:${t.muted}}
.s{font-size:11px;fill:${t.muted}}.p{font-size:12px;font-weight:700;fill:${t.bg1}}
${animate ? '.f{opacity:0;animation:in .6s ease-out forwards}@keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}' : ''}
</style>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="url(#bg)" stroke="${t.border}"/>
<g${fade(0)}>${avatar}
<text x="104" y="52" class="h">${esc(clip(d.name || d.login, 24))}</text>
<text x="104" y="72" class="u">@${esc(d.login)} · ${compact(d.repos || 0)} public repos</text></g>
${d.persona ? `<g${fade(1)}><rect x="${W - 25 - 128}" y="26" width="128" height="26" rx="13" fill="${t.accent}"/><text x="${W - 25 - 64}" y="44" text-anchor="middle" class="p">${esc(d.persona.emoji)} ${esc(d.persona.title)}</text></g>` : ''}
${stats.map((s, i) => `<g transform="translate(${25 + (i % 2) * 230},${112 + Math.floor(i / 2) * 46})"><g${fade(2 + i)}><text x="0" y="0" class="v"><tspan fill="${i % 2 ? t.accent2 : t.accent}">${s.icon}</tspan> ${esc(s.value)}</text><text x="0" y="16" class="l">${s.label}</text></g></g>`).join('\n')}
${langs.length ? `<g transform="translate(0,${H - 42})"><g${fade(6)}><g clip-path="url(#bar)">${bar}</g><g transform="translate(0,26)">${legend}</g></g></g>` : ''}
<text x="${W - 14}" y="${H - 10}" text-anchor="end" class="s" opacity=".55">gitpulse</text>
</svg>`;
}
