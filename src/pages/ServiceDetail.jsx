import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

// Service and guide pages under /services/reactor-crews/* and /guides/* (2026-12-06).
// All copy lives in src/i18n/<lang>.json under detail.<key>; prerender.cjs builds the
// Service / Article / FAQPage / BreadcrumbList JSON-LD from the same strings.
// Structure: what / who it is for / how we work / out of scope / FAQ / related / CTA.

function Check() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#06B6D4" strokeWidth="2.5" className="shrink-0 mt-0.5"><polyline points="20 6 9 17 4 12" /></svg>;
}

function Cross() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-tertiary)" strokeWidth="2.5" className="shrink-0 mt-0.5"><path d="M18 6L6 18M6 6l12 12" /></svg>;
}

const P = ({ children, className = '' }) => (
  <p className={`text-sm ${className}`} style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{children}</p>
);

function Block({ s }) {
  return (
    <section className="mt-12">
      <h2 className="text-xl font-semibold mb-3" style={{ fontFamily: 'var(--font-display)' }}>{s.title}</h2>
      {(s.paras || []).map((p, i) => <P key={i} className="mb-3">{p}</P>)}

      {s.steps && (
        <ol className="space-y-2 list-none p-0 m-0">
          {s.steps.map((st, i) => (
            <li key={i} className="rounded-xl p-4 relative overflow-hidden" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)' }}>
              <div className="absolute top-0 left-0 bottom-0 w-1" style={{ background: 'linear-gradient(180deg, #06B6D4, #4F46E5)' }} />
              <div className="pl-3">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="gradient-text text-sm font-bold" style={{ fontFamily: 'var(--font-display)' }}>{i + 1}</span>
                  <h3 className="text-sm font-semibold m-0" style={{ fontFamily: 'var(--font-display)' }}>{st.title}</h3>
                </div>
                <p className="text-xs m-0" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{st.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {s.list && (
        <ul className="space-y-2 list-none p-0 m-0">
          {s.list.map((item, i) => (
            <li key={i} className="flex items-start gap-2 p-3 rounded-lg" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)' }}>
              <Check />
              <span className="text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{item}</span>
            </li>
          ))}
        </ul>
      )}

      {s.table && (
        <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border-color)' }}>
          <table className="w-full text-xs" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--card-bg)' }}>
                {s.table.head.map((h, i) => (
                  <th key={i} scope="col" className="text-left p-3 font-semibold" style={{ fontFamily: 'var(--font-display)', borderBottom: '1px solid var(--border-color)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (j === 0
                    ? <th key={j} scope="row" className="text-left align-top p-3 font-semibold" style={{ borderBottom: '1px solid var(--border-color)' }}>{cell}</th>
                    : <td key={j} className="align-top p-3" style={{ color: 'var(--text-secondary)', lineHeight: 1.6, borderBottom: '1px solid var(--border-color)' }}>{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {s.note && <P className="mt-4">{s.note}</P>}
    </section>
  );
}

export default function ServiceDetail({ k }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const d = t(`detail.${k}`, { returnObjects: true });
  if (!d || typeof d !== 'object') return null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <nav aria-label="Breadcrumb" className="text-xs mb-4" style={{ color: 'var(--text-tertiary)' }}>
        <Link to={`/${lang}/services`} style={{ color: 'var(--text-tertiary)' }}>{t('nav.services')}</Link>
        {d.parent && <> / <Link to={`/${lang}/${d.parent.to}`} style={{ color: 'var(--text-tertiary)' }}>{d.parent.label}</Link></>}
      </nav>
      <span className="inline-block text-xs font-medium tracking-wider uppercase px-4 py-1.5 rounded-full mb-4 animate-fade-up" style={{ color: '#06B6D4', backgroundColor: 'rgba(6,182,212,0.08)' }}>{d.eyebrow}</span>
      <h1 className="text-3xl sm:text-4xl font-bold mb-2 animate-fade-up delay-100" style={{ fontFamily: 'var(--font-display)' }}>{d.page_title}</h1>
      <p className="text-base mb-8 animate-fade-up delay-200" style={{ color: 'var(--text-secondary)' }}>{d.subtitle}</p>

      <div className="rounded-xl p-5 relative overflow-hidden animate-fade-up delay-300" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)' }}>
        <div className="absolute top-0 left-0 bottom-0 w-1" style={{ background: 'linear-gradient(180deg, #06B6D4, #4F46E5)' }} />
        <p className="text-sm pl-3 m-0" style={{ lineHeight: 1.7 }}>{d.intro}</p>
      </div>

      {(d.sections || []).map((s, i) => <Block key={i} s={s} />)}

      {d.scope_out && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold mb-3" style={{ fontFamily: 'var(--font-display)' }}>{d.scope_out_title}</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 list-none p-0 m-0">
            {d.scope_out.map((item, i) => (
              <li key={i} className="flex items-start gap-2 p-3 rounded-lg" style={{ border: '1px dashed var(--border-color)' }}>
                <Cross />
                <span className="text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{item}</span>
              </li>
            ))}
          </ul>
          {d.scope_note && <P className="mt-4">{d.scope_note}</P>}
        </section>
      )}

      {d.faq && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold mb-3" style={{ fontFamily: 'var(--font-display)' }}>{d.faq_title}</h2>
          <div className="space-y-3">
            {d.faq.map((f, i) => (
              <div key={i} className="rounded-xl p-5" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)' }}>
                <h3 className="text-sm font-semibold mb-2" style={{ fontFamily: 'var(--font-display)' }}>{f.q}</h3>
                <p className="text-xs m-0" style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {d.related && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold mb-3" style={{ fontFamily: 'var(--font-display)' }}>{d.related_title}</h2>
          <ul className="space-y-2 list-none p-0 m-0">
            {d.related.map((r, i) => (
              <li key={i}><Link to={`/${lang}/${r.to}`} className="text-sm font-medium" style={{ color: '#4F46E5' }}>{r.label} →</Link></li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-12 rounded-xl p-6 text-center" style={{ backgroundColor: 'var(--card-bg)', border: '1px solid var(--border-color)' }}>
        <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{d.cta_text}</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Link to={`/${lang}/availability`} className="btn-outline">{t('crews.cta')}</Link>
          <Link to={`/${lang}/contact`} className="btn-primary">{t('hero.cta2')} →</Link>
        </div>
      </div>
    </div>
  );
}
