import { Link, Outlet, useLocation } from 'react-router-dom';
import { HeaderPartnerMark } from './HeaderBranding';

export function Layout() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <>
      <header className="site-header">
        <div className="container header-shell">
          <Link to="/" className="logo header-logo">
            Shelf<span>Drop</span>
          </Link>
          <nav className="site-nav" aria-label="Main">
            <Link to="/cost">Costs</Link>
            <Link to="/dashboard">Store dashboard</Link>
            <Link
              to="/s/pine-barrens-spirits"
              className={`btn btn-primary btn-nav-cta${isHome ? ' btn-nav-cta-home' : ''}`}
            >
              Explore Demo Store
            </Link>
          </nav>
          <HeaderPartnerMark />
        </div>
      </header>
      <main style={{ flex: 1, padding: '1.5rem 0 2.5rem' }}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container inner">
          <span>21+ · In-store shelf visibility only · No online sales</span>
          <span>
            <Link to="/cost">Operating costs</Link> · Powered by{' '}
            <a href="https://bottlehoundapp.com" rel="noreferrer">
              Bottle Hound
            </a>
          </span>
        </div>
      </footer>
    </>
  );
}