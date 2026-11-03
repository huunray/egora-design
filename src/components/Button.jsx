import { forwardRef } from 'react';
import './Button.css';

// variant: primary | outline | soft | neutral | danger.  block=false sizes the button to its content.
const Button = forwardRef(function Button({ variant = 'primary', block = true, children, className = '', ...props }, ref) {
  return (
    <button ref={ref} className={`btn btn--${variant}${block ? '' : ' btn--inline'} ${className}`} {...props}>
      {children}
    </button>
  );
});

export default Button;
