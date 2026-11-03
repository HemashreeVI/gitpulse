// Repo Roast: pure rules over repo metadata, README text, file tree and recent commits.
// Every finding has a mild and a spicy line plus a real fix, so the joke is also useful.

import { daysBetween } from './shared.js';

const LAZY_MSG = /^(update|updated|fix|fixed|fixes|wip|changes|change|stuff|asdf+|test|testing|commit|final|final final|minor|done|ok|\.+|-+|save|edit|edits|misc|tmp|temp|work|new|lol|idk|bug fix|bugfix|small fix|first commit|initial commit|update readme\.md|update [\w.-]+)$/i;

const has = (paths, re) => paths.some((p) => re.test(p));

/**
 * @param {object} input
 * @param {object} input.repo      GET /repos/:o/:r
 * @param {string|null} input.readme  decoded README text, null if none
 * @param {string[]|null} input.paths  file paths from the git tree (null if unavailable)
 * @param {string[]} input.commits  recent commit messages (first line)
 * @param {number|null} input.commitCount
 * @param {Date} input.now
 */
export function roastRepo({ repo, readme = null, paths = null, commits = [], commitCount = null, now = new Date() }) {
  const f = [];
  const add = (id, penalty, mild, spicy, fix) => f.push({ id, penalty, mild, spicy, fix });
  const age = daysBetween(repo.pushed_at || repo.updated_at, now);
  const created = daysBetween(repo.created_at, now);
  const stars = repo.stargazers_count || 0;

  // ── README ─────────────────────────────────────────
  if (readme === null) {
    add('no-readme', 18, 'There’s no README. Visitors have to guess what this is.', 'No README? Bold move. Your repo has the same energy as a box labelled “stuff”.', 'Add a README.md: what it is, a screenshot, and how to run it.');
  } else {
    const text = readme.replace(/<!--[\s\S]*?-->/g, '').trim();
    const lines = text.split('\n').filter((l) => l.trim()).length;
    if (text.length < 300) {
      add('tiny-readme', 12, `Your README is ${lines} line${lines === 1 ? '' : 's'} long. Tell people a bit more.`, `Your README is ${lines} line${lines === 1 ? '' : 's'}. Haiku have more documentation.`, 'Write 3 short sections: What it does · How to install · How to use.');
    } else {
      if (!/install|getting started|setup|set up|npm i|pip install|usage|how to run|quick ?start/i.test(text)) add('no-install', 7, 'The README never says how to install or run it.', 'Great README. Shame nobody will ever get it running.', 'Add a “Getting started” section with the exact commands.');
      if (!/!\[|<img|\.gif|\.png|\.jpe?g|\.webp|\.svg/i.test(text)) add('no-visuals', 6, 'No screenshots or GIFs in the README.', 'Not one screenshot. Are we supposed to *imagine* the UI?', 'Add a screenshot or GIF right under the title — it’s the #1 thing that earns stars.');
    }
    if (/^#\s*(project|untitled|my[- ]?app|test|demo)\s*$/im.test(text) || /create react app|bootstrapped with \[?create/i.test(text)) add('template-readme', 8, 'The README still looks like a template.', 'The README still says “This project was bootstrapped with Create React App”. So was everyone’s, in 2019.', 'Replace the template text with your own description.');
  }

  // ── Metadata ───────────────────────────────────────
  if (!repo.description) add('no-description', 6, 'No description in the About section.', 'No description. Mysterious. Unclickable.', 'Click ⚙️ next to “About” and write one line about what it does.');
  if (!repo.license) add('no-license', 7, 'There’s no license, so legally nobody can reuse it.', 'No license — so technically even *you* are scared to use this.', 'Add a LICENSE file (MIT is the easy default).');
  if (!repo.topics || repo.topics.length === 0) add('no-topics', 4, 'No topics, so it’s harder to discover.', 'Zero topics. Search engines walk right past it.', 'Add 4–6 topics (language, framework, what it does).');
  const webby = /JavaScript|TypeScript|HTML|CSS|Vue|Svelte|Astro/.test(repo.language || '');
  if (webby && !repo.homepage) add('no-demo', 6, 'It looks like a web project but there’s no live demo link.', 'A web app with no live link. Recruiters will not run `npm install`. They just won’t.', 'Deploy it (GitHub Pages / Vercel / Netlify) and put the link in “About”.');

  // ── Activity ───────────────────────────────────────
  if (age > 730) add('fossil', 12, `Last update was ${Math.round(age / 365)} years ago.`, `Last push was ${Math.round(age / 365)} years ago. This repo is now classified as a fossil. 🦴`, 'Ship one small update, or archive the repo so people know its status.');
  else if (age > 365) add('stale', 8, 'No updates for over a year.', 'Untouched for over a year. The dependencies have dependencies with CVEs now.', 'Update dependencies and push a small fix, or archive it.');
  else if (age > 180) add('quiet', 4, 'Quiet for 6+ months.', 'Six months of silence. Is this repo… okay?', 'Add a roadmap or a “status” line to the README.');
  if (repo.open_issues_count > 20 && repo.open_issues_count > stars / 4) add('issues', 7, `${repo.open_issues_count} open issues are waiting.`, `${repo.open_issues_count} open issues. That’s not a backlog, that’s a lifestyle.`, 'Label, close duplicates, and add a “good first issue” or two.');
  if (commitCount !== null && commitCount <= 2 && created > 3) add('one-commit', 8, `Only ${commitCount} commit${commitCount === 1 ? '' : 's'} in the whole history.`, `${commitCount} commit${commitCount === 1 ? '' : 's'} total. You built it locally and uploaded it like a zip file, didn’t you.`, 'Commit in small steps — history is part of your portfolio.');

  // ── Commit messages ────────────────────────────────
  if (commits.length >= 5) {
    const lazy = commits.filter((m) => LAZY_MSG.test(m.trim()));
    const share = lazy.length / commits.length;
    if (share >= 0.4) {
      const ex = [...new Set(lazy.map((m) => m.trim()))].slice(0, 3).map((m) => `“${m}”`).join(', ');
      add('lazy-commits', 9, `${Math.round(share * 100)}% of recent commit messages say almost nothing (${ex}).`, `${Math.round(share * 100)}% of your commits are ${ex}. Future you is going to read this and cry.`, 'Write what changed and why: “Add dark mode toggle to header”.');
    }
  }

  // ── Files ──────────────────────────────────────────
  if (paths) {
    if (has(paths, /(^|\/)node_modules\//)) add('node-modules', 15, 'node_modules is committed to the repo.', 'You committed node_modules. The heaviest object in the known universe, now in your repo.', 'Add node_modules/ to .gitignore and `git rm -r --cached node_modules`.');
    if (has(paths, /(^|\/)\.env(\.local|\.production)?$/)) add('dotenv', 18, 'A .env file is committed — it may contain secrets.', 'You committed .env. Somewhere, a bot is already using your API key. 🔑', 'Delete it, rotate every key in it, and add .env to .gitignore.');
    if (has(paths, /(^|\/)\.DS_Store$/)) add('ds-store', 3, '.DS_Store files slipped in.', '.DS_Store spotted. We know you use a Mac. 🍎', 'Add .DS_Store to .gitignore and remove them.');
    if (has(paths, /(^|\/)__pycache__\//) || has(paths, /\.pyc$/)) add('pycache', 4, '__pycache__ files are committed.', '__pycache__ committed. Python’s crumbs are all over the floor.', 'Add __pycache__/ and *.pyc to .gitignore.');
    if (!has(paths, /^\.gitignore$/)) add('no-gitignore', 5, 'There’s no .gitignore.', 'No .gitignore. Living dangerously.', 'Add a .gitignore for your language (github.com/github/gitignore).');
    if (!has(paths, /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.\w+$|(^|\/)test_\w+\.py$/i)) add('no-tests', 7, 'No tests found.', 'No tests. You test in production, like a true hero.', 'Add even 3 tests for the core logic, and a CI badge to show it off.');
    if (!has(paths, /^\.github\/workflows\/.+\.ya?ml$/)) add('no-ci', 4, 'No CI workflow.', 'No GitHub Actions. Every push is a leap of faith.', 'Add a workflow that installs and runs your tests on every push.');
    const root = paths.filter((p) => !p.includes('/')).length;
    if (root > 30) add('messy-root', 4, `${root} files sit in the root folder.`, `${root} files in the root folder. It looks like my Downloads folder.`, 'Move source into src/, docs into docs/, and keep the root tidy.');
    if (has(paths, /(^|\/)(final|copy|new|old|backup)[\w ()-]*\.\w+$/i) || has(paths, /\((\d|copy)\)\.\w+$/i)) add('copy-files', 4, 'There are files named like “final”, “copy” or “old”.', 'I see “final_v2_REAL.js”. Git *is* version control, you know.', 'Delete the copies — git history already keeps old versions.');
  }

  // ── Score ──────────────────────────────────────────
  const penalty = f.reduce((s, x) => s + x.penalty, 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const grade = score >= 92 ? 'S' : score >= 80 ? 'A' : score >= 65 ? 'B' : score >= 50 ? 'C' : score >= 35 ? 'D' : 'F';

  const praise = [];
  if (stars >= 1000) praise.push(`${stars.toLocaleString('en-US')} stars. Okay, people clearly love this.`);
  else if (stars >= 100) praise.push(`${stars} stars — real humans use this.`);
  if (readme && readme.length > 2500) praise.push('That README is genuinely thorough.');
  if (paths && has(paths, /^\.github\/workflows\//) && has(paths, /(^|\/)(tests?|__tests__)\/|\.test\.\w+$/)) praise.push('Tests *and* CI. Respect.');
  if (age < 14) praise.push('Pushed in the last two weeks — alive and kicking.');
  if (repo.license && repo.homepage) praise.push('License and live demo — the professional combo.');

  const VERDICT = {
    S: ['Honestly? Hard to roast. This repo is clean.', 'I came here to roast and left inspired. Disgusting.'],
    A: ['Strong repo with a couple of easy fixes.', 'Annoyingly good. A few crumbs, but fine.'],
    B: ['Solid base — polish the details and it shines.', 'It works, it’s fine, it’s… a B. Like your 10th-grade chemistry.'],
    C: ['A few important things are missing.', 'Average. The repo equivalent of a microwave dinner.'],
    D: ['This needs some love before you share it.', 'This repo needs a hug and a stern talking-to.'],
    F: ['Lots to fix — start with the top three.', 'I’ve seen better organised crime scenes. 🚨'],
  };
  f.sort((a, b) => b.penalty - a.penalty);
  return { score, grade, verdict: { mild: VERDICT[grade][0], spicy: VERDICT[grade][1] }, findings: f, praise };
}
