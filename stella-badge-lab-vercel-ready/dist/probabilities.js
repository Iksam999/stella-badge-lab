// Community estimates, not official current-server probabilities. Grade weights
// use the article text; occurrence/group weights use its 2026-09-11 tables.
export const probabilityProfile=Object.freeze({
  id:'note-20260911-hybrid-v1',
  title:'もかりり 관측 추정 · 2026-09-11',
  source:'https://note.com/mochalily39_game/n/nf7d504a30455',
  normalGrades:[35,29,24,12],
  rareGrades:[42,38,16,4],
  cappedGrades:[36,35,29],
  levelGrades:{80:[72.5,20,7.5],90:[85,10,5]},
  unique:{
    // Count distributions and lock behavior are historical assumptions: the
    // article does not provide enough evidence to replace either of them.
    80:{chance:0.3956,countWeights:[75,20,4.5,0.5]},
    90:{chance:0.3322,countWeights:[67,26.5,5,1.5]}
  },
  observedGroups:{70:{1:29.93,2:27.11,3:34.82,4:8.14},80:{1:26.51,2:23.76,3:29.76,4:6.82},90:{1:45.23,3:42.90}},
  // Pool the four capped base stats separately from ATK%/HP%, as the text does.
  basicTypeWeights:{70:{capped:20.04/4,rainbow:9.89/2},80:{capped:18.48/4,rainbow:8.03/2},90:{capped:30.28/4,rainbow:14.95/2}}
});
// Special attributes are already excluded by the caller. Normalize normal-only
// group totals so the table's special probability is not applied twice.
export function normalGroups(level){const groups=probabilityProfile.observedGroups[level],sum=Object.values(groups).reduce((a,b)=>a+b,0);return Object.fromEntries(Object.entries(groups).map(([g,w])=>[g,w/sum*100]));}
export const normalTypeWeight=(level,o)=>o.group===1?probabilityProfile.basicTypeWeights[level][o.values.length===3?'capped':'rainbow']:1;
