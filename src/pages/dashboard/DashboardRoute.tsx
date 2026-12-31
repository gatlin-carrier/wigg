import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useWigg2Enabled } from '@/hooks/useWigg2Enabled';
import Dashboard from '../Dashboard';

/**
 * With 2.0 on, the 2.0 home covers what the dashboard's tabs did (browse, rate, the feed),
 * so /dashboard goes home. It waits for sign-in to settle first, so a sign-in that lands
 * here (Google, GitHub, the email link) finishes before the address changes.
 */
export default function DashboardRoute() {
  const isWigg2 = useWigg2Enabled();
  const { loading } = useAuth();
  if (!isWigg2) return <Dashboard />;
  if (loading) {
    return (
      <div role="status" className="flex min-h-[50vh] items-center justify-center">
        <span className="sr-only">Loading…</span>
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }
  return <Navigate to="/" replace />;
}
