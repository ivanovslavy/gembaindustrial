import { useEffect } from 'react';
import { Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import SEOHead from './components/SEOHead';
import Home from './pages/Home';
import Services from './pages/Services';
import ReactorCrews from './pages/ReactorCrews';
import ReactorOversight from './pages/ReactorOversight';
import ServiceDetail from './pages/ServiceDetail';
import TrackRecord from './pages/TrackRecord';
import About from './pages/About';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import Team from './pages/Team';
import Contact from './pages/Contact';
import Availability from './pages/Availability';
import Privacy from './pages/Privacy';

function LangWrapper({ children }) {
  const { lang } = useParams();
  const { i18n } = useTranslation();
  useEffect(() => {
    if (lang && ['en', 'bg', 'es'].includes(lang) && i18n.language !== lang) i18n.changeLanguage(lang);
  }, [lang, i18n]);
  return children;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <SEOHead />
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-primary)' }}>
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Navigate to="/en" replace />} />
            <Route path="/:lang" element={<LangWrapper><Home /></LangWrapper>} />
            <Route path="/:lang/services" element={<LangWrapper><Services /></LangWrapper>} />
            <Route path="/:lang/services/reactor-crews" element={<LangWrapper><ReactorCrews /></LangWrapper>} />
            <Route path="/:lang/services/reactor-oversight" element={<LangWrapper><ReactorOversight /></LangWrapper>} />
            <Route path="/:lang/services/reactor-crews/catalyst-changeout" element={<LangWrapper><ServiceDetail k="changeout" /></LangWrapper>} />
            <Route path="/:lang/services/reactor-crews/inert-entry" element={<LangWrapper><ServiceDetail k="inert" /></LangWrapper>} />
            <Route path="/:lang/guides/licensor-inspection-vs-owner-oversight" element={<LangWrapper><ServiceDetail k="licensor" /></LangWrapper>} />
            <Route path="/:lang/guides/posting-crews-a1" element={<LangWrapper><ServiceDetail k="posting" /></LangWrapper>} />
            <Route path="/:lang/track-record" element={<LangWrapper><TrackRecord /></LangWrapper>} />
            <Route path="/:lang/about" element={<LangWrapper><About /></LangWrapper>} />
            <Route path="/:lang/blog" element={<LangWrapper><Blog /></LangWrapper>} />
            <Route path="/:lang/blog/:slug" element={<LangWrapper><BlogPost /></LangWrapper>} />
            <Route path="/:lang/team" element={<LangWrapper><Team /></LangWrapper>} />
            <Route path="/:lang/availability" element={<LangWrapper><Availability /></LangWrapper>} />
            <Route path="/:lang/contact" element={<LangWrapper><Contact /></LangWrapper>} />
            <Route path="/:lang/privacy" element={<LangWrapper><Privacy /></LangWrapper>} />
            <Route path="*" element={<Navigate to="/en" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </>
  );
}
