// Public API for add-on modules (for example the Argon Combat HUD companion module).
// Reach it as game.eoc once the "init" hook has run. Every action goes through the same
// handlers the character sheet uses, so AP, Chakra, rerolls and chat cards behave identically.
import { SYSTEM_ID, SKILLS, DAMAGE_STATES, PERIL_STATES } from './config.mjs?v=0.3.32';
import { TECHNIQUE_TYPES, TECHNIQUE_ACTIONS } from './techniques.mjs?v=0.3.32';
import { secondary } from './rules.mjs?v=0.3.32';
import { actorTestChance } from './npc-tests.mjs?v=0.3.32';
import { damageFormulaFor, usesCombatAP } from './action-flow.mjs?v=0.3.32';
import { itemTooltipHtml } from './item-tooltips.mjs?v=0.3.32';
import { COMBAT_ACTION_TYPES, COMBAT_ACTIONS, actionCostLabel } from './combat-action-data.mjs?v=0.3.32';
import { useCombatAction } from './combat-actions.mjs?v=0.3.32';
import { EocActorSheet } from './sheets.mjs?v=0.3.32';

// The sheet handlers only need the Actor and a window to tuck away while a template is placed.
const stand = (actor) => ({ actor, minimize: async () => {}, maximize: async () => {} });
const run = (handler, actor, dataset = {}) => EocActorSheet[handler].call(stand(actor), null, { dataset });

export const api = {
  id: SYSTEM_ID,
  skills: SKILLS.map(({ key, label, attribute }) => ({ key, label, attribute })),
  damageStates: DAMAGE_STATES,
  perilStates: PERIL_STATES,
  techniqueTypes: TECHNIQUE_TYPES,
  techniqueActions: TECHNIQUE_ACTIONS,
  maxActionPoints: 3,
  combatActionTypes: COMBAT_ACTION_TYPES,
  combatActions: COMBAT_ACTIONS,
  combatActionCost: (actor, action) => actionCostLabel(action, actor.system),
  useCombatAction,
  usesCombatAP,
  secondary: (actor) => secondary(actor.system, actor.items.contents),
  testChance: (actor, key, label = '') => actorTestChance(actor, key, 0, 0, { label }),
  damageFormula: damageFormulaFor,
  itemTooltipHtml,
  rollSkill: (actor, key, label = '') => run('rollSkill', actor, { skill: key, testLabel: label }),
  rollDodge: (actor) => run('rollSkill', actor, { skill: actor.system.dodgeSkill, testLabel: 'Dodge' }),
  rollParry: (actor) => run('rollSkill', actor, { skill: actor.system.parrySkill, testLabel: 'Parry' }),
  attack: (actor, item) => run('rollSkill', actor, { skill: item.system.skill, id: item.id }),
  rollDamage: (actor, item) => run('rollDamage', actor, { id: item.id }),
  useTechnique: (actor, item) => run('useTechnique', actor, { id: item.id }),
  endTechnique: (actor, item) => run('endTechnique', actor, { id: item.id }),
  toggleTrait: (actor, item) => run('toggleTrait', actor, { id: item.id }),
  refreshActionPoints: (actor) => run('newRound', actor),
  rollInitiative: (actor) => run('rollInitiative', actor),
};
