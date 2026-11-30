import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';

import { useAuth } from '../src/auth/AuthContext';
import { LoadingScreen } from '../src/components/LoadingScreen';
import { loadLastTab } from '../src/navigation/lastTab';

export default function Index() {
  const { status } = useAuth();
  const [target, setTarget] = useState(null);

  useEffect(() => {
    let active = true;

    if (status === 'signedIn') {
      // Reloading the app should return to the tab you were on, not always Home.
      loadLastTab().then((tab) => {
        if (active) setTarget(tab ? `/${tab}` : '/discover');
      });
    } else if (status === 'signedOut') {
      setTarget('/sign-in');
    }

    return () => {
      active = false;
    };
  }, [status]);

  if (status === 'loading' || !target) return <LoadingScreen />;

  return <Redirect href={target} />;
}
