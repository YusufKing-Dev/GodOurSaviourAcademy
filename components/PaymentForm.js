import ActionForm from '@/components/ActionForm';
import { recordPayment } from '@/lib/actions/payments';
import { PAYMENT_METHODS } from '@/lib/payments';
import { todayLagos } from '@/lib/dates';

// Record money received by the school office. With `studentId` the student is fixed;
// otherwise the administrator types the admission number.
export default function PaymentForm({ studentId }) {
  return (
    <ActionForm action={recordPayment} submit="Record payment" className="form-grid two" resetOnSuccess>
      {studentId
        ? <input type="hidden" name="studentId" value={studentId} />
        : <label className="field span2"><span className="lbl req">Admission number</span><input name="admissionNo" required placeholder="001/SURNAME" autoCapitalize="characters" /></label>}
      <label className="field"><span className="lbl req">Amount received (₦)</span><input name="amount" required inputMode="numeric" placeholder="25000" /></label>
      <label className="field"><span className="lbl req">Date received</span><input type="date" name="paidAt" required defaultValue={todayLagos()} max={todayLagos()} /></label>
      <label className="field"><span className="lbl req">Payment method</span>
        <select name="method" required defaultValue="">
          <option value="" disabled>Select</option>
          {PAYMENT_METHODS.map((m) => (<option key={m} value={m}>{m}</option>))}
        </select>
      </label>
      <label className="field"><span className="lbl">Reference (optional)</span><input name="reference" maxLength={80} placeholder="Teller or transfer number" /></label>
      <label className="field span2"><span className="lbl">Note (optional)</span><input name="note" maxLength={300} /></label>
      <p className="muted small span2" style={{ margin: 0 }}>The payment clears the oldest unpaid term first. A receipt is created automatically and appears on the student’s portal.</p>
    </ActionForm>
  );
}
