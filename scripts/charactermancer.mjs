/**
 * Charactermancer: guided character creation that lives in the Actors tab.
 *
 * - Nothing is saved while you work. "Save to Chat" stores the whole draft in
 *   a chat message; the author and any GM can reopen it from that card.
 * - The GM reviews the saved character, can send it back with a note, and
 *   exports it to the Actors tab when it is complete.
 */
import { SYSTEM_ID, ATTRIBUTES, SKILLS } from './config.mjs?v=0.3.25';
import { CREATION_TABLES, tableResult, techniqueLearningCost } from './creation-tables.mjs?v=0.3.25';
import { creationCatalogue } from './creation-service.mjs?v=0.3.25';
import { abilityTooltipHtml } from './tooltips.mjs?v=0.3.25';
import { qualityTags } from './qualities.mjs?v=0.3.25';
import {
  STAT_TOOLTIPS,
  attributeTooltipHtml,
  itemTooltipHtml,
  skillTooltipHtml,
} from './item-tooltips.mjs?v=0.3.25';
import { isDraftTechnique, heritageOptionGroups, primaryNature } from './creation-tables.mjs?v=0.3.25';
import {
  STEPS,
  STATUS_LABELS,
  ADVANCE_GROUPS,
  ADVANCE_COST,
  OFF_PROFESSION_SKILL_COST,
  offSkillBlocker,
  professionSkillKeys,
  APPEARANCE_KEYS,
  EQUIPMENT_TYPES,
  equipmentPrice,
  changeGear,
  newDraft,
  normalizeDraft,
  summarizeDraft,
  advanceBlocker,
  techniqueBlocker,
  togglePurchase,
  reconcileDraft,
  heritageNeedsChoices,
  startingEquipmentText,
  applyDraftToActor,
} from './charactermancer-draft.mjs?v=0.3.25';

const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const FLAG = 'charactermancer';
const ATTRIBUTE_KEYS = Object.keys(ATTRIBUTES);
const GROUP_LABELS = { skills: 'Skill Ranks', bonuses: 'Bonus Advances', talents: 'Talents' };
const ALIGNMENT_KEYS = ['war', 'peace'];
const esc = (value) => foundry.utils.escapeHTML(String(value ?? ''));
const copy = (value) => JSON.parse(JSON.stringify(value));
const signed = (value) => (value > 0 ? `+${value}` : String(value));
const openWindows = new Map();
const WRITE_IN = '__write_in__';
const RANK_ORDER = ['E', 'D', 'C', 'B', 'A', 'S'];
const TYPE_LABELS = { weapon: 'Weapon', armor: 'Armor', medicine: 'Medicine', tool: 'Tool', gear: 'Gear' };
const byName = (a, b) => a.name.localeCompare(b.name);
const priced = (row, missing) => (row.price === null ? missing : row.price);
/** Ways to order the equipment list. Items with no price sort last by price. */
const SHOP_SORTS = {
  name: { label: 'Name (A to Z)', compare: byName },
  priceLow: {
    label: 'Price (low to high)',
    compare: (a, b) => priced(a, Infinity) - priced(b, Infinity) || byName(a, b),
  },
  priceHigh: {
    label: 'Price (high to low)',
    compare: (a, b) => priced(b, -Infinity) - priced(a, -Infinity) || byName(a, b),
  },
  type: {
    label: 'Type, then name',
    compare: (a, b) =>
      a.typeLabel.localeCompare(b.typeLabel) || a.category.localeCompare(b.category) || byName(a, b),
  },
  encumbrance: {
    label: 'Encumbrance (light first)',
    compare: (a, b) => a.encumbrance - b.encumbrance || byName(a, b),
  },
};
const STEP_HELP = {
  profession: 'Step 1: roll or choose your Profession and gain its Specialist Trait.',
  attributes:
    'Step 2: roll seven Primary Attributes and place them. Bonuses and Secondary Attributes follow from these.',
  heritage: 'Step 6: choose your Heritage, which adjusts three Bonuses up and three down.',
  appearance: 'Step 7: stature, build, complexion, hair and eyes.',
  nature: 'Step 8: your Chakra Nature halves the XP cost of matching Techniques.',
  alignment: 'Step 9: War and Peace Alignments, and your Nindo.',
  identity: 'Step 10: name, village, age and background.',
  equipment:
    'Step 11: the starting equipment your Profession provides, and what you buy with your starting ryo.',
  advances:
    'Spend XP on Skill Ranks, Bonus Advances and Talents from your Profession, or on other Skills at double cost.',
  techniques: 'Spend XP to learn Techniques, up to your Technique limit.',
  review: 'Check the character against the rules, then save it to chat for your GM.',
};
/** Whether a step has what the rules require of it, for the progress marks in the step list. */
function stepDone(id, draft, summary) {
  const blocked = (step) => summary.problems.some((problem) => problem.startsWith(`Step ${step}:`));
  switch (id) {
    case 'profession':
      return Boolean(summary.profession && summary.specialist);
    case 'attributes':
      return summary.assigned;
    case 'heritage':
      return Boolean(summary.heritage) && !blocked(6);
    case 'appearance':
      return APPEARANCE_KEYS.every((key) => draft[key]);
    case 'nature':
      return Boolean(draft.nature) && !blocked(8);
    case 'alignment':
      return Boolean(draft.war && draft.peace);
    case 'identity':
      return Boolean(String(draft.name ?? '').trim());
    case 'equipment':
      return summary.gear.lines.length > 0 || Boolean(String(draft.equipmentNotes ?? '').trim());
    case 'advances':
      return summary.advancePurchases.length + summary.offSkills.length > 0;
    case 'techniques':
      return summary.techniques.length > 0;
    default:
      return summary.complete;
  }
}

/** The saved Charactermancer record on a chat message, if it has one. */
export const savedCharacter = (message) => message?.flags?.[SYSTEM_ID]?.[FLAG] ?? null;
/** The author of the card and every GM may open a saved character. */
export const canOpenSaved = (message) =>
  Boolean(savedCharacter(message)) && (game.user.isGM || message.isAuthor);

export class EocCharactermancer extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['eoc', 'eoc-charactermancer'],
    window: { title: 'Charactermancer', resizable: true, icon: 'fa-solid fa-user-plus' },
    position: { width: 1040, height: 820 },
    actions: {
      step: EocCharactermancer.onStep,
      back: EocCharactermancer.onBack,
      next: EocCharactermancer.onNext,
      rollTable: EocCharactermancer.onRollTable,
      rollAttributes: EocCharactermancer.onRollAttributes,
      toggleAdvance: EocCharactermancer.onToggleAdvance,
      toggleOffSkill: EocCharactermancer.onToggleOffSkill,
      toggleTechnique: EocCharactermancer.onToggleTechnique,
      view: EocCharactermancer.onView,
      save: EocCharactermancer.onSave,
      submit: EocCharactermancer.onSubmit,
      sendBack: EocCharactermancer.onSendBack,
      exportActor: EocCharactermancer.onExport,
      openSheet: EocCharactermancer.onOpenSheet,
      refresh: EocCharactermancer.onRefresh,
      clearFilters: EocCharactermancer.onClearFilters,
      buyGear: EocCharactermancer.onBuyGear,
      clearShop: EocCharactermancer.onClearShop,
    },
  };
  static PARTS = {
    main: {
      template: `systems/${SYSTEM_ID}/templates/charactermancer.hbs`,
      scrollable: ['.eoc-cm-body', '.eoc-cm-steps'],
    },
  };

  /** @param {ChatMessage|null} message  A saved character card to reopen, or null for a new character. */
  constructor(message = null) {
    super();
    const saved = savedCharacter(message);
    this.messageId = message?.id ?? null;
    this.draft = saved ? normalizeDraft(saved.draft) : newDraft();
    this.actorUuid = saved?.actorUuid ?? null;
    this.stepId = saved ? 'review' : 'profession';
    this.query = '';
    this.affordableOnly = false;
    this.filters = { nature: '', rank: '', type: '' };
    this.shop = { query: '', type: '', category: '', quality: '', sort: 'name', affordable: false };
    this.writeIn = new Set();
    this.error = '';
    this.busy = false;
    this.dirty = false;
  }

  get message() {
    return this.messageId ? game.messages.get(this.messageId) : null;
  }
  get exported() {
    return this.draft.status === 'exported';
  }
  /** Players edit their own unsubmitted work; a GM can always edit until export. */
  get editable() {
    if (this.exported) return false;
    return game.user.isGM || !this.message || this.message.isAuthor;
  }
  get title() {
    const name = String(this.draft.name ?? '').trim();
    return name ? `Charactermancer · ${name}` : 'Charactermancer';
  }

  async _prepareContext(options) {
    this.catalogue ??= await creationCatalogue({ worldExtras: false, equipment: true });
    const draft = this.draft,
      catalogue = this.catalogue,
      summary = summarizeDraft(draft, catalogue);
    const step = STEPS.find((s) => s.id === this.stepId) ?? STEPS[0],
      stepIndex = STEPS.indexOf(step);
    const enrich = (html) => foundry.applications.ux.TextEditor.implementation.enrichHTML(html ?? '');
    const table = (id) => {
      const data = CREATION_TABLES[id];
      return {
        id,
        label: data.label,
        page: data.page,
        value: draft[id] ?? '',
        choices: data.rows.map((row) => ({ value: row.value, label: `${row.min}–${row.max}: ${row.value}` })),
        // A value that is not on the table was written in by the player.
        custom:
          this.writeIn.has(id) || Boolean(draft[id] && !data.rows.some((row) => row.value === draft[id])),
      };
    };
    const context = {
      ...(await super._prepareContext(options)),
      draft,
      summary,
      busy: this.busy,
      error: this.error,
      dirty: this.dirty,
      editable: this.editable,
      locked: !this.editable,
      exported: this.exported,
      gm: game.user.isGM,
      advanceCost: ADVANCE_COST,
      offSkillCost: OFF_PROFESSION_SKILL_COST,
      professionAttributeLabel: ATTRIBUTES[summary.professionAttribute] ?? '',
      saved: Boolean(this.message),
      statusLabel: this.message ? STATUS_LABELS[draft.status] : 'Not saved',
      author: this.message?.author?.name ?? game.user.name,
      step,
      is: { [step.id]: true },
      first: stepIndex === 0,
      last: stepIndex === STEPS.length - 1,
      steps: STEPS.map((s, i) => ({
        ...s,
        number: i + 1,
        active: s.id === step.id,
        done: stepDone(s.id, draft, summary),
        tooltip: STEP_HELP[s.id],
      })),
      tips: STAT_TOOLTIPS,
      writeInValue: WRITE_IN,
      xpPercent: Math.min(100, Math.round((summary.xp.spent / summary.xp.total) * 100)),
      attributeRows: ATTRIBUTE_KEYS.map((key) => ({
        key,
        label: ATTRIBUTES[key],
        value: summary.attributes[key],
        bonus: summary.bonuses[key],
        adjusted: key === summary.professionAttribute,
        tooltip: attributeTooltipHtml(
          key,
          summary.attributes[key] === null
            ? {}
            : { value: summary.attributes[key], bonus: summary.bonuses[key] },
        ),
        modifier: summary.modifiers[key] ? signed(summary.modifiers[key]) : '',
        advances: summary.bonusAdvances[key] ? signed(summary.bonusAdvances[key]) : '',
      })),
    };

    if (step.id === 'profession') {
      context.professionTable = table('profession');
      context.professions = catalogue
        .filter((e) => e.type === 'profession')
        .map((e) => ({ value: e.uuid, label: e.name }));
      if (summary.profession) {
        context.professionDescription = await enrich(summary.profession.system.description);
        context.specialistTooltip = summary.specialist ? abilityTooltipHtml(summary.specialist) : '';
      }
    }
    if (step.id === 'attributes')
      context.assignments = ATTRIBUTE_KEYS.map((key, index) => ({
        key,
        label: ATTRIBUTES[key],
        assignment: draft.assignments?.[key] ?? index,
        adjusted: key === summary.professionAttribute,
        choices: draft.values.map((value, i) => ({ value: i, label: `Roll ${i + 1}: ${value}` })),
      }));
    if (step.id === 'heritage') {
      context.heritageGroups = heritageOptionGroups(catalogue, draft.heritage);
      const heritage = summary.heritage;
      if (heritage) {
        const genin = (rows) =>
          (rows ?? []).filter((row) => Number(row.tier) === 1 || /genin/i.test(row.tier));
        context.heritageDescription = await enrich(heritage.system.description);
        context.heritageBoons = genin(heritage.system.boons);
        context.heritageBanes = genin(heritage.system.banes);
        context.heritageModifiers = ATTRIBUTE_KEYS.filter((key) => summary.modifiers[key]).map(
          (key) => `${signed(summary.modifiers[key])} ${ATTRIBUTES[key]} Bonus`,
        );
        context.heritageChoices = heritageNeedsChoices(heritage)
          ? ATTRIBUTE_KEYS.map((key) => ({
              key,
              label: ATTRIBUTES[key],
              plus: draft.heritageChoices.plus.includes(key),
              minus: draft.heritageChoices.minus.includes(key),
            }))
          : null;
      }
    }
    if (step.id === 'appearance')
      context.tables = APPEARANCE_KEYS.map(table).map((t) => ({
        ...t,
        writeIn: true,
        choices: t.choices.map((c) => ({ ...c, selected: !t.custom && c.value === t.value })),
      }));
    if (step.id === 'nature') {
      context.natureTable = table('nature');
      context.natureChoices = summary.natureLocked
        ? summary.natureRules.affinities.map((value) => ({ value, label: value }))
        : context.natureTable.choices;
    }
    if (step.id === 'alignment') context.tables = ALIGNMENT_KEYS.map(table);
    if (step.id === 'equipment') {
      context.startingEquipment = startingEquipmentText(summary.profession);
      context.grantedEquipment = (summary.profession?.system.equipment ?? [])
        .map((row) => row.name)
        .filter(Boolean);
      const gear = summary.gear,
        shop = this.shop,
        ryo = (value) => `${Number(value).toLocaleString('en-US')} ryo`;
      context.ryo = {
        total: ryo(gear.total),
        spent: ryo(gear.spent),
        left: ryo(gear.left),
        over: gear.left < 0,
        percent: Math.max(0, Math.min(100, Math.round((gear.spent / gear.total) * 100))),
      };
      // The printed kit, with each part that names an Item linked to it.
      context.kit = gear.kit.map((part) => ({
        text: part.text,
        uuid: part.entry?.uuid ?? '',
        quantity: part.quantity,
        tooltip: part.entry ? itemTooltipHtml(part.entry) : '',
        choice: !part.entry && !part.ryo,
      }));
      context.kitHasChoices = context.kit.some((part) => part.choice);
      context.gearLines = gear.lines.map((line) => ({
        ...line,
        entry: undefined,
        tooltip: line.entry ? itemTooltipHtml(line.entry) : '',
        costLabel: line.free ? 'Kit choice' : ryo(line.cost),
      }));
      const stock = catalogue
        .filter((e) => EQUIPMENT_TYPES.includes(e.type))
        .map((e) => {
          const price = equipmentPrice(e),
            qualities = qualityTags(e.system.qualities).map((tag) => tag.label.replace(/\s*\(.*$/, ''));
          return {
            uuid: e.uuid,
            name: e.name,
            img: e.document?.img ?? '',
            type: e.type,
            typeLabel: TYPE_LABELS[e.type],
            category: e.system.category || 'Other',
            qualities,
            detail: [
              e.system.damageFormula && `Damage ${e.system.damageFormula}`,
              e.system.range,
              qualities.join(', '),
            ]
              .filter(Boolean)
              .join(' · '),
            price,
            priceLabel: price === null ? 'No price' : ryo(price),
            encumbrance: Number(e.system.encumbrance) || 0,
            affordable: price !== null && price <= gear.left,
            canBuy: this.editable && price !== null && price <= gear.left,
            blocker: price === null ? 'This Item has no price' : price > gear.left ? 'Not enough ryo' : '',
            owned: gear.lines
              .filter((line) => line.uuid === e.uuid)
              .reduce((n, line) => n + line.quantity, 0),
            tooltip: itemTooltipHtml(e),
          };
        });
      const options = (values, selected) =>
        [...new Set(values)]
          .sort((a, b) => a.localeCompare(b))
          .map((value) => ({ value, label: value, selected: value === selected }));
      context.shop = {
        ...shop,
        types: EQUIPMENT_TYPES.filter((type) => stock.some((row) => row.type === type)).map((type) => ({
          value: type,
          label: TYPE_LABELS[type],
          selected: type === shop.type,
        })),
        categories: options(
          stock.filter((row) => !shop.type || row.type === shop.type).map((row) => row.category),
          shop.category,
        ),
        qualities: options(
          stock.flatMap((row) => row.qualities),
          shop.quality,
        ),
        sorts: Object.entries(SHOP_SORTS).map(([value, sort]) => ({
          value,
          label: sort.label,
          selected: value === shop.sort,
        })),
        filtered: Boolean(shop.query || shop.type || shop.category || shop.quality || shop.affordable),
      };
      const query = shop.query.toLowerCase();
      context.stock = stock
        .filter(
          (row) =>
            (!query ||
              `${row.name} ${row.typeLabel} ${row.category} ${row.detail}`.toLowerCase().includes(query)) &&
            (!shop.type || row.type === shop.type) &&
            (!shop.category || row.category === shop.category) &&
            (!shop.quality || row.qualities.includes(shop.quality)) &&
            (!shop.affordable || row.affordable),
        )
        .sort((SHOP_SORTS[shop.sort] ?? SHOP_SORTS.name).compare);
      context.stockCountLabel = `${context.stock.length} Item${context.stock.length === 1 ? '' : 's'}`;
    }
    if (step.id === 'advances')
      context.advanceGroups = ADVANCE_GROUPS.map((group) => ({
        label: GROUP_LABELS[group],
        slots: Object.entries(summary.profession?.system.advances?.[group] ?? {})
          .filter(([, slot]) => slot.name)
          .map(([index, slot]) => {
            const bought = summary.advancePurchases.some(
              (p) => p.kind === group && String(p.index) === index,
            );
            const blocker = bought ? null : advanceBlocker(draft, catalogue, group, index, summary);
            const talent = group === 'talents' ? catalogue.find((e) => e.uuid === slot.uuid) : null;
            return {
              group,
              index,
              name: slot.name,
              bought,
              blocker,
              disabled: Boolean(blocker),
              uuid: talent?.uuid,
              tooltip: talent ? abilityTooltipHtml(talent) : '',
            };
          }),
      }));
    if (step.id === 'advances' && summary.profession) {
      const listed = professionSkillKeys(summary.profession);
      context.offSkills = SKILLS.filter((skill) => !listed.includes(skill.key)).map((skill) => {
        const bought = summary.offSkills.some((s) => s.key === skill.key);
        const blocker = bought ? null : offSkillBlocker(draft, catalogue, skill.key, summary);
        return {
          key: skill.key,
          name: skill.label,
          attribute: skill.attribute,
          attributeLabel: ATTRIBUTES[skill.attribute],
          bought,
          blocker,
          disabled: Boolean(blocker),
          tooltip: skillTooltipHtml(skill, null, { roll: false }),
        };
      });
    }
    if (step.id === 'techniques') {
      const query = this.query.toLowerCase();
      context.query = this.query;
      context.affordableOnly = this.affordableOnly;
      // Dropdown filters are built from the Techniques that can actually be learned.
      const available = catalogue.filter((e) => e.type === 'technique' && !isDraftTechnique(e));
      const options = (values, selected, order = null) =>
        [...new Set(values)]
          .sort((a, b) => (order ? order.indexOf(a) - order.indexOf(b) : a.localeCompare(b)))
          .map((value) => ({ value, label: value, selected: value === selected }));
      context.filters = this.filters;
      context.filterOptions = {
        nature: options(
          available.map((e) => e.system.nature || 'Neutral'),
          this.filters.nature,
        ),
        rank: options(
          available.map((e) => e.system.jutsuRank),
          this.filters.rank,
          RANK_ORDER,
        ).map((o) => ({ ...o, label: `${o.value}-Rank` })),
        type: options(
          available.map((e) => e.system.jutsuType),
          this.filters.type,
        ),
      };
      context.filtered = Boolean(
        query || this.filters.nature || this.filters.rank || this.filters.type || this.affordableOnly,
      );
      context.techniqueList = catalogue
        .filter((e) => e.type === 'technique')
        .map((e) => {
          const bought = summary.techniques.some((t) => t.uuid === e.uuid);
          const price = techniqueLearningCost(e, draft.nature, summary.natureRules.affinities);
          const blocker = bought ? null : techniqueBlocker(draft, catalogue, e.uuid, summary);
          return {
            uuid: e.uuid,
            name: e.name,
            detail: `${e.system.jutsuType} · ${e.system.jutsuRank}-Rank · ${e.system.nature || 'Neutral'}`,
            type: e.system.jutsuType,
            rank: e.system.jutsuRank,
            nature: e.system.nature || 'Neutral',
            tooltip: abilityTooltipHtml(e),
            cost: price?.cost,
            base: price?.base,
            discounted: price?.discounted,
            priced: Boolean(price),
            bought,
            blocker,
            disabled: Boolean(blocker),
            hidden: blocker?.startsWith('Draft Technique'),
          };
        })
        .filter(
          (t) =>
            !t.hidden &&
            `${t.name} ${t.detail}`.toLowerCase().includes(query) &&
            (!this.filters.nature || t.nature === this.filters.nature) &&
            (!this.filters.rank || t.rank === this.filters.rank) &&
            (!this.filters.type || t.type === this.filters.type) &&
            (t.bought || !this.affordableOnly || !t.disabled),
        )
        // Chosen Techniques sit at the top; the rest keep their order.
        .sort((a, b) => Number(b.bought) - Number(a.bought));
    }
    if (step.id === 'techniques')
      context.techniqueCountLabel = `${context.techniqueList.length} Technique${context.techniqueList.length === 1 ? '' : 's'}`;
    if (step.id === 'review') {
      const name = (uuid) => catalogue.find((e) => e.uuid === uuid)?.name ?? '';
      context.review = {
        identity: [
          ['Profession', summary.profession?.name],
          ['Specialist Trait', summary.specialist?.name],
          ['Heritage', summary.heritage?.name],
          ['Chakra Nature', draft.nature],
          ['War Alignment', draft.war],
          ['Peace Alignment', draft.peace],
          ['Age', draft.age],
          ['Gender', draft.gender],
          ['Village', draft.village],
          ...APPEARANCE_KEYS.map((key) => [CREATION_TABLES[key].label, draft[key]]),
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => ({ label, value })),
        advances: ADVANCE_GROUPS.map((group) => ({
          label: GROUP_LABELS[group],
          names: summary.advancePurchases
            .filter((p) => p.kind === group)
            .map((p) => summary.profession.system.advances[group][p.index].name),
        }))
          .concat({
            label: 'Skill Ranks outside the Profession',
            names: summary.offSkills.map((s) => s.label),
          })
          .filter((g) => g.names.length),
        techniques: summary.techniques.map((t) => `${name(t.uuid) || t.name} (${t.cost} XP)`),
        kit: summary.gear.kit
          .filter((part) => part.entry)
          .map((part) => `${part.entry.name} ×${part.quantity}`),
        gear: summary.gear.lines.map(
          (line) =>
            `${line.name} ×${line.quantity} (${line.free ? 'kit choice' : `${line.cost.toLocaleString('en-US')} ryo`})`,
        ),
        ryo: `${summary.gear.left.toLocaleString('en-US')} of ${summary.gear.total.toLocaleString('en-US')} ryo left`,
        history: draft.rollHistory,
      };
    }
    return context;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    const root = this.element;
    // Once a Chakra Nature is chosen the window leans toward its colour (styles/system.css).
    root.dataset.sheetNature = primaryNature(this.draft.nature);
    // Plain fields update the in-memory draft only. Nothing is written to the world here.
    for (const el of root.querySelectorAll('[data-field]'))
      el.addEventListener('change', () => {
        const key = el.dataset.field;
        this.draft[key] = el.value;
        this.dirty = true;
        if (key === 'profession' || key === 'heritage') reconcileDraft(this.draft, this.catalogue, key);
        if (el.tagName === 'SELECT' || key === 'name') this.render();
        else this.markDirty();
      });
    // Appearance lists: "Write in…" swaps the list's value for a text box beside it.
    for (const el of root.querySelectorAll('[data-appearance]'))
      el.addEventListener('change', async () => {
        const key = el.dataset.appearance,
          custom = el.value === WRITE_IN;
        if (custom) this.writeIn.add(key);
        else this.writeIn.delete(key);
        this.draft[key] = custom ? '' : el.value;
        this.dirty = true;
        await this.render();
        if (custom) this.element.querySelector(`input[data-field="${key}"]`)?.focus();
      });
    for (const el of root.querySelectorAll('[data-assignment]'))
      el.addEventListener('change', () => {
        // Choosing a roll another attribute already holds swaps the two.
        const key = el.dataset.assignment,
          next = Number(el.value);
        const current = Object.fromEntries(
          ATTRIBUTE_KEYS.map((k, i) => [k, Number(this.draft.assignments?.[k] ?? i)]),
        );
        const other = ATTRIBUTE_KEYS.find((k) => k !== key && current[k] === next);
        if (other) current[other] = current[key];
        current[key] = next;
        this.draft.assignments = current;
        this.dirty = true;
        this.render();
      });
    for (const el of root.querySelectorAll('[data-heritage-choice]'))
      el.addEventListener('change', () => {
        const [side, key] = el.dataset.heritageChoice.split(':'),
          choices = this.draft.heritageChoices,
          opposite = side === 'plus' ? 'minus' : 'plus';
        choices[side] = choices[side].filter((k) => k !== key);
        if (el.checked) {
          choices[opposite] = choices[opposite].filter((k) => k !== key);
          if (choices[side].length < 3) choices[side].push(key);
        }
        this.dirty = true;
        this.render();
      });
    // Drag a Profession, Heritage or Technique from a compendium or the Items tab onto the window.
    // Bound to the re-rendered section, not the window frame, so listeners do not pile up.
    const section = root.querySelector('.eoc-cm');
    section?.addEventListener('dragover', (event) => event.preventDefault());
    section?.addEventListener('drop', (event) => this.onDropItem(event));
    root.querySelector('[data-technique-search]')?.addEventListener('input', (event) => {
      this.query = event.target.value;
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(async () => {
        await this.render();
        const input = this.element.querySelector('[data-technique-search]');
        input?.focus();
        input?.setSelectionRange(this.query.length, this.query.length);
      }, 250);
    });
    for (const el of root.querySelectorAll('[data-filter]'))
      el.addEventListener('change', () => {
        this.filters[el.dataset.filter] = el.value;
        this.render();
      });
    root.querySelector('[data-shop-search]')?.addEventListener('input', (event) => {
      this.shop.query = event.target.value;
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(async () => {
        await this.render();
        const input = this.element.querySelector('[data-shop-search]');
        input?.focus();
        input?.setSelectionRange(this.shop.query.length, this.shop.query.length);
      }, 250);
    });
    for (const el of root.querySelectorAll('[data-shop]'))
      el.addEventListener('change', () => {
        const key = el.dataset.shop;
        this.shop[key] = el.type === 'checkbox' ? el.checked : el.value;
        if (key === 'type') this.shop.category = '';
        this.render();
      });
    root.querySelector('[data-affordable-only]')?.addEventListener('change', (event) => {
      this.affordableOnly = event.target.checked;
      this.render();
    });
  }

  async onDropItem(event) {
    event.preventDefault();
    if (!this.editable || this.busy) return;
    let item;
    try {
      const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
      if (data?.type !== 'Item') return;
      item = await Item.implementation.fromDropData(data);
    } catch (error) {
      return;
    }
    if (!['profession', 'heritage', 'technique'].includes(item?.type)) {
      ui.notifications.warn('Drop a Profession, Heritage, or Technique here.');
      return;
    }
    // Use the catalogue's copy when there is one; otherwise add the dropped Item to it.
    let entry =
      this.catalogue.find((e) => e.uuid === item.uuid) ??
      this.catalogue.find((e) => e.type === item.type && e.name === item.name);
    if (!entry) {
      entry = {
        uuid: item.uuid,
        name: item.name,
        type: item.type,
        system: copy(item.system),
        document: item,
      };
      this.catalogue.push(entry);
    }
    if (item.type === 'technique') {
      const known = this.draft.purchases.some((p) => p.kind === 'technique' && p.uuid === entry.uuid);
      const problem = known
        ? `${entry.name} is already learned.`
        : togglePurchase(this.draft, this.catalogue, { kind: 'technique', uuid: entry.uuid });
      if (problem) ui.notifications.warn(`${entry.name}: ${problem}`);
      else {
        this.stepId = 'techniques';
        ui.notifications.info(`${entry.name} learned. XP deducted.`);
      }
      this.error = '';
      if (problem) return;
    } else {
      this.draft[item.type] = entry.uuid;
      reconcileDraft(this.draft, this.catalogue, item.type);
      this.stepId = item.type;
    }
    this.dirty = true;
    this.render();
  }

  markDirty() {
    this.element.querySelector('.eoc-cm-status')?.classList.add('unsaved');
    const label = this.element.querySelector('.eoc-cm-unsaved');
    if (label) label.hidden = false;
  }

  async run(task) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    await this.render();
    try {
      await task();
    } catch (error) {
      console.error(error);
      this.error = error.message;
    } finally {
      this.busy = false;
      await this.render();
    }
  }

  /** Closing never saves. Ask first when there is unsaved work. */
  async close(options = {}) {
    if (this.dirty && this.editable && !options.force) {
      const discard = await DialogV2.confirm({
        window: { title: 'Close Charactermancer' },
        content: '<p>This character has unsaved changes. Close without saving them to chat?</p>',
      });
      if (!discard) return this;
    }
    clearTimeout(this.searchTimer);
    if (this.messageId) openWindows.delete(this.messageId);
    return super.close(options);
  }

  static onStep(event, target) {
    this.stepId = target.dataset.step;
    this.render();
  }
  static onBack() {
    const index = STEPS.findIndex((s) => s.id === this.stepId);
    this.stepId = STEPS[Math.max(0, index - 1)].id;
    this.render();
  }
  static onNext() {
    const index = STEPS.findIndex((s) => s.id === this.stepId);
    this.stepId = STEPS[Math.min(STEPS.length - 1, index + 1)].id;
    this.render();
  }

  static async onRollTable(event, target) {
    if (!this.editable) return;
    await this.run(async () => {
      const key = target.dataset.table,
        table = CREATION_TABLES[key];
      if (!table) throw Error('Unknown creation table.');
      const roll = await new Roll('1d100').evaluate(),
        value = tableResult(key, roll.total);
      if (key === 'profession') {
        this.draft.profession =
          this.catalogue.find((e) => e.type === 'profession' && e.name === value)?.uuid ?? '';
        reconcileDraft(this.draft, this.catalogue, 'profession');
      } else {
        this.writeIn.delete(key);
        this.draft[key] = value;
      }
      this.draft.rollHistory.push({ label: table.label, total: roll.total, result: value, page: table.page });
      this.dirty = true;
      await roll.toMessage({
        speaker: { alias: this.draft.name?.trim() || game.user.name },
        flavor: `Charactermancer · ${table.label}: ${value} (EoC PDF p.${table.page})`,
      });
    });
  }

  static async onRollAttributes() {
    if (!this.editable) return;
    await this.run(async () => {
      const rolls = [];
      for (let i = 0; i < 7; i++) rolls.push(await new Roll('2d10+35').evaluate());
      this.draft.values = rolls.map((roll) => roll.total);
      this.draft.assignments = Object.fromEntries(ATTRIBUTE_KEYS.map((key, index) => [key, index]));
      this.draft.rollHistory.push({
        label: 'Primary Attributes (2d10+35 each)',
        result: this.draft.values.join(', '),
        page: 19,
      });
      this.dirty = true;
      await ChatMessage.create({
        speaker: { alias: this.draft.name?.trim() || game.user.name },
        content: `<p><strong>Charactermancer · Primary Attributes</strong> (2d10+35, EoC PDF p.19)</p><p>${rolls
          .map(
            (roll) =>
              `${roll.total} <small>[${roll.dice[0].results.map((r) => r.result).join(' + ')} + 35]</small>`,
          )
          .join(', ')}</p>`,
        rolls,
      });
    });
  }

  static onToggleAdvance(event, target) {
    if (!this.editable) return;
    const problem = togglePurchase(this.draft, this.catalogue, {
      kind: target.dataset.group,
      index: target.dataset.index,
    });
    this.error = problem ?? '';
    this.dirty = true;
    this.render();
  }
  static onToggleOffSkill(event, target) {
    if (!this.editable) return;
    const problem = togglePurchase(this.draft, this.catalogue, {
      kind: 'offSkill',
      skill: target.dataset.skill,
    });
    this.error = problem ?? '';
    this.dirty = true;
    this.render();
  }
  static onToggleTechnique(event, target) {
    if (!this.editable) return;
    const problem = togglePurchase(this.draft, this.catalogue, {
      kind: 'technique',
      uuid: target.dataset.uuid,
    });
    this.error = problem ?? '';
    this.dirty = true;
    this.render();
  }
  static onView(event, target) {
    this.catalogue.find((e) => e.uuid === target.dataset.uuid)?.document.sheet.render(true);
  }
  static onBuyGear(event, target) {
    if (!this.editable) return;
    const problem = changeGear(this.draft, this.catalogue, {
      uuid: target.dataset.uuid,
      delta: Number(target.dataset.delta) || 1,
      free: target.dataset.free === 'true',
    });
    this.error = problem ?? '';
    this.dirty = true;
    this.render();
  }
  static onClearShop() {
    this.shop = { ...this.shop, query: '', type: '', category: '', quality: '', affordable: false };
    this.render();
  }
  static onClearFilters() {
    this.filters = { nature: '', rank: '', type: '' };
    this.query = '';
    this.affordableOnly = false;
    this.render();
  }
  static async onRefresh() {
    await this.run(async () => {
      this.catalogue = await creationCatalogue({ worldExtras: false, equipment: true });
    });
  }

  /** Read the GM note field, which is not re-rendered on every keystroke. */
  readNote() {
    const field = this.element.querySelector('[data-gm-note]');
    if (field) this.draft.gmNote = field.value;
  }

  /** Write the draft to its chat card, creating the card the first time. */
  async saveToChat(status = this.draft.status) {
    this.draft.status = status;
    const summary = summarizeDraft(this.draft, this.catalogue);
    const record = { version: this.draft.version, draft: copy(this.draft), actorUuid: this.actorUuid };
    const content = cardContent(this.draft, summary);
    const existing = this.message;
    if (existing && (game.user.isGM || existing.isAuthor)) {
      await existing.update({ content, [`flags.${SYSTEM_ID}.${FLAG}`]: record });
    } else {
      const message = await ChatMessage.create({
        content,
        speaker: { alias: this.draft.name?.trim() || game.user.name },
        flags: { [SYSTEM_ID]: { [FLAG]: record } },
      });
      this.messageId = message.id;
      openWindows.set(message.id, this);
    }
    this.dirty = false;
  }

  static async onSave() {
    if (!this.editable) return;
    await this.run(async () => {
      this.readNote();
      // Saving after a GM returned the character keeps it as a working draft.
      await this.saveToChat(this.draft.status === 'returned' ? 'draft' : this.draft.status);
      ui.notifications.info('Character saved to chat.');
    });
  }

  static async onSubmit() {
    if (!this.editable) return;
    await this.run(async () => {
      const summary = summarizeDraft(this.draft, this.catalogue);
      if (!summary.complete) throw Error(`Finish these before submitting: ${summary.problems.join(' ')}`);
      await this.saveToChat('submitted');
      ui.notifications.info('Character submitted for GM review.');
    });
  }

  static async onSendBack() {
    if (!game.user.isGM || this.exported) return;
    await this.run(async () => {
      this.readNote();
      await this.saveToChat('returned');
      ui.notifications.info('Character returned to its player.');
    });
  }

  static async onExport() {
    if (!game.user.isGM || this.exported) return;
    await this.run(async () => {
      this.readNote();
      const summary = summarizeDraft(this.draft, this.catalogue);
      if (!summary.complete) throw Error(`This character is not complete: ${summary.problems.join(' ')}`);
      // The player who saved the card owns the new Actor.
      const author = this.message?.author ?? game.user;
      const ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE };
      if (!author.isGM) ownership[author.id] = CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER;
      const actor = await Actor.implementation.create({
        name: this.draft.name.trim(),
        type: 'character',
        ownership,
      });
      try {
        await applyDraftToActor(actor, this.draft, this.catalogue);
      } catch (error) {
        await actor.delete();
        throw error;
      }
      this.actorUuid = actor.uuid;
      await this.saveToChat('exported');
      ui.notifications.info(`${actor.name} was added to the Actors tab.`);
      actor.sheet.render(true);
    });
  }

  static async onOpenSheet() {
    const actor = this.actorUuid ? await fromUuid(this.actorUuid) : null;
    if (actor) actor.sheet.render(true);
    else ui.notifications.warn('That Actor no longer exists.');
  }
}

/** Static chat card for a saved character. Buttons are added per user when the message renders. */
function cardContent(draft, summary) {
  const line = (label, value) => (value ? `<li><strong>${label}:</strong> ${esc(value)}</li>` : '');
  const purchases = summary.advancePurchases.length + summary.offSkills.length + summary.techniques.length;
  return `<div class="eoc-cm-card">
<h3>${esc(draft.name?.trim() || 'Unnamed Shinobi')}</h3>
<p class="eoc-cm-card-status" data-status="${esc(draft.status)}">${esc(STATUS_LABELS[draft.status] ?? draft.status)}</p>
<ul>
${line('Profession', summary.profession?.name)}${line('Heritage', summary.heritage?.name)}${line('Chakra Nature', draft.nature)}
<li><strong>XP:</strong> ${summary.xp.spent} spent of ${summary.xp.total} · ${purchases} advances and Techniques</li>
${summary.gear.lines.length ? `<li><strong>Equipment:</strong> ${summary.gear.lines.length} Item${summary.gear.lines.length === 1 ? '' : 's'} · ${summary.gear.left.toLocaleString('en-US')} ryo left</li>` : ''}
${summary.complete ? '' : `<li><strong>Still to do:</strong> ${summary.problems.length} item${summary.problems.length === 1 ? '' : 's'}</li>`}
</ul>
${draft.gmNote ? `<p class="eoc-cm-card-note"><strong>GM note:</strong> ${esc(draft.gmNote)}</p>` : ''}
</div>`;
}

/** Open a new Charactermancer, or reopen the saved character on a chat card. */
export function openCharactermancer(message = null) {
  if (message) {
    if (!canOpenSaved(message)) {
      ui.notifications.warn('Only the player who saved this character or a GM can open it.');
      return null;
    }
    const existing = openWindows.get(message.id);
    if (existing) return existing.render(true);
  }
  const app = new EocCharactermancer(message);
  if (message) openWindows.set(message.id, app);
  return app.render(true);
}

/** Actors tab: the Charactermancer button. Players do not need permission to create Actors. */
export function addCharactermancerButton(app, html) {
  const root = html instanceof HTMLElement ? html : app.element;
  if (!root || root.querySelector('.eoc-create-character')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'eoc-create-character';
  button.innerHTML = '<i class="fa-solid fa-user-plus"></i> Charactermancer';
  button.addEventListener('click', () => openCharactermancer());
  (root.querySelector('.directory-header') ?? root.querySelector('header') ?? root).append(button);
}

/** Chat: add Open / Open Sheet buttons to saved character cards for the people allowed to use them. */
export function addCharactermancerCardControls(message, html) {
  const saved = savedCharacter(message),
    card = html.querySelector('.eoc-cm-card');
  if (!saved || !card || card.querySelector('.eoc-chat-actions')) return;
  const actions = document.createElement('div');
  actions.className = 'eoc-chat-actions';
  if (canOpenSaved(message)) {
    const open = document.createElement('button');
    open.type = 'button';
    open.textContent =
      saved.draft?.status === 'exported'
        ? 'View Character'
        : game.user.isGM
          ? 'Review Character'
          : 'Open Character';
    open.addEventListener('click', () => openCharactermancer(message));
    actions.append(open);
  }
  if (saved.actorUuid) {
    const sheet = document.createElement('button');
    sheet.type = 'button';
    sheet.textContent = 'Open Sheet';
    sheet.addEventListener('click', async () => {
      const actor = await fromUuid(saved.actorUuid);
      if (actor?.testUserPermission(game.user, 'LIMITED')) actor.sheet.render(true);
      else ui.notifications.warn('You cannot view that Actor, or it no longer exists.');
    });
    actions.append(sheet);
  }
  if (actions.childElementCount) card.append(actions);
}
