import { router, Stack } from 'expo-router';

import { Guide } from '../components/Guide';

/** The quick guide, opened again from Settings. */
export default function GuideScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Guide onDone={() => router.back()} />
    </>
  );
}
