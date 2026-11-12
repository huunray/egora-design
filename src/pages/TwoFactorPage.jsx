import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, TimerOff } from 'lucide-react';
import AuthLayout from '../components/AuthLayout.jsx';
import BackLink from '../components/BackLink.jsx';
import Badge from '../components/Badge.jsx';
import OtpInput from '../components/OtpInput.jsx';
import Button from '../components/Button.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import { approvedPolicies } from '../data/policies.js';
import { recordSuccessfulLogin, usersStore } from '../data/users.js';
import './TwoFactorPage.css';

const CODE_LENGTH = 6;
// the mock authenticator app approves a number-matching request after this many seconds
const APP_APPROVES_AFTER = 6;

const METHODS = [
  { value: 'otp', label: 'OTP' },
  { value: 'number', label: 'Authenticator' },
];

// the signed-in person's email: from their user record (username or email), or what they typed if it's an email
const emailFor = (login) => {
  const key = String(login).trim().toLowerCase();
  const user = usersStore.find((u) => u.username.toLowerCase() === key || u.email.toLowerCase() === key);
  return user?.email ?? (key.includes('@') ? key : '');
};
const maskEmail = (email) => {
  const [name = '', domain = ''] = email.split('@');
  return `${name.slice(0, 2)}***@${domain}`;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// the current time, moving on once a second
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function Timer({ label, left }) {
  return (
    <p className={`tfa__timer${left < 10 ? ' is-low' : ''}`}>
      {label} <b>{clock(left)}</b>
    </p>
  );
}

// A code or request that ran out: the user starts again from their login and password
function Expired({ title }) {
  const navigate = useNavigate();
  return (
    <div className="tfa__expired">
      <span className="tfa__expired-icon">
        <TimerOff size={22} />
      </span>
      <h3>{title}</h3>
      <Button type="button" onClick={() => navigate('/login')}>
        Sign in again
      </Button>
    </div>
  );
}

/**
 * Step 2 of sign-in: two-factor verification, after username / email and password. The bank picks the default
 * method in Administration › Security Policy (Two-Factor Method); the OTP | Authenticator switch at the top right
 * offers the other one.
 *  - OTP: a 6-digit code sent to the user's email.
 *  - Authenticator: the user selects the number shown here in their authenticator app.
 * Each method has its own countdown (the policy's OTP Validity), started the first time it is shown and kept when
 * switching back and forth; when one runs out, that method says so and the user signs in again.
 * A good verification records a LOGIN process record and opens Home.
 */
export default function TwoFactorPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const policy = approvedPolicies();
  const [method, setMethod] = useState(policy.twoFactorMethod === 'number' ? 'number' : 'otp');
  // when each method's countdown started (ms), set the first time it's shown
  const [started, setStarted] = useState(() => ({ [method]: Date.now() }));
  const now = useNow();

  if (!state?.login) return <Navigate to="/login" replace />;

  const choose = (m) => {
    setMethod(m);
    setStarted((s) => (s[m] ? s : { ...s, [m]: Date.now() }));
  };
  const elapsed = Math.max(0, Math.floor((now - (started[method] ?? now)) / 1000));
  const left = Math.max(0, policy.otpValiditySeconds - elapsed);
  const signIn = () => {
    recordSuccessfulLogin(state.username ?? state.login);
    navigate('/home');
  };

  return (
    <AuthLayout>
      <div className="verify">
        <div className="tfa__top">
          <BackLink to="/login">Back to sign in</BackLink>
          <SegmentedControl size="sm" label="Verification method" options={METHODS} value={method} onChange={choose} />
        </div>
        <div className="verify__badge">
          <Badge dot={false}>Two-factor verification</Badge>
        </div>
        {method === 'number' ? (
          <NumberMatchStep key="number" left={left} elapsed={elapsed} onApproved={signIn} />
        ) : (
          <OtpStep key="otp" email={emailFor(state.login)} left={left} onVerified={signIn} />
        )}
      </div>
    </AuthLayout>
  );
}

function OtpStep({ email, left, onVerified }) {
  const [code, setCode] = useState('');

  const verify = (e) => {
    e.preventDefault();
    // TODO(backend): verify the code; the prototype accepts any 6 digits
    onVerified();
  };

  return (
    <>
      <h2 className="verify__title">Enter verification code</h2>
      {left <= 0 ? (
        <Expired title="Code expired" />
      ) : (
        <form className="tfa__form" onSubmit={verify}>
          <p className="verify__text">
            We sent a 6-digit code to <b>{email ? maskEmail(email) : 'your registered email'}</b>
          </p>
          <OtpInput length={CODE_LENGTH} value={code} onChange={setCode} />
          <Timer label="Code expires in" left={left} />
          <Button type="submit" disabled={code.length < CODE_LENGTH}>
            Verify code
          </Button>
        </form>
      )}
    </>
  );
}

function NumberMatchStep({ left, elapsed, onApproved }) {
  const number = useMemo(() => 10 + Math.floor(Math.random() * 90), []);
  // the mock app approves a few seconds in, while the request is still valid
  const done = elapsed >= APP_APPROVES_AFTER && left > 0;

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(onApproved, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  return (
    <>
      <h2 className="verify__title">Approve sign-in</h2>
      {left <= 0 ? (
        <Expired title="Request expired" />
      ) : (
        <>
          <div className="tfa__match">
            <span className="tfa__number" aria-label={`Number to select: ${number}`}>
              {number}
            </span>
            <p className="verify__text">Select this number in your authenticator app</p>
          </div>
          {done ? (
            <p className="tfa__status is-approved">
              <CheckCircle2 size={16} /> Approved — signing you in
            </p>
          ) : (
            <>
              <p className="tfa__status">
                <span className="tfa__spinner" /> Waiting for approval
              </p>
              <Timer label="Request expires in" left={left} />
            </>
          )}
        </>
      )}
    </>
  );
}
