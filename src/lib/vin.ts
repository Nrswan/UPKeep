import type { Power } from './types';
import { MAKES } from './vehicles';

/**
 * Reading a VIN from a barcode and turning the government's free VIN lookup
 * (NHTSA vPIC, no key needed) into year, make, model and power.
 */

const VIN_CHARS = /[A-HJ-NPR-Z0-9]/;
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
const VALUES: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};

/**
 * The 9th character is a check digit on every North American VIN. A wrong
 * check digit almost always means a misread or a typo.
 */
export function vinCheckDigitOk(vin: string): boolean {
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const c = vin[i];
    const v = /\d/.test(c) ? Number(c) : VALUES[c];
    sum += v * WEIGHTS[i];
  }
  const check = sum % 11;
  return vin[8] === (check === 10 ? 'X' : String(check));
}

/** Uppercase, no spaces or dashes. Letters I, O and Q never appear in a VIN. */
export function cleanVin(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Finds a VIN in whatever a barcode held. Door jamb barcodes often add a
 * leading I or a trailing character, and registration barcodes hold a whole
 * record, so this looks for any 17 character run that passes the check digit.
 */
export function findVin(text: string): string | undefined {
  const raw = text.toUpperCase();
  const runs = raw.match(/[A-Z0-9]{17,}/g) ?? [];
  for (const run of runs) {
    for (let i = 0; i + 17 <= run.length; i++) {
      const v = run.slice(i, i + 17);
      if ([...v].every((c) => VIN_CHARS.test(c)) && vinCheckDigitOk(v)) return v;
    }
  }
  return undefined;
}

export type VinInfo = {
  vin: string;
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  power?: Power;
  /** "2.5L 4 cylinder" when known. */
  engine?: string;
};

/** "TOYOTA" becomes "Toyota", matching the make list when it can. */
export function niceMake(make: string): string {
  const m = make.trim();
  const hit = MAKES.find((x) => x.toLowerCase() === m.toLowerCase());
  if (hit) return hit;
  return m
    .toLowerCase()
    .split(/(\s|-)/)
    .map((w) => (w.length > 1 ? w[0].toUpperCase() + w.slice(1) : w.toUpperCase()))
    .join('');
}

/**
 * What powers it, from the lookup's fuel and electrification fields. Mild
 * hybrids still have a regular engine and transmission, so they count as gas.
 */
export function powerFromDecode(r: Record<string, string | undefined>): Power | undefined {
  const level = (r.ElectrificationLevel ?? '').toLowerCase();
  const fuel = `${r.FuelTypePrimary ?? ''} ${r.FuelTypeSecondary ?? ''}`.toLowerCase();
  if (level.includes('bev')) return 'electric';
  if (level.includes('phev') || level.includes('plug-in')) return 'plugin';
  if (level.includes('mild')) return fuel.includes('diesel') ? 'diesel' : 'gas';
  if (level.includes('hev') || level.includes('strong')) return 'hybrid';
  const electric = fuel.includes('electric');
  const engine = fuel.includes('gasoline') || fuel.includes('diesel') || fuel.includes('flexible') || fuel.includes('ethanol');
  if (electric && !engine) return 'electric';
  // Electric plus an engine with no electrification level could be a hybrid or a plug-in. Let the owner pick.
  if (electric && engine) return undefined;
  if (fuel.includes('diesel')) return 'diesel';
  if (fuel.includes('gasoline') || fuel.includes('flexible') || fuel.includes('ethanol')) return 'gas';
  return undefined;
}

/** Turns one row of DecodeVinValues into what the app needs. */
export function parseDecode(vin: string, r: Record<string, string | undefined>): VinInfo {
  const val = (k: string) => {
    const v = (r[k] ?? '').trim();
    return v && v !== 'Not Applicable' && v !== '0' ? v : undefined;
  };
  const year = Number(val('ModelYear'));
  const liters = val('DisplacementL');
  const cyl = val('EngineCylinders');
  return {
    vin,
    year: Number.isFinite(year) && year > 1900 ? year : undefined,
    make: val('Make') ? niceMake(val('Make')!) : undefined,
    model: val('Model'),
    trim: val('Trim'),
    power: powerFromDecode(r),
    engine: [liters ? `${Number(liters).toFixed(1)}L` : '', cyl ? `${cyl} cylinder` : ''].filter(Boolean).join(' ') || undefined,
  };
}

/** Looks the VIN up. Needs a connection. Throws when the lookup fails or knows nothing. */
export async function decodeVin(vin: string): Promise<VinInfo> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`, { signal: controller.signal });
    if (!res.ok) throw new Error('lookup failed');
    const json = (await res.json()) as { Results?: Record<string, string>[] };
    const row = json.Results?.[0];
    if (!row) throw new Error('no result');
    const info = parseDecode(vin, row);
    if (!info.make && !info.model) throw new Error('unknown vin');
    return info;
  } finally {
    clearTimeout(timer);
  }
}
