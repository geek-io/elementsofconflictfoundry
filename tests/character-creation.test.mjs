import test from 'node:test';
import assert from 'node:assert/strict';
import {CREATION_TABLES,tableResult,techniqueLearningCost} from '../scripts/creation-tables.mjs';
import {initializeCharacter,buyAdvance,xpBalances,purchaseBudget} from '../scripts/creation-service.mjs';
import {conditionalBonus,editConditionalBonus,conditionalDamageFormula} from '../scripts/conditional-bonuses.mjs';
import {skillChance,secondary} from '../scripts/rules.mjs';
import {actorTestChance} from '../scripts/npc-tests.mjs';
import {ATTRIBUTES,SKILLS,SYSTEM_ID} from '../scripts/config.mjs';
import {folderOptions} from '../scripts/folder-options.mjs';
import {cleanTechniqueDescription} from '../scripts/technique-description.mjs';
import {readFile} from 'node:fs/promises';
test('all creation table rolls resolve; printed Nature boundaries and alignment overlap are explicit',()=>{
 for(const id of Object.keys(CREATION_TABLES))for(let n=1;n<=100;n++)assert.ok(tableResult(id,n));
 assert.equal(tableResult('nature',49),'Lightning');assert.equal(tableResult('nature',50),'Earth');assert.equal(tableResult('nature',89),'Undiscovered');
 assert.equal(tableResult('war',69),'Pessimism');assert.equal(tableResult('war',96),'Yearning');assert.equal(tableResult('war',97),'Vainglorious');
 assert.deepEqual([1,21,41,61,81].map(n=>tableResult('profession',n)),['Deceiver','Demolition','Infiltrator','Saboteur','Support']);
 assert.deepEqual(techniqueLearningCost({system:{jutsuRank:'C',nature:'Fire'}},'Fire'),{base:300,cost:150,discounted:true});
 assert.deepEqual(techniqueLearningCost({system:{jutsuRank:'S',nature:'Fire'}},'Fire'),{base:600,cost:300,discounted:true});
 assert.equal(techniqueLearningCost({system:{jutsuRank:'B',nature:'Wind'}},'Fire').cost,400);
 assert.equal(techniqueLearningCost({system:{jutsuRank:'A',nature:'Wind'}},'Fire').cost,500);
 assert.equal(techniqueLearningCost({system:{jutsuRank:'',nature:'Fire'}},'Fire'),null);
 assert.equal(techniqueLearningCost({system:{jutsuRank:'E',nature:'Neutral'}},'Undiscovered').cost,100);
});
test('folder picker orders parents before children and excludes other document types',()=>{
 const rows=folderOptions([{id:'child',name:'Techniques',type:'Item',folder:{id:'root'}},{id:'root',name:'EoC',type:'Item'},{id:'deep',name:'Ninjutsu',type:'Item',folder:'child'},{id:'actor',name:'NPCs',type:'Actor'}],'Item');
 assert.deepEqual(rows.map(r=>r.id),['root','child','deep']);assert.deepEqual(rows.map(r=>r.depth),[0,1,2]);assert.equal(rows[2].path,'EoC / Techniques / Ninjutsu');
});
test('conditional bonuses toggle independently of Active Effects and respect skill/attribute scope and cap',async()=>{
 const system={attributes:{brawn:40,willpower:40},skills:{athletics:1,ninjutsu:0},conditionalBonuses:[{id:'rain',name:'Rain',target:'athletics',value:20,enabled:true},{id:'fear',name:'Fear',target:'attribute:brawn',value:-10,enabled:true},{id:'inactive',target:'all',value:50,enabled:false}]};
 assert.equal(conditionalBonus(system,'athletics'),10);assert.equal(conditionalBonus(system,'ninjutsu'),0);assert.equal(skillChance(system,'athletics').chance,60);
 assert.equal(actorTestChance({type:'npc',system},'athletics',0,0,{item:{system:{testChance:55}}}).chance,65);
 const actor={isOwner:true,system,update:async data=>{system.conditionalBonuses=data['system.conditionalBonuses'];}};
 await editConditionalBonus(actor,{id:'rain',field:'enabled',value:false});assert.equal(skillChance(system,'athletics').chance,40);
 await assert.rejects(editConditionalBonus(actor,{id:'fear',field:'value',value:1000}),/valid/);
});
test('Technique descriptions retain rules but remove populated metadata and outcome sections',()=>{
 const s={jutsuType:'Ninjutsu',jutsuRank:'E',chakraCost:1,actionCost:0,criticalSuccess:'Extra effect',description:'<h3>Type</h3><p>Ninjutsu</p><h3>Rank</h3><p>E</p><h3>Chakra Cost</h3><p>1</p><h3>Effect</h3><p>Create a clone.</p><h3>Critical Success</h3><p>Extra effect</p>'};
 assert.equal(cleanTechniqueDescription(s),'<p>Create a clone.</p>');assert.equal(cleanTechniqueDescription({...s,description:'<p>Move up to 10 paces.</p>'}),'<p>Move up to 10 paces.</p>');
});
test('conditional Bonus/stat/damage adjustments leave base percentages untouched',()=>{
 const s={attributes:Object.fromEntries(Object.keys(ATTRIBUTES).map(k=>[k,40])),skills:{athletics:0},tier:1,conditionalBonuses:[{target:'bonus:brawn',value:1,enabled:true},{target:'secondary:damage',value:2,enabled:true},{target:'damage',value:3,enabled:true}]};
 assert.equal(secondary(s).damage,7);assert.equal(secondary(s).chakra,9);assert.equal(skillChance(s,'athletics').chance,40);assert.equal(conditionalDamageFormula({system:s},'1d6 + 4'),'(1d6 + 4) + (3)');
});
function fixture(){
 const system={attributes:Object.fromEntries(Object.keys(ATTRIBUTES).map(k=>[k,40])),bonusAdjustments:Object.fromEntries(Object.keys(ATTRIBUTES).map(k=>[k,0])),skills:Object.fromEntries(SKILLS.map(s=>[s.key,0])),experience:0,spentExperience:0,creationState:{},tier:1,chakra:{value:0,max:8},secondary:{techniqueLimit:7},chakraNature:''};
 const items=[];items.get=id=>items.find(i=>i.id===id);items.contents=items;
 const actor={name:'New Shinobi',isOwner:true,type:'character',system,items,_source:{system:structuredClone(system)},update:async changes=>{
  if(actor.failSave){actor.failSave=false;throw Error('save failed');}
  if(changes.system){Object.assign(system,structuredClone(changes.system));actor._source.system=structuredClone(system);}
  for(const [key,value] of Object.entries(changes)){if(key==='name')actor.name=value;if(!key.startsWith('system.'))continue;const parts=key.split('.').slice(1);for(const target of [system,actor._source.system]){let node=target;for(const part of parts.slice(0,-1))node=node[part]??={};node[parts.at(-1)]=structuredClone(value);}}
  system.secondary=secondary(system,items);system.chakra.max=system.secondary.chakra;
 },createEmbeddedDocuments:async(type,data)=>data.map(d=>{const item={...structuredClone(d),id:'item'+items.length,parent:actor,update:async changes=>{if(changes['system.advances'])item.system.advances=structuredClone(changes['system.advances']);}};items.push(item);return item;}),deleteEmbeddedDocuments:async(type,ids)=>{for(const id of ids){const i=items.findIndex(i=>i.id===id);if(i>=0)items.splice(i,1);}}};
 return actor;
}
test('creation and purchasing track General/restricted XP, apply advances once, enforce limits, and rollback saves',async()=>{
 globalThis.foundry={utils:{randomID:()=>String(Math.random())}};
 const records=JSON.parse(await readFile('data/book-professions.json','utf8'));
 const catalogue=records.map(r=>({name:r.name,type:r.type,uuid:`Compendium.${SYSTEM_ID}.${r.type==='profession'?'eoc-professions':r.type==='talent'?'eoc-talents':'eoc-specialist-traits'}.Item.${r._id}`,system:r.system,document:{uuid:`Compendium.${SYSTEM_ID}.${r.type==='profession'?'eoc-professions':r.type==='talent'?'eoc-talents':'eoc-specialist-traits'}.Item.${r._id}`,toObject:()=>structuredClone(r)}}));
 const actor=fixture(),profession=catalogue.find(e=>e.name==='Support');
 await initializeCharacter(actor,{name:'Test Shinobi',values:[40,41,42,43,44,45,46],profession:profession.uuid,nature:'Undiscovered'},catalogue);
 assert.equal(actor.system.attributes.intelligence,49);assert.equal(actor.system.shonen,2);assert.equal(actor.items.filter(i=>i.type==='trait').length,1);
 assert.deepEqual(xpBalances(actor),{gained:1500,spent:100,total:1400,restricted:500,general:900});
 await assert.rejects(initializeCharacter(actor,{},catalogue),/already/);
 const owned=actor.items.find(i=>i.type==='profession');
 await Promise.allSettled([buyAdvance(actor,{professionId:owned.id,group:'skills',index:'0'},catalogue),buyAdvance(actor,{professionId:owned.id,group:'skills',index:'0'},catalogue)]);
 assert.equal(actor.system.skills.chakraControl,1);assert.equal(actor.system.spentExperience,200);assert.equal(owned.system.advances.skills[0].completed,true);
 await buyAdvance(actor,{professionId:owned.id,group:'bonuses',index:'0'},catalogue);assert.equal(actor.system.bonusAdjustments.agility,1);
 await buyAdvance(actor,{professionId:owned.id,group:'talents',index:'0'},catalogue);assert.ok(actor.items.some(i=>i.name==='Polymath'));
 const record={name:'Test Fire',type:'technique',system:{jutsuRank:'E',nature:'Fire'}},doc={uuid:'Item.tech',toObject:()=>structuredClone(record)};catalogue.push({...record,uuid:doc.uuid,document:doc});
 await buyAdvance(actor,{techniqueUuid:doc.uuid},catalogue);assert.equal(xpBalances(actor).restricted,400);assert.equal(xpBalances(actor).general,600);
 await assert.rejects(buyAdvance(actor,{techniqueUuid:doc.uuid},catalogue),/already knows/);
 const second={...record,name:'Second Fire'},secondDoc={uuid:'Item.second',toObject:()=>structuredClone(second)};catalogue.push({...second,uuid:secondDoc.uuid,document:secondDoc});actor.system.secondary.techniqueLimit=1;
 await assert.rejects(buyAdvance(actor,{techniqueUuid:secondDoc.uuid},catalogue),/limit reached/);actor.system.secondary.techniqueLimit=7;
 const spent=actor.system.spentExperience;actor.failSave=true;
 await assert.rejects(buyAdvance(actor,{professionId:owned.id,group:'skills',index:'1'},catalogue),/save failed/);
 assert.equal(actor.system.spentExperience,spent);assert.equal(owned.system.advances.skills[1].completed,false);
 actor.system.experience=actor.system.spentExperience+400;assert.throws(()=>purchaseBudget(actor,100),/eligible/);
});
test('draft Techniques cannot be learned until configured',async()=>{
 globalThis.foundry={utils:{randomID:()=>String(Math.random())}};
 const actor=fixture();actor.system.experience=1000;
 for(const [uuid,system] of [['Item.draftA',{jutsuRank:'E',nature:'Fire',configured:false}],['Item.draftB',{jutsuRank:'E',nature:'Fire',contentStatus:'draft'}]]){
  const record={name:uuid,type:'technique',system},doc={uuid,toObject:()=>structuredClone(record)};
  await assert.rejects(buyAdvance(actor,{techniqueUuid:uuid},[{...record,uuid,document:doc}]),/still a draft/);
 }
 assert.equal(actor.system.spentExperience,0);assert.equal(actor.items.filter(i=>i.type==='technique').length,0);
});
test('manifest opens the system socket used by pools, rerolls, damage, and clones',async()=>{
 const manifest=JSON.parse(await readFile('system.json','utf8'));
 for(const file of ['pools','rerolls','damage','clones'])assert.match(await readFile(`scripts/${file}.mjs`,'utf8'),/game\.socket\.emit\(`system\.\$\{SYSTEM_ID\}`/);
 assert.equal(manifest.socket,true);
});

// --- Charactermancer -------------------------------------------------------
import {
  newDraft,
  normalizeDraft,
  summarizeDraft,
  togglePurchase,
  reconcileDraft,
  advanceBlocker,
  techniqueBlocker,
  startingEquipmentText,
  applyDraftToActor,
} from '../scripts/charactermancer-draft.mjs';
import { heritageNatureRules, techniqueProhibited } from '../scripts/creation-tables.mjs';

async function charactermancerCatalogue() {
  const entry = (record, pack, index) => {
    const uuid = `Compendium.${SYSTEM_ID}.${pack}.Item.${record._id ?? pack + index}`;
    return { name: record.name, type: record.type, uuid, system: record.system, document: { uuid, toObject: () => structuredClone(record) } };
  };
  const read = async (file) => {
    const data = JSON.parse(await readFile(file, 'utf8'));
    return Array.isArray(data) ? data : (data.items ?? data.heritages);
  };
  const packOf = { profession: 'eoc-professions', talent: 'eoc-talents', trait: 'eoc-specialist-traits' };
  return [
    ...(await read('data/book-professions.json')).map((r, i) => entry(r, packOf[r.type], i)),
    ...(await read('data/expansions/heritages.json')).map((r, i) => entry(r, 'eoc-heritages', i)),
    ...(await read('data/book-techniques.json')).map((r, i) => entry(r, 'eoc-book-techniques', i)),
    ...(await read('data/expansions/jutsu.json')).map((r, i) => entry(r, 'eoc-book-techniques', 'x' + i)),
  ];
}
const pick = (catalogue, type, start) => catalogue.find((e) => e.type === type && e.name.startsWith(start));
function completeDraft(catalogue) {
  const draft = newDraft();
  Object.assign(draft, {
    name: 'Aiko',
    profession: pick(catalogue, 'profession', 'Support').uuid,
    heritage: pick(catalogue, 'heritage', 'Iburi').uuid,
    values: [40, 41, 42, 43, 44, 45, 46],
    war: 'Chaos',
    peace: 'Duty',
  });
  reconcileDraft(draft, catalogue, 'heritage');
  return draft;
}

test('Heritage text sets Chakra Nature affinity, discount, and prohibited Natures', async () => {
  const catalogue = await charactermancerCatalogue();
  const yuki = pick(catalogue, 'heritage', 'Yuki'),
    iburi = pick(catalogue, 'heritage', 'Iburi'),
    pure = pick(catalogue, 'heritage', 'Child of the Pure Lands');
  assert.deepEqual(heritageNatureRules(yuki.system), { affinities: ['Ice'], prohibited: ['Fire'] });
  assert.deepEqual(heritageNatureRules(iburi.system), { affinities: ['Smoke'], prohibited: ['Wind'] });
  assert.deepEqual(heritageNatureRules(pure.system), { affinities: [], prohibited: [] });
  assert.deepEqual(heritageNatureRules(undefined), { affinities: [], prohibited: [] });
  const ice = { system: { jutsuRank: 'B', nature: 'Ice' } };
  assert.deepEqual(techniqueLearningCost(ice, 'Water'), { base: 400, cost: 400, discounted: false });
  assert.deepEqual(techniqueLearningCost(ice, 'Water', ['Ice']), { base: 400, cost: 200, discounted: true });
  assert.equal(techniqueLearningCost({ system: { jutsuRank: 'E', nature: 'Ice-Release' } }, 'Ice').cost, 50);
  assert.equal(techniqueProhibited({ system: { nature: 'Fire' } }, ['Fire']), 'Fire');
  assert.equal(techniqueProhibited({ system: { nature: 'Wind' } }, ['Fire']), null);
});

test('Charactermancer draft follows the book steps, XP, and limits without touching an Actor', async () => {
  const catalogue = await charactermancerCatalogue();
  const empty = summarizeDraft(newDraft(), catalogue);
  assert.equal(empty.complete, false);
  assert.match(empty.problems[0], /Step 1/);
  assert.deepEqual(empty.xp, { total: 1000, spent: 100, general: 900, restricted: 0, restrictedTotal: 0, remaining: 900 });

  const draft = completeDraft(catalogue);
  assert.equal(draft.nature, 'Smoke', 'Iburi grants Smoke without a roll');
  let s = summarizeDraft(draft, catalogue);
  assert.deepEqual(s.problems, []);
  assert.equal(s.attributes.intelligence, 49, 'Support adds +5 Intelligence to roll 44');
  assert.equal(s.bonuses.intelligence, 3, 'tens digit 4, Iburi -1');
  assert.equal(s.secondary.techniqueLimit, 6);
  assert.equal(s.secondary.chakraMax, s.bonuses.brawn + s.bonuses.willpower);
  assert.match(startingEquipmentText(s.profession), /\S/);

  // Advances: 100 XP each, one rank per Skill, refund by toggling.
  assert.equal(togglePurchase(draft, catalogue, { kind: 'skills', index: '0' }), null);
  assert.equal(togglePurchase(draft, catalogue, { kind: 'bonuses', index: '0' }), null);
  assert.equal(togglePurchase(draft, catalogue, { kind: 'talents', index: '0' }), null);
  s = summarizeDraft(draft, catalogue);
  assert.equal(s.xp.general, 600);
  assert.equal(togglePurchase(draft, catalogue, { kind: 'skills', index: '0' }), null);
  assert.equal(summarizeDraft(draft, catalogue).xp.general, 700, 'toggling again refunds');

  // Techniques: drafts and prohibited Natures are refused; prices follow rank.
  const technique = (filter) => catalogue.find((e) => e.type === 'technique' && filter(e));
  const wind = technique((e) => e.system.nature === 'Wind' && e.system.configured !== false);
  assert.match(techniqueBlocker(draft, catalogue, wind.uuid), /cannot learn Wind/);
  const iceDraft = technique((e) => e.system.nature === 'Ice' && e.system.configured === false);
  assert.match(techniqueBlocker(draft, catalogue, iceDraft.uuid), /Draft Technique/);
  const fireC = technique((e) => e.system.nature === 'Fire' && e.system.jutsuRank === 'C' && e.system.configured !== false);
  assert.equal(togglePurchase(draft, catalogue, { kind: 'technique', uuid: fireC.uuid }), null);
  assert.equal(summarizeDraft(draft, catalogue).xp.general, 400);
  assert.equal(togglePurchase(draft, catalogue, { kind: 'technique', uuid: fireC.uuid }), null, 'forget refunds');

  // Undiscovered: 500 Technique-only XP is spent first and cannot buy advances.
  const plain = completeDraft(catalogue);
  plain.heritage = pick(catalogue, 'heritage', 'Aburame').uuid;
  reconcileDraft(plain, catalogue, 'heritage');
  assert.equal(plain.nature, '', 'a Heritage-only Nature is cleared when the Heritage changes');
  plain.nature = 'Undiscovered';
  togglePurchase(plain, catalogue, { kind: 'technique', uuid: fireC.uuid });
  s = summarizeDraft(plain, catalogue);
  assert.deepEqual([s.xp.general, s.xp.restricted, s.xp.total], [900, 200, 1500]);
  for (let i = 0; i < 9; i++) assert.equal(togglePurchase(plain, catalogue, { kind: i < 7 ? 'bonuses' : 'talents', index: String(i < 7 ? i : i - 7) }), null);
  assert.match(advanceBlocker(plain, catalogue, 'skills', '0'), /Not enough General XP/);

  // Matching Nature halves the price.
  plain.nature = 'Fire';
  assert.equal(summarizeDraft(plain, catalogue).techniques[0].cost, 150);

  // Child of the Pure Lands: three +1 and three -1 on six different Bonuses.
  const pure = completeDraft(catalogue);
  pure.heritage = pick(catalogue, 'heritage', 'Child of the Pure Lands').uuid;
  reconcileDraft(pure, catalogue, 'heritage');
  pure.nature = 'Water';
  assert.match(summarizeDraft(pure, catalogue).problems.join(' '), /three different Bonuses/);
  pure.heritageChoices = { plus: ['intelligence', 'brawn', 'willpower'], minus: ['combat', 'agility', 'fellowship'] };
  s = summarizeDraft(pure, catalogue);
  assert.deepEqual(s.problems, []);
  assert.equal(s.bonuses.intelligence, 5);
  assert.equal(s.bonuses.combat, 3);

  // Changing Profession drops its advances but keeps Techniques; saved drafts survive JSON.
  plain.profession = pick(catalogue, 'profession', 'Deceiver').uuid;
  reconcileDraft(plain, catalogue, 'profession');
  assert.deepEqual(plain.purchases.map((p) => p.kind), ['technique']);
  assert.deepEqual(normalizeDraft(JSON.parse(JSON.stringify(plain))), plain);
  assert.equal(normalizeDraft({ name: 'Old' }).purchases.length, 0);
});

test('exporting a Charactermancer draft builds the Actor through the purchase service', async () => {
  globalThis.foundry = { utils: { randomID: () => String(Math.random()) } };
  const catalogue = await charactermancerCatalogue();
  const draft = completeDraft(catalogue);
  draft.heritage = pick(catalogue, 'heritage', 'Aburame').uuid;
  reconcileDraft(draft, catalogue, 'heritage');
  draft.nature = 'Fire';
  Object.assign(draft, { nindo: 'Never retreat.', village: 'Leaf', background: 'Orphan.', equipmentNotes: 'Two kunai.' });
  const fire = catalogue.find((e) => e.type === 'technique' && e.system.nature === 'Fire' && e.system.jutsuRank === 'E' && e.system.configured !== false);
  for (const purchase of [{ kind: 'skills', index: '0' }, { kind: 'skills', index: '1' }, { kind: 'bonuses', index: '0' }, { kind: 'talents', index: '0' }, { kind: 'technique', uuid: fire.uuid }])
    assert.equal(togglePurchase(draft, catalogue, purchase), null);
  const expected = summarizeDraft(draft, catalogue);

  const incomplete = fixture();
  await assert.rejects(applyDraftToActor(incomplete, { ...draft, name: '' }, catalogue), /name your character/);
  assert.equal(incomplete.items.length, 0);

  const actor = fixture();
  await applyDraftToActor(actor, draft, catalogue);
  assert.equal(actor.name, 'Aiko');
  assert.equal(actor.system.experience, 1000);
  assert.equal(actor.system.spentExperience, expected.xp.spent);
  assert.equal(actor.system.spentExperience, 100 + 400 + 50);
  assert.equal(actor.system.attributes.intelligence, expected.attributes.intelligence);
  assert.equal(actor.system.chakraNature, 'Fire');
  assert.equal(actor.system.shonen, 2);
  assert.equal(actor.system.village, 'Leaf');
  assert.match(actor.system.nindo, /^Never retreat\.\nWar: Chaos; Peace: Duty/);
  assert.match(actor.system.notes, /Two kunai/);
  assert.equal(actor.system.creationState.completed, true);
  assert.equal(actor.system.creationState.ledger.length, 6, 'Specialist Trait plus five purchases');
  assert.deepEqual(actor.items.map((i) => i.type).sort(), ['heritage', 'profession', 'talent', 'technique', 'trait']);
  assert.equal(actor.items.find((i) => i.type === 'heritage').system.heritageEnabled, true);
  assert.equal(actor.system.chakra.value, actor.system.chakra.max);
});

test('learning quote for a dropped Technique applies discounts, limits, and XP', async () => {
  globalThis.foundry = { utils: { randomID: () => String(Math.random()) } };
  const { learningQuote } = await import('../scripts/creation-service.mjs');
  const actor = fixture();
  actor.system.experience = 250;
  actor.system.chakraNature = 'Fire';
  const technique = (name, system) => ({ name, type: 'technique', system });
  assert.deepEqual(learningQuote(actor, technique('A', { jutsuRank: 'C', nature: 'Fire' })), { base: 300, cost: 150, discounted: true, blocker: null });
  assert.match(learningQuote(actor, technique('B', { jutsuRank: 'C', nature: 'Wind' })).blocker, /Not enough XP \(250 available\)/);
  assert.match(learningQuote(actor, technique('C', { jutsuRank: 'E', configured: false })).blocker, /draft/);
  assert.match(learningQuote(actor, technique('D', { jutsuRank: '' })).blocker, /no rank price/);
  actor.items.push({ type: 'technique', name: 'Known One', system: {} });
  assert.match(learningQuote(actor, technique('known one', { jutsuRank: 'E' })).blocker, /already knows/);
  actor.system.secondary.techniqueLimit = 1;
  assert.match(learningQuote(actor, technique('E', { jutsuRank: 'E' })).blocker, /limit reached/);
  actor.system.secondary.techniqueLimit = 7;
  actor.items.push({ type: 'heritage', name: 'Yuki', system: { heritageEnabled: true, boons: [{ tier: 1, description: 'You gain the Chakra Nature Affinity for Ice (you do not roll for Affinity).' }], banes: [{ tier: 1, description: 'You are incapable of learning techniques of the Fire Chakra Nature.' }] } });
  assert.equal(learningQuote(actor, technique('F', { jutsuRank: 'D', nature: 'Ice' })).cost, 100);
  assert.match(learningQuote(actor, technique('G', { jutsuRank: 'E', nature: 'Fire' })).blocker, /cannot learn Fire/);
});

test('tooltips describe Items, Skills, and Attributes from their own data', async () => {
  const { itemTooltipHtml, skillTooltipHtml, attributeTooltipHtml, STAT_TOOLTIPS } = await import('../scripts/item-tooltips.mjs');
  const { SKILLS, SKILL_DESCRIPTIONS, TIERS } = await import('../scripts/config.mjs');
  const { skillChance } = await import('../scripts/rules.mjs');
  assert.deepEqual(SKILLS.filter((s) => !SKILL_DESCRIPTIONS[s.key]), [], 'every Skill has its p.10 description');
  assert.deepEqual(TIERS.map((t) => [t.value, t.label]), [[1, 'Genin'], [2, 'Chunin'], [3, 'Jonin']]);
  const weapon = itemTooltipHtml({ name: 'Kunai', type: 'weapon', system: { skill: 'bukijutsu', damageFormula: '1d6+4', range: 'Short', qualities: 'Finesse, Light', quantity: 2, encumbrance: 1, description: '<p>A throwing <b>knife</b>.</p>' } });
  for (const text of ['Kunai', 'attacks with Bukijutsu', 'Damage 1d6+4 · Range Short', 'Qty 2 · ENC 1', 'Finesse:', 'Light:', 'A throwing knife.']) assert.ok(weapon.includes(text), text);
  assert.ok(!weapon.includes('<b>'), 'description HTML is flattened');
  assert.match(itemTooltipHtml({ name: 'Vest', type: 'armor', system: { armorBonus: 2 } }), /Damage Threshold \+2/);
  assert.match(itemTooltipHtml({ name: '<script>', type: 'gear', system: {} }), /&lt;script&gt;/);
  const heritage = itemTooltipHtml({ name: 'Yuki', type: 'heritage', system: { modifiers: [{ attribute: 'agility', value: 1 }], boons: [{ tier: 1, description: 'Ice affinity.' }, { tier: 3, description: 'Jonin only.' }], banes: [] } });
  assert.match(heritage, /\+1 Agility Bonus/);
  assert.match(heritage, /Genin Boon: Ice affinity\./);
  assert.ok(!heritage.includes('Jonin only'));
  assert.match(itemTooltipHtml({ name: 'T', type: 'technique', system: { jutsuType: 'Ninjutsu', jutsuRank: 'C', nature: 'Fire', duration: 'Instantaneous', range: 'Short', description: '<p>Burn.</p>' } }), /C-Rank · Fire/);
  const system = { attributes: { agility: 44 }, skills: { stealth: 2, skullduggery: 0 }, perilState: 3 };
  const stealth = skillTooltipHtml(SKILLS.find((s) => s.key === 'stealth'), skillChance(system, 'stealth'));
  for (const text of ['Ambush, hide, sneak and spy.', 'Agility · Common skill', 'Peril is ignoring 2 of 2 Ranks.', 'PDF p.10']) assert.ok(stealth.includes(text), text);
  assert.match(skillTooltipHtml(SKILLS.find((s) => s.key === 'skullduggery'), skillChance(system, 'skullduggery')), /Disadvantage/);
  assert.match(attributeTooltipHtml('agility', { value: 44, bonus: 4 }), /44% · Bonus 4[\s\S]*Coordination/);
  for (const key of ['tier', 'chakra', 'damageThreshold', 'perilThreshold', 'initiative', 'movement', 'techniqueLimit', 'actions', 'dodge', 'parry', 'xp', 'plotArmor', 'damageTrack', 'perilTrack', 'encumbrance']) assert.ok(STAT_TOOLTIPS[key]?.includes('eoc-tooltip-title'), key);
});

test('Heritages are grouped by their document section and drafts are hidden', async () => {
  const { groupHeritages, heritageOptionGroups, isDraftHeritage, primaryNature } = await import('../scripts/creation-tables.mjs');
  const records = JSON.parse(await readFile(new URL('../data/expansions/heritages.json', import.meta.url), 'utf8'));
  const entries = records.map((r, i) => ({ uuid: `h${i}`, name: r.name, type: 'heritage', system: r.system }));
  const drafts = entries.filter(isDraftHeritage).map((e) => e.name);
  assert.ok(drafts.includes('Hatake') && drafts.includes('Yuki - Descendants of Frigid Gloom'));
  const rows = groupHeritages(entries);
  assert.equal(rows.length, entries.length - drafts.length);
  assert.ok(!rows.some((row) => drafts.includes(row.label)), 'no draft Heritage is offered');
  const groups = heritageOptionGroups(entries, entries.find((e) => e.name.startsWith('Uchiha')).uuid);
  assert.deepEqual(groups.map((g) => g.label), ['', 'Cursed Blood Heritages', 'Konoha Heritages']);
  assert.deepEqual(groups[0].options.map((o) => o.label), ['Child of the Pure Lands (No Heritage)', 'Iburi - Descendant of Wisps & Smoke']);
  assert.equal(groups[1].options.length, 2);
  assert.deepEqual(groups[2].options.filter((o) => o.selected).map((o) => o.label), ['Uchiha - Scion of Pathos']);
  assert.deepEqual(['Fire', 'Ice-Release', 'Water / Wind', 'Undiscovered', ''].map(primaryNature), ['fire', 'ice', 'water', '', '']);
});

test('the Charactermancer catalogue skips draft Heritages and world-only Items', async () => {
  const { creationCatalogue } = await import('../scripts/creation-service.mjs');
  const doc = (uuid, name, type, system = {}) => ({ uuid, name, type, system, visible: true, toObject: () => ({ name, type, system }) });
  const pack = { metadata: { packageName: SYSTEM_ID, name: 'eoc-professions' }, visible: true, documentName: 'Item', getDocuments: async () => [doc('Compendium.p.1', 'Demolition', 'profession'), doc('Compendium.p.2', 'Medic', 'profession')] };
  const heritages = { metadata: { packageName: SYSTEM_ID, name: 'eoc-heritages' }, visible: true, documentName: 'Item', getDocuments: async () => [doc('Compendium.h.1', 'Hatake', 'heritage', { contentStatus: 'draft' }), doc('Compendium.h.2', 'Nara', 'heritage', { contentStatus: 'ready' })] };
  const previous = { game: globalThis.game, foundry: globalThis.foundry };
  globalThis.foundry ??= { utils: { deepClone: structuredClone } };
  globalThis.game = { user: { isGM: true }, items: { contents: [doc('Item.w1', 'Test Profession', 'profession'), doc('Item.w2', 'Medic', 'profession')] }, packs: [pack, heritages] };
  try {
    const names = (list) => list.map((e) => `${e.name}@${e.uuid.split('.')[0]}`);
    assert.deepEqual(names(await creationCatalogue({ worldExtras: false })), ['Demolition@Compendium', 'Medic@Item', 'Nara@Compendium']);
    assert.deepEqual(names(await creationCatalogue()), ['Demolition@Compendium', 'Medic@Item', 'Nara@Compendium', 'Test Profession@Item']);
  } finally {
    globalThis.game = previous.game;
    globalThis.foundry = previous.foundry;
  }
});

test('starting equipment: kit Items are matched, ryo is budgeted, and purchases export as Inventory', async () => {
  const { newDraft, startingRyo, startingKit, equipmentPrice, summarizeGear, changeGear, gearItemData, summarizeDraft, reconcileDraft } = await import('../scripts/charactermancer-draft.mjs');
  const professions = JSON.parse(await readFile(new URL('../data/book-professions.json', import.meta.url), 'utf8'));
  const trappings = (await import('../data/basic-trappings.mjs')).default;
  const catalogue = [...professions, ...trappings].map((r, i) => ({ uuid: `c${i}`, name: r.name, type: r.type, system: r.system }));
  const profession = catalogue.find((e) => e.type === 'profession' && e.name === 'Saboteur');
  const item = (name) => catalogue.find((e) => e.name === name && e.type !== 'profession');
  assert.equal(startingRyo(profession), 50000, 'the amount printed in the Starting Equipment text');
  assert.equal(startingRyo({ system: { description: '' } }), 5000);
  assert.equal(equipmentPrice(item('Kunai')) > 0, true);
  assert.equal(equipmentPrice(item('Unarmed Strike')), null);
  const kit = startingKit(profession, catalogue);
  assert.deepEqual(
    kit.filter((part) => part.entry).map((part) => [part.entry.name, part.quantity]),
    [['Shuriken', 20], ['Kunai', 10], ['Survival Kit', 1], ['Soldier Pill', 1], ['Blood Clotting Pill', 2]],
  );
  assert.equal(kit.filter((part) => !part.entry && !part.ryo).length, 3, 'clothing and two weapon choices stay as text');
  assert.equal(kit.filter((part) => part.ryo).length, 1);
  const draft = { ...newDraft(), profession: profession.uuid };
  const cheap = catalogue.filter((e) => e.type !== 'profession' && equipmentPrice(e) !== null).sort((a, b) => equipmentPrice(a) - equipmentPrice(b))[0];
  const costly = catalogue.find((e) => equipmentPrice(e) > 50000);
  assert.equal(changeGear(draft, catalogue, { uuid: cheap.uuid }), null);
  assert.equal(changeGear(draft, catalogue, { uuid: cheap.uuid }), null);
  assert.match(changeGear(draft, catalogue, { uuid: costly.uuid }), /Not enough ryo/);
  assert.equal(changeGear(draft, catalogue, { uuid: costly.uuid, free: true }), null, 'a kit choice costs no ryo');
  assert.match(changeGear(draft, catalogue, { uuid: item('Unarmed Strike').uuid }), /no price/);
  let gear = summarizeGear(draft, catalogue, profession);
  assert.equal(gear.spent, equipmentPrice(cheap) * 2);
  assert.equal(gear.left, 50000 - gear.spent);
  assert.deepEqual(gear.lines.map((line) => [line.quantity, line.free]), [[2, false], [1, true]]);
  const data = gearItemData({ ...gear, lines: [...gear.lines, { entry: item('Kunai'), quantity: 5 }] });
  assert.equal(data.find((d) => d.name === 'Kunai').system.quantity, 15, 'kit and bought stacks merge');
  assert.equal(data.find((d) => d.name === cheap.name).system.quantity, 2);
  assert.ok(data.every((d) => !('_id' in d)));
  changeGear(draft, catalogue, { uuid: cheap.uuid, delta: -2 });
  assert.equal(draft.gear.length, 1);
  draft.gear.push({ uuid: costly.uuid, name: costly.name, quantity: 1, free: false });
  assert.ok(summarizeDraft(draft, catalogue).problems.some((p) => /overspent by \d+ ryo/.test(p)));
  reconcileDraft(draft, catalogue, 'profession');
  assert.deepEqual(draft.gear.map((row) => row.free), [false], 'kit choices reset with the Profession');
});

test('a world copy of a compendium Heritage keeps its compendium heading', async () => {
  const { heritageGroup } = await import('../scripts/creation-tables.mjs');
  assert.equal(heritageGroup({ name: 'Akimichi - Thousand-Ton Terrors', system: { category: 'Core' }, packCategory: 'Hidden Leaf' }), 'Konoha Heritages');
  assert.equal(heritageGroup({ name: 'Akimichi - Thousand-Ton Terrors', system: { category: '' } }), '');
});

test('Uzumaki add their Intelligence Bonus to the Chakra Pool, on the sheet and in the Charactermancer', async () => {
  const { heritageChakraAttributes, secondary } = await import('../scripts/rules.mjs');
  const { newDraft, summarizeDraft } = await import('../scripts/charactermancer-draft.mjs');
  const records = JSON.parse(await readFile(new URL('../data/expansions/heritages.json', import.meta.url), 'utf8'));
  const uzumaki = records.find((r) => r.name.startsWith('Uzumaki')), nara = records.find((r) => r.name.startsWith('Nara'));
  assert.deepEqual(heritageChakraAttributes(uzumaki.system, 1), ['intelligence']);
  assert.deepEqual(heritageChakraAttributes(nara.system, 3), []);
  assert.deepEqual(heritageChakraAttributes({ boons: [{ tier: 2, description: 'You calculate your Chakra Pool as [Tier*(BB+WB)+IB]' }] }, 1), []);
  const system = { tier: 2, attributes: { combat: 40, brawn: 42, agility: 40, perception: 40, intelligence: 57, willpower: 45, fellowship: 40 }, heritageBonuses: { brawn: 1, intelligence: 1, willpower: 1 } };
  const heritage = (r) => ({ id: 'h', type: 'heritage', system: { ...r.system, heritageEnabled: true } });
  assert.equal(secondary(system, [heritage(nara)]).chakra, 2 * (5 + 5));
  assert.equal(secondary(system, [heritage(uzumaki)]).chakra, 2 * (5 + 5) + 6);
  const catalogue = records.map((r, i) => ({ uuid: `h${i}`, name: r.name, type: 'heritage', system: r.system }));
  const draft = { ...newDraft(), heritage: catalogue.find((e) => e.name.startsWith('Uzumaki')).uuid };
  draft.values = [40, 42, 40, 40, 55, 45, 40];
  const summary = summarizeDraft(draft, catalogue);
  assert.equal(summary.secondary.chakraMax, summary.bonuses.brawn + summary.bonuses.willpower + summary.bonuses.intelligence);
  draft.heritage = catalogue.find((e) => e.name.startsWith('Nara')).uuid;
  const plain = summarizeDraft(draft, catalogue);
  assert.equal(plain.secondary.chakraMax, plain.bonuses.brawn + plain.bonuses.willpower);
});

test('a Skill outside the Profession costs double in the Charactermancer and can be bought once', async () => {
  const { newDraft, summarizeDraft, togglePurchase, offSkillBlocker, professionSkillKeys, reconcileDraft, OFF_PROFESSION_SKILL_COST } = await import('../scripts/charactermancer-draft.mjs');
  const { SKILLS } = await import('../scripts/config.mjs');
  const professions = JSON.parse(await readFile(new URL('../data/book-professions.json', import.meta.url), 'utf8'));
  const catalogue = professions.map((r, i) => ({ uuid: `c${i}`, name: r.name, type: r.type, system: r.system }));
  const profession = catalogue.find((e) => e.type === 'profession' && e.name === 'Saboteur');
  const listed = professionSkillKeys(profession);
  assert.ok(listed.length >= 5);
  const outside = SKILLS.filter((s) => !listed.includes(s.key)).map((s) => s.key);
  const draft = { ...newDraft(), profession: profession.uuid };
  assert.equal(OFF_PROFESSION_SKILL_COST, 200);
  assert.match(togglePurchase(draft, catalogue, { kind: 'offSkill', skill: listed[0] }), /lists this Skill/);
  assert.equal(togglePurchase(draft, catalogue, { kind: 'offSkill', skill: outside[0] }), null);
  let summary = summarizeDraft(draft, catalogue);
  assert.deepEqual(summary.offSkills.map((s) => s.key), [outside[0]]);
  assert.equal(summary.xp.general, 900 - 200);
  assert.match(offSkillBlocker(draft, catalogue, outside[0]), /only once/);
  for (const key of outside.slice(1, 4)) assert.equal(togglePurchase(draft, catalogue, { kind: 'offSkill', skill: key }), null);
  assert.equal(summarizeDraft(draft, catalogue).xp.general, 100);
  assert.match(togglePurchase(draft, catalogue, { kind: 'offSkill', skill: outside[4] }), /Not enough General XP/);
  assert.equal(togglePurchase(draft, catalogue, { kind: 'offSkill', skill: outside[0] }), null, 'clicking again refunds');
  assert.equal(summarizeDraft(draft, catalogue).xp.general, 300);
  // Changing to a Profession that lists one of those Skills drops it from the outside purchases.
  const other = catalogue.find((e) => e.type === 'profession' && professionSkillKeys(e).includes(outside[1]));
  if (other) {
    draft.profession = other.uuid;
    reconcileDraft(draft, catalogue, 'profession');
    assert.ok(!draft.purchases.some((p) => p.kind === 'offSkill' && p.skill === outside[1]));
  }
});
