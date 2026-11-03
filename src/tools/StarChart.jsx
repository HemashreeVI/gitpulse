import { useEffect, useRef, useState } from 'react';
import { gh } from '../lib/gh.js';
import { growthStats, milestones, pagesToFetch, parseRepo, seriesFromDates, seriesFromSamples } from '../lib/stars.js';
import { COLORS, DRAW_MS, FORMATS, HOLD_MS, drawFrame, prepare } from '../lib/starCanvas.js';
import { compact } from '../lib/shared.js';
import { CopyButton, ErrorBox, Loading, ToolHead, download } from '../components/ui.jsx';

const STAR_JSON = 'application/vnd.github.star+json';

async function loadRepo({ owner, repo }) {
  const info = await gh(`/repos/${owner}/${repo}`);
  const total = info.stargazers_count;
  const label = info.full_name;
  if (!total) return { label, total: 0, series: [], milestones: [], exact: true };
  const plan = pagesToFetch(total);
  const pages = await Promise.all(plan.pages.map((p) => gh(`/repos/${info.full_name}/stargazers?per_page=100&page=${p}`, { accept: STAR_JSON }).then((b) => [p, b])));
  const series = plan.exact
    ? seriesFromDates(pages.flatMap(([, b]) => b.map((x) => x.starred_at)))
    : seriesFromSamples(Object.fromEntries(pages.filter(([, b]) => b[0]).map(([p, b]) => [p, b[0].starred_at])), total, new Date());
  return { label, total, series, milestones: milestones(series), exact: plan.exact, stats: growthStats(series) };
}

function pickMime() {
  const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return types.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) || null;
}

export default function StarChart({ args }) {
  const initial = [];
  for (let i = 0; i + 1 < args.length; i += 2) initial.push(`${args[i]}/${args[i + 1]}`);
  const [repos, setRepos] = useState(initial.length ? initial.slice(0, 3) : []);
  const [input, setInput] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState('wide');
  const [recording, setRecording] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const canvas = useRef(null);
  const anim = useRef({ start: 0, raf: 0 });

  const run = async (list) => {
    if (!list.length) return;
    setBusy(true); setError(null);
    try {
      const parsed = list.map((r) => parseRepo(r));
      if (parsed.some((p) => !p)) throw new Error('Use the owner/repo format, e.g. facebook/react');
      const loaded = await Promise.all(parsed.map(loadRepo));
      if (loaded.every((l) => l.total === 0)) throw new Error('No stars yet — nothing to chart. Share your repo and come back! ⭐');
      setData(loaded);
      location.hash = `/stars/${loaded.map((l) => l.label).join('/')}`;
    } catch (e) { setError(e); setData(null); }
    setBusy(false);
  };

  useEffect(() => { if (initial.length) run(initial.slice(0, 3)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // animation loop
  useEffect(() => {
    if (!data || !canvas.current) return;
    const { w, h } = FORMATS[format];
    const c = canvas.current; c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const P = prepare(data.filter((d) => d.total > 0));
    const a = anim.current;
    a.start = performance.now();
    const tick = (t) => {
      const el = t - a.start;
      drawFrame(ctx, w, h, P, Math.min(el, DRAW_MS + HOLD_MS));
      if (el < DRAW_MS + HOLD_MS || a.recorder) a.raf = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(a.raf);
    // wait for webfonts so the first frame isn't drawn in a fallback font
    (document.fonts?.ready || Promise.resolve()).then(() => { a.start = performance.now(); a.raf = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(a.raf);
  }, [data, format, replayKey]);

  const replay = () => setReplayKey((k) => k + 1);

  const exportVideo = () => {
    const mime = pickMime();
    if (!mime || !canvas.current.captureStream) { setError(new Error('Your browser can’t record video here — try Chrome or Edge on a computer.')); return; }
    const stream = canvas.current.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      anim.current.recorder = null; setRecording(false);
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      download(new Blob(chunks, { type: mime.split(';')[0] }), `star-history-${data.map((d) => d.label.split('/')[1]).join('-vs-')}-${format}.${ext}`);
    };
    anim.current.recorder = rec;
    setRecording(true);
    replay();
    setTimeout(() => rec.start(100), 60);
    setTimeout(() => rec.state === 'recording' && rec.stop(), DRAW_MS + HOLD_MS + 400);
  };

  const exportPng = () => canvas.current.toBlob((b) => download(b, `star-history-${format}.png`), 'image/png');

  const add = (e) => {
    e.preventDefault();
    const v = input.trim();
    if (!v || repos.length >= 3) return;
    const next = [...repos, v];
    setRepos(next); setInput('');
    run(next);
  };
  const remove = (i) => { const next = repos.filter((_, j) => j !== i); setRepos(next); if (next.length) run(next); else setData(null); };

  const link = `${location.origin}${location.pathname}#/stars/${(data || []).map((d) => d.label).join('/')}`;

  return (
    <section className="tool">
      <ToolHead icon="📈" title="Star Chart">Watch any repo’s stars grow — or race up to 3 repos — and download it as a video for Shorts, Reels or LinkedIn.</ToolHead>

      <form className="search" onSubmit={add}>
        <span className="prefix">github.com/</span>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={repos.length >= 3 ? 'Max 3 repos' : 'owner/repo'} disabled={repos.length >= 3} aria-label="Repository (owner/repo)" autoCapitalize="off" spellCheck="false" />
        <button className="btn primary" disabled={!input.trim() || busy || repos.length >= 3}>{repos.length ? '+ Add to race' : 'Chart it'}</button>
      </form>
      {!repos.length && (
        <div className="examples"><span>Try:</span>
          {[['facebook/react'], ['vuejs/core', 'sveltejs/svelte'], ['HemashreeVI/devorbit']].map((set) => (
            <button key={set.join()} type="button" onClick={() => { setRepos(set); run(set); }}>{set.join(' vs ')}</button>
          ))}
        </div>
      )}
      {repos.length > 0 && (
        <div className="chips">
          {repos.map((r, i) => <span key={r} className="chip" style={{ '--c': COLORS[i] }}>{r}<button type="button" onClick={() => remove(i)} aria-label={`Remove ${r}`}>✕</button></span>)}
        </div>
      )}

      <ErrorBox error={error} />
      {busy && <Loading text="Counting stars…" />}

      {data && !busy && (
        <>
          <div className="formats" role="radiogroup" aria-label="Video format">
            {Object.entries(FORMATS).map(([k, f]) => (
              <button key={k} type="button" role="radio" aria-checked={format === k} className={format === k ? 'on' : ''} onClick={() => setFormat(k)}>{f.label}</button>
            ))}
          </div>
          <div className={`canvas-wrap ${format}`}><canvas ref={canvas} aria-label="Animated star history chart" /></div>
          <div className="actions">
            <button type="button" className="btn primary" onClick={exportVideo} disabled={recording}>{recording ? '● Recording… (10s)' : '⬇ Download video'}</button>
            <button type="button" className="btn" onClick={replay} disabled={recording}>↻ Replay</button>
            <button type="button" className="btn" onClick={exportPng} disabled={recording}>🖼 PNG</button>
            <CopyButton text={link} label="🔗 Copy link" />
          </div>
          <div className="stat-cards">
            {data.map((d, i) => (
              <div key={d.label} className="stat-card" style={{ '--c': COLORS[i] }}>
                <h3>{d.label}</h3>
                <p className="big">⭐ {d.total.toLocaleString('en-US')}</p>
                {d.stats && <ul>
                  <li><b>{d.stats.perDay >= 1 ? d.stats.perDay.toFixed(1) : (d.stats.perDay * 7).toFixed(1)}</b> stars per {d.stats.perDay >= 1 ? 'day' : 'week'}</li>
                  <li>Best month: <b>+{compact(d.stats.bestMonth.gain)}</b> from {new Date(d.stats.bestMonth.from).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</li>
                  {d.milestones.length > 0 && <li>Milestones: {d.milestones.map((m) => compact(m.n)).join(' → ')}</li>}
                  {!d.exact && <li className="muted">Large repo — curve estimated from {pagesToFetch(d.total).pages.length} samples.</li>}
                </ul>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

