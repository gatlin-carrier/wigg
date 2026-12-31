import { useWigg2Enabled } from '@/hooks/useWigg2Enabled';
import Feed from '../Feed';
import FeedV2 from './FeedV2';

/** The 2.0 feed behind the wigg-2-0 flag; the current feed otherwise. */
export default function FeedRoute({ embedded = false }: { embedded?: boolean }) {
  return useWigg2Enabled() ? <FeedV2 embedded={embedded} /> : <Feed embedded={embedded} />;
}
