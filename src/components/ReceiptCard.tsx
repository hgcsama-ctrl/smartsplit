import type { SampleReceipt } from "../lib/samples";
import { sampleSubtotalCents } from "../lib/samples";
import { fmt } from "../lib/split";

interface Props {
  sample: SampleReceipt;
  onUse: () => void;
}

/**
 * Visual mock of an Australian receipt — thermal-printer styling.
 * Tapping the card loads the sample into the pipeline.
 */
export function ReceiptCard({ sample, onUse }: Props) {
  const subtotal = sampleSubtotalCents(sample);
  const fee = Math.round(subtotal * (sample.data.serviceFeeRate ?? 0));
  const total = subtotal + fee;

  return (
    <div className="receipt-card">
      <div className="receipt-card__head" style={{ background: sample.accent }}>
        <span className="receipt-card__badge">{sample.badge}</span>
        <button className="receipt-card__use" onClick={onUse}>
          Use this →
        </button>
      </div>
      <div className="receipt-card__body">
        <div className="receipt-card__vendor">{sample.vendor}</div>
        {sample.abn && <div className="receipt-card__meta">{sample.abn}</div>}
        <div className="receipt-card__meta">{sample.address}</div>
        <div className="receipt-card__meta">{sample.dateLabel}</div>

        <div className="receipt-card__rule" />

        <div className="receipt-card__items">
          {sample.data.items.map((it, i) => (
            <div key={i} className="receipt-card__line">
              <span className="receipt-card__line-name">
                {it.qty > 1 && <span className="receipt-card__qty">{it.qty}× </span>}
                {it.name}
              </span>
              <span className="receipt-card__line-price">
                {fmt(it.qty * it.unitPriceCents)}
              </span>
            </div>
          ))}
        </div>

        <div className="receipt-card__rule" />

        <div className="receipt-card__line subtle">
          <span>Subtotal</span>
          <span>{fmt(subtotal)}</span>
        </div>
        {fee > 0 && (
          <div className="receipt-card__line subtle">
            <span>Service {Math.round((sample.data.serviceFeeRate ?? 0) * 100)}%</span>
            <span>{fmt(fee)}</span>
          </div>
        )}
        <div className="receipt-card__line total">
          <span>TOTAL AUD</span>
          <span>{fmt(total)}</span>
        </div>

        <div className="receipt-card__rule" />
        <div className="receipt-card__meta center">{sample.paymentLine}</div>
        <div className="receipt-card__meta center">— Thank you —</div>
      </div>
    </div>
  );
}
