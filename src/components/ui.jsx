import { useState } from 'react';
import { friendly } from '../lib/gh.js';

export function ToolHead({ icon, title, children }) {
  return (
    <div className="tool-head">
      <h1><span aria-hidden="true">{icon}</span> {title}</h1>
      <p className="lede">{children}</p>
    </div>
  );
}

/** A single-input search form with an optional prefix like "github.com/". */
export function SearchBar({ prefix, placeholder, initial = '', button, onSubmit, busy, examples = [] }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <form className="search" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSubmit(v.trim()); }}>
        {prefix && <span className="prefix">{prefix}</span>}
        <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoCapitalize="off" autoComplete="off" spellCheck="false" />
        <button type="submit" className="btn primary" disabled={!v.trim() || busy}>{busy ? 'Loading…' : button}</button>
      </form>
      {examples.length > 0 && (
        <div className="examples"><span>Try:</span>{examples.map((x) => <button type="button" key={x} onClick={() => { setV(x); onSubmit(x); }}>{x}</button>)}</div>
      )}
    </>
  );
}

export function ErrorBox({ error }) {
  if (!error) return null;
  return <p className="error" role="alert">{friendly(error)}</p>;
}

export function Loading({ text }) {
  return <div className="loading" aria-live="polite"><span className="pulse-line" />{text}</div>;
}

export function CopyButton({ text, label = 'Copy', className = 'btn' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked */ }
    }}>{done ? '✓ Copied' : label}</button>
  );
}

export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export const avatarUrl = (login, size = 64) => `https://github.com/${login}.png?size=${size}`;
