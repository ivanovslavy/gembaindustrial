// Server entry used only by prerender.cjs (built with `vite build --ssr`).
// Renders the real page body for one URL so the static HTML carries text and links
// without JavaScript. (2026-12-05)
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import i18n from './i18n/i18n';
import { ThemeProvider } from './components/ThemeContext';
import { PrerenderContext } from './components/PrerenderContext';
import App from './App';

export async function render(url, lang, data = {}) {
  await i18n.changeLanguage(lang);
  return renderToString(
    <PrerenderContext.Provider value={data}>
      <StaticRouter location={url}>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </StaticRouter>
    </PrerenderContext.Provider>
  );
}
