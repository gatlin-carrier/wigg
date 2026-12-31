import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2, MailCheck } from 'lucide-react';
import { FcGoogle } from 'react-icons/fc';
import { FaGithub } from 'react-icons/fa';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/wigg2/SegmentedControl';
import { TextField } from '@/components/wigg2/TextField';
import { usePageHeader } from '@/contexts/HeaderContext';
import { useAuth } from '@/hooks/useAuth';
import { clearPendingReturn, readReturnState, safeReturnPath, savePendingReturn } from '@/lib/authReturn';

type Mode = 'signin' | 'signup';

const MODES: Array<{ value: Mode; label: string }> = [
  { value: 'signin', label: 'Sign in' },
  { value: 'signup', label: 'Create account' },
];

/** The same defaults the current page saves when nobody picks media types. */
const DEFAULT_PREFERENCES = [
  { type: 'Movie', priority: 1 },
  { type: 'TV Show', priority: 2 },
  { type: 'Game', priority: 3 },
  { type: 'Book', priority: 4 },
  { type: 'Podcast', priority: 5 },
];

function messageOf(error: unknown): string | undefined {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message
    : undefined;
}

/** The 2.0 sign-in page: one card, Google and GitHub first, then email. */
export default function AuthV2() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp, signInWithOAuth, loading } = useAuth();

  usePageHeader({ title: undefined, subtitle: undefined, showBackButton: true, showHomeButton: true });

  const params = new URLSearchParams(location.search);
  const reason = params.get('message');
  const returnTo = safeReturnPath(params.get('returnTo'));
  const returnState = readReturnState(location.state);

  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ title: string; detail?: string } | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    if (mode === 'signin') {
      const { error: signInError } = await signIn(email, password);
      if (signInError) {
        setError({ title: "We couldn't sign you in.", detail: messageOf(signInError) });
        setBusy(false);
        return;
      }
      // Back to where sign-in was asked for, replacing this page so Back skips the form.
      clearPendingReturn();
      navigate(returnTo || '/dashboard', { replace: true, state: returnTo ? returnState : undefined });
      return;
    }

    const trimmed = username.trim();
    const { error: signUpError } = await signUp(email, password, trimmed || undefined, {
      username: trimmed,
      preferred_media_types: DEFAULT_PREFERENCES,
    });
    if (signUpError) {
      setError({ title: "We couldn't create your account.", detail: messageOf(signUpError) });
    } else {
      setSentTo(email);
    }
    setBusy(false);
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    setBusy(true);
    setError(null);
    // OAuth leaves the site and comes back to /dashboard; remember where to go next.
    if (returnTo) savePendingReturn({ path: returnTo, state: returnState });
    const { error: oauthError } = await signInWithOAuth(provider);
    if (oauthError) {
      clearPendingReturn();
      setError({ title: "We couldn't sign you in.", detail: messageOf(oauthError) });
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div role="status" className="flex min-h-[50vh] items-center justify-center">
        <span className="sr-only">Loading…</span>
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }

  if (sentTo) {
    return (
      <div className="container mx-auto flex max-w-md flex-col items-center px-4 py-12 text-center font-sans">
        <span
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-wz-ink bg-wz-yellow text-wz-navy shadow-pop-sm"
        >
          <MailCheck className="h-7 w-7" />
        </span>
        <h1 className="mt-5 font-display text-3xl text-foreground">Check your email</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {`We sent a link to ${sentTo}. Open it to finish making your account, then sign in.`}
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-6 min-h-11"
          onClick={() => {
            setSentTo(null);
            switchMode('signin');
          }}
        >
          Back to sign in
        </Button>
      </div>
    );
  }

  const isSignIn = mode === 'signin';

  return (
    <div className="container mx-auto max-w-md px-4 py-8 font-sans">
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Your account</p>
      <h1 className="mt-1 font-display text-4xl leading-tight text-foreground">Sign in to WIGG</h1>
      {reason && <p className="mt-2 text-base text-foreground">{reason}</p>}

      <Card variant="pop" className="mt-6 p-5">
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void handleOAuth('google')}
            className="min-h-12 rounded-xl border-2 border-wz-ink"
          >
            <FcGoogle className="mr-2 h-5 w-5" aria-hidden="true" />
            <span>
              <span className="sr-only">Continue with </span>Google
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void handleOAuth('github')}
            className="min-h-12 rounded-xl border-2 border-wz-ink"
          >
            <FaGithub className="mr-2 h-5 w-5" aria-hidden="true" />
            <span>
              <span className="sr-only">Continue with </span>GitHub
            </span>
          </Button>
        </div>

        <p className="my-5 flex items-center gap-3 font-mono text-2xs uppercase tracking-wider text-muted-foreground">
          <span aria-hidden="true" className="h-px flex-1 bg-wz-ink/15" />
          or with email
          <span aria-hidden="true" className="h-px flex-1 bg-wz-ink/15" />
        </p>

        <SegmentedControl label="Sign in or create an account" options={MODES} value={mode} onChange={switchMode} />

        <form onSubmit={event => void handleSubmit(event)} className="mt-5 space-y-4">
          {!isSignIn && (
            <TextField
              id="auth-username"
              label="Username (optional)"
              type="text"
              autoComplete="username"
              value={username}
              onChange={event => setUsername(event.target.value)}
            />
          )}
          <TextField
            id="auth-email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
          <TextField
            id="auth-password"
            label="Password"
            type="password"
            autoComplete={isSignIn ? 'current-password' : 'new-password'}
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
          />

          {error && (
            <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-3 text-sm text-foreground">
              <p className="font-medium">{error.title}</p>
              {error.detail && <p className="mt-1 text-muted-foreground">{error.detail}</p>}
            </div>
          )}

          <Button type="submit" variant="cta" size="xl" disabled={busy} className="w-full">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSignIn ? 'Sign in' : 'Create account'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
