import { postRollCard, totalCardContext } from './chat.mjs?v=0.4.0';
const formula = (dice) => `${dice}d10 + @secondary.initiative`;
export const INITIATIVE_FORMULA = formula(1);
/** "Ambush Tactics: These creatures roll 2D10 to determine Initiative." */
export const hasAmbushTactics = (actor) =>
  actor?.type === 'npc' &&
  [...(actor.items ?? [])].some(
    (item) => item.type === 'trait' && /^\s*ambush tactics\s*[:.]?\s*$/i.test(item.name),
  );
export const initiativeFormula = (actor) => formula(hasAmbushTactics(actor) ? 2 : 1);
export function configureInitiative() {
  CONFIG.Combat.initiative.formula = INITIATIVE_FORMULA;
  CONFIG.Combat.initiative.decimals = 0;
}
/** The sheet, the Combat Tracker and add-on modules all ask the Combatant for its formula. */
export const initiativeCombatant = (Base) =>
  class EocCombatant extends Base {
    _getInitiativeFormula() {
      return initiativeFormula(this.actor);
    }
  };
/**
 * Actor#rollInitiative is not used here. For an NPC opened from the Actors tab it skips the tokens
 * placed from that NPC, because each unlinked token has an Actor of its own, and so rolls nothing.
 */
async function rollInEncounter(combat, actor) {
  let combatants = combat.getCombatantsByActor(actor);
  if (!combatants.length) {
    const tokens = actor.getActiveTokens();
    await combat.createEmbeddedDocuments(
      'Combatant',
      tokens.length
        ? tokens.map((token) => ({
            tokenId: token.id,
            sceneId: token.scene.id,
            actorId: actor.id,
            hidden: token.document.hidden,
          }))
        : [{ actorId: actor.id, hidden: false }],
    );
    combatants = combat.getCombatantsByActor(actor);
  }
  const ids = combatants.filter((combatant) => combatant.isOwner).map((combatant) => combatant.id);
  if (!ids.length) throw Error(`${actor.name} could not be added to the encounter.`);
  await combat.rollInitiative(ids);
  const totals = ids.map((id) => combat.combatants.get(id)).map((c) => `${c.name} ${c.initiative}`);
  ui.notifications.info(`Initiative: ${totals.join(', ')}`);
  return combat;
}
export async function rollActorInitiative(actor) {
  if (!actor.isOwner) return;
  if (game.combat) return rollInEncounter(game.combat, actor);
  const roll = await new Roll(initiativeFormula(actor), actor.getRollData()).evaluate();
  return postRollCard(roll, actor, totalCardContext({ roll, title: 'Initiative', kind: 'initiative' }));
}
