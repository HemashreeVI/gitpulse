// Collects everything the Dev Card needs. I/O is injected so the same code runs in the
// browser (public API + community calendar) and in the GitHub Action (token + GraphQL).

import { languageShare, localISODate, persona, streaks } from './shared.js';

/**
 * @param {string} login
 * @param {object} io
 * @param {(path:string)=>Promise<any>} io.api         GitHub REST GET returning JSON
 * @param {(login:string)=>Promise<{date,count}[]|null>} io.calendar
 * @param {(url:string)=>Promise<string>} [io.avatar]  turn avatar URL into a data URI
 * @param {Date} [io.now]
 */
export async function gatherCardData(login, { api, calendar, avatar = async (u) => u, now = new Date() }) {
  const user = await api(`/users/${login}`);
  const [repos, events, days] = await Promise.all([
    collect(api, `/users/${user.login}/repos?type=owner&sort=pushed`, 3),
    collect(api, `/users/${user.login}/events/public`, 2).catch(() => []),
    calendar(user.login).catch(() => null),
  ]);
  const own = repos.filter((r) => !r.fork);
  const stars = own.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const langs = languageShare(own);
  const st = days ? streaks(days, localISODate(now)) : null;
  const yearAgo = new Date(now); yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const newRepos = own.filter((r) => new Date(r.created_at) >= yearAgo).length;
  return {
    login: user.login,
    name: user.name || user.login,
    avatar: await avatar(user.avatar_url).catch(() => user.avatar_url),
    followers: user.followers || 0,
    repos: user.public_repos || 0,
    stars,
    langs,
    contributions: st ? st.total : null,
    currentStreak: st ? st.current : null,
    longestStreak: st ? st.longest : null,
    persona: persona({ events, langCount: langs.length, longestStreak: st ? st.longest : 0, stars, newRepos }),
  };
}

async function collect(api, path, maxPages) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    let batch;
    try { batch = await api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`); }
    catch (e) { if (page === 1) throw e; break; }
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}
