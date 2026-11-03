import { useEffect, useState } from 'react';
import Home from './tools/Home.jsx';
import StarChart from './tools/StarChart.jsx';
import DevCard from './tools/DevCard.jsx';
import Roast from './tools/Roast.jsx';
import Followers from './tools/Followers.jsx';
import { getToken, onRate, setToken } from './lib/gh.js';
import { TOOLS } from './tools/meta.js';



/** #/tool/arg/arg… — hash routing so GitHub Pages never 404s and every result has a shareable link. */
function parseHash() {
  const [tool = '', ...rest] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
  return { tool, args: rest.filter(Boolean) };
}

function Settings({ onClose }) {
  const [t, setT] = useState(getToken);
  return (
    <div className="settings" role="dialog" aria-label="GitHub token">
      <p><b>Optional GitHub token</b></p>
      <p className="muted">Raises the limit from 60 to 5,000 requests an hour. Create one at <a href="https://github.com/settings/tokens/new?description=GitPulse" target="_blank" rel="noreferrer">github.com/settings/tokens</a> with <b>no scopes</b> ticked. It stays in this tab and is only sent to GitHub.</p>
      <input type="password" value={t} onChange={(e) => setT(e.target.value.trim())} placeholder="ghp_…" aria-label="Token" />
      <div className="row">
        <button type="button" className="btn primary" onClick={() => { setToken(t); onClose(); }}>Save</button>
        <button type="button" className="btn" onClick={() => { setToken(''); setT(''); onClose(); }}>Clear</button>
      </div>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const [rate, setRate] = useState(null);
  const [settings, setSettings] = useState(false);

  useEffect(() => {
    const on = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    addEventListener('hashchange', on);
    const off = onRate(setRate);
    return () => { removeEventListener('hashchange', on); off(); };
  }, []);

  const tool = TOOLS.find((t) => t.id === route.tool);
  useEffect(() => { document.title = tool ? `${tool.name} · GitPulse` : 'GitPulse — check your GitHub’s pulse'; }, [tool]);

  const View = { stars: StarChart, card: DevCard, roast: Roast, followers: Followers }[route.tool] || Home;

  return (
    <div className="app" style={{ '--tool': tool?.color || '#ff4fd8' }}>
      <header className="top">
        <a href="#/" className="logo"><img src="./favicon.svg" alt="" width="28" height="28" /> Git<span>Pulse</span></a>
        <nav aria-label="Tools">
          {TOOLS.map((t) => (
            <a key={t.id} href={`#/${t.id}`} className={t.id === route.tool ? 'on' : ''} aria-current={t.id === route.tool ? 'page' : undefined}>
              <span aria-hidden="true">{t.icon}</span><span className="nav-name">{t.name}</span>
            </a>
          ))}
        </nav>
        <button type="button" className="gear" onClick={() => setSettings((s) => !s)} aria-label="Token settings" aria-expanded={settings}>⚙️</button>
        {settings && <Settings onClose={() => setSettings(false)} />}
      </header>
      <main key={route.tool}><View args={route.args} /></main>
      <footer className="foot">
        <span>Free · no login · runs in your browser</span>
        {rate?.limit ? <span className={rate.remaining < 10 ? 'warn' : ''}>API: {rate.remaining}/{rate.limit} left</span> : null}
        <a href="https://github.com/HemashreeVI/gitpulse" target="_blank" rel="noreferrer">⭐ Star on GitHub</a>
      </footer>
    </div>
  );
}
