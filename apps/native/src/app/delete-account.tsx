import { useRouter } from 'expo-router';
import { deleteMyAccount } from '@shared/account/deleteAccount';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { DeleteAccountScreen } from '@/screens/DeleteAccountScreen';

export default function DeleteAccountRoute() {
  const router = useRouter();
  const { session } = useAuth();
  return (
    <DeleteAccountScreen
      email={session?.user.email}
      onDelete={() => deleteMyAccount(supabase)}
      onCancel={() => router.back()}
    />
  );
}
