const rows = (ends, labels) =>
  ends.map((max, i) => ({ min: i ? ends[i - 1] + 1 : 1, max, value: labels[i] }));
const equal = (labels) =>
  rows(
    labels.map((_, i) => Math.floor(((i + 1) * 100) / labels.length)),
    labels,
  );
const war = [
  'Arrogance',
  'Carelessness',
  'Chaos',
  'Cowardice',
  'Cruel',
  'Cynical',
  'Liar',
  'Deviance',
  'Envy',
  'Fanaticism',
  'Fatalism',
  'Hatred',
  'Heresy',
  'Hypocrisy',
  'Impatience',
  'Laziness',
  'Martyrdom',
  'Pessimism',
  'Prideful',
  'Rebellion',
  'Sarcasm',
  'Superstitious',
  'Tyranny',
  'Yearning',
  'Vainglorious',
];
const peace = [
  'Adaptation',
  'Ambition',
  'Evolution',
  'Authority',
  'Honest',
  'Charity',
  'Compassion',
  'Cunning',
  'Curiosity',
  'Diplomacy',
  'Duty',
  'Ferocity',
  'Gentility',
  'Gravitas',
  'Heroism',
  'Honesty',
  'Humility',
  'Mystery',
  'Love',
  'Romanticism',
  'Skepticism',
  'Sophistication',
  'Spirituality',
  'Security',
  'Wisdom',
];
// Page 30 prints 93–96 followed by 96–100. First printed match resolves 96.
const alignment = (labels) =>
  labels.map((value, i) => ({ min: i === 24 ? 96 : i * 4 + 1, max: i === 24 ? 100 : (i + 1) * 4, value }));
export const CREATION_TABLES = {
  profession: {
    label: 'Profession',
    page: 17,
    rows: equal(['Deceiver', 'Demolition', 'Infiltrator', 'Saboteur', 'Support']),
  },
  stature: { label: 'Stature', page: 23, rows: rows([33, 67, 100], ['Short', 'Average', 'Tall']) },
  build: { label: 'Build', page: 23, rows: equal(['Frail', 'Slender', 'Average', 'Athletic', 'Heavyset']) },
  complexion: {
    label: 'Complexion',
    page: 23,
    rows: equal([
      'Albino',
      'Dark Brown',
      'Dark Tan',
      'Ebony',
      'Fair',
      'Freckled',
      'Light Brown',
      'Light Tan',
      'Pale',
      'Vitiligo',
    ]),
  },
  hairLength: {
    label: 'Hair Length',
    page: 23,
    rows: rows([16, 33, 50, 67, 83, 100], ['Cropped', 'Long', 'Medium', 'Near-Shaved', 'Short', 'Very Long']),
  },
  hairStyle: {
    label: 'Hair Style',
    page: 23,
    rows: rows([16, 33, 50, 67, 83, 100], ['Braided', 'Curly', 'Natural', 'Straight', 'Textured', 'Wavy']),
  },
  hairColor: {
    label: 'Hair Color',
    page: 23,
    rows: equal(['Auburn', 'Black', 'Blonde', 'White/Silver', 'Red']),
  },
  eyes: {
    label: 'Eyes',
    page: 23,
    rows: equal([
      'Bright',
      'Deep-Set',
      'Fiery',
      'Icy',
      'Innocent',
      'Kindly',
      'Large',
      'Mournful',
      'Small',
      'Stormy',
    ]),
  },
  nature: {
    label: 'Chakra Nature',
    page: 29,
    rows: rows(
      [12, 24, 36, 49, 62, 75, 88, 100],
      ['Water', 'Fire', 'Wind', 'Lightning', 'Earth', 'Yin', 'Yang', 'Undiscovered'],
    ),
  },
  war: { label: 'War Alignment', page: 30, rows: alignment(war) },
  peace: { label: 'Peace Alignment', page: 30, rows: alignment(peace) },
};
export const PROFESSION_ATTRIBUTES = {
  Deceiver: 'fellowship',
  Demolition: 'combat',
  Infiltrator: 'perception',
  Saboteur: 'willpower',
  Support: 'intelligence',
};
export function tableResult(key, total) {
  if (!Number.isInteger(total) || total < 1 || total > 100) throw Error('Table rolls must be 1–100.');
  const row = CREATION_TABLES[key]?.rows.find((row) => total >= row.min && total <= row.max);
  if (!row) throw Error('Unknown creation table.');
  return row.value;
}
export const isDraftTechnique = (item) =>
  (item.system ?? {}).configured === false || (item.system ?? {}).contentStatus === 'draft';
/** A Heritage the source document has not finished (no check mark there yet). */
export const isDraftHeritage = (item) =>
  item.type === 'heritage' && (item.system ?? {}).contentStatus === 'draft';
/** Dropdown heading for a Heritage, from its section of the Heritage document. */
export function heritageGroup(item) {
  if (/^cursed blood\b/i.test(item.name ?? '')) return 'Cursed Blood Heritages';
  const category = String(item.packCategory ?? (item.system ?? {}).category ?? '').trim();
  if (!category || /^core$/i.test(category)) return '';
  if (/^hidden leaf$|^konoha$/i.test(category)) return 'Konoha Heritages';
  return /heritages$/i.test(category) ? category : `${category} Heritages`;
}
/** Heritage dropdown entries: ungrouped (core) first, then each heading in name order. */
export function groupHeritages(entries) {
  const rows = entries
    .filter((e) => e.type === 'heritage' && !isDraftHeritage(e))
    .map((e) => ({ value: e.uuid, label: e.name, group: heritageGroup(e) }));
  return rows.sort(
    (a, b) =>
      Boolean(a.group) - Boolean(b.group) || a.group.localeCompare(b.group) || a.label.localeCompare(b.label),
  );
}
/** The same entries as `<optgroup>` sections; the first section (no label) holds the core Heritages. */
export function heritageOptionGroups(entries, selected = '') {
  const groups = [];
  for (const row of groupHeritages(entries)) {
    let group = groups.find((g) => g.label === row.group);
    if (!group) groups.push((group = { label: row.group, options: [] }));
    group.options.push({ value: row.value, label: row.label, selected: row.value === selected });
  }
  return groups;
}
/** The first element of a Chakra Nature string, for tinting sheets ("Fire / Wind" gives "fire"). */
export const primaryNature = (value) => {
  const nature = natureTokens(value)[0] ?? '';
  return ['water', 'fire', 'wind', 'lightning', 'earth', 'yin', 'yang', 'ice', 'smoke'].includes(nature)
    ? nature
    : '';
};
export const TECHNIQUE_XP = { E: 100, D: 200, C: 300, B: 400, A: 500, S: 600 };
export const BASIC_NATURES = ['Water', 'Fire', 'Wind', 'Lightning', 'Earth', 'Yin', 'Yang', 'Undiscovered'];
/** Split a Nature string such as "Fire / Wind" or "Ice-Release" into lowercase element names. */
export const natureTokens = (value) =>
  String(value ?? '')
    .toLowerCase()
    .split(/[,/;+]|\band\b/)
    .map((s) => s.trim().replace(/[\s-]*(release|natured?)$/, ''))
    .filter(Boolean);
const isGeninTier = (tier) => Number(tier) === 1 || /genin/i.test(String(tier ?? ''));
/**
 * Read the Genin-tier Chakra Nature rules printed on a Heritage:
 * a Boon granting "the Chakra Nature Affinity for X" and a Bane making the
 * character "incapable of learning techniques of the X Chakra Nature".
 */
export function heritageNatureRules(system = {}) {
  const collect = (rows, pattern) => {
    const found = [];
    for (const row of rows ?? [])
      if (isGeninTier(row.tier))
        for (const match of String(row.description ?? '').matchAll(pattern))
          if (!found.includes(match[1])) found.push(match[1]);
    return found;
  };
  return {
    affinities: collect(system.boons, /Chakra Nature Affinity for ([A-Z][A-Za-z]+)/g),
    prohibited: collect(
      system.banes,
      /incapable of learning techniques of the ([A-Z][A-Za-z]+) Chakra Nature/g,
    ),
  };
}
export const techniqueProhibited = (item, prohibited = []) => {
  const elements = natureTokens((item.system ?? {}).nature);
  return prohibited.find((nature) => elements.includes(String(nature).toLowerCase())) ?? null;
};
/**
 * Learning XP for a Technique. A matching Chakra Nature halves the cost;
 * `affinities` adds Natures a Heritage always treats the character as having.
 */
export function techniqueLearningCost(item, nature, affinities = []) {
  const s = item.system ?? {},
    base = s.xpCost ?? TECHNIQUE_XP[s.jutsuRank];
  if (!Number.isInteger(base) || base < 0) return null;
  const own = [...natureTokens(nature), ...affinities.flatMap(natureTokens)].filter(
    (n) => n !== 'undiscovered',
  );
  const elements = natureTokens(s.nature);
  const discounted = own.some((n) => elements.includes(n));
  return { base, cost: discounted ? Math.ceil(base / 2) : base, discounted };
}
