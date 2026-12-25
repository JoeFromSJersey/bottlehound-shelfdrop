import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QrPoster } from '../components/QrPoster';
import { AgeNotice } from '../components/AgeNotice';
import { api } from '../lib/api';
import type { Store } from '../types';

export function PosterPage() {
  const { slug = '' } = useParams();
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => {
    void api.getStore(slug).then((d) => setStore(d.store));
  }, [slug]);

  if (!store) {
    return (
      <div className="container">
        <p>Loading…</p>
      </div>
    );
  }

  return (
    <div className="container">
      <p>
        <Link to={`/s/${slug}`}>← Back to shelf</Link>
      </p>
      <QrPoster store={store} />
      <AgeNotice />
    </div>
  );
}