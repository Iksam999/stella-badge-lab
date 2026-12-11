import {characters} from './engine.js';
import {characterStats,legacyUsage} from './model.js';

// Keep unassigned older records separate rather than attributing them to a traveler.
export function usageReport(state,key,level){
  const value=s=>key==='materials'?(level?s.materials[level]:Object.values(s.materials).reduce((a,b)=>a+b,0)):s[key];
  const rows=[...characters].sort((a,b)=>a.clientId-b.clientId).map(c=>({id:c.id,name:c.name,amount:value(characterStats(state,c.id))})).filter(r=>r.amount>0);
  const unassigned=value(legacyUsage(state));
  if(unassigned>0)rows.push({id:null,name:'이전 기록 (여행가 미분류)',amount:unassigned});
  return {rows,total:value(state.stats)};
}
