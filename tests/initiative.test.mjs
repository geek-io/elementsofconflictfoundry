import test from 'node:test';
import assert from 'node:assert/strict';
import {configureInitiative,rollActorInitiative,INITIATIVE_FORMULA,initiativeFormula,initiativeCombatant} from '../scripts/initiative.mjs';
test('Combat Encounters receives the formula for the Actor roll data, not an undefined default',()=>{
 globalThis.CONFIG={Combat:{initiative:{}}};configureInitiative();assert.equal(CONFIG.Combat.initiative.formula,'1d10 + @secondary.initiative');assert.equal(CONFIG.Combat.initiative.decimals,0);
});
const encounter=(combatants=[])=>{
 const combat={rolled:[],created:[],combatants:new Map(combatants.map(c=>[c.id,c])),
  getCombatantsByActor:actor=>[...combat.combatants.values()].filter(c=>actor.isToken?c.tokenId===actor.token.id:c.actorId===actor.id),
  createEmbeddedDocuments:async(type,rows)=>{for(const row of rows){combat.created.push(row);const id=`new${combat.created.length}`;combat.combatants.set(id,{id,name:'New',isOwner:true,...row});}},
  rollInitiative:async ids=>{combat.rolled.push(...ids);for(const id of ids)combat.combatants.get(id).initiative=9;}};
 globalThis.game={combat};globalThis.ui={notifications:{info:text=>{combat.said=text;}}};return combat;
};
test('sheet initiative rerolls existing combatants without creating duplicates and adds missing combatants',async()=>{
 const actor={id:'pc',name:'Pc',isOwner:true,getActiveTokens:()=>[]};
 let combat=encounter([{id:'existing',name:'Pc',actorId:'pc',isOwner:true}]);await rollActorInitiative(actor);
 assert.deepEqual(combat.rolled,['existing']);assert.equal(combat.created.length,0);assert.equal(combat.said,'Initiative: Pc 9');
 combat=encounter();await rollActorInitiative(actor);assert.deepEqual(combat.created,[{actorId:'pc',hidden:false}]);assert.deepEqual(combat.rolled,['new1']);
 combat=encounter();actor.isOwner=false;await rollActorInitiative(actor);assert.equal(combat.rolled.length,0);
});
test('an NPC opened from the Actors tab rolls for its unlinked tokens, in the encounter or not',async()=>{
 const token={id:'t1',scene:{id:'s'},document:{hidden:true}},npc={id:'npc',name:'Genin',isOwner:true,getActiveTokens:()=>[token]};
 let combat=encounter([{id:'c1',name:'Genin',actorId:'npc',tokenId:'t1',actor:{id:'npc',isToken:true},isOwner:true}]);
 await rollActorInitiative(npc);assert.deepEqual(combat.rolled,['c1']);
 combat=encounter();await rollActorInitiative(npc);assert.deepEqual(combat.created,[{tokenId:'t1',sceneId:'s',actorId:'npc',hidden:true}]);assert.deepEqual(combat.rolled,['new1']);
});
test('a token sheet rolls for that token only',async()=>{
 const combat=encounter(['t1','t2'].map(t=>({id:'c'+t,name:t,actorId:'npc',tokenId:t,isOwner:true})));
 await rollActorInitiative({id:'npc',isToken:true,token:{id:'t2'},isOwner:true});assert.deepEqual(combat.rolled,['ct2']);
});
test('Ambush Tactics gives NPCs 2d10 for Initiative everywhere a Combatant is rolled',()=>{
 const trait={type:'trait',name:'Ambush Tactics'},of=(type,...items)=>initiativeFormula({type,items});
 assert.equal(of('npc',trait),'2d10 + @secondary.initiative');assert.equal(of('npc'),INITIATIVE_FORMULA);
 assert.equal(of('character',trait),INITIATIVE_FORMULA);assert.equal(of('npc',{type:'gear',name:'Ambush Tactics'}),INITIATIVE_FORMULA);assert.equal(initiativeFormula(null),INITIATIVE_FORMULA);
 const combatant=new (initiativeCombatant(class{}))();combatant.actor={type:'npc',items:[trait]};assert.equal(combatant._getInitiativeFormula(),'2d10 + @secondary.initiative');
});
test('without an encounter sheet initiative posts a real roll using the same initiative stat',async()=>{
 let posted;globalThis.game={combat:null};globalThis.foundry={applications:{handlebars:{renderTemplate:async()=>'<article>Initiative</article>'}}};globalThis.ChatMessage={getSpeaker:()=>({actor:'pc'})};
 globalThis.Roll=class{constructor(formula,data){assert.equal(formula,INITIATIVE_FORMULA);assert.equal(data.secondary.initiative,7);this.total=14;this.formula=formula;}evaluate(){return this;}getTooltip(){return '';}toMessage(data){posted=data;return data;}};
 const actor={isOwner:true,getRollData:()=>({secondary:{initiative:7}})};await rollActorInitiative(actor);assert.match(posted.content,/Initiative/);assert.equal(posted.flags.elementsofconflictfoundry.card.kind,'initiative');
});
