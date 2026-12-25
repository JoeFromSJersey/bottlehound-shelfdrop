import { Link, Outlet } from 'react-router-dom';

export function Layout() {
  return (
    <>
      <header className="site-header">
        <div className="container inner">
          <Link to="/" className="logo">
            Shelf<span>Drop</span>
          </Link>
          <nav className="site-nav" aria-label="Main">
            <Link to="/cost">Costs</Link>
            <Link to="/dashboard">Store dashboard</Link>
            <Link to="/s/pine-barrens-spirits" className="btn btn-primary">
              Explore Demo Store
            </Link>
          </nav>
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