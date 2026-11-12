import { useEffect, useState } from 'react';
import { Lock, LogOut, Megaphone, RotateCcw, ShieldAlert, ShieldCheck, UserX } from 'lucide-react';
import Panel from './Panel.jsx';
import Tabs from './Tabs.jsx';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import Callout from './Callout.jsx';
import SelectField from './SelectField.jsx';
import TextAreaField from './TextAreaField.jsx';
import { useToast } from './Toast.jsx';
import { CONNECTED_SYSTEMS, DEFAULT_BROADCAST, PIPELINE_IDS, SESSION_EXCEPTIONS, WARN_LEADS, severityFor, updateCheck, updateSession, useEod } from '../data/eodSetup.js';

const SAVE_TRADES = 'Please save all unsaved trades and deals immediately.';
const READ_ONLY = 'Read-only maintenance mode will apply during the window.';

// the switch from ToggleField, without the bordered row (used inside table cells and setting rows)
function Switch({ checked, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={`toggle${checked ? ' is-on' : ''}`} onClick={() => onChange(!checked)}>
      <span className="toggle__knob" />
    </button>
  );
}

function SettingRow({ icon: Icon, title, text, checked, onChange, children }) {
  return (
    <div className="eod-setting">
      <span className="eod-setting__icon">
        <Icon size={16} />
      </span>
      <div className="eod-setting__main">
        <b>{title}</b>
        <small>{text}</small>
        {checked && children}
      </div>
      <Switch label={title} checked={checked} onChange={onChange} />
    </div>
  );
}

export default function EodChecksTab({ pid, onPipeline }) {
  const { checks, session, schedules } = useEod();
  const toast = useToast();
  const [pending, setPending] = useState(null); // { check, patch, summary, relax }
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const [thresholds, setThresholds] = useState(() => Object.fromEntries(checks.map((c) => [c.id, String(c.settings.pendingThreshold ?? '')])));
  const [message, setMessage] = useState(session.message);

  useEffect(() => setMessage(session.message), [session.message]);

  const list = checks.filter((c) => c.appliesTo.includes(pid));
  const eodStart = schedules.find((s) => s.pipelineId === 'EOD')?.startTime ?? '19:00';
  const [h, m] = eodStart.split(':').map(Number);
  const warnAt = (() => {
    const t = h * 60 + m - session.warnLead;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  })();

  const ask = (check, patch, summary, relax) => {
    setPending({ check, patch, summary, relax });
    setReason('');
    setTried(false);
  };
  const cancel = () => {
    if (pending?.patch.settings?.pendingThreshold != null) setThresholds((t) => ({ ...t, [pending.check.id]: String(pending.check.settings.pendingThreshold) }));
    setPending(null);
  };
  const confirm = () => {
    setTried(true);
    if (pending.relax && !reason.trim()) return;
    updateCheck(pending.check.id, pending.patch, { summary: pending.summary, reason: reason.trim() });
    toast(`Configuration updated for pre-run check '${pending.check.name}'.`);
    setPending(null);
  };

  const applyThreshold = (c) => {
    const raw = thresholds[c.id];
    const n = Math.max(0, Math.min(999, Number.parseInt(raw, 10)));
    if (Number.isNaN(n)) return setThresholds((t) => ({ ...t, [c.id]: String(c.settings.pendingThreshold) }));
    setThresholds((t) => ({ ...t, [c.id]: String(n) }));
    if (n === c.settings.pendingThreshold) return;
    ask(c, { settings: { pendingThreshold: n } }, `Changed '${c.name}' threshold from ${c.settings.pendingThreshold} to ${n} pending`, n > c.settings.pendingThreshold);
  };

  const sharing = (c) => {
    const others = c.appliesTo.filter((x) => x !== pid);
    if (!others.length) return null;
    return c.appliesTo.length === PIPELINE_IDS.length ? `All pipelines · changes apply to ${others.join(' and ')}` : `Also used by ${others.join(' and ')}`;
  };

  return (
    <>
      <Panel title="Pre-run checks" description={`Checks run when ${pid} starts, before stage 1. You can also run them any time from Processing Cycle.`}>
        <div className="eod-panel-tabs">
          <Tabs
            label="Pipeline"
            value={pid}
            onChange={onPipeline}
            tabs={PIPELINE_IDS.map((id) => ({ value: id, label: id, count: checks.filter((c) => c.appliesTo.includes(id)).length }))}
          />
        </div>
        <p className="eod-rule">
          <ShieldCheck size={15} />
          Turn on the checks your bank needs. If an enabled check fails, {pid} won't start until it's fixed.
        </p>
        <div className="eod-checks">
          <div className="eod-checks__head">
            <span>Check</span>
            <span>Status</span>
          </div>
          {list.map((c) => {
            const sev = severityFor(c, pid);
            return (
              <div key={c.id} className={`eod-check${c.isEnabled ? '' : ' is-off'}`}>
                <div className="eod-check__main">
                  <span className="eod-check__title">
                    <b>{c.name}</b>
                    <span className={`eod-sev eod-sev--${sev.toLowerCase()}`}>{sev}</span>
                  </span>
                  <small>{c.description}</small>
                  {c.settings.connectedSystems && (
                    <div className="eod-check__settings">
                      <span>Connected systems:</span>
                      {CONNECTED_SYSTEMS.map((sys) => {
                        const on = c.settings.connectedSystems.includes(sys);
                        const last = on && c.settings.connectedSystems.length === 1;
                        return (
                          <label key={sys} className="check" title={last ? 'At least one system stays ticked.' : undefined}>
                            <input
                              type="checkbox"
                              checked={on}
                              disabled={last || !c.isEnabled}
                              onChange={() =>
                                ask(
                                  c,
                                  { settings: { connectedSystems: on ? c.settings.connectedSystems.filter((x) => x !== sys) : [...c.settings.connectedSystems, sys] } },
                                  `${on ? 'Removed' : 'Added'} ${sys} ${on ? 'from' : 'to'} '${c.name}'`,
                                  on
                                )
                              }
                            />
                            <span>{sys}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {c.settings.pendingThreshold != null && (
                    <div className="eod-check__settings">
                      <span>Stop if more than</span>
                      <input
                        className="eod-num-input"
                        type="number"
                        min={0}
                        max={999}
                        aria-label="Pending transactions threshold"
                        disabled={!c.isEnabled}
                        value={thresholds[c.id]}
                        onChange={(e) => setThresholds((t) => ({ ...t, [c.id]: e.target.value }))}
                        onBlur={() => applyThreshold(c)}
                        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      />
                      <span>pending, otherwise warn</span>
                    </div>
                  )}
                  {sharing(c) && <em className="eod-check__share">{sharing(c)}</em>}
                </div>
                <div className="eod-check__status">
                  {c.isLocked ? (
                    <span className="eod-always">
                      <Lock size={13} />
                      Always on
                    </span>
                  ) : (
                    <>
                      <span className="eod-check__state">{c.isEnabled ? 'Enabled' : 'Disabled'}</span>
                      <Switch
                        label={`${c.isEnabled ? 'Disable' : 'Enable'} ${c.name}`}
                        checked={c.isEnabled}
                        onChange={(v) => ask(c, { isEnabled: v }, `${v ? 'Enabled' : 'Disabled'} pre-run check '${c.name}'`, !v)}
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="Before EOD starts">
        <div className="eod-settings">
          <SettingRow
            icon={Megaphone}
            title="Warn signed-in users"
            text={`Broadcast banner shown to logged-in users ${session.warnLead} min before EOD starts (${warnAt}).`}
            checked={session.warnUsers}
            onChange={(v) => updateSession({ warnUsers: v })}
          >
            <div className="eod-broadcast">
              <SelectField label="Warn before EOD starts" value={String(session.warnLead)} options={WARN_LEADS.map((n) => ({ value: String(n), label: `${n} min` }))} onChange={(e) => updateSession({ warnLead: Number(e.target.value) })} />
              <div>
                <div className="eod-broadcast__head">
                  <span className="eod-label">Notification message to broadcast</span>
                  {session.message !== DEFAULT_BROADCAST && (
                    <>
                      <span className="eod-tag eod-tag--purple">Customized</span>
                      <button type="button" className="eod-link" onClick={() => updateSession({ message: DEFAULT_BROADCAST })}>
                        <RotateCcw size={13} />
                        Reset to default
                      </button>
                    </>
                  )}
                </div>
                <TextAreaField rows={3} value={message} aria-label="Notification message to broadcast" onChange={(e) => setMessage(e.target.value)} onBlur={() => message !== session.message && updateSession({ message })} />
                <div className="eod-broadcast__foot">
                  <span className="eod-inserts">
                    {[
                      ['Start time', eodStart],
                      ['+ Save trades', SAVE_TRADES],
                      ['+ Read-only notice', READ_ONLY],
                    ].map(([label, text]) => (
                      <button key={label} type="button" className="eod-insert" onClick={() => updateSession({ message: `${message.trim()} ${text}`.trim() })}>
                        {label}
                      </button>
                    ))}
                  </span>
                  <small>{message.length} characters</small>
                </div>
              </div>
            </div>
          </SettingRow>
          <SettingRow icon={LogOut} title="Sign out users when EOD starts" text="Terminates all non-exempt user sessions across branch and central portals." checked={session.signOut} onChange={(v) => updateSession({ signOut: v })} />
          <SettingRow
            icon={UserX}
            title="Block sign-ins and transactions until EOD completes"
            text="Prevents incoming transactional load while ledger posting and roll-forward are active."
            checked={session.blockSignIns}
            onChange={(v) => updateSession({ blockSignIns: v })}
          >
            <div className="eod-exceptions">
              <span className="eod-label">Except</span>
              {SESSION_EXCEPTIONS.map((x) => {
                const on = session.exceptions.includes(x);
                const last = on && session.exceptions.length === 1;
                return (
                  <label key={x} className="check" title={last ? 'At least one group stays selected.' : undefined}>
                    <input type="checkbox" checked={on} disabled={last} onChange={() => updateSession({ exceptions: on ? session.exceptions.filter((y) => y !== x) : [...session.exceptions, x] })} />
                    <span>{x}</span>
                  </label>
                );
              })}
            </div>
          </SettingRow>
          <Callout tone="info">Users are only signed out after the pre-run checks pass. If a check fails, nobody is signed out.</Callout>
        </div>
      </Panel>

      <Modal
        open={Boolean(pending)}
        onClose={cancel}
        title={pending?.relax ? 'Confirm Operational Override' : 'Confirm Pre-Run Check Update'}
        description="This configuration change will take effect immediately and will be recorded in Configuration History."
        icon={pending?.relax ? ShieldAlert : ShieldCheck}
        tone={pending?.relax ? 'warning' : 'neutral'}
        size="md"
        actions={
          <>
            <Button variant="neutral" block={false} onClick={cancel}>
              Cancel
            </Button>
            <Button block={false} onClick={confirm}>
              Confirm & Save
            </Button>
          </>
        }
      >
        {pending && (
          <div className="eod-form">
            <dl className="eod-dl">
              <dt>Check</dt>
              <dd>{pending.check.name}</dd>
              <dt>Change</dt>
              <dd>{pending.summary}</dd>
              {pending.check.appliesTo.length > 1 && (
                <>
                  <dt>Applies to</dt>
                  <dd>{pending.check.appliesTo.join(', ')}</dd>
                </>
              )}
            </dl>
            {pending.relax && (
              <>
                <TextAreaField label="Reason for Change" required rows={3} value={reason} error={tried && !reason.trim() ? 'Operational reason is mandatory when relaxing or disabling a pre-run check.' : undefined} onChange={(e) => setReason(e.target.value)} />
              </>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
