import { useEffect, useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import { gh, lastPage } from '../lib/gh.js';
import { parseRepo } from '../lib/stars.js';
import { roastRepo } from '../lib/roast.js';
import { ErrorBox, Loading, SearchBar, ToolHead, download, CopyButton } from '../components/ui.jsx';

const GRADE_COLORS = { S: '#1ed760', A: '#7bd389', B: '#ffd166', C: '#ffa94d', D: '#ff6b3d', F: '#ff3355' };

/** Recursive tree for normal repos; for huge ones just the root + .github/workflows (much smaller download). */
async function filePaths(full, repo) {
  const branch = encodeURIComponent(repo.default_branch);
  try {
    if (repo.size < 50000) return (await gh(`/repos/${full}/git/trees/${branch}?recursive=1`)).tree.map((x) => x.path);
    const root = (await gh(`/repos/${full}/git/trees/${branch}`)).tree.map((x) => (x.type === 'tree' ? `${x.path}/` : x.path));
    const flows = await gh(`/repos/${full}/contents/.github/workflows`).then((l) => l.map((x) => x.path)).catch(() => []);
    return [...root, ...flows];
  } catch { return null; }
}

async function fetchRoast(input) {
  const ref = parseRepo(input);
  if (!ref) throw new Error('Use the owner/repo format, e.g. HemashreeVI/devorbit');
  const repo = await gh(`/repos/${ref.owner}/${ref.repo}`);
  const full = repo.full_name;
  const [readme, tree, commits, count] = await Promise.all([
    gh(`/repos/${full}/readme`, { accept: 'application/vnd.github.raw+json', text: true }).catch((e) => (e.kind === 'notFound' ? null : Promise.reject(e))),
    filePaths(full, repo),
    gh(`/repos/${full}/commits?per_page=30`).then((c) => c.map((x) => x.commit.message.split('\n')[0])).catch(() => []),
    gh(`/repos/${full}/commits?per_page=1`, { withMeta: true }).then(({ body, link }) => lastPage(link) ?? body.length).catch(() => null),
  ]);
  return { repo, result: roastRepo({ repo, readme, paths: tree, commits, commitCount: count }) };
}

export default function Roast({ args }) {
  const initial = args.length >= 2 ? `${args[0]}/${args[1]}` : '';
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [spicy, setSpicy] = useState(true);
  const shareRef = useRef(null);

  const load = async (input) => {
    setBusy(true); setError(null);
    try {
      const s = await fetchRoast(input);
      setState(s);
      location.hash = `/roast/${s.repo.full_name}`;
    } catch (e) { setError(e); setState(null); }
    setBusy(false);
  };
  useEffect(() => { if (initial) load(initial); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const r = state?.result;
  const mode = spicy ? 'spicy' : 'mild';
  const top = r ? r.findings.slice(0, 3) : [];
  const shareText = r && `My repo ${state.repo.full_name} got roasted 🔥 Grade: ${r.grade} (${r.score}/100)\n“${r.findings[0]?.[mode] || r.verdict[mode]}”\n\nRoast yours: ${location.origin}${location.pathname}#/roast`;

  const saveImage = async () => {
    try { download(await toBlob(shareRef.current, { pixelRatio: 1, width: 1080, height: 1350, cacheBust: true }), `roast-${state.repo.name}.png`); }
    catch { download(await toBlob(shareRef.current, { pixelRatio: 1, width: 1080, height: 1350, skipFonts: true }), `roast-${state.repo.name}.png`); }
  };

  return (
    <section className="tool">
      <ToolHead icon="🔥" title="Repo Roast">Paste a public repo and get a brutally honest review — README, commits, files, everything. Every roast comes with a real fix.</ToolHead>
      <SearchBar prefix="github.com/" placeholder="owner/repo" initial={initial} button="Roast it 🔥" onSubmit={load} busy={busy} examples={['HemashreeVI/devorbit', 'HemashreeVI/JarvisAI', 'HemashreeVI/github-wrapped']} />
      <ErrorBox error={error} />
      {busy && <Loading text="Reading every commit message… judging silently…" />}

      {r && !busy && (
        <>
          <div className="spice" role="radiogroup" aria-label="Spice level">
            <button type="button" role="radio" aria-checked={!spicy} className={!spicy ? 'on' : ''} onClick={() => setSpicy(false)}>🌶 Mild</button>
            <button type="button" role="radio" aria-checked={spicy} className={spicy ? 'on' : ''} onClick={() => setSpicy(true)}>🌶🌶🌶 Extra spicy</button>
          </div>

          <div className="verdict" style={{ '--g': GRADE_COLORS[r.grade] }}>
            <div className="grade" aria-label={`Grade ${r.grade}`}>{r.grade}</div>
            <div>
              <p className="repo-title"><a href={state.repo.html_url} target="_blank" rel="noreferrer">{state.repo.full_name}</a></p>
              <p className="score">{r.score}<small>/100</small></p>
              <p className="verdict-line">{r.verdict[mode]}</p>
            </div>
          </div>

          {r.findings.length > 0 && (
            <ol className="burns">
              {r.findings.map((f, i) => (
                <li key={f.id} style={{ animationDelay: `${i * 80}ms` }}>
                  <p className="burn">{f[mode]}</p>
                  <p className="fix"><b>Fix:</b> {f.fix}</p>
                  <span className="pts">−{f.penalty}</span>
                </li>
              ))}
            </ol>
          )}
          {r.praise.length > 0 && (
            <div className="praise"><h3>😇 In fairness…</h3><ul>{r.praise.map((p) => <li key={p}>{p}</li>)}</ul></div>
          )}

          <div className="actions">
            <button type="button" className="btn primary" onClick={saveImage}>⬇ Save roast image</button>
            <CopyButton text={shareText} label="📋 Copy for LinkedIn/X" />
            <CopyButton text={`${location.origin}${location.pathname}#/roast/${state.repo.full_name}`} label="🔗 Link" />
          </div>

          <div className="offscreen" aria-hidden="true">
            <div className="roast-card" ref={shareRef} style={{ '--g': GRADE_COLORS[r.grade] }}>
              <p className="rc-kicker">🔥 REPO ROAST</p>
              <p className="rc-repo">{state.repo.full_name}</p>
              <div className="rc-grade"><span>{r.grade}</span><b>{r.score}/100</b></div>
              <p className="rc-verdict">“{r.verdict[mode]}”</p>
              <ul className="rc-burns">{(top.length ? top : [{ id: 'none', [mode]: 'Nothing to roast. Annoying.' }]).map((f) => <li key={f.id}>{f[mode]}</li>)}</ul>
              <p className="rc-foot">Roast yours → <b>{location.host}{location.pathname.replace(/\/$/, '')}</b></p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
