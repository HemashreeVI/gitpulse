// Star history. The stargazers API (with the star+json media type) returns starred_at,
// 100 per page. Small repos: read every page for an exact curve. Big repos: sample pages
// evenly — the first star on page p is star number (p-1)*100+1 — the same trick star-history uses.

export const MAX_PAGES = 400; // GitHub stops serving stargazer pages after 40k stars
export const SAMPLE_PAGES = 12;

/** Which pages to request for a repo with `total` stars. */
export function pagesToFetch(total) {
  const pages = Math.min(MAX_PAGES, Math.max(1, Math.ceil(total / 100)));
  if (pages <= SAMPLE_PAGES) return { exact: true, pages: Array.from({ length: pages }, (_, i) => i + 1) };
  const set = new Set([1, pages]);
  for (let i = 1; i < SAMPLE_PAGES - 1; i++) set.add(Math.round(1 + (i * (pages - 1)) / (SAMPLE_PAGES - 1)));
  return { exact: false, pages: [...set].sort((a, b) => a - b) };
}

/** Exact curve from every starred_at timestamp. Returns [{t (ms), n}] ascending. */
export function seriesFromDates(dates) {
  return dates.map((d) => +new Date(d)).sort((a, b) => a - b).map((t, i) => ({ t, n: i + 1 }));
}

/** Sampled curve: {page: firstStarredAt} + the current total at `now`. */
export function seriesFromSamples(samples, total, now) {
  const pts = Object.entries(samples)
    .map(([page, d]) => ({ t: +new Date(d), n: (+page - 1) * 100 + 1 }))
    .sort((a, b) => a.t - b.t);
  if (!pts.length || pts[pts.length - 1].n < total) pts.push({ t: +now, n: total });
  return pts;
}

/** Stars at time t (linear between samples, 0 before the first star). */
export function starsAt(series, t) {
  if (!series.length || t < series[0].t) return 0;
  const last = series[series.length - 1];
  if (t >= last.t) return last.n;
  let lo = 0, hi = series.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (series[mid].t <= t) lo = mid; else hi = mid; }
  const a = series[lo], b = series[hi];
  return Math.round(a.n + ((b.n - a.n) * (t - a.t)) / Math.max(1, b.t - a.t));
}

const STEPS = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000];
/** When the repo crossed each round number. */
export function milestones(series) {
  const out = [];
  for (const m of STEPS) {
    const hit = series.find((p) => p.n >= m);
    if (!hit) break;
    out.push({ n: m, t: hit.t });
  }
  return out;
}

/** "Fastest month" and stars-per-day stats for captions. */
export function growthStats(series, now = Date.now()) {
  if (!series.length) return null;
  const first = series[0].t, total = series[series.length - 1].n;
  const days = Math.max(1, (now - first) / 86400000);
  const month = 30 * 86400000;
  let best = { from: first, gain: 0 };
  for (let t = first; t <= now; t += month / 2) {
    const gain = starsAt(series, t + month) - starsAt(series, t);
    if (gain > best.gain) best = { from: t, gain };
  }
  return { total, perDay: total / days, bestMonth: best, ageDays: Math.round(days) };
}

/** Parse "owner/repo", full URLs and "github.com/owner/repo". */
export function parseRepo(input) {
  const m = String(input).trim().replace(/\.git$/, '').match(/(?:github\.com\/)?([a-z\d](?:[a-z\d-]{0,38}))\/([\w.-]+)\/?$/i);
  return m ? { owner: m[1], repo: m[2] } : null;
}
