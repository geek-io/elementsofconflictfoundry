import { inkDialog } from './dialogs.mjs?v=0.4.0';
import { animateItemUse } from './animations.mjs?v=0.4.0';
import {
  itemTooltipHtml,
  skillTooltipHtml,
  attributeTooltipHtml,
  STAT_TOOLTIPS,
} from './item-tooltips.mjs?v=0.4.0';
import { useCombatAction } from './combat-actions.mjs?v=0.4.0';
import { TIERS } from './config.mjs?v=0.4.0';
import { primaryNature, BASIC_NATURES } from './creation-tables.mjs?v=0.4.0';
import { chakraRing, natureView, techniqueCost, markValue, partsForChange } from './sheet-view.mjs?v=0.4.0';
import { pressWatcher } from './window-tools.mjs?v=0.4.0';
import { readableFormula } from './item-view.mjs?v=0.4.0';
import { EocItemSheet, toggleTraitItem } from './item-sheet.mjs?v=0.4.0';
export { EocItemSheet };
import { openCharacterCreation } from './character-creation.mjs?v=0.4.0';
import { learnDroppedTechnique } from './technique-learning.mjs?v=0.4.0';
import {
  conditionalTargets,
  editConditionalBonus,
  conditionalDamageFormula,
} from './conditional-bonuses.mjs?v=0.4.0';
import { isCloneTechnique, chooseCloneLocation, requestClone } from './clones.mjs?v=0.4.0';
import { placeTechniqueArea, techniqueArea } from './area.mjs?v=0.4.0';
import {
  ATTRIBUTES,
  SYSTEM_ID,
  SKILLS,
  ITEM_TYPES,
  DAMAGE_STATES,
  PERIL_STATES,
  PHYSICAL_TYPES,
  JUTSU_TYPES,
  ITEM_ICONS,
} from './config.mjs?v=0.4.0';

import {
  bonuses,
  attributeValue,
  selectedHeritage,
  skillChance,
  testResult,
  professionProgress,
} from './rules.mjs?v=0.4.0';

import { bindSkillHighlights } from './sheet-ui.mjs?v=0.4.0';

import { EocLibrary } from './library.mjs?v=0.4.0';

import { effectRows, createEffect, editEffect, toggleEffect, deleteEffect } from './effects.mjs?v=0.4.0';

import {
  spendTechnique,
  releaseTechnique,
} from './techniques.mjs?v=0.4.0';

import { qualityTags } from './qualities.mjs?v=0.4.0';

import { postRollCard, testCardContext, totalCardContext } from './chat.mjs?v=0.4.0';

import { openPools } from './pool-window.mjs?v=0.4.0';

import { abilityTooltipHtml, techniqueRules } from './tooltips.mjs?v=0.4.0';
import { promptTest } from './roll-dialog.mjs?v=0.4.0';
import { creationTypes, weaponAttack, damageFormulaFor } from './action-flow.mjs?v=0.4.0';
import { cycleNpcAttribute, assignNpcAttribute, abilityTypes } from './npc.mjs?v=0.4.0';
import { techniqueOutcome } from './techniques.mjs?v=0.4.0';
import { grantProfessionEquipment } from './profession-equipment.mjs?v=0.4.0';
import { actorTestChance } from './npc-tests.mjs?v=0.4.0';
import { rollActorInitiative } from './initiative.mjs?v=0.4.0';

const { HandlebarsApplicationMixin } = foundry.applications.api;

const escape = (value) => foundry.utils.escapeHTML(String(value));
const SHEET = `systems/${SYSTEM_ID}/templates/sheet`;
const ICONS = `systems/${SYSTEM_ID}/assets/icons`;
/** The attributes in each of the three columns of Skills. */
const COLUMNS = [
  ['combat', 'brawn', 'agility'],
  ['perception', 'intelligence'],
  ['willpower', 'fellowship'],
];
const SECONDARY = {
  initiative: 'Initiative',
  movement: 'Movement',
  damage: 'Damage Threshold',
  peril: 'Peril Threshold',
  encumbrance: 'Encumbrance limit',
  techniqueLimit: 'Technique limit',
};
const FAVORITE_TYPES = [...PHYSICAL_TYPES, ...JUTSU_TYPES, 'talent', 'trait'];

export class EocActorSheet extends HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ['eoc-ink', 'eoc-actor'],
    tag: 'form',
    position: { width: 980, height: 830 },
    window: { resizable: true },

    form: { submitOnChange: true, closeOnSubmit: false },
    actions: {
      pools: openPools,
      assignAttribute: EocActorSheet.assignAttribute,
      rollSkill: EocActorSheet.rollSkill,
      editItem: EocActorSheet.editItem,
      deleteItem: EocActorSheet.deleteItem,

      characterCreation: EocActorSheet.characterCreation,
      addConditional: EocActorSheet.addConditional,
      removeConditional: EocActorSheet.removeConditional,
      targetItem: EocActorSheet.targetItem,
      equipItem: EocActorSheet.equipItem,
      createItem: EocActorSheet.createItem,
      library: EocActorSheet.library,
      libraryJutsu: EocActorSheet.libraryJutsu,
      activateHeritage: EocActorSheet.activateHeritage,
      rollDamage: EocActorSheet.rollDamage,
      setState: EocActorSheet.setState,
      useTechnique: EocActorSheet.useTechnique,
      endTechnique: EocActorSheet.endTechnique,
      newRound: EocActorSheet.newRound,
      setActions: EocActorSheet.setActions,
      setRank: EocActorSheet.setRank,
      toggleFavorite: EocActorSheet.toggleFavorite,
      rollInitiative: EocActorSheet.rollInitiative,
      applyIdentity: EocActorSheet.applyIdentity,
      toggleTrait: EocActorSheet.toggleTrait,
      createEffect,
      editEffect,
      toggleEffect,
      deleteEffect,
    },
  };

  static TABS = {
    sheet: {
      tabs: [
        { id: 'skills', label: 'EOC.Tabs.skills' },
        { id: 'jutsu', label: 'EOC.Tabs.jutsu' },
        { id: 'inventory', label: 'EOC.Tabs.inventory' },
        { id: 'identity', label: 'EOC.Tabs.identity' },
        { id: 'effects', label: 'EOC.Tabs.effects' },
        { id: 'notes', label: 'EOC.Tabs.notes' },
      ],
      initial: 'skills',
    },
  };

  static TAB_PICTURES = {
    skills: 'crossed-swords',
    jutsu: 'scroll-unfurled',
    inventory: 'knapsack',
    identity: 'ninja-mask',
    effects: 'aura',
    notes: 'quill-ink',
  };

  static PARTS = {
    spine: { template: `${SHEET}/spine.hbs`, scrollable: [''] },
    rail: { template: `${SHEET}/rail.hbs` },
    ...Object.fromEntries(
      ['skills', 'jutsu', 'inventory', 'identity', 'effects', 'notes'].map((id) => [
        id,
        {
          template: `${SHEET}/${id}.hbs`,
          templates: [`${SHEET}/star.hbs`, `${SHEET}/item-row.hbs`],
          scrollable: [''],
        },
      ]),
    ),
  };

  /** Draw only what a change can alter: ticking a box on the left must not rebuild every list. */
  _configureRenderOptions(options) {
    if (!options.isFirstRender && !options.parts && options.renderContext === 'updateActor') {
      const parts = partsForChange(options.renderData);
      if (parts) options.parts = parts;
    }
    super._configureRenderOptions(options);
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

  /** People who may only look can still turn pages and open what is listed. */
  _toggleDisabled(disabled) {
    super._toggleDisabled(disabled);
    for (const button of this.element.querySelectorAll('[data-action="tab"], [data-action="editItem"]'))
      button.disabled = false;
  }

  async _prepareContext(options) {
    const b = bonuses(this.actor.system);

    const stats = this.actor.system.secondary;

    const groups = ITEM_TYPES.map((type) => ({
      type,
      label: game.i18n.localize(`TYPES.Item.${type}`),
      items: this.actor.items
        .filter((i) => i.type === type)
        .map((i) => ({
          id: i.id,
          name: i.name,
          img: i.img,
          system: i.system,
          tooltip: itemTooltipHtml(i),
          hasArea: Boolean(techniqueArea(i)),
          qualities: qualityTags(i.system.qualities),
          physical: PHYSICAL_TYPES.includes(i.type),
          trait: i.type === 'trait',
          profession: i.type === 'profession',
          progress: i.type === 'profession' ? professionProgress(i.system.advances) : null,
          weapon: i.type === 'weapon',
          technique: JUTSU_TYPES.includes(i.type),
          identity: ['profession', 'ancestry'].includes(i.type),
        })),
    })).filter((g) => g.items.length);

    const heritage = selectedHeritage(this.actor.items.contents);

    const decorate = (item) => ({
      id: item.id,
      name: item.name,
      img: item.img,
      system: item.system,
      tooltip: itemTooltipHtml(item),
      hasArea: Boolean(techniqueArea(item)),
      reserved: this.actor.system.chakraReservations?.[item.id] ?? 0,
      draft: JUTSU_TYPES.includes(item.type) && item.system.configured === false,
      hasDamage: Boolean(item.system.damageFormula),
    });

    const base = await super._prepareContext(options),
      system = this.actor.system,
      isNpc = this.actor.type === 'npc',
      sheetTabs = base.tabs ?? {};
    /** One Item as a row on any page: what it is, what it costs and which buttons it gets. */
    const row = (item) => {
      const s = item.system,
        technique = JUTSU_TYPES.includes(item.type),
        weapon = item.type === 'weapon',
        physical = PHYSICAL_TYPES.includes(item.type),
        profession = item.type === 'profession',
        progress = profession ? professionProgress(s.advances) : null,
        draft = technique && s.configured === false,
        reserved = system.chakraReservations?.[item.id] ?? 0,
        rolled = weapon || (technique && !['Passive', 'Internalized'].includes(s.duration)),
        skill = s.skill || (technique ? 'ninjutsu' : 'bukijutsu');
      const qualityNames = qualityTags(s.qualities)
        .map((tag) => tag.label)
        .join(', ');
      return {
        id: item.id,
        name: item.name,
        type: item.type,
        typeLabel: game.i18n.localize(`TYPES.Item.${item.type}`),
        tooltip: itemTooltipHtml(item),
        canFavorite: FAVORITE_TYPES.includes(item.type),
        favorite: Boolean(item.flags?.[SYSTEM_ID]?.favorite),
        skill,
        chance: rolled ? actorTestChance(this.actor, skill, 0, 0, { item }).chance : '',
        technique,
        weapon,
        physical,
        draft,
        reserved,
        blocked: draft || Boolean(reserved),
        nature: technique ? s.nature || 'Neutral' : '',
        rank: s.jutsuRank ?? '',
        cost: technique ? techniqueCost(s) : '',
        equipped: physical && Boolean(s.equipped),
        qualities: technique ? [] : qualityTags(s.qualities),
        hasArea: Boolean(techniqueArea(item)),
        hasDamage: Boolean(damageFormulaFor(item)),
        formula: readableFormula(damageFormulaFor(item)),
        brief: weapon ? qualityNames || s.range || 'Weapon' : game.i18n.localize(`TYPES.Item.${item.type}`),
        trait: item.type === 'trait',
        active: Boolean(s.active),
        heritage: item.type === 'heritage',
        selectedHeritage: heritage?.id === item.id,
        identity: ['profession', 'ancestry'].includes(item.type),
        detail: technique
          ? [s.nature || 'Neutral', `Rank ${s.jutsuRank || '?'}`, s.rangeText || s.range, draft && 'draft']
              .filter(Boolean)
              .join(', ')
          : physical
            ? [
                weapon && (s.damageFormula ? readableFormula(s.damageFormula) : ''),
                weapon && s.range,
                `${s.quantity ?? 1} carried`,
                `Encumbrance ${s.encumbrance ?? 0}`,
              ]
                .filter(Boolean)
                .join(', ')
            : profession
              ? `${progress.completed} of 20 advances${progress.complete ? ', complete' : ''}`
              : item.type === 'trait' && s.audience === 'antagonist'
                ? [s.actionType, `${s.actionCost ?? 0} AP`, s.spendMisfortune && `${s.misfortuneCost} Misfortune`]
                    .filter(Boolean)
                    .join(', ')
                : '',
      };
    };
    const rowsBy = (types) =>
      types
        .map((type) => ({
          label: game.i18n.localize(`TYPES.Item.${type}`),
          items: this.actor.items.filter((item) => item.type === type).map(row),
        }))
        .filter((group) => group.items.length);
    const techniques = this.actor.items.filter((item) => JUTSU_TYPES.includes(item.type)),
      techniqueTypes = [...new Set(techniques.map((item) => item.system.jutsuType || 'Technique'))].sort();
    const weaponItems = this.actor.items.filter((item) => item.type === 'weapon');
    const attributeRows = Object.entries(ATTRIBUTES).map(([key, label]) => {
      const value = this.actor._source.system.attributes?.[key] ?? system.attributes[key],
        effective = attributeValue(system, key);
      return {
        key,
        label,
        value,
        effective,
        differs: value !== effective,
        bonus: b[key],
        tooltip: attributeTooltipHtml(key, { value: effective, bonus: b[key] }),
        ability: this.actor.items.get(system.npcAbilities?.[key])?.name,
        skills: SKILLS.filter((s) => s.attribute === key).map((s) => {
          const chance = skillChance(system, s.key),
            rank = this.actor._source.system.skills?.[s.key] ?? system.skills[s.key];
          return {
            ...s,
            rank,
            chance: chance.chance,
            tooltip: skillTooltipHtml(s, chance),
            pips: [1, 2, 3].map((n) => ({
              value: n,
              on: n <= rank,
              tooltip:
                n === rank
                  ? `Take this Rank away again.`
                  : `Set ${s.label} to ${n} Rank${n === 1 ? '' : 's'}. Each Rank adds 10%.`,
            })),
          };
        }),
      };
    });
    const stepped = (states, current, threshold, word) =>
      states.map((label, value) => ({
        label,
        value,
        selected: value === current,
        past: value < current,
        tooltip:
          value === 0
            ? `Back to ${label}.`
            : value === current
              ? `Where this character is now.`
              : `Set ${word} to ${label}.`,
      }));
    const tier = TIERS.find((t) => t.value === system.tier)?.label ?? '',
      size = [system.npcSize, system.npcThreatRating && `Threat ${system.npcThreatRating}`],
      fate = isNpc ? 'misfortune' : 'fortune';

    return {
      ...base,
      rail: Object.entries(EocActorSheet.TAB_PICTURES).map(([id, picture]) => ({
        ...sheetTabs[id],
        id,
        picture: `${ICONS}/${picture}.svg`,
      })),
      ring: chakraRing(system.chakra?.value, system.chakra?.max),
      nature: natureView(system.chakraNature),
      showNature: !isNpc || natureView(system.chakraNature).known,
      natureChoices: BASIC_NATURES,
      nameSize: (this.actor.name?.length ?? 0) > 22 ? 'long' : (this.actor.name?.length ?? 0) > 14 ? 'mid' : '',
      who: (isNpc ? [system.profession, ...size] : [system.profession, tier]).filter(Boolean).join(', '),
      from: system.village,
      actionMarks: [1, 2, 3].map((value) => ({ value, on: value <= system.actions })),
      tracks: [
        {
          key: 'damage',
          field: 'damageState',
          label: 'Damage',
          tip: STAT_TOOLTIPS.damageTrack,
          thresholdTip: STAT_TOOLTIPS.damageThreshold,
          thresholds: [0, 6, 12, 18].map((n) => stats.damage + n),
          states: stepped(DAMAGE_STATES, system.damageState, stats.damage, 'Damage'),
        },
        {
          key: 'peril',
          field: 'perilState',
          label: 'Peril',
          tip: STAT_TOOLTIPS.perilTrack,
          thresholdTip: STAT_TOOLTIPS.perilThreshold,
          thresholds: [0, 6, 12, 18].map((n) => stats.peril + n),
          states: stepped(PERIL_STATES, system.perilState, stats.peril, 'Peril'),
        },
      ],
      pool: {
        label: isNpc ? 'Misfortune' : 'Fortune',
        value: game.settings.get(SYSTEM_ID, fate),
        tooltip: isNpc
          ? "The GM's shared coins, spent on Antagonist Traits and rerolls. Click to open the coin bowls."
          : 'Coins the whole table shares. Spend one to reroll. Click to open the coin bowls.',
      },
      columns: COLUMNS.map((keys) => keys.map((key) => attributeRows.find((a) => a.key === key))),
      readyWeapons: weaponItems.filter((item) => isNpc || item.system.equipped).map(row),
      favorites: this.actor.items
        .filter((item) => item.flags?.[SYSTEM_ID]?.favorite && FAVORITE_TYPES.includes(item.type))
        .map(row),
      npcTraitRows: isNpc ? this.actor.items.filter((item) => item.type === 'trait').map(row) : [],
      techniqueCount: techniques.length,
      techniqueGroups: techniqueTypes.map((type) => ({
        label: type,
        items: techniques.filter((item) => (item.system.jutsuType || 'Technique') === type).map(row),
      })),
      gearGroups: rowsBy(PHYSICAL_TYPES),
      overloaded: stats.carried > stats.encumbrance,
      recordGroups: rowsBy(
        ITEM_TYPES.filter(
          (type) => !PHYSICAL_TYPES.includes(type) && !JUTSU_TYPES.includes(type) && type !== 'skill',
        ),
      ),
      secondaryAdjustments: Object.entries(SECONDARY).map(([key, label]) => ({
        key,
        label,
        value: this.actor._source.system.secondaryAdjustments?.[key] ?? 0,
      })),
      conditionalBonuses: this.actor.system.conditionalBonuses ?? [],
      conditionalTargets: conditionalTargets(),
      rootId: this.id,
      npc: this.actor.type === 'npc',
      weapons: groups.find((group) => group.type === 'weapon')?.items ?? [],
      actor: this.actor,
      system: this.actor.system,
      stats,
      groups: groups.filter((group) => PHYSICAL_TYPES.includes(group.type)),
      identityGroups: groups
        .filter(
          (group) =>
            !PHYSICAL_TYPES.includes(group.type) &&
            !JUTSU_TYPES.includes(group.type) &&
            group.type !== 'skill',
        )
        .map((group) => ({
          ...group,
          items: group.items.map((item) => ({
            ...item,
            heritage: item.type === 'heritage' || group.type === 'heritage',
            selectedHeritage: heritage?.id === item.id,
          })),
        })),

      jutsuGroups: JUTSU_TYPES.map((type) => ({
        type,
        label: game.i18n.localize(`TYPES.Item.${type}`),
        items: this.actor.items.filter((item) => item.type === type).map(decorate),
      })).filter((group) => group.items.length),
      skillRecords: this.actor.items.filter((item) => item.type === 'skill').map(decorate),
      npcTraits:
        this.actor.type === 'npc'
          ? this.actor.items.filter((item) => item.type === 'trait').map(decorate)
          : [],

      dodge: {
        key: this.actor.system.dodgeSkill,
        ...actorTestChance(this.actor, this.actor.system.dodgeSkill, 0, 0, { label: 'Dodge' }),
      },
      parry: {
        key: this.actor.system.parrySkill,
        ...actorTestChance(this.actor, this.actor.system.parrySkill, 0, 0, { label: 'Parry' }),
      },
      effects: effectRows(this.actor).map((effect) => ({ ...effect, on: effect.status === 'Active' })),
      misfortune: game.settings.get(SYSTEM_ID, 'misfortune'),

      attributes: Object.entries(ATTRIBUTES).map(([key, label]) => ({
        key,
        label,
        value: this.actor._source.system.attributes?.[key] ?? this.actor.system.attributes[key],
        effective: attributeValue(this.actor.system, key),
        adjustment: this.actor._source.system.bonusAdjustments?.[key] ?? 0,
        bonus: b[key],
        tooltip: attributeTooltipHtml(key, { value: attributeValue(this.actor.system, key), bonus: b[key] }),
        ability: this.actor.items.get(this.actor.system.npcAbilities?.[key])?.name,
        abilityId: this.actor.system.npcAbilities?.[key],
      })),

      skills: SKILLS.map((s) => {
        const chance = skillChance(this.actor.system, s.key);
        return {
          ...s,
          attributeLabel: ATTRIBUTES[s.attribute],
          rank: this.actor.system.skills[s.key],
          ...chance,
          tooltip: skillTooltipHtml(s, chance),
        };
      }),
      tiers: TIERS.map((tier) => ({ ...tier, selected: tier.value === this.actor.system.tier })),
      tips: STAT_TOOLTIPS,

      damageStates: DAMAGE_STATES.map((label, value) => ({
        label,
        value,
        selected: value === this.actor.system.damageState,
      })),

      perilStates: PERIL_STATES.map((label, value) => ({
        label,
        value,
        selected: value === this.actor.system.perilState,
      })),

      thresholds: [0, 6, 12, 18].map((offset) => ({
        damage: stats.damage + offset,
        peril: stats.peril + offset,
      })),

      damageLabel: DAMAGE_STATES[this.actor.system.damageState],
      perilLabel: PERIL_STATES[this.actor.system.perilState],
      itemTypes: ITEM_TYPES,
    };
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    // The sheet gets bloodier as the Damage track worsens (styles/system.css).
    const bloodied = game.settings.get(SYSTEM_ID, 'bloodiedSheets');
    this.element.dataset.damageState = bloodied ? String(this.actor.system.damageState ?? 0) : '0';
    // The sheet loses colour as the Peril track worsens (styles/system.css).
    const drained = game.settings.get(SYSTEM_ID, 'perilFade');
    this.element.dataset.perilState = drained ? String(this.actor.system.perilState ?? 0) : '0';
    // The sheet's colours lean toward the character's Chakra Nature.
    this.element.dataset.sheetNature = primaryNature(this.actor.system.chakraNature);
    this.element.classList.toggle('eoc-bleeding', bloodied && Boolean(this.actor.system.bleeding));
  }

  _attachPartListeners(partId, root, options) {
    super._attachPartListeners(partId, root, options);
    if (partId !== 'skills') return;
    bindSkillHighlights(root);
    for (const el of root.querySelectorAll('[data-conditional-field]'))
      el.addEventListener('change', async () => {
        try {
          await editConditionalBonus(this.actor, {
            id: el.closest('[data-conditional-id]').dataset.conditionalId,
            field: el.dataset.conditionalField,
            value: el.type === 'checkbox' ? el.checked : el.value,
          });
        } catch (error) {
          ui.notifications.warn(error.message);
        }
      });

    if (this.actor.type === 'npc' && this.actor.isOwner)
      for (const el of root.querySelectorAll('.eoc-attribute[data-attribute] h3'))
        el.addEventListener('contextmenu', async (event) => {
          event.preventDefault();
          const key = el.closest('[data-attribute]').dataset.attribute;
          await cycleNpcAttribute(this.actor, key, event.shiftKey);
        });
  }

  static characterCreation() {
    return openCharacterCreation(this.actor);
  }
  static async addConditional() {
    try {
      await editConditionalBonus(this.actor, { add: true });
    } catch (e) {
      ui.notifications.warn(e.message);
    }
  }
  static async removeConditional(event, target) {
    try {
      await editConditionalBonus(this.actor, { id: target.dataset.id, remove: true });
    } catch (e) {
      ui.notifications.warn(e.message);
    }
  }
  static async assignAttribute(event, target) {
    const key = target.dataset.attribute;

    if (this.actor.type !== 'npc' || !this.actor.isOwner || !Object.hasOwn(ATTRIBUTES, key)) return;

    const current = this.actor._source.system.attributes[key],
      presets = this.actor.system.npcElite ? [50, 55] : [40, 45, 50, 35];

    const items = this.actor.items.filter((item) => abilityTypes.includes(item.type));

    const selected = this.actor.system.npcAbilities?.[key];

    const result = await inkDialog('prompt', {
      window: { title: `${ATTRIBUTES[key]} of this NPC` },
      content: `<p>Link an ability this NPC has and set the attribute.</p><label>Attribute<input name="value" type="number" min="0" max="100" value="${current}"></label><label>Preset<select name="preset"><option value="">Keep entered value</option>${presets.map((value) => `<option value="${value}">${value}%</option>`).join('')}</select></label><label>Ability<select name="ability"><option value="">None</option>${items.map((item) => `<option value="${escape(item.id)}" ${item.id === selected ? 'selected' : ''}>${escape(item.name)}</option>`).join('')}</select></label>`,
      ok: {
        label: 'Assign',
        callback: (event, button) => ({
          value: Number(button.form.elements.preset.value || button.form.elements.value.value),
          itemId: button.form.elements.ability.value,
        }),
      },
    });

    if (!result) return;

    try {
      await assignNpcAttribute(this.actor, key, result.value, result.itemId);
    } catch (error) {
      ui.notifications.warn(error.message);
    }
  }

  static library() {
    new EocLibrary(this.actor).render(true);
  }

  static libraryJutsu() {
    new EocLibrary(this.actor, 'techniques').render(true);
  }

  static async activateHeritage(event, target) {
    if (!this.actor.isOwner) return;

    const item = this.actor.items.get(target.dataset.id);

    if (item?.type !== 'heritage') return;

    await this.actor.updateEmbeddedDocuments(
      'Item',
      this.actor.items
        .filter((item) => item.type === 'heritage')
        .map((candidate) => ({ _id: candidate.id, 'system.heritageEnabled': candidate.id === item.id })),
    );

    await this.actor.update({ 'system.heritage': item.name });
  }

  static async applyIdentity(event, target) {
    if (!this.actor.isOwner) return;

    const item = this.actor.items.get(target.dataset.id);

    if (!item || !['profession', 'ancestry', 'heritage'].includes(item.type)) return;

    if (item.type === 'heritage') return EocActorSheet.activateHeritage.call(this, event, target);

    await this.actor.update({
      [`system.${item.type === 'profession' ? 'profession' : 'heritage'}`]: item.name,
    });
  }

  async _onDropItem(event, item) {
    // Dropping a new Technique on a PC learns it and deducts its XP cost.
    if (
      this.actor.type === 'character' &&
      this.actor.isOwner &&
      item?.type === 'technique' &&
      item.parent !== this.actor
    ) {
      const learned = await learnDroppedTechnique(this.actor, item);
      if (learned !== 'free') return learned;
    }
    const created = await super._onDropItem(event, item);
    if (created?.type === 'profession') await grantProfessionEquipment(created);

    if (
      created &&
      this.actor.isOwner &&
      ['profession', 'heritage', 'ancestry'].includes(item.type) &&
      (created.type !== 'heritage' || created.system.heritageEnabled)
    )
      await this.actor.update({
        [`system.${item.type === 'profession' ? 'profession' : 'heritage'}`]: item.name,
      });

    return created;
  }

  static async toggleTrait(event, target) {
    const item = this.actor.items.get(target.dataset.id);

    await toggleTraitItem(item);
  }

  static async createItem(event, target) {
    if (!this.actor.isOwner) return;

    const allowed = creationTypes(target?.dataset.section ?? target?.closest?.('[data-tab]')?.dataset.tab);
    const type =
      target?.dataset.type ??
      (await inkDialog('prompt', {
        window: { title: 'Add an item' },
        content: `<label>Item type<select name="type">${allowed.map((t) => `<option value="${t}">${escape(game.i18n.localize(`TYPES.Item.${t}`))}</option>`).join('')}</select></label>`,
        ok: { label: 'Create', callback: (event, button) => button.form.elements.type.value },
      }));

    if (!type || !allowed.includes(type)) return;

    const [item] = await this.actor.createEmbeddedDocuments('Item', [
      { name: `New ${game.i18n.localize(`TYPES.Item.${type}`)}`, type, img: ITEM_ICONS[type] },
    ]);
    item.sheet.render(true);
  }

  static editItem(event, target) {
    this.actor.items.get(target.dataset.id)?.sheet.render(true);
  }

  static async deleteItem(event, target) {
    if (!this.actor.isOwner) return;

    const item = this.actor.items.get(target.dataset.id);

    if (
      item &&
      (await inkDialog('confirm', {
        window: { title: 'Remove item' },
        content: `<p>Remove ${escape(item.name)} from this character?</p>`,
      }))
    )
      await item.delete();
  }

  static async equipItem(event, target) {
    if (!this.actor.isOwner) return;

    const item = this.actor.items.get(target.dataset.id);
    if (item && PHYSICAL_TYPES.includes(item.type))
      await item.update({ 'system.equipped': !item.system.equipped });
  }

  static async setState(event, target) {
    if (!this.actor.isOwner || !['damageState', 'perilState'].includes(target.dataset.track)) return;

    await this.actor.update({ [`system.${target.dataset.track}`]: Number(target.dataset.value) });
  }

  static async newRound() {
    if (this.actor.isOwner) await this.actor.update({ 'system.actions': 3 });
  }

  static async setActions(event, target) {
    if (this.actor.isOwner)
      await this.actor.update({
        'system.actions': markValue(this.actor.system.actions, Number(target.dataset.value)),
      });
  }

  static async setRank(event, target) {
    const { skill, value } = target.dataset;
    if (!this.actor.isOwner || !SKILLS.some((s) => s.key === skill)) return;
    const current = this.actor._source.system.skills?.[skill] ?? 0;
    await this.actor.update({ [`system.skills.${skill}`]: markValue(current, Number(value)) });
  }

  /** Favorites are marked on the Item itself, so they go when it goes. */
  static async toggleFavorite(event, target) {
    const item = this.actor.items.get(target.dataset.id);
    if (!this.actor.isOwner || !FAVORITE_TYPES.includes(item?.type)) return;
    await item.update({ [`flags.${SYSTEM_ID}.favorite`]: !item.flags?.[SYSTEM_ID]?.favorite });
  }

  static async rollInitiative() {
    try {
      return await rollActorInitiative(this.actor);
    } catch (error) {
      ui.notifications.warn(error.message);
    }
  }

  static async rollSkill(event, target) {
    if (!this.actor.isOwner) return;

    const key = target.dataset.skill;

    // Dodge and Parry are Reactions with an AP cost.
    const defense = { Dodge: 'dodge', Parry: 'parry' }[target.dataset.testLabel];
    if (defense) return useCombatAction(this.actor, defense);

    const start = skillChance(this.actor.system, key);

    if (start.incapacitated) {
      ui.notifications.warn('This character cannot make Skill Tests while incapacitated or slain.');
      return;
    }

    const item = this.actor.items.get(target.dataset.id);
    const config = await promptTest(this.actor, key, {
      weapon: item?.type === 'weapon' ? item : null,
      item,
      label: target.dataset.testLabel,
    });
    if (!config) return;
    try {
      if (
        item?.type === 'weapon' &&
        techniqueArea(item) &&
        !(await EocActorSheet.targetItem.call(this, event, target))
      )
        return;
      const execute = (ap = 0) =>
        EocActorSheet.performTest.call(this, key, config, item, target.dataset.testLabel, null, ap);
      const targets = Array.from(game.user?.targets ?? []);
      const message =
        item?.type === 'weapon' ? await weaponAttack(this.actor, item, execute) : await execute();
      if (item?.type === 'weapon') await animateItemUse(this.actor, item, message, { targets });
      return message;
    } catch (error) {
      ui.notifications.warn(error.message);
    }
  }
  static async performTest(key, config, item = null, label = '', cost = null, attackAP = 0, action = null) {
    if (!Number.isFinite(config.modifier) || !Number.isFinite(config.difficulty))
      throw Error('Enter valid test modifiers.');
    const current = actorTestChance(this.actor, key, config.modifier, config.difficulty, { item, label });
    if (current.incapacitated) throw Error('This Actor cannot make tests while incapacitated or slain.');
    const mode = current.disadvantaged
      ? config.mode === 'advantage'
        ? 'normal'
        : 'disadvantage'
      : config.mode;
    const roll = await new Roll('1d100').evaluate(),
      result = testResult(roll.total, current.chance, mode);
    const context = testCardContext({
      current,
      result,
      mode,
      modifier: config.modifier,
      difficulty: config.difficulty,
      item,
    });
    if (['Dodge', 'Parry'].includes(label)) context.title = `${label} Test`;
    if (item?.type === 'weapon' && attackAP)
      context.badges.push({ label: `${attackAP} AP spent`, kind: 'cost' });
    if (cost) {
      context.badges.push({ label: `${cost.chakra} Chakra · ${cost.actions} AP spent`, kind: 'cost' });
      context.rules = techniqueRules(item);
    }
    if (action) {
      context.title = action.title;
      context.rules = action.rules;
      context.rulesLabel = 'Action Rules';
      if (action.cost) context.badges.push({ label: `${action.cost} AP spent`, kind: 'cost' });
    }
    if (JUTSU_TYPES.includes(item?.type)) context.techniqueOutcome = techniqueOutcome(item, result);
    return postRollCard(
      roll,
      this.actor,
      context,
      {
        test: {
          skill: key,
          chance: current.chance,
          mode,
          ...result,
          modifier: config.modifier,
          difficulty: config.difficulty,
          itemId: item?.id ?? '',
          title: context.title,
          snapshot: {
            rank: current.rank,
            effectiveRank: current.effectiveRank,
            base: current.base,
            chance: current.chance,
          },
        },
      },
      { messageMode: config.messageMode },
    );
  }

  static async targetItem(event, target) {
    const item = this.actor.items.get(target.dataset.id);
    if (!this.actor.isOwner || !item) return false;
    await this.minimize();
    try {
      return await placeTechniqueArea(this.actor, item);
    } catch (error) {
      ui.notifications.warn(error.message);
      return false;
    } finally {
      await this.maximize();
    }
  }
  static async rollDamage(event, target) {
    if (!this.actor.isOwner) return;

    const item = this.actor.items.get(target.dataset.id);

    if (!damageFormulaFor(item)) {
      ui.notifications.warn('Set a damage formula on the item first.');
      return;
    }

    try {
      const roll = await new Roll(conditionalDamageFormula(this.actor, damageFormulaFor(item)), {
        bonuses: bonuses(this.actor.system),
        system: this.actor.system,
      }).evaluate();

      await postRollCard(
        roll,
        this.actor,
        totalCardContext({ roll, title: item.name, kind: 'damage', item }),
      );
    } catch (error) {
      console.error(error);
      ui.notifications.error('This damage formula could not be rolled. Open the item to correct it.');
    }
  }

  static async useTechnique(event, target) {
    if (!this.actor.isOwner) return;
    const item = this.actor.items.get(target.dataset.id);
    if (!item || !JUTSU_TYPES.includes(item.type)) return;
    if (item.system.configured === false) {
      ui.notifications.warn("Configure this draft Technique's rules and costs before use.");
      return;
    }
    const passive = ['Passive', 'Internalized'].includes(item.system.duration);
    const config = await promptTest(this.actor, item.system.skill ?? 'ninjutsu', {
      technique: item,
      passive,
    });
    if (!config) return;
    try {
      if (techniqueArea(item)) {
        await this.minimize();
        let placed;
        try {
          placed = await placeTechniqueArea(this.actor, item);
        } finally {
          await this.maximize();
        }
        if (!placed) return;
      }
      let clonePosition;
      if (isCloneTechnique(item)) {
        await this.minimize();
        try {
          clonePosition = await chooseCloneLocation(this.actor);
        } finally {
          await this.maximize();
        }
        if (!clonePosition) return;
      }
      const animationTargets = Array.from(game.user?.targets ?? []);
      const message = await spendTechnique(
        this.actor,
        item,
        { chakra: config.chakra, actions: config.actions },
        async (cost) => {
          if (!passive)
            return EocActorSheet.performTest.call(
              this,
              item.system.skill ?? 'ninjutsu',
              config,
              item,
              '',
              cost,
            );
          const content = await foundry.applications.handlebars.renderTemplate(
            `systems/${SYSTEM_ID}/templates/technique-use.hbs`,
            { item, cost, rules: techniqueRules(item), reserved: item.system.chakraCostMode === 'pool' },
          );
          return ChatMessage.create(
            {
              speaker: ChatMessage.getSpeaker({ actor: this.actor }),
              content,
              flags: { [SYSTEM_ID]: { cloneItemId: item.id, card: { kind: 'technique-use' } } },
            },
            { messageMode: config.messageMode },
          );
        },
      );
      if (
        clonePosition &&
        message &&
        (!message.flags?.[SYSTEM_ID]?.test || message.flags[SYSTEM_ID].test.success)
      ) {
        try {
          await requestClone(message.id, clonePosition);
        } catch (error) {
          ui.notifications.warn(error.message);
        }
      }
      await animateItemUse(this.actor, item, message, { targets: animationTargets });
      return message;
    } catch (error) {
      ui.notifications.warn(error.message);
    }
  }

  static async endTechnique(event, target) {
    const item = this.actor.items.get(target.dataset.id);

    if (!item) return;

    try {
      if (await releaseTechnique(this.actor, item))
        ui.notifications.info(`Ended ${item.name}; maximum Chakra restored.`);
    } catch (error) {
      ui.notifications.warn(error.message);
    }
  }
}

// Compact combat layout adapted from Zweihander Creature/NPC sheets (MIT).

export class EocNpcSheet extends EocActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ['eoc-npc'],
  };
}
