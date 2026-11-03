import { useEffect, useMemo, useState } from 'react';
import { contributionDays, gh, toDataUri } from '../lib/gh.js';
import { gatherCardData } from '../lib/cardData.js';
import { THEMES, renderCard } from '../lib/card.js';
import { CopyButton, ErrorBox, Loading, SearchBar, ToolHead, download } from '../components/ui.jsx';

const CARD_CRON = '17 5 * * *';
const FOLLOW_CRON = '23 6 * * 1';

export function workflowYaml({ card, followers, theme }) {
  const crons = [card && `    - cron: "${CARD_CRON}"   # Dev Card: every day`, followers && `    - cron: "${FOLLOW_CRON}"   # Follower report: every Monday`].filter(Boolean);
  const mode = card && followers
    ? `\${{ (github.event.schedule == '${FOLLOW_CRON}' || github.event_name == 'workflow_dispatch') && 'both' || 'card' }}`
    : card ? 'card' : 'followers';
  return `name: GitPulse
on:
  schedule:
${crons.join('\n')}
  workflow_dispatch:

permissions:
  contents: write${followers ? '\n  issues: write' : ''}

jobs:
  gitpulse:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: HemashreeVI/gitpulse@v1
        with:
          mode: ${mode}${card ? `\n          theme: ${theme}` : ''}
`;
}

export default function DevCard({ args }) {
  const [login, setLogin] = useState(args[0] || '');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(args[1] && THEMES[args[1]] ? args[1] : 'midnight');
  const [opts, setOpts] = useState({ card: true, followers: true });

  const load = async (name) => {
    setBusy(true); setError(null); setLogin(name);
    try {
      const d = await gatherCardData(name.replace(/^@/, ''), { api: (p) => gh(p), calendar: contributionDays, avatar: (u) => toDataUri(`${u}${u.includes('?') ? '&' : '?'}s=128`) });
      setData(d);
      location.hash = `/card/${d.login}`;
    } catch (e) { setError(e); setData(null); }
    setBusy(false);
  };
  useEffect(() => { if (args[0]) load(args[0]); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const svg = useMemo(() => (data ? renderCard(data, { theme }) : ''), [data, theme]);
  const src = svg && `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const yaml = workflowYaml({ ...opts, theme });
  const user = data?.login || login || 'your-username';
  const newFileUrl = `https://github.com/${user}/${user}/new/main?filename=.github/workflows/gitpulse.yml&value=${encodeURIComponent(yaml)}`;
  const md = '![My GitPulse card](./gitpulse-card.svg)';

  return (
    <section className="tool">
      <ToolHead icon="🪪" title="Dev Card">A live profile card for your GitHub README — stars, followers, streak, languages and your developer personality. Updates itself every day.</ToolHead>
      <SearchBar prefix="github.com/" placeholder="username" initial={args[0] || ''} button="Make my card" onSubmit={load} busy={busy} examples={['torvalds', 'sindresorhus', 'HemashreeVI']} />
      <ErrorBox error={error} />
      {busy && <Loading text="Reading your profile…" />}

      {data && !busy && (
        <>
          <div className="themes" role="radiogroup" aria-label="Theme">
            {Object.entries(THEMES).map(([k, t]) => (
              <button key={k} type="button" role="radio" aria-checked={theme === k} className={theme === k ? 'on' : ''} onClick={() => setTheme(k)}>
                <i style={{ background: `linear-gradient(135deg, ${t.bg1}, ${t.bg2})`, borderColor: t.accent }} />{k}
              </button>
            ))}
          </div>
          <div className="card-stage"><img key={theme} src={src} alt={`${data.name}'s GitPulse dev card`} width="495" height="245" /></div>
          <div className="actions">
            <button type="button" className="btn" onClick={() => download(new Blob([svg], { type: 'image/svg+xml' }), 'gitpulse-card.svg')}>⬇ Download SVG</button>
            <CopyButton text={`${location.origin}${location.pathname}#/card/${data.login}/${theme}`} label="🔗 Share link" />
          </div>

          <div className="setup">
            <h2>Put it on your profile — auto-updating ✨</h2>
            <p className="muted">A free GitHub Action refreshes the card every day. Turn on the follower report too and GitHub emails you every Monday with who followed and who unfollowed.</p>
            <div className="toggles">
              <label><input type="checkbox" checked={opts.card} onChange={(e) => setOpts((o) => ({ ...o, card: e.target.checked || !o.followers }))} /> 🪪 Update my card daily</label>
              <label><input type="checkbox" checked={opts.followers} onChange={(e) => setOpts((o) => ({ ...o, followers: e.target.checked || !o.card }))} /> 👀 Weekly follower report (email)</label>
            </div>
            <ol className="steps">
              <li>
                <p><b>Open your profile repo</b> — <code>{user}/{user}</code>. Don’t have one? <a href="https://github.com/new" target="_blank" rel="noreferrer">Create a public repo</a> named exactly <code>{user}</code> and tick “Add a README”.</p>
              </li>
              <li>
                <p><b>Add the workflow.</b> This button opens GitHub with the file already filled in — just press <i>Commit changes</i>.</p>
                <div className="actions"><a className="btn primary" href={newFileUrl} target="_blank" rel="noreferrer">➕ Add workflow on GitHub</a><CopyButton text={yaml} label="Copy YAML" /></div>
                <pre className="code">{yaml}</pre>
              </li>
              <li><p><b>Run it once:</b> open the <i>Actions</i> tab → <i>GitPulse</i> → <i>Run workflow</i>. It commits <code>gitpulse-card.svg</code>{opts.followers ? ' and starts tracking followers' : ''}.</p></li>
              {opts.card && <li>
                <p><b>Show it in your README:</b></p>
                <div className="actions"><CopyButton text={md} label="Copy markdown" /></div>
                <pre className="code">{md}</pre>
              </li>}
            </ol>
          </div>
        </>
      )}
    </section>
  );
}
