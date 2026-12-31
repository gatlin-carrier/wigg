import { useWigg2Enabled } from '@/hooks/useWigg2Enabled';
import Profile from '../Profile';
import ProfileV2 from './ProfileV2';

/** The 2.0 profile behind the wigg-2-0 flag; the current settings page otherwise. */
export default function ProfileRoute() {
  return useWigg2Enabled() ? <ProfileV2 /> : <Profile />;
}
