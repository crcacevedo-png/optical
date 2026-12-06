import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ListTree, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LegalFooter, LEGAL_LINKS } from '../components/legal/LegalFooter';
import { parseDoc, formatEffective, extractSections, renderBody } from '../components/legal/legalMarkdown';

const LOGO_URL = 'https://customer-assets.emergentagent.com/job_eyecare-erp/artifacts/80lobcqc_logo%20cortexia%20optical%20transparente.png';

function Toc({ sections, testid }) {
  return (
    <nav aria-label="Índice" data-testid={testid}>
      <ul className="space-y-1 text-sm">
        {sections.filter((s) => s.id).map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className="block rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#1B2A49]">
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function LegalPage({ doc }) {
  const { user } = useAuth();
  const { hash } = useLocation();
  const [state, setState] = useState({ status: 'loading', data: null });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', data: null });
    fetch(`${process.env.PUBLIC_URL || ''}/legal/${doc}.md`, { cache: 'no-cache' })
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error('http'))))
      .then((txt) => {
        const parsed = parseDoc(txt);
        if (!parsed) throw new Error('format');
        if (!cancelled) setState({ status: 'ok', data: parsed });
      })
      .catch(() => { if (!cancelled) setState({ status: 'error', data: null }); });
    return () => { cancelled = true; };
  }, [doc]);

  const { meta, body } = state.data || {};
  const sections = useMemo(() => (body ? extractSections(body) : []), [body]);
  const content = useMemo(() => (body ? renderBody(body) : null), [body]);

  useEffect(() => {
    if (meta?.title) document.title = `${meta.title} · Cortexia Optical`;
    return () => { document.title = 'Cortexia Optical'; };
  }, [meta]);

  useEffect(() => {
    if (state.status !== 'ok') return;
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [state.status, hash, doc]);

  const backTo = user ? '/dashboard' : '/login';
  const backLabel = user ? 'Volver al sistema' : 'Ir a iniciar sesión';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50" data-testid={`legal-page-${doc}`}>
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to={backTo} aria-label="Cortexia Optical"><img src={LOGO_URL} alt="Cortexia Optical" className="h-10 w-auto object-contain" /></Link>
          <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm text-[#1B2A49] font-medium hover:underline" data-testid="legal-back-link">
            <ArrowLeft className="w-4 h-4" /> {backLabel}
          </Link>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
            <p className="px-3 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Contenido</p>
            {sections.length > 0 && <Toc sections={sections} testid="legal-toc" />}
            <p className="px-3 mt-6 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Otras políticas</p>
            <ul className="space-y-1 text-sm">
              {LEGAL_LINKS.filter((l) => l.to !== `/${doc}`).map((l) => (
                <li key={l.to}><Link to={l.to} className="block rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#1B2A49]">{l.label}</Link></li>
              ))}
            </ul>
          </div>
        </aside>

        <main className="min-w-0 max-w-3xl">
          {state.status === 'loading' && (
            <div className="flex items-center gap-2 text-slate-500 py-20" data-testid="legal-loading"><Loader2 className="w-4 h-4 animate-spin" /> Cargando…</div>
          )}
          {state.status === 'error' && (
            <div className="rounded-2xl border border-red-200 bg-red-50 text-red-700 p-6" data-testid="legal-error">
              No se pudo cargar este documento. Intente de nuevo más tarde o escriba a info@cortexiagt.com.
            </div>
          )}
          {state.status === 'ok' && (
            <article className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-10">
              <h1 className="text-3xl sm:text-4xl font-bold text-[#1B2A49]" data-testid="legal-title">{meta.title}</h1>
              <p className="mt-3 text-sm text-slate-500" data-testid="legal-meta">
                Última actualización: <span data-testid="legal-effective">{formatEffective(meta.effective)}</span> · Versión <span data-testid="legal-version">{meta.version}</span>
              </p>
              <p className="mt-3 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                Borrador pendiente de revisión legal. Los textos resaltados como pendientes se completarán antes de la publicación final.
              </p>

              <details className="lg:hidden mt-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" data-testid="legal-toc-mobile">
                <summary className="flex items-center gap-2 cursor-pointer text-sm font-medium text-[#1B2A49]"><ListTree className="w-4 h-4" /> Contenido</summary>
                <div className="mt-2"><Toc sections={sections} testid="legal-toc-mobile-list" /></div>
              </details>

              <div data-testid="legal-content">{content}</div>
            </article>
          )}
          <LegalFooter className="mt-8" showCopyright />
        </main>
      </div>
    </div>
  );
}
