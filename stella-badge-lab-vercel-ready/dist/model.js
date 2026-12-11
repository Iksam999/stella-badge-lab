import {roll,warnings,canEnhance,characters,pool,baseOptions} from './engine.js';
import {probabilityProfile} from './probabilities.js';
const emptyUsage=()=>({rolls:0,materials:{70:0,80:0,90:0},polish:0,dew:0});
const emptyProfileStats=()=>({id:probabilityProfile.id,...emptyUsage()});
export const createState=()=>({character:'nazuna',level:80,slot:1,badges:{},badgeSelections:{},favorites:[],infinite:true,wallet:{70:1000,80:1000,90:1000,polish:100,dew:10},stats:{...emptyUsage(),profile:emptyProfileStats(),byCharacter:{}}});
export const characterStats=(state,id=state.character)=>state.stats.byCharacter?.[id]??emptyUsage();
export function legacyUsage(state){
  const usage={rolls:state.stats.rolls,materials:{...state.stats.materials},polish:state.stats.polish,dew:state.stats.dew};
  for(const c of Object.values(state.stats.byCharacter||{})){
    for(const key of ['rolls','polish','dew'])usage[key]-=c[key];
    for(const level of [70,80,90])usage.materials[level]-=c.materials[level];
  }
  return usage;
}
export function sortedCharacters(state,query=''){
  const favorites=new Set(state.favorites||[]);
  return characters.filter(c=>c.name.includes(query)).sort((a,b)=>Number(favorites.has(b.id))-Number(favorites.has(a.id))||a.clientId-b.clientId);
}
export function toggleFavorite(state,id){
  if(!characters.some(c=>c.id===id))return false;
  state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];return true;
}
function recordUsage(state,{rolls=0,materials={},polish=0,dew=0}){
  state.stats.byCharacter??={};
  const individual=state.stats.byCharacter[state.character]??=emptyUsage();
  for(const usage of [state.stats,individual,profileStats(state)]){
    usage.rolls+=rolls;usage.polish+=polish;usage.dew+=dew;
    for(const [level,n]of Object.entries(materials))usage.materials[level]+=n;
  }
}
export function resetSimulation(state){state.badges={};state.badgeSelections={};state.stats=createState().stats;}
export function resetCharacter(state,id=state.character){
  if(!characters.some(c=>c.id===id))return false;
  const usage=characterStats(state,id);
  for(const total of [state.stats,state.stats.profile].filter(Boolean)){
    for(const key of ['rolls','polish','dew'])total[key]=Math.max(0,total[key]-usage[key]);
    for(const level of [70,80,90])total.materials[level]=Math.max(0,total.materials[level]-usage.materials[level]);
  }
  if(state.stats.byCharacter)delete state.stats.byCharacter[id];
  if(state.badgeSelections)delete state.badgeSelections[id];
  for(const key of Object.keys(state.badges))if([70,80,90].some(level=>key.startsWith(id+level+':')))delete state.badges[key];
  return true;
}
export function profileStats(state){if(state.stats.profile?.id!==probabilityProfile.id)state.stats.profile=emptyProfileStats();return state.stats.profile;}
export function restoreState(saved){
  const fresh=createState();if(!saved?.data||![1,2].includes(saved.version))return fresh;const old=saved.data;
  const next={...fresh,character:old.character,level:old.level,favorites:[...new Set((old.favorites||[]).filter(id=>characters.some(c=>c.id===id)))],infinite:old.infinite,wallet:{...fresh.wallet,...old.wallet},stats:{...fresh.stats,...old.stats,byCharacter:old.stats?.byCharacter||{},materials:{...fresh.stats.materials,...old.stats?.materials}},badges:{}};
  if(saved.version===2){next.badges=old.badges||{};next.slot=old.slot||1;}
  else for(const [key,b]of Object.entries(old.badges||{}))if(!b.sample&&b.options?.length===4)next.badges[key+':1']={saved:structuredClone(b.options),pending:null};
  for(const [key,badge] of Object.entries(next.badges)){
    const c=characters.find(c=>[70,80,90].some(l=>key.startsWith(c.id+l+':')));
    if(!c)continue;
    const potentials=pool(90,c).filter(o=>o.group===6);
    for(const rows of [badge.saved,badge.pending])for(const o of rows||[]){
      const definition=baseOptions.find(base=>base.id===o.id);
      if(definition?.values.length===3){
        const previousTier=o.tier;
        o.values=o.values.slice(0,3);o.tier=Math.min(o.tier,2);
        o.upgrades=Math.max(0,(o.upgrades||0)-(previousTier-o.tier));
      }
      if(o.group===6){const current=potentials.find(p=>p.name===o.name);if(current){o.id=current.id;o.potentialRole=current.potentialRole;}}
      if(['elementDmg','pen'].includes(o.id))o.name=c.element+' '+(o.id==='pen'?'속성 관통':'속성 피해');
    }
  }
  next.badgeSelections={};
  for(const c of characters)for(const level of [70,80,90]){const slot=old.badgeSelections?.[c.id]?.[level];if(Number.isInteger(slot)&&slot>=1&&slot<=4&&next.badges[c.id+level+':'+slot]?.saved?.length===4)(next.badgeSelections[c.id]??={})[level]=slot;}
  return next;
}
// Keep badge history, but start resource preferences fresh on every page load.
export function startSession(saved){const state=restoreState(saved);state.infinite=true;state.wallet=createState().wallet;return state;}
export const badgeKey=state=>state.character+state.level+':'+state.slot;
export function getBadge(state){return state.badges[badgeKey(state)]??={saved:null,pending:null};}
export const enhancementCount=options=>(options||[]).reduce((sum,o)=>sum+(o.upgrades||0),0);
export const lockCount=options=>(options||[]).filter(o=>o.locked).length;
export function charge(state,cost){if(!state.infinite&&Object.entries(cost).some(([key,n])=>state.wallet[key]<n))return false;if(!state.infinite)for(const[key,n]of Object.entries(cost))state.wallet[key]-=n;return true;}
export function generate(state,character,rng=Math.random){const b=getBadge(state),n=lockCount(b.saved);if(!charge(state,{[state.level]:10,polish:n}))return false;const result=roll(state.level,character,b.saved||[],rng);if(!b.saved)b.saved=result;else b.pending=result;recordUsage(state,{rolls:1,materials:{[state.level]:10},polish:n});return true;}
// Current saved locks, rather than the previous draw's lock flags, decide what survives the next draw.
export function isRetainedOption(state,option){return(getBadge(state).saved||[]).some(saved=>saved.locked&&saved.id===option.id&&saved.tier===option.tier);}
export function pendingWarning(state){const risk=(getBadge(state).pending||[]).filter(o=>!isRetainedOption(state,o)),w=warnings(risk);return{valuable:w.valuable,rainbows:w.rainbows,rainbowRisk:w.rainbows>=2,needed:!!w.valuable.length||w.rainbows>=2};}
export function applyPending(state){const b=getBadge(state);if(!b.pending)return false;const lockedIds=new Set((b.saved||[]).filter(o=>o.locked).map(o=>o.id));b.saved=b.pending.map(o=>({...o,locked:lockedIds.has(o.id)}));b.pending=null;return true;}
export function discardPending(state){getBadge(state).pending=null;}
export function toggleLock(state,index){const b=getBadge(state),o=b.saved?.[index];if(!o||(!o.locked&&lockCount(b.saved)>=2))return false;o.locked=!o.locked;return true;}
function editSavedOption(badge,option,edit){
  // Only update a carried-over locked line; an independently rolled candidate stays unchanged.
  const carried=(badge.pending||[]).filter(p=>p.id===option.id&&p.tier===option.tier&&(p.locked||option.locked));
  edit(option);
  for(const pending of carried){pending.tier=option.tier;pending.upgrades=option.upgrades;}
}
export function enhance(state,index){const b=getBadge(state),o=b.saved?.[index];if(!o||!canEnhance(o,enhancementCount(b.saved))||!charge(state,{dew:1}))return false;editSavedOption(b,o,o=>{o.tier++;o.upgrades=(o.upgrades||0)+1;});recordUsage(state,{dew:1});return true;}
export function cancelEnhancement(state,index){const b=getBadge(state),o=b.saved?.[index];if(!o?.upgrades)return false;editSavedOption(b,o,o=>{o.tier--;o.upgrades--;});return true;}
// Bulk helper retained for internal callers; the row button cancels one step.
export function cancelEnhancements(state){const b=getBadge(state);if(!enhancementCount(b.saved))return false;for(let i=0;i<b.saved.length;i++)while(cancelEnhancement(state,i)){}return true;}

// Store slot references so the overview always reflects the latest saved options.
export function selectedBadges(state,id=state.character){return [70,80,90].flatMap(level=>{const slot=state.badgeSelections?.[id]?.[level],options=state.badges[id+level+':'+slot]?.saved;return slot&&options?.length===4?[{level,slot,options}]:[];});}
export function toggleBadgeSelection(state,level=state.level,slot=state.slot){
  if(![70,80,90].includes(level)||!Number.isInteger(slot)||slot<1||slot>4)return false;
  state.badgeSelections??={};const choices=state.badgeSelections[state.character]??={};
  if(choices[level]===slot){delete choices[level];return true;}
  if(state.badges[state.character+level+':'+slot]?.saved?.length!==4)return false;
  choices[level]=slot;return true;
}

export function enterCharacter(state,id){
  if(!characters.some(c=>c.id===id))return false;
  state.character=id;state.level=70;
  state.slot=selectedBadges(state,id).find(b=>b.level===70)?.slot??1;
  return true;
}
