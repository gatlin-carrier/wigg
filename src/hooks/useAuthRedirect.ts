import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth';
import { buildSignInPath } from '@/lib/authReturn';

interface UseAuthRedirectOptions {
  redirectTo?: string;
  message?: string;
  enabled?: boolean;
}

/**
 * Hook that automatically redirects unauthenticated users to the auth page
 * with a message explaining why they were redirected.
 * 
 * @param options Configuration options
 * @returns whether the user is authenticated
 */
export function useAuthRedirect(options: UseAuthRedirectOptions = {}) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  const {
    redirectTo = '/auth',
    message = 'Please sign in to continue',
    enabled = true
  } = options;

  useEffect(() => {
    if (!enabled || loading) return;
    
    if (!user) {
      // Keep the page's router state (for example the title being rated) so
      // signing in brings people back to the same thing.
      const signInPath = buildSignInPath(location.pathname + location.search, message);
      const redirectUrl = redirectTo === '/auth' ? signInPath : signInPath.replace(/^\/auth/, redirectTo);
      navigate(redirectUrl, { replace: true, state: { returnState: location.state } });
    }
  }, [user, loading, enabled, redirectTo, message, location.pathname, location.search, location.state, navigate]);

  return { 
    isAuthenticated: !!user, 
    isLoading: loading,
    user 
  };
}