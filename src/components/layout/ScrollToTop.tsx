import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Starts each new page at the top. Back and Forward (a "POP") are left to the
 * browser, which puts you back where you were on the earlier page.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === 'POP') return;
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname, navigationType]);

  return null;
}
