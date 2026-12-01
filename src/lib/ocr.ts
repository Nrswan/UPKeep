/**
 * Turns the lines of text read from a photo into form fields. The phone does
 * the reading. These functions only pick out the parts that matter, and they
 * return nothing for a field they are not sure about, so a wrong guess never
 * overwrites what the person typed.
 */

const APPLIANCE_BRANDS = [
  'A.O. Smith', 'AO Smith', 'American Standard', 'Amana', 'Bradford White', 'Bryant', 'Carrier', 'Champion', 'Coleman',
  'Daikin', 'Electrolux', 'Frigidaire', 'Fujitsu', 'GE Appliances', 'GE', 'General Electric', 'Goodman', 'Heil', 'Kenmore',
  'KitchenAid', 'Lennox', 'LG', 'Mastercool', 'Maytag', 'Mitsubishi', 'Navien', 'Noritz', 'Payne', 'Phoenix', 'Rheem',
  'Rinnai', 'Ruud', 'Samsung', 'Speed Queen', 'State', 'Takagi', 'Trane', 'Whirlpool', 'York', 'Bosch', 'Thermador',
  'Sub-Zero', 'Wolf', 'Viking', 'Breezair', 'Portacool', 'Hessaire', 'Honeywell', 'Ecobee', 'Nest', 'Moen', 'Kohler',
  'InSinkErator', 'Culligan', 'Pentair', 'Hayward', 'Kinetico', 'Dyson', 'Sony', 'Vizio', 'TCL', 'Hisense', 'Apple',
  'Dell', 'HP', 'Lenovo', 'Canon', 'Nikon', 'DeWalt', 'Milwaukee', 'Makita', 'Ryobi', 'Craftsman', 'Husqvarna', 'Stihl',
  'Toro', 'Honda', 'Weber', 'Traeger', 'Peloton', 'Yamaha', 'Fender', 'Gibson', 'Taylor', 'DJI', 'Nintendo', 'Microsoft',
];

const STORES = [
  'The Home Depot', 'Home Depot', "Lowe's", 'Lowes', 'Menards', 'Ace Hardware', 'True Value', 'Harbor Freight', 'Costco',
  "Sam's Club", 'Walmart', 'Target', 'Best Buy', 'Amazon', 'AutoZone', "O'Reilly", 'Advance Auto Parts', 'NAPA',
  'Discount Tire', 'Les Schwab', 'Pep Boys', 'Jiffy Lube', 'Valvoline', 'Sherwin-Williams', 'Sherwin Williams',
  'Benjamin Moore', 'Floor & Decor', 'Tractor Supply', 'IKEA', 'Wayfair', 'Apple Store', 'Sears', 'Kohl\'s', 'Macy\'s',
  'Batteries Plus', 'Staples', 'Office Depot', 'Dick\'s Sporting Goods', 'REI', 'Guitar Center', 'Costco Wholesale',
];

const INSURERS = [
  'State Farm', 'GEICO', 'Progressive', 'Allstate', 'USAA', 'Farmers', 'Liberty Mutual', 'Nationwide', 'American Family',
  'Travelers', 'Erie', 'Auto-Owners', 'Shelter', 'Safeco', 'Kemper', 'The Hartford', 'Hartford', 'Mercury', 'Root',
  'Lemonade', 'Hippo', 'Chubb', 'AAA', 'CSAA', 'Allied', 'Amica', 'MetLife', 'Foremost', 'Bristol West', 'Dairyland',
  'The General', 'Esurance', 'Encompass', 'Country Financial', 'COUNTRY Financial', 'Westfield', 'Cincinnati',
  'Grange', 'Hanover', 'Plymouth Rock', 'Openly', 'Kin', 'Branch', 'Clearcover', 'Noblr', 'Sentry', 'Infinity',
  'Farm Bureau', 'New Mexico Mutual',
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Brand names that are also everyday words. These only count as written, like "State" or "STATE". */
const WORDS = new Set(['state', 'champion', 'phoenix', 'taylor', 'apple', 'nest', 'wolf', 'viking', 'royal', 'general', 'root', 'kin', 'branch', 'sentry', 'infinity', 'mercury', 'allied', 'grange', 'erie', 'shelter', 'country', 'target', 'staples']);

/** The first known name that appears in the text, longest names first so "Home Depot" beats "Depot". */
function findKnown(lines: string[], names: string[]): string | undefined {
  const text = lines.join('\n');
  const sorted = [...names].sort((a, b) => b.length - a.length);
  for (const n of sorted) {
    const body = esc(n).replace(/\\ /g, '\\s*');
    const strict = n.length <= 3 || WORDS.has(n.toLowerCase());
    if (strict) {
      const re = new RegExp(`(^|[^A-Za-z])(${body}|${esc(n.toUpperCase()).replace(/\\ /g, '\\s*')})([^A-Za-z]|$)`);
      if (re.test(text)) return n;
    } else if (new RegExp(`(^|[^A-Za-z])${body}([^A-Za-z]|$)`, 'i').test(text)) return n;
  }
  return undefined;
}

/** "Lowes" and "The Home Depot" become the way people write them. */
const STORE_NAMES: Record<string, string> = { Lowes: "Lowe's", 'The Home Depot': 'Home Depot', 'Sherwin Williams': 'Sherwin-Williams', 'Costco Wholesale': 'Costco' };
const BRAND_NAMES: Record<string, string> = { 'AO Smith': 'A.O. Smith', 'General Electric': 'GE', 'GE Appliances': 'GE' };
const INSURER_NAMES: Record<string, string> = { Hartford: 'The Hartford', 'COUNTRY Financial': 'Country Financial' };

/**
 * A value that follows a label like "MODEL NO." or "S/N", on the same line or
 * the next one. Values have to contain a digit, which rules out words.
 */
function valueAfter(lines: string[], label: RegExp, spaces = false): string | undefined {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(label);
    if (!m) continue;
    const rest = lines[i].slice((m.index ?? 0) + m[0].length);
    const candidates = [rest, lines[i + 1] ?? ''];
    for (const c of candidates) {
      if (spaces) {
        // Policy numbers like "123 4567-B01-31" keep their spaces. Stop at the next label.
        const v = c
          .replace(/^[\s:#.\-]+/, '')
          .split(/\s{2,}|\b(?:EFF|EXP|NAIC|VIN|NAME|INSURED)\b/i)[0]
          .trim()
          .replace(/[.,;:]+$/, '');
        if (v && v.length >= 5 && v.length <= 30 && /\d/.test(v) && /^[A-Z0-9][A-Z0-9\- ]*$/i.test(v)) return v.toUpperCase();
        continue;
      }
      const v = c
        .replace(/^[\s:#.\-]+/, '')
        .split(/\s{2,}|\s(?=[A-Z][a-z])/)[0]
        .trim()
        .split(/\s+/)[0]
        ?.replace(/[.,;:]+$/, '');
      if (v && v.length >= 4 && v.length <= 30 && /\d/.test(v) && /^[A-Z0-9][A-Z0-9\-\/.]*$/i.test(v)) return v.toUpperCase();
    }
  }
  return undefined;
}

export type LabelFields = { brand?: string; model?: string; serial?: string };

/** The sticker on a water heater, furnace, cooler or appliance. */
export function parseLabel(lines: string[]): LabelFields {
  const brand = findKnown(lines, APPLIANCE_BRANDS);
  return {
    brand: brand ? (BRAND_NAMES[brand] ?? brand) : undefined,
    model: valueAfter(lines, /\b(?:MODEL|MOD|M\/N|MDL)(?:\s*(?:NO|NUMBER|NUM|#))?\.?\s*[:#]?/i),
    serial: valueAfter(lines, /\b(?:SERIAL|SER|S\/N|SN)(?:\s*(?:NO|NUMBER|NUM|#))?\.?\s*[:#]?/i),
  };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function ymd(y: number, m: number, d: number): string | undefined {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return undefined;
  const dt = new Date(y, m - 1, d);
  if (dt.getMonth() !== m - 1) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Every date in a line of text, in the order they appear. US month/day order. */
export function datesIn(text: string): string[] {
  const out: { at: number; d: string }[] = [];
  for (const m of text.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    const d = ymd(+m[1], +m[2], +m[3]);
    if (d) out.push({ at: m.index ?? 0, d });
  }
  for (const m of text.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g)) {
    const d = ymd(+m[3], +m[1], +m[2]);
    if (d) out.push({ at: m.index ?? 0, d });
  }
  for (const m of text.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/gi)) {
    const d = ymd(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]);
    if (d) out.push({ at: m.index ?? 0, d });
  }
  return out.sort((a, b) => a.at - b.at).map((x) => x.d);
}

const AMOUNT = /\$?\s*(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})\b/g;

function amountsIn(text: string): number[] {
  return [...text.matchAll(AMOUNT)].map((m) => Number(m[1].replace(/,/g, '') + '.' + m[2]));
}

export type ReceiptFields = { store?: string; date?: string; total?: number };

/** A store receipt: where, when and how much. */
export function parseReceipt(lines: string[], today: string): ReceiptFields {
  const known = findKnown(lines, STORES);
  let store = known ? (STORE_NAMES[known] ?? known) : undefined;
  if (!store) {
    // Most receipts start with the store name.
    const first = lines.slice(0, 4).find((l) => /[A-Za-z]{3}/.test(l) && !/\d{3}/.test(l) && l.trim().length <= 30);
    store = first?.trim();
  }

  const date = lines.flatMap((l) => datesIn(l)).find((d) => d <= today);

  let total: number | undefined;
  for (let i = 0; i < lines.length && total == null; i++) {
    const l = lines[i];
    if (/\b(sub\s*-?total|tax|savings|discount|you saved|change|tender|cash back)\b/i.test(l)) continue;
    if (/\b(total|amount due|balance due|grand total)\b/i.test(l)) {
      const here = amountsIn(l);
      const next = here.length ? here : amountsIn(lines[i + 1] ?? '');
      if (next.length) total = next[next.length - 1];
    }
  }
  if (total == null) {
    const all = lines.flatMap(amountsIn);
    if (all.length) total = Math.max(...all);
  }
  return { store, date, total };
}

export type CardFields = { company?: string; policyNumber?: string; expires?: string; phone?: string };

const PHONE = /(?:1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})\b/;

/** An insurance ID card or the top of a declarations page. */
export function parseInsuranceCard(lines: string[]): CardFields {
  const known = findKnown(lines, INSURERS);
  const company = known ? (INSURER_NAMES[known] ?? known) : undefined;
  const policyNumber =
    valueAfter(lines, /\bPOLICY(?:\s*(?:NO|NUMBER|NUM|#))?\.?\s*[:#]?/i, true) ?? valueAfter(lines, /\bPOL(?:\s*(?:NO|#))\.?\s*[:#]?/i, true);

  let expires: string | undefined;
  for (let i = 0; i < lines.length && !expires; i++) {
    const l = lines[i];
    if (/\b(exp|expires|expiration|expiry)\b/i.test(l)) expires = datesIn(l).pop() ?? datesIn(lines[i + 1] ?? '')[0];
    else if (/\b(policy period|effective|term)\b/i.test(l)) {
      const ds = [...datesIn(l), ...datesIn(lines[i + 1] ?? '')];
      if (ds.length >= 2) expires = ds[1];
    }
  }

  let phone: string | undefined;
  for (let i = 0; i < lines.length && !phone; i++) {
    if (!/claim/i.test(lines[i])) continue;
    const m = (lines[i].match(PHONE) ?? (lines[i + 1] ?? '').match(PHONE)) as RegExpMatchArray | null;
    if (m) phone = `(${m[1]}) ${m[2]}-${m[3]}`;
  }
  return { company, policyNumber, expires, phone };
}
