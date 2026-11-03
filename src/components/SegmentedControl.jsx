import './SegmentedControl.css';

/**
 * A small set of mutually exclusive choices shown side by side (e.g. List | Flow diagram, Linear | Parallel).
 * options: [{ value, label, icon?, hint? }]. size="sm" for use inside cards.
 */
export default function SegmentedControl({ options, value, onChange, label, size, disabled = false }) {
  return (
    <div className={`segmented${size === 'sm' ? ' segmented--sm' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const Icon = o.icon;
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.hint}
            disabled={disabled}
            className={active ? 'is-active' : undefined}
            onClick={() => !active && onChange(o.value)}
          >
            {Icon && <Icon size={14} strokeWidth={1.8} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
