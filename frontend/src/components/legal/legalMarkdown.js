import React from 'react';
import { Link } from 'react-router-dom';

const INLINE_RE = /(\[\[PENDIENTE:[^\]]*\]\]|\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

export function parseDoc(raw) {
  const m = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!m) return null;
  const meta = {};
  m[1].split('\n').forEach((l) => {
    const i = l.indexOf(':');
    if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  });
  return { meta, body: m[2] };
}

export function formatEffective(iso) {
  const [y, mo, d] = (iso || '').split('-').map(Number);
  if (!y) return iso || '';
  return new Date(y, mo - 1, d).toLocaleDateString('es-GT', { day: 'numeric', month: 'long', year: 'numeric' });
}

function renderInline(text, keyPrefix) {
  return text.split(INLINE_RE).filter(Boolean).map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('[[PENDIENTE:')) {
      return (
        <mark key={key} data-testid="legal-pendiente"
          className="bg-amber-100 text-amber-900 border border-amber-300 rounded px-1 py-0.5 text-[0.92em] font-medium">
          {part.slice(2, -2)}
        </mark>
      );
    }
    if (part.startsWith('**')) return <strong key={key} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`')) return <code key={key} className="bg-slate-100 text-slate-800 rounded px-1.5 py-0.5 text-[0.9em]">{part.slice(1, -1)}</code>;
    if (part.startsWith('[')) {
      const lm = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (!lm) return part;
      const [, label, href] = lm;
      const cls = 'text-[#1B2A49] underline underline-offset-2 hover:text-indigo-700';
      return href.startsWith('/')
        ? <Link key={key} to={href} className={cls}>{label}</Link>
        : <a key={key} href={href} className={cls}>{label}</a>;
    }
    return part;
  });
}

const splitRow = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export function extractSections(body) {
  return body.split('\n').filter((l) => l.startsWith('## ')).map((l) => {
    const m = l.slice(3).match(/^(.*?)\s*\{#([\w-]+)\}\s*$/);
    return m ? { title: m[1], id: m[2] } : { title: l.slice(3).trim(), id: null };
  });
}

export function renderBody(body) {
  const lines = body.split('\n');
  const out = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    k += 1;
    if (line.startsWith('## ')) {
      const m = line.slice(3).match(/^(.*?)\s*\{#([\w-]+)\}\s*$/);
      const title = m ? m[1] : line.slice(3).trim();
      out.push(
        <h2 key={k} id={m ? m[2] : undefined} className="scroll-mt-24 text-xl sm:text-2xl font-bold text-[#1B2A49] mt-10 mb-3">
          {title}
        </h2>
      );
      i += 1;
    } else if (line.startsWith('- ') || /^\s+- /.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*- /.test(lines[i])) {
        items.push({ indent: lines[i].match(/^\s*/)[0].length, text: lines[i].replace(/^\s*- /, '') });
        i += 1;
      }
      out.push(
        <ul key={k} className="list-disc pl-6 space-y-1.5 my-3 text-slate-700 marker:text-slate-400">
          {items.map((it, j) => (
            <li key={j} style={it.indent ? { marginLeft: `${Math.floor(it.indent / 2) * 1.25}rem` } : undefined}>
              {renderInline(it.text, `${k}-${j}`)}
            </li>
          ))}
        </ul>
      );
    } else if (line.trim().startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(lines[i]); i += 1; }
      const [head, , ...rest] = rows;
      out.push(
        <div key={k} className="my-4 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-700">
              <tr>{splitRow(head).map((c, j) => <th key={j} className="px-4 py-2.5 font-semibold">{renderInline(c, `${k}h${j}`)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {rest.map((r, ri) => (
                <tr key={ri}>{splitRow(r).map((c, j) => <td key={j} className="px-4 py-2.5 align-top">{renderInline(c, `${k}r${ri}c${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else {
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(## |\s*- |\s*\|)/.test(lines[i])) { buf.push(lines[i].trim()); i += 1; }
      out.push(<p key={k} className="my-3 text-slate-700 leading-7">{renderInline(buf.join(' '), `${k}`)}</p>);
    }
  }
  return out;
}
