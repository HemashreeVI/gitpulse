import { TOOLS } from './meta.js';

const PREVIEW = {
  stars: (
    <svg viewBox="0 0 200 90" aria-hidden="true"><path d="M5 85 C 50 84, 70 70, 95 55 S 150 20, 195 8" fill="none" stroke="#ffd166" strokeWidth="4" strokeLinecap="round" className="draw" /><path d="M5 85 C 60 84, 100 78, 130 66 S 170 50, 195 40" fill="none" stroke="#58a6ff" strokeWidth="4" strokeLinecap="round" className="draw d2" /><circle cx="195" cy="8" r="5" fill="#ffd166" /></svg>
  ),
  card: (
    <div className="mini-card"><i /><b /><span /><span /><em /></div>
  ),
  roast: <div className="mini-grade">D<small>-</small></div>,
  followers: <div className="mini-follow"><span>+12</span><span className="neg">−3</span></div>,
};

export default function Home() {
  return (
    <section className="home">
      <div className="hero">
        <p className="eyebrow">4 free GitHub tools · no login</p>
        <h1>Check your GitHub’s <span className="grad">pulse.</span></h1>
        <p className="lede">Turn your stars into a video, put a live card on your profile, get your repo roasted, and find out who unfollowed you.</p>
      </div>
      <div className="tool-grid">
        {TOOLS.map((t, i) => (
          <a key={t.id} href={`#/${t.id}`} className="tool-tile" style={{ '--c': t.color, animationDelay: `${i * 90}ms` }}>
            <div className="tile-art">{PREVIEW[t.id]}</div>
            <h2><span aria-hidden="true">{t.icon}</span> {t.name}</h2>
            <p>{t.tag}</p>
            <span className="go">Open →</span>
          </a>
        ))}
      </div>
    </section>
  );
}
