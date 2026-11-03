import { ArrowLeft, Send } from 'lucide-react';
import Button from './Button.jsx';
import { DealSummary } from './DealSections.jsx';

// "Review before you submit": the deal page's review step — everything captured, laid out like the form,
// read-only, with Back to editing and Submit in a sticky footer
export default function DealReview({ values, figures, extra, productId, onBack, onSubmit }) {
  return (
    <div className="deal-review">
      <DealSummary values={values} figures={figures} extra={extra} productId={productId} records />
      <div className="deal-review__bar">
        <span className="deal-review__note">
          <Send size={14} />
          Review before you submit
        </span>
        <div className="deal-review__actions">
          <Button variant="outline" block={false} onClick={onBack}>
            <ArrowLeft size={15} />
            Back to editing
          </Button>
          <Button block={false} onClick={onSubmit}>
            <Send size={15} />
            Submit
          </Button>
        </div>
      </div>
    </div>
  );
}
