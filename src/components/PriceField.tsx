import { useEffect, useState } from 'react';
import { centsToDollarField, dollarsToCents } from '../lib/money';

interface Props {
  label?: string;
  cents: number;
  onChangeCents: (cents: number) => void;
  id?: string;
}

export function PriceField({ label = 'Price', cents, onChangeCents, id }: Props) {
  const [text, setText] = useState(() => centsToDollarField(cents));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(centsToDollarField(cents));
  }, [cents]);

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="price-input-wrap">
        <span className="price-prefix" aria-hidden>
          $
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            const v = e.target.value.replace(/[^\d.]/g, '');
            setText(v);
            const parsed = dollarsToCents(v);
            if (parsed === null && v.trim()) {
              setError('Enter a price like 59.99');
            } else {
              setError(null);
              if (parsed !== null) onChangeCents(parsed);
            }
          }}
          onBlur={() => {
            const parsed = dollarsToCents(text);
            if (parsed !== null) {
              setText(centsToDollarField(parsed));
              onChangeCents(parsed);
              setError(null);
            }
          }}
        />
      </div>
      {error && <p style={{ color: '#f0ad4e', fontSize: '0.8rem', margin: '0.35rem 0 0' }}>{error}</p>}
    </div>
  );
}