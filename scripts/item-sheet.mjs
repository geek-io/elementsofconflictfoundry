/** Item sheets: every type of Item, on pages that start with what the Item does. */
import { inkDialog } from './dialogs.mjs?v=0.4.0';
import { ATTRIBUTES, SYSTEM_ID, SKILLS, PHYSICAL_TYPES, JUTSU_TYPES } from './config.mjs?v=0.4.0';
import { BASIC_NATURES, primaryNature } from './creation-tables.mjs?v=0.4.0';
import { natureView } from './sheet-view.mjs?v=0.4.0';
import { firstPage, itemFacts, itemKind, itemPages, skillRule } from './item-view.mjs?v=0.4.0';
import { pressWatcher } from './window-tools.mjs?v=0.4.0';
import {
  CONDITIONAL_ITEM_TYPES,
  conditionalTargets,
  editConditionalBonus,
} from './conditional-bonuses.mjs?v=0.4.0';
import { professionProgress } from './rules.mjs?v=0.4.0';
import { effectRows, createEffect, editEffect, toggleEffect, deleteEffect } from './effects.mjs?v=0.4.0';
import { triggerTrait } from './traits.mjs?v=0.4.0';
import { changeHeritageList, updateHeritageList } from './heritage.mjs?v=0.4.0';
import { changeEquipment } from './profession-equipment.mjs?v=0.4.0';
import { usesCombatAP } from './action-flow.mjs?v=0.4.0';
import { qualityTags } from './qualities.mjs?v=0.4.0';
import { plainRules } from './tooltips.mjs?v=0.4.0';
import {
  TECHNIQUE_TYPES,
  TECHNIQUE_RANKS,
  TECHNIQUE_DURATIONS,
  TECHNIQUE_ACTIONS,
  TECHNIQUE_RANGES,
  TECHNIQUE_TEMPLATES,
  TECHNIQUE_OUTCOMES,
} from './techniques.mjs?v=0.4.0';

const { HandlebarsApplicationMixin } = foundry.applications.api;
const TEMPLATES = `systems/${SYSTEM_ID}/templates`;
const PAGES = ['description', 'advances', 'equipment', 'gifts', 'details', 'effects'];
const HERITAGE_TIERS = { 1: 'Genin', 2: 'Chunin', 3: 'Jonin' };
const escape = (value) => foundry.utils.escapeHTML(String(value));
const same = (list) => Object.fromEntries(list.map((entry) => [entry, entry]));
/** Run a change and show the reason if it is refused. */
const tried = async (task) => {
  try {
    return await task();
  } catch (error) {
    ui.notifications.warn(error.message);
  }
};

export class EocItemSheet extends HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ['eoc-ink', 'eoc-item'],
    tag: 'form',
    position: { width: 700, height: 640 },
    window: { resizable: true },
    form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      addConditional: EocItemSheet.addConditional,
      removeConditional: EocItemSheet.removeConditional,
      createEffect,
      editEffect,
      toggleEffect,
      deleteEffect,
      toggleTrait: EocItemSheet.toggleTrait,
      addHeritageRow: EocItemSheet.addHeritageRow,
      removeHeritageRow: EocItemSheet.removeHeritageRow,
      addEquipment: EocItemSheet.addEquipment,
      removeEquipment: EocItemSheet.removeEquipment,
    },
  };

  static TABS = {
    sheet: {
      tabs: PAGES.map((id) => ({ id, label: `EOC.ItemTabs.${id}` })),
      initial: 'description',
    },
  };

  static TAB_PICTURES = {
    description: 'open-book',
    advances: 'progression',
    equipment: 'knapsack',
    gifts: 'family-tree',
    details: 'settings-knobs',
    effects: 'aura',
  };

  static PARTS = {
    banner: { template: `${TEMPLATES}/item/banner.hbs` },
    rail: { template: `${TEMPLATES}/sheet/rail.hbs` },
    ...Object.fromEntries(
      PAGES.map((id) => [id, { template: `${TEMPLATES}/item/${id}.hbs`, scrollable: ['', '.raw'] }]),
    ),
  };

  /** Each type of Item has only the pages it needs. */
  _configureRenderParts(options) {
    const parts = super._configureRenderParts(options),
      pages = itemPages(this.item.type);
    for (const id of PAGES) if (!pages.includes(id)) delete parts[id];
    return parts;
  }

  _configureRenderOptions(options) {
    if (options.isFirstRender) this.tabGroups.sheet = firstPage(this.item, this.isEditable);
    super._configureRenderOptions(options);
    // Someone writing in the description keeps their text when anything else about the Item changes.
    if (!options.isFirstRender && this.element?.querySelector('prose-mirror[open]'))
      if (options.renderData?.system?.description === undefined)
        options.parts = options.parts.filter((id) => id !== 'description');
  }

  /** Never replace a button while it is being pressed, or its click would be lost. */
  async _preRender(context, options) {
    await super._preRender(context, options);
    await this.pressOver?.();
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.pressOver = pressWatcher(this.element);
  }

  /** People who may only look can still turn pages. */
  _toggleDisabled(disabled) {
    super._toggleDisabled(disabled);
    for (const button of this.element.querySelectorAll('[data-action="tab"]')) button.disabled = false;
  }

  async _prepareContext(options) {
    const base = await super._prepareContext(options),
      item = this.item,
      system = item.system,
      type = item.type,
      technique = JUTSU_TYPES.includes(type),
      physical = PHYSICAL_TYPES.includes(type),
      tabs = this._prepareTabs('sheet'),
      progress = professionProgress(system.advances),
      tier = item.parent?.system.tier ?? 1;
    const gift = (row, index) => ({
      name: row.name,
      tier: row.tier,
      description: row.description,
      index,
      tierLabel: `from ${HERITAGE_TIERS[row.tier]}`,
      unlocked: !item.parent || tier >= row.tier,
    });
    const heritageBenefits = [
      { list: 'boons', label: 'Boons', singular: 'Boon' },
      { list: 'banes', label: 'Banes', singular: 'Bane' },
    ].map((group) => ({ ...group, rows: Array.from(system[group.list] ?? [], gift) }));
    const length = item.name?.length ?? 0,
      typeLabel = game.i18n.localize(`TYPES.Item.${type}`),
      facts = itemFacts(item),
      nature = technique ? natureView(system.nature) : null;

    return {
      ...base,
      tabs,
      rail: itemPages(type).map((id) => ({
        ...tabs[id],
        id,
        picture: `systems/${SYSTEM_ID}/assets/icons/${EocItemSheet.TAB_PICTURES[id]}.svg`,
      })),
      rootId: this.id,
      item,
      system,
      editable: this.isEditable,
      owner: item.parent?.name ?? '',
      nameSize: length > 34 ? 'long' : length > 20 ? 'mid' : '',
      kind: itemKind(item, typeLabel),
      nature: nature?.known ? nature : null,
      facts,
      manyFacts: facts.length > 5,
      skillRule: skillRule(item),
      written: Boolean(plainRules(system.description) || skillRule(item)),
      qualities: technique
        ? []
        : qualityTags(system.qualities).map((tag) => ({
            label: tag.label,
            rule: tag.tooltip
              .split('\n')
              .slice(1)
              .filter((line) => !/^EoC /.test(line))
              .join(' '),
          })),
      gifts: type === 'heritage' ? heritageBenefits.filter((group) => group.rows.length) : [],
      outcomes: technique
        ? Object.entries(TECHNIQUE_OUTCOMES)
            .map(([key, label]) => ({ label, value: system[key] }))
            .filter((row) => row.value)
        : [],
      equipTip:
        type === 'weapon'
          ? 'Equipped weapons appear under Ready weapons on the character sheet.'
          : type === 'armor'
            ? 'Armor protects its wearer only while it is equipped.'
            : 'Effects on this item apply only while it is equipped.',
      weapon: type === 'weapon',
      armor: type === 'armor',
      trait: type === 'trait',
      skillRecord: type === 'skill',
      technique,
      physical,
      antagonist: type === 'trait' && system.audience === 'antagonist',
      misfortune: game.settings.get(SYSTEM_ID, 'misfortune'),

      hasConditionalBonuses: CONDITIONAL_ITEM_TYPES.includes(type),
      conditionalTargets: conditionalTargets(),
      effects: effectRows(item).map((effect) => ({ ...effect, on: effect.status !== 'Disabled' })),
      effectNote: physical
        ? 'These change the character who owns this item, while it is equipped.'
        : type === 'trait'
          ? 'These change the character who has this Trait, while it is active.'
          : type === 'heritage'
            ? 'These change the character while this Heritage is the one in use.'
            : 'These change the character who has this.',

      heritageModifierOptions: Object.fromEntries(
        Object.entries(ATTRIBUTES).map(([key, label]) => [key, `${label} Bonus`]),
      ),
      heritageTierOptions: HERITAGE_TIERS,
      heritageModifiers: Array.from(system.modifiers ?? [], (row, index) => ({
        attribute: row.attribute,
        value: row.value,
        index,
      })),
      heritageBenefits,

      progress,
      progressPercent: progress.completed * 5,
      advanceGroups: [
        { key: 'talents', label: '3 Talents', placeholder: 'Talent name', tip: 'Type a Talent, or drop one here.' },
        { key: 'skills', label: '10 Skill Ranks', placeholder: 'Skill name', tip: 'The Skill this advance raises.' },
        { key: 'bonuses', label: '7 Bonus Advances', placeholder: 'Bonus name', tip: 'The Bonus this advance raises.' },
      ].map((group) => ({
        ...group,
        slots: Object.entries(system.advances?.[group.key] ?? {}).map(([index, slot]) => ({ index, ...slot })),
      })),
      equipmentTypes: Object.fromEntries(
        PHYSICAL_TYPES.map((key) => [key, game.i18n.localize(`TYPES.Item.${key}`)]),
      ),
      professionEquipment: (system.equipment ?? []).map((row, index) => ({ ...row, index })),

      skills: SKILLS,
      attributes: Object.values(ATTRIBUTES),
      natureChoices: BASIC_NATURES,
      traitAudiences: { player: 'Players', antagonist: 'Antagonists' },
      traitActionTypes: same(['Combat', 'Non-Combat', 'Special']),
      weaponStyles: { '': 'Automatic', Melee: 'Melee', Ranged: 'Ranged' },
      jutsuRanks: same(TECHNIQUE_RANKS),
      techniqueTypes: same(TECHNIQUE_TYPES),
      techniqueDurations: same(TECHNIQUE_DURATIONS),
      techniqueActions: same(TECHNIQUE_ACTIONS),
      techniqueRanges: TECHNIQUE_RANGES,
      techniqueTemplates: TECHNIQUE_TEMPLATES,
      chakraCostModes: { current: 'Spend Chakra', pool: 'Reserve maximum Chakra' },
      cloneModes: { auto: 'Automatic', on: 'Yes', off: 'No' },
      techniqueOutcomes: Object.entries(TECHNIQUE_OUTCOMES).map(([key, label]) => ({
        key,
        label,
        value: system[key] ?? '',
      })),

      enriched: await foundry.applications.ux.TextEditor.implementation.enrichHTML(system.description, {
        secrets: item.isOwner,
        relativeTo: item,
      }),
      upstream: Object.keys(system.upstream ?? {}).length ? JSON.stringify(system.upstream, null, 2) : '',
    };
  }

  static addConditional() {
    return tried(() => editConditionalBonus(this.item, { add: true }));
  }
  static removeConditional(event, target) {
    return tried(() => editConditionalBonus(this.item, { id: target.dataset.id, remove: true }));
  }
  static toggleTrait() {
    return toggleTraitItem(this.item);
  }
  static addEquipment() {
    return tried(() =>
      changeEquipment(this.item, {
        add: { name: 'New equipment', type: 'gear', system: { quantity: 1, encumbrance: 0 } },
      }),
    );
  }
  static removeEquipment(event, target) {
    return changeEquipment(this.item, { remove: Number(target.dataset.index) });
  }
  static addHeritageRow(event, target) {
    return changeHeritageList(this.item, target.dataset.list);
  }
  static removeHeritageRow(event, target) {
    return changeHeritageList(this.item, target.dataset.list, Number(target.dataset.index));
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    // A Technique's sheet takes the colour of its Chakra Nature.
    this.element.dataset.sheetNature = JUTSU_TYPES.includes(this.item.type)
      ? primaryNature(this.item.system.nature)
      : '';
  }

  _attachPartListeners(partId, root, options) {
    super._attachPartListeners(partId, root, options);
    if (!this.isEditable) return;
    const quill = root.querySelector('prose-mirror > button.toggle');
    if (quill) {
      quill.dataset.tooltip = 'Write or change the description.';
      quill.ariaLabel = 'Edit the description';
    }
    // These fields live in lists, so they are saved one entry at a time and not with the form.
    const listen = (name, save) => {
      for (const control of root.querySelectorAll(`[${name}]`))
        control.addEventListener('change', (event) => {
          event.stopPropagation();
          if (!control.checkValidity()) return control.reportValidity();
          const number = control.type === 'number' || control.dataset.heritageField === 'tier',
            value = control.type === 'checkbox' ? control.checked : number ? Number(control.value) : control.value;
          return tried(() => save(control.dataset, value, control));
        });
    };
    const drop = (area, receive, refusal) => {
      area.addEventListener('dragover', (event) => event.preventDefault());
      area.addEventListener('drop', async (event) => {
        event.preventDefault();
        event.stopPropagation();
        try {
          const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
          await receive(await Item.implementation.fromDropData(data));
        } catch (error) {
          ui.notifications.warn(refusal ?? error.message);
        }
      });
    };

    if (partId === 'effects')
      listen('data-conditional-field', (data, value, control) =>
        editConditionalBonus(this.item, {
          id: control.closest('[data-conditional-id]').dataset.conditionalId,
          field: data.conditionalField,
          value,
        }),
      );
    if (partId === 'gifts')
      listen('data-heritage-field', (data, value) =>
        updateHeritageList(this.item, data.list, Number(data.index), data.heritageField, value),
      );
    if (partId === 'equipment') {
      listen('data-equipment-field', (data, value) =>
        changeEquipment(this.item, { index: Number(data.index), field: data.equipmentField, value }),
      );
      drop(root, (item) => changeEquipment(this.item, { add: item }));
    }
    if (partId === 'advances')
      for (const slot of root.querySelectorAll('[data-advance-group="talents"]'))
        drop(
          slot,
          async (item) => {
            if (item?.type !== 'talent') throw Error('Not a Talent');
            await this.item.update({
              [`system.advances.talents.${slot.dataset.index}.name`]: item.name,
              [`system.advances.talents.${slot.dataset.index}.uuid`]: item.uuid,
            });
          },
          'Only a Talent can go in a Talent advance.',
        );
  }
}

/** End an active Trait, or confirm its cost and activate it. */
export async function toggleTraitItem(item) {
  if (!item?.isOwner || item.type !== 'trait') return;

  if (item.system.audience === 'antagonist' && !game.user.isGM) return;

  if (item.system.active) {
    await item.update({ 'system.active': false });
    return;
  }

  const cost =
    item.system.audience === 'antagonist' && item.system.spendMisfortune ? item.system.misfortuneCost : 0;
  const ap =
    item.system.audience === 'antagonist' &&
    item.parent?.documentName === 'Actor' &&
    usesCombatAP(item.parent)
      ? (item.system.actionCost ?? 0)
      : 0;

  if (
    !(await inkDialog('confirm', {
      window: { title: item.name },
      content: `<p>Activate ${escape(item.name)}${cost || ap ? ` for ${[ap ? `${ap} AP` : '', cost ? `${cost} Misfortune Point(s)` : ''].filter(Boolean).join(' and ')}` : ''}?</p>`,
    }))
  )
    return;

  try {
    await triggerTrait(item);
  } catch (error) {
    ui.notifications.warn(error.message);
  }
}
