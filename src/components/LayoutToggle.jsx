import { useState } from 'react';
import { Columns2 } from 'lucide-react';
import IconButton from './IconButton.jsx';
import { useAppVersion } from '../state/appVersion.js';
import './LayoutToggle.css';

/**
 * The header button on create and edit pages that switches the form between the stacked layout (the default since
 * 15 Dec 2026) and the compact two-column one (the same toggle Country, Currency, Holiday Calendar and Account have).
 * → { wide, toggle }: pass `wide` to <FormLayout> and put `toggle` in the PageHeader's actions.
 * Version 2 lays forms out in cards already, so there it does nothing — unless `showInV2` (All Deals and
 * Batch Deals show the icon in every version).
 */
export function useWideLayout({ showInV2 = false } = {}) {
  const version = useAppVersion();
  const canToggle = showInV2 || version !== 'v2';
  const [showWide, setShowWide] = useState(false); // the stacked layout is the default (15 Dec 2026)
  const wide = canToggle && showWide;
  const toggle = canToggle ? (
    <IconButton
      label={showWide ? 'Switch to the stacked layout' : 'Back to the two-column layout'}
      variant={showWide ? 'ghost' : 'outline'}
      className={showWide ? 'layout-toggle' : 'layout-toggle is-active'}
      onClick={() => setShowWide((w) => !w)}
    >
      <Columns2 size={16} />
    </IconButton>
  ) : null;
  return { wide, toggle };
}
