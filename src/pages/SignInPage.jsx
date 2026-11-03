import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import FormCard from '../components/FormCard.jsx';
import TextField from '../components/TextField.jsx';
import Checkbox from '../components/Checkbox.jsx';
import Button from '../components/Button.jsx';
import './SignInPage.css';

// Step 1 of sign-in: username or email, and password, checked against the bank's directory (AD) — single sign-on
// is how it works underneath, not a separate option. Step 2 is the two-factor check (/login/verify).
export default function SignInPage() {
  const navigate = useNavigate();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);

  const canSubmit = login.trim() !== '' && password !== '';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    // TODO: call sign-in API (directory / AD)
    navigate('/login/verify', { state: { login: login.trim() } });
  };

  return (
    <AuthLayout>
      <FormCard title="Sign in to your vault" subtitle="Continue to the Egora Treasury workspace">
        <form className="signin__form" onSubmit={handleSubmit} noValidate>
          <TextField
            label="Username"
            placeholder="Enter your username or email"
            autoComplete="username"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            required
          />
          <TextField
            label="Password"
            type="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Checkbox label="Remember me" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <Button type="submit" disabled={!canSubmit}>
            Sign in to Egora
          </Button>
        </form>

        <p className="signin__policy">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4M12 8h.01" />
          </svg>
          <span>
            Access is gated by your organization’s security policy. By signing in you agree to the{' '}
            <Link to="#">Security Terms</Link> and <Link to="#">Data Handling Policy</Link>.
          </span>
        </p>
      </FormCard>
    </AuthLayout>
  );
}
