import { Search, X } from 'lucide-react';
import './SearchField.css';

export default function SearchField({ value, onChange, placeholder = 'Search…', label, inputRef, shortcut, className = '' }) {
  return (
    <label className={`search-field ${className}`}>
      <Search size={16} />
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {value ? (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')}>
          <X size={14} />
        </button>
      ) : (
        shortcut && <kbd className="search-field__kbd">{shortcut}</kbd>
      )}
    </label>
  );
}
