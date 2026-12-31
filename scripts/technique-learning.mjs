/**
 * Dropping a Technique onto a character sheet learns it: the XP cost (with
 * Chakra Nature and Heritage discounts) is deducted through the same service
 * and ledger the Creation & Advancement tool uses.
 */
import { inkDialog } from './dialogs.mjs?v=0.4.0';
import { buyAdvance, learningQuote } from './creation-service.mjs?v=0.4.0';

const esc = (value) => foundry.utils.escapeHTML(String(value ?? ''));

/**
 * @returns {Promise<Item|null|'free'>} the learned Item, null when cancelled,
 * or 'free' when the caller should add the Item without spending XP.
 */
export async function learnDroppedTechnique(actor, item) {
  const entry = {
    uuid: item.uuid,
    name: item.name,
    type: item.type,
    system: JSON.parse(JSON.stringify(item.system)),
    document: item,
  };
  const quote = learningQuote(actor, entry);
  // A GM can always grant a Technique. Owners can add freely only on sheets that do not track XP.
  const tracksXp = Boolean(actor.system.experience || actor.system.creationState?.initialized);
  const allowFree = game.user.isGM || !tracksXp;
  const price =
    quote.cost === null
      ? ''
      : quote.discounted
        ? `<s>${quote.base}</s> ${quote.cost} XP (half price for your Chakra Nature)`
        : `${quote.cost} XP`;
  const buttons = [];
  if (!quote.blocker)
    buttons.push({
      action: 'learn',
      label: `Learn (${quote.cost} XP)`,
      icon: 'ra ra-scroll-unfurled',
      default: true,
    });
  if (allowFree)
    buttons.push({ action: 'free', label: 'Add without spending XP', default: Boolean(quote.blocker) });
  buttons.push({ action: 'cancel', label: 'Cancel' });
  const choice = await inkDialog('wait', {
    window: { title: `Learn ${item.name}` },
    content: `<p><strong>${esc(item.name)}</strong>${price ? `, ${price}` : ''}</p>${
      quote.blocker ? `<p>${esc(quote.blocker)}</p>` : ''
    }`,
    buttons,
    rejectClose: false,
  });
  if (choice === 'free') return 'free';
  if (choice !== 'learn') return null;
  try {
    await buyAdvance(actor, { techniqueUuid: entry.uuid }, [entry]);
  } catch (error) {
    ui.notifications.warn(error.message);
    return null;
  }
  ui.notifications.info(`${actor.name} learned ${item.name} for ${quote.cost} XP.`);
  return actor.items.find((i) => i.type === 'technique' && i.name === item.name) ?? null;
}
