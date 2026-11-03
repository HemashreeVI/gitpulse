import { useEffect, useState } from 'react';
import { gh, ghPages } from '../lib/gh.js';
import { diffFollowers, relationships } from '../lib/followers.js';
import { ErrorBox, Loading, SearchBar, ToolHead, avatarUrl } from '../components/ui.jsx';

const MAX_PAGES = 30; // 3,000 people per list keeps us inside the free API limit
const key = (login) => `gp:followers:${login.toLowerCase()}`;

function readSnap(login) { try { return JSON.parse(localStorage.getItem(key(login)) || 'null'); } catch { return null; } }
function writeSnap(login, followers) { try { localStorage.setItem(key(login), JSON.stringify({ at: new Date().toISOString(), followers })); } catch { /* full/private */ } }

function People({ list, empty }) {
  const [all, setAll] = useState(false);
  if (!list.length) return <p className="muted empty">{empty}</p>;
  const shown = all ? list : list.slice(0, 60);
  return (
    <>
      <ul className="people">
        {shown.map((u) => (
          <li key={u}><a href={`https://github.com/${u}`} target="_blank" rel="noreferrer"><img src={avatarUrl(u, 64)} alt="" loading="lazy" width="32" height="32" />@{u}</a></li>
        ))}
      </ul>
      {list.length > shown.length && <button type="button" className="btn" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </>
  );
}

export default function Followers({ args }) {
  const [res, setRes] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('changes');

  const load = async (name) => {
    setBusy(true); setError(null);
    try {
      const user = await gh(`/users/${name.replace(/^@/, '')}`);
      const [fol, ing] = await Promise.all([ghPages(`/users/${user.login}/followers`, MAX_PAGES), ghPages(`/users/${user.login}/following`, MAX_PAGES)]);
      const followers = fol.items.map((u) => u.login), following = ing.items.map((u) => u.login);
      const prev = readSnap(user.login);
      const diff = prev ? diffFollowers(prev.followers, followers) : null;
      if (fol.complete) writeSnap(user.login, followers);
      setRes({ user, followers, following, prev, diff, rel: relationships(followers, following), partial: !fol.complete || !ing.complete });
      setTab(prev ? 'changes' : 'back');
      location.hash = `/followers/${user.login}`;
    } catch (e) { setError(e); setRes(null); }
    setBusy(false);
  };
  useEffect(() => { if (args[0]) load(args[0]); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tabs = res && [
    { id: 'changes', label: 'Since last check', n: res.diff ? res.diff.gained.length + res.diff.lost.length : null },
    { id: 'back', label: 'Don’t follow you back', n: res.rel.notFollowingBack.length },
    { id: 'fans', label: 'Fans you don’t follow', n: res.rel.fans.length },
    { id: 'mutuals', label: 'Mutuals', n: res.rel.mutuals.length },
  ];

  return (
    <section className="tool">
      <ToolHead icon="👀" title="Follower Watch">See who doesn’t follow you back, spot new fans, and — every time you come back — exactly who followed and who unfollowed.</ToolHead>
      <SearchBar prefix="github.com/" placeholder="username" initial={args[0] || ''} button="Check" onSubmit={load} busy={busy} examples={['HemashreeVI']} />
      <ErrorBox error={error} />
      {busy && <Loading text="Counting your people…" />}

      {res && !busy && (
        <>
          <div className="follow-summary">
            <img src={res.user.avatar_url} alt="" width="64" height="64" />
            <div className="nums">
              <p><b>{res.user.followers.toLocaleString('en-US')}</b> followers</p>
              <p><b>{res.user.following.toLocaleString('en-US')}</b> following</p>
              <p><b>{res.rel.mutuals.length.toLocaleString('en-US')}</b> mutuals</p>
            </div>
          </div>
          {res.partial && <p className="note-box">This account is big, so only the first {MAX_PAGES * 100} people of each list were checked.</p>}

          <div className="tabs" role="tablist">
            {tabs.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
                {t.label}{t.n !== null && <span className="count">{t.n}</span>}
              </button>
            ))}
          </div>

          <div className="tab-panel" role="tabpanel">
            {tab === 'changes' && (res.diff ? (
              <>
                <p className="muted">Compared with your last check on {new Date(res.prev.at).toLocaleString()}.</p>
                <h3>🎉 New followers ({res.diff.gained.length})</h3>
                <People list={res.diff.gained} empty="No new followers since last time." />
                <h3>👋 Unfollowed you ({res.diff.lost.length})</h3>
                <People list={res.diff.lost} empty="Nobody unfollowed. 💪" />
              </>
            ) : (
              <div className="first-time">
                <p><b>First check saved ✔</b> Come back any time on this device and you’ll see exactly who followed and who unfollowed since now.</p>
              </div>
            ))}
            {tab === 'back' && <People list={res.rel.notFollowingBack} empty="Everyone you follow follows you back. Rare!" />}
            {tab === 'fans' && <People list={res.rel.fans} empty="You follow back all your followers." />}
            {tab === 'mutuals' && <People list={res.rel.mutuals} empty="No mutuals yet." />}
          </div>

          <div className="setup slim">
            <h2>📬 Get a weekly email instead</h2>
            <p className="muted">Checks here are saved only in this browser. For a report every Monday — straight to your inbox — add the free GitPulse Action to your profile repo.</p>
            <a className="btn primary" href={`#/card/${res.user.login}`}>Set up the weekly report →</a>
          </div>
        </>
      )}
    </section>
  );
}
