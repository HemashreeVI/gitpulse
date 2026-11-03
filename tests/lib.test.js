import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pagesToFetch, seriesFromDates, seriesFromSamples, starsAt, milestones, growthStats, parseRepo } from '../src/lib/stars.js';
import { diffFollowers, relationships, weeklyReport } from '../src/lib/followers.js';
import { roastRepo } from '../src/lib/roast.js';
import { renderCard } from '../src/lib/card.js';
import { gatherCardData } from '../src/lib/cardData.js';
import { streaks, compact, persona } from '../src/lib/shared.js';

// ── stars ──
test('pagesToFetch: exact for small repos, sampled for big ones', () => {
  assert.deepEqual(pagesToFetch(250), { exact: true, pages: [1, 2, 3] });
  assert.deepEqual(pagesToFetch(0).pages, [1]);
  const big = pagesToFetch(90000);
  assert.equal(big.exact, false);
  assert.equal(big.pages[0], 1);
  assert.equal(big.pages.at(-1), 400);
  assert.ok(big.pages.length <= 12);
});

test('series + starsAt interpolation', () => {
  const s = seriesFromDates(['2024-01-03T00:00:00Z', '2024-01-01T00:00:00Z', '2024-01-02T00:00:00Z']);
  assert.deepEqual(s.map((p) => p.n), [1, 2, 3]);
  assert.equal(starsAt(s, +new Date('2023-12-31')), 0);
  assert.equal(starsAt(s, +new Date('2024-01-01T12:00:00Z')), 2); // 1.5 rounds to 2
  assert.equal(starsAt(s, +new Date('2030-01-01')), 3);
});

test('sampled series appends current total', () => {
  const s = seriesFromSamples({ 1: '2020-01-01T00:00:00Z', 3: '2021-01-01T00:00:00Z' }, 350, new Date('2022-01-01'));
  assert.deepEqual(s.map((p) => p.n), [1, 201, 350]);
});

test('milestones + growth', () => {
  const dates = Array.from({ length: 120 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString());
  const s = seriesFromDates(dates);
  assert.deepEqual(milestones(s).map((m) => m.n), [10, 50, 100]);
  const g = growthStats(s, Date.UTC(2024, 5, 1));
  assert.equal(g.total, 120);
  assert.ok(g.bestMonth.gain >= 29);
});

test('parseRepo accepts URLs and shorthand', () => {
  assert.deepEqual(parseRepo('facebook/react'), { owner: 'facebook', repo: 'react' });
  assert.deepEqual(parseRepo('https://github.com/HemashreeVI/devorbit/'), { owner: 'HemashreeVI', repo: 'devorbit' });
  assert.deepEqual(parseRepo('github.com/a-b/c.js.git'), { owner: 'a-b', repo: 'c.js' });
  assert.equal(parseRepo('just-a-name'), null);
});

// ── followers ──
test('diff + relationships are case-insensitive', () => {
  assert.deepEqual(diffFollowers(['Ann', 'bob'], ['ann', 'Cat']), { gained: ['Cat'], lost: ['bob'] });
  const r = relationships(['ann', 'bob'], ['Bob', 'dan']);
  assert.deepEqual(r.notFollowingBack, ['dan']);
  assert.deepEqual(r.fans, ['ann']);
  assert.deepEqual(r.mutuals, ['bob']);
});

test('weekly report markdown', () => {
  const r = weeklyReport({ login: 'me', prev: ['a', 'b'], curr: ['b', 'c', 'd'], at: '2026-11-03T00:00:00Z', prevAt: '2026-10-27T00:00:00Z' });
  assert.equal(r.title, '👀 Followers: +2 / -1');
  assert.match(r.body, /\*\*3\*\* followers \(\+1 since 2026-10-27\)/);
  assert.match(r.body, /\[@a\]\(https:\/\/github\.com\/a\)/);
});

// ── roast ──
const baseRepo = { name: 'x', description: 'd', license: { key: 'mit' }, topics: ['a'], homepage: 'https://x.dev', language: 'Python', stargazers_count: 3, open_issues_count: 0, created_at: '2025-01-01T00:00:00Z', pushed_at: '2026-10-30T00:00:00Z' };
const now = new Date('2026-11-03T00:00:00Z');
const goodReadme = '# X\n\n![shot](a.png)\n\n## Install\n\npip install x\n\n' + 'Lorem ipsum dolor sit amet. '.repeat(20);

test('roast: clean repo scores high', () => {
  const r = roastRepo({ repo: baseRepo, readme: goodReadme, paths: ['.gitignore', 'src/x.py', 'tests/test_x.py', '.github/workflows/ci.yml'], commits: ['Add parser', 'Fix crash on empty input', 'Write docs', 'Add CLI flags', 'Speed up loader'], commitCount: 40, now });
  assert.equal(r.findings.length, 0);
  assert.equal(r.grade, 'S');
});

test('roast: catches the classics', () => {
  const r = roastRepo({
    repo: { ...baseRepo, description: null, license: null, topics: [], homepage: null, language: 'JavaScript', pushed_at: '2023-01-01T00:00:00Z' },
    readme: '# my-app',
    paths: ['node_modules/a/index.js', '.env', 'final_v2.js', 'index.js'],
    commits: ['update', 'fix', 'asdf', 'Update README.md', 'wip', 'Add login page'],
    commitCount: 9, now,
  });
  const ids = r.findings.map((f) => f.id);
  for (const id of ['tiny-readme', 'no-description', 'no-license', 'no-topics', 'no-demo', 'fossil', 'lazy-commits', 'node-modules', 'dotenv', 'no-gitignore', 'no-tests', 'no-ci', 'copy-files']) assert.ok(ids.includes(id), id);
  assert.equal(r.grade, 'F');
  assert.equal(r.findings[0].id, 'dotenv'); // worst first
  assert.ok(r.findings[0].penalty >= r.findings.at(-1).penalty);
  assert.ok(r.findings.every((f) => f.mild && f.spicy && f.fix));
});

test('roast: missing README and unknown tree', () => {
  const r = roastRepo({ repo: baseRepo, readme: null, paths: null, now });
  assert.deepEqual(r.findings.map((f) => f.id), ['no-readme']);
});

// ── card ──
const cardData = { login: 'hema', name: 'Hema <script>', avatar: null, followers: 1234, stars: 56, repos: 23, contributions: 846, currentStreak: 6, longestStreak: 29, langs: [{ name: 'JavaScript', pct: 50, color: '#f1e05a' }, { name: 'Python', pct: 50, color: '#3572A5' }], persona: { emoji: '🦉', title: 'Night Owl' } };
test('card: valid-looking SVG with escaped text', () => {
  const svg = renderCard(cardData, { theme: 'neon' });
  assert.match(svg, /^<svg[^>]+width="495"/);
  assert.ok(svg.includes('Hema &lt;script&gt;'));
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('1.2k'));
  assert.ok(svg.includes('6 / 29d'));
  assert.ok(svg.trim().endsWith('</svg>'));
});
test('card: handles missing calendar', () => {
  const svg = renderCard({ ...cardData, contributions: null, currentStreak: null, langs: [] }, { animate: false });
  assert.ok(svg.includes('—'));
  assert.ok(!svg.includes('animation'));
});

test('gatherCardData with injected I/O', async () => {
  const api = async (p) => {
    if (p === '/users/hema') return { login: 'Hema', name: null, followers: 5, public_repos: 2, avatar_url: 'u' };
    if (p.includes('/repos')) return [{ fork: false, language: 'Go', stargazers_count: 4, created_at: '2026-05-01T00:00:00Z' }, { fork: true, language: 'C', stargazers_count: 99 }];
    if (p.includes('/events')) return [];
    throw new Error(p);
  };
  const d = await gatherCardData('hema', { api, calendar: async () => [{ date: '2026-11-02', count: 3 }, { date: '2026-11-03', count: 1 }], now: new Date('2026-11-03T12:00:00') });
  assert.equal(d.name, 'Hema');
  assert.equal(d.stars, 4);
  assert.deepEqual(d.langs.map((l) => l.name), ['Go']);
  assert.equal(d.contributions, 4);
  assert.equal(d.currentStreak, 2);
});

// ── shared ──
test('streaks + compact + persona', () => {
  const s = streaks([{ date: '2026-01-01', count: 1 }, { date: '2026-01-02', count: 1 }, { date: '2026-01-04', count: 1 }], '2026-01-05');
  assert.deepEqual(s, { total: 3, current: 1, longest: 2 });
  assert.equal(compact(999), '999');
  assert.equal(compact(1500), '1.5k');
  assert.equal(compact(12000), '12k');
  assert.equal(persona({ langCount: 9 }).id, 'polyglot');
  assert.equal(persona({}).id, 'explorer');
});
