import { ChevronDown, ChevronLeft, ChevronRight, ListFilter } from 'lucide-react';
import './RecordNav.css';

// "All <records> ▾" switcher plus "‹ 2 of 11 ›" stepper, shown under a details page title.
export default function RecordNav({ label, index, total, onOpenList, onPrev, onNext }) {
  return (
    <div className="record-nav">
      <button type="button" className="record-nav__switch" onClick={onOpenList} aria-haspopup="dialog">
        <ListFilter size={14} />
        {label}
        <ChevronDown size={14} />
      </button>
      <span className="record-nav__pager">
        <button type="button" aria-label="Previous record" disabled={!onPrev} onClick={onPrev}>
          <ChevronLeft size={16} />
        </button>
        <span>
          {index + 1} of {total}
        </span>
        <button type="button" aria-label="Next record" disabled={!onNext} onClick={onNext}>
          <ChevronRight size={16} />
        </button>
      </span>
    </div>
  );
}
