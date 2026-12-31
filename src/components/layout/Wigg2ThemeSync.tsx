import { useEffect } from 'react';
import { useWigg2Enabled } from '@/hooks/useWigg2Enabled';

/**
 * WIGG 2.0 has one look, the homepage's navy and purple. While the flag is on, the
 * page root gets the `wigg2` class, whose colors in index.css win over light and dark,
 * so every screen, dialog and toast shares it. Turning the flag off hands the theme back.
 * (next-themes owns the light/dark class, so this leaves that class alone.)
 */
export default function Wigg2ThemeSync() {
  const enabled = useWigg2Enabled();

  useEffect(() => {
    document.documentElement.classList.toggle('wigg2', enabled);
  }, [enabled]);

  return null;
}
