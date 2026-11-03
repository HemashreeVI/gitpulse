import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../action/index.mjs';

function mockGitHub({ followers = ['a', 'b'] } = {}) {
  const calls = [];
  const json = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body, auth: init.headers?.Authorization });
    if (url.startsWith('https://avatars')) return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { 'content-type': 'image/png' } });
    const path = url.replace('https://api.github.com', '');
    if (path === '/graphql') return json({ data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: [{ date: '2026-01-01', contributionCount: 4 }] }] } } } } });
    if (path === '/users/hema') return json({ login: 'hema', name: 'Hema', followers: 2, public_repos: 1, avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' });
    if (path.startsWith('/users/hema/repos')) return json([{ fork: false, language: 'Rust', stargazers_count: 7, created_at: '2020-01-01T00:00:00Z' }]);
    if (path.startsWith('/users/hema/events')) return json([]);
    if (path.startsWith('/users/hema/followers')) return json(followers.map((login) => ({ login })));
    if (path === '/repos/hema/hema/issues') return json({ html_url: 'https://github.com/hema/hema/issues/1' });
    return new Response('nope', { status: 404 });
  };
  return { fetchImpl, calls };
}

const env = (extra) => ({ INPUT_TOKEN: 't0k', INPUT_USERNAME: 'hema', GITHUB_REPOSITORY: 'hema/hema', ...extra });

test('card mode writes an SVG with an embedded avatar', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'gp-'));
  const { fetchImpl, calls } = mockGitHub();
  const out = await run({ env: env({ INPUT_MODE: 'card', INPUT_THEME: 'forest', INPUT_CARD_PATH: 'img/card.svg' }), fetchImpl, cwd, log: () => {} });
  const svg = await readFile(join(cwd, 'img/card.svg'), 'utf8');
  assert.ok(out.card.endsWith('img/card.svg'));
  assert.match(svg, /data:image\/png;base64,iVBORw==/);
  assert.match(svg, /#0b1f14/); // forest theme
  assert.ok(calls.some((c) => c.url.endsWith('/graphql') && c.auth === 'Bearer t0k'));
});

test('followers mode: first run starts tracking, second run reports the diff', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'gp-'));
  let gh = mockGitHub({ followers: ['a', 'b'] });
  const first = await run({ env: env({ INPUT_MODE: 'followers' }), fetchImpl: gh.fetchImpl, cwd, log: () => {} });
  assert.equal(first.issue, 'https://github.com/hema/hema/issues/1');
  assert.match(gh.calls.find((c) => c.method === 'POST').body, /tracking started/);

  gh = mockGitHub({ followers: ['b', 'c'] });
  const second = await run({ env: env({ INPUT_MODE: 'followers' }), fetchImpl: gh.fetchImpl, cwd, log: () => {} });
  assert.equal(second.gained, 1);
  assert.equal(second.lost, 1);
  const body = JSON.parse(gh.calls.find((c) => c.method === 'POST').body);
  assert.equal(body.title, '👀 Followers: +1 / -1');
  assert.match(body.body, /cc @hema/);
  const snap = JSON.parse(await readFile(join(cwd, '.gitpulse/followers.json'), 'utf8'));
  assert.deepEqual(snap.followers, ['b', 'c']);
});

test('followers mode: no issue when nothing changed', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'gp-'));
  await mkdir(join(cwd, '.gitpulse'));
  await writeFile(join(cwd, '.gitpulse/followers.json'), JSON.stringify({ at: '2026-01-01T00:00:00Z', followers: ['a', 'b'] }));
  const gh = mockGitHub({ followers: ['a', 'b'] });
  const out = await run({ env: env({ INPUT_MODE: 'followers' }), fetchImpl: gh.fetchImpl, cwd, log: () => {} });
  assert.equal(out.issue, undefined);
  assert.ok(!gh.calls.some((c) => c.method === 'POST'));
});

test('bad inputs fail clearly', async () => {
  const { fetchImpl } = mockGitHub();
  await assert.rejects(run({ env: env({ INPUT_MODE: 'nope' }), fetchImpl, log: () => {} }), /Unknown mode/);
  await assert.rejects(run({ env: env({ INPUT_THEME: 'pink' }), fetchImpl, log: () => {} }), /Unknown theme/);
});
