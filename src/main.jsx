import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from './components/ThemeContext';
import './i18n/i18n';
import './index.css';
import App from './App';

// #root arrives filled with the prerendered page (prerender.cjs + entry-server.jsx) so that
// crawlers and no-JS readers get the real text and links. createRoot replaces that markup
// on the first render; no hydration, so a theme or date difference cannot break the page.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
