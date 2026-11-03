// Follower snapshots and diffs — shared by the web app (localStorage) and the Action (a JSON file).

const lower = (s) => s.toLowerCase();

export function diffFollowers(prev = [], curr = []) {
  const before = new Set(prev.map(lower));
  const after = new Set(curr.map(lower));
  return {
    gained: curr.filter((u) => !before.has(lower(u))),
    lost: prev.filter((u) => !after.has(lower(u))),
  };
}

export function relationships(followers = [], following = []) {
  const fol = new Set(followers.map(lower));
  const ing = new Set(following.map(lower));
  return {
    notFollowingBack: following.filter((u) => !fol.has(lower(u))), // you follow them, they don't follow you
    fans: followers.filter((u) => !ing.has(lower(u))), // they follow you, you don't follow them
    mutuals: followers.filter((u) => ing.has(lower(u))),
  };
}

/** Markdown for the weekly issue the Action opens. */
export function weeklyReport({ login, prev, curr, at, prevAt }) {
  const { gained, lost } = diffFollowers(prev, curr);
  const link = (u) => `[@${u}](https://github.com/${u})`;
  const since = prevAt ? ` since ${prevAt.slice(0, 10)}` : '';
  const lines = [
    `## 👀 Follower report for @${login}`,
    '',
    `**${curr.length}** followers (${curr.length - prev.length >= 0 ? '+' : ''}${curr.length - prev.length}${since}).`,
    '',
    `### 🎉 New followers (${gained.length})`,
    gained.length ? gained.map((u) => `- ${link(u)}`).join('\n') : '_None this time._',
    '',
    `### 👋 Unfollowed (${lost.length})`,
    lost.length ? lost.map((u) => `- ${link(u)}`).join('\n') : '_Nobody left. Nice!_',
    '',
    `<sub>Generated ${at.slice(0, 10)} by [GitPulse](https://hemashreevi.github.io/gitpulse/).</sub>`,
  ];
  return { title: `👀 Followers: +${gained.length} / -${lost.length}`, body: lines.join('\n'), gained, lost };
}
