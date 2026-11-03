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
import { usersStore } from '../data/users.js';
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

// seconds left, ticking down once a second from `seconds`
function useCountdown(seconds) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return left;
}

function Timer({ label, left }) {
  return (
    <p className={`tfa__timer${left <= 10 ? ' is-low' : ''}`}>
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
 * method in Administration › Policies (Two-Factor Method); the switch at the top right offers the other one.
 *  - OTP: a 6-digit code sent to the user's email.
 *  - Authenticator: the user selects the number shown here in their authenticator app.
 * Either one expires after the policy's OTP Validity; then the user signs in again.
 */
export default function TwoFactorPage() {
  const { state } = useLocation();
  const policy = approvedPolicies();
  const [method, setMethod] = useState(policy.twoFactorMethod);
  const [expired, setExpired] = useState(false);

  if (!state?.login) return <Navigate to="/login" replace />;

  const step = { validity: policy.otpValiditySeconds, expired, onExpired: () => setExpired(true) };

  return (
    <AuthLayout>
      <div className="verify">
        <div className="tfa__top">
          <BackLink to="/login">Back to sign in</BackLink>
          <SegmentedControl size="sm" label="Verification method" options={METHODS} value={method} onChange={setMethod} disabled={expired} />
        </div>
        <div className="verify__badge">
          <Badge dot={false}>Two-factor verification</Badge>
        </div>
        {/* a new method starts its own countdown */}
        {method === 'number' ? <NumberMatchStep key="number" {...step} /> : <OtpStep key="otp" email={emailFor(state.login)} {...step} />}
      </div>
    </AuthLayout>
  );
}

function OtpStep({ email, validity, expired, onExpired }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const left = useCountdown(validity);

  useEffect(() => {
    if (left <= 0) onExpired();
  }, [left, onExpired]);

  const verify = (e) => {
    e.preventDefault();
    // TODO: call verify-code API
    navigate('/home');
  };

  return (
    <>
      <h2 className="verify__title">Enter verification code</h2>
      {expired ? (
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

function NumberMatchStep({ validity, expired, onExpired }) {
  const navigate = useNavigate();
  const number = useMemo(() => 10 + Math.floor(Math.random() * 90), []);
  const left = useCountdown(validity);
  const approved = left > 0 && validity - left >= APP_APPROVES_AFTER;

  useEffect(() => {
    if (left <= 0 && !approved) onExpired();
  }, [left, approved, onExpired]);

  useEffect(() => {
    if (!approved) return;
    const t = setTimeout(() => navigate('/home'), 900);
    return () => clearTimeout(t);
  }, [approved, navigate]);

  return (
    <>
      <h2 className="verify__title">Approve sign-in</h2>
      {expired ? (
        <Expired title="Request expired" />
      ) : (
        <>
          <div className="tfa__match">
            <span className="tfa__number" aria-label={`Number to select: ${number}`}>
              {number}
            </span>
            <p className="verify__text">Select this number in your authenticator app</p>
          </div>
          {approved ? (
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
