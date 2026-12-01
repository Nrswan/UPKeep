import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ChoiceGrid, Pills, PlacePicker } from '../components/ChoiceGrid';
import { PhotoStrip } from '../components/PhotoStrip';
import { fill, ScanButton } from '../components/ScanButton';
import { Button, confirmAction, DateStepper, Field, Screen, SectionTitle, styles as ui, toNumber } from '../components/ui';
import { todayStr } from '../lib/due';
import { INVENTORY_CATEGORIES, INVENTORY_ROOMS, inventoryCategory, LIMIT_HINT, LIMITED_CATEGORIES, roomLabel } from '../lib/inventory';
import { removePhotos } from '../lib/photos';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { InventoryItem } from '../lib/types';

const num = (n?: number) => (n != null ? String(n) : '');
const SERIAL_KINDS = ['electronics', 'appliances', 'tools', 'music', 'firearms', 'outdoor', 'sports'];

/** Adds one belonging, or edits one when an id is passed. "Save and add another" keeps the room. */
export default function ItemForm() {
  const t = useTheme();
  const params = useLocalSearchParams<{ assetId?: string; id?: string; room?: string }>();
  const existing = useStore((s) => s.inventory.find((i) => i.id === params.id));
  const assets = useStore((s) => s.assets);
  const homes = assets.filter((a) => a.kind === 'home');
  const addItem = useStore((s) => s.addItem);
  const updateItem = useStore((s) => s.updateItem);
  const removeItem = useStore((s) => s.removeItem);

  const [assetId, setAssetId] = useState<string | undefined>(existing ? existing.assetId : (params.assetId ?? (homes.length === 1 ? homes[0].id : undefined)));
  const [room, setRoom] = useState(existing?.room ?? params.room ?? '');
  const [category, setCategory] = useState(existing?.category ?? '');
  const [name, setName] = useState(existing?.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [model, setModel] = useState(existing?.model ?? '');
  const [serial, setSerial] = useState(existing?.serial ?? '');
  const [qty, setQty] = useState(num(existing?.qty));
  const [price, setPrice] = useState(num(existing?.price));
  const [value, setValue] = useState(num(existing?.value));
  const [hasDate, setHasDate] = useState(!!existing?.boughtAt);
  const [boughtAt, setBoughtAt] = useState(existing?.boughtAt ?? todayStr());
  const [note, setNote] = useState(existing?.note ?? '');
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? []);
  const [saved, setSaved] = useState(0);

  const cat = category ? inventoryCategory(category) : undefined;

  const values = (): Omit<InventoryItem, 'id'> => {
    const q = toNumber(qty);
    return {
      assetId,
      room: room || 'other',
      category: category || 'other',
      name: name.trim(),
      brand: brand.trim() || undefined,
      model: model.trim() || undefined,
      serial: serial.trim() || undefined,
      qty: q && q > 1 ? Math.round(q) : undefined,
      price: toNumber(price),
      value: toNumber(value),
      boughtAt: hasDate ? boughtAt : undefined,
      note: note.trim() || undefined,
      photos,
    };
  };

  const save = (another: boolean) => {
    if (existing) {
      removePhotos(existing.photos.filter((p) => !photos.includes(p)));
      updateItem(existing.id, values());
      router.back();
      return;
    }
    addItem(values());
    if (!another) {
      router.back();
      return;
    }
    // Same home and room, fresh everything else.
    setName('');
    setBrand('');
    setModel('');
    setSerial('');
    setQty('');
    setPrice('');
    setValue('');
    setNote('');
    setPhotos([]);
    setHasDate(false);
    setSaved((n) => n + 1);
  };

  const cancel = () => {
    removePhotos(existing ? photos.filter((p) => !existing.photos.includes(p)) : photos);
    router.back();
  };

  const worth = (toNumber(value) ?? toNumber(price) ?? 0) * (toNumber(qty) ?? 1);

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit item' : 'Add to inventory' }} />
      {saved ? (
        <Text style={[ui.sub, { color: t.primary }]}>
          Saved {saved} item{saved === 1 ? '' : 's'} in the {roomLabel(room).toLowerCase()}. Add the next one.
        </Text>
      ) : null}
      {homes.length > 1 ? <PlacePicker assets={homes} value={assetId} onChange={setAssetId} noneLabel="Not at a home" label="Which home?" /> : null}
      <Pills label="Room" value={room} onChange={setRoom} options={INVENTORY_ROOMS.map((r) => ({ value: r, label: roomLabel(r) }))} />
      <ChoiceGrid label="What kind of thing?" options={INVENTORY_CATEGORIES} value={category} onChange={setCategory} />

      {category ? (
        <>
          <PhotoStrip files label="Photos: the item, its serial plate and the receipt" photos={photos} onChange={setPhotos} />
          <View style={local.scans}>
            <ScanButton
              kind="label"
              onPhoto={(n) => setPhotos((p) => [...p, n])}
              onFields={(f) => {
                const filled: string[] = [];
                fill(filled, 'brand', brand, f.brand, setBrand);
                fill(filled, 'model', model, f.model, setModel);
                fill(filled, 'serial number', serial, f.serial, setSerial);
                return filled;
              }}
            />
            <ScanButton
              kind="receipt"
              onPhoto={(n) => setPhotos((p) => [...p, n])}
              onFields={(f) => {
                const filled: string[] = [];
                fill(filled, 'price', price, f.total, setPrice);
                if (f.date && !hasDate) {
                  setHasDate(true);
                  setBoughtAt(f.date);
                  filled.push('date');
                }
                return filled;
              }}
            />
          </View>
          <Field label="What is it?" value={name} onChangeText={setName} placeholder={cat?.examples.split(',')[0] ?? 'Name it'} autoCapitalize="sentences" />
          <View style={local.two}>
            <View style={local.flex}>
              <Field label="Brand" value={brand} onChangeText={setBrand} placeholder="Samsung" autoCapitalize="words" />
            </View>
            <View style={local.flex}>
              <Field label="Model" value={model} onChangeText={setModel} placeholder="QN65" autoCapitalize="characters" autoCorrect={false} />
            </View>
          </View>
          {SERIAL_KINDS.includes(category) || serial ? (
            <Field label="Serial number" value={serial} onChangeText={setSerial} placeholder="On a sticker on the back or bottom" autoCapitalize="characters" autoCorrect={false} />
          ) : null}

          <SectionTitle>Value</SectionTitle>
          <View style={local.two}>
            <View style={local.flex}>
              <Field label="Price paid" value={price} onChangeText={setPrice} placeholder="0.00" keyboardType="decimal-pad" />
            </View>
            <View style={local.flex}>
              <Field label="How many" value={qty} onChangeText={setQty} placeholder="1" keyboardType="number-pad" />
            </View>
          </View>
          <Field
            label="Cost to replace today (optional)"
            value={value}
            onChangeText={setValue}
            placeholder="If it would cost more or less now"
            keyboardType="decimal-pad"
            hint="Many policies pay what it costs to buy new. If you leave this blank, the price paid is used."
          />
          {LIMITED_CATEGORIES.includes(category) && worth >= LIMIT_HINT ? (
            <Text style={[ui.hint, { color: t.warn }]}>Theft coverage for this kind of item is often capped. Ask your agent if it should be listed on your policy.</Text>
          ) : null}
          <Pills
            label="Date bought"
            value={hasDate ? 'yes' : 'no'}
            onChange={(v) => setHasDate(v === 'yes')}
            options={[
              { value: 'no', label: 'Not sure' },
              { value: 'yes', label: 'I know it' },
            ]}
          />
          {hasDate ? <DateStepper label="Bought" value={boughtAt} onChange={setBoughtAt} /> : null}
          <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Gift from mom, appraised in 2024" />

          <Button label="Save" disabled={!name.trim() || !room} onPress={() => save(false)} />
          {!existing ? <Button kind="plain" icon="add" label="Save and add another" disabled={!name.trim() || !room} onPress={() => save(true)} /> : null}
        </>
      ) : (
        <Text style={[ui.sub, { color: t.sub }]}>{room ? 'Pick what kind of thing it is.' : 'Pick the room, then what kind of thing it is.'}</Text>
      )}
      <Button kind="plain" label={saved && !existing ? 'Done' : 'Cancel'} onPress={cancel} />
      {existing ? (
        <Button
          kind="danger"
          label="Delete"
          onPress={() =>
            confirmAction(`Delete ${existing.name}?`, 'Its photos are deleted from this phone too.', 'Delete', () => {
              removePhotos(existing.photos);
              removeItem(existing.id);
              router.back();
            })
          }
        />
      ) : null}
    </Screen>
  );
}

const local = StyleSheet.create({
  two: { flexDirection: 'row', gap: 10 },
  scans: { gap: 4 },
  flex: { flex: 1 },
});
