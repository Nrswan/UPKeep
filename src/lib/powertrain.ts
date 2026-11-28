import type { Power } from './types';

/**
 * What powers a vehicle. Asked during setup so an electric car does not get
 * oil changes. The guess from make and model is only a starting point.
 */
export type PowerOption = { key: Power; label: string; about: string; icon: string };

export const POWER_OPTIONS: PowerOption[] = [
  { key: 'gas', label: 'Gas', about: 'Regular gasoline engine', icon: 'water-outline' },
  { key: 'diesel', label: 'Diesel', about: 'Diesel engine, common in big trucks', icon: 'water' },
  { key: 'hybrid', label: 'Hybrid', about: 'Gas engine plus a battery. You never plug it in.', icon: 'leaf-outline' },
  { key: 'plugin', label: 'Plug-in hybrid', about: 'Gas engine plus a battery you can plug in to charge', icon: 'battery-charging-outline' },
  { key: 'electric', label: 'Electric', about: 'Battery only. No gas engine at all.', icon: 'flash-outline' },
];

export function powerLabel(p?: Power): string {
  return POWER_OPTIONS.find((o) => o.key === p)?.label ?? 'Not set';
}

export const POWER_HOW_TO_TELL = [
  'Electric cars have a charge port and no gas cap. There is no tailpipe under the back bumper.',
  'Plug-in hybrids have both a gas cap and a charge port.',
  'Regular hybrids say Hybrid on the back and have only a gas cap.',
  'Diesels usually say Diesel, TDI, Duramax, Power Stroke or Cummins, and the gas cap is often green or labeled Diesel only.',
  'Still not sure? Look at the fuel type on your registration or the window sticker.',
];

/** Makes that only sell battery electric vehicles. */
const ELECTRIC_MAKES = ['tesla', 'rivian', 'lucid', 'polestar', 'fisker'];

/** Model names that are battery electric whatever the make. Checked against the model text. */
const ELECTRIC_MODELS: RegExp[] = [
  /\bbolt\b/i,
  /\bleaf\b/i,
  /\bariya\b/i,
  /\bioniq ?(5|6|9)\b/i,
  /\bioniq electric\b/i,
  /\bkona (ev|electric)\b/i,
  /\bmach-?e\b/i,
  /\blightning\b/i,
  /\be-?transit\b/i,
  /\bid\.? ?(3|4|buzz)\b/i,
  /\bev ?(3|6|9)\b/i,
  /\bniro ev\b/i,
  /\bsoul ev\b/i,
  /\bequinox ev\b/i,
  /\bblazer ev\b/i,
  /\bsilverado ev\b/i,
  /\bsierra ev\b/i,
  /\bhummer\b.*\bev\b|\bhummer ev\b/i,
  /\blyriq\b/i,
  /\boptiq\b/i,
  /\bvistiq\b/i,
  /\bescalade iq\b/i,
  /\bcelestiq\b/i,
  /\bbz ?4x\b/i,
  /\bbz\b/i,
  /\bsolterra\b/i,
  /\bprologue\b/i,
  /\bzdx\b/i,
  /\brz ?450e\b/i,
  /\bi3\b(?!.*rex)/i,
  /\bi(4|5|7|x)\b/i,
  /\be-?tron\b/i,
  /\btaycan\b/i,
  /\bmacan electric\b/i,
  /\beq[abces]\b/i,
  /\bc40\b/i,
  /\bxc40 recharge\b/i,
  /\bex(30|40|90)\b/i,
  /\bi-?pace\b/i,
  /\bcooper se\b/i,
  /\b500e\b/i,
  /\bclarity electric\b/i,
  /\bfocus electric\b/i,
  /\be-golf\b/i,
  /\bspark ev\b/i,
  /\brav4 ev\b/i,
  /\bmodel [3sxy]\b/i,
  /\bcybertruck\b/i,
  /\bramcharger\b/i,
  /\bcharger daytona\b/i,
  /\bwagoneer s\b/i,
  /\bgv60\b/i,
  /\belectrified g(80|v70)\b/i,
];

const PLUGIN_MODELS: RegExp[] = [
  /\bplug-?in\b/i,
  /\bphev\b/i,
  /\b4xe\b/i,
  /\bprime\b/i,
  /\bvolt\b/i,
  /\benergi\b/i,
  /\brecharge\b/i,
  /\be-?hybrid\b/i,
  /\bclarity plug/i,
  /\boutlander phev\b/i,
  /\b(330|530|x5 ?x?drive)e\b/i,
];

const HYBRID_MODELS: RegExp[] = [/\bhybrid\b/i, /\bprius\b/i, /\binsight\b/i, /\bhev\b/i, /\bmaverick\b.*hybrid/i];

const DIESEL_MODELS: RegExp[] = [/\bdiesel\b/i, /\btdi\b/i, /\bduramax\b/i, /\bpower ?stroke\b/i, /\bcummins\b/i, /\becodiesel\b/i];

/**
 * A best guess from make and model. Returns undefined when nothing stands out,
 * which is most gas cars. Trucks sold with both gas and diesel engines are not
 * guessed, so the owner picks.
 */
export function guessPower(make?: string, model?: string): Power | undefined {
  const mk = (make ?? '').trim().toLowerCase();
  const md = (model ?? '').trim();
  if (ELECTRIC_MAKES.includes(mk)) return 'electric';
  if (!md) return undefined;
  if (ELECTRIC_MODELS.some((r) => r.test(md))) return 'electric';
  if (PLUGIN_MODELS.some((r) => r.test(md))) return 'plugin';
  if (HYBRID_MODELS.some((r) => r.test(md))) return 'hybrid';
  if (DIESEL_MODELS.some((r) => r.test(md))) return 'diesel';
  return undefined;
}
