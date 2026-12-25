// Runs an Action in Combat: asks for any choice, spends AP in combat, then rolls or posts the rules.
import { SYSTEM_ID, SKILLS } from './config.mjs?v=0.3.32';
import { actionCost, actionPaces, combatAction, weaponFits } from './combat-action-data.mjs?v=0.3.32';
import { spendActionPoints, usesCombatAP } from './action-flow.mjs?v=0.3.32';
import { secondary, skillChance } from './rules.mjs?v=0.3.32';
import { postRollCard } from './chat.mjs?v=0.3.32';
import { promptTest } from './roll-dialog.mjs?v=0.3.32';
import { techniqueArea } from './area.mjs?v=0.3.32';
import { animateItemUse } from './animations.mjs?v=0.3.32';
import { EocActorSheet } from './sheets.mjs?v=0.3.32';

const escape = (value) => foundry.utils.escapeHTML(String(value));
const byName = (a, b) => a.name.localeCompare(b.name);

// One dialog for every choice the action needs. Skips the dialog when nothing is open.
async function choose(action, fields) {
  const open = fields.filter((field) => field.choices.length > 1);
  const picked = Object.fromEntries(fields.map((field) => [field.name, field.choices[0]?.value]));
  if (!open.length) return picked;
  const content = open
    .map(
      (field) =>
        `<label>${escape(field.label)}<select name="${field.name}">${field.choices.map((c) => `<option value="${escape(c.value)}">${escape(c.label)}</option>`).join('')}</select></label>`,
    )
    .join('');
  const values = await foundry.applications.api.DialogV2.prompt({
    classes: ['eoc'],
    window: { title: action.label },
    content,
    rejectClose: false,
    ok: {
      label: 'Continue',
      callback: (event, button) =>
        Object.fromEntries(open.map((field) => [field.name, button.form.elements[field.name].value])),
    },
  });
  return values ? { ...picked, ...values } : null;
}

export async function useCombatAction(actor, id) {
  const action = combatAction(id);
  if (!action || !actor?.isOwner) return;
  const stand = { actor, minimize: async () => {}, maximize: async () => {} };
  try {
    if (action.technique) {
      const items = actor.items
        .filter((item) => item.type === 'technique' && item.system.configured !== false)
        .sort(byName);
      if (!items.length) throw Error('This character has no Techniques to use.');
      const pick = await choose(action, [
        { name: 'itemId', label: 'Technique', choices: items.map((i) => ({ value: i.id, label: i.name })) },
      ]);
      if (!pick) return;
      return await EocActorSheet.useTechnique.call(stand, null, { dataset: { id: pick.itemId } });
    }

    const weapons = action.weapon
      ? actor.items
          .filter((item) => weaponFits(item, action.weapon))
          .sort((a, b) => Number(b.system.equipped) - Number(a.system.equipped) || byName(a, b))
      : [];
    if (action.weapon && !weapons.length)
      throw Error(`${action.label} needs a ${action.weapon === 'any' ? '' : `${action.weapon} `}weapon.`);
    const skillKeys = action.skills === 'all' ? SKILLS.map((s) => s.key) : (action.skills ?? []);
    const pick = await choose(action, [
      {
        name: 'option',
        label: 'Choice',
        choices: (action.options ?? []).map((o, i) => ({
          value: String(i),
          label: o.cost === undefined || /AP$/.test(o.label) ? o.label : `${o.label} (${o.cost} AP)`,
        })),
      },
      { name: 'itemId', label: 'Weapon', choices: weapons.map((i) => ({ value: i.id, label: i.name })) },
      {
        name: 'skill',
        label: 'Skill',
        choices: skillKeys.map((key) => ({
          value: key,
          label: `${SKILLS.find((s) => s.key === key).label} (${skillChance(actor.system, key).chance}%)`,
        })),
      },
    ]);
    if (!pick) return;

    const option = action.options?.[Number(pick.option)] ?? null;
    const item = weapons.find((weapon) => weapon.id === pick.itemId) ?? null;
    const cost = option?.cost ?? actionCost(action, actor.system) ?? 0;
    const skill = option?.noTest
      ? null
      : (item?.system.skill ?? option?.skill ?? (action.defense && actor.system[action.defense]) ?? pick.skill);
    let spent = usesCombatAP(actor) ? cost : 0;
    const title = `${action.label}${option && !option.dice ? `: ${option.label}` : ''}`;
    const card = { title: item ? `${title} (${item.name})` : title, rules: action.rules, cost: spent };

    if (skill) {
      const label = action.defense ? action.label : '';
      if (skillChance(actor.system, skill).incapacitated)
        throw Error('This character cannot make Skill Tests while incapacitated or slain.');
      const config = await promptTest(actor, skill, {
        item,
        label,
        modifier: action.modifier ?? 0,
        title,
        // Dodge and Parry keep their cost editable: some Talents and Techniques change it.
        apCost: action.defense && usesCombatAP(actor) ? cost : null,
        okLabel: `${action.label}${spent && !action.defense ? ` (${spent} AP)` : ''}`,
      });
      if (!config) return;
      if (config.apCost !== undefined) {
        if (!Number.isInteger(config.apCost) || config.apCost < 0 || config.apCost > 3)
          throw Error('AP cost must be a whole number from 0 to 3.');
        spent = config.apCost;
        card.cost = spent;
      }
      if (item && techniqueArea(item)) {
        const placed = await EocActorSheet.targetItem.call(stand, null, { dataset: { id: item.id } });
        if (!placed) return;
      }
      const targets = Array.from(game.user?.targets ?? []);
      const message = await spendActionPoints(actor, spent, () =>
        EocActorSheet.performTest.call(stand, skill, config, item, label, null, 0, card),
      );
      if (item) await animateItemUse(actor, item, message, { targets });
      return message;
    }

    return await spendActionPoints(actor, spent, async () => {
      const badges = [{ label: spent ? `${spent} AP spent` : `${cost} AP`, kind: 'cost' }];
      if (option?.dice) {
        const roll = await new Roll(`${option.dice}d6`).evaluate();
        const sixes = roll.dice[0].results.filter((die) => die.result === 6).length;
        badges.push({
          label: sixes ? 'Rolled a 6: the Jutsu costs double Chakra' : 'No 6: normal Chakra cost',
          kind: 'modifier',
        });
        return postRollCard(roll, actor, {
          kind: 'action',
          title: card.title,
          subtitle: option.label,
          total: roll.total,
          formula: roll.formula,
          outcomeClass: '',
          badges,
          details: [],
          rules: action.rules,
          rulesLabel: 'Action Rules',
        });
      }
      const paces = actionPaces(action, secondary(actor.system, actor.items.contents).movement);
      if (paces) badges.push({ label: `Up to ${paces} Pace${paces === 1 ? '' : 's'}`, kind: 'modifier' });
      const content = await foundry.applications.handlebars.renderTemplate(
        `systems/${SYSTEM_ID}/templates/combat-action.hbs`,
        { title: card.title, subtitle: 'Action in Combat', badges, rules: action.rules },
      );
      return ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content,
        flags: { [SYSTEM_ID]: { card: { version: 1, kind: 'action' } } },
      });
    });
  } catch (error) {
    ui.notifications.warn(error.message);
  }
}
