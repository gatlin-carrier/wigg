import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { TextField } from '@/components/wigg2/TextField';
import { usePageHeader } from '@/contexts/HeaderContext';
import { useAuth } from '@/hooks/useAuth';
import { useAuthRedirect } from '@/hooks/useAuthRedirect';
import { supabase } from '@/integrations/supabase/client';
import { fetchAnswerFeed } from '@/lib/api/services/answerFeed';
import { AnswerCard } from '../feed/AnswerCard';

/** The 2.0 profile: who you are on WIGG, the answers you've given, and signing out. */
export default function ProfileV2() {
  const navigate = useNavigate();
  const { isLoading: authLoading } = useAuthRedirect({ message: 'Sign in to see your answers.' });
  const { user, signOut } = useAuth();
  const userId = user?.id;

  usePageHeader({ title: undefined, subtitle: undefined, showBackButton: true, showHomeButton: true });

  const profileQuery = useQuery({
    queryKey: ['profile-v2', userId],
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('username').eq('id', userId!).maybeSingle();
      if (error) throw error;
      return { username: data?.username ?? '' };
    },
    enabled: Boolean(userId),
  });

  const answersQuery = useQuery({
    queryKey: ['profile-v2-answers', userId],
    queryFn: () => fetchAnswerFeed({ userId }),
    enabled: Boolean(userId),
  });

  const savedName = profileQuery.data?.username ?? '';
  const [username, setUsername] = useState('');
  const [nameStatus, setNameStatus] = useState<'idle' | 'saving' | 'saved' | 'taken' | 'error'>('idle');
  useEffect(() => {
    setUsername(savedName);
  }, [savedName]);

  const saveUsername = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userId) return;
    setNameStatus('saving');
    const { error } = await supabase.from('profiles').update({ username: username.trim() }).eq('id', userId);
    if (error) {
      setNameStatus((error as { code?: string }).code === '23505' ? 'taken' : 'error');
      return;
    }
    setNameStatus('saved');
    void profileQuery.refetch();
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  if (authLoading || !user) {
    return (
      <div role="status" className="flex min-h-[50vh] items-center justify-center">
        <span className="sr-only">Loading…</span>
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }

  const answers = answersQuery.data ?? [];
  const heading = savedName ? `@${savedName}` : 'Your profile';

  return (
    <div className="container mx-auto max-w-2xl px-4 py-6 font-sans">
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Your profile</p>
      {profileQuery.isLoading ? (
        <Skeleton className="mt-2 h-10 w-48 rounded-md" />
      ) : (
        <h1 className="mt-1 font-display text-4xl leading-tight text-foreground">{heading}</h1>
      )}
      {user.email && <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>}

      <section aria-labelledby="answers-heading" className="mt-8">
        <h2 id="answers-heading" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          Your answers
        </h2>
        {answersQuery.isLoading ? (
          <div role="status" className="mt-3 space-y-3">
            <span className="sr-only">Loading your answers…</span>
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        ) : answersQuery.isError ? (
          <div role="alert" className="mt-3 rounded-2xl border border-border bg-card p-5">
            <p className="text-base text-foreground">We couldn&apos;t load your answers.</p>
            <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => void answersQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : answers.length === 0 ? (
          <div className="mt-3 rounded-2xl border-2 border-wz-ink/15 bg-card p-5">
            <p className="font-display text-2xl text-foreground">You haven&apos;t answered anything yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Say when a game, movie, show or book clicked for you.</p>
            <Button asChild variant="cta" className="mt-4 min-h-11 rounded-xl px-5">
              <Link to="/">Find something to rate</Link>
            </Button>
          </div>
        ) : (
          <ol aria-label="Your answers" className="mt-3 space-y-3">
            {answers.map(item => (
              <AnswerCard key={item.id} item={item} showUser={false} />
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="account-heading" className="mt-10">
        <h2 id="account-heading" className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
          Account
        </h2>
        <form onSubmit={event => void saveUsername(event)} className="mt-3 flex items-end gap-2">
          <TextField
            id="profile-username"
            label="Username"
            autoComplete="username"
            value={username}
            disabled={profileQuery.isLoading}
            onChange={event => {
              setUsername(event.target.value);
              setNameStatus('idle');
            }}
            className="flex-1"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={nameStatus === 'saving' || !username.trim() || username.trim() === savedName}
            className="h-12 rounded-xl border-2 border-wz-ink"
          >
            Save username
          </Button>
        </form>
        {nameStatus === 'saved' && <p className="mt-2 text-sm text-foreground">Username saved.</p>}
        {(nameStatus === 'taken' || nameStatus === 'error') && (
          <p role="alert" className="mt-2 text-sm text-foreground">
            {nameStatus === 'taken'
              ? 'That username is taken. Try another.'
              : "We couldn't save your username. Try again."}
          </p>
        )}

        <Button type="button" variant="outline" onClick={() => void handleSignOut()} className="mt-6 min-h-11">
          Sign out
        </Button>
      </section>
    </div>
  );
}
