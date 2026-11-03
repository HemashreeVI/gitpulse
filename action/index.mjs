// GitPulse GitHub Action: writes the Dev Card SVG and/or a weekly follower report.
// Plain Node 20 (built-in fetch), no dependencies — it imports the same pure modules as the website.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gatherCardData } from '../src/lib/cardData.js';
import { renderCard, THEMES } from '../src/lib/card.js';
import { weeklyReport } from '../src/lib/followers.js';

const API = 'https://api.github.com';

export async function run({ env = process.env, fetchImpl = fetch, cwd = process.cwd(), log = console.log } = {}) {
  const input = (name, fallback = '') => (env[`INPUT_${name.toUpperCase().replace(/[ -]/g, '_')}`] ?? fallback).trim() || fallback;
  const token = input('token');
  const login = input('username') || env.GITHUB_REPOSITORY_OWNER;
  const mode = input('mode', 'card');
  if (!login) throw new Error('No username: set the `username` input.');
  if (!['card', 'followers', 'both'].includes(mode)) throw new Error(`Unknown mode "${mode}" (use card, followers or both).`);

  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'gitpulse-action', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const api = async (path, init = {}) => {
    const res = await fetchImpl(`${API}${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } });
    if (!res.ok) throw new Error(`GitHub API ${res.status} for ${path}: ${(await res.text()).slice(0, 200)}`);
    return res.json();
  };
  const outputs = {};

  if (mode === 'card' || mode === 'both') {
    const theme = input('theme', 'midnight');
    if (!THEMES[theme]) throw new Error(`Unknown theme "${theme}". Use one of: ${Object.keys(THEMES).join(', ')}.`);
    const calendar = async (user) => {
      if (!token) return null;
      const q = 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}';
      const json = await api('/graphql', { method: 'POST', body: JSON.stringify({ query: q, variables: { login: user } }) });
      const weeks = json?.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
      return weeks ? weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))) : null;
    };
    // README images are proxied by GitHub and can't load external URLs inside an SVG, so embed the avatar.
    const avatar = async (url) => {
      const res = await fetchImpl(`${url}${url.includes('?') ? '&' : '?'}s=128`);
      const type = res.headers.get('content-type') || 'image/png';
      return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`;
    };
    const data = await gatherCardData(login, { api, calendar, avatar });
    const svg = renderCard(data, { theme, animate: input('animate', 'true') !== 'false' });
    const out = resolve(cwd, input('card-path', 'gitpulse-card.svg'));
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, svg);
    outputs.card = out;
    log(`✔ Dev Card written to ${out} (${data.persona.emoji} ${data.persona.title}, ${data.stars} stars)`);
  }

  if (mode === 'followers' || mode === 'both') {
    const followers = [];
    for (let page = 1; page <= 50; page++) {
      const batch = await api(`/users/${login}/followers?per_page=100&page=${page}`);
      followers.push(...batch.map((u) => u.login));
      if (batch.length < 100) break;
    }
    const file = resolve(cwd, input('snapshot-path', '.gitpulse/followers.json'));
    let prev = null;
    try { prev = JSON.parse(await readFile(file, 'utf8')); } catch { /* first run */ }
    const at = new Date().toISOString();
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, `${JSON.stringify({ login, at, followers: followers.sort((a, b) => a.localeCompare(b)) }, null, 2)}\n`);

    const repo = env.GITHUB_REPOSITORY;
    let issue;
    if (!prev) {
      issue = { title: '👀 GitPulse follower tracking started', body: `Tracking **${followers.length}** followers of @${login} from now on.\n\nYou’ll get a report here after each run (new followers and unfollows).` };
    } else {
      const r = weeklyReport({ login, prev: prev.followers, curr: followers, at, prevAt: prev.at });
      outputs.gained = r.gained.length; outputs.lost = r.lost.length;
      issue = (r.gained.length || r.lost.length || input('report-unchanged', 'false') === 'true') ? { title: r.title, body: `${r.body}\n\ncc @${login}` } : null;
      log(`✔ Followers: ${followers.length} (+${r.gained.length} / -${r.lost.length})`);
    }
    if (issue && repo && input('issue', 'true') !== 'false') {
      const made = await api(`/repos/${repo}/issues`, { method: 'POST', body: JSON.stringify(issue) });
      outputs.issue = made.html_url;
      log(`✔ Report issue: ${made.html_url}`);
    }
  }

  if (env.GITHUB_OUTPUT) {
    await writeFile(env.GITHUB_OUTPUT, Object.entries(outputs).map(([k, v]) => `${k}=${v}`).join('\n') + '\n', { flag: 'a' });
  }
  return outputs;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((e) => { console.error(`::error::${e.message}`); process.exit(1); });
}
