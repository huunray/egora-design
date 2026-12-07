// Modules that are switched off for now. Their code stays in the project untouched; flipping a flag back to true
// restores the menu entry and every page exactly as they were.
//
// ACCOUNTING_ENABLED (Configuration › Accounting: Accounting Books, Accounting Events, Accounting Rules, Audit Trail).
// Hidden on 11 Nov 2026 when accounting books were folded into the trading book (TRADING_BOOK_SPEC.md): the
// Financial Standard + Category are now picked on the trading book, and posting rules attach to trading books.
export const ACCOUNTING_ENABLED = false;
// ACCOUNTING_EVENTS_ENABLED: Accounting Events came back on 7 Dec 2026 (3 Dec meeting: a product's deal events trigger
// its accounting events, and the Rules Engine's accounting rules fire on those events). With ACCOUNTING_ENABLED off,
// Configuration › Accounting shows Accounting Events only; Books, Rules and the Audit Trail stay hidden.
export const ACCOUNTING_EVENTS_ENABLED = true;
