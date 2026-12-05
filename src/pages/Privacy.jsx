import { useTranslation } from 'react-i18next';

// Privacy policy (2026-12-05). The text lives in src/i18n/<lang>.json → "privacy" and
// describes what server.cjs and the pages really do. Change it together with the code.
const EMAIL = 'contacts@gembaindustrial.com';
const CPDP = 'www.cpdp.bg';

// Turns the contact address and the CPDP site inside a sentence into links.
function linkify(text) {
  return String(text).split(new RegExp(`(${EMAIL.replace(/\./g, '\\.')}|${CPDP.replace(/\./g, '\\.')})`)).map((part, i) => {
    if (part === EMAIL) return <a key={i} href={`mailto:${EMAIL}`} style={{ color: 'var(--color-primary)' }}>{EMAIL}</a>;
    if (part === CPDP) return <a key={i} href="https://www.cpdp.bg" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)' }}>{CPDP}</a>;
    return part;
  });
}

export default function Privacy() {
  const { t } = useTranslation();
  const sections = t('privacy.sections', { returnObjects: true });
  const pStyle = { color: 'var(--text-secondary)', lineHeight: 1.8 };
  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-3xl sm:text-4xl font-bold mb-3 animate-fade-up" style={{ fontFamily: 'var(--font-display)' }}>{t('privacy.page_title')}</h1>
      <p className="text-sm mb-8 animate-fade-up" style={{ color: 'var(--text-tertiary)' }}>{t('privacy.updated_label')}: <time dateTime="2026-12-05">{t('privacy.updated')}</time></p>
      <p className="text-base mb-10 animate-fade-up delay-100" style={pStyle}>{t('privacy.intro')}</p>
      <div className="space-y-8 animate-fade-up delay-200">
        {Array.isArray(sections) && sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-xl font-semibold mb-3" style={{ fontFamily: 'var(--font-display)' }}>{s.h}</h2>
            {(s.p || []).map((x) => <p key={x} className="text-base mb-3" style={pStyle}>{linkify(x)}</p>)}
            {s.li && <ul className="list-disc pl-6 space-y-2 mb-3">{s.li.map((x) => <li key={x} className="text-base" style={pStyle}>{linkify(x)}</li>)}</ul>}
            {(s.p2 || []).map((x) => <p key={x} className="text-base mb-3" style={pStyle}>{linkify(x)}</p>)}
          </section>
        ))}
      </div>
    </div>
  );
}
