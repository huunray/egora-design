import BrandPanel from './BrandPanel.jsx';
import Badge from './Badge.jsx';
import './AuthLayout.css';

export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <BrandPanel />
      <main className="auth__main">
        <header className="auth__top">
          <Badge>Treasury access · v2.0</Badge>
        </header>
        <div className="auth__content">{children}</div>
        <footer className="auth__footer">
          Powered by <strong>Union Systems Limited</strong>
        </footer>
      </main>
    </div>
  );
}
