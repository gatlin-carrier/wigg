import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { takePendingReturn } from '@/lib/authReturn';

/**
 * After an OAuth sign-in the provider sends people to /dashboard. If they
 * started from another page (rating a title, opening their profile), take
 * them back there with the same router state.
 */
export default function ReturnAfterSignIn() {
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    const pending = takePendingReturn();
    if (pending) navigate(pending.path, { replace: true, state: pending.state });
  }, [user, navigate]);

  return null;
}
