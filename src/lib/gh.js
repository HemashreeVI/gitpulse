// Browser GitHub client: optional token (session only), friendly errors, in-memory cache,
// and a live rate-limit counter for the footer.

const API = 'https://api.github.com';
const cache = new Map();
const listeners = new Set();
export const rate = { remaining: null, limit: null, reset: null };

export class GhError extends Error {
  constructor(kind, message, extra = {}) { super(message); this.kind = kind; Object.assign(this, extra); }
}

export function getToken() { try { return sessionStorage.getItem('gp:token') || ''; } catch { return ''; } }
export function setToken(t) { try { t ? sessionStorage.setItem('gp:token', t) : sessionStorage.removeItem('gp:token'); } catch { /* ignore */ } cache.clear(); }
export function onRate(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** GET a GitHub API path. `accept` overrides the media type; `withMeta` also returns the Link header. */
export async function gh(path, { accept = 'application/vnd.github+json', withMeta = false, text = false } = {}) {
  const key = `${accept}|${path}`;
  if (cache.has(key)) return cache.get(key);
  const headers = { Accept: accept };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try { res = await fetch(`${API}${path}`, { headers }); }
  catch { throw new GhError('network', 'Couldn’t reach GitHub. Check your connection.'); }
  if (res.headers.get('x-ratelimit-remaining') !== null) {
    rate.remaining = +res.headers.get('x-ratelimit-remaining');
    rate.limit = +res.headers.get('x-ratelimit-limit');
    rate.reset = +res.headers.get('x-ratelimit-reset') * 1000;
    listeners.forEach((fn) => fn({ ...rate }));
  }
  if (res.status === 404) throw new GhError('notFound', 'Not found on GitHub — check the spelling (private repos aren’t visible).');
  if (res.status === 401) throw new GhError('token', 'GitHub rejected that token.');
  if (res.status === 403 || res.status === 429) {
    if (rate.remaining === 0) throw new GhError('rateLimit', 'GitHub’s free limit (60 requests/hour) is used up on this network.', { reset: rate.reset });
    throw new GhError('forbidden', 'GitHub refused that request.');
  }
  if (res.status === 409) throw new GhError('empty', 'That repository is empty.');
  if (!res.ok) throw new GhError('http', `GitHub answered ${res.status}.`);
  const body = text ? await res.text() : await res.json();
  const out = withMeta ? { body, link: res.headers.get('link') || '' } : body;
  cache.set(key, out);
  return out;
}

/** Last page number from a Link header (used to count commits with one request). */
export function lastPage(link) {
  const m = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(link || '');
  return m ? +m[1] : null;
}

export async function ghPages(path, maxPages = 10) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    const batch = await gh(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) return { items: out, complete: true };
  }
  return { items: out, complete: false };
}

/** Rolling last-year contribution calendar from the community API (no token needed). */
export async function contributionDays(login) {
  try {
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(login)}?y=last`);
    if (!res.ok) return null;
    const json = await res.json();
    return Array.isArray(json.contributions) ? json.contributions.map((d) => ({ date: d.date, count: d.count })) : null;
  } catch { return null; }
}

/** Fetch an image and return a data URI (so SVG/PNG exports don't hit CORS). */
export async function toDataUri(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
}

export function friendly(error) {
  if (error?.kind === 'rateLimit' && error.reset) {
    const mins = Math.max(1, Math.ceil((error.reset - Date.now()) / 60000));
    return `${error.message} It resets in about ${mins} min — or add a free token (⚙️ top right).`;
  }
  return error?.message || 'Something went wrong.';
}
