import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { Home } from './pages/Home';
import { Portfolio } from './pages/Portfolio';
import { Shop } from './pages/Shop';
import { About } from './pages/About';
import { Contact } from './pages/Contact';
import { Design } from './pages/Design';
import { Order } from './pages/Order';
import { ThemeProvider } from './theme/ThemeContext';
import type { ComponentType } from 'react';
import { siteRoutes, type SitePage } from './siteRoutes';

const pages: Record<SitePage, ComponentType> = {
  home: Home,
  portfolio: Portfolio,
  shop: Shop,
  about: About,
  contact: Contact,
  design: Design,
  order: Order,
};

function LegacySiteRedirect() {
  const { pathname, search, hash } = useLocation();
  const path = pathname.slice('/site'.length) || '/';
  return (
    <Navigate
      to={`${path.replace(/^\/gallery\/?$/, `/${siteRoutes.portfolio.path}`)}${search}${hash}`}
      replace
    />
  );
}

function LegacyGalleryRedirect() {
  const { search, hash } = useLocation();
  return (
    <Navigate to={`/${siteRoutes.portfolio.path}${search}${hash}`} replace />
  );
}

// BrowserRouter requires the static host to serve index.html for every
// path (e.g. /portfolio, /contact), not just "/" - see README's Pages &
// navigation section for the rewrite rule this needs on a CDN/static host.
function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/gallery" element={<LegacyGalleryRedirect />} />
          <Route path="/site/*" element={<LegacySiteRedirect />} />
          <Route path="/" element={<AppLayout />}>
            {Object.entries(siteRoutes).map(([key, { path }]) => {
              const Page = pages[key as SitePage];
              return path === '' ? (
                <Route key={key} index element={<Page />} />
              ) : (
                <Route key={key} path={path} element={<Page />} />
              );
            })}
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
