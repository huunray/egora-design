import { ArrowLeft, Send } from 'lucide-react';
import Button from './Button.jsx';
import { DealSummary } from './DealSections.jsx';

/**
 * "Review before you submit" (or "…save" when editing): a page that replaces the deal form in place. Everything
 * captured, laid out like the form, read-only, with a sticky bar: Back to editing (every entry kept) and Submit
 * (Confirm and save changes when editing).
 */
export default function DealReview({ values, figures, extra, productId, editing = false, onBack, onSubmit }) {
  return (
    <div className="deal-review">
      <DealSummary values={values} figures={figures} extra={extra} productId={productId} records />
      <div className="deal-review__bar">
        <span className="deal-review__note">
          <Send size={14} />
          <span>
            <b>Review before you {editing ? 'save' : 'submit'}</b>
            <small>Nothing is {editing ? 'saved' : 'submitted'} until you confirm.</small>
          </span>
        </span>
        <div className="deal-review__actions">
          <Button variant="outline" block={false} onClick={onBack}>
            <ArrowLeft size={15} />
            Back to editing
          </Button>
          <Button block={false} onClick={onSubmit}>
            <Send size={15} />
            {editing ? 'Confirm and save changes' : 'Submit'}
          </Button>
        </div>
      </div>
    </div>
  );
}
