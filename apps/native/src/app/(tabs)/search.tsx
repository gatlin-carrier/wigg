import { useLocalSearchParams } from 'expo-router';
import { searchAllTitles } from '@/lib/titleSearch';
import { toFilter } from '@/search/filters';
import { SearchScreen } from '@/screens/SearchScreen';

export default function SearchTab() {
  const { q, type } = useLocalSearchParams<{ q?: string; type?: string }>();
  return <SearchScreen search={searchAllTitles} initialQuery={q ?? ''} initialFilter={toFilter(type)} />;
}
