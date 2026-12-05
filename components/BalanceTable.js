import { naira } from '@/lib/payments';

// A student's fees term by term. `b` comes from balancesFor().
export default function BalanceTable({ b }) {
  if (!b || !b.hasFees) return <p className="muted">No school fee has been set for this class yet.</p>;
  return (
    <div className="table-wrap">
      <table className="rtable">
        <thead><tr><th>Term</th><th>Fee</th><th>Paid</th><th>Outstanding</th></tr></thead>
        <tbody>
          {b.rows.map((r) => (
            <tr key={r.termId}>
              <td data-label="Term"><strong>{r.label}</strong>{r.isCurrent ? <span className="pill blue" style={{ marginLeft: 8 }}>Current</span> : null}</td>
              <td data-label="Fee">{naira(r.fee)}</td>
              <td data-label="Paid">{naira(r.paid)}</td>
              <td data-label="Outstanding">{r.balance > 0 ? <strong style={{ color: 'var(--danger)' }}>{naira(r.balance)}</strong> : <span className="pill green">Cleared</span>}</td>
            </tr>
          ))}
          <tr><td data-label="Term"><strong>Total outstanding</strong></td><td /><td /><td data-label="Outstanding"><strong>{b.total > 0 ? naira(b.total) : 'Nil'}</strong></td></tr>
        </tbody>
      </table>
    </div>
  );
}
