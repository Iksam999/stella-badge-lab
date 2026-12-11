import {probabilityProfile,normalGroups,normalTypeWeight} from './probabilities.js';
// Community estimate profile; allowed tiers follow the user's option chart.
export {characters} from './characters.js';
const option = (id,name,values,group,unit='%') => ({id,name,values,group,unit});
export const baseOptions = [
  option('atk','공격',[4,5,6,12],1), option('hp','HP',[4,5,6,12],1), option('def','방어',[10,12.5,15],1),
  option('flatAtk','기본 공격',[70,88,105],1,''),option('flatHp','기본 HP',[680,850,1020],1,''),option('flatDef','기본 방어',[35,44,53],1,''),
  ...['일반 공격','스킬','필살기','소환물','파생물','표식'].map((n,i)=>option('crit'+i,n+' 치명타율',[5,6.3,7.5],2)),
  option('normalDmg','일반 공격 피해',[10,12.5,15,30],3),option('skillDmg','스킬 피해',[7,8,10,20],3),
  option('ultDmg','필살기 피해',[10,13,15,30],3),option('summonDmg','소환물 피해',[7,8,10,20],3),
  option('derivedDmg','파생물 피해',[7,8,10,20],3),option('markDmg','표식 피해',[27,33,40,80],3),
  option('critDmg','치명타 피해',[8,10,12],3),option('elementDmg','속성 피해',[4,5,6,12],3),
  option('crit','치명타 확률',[5,6.3,7.5,15],4),option('pen','속성 관통',[35,40,53,110],4,''),
  option('mainSp','메인 SP 획득 효율',[10,12.5,15,30],4),option('supportSp','지원 SP 획득 효율',[13.5,17,20.3,40],4)
];
export function pool(level,character){
  let all=baseOptions.filter(o=>level!==90||![2,4].includes(o.group)).map(o=>['elementDmg','pen'].includes(o.id)?{...o,name:character.element+' '+o.name}:o);
  if(level===80) all=all.concat(['일반 공격','메인 스킬','지원 스킬','필살기'].map((n,i)=>option('skillLv'+i,n+' 레벨',[1,2,3],5,'레벨')));
  if(level===90) all=all.concat(character.potentials.map((n,i)=>({...option('potential'+character.potentialIds[i],n,[1,2,3],6,'레벨'),potentialRole:character.potentialRoles[i]})));
  return all;
}
export function weighted(items,weight,rng=Math.random){
  let target=rng()*items.reduce((s,x)=>s+weight(x),0);
  return items.find(x=>(target-=weight(x))<0)??items.at(-1);
}
export function uniqueCount(level,rng=Math.random){
  const config=probabilityProfile.unique[level];
  if(!config||rng()>=config.chance)return 0;
  return weighted([1,2,3,4],n=>config.countWeights[n-1],rng);
}
export const gradeWeights=o=>o.unit==='레벨'?probabilityProfile.levelGrades[o.group===6?90:80]:o.values.length===3?probabilityProfile.cappedGrades:o.group===4?probabilityProfile.rareGrades:probabilityProfile.normalGrades;
export function normalBaseProbability(level,id,tier){
  const all=baseOptions.filter(o=>normalGroups(level)[o.group]),o=all.find(o=>o.id===id);
  if(!o)return 0;
  const base=normalGroups(level)[o.group]/100*normalTypeWeight(level,o)/all.filter(x=>x.group===o.group).reduce((sum,x)=>sum+normalTypeWeight(level,x),0);
  const weights=gradeWeights(o);
  return tier===undefined?base:base*(weights[tier]||0)/weights.reduce((a,b)=>a+b,0);
}
export function roll(level,character,previous=[],rng=Math.random){
  const result=Array.from({length:4},(_,i)=>previous[i]?.locked?{...previous[i]}:null);
  const all=pool(level,character),groups=normalGroups(level);
  const free=result.flatMap((o,i)=>o?[]:[i]);
  // Uniformly place special attributes among the available rows, without moving locked rows.
  for(let i=free.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[free[i],free[j]]=[free[j],free[i]];}
  let uniques=all.filter(o=>o.group>=5&&!result.some(r=>r?.id===o.id));
  const count=Math.min(uniqueCount(level,rng),free.length,uniques.length);
  for(let n=0;n<free.length;n++){
    let o;
    if(n<count){o=weighted(uniques,()=>1,rng);uniques=uniques.filter(x=>x.id!==o.id);}
    else{
      const available=all.filter(o=>o.group<5&&!result.some(r=>r?.id===o.id));
      const eligible=Object.keys(groups).map(Number).filter(g=>available.some(o=>o.group===g));
      const group=weighted(eligible,g=>groups[g],rng);
      o=weighted(available.filter(x=>x.group===group),x=>normalTypeWeight(level,x),rng);
    }
    const weights=gradeWeights(o);
    const tier=weighted(weights.map((_,i)=>i),i=>weights[i],rng);
    result[free[n]]={...o,tier,locked:false,upgrades:0};
  }
  return result;
}
export const rainbow=o=>o.unit==='레벨'?o.values[o.tier]>=2:o.tier===3;
export const optionGrade=o=>o.unit==='레벨'?(rainbow(o)?'rainbow':'gold'):['green','blue','gold','rainbow'][o.tier];
export const optionCategory=o=>o.group===6?({main:'메인 잠재력',support:'지원 잠재력',common:'공용 잠재력'}[o.potentialRole]||'잠재력'):o.group===5?'스킬 레벨':'속성';
export const valuable=o=>(o.group===6&&o.values[o.tier]>=2)||(['crit','pen','mainSp','supportSp'].includes(o.id)&&rainbow(o))||(o.group===5&&o.values[o.tier]===3);
export const warnings=options=>({valuable:options.filter(valuable),rainbows:options.filter(rainbow).length});
export function canEnhance(o,used){return used<2&&o.tier<o.values.length-1;}
export const textValue=o=>(o.unit==='레벨'?'+':'')+o.values[o.tier]+(o.unit==='레벨'?'':o.unit);
