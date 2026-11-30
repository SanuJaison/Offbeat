import { Redirect } from 'expo-router';

import { useAuth } from '../src/auth/AuthContext';
import { LoadingScreen } from '../src/components/LoadingScreen';

export default function Index() {
  const { status } = useAuth();

  if (status === 'loading') return <LoadingScreen />;

  return <Redirect href={status === 'signedIn' ? '/discover' : '/sign-in'} />;
}
