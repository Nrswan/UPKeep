import { findRoom } from './diy';
import type { InventoryItem } from './types';

/**
 * A home inventory: the things you own, room by room, so you can prove what
 * was lost after a fire, flood or break-in.
 */
export type InventoryCategory = { key: string; label: string; icon: string; color: string; examples: string };

export const INVENTORY_CATEGORIES: InventoryCategory[] = [
  { key: 'electronics', label: 'Electronics', icon: 'television', color: '#2D7FD3', examples: 'TV, laptop, game console' },
  { key: 'appliances', label: 'Appliances', icon: 'fridge-outline', color: '#176B7A', examples: 'Fridge, washer, microwave' },
  { key: 'furniture', label: 'Furniture', icon: 'sofa-outline', color: '#8A5A00', examples: 'Couch, bed, dresser' },
  { key: 'jewelry', label: 'Jewelry and watches', icon: 'diamond-stone', color: '#C9418B', examples: 'Ring, necklace, watch' },
  { key: 'tools', label: 'Tools', icon: 'toolbox-outline', color: '#E07B1F', examples: 'Drill set, saw, compressor' },
  { key: 'outdoor', label: 'Bikes and outdoor', icon: 'bike', color: '#1F8A63', examples: 'Bike, grill, camping gear' },
  { key: 'kitchen', label: 'Kitchen', icon: 'pot-steam-outline', color: '#B8431C', examples: 'Mixer, cookware, dishes' },
  { key: 'clothing', label: 'Clothing', icon: 'tshirt-crew-outline', color: '#7B56D6', examples: 'Coats, shoes, suits' },
  { key: 'music', label: 'Music and hobbies', icon: 'guitar-acoustic', color: '#6D4AC4', examples: 'Guitar, camera, drone' },
  { key: 'art', label: 'Art and collectibles', icon: 'palette-outline', color: '#B3261E', examples: 'Paintings, cards, coins' },
  { key: 'sports', label: 'Sports and fitness', icon: 'dumbbell', color: '#1B4E96', examples: 'Treadmill, golf clubs' },
  { key: 'firearms', label: 'Firearms and safes', icon: 'safe-square-outline', color: '#5E6B64', examples: 'Gun safe, rifles' },
  { key: 'other', label: 'Other', icon: 'package-variant', color: '#5E6B64', examples: 'Anything else' },
];

export function inventoryCategory(key: string): InventoryCategory {
  return INVENTORY_CATEGORIES.find((c) => c.key === key) ?? INVENTORY_CATEGORIES[INVENTORY_CATEGORIES.length - 1];
}

/**
 * Categories many policies cover only up to a small amount for theft unless
 * you add them as a rider. The exact limit depends on the policy.
 */
export const LIMITED_CATEGORIES = ['jewelry', 'art', 'firearms', 'music'];
export const LIMIT_HINT = 1500;

/** Rooms people usually walk through for an inventory, in that order. */
export const INVENTORY_ROOMS = ['living', 'kitchen', 'dining', 'bedroom', 'bathroom', 'office', 'laundry', 'garage', 'basement', 'hallway', 'yard', 'other'];

export function roomLabel(key: string): string {
  return findRoom(key).label;
}

/** What one line is worth: what it would cost to replace, or else what was paid, times how many. */
export function itemWorth(i: Pick<InventoryItem, 'qty' | 'price' | 'value'>): number {
  const each = i.value ?? i.price ?? 0;
  return Math.round(each * (i.qty && i.qty > 0 ? i.qty : 1) * 100) / 100;
}

export type RoomTotal = { room: string; label: string; count: number; worth: number; items: InventoryItem[] };

/** Items grouped by room, in walk-through order, with totals. */
export function byRoom(items: InventoryItem[]): RoomTotal[] {
  const map = new Map<string, InventoryItem[]>();
  for (const i of items) {
    const list = map.get(i.room) ?? [];
    list.push(i);
    map.set(i.room, list);
  }
  const order = (k: string) => {
    const at = INVENTORY_ROOMS.indexOf(k);
    return at === -1 ? INVENTORY_ROOMS.length : at;
  };
  return [...map.entries()]
    .sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0]))
    .map(([room, list]) => ({
      room,
      label: roomLabel(room),
      count: list.reduce((n, i) => n + (i.qty && i.qty > 0 ? i.qty : 1), 0),
      worth: Math.round(list.reduce((sum, i) => sum + itemWorth(i) * 100, 0)) / 100,
      items: [...list].sort((a, b) => itemWorth(b) - itemWorth(a) || a.name.localeCompare(b.name)),
    }));
}

export function inventoryTotal(items: InventoryItem[]): number {
  return Math.round(items.reduce((sum, i) => sum + itemWorth(i) * 100, 0)) / 100;
}

/** Items worth asking an agent about, because theft coverage for them is often capped. */
export function needsRider(items: InventoryItem[]): InventoryItem[] {
  return items.filter((i) => LIMITED_CATEGORIES.includes(i.category) && itemWorth(i) >= LIMIT_HINT);
}

/** How complete the record is. Claims go faster with a photo and a serial number or receipt. */
export function itemGaps(i: InventoryItem): string[] {
  const gaps: string[] = [];
  if (!i.photos.length) gaps.push('photo');
  if (i.value == null && i.price == null) gaps.push('price');
  if (['electronics', 'appliances', 'tools', 'music', 'firearms', 'outdoor'].includes(i.category) && !i.serial) gaps.push('serial number');
  return gaps;
}

export function matchesItem(i: InventoryItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [i.name, i.brand, i.model, i.serial, i.note, roomLabel(i.room), inventoryCategory(i.category).label].some((v) => v?.toLowerCase().includes(q));
}
