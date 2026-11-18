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
  // Processing Cycle Setup
  Draft: 'slate',
  Published: 'green',
  'Unpublished changes': 'amber',
  // Business Process workflows and runs
  'Not set up': 'slate',
  'Not used': 'slate',
  Running: 'blue',
  Waiting: 'amber',
  Stopped: 'red',
  Configured: 'green',
  'Needs attention': 'amber',
  Suspended: 'amber',
  Passed: 'green',
  'Passed with a warning': 'amber',
  Failed: 'red',
  New: 'purple',
  Changed: 'amber',
  // Settlement: SSIs and transfer states
  Expired: 'slate',
  'Pending verification': 'amber',
  Verified: 'blue',
  'Pending settlement': 'blue',
  'Partially settled': 'purple',
  Cancelled: 'slate',
  Amended: 'amber',
  Reversed: 'purple',
  Unchanged: 'slate',
  // Business Process library items
  Deactivated: 'slate',
  'Not tested': 'slate',
  // Configuration › Limits: usage and alerts
  Normal: 'green',
  Warning: 'amber',
  Breached: 'red',
  Open: 'red',
  Acknowledged: 'amber',
  'Covered by override': 'blue',
  Resolved: 'green',
  Closed: 'slate',
};

export default function StatusPill({ status }) {
  return (
    <span className={`pill pill--${TONES[status] ?? 'slate'}`}>
      <span className="pill__dot" />
      {status}
    </span>
  );
}
