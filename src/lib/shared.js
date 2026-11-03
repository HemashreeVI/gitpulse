// Small pure helpers shared by the web app and the GitHub Action (no browser APIs here).

export const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', Java: '#b07219', 'C++': '#f34b7d',
  C: '#555555', 'C#': '#178600', Go: '#00ADD8', Rust: '#dea584', Ruby: '#701516', PHP: '#4F5D95',
  Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB', HTML: '#e34c26', CSS: '#663399', SCSS: '#c6538c',
  Shell: '#89e051', 'Jupyter Notebook': '#DA5B0B', Vue: '#41b883', Svelte: '#ff3e00', Lua: '#000080',
  R: '#198CE7', Scala: '#c22d40', Elixir: '#6e4a7e', Haskell: '#5e5086', Zig: '#ec915c', Astro: '#ff5a03',
  MDX: '#fcb32c', Solidity: '#AA6746', 'Objective-C': '#438eff', Perl: '#0298c3', Julia: '#a270ba',
};
export const langColor = (name) => LANG_COLORS[name] || '#9aa4b2';

export function localISODate(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function compact(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '')}k`;
  return String(n);
}

export const plural = (n, word, many = `${word}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? word : many}`;

export function daysBetween(a, b) {
  return Math.floor((new Date(b) - new Date(a)) / 86400000);
}

/** Languages by number of own (non-fork) repos. */
export function languageShare(repos) {
  const counts = {};
  for (const r of repos) if (!r.fork && r.language) counts[r.language] = (counts[r.language] || 0) + 1;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, n]) => ({ name, pct: Math.round((n / total) * 100), color: langColor(name) }));
}

/** Contribution days [{date,count}] → total, current & longest streak for the last 365 days. */
export function streaks(days, today) {
  const list = (days || []).filter((d) => d.date <= today).sort((a, b) => (a.date < b.date ? -1 : 1));
  const yearAgo = new Date(`${today}T12:00:00`); yearAgo.setDate(yearAgo.getDate() - 364);
  const from = localISODate(yearAgo);
  let total = 0, longest = 0, run = 0, prev = null;
  for (const d of list) {
    if (d.date >= from) total += d.count;
    if (d.count > 0) {
      run = prev && daysBetween(`${prev}T12:00:00`, `${d.date}T12:00:00`) === 1 ? run + 1 : 1;
      prev = d.date;
      longest = Math.max(longest, run);
    }
  }
  const map = new Map(list.map((d) => [d.date, d.count]));
  const c = new Date(`${today}T12:00:00`);
  if (!map.get(today)) c.setDate(c.getDate() - 1);
  let current = 0;
  while (map.get(localISODate(c)) > 0) { current++; c.setDate(c.getDate() - 1); }
  return { total, current, longest };
}

export const PERSONAS = {
  nightOwl: { emoji: '🦉', title: 'Night Owl' },
  earlyBird: { emoji: '🌅', title: 'Early Bird' },
  marathoner: { emoji: '🏃', title: 'Marathoner' },
  polyglot: { emoji: '🌍', title: 'Polyglot' },
  builder: { emoji: '🏗️', title: 'Builder' },
  risingStar: { emoji: '⭐', title: 'Rising Star' },
  weekendWarrior: { emoji: '🛡️', title: 'Weekend Warrior' },
  collaborator: { emoji: '🤝', title: 'Collaborator' },
  explorer: { emoji: '🌱', title: 'Explorer' },
};

/** Same idea as GitHub Wrapped: score each archetype against a threshold, strongest wins. */
export function persona({ events = [], langCount = 0, longestStreak = 0, stars = 0, newRepos = 0 }) {
  let night = 0, morning = 0, weekend = 0, collab = 0;
  for (const e of events) {
    const d = new Date(e.created_at); const h = d.getUTCHours(); const day = d.getUTCDay();
    if (h >= 22 || h < 5) night++;
    if (h >= 5 && h < 10) morning++;
    if (day === 0 || day === 6) weekend++;
    if (/PullRequest|IssueComment/.test(e.type)) collab++;
  }
  const n = events.length, enough = n >= 10;
  const scores = {
    nightOwl: enough ? night / n / 0.35 : 0,
    earlyBird: enough ? morning / n / 0.3 : 0,
    weekendWarrior: enough ? weekend / n / 0.4 : 0,
    collaborator: enough ? collab / n / 0.35 : 0,
    marathoner: longestStreak / 14,
    polyglot: langCount / 5,
    builder: newRepos / 8,
    risingStar: stars / 50,
  };
  const [key, score] = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  const id = score >= 1 ? key : 'explorer';
  return { id, ...PERSONAS[id] };
}
