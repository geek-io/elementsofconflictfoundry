/** What the character sheet shows, worked out without Foundry so it can be tested. */
import { natureTokens } from './creation-tables.mjs?v=0.4.0';

const NATURES = ['water', 'fire', 'wind', 'lightning', 'earth', 'yin', 'yang', 'ice', 'smoke'];
const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * The Chakra ring around the portrait: one orb per point of maximum Chakra.
 * Past 24 points the orbs would touch, so the ring fills as a single line instead.
 */
export function chakraRing(value, max) {
  const total = Math.max(0, Math.floor(Number(max) || 0)),
    lit = Math.min(total, Math.max(0, Math.floor(Number(value) || 0)));
  if (!total || total > 24) return { orbs: [], fill: total ? Math.round((lit / total) * 1000) / 10 : 0 };
  const size = Math.round(Math.min(8.5, (86 * Math.PI) / total * 0.62) * 10) / 10;
  return {
    fill: null,
    orbs: Array.from({ length: total }, (_, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / total;
      return {
        x: Math.round((100 + 86 * Math.cos(angle)) * 10) / 10,
        y: Math.round((100 + 86 * Math.sin(angle)) * 10) / 10,
        size,
        on: i < lit,
      };
    }),
  };
}

/** The Chakra Nature line under the name. Blank and "Undiscovered" both mean it is not decided yet. */
export function natureView(text) {
  const tokens = natureTokens(text).filter((token) => token !== 'undiscovered');
  if (!tokens.length) return { known: false, seals: [], label: 'Nature undiscovered' };
  return {
    known: true,
    seals: tokens.map((token) => ({ key: NATURES.includes(token) ? token : 'shinobi' })),
    label: `${tokens.map(capital).join(' and ')} Nature`,
  };
}

/** "6 Chakra, 2 AP", keeping printed costs such as "1 Chakra per Clone" as they are. */
export function techniqueCost(system = {}) {
  const chakra = String(system.chakraCostText || system.chakraCost || 0),
    actions = String(system.actionCostText || system.actionCost || 0);
  return [
    /chakra/i.test(chakra) ? chakra : `${chakra} Chakra`,
    /action|ap\b/i.test(actions) ? actions : `${actions} AP`,
  ].join(', ');
}

/** Clicking the last filled mark empties it; any other mark fills up to there. */
export const markValue = (current, clicked) => (current === clicked ? clicked - 1 : clicked);

const FIELD_PARTS = {
  notes: ['notes'],
  currency: ['inventory'],
  nindo: ['identity'],
  appearance: ['identity'],
  background: ['identity'],
  age: ['identity'],
  gender: ['identity'],
  village: ['spine', 'identity'],
  npcSize: ['spine', 'identity'],
  npcThreatRating: ['spine', 'identity'],
  chakra: ['spine'],
  actions: ['spine'],
  shonen: ['spine'],
  bleeding: ['spine'],
  damageState: ['spine', 'skills'],
  perilState: ['spine', 'skills', 'jutsu', 'inventory'],
  conditionalBonuses: ['skills', 'jutsu', 'inventory'],
};
/**
 * Which parts of the sheet a change to the Actor can alter, or null for all of them.
 * Anything not listed, such as an attribute, can change numbers everywhere.
 */
export function partsForChange(changes) {
  const parts = new Set();
  for (const [key, value] of Object.entries(changes ?? {})) {
    if (['_id', '_stats'].includes(key)) continue;
    if (['name', 'img'].includes(key)) parts.add('spine');
    else if (key === 'system')
      for (const field of Object.keys(value ?? {})) {
        if (!FIELD_PARTS[field]) return null;
        for (const part of FIELD_PARTS[field]) parts.add(part);
      }
    else return null;
  }
  return parts.size ? [...parts] : null;
}
