// Audit: its sidebar entries (AUDIT.md). Each has the ⓘ text shown beside its page title.
import { Activity, Archive, Compass, Gauge, KeyRound, Layers, Link2, ListChecks, Plug, Route, ScanSearch, TriangleAlert } from 'lucide-react';
import { AUDIT_BASE } from '../data/audit/config.js';

export const AUDIT_SECTIONS = [
  { seg: 'overview', label: 'Overview', icon: Gauge, info: 'What needs attention today, and whether the trail can be trusted. Start the day here.' },
  { seg: 'explorer', label: 'Audit Explorer', icon: Compass, info: 'Every event, searchable. Use it to find out what happened.' },
  { seg: 'entity-trail', label: 'Entity Trail', icon: ScanSearch, info: 'Everything that happened to one record, and what it looked like at any moment.' },
  { seg: 'trace', label: 'Transaction Trace', icon: Route, info: 'Where one request went, service by service. Use it when something got stuck.' },
  { seg: 'actors', label: 'Actor Activity', icon: Activity, info: 'What a person, system or AI agent did, and how they connected.' },
  { seg: 'controls', label: 'Control Register', icon: KeyRound, info: 'Every use of authority, and whether segregation of duties held.' },
  { seg: 'ledger', label: 'Integration Ledger', icon: Plug, info: 'What was exchanged with outside systems, and what is still unknown.' },
  { seg: 'batch', label: 'Batch Audit', icon: Layers, info: 'Whether End of Day ran correctly, and whether anyone overrode it.' },
  { seg: 'integrity', label: 'Integrity', icon: Link2, info: 'Whether the trail has been changed since it was recorded.' },
  { seg: 'coverage', label: 'Coverage Register', icon: ListChecks, info: 'Whether every module records what it promised to. Check it at each release.' },
  { seg: 'exports', label: 'Exports and Reports', icon: Archive, info: 'What can be handed to a regulator.' },
  { seg: 'findings', label: 'Findings', icon: TriangleAlert, info: 'The issues raised, who owns them, and whether they are fixed.' },
].map((s) => ({ ...s, to: `${AUDIT_BASE}/${s.seg}` }));

export const auditSection = (seg) => AUDIT_SECTIONS.find((s) => s.seg === seg) ?? null;
export const auditSectionAt = (pathname) => (pathname.startsWith(`${AUDIT_BASE}/`) ? auditSection(pathname.slice(AUDIT_BASE.length + 1).split('/')[0]) : null);
