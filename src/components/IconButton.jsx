import { forwardRef } from 'react';
import './IconButton.css';

const IconButton = forwardRef(function IconButton(
  { label, dot = false, variant = 'ghost', children, className = '', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      className={`icon-btn icon-btn--${variant} ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
      {dot && <span className="icon-btn__dot" />}
    </button>
  );
});

export default IconButton;
