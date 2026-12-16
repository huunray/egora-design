// Audit: its sidebar entries (AUDIT.md). Each has the ⓘ text shown beside its page title.
import { Activity, Archive, Compass, Gauge, KeyRound, Layers, Link2, ListChecks, Plug, Route, ScanSearch, TriangleAlert } from 'lucide-react';
import { AUDIT_BASE } from '../data/audit/config.js';

export const AUDIT_SECTIONS = [
  { seg: 'overview', label: 'Overview', icon: Gauge, info: 'The audit desk’s start of day. It shows what needs attention today (open findings, failed integrity checks, overridden controls) and whether the audit trail can be trusted, with links into each page to investigate.' },
  { seg: 'explorer', label: 'Audit Explorer', icon: Compass, info: 'Every event Egora recorded: who did what, to which record, when and from where. Search and filter it to answer “what happened?”, then open an event to see its before and after values.' },
  { seg: 'entity-trail', label: 'Entity Trail', icon: ScanSearch, info: 'The full history of one record, such as a deal, limit or counterparty: every change in order, who made it and who approved it. Pick a moment to see exactly what the record looked like then.' },
  { seg: 'trace', label: 'Transaction Trace', icon: Route, info: 'Follows one request (for example a deal submission or a payment) through every service it passed, with timings and results. Use it to find where something stopped or failed.' },
  { seg: 'actors', label: 'Actor Activity', icon: Activity, info: 'Everything one user, system account or AI agent did: their sign-ins, the device and network they used, and each action they took. Use it to review a person’s activity or investigate a suspicious session.' },
  { seg: 'controls', label: 'Control Register', icon: KeyRound, info: 'Every approval, override and use of special authority, with who prepared and who approved. It checks segregation of duties, so a case where the same person made and approved something is flagged.' },
  { seg: 'ledger', label: 'Integration Ledger', icon: Plug, info: 'Every message exchanged with outside systems such as core banking, SWIFT and market data feeds: what was sent, what came back and when. Exchanges with no confirmed outcome are flagged so they can be chased.' },
  { seg: 'batch', label: 'Batch Audit', icon: Layers, info: 'The audit record of each End of Day run: which steps ran, how long they took, which failed, and any step a person skipped or overrode. Use it to prove the day closed correctly.' },
  { seg: 'integrity', label: 'Integrity', icon: Link2, info: 'Proves the audit trail has not been changed since it was written. Each record is chained to the one before it, and the check recomputes the chain; any break shows exactly where a record was altered or removed.' },
  { seg: 'coverage', label: 'Coverage Register', icon: ListChecks, info: 'Lists, module by module, which actions must be audited and whether each one is actually being recorded. Check it at each release, so a gap in the trail is found before an auditor finds it.' },
  { seg: 'exports', label: 'Exports and Reports', icon: Archive, info: 'Builds the audit extracts and reports that can be handed to a regulator or external auditor: chosen records and events, signed so the recipient can verify nothing was changed after export.' },
  { seg: 'findings', label: 'Findings', icon: TriangleAlert, info: 'Issues raised from audit reviews: what was found, how serious it is, who owns the fix and by when. Track each finding until it is fixed and closed.' },
].map((s) => ({ ...s, to: `${AUDIT_BASE}/${s.seg}` }));

export const auditSection = (seg) => AUDIT_SECTIONS.find((s) => s.seg === seg) ?? null;
export const auditSectionAt = (pathname) => (pathname.startsWith(`${AUDIT_BASE}/`) ? auditSection(pathname.slice(AUDIT_BASE.length + 1).split('/')[0]) : null);
