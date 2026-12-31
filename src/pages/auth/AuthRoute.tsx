import { useWigg2Enabled } from '@/hooks/useWigg2Enabled';
import Auth from '../Auth';
import AuthV2 from './AuthV2';

/** The 2.0 sign-in page behind the wigg-2-0 flag; the current page otherwise. */
export default function AuthRoute() {
  return useWigg2Enabled() ? <AuthV2 /> : <Auth />;
}
