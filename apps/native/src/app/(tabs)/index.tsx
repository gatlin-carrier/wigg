import { useRouter } from 'expo-router';
import { HomeScreen } from '@/screens/HomeScreen';

export default function HomeTab() {
  const router = useRouter();
  return (
    <HomeScreen
      onSearch={({ query, filter }) => router.navigate({ pathname: '/search', params: { q: query, type: filter } })}
    />
  );
}
