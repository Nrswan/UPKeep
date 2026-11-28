import { Stack, useLocalSearchParams } from 'expo-router';

import { InsuranceView } from '../components/InsuranceView';
import { useStore } from '../lib/store';

/** Insurance for one home or vehicle, opened from its page. */
export default function InsuranceFor() {
  const { assetId } = useLocalSearchParams<{ assetId: string }>();
  const name = useStore((s) => s.assets.find((a) => a.id === assetId)?.name);
  return (
    <>
      <Stack.Screen options={{ title: name ? `Insurance  ·  ${name}` : 'Insurance' }} />
      <InsuranceView assetId={assetId} />
    </>
  );
}
