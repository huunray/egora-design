// Modules that are switched off for now. Their code stays in the project untouched; flipping a flag back to true
// restores the menu entry and every page exactly as they were.
//
// ACCOUNTING_ENABLED (Configuration › Accounting: Accounting Books, Accounting Events, Accounting Rules, Audit Trail).
// Hidden on 11 Nov 2026 when accounting books were folded into the trading book (TRADING_BOOK_SPEC.md): the
// Financial Standard + Category are now picked on the trading book, and posting rules attach to trading books.
export const ACCOUNTING_ENABLED = false;
