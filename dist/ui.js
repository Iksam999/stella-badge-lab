import {usageReport} from './usage-report.js';
import {characters,optionGrade,optionCategory,textValue,canEnhance} from './engine.js';
import {createState,startSession,resetSimulation,resetCharacter,characterStats,legacyUsage,sortedCharacters,toggleFavorite,getBadge,enhancementCount,lockCount,generate,pendingWarning,isRetainedOption,applyPending,discardPending,toggleLock,enhance,cancelEnhancement,selectedBadges,toggleBadgeSelection,enterCharacter} from './model.js';
import {emblem} from './visuals.js';
import {showRates} from './rates.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),STORE='stella-badge-lab-v1';
let state=createState(),view='selection',confirmAction=null,hideWarnings=false;
try{state=startSession(JSON.parse(localStorage.getItem(STORE)));}catch{}
let favoritesFirst=false;
try{favoritesFirst=localStorage.getItem(STORE+'-favorites-first')==='true';}catch{}
const character=()=>characters.find(c=>c.id===state.character)||characters[0];
function save(){try{localStorage.setItem(STORE,JSON.stringify({version:2,data:state}));}catch{toast('자동 저장을 사용할 수 없습니다. 현재 화면에서는 계속 이용할 수 있어요.');}}
let toastTimer;function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3000);}
function modal(title,content,actions=''){$('modalContent').innerHTML=`<div class="modal-head"><h2>${title}</h2><button class="close" data-close aria-label="닫기">×</button></div>${content}${actions?`<div class="modal-actions">${actions}</div>`:''}`;if(!$('modal').open)$('modal').showModal();}
const elementFiles={'불':'Ignis','물':'Aqua','바람':'Ventus','땅':'Terra','빛':'Lux','어둠':'Umbra'};
function elementIcon(element){return `<span class="element-icon element-${elementFiles[element]}" title="${element} 속성"><img src="assets/elements/${elementFiles[element]}.png" alt="${element} 속성" width="18" height="18"></span>`;}
function renderCharacters(){
  const query=$('search').value.trim(),favorites=new Set(state.favorites);
  const visible=sortedCharacters({...state,favorites:favoritesFirst?state.favorites:[]},query);
  $('characterCount').textContent=visible.length+'명';
  $('favoriteFilterBtn').setAttribute('aria-pressed',String(favoritesFirst));
  $('favoriteFilterBtn').innerHTML=icon('star',favoritesFirst)+'<span>즐겨찾기</span>';
  $('characterList').innerHTML=visible.map(c=>`<article class="character-card ${c.id}"><button class="character-select" data-char="${c.id}" aria-label="${c.name} 선택"><div class="character-portrait"><img src="${c.portrait}" alt="${c.name}" loading="lazy" decoding="async"></div><div class="character-card-body"><div><b>${c.name}</b>${elementIcon(c.element)}</div></div></button><button class="favorite-button ${favorites.has(c.id)?'active':''}" data-favorite="${c.id}" aria-pressed="${favorites.has(c.id)}" aria-label="${c.name} 즐겨찾기 ${favorites.has(c.id)?'해제':'추가'}" title="${c.name} 즐겨찾기 ${favorites.has(c.id)?'해제':'추가'}">${icon('star',favorites.has(c.id))}</button></article>`).join('')||`<div class="empty-search">${query?'검색 결과가 없습니다.':'표시할 여행가가 없습니다.'}</div>`;
}
function renderAggregate(){
  const s=state.stats,num=n=>n.toLocaleString(),old=legacyUsage(state);
  const hasLegacy=old.rolls+old.polish+old.dew+Object.values(old.materials).reduce((a,b)=>a+b,0)>0;
  $('aggregateLegacyNote').hidden=!hasLegacy;$('characterUsageNote').hidden=!hasLegacy;
  $('aggregateUsage').innerHTML=[['rolls','전체 재련',s.rolls,'회'],['materials','재련 재료',Object.values(s.materials).reduce((a,b)=>a+b,0),'개'],['polish','연마제',s.polish,'개'],['dew','성스러운 이슬',s.dew,'개']].map(([key,label,value,unit])=>`<div><span class="usage-material-label">${label}<button class="link-button material-details-button" data-usage-details="${key}" aria-label="전체 여행가 ${label} 상세" title="${label} 상세">${icon('info')}</button></span><b>${num(value)}<small>${unit}</small></b></div>`).join('');
}
function empty(message,detail){return `<div class="empty-options"><span aria-hidden="true">✧</span>${message}<small>${detail}</small></div>`;}
function optionRows(options,current,overview=false){return options.map((o,i)=>{const grade=optionGrade(o),category=optionCategory(o),fixed=overview?false:current?!!o.locked:isRetainedOption(state,o),gradeName={green:'초록',blue:'파랑',gold:'금색',rainbow:'무지개'}[grade];return `<div class="option-row ${grade} ${fixed?'locked':''}" data-grade="${grade}"><div class="option-description"><span class="option-category" aria-label="${gradeName} 등급 · ${category}">${category}</span><div class="option-name">${o.name}${o.upgrades?`<small>강화 ${o.upgrades}회</small>`:''}</div></div><b class="option-value">${textValue(o)}</b>${current?`<div class="row-tools">${o.upgrades?`<button class="mini-button cancel-enhance" data-cancel-enhance="${i}" title="강화 1단계 취소" aria-label="${o.name} 강화 취소">${icon('minus')}<span class="tool-label">강화 취소</span></button>`:''}<button class="mini-button" data-enhance="${i}" ${!canEnhance(o,enhancementCount(options))?'disabled':''} title="강화" aria-label="${o.name} 강화">${icon('plus')}<span class="tool-label">강화</span></button><button class="mini-button lock-button" data-lock="${i}" aria-pressed="${!!o.locked}" title="${o.locked?'고정 해제':'고정'}" aria-label="${o.name} ${o.locked?'고정 해제':'고정'}">${icon(o.locked?'lock':'unlock')}<span class="tool-label">${o.locked?'고정됨':'고정'}</span></button></div>`:fixed?'<span class="retained-label">고정 유지</span>':''}</div>`;}).join('');}
function render(){
  $('selectionView').hidden=view!=='selection';$('refineView').hidden=view!=='refine';document.body.classList.toggle('is-refining',view==='refine');renderCharacters();renderAggregate();
  if(view==='selection'){save();return;}
  const c=character(),b=getBadge(state),used=enhancementCount(b.saved),locks=lockCount(b.saved);
  $('selectedName').textContent=c.name;$('characterName').textContent=c.name;$('characterPortrait').src=c.portrait;$('characterPortrait').alt=c.name;$('characterElement').textContent=c.element+' 속성';$('modeNote').textContent=state.infinite?'∞ 무한 재화':'유한 재화';
  $('resourceBalance').classList.toggle('has-topups',!state.infinite);
  $('resourceBalance').innerHTML=[[state.level,'Lv.'+state.level+' 재료'],['polish','연마제'],['dew','이슬']].map(([key,name])=>`<span><span class="resource-name">${name}</span><b>${state.infinite?'∞':state.wallet[key].toLocaleString()}</b>${state.infinite?'':`<button class="resource-add" data-add-resource="${key}" aria-label="${name} 추가" title="${name} 추가">${icon('plus')}</button>`}</span>`).join('');
  $('badgeTabs').innerHTML=[70,80,90].map(l=>`<button class="badge-tab ${state.level===l?'active':''}" data-level="${l}" aria-pressed="${state.level===l}">Lv. ${l}</button>`).join('');
  $('badgeArt').innerHTML=emblem(state.level);$('badgeTitle').textContent=state.level+'레벨 배지';$('badgeDescription').textContent=state.level===90?'선택한 여행가의 잠재력 등장':state.level===80?'능력치 · 스킬 레벨 속성 등장':'기본 능력치 속성 등장';
  $('slotTabs').innerHTML=[1,2,3,4].map((n,i)=>{const filled=state.badges[state.character+state.level+':'+n]?.saved,chosen=state.badgeSelections?.[state.character]?.[state.level]===n;return `<button class="slot-tab ${state.slot===n?'active':''} ${filled?'filled':''} ${chosen?'chosen':''}" data-slot="${n}" aria-pressed="${state.slot===n}" aria-label="보관 슬롯 ${n}${chosen?' 선택됨':''}">${['I','II','III','IV'][i]}</button>`;}).join('');
  $('savedOptions').innerHTML=b.saved?optionRows(b.saved,true):empty('아직 저장된 옵션이 없습니다.','첫 재련 결과 4개는 현재 옵션으로 자동 저장됩니다.');
  $('pendingOptions').innerHTML=b.pending?optionRows(b.pending,false):empty('새 옵션이 없습니다.',b.saved?'재련하면 여기에 새 옵션 4개가 나타납니다.':'배지를 연성한 뒤 재련할 수 있습니다.');
  $('lockCount').textContent=b.saved?`고정 ${locks} / 2`:'';$('enhanceCount').textContent=b.saved?`강화 ${used} / 2`:'';
  $('discardBtn').hidden=!b.pending;$('newLabel').hidden=!b.pending;
  const chosen=state.badgeSelections?.[state.character]?.[state.level]===state.slot,choices=selectedBadges(state);
  $('selectBadgeBtn').disabled=!b.saved;$('selectBadgeBtn').textContent=chosen?'선택 해제':'선택';$('selectBadgeBtn').setAttribute('aria-pressed',String(chosen));
  $('selectedBadgesBtn').textContent='선택한 배지 보기 ('+choices.length+'/3)';$('selectedBadgesBtn').disabled=!choices.length;
  $('applyBtn').disabled=!b.pending;$('refineBtn').textContent=b.saved?'재련':'배지 연성';

  $('flowHint').textContent=b.pending?'현재 옵션을 고정·강화할 수 있어요. 고정 변경은 다음 재련에, 유지된 고정 옵션의 강화는 새 결과에도 반영됩니다.':b.saved?'현재 옵션은 저장되어 있어요. 원하는 옵션을 고정한 뒤 재련하세요.':'첫 재련 결과는 자동 저장됩니다. 이후에는 새 옵션을 확인하고 ‘변경’으로 적용하세요.';
  $('characterUsageTitle').textContent=c.name+' 재화 사용량';const s=characterStats(state),num=n=>n.toLocaleString();$('rollCount').innerHTML=num(s.rolls)+'<small>회</small>';$('materialCount').innerHTML=num(Object.values(s.materials).reduce((a,b)=>a+b,0))+'<small>개</small>';$('polishCount').innerHTML=num(s.polish)+'<small>개</small>';$('dewCount').innerHTML=num(s.dew)+'<small>개</small>';save();
}
function doGenerate(){if(!generate(state,character()))return toast('재화가 부족합니다. 재화 설정에서 보유량을 확인해 주세요.');render();}
function protectPending(action,kind){
  if(hideWarnings||!pendingWarning(state).needed)return action();
  confirmAction=action;
  modal('안내',`<div class="refine-notice"><p>현재 저장된 속성에 높은 가치의 속성 또는 여러 희귀 속성이 존재합니다.<br>계속 재련하겠습니까?</p><label class="notice-checkbox"><input type="checkbox" id="hideWarnings">이번 접속 중 다시 보지 않기</label></div>`,'<button class="secondary" data-close>취소</button><button class="primary" id="confirmPending">확인</button>');
}
function addResource(key){
  if(state.infinite||!Object.hasOwn(state.wallet,key))return;
  const name={70:'Lv.70 재료',80:'Lv.80 재료',90:'Lv.90 재료',polish:'연마제',dew:'이슬'}[key],remaining=999999999-state.wallet[key];
  if(remaining<=0)return toast('재화는 최대 999,999,999까지 보유할 수 있습니다.');
  modal(name+' 추가',`<p class="modal-copy">현재 보유량 <b>${state.wallet[key].toLocaleString()}</b></p><form id="addResourceForm"><label class="setting-row">추가할 수량<input id="addResourceAmount" aria-label="추가할 수량" type="number" inputmode="numeric" min="1" max="${remaining}" step="1" value="10" required autofocus></label><div class="modal-actions"><button type="button" class="secondary" data-close>취소</button><button type="submit" class="primary">추가</button></div></form>`);
  $('addResourceAmount').value=String(Math.min(10,remaining));
  $('addResourceForm').onsubmit=e=>{e.preventDefault();const amount=Number($('addResourceAmount').value);if(!Number.isSafeInteger(amount)||amount<1||amount>remaining){$('addResourceAmount').reportValidity();return;}state.wallet[key]+=amount;$('modal').close();render();toast(name+' '+amount.toLocaleString()+' 추가했습니다.');};
}
$('resourceBalance').onclick=e=>{const button=e.target.closest('[data-add-resource]');if(button)addResource(button.dataset.addResource);};
function settings(){
  const currencies=[[70,'70레벨 재련 재료'],[80,'80레벨 재련 재료'],[90,'90레벨 재련 재료'],['polish','별의 배지 연마제'],['dew','성스러운 이슬']];
  modal('재화 설정',`<p class="modal-copy">현재 남은 수량입니다. 무한 모드에서는 재화를 차감하지 않고 소모량만 기록합니다.</p><form id="settingsForm"><label class="setting-row">무한 재화 모드<input type="checkbox" id="infinite" ${state.infinite?'checked':''}></label>${currencies.map(([id,n])=>`<label class="setting-row">${n}<span class="resource-input"><input required type="number" min="0" max="999999999" step="1" name="${id}" aria-label="${n}" value="${state.wallet[id]}"><span data-infinite>∞ 무한</span></span></label>`).join('')}<div class="modal-actions"><button type="button" class="secondary" data-close>취소</button><button class="primary" type="submit">설정 저장</button></div></form>`);
  const updateMode=()=>{const infinite=$('infinite').checked;for(const input of $('settingsForm').querySelectorAll('input[type=number]')){input.hidden=infinite;input.disabled=infinite;}for(const label of $('settingsForm').querySelectorAll('[data-infinite]'))label.hidden=!infinite;};
  $('infinite').onchange=updateMode;updateMode();
  $('settingsForm').onsubmit=e=>{e.preventDefault();const infinite=$('infinite').checked;if(!infinite){const f=new FormData(e.currentTarget);for(const id of Object.keys(state.wallet))state.wallet[id]=Number(f.get(id));}state.infinite=infinite;$('modal').close();render();toast('재화 설정을 저장했습니다.');};
}

$('characterList').onclick=e=>{const favorite=e.target.closest('[data-favorite]');if(favorite){toggleFavorite(state,favorite.dataset.favorite);save();renderCharacters();($('characterList').querySelector(`[data-favorite="${favorite.dataset.favorite}"]`)||$('favoriteFilterBtn')).focus({preventScroll:true});return;}const target=e.target.closest('[data-char]');if(target){enterCharacter(state,target.dataset.char);view='refine';render();window.scrollTo({top:0});}};
$('materialDetailsBtn').innerHTML=icon('info');
document.querySelectorAll('[data-usage-toggle]').forEach(button=>{button.innerHTML=icon('chevronUp');button.setAttribute('aria-label','재화 사용량 접기');button.title='재화 사용량 접기';button.onclick=()=>{const expanded=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(expanded));button.innerHTML=icon(expanded?'chevronUp':'chevronDown');button.setAttribute('aria-label',expanded?'재화 사용량 접기':'재화 사용량 펼치기');button.title=button.getAttribute('aria-label');$(button.dataset.usageToggle).classList.toggle('is-collapsed',!expanded);};});
$('searchIcon').innerHTML=icon('search');
$('favoriteFilterBtn').onclick=()=>{favoritesFirst=!favoritesFirst;try{localStorage.setItem(STORE+'-favorites-first',String(favoritesFirst));}catch{toast('정렬 설정을 저장할 수 없습니다. 현재 화면에서는 계속 이용할 수 있어요.');}renderCharacters();};
$('search').oninput=renderCharacters;$('backBtn').onclick=()=>{view='selection';render();window.scrollTo({top:0});};
$('badgeTabs').onclick=e=>{const t=e.target.closest('[data-level]');if(t){state.level=Number(t.dataset.level);state.slot=selectedBadges(state).find(b=>b.level===state.level)?.slot??1;render();}};
$('slotTabs').onclick=e=>{const t=e.target.closest('[data-slot]');if(t){state.slot=Number(t.dataset.slot);render();}};
$('savedOptions').onclick=e=>{const lock=e.target.closest('[data-lock]'),upgrade=e.target.closest('[data-enhance]'),cancel=e.target.closest('[data-cancel-enhance]');if(cancel){if(cancelEnhancement(state,Number(cancel.dataset.cancelEnhance))){render();toast('해당 옵션의 강화를 1단계 취소했습니다. 이슬 소모 기록은 유지됩니다.');}return;}if(lock){if(!toggleLock(state,Number(lock.dataset.lock)))return toast('옵션은 최대 2개까지 고정할 수 있습니다.');render();}if(upgrade){if(!enhance(state,Number(upgrade.dataset.enhance)))return toast('강화 횟수와 보유 이슬을 확인해 주세요.');render();}};
function showSelectedBadges(){
  const badges=selectedBadges(state);
  modal('선택한 배지 전체 보기',`<p class="modal-copy">${character().name} · 선택한 배지의 현재 옵션</p><div class="badge-overview">${badges.length?badges.map(b=>`<section class="selected-badge-group"><div class="selected-badge-heading"><h3>Lv.${b.level} 배지 · 슬롯 ${['I','II','III','IV'][b.slot-1]}</h3></div><div class="option-list">${optionRows(b.options,false,true)}</div></section>`).join(''):'<p class="modal-copy">선택한 배지가 없습니다.</p>'}</div>`,'<button class="primary" data-close>닫기</button>');
}
$('selectBadgeBtn').onclick=()=>{const wasSelected=state.badgeSelections?.[state.character]?.[state.level]===state.slot;if(!toggleBadgeSelection(state))return;render();toast(wasSelected?'배지 선택을 해제했습니다.':'현재 배지를 선택했습니다. 선택한 배지 보기에서 모아볼 수 있습니다.');};
$('selectedBadgesBtn').onclick=showSelectedBadges;
$('refineBtn').onclick=()=>protectPending(doGenerate,'reroll');
$('applyBtn').onclick=()=>{if(applyPending(state)){render();toast('새 옵션을 현재 옵션으로 저장했습니다.');}};
$('discardBtn').onclick=()=>protectPending(()=>{discardPending(state);render();},'discard');
$('settingsBtn').onclick=settings;$('ratesBtn').onclick=()=>showRates(modal,character,state);
function showMaterialDetails(all=false){
  const s=all?state.stats:characterStats(state),num=n=>n.toLocaleString();
  modal('재련 재료 상세',`<p class="material-details-scope">${all?'전체 여행가':character().name} 누적 사용량</p><table class="material-details-table"><thead><tr><th scope="col">재련 재료</th><th scope="col">사용량</th></tr></thead><tbody>${[70,80,90].map(l=>`<tr><th scope="row">Lv.${l} 재료</th><td>${num(s.materials[l])}개</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">합계</th><td>${num(Object.values(s.materials).reduce((a,b)=>a+b,0))}개</td></tr></tfoot></table>`,'<button class="primary" data-close>확인</button>');
}
$('materialDetailsBtn').onclick=()=>showMaterialDetails();
function showAggregateDetails(key,materialView='level'){
  const label={rolls:'전체 재련',materials:'재련 재료',polish:'연마제',dew:'성스러운 이슬'}[key];
  if(!label)return;
  const unit=key==='rolls'?'회':'개';
  const table=level=>{
    const report=usageReport(state,key,level);
    return `<section class="usage-detail-group">${level?`<h3>Lv.${level} 재료</h3>`:''}<table class="material-details-table"><thead><tr><th scope="col">여행가</th><th scope="col">${key==='rolls'?'재련 횟수':'사용량'}</th></tr></thead><tbody>${report.rows.length?report.rows.map(r=>`<tr><th scope="row">${r.name}</th><td>${r.amount.toLocaleString()}${unit}</td></tr>`).join(''):'<tr><td colspan="2" class="usage-details-empty">사용 기록이 없습니다.</td></tr>'}</tbody><tfoot><tr><th scope="row">합계</th><td>${report.total.toLocaleString()}${unit}</td></tr></tfoot></table></section>`;
  };
  const travelerMaterials=()=>{
    const report=usageReport(state,'materials');
    if(!report.rows.length)return '<p class="usage-details-empty">사용 기록이 없습니다.</p>';
    return report.rows.map(r=>{
      const usage=r.id?characterStats(state,r.id):legacyUsage(state);
      return `<section class="usage-detail-group"><h3>${r.name}</h3><table class="material-details-table"><thead><tr><th scope="col">재련 재료</th><th scope="col">사용량</th></tr></thead><tbody>${[70,80,90].map(level=>`<tr><th scope="row">Lv.${level} 재료</th><td>${usage.materials[level].toLocaleString()}개</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">합계</th><td>${r.amount.toLocaleString()}개</td></tr></tfoot></table></section>`;
    }).join('')+`<p class="usage-details-total">전체 합계 <b>${report.total.toLocaleString()}개</b></p>`;
  };
  const materialTabs=key==='materials'?`<div class="usage-view-tabs" role="group" aria-label="재련 재료 정렬 기준">${[['level','레벨별'],['traveler','여행가별']].map(([value,text])=>`<button class="badge-tab ${materialView===value?'active':''}" data-material-view="${value}" aria-pressed="${materialView===value}">${text}</button>`).join('')}</div>`:'';
  modal(label+' 상세',`<p class="material-details-scope">전체 여행가 · ${key==='materials'?(materialView==='traveler'?'여행가별':'레벨별')+' 재련 재료 사용량':'여행가별 '+(key==='rolls'?'재련 횟수':'사용량')}</p>${materialTabs}<div class="usage-details-scroll">${key==='materials'?(materialView==='traveler'?travelerMaterials():[70,80,90].map(table).join('')):table()}</div>`,'<button class="primary" data-close>확인</button>');
  $('modalContent').querySelectorAll('[data-material-view]').forEach(button=>{button.onclick=()=>{const value=button.dataset.materialView;showAggregateDetails('materials',value);$('modalContent').querySelector(`[data-material-view="${value}"]`).focus({preventScroll:true});};});
}
$('aggregateUsage').onclick=e=>{const button=e.target.closest('[data-usage-details]');if(button)showAggregateDetails(button.dataset.usageDetails);};
function showReset(scope){
  const all=scope==='all',id=state.character,name=character().name;
  const description=all?'모든 여행가의 모든 배지 레벨·보관 슬롯에 저장된 옵션과 새 옵션, 전체 재련 횟수 및 재화 소모 기록을 초기화합니다.':`${name}의 모든 배지 레벨·보관 슬롯에 저장된 옵션과 새 옵션, 재련 횟수 및 재화 소모 기록을 초기화합니다. 전체 합계에서도 해당 여행가의 소모 기록을 제외합니다.`;
  modal(all?'전체 기록과 옵션을 초기화할까요?':`${name}의 기록과 옵션을 초기화할까요?`,`<p class="modal-copy">${description} 보유 재화와 즐겨찾기는 유지됩니다.</p>`,`<button class="secondary" data-close>돌아가기</button><button class="primary" id="confirmReset" data-reset-scope="${scope}" ${all?'':`data-reset-character="${id}"`}>${all?'전체 기록 초기화':name+' 기록 초기화'}</button>`);
}
$('resetAllBtn').onclick=()=>showReset('all');$('resetBtn').onclick=()=>showReset('character');
$('modal').onclick=e=>{if(e.target.closest('[data-close]')){$('modal').close();confirmAction=null;}if(e.target.id==='confirmPending'){const action=confirmAction;hideWarnings=$('hideWarnings').checked;confirmAction=null;$('modal').close();action?.();}if(e.target.id==='confirmReset'){if(e.target.dataset.resetScope==='all')resetSimulation(state);else resetCharacter(state,e.target.dataset.resetCharacter);$('modal').close();render();}};
$('modal').addEventListener('cancel',()=>{confirmAction=null;});render();

function renderTheme(){const dark=document.documentElement.dataset.theme==='dark';$('themeBtn').innerHTML=icon(dark?'sun':'moon');$('themeBtn').setAttribute('aria-label',dark?'라이트 모드로 전환':'다크 모드로 전환');$('themeBtn').title=dark?'라이트 모드로 전환':'다크 모드로 전환';$('themeBtn').setAttribute('aria-pressed',String(dark));}
$('themeBtn').onclick=()=>{const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=theme;try{localStorage.setItem('stella-emblem-theme',theme);}catch{}renderTheme();};renderTheme();
