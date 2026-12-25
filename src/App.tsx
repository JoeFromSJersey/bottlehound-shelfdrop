import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { CostPage } from './pages/CostPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { PosterPage } from './pages/PosterPage';
import { ShelfPage } from './pages/ShelfPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<LandingPage />} />
        <Route path="cost" element={<CostPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="s/:slug" element={<ShelfPage />} />
        <Route path="s/:slug/poster" element={<PosterPage />} />
      </Route>
    </Routes>
  );
}