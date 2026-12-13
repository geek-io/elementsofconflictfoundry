/**
 * Charactermancer draft rules.
 *
 * A draft is a plain JSON object that lives in the Charactermancer window and,
 * once saved, in a chat message flag. Nothing here touches an Actor until
 * applyDraftToActor() runs on export.
 *
 * Rules follow the EoC Shinobi Playtest v1.0 creation chapter (PDF pp.16-31):
 * Profession, Primary Attributes, Bonuses, Secondary Attributes, Plot Armor,
 * Heritage, Appearance, Chakra Nature, Alignments, Name, Starting Equipment,
 * then spending the remaining starting XP.
 */
import { ATTRIBUTES, SKILLS } from './config.mjs?v=0.3.25';
import { heritageChakraAttributes } from './rules.mjs?v=0.3.25';
import {
  PROFESSION_ATTRIBUTES,
  BASIC_NATURES,
  techniqueLearningCost,
  techniqueProhibited,
  heritageNatureRules,
  isDraftTechnique,
} from './creation-tables.mjs?v=0.3.25';
import { initializeCharacter, buyAdvance, specialistFor } from './creation-service.mjs?v=0.3.25';

export const DRAFT_VERSION = 1;
export const STARTING_XP = 1000;
export const SPECIALIST_COST = 100;
export const ADVANCE_COST = 100;
/** A Skill Rank in a Skill the Profession does not list costs double. */
export const OFF_PROFESSION_SKILL_COST = ADVANCE_COST * 2;
export const UNDISCOVERED_XP = 500;
export const STARTING_PLOT_ARMOR = 2;
export const ADVANCE_GROUPS = ['skills', 'bonuses', 'talents'];
export const APPEARANCE_KEYS = [
  'stature',
  'build',
  'complexion',
  'hairLength',
  'hairStyle',
  'hairColor',
  'eyes',
];
export const STEPS = [
  { id: 'profession', label: 'Profession', page: 17 },
  { id: 'attributes', label: 'Primary Attributes', page: 19 },
  { id: 'heritage', label: 'Heritage', page: 22 },
  { id: 'appearance', label: 'Appearance', page: 23 },
  { id: 'nature', label: 'Chakra Nature', page: 29 },
  { id: 'alignment', label: 'Alignments & Nindo', page: 30 },
  { id: 'identity', label: 'Name & Details', page: 30 },
  { id: 'equipment', label: 'Starting Equipment', page: 31 },
  { id: 'advances', label: 'Profession Advances', page: 18 },
  { id: 'techniques', label: 'Techniques', page: 72 },
  { id: 'review', label: 'Review & Save', page: null },
];
export const STATUS_LABELS = {
  draft: 'Draft',
  submitted: 'Submitted for GM review',
  returned: 'Returned by the GM',
  exported: 'Exported to Actors',
};

const ATTRIBUTE_KEYS = Object.keys(ATTRIBUTES);
const normalized = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const copy = (value) => JSON.parse(JSON.stringify(value));

export function newDraft() {
  return {
    version: DRAFT_VERSION,
    status: 'draft',
    gmNote: '',
    name: '',
    profession: '',
    heritage: '',
    heritageChoices: { plus: [], minus: [] },
    values: [],
    assignments: {},
    nature: '',
    war: '',
    peace: '',
    nindo: '',
    memento: '',
    age: '',
    gender: '',
    village: '',
    background: '',
    stature: '',
    build: '',
    complexion: '',
    hairLength: '',
    hairStyle: '',
    hairColor: '',
    eyes: '',
    equipmentNotes: '',
    gear: [],
    purchases: [],
    rollHistory: [],
  };
}

/** Fill in anything a saved draft from an older version is missing. */
export function normalizeDraft(saved) {
  const draft = { ...newDraft(), ...copy(saved ?? {}) };
  draft.heritageChoices = { plus: [], minus: [], ...(draft.heritageChoices ?? {}) };
  draft.purchases = Array.isArray(draft.purchases) ? draft.purchases : [];
  draft.gear = Array.isArray(draft.gear) ? draft.gear : [];
  draft.rollHistory = Array.isArray(draft.rollHistory) ? draft.rollHistory : [];
  draft.values = Array.isArray(draft.values) ? draft.values : [];
  draft.assignments ??= {};
  return draft;
}

const entryOf = (catalogue, uuid, type) => catalogue.find((e) => e.uuid === uuid && e.type === type);

/** A Heritage with no printed modifiers that tells the player to choose them (Child of the Pure Lands). */
export const heritageNeedsChoices = (heritage) =>
  Boolean(heritage) && !(heritage.system.modifiers ?? []).length && /pure lands/i.test(heritage.name);

/** Signed Primary Attribute Bonus modifiers the draft's Heritage applies. */
export function heritageModifiers(draft, heritage) {
  const result = Object.fromEntries(ATTRIBUTE_KEYS.map((key) => [key, 0]));
  if (!heritage) return result;
  if (heritageNeedsChoices(heritage)) {
    for (const key of draft.heritageChoices?.plus ?? []) if (key in result) result[key] += 1;
    for (const key of draft.heritageChoices?.minus ?? []) if (key in result) result[key] -= 1;
  } else
    for (const row of heritage.system.modifiers ?? [])
      if (row.attribute in result) result[row.attribute] += Number(row.value) || 0;
  return result;
}

export const bonusAdvanceKey = (name) =>
  ATTRIBUTE_KEYS.find((key) => normalized(String(name ?? '').replace(/ Bonus$/i, '')) === key) ?? null;

const isAdvance = (purchase) => ADVANCE_GROUPS.includes(purchase.kind);
const samePurchase = (a, b) =>
  a.kind === b.kind &&
  (a.kind === 'technique'
    ? a.uuid === b.uuid
    : a.kind === 'offSkill'
      ? a.skill === b.skill
      : String(a.index) === String(b.index));
/** Skill keys the Profession lists among its Skill Rank advances. */
export const professionSkillKeys = (profession) =>
  Object.values(profession?.system.advances?.skills ?? {})
    .map((slot) => SKILLS.find((s) => normalized(s.label) === normalized(slot.name ?? ''))?.key)
    .filter(Boolean);

/**
 * Everything the Charactermancer shows or validates, derived from the draft.
 * `problems` block submitting and exporting; `notes` are reminders only.
 */
export function summarizeDraft(draft, catalogue) {
  const profession = entryOf(catalogue, draft.profession, 'profession') ?? null;
  const specialist = profession ? (specialistFor(profession, catalogue) ?? null) : null;
  const heritage = entryOf(catalogue, draft.heritage, 'heritage') ?? null;
  const natureRules = heritageNatureRules(heritage?.system);
  const problems = [],
    notes = [];

  // Step 2: seven 2d10+35 results, each assigned once, plus the Profession's +5.
  const rolled =
    draft.values.length === 7 && draft.values.every((v) => Number.isInteger(v) && v >= 37 && v <= 55);
  const indices = ATTRIBUTE_KEYS.map((key, i) => Number(draft.assignments?.[key] ?? i));
  const assigned =
    rolled && new Set(indices).size === 7 && indices.every((i) => Number.isInteger(i) && i >= 0 && i <= 6);
  const professionAttribute = profession ? (PROFESSION_ATTRIBUTES[profession.name] ?? null) : null;
  const attributes = Object.fromEntries(
    ATTRIBUTE_KEYS.map((key, i) => [
      key,
      assigned ? draft.values[indices[i]] + (key === professionAttribute ? 5 : 0) : null,
    ]),
  );

  // Purchases that still make sense for the current Profession.
  const slots = profession?.system.advances ?? {};
  const advancePurchases = draft.purchases.filter((p) => isAdvance(p) && slots[p.kind]?.[p.index]?.name);
  const techniquePurchases = draft.purchases.filter((p) => p.kind === 'technique');
  // Skill Ranks bought outside the Profession's list, at double cost.
  const listedSkills = professionSkillKeys(profession);
  const offSkills = profession
    ? draft.purchases
        .filter((p) => p.kind === 'offSkill' && !listedSkills.includes(p.skill))
        .map((p) => SKILLS.find((s) => s.key === p.skill))
        .filter(Boolean)
    : [];
  const bonusAdvances = Object.fromEntries(ATTRIBUTE_KEYS.map((key) => [key, 0]));
  for (const purchase of advancePurchases)
    if (purchase.kind === 'bonuses') {
      const key = bonusAdvanceKey(slots.bonuses[purchase.index].name);
      if (key) bonusAdvances[key] += 1;
    }

  // Steps 3-5: Bonuses, Secondary Attributes, Plot Armor.
  const modifiers = heritageModifiers(draft, heritage);
  const bonuses = Object.fromEntries(
    ATTRIBUTE_KEYS.map((key) => [
      key,
      attributes[key] === null
        ? null
        : Math.floor(attributes[key] / 10) + modifiers[key] + bonusAdvances[key],
    ]),
  );
  const b = bonuses;
  const secondary = assigned
    ? {
        initiative: 3 + b.perception,
        movement: 3 + b.agility,
        encumbrance: 3 + b.brawn,
        techniqueLimit: 3 + b.intelligence,
        perilThreshold: 3 + b.willpower,
        damageThreshold: b.brawn,
        // New characters are Tier 1; a Genin Boon may add a Bonus (Uzumaki adds Intelligence Bonus).
        chakraMax:
          b.brawn +
          b.willpower +
          heritageChakraAttributes(heritage?.system, 1).reduce((sum, key) => sum + b[key], 0),
      }
    : null;

  // XP: 1,000 to start, 100 for the Specialist Trait, Undiscovered adds 500 for Techniques only.
  const restrictedTotal = draft.nature === 'Undiscovered' ? UNDISCOVERED_XP : 0;
  const techniques = techniquePurchases.map((purchase) => {
    const entry = entryOf(catalogue, purchase.uuid, 'technique');
    const price = entry ? techniqueLearningCost(entry, draft.nature, natureRules.affinities) : null;
    let problem = null;
    if (!entry) problem = `${purchase.name ?? 'A Technique'} is no longer available.`;
    else if (isDraftTechnique(entry)) problem = `${entry.name} is still a draft Technique.`;
    else if (techniqueProhibited(entry, natureRules.prohibited))
      problem = `${heritage.name} cannot learn ${techniqueProhibited(entry, natureRules.prohibited)} Nature Techniques (${entry.name}).`;
    else if (!price) problem = `${entry.name} has no learning XP cost.`;
    if (problem) problems.push(problem);
    return {
      ...purchase,
      name: entry?.name ?? purchase.name,
      cost: price?.cost ?? 0,
      base: price?.base ?? 0,
    };
  });
  const advanceSpent = advancePurchases.length * ADVANCE_COST + offSkills.length * OFF_PROFESSION_SKILL_COST;
  const techniqueSpent = techniques.reduce((sum, t) => sum + t.cost, 0);
  const restrictedSpent = Math.min(restrictedTotal, techniqueSpent);
  const generalTotal = STARTING_XP - SPECIALIST_COST;
  const generalSpent = advanceSpent + (techniqueSpent - restrictedSpent);
  const xp = {
    total: STARTING_XP + restrictedTotal,
    spent: SPECIALIST_COST + advanceSpent + techniqueSpent,
    general: generalTotal - generalSpent,
    restricted: restrictedTotal - restrictedSpent,
    restrictedTotal,
  };
  xp.remaining = xp.general + xp.restricted;

  // Blocking problems, in the book's step order.
  if (!profession) problems.unshift('Step 1: choose or roll a Profession.');
  else if (!specialist) problems.unshift(`${profession.name} has no linked Specialist Trait.`);
  if (!rolled) problems.push('Step 2: roll your seven Primary Attributes.');
  else if (!assigned) problems.push('Step 2: assign each attribute roll exactly once.');
  if (!heritage) problems.push('Step 6: choose a Heritage (Child of the Pure Lands if you have none).');
  else if (heritageNeedsChoices(heritage)) {
    const { plus = [], minus = [] } = draft.heritageChoices ?? {};
    if (plus.length !== 3 || minus.length !== 3 || new Set([...plus, ...minus]).size !== 6)
      problems.push('Step 6: choose three different Bonuses for +1 and three other Bonuses for -1.');
  }
  if (natureRules.affinities.length) {
    if (!natureRules.affinities.includes(draft.nature))
      problems.push(
        `Step 8: ${heritage.name} sets your Chakra Nature to ${natureRules.affinities.join(' or ')}.`,
      );
  } else if (!BASIC_NATURES.includes(draft.nature)) problems.push('Step 8: choose or roll a Chakra Nature.');
  if (!draft.war || !draft.peace) problems.push('Step 9: choose or roll your War and Peace Alignments.');
  if (!String(draft.name ?? '').trim()) problems.push('Step 10: name your character.');
  if (xp.general < 0) problems.push(`You have overspent by ${-xp.general} XP.`);
  const techniqueLimit = secondary?.techniqueLimit ?? 3;
  if (techniques.length > techniqueLimit)
    problems.push(`You know ${techniques.length} Techniques but your Technique Limit is ${techniqueLimit}.`);
  const boughtSkills = advancePurchases
    .filter((p) => p.kind === 'skills')
    .map((p) => normalized(slots.skills[p.index].name));
  if (new Set(boughtSkills).size !== boughtSkills.length)
    problems.push('Each Skill can be bought only once per Profession.');

  const gear = summarizeGear(draft, catalogue, profession);
  for (const line of gear.lines) if (line.problem) problems.push(`Step 11: ${line.problem}`);
  if (gear.left < 0) problems.push(`Step 11: you have overspent by ${-gear.left} ryo.`);
  if (APPEARANCE_KEYS.some((key) => !draft[key])) notes.push('Step 7: some appearance details are blank.');
  if (
    profession &&
    gear.kit.some((part) => !part.entry && !part.ryo) &&
    !gear.lines.some((line) => line.free)
  )
    notes.push('Step 11: your Profession lets you choose some starting equipment; none is chosen yet.');
  if (xp.remaining > 0 && !problems.length) notes.push(`${xp.remaining} XP is unspent and will be banked.`);

  return {
    profession,
    specialist,
    heritage,
    natureRules,
    natureLocked: natureRules.affinities.length > 0,
    professionAttribute,
    rolled,
    assigned,
    attributes,
    modifiers,
    bonusAdvances,
    bonuses,
    secondary,
    plotArmor: STARTING_PLOT_ARMOR,
    xp,
    advancePurchases,
    techniques,
    techniqueLimit,
    offSkills,
    gear,
    problems,
    notes,
    complete: problems.length === 0,
  };
}

/** Why an advance slot cannot be bought right now, or null when it can. */
export function advanceBlocker(draft, catalogue, group, index, summary = summarizeDraft(draft, catalogue)) {
  const slot = summary.profession?.system.advances?.[group]?.[index];
  if (!slot?.name) return 'Choose a Profession first.';
  if (summary.xp.general < ADVANCE_COST) return 'Not enough General XP.';
  if (group === 'skills') {
    if (!SKILLS.some((s) => normalized(s.label) === normalized(slot.name))) return 'Unknown Skill.';
    const taken = summary.advancePurchases.some(
      (p) =>
        p.kind === 'skills' &&
        normalized(summary.profession.system.advances.skills[p.index].name) === normalized(slot.name),
    );
    if (taken) return 'Each Skill can be bought only once per Profession.';
  }
  if (group === 'bonuses' && !bonusAdvanceKey(slot.name)) return 'Unknown Bonus Advance.';
  if (group === 'talents') {
    const linked =
      catalogue.find((e) => e.uuid === slot.uuid) ??
      catalogue.find((e) => e.type === 'talent' && normalized(e.name) === normalized(slot.name));
    if (!linked) return 'This Talent is not linked to an available Item.';
  }
  return null;
}

/** Why a Technique cannot be learned right now, or null when it can. */
export function techniqueBlocker(draft, catalogue, uuid, summary = summarizeDraft(draft, catalogue)) {
  const entry = entryOf(catalogue, uuid, 'technique');
  if (!entry) return 'Technique not found.';
  if (isDraftTechnique(entry)) return 'Draft Technique: not yet configured.';
  const blocked = techniqueProhibited(entry, summary.natureRules.prohibited);
  if (blocked) return `Your Heritage cannot learn ${blocked} Nature Techniques.`;
  const price = techniqueLearningCost(entry, draft.nature, summary.natureRules.affinities);
  if (!price) return 'No learning XP cost is set.';
  if (summary.techniques.some((t) => normalized(t.name) === normalized(entry.name)))
    return 'Already learned.';
  if (summary.techniques.length >= summary.techniqueLimit) return 'Technique Limit reached.';
  if (price.cost > summary.xp.general + summary.xp.restricted) return 'Not enough XP.';
  return null;
}

/** Add a purchase if allowed, or remove it if already bought. Returns an error message or null. */
/** Why a Skill outside the Profession's list cannot be bought, or null when it can. */
export function offSkillBlocker(draft, catalogue, key, summary = summarizeDraft(draft, catalogue)) {
  if (!summary.profession) return 'Choose a Profession first.';
  if (!SKILLS.some((s) => s.key === key)) return 'Unknown Skill.';
  if (professionSkillKeys(summary.profession).includes(key))
    return 'Your Profession lists this Skill; buy it there at the normal cost.';
  if (summary.offSkills.some((s) => s.key === key)) return 'Each Skill can be bought only once.';
  if (summary.xp.general < OFF_PROFESSION_SKILL_COST) return 'Not enough General XP.';
  return null;
}
export function togglePurchase(draft, catalogue, purchase) {
  const index = draft.purchases.findIndex((p) => samePurchase(p, purchase));
  if (index >= 0) {
    draft.purchases.splice(index, 1);
    return null;
  }
  const blocker =
    purchase.kind === 'technique'
      ? techniqueBlocker(draft, catalogue, purchase.uuid)
      : purchase.kind === 'offSkill'
        ? offSkillBlocker(draft, catalogue, purchase.skill)
        : advanceBlocker(draft, catalogue, purchase.kind, purchase.index);
  if (blocker) return blocker;
  draft.purchases.push(
    purchase.kind === 'technique'
      ? { kind: 'technique', uuid: purchase.uuid, name: entryOf(catalogue, purchase.uuid, 'technique').name }
      : purchase.kind === 'offSkill'
        ? { kind: 'offSkill', skill: purchase.skill }
        : { kind: purchase.kind, index: String(purchase.index) },
  );
  return null;
}

/** Keep the draft consistent after the Profession or Heritage changes. */
export function reconcileDraft(draft, catalogue, changed) {
  if (changed === 'profession') {
    draft.purchases = draft.purchases.filter((p) => !isAdvance(p));
    // A Skill the new Profession lists is no longer bought at the outside price.
    const listed = professionSkillKeys(entryOf(catalogue, draft.profession, 'profession'));
    draft.purchases = draft.purchases.filter((p) => p.kind !== 'offSkill' || !listed.includes(p.skill));
    // Kit choices belong to the old Profession's kit; bought Items stay.
    draft.gear = (draft.gear ?? []).filter((row) => !row.free);
  }
  if (changed === 'heritage') {
    draft.heritageChoices = { plus: [], minus: [] };
    const granted = heritageNatureRules(entryOf(catalogue, draft.heritage, 'heritage')?.system).affinities;
    if (granted.length) draft.nature = granted[0];
    else if (!BASIC_NATURES.includes(draft.nature)) draft.nature = '';
  }
}

/** "Starting Equipment" paragraph printed in a Profession's description. */
export function startingEquipmentText(profession) {
  const match = String(profession?.system.description ?? '').match(
    /<h\d[^>]*>\s*Starting Equipment\s*<\/h\d>\s*<p>([\s\S]*?)<\/p>/i,
  );
  return match ? match[1].replace(/<[^>]+>/g, '').trim() : '';
}

export const EQUIPMENT_TYPES = ['gear', 'weapon', 'armor', 'medicine', 'tool'];
/** Used only when a Profession's Starting Equipment text prints no ryo amount. */
export const DEFAULT_STARTING_RYO = 5000;
const singular = (text) => normalized(text).replace(/s$/, '');
/** Starting ryo printed at the end of the Profession's Starting Equipment text. */
export function startingRyo(profession) {
  const match = startingEquipmentText(profession).match(/([\d][\d,]*)\s*(?:両|ryo)/i);
  const amount = match ? Number(match[1].replace(/,/g, '')) : NaN;
  return Number.isInteger(amount) && amount > 0 ? amount : DEFAULT_STARTING_RYO;
}
/** Whole-ryo price of an equipment Item, or null when it has none ("N/A", blank). */
export function equipmentPrice(entry) {
  const text = String(entry?.system?.price ?? '').replace(/[,\s両]|ryo/gi, '');
  return /^\d+$/.test(text) && Number(text) > 0 ? Number(text) : null;
}
/**
 * The Starting Equipment text split into its parts, each matched to a catalogue Item
 * where the part names one ("10 Kunai", "2 Bloodclotting Pills"). Parts that describe
 * a choice ("1 weapon with the Finesse Quality") or the ryo have no Item.
 */
export function startingKit(profession, catalogue) {
  const items = catalogue
    .filter((e) => EQUIPMENT_TYPES.includes(e.type))
    .map((e) => ({ entry: e, key: singular(e.name) }))
    .sort((a, b) => b.key.length - a.key.length);
  return startingEquipmentText(profession)
    .replace(/\.$/, '')
    .split(/,\s+(?:and\s+)?/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((text) => {
      if (/両|ryo/i.test(text)) return { text, entry: null, quantity: 0, ryo: true };
      const words = text.split(/\s+/).map(singular).filter(Boolean);
      // Match whole trailing words, so "10 Kunai" finds Kunai but "weapon" never finds an Item.
      let entry = null;
      for (let start = 0; start < words.length && !entry; start++)
        entry = items.find((item) => item.key === words.slice(start).join(''))?.entry ?? null;
      const quantity = entry ? Number(text.match(/\d+/)?.[0] ?? 1) : 0;
      return { text, entry, quantity, ryo: false };
    });
}
/** Ryo budget and the Items bought or taken as kit choices. */
export function summarizeGear(draft, catalogue, profession) {
  const total = startingRyo(profession);
  const lines = (draft.gear ?? []).map((row) => {
    const entry = catalogue.find((e) => e.uuid === row.uuid && EQUIPMENT_TYPES.includes(e.type));
    const quantity = Math.max(1, Math.floor(Number(row.quantity) || 1));
    const price = entry ? equipmentPrice(entry) : null;
    const free = Boolean(row.free);
    return {
      uuid: row.uuid,
      name: entry?.name ?? row.name ?? 'Unknown Item',
      entry: entry ?? null,
      quantity,
      free,
      price,
      cost: free ? 0 : (price ?? 0) * quantity,
      problem: !entry
        ? `${row.name ?? 'An Item'} is no longer in the equipment compendiums.`
        : !free && price === null
          ? `${entry.name} has no price and cannot be bought.`
          : null,
    };
  });
  const spent = lines.reduce((sum, line) => sum + line.cost, 0);
  return {
    total,
    spent,
    left: total - spent,
    lines,
    kit: profession ? startingKit(profession, catalogue) : [],
  };
}
/**
 * Add to or remove from the equipment list. `delta` changes the quantity; a line
 * that reaches zero is removed. Returns a problem string, or null when it worked.
 */
export function changeGear(draft, catalogue, { uuid, delta = 1, free = false }) {
  const entry = catalogue.find((e) => e.uuid === uuid && EQUIPMENT_TYPES.includes(e.type));
  draft.gear ??= [];
  const index = draft.gear.findIndex((row) => row.uuid === uuid && Boolean(row.free) === Boolean(free));
  if (delta > 0) {
    if (!entry) return 'That Item is not in the equipment compendiums.';
    if (!free) {
      const price = equipmentPrice(entry);
      if (price === null) return `${entry.name} has no price and cannot be bought.`;
      const profession = catalogue.find((e) => e.uuid === draft.profession && e.type === 'profession');
      if (price * delta > summarizeGear(draft, catalogue, profession).left)
        return `Not enough ryo for ${entry.name}.`;
    }
    if (index < 0) draft.gear.push({ uuid, name: entry.name, quantity: delta, free: Boolean(free) });
    else draft.gear[index].quantity = (Number(draft.gear[index].quantity) || 0) + delta;
    return null;
  }
  if (index < 0) return null;
  draft.gear[index].quantity = (Number(draft.gear[index].quantity) || 0) + delta;
  if (draft.gear[index].quantity <= 0) draft.gear.splice(index, 1);
  return null;
}
/** Inventory Item data for the kit and purchases, one stack per Item. */
export function gearItemData(gear) {
  const stacks = new Map();
  const add = (entry, quantity) => {
    if (!entry || quantity <= 0) return;
    if (stacks.has(entry.uuid)) return void (stacks.get(entry.uuid).system.quantity += quantity);
    const data = copy(
      entry.document?.toObject?.() ?? { name: entry.name, type: entry.type, system: entry.system },
    );
    delete data._id;
    data.system = { ...(data.system ?? {}), quantity, carried: true };
    stacks.set(entry.uuid, data);
  };
  for (const part of gear.kit) add(part.entry, part.quantity);
  for (const line of gear.lines) add(line.entry, line.quantity);
  return [...stacks.values()];
}

/**
 * Build the character on a freshly created, empty Actor by replaying the
 * draft through the same services the advancement tool uses, so every
 * purchase is validated and logged in the XP ledger exactly once.
 */
export async function applyDraftToActor(actor, draft, catalogue) {
  const summary = summarizeDraft(draft, catalogue);
  if (!summary.complete) throw Error(summary.problems[0]);
  await initializeCharacter(actor, copy(draft), catalogue);
  const heritage = actor.items.find((i) => i.type === 'heritage');
  if (heritage && heritageNeedsChoices(summary.heritage))
    await heritage.update({
      'system.modifiers': ATTRIBUTE_KEYS.filter((key) => summary.modifiers[key]).map((attribute) => ({
        attribute,
        value: summary.modifiers[attribute],
      })),
    });
  const profession = actor.items.find((i) => i.type === 'profession');
  for (const group of ADVANCE_GROUPS)
    for (const purchase of summary.advancePurchases.filter((p) => p.kind === group))
      await buyAdvance(
        actor,
        { professionId: profession.id, group, index: String(purchase.index) },
        catalogue,
      );
  for (const skill of summary.offSkills) await buyAdvance(actor, { offSkill: skill.key }, catalogue);
  for (const technique of summary.techniques)
    await buyAdvance(actor, { techniqueUuid: technique.uuid }, catalogue);
  const nindo = [String(draft.nindo ?? '').trim(), actor.system.nindo].filter(Boolean).join('\n');
  const equipment = String(draft.equipmentNotes ?? '').trim();
  await actor.update({
    'system.nindo': nindo,
    'system.village': draft.village ?? '',
    'system.background': draft.background ?? '',
    ...(equipment ? { 'system.notes': `Starting equipment choices: ${equipment}` } : {}),
    'system.currency': Math.max(0, summary.gear.left),
    'system.creationState.completed': true,
  });
  const inventory = gearItemData(summary.gear);
  if (inventory.length) await actor.createEmbeddedDocuments('Item', inventory);
  // Heritage choices and Bonus Advances can raise the Chakra maximum after initialization.
  await actor.update({ 'system.chakra.value': actor.system.chakra.max });
  return actor;
}
