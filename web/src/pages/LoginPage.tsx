import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@lumina-w/w-ui';
import { Globe, Moon, Sun } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const { locale, t, toggleLocale } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const next = await login(username, password);
      if (next.mfa_verified) {
        navigate('/', { replace: true });
      } else if (next.mfa_enrolled) {
        navigate('/mfa/verify', { replace: true });
      } else {
        navigate('/mfa/setup', { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="fixed right-4 top-4 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={t.topbar.toggleTheme}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-fg-muted hover:bg-subtle hover:text-fg"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={toggleLocale}
          aria-label={t.topbar.switchLanguage}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold uppercase text-fg-muted hover:bg-subtle hover:text-fg"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{locale.toUpperCase()}</span>
        </button>
      </div>

      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-action text-sm font-extrabold text-on-action">
            W
          </span>
          <div>
            <h1 className="font-display text-lg font-bold text-fg">{t.auth.signInTitle}</h1>
            <p className="text-xs text-fg-muted">{t.auth.signInSubtitle}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="username" className="mb-1 block text-xs font-medium text-fg">
              {t.auth.username}
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="os-input"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-xs font-medium text-fg">
              {t.auth.password}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="os-input"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            icon="arrow-right"
            loading={submitting}
            loadingLabel={t.auth.signingIn}
            className="w-full justify-center"
          >
            {t.auth.signIn}
          </Button>
        </form>
      </div>
    </div>
  );
}
