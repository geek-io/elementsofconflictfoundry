/** What the item sheet shows, worked out without Foundry so it can be tested. */
import { ATTRIBUTES, SKILLS, PHYSICAL_TYPES, SKILL_DESCRIPTIONS } from './config.mjs?v=0.4.0';
import { plainRules } from './tooltips.mjs?v=0.4.0';

const skill = (key) => SKILLS.find((s) => s.key === key);
const signed = (value) => (value > 0 ? `+${value}` : String(value));

/** Damage as people read it: "Brawn Bonus" in place of `@bonuses.brawn`. */
export const readableFormula = (formula) =>
  String(formula ?? '').replace(/@bonuses\.(\w+)/g, (match, key) =>
    ATTRIBUTES[key] ? `${ATTRIBUTES[key]} Bonus` : match,
  );

/** The pages an item of this type has, in order. */
export function itemPages(type) {
  return [
    'description',
    ...(type === 'profession' ? ['advances', 'equipment'] : []),
    ...(type === 'heritage' ? ['gifts'] : []),
    'details',
    'effects',
  ];
}

/** An item with nothing to read yet opens where it can be filled in. */
export function firstPage({ type, system = {} }, editable) {
  const written =
    plainRules(system.description) || system.boons?.length || system.banes?.length || type === 'skill';
  return written || !editable ? 'description' : 'details';
}

/** The line under the name. */
export function itemKind({ type, system: s = {} }, typeLabel) {
  if (type === 'technique') return { lead: s.jutsuType || typeLabel, rest: `Rank ${s.jutsuRank || '?'}` };
  if (type === 'trait') return { lead: s.audience === 'antagonist' ? 'Antagonist Trait' : typeLabel, rest: s.category || '' };
  const category = s.category && s.category !== typeLabel ? s.category : '';
  return { lead: typeLabel, rest: category };
}

/** The numbers people look for first, as label, value and what it means. Empty ones are left out. */
export function itemFacts({ type, system: s = {} }) {
  const facts = [];
  const add = (label, value, tip) => {
    const text = String(value ?? '').trim();
    if (text) facts.push({ label, value: text, tip, wordy: text.length > 11 });
  };
  if (type === 'technique') {
    add('Chakra', s.chakraCostText || s.chakraCost || 0, s.chakraCostMode === 'pool'
      ? 'Taken off your maximum Chakra for as long as you keep this Technique going.'
      : 'Chakra spent each time you use this Technique.');
    add('Action Points', s.actionCostText || s.actionCost || 0, 'AP spent in combat. You have 3 each round.');
    add('Range', s.rangeText || s.range, 'How far away it reaches, and the shape of its area if it has one.');
    add('Duration', s.durationText || s.duration, 'How long it lasts.');
    add('Test', skill(s.skill)?.label, 'The Skill you roll to use it.');
    add('Damage', readableFormula(s.damageFormula), 'Rolled when it hits.');
  } else if (type === 'weapon') {
    add('Damage', readableFormula(s.damageFormula), 'Rolled when an attack hits.');
    add('Attack with', skill(s.skill)?.label, 'The Skill you roll to hit.');
    add('Range', s.range, 'How far away you can use it.');
    if (s.armorBonus) add('Damage Threshold', signed(s.armorBonus), 'Added to your Damage Threshold while this is equipped. Only your best shield counts.');
  } else if (type === 'armor')
    add('Damage Threshold', signed(s.armorBonus ?? 0), 'Added to your Damage Threshold while this is equipped. Only your best armor counts.');
  else if (type === 'trait' && s.audience === 'antagonist') {
    add('Action', s.actionType, 'When it can be used.');
    add('Action Points', s.actionCost ?? 0, 'AP spent to activate it in combat.');
    if (s.spendMisfortune) add('Misfortune', s.misfortuneCost, "Taken from the GM's shared Misfortune when it is activated.");
  } else if (type === 'skill' && skill(s.skill)) {
    add('Attribute', ATTRIBUTES[skill(s.skill).attribute], 'The attribute this Skill is rolled on.');
    add('Kind', skill(s.skill).special ? 'Special' : 'Common', 'A Special Skill with no Ranks is rolled with Disadvantage.');
  } else if (type === 'heritage')
    for (const row of s.modifiers ?? [])
      if (ATTRIBUTES[row.attribute] && row.value)
        add(`${ATTRIBUTES[row.attribute]} Bonus`, signed(row.value), `Changes your ${ATTRIBUTES[row.attribute]} Bonus while this Heritage is in use.`);
  if (PHYSICAL_TYPES.includes(type)) {
    add('Encumbrance', s.encumbrance ?? 0, 'Weight of one. It counts toward your Encumbrance limit while carried.');
    add('Price', /^\d+$/.test(s.price) ? `${Number(s.price).toLocaleString('en-US')} ryo` : s.price, 'What one costs.');
  }
  return facts;
}

/** What a Skill record covers, from the Skill List. */
export const skillRule = ({ type, system = {} }) => (type === 'skill' ? (SKILL_DESCRIPTIONS[system.skill] ?? '') : '');
