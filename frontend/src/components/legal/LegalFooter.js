import React from 'react';
import { Link } from 'react-router-dom';

export const LEGAL_LINKS = [
  { to: '/privacidad', label: 'Privacidad', id: 'privacy' },
  { to: '/terminos', label: 'Términos', id: 'terms' },
  { to: '/reembolsos', label: 'Reembolsos', id: 'refunds' },
  { to: '/cookies', label: 'Cookies', id: 'cookies' },
];

export function LegalFooter({ className = '', showCopyright = false }) {
  return (
    <footer className={`text-xs text-slate-400 ${className}`} data-testid="legal-footer">
      <nav aria-label="Políticas legales" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        {LEGAL_LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="hover:text-[#1B2A49] hover:underline underline-offset-2" data-testid={`legal-footer-${l.id}`}>
            {l.label}
          </Link>
        ))}
      </nav>
      {showCopyright && <p className="text-center mt-1">© {new Date().getFullYear()} Cortexia Technologies LLC</p>}
    </footer>
  );
}
