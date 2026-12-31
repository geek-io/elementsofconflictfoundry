/**
 * Hover tooltips for everything on the sheets: Items of every type, Skills,
 * Primary Attributes and derived statistics. All text comes from the Item
 * itself, the quality rules, the Skill List (PDF p.10) or the formulas the
 * system already applies; nothing here invents rules.
 */
import { ATTRIBUTES, SKILLS, SKILL_DESCRIPTIONS, TIERS } from './config.mjs?v=0.4.0';
import { abilityTooltipHtml, formatRulesTooltip, plainRules } from './tooltips.mjs?v=0.4.0';
import { qualityTags } from './qualities.mjs?v=0.4.0';

const TYPE_LABELS = {
  gear: 'Gear',
  weapon: 'Weapon',
  armor: 'Armor',
  medicine: 'Medicine',
  tool: 'Tool',
  profession: 'Profession',
  heritage: 'Heritage',
  ancestry: 'Ancestry',
  condition: 'Condition',
  disease: 'Disease',
  disorder: 'Disorder',
  drawback: 'Drawback',
  injury: 'Injury',
  quality: 'Quality',
  skill: 'Skill',
  trapping: 'Trapping',
};
const PHYSICAL = ['gear', 'weapon', 'armor', 'medicine', 'tool', 'trapping'];
const signed = (value) => (value > 0 ? `+${value}` : String(value));
const clip = (text, limit = 700) => (text.length > limit ? `${text.slice(0, limit).trimEnd()}…` : text);
const skillLabel = (key) => SKILLS.find((s) => s.key === key)?.label ?? key;

/** Quality lines as "Name: what it does", dropping each tag's page footer. */
function qualityLines(value) {
  return qualityTags(value).map((tag) => {
    const [, ...rest] = tag.tooltip.split('\n');
    const rule = rest.filter((line) => !/^EoC /.test(line)).join(' ');
    return `${tag.label}: ${rule}`;
  });
}

/** Tooltip HTML for any Item, owned or in a compendium. */
export function itemTooltipHtml(item) {
  if (['talent', 'trait', 'technique'].includes(item.type)) return abilityTooltipHtml(item);
  const s = item.system ?? {},
    lines = [item.name];
  if (item.type === 'weapon') {
    lines.push(`Weapon · attacks with ${skillLabel(s.skill)}${s.testChance ? ` (${s.testChance}%)` : ''}`);
    lines.push(`Damage ${s.damageFormula || '—'} · Range ${s.range || '—'}`);
  } else if (item.type === 'armor') {
    lines.push(`Armor · Damage Threshold ${signed(s.armorBonus ?? 0)}`);
  } else if (item.type === 'skill') {
    const skill = SKILLS.find((entry) => entry.key === s.skill);
    if (skill) {
      lines.push(`Skill · ${ATTRIBUTES[skill.attribute]} · ${skill.special ? 'Special' : 'Common'}`);
      lines.push(SKILL_DESCRIPTIONS[skill.key]);
    } else lines.push('Skill');
  } else if (item.type === 'heritage') {
    lines.push('Heritage');
    const modifiers = (s.modifiers ?? [])
      .filter((row) => ATTRIBUTES[row.attribute] && row.value)
      .map((row) => `${signed(row.value)} ${ATTRIBUTES[row.attribute]} Bonus`);
    if (modifiers.length) lines.push(modifiers.join(', '));
    for (const [label, rows] of [
      ['Genin Boon', s.boons],
      ['Genin Bane', s.banes],
    ])
      for (const row of rows ?? [])
        if (Number(row.tier) === 1 || /genin/i.test(String(row.tier ?? '')))
          lines.push(`${label}: ${clip(plainRules(row.description), 260)}`);
  } else lines.push(TYPE_LABELS[item.type] ?? 'Item');
  if (PHYSICAL.includes(item.type)) {
    const facts = [`Qty ${s.quantity ?? 1}`, `ENC ${s.encumbrance ?? 0}`];
    if (s.price) facts.push(`Price ${s.price}`);
    if (s.equipped) facts.push('Equipped');
    lines.push(facts.join(' · '));
  }
  lines.push(...qualityLines(s.qualities));
  const description = item.type === 'heritage' ? '' : plainRules(s.description);
  if (description && item.type !== 'skill') lines.push(...clip(description).split('\n'));
  if (s.source) lines.push(/^(EoC|PDF|Source:)/.test(s.source) ? s.source : `Source: ${s.source}`);
  return formatRulesTooltip(lines.filter(Boolean).join('\n'));
}

/** Skill row tooltip: what the Skill covers and how its chance is built. */
export function skillTooltipHtml(skill, chance = null, { roll = true } = {}) {
  const lines = [
    skill.label,
    `${ATTRIBUTES[skill.attribute]} · ${skill.special ? 'Special' : 'Common'} skill`,
    SKILL_DESCRIPTIONS[skill.key],
  ];
  if (chance) {
    lines.push(
      `Base chance ${chance.base}% = ${ATTRIBUTES[skill.attribute]} + ${chance.effectiveRank * 10}% from ${chance.effectiveRank} effective Rank${chance.effectiveRank === 1 ? '' : 's'}${chance.conditional ? ` ${signed(chance.conditional)}% conditional` : ''}.`,
    );
    if (chance.rank !== chance.effectiveRank)
      lines.push(`Peril is ignoring ${chance.rank - chance.effectiveRank} of ${chance.rank} Ranks.`);
    if (chance.disadvantaged) lines.push('Special skill with no Ranks: rolled with Disadvantage.');
  }
  lines.push(roll ? 'Click to roll.' : '', 'EoC Shinobi Playtest v1.0, PDF p.10');
  return formatRulesTooltip(lines.filter(Boolean).join('\n'));
}

/** Primary Attribute tooltip: its Bonus and the Skills that use it. */
export function attributeTooltipHtml(key, { value = null, bonus = null } = {}) {
  const skills = SKILLS.filter((s) => s.attribute === key).map((s) => s.label);
  const lines = [ATTRIBUTES[key]];
  if (value !== null) lines.push(`${value}% · Bonus ${bonus}`);
  lines.push('The Bonus is the tens digit of the attribute, plus Heritage modifiers and Bonus Advances.');
  if (skills.length) lines.push(`Skills: ${skills.join(', ')}.`);
  return formatRulesTooltip(lines.join('\n'));
}

/** Fixed tooltips for derived statistics, using the formulas the system applies. */
export const STAT_TOOLTIPS = Object.fromEntries(
  Object.entries({
    tier: [
      'Tier',
      `${TIERS.map((t) => `${t.label} is Tier ${t.value}`).join(', ')}.`,
      'Tier multiplies your Chakra pool and unlocks higher Heritage Boons and Banes.',
    ],
    chakra: [
      'Chakra',
      'Maximum = Tier × (Brawn Bonus + Willpower Bonus), plus bonuses, minus Chakra reserved by maintained Techniques.',
      'A Heritage Boon can add to this: Uzumaki add their Intelligence Bonus.',
      'Techniques spend Chakra when used.',
    ],
    plotArmor: [
      'Plot Armor',
      'Characters begin play with 2 Plot Armor.',
      'EoC Shinobi Playtest v1.0, PDF p.21',
    ],
    damageThreshold: [
      'Damage Threshold',
      'Brawn Bonus + best equipped armor + best equipped shield.',
      'Damage above it moves you down the Damage track; every 6 more is another step.',
    ],
    perilThreshold: [
      'Peril Threshold',
      '3 + Willpower Bonus.',
      'Peril above it moves you down the Peril track; every 6 more is another step.',
    ],
    damageTrack: [
      'Damage track',
      'Click a state to set it. Applying damage from a chat card moves it for you.',
      'More than 18 over your Damage Threshold in one hit is Slain.',
    ],
    perilTrack: [
      'Peril track',
      'Click a state to set it.',
      'From the third state on, Peril ignores 1, 2, then 3 of your Skill Ranks.',
    ],
    initiative: [
      'Initiative',
      '3 + Perception Bonus.',
      'Rolls 1d10 + this number, and enters the result in the current encounter if there is one.',
      'An NPC with Ambush Tactics rolls 2d10 instead.',
    ],
    movement: ['Movement', '3 + Agility Bonus.'],
    techniqueLimit: ['Technique limit', '3 + Intelligence Bonus: how many Techniques you can know.'],
    encumbrance: ['Encumbrance limit', '3 + Brawn Bonus.'],
    actions: [
      'Action Points',
      'You have 3 AP each round in combat. Attacks and Techniques spend them.',
      'New round restores them.',
    ],
    dodge: ['Dodge', 'Roll the selected Skill to avoid an attack. Costs 1 AP in combat unless a Talent or Technique changes it. Choose which Skill you Dodge with below.'],
    parry: [
      'Parry',
      'Roll the selected Skill to deflect an attack. Costs 1 AP in combat unless a Talent or Technique changes it. Choose which Skill you Parry with below.',
    ],
    xp: [
      'Experience',
      'You begin with 1,000 XP and spend 100 on your Specialist Trait.',
      'Profession Advances cost 100 XP. Techniques cost E 100, D 200, C 300, B 400, A 500, S 600 XP, halved for a matching Chakra Nature.',
    ],
  }).map(([key, lines]) => [key, formatRulesTooltip(lines.join('\n'))]),
);
