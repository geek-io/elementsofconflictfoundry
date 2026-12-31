import { SYSTEM_ID, ATTRIBUTES } from './config.mjs?v=0.4.0';
import {
  CREATION_TABLES,
  tableResult,
  techniqueLearningCost,
  isDraftTechnique,
  techniqueProhibited,
  heritageOptionGroups,
} from './creation-tables.mjs?v=0.4.0';
import {
  creationCatalogue,
  initializeCharacter,
  buyAdvance,
  advanceOptions,
  xpBalances,
  awardCreationXP,
  actorNatureRules,
} from './creation-service.mjs?v=0.4.0';
import { STAT_TOOLTIPS } from './item-tooltips.mjs?v=0.4.0';
import { pressWatcher } from './window-tools.mjs?v=0.4.0';
import { abilityTooltipHtml } from './tooltips.mjs?v=0.4.0';
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const open = new Map();
const GROUPS = { skills: 'Skill Ranks', bonuses: 'Bonus Advances', talents: 'Talents' };
const PAGES = [
  ['profile', 'Identity and rolls', 'ninja-mask'],
  ['advances', 'Profession Advances', 'progression'],
  ['techniques', 'Techniques', 'scroll-unfurled'],
  ['ledger', 'XP history', 'tied-scroll'],
];
export class EocCharacterCreation extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['eoc-ink', 'eoc-maker', 'eoc-spend'],
    window: { title: 'Spend XP', resizable: true },
    position: { width: 860, height: 760 },
    actions: {
      refresh: EocCharacterCreation.refresh,
      step: EocCharacterCreation.step,
      rollTable: EocCharacterCreation.rollTable,
      rollAttributes: EocCharacterCreation.rollAttributes,
      initialize: EocCharacterCreation.initialize,
      buy: EocCharacterCreation.buy,
      learn: EocCharacterCreation.learn,
      view: EocCharacterCreation.view,
      finish: EocCharacterCreation.finish,
      award: EocCharacterCreation.award,
      heritage: EocCharacterCreation.heritage,
    },
  };
  static PARTS = {
    top: { template: `systems/${SYSTEM_ID}/templates/spend/top.hbs` },
    rail: { template: `systems/${SYSTEM_ID}/templates/spend/rail.hbs` },
    body: { template: `systems/${SYSTEM_ID}/templates/spend/body.hbs`, scrollable: [''] },
  };
  constructor(actor) {
    super();
    this.actor = actor;
    this.profile = JSON.parse(
      JSON.stringify(actor.system.creationState?.draft ?? { name: actor.name, assignments: {} }),
    );
    this.stepId =
      actor.system.creationState?.initialized || actor.items.some((i) => i.type === 'profession')
        ? 'advances'
        : 'profile';
    this.query = '';
    this.affordableOnly = true;
    this.error = '';
    this.busy = false;
  }
  async _prepareContext(options) {
    this.catalogue ??= await creationCatalogue();
    for (const entry of this.catalogue) {
      entry.system = JSON.parse(JSON.stringify(entry.document.system));
      entry.name = entry.document.name;
    }
    const initialized = Boolean(
      this.actor.system.creationState?.initialized ||
      this.actor.items.some((i) => i.type === 'profession') ||
      this.actor.system.experience ||
      this.actor.system.spentExperience,
    );
    const balance = xpBalances(this.actor),
      known = new Set(
        this.actor.items.filter((i) => i.type === 'technique').map((i) => i.name.toLowerCase()),
      );
    const natureRules = actorNatureRules(this.actor);
    const techniqueCount = this.actor.items.filter((i) => i.type === 'technique').length,
      limit = this.actor.system.secondary.techniqueLimit;
    const techniques = this.catalogue
      .filter(
        (e) =>
          e.type === 'technique' &&
          !isDraftTechnique(e) &&
          !techniqueProhibited(e, natureRules.prohibited) &&
          !known.has(e.name.toLowerCase()),
      )
      .map((e) => {
        const price = techniqueLearningCost(e, this.actor.system.chakraNature, natureRules.affinities);
        return {
          ...e,
          tooltip: abilityTooltipHtml(e),
          priced: Boolean(price),
          cost: price?.cost,
          base: price?.base,
          discounted: price?.discounted,
          nature: e.system.nature || 'Neutral',
          canBuy: Boolean(price && price.cost <= balance.total && techniqueCount < limit),
          tip: !price
            ? 'Open this Technique and give it an XP cost first.'
            : techniqueCount >= limit
              ? 'You already know as many Techniques as you can.'
              : price.cost > balance.total
                ? `You need ${price.cost} XP for this.`
                : `Spend ${price.cost} XP to learn this.`,
        };
      })
      .filter(
        (e) =>
          `${e.name} ${e.system.jutsuType} ${e.system.nature} ${e.system.jutsuRank}`
            .toLowerCase()
            .includes(this.query.toLowerCase()) &&
          (!this.affordableOnly || e.canBuy),
      );
    return {
      ...(await super._prepareContext(options)),
      actor: this.actor,
      profile: this.profile,
      initialized,
      busy: this.busy,
      error: this.error,
      balance,
      gm: game.user.isGM,
      completed: this.actor.system.creationState?.completed,
      rootId: this.id,
      tips: STAT_TOOLTIPS,
      over: balance.general < 0,
      percent: balance.gained ? Math.min(100, Math.round((balance.spent / balance.gained) * 100)) : 0,
      atLimit: techniqueCount >= limit,
      steps: PAGES.map(([id, label, picture]) => ({
        id,
        label,
        active: this.stepId === id,
        picture: `systems/${SYSTEM_ID}/assets/icons/${picture}.svg`,
      })),
      profileStep: this.stepId === 'profile',
      advancesStep: this.stepId === 'advances',
      techniquesStep: this.stepId === 'techniques',
      ledgerStep: this.stepId === 'ledger',
      tables: Object.entries(CREATION_TABLES).map(([id, table]) => ({
        id,
        label: table.label,
        page: table.page,
        value: this.profile[id] ?? '',
        choices:
          id === 'profession'
            ? this.catalogue
                .filter((e) => e.type === 'profession')
                .map((e) => ({ value: e.uuid, label: e.name }))
            : table.rows.map((row) => ({ value: row.value, label: `${row.min}–${row.max}: ${row.value}` })),
      })),
      heritageGroups: heritageOptionGroups(this.catalogue, this.profile?.heritage ?? ''),
      attributes: Object.entries(ATTRIBUTES).map(([key, label], index) => ({
        key,
        label,
        assignment: this.profile.assignments?.[key] ?? index,
        choices: (this.profile.values ?? []).map((value, i) => ({
          value: i,
          label: `${value} (roll ${i + 1})`,
        })),
      })),
      rolled: Boolean(this.profile.values?.length === 7),
      values: (this.profile.values ?? []).join(', '),
      advanceGroups: this.advanceGroups(initialized, balance),
      techniques,
      query: this.query,
      affordableOnly: this.affordableOnly,
      techniqueCount,
      limit,
      ledger: [...(this.actor.system.creationState?.ledger ?? [])].reverse(),
      history: [...(this.profile.rollHistory ?? [])].reverse(),
      hasHeritage: this.actor.items.some((i) => i.type === 'heritage'),
    };
  }
  /** Every Profession's advances, a group for each kind. */
  advanceGroups(initialized, balance) {
    const groups = new Map();
    for (const advance of advanceOptions(this.actor)) {
      const label = `${advance.profession}: ${GROUPS[advance.group]}`,
        affordable = balance.general >= 100;
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push({
        ...advance,
        canBuy: initialized && !advance.completed && affordable,
        tip: advance.completed
          ? 'You have this.'
          : !initialized
            ? 'Set the character up first.'
            : affordable
              ? 'Spend 100 XP on this.'
              : 'You need 100 XP for this.',
      });
    }
    return [...groups].map(([label, slots]) => ({ label, slots }));
  }
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.pressOver = pressWatcher(this.element);
  }
  /** Never replace a button while it is being pressed, or its click would be lost. */
  async _preRender(context, options) {
    await super._preRender(context, options);
    await this.pressOver?.();
  }
  async _onRender(context, options) {
    await super._onRender(context, options);
    if (!options.parts.includes('body')) return;
    for (const el of this.element.querySelectorAll('[data-profile]'))
      el.addEventListener('input', () => {
        const key = el.dataset.profile;
        this.profile[key] = el.value;
        this.queueDraft();
      });
    for (const el of this.element.querySelectorAll('[data-assignment]'))
      el.addEventListener('change', () => {
        this.profile.assignments ??= {};
        this.profile.assignments[el.dataset.assignment] = Number(el.value);
        this.queueDraft();
      });
    this.element.querySelector('[data-technique-search]')?.addEventListener('input', (e) => {
      this.query = e.target.value;
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(async () => {
        const { selectionStart, selectionEnd } = e.target;
        await this.render({ parts: ['body'] });
        const input = this.element?.querySelector('[data-technique-search]');
        input?.focus();
        input?.setSelectionRange(selectionStart, selectionEnd);
      }, 150);
    });
    this.element.querySelector('[data-affordable-only]')?.addEventListener('change', (e) => {
      this.affordableOnly = e.target.checked;
      this.render({ parts: ['body'] });
    });
  }
  queueDraft() {
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () =>
        this.saveDraft().catch((e) => {
          this.error = e.message;
          this.render();
        }),
      400,
    );
  }
  async saveDraft() {
    if (!this.actor.isOwner || this.actor.system.creationState?.initialized) return;
    this.savingDraft = true;
    try {
      await this.actor.update({ 'system.creationState.draft': JSON.parse(JSON.stringify(this.profile)) });
    } finally {
      this.savingDraft = false;
    }
  }
  async run(task) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    clearTimeout(this.timer);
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
  static async step(event, target) {
    if (this.busy) return;
    clearTimeout(this.timer);
    await this.saveDraft();
    this.stepId = target.dataset.step;
    this.render();
  }
  static async rollTable(event, target) {
    await this.run(async () => {
      const key = target.dataset.table,
        table = CREATION_TABLES[key];
      if (!table) throw Error('Unknown creation table.');
      const roll = await new Roll('1d100').evaluate(),
        value = tableResult(key, roll.total);
      this.profile[key] =
        key === 'profession'
          ? (this.catalogue.find((e) => e.type === 'profession' && e.name === value)?.uuid ?? '')
          : value;
      this.profile.rollHistory ??= [];
      this.profile.rollHistory.push({
        label: table.label,
        total: roll.total,
        result: value,
        page: table.page,
      });
      await roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        flavor: `${table.label}: ${value} (EoC PDF p.${table.page})`,
      });
      await this.saveDraft();
    });
  }
  static async rollAttributes() {
    await this.run(async () => {
      this.profile.values = [];
      for (let i = 0; i < 7; i++) {
        const roll = await new Roll('2d10+35').evaluate();
        this.profile.values.push(roll.total);
      }
      this.profile.assignments = Object.fromEntries(
        Object.keys(ATTRIBUTES).map((key, index) => [key, index]),
      );
      this.profile.rollHistory ??= [];
      this.profile.rollHistory.push({
        label: 'Primary Attributes (2d10+35 each)',
        result: this.profile.values.join(', '),
        page: 19,
      });
      await this.saveDraft();
    });
  }
  static async initialize() {
    await this.run(async () => {
      await initializeCharacter(this.actor, this.profile, this.catalogue);
      this.stepId = 'advances';
    });
  }
  static async buy(event, target) {
    await this.run(() =>
      buyAdvance(
        this.actor,
        { professionId: target.dataset.profession, group: target.dataset.group, index: target.dataset.index },
        this.catalogue,
      ),
    );
  }
  static async learn(event, target) {
    await this.run(() => buyAdvance(this.actor, { techniqueUuid: target.dataset.uuid }, this.catalogue));
  }
  static async view(event, target) {
    this.catalogue.find((e) => e.uuid === target.dataset.uuid)?.document.sheet.render(true);
  }
  static async heritage() {
    this.actor.items.find((i) => i.type === 'heritage')?.sheet.render(true);
  }
  static async finish() {
    await this.run(async () => {
      await this.actor.update({ 'system.creationState.completed': true });
    });
  }
  static async award() {
    const value = Number(this.element.querySelector('[data-xp-award]')?.value);
    await this.run(() => awardCreationXP(this.actor, value));
  }
  static async refresh() {
    await this.run(async () => {
      this.catalogue = await creationCatalogue();
    });
  }
  async _onClose(options) {
    clearTimeout(this.timer);
    clearTimeout(this.searchTimer);
    await this.saveDraft();
    open.delete(this.actor.uuid);
    return super._onClose?.(options);
  }
}
export function openCharacterCreation(actor) {
  if (!actor?.isOwner || actor.type !== 'character') return;
  let app = open.get(actor.uuid);
  if (!app) {
    app = new EocCharacterCreation(actor);
    open.set(actor.uuid, app);
  }
  return app.render(true);
}
