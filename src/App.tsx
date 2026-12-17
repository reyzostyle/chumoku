import { AuthProvider, useAuth } from './contexts/AuthContext';
import { waitingConnect } from './lib/connect';
import { page } from './lib/page';
import { arriving, storedUser } from './lib/supabase';

const Tracker = page(() => import('./components/TrackerApp').then(m => m.TrackerApp));
const Landing = page(() => import('./components/LandingPage').then(m => m.LandingPage));
const Privacy = page(() => import('./components/PrivacyPolicy').then(m => m.PrivacyPolicy));
const Terms = page(() => import('./components/TermsOfService').then(m => m.TermsOfService));
const Blog = page(() => import('./components/BlogPage').then(m => m.BlogRoute));
const Connect = page(() => import('./components/ConnectPage').then(m => m.ConnectPage));
const Callback = page(() => import('./components/AuthCallback').then(m => m.AuthCallback));
// The published Chrome extension's side panel. It is the old product and only
// lives on here so that the extension does not break for whoever has it.
const Panel = page(() => import('./components/PanelPage').then(m => m.PanelPage));

const PUBLIC: Record<string, typeof Privacy> = { '/privacy': Privacy, '/terms': Terms, '/blog': Blog, '/panel': Panel, '/connect': Connect, '/auth/callback': Callback };
const where = () => window.location.pathname.replace(/\/$/, '') || '/';
const pageAt = (path: string) => PUBLIC[path] ?? (path.startsWith('/blog/') ? Blog : null);

// What this address needs, fetched before the first render.
export const loadPage = () => (pageAt(where()) ?? (storedUser() || arriving() ? Tracker : Landing)).load();

function AppContent() {
  const { user, loading } = useAuth();
  const path = where();
  // Signed in on the way to letting Claude or Codex in: back to that page.
  if (user && !loading && path !== '/connect' && !window.location.search.includes('type=recovery')) {
    const to = waitingConnect();
    if (to) { window.location.replace(to); return null; }
  }
  const Public = pageAt(path);
  if (path === '/auth/callback' && loading) return null;
  if (Public) return <Public />;
  if (loading) return null;
  return user ? <Tracker key={user.id} /> : <Landing />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
