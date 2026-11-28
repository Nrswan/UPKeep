import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { PlacePicker } from '../components/ChoiceGrid';
import { Button, Card, Empty, IconBadge, Screen, SectionTitle, styles as ui } from '../components/ui';
import { money } from '../lib/diy';
import { todayStr } from '../lib/due';
import { buildInventoryHtml, inventoryPhotoNames } from '../lib/insuranceReport';
import { byRoom, inventoryCategory, inventoryTotal, itemGaps, itemWorth, LIMIT_HINT, matchesItem, needsRider } from '../lib/inventory';
import { isPdf } from '../lib/insurance';
import { photoDataUris, shareReport } from '../lib/io';
import { photoUri } from '../lib/photos';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { InventoryItem } from '../lib/types';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const HOW = [
  'Walk one room at a time and take a photo of each thing worth more than about $50.',
  'Snap the serial number plate on electronics, tools and appliances.',
  'Add receipts when you have them. A guess at the price is better than nothing.',
  'Make the PDF and keep a copy off this phone, like in your email.',
];

/** Belongings, room by room. With an assetId it shows one home. */
export default function InventoryScreen() {
  const t = useTheme();
  const { assetId: startAsset } = useLocalSearchParams<{ assetId?: string }>();
  const all = useStore((s) => s.inventory);
  const assets = useStore((s) => s.assets);
  const homes = assets.filter((a) => a.kind === 'home');
  const [assetId, setAssetId] = useState<string | undefined>(startAsset ?? (homes.length === 1 ? homes[0].id : undefined));
  const [query, setQuery] = useState('');
  const [hideCosts, setHideCosts] = useState(false);
  const [busy, setBusy] = useState(false);

  const mine = useMemo(() => (assetId ? all.filter((i) => i.assetId === assetId) : all), [all, assetId]);
  const shown = mine.filter((i) => matchesItem(i, query));
  const rooms = byRoom(shown);
  const total = inventoryTotal(mine);
  const riders = needsRider(mine);
  const missing = mine.filter((i) => itemGaps(i).length).length;
  const home = assets.find((a) => a.id === assetId);

  const makePdf = async () => {
    if (busy || !mine.length) return;
    setBusy(true);
    try {
      const photoSrc = await photoDataUris(inventoryPhotoNames(mine));
      const title = home?.name ?? 'My home';
      await shareReport(buildInventoryHtml({ title, items: mine, today: todayStr(), hideCosts, photoSrc }), `${title} inventory`, 'insurance');
    } catch {
      Alert.alert('Could not make the PDF', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Home inventory' }} />
      {homes.length > 1 ? <PlacePicker assets={homes} value={assetId} onChange={setAssetId} noneLabel="All homes" label="Which home?" /> : null}

      {mine.length === 0 ? (
        <>
          <Empty
            icon="cube-outline"
            title="List what you own"
            body="After a fire or break-in, your insurance company asks for a list of everything you lost. Most people have to guess. A few minutes per room now saves a lot of money later."
          />
          <Card style={local.steps}>
            {HOW.map((s, i) => (
              <View key={i} style={local.step}>
                <View style={[local.num, { backgroundColor: t.blueBg }]}>
                  <Text style={[local.numText, { color: t.blue }]}>{i + 1}</Text>
                </View>
                <Text style={[ui.sub, local.flex, { color: t.text }]}>{s}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : (
        <Card style={local.total}>
          <Text style={[local.totalNum, { color: t.text }]}>{money(total, false)}</Text>
          <Text style={[ui.sub, { color: t.sub }]}>
            {mine.length} item{mine.length === 1 ? '' : 's'} in {byRoom(mine).length} room{byRoom(mine).length === 1 ? '' : 's'}
            {missing ? `  ·  ${missing} missing a photo, price or serial` : ''}
          </Text>
        </Card>
      )}

      {riders.length ? (
        <Card style={{ ...local.warn, backgroundColor: t.warnBg }}>
          <Text style={[ui.sub, { color: t.text }]}>
            {riders.length === 1 ? `${riders[0].name} is` : `${riders.length} items are`} worth {money(LIMIT_HINT, false)} or more. Many policies cap theft coverage
            for jewelry, art, collectibles and firearms at a low amount. Ask your agent if you need to add them to your policy.
          </Text>
        </Card>
      ) : null}

      {mine.length > 6 ? (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search, like TV or serial"
          placeholderTextColor={t.sub}
          accessibilityLabel="Search inventory"
          autoCorrect={false}
          style={[ui.input, { color: t.text, backgroundColor: t.card, borderColor: t.line }]}
        />
      ) : null}

      {rooms.map((r) => (
        <View key={r.room} style={local.group}>
          <View style={local.roomHead}>
            <SectionTitle>
              {r.label} ({r.count})
            </SectionTitle>
            <Text style={[ui.sub, { color: t.sub }]}>{money(r.worth, false)}</Text>
          </View>
          <Card style={local.list}>
            {r.items.map((i, n) => (
              <ItemRow key={i.id} item={i} first={n === 0} />
            ))}
          </Card>
          <Button small kind="plain" icon="add" label={`Add to ${r.label.toLowerCase()}`} onPress={() => router.push({ pathname: '/item', params: { room: r.room, ...(assetId ? { assetId } : {}) } })} />
        </View>
      ))}
      {query && !shown.length ? <Text style={[ui.sub, { color: t.sub }]}>Nothing matches that search.</Text> : null}

      <Button icon="add" label={mine.length ? 'Add something' : 'Start with one room'} onPress={() => router.push({ pathname: '/item', params: assetId ? { assetId } : {} })} />

      {mine.length ? (
        <>
          <SectionTitle>Inventory PDF</SectionTitle>
          <Card style={local.opts}>
            <Text style={[ui.sub, { color: t.text }]}>Every item with photos, serial numbers and value, room by room. Email a copy to yourself so it survives if the phone does not.</Text>
            <View style={local.opt}>
              <Text style={[ui.sub, local.flex, { color: t.text }]}>Leave out prices and values</Text>
              <Switch value={hideCosts} onValueChange={setHideCosts} accessibilityLabel="Leave out prices and values" />
            </View>
          </Card>
          <Button icon="document-text-outline" label={busy ? 'Working' : 'Make inventory PDF'} disabled={busy} onPress={makePdf} />
          <Text style={[local.small, { color: t.sub }]}>The inventory is also part of the insurance summary PDF.</Text>
        </>
      ) : null}
    </Screen>
  );
}

function ItemRow({ item, first }: { item: InventoryItem; first: boolean }) {
  const t = useTheme();
  const cat = inventoryCategory(item.category);
  const pic = item.photos.find((p) => !isPdf(p));
  const gaps = itemGaps(item);
  const worth = itemWorth(item);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}. Open`}
      onPress={() => router.push({ pathname: '/item', params: { id: item.id } })}
      style={[local.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line }]}
    >
      {pic ? <Image source={{ uri: photoUri(pic) }} style={[local.thumb, { backgroundColor: t.muted }]} /> : <IconBadge name={cat.icon as IconName} color={cat.color} size={44} />}
      <View style={local.main}>
        <Text style={[local.title, { color: t.text }]} numberOfLines={1}>
          {item.name}
          {item.qty && item.qty > 1 ? ` x ${item.qty}` : ''}
        </Text>
        <Text style={[ui.sub, { color: t.sub }]} numberOfLines={1}>
          {[item.brand, item.model].filter(Boolean).join(' ') || cat.label}
        </Text>
        {gaps.length ? <Text style={[local.gap, { color: t.warn }]}>Add a {gaps.join(', ')}</Text> : null}
      </View>
      <Text style={[local.worth, { color: t.text }]}>{worth ? money(worth, false) : ''}</Text>
    </Pressable>
  );
}

const local = StyleSheet.create({
  steps: { gap: 10 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  numText: { fontSize: 13, fontWeight: '700' },
  flex: { flex: 1 },
  total: { alignItems: 'center', gap: 2 },
  totalNum: { fontSize: 30, fontWeight: '800' },
  warn: { borderWidth: 0 },
  group: { gap: 8 },
  roomHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  list: { paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  thumb: { width: 44, height: 44, borderRadius: 10 },
  main: { flex: 1, gap: 1 },
  title: { fontSize: 16, fontWeight: '600' },
  gap: { fontSize: 12, fontWeight: '600' },
  worth: { fontSize: 15, fontWeight: '700' },
  opts: { gap: 12 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  small: { fontSize: 12, textAlign: 'center' },
});
