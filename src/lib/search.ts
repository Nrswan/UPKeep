import { tradeInfo } from './contacts';
import { findRoom } from './diy';
import { formatDate } from './due';
import { claimStatus, docCategory, policyType } from './insurance';
import { inventoryCategory } from './inventory';
import { purchaseCategory } from './purchases';
import type {
  Appliance,
  Asset,
  Chore,
  Claim,
  Contact,
  Expense,
  HomeDoc,
  InventoryItem,
  LogEntry,
  Policy,
  ProJob,
  Project,
  Purchase,
  Spec,
  Task,
  WarrantyItem,
} from './types';

/**
 * One search box over everything in the app. People type questions like
 * "what size is my furnace filter" or "who fixed the cooler", so filler words
 * are dropped, word endings are trimmed and a few repair words count as the
 * same thing. When a saved spec matches, it becomes the answer line.
 */
export type SearchData = {
  assets: Asset[];
  tasks: Task[];
  logs: LogEntry[];
  appliances: Appliance[];
  purchases: Purchase[];
  contacts: Contact[];
  proJobs: ProJob[];
  warranties: WarrantyItem[];
  projects: Project[];
  expenses: Expense[];
  docs: HomeDoc[];
  policies: Policy[];
  claims: Claim[];
  inventory: InventoryItem[];
  chores: Chore[];
};

export type SearchKind =
  | 'place'
  | 'task'
  | 'done'
  | 'appliance'
  | 'product'
  | 'pro'
  | 'job'
  | 'warranty'
  | 'project'
  | 'document'
  | 'policy'
  | 'claim'
  | 'belonging'
  | 'chore';

export const KIND_LABELS: Record<SearchKind, string> = {
  place: 'Home or vehicle',
  task: 'Upkeep task',
  done: 'Work done',
  appliance: 'Appliance',
  product: 'Thing I buy',
  pro: 'Pro',
  job: 'Pro job',
  warranty: 'Warranty',
  project: 'Project',
  document: 'Document',
  policy: 'Insurance',
  claim: 'Claim',
  belonging: 'Inventory',
  chore: 'Chore',
};

export type SearchHit = {
  key: string;
  kind: SearchKind;
  title: string;
  /** Where it is and when. */
  sub: string;
  /** A saved detail that answers the question, like "Size: 20x25x1". */
  answer?: string;
  route: { pathname: string; params?: Record<string, string> };
  score: number;
  /** Local date used to break ties, newest first. */
  date?: string;
};

const STOP = new Set(
  'a an and are at be by can did do does for from get got had has have how i in is it last me my of on or our the their there this to was we were what whats when where which who whos why with you your'.split(
    ' '
  )
);

/** Words that mean the same thing for search. Each is a trimmed stem. */
const SAME: string[][] = [
  ['fix', 'repair', 'replac', 'servic', 'install', 'work'],
  ['ac', 'air', 'cool', 'hvac', 'furnac', 'heat'],
  ['cooler', 'swamp', 'evaporat'],
  ['car', 'truck', 'vehicl', 'jeep', 'auto'],
  ['tv', 'televis'],
  ['bulb', 'light', 'lamp'],
  ['receipt', 'invoic'],
  ['plumb', 'pipe', 'leak', 'water'],
];

/** Trims common endings so "filters", "filtered" and "filter" match. */
export function stem(word: string): string {
  let w = word.toLowerCase();
  for (const end of ['ing', 'ed', 'es', 's']) {
    if (w.length > end.length + 2 && w.endsWith(end)) {
      w = w.slice(0, -end.length);
      break;
    }
  }
  // "replace" and "replaced" both become "replac".
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

/** The words in a question that matter, trimmed. */
export function queryTerms(q: string): string[] {
  const words = q
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^a-z0-9.-]+/)
    .map((w) => w.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((w) => w && !STOP.has(w));
  return [...new Set(words.map(stem))];
}

function variants(term: string): string[] {
  const group = SAME.find((g) => g.some((s) => term.startsWith(s) || s.startsWith(term)));
  return group ? [term, ...group] : [term];
}

function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9.-]+/)
    .filter(Boolean)
    .map(stem);
}

/** True when any word in the text starts with the term or one of its look-alikes. */
function hasTerm(words: string[], term: string): boolean {
  const vs = variants(term);
  return words.some((w) => vs.some((v) => w.startsWith(v) || (w.length >= 3 && v.startsWith(w) && v.length - w.length <= 1)));
}

type Doc = Omit<SearchHit, 'score' | 'answer'> & { titleText: string; text: string; specs?: Spec[] };

function buildDocs(d: SearchData): Doc[] {
  const assetName = new Map(d.assets.map((a) => [a.id, a.name]));
  const where = (id?: string) => (id ? (assetName.get(id) ?? '') : '');
  const contactName = new Map(d.contacts.map((c) => [c.id, c.name]));
  const taskById = new Map(d.tasks.map((t) => [t.id, t]));
  const applianceById = new Map(d.appliances.map((a) => [a.id, a]));
  const projectById = new Map(d.projects.map((p) => [p.id, p]));
  const join = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join('  ·  ');
  const specText = (s?: Spec[]) => (s ?? []).map((x) => `${x.label} ${x.value}`).join(' ');
  const out: Doc[] = [];

  for (const a of d.assets) {
    out.push({
      key: `a${a.id}`,
      kind: 'place',
      title: a.name,
      sub: a.kind === 'home' ? 'Home' : [a.year, a.make, a.model].filter(Boolean).join(' ') || 'Vehicle',
      titleText: a.name,
      text: [a.make, a.model, a.year, a.kind, specText(a.facts)].join(' '),
      specs: a.facts,
      route: { pathname: '/asset/[id]', params: { id: a.id } },
    });
  }
  for (const t of d.tasks) {
    const app = t.applianceId ? applianceById.get(t.applianceId) : undefined;
    out.push({
      key: `t${t.id}`,
      kind: 'task',
      title: t.title,
      sub: join(where(t.assetId), app?.name),
      titleText: t.title,
      text: [t.note, app?.name, app?.brand, specText(t.specs)].join(' '),
      specs: t.specs,
      route: { pathname: '/task/[id]', params: { id: t.id } },
    });
  }
  for (const l of d.logs) {
    const t = taskById.get(l.taskId);
    if (!t) continue;
    const who = l.contactId ? contactName.get(l.contactId) : undefined;
    out.push({
      key: `l${l.id}`,
      kind: 'done',
      title: t.title,
      sub: join(formatDate(l.doneAt), who ? `Done by ${who}` : 'Done by you', where(l.assetId)),
      titleText: t.title,
      text: [l.note, who, specText(l.specs), who ? 'pro' : ''].join(' '),
      specs: l.specs,
      date: l.doneAt,
      route: { pathname: '/task/[id]', params: { id: t.id } },
    });
  }
  for (const a of d.appliances) {
    out.push({
      key: `p${a.id}`,
      kind: 'appliance',
      title: a.name,
      sub: join(where(a.assetId), [a.brand, a.model].filter(Boolean).join(' ')),
      titleText: a.name,
      text: [a.brand, a.model, a.serial, a.note, a.category, a.option].join(' '),
      specs: [a.model ? { label: 'Model', value: a.model } : null, a.serial ? { label: 'Serial', value: a.serial } : null].filter(Boolean) as Spec[],
      route: { pathname: '/appliance/[id]', params: { id: a.id } },
    });
  }
  for (const p of d.purchases) {
    const cat = purchaseCategory(p.category);
    out.push({
      key: `b${p.id}`,
      kind: 'product',
      title: p.name,
      sub: join(where(p.assetId), [p.brand, p.store].filter(Boolean).join(' from ')),
      titleText: p.name,
      text: [cat.label, p.brand, p.store, p.note, specText(p.specs)].join(' '),
      specs: p.specs,
      date: p.date,
      route: { pathname: '/buy', params: { id: p.id } },
    });
  }
  for (const c of d.contacts) {
    const trade = tradeInfo(c.trade);
    out.push({
      key: `c${c.id}`,
      kind: 'pro',
      title: c.name,
      sub: join(trade?.title ?? c.trade, c.phone),
      titleText: c.name,
      text: [trade?.title, trade?.search, c.trade, c.note, c.phone, 'pro'].join(' '),
      route: { pathname: '/pro/[id]', params: { id: c.id } },
    });
  }
  for (const j of d.proJobs) {
    const who = contactName.get(j.contactId);
    out.push({
      key: `j${j.id}`,
      kind: 'job',
      title: j.title,
      sub: join(formatDate(j.date), who ? `Done by ${who}` : '', where(j.assetId)),
      titleText: j.title,
      text: [who, j.note, 'pro'].join(' '),
      date: j.date,
      route: { pathname: '/pro/job', params: { id: j.id, contactId: j.contactId } },
    });
  }
  for (const w of d.warranties) {
    out.push({
      key: `w${w.id}`,
      kind: 'warranty',
      title: w.name,
      sub: `Bought ${formatDate(w.purchasedAt)}`,
      titleText: w.name,
      text: [w.note, 'warranty'].join(' '),
      date: w.purchasedAt,
      route: { pathname: '/warranty/[id]', params: { id: w.id } },
    });
  }
  for (const p of d.projects) {
    out.push({
      key: `r${p.id}`,
      kind: 'project',
      title: p.name,
      sub: join(p.roomName ?? findRoom(p.room).label, where(p.assetId)),
      titleText: p.name,
      text: [p.roomName, findRoom(p.room).label, p.note].join(' '),
      date: p.startedAt,
      route: { pathname: '/project/[id]', params: { id: p.id } },
    });
  }
  for (const e of d.expenses) {
    const p = projectById.get(e.projectId);
    if (!p) continue;
    out.push({
      key: `e${e.id}`,
      kind: 'project',
      title: `${e.category}${e.description ? `: ${e.description}` : ''}`,
      sub: join(p.name, formatDate(e.date)),
      titleText: [e.category, e.description].join(' '),
      text: [p.name, e.store].join(' '),
      date: e.date,
      route: { pathname: '/project/[id]', params: { id: p.id } },
    });
  }
  for (const doc of d.docs) {
    out.push({
      key: `d${doc.id}`,
      kind: 'document',
      title: doc.title,
      sub: join(docCategory(doc.category).label, where(doc.assetId), doc.date && formatDate(doc.date)),
      titleText: doc.title,
      text: [docCategory(doc.category).label, doc.note, 'paper document'].join(' '),
      date: doc.date,
      route: { pathname: '/doc', params: { id: doc.id } },
    });
  }
  for (const p of d.policies) {
    out.push({
      key: `y${p.id}`,
      kind: 'policy',
      title: `${p.company} ${policyType(p.type).label.toLowerCase()}`,
      sub: join(where(p.assetId), p.policyNumber && `#${p.policyNumber}`, p.agentName && `Agent ${p.agentName}`),
      titleText: `${p.company} ${policyType(p.type).label}`,
      text: [p.policyNumber, p.agentName, p.note, 'insurance policy agent'].join(' '),
      specs: [
        p.policyNumber ? { label: 'Policy number', value: p.policyNumber } : null,
        p.agentPhone ? { label: 'Agent phone', value: p.agentPhone } : null,
        p.claimsPhone ? { label: 'Claims phone', value: p.claimsPhone } : null,
      ].filter(Boolean) as Spec[],
      route: { pathname: '/policy', params: { id: p.id } },
    });
  }
  for (const c of d.claims) {
    out.push({
      key: `k${c.id}`,
      kind: 'claim',
      title: c.title,
      sub: join(formatDate(c.date), claimStatus(c.status).label, c.claimNumber && `#${c.claimNumber}`),
      titleText: c.title,
      text: [c.claimNumber, c.adjuster, c.note, 'insurance claim'].join(' '),
      date: c.date,
      route: { pathname: '/claim', params: { id: c.id } },
    });
  }
  for (const i of d.inventory) {
    out.push({
      key: `i${i.id}`,
      kind: 'belonging',
      title: i.name,
      sub: join(findRoom(i.room).label, [i.brand, i.model].filter(Boolean).join(' ')),
      titleText: i.name,
      text: [inventoryCategory(i.category).label, i.brand, i.model, i.serial, i.note].join(' '),
      specs: [i.serial ? { label: 'Serial', value: i.serial } : null, i.model ? { label: 'Model', value: i.model } : null].filter(Boolean) as Spec[],
      date: i.boughtAt,
      route: { pathname: '/item', params: { id: i.id } },
    });
  }
  for (const c of d.chores) {
    out.push({
      key: `h${c.id}`,
      kind: 'chore',
      title: c.title,
      sub: 'Chore',
      titleText: c.title,
      text: [c.note, 'chore'].join(' '),
      route: { pathname: '/chores' },
    });
  }
  return out;
}

/** Best matches first. At most `limit` results. */
export function searchAll(data: SearchData, query: string, limit = 40): SearchHit[] {
  const terms = queryTerms(query);
  if (!terms.length) return [];
  // Short questions need every word. Longer ones can miss one.
  const need = terms.length >= 3 ? terms.length - 1 : terms.length;
  const asksWho = /\bwho\b/i.test(query);
  const hits: SearchHit[] = [];

  for (const doc of buildDocs(data)) {
    const titleWords = wordsOf(doc.titleText);
    const allWords = [...titleWords, ...wordsOf(doc.text), ...wordsOf(doc.sub), ...wordsOf((doc.specs ?? []).map((x) => `${x.label} ${x.value}`).join(' '))];
    let matched = 0;
    let score = 0;
    for (const t of terms) {
      if (hasTerm(titleWords, t)) {
        matched++;
        score += 3;
      } else if (hasTerm(allWords, t)) {
        matched++;
        score += 1;
      }
    }
    if (matched < need) continue;
    if (matched === terms.length) score += 2;
    if (asksWho && (doc.kind === 'job' || (doc.kind === 'done' && doc.sub.includes('Done by') && !doc.sub.includes('Done by you')))) score += 3;

    // A saved spec whose label or value matches becomes the answer.
    let answer: string | undefined;
    let best = 0;
    for (const s of doc.specs ?? []) {
      const words = wordsOf(`${s.label} ${s.value}`);
      const n = terms.filter((t) => hasTerm(words, t)).length;
      if (n > best && s.value.trim()) {
        best = n;
        answer = `${s.label}: ${s.value}`;
      }
    }
    if (answer) score += 1;

    const { titleText: _t, text: _x, specs: _s, ...hit } = doc;
    hits.push({ ...hit, answer, score });
  }

  return hits.sort((a, b) => b.score - a.score || (b.date ?? '').localeCompare(a.date ?? '') || a.title.localeCompare(b.title)).slice(0, limit);
}
