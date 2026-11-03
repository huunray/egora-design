import './StatusPill.css';

const TONES = {
  Activated: 'green',
  Settled: 'green',
  Matured: 'blue',
  Submitted: 'blue',
  Pending: 'amber',
  'In review': 'amber',
  Liquidated: 'red',
  Rejected: 'red',
  Approved: 'purple',
  Active: 'green',
  Inactive: 'slate',
  'Pending approval': 'amber',
  Reconciled: 'green',
  Deprecated: 'slate',
  Applied: 'green',
  Ready: 'green',
  Error: 'red',
  Unsaved: 'purple',
  Completed: 'green',
  'Completed with errors': 'amber',
  Break: 'red',
  Enabled: 'green',
  Pending: 'amber',
  Disabled: 'slate',
  Dormant: 'slate',
  'Pending KYC': 'amber',
  Staged: 'purple',
  'Staged for removal': 'red',
  'Staged for retirement': 'red',
  Blocked: 'red',
  Retired: 'slate',
  // EOD Setup
  Draft: 'slate',
  Published: 'green',
  'Unpublished changes': 'amber',
  Configured: 'green',
  'Needs attention': 'amber',
  Suspended: 'amber',
  Passed: 'green',
  'Passed with a warning': 'amber',
  Failed: 'red',
  New: 'purple',
  Changed: 'amber',
  Unchanged: 'slate',
};

export default function StatusPill({ status }) {
  return (
    <span className={`pill pill--${TONES[status] ?? 'slate'}`}>
      <span className="pill__dot" />
      {status}
    </span>
  );
}
