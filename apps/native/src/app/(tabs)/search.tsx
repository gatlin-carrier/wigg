import { useLocalSearchParams, useRouter } from 'expo-router';
import { titleKindFromUrl } from '@shared/titles/titleDetails';
import { searchAllTitles } from '@/lib/titleSearch';
import { toFilter } from '@/search/filters';
import { SearchScreen } from '@/screens/SearchScreen';

export default function SearchTab() {
  const router = useRouter();
  const { q, type } = useLocalSearchParams<{ q?: string; type?: string }>();
  return (
    <SearchScreen
      search={searchAllTitles}
      initialQuery={q ?? ''}
      initialFilter={toFilter(type)}
      onOpen={(item) => {
        const target = titleKindFromUrl(item.url);
        if (target) router.push({ pathname: '/title/[kind]/[id]', params: target });
      }}
    />
  );
}
