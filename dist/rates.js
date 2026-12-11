import {probabilityProfile,normalGroups} from './probabilities.js';
import {baseOptions,normalBaseProbability,gradeWeights} from './engine.js';

const percent=p=>(p*100).toFixed(6).replace(/\.?0+$/,'')+'%';
const section=(title,body)=>`<h3 class="modal-subtitle">${title}</h3>${body}`;
const copy=text=>`<p class="modal-copy">${text}</p>`;
export function showRates(modal,character,state){
  const level=state.level;
  const groups=normalGroups(level),names={1:'기본 능력치',2:'공격 유형별 치명타율',3:'피해 관련',4:'치명타·관통·SP'};
  const rows=baseOptions.filter(o=>groups[o.group]).map(o=>`<tr><td>${o.name}</td>${[0,1,2,3].map(tier=>`<td>${tier<o.values.length?percent(normalBaseProbability(level,o.id,tier)):'—'}</td>`).join('')}<td>${percent(normalBaseProbability(level,o.id))}</td></tr>`).join('');
  const gradeRows=[['공격·HP% / 피해',baseOptions.find(o=>o.id==='atk')],['치명타·관통·SP',baseOptions.find(o=>o.id==='pen')],['금색까지인 옵션',baseOptions.find(o=>o.values.length===3)]].map(([name,o])=>{const weights=gradeWeights(o),sum=weights.reduce((a,b)=>a+b,0);return `<tr><td>${name}</td>${[0,1,2,3].map(tier=>`<td>${weights[tier]?percent(weights[tier]/sum):'—'}</td>`).join('')}</tr>`;}).join('');
  modal('확률표',`<div class="modal-scroll">
    ${copy('현재 서버의 공식 확률로 확정한 자료는 아닙니다.')}
    ${copy(`<a href="${probabilityProfile.source}" target="_blank" rel="noopener noreferrer">もかりり 관측 추정 · 2026-09-11</a>`)}
    ${section('일반 옵션 등급',`<table class="rates-table"><tr><th>대상</th><th>초록</th><th>파랑</th><th>금색</th><th>무지개</th></tr>${gradeRows}</table>`)}
    ${section('일반 옵션 그룹 (일반 옵션 칸 기준)',`<div class="probability-table-scroll"><table class="rates-table"><tr><th>그룹</th>${[70,80,90].map(l=>`<th>Lv.${l}</th>`).join('')}</tr>${[1,2,3,4].map(g=>`<tr><td>${names[g]}</td>${[70,80,90].map(l=>`<td>${normalGroups(l)[g]===undefined?'등장 안 함':percent(normalGroups(l)[g]/100)}</td>`).join('')}</tr>`).join('')}</table></div>`)}
    ${section('스킬·잠재력 옵션 추첨 (고정 없음)',`<table class="rates-table"><tr><th>항목</th><th>80레벨 스킬</th><th>90레벨 잠재력</th></tr><tr><td>재련 1회에 1개 이상</td>${[80,90].map(l=>`<td>${percent(probabilityProfile.unique[l].chance)}</td>`).join('')}</tr><tr><td>+1 / +2 / +3 (해당 옵션 등장 시)</td>${[80,90].map(l=>`<td>${probabilityProfile.levelGrades[l].join(' / ')}%</td>`).join('')}</tr>${[1,2,3,4].map((n,i)=>`<tr><td>출현 시 ${n}개 · 기존 가정</td>${[80,90].map(l=>`<td>${probabilityProfile.unique[l].countWeights[i]}%</td>`).join('')}</tr>`).join('')}</table>`)}
    ${section(`Lv.${level} 일반 옵션별 확률 (첫 일반 추첨 기준)`,`<div class="probability-table-scroll"><table class="rates-table option-rates"><tr><th>옵션</th><th>초록</th><th>파랑</th><th>금색</th><th>무지개</th><th>합계</th></tr>${rows}</table></div>`)}
  </div>`);
}
