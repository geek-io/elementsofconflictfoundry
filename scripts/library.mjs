import { matchesLibrary, libraryFacets } from './library-filters.mjs?v=0.4.0';
import { SYSTEM_ID, PHYSICAL_TYPES, JUTSU_TYPES } from './config.mjs?v=0.4.0';
import { abilityTooltipHtml } from './tooltips.mjs?v=0.4.0';
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
/** How many matches are listed at a time. */
const PAGE = 100;
/** The compendium's name without the system's, left out when it only repeats the Item's kind. */
function shelf(record) {
  const name = String(record.source ?? '').replace(/^EoC\s*·\s*/, ''),
    kind = game.i18n.localize(`TYPES.Item.${record.type}`);
  return name === `${kind}s` || name === kind ? '' : name;
}
export class EocLibrary extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ['eoc-ink', 'eoc-maker', 'eoc-library'],
    window: { title: 'EoC Compendium Browser', resizable: true },
    position: { width: 820, height: 720 },
    actions: { add: EocLibrary.add, view: EocLibrary.view, more: EocLibrary.more },
  };
  static PARTS = {
    filters: { template: `systems/${SYSTEM_ID}/templates/library/filters.hbs` },
    results: { template: `systems/${SYSTEM_ID}/templates/library/results.hbs`, scrollable: [''] },
  };
  constructor(actor = null, category = '') {
    super();
    this.actor = actor;
    this.query = '';
    this.category = category;
    this.records = [];
    this.filters = {};
    this.shown = PAGE;
  }
  async _prepareContext(options) {
    if (!this.loaded) {
      const packs = game.packs.filter(
        (p) => p.metadata.packageName === SYSTEM_ID && p.documentName === 'Item' && p.visible,
      );
      const readIndex = async (pack) => {
        try {
          const index = await pack.getIndex({
            fields: [
              'system.tags',
              'system.weaponStyle',
              'system.qualities',
              'system.nature',
              'system.jutsuRank',
              'system.jutsuType',
              'system.category',
              'system.contentStatus',
              'system.description',
              'system.source',
              'system.chakraCost',
              'system.chakraCostText',
              'system.actionCost',
              'system.actionCostText',
              'system.duration',
              'system.durationText',
              'system.range',
              'system.rangeText',
            ],
          });
          this.records.push(
            ...index.map((entry) => ({
              ...entry,
              tooltip: abilityTooltipHtml(entry),
              pack: pack.collection,
              source: pack.metadata.label,
              uuid: `Compendium.${pack.collection}.Item.${entry._id}`,
            })),
          );
        } catch (error) {
          console.error(`${SYSTEM_ID} | Library index failed`, pack.collection, error);
        }
      };
      await Promise.all(packs.map(readIndex));
      this.loaded = true;
      this.records.sort((a, b) => a.name.localeCompare(b.name));
    }
    const scoped = this.records.filter(
      (r) =>
        !this.category ||
        (this.category === 'techniques' ? JUTSU_TYPES.includes(r.type) : r.type === this.category),
    );
    const facets = libraryFacets(scoped).filter((f) => f.choices.length);
    for (const key of Object.keys(this.filters))
      if (!facets.some((f) => f.key === key && f.choices.some((c) => c.value === this.filters[key])))
        delete this.filters[key];
    const matches = scoped.filter((r) => matchesLibrary(r, this.filters, this.query));
    return {
      ...(await super._prepareContext(options)),
      facets: facets.map((f) => ({ ...f, selected: this.filters[f.key] ?? '' })),
      query: this.query,
      category: this.category,
      categories: {
        techniques: 'All Techniques',
        ...Object.fromEntries(
          [...new Set(this.records.map((r) => r.type))]
            .sort()
            .map((type) => [type, game.i18n.localize(`TYPES.Item.${type}`)]),
        ),
      },
      records: matches.slice(0, this.shown).map((record) => ({
        ...record,
        line: [
          game.i18n.localize(`TYPES.Item.${record.type}`),
          record.system?.nature && `${record.system.nature}, Rank ${record.system.jutsuRank}`,
          shelf(record),
          record.system?.contentStatus === 'draft' && 'draft',
        ]
          .filter(Boolean)
          .join(', '),
      })),
      more: matches.length > this.shown,
      single: matches.length === 1,
      total: matches.length,
      actorName: this.actor?.name,
      editable: this.actor?.isOwner ?? false,
    };
  }
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.element.addEventListener('dragstart', (event) => {
      const row = event.target.closest?.('[data-drag-uuid]');
      if (row)
        event.dataTransfer.setData(
          'text/plain',
          JSON.stringify({ type: 'Item', uuid: row.dataset.dragUuid }),
        );
    });
  }
  _attachPartListeners(partId, root, options) {
    super._attachPartListeners(partId, root, options);
    if (partId !== 'filters') return;
    root.querySelector('[name=search]').addEventListener('input', (event) => {
      this.query = event.target.value;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.list(), 150);
    });
    root.querySelector('[name=category]').addEventListener('change', (event) => {
      this.category = event.target.value;
      this.filters = {};
      this.list(['filters', 'results']);
    });
    for (const input of root.querySelectorAll('[data-facet]'))
      input.addEventListener('change', (event) => {
        this.filters[input.dataset.facet] = event.target.value;
        this.list();
      });
  }
  /** List the matches from the top. The search box is left alone while someone types in it. */
  async list(parts = ['results']) {
    if (!this.rendered) return;
    this.shown = PAGE;
    await this.render({ parts });
    const results = this.element?.querySelector('.results');
    if (results) results.scrollTop = 0;
  }
  async close(options) {
    clearTimeout(this.timer);
    return super.close(options);
  }
  static more() {
    this.shown += PAGE;
    return this.render({ parts: ['results'] });
  }
  static async view(event, target) {
    const doc = await fromUuid(target.dataset.uuid);
    doc?.sheet.render(true);
  }
  static async add(event, target) {
    if (!this.actor?.isOwner || target.disabled) return;
    // A second press while the first is being saved would add the Item twice.
    target.disabled = true;
    try {
      await this.addToActor(target.dataset.uuid);
    } finally {
      target.disabled = false;
    }
  }
  async addToActor(uuid) {
    const doc = await fromUuid(uuid);
    if (!doc) return;
    const data = doc.toObject();
    delete data._id;
    if (PHYSICAL_TYPES.includes(data.type)) data.system.equipped = false;
    const [created] = await this.actor.createEmbeddedDocuments('Item', [data]);
    if (
      ['profession', 'heritage', 'ancestry'].includes(data.type) &&
      (data.type !== 'heritage' || created.system.heritageEnabled)
    )
      await this.actor.update({
        [`system.${data.type === 'profession' ? 'profession' : 'heritage'}`]: data.name,
      });
    ui.notifications.info(`Added ${doc.name} to ${this.actor.name}.`);
  }
}
export function addCompendiumBrowser(app, html) {
  const root = html instanceof HTMLElement ? html : app.element;
  if (!root || root.querySelector('.eoc-open-browser')) return;
  const header = root.querySelector('.directory-header') ?? root.querySelector('header') ?? root;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'eoc-open-browser';
  button.textContent = 'EoC Compendium Browser';
  button.addEventListener('click', () => new EocLibrary().render(true));
  header.prepend(button);
}
