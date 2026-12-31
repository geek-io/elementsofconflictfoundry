/** What the Charactermancer window shows, worked out without Foundry so it can be tested. */
import { ATTRIBUTES } from './config.mjs?v=0.4.0';
import { natureView } from './sheet-view.mjs?v=0.4.0';

/** The creation rules name the book's steps; the window has steps of its own. */
const BOOK_STEPS = {
  1: 'profession',
  2: 'attributes',
  6: 'heritage',
  7: 'appearance',
  8: 'nature',
  9: 'alignment',
  10: 'identity',
  11: 'equipment',
};
const signed = (value) => (value > 0 ? `+${value}` : `\u2212${Math.abs(value)}`);

/** "Step 6: choose a Heritage." becomes "Choose a Heritage." and the step that fixes it. */
export function todoView(text) {
  const [, book, rest] = String(text).match(/^Step (\d+): (.*)$/s) ?? [null, null, String(text)],
    step =
      BOOK_STEPS[book] ??
      (/Technique/.test(rest) ? 'techniques' : /XP|Skill/.test(rest) && !/unspent/.test(rest) ? 'advances' : '');
  return { step, text: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

/** "+1 Perception, Combat, Willpower" and "\u22121 Agility", on lines of their own. */
export function modifierLine(modifiers) {
  const groups = new Map();
  for (const { attribute, value } of modifiers ?? [])
    if (ATTRIBUTES[attribute] && value) groups.set(value, [...(groups.get(value) ?? []), ATTRIBUTES[attribute]]);
  return [...groups]
    .sort(([a], [b]) => b - a)
    .map(([value, names]) => `${signed(value)} ${names.join(', ')}`)
    .join('\n');
}

/** The Nature under the name: undecided and undiscovered are different things while you are still choosing. */
export function draftNature(nature) {
  const view = natureView(nature);
  return view.known || nature ? view : { ...view, label: 'Nature not chosen' };
}
