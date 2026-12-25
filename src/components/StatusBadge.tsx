import type { DropStatus } from '../types';
import { statusLabel } from '../lib/format';

export function StatusBadge({ status }: { status: DropStatus }) {
  return <span className={`badge badge-${status}`}>{statusLabel(status)}</span>;
}