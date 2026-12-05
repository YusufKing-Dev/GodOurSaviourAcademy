import ActionForm from '@/components/ActionForm';
import { cancelPayment } from '@/lib/actions/payments';

export default function CancelPayment({ id }) {
  return (
    <details className="mat-edit" style={{ marginTop: 0, border: 0, paddingTop: 0 }}>
      <summary style={{ color: 'var(--danger)' }}>Cancel</summary>
      <ActionForm action={cancelPayment.bind(null, id)} submit="Cancel payment" submitClass="btn btn-small btn-danger" className="stack" confirm="Cancel this payment? The receipt stays on record, marked cancelled, and the balance goes back up.">
        <label className="field"><span className="lbl req">Reason</span><input name="reason" required minLength={3} maxLength={300} placeholder="e.g. Wrong student" /></label>
      </ActionForm>
    </details>
  );
}
