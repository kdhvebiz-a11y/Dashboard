/* 계약실적 하위 탭 3개(2026-12-10 사용자: "계약실적 탭을 3개로 … 만들어") + 5개년 연속 흐름(2026-12-11).
   ① 계약 현황(contract — 요약 · 목표 · 전체 수주 흐름 · 추세 · 계약 목록) ② 팀별 실적(contractTeam: 직영 · 외주 · 입찰) ③ 사업형태별 실적(contractBiz).
   지금 있던 내용은 없애지 않고 자리만 옮겼다: 팀별 목표 달성 · 월별 마케팅/소개 비율 · 미팅 담당자별 계약 → ②, 사업 분류별 · 사업형태별 계약 → ③.

   2026-12-11 사용자(발표 준비 — 2022~2026 자료로 어떻게 보여 주는 게 좋은지 판단해서 구성):
   "큰 틀에서 전체 수주 용량의 흐름 → 각 파트별 계약 용량 흐름(년도 · 분기 · 월) → 시트에서 구분되는 사업별(발전사업 · 자가소비 · PPA …)로 얼마나 계약했는지
    → 그 파트별로 사업별 · 없는 년도는 놓아두고 있으면 한눈에 · 특히 년도별로 연속적으로 보이는 게 중요하다, 월별로 바꿔도 그렇다"
   "각 사업이 우상향인지, 잘 안 하던 것 중 새로 올라오는 것을 파악하는 것도 중요하다 — 이것도 표현"
   그래서:
   · 년도 · 분기 · 월 단위의 흐름 그래프는 고른 해만이 아니라 **계약 파일이 있는 모든 해를 한 줄로 이어서** 그린다(월별 = 2022년 1월 … 2026년 12월, 해가 바뀌는 칸에 점선과 'NNNN년').
   · 사업 = 계약 파일의 상세 시트 이름 그대로(발전사업 · 자가소비 · PPA 사업 · 리스사업 · 임대사업 · 환경부사업 · 프로젝트 · 협력사 EPC) — 기타(Z) 시트만 「건물지원사업」으로 부른다. 옛 해(2022~2024)는 시트 이름을 여기에 맞춰 읽는다(import-contracts.py old_sheet_kind).
   · 자료가 없는 해는 비워 둔다(0 으로 그리지 않는다): 그 해 파일에 그 사업 시트가 없으면 빈칸, 2022년은 팀 구분이 없어 팀 선이 2023년부터 시작한다(source.businesses · source.teams).
   · 「추세 한눈에」: 사업(팀)마다 해마다의 용량 막대 + 우상향 / 새로 올라옴 / 하락 같은 딱지.
   · 팀별 실적 맨 아래쪽에 「사업별 흐름」 그래프 한 장(파트별 × 사업별 — 전체 · 직영 · 외주 · 입찰 · 마케팅 · 소개를 골라 본다).
   기준은 지금과 같다: 계약 원장의 보고 월(주차는 금~목 보고 주차) · 취소 제외. 계약 조건(조건 바)은 계약 현황 화면의 요약 · 목록에만 걸린다 — 여기 그래프들은 항상 부서 전체다.
   2025년 앞의 해는 대시보드에서 해로 고를 수 없어(상담일지 자료가 없다) 그래프의 그 칸은 눌러도 넘어가지 않는다 — 마우스를 올리면 숫자는 보인다. */
const CT={metric:'capacity',pick:{all:[],team:[],biz:[]},grid:{all:'전체',team:'전체',biz:'전체'},scope:{},open:{},head:null};
/* 사업(시트) 차례와 색. 「입찰(구분 없음)」 = 2023 · 2024년 입찰 시트(사업 구분이 없던 해).
   「건물지원사업」 = 계약 파일의 기타(Z) 시트(2026-12-11 사용자: "기타는 사실상 건물지원사업이기 때문에 건물지원사업으로 바꿔줘" — 가져올 때 이름을 바꿔 담는다. import-contracts.py BUSINESS_RENAME).
   맨 끝의 「기타」는 이 목록에 없는 시트 이름이 새로 생겼을 때만 쓰는 자리다. */
const CT_BIZ=[['발전사업','#2364d2'],['자가소비','#139b78'],['PPA 사업','#8b5ac4'],['리스사업','#cf5185'],['임대사업','#d38a00'],['환경부사업','#2a9d3c'],['건물지원사업','#0a9bb8'],['프로젝트','#5c6b7a'],['협력사 EPC','#e36535'],['협력사 하도','#9aa5b1'],['입찰(구분 없음)','#b08968'],['기타','#7b8794']];
const CT_TEAM=[['직영',0],['외주',1],['입찰',2]];
const ctBizName=r=>{const b=txt(r.business);return CT_BIZ.some(x=>x[0]===b)?b:'기타';};
const ctTeamName=r=>CT_TEAM.some(x=>x[0]===r.category)?r.category:'구분 없음';
/* 직영 계약의 유입: 마케팅 = 원본 유입 칸 「마케팅」(2025년까지 파일의 「그 외」), 소개 = 「소개」 (아래 ctSrcName 과 같은 기준). 유입이 안 적힌 행은 어느 쪽도 아니다.
   유입 칸이 없던 해(2023년까지)는 0 이 아니라 '모름' → 선을 비운다(ctLeadAvail).
   (2026-12-11 사용자: 팀별 흐름 그래프에 "마케팅, 소개도 선택하게 넣어줘") */
const CT_LEAD=[['마케팅','#139b78'],['소개','#cf5185']];
/* 유입 구분(모든 파트 공통): 마케팅 · 소개 · 외주영업. 2025년까지 파일의 「그 외」 = 마케팅(2026-12-11 사용자: "2025년 포함 그 이전은 그 외가 마케팅 — 모든 데이터를 한 번에 마케팅으로").
   가져올 때 「그 외」를 「마케팅」으로 바꿔 담지만(import-contracts.py SOURCE_RENAME) 예전 자료도 읽히게 둘 다 받는다. 안 적힌 행은 ''(유입 미기재). */
const CT_SRC=[['마케팅','#2364d2'],['소개','#cf5185'],['외주영업','#d38a00']];
const ctSrcName=r=>{const v=txt(r.source);return v==='소개'?'소개':v==='마케팅'||v==='그 외'?'마케팅':v==='외주영업'?'외주영업':'';};
const ctSrcAvail=y=>{const rows=ctYearRows(y),map=CT.cache.src||(CT.cache.src=new Map());if(!map.has(y))map.set(y,rows.some(r=>ctSrcName(r)));return map.get(y);};
const ctLead=r=>{if(r.category!=='직영')return '';const n=ctSrcName(r);return n==='마케팅'||n==='소개'?n:'';};
const ctLeadAvail=y=>{const rows=ctYearRows(y),map=CT.cache.lead||(CT.cache.lead=new Map());if(!map.has(y))map.set(y,rows.some(r=>ctLead(r)));return map.get(y);};
/* 팀별 흐름에 덧붙이는 고르기 전용 선(「모두 보기」에는 안 나오고 칩을 눌렀을 때만) */
const ctLeadSeries=()=>CT_LEAD.map(([name,color])=>({name,color,test:r=>ctLead(r)===name,avail:ctLeadAvail}));
const CT_KINDS={
 all:{sect:'contract',noun:'전체',title:'전체 수주',of:()=>'전체',sub:null},
 team:{sect:'contractTeam',noun:'팀',title:'팀별 계약 실적',lead:'직영 · 외주 · 입찰 파트별 계약입니다. 큰 흐름 → 팀별 흐름 → 유입(마케팅 · 소개) 차례로 봅니다. 팀별 사업은 「사업형태별 실적」에서 파트를 골라 봅니다. 2022년은 팀을 나눈 자료가 없습니다.',of:ctTeamName,sub:ctBizName},
 src:{sect:'contractTeam',noun:'유입',title:'유입별 계약',of:ctSrcName,sub:null},
 biz:{sect:'contractBiz',noun:'사업',title:'사업형태별 계약 실적',lead:'계약 파일의 시트(사업)별 계약입니다. 큰 흐름 → 주목할 변화(전체 · 팀별) → 고른 팀의 추세 · 흐름 · 표 차례로 봅니다. 건물지원사업 = 기타(Z) 시트.',of:ctBizName,sub:null}
};
const CT_METRICS={
 capacity:{label:'용량',unit:'MW',of:rows=>Math.round(v10Sum(rows,'capacity')/100)/10},
 count:{label:'건수',unit:'건',of:rows=>rows.length},
 amount:{label:'공사금액',unit:'억',of:rows=>Math.round(v10Sum(rows,'amount')/10000000)/10},
 /* 건당 평균 용량(kW) — 2026-12-11 사용자: "자가소비 계약이 늘어나는지, 계약 용량도 건당 늘어나는지 확인이 필요". 계약이 없는 칸은 점을 찍지 않는다(0 이 아니라 없음). */
 avg:{label:'건당 평균',unit:'kW',of:rows=>rows.length?Math.round(v10Sum(rows,'capacity')/rows.length):null}
};
const ctMw=n=>n>=1000?d1(n/1000)+'MW':i(Math.round(n))+'kW';
/* 증감 글: 보통은 ▲ 8.1%, 열 배가 넘게 늘면 '▲ 188배'(퍼센트가 수천이 되어 읽기 어렵다). a = 앞 기간, b = 뒤 기간(둘 다 0 보다 큼). */
const ctChange=(a,b)=>{const r=(b-a)/a*100;return `<em class="${b>=a?'ct-up':'ct-down'}">${b>=a?'▲':'▼'} ${r>=1000?i(Math.round(b/a))+'배':d1(Math.abs(r))+'%'}</em>`;};
const ctSources=()=>(CONTRACT_DATA.sources||[]);
const ctYears=()=>[...new Set(ctSources().map(s=>Number(s.reportYear)))].sort((a,b)=>a-b);
/* 그 해의 계약 행: 취소 제외 · 보고 월이 있는 행만(월을 알 수 없는 행은 어느 달에도 못 넣으므로 해 합계에서도 뺀다 — 월 합 = 해 합계). */
function ctYearRows(y){
 const data=CONTRACT_DATA;if(!CT.cache||CT.cache.data!==data)CT.cache={data,years:new Map()};
 const key=Number(y);if(!CT.cache.years.has(key))CT.cache.years.set(key,data.records.filter(r=>!r.cancelled&&Number(r.reportYear)===key&&r.reportMonth));
 return CT.cache.years.get(key);
}
const ctAllRows=()=>ctYears().flatMap(ctYearRows);
/* 그 해에 그 분류의 자료가 있는가(없으면 빈칸): 팀은 팀 구분이 있는 해만, 사업은 그 해 파일에 그 시트가 있을 때만. 「구분 없음」은 그런 행이 있는 해만. */
function ctAvail(kind,name,year){
 const src=ctSources().find(s=>Number(s.reportYear)===Number(year));if(!src)return false;
 if(name==='전체'||kind==='all')return true;
 if(kind==='team')return name==='구분 없음'?ctYearRows(year).some(r=>ctTeamName(r)==='구분 없음'):src.teams!==false;
 if(kind==='src')return ctSrcAvail(year);
 return !Array.isArray(src.businesses)||src.businesses.includes(name)||ctYearRows(year).some(r=>ctBizName(r)===name);
}
/* 화면에 올릴 분류: 팀 = 직영 · 외주 · 입찰(+ 구분 없음 행이 있으면 표 · 카드에만), 사업 = 어느 해에든 계약이 한 건이라도 있는 시트만(차례는 CT_BIZ). */
function ctGroups(kind,opts={}){
 const all=ctAllRows().filter(opts.filter||(()=>true));
 if(kind==='all')return [];
 if(kind==='team'){const list=CT_TEAM.map(([name,ix])=>[name,V10.colors[ix]]);if(opts.loose&&all.some(r=>ctTeamName(r)==='구분 없음'))list.push(['구분 없음','#9aa5b1']);return list;}
 if(kind==='src')return CT_SRC.filter(([name])=>all.some(r=>ctSrcName(r)===name));
 return CT_BIZ.filter(([name])=>all.some(r=>ctBizName(r)===name));
}
/* 이 화면에서 고른 해(2026-12-14): 한눈에 막대 · 년도 흐름 그래프 · 추세 표에서 누른 해. 대시보드에서 고를 수 없는 해(계약 파일만 있는 2022~2024년)도 고를 수 있다.
   대시보드의 해가 바뀌면 풀린다(base). 아무것도 안 골랐으면 대시보드의 해. */
const ctPickYear=()=>{const y=Number(DB.year);return CT.head&&CT.head.base===y&&ctYears().includes(CT.head.y)?CT.head.y:y;};
/* 년도 단위의 칸에서는 「고른 칸」 = 고른 해 — 흐름 그래프의 띠 · 고른 칸 숫자 줄이 그 해를 따른다. */
const ctColsPicked=unit=>{const C=ctCols(unit);if(unit==='year')C.selected=[String(ctPickYear())];return C;};
/* 단위별 칸. 년도 · 분기 · 월은 계약 파일이 있는 모든 해를 이어 붙인다. 칸마다 key · label · title · year · rows(아직 오지 않은 칸은 null) · dead(눌러도 못 넘어가는 해).
   주차는 고른 해 안에서만(금~목 보고 주차). */
function ctCols(unit){
 const year=Number(DB.year),today=v10Today(),nowY=Number(today.slice(0,4)),nowM=Number(today.slice(5,7)),thisYear=year===nowY,years=ctYears(),ok=v10Years(),pad=n=>String(n).padStart(2,'0');
 const lastOf=y=>Math.max(y===nowY?nowM:12,...ctYearRows(y).map(r=>Number(r.reportMonth)||0));
 if(unit==='week'){
  const count=cwWeekCount(year),week=cwSelected(year),nowWeek=thisYear?cwThisWeek(year):0,all=Array.from({length:count},(_,n)=>{const range=cwRange(year,n+1);return {range,c:cwContractWeek(range)};});
  let last=Math.max(week,nowWeek||count);for(let k=count;k>last;k--)if(all[k-1].c.count){last=k;break;}
  let prev=0;
  const cols=all.slice(0,last).map((x,n)=>{const m=cwContractMonth(x.range,year),name=cwContractSlotName(x.range),first=!!m&&m!==prev;if(m)prev=m;
   return {week:n+1,key:n+1,year,label:`${n+1}주`,title:`${n+1}주차`,span:cwLabel(x.range.meetStart,x.range.meetEnd),period:`${cwLabel(x.range.meetStart,x.range.meetEnd)} (금~목)${name?` · ${name}`:''}`,mark:first?`${m}월 시작`:'',rows:x.range.meetStart>today&&!x.c.count?null:x.c.rows};});
  return {unit,noun:'주차',attr:'data-cw-week',selected:[week],now:nowWeek,nowLabel:'이번 주',cols};
 }
 if(unit==='year')return {unit,noun:'해',attr:'data-ct-go',selected:[String(year)],now:String(nowY),nowLabel:'올해',
  cols:years.map(y=>({key:String(y),year:y,label:`${y}년`,title:`${y}년`,period:y===nowY?`${nowM}월까지 · 진행 중`:'',rows:ctYearRows(y),dead:!ok.includes(y)}))};
 if(unit==='quarter')return {unit,noun:'분기',attr:'data-ct-go',selected:state.mode==='quarter'?state.quarters.map(q=>`${year}-Q${q}`):[],now:`${nowY}-Q${qOf(nowM)}`,nowLabel:'이번 분기',
  cols:years.flatMap(y=>{const last=lastOf(y),rows=ctYearRows(y);return [1,2,3,4].map(q=>{const ms=[q*3-2,q*3-1,q*3];return {key:`${y}-Q${q}`,year:y,n:q,label:`${q}분기`,title:`${y}년 ${q}분기`,period:`${ms[0]}~${ms[2]}월`,mark:q===1?`${y}년`:'',rows:ms[0]>last?null:rows.filter(r=>ms.includes(Number(r.reportMonth))),dead:!ok.includes(y)};});})};
 return {unit:'month',noun:'달',attr:'data-ct-go',selected:state.mode==='month'?state.months.map(m=>`${year}-${pad(m)}`):[],now:`${nowY}-${pad(nowM)}`,nowLabel:'이번 달',
  cols:years.flatMap(y=>{const last=lastOf(y),rows=ctYearRows(y);return Array.from({length:12},(_,j)=>j+1).map(m=>({key:`${y}-${pad(m)}`,year:y,n:m,label:`${m}월`,title:`${y}년 ${m}월`,mark:m===1?`${y}년`:'',rows:m>last?null:rows.filter(r=>Number(r.reportMonth)===m),dead:!ok.includes(y)}));})};
}
/* 흐름 그래프: 전체 + 분류별 선을 한 그래프에(가로로 긴 그래프). 위에 [용량 | 건수 | 공사금액] 과 분류 고르기 칩. 자료가 없는 해는 선을 끊는다.
   opts.filter = 그 행들만(파트별 × 사업별: 한 팀의 행), opts.total = 합계 선 이름, opts.plain = 칩 · 단추 없이(여러 장을 나란히 놓을 때), opts.height.
   opts.pickKey = 칩 고르기를 따로 기억할 이름(팀마다 한 장씩인 사업별 흐름: 'biz@직영'), opts.every = 선이 없어도 칩으로는 다 보여 줄 분류, opts.noneTitle = 그 흐린 칩의 설명.
   opts.extra = 고르기 전용 선 [{name,color,test(행),avail(해)}] — 「모두 보기」에는 안 나오고 칩을 눌렀을 때만 그린다(팀별 흐름의 마케팅 · 소개), opts.extraLabel = 그 칩들 앞의 작은 글, opts.top = 단추 · 칩 줄 위에 얹을 것(사업별 흐름의 파트 고르기).
   (2026-12-11 사용자: "직영 · 사업별 년도 흐름에서 모든 사업분류를 다 표시해 주고 선택할 수 있게 · 없으면 지금처럼 없게 · 외주 입찰도 마찬가지") */
function ctFlow(kind,C,title,sub,opts={}){
 const K=CT_KINDS[kind],M=CT_METRICS[CT.metric]||CT_METRICS.capacity,pass=opts.filter||(()=>true),groups=ctGroups(kind,{filter:opts.filter}),N=C.cols.length,totalName=opts.total||'전체',pickKey=opts.pickKey||kind;
 /* 한 팀의 사업별 흐름에서: 그 해 그 팀의 계약이 「입찰(구분 없음)」(사업을 나누지 않던 해)으로만 적혀 있으면 다른 사업은 0 이 아니라 '모름'이다 → 비워 둔다. */
 const loose='입찰(구분 없음)',blind=new Map(),unknown=y=>{if(!opts.filter||kind!=='biz')return false;if(!blind.has(y))blind.set(y,ctYearRows(y).some(r=>pass(r)&&ctBizName(r)===loose));return blind.get(y);};
 const val=(c,name)=>{if(!c.rows)return null;if(name!==totalName&&!ctAvail(kind,name,c.year))return null;if(opts.need&&!opts.need(c.year))return null;if(name!==totalName&&name!==loose&&unknown(c.year))return null;return M.of(c.rows.filter(r=>pass(r)&&(name===totalName||K.of(r)===name)));};
 const extra=(opts.extra||[]).map(x=>({name:x.name,color:x.color,test:x.test,extra:true,values:C.cols.map(c=>!c.rows||(x.avail&&!x.avail(c.year))?null:M.of(c.rows.filter(r=>pass(r)&&x.test(r))))}));
 const series=[{name:totalName,color:'var(--ink2)',values:C.cols.map(c=>val(c,totalName))},...groups.map(([name,color])=>({name,color,values:C.cols.map(c=>val(c,name))})),...extra];
 const picked=opts.plain?[]:(CT.pick[pickKey]||[]).filter(n=>series.some(s=>s.name===n)),shown=picked.length?series.filter(s=>picked.includes(s.name)):series.filter(s=>!s.extra);
 const metric=`<div class="seg ct-metric" role="group" aria-label="그래프에 그릴 값">${Object.entries(CT_METRICS).map(([key,m])=>`<button type="button" data-ct-metric="${key}" class="${M===m?'on':''}">${m.label}</button>`).join('')}</div>`;
 /* 칩: 합계 + 분류. opts.every 가 있으면 이 그래프에 선이 없는 분류도 칩으로는 보여 준다(흐리게 · 누를 수 없음) — 선 · 말풍선에는 지금처럼 넣지 않는다. */
 const chipList=[series[0],...(opts.every||groups).map(([name,color])=>series.find(s=>s.name===name)||{name,color,none:true})];
 const chipOf=s=>`<button type="button" class="${picked.includes(s.name)?'on':''}" data-ct-pick="${esc(pickKey)}|${esc(s.name)}" style="--chip:${s.color}">${esc(s.name)}</button>`;
 const extraChips=extra.length?`<span class="ct-chip-sep">${esc(opts.extraLabel||'')}</span>${extra.map(chipOf).join('')}`:'';
 const chips=chipList.length>1?`<div class="biz-chips cw-own-chips" role="group" aria-label="그래프에 표시할 ${esc(K.noun)}"><button type="button" class="${picked.length?'':'on'}" data-ct-pick="${esc(pickKey)}|*" style="--chip:var(--s1)">모두 보기</button>${chipList.map(s=>s.none
  ?`<button type="button" class="ct-chip-none" disabled title="${esc(opts.noneTitle||'계약 없음')}" style="--chip:${s.color}">${esc(s.name)}</button>`
  :chipOf(s)).join('')}${extraChips}</div>`:'';
 const head=opts.plain?'':`${opts.top||''}<div class="ct-flow-head">${metric}${chips}</div>`;
 /* 말풍선 · 고른 칸 줄의 덧붙임: 분류를 골랐으면 고른 분류만의 건수 · 용량 · 금액, 아니면 전체. */
 const only=picked.length&&!picked.includes(totalName)?series.filter(s=>picked.includes(s.name)):null,inPick=r=>only.some(s=>s.test?s.test(r):K.of(r)===s.name);
 const detail=k=>{const all=C.cols[k].rows;if(!all)return null;const rs=all.filter(r=>pass(r)&&(!only||inPick(r)));return [`${only?only.map(s=>s.name).join(' + ')+' ':''}건수 · 용량 · 금액`,`${i(rs.length)}건 · ${ctMw(v10Sum(rs,'capacity'))} · ${contractMoney(v10Sum(rs,'amount'))}${rs.length?` · 건당 ${i(Math.round(v10Sum(rs,'capacity')/rs.length))}kW`:''}`];};
 const thin=N>8||shown.length>5;
 return cwWideLine(title,sub,C.cols,shown,{unit:M.unit,height:opts.height||340,spread:true,rank:true,rankFirst:totalName,thin,head,detail,attr:C.attr,selected:C.selected,now:C.now,nowLabel:C.nowLabel,stripLast:true,deadAttr:C.unit==='year'?'data-ct-head':'',
  step:C.unit==='week'?CW_WIDE_STEP:Math.max(CW_WIDE_STEP,Math.min(N<=3?660:330,Math.round(1300/Math.max(N,1)))),
  hint:`◀ ▶ 로 넘겨 봅니다 · ${thin&&shown.length>2?'숫자는 합계와 고른 칸에만 적었습니다 · ':''}칸에 마우스를 올리면 그 ${C.noun} 숫자가 보입니다${C.unit==='week'?' · 누르면 그 주로 바뀝니다':C.unit==='year'?' · 해를 누르면 그 해의 숫자가 나옵니다(2025년부터는 대시보드 전체가 그 해로 바뀝니다)':' · 2025년부터의 칸은 누르면 그 기간으로 바뀝니다'}`});
}
/* 파트별 × 사업별 흐름 한 장. 위의 「파트」 단추로 전체 · 직영 · 외주 · 입찰 · (직영 유입) 마케팅 · 소개 중 하나를 골라 그 계약을 사업(시트)별 선으로 본다.
   (2026-12-11 사용자: 월 × 팀 표와 사업별 흐름은 "하나의 것 · 해당 흐름표에서 전체 직영 외주 입찰을 선택해서 볼 수 있도록 · 거기에 마케팅 소개도 · 선택할 수 있게")
   — 앞서 팀마다 한 장씩 세 장이던 것을 한 장으로 모았다. 사업 칩은 모든 사업을 다 보여 주고(그 파트에 계약이 없으면 흐린 칩), 고른 사업은 파트마다 따로 기억한다. */
function ctScopes(){
 return [{name:'전체',color:'var(--ink2)',total:'전체',what:'전체 계약을'},
  ...CT_TEAM.map(([team,ix])=>({name:team,color:V10.colors[ix],total:`${team} 전체`,filter:r=>ctTeamName(r)===team,need:y=>ctAvail('team',team,y),what:`${team} 파트가 계약한 것을`,gap:'2022년은 팀 구분이 없어 비어 있습니다'})),
  ...CT_LEAD.map(([name,color])=>({name,color,lead:true,total:`${name} 전체`,filter:r=>ctLead(r)===name,need:ctLeadAvail,what:`직영 계약 중 ${name} 유입을`,gap:'유입 칸이 없던 해는 비어 있습니다'}))];
}
/* 한눈에(맨 위): 결론 한 줄 + 해마다 쌓은 막대 + 고른 해의 구성 표. 보고받는 사람이 첫 화면에서 '전체가 얼마나 컸고 그 안의 구성이 어떻게 바뀌었나'를 바로 보게 한다.
   (2026-12-11 사용자: "참석자로 보고를 받는 입장에서 보기 좋은지 · 서칭을 통해 시안성 좋은 것 · 보고용으로 좋은 것을 확인하고 수정")
   찾아본 기준: ① 결론(머리 숫자)을 맨 위에 크게 ② 전체 안의 구성이 해마다 어떻게 바뀌는지는 선 여러 개보다 쌓은 막대 ③ 선이 많은 그래프(스파게티)는 피한다 ④ 같은 숫자를 두 번 적지 않는다.
   막대 높이 = 그 해 계약 용량(모든 해 같은 기준), 색 = 분류(고른 해에 큰 것이 아래). 막대를 누르면 그 해로(대시보드에서 고를 수 있는 해만). */
/* 단추 고르기: 누른 것을 넣고 빼기(여러 개). 「한눈에」 칸의 팀 단추(headTeam) · 사업 단추(headBiz)는 하나씩 —
   2026-12-17 사용자: "여기서는 직영 외주 입찰이 중복 선택이 안 되게" · 2026-12-18 사용자: "건물지원사업 클릭하고 환경부사업 클릭하면 하나씩만 보이게 · 같이 보이게 하지 말고"
   · 2026-12-18 사용자: "사업별 년도 흐름도 하나 선택하면 하나씩만 보이게"(흐름 그래프의 사업 칩 = biz)
   → 다른 것을 누르면 그것으로 바뀌고, 같은 것을 다시 누르면 전체로. 팀별 흐름 그래프의 칩(team)은 여러 개 그대로. */
const CT_PICK_ONE=['headTeam','headBiz','biz'];
function ctPickToggle(kind,name){const list=(CT.pick[kind]||[]).slice();
 CT.pick[kind]=name==='*'?[]:CT_PICK_ONE.includes(kind)?(list.includes(name)?[]:[name]):list.includes(name)?list.filter(n=>n!==name):[...list,name];return CT.pick[kind];}
/* 발전사업 묶음 vs 자가소비 묶음(2026-12-18 사용자: "발전사업 : 발전사업, 임대사업, 협력사EPC, PPA사업 / 자가소비 : 건물지원사업, 환경부사업, 자가소비, 임대사업 —
   2개를 각각 합산해서 매년 발전사업 비율이 높아지는지 자가소비 비율이 높아지는지도 표현"):
   사업(시트)을 두 묶음으로 합쳐 해마다 계약 용량 비중을 견준다. 임대사업이 두 쪽에 다 적혀 있어 한 번만 세려고 발전사업 묶음에 넣고, 어느 쪽에도 없던 리스사업을 자가소비 묶음에 넣었다
   (두 번째 「임대사업」을 리스사업으로 읽음 — 사용자 확인 필요). 두 목록에 없는 시트 이름은 「그 밖」(있을 때만 회색으로).
   해마다 한 줄: 두 묶음의 비중(크게) · 용량 · 건수 + 100% 막대 + 앞 해보다 어느 쪽 비중이 높아졌나(%p). 맨 위 = 쉬운 말 두 줄. */
const CT_SIDES=[['발전사업 묶음','g',['발전사업','임대사업','협력사 EPC','PPA 사업']],['자가소비 묶음','s',['건물지원사업','환경부사업','자가소비','리스사업']]];
const ctSideOf=r=>{const b=ctBizName(r),x=CT_SIDES.find(v=>v[2].includes(b));return x?x[0]:'그 밖';};
function ctSideData(){
 return ctYears().map(y=>{const rows=ctYearRows(y),tot=v10Sum(rows,'capacity'),part=name=>{const rs=rows.filter(r=>ctSideOf(r)===name),cap=v10Sum(rs,'capacity');
   return {name,cap,n:rs.length,share:tot?cap/tot:0,items:[...new Set(rs.map(ctBizName))].map(b=>[b,v10Sum(rs.filter(r=>ctBizName(r)===b),'capacity')]).sort((p,q)=>q[1]-p[1])};};
  return {y,tot,n:rows.length,gen:part(CT_SIDES[0][0]),self:part(CT_SIDES[1][0]),etc:part('그 밖')};}).filter(d=>d.tot>0);
}
function ctBizSides(){
 const D=ctSideData();if(D.length<2)return '';
 const nowY=Number(v10Today().slice(0,4)),pc=v=>d1(v*100)+'%',pp=v=>d1(Math.abs(v)*100)+'%p',last=D[D.length-1],prev=D[D.length-2];
 const tip=(d,x)=>`${d.y}년 ${x.name} ${ctMw(x.cap)} · ${i(x.n)}건 · ${pc(x.share)}${x.items.length?' — '+x.items.map(([b,c])=>`${b} ${ctMw(c)}`).join(' · '):''}`;
 /* 앞 해보다 비중이 높아진 쪽: 두 묶음 가운데 높아진 것(둘 다면 더 많이 높아진 것). 둘 다 낮아졌으면 그 밖이 늘어난 해다. */
 const rise=(d,p)=>{if(!p)return null;const c=[[d.self,p.self,'s'],[d.gen,p.gen,'g'],[d.etc,p.etc,'e']].map(([x,px,cls])=>({x,px,cls,df:x.share-px.share})),two=c.slice(0,2).filter(v=>v.df>=.0005).sort((a,b)=>b.df-a.df);return two[0]||(c[2].df>=.0005?c[2]:null);};
 const row=(d,k)=>{const p=k?D[k-1]:null,up=rise(d,p);
  const lab=(x,cls,right)=>`<span class="ct-sd-lab ${cls}${right?' r':''}" title="${esc(tip(d,x))}"><i></i>${esc(x.name)} <strong>${pc(x.share)}</strong>${x.cap?ctMw(x.cap):'—'} · ${i(x.n)}건</span>`;
  const seg=(x,cls)=>x.cap>0?`<span class="${cls}" style="flex:${(x.share*100).toFixed(2)}" title="${esc(tip(d,x))}"></span>`:'';
  return `<div class="ct-sd-row${d.y===last.y?' now':''}"><div class="ct-sd-year">${d.y}년${d.y===nowY?'<small>진행 중</small>':''}</div>`
   +`<div class="ct-sd-mid"><div class="ct-sd-labs">${lab(d.gen,'g')}${d.etc.cap>0?`<span class="ct-sd-lab e" title="${esc(tip(d,d.etc))}"><i></i>그 밖 <strong>${pc(d.etc.share)}</strong></span>`:''}${lab(d.self,'s',true)}</div><div class="ct-sd-bar">${seg(d.gen,'g')}${seg(d.etc,'e')}${seg(d.self,'s')}</div></div>`
   +(!p?'<span class="ct-sd-chg none">—</span>':!up?'<span class="ct-sd-chg none">변화 없음</span>':`<span class="ct-sd-chg ${up.cls}" title="${p.y}년 ${esc(up.x.name)} ${pc(up.px.share)} → ${d.y}년 ${pc(up.x.share)}"><i></i>${esc(up.x.name.replace(' 묶음',''))} ▲ ${pp(up.df)}</span>`)+`</div>`;};
 const up=rise(last,prev),etcNames=[...new Set(D.flatMap(d=>d.etc.items.map(x=>x[0])))],etcYears=D.filter(d=>d.etc.cap>0).map(d=>d.y+'년');
 /* 맨 위 요약을 크게(2026-12-18 사용자: "여기서 이 부분을 좀 더 강조해 주고 · 자가소비 묶음 비중 / 발전사업 묶음 비중 각각 표현해 줘"):
    ① 큰 한 줄 = 올해 어느 묶음 비중이 높아졌나(앞 해 → 올해 · %p) ② 카드 둘 = 자가소비 묶음 비중 · 발전사업 묶음 비중을 해마다 따로(가장 최근 해를 크게, 첫 해보다 몇 %p). */
 const head=`<p class="ct-sd-head${up?' '+up.cls:''}">${up?`<b>${last.y}년</b>에는 <mark class="${up.cls}">${esc(up.x.name)}</mark> 비중이 높아졌습니다<strong>${pc(up.px.share)} → ${pc(up.x.share)}</strong><span>▲ ${pp(up.df)}</span>`:`<b>${last.y}년</b> 두 묶음의 비중은 ${prev.y}년과 같습니다`}${last.y===nowY?'<small>진행 중인 숫자</small>':''}</p>`;
 const card=(key,cls)=>{const a0=D[0][key],z=last[key],df=z.share-a0.share;
  /* 카드 안 작은 막대(2026-12-18 사용자: "색상 좀 이쁘게 디자인 좀 해 봐라"): 해마다 기둥 하나 — 높이 = 그 묶음 비중(그 카드에서 가장 큰 해 대비), 옛 해일수록 옅게, 가장 최근 해는 진하게 · 숫자 크게. */
  const mx=Math.max(1e-9,...D.map(d=>d[key].share));
  return `<div class="ct-sd-card ${cls}"><h4><i></i>${esc(z.name)} 비중<em>${D[0].y}년보다 ${Math.abs(df)<.0005?'같음':`${df>0?'▲':'▼'} ${pp(df)}`}</em></h4><div class="ct-sd-steps" style="--n:${D.length}">${D.map((d,k)=>`<span class="ct-sd-step${k===D.length-1?' now':''}" title="${esc(tip(d,d[key]))}"><b>${pc(d[key].share)}</b><em style="--h:${(d[key].share/mx*100).toFixed(1)};--o:${(D.length>1?.42+.58*k/(D.length-1):1).toFixed(2)}"></em><small>${d.y}년</small></span>`).join('')}</div></div>`;};
 const read=head+`<div class="ct-sd-cards">${card('self','s')}${card('gen','g')}</div>`;
 const def=`<div class="ct-sd-def">${CT_SIDES.map(([name,cls,list])=>`<span class="${cls}"><i></i><b>${esc(name)}</b> = ${list.map(esc).join(' · ')}</span>`).join('')}${etcNames.length?`<span class="e"><i></i><b>그 밖</b> = ${etcNames.map(esc).join(' · ')}(${etcYears.join(' · ')} — 두 묶음 어디에도 없는 시트)</span>`:''}</div>`;
 return v10Panel(`발전사업 vs 자가소비 · 해마다 어느 쪽 비중이 높아지나`,`사업을 두 묶음으로 합쳐 그 해 계약 용량에서 차지하는 비중을 견줍니다 · 오른쪽 = 앞 해보다 비중이 높아진 쪽(%p) · 계약 원장 보고 월 기준 · 취소 제외`,
  `<div class="ct-sd">${read}${def}${D.map(row).join('')}</div>`);
}
function ctHeadline(kind){
 const K=CT_KINDS[kind],years=ctYears(),focus=Number(DB.year),nowY=Number(v10Today().slice(0,4)),groups=ctGroups(kind,{loose:true});
 if(years.length<2||!years.includes(focus)||!groups.length)return '';
 const data0=years.map(y=>{const rows=ctYearRows(y);return {y,n:rows.length,cap:v10Sum(rows,'capacity'),parts:groups.map(([name,color])=>{const rs=rows.filter(r=>K.of(r)===name);return {name,color,cap:v10Sum(rs,'capacity'),n:rs.length};})};});
 /* 팀 고르기(2026-12-17 사용자: "한눈에 · 해마다 팀별 계약 여기도 팀별 년도 흐름처럼 전체 직영 외주 입찰 선택할 수 있게 하는 버튼"):
    전체(기본) = 모든 팀을 쌓아서. 팀을 하나 이상 고르면 그 팀만 쌓는다 — 막대 높이 · 머리 숫자 · 증감 · 오른쪽 표가 모두 고른 팀의 합으로 바뀐다(비중은 그 해 전체 대비 그대로).
    팀을 나누지 않던 해(2022)는 비운다. 고른 것은 CT.pick.headTeam(흐름 그래프의 칩과 따로) — 칩 누르기는 data-ct-pick 공통 처리.
    사업형태별 실적의 「한눈에 · 해마다 사업별 계약」도 같은 단추(2026-12-17 사용자: "여기에도 위에 발전사업 건물지원 환경부사업 버튼 눌러서 보이게") — 고른 것은 CT.pick.headBiz, 그 사업 계약이 없는 해는 「계약 없음」. */
 const pickKey=kind==='team'?'headTeam':kind==='biz'?'headBiz':'',capNow=n=>((data0.find(d=>d.y===focus)||{parts:[]}).parts.find(x=>x.name===n)||{cap:0}).cap;
 /* 단추 차례: 팀은 정한 차례(직영 · 외주 · 입찰), 사업은 보는 해 용량이 큰 것부터(오른쪽 표와 같은 차례). */
 const teamNames=(pickKey?groups.map(g=>g[0]).filter(n=>!/구분 없음/.test(n)):[]).sort((p,q)=>kind==='biz'?capNow(q)-capNow(p):0),sel=teamNames.filter(n=>(CT.pick[pickKey]||[]).includes(n)).slice(0,CT_PICK_ONE.includes(pickKey)?1:99),picking=sel.length>0;
 const data=data0.map(d=>{const ps=picking?d.parts.filter(p=>sel.includes(p.name)):d.parts;return {...d,all:d.cap,allN:d.n,parts:ps,cap:picking?ps.reduce((a,p)=>a+p.cap,0):d.cap,n:picking?ps.reduce((a,p)=>a+p.n,0):d.n};});
 const F=data.find(d=>d.y===focus),P=data.find(d=>d.y===focus-1)||null,top=Math.max(1,...data.map(d=>d.cap)),H=205,share=(a,b)=>b?d1(a/b*100)+'%':'—';
 if(!F.all)return '';
 /* 막대에서 고른 해(2026-12-14 사용자: "그래프 년도를 선택하면 옆에 표에서 수치가 자세히 나오게" · "2024년 이전은 왜 선택이 안 돼"):
    막대를 누르면 대시보드의 해를 바꾸지 않고 오른쪽 표만 그 해의 구성으로 바꾼다 — 그래서 계약 파일만 있는 해(2022~2024)도 고를 수 있다. 대시보드의 해를 바꾸면 고른 것은 풀린다. */
 const pickY=ctPickYear(),S=data.find(d=>d.y===pickY),SP=data.find(d=>d.y===pickY-1)||null,looseName=n=>/구분 없음/.test(n);
 const names=picking?sel:groups.map(g=>g[0]),of=(d,name)=>d?d.parts.find(p=>p.name===name):null,order=names.slice().sort((a,b)=>of(F,b).cap-of(F,a).cap);
 /* 눈여겨볼 것: 가장 큰 것 · 새로 올라온 것(앞 해에 없었음) · 올해 없는 것(앞 해에는 있었음) */
 const live=order.map(name=>({now:of(F,name),was:of(P,name)})),big=live[0].now,fresh=P?live.filter(x=>x.now.cap>0&&!(x.was&&x.was.cap>0)&&x.now.name!=='구분 없음'):[],gone=live.filter(x=>!x.now.cap&&x.was&&x.was.cap>0);
 const notes=picking?[`<span>${focus}년 전체 ${ctMw(F.all)} 가운데 <b>${share(F.cap,F.all)}</b></span>`,sel.length>1?`<span>${order.map(n=>`<b>${esc(n)}</b> ${ctMw(of(F,n).cap)}`).join(' · ')}</span>`:''].filter(Boolean).join(''):[`<span>가장 큰 ${esc(K.noun)} <b>${esc(big.name)}</b> ${ctMw(big.cap)} · ${share(big.cap,F.cap)}</span>`,
  fresh.length?`<span>★ 새로 올라옴 ${fresh.map(x=>`<b>${esc(x.now.name)}</b> ${ctMw(x.now.cap)}`).join(' · ')}</span>`:'',
  gone.length?`<span>○ ${focus}년 계약 없음 ${gone.map(x=>`<b>${esc(x.now.name)}</b>`).join(' · ')}</span>`:''].filter(Boolean).join('');
 const text=`<div class="ct-head-text"><p class="ct-head-main"><b>${focus}년</b> ${picking?esc(sel.join(' + '))+' ':''}계약 <strong>${F.cap?ctMw(F.cap):'없음'}</strong> · ${i(F.n)}건${P&&P.cap?`<span class="ct-head-diff">${focus-1}년 ${ctMw(P.cap)}보다 ${ctChange(P.cap,F.cap)}</span>`:''}${focus===nowY?'<em class="ct-head-live">진행 중</em>':''}</p><p class="ct-head-notes">${notes}</p></div>`;
 const col=(d,k)=>{const on=d.y===pickY,prev=k?data[k-1]:null,h=Math.max(2,d.cap/top*H),na=picking&&(kind==='team'?!sel.some(n=>ctAvail('team',n,d.y)):!d.cap);
  const segs=order.map(name=>of(d,name)).filter(p=>p.cap>0).map(p=>{const px=p.cap/top*H;return `<span style="flex:${p.cap.toFixed(2)} 1 0;background:${p.color}" title="${d.y}년 ${esc(p.name)} ${ctMw(p.cap)} · ${i(p.n)}건 · ${share(p.cap,d.all)}">${px>=17?`<b>${ctMw(p.cap)}</b>`:''}${px>=36?`<small>${share(p.cap,d.all)}</small>`:''}</span>`;}).join('');
  return `<div class="ct-stack-col${on?' on':''}" data-ct-head="${d.y}" title="${d.y}년 숫자를 오른쪽 표에 보기"><div class="ct-stack-top"><b>${d.cap?ctMw(d.cap):'—'}</b><small>${na?(kind==='team'?'팀 구분 없음':'계약 없음'):`${i(d.n)}건${prev&&prev.cap&&d.cap?` · ${ctChange(prev.cap,d.cap)}`:''}`}</small></div><div class="ct-stack-bar" style="height:${h.toFixed(0)}px">${segs}</div><div class="ct-stack-x">${d.y}년${d.y===nowY?'<small>진행 중</small>':''}</div></div>`;};
 /* 오른쪽 표 = 고른 해의 구성(그 해 용량 큰 순) · 건수 · 비중 · 건당 평균 · 앞 해 대비. 앞 해에 그 구분 자체가 없었으면(팀을 나누지 않던 해) 「새로」라 하지 않고 비운다. */
 const picked=names.map(name=>({now:of(S,name),was:of(SP,name)})).sort((a,b)=>b.now.cap-a.now.cap).filter(x=>x.now.cap>0||(x.was&&x.was.cap>0&&!looseName(x.now.name)));
 const prevKnown=name=>kind!=='team'||ctAvail('team',name,pickY-1);
 const rows=picked.map(x=>{const p=x.now,w=x.was;
  return `<li title="${pickY}년 ${esc(p.name)}${p.n?` · 건당 ${i(Math.round(p.cap/p.n))}kW`:''}"><i style="background:${p.color}"></i><b>${esc(p.name)}</b><span>${p.cap?ctMw(p.cap):'—'}</span><small>${p.cap?`${i(p.n)}건 · ${share(p.cap,S.all)}`:''}</small><span class="chg">${!SP?'':p.cap&&w&&w.cap?ctChange(w.cap,p.cap):p.cap?(looseName(p.name)||!prevKnown(p.name)?'':'<em class="ct-up">새로</em>'):'<em class="ct-down">없음</em>'}</span></li>`;}).join('');
 const legend=`<div class="ct-stack-side"><p class="ct-stack-legend-head"><b>${pickY}년</b> ${picking?esc(sel.join(' + ')):esc(K.noun)+'별 구성'} · 합계 ${ctMw(S.cap)} · ${i(S.n)}건${picking&&S.all?` · 전체의 ${share(S.cap,S.all)}`:''}${SP?` · ${pickY-1}년 대비`:''}${pickY===nowY?' · 진행 중':''}</p><ul class="ct-stack-legend${picked.length<=4?' few':''}">${rows}</ul></div>`;
 const chips=teamNames.length>1?`<div class="biz-chips cw-own-chips ct-head-chips" role="group" aria-label="볼 ${esc(K.noun)} 고르기"><button type="button" class="${picking?'':'on'}" data-ct-pick="${pickKey}|*" style="--chip:var(--s1)">전체</button>${teamNames.map(n=>`<button type="button" class="${sel.includes(n)?'on':''}" data-ct-pick="${pickKey}|${esc(n)}" style="--chip:${(groups.find(g=>g[0]===n)||[])[1]}">${esc(n)}</button>`).join('')}</div>`:'';
 return v10Panel(`한눈에 · 해마다 ${K.noun}별 계약`,`막대 높이 = 그 해 계약 용량 · 색 = ${K.noun}${groups.some(g=>g[0]==='구분 없음')?' · 회색 = 팀을 나누지 않던 해':''} · 막대를 누르면 그 해의 숫자가 오른쪽 표에 나옵니다${chips?` · 단추로 ${esc(K.noun)}을 골라 볼 수 있습니다(${CT_PICK_ONE.includes(pickKey)?'하나씩':'여러 개 가능'})`:''}`,
  chips+`<div class="ct-head">${text}<div class="ct-stack-wrap"><div class="ct-stack">${data.map(col).join('')}</div></div>${legend}</div>`).replace('<section class="v10-panel">','<section class="v10-panel ct-head-panel">');
}
/* 주목할 변화(사업형태별 실적): 전체 · 직영 · 외주 · 입찰 네 칸에 사업을 용량 큰 순으로 적고, 앞 해 같은 기간과 견줘 무엇이 늘고 줄었는지 딱지로 보인다.
   (2026-12-14 사용자: "전체적으로, 그리고 직영 외주 입찰 각 팀별로 발전사업이 늘었는지 건물지원사업이 늘었는지 임대사업이 갑자기 늘었는지 · 주목해야 하는 건 어떤 건지에 대한 백데이터와 흐름을 직관적으로")
   ★ 새로 = 앞 해 같은 기간에 없던 사업, 급증 = 2배 이상, 급감 = 절반 이하, 없음 = 앞 해에는 있었는데 올해 없음 — 이 넷은 노란 바탕. 칸 머리를 누르면 아래 추세 표 · 그래프 · 표가 그 팀으로 바뀐다. */
/* 2026-12-14 사용자: "상승분 옆에 전체 용량 대비 발전사업 등 각각 비율 몇 % 적어 줘" → 용량 옆에 비중(그 칸 합계 대비) 칸. 증감 % 와 헷갈리지 않게 칸 이름 줄(사업 · 용량 · 비중 · 전년 대비)을 둔다. */
function ctWatch(S){
 const years=ctYears(),focus=Number(DB.year),prevY=focus-1,today=v10Today(),nowY=Number(today.slice(0,4)),nowM=Number(today.slice(5,7));
 if(!years.includes(focus)||!years.includes(prevY))return '';
 const lastM=focus===nowY?Math.max(nowM,...ctYearRows(focus).map(r=>Number(r.reportMonth)||0)):12,upto=rows=>rows.filter(r=>Number(r.reportMonth)<=lastM),cur=upto(ctYearRows(focus)),prev=upto(ctYearRows(prevY)),biz=ctGroups('biz');
 const tag=(was,now)=>{const r=was?now/was:0;return !was&&now?['new','★ 새로']:was&&!now?['gone','없음']:r>=2?['surge',`▲ ${r>=10?i(Math.round(r)):d1(r)}배`]:r<=.5?['drop',`▼ ${d1((1-r)*100)}%`]:null;};
 const col=x=>{const pass=x.filter||(()=>true),a=cur.filter(pass),b=prev.filter(pass),known=!x.need||x.need(prevY),capA=v10Sum(a,'capacity'),capB=v10Sum(b,'capacity');
  const items=biz.map(([name,color])=>{const n=a.filter(r=>ctBizName(r)===name),w=b.filter(r=>ctBizName(r)===name);return {name,color,now:v10Sum(n,'capacity'),count:n.length,was:v10Sum(w,'capacity')};}).filter(v=>v.now>0||(known&&v.was>0)).sort((p,q)=>q.now-p.now);
  const list=items.map(v=>{const t=known?tag(v.was,v.now):null;
   return `<li class="${t?'hot':''}" title="${prevY}년 같은 기간 ${v.was?ctMw(v.was):'없음'} → ${focus}년 ${v.now?ctMw(v.now)+' · '+i(v.count)+'건 · '+esc(x.name)+' 합계의 '+v10Rate(v.now,capA):'없음'}"><i style="background:${v.color}"></i><b>${esc(v.name)}</b><span>${v.now?ctMw(v.now):'—'}</span><u class="ct-watch-share">${v.now&&capA?v10Rate(v.now,capA):''}</u>${t?`<em class="ct-watch-tag ${t[0]}">${t[1]}</em>`:known&&v.was&&v.now?`<small>${ctChange(v.was,v.now)}</small>`:'<small></small>'}</li>`;}).join('');
  return `<article class="ct-watch-col${S&&x.name===S.name?' on':''}" style="--team:${x.color}"><button type="button" class="ct-watch-head" data-ct-scope="biz|${esc(x.name)}" title="아래 추세 표 · 그래프 · 표를 ${esc(x.name)}(으)로 바꾸기"><b>${esc(x.name)}</b><strong>${capA?ctMw(capA):'—'}</strong>${known&&capA&&capB?`<span>${ctChange(capB,capA)}</span>`:''}</button>${list?`<ul><li class="ct-watch-labels" aria-hidden="true"><i></i><b>사업</b><span>용량</span><u class="ct-watch-share">비중</u><small>${known?prevY+'년 대비':''}</small></li>${list}</ul>`:`<p class="ct-watch-none">${focus}년 계약 없음</p>`}</article>`;};
 return v10Panel(`주목할 변화 · 전체와 팀별 사업`,`${focus}년 1~${lastM}월을 ${prevY}년 같은 기간과 견줌${focus===nowY?' · 진행 중':''} · 비중 = 그 칸(전체 · 팀) 합계에서 그 사업이 차지하는 비율 · 노란 줄 = 주목(★ 새로 · 2배 이상 · 절반 이하 · 없음) · 칸 머리를 누르면 아래가 그 팀으로 바뀝니다`,
  `<div class="ct-watch">${ctScopes().filter(x=>!x.lead).map(col).join('')}</div>`);
}
/* 「파트」 고르기 한 줄. key = 어느 탭의 것인지(team = 팀별 실적, biz = 사업형태별 실적). 한 탭 안의 파트 단추는 여러 군데 있어도 같이 움직인다 —
   한 번 고르면 그 탭의 묶음 · 표가 모두 그 파트로 바뀐다(2026-12-11: 세 군데를 따로 누르지 않게).
   withLead = 마케팅 · 소개(직영 유입)까지 고를 수 있게. 그 둘을 못 고르는 곳에서는 마케팅 · 소개를 직영으로 본다. 돌려주는 것: S = 고른 파트, bar = 단추 줄. */
function ctScope(key,withLead){
 const every=ctScopes(),scopes=every.filter(x=>withLead||!x.lead),want=every.find(x=>x.name===CT.scope[key]);
 const S=scopes.find(x=>x===want)||(want&&want.lead?scopes.find(x=>x.name==='직영'):null)||scopes[0];
 const bar=`<div class="biz-chips ct-scope" role="group" aria-label="볼 파트 고르기"><span class="ct-scope-label">파트</span>${scopes.map((x,k)=>`${x.lead&&!scopes[k-1].lead?'<span class="ct-chip-sep">직영 유입</span>':''}<button type="button" class="${x===S?'on':''}" data-ct-scope="${key}|${esc(x.name)}" style="--chip:${x.color}">${esc(x.name)}</button>`).join('')}</div>`;
 return {S,bar,all:S.name==='전체'};
}
/* 접어 두는 것(겹치는 표): 펼친 채로 칩을 눌러도 다시 접히지 않게 펼침 여부를 기억한다(CT.open). */
const ctFold=(key,label,body)=>body?`<details class="easy-details ct-fold" data-ct-fold="${key}"${CT.open[key]?' open':''}><summary>${esc(label)}</summary>${body}</details>`:'';
/* 한 묶음 틀: 머리글 + 파트 고르기 + 그래프(위) + 그 백데이터 표(아래). */
/* fold = {key,label}: 백데이터를 접어 둔다(2026-12-14 사용자: "이 백데이터는 접어 놓자") — 누르면 펼쳐지고, 펼친 채로 다른 것을 눌러도 다시 접히지 않는다(CT.open). */
const ctBundle=(cls,title,bar,chart,table,fold)=>{
 const back=`<div class="ct-bundle-part"><em class="ct-bundle-tag">백데이터</em>${table}</div>`;
 return `<section class="ct-bundle${cls?' '+cls:''}"><header class="ct-bundle-head"><b>${esc(title)}</b><span>한 묶음입니다 · 위 = 흐름 그래프 · 아래 = 그 그래프의 바탕 숫자(백데이터${fold?' · 접어 두었습니다 — 누르면 펼쳐집니다':''})</span></header>${bar}`
  +`<div class="ct-bundle-part"><em class="ct-bundle-tag">그래프</em>${chart}</div>`
  +(fold?ctFold(fold.key,fold.label,back).replace('class="easy-details ct-fold"','class="easy-details ct-fold ct-bundle-fold"'):`<div class="ct-bundle-link" aria-hidden="true">▼ 이 그래프의 바탕 숫자</div>${back}`)+`</section>`;};
/* 유입 묶음의 백데이터: 마케팅 · 소개(· 외주영업 · 유입 미기재) 건수 · 용량과 비율. 비율은 고른 파트 합계 대비.
   (2026-12-11 사용자: "직영 합계 · 외주 · 입찰을 따로 할 게 아니라 위에 전체 · 직영 · 외주 · 입찰 버튼 · 위아래 칸 폭을 줄여서")
   (2026-12-14 사용자: "과거 것까지 함께 쭉 보여주면 좋겠다 · 선택하는 것에 따라서 · 위에서 아래로 내려가면서 소개가 줄고 있다 늘고 있다를 쉽게")
   → 고른 해만이 아니라 유입 칸이 있는 모든 해를 위(옛날)에서 아래(요즘)로 이어 적는다. 줄 = 고른 단위(년도 · 분기 · 월), 해마다 합계 줄.
     고른 기간의 줄은 파란 테두리, 줄을 누르면 그 기간으로 바뀐다(대시보드에서 고를 수 있는 해만). 줄은 낮게(한 칸 한 줄). */
/* scopeBar = 표 바로 위에 놓을 파트 단추(2026-12-14 사용자: "여기에 직영, 외주, 입찰 선택하게 해서 각각 볼 수 있게") — 묶음 머리의 단추와 같은 것이라 같이 움직인다. */
function ctSourceTable(C,S,scopeBar=''){
 const pass=S.filter||(()=>true),names=CT_SRC.map(x=>x[0]),byYear=C.unit==='year',word=byYear?'년도':C.unit==='quarter'?'분기':'월',who=S.name==='전체'?'전체':S.name,nowY=Number(v10Today().slice(0,4));
 const cols=C.cols.filter(c=>c.rows&&ctSrcAvail(c.year)&&(!S.need||S.need(c.year))),years=[...new Set(cols.map(c=>c.year))],sel=C.selected||[];
 const tally=rows=>{const o={all:{n:0,cap:0},none:{n:0,cap:0}};names.forEach(n=>o[n]={n:0,cap:0});rows.forEach(r=>{const k=o[ctSrcName(r)||'none'],cap=Number(r.capacity)||0;k.n++;k.cap+=cap;o.all.n++;o.all.cap+=cap;});return o;};
 const of=list=>tally(list.flatMap(c=>c.rows.filter(pass))),total=of(cols);
 const title=`${word}별 마케팅 · 소개 계약 비율${years.length?` · ${years[0]}${years.length>1?'~'+years[years.length-1]:''}년`:''}${S.name==='전체'?'':' · '+S.name}`;
 const sub=`유입 칸이 있는 해를 위(옛날)에서 아래(요즘)로 이어서 · 비율은 ${who} 합계 대비 · 마케팅 = 유입 「마케팅」(2025년까지 파일의 「그 외」) · 줄을 누르면 그 기간으로 바뀝니다`;
 if(!total.all.n)return v10Panel(title,sub,scopeBar+v10Empty(`${S.name==='전체'?'':S.name+' '}계약이 없습니다.`));
 const showOut=total.외주영업.n>0,showNone=total.none.n>0,[mkColor,refColor,outColor]=CT_SRC.map(x=>x[1]),dim='<span class="easy-dim">—</span>',span=7+(showOut?1:0)+(showNone?1:0);
 const mw=n=>(n/1000).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})+'MW',share=(a,b)=>b?d1(a/b*100)+'%':'—';
 const pair=(v,den,color)=>`<td class="ct-src-n"><b style="color:${color}">${i(v.n)}건</b><small>${share(v.n,den.n)}</small></td><td class="ct-src-cap"><b>${v.n?mw(v.cap):'—'}</b><small>${v.n?share(v.cap,den.cap):''}</small></td>`;
 const one=v=>`<td>${v.n?`<b>${i(v.n)}건</b><small>${mw(v.cap)}</small>`:dim}</td>`;
 const seg=[['마케팅',mkColor],['소개',refColor],...(showOut?[['외주영업',outColor]]:[]),...(showNone?[['none','#9aa3b2']]:[])];
 const bar=t=>t.all.n?`<div class="ct-split" title="${i(t.all.n)}건 중 ${seg.map(([k])=>`${k==='none'?'유입 미기재':k} ${i(t[k].n)}건`).join(' · ')}">${seg.map(([k,c])=>t[k].n?`<span style="width:${(t[k].n/t.all.n*100).toFixed(1)}%;background:${c}">${share(t[k].n,t.all.n)}</span>`:'').join('')}</div>`:dim;
 const row=(label,t,cls='',attr='')=>`<tr class="${cls}"${attr}><th>${label}</th><td class="ct-split-cell">${bar(t)}</td>${pair(t.마케팅,t.all,mkColor)}${pair(t.소개,t.all,refColor)}${showOut?one(t.외주영업):''}${showNone?one(t.none):''}<td class="ct-src-all"><b>${i(t.all.n)}건</b><small>${t.all.n?mw(t.all.cap):''}</small></td></tr>`;
 const line=c=>row(esc(c.label),of([c]),['ct-src-row',sel.includes(c.key)?'on':'',c.key===C.now?'now':''].filter(Boolean).join(' '),c.dead?'':` data-ct-go="${esc(c.key)}" title="${esc(c.title)}(으)로 바꾸기"`);
 const body=byYear?cols.map(line).join('')
  :years.map(y=>{const list=cols.filter(c=>c.year===y);return `<tr class="ct-src-band"><th colspan="${span}">${y}년${y===nowY?' · 진행 중':''}</th></tr>`+list.map(line).join('')+row(`${y}년 합계`,of(list),'ct-src-year');}).join('');
 const head=`<thead><tr><th rowspan="2">${byYear?'해':word}</th><th rowspan="2">구성 (건수)</th><th colspan="2" class="ct-src-mk">마케팅</th><th colspan="2" class="ct-src-ref">소개</th>${showOut?'<th rowspan="2">외주영업</th>':''}${showNone?'<th rowspan="2">유입 미기재</th>':''}<th rowspan="2">${esc(who)} 합계</th></tr><tr><th class="ct-src-mk">건수 · 비율</th><th class="ct-src-mk">용량 · 비율</th><th class="ct-src-ref">건수 · 비율</th><th class="ct-src-ref">용량 · 비율</th></tr></thead>`;
 return v10Panel(title,sub,`${scopeBar}<div class="v10-table ct-src-table ct-src-tight"><table>${head}<tbody>${body}${row('합계',total,'ct-src-total')}</tbody></table></div>`).replace('<section class="v10-panel">','<section class="v10-panel ct-src-panel">');
}
/* 마케팅 / 소개 읽기 — 유입 묶음의 그래프 아래에 결과를 글과 작은 그림으로 적는다(2026-12-14 사용자:
   "마케팅이 언제부터 늘었는지 · 언제 줄었는지 · 봄가을인지 · 마케팅이 많아지면 소개가 많아지는데 몇 달 후에 소개가 늘어나는지 등등의 결과물을 보여주게").
   ① 언제 많고 적었나(가장 많은 달 · 적은 달 · 최근 석 달) ② 계절(달마다 평균) ③ 마케팅 뒤 소개는 몇 달 뒤(시차 상관).
   · 계약 자료 기준(마케팅 유입 계약 · 소개 유입 계약)이고, 위 단추(용량 · 건수 · 공사금액)를 따른다(건당 평균이면 건수로).
   · 유입 칸이 있는 해(2024년~)의 달만, 진행 중인 이번 달은 뺀다. 시차는 두 선에서 길게 오르내리는 추세를 뺀 뒤 0~6개월 뒤와의 상관을 본다. */
function ctSourceSeries(S,metricKey){
 const M=CT_METRICS[metricKey==='avg'?'count':metricKey]||CT_METRICS.capacity,pass=S.filter||(()=>true),nowY=Number(v10Today().slice(0,4)),nowM=Number(v10Today().slice(5,7)),keys=[];
 ctYears().filter(y=>ctSrcAvail(y)&&y<=nowY&&(!S.need||S.need(y))).forEach(y=>{const rows=ctYearRows(y).filter(pass);for(let m=1;m<=12;m++){if(y===nowY&&m>=nowM)break;const rs=rows.filter(r=>Number(r.reportMonth)===m);
  keys.push({y,m,mk:M.of(rs.filter(r=>ctSrcName(r)==='마케팅'))||0,ref:M.of(rs.filter(r=>ctSrcName(r)==='소개'))||0});}});
 return {M,keys};
}
function ctLagCorr(a,b,maxLag){
 const detrend=v=>{const n=v.length,mx=(n-1)/2,my=v.reduce((t,x)=>t+x,0)/n;let sxy=0,sxx=0;v.forEach((y,x)=>{sxy+=(x-mx)*(y-my);sxx+=(x-mx)*(x-mx);});const k=sxx?sxy/sxx:0;return v.map((y,x)=>y-(my+k*(x-mx)));};
 const corr=(p,q)=>{const n=p.length,mp=p.reduce((t,x)=>t+x,0)/n,mq=q.reduce((t,x)=>t+x,0)/n;let s=0,sp=0,sq=0;for(let k=0;k<n;k++){s+=(p[k]-mp)*(q[k]-mq);sp+=(p[k]-mp)**2;sq+=(q[k]-mq)**2;}return sp&&sq?s/Math.sqrt(sp*sq):0;};
 const A=detrend(a),B=detrend(b),out=[];for(let lag=0;lag<=maxLag&&a.length-lag>=12;lag++)out.push({lag,r:corr(A.slice(0,A.length-lag),B.slice(lag))});
 return out;
}
function ctSourceRead(S){
 const {M,keys}=ctSourceSeries(S,CT.metric);if(keys.length<18)return '';
 const fmt=v=>`${(Math.round(v*10)/10).toLocaleString('ko-KR')}${M.unit}`,name=k=>`${k.y}년 ${k.m}월`,avg=list=>list.length?list.reduce((t,x)=>t+x,0)/list.length:0;
 const [mkColor,refColor]=CT_SRC.map(x=>x[1]),SERIES=[['마케팅','mk',mkColor],['소개','ref',refColor]];
 /* ① 언제 많고 적었나 */
 const when=SERIES.map(([label,f,color])=>{const hi=keys.reduce((a,b)=>b[f]>a[f]?b:a),lo=keys.reduce((a,b)=>b[f]<a[f]?b:a),r3=avg(keys.slice(-3).map(k=>k[f])),p3=avg(keys.slice(-6,-3).map(k=>k[f]));
  return `<li><i style="background:${color}"></i><b>${label}</b><span>가장 많은 달 <strong>${name(hi)}</strong> ${fmt(hi[f])}</span><span>가장 적은 달 ${name(lo)} ${fmt(lo[f])}</span><span>최근 석 달 평균 <strong>${fmt(r3)}</strong>${p3&&r3?` ${ctChange(p3,r3)}</span><span class="ct-read-sub">그 앞 석 달 평균 ${fmt(p3)} 대비`:''}</span></li>`;}).join('');
 /* ② 계절: 달마다 평균 */
 const byMonth=f=>Array.from({length:12},(_,j)=>avg(keys.filter(k=>k.m===j+1).map(k=>k[f]))),SEASON=[['봄','3~5월',[3,4,5]],['여름','6~8월',[6,7,8]],['가을','9~11월',[9,10,11]],['겨울','12~2월',[12,1,2]]];
 const mm={mk:byMonth('mk'),ref:byMonth('ref')},peak=Math.max(1e-9,...mm.mk,...mm.ref);
 const bars=`<div class="ct-read-bars">${mm.mk.map((v,j)=>`<div title="${j+1}월 평균 · 마케팅 ${fmt(v)} · 소개 ${fmt(mm.ref[j])}"><span><i style="height:${(v/peak*100).toFixed(0)}%;background:${mkColor}"></i><i style="height:${(mm.ref[j]/peak*100).toFixed(0)}%;background:${refColor}"></i></span><small>${j+1}월</small></div>`).join('')}</div>`;
 const season=SERIES.map(([label,f,color])=>{const list=SEASON.map(([nm,span,ms])=>({nm,span,v:avg(keys.filter(k=>ms.includes(k.m)).map(k=>k[f]))})).sort((a,b)=>b.v-a.v),top=mm[f].indexOf(Math.max(...mm[f]))+1;
  return `<li><i style="background:${color}"></i><b>${label}</b><span><strong>${list[0].nm}(${list[0].span})</strong>에 가장 많음 · 달 평균 ${fmt(list[0].v)}</span><span>${list[3].nm}(${list[3].span})에 가장 적음 · 달 평균 ${fmt(list[3].v)}</span><span>달로는 <strong>${top}월</strong>이 가장 많음</span></li>`;}).join('');
 /* ③ 마케팅 뒤 소개는 몇 달 뒤 */
 const lags=ctLagCorr(keys.map(k=>k.mk),keys.map(k=>k.ref),6),best=lags.reduce((a,b)=>b.r>a.r?b:a,lags[0]),r2=v=>(Math.round(v*100)/100).toFixed(2),after=k=>k?`${k}개월 뒤`:'같은 달';
 const lagBars=`<div class="ct-read-lags">${lags.map(x=>`<div class="${x===best&&best.r>=.3?'best':''}" title="마케팅이 늘어난 ${after(x.lag)}의 소개와의 상관 ${r2(x.r)}"><span>${after(x.lag)}</span><i><u style="width:${(Math.max(0,x.r)*100).toFixed(0)}%"></u></i><b>${r2(x.r)}</b></div>`).join('')}</div>`;
 const verdict=best.r>=.5?`마케팅이 늘면 <strong>${after(best.lag)}</strong> 소개가 같이 느는 흐름이 뚜렷합니다(상관 ${r2(best.r)}).`
  :best.r>=.3?`마케팅이 늘면 <strong>${after(best.lag)}</strong> 소개가 같이 느는 흐름이 약하게 보입니다(상관 ${r2(best.r)}) — 참고만 하세요.`
  :`마케팅이 늘어난 뒤 소개가 따라 느는 뚜렷한 시차는 보이지 않습니다(가장 높은 것이 ${after(best.lag)} ${r2(best.r)}).`;
 return v10Panel('마케팅 / 소개 읽기',`${name(keys[0])} ~ ${name(keys[keys.length-1])} · ${keys.length}개월 · ${S.name==='전체'?'전체 계약':S.name+' 계약'} · ${M.label} 기준(위 단추를 따름) · 진행 중인 이번 달은 뺌`,
  `<div class="ct-read"><article><h4>언제 많고 적었나</h4><ul class="ct-read-list">${when}</ul></article>`
  +`<article><h4>계절 · 달마다 평균</h4>${bars}<ul class="ct-read-list">${season}</ul></article>`
  +`<article><h4>마케팅 뒤 소개는 몇 달 뒤?</h4>${lagBars}<p class="ct-read-verdict">${verdict}</p><p class="ct-read-note">상관은 1에 가까울수록 같이 움직인다는 뜻(0.3 아래는 관계가 흐림) · 길게 오르내리는 추세는 빼고 계산 · 계약 자료 기준</p></article></div>`)
  .replace('<section class="v10-panel">','<section class="v10-panel ct-read-panel">');
}
/* 고른 해의 기간 × 분류 표(년도별이면 모든 해 × 분류): 칸마다 용량(크게) · 건수 · 그 기간 안의 용량 비중. 맨 아래 남색 줄 = 전체.
   팀 표는 팀 아래에 사업 줄을 단다(파트별 × 사업별을 숫자로). 자료가 없는 해 · 아직 오지 않은 기간은 점(·). 그 기간 칸 어디를 눌러도 그 기간으로 바뀐다.
   주차별은 고른 주까지 최근 12주. */
function ctMatrix(kind,C,title,sub,opts={}){
 const K=CT_KINDS[kind],sel=C.selected||[],byYear=C.unit==='year',year=Number(DB.year);
 const cols=C.unit==='week'?C.cols.slice(Math.max(0,(Number(sel[0])||C.cols.length)-12),Number(sel[0])||C.cols.length):byYear?C.cols:C.cols.filter(c=>c.year===year);
 if(opts.filter||opts.need)cols.forEach((c,k)=>{if(c.rows)cols[k]={...c,rows:opts.need&&!opts.need(c.year)?null:opts.filter?c.rows.filter(opts.filter):c.rows};});
 const known=cols.flatMap(c=>c.rows||[]),groups=ctGroups(kind,{loose:true}).filter(([name])=>byYear||known.some(r=>K.of(r)===name)||kind==='team'),dim='<span class="easy-dim">—</span>',wait='<span class="easy-dim ct-wait">·</span>';
 const at=c=>c.dead?'':` ${C.attr}="${esc(c.key)}"`,cls=(c,extra)=>`class="${['cw-wide-hit',extra,sel.includes(c.key)?'on':'',c.key===C.now?'now':''].filter(Boolean).join(' ')}"`;
 const cell=(c,name,pick,share,need)=>{const rs=c.rows&&(name==='전체'||ctAvail(kind,name,c.year))&&(!need||need(c.year))?pick(c.rows):null;if(!rs||!rs.length)return `<td ${cls(c)}${at(c)}>${rs?dim:wait}</td>`;const cap=v10Sum(rs,'capacity');
  return `<td ${cls(c)}${at(c)}><b>${ctMw(cap)}</b><small>${i(rs.length)}건${share?` · ${v10Rate(cap,v10Sum(c.rows,'capacity'))}`:''}</small></td>`;};
 const sumCell=(rs,share)=>{if(!rs.length)return `<td class="ct-sum">${dim}</td>`;const cap=v10Sum(rs,'capacity');return `<td class="ct-sum"><b>${ctMw(cap)}</b><small>${i(rs.length)}건${share?` · ${v10Rate(cap,v10Sum(known,'capacity'))}`:''}</small></td>`;};
 /* 년도별: 합계 칸 대신 「전년 대비」(마지막 두 해의 용량 증감). */
 const yoy=(name,pick)=>{if(cols.length<2)return `<td class="ct-sum">${dim}</td>`;const A=cols[cols.length-2],B=cols[cols.length-1],okA=name==='전체'||ctAvail(kind,name,A.year),okB=name==='전체'||ctAvail(kind,name,B.year);
  const a=okA?v10Sum(pick(A.rows||[]),'capacity'):0,b=okB?v10Sum(pick(B.rows||[]),'capacity'):0;
  if(!a)return `<td class="ct-sum">${b?'<b class="ct-up">새로</b>':dim}</td>`;return `<td class="ct-sum"><b>${ctChange(a,b)}</b><small>${ctMw(a)} → ${ctMw(b)}</small></td>`;};
 /* opts.mark = 굵게 표시할 줄(위 그래프에서 고른 파트), opts.lead = 직영 아래에 유입(마케팅 · 소개) 줄을 단다 — 사업별 흐름 그래프의 백데이터로 쓸 때.
    opts.filter · opts.need = 고른 파트의 행만(사업형태별 실적의 묶음) · 그 파트의 자료가 없는 해는 비운다. opts.noSub = 분류 아래 줄(팀 아래 사업)을 달지 않는다. */
 const mark=opts.mark||'',mk=n=>n===mark?' ct-mark':'';
 const line=(label,name,pick,css,share,need)=>`<tr class="${css}"><th>${label}</th>${cols.map(c=>cell(c,name,pick,share,need)).join('')}${byYear?yoy(name,pick):sumCell(pick(known),share)}</tr>`;
 const body=groups.map(([name,color])=>{
  const mine=rows=>rows.filter(r=>K.of(r)===name),subs=K.sub&&!opts.noSub?[...new Set(mine(known).map(K.sub))].sort((a,b)=>v10Sum(mine(known).filter(r=>K.sub(r)===b),'capacity')-v10Sum(mine(known).filter(r=>K.sub(r)===a),'capacity')):[];
  const lead=opts.lead&&name==='직영'&&cols.some(c=>c.rows&&ctLeadAvail(c.year))?CT_LEAD.map(([n,col],k)=>line(`<span class="ct-sub-name"><i class="easy-key" style="background:${col}"></i>${esc(n)}<small class="ct-lead-tag">유입</small></span>`,name,rows=>rows.filter(r=>ctLead(r)===n),'ct-sub ct-lead'+(k?'':' ct-lead-first')+mk(n),false,ctLeadAvail)).join(''):'';
  return line(`<i class="easy-key" style="background:${color}"></i>${esc(name)}`,name,mine,'ct-g'+mk(name),true)+(subs.length>1?subs.map(s=>line(`<span class="ct-sub-name">${esc(s)}</span>`,name,rows=>mine(rows).filter(r=>K.sub(r)===s),'ct-sub'+mk(name),false)).join(''):'')+lead;
 }).join('')+line('전체','전체',rows=>rows,'ct-total',false);
 const head=cols.map(c=>`<th ${cls(c)}${at(c)}>${esc(c.label)}${c.span?`<small>${esc(c.span)}</small>`:c.key===C.now?`<small>${esc(C.nowLabel)}</small>`:''}</th>`).join('');
 const last=byYear?'전년 대비':C.unit==='week'?`최근 ${cols.length}주`:'연간';
 return v10Panel(title,sub,`<div class="ct-matrix${byYear?' by-year':''}"><div class="tblwrap"><table><thead><tr><th>${esc(K.noun)}</th>${head}<th class="ct-sum">${last}</th></tr></thead><tbody>${body}</tbody></table></div></div>`);
}
/* 연도 × 월(분기) 표: 줄 = 해, 칸 = 1~12월(1~4분기) + 연간. 해마다 같은 달을 위아래로 견주어 본다(연속 흐름을 숫자로). 칩으로 전체 / 분류 하나를 고른다.
   칸 색 = 그 표에서 가장 큰 칸 대비 진하기. 자료가 없는 해 · 아직 오지 않은 달은 빈칸. */
function ctGrid(kind,unit){
 const K=CT_KINDS[kind],C=ctCols(unit),years=ctYears(),groups=ctGroups(kind),names=['전체',...groups.map(g=>g[0])],pick=names.includes(CT.grid[kind])?CT.grid[kind]:'전체',per=unit==='quarter'?4:12,year=Number(DB.year);
 const color=pick==='전체'?V10.colors[0]:(groups.find(g=>g[0]===pick)||[])[1]||V10.colors[0],mine=rows=>pick==='전체'?rows:rows.filter(r=>K.of(r)===pick);
 const cells=years.map(y=>C.cols.filter(c=>c.year===y).map(c=>({c,rs:c.rows&&ctAvail(kind,pick,y)?mine(c.rows):null}))),max=Math.max(1,...cells.flat().map(x=>x.rs?v10Sum(x.rs,'capacity'):0));
 const chips=groups.length?`<div class="biz-chips ct-grid-chips" role="group" aria-label="표에 보일 ${esc(K.noun)}">${names.map(n=>`<button type="button" class="${n===pick?'on':''}" data-ct-grid="${kind}|${esc(n)}" style="--chip:${n==='전체'?'var(--s1)':(groups.find(g=>g[0]===n)||[])[1]}">${esc(n)}</button>`).join('')}</div>`:'';
 const body=years.map((y,k)=>{const list=cells[k],has=ctAvail(kind,pick,y),all=has?mine(ctYearRows(y)):null,prev=k&&ctAvail(kind,pick,years[k-1])?v10Sum(mine(ctYearRows(years[k-1])),'capacity'):0,cap=all?v10Sum(all,'capacity'):0;
  return `<tr class="${y===year?'on':''}"><th>${y}년</th>${list.map(({c,rs})=>{if(!rs)return `<td class="ct-wait-cell">${has&&c.rows===null?'':'<span class="easy-dim ct-wait">·</span>'}</td>`;const v=v10Sum(rs,'capacity');
    return `<td class="${C.selected.includes(c.key)?'on':''}"${c.dead?'':` data-ct-go="${esc(c.key)}"`} style="--heat:${(v/max*42).toFixed(0)}%;--tone:${color}" title="${esc(c.title)} · ${i(rs.length)}건">${rs.length?`<b>${ctMw(v)}</b><small>${i(rs.length)}건</small>`:'<span class="easy-dim">—</span>'}</td>`;}).join('')}`
   +`<td class="ct-sum">${all&&all.length?`<b>${ctMw(cap)}</b><small>${i(all.length)}건${prev&&cap?` · ${ctChange(prev,cap)}`:''}</small>`:has?'<span class="easy-dim">—</span>':'<span class="easy-dim ct-wait">·</span>'}</td></tr>`;}).join('');
 const head=Array.from({length:per},(_,j)=>`<th>${j+1}${unit==='quarter'?'분기':'월'}</th>`).join('');
 return v10Panel(`연도 × ${unit==='quarter'?'분기':'월'} · ${pick==='전체'?'전체 수주':pick}`,`해마다 같은 ${unit==='quarter'?'분기':'달'}를 위아래로 견줍니다 · 칸마다 계약 용량과 건수 · 색이 진할수록 큰 ${unit==='quarter'?'분기':'달'} · 연간 칸의 증감은 전년 대비 · 점(·) = 그 해에 자료가 없음`,
  chips+`<div class="ct-matrix ct-grid${unit==='quarter'?' by-year':''}"><div class="tblwrap"><table><thead><tr><th>연도</th>${head}<th class="ct-sum">연간</th></tr></thead><tbody>${body}</tbody></table></div></div>`);
}
/* 추세 한눈에(2026-12-11 사용자: "각 사업이 우상향인지 · 새로 올라오는 것들을 파악"): 분류마다 해마다의 용량 막대와 딱지.
   딱지: 새로 올라옴(앞 해들에는 거의 없다가 최근 두 해에 생김) · 우상향(최근 두 해 평균이 그 앞 해들 평균보다 20% 넘게 큼) · 늘었다가 올해 줄음 · 비슷 · 하락 · 올해 계약 없음 · NNNN년까지(그 뒤로는 시트가 없음). */
function ctTrendOf(vals,years){
 const known=vals.map((v,k)=>v?{y:years[k],cap:v.cap}:null).filter(Boolean);
 if(!known.some(x=>x.cap>0))return {key:'none',text:'계약 없음',note:''};
 const last=known[known.length-1],prev=known.length>1?known[known.length-2]:null,active=known.filter(x=>x.cap>0),max=Math.max(...known.map(x=>x.cap)),first=known.find(x=>x.cap>=max*.1)||active[0];
 if(last.y<years[years.length-1])return {key:'ended',text:`${last.y}년까지`,note:'그 뒤로는 이 구분이 없습니다'};
 if(!last.cap)return {key:'stop',text:'올해 계약 없음',note:`${active[active.length-1].y}년 ${ctMw(active[active.length-1].cap)}가 마지막`};
 const recent=last.cap+(prev?prev.cap:0),base=known.slice(0,-2),before=base.reduce((t,x)=>t+x.cap,0);
 if(first.y>years[0]&&before<recent*.05)return {key:'new',text:'새로 올라옴',note:`${first.y}년부터`};
 if(!base.length||!before)return prev&&prev.cap?(last.cap>=prev.cap*1.2?{key:'up',text:'우상향',note:''}:last.cap<=prev.cap*.8?{key:'down',text:'하락',note:''}:{key:'flat',text:'비슷',note:''}):{key:'new',text:'새로 올라옴',note:`${first.y}년부터`};
 const r=(recent/Math.min(2,known.length)-before/base.length)/(before/base.length)*100;
 if(r>=20)return prev&&last.cap<prev.cap*.8?{key:'mixed',text:'늘었다가 올해 줄음',note:''}:{key:'up',text:'우상향',note:''};
 return r<=-20?{key:'down',text:'하락',note:''}:{key:'flat',text:'비슷',note:''};
}
/* opts.filter · opts.need · opts.total · opts.label · opts.bar = 고른 파트(팀)의 계약만(사업형태별 실적: 그 팀의 사업별 추세) · 그 팀 자료가 없는 해는 비움 · 합계 줄 이름 · 제목 앞 글 · 표 위 파트 단추.
   2026-12-14 사용자: "사업별 추세 한눈에와 년도 × 사업을 하나로 만들 수 있나 · 내용은 중복되는 것 같은데" → 두 표를 이 표 하나로 합쳤다.
     년도 × 표에만 있던 것을 여기로 옮겼다: 칸마다 그 해 안의 용량 비중(%) · 전년 대비 칸의 「앞 해 → 올해」 용량과 「새로」 · (opts.go) 해 칸을 누르면 그 해로 · 고른 해 테두리.
     년도 단위에서는 이 표가 흐름 그래프의 백데이터 자리에 들어가고(opts.go), 따로 있던 년도 × 표는 그리지 않는다. 월 · 분기 단위에서는 지금처럼 위에 따로 둔다(그 아래 표는 월 × 라서 겹치지 않는다). */
function ctTrend(kind,opts={}){
 const K=CT_KINDS[kind],years=ctYears(),nowY=Number(v10Today().slice(0,4)),pass=opts.filter||(()=>true),total=opts.total||'전체',groups=ctGroups(kind,{filter:opts.filter}),go=!!opts.go,selY=ctPickYear(),okYears=v10Years(),
  title=`${opts.label?opts.label+' · ':''}${K.noun}별 추세 한눈에${go?` · 년도 × ${K.noun}`:''}`;
 const hit=y=>go?` cw-wide-hit${y===selY?' on':''}${y===nowY?' now':''}`:'',at=y=>!go?'':okYears.includes(y)?` data-ct-go="${y}" title="${y}년으로 바꾸기"`:` data-ct-head="${y}" title="${y}년 숫자 보기"`;
 if(years.length<2)return '';
 if(!groups.length)return opts.bar?v10Panel(title,'',opts.bar+v10Empty(`${opts.label||''} 계약이 없습니다.`)):'';
 /* 한 팀의 계약이 그 해에 「입찰(구분 없음)」으로만 적혀 있으면 다른 사업은 0 이 아니라 모름 → 비운다(ctFlow 와 같은 기준). */
 const loose='입찰(구분 없음)',blind=y=>!!opts.filter&&kind==='biz'&&ctYearRows(y).some(r=>pass(r)&&ctBizName(r)===loose);
 const rows=[[total,'var(--ink2)'],...groups].map(([name,color])=>{const vals=years.map(y=>{if(opts.need&&!opts.need(y))return null;if(name!==total&&!ctAvail(kind,name,y))return null;if(name!==total&&name!==loose&&blind(y))return null;const rs=ctYearRows(y).filter(r=>pass(r)&&(name===total||K.of(r)===name));return {cap:v10Sum(rs,'capacity'),n:rs.length};});
  return {name,color,vals,trend:ctTrendOf(vals,years)};});
 /* 막대 높이는 표 전체에서 같은 기준(가장 큰 칸 = 꽉 참) — 줄마다 따로 맞추면 653kW 도 76MW 만큼 커 보인다.
    (2026-12-11 사용자: "리스사업 653kW 인데 엄청 작아야지 · 실제로 0.653MW 다") 계약이 있으면 아주 작아도 가는 줄은 남긴다(CSS min-height). */
 const top=Math.max(1,...rows.flatMap(r=>r.vals.map(v=>v?v.cap:0))),tall=v=>v.cap?Math.max(.5,v.cap/top*100).toFixed(1):'0';
 const avgOf=v=>v&&v.n?v.cap/v.n:null,kw=n=>i(Math.round(n))+'kW';
 const icon={up:'▲',new:'★',mixed:'◆',flat:'―',down:'▼',stop:'○',ended:'·',none:'·'};
 const tag=(list,label)=>list.length?`<span class="ct-trend-sum"><b>${label}</b>${list.map(r=>`<i style="--chip:${r.color}">${esc(r.name)}${r.trend.note&&r.trend.key==='new'?` <small>${esc(r.trend.note)}</small>`:''}</i>`).join('')}</span>`:'';
 const byKey=key=>rows.filter(r=>r.name!==total&&r.trend.key===key);
 const summary=`<div class="ct-trend-summary">${tag(byKey('new'),'★ 새로 올라옴')}${tag(byKey('up'),'▲ 우상향')}${tag(byKey('mixed'),'◆ 늘었다가 올해 줄음')}${tag([...byKey('down'),...byKey('stop')],'▼ 줄었거나 올해 없음')}</div>`;
 const body=rows.map(r=>{const lastK=r.vals.length-1,a=r.vals[lastK-1],b=r.vals[lastK],firstK=r.vals.findIndex(v=>v&&v.cap>0),f=firstK>=0?r.vals[firstK]:null;
  return `<tr class="${r.name===total?'ct-trend-all':''}"><th><i class="easy-key" style="background:${r.color}"></i>${esc(r.name)}</th>${r.vals.map((v,k)=>{const y=years[k],all=rows[0].vals[k];if(!v)return `<td class="ct-tr-cell none${hit(y)}"${at(y)}><span class="easy-dim ct-wait">·</span></td>`;
    /* 비중 = 그 해 합계(맨 윗줄) 안에서 이 줄의 용량. 합계 줄에는 적지 않는다. */
    const share=r.name!==total&&v.cap&&all&&all.cap?` · ${v10Rate(v.cap,all.cap)}`:'';
    return `<td class="ct-tr-cell${hit(y)}"${at(y)}><div class="ct-tr-bar"><span${v.cap?' class="has"':''} style="height:${tall(v)}%;background:${r.color}"></span></div><b>${v.cap?ctMw(v.cap):'—'}</b><small>${v.n?`<span>${i(v.n)}건${share}</span><span>건당 ${kw(v.cap/v.n)}</span>`:''}</small></td>`;}).join('')}`
   +`<td class="ct-tr-label"><span class="ct-badge ${r.trend.key}">${icon[r.trend.key]} ${esc(r.trend.text)}</span>${r.trend.note?`<small>${esc(r.trend.note)}</small>`:''}</td>`
   +`<td class="ct-tr-chg">${a&&b&&a.cap&&b.cap?`<b>${ctChange(a.cap,b.cap)}</b><small>${ctMw(a.cap)} → ${ctMw(b.cap)}</small>`:a&&b&&!a.cap&&b.cap?'<b class="ct-up">새로</b>':a&&b&&a.cap&&!b.cap?`<b>${ctChange(a.cap,0)}</b><small>${ctMw(a.cap)} → 없음</small>`:'<span class="easy-dim">—</span>'}${f&&b&&b.cap&&firstK<lastK-1&&f.cap&&b.cap/f.cap>=.1?`<small>${years[firstK]}년의 ${b.cap/f.cap>=10?i(Math.round(b.cap/f.cap)):d1(b.cap/f.cap)}배</small>`:''}</td>`
   /* 건당 평균 용량: 처음 계약한 해 → 올해(둘 다 계약이 있을 때), 그리고 전년 대비 */
   +`<td class="ct-tr-chg">${avgOf(b)!==null?`<b>${kw(avgOf(b))}</b>`:'<span class="easy-dim">—</span>'}${avgOf(a)!==null&&avgOf(b)!==null?`<small>전년 ${kw(avgOf(a))} → ${ctChange(avgOf(a),avgOf(b))}</small>`:''}${f&&avgOf(f)!==null&&avgOf(b)!==null&&firstK<lastK-1?`<small>${years[firstK]}년 ${kw(avgOf(f))}</small>`:''}</td></tr>`;}).join('');
 return v10Panel(title,`해마다 계약 용량 · 건수 · 그 해 안의 용량 비중 · 건당 평균 · 막대는 표 전체에서 같은 기준이라 작은 ${K.noun==='팀'?'팀':'사업'}은 막대도 작습니다${go?' · 해를 누르면 그 해로 바뀝니다(2024년까지는 이 화면의 그래프 · 표만)':''} · 점(·) = 그 해 자료 없음 · ${nowY}년은 진행 중`,
  (opts.bar||'')+summary+`<div class="ct-matrix ct-trend"><div class="tblwrap"><table><thead><tr><th>${esc(K.noun)}</th>${years.map(y=>`<th${go?` class="${hit(y).trim()}"`:''}${at(y)}>${y}년${y===nowY?'<small>진행 중</small>':''}</th>`).join('')}<th class="ct-sum">추세</th><th class="ct-sum">전년 대비 (용량)</th><th class="ct-sum">건당 평균 용량</th></tr></thead><tbody>${body}</tbody></table></div></div>`);
}
/* 요약 카드: 분류마다 고른 기간의 용량(크게) · 건수 · 전체 대비 비중. prev 가 있으면(전년 같은 기간) 증감도 적는다. 계약이 하나도 없는 분류는 카드를 만들지 않는다. */
function ctCards(kind,cur,prev,prevLabel){
 const K=CT_KINDS[kind],groups=ctGroups(kind,{loose:true}).filter(([name])=>kind==='team'?name!=='구분 없음'||cur.some(r=>K.of(r)===name):[...cur,...(prev||[])].some(r=>K.of(r)===name)),total=v10Sum(cur,'capacity');
 if(!groups.length)return v10Empty('이 기간에 계약이 없습니다.');
 return `<div class="ct-teams ct-cards" style="grid-template-columns:repeat(${Math.min(groups.length,4)},minmax(0,1fr))">${groups.map(([name,color])=>{
  const rs=cur.filter(r=>K.of(r)===name),cap=v10Sum(rs,'capacity'),ps=prev?prev.filter(r=>K.of(r)===name):null,pcap=ps?v10Sum(ps,'capacity'):0,share=total?cap/total*100:0;
  const change=!ps?'':!pcap?`<small class="ct-card-prev">${esc(prevLabel)} 없음${cap?' → <em class="ct-up">새로</em>':''}</small>`:`<small class="ct-card-prev">${esc(prevLabel)} ${ctMw(pcap)} · ${i(ps.length)}건 → ${cap?ctChange(pcap,cap):'<em class="ct-down">없음</em>'}</small>`;
  return `<article class="ct-team ct-card" style="--team:${color}"><h4><i></i>${esc(name)}</h4><div class="ct-card-main"><b>${rs.length?ctMw(cap):'—'}</b><span>${i(rs.length)}건</span></div><div class="v10-track ct-team-track"><span style="width:${Math.min(share,100).toFixed(1)}%"></span></div><small class="ct-card-share">전체 용량의 ${total?d1(share)+'%':'—'}</small>${change}</article>`;}).join('')}</div>`;
}
/* 고른 기간의 행과 전년 같은 기간의 행(전년 계약 파일이 있을 때만). 주차별은 전년과 견주지 않는다. */
function ctPeriod(unit,C){
 const year=Number(DB.year),rows=ctYearRows(year);
 if(unit==='week'){const w=Number(C.selected[0]),col=C.cols[w-1];return {cur:col&&col.rows?col.rows:[],prev:null,label:`${w}주차`,prevLabel:''};}
 const ms=unit==='year'?Array.from({length:12},(_,j)=>j+1):[...new Set(selMonths().map(Number))],has=ctYears().includes(year-1);
 const pick=list=>list.filter(r=>ms.includes(Number(r.reportMonth)));
 const today=v10Today(),live=year===Number(today.slice(0,4))&&ms.includes(Number(today.slice(5,7)));
 return {cur:unit==='year'?rows:pick(rows),prev:has?(unit==='year'?ctYearRows(year-1):pick(ctYearRows(year-1))):null,label:unit==='year'?`${year}년`:periodLabel(),prevLabel:unit==='year'?`${year-1}년`:`${year-1}년 같은 기간`,live};
}
const ctSpan=()=>{const y=ctYears();return y.length>1?`${y[0]}~${y[y.length-1]}년`:`${y[0]||''}년`;};
const ctUnitWord=unit=>unit==='year'?'년도':unit==='quarter'?'분기':unit==='week'?'주차':'월';
function ctTabView(kind){
 const K=CT_KINDS[kind],unit=cwUnit(K.sect),year=Number(DB.year);
 if(!ctYears().includes(year))return easyLead(K.title,K.lead,contractBasisLabel())+`<div class="v10-callout">${esc(year)}년 계약 파일이 없습니다. 계약 파일이 들어 있는 해(${ctYears().map(y=>y+'년').join(' · ')||'없음'})를 골라 주세요.</div>`;
 const C=ctColsPicked(unit),P=ctPeriod(unit,C),a={rows:P.cur},week=unit==='week',axis=week?null:easyTrendAxis(),word=ctUnitWord(unit);
 const flowSub=week?`${year}년 · 전체와 ${K.noun}별을 한 그래프에 · 위 단추로 용량 · 건수 · 공사금액 · 건당 평균을 바꿉니다 · 금~목 보고 주차 기준 · 취소 제외`
  :`${ctSpan()}을 한 줄로 이어서 · 전체와 ${K.noun}별을 한 그래프에 · 위 단추로 용량 · 건수 · 공사금액 · 건당 평균을 바꿉니다 · 자료가 없는 해는 선을 비워 둡니다 · 계약 원장 보고 월 기준`;
 const tableTitle=unit==='year'?`년도 × ${K.noun}`:week?`주차 × ${K.noun}`:`${year}년 ${word} × ${K.noun}`;
 const tableSub=`칸마다 계약 용량 · 건수 · 그 기간 안의 용량 비중 · 칸을 누르면 그 ${C.noun}로 바뀝니다${week?' · 고른 주까지 최근 12주':''}${unit==='year'?' · 점(·) = 그 해에 자료가 없음 · 올해는 진행 중인 숫자입니다':''}`;
 const goals=kind==='team'&&!week?contractTeamGoals():'';
 const top=goals||v10Panel(`${P.label} ${K.noun}별 요약`,`계약 용량 · 건수 · 전체 대비 비중${P.prev?` · ${P.prevLabel}과 견줌${P.live?'(이번 달은 진행 중이라 전년보다 적게 보일 수 있습니다)':''}`:''}`,ctCards(kind,P.cur,P.prev,P.prevLabel));
 const head=week?'':ctHeadline(kind),sameAsHead=head&&unit==='year'&&!goals;
 /* 팀별 실적: 팀별 목표 달성을 「한눈에」 위로(2026-12-14 사용자: "팀별 목표 달성을 한눈에 · 해마다 팀별 계약 위로 올리자"). 사업형태별 실적은 그대로 한눈에가 먼저. */
 const sides=kind==='biz'&&!week?ctBizSides():'';
 const lead=easyLead(`${P.label} ${K.title}`,K.lead,week?'금~목 · 보고 주차':contractBasisLabel())+(goals?goals+head:head+sides+(sameAsHead?'':top));
 /* 겹치는 표는 접어 둔다(해마다 같은 달 견주기 · 시트별 상세) — 탭 제목의 목적(큰 흐름 → 팀별로는?)이 먼저 보이게. */
 const grid=unit==='month'||unit==='quarter'?ctFold(`${kind}-grid`,`연도 × ${unit==='quarter'?'분기':'월'} 표 보기 · 해마다 같은 ${unit==='quarter'?'분기를':'달을'} 위아래로 견줍니다`,ctGrid(kind,unit)):'';
 const none=name=>`${name==='전체'?'':name+' '}계약 없음`,small='작은 사업은 칩으로 골라 보면 크게 보입니다';
 if(kind==='team'){
  /* 팀별 실적: 큰 흐름(한눈에 · 목표 · 팀별 추세) → 묶음 ① 팀별 흐름(위) + 기간 × 팀 표(아래 — 그 백데이터) → 묶음 ② 어디서 들어온 계약인가(마케팅 · 소개). (누가 했나 = 미팅 담당자별 계약 표는 2026-12-14 에 뺐다)
     2026-12-11 사용자: "딱 이 제목처럼 이 목적에 맞으면 · 큰 틀에서 사업의 변화 · 추이 · 각 팀별로는 어떻게 되지?"
     2026-12-14 사용자: ① "팀별 실적에서 전체 · 사업별 월 흐름은 필요한가 · 사업형태별 실적에도 같은 게 있고" → 사업별 흐름 그래프와 그 파트 단추를 뺐다.
       ② "(월 × 팀 표의 팀 아래 사업 줄은) 사업형태별 실적으로 별도로 빼는 게 맞지 않겠나 · 여기서는 마케팅, 소개는 제외하자"
          → 기간 × 팀 표는 팀 줄만(직영 · 외주 · 입찰 · 전체). 팀별 사업은 사업형태별 실적의 「주목할 변화」와 파트 고르기에서 본다. 마케팅 · 소개 줄도 이 표에서 뺐다(바로 아래 유입 묶음에 있다).
     파트 단추(전체 · 직영 · 외주 · 입찰)는 유입 묶음의 머리와 비율 표 바로 위 두 군데에 있고 같이 움직인다(ctScope 'team'). 주차 단위에는 묶음 없이 표만. */
  /* 마케팅 · 소개 칩은 이 그래프에서 뺐다(2026-12-14 사용자: "팀별 월 흐름 여기서는 마케팅 소개는 없애도 되지 않나 · 아래에 별도로 만들었잖아") — 유입은 아래 「마케팅 / 소개 흐름」 묶음에서 본다. */
  const flow=ctFlow(kind,C,`${K.noun}별 ${word} 흐름`,week?flowSub:`${ctSpan()} 연속 · 계약 원장 보고 월 기준 · 팀 구분이 없는 해는 비움`);
  /* 년도 단위: 「팀별 추세 한눈에」와 「년도 × 팀」은 같은 내용이라 하나로(2026-12-14) — 합친 표가 그래프의 백데이터 자리에 들어간다. */
  const merged=unit==='year'?ctTrend(kind,{go:true}):'';
  const table=merged||ctMatrix(kind,C,tableTitle,tableSub,{noSub:true});
  let mid=flow+table,src='';
  if(!week){
   mid=ctBundle('','팀별 계약 흐름','',flow,table,merged?{key:'team-back',label:'백데이터 보기 · 해마다 팀별 용량 · 건수 · 비중 · 건당 평균 · 추세 표'}:null)+grid;
   const R=ctScope('team',false),T=R.S;
   const srcChart=ctFlow('src',C,`${R.all?'':T.name+' · '}마케팅 / 소개 흐름`,`${T.what} 유입(마케팅 · 소개 · 외주영업)으로 · ${ctSpan()} 연속 · 마케팅에는 2025년까지 파일의 「그 외」가 들어 있습니다 · 유입 칸이 없던 해는 비움`,
    {filter:T.filter,total:T.total,pickKey:`src@${T.name}`,height:300,need:T.need});
   src=ctBundle('ct-bundle-src','유입별 계약 · 마케팅 / 소개',R.bar,srcChart+ctSourceRead(T),ctSourceTable(C,T,R.bar));
  }
  /* 「미팅 담당자별 계약」 표는 뺐다(2026-12-14 사용자: "미팅 담당자별 계약은 삭제하자"). 파트 단추는 유입 묶음에만 남는다. */
  return lead+(week||merged?'':ctTrend(kind))+mid+src;
 }
 /* 사업형태별 실적: 큰 흐름(한눈에) → 주목할 변화(전체 · 직영 · 외주 · 입찰 네 칸 — 어느 사업이 늘고 줄었나) → 고른 파트의 사업별 추세(5년) → 묶음(사업별 흐름 + 기간 × 사업 표 — 고른 파트의 것)
    (년도 단위의 백데이터 표는 접어 둔다 · 맨 아래 사업형태별 계약 표는 2026-12-14 에 뺐다). 파트 = 전체 · 직영 · 외주 · 입찰(마케팅 · 소개는 여기서 뺐다 — 2026-12-14 사용자). 파트 단추는 여러 군데에 있어도 같이 움직인다. 겹치는 표는 접어 둔다. */
 /* 맨 아래 「사업형태별 계약」 표는 뺐다(2026-12-14 사용자: "사업형태별 계약은 삭제하고") — 같은 숫자가 한눈에 · 주목할 변화 · 추세 표에 있다. */
 if(week)return lead+ctFlow(kind,C,`${K.noun}별 ${word} 흐름`,flowSub)+ctMatrix(kind,C,tableTitle,tableSub);
 const B=ctScope('biz',false),S=B.S;
 /* 년도 단위: 「사업별 추세 한눈에」와 「년도 × 사업」을 하나로 — 합친 표(merged)를 묶음의 백데이터 자리에 넣고, 위에 따로 두던 추세 판은 그리지 않는다. 월 · 분기 단위는 그대로. */
 const scoped={filter:S.filter,need:S.need,total:S.total,label:B.all?'':S.name},merged=unit==='year'?ctTrend(kind,{...scoped,go:true}):'',trend=merged?'':ctTrend(kind,{...scoped,bar:B.bar});
 /* 사업 분류별 계약(시트별 막대 · 건수 · 용량 · 금액): 펼쳐 두고, 위에서 고른 해를 따른다(2026-12-14 사용자: "사업 분류별 계약은 펼쳐 놓고 2022~2024년도를 클릭해도 그래프로 반영하게").
    고른 해가 대시보드의 해와 다르면 그 해의 같은 기간(년도 단위 = 한 해 전체, 월 · 분기 단위 = 같은 달)을 보인다. */
 const pickY=ctPickYear(),ms=unit==='year'?null:[...new Set(selMonths().map(Number))],sheetRows=pickY===year?a.rows:ctYearRows(pickY).filter(r=>!ms||ms.includes(Number(r.reportMonth)));
 const sheetTitle=`${pickY}년 사업 분류별 계약`,sheetSub=`${pickY}년 ${periodLabel()} · 계약 파일의 상세 시트 기준 · 건수 많은 순 · 위 그래프나 표에서 해를 누르면 그 해로 바뀝니다`,sheetHtml=contractSheetTable(sheetRows);
 const sheets=sheetHtml?sheetHtml.replace('<h3>사업 분류별 계약</h3>',`<h3>${esc(sheetTitle)}</h3>`).replace(/<p class="v10-note">[^<]*<\/p>/,`<p class="v10-note">${esc(sheetSub)}</p>`):v10Panel(sheetTitle,sheetSub,v10Empty(`${pickY}년 ${periodLabel()}에 계약이 없습니다.`));
 const chart=ctFlow(kind,C,`${B.all?'':S.name+' · '}${K.noun}별 ${word} 흐름`,`${S.what} 사업(시트)별로 · ${ctSpan()} 연속 · 계약 원장 보고 월 기준 · ${small} · 그 해 파일에 시트가 없는 사업은 비움${S.gap?' · '+S.gap:''}`,
  {filter:S.filter,total:S.total,pickKey:B.all?kind:`biz#${S.name}`,every:ctGroups('biz'),noneTitle:none(S.name),need:S.need});
 const table=merged||ctMatrix(kind,C,tableTitle+(B.all?'':` · ${S.name}`),tableSub+(B.all?'':` · ${S.name} 계약만`),{filter:S.filter,need:S.need});
 return lead+ctWatch(S)+trend+ctBundle('','사업형태별 계약 흐름',B.bar,chart,table,merged?{key:'biz-back',label:`백데이터 보기 · 해마다 ${B.all?'':S.name+' '}사업별 용량 · 건수 · 비중 · 건당 평균 · 추세 표`}:null)+grid+sheets;
}
/* 계약 현황의 「과거부터 지금까지」 묶음(2026-12-11 사용자: "탭 하나는 과거에서 지금까지 계약 용량과 흐름, 새롭게 계약되고 있는 사업형태가 뜨고 있는지 — 이런 것들이 필요하다"):
   전체 수주 흐름(계약 파일이 있는 모든 해를 이어서 — 년도 · 분기 · 월) → 월 · 분기 단위면 연도 × 월(분기) 표 → 사업별 추세 한눈에(우상향 · 새로 올라옴 딱지).
   사업별 · 팀별로 더 자세한 것은 아래 두 탭에 있다. */
function ctStatusFlow(){
 const unit=cwUnit('contract');if(unit==='week'||ctYears().length<2)return '';
 const C=ctColsPicked(unit),word=ctUnitWord(unit);
 return ctFlow('all',C,`전체 수주 ${word} 흐름`,`${ctSpan()}을 한 줄로 이어서 · 위 단추로 용량 · 건수 · 공사금액 · 건당 평균을 바꿉니다 · 계약 원장 보고 월 기준 · 취소 제외 · 계약 조건(검색 · 담당자 등)과 상관없이 부서 전체`)
  +(unit==='year'?'':ctGrid('all',unit))
  +ctTrend('biz');
}
/* 계약 현황 · 년도별: 계약 파일이 있는 해끼리 건수 · 용량 · 금액을 견주고, 월별 용량을 해마다 선으로 겹쳐 본다(점선 = 월 15MW). */
function ctYearCompare(){
 const years=ctYears(),year=Number(DB.year),today=v10Today(),nowY=Number(today.slice(0,4)),nowM=Number(today.slice(5,7));
 if(years.length<2)return '';
 const sets=years.map(y=>{const rows=ctYearRows(y);return {y,rows,n:rows.length,cap:v10Sum(rows,'capacity'),amount:v10Sum(rows,'amount')};}),max=Math.max(1,...sets.map(x=>x.cap));
 const body=sets.map((x,k)=>{const p=k?sets[k-1]:null,r=p&&p.cap?(x.cap-p.cap)/p.cap*100:null;
  return `<tr class="${x.y===year?'on':''}"><td><b>${x.y}년</b>${x.y===nowY?` <small>${nowM}월까지 · 진행 중</small>`:''}</td><td class="easy-bar-cell"><div class="easy-bar"><span style="width:${(x.cap/max*100).toFixed(1)}%;background:${x.y===year?V10.colors[0]:'#9aa5b1'}"></span></div></td><td><b>${ctMw(x.cap)}</b></td><td>${i(x.n)}건</td><td>${contractMoney(x.amount)}</td><td>${x.n?d1(x.cap/x.n)+' kW':'—'}</td><td>${r===null?'—':`<b>${ctChange(p.cap,x.cap)}</b>`}</td></tr>`;}).join('');
 const palette=['#c2cbd6','#9aa5b1','#7b8794',V10.colors[3],V10.colors[0]].slice(-years.length),months=Array.from({length:12},(_,j)=>j+1);
 const series=sets.map((x,k)=>{const last=Math.max(x.y===nowY?nowM:12,...x.rows.map(r=>Number(r.reportMonth)||0));return {name:`${x.y}년`,color:palette[k],values:months.map(m=>m>last?null:Math.round(v10Sum(x.rows.filter(r=>Number(r.reportMonth)===m),'capacity')/100)/10)};});
 return v10Panel('년도별 계약 비교',`계약 파일이 들어 있는 ${years.length}개 해 · 계약 원장 연도 기준 · 취소 제외 · 올해는 진행 중인 숫자입니다`,`<div class="v10-table easy-types ct-years"><table><thead><tr><th>연도</th><th></th><th>계약 용량</th><th>건수</th><th>공사금액 (VAT 제외)</th><th>건당 평균</th><th>전년 대비 (용량)</th></tr></thead><tbody>${body}</tbody></table></div>`)
  +v10Line('월별 계약 용량 · 해마다 겹쳐 보기','계약 원장 보고 월 기준 · 단위 MW · 점선 = 월 15MW(연 150MW 를 달로 나눠 본 기준)',months.map(m=>({label:`${m}월`,months:[m]})),series,'MW',{rule:{value:15,label:'월 15MW'}});
}
/* 접어 둔 표를 펼치거나 접으면 기억한다(toggle 은 위로 올라오지 않아 잡는 단계에서 듣는다). */
document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.matches&&d.matches('details[data-ct-fold]'))CT.open[d.getAttribute('data-ct-fold')]=d.open;},true);
/* 칩 · 단추 · 칸 누르기: 보던 자리를 그대로 두고 다시 그린다. */
document.addEventListener('click',e=>{
 const m=e.target.closest?.('[data-ct-metric]');if(m){CT.metric=m.getAttribute('data-ct-metric');cwRenderKeep();return;}
 const sc=e.target.closest?.('[data-ct-scope]');if(sc){const [key,name]=sc.getAttribute('data-ct-scope').split('|');CT.scope[key]=name;cwRenderKeep();return;}
 const g=e.target.closest?.('[data-ct-grid]');if(g){const [kind,name]=g.getAttribute('data-ct-grid').split('|');CT.grid[kind]=name;cwRenderKeep();return;}
 const b=e.target.closest?.('[data-ct-pick]');
 if(b){const [kind,name]=b.getAttribute('data-ct-pick').split('|');ctPickToggle(kind,name);cwRenderKeep();return;}
 /* 연속 그래프 · 표의 칸: '2026' · '2026-Q4' · '2026-12' → 그 해 · 분기 · 달로. 대시보드에서 고를 수 없는 해(2025년 앞)는 넘어가지 않는다. */
 /* 한눈에 막대: 그 해를 고른다(대시보드의 해는 그대로) → 오른쪽 표가 그 해의 구성으로. */
 const hd=e.target.closest?.('[data-ct-head]');if(hd){CT.head={y:Number(hd.getAttribute('data-ct-head')),base:Number(DB.year)};cwRenderKeep();return;}
 const go=e.target.closest?.('[data-ct-go]');if(!go)return;
 const hit=String(go.getAttribute('data-ct-go')).match(/^(\d{4})(?:-(Q)?(\d{1,2}))?$/);if(!hit)return;
 const y=Number(hit[1]);if(!v10Years().includes(y))return;
 cwKeepScroll(()=>{cwGoYear(y);
  if(!hit[3]){state.mode='all';state.months=[];state.quarters=[];CW.unit='year';}
  else if(hit[2]){state.mode='quarter';state.quarters=[Number(hit[3])];state.months=[];}
  else{state.mode='month';state.months=[Number(hit[3])];state.quarters=[];}
  if(typeof refreshFilters==='function')refreshFilters();render();});
});
for(const [k,t] of [['contractTeam','계약 · 팀별 실적'],['contractBiz','계약 · 사업형태별 실적']])if(!SECTIONS.some(s=>s.k===k))SECTIONS.push({k,t,g:'실적',basis:'cohort'});
for(const k of ['contractTeam','contractBiz'])if(!CW_UNIT.includes(k))CW_UNIT.push(k);
VIEWS.contractTeam=()=>ctTabView('team');
VIEWS.contractBiz=()=>ctTabView('biz');
/* ④ 유입 · 상담 분석(contractInq — 2026-12-15 사용자: "유입이 소개를 제외하고 그 외로 되어 있으면 마케팅으로 된 건인데, 몇 월에 유입이 많이 되었는지
   — 계약실적 사업형태별 실적 아래 유입경로 · 상담 기록 분석 탭을 하나 더 만들어서 분석해 보자" · "07-2709 면 7월에 유입된 건이고 계약일은 8월").
   · 문의 날짜 = 계약 원장의 상담번호(2025~ = T열, 2023 · 2024 = 머리글 「상담번호」 칸) 앞의 MM-DD. 앞 글자: 없음 = 상담일지 번호, G = 외주, SP · U(유지에스) = 법인 번호.
   · 문의 해: 상담번호에는 해가 없다 → ① 상담일지(2025 · 2026 탭, yearData)에 같은 번호가 있으면 그 해(「일지」) ② 없으면 계약일보다 앞서는 가장 가까운 MM-DD(「추정」, 1년 안).
     번호에 해가 적혀 있으면((25)07-2709 · 07-2709(25년)) 그 해.
   · 유입: 마케팅 = 원장 유입 칸 「그 외」(import 에서 마케팅으로 담음) · 소개 · 전체(유입 구분 없이). 2023년 파일에는 유입 칸이 없어 「전체」에만 들어간다. 2022년 파일에는 상담번호 칸이 없다.
   · 한 해의 문의는 그해와 다음 해에 계약된다 → 「문의 해」 줄은 그 다음 해 계약 파일까지 있어야 다 찬다. 첫 계약 해보다 앞선 문의는 「그 전」 한 줄로, 올해 줄은 진행 중.
   · 문의 대비: 상담일지가 있는 해(2025 ·)는 그 달 상담일지 문의 수 대비 계약(상담일지 번호와 맞춘 것만)을 함께 적는다. 화면에 손님 정보는 없다(상담번호 확인 칸만 시트 · 행 · 번호). */
/* 처음 열 때 유입 = 전체(마케팅 + 소개 — 2026-12-17 사용자: "마케팅만 하고 소개는 안 한 이유는?" → "전체로 바꾸길 원한다"). 단추로 마케팅 · 소개만 볼 수 있다. */
const CT_INQ={src:'전체',part:'전체',metric:'count',year:'0',cell:'',mix:'',lead:''};
const CT_INQ_LEAD=[['한 달 안',0,30],['1~2달',31,60],['2~3달',61,91],['3~6달',92,182],['6달~1년',183,365],['1년 넘게',366,1e9]];
const ctInqNorm=s=>txt(s).toLowerCase().replace(/\s+/g,'').replace(/^([a-z]+)-/,'$1');
function ctInqLedger(){
 const yd=V10.payload?.yearData||{},stamp=`${V10.payload?.at||''}:${Object.entries(yd).map(([y,d])=>y+'='+((d&&d.records)||[]).length).join(',')}`;
 if(CT.inqLedger&&CT.inqLedger.stamp===stamp)return CT.inqLedger;
 const sets={},recs={};for(const [y,d] of Object.entries(yd)){const rs=(d&&d.records)||[];recs[y]=rs;sets[y]=new Set(rs.map(r=>ctInqNorm(r.no)));}
 return CT.inqLedger={stamp,sets,recs};
}
function ctInqOf(r){
 const L=ctInqLedger();ctYearRows(r.reportYear);
 const box=CT.cache.inq&&CT.cache.inq.stamp===L.stamp?CT.cache.inq:(CT.cache.inq={stamp:L.stamp,map:new Map()});
 if(box.map.has(r.id))return box.map.get(r.id);
 const raw=txt(r.inquiryNo),put=v=>{box.map.set(r.id,v);return v;};
 if(!raw)return put({state:'none'});
 let s=raw.replace(/\s+/g,''),fy=0,m;
 if((m=s.match(/^\((\d{2})\)/))){fy=2000+Number(m[1]);s=s.slice(m[0].length);}
 if((m=s.match(/\((\d{2})년?\)$/))){fy=2000+Number(m[1]);s=s.slice(0,-m[0].length);}
 m=s.match(/^([a-z]*)-?(\d{1,2})-(\d{2})/i);
 if(!m)return put({state:'none',text:raw});
 const pre=m[1].toLowerCase(),mm=Number(m[2]),dd=Number(m[3]);
 if(!(mm>=1&&mm<=12&&dd>=1&&dd<=31))return put({state:'bad',raw});
 const cd=/^\d{4}-\d{2}-\d{2}/.test(txt(r.date))?txt(r.date).slice(0,10):`${r.reportYear}-${String(r.reportMonth).padStart(2,'0')}-28`;
 const cy=Number(cd.slice(0,4)),md=`${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`,no=ctInqNorm(s),has=y=>!!L.sets[y]&&L.sets[y].has(no);
 let y=fy||(md<=cd.slice(5)?cy:cy-1),how=fy?'번호':'추정';
 if(!fy){if(has(y))how='일지';else if(has(y-1)){y-=1;how='일지';}}
 const t=Date.parse(`${y}-${md}T00:00:00Z`),c=Date.parse(`${cd}T00:00:00Z`);
 if(isNaN(t)||new Date(t).getUTCDate()!==dd)return put({state:'bad',raw});
 const lead=isNaN(c)?null:Math.round((c-t)/864e5);
 const kind=!pre?'상담일지':pre==='g'?'G(외주)':pre==='sp'?'SP':/^u/.test(pre)?'유지에스':pre.toUpperCase();
 return put({state:'ok',kind,y,m:mm,d:dd,how,no,lead:lead!==null&&lead>=0?lead:null});
}
/* 쌓는 막대 색: 해가 몇 개든 옅은 → 진한 파랑으로 또렷이 나뉘게. */
const ctInqPal=n=>({1:['#2364d2'],2:['#8fb3ea','#1f4fae'],3:['#b5cdf3','#4f86e0','#173f8f'],4:['#cfddf7','#8fb3ea','#3f78d8','#173f8f']}[n]||['#dbe6f9','#b5cdf3','#8fb3ea','#4f86e0','#1f4fae','#0b2763'].slice(-n));
/* 계약 막대 색(2026-12-15 사용자: "문의 된 것과 계약된 것 색상으로 구분하자"): 문의 = 파랑 계열(ctInqPal), 계약 = 초록 계열. 진행 중인 해도 같은 계열에 빗금(주황 빗금을 문의 · 계약이 함께 쓰던 것을 나눔). */
const ctInqPalC=n=>({1:['#1f9d63'],2:['#9edcbc','#157a4c'],3:['#bfe8d1','#47b57f','#0f5e39'],4:['#d6f1e2','#9edcbc','#3aa872','#0f5e39']}[n]||['#e3f5ea','#bfe8d1','#9edcbc','#47b57f','#157a4c','#0b4a2c'].slice(-n));
const CT_INQ_LIVE_Q='#2f6fdb',CT_INQ_LIVE_C='#1f9d63';
/* 해마다 나란히 세운 막대(2026-12-15 사용자: "2024~2026년 그래프 겹치니까 보기 힘들다 · 디자인도 너무 구리다 · 보기 좋게") —
   칸(달 · 걸린 기간)마다 위에 합계 · 비중, 아래에 해마다 막대 하나씩(겹쳐 쌓지 않는다) · 막대 위에 숫자 · 많은 세 칸은 노란 바탕과 순위 딱지 · 진행 중인 해는 빗금. */
/* pick = {key,cur,all,allLabel}을 주면 범례가 고르기 단추가 된다(범례에는 모든 해, 막대는 고른 해만) — 누르기는 data-ct-inq 공통 처리. */
function ctInqBars(cols,series,fmt,note='',same=0,pick=null){
 const max=same||Math.max(1,...series.flatMap(s=>s.values.map(v=>v||0)));
 const legend=pick?`<div class="ct-ib-legend pick" role="group" aria-label="볼 해 고르기"><button type="button" class="${pick.cur?'':'on'}" data-ct-inq="${pick.key}|">${esc(pick.allLabel)}</button>${pick.all.map(s=>`<button type="button" class="${s.live?'live':''}${pick.cur===s.id?' on':''}" data-ct-inq="${pick.key}|${s.id}" title="${esc(s.name)}만 보기"><i style="--c:${s.color}"></i>${esc(s.name)}</button>`).join('')}${note?`<em>${esc(note)}</em>`:''}</div>`:`<div class="ct-ib-legend">${series.map(s=>`<span class="${s.live?'live':''}"><i style="--c:${s.color}"></i>${esc(s.name)}</span>`).join('')}${note?`<em>${esc(note)}</em>`:''}</div>`;
 const body=cols.map((c,k)=>`<div class="ct-ib-col${c.rank?' top':''}">${c.rank?`<span class="ct-ib-rank">${c.rank}위</span>`:''}<div class="ct-ib-total">${c.total?`<strong>${esc(c.total)}</strong><small>${esc(c.share||'')}</small>`:'<strong class="easy-dim">—</strong><small></small>'}</div>`
  +`<div class="ct-ib-bars">${series.map(s=>{const v=s.values[k]||0;return `<div class="ct-ib-bar${s.live?' live':''}${v?'':' zero'}" style="--h:${(v/max*100).toFixed(1)}%;--c:${s.color}" title="${esc(s.name)} · ${esc(c.label)} · ${esc(fmt(v))}"><span>${v?esc(fmt(v)):''}</span></div>`;}).join('')}</div><div class="ct-ib-label">${esc(c.label)}</div></div>`).join('');
 return `<div class="ct-ib-wrap">${legend}<div class="ct-ib" style="--n:${cols.length}">${body}</div></div>`;
}
const ctInqVal=(rows,metric)=>metric==='capacity'?v10Sum(rows,'capacity'):rows.length;
const ctInqShow=(v,metric)=>metric==='capacity'?ctMw(v):i(v)+'건';
const ctInqMedian=v=>{const s=v.slice().sort((a,b)=>a-b),n=s.length;return n?(n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2):null;};
function ctInqSet(){
 const F=CT_INQ,years=ctYears(),hasNo=y=>ctYearRows(y).some(r=>txt(r.inquiryNo)),hasSrc=y=>F.src==='전체'||ctSrcAvail(y);
 const yc=years.filter(y=>hasNo(y)&&hasSrc(y));
 const rows=yc.flatMap(ctYearRows).filter(r=>(F.src==='전체'||ctSrcName(r)===F.src)&&(F.part==='전체'||r.category===F.part)).map(r=>({r,q:ctInqOf(r)}));
 return {yc,rows,ok:rows.filter(x=>x.q.state==='ok'),skipped:years.filter(y=>!yc.includes(y))};
}
/* 해 고르기(2026-12-15 사용자: "년도별로 볼 수 있게 선택할 수 있게 해라"): 모든 해(나란히 견주기) · 해 하나(그 해만 — 그래프 · 표 · 걸린 기간 · 한 줄 요약 모두). */
function ctInqChips(years=[],Y=0,colorOf=()=>'var(--s1)',liveOf=()=>false){
 const row=(key,label,list,cur=CT_INQ[key])=>`<div class="biz-chips ct-inq-chips" role="group" aria-label="${esc(label)}"><span class="ct-scope-label">${esc(label)}</span>${list.map(([v,t,c])=>`<button type="button" class="${cur===v?'on':''}" data-ct-inq="${key}|${esc(v)}" style="--chip:${c}">${esc(t)}</button>`).join('')}</div>`;
 const yrow=years.length>1?row('year','해',[['0','모든 해','var(--s1)'],...years.map(y=>[String(y),`${y}년${liveOf(y)?' (진행 중)':''}`,colorOf(y)])],String(Y)):'';
 return `<div class="ct-inq-bar">${yrow}${row('src','유입',[['마케팅','마케팅(그 외)','#2364d2'],['소개','소개','#cf5185'],['전체','전체(유입 구분 없이)','var(--s1)']])}${row('part','파트',[['전체','전체','var(--s1)'],['직영','직영','#2364d2'],['외주','외주','#d38a00'],['입찰','입찰','#e36535']])}${row('metric','값',[['count','건수','var(--s1)'],['capacity','용량','var(--s1)']])}</div>`;
}
/* 계약 집중 월 원인 분석(2026-12-15 사용자: "3. 계약 집중 월 원인 분석 — 계약이 많았던 월을 찾아 유입 경로 · 상담 기록 분석 — 분석 결과로 당시 마케팅 효과 확인").
   · 계약 달 = 계약 원장 보고 월(다른 계약 화면과 같은 기준). 유입은 위 「유입」 고르기와 상관없이 모두 본다(그 달 계약이 어디서 왔는지 보려고) — 파트 · 해 고르기는 따른다. 유입 칸이 있는 해(2024~)만.
   · 많았던 달 = 계약 많은 순 5달(지금 진행 중인 달 제외). 평균 = 같은 범위 달들의 평균.
   · 문의가 들어온 때 = 그 계약들의 상담번호 날짜가 계약 달보다 몇 달 앞인가(같은 달 · 1달 전 · 2달 전 · 3달 넘게). 주된 문의 달 = 가장 많이 나온 문의 달.
   · 당시 마케팅 효과 = 주된 문의 달의 상담일지 마케팅 문의 수(달 평균 대비)와 그 달 마케팅 문의의 계약 전환(상담일지 번호와 맞춘 마케팅 계약 ÷ 마케팅 문의, 평균 대비).
     평균은 문의 뒤 석 달이 지난 달만(최근 문의는 아직 계약 전이라 전환이 낮게 보인다). 상담일지가 없는 해(2024)는 —.
   · 판단(평균 = 그 문의 달과 같은 해의 달 평균): 소개 40% 이상 → 소개가 이끈 달 / 주된 문의 달 마케팅 문의 평균 1.1배 이상 → 마케팅 문의가 많았던 효과 / 그 달 전환 평균 1.2배 이상 → 문의 질(전환)이 좋았던 효과 /
     3달 넘은 문의 35% 이상 → 쌓인 문의가 몰림 / 그 밖 → 마케팅 비중이 높은 달. */
function ctInqPeak(F,Y,M,L,yTag){
 const t=v10Today(),cur=Number(t.slice(0,4))*12+Number(t.slice(5,7))-1,mi=(y,m)=>Number(y)*12+Number(m)-1,lab=k=>`${Math.floor(k/12)}년 ${k%12+1}월`,sl=k=>`${String(Math.floor(k/12)).slice(2)}년 ${k%12+1}월`;
 const years=ctYears().filter(y=>ctYearRows(y).some(r=>txt(r.inquiryNo))&&ctSrcAvail(y)&&(!Y||y===Y));
 const rows=years.flatMap(ctYearRows).filter(r=>F.part==='전체'||r.category===F.part),months=new Map();
 rows.forEach(r=>{const k=mi(r.reportYear,r.reportMonth);if(k>=cur)return;if(!months.has(k))months.set(k,[]);months.get(k).push(r);});
 const list=[...months.entries()];if(list.length<3)return '';
 const val=rs=>ctInqVal(rs,M),show=v=>M==='capacity'?ctMw(v):i(v)+'건',avg=list.reduce((a,[,rs])=>a+val(rs),0)/list.length;
 const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—',mkAll=rows.filter(r=>ctSrcName(r)==='마케팅').length/Math.max(1,rows.length);
 /* 상담일지: 달마다 마케팅 문의 수 · 그 달 문의의 계약 전환 */
 const led=new Map();for(const [y,rs] of Object.entries(L.recs||{}))for(let m=1;m<=12;m++){const k=mi(y,m);if(k>=cur)continue;const n=rs.filter(r=>Number(r.cmo)===m&&r.src==='마케팅').length;if(n)led.set(k,n);}
 const won=new Map();ctAllRows().forEach(r=>{if(ctSrcName(r)!=='마케팅')return;const q=ctInqOf(r);if(q.state!=='ok'||q.how!=='일지')return;const k=mi(q.y,q.m);won.set(k,(won.get(k)||0)+1);});
 const ripe=[...led.keys()].filter(k=>k<=cur-3),ledAvg=ripe.length?ripe.reduce((a,k)=>a+led.get(k),0)/ripe.length:0;
 const conv=k=>led.get(k)?(won.get(k)||0)/led.get(k):null,convAvg=ripe.length?ripe.reduce((a,k)=>a+conv(k),0)/ripe.length:null;
 /* 견주는 평균은 그 문의 달과 같은 해의 달 평균(해마다 문의 규모가 달라서 — 2026년은 2025년보다 문의가 훨씬 많다). 그 해에 익은 달이 없으면 전체 평균. */
 const ripeOf=y=>ripe.filter(k=>Math.floor(k/12)===y),ledAvgOf=y=>{const ks=ripeOf(y);return ks.length?ks.reduce((a,k)=>a+led.get(k),0)/ks.length:ledAvg;},convAvgOf=y=>{const ks=ripeOf(y);return ks.length?ks.reduce((a,k)=>a+conv(k),0)/ks.length:convAvg;};
 const top=list.sort((a,b)=>val(b[1])-val(a[1])).slice(0,5);
 const seg=(parts)=>`<span class="ct-pk-bar">${parts.filter(x=>x[1]>0).map(([c,n,tot,lb])=>`<i style="width:${(n/tot*100).toFixed(1)}%;background:${c}" title="${esc(lb)} ${i(n)}건"></i>`).join('')}</span>`;
 const tags={};
 const body=top.map(([k,rs],n)=>{
  const tot=rs.length,mk=rs.filter(r=>ctSrcName(r)==='마케팅').length,ref=rs.filter(r=>ctSrcName(r)==='소개').length,etc=tot-mk-ref;
  const qs=rs.map(r=>ctInqOf(r)).filter(q=>q.state==='ok'),lag=[0,0,0,0];qs.forEach(q=>{lag[Math.min(3,Math.max(0,k-mi(q.y,q.m)))]++;});
  const feedMap=new Map();qs.forEach(q=>{const f=mi(q.y,q.m);feedMap.set(f,(feedMap.get(f)||0)+1);});
  const [feed,feedN]=[...feedMap.entries()].sort((a,b)=>b[1]-a[1])[0]||[null,0];
  const ln=feed!==null?led.get(feed):null,cv=feed!==null?conv(feed):null,fy=feed!==null?Math.floor(feed/12):0,la=ledAvgOf(fy),ca=convAvgOf(fy);
  const tag=ref/tot>=.4?['ref','소개가 이끈 달']:ln&&la&&ln>=la*1.1?['vol','마케팅 문의가 많았던 효과']:cv!==null&&ca&&cv>=ca*1.2?['conv','문의 질(전환)이 좋았던 효과']:qs.length&&lag[3]/qs.length>=.35?['old','쌓인 문의가 몰림']:['mk','마케팅 비중이 높은 달'];
  tags[tag[1]]=(tags[tag[1]]||0)+1;
  const lagTxt=qs.length?['같은 달','1달 전','2달 전','3달 넘게'].map((w,j)=>`${w} ${pct(lag[j],qs.length)}`).join(' · '):'—';
  return `<tr><th><span class="ct-pk-rank">${n+1}</span>${esc(lab(k))}</th><td><b>${show(val(rs))}</b><small>${M==='capacity'?i(tot)+'건':ctMw(v10Sum(rs,'capacity'))} · 평균의 ${d1(val(rs)/Math.max(1e-9,avg))}배</small></td>`
   +`<td>${seg([['#2364d2',mk,tot,'마케팅'],['#cf5185',ref,tot,'소개'],['#b9c2cf',etc,tot,'그 밖']])}<small>마케팅 ${pct(mk,tot)} · 소개 ${pct(ref,tot)}${etc?` · 그 밖 ${pct(etc,tot)}`:''}</small></td>`
   +`<td>${seg([['#173f8f',lag[0],Math.max(1,qs.length),'같은 달'],['#4f86e0',lag[1],Math.max(1,qs.length),'1달 전'],['#9fbbe9',lag[2],Math.max(1,qs.length),'2달 전'],['#d5dbe4',lag[3],Math.max(1,qs.length),'3달 넘게']])}<small>${lagTxt}</small></td>`
   +`<td><b>${feed!==null?esc(sl(feed)):'—'}</b><small>${feed!==null?`이 달 계약 ${i(feedN)}건이 여기서`:''}</small></td>`
   +`<td><b>${ln?i(ln)+'건':'—'}</b><small>${ln&&la?`${fy}년 달 평균 ${i(Math.round(la))}건의 ${d1(ln/la)}배`:'상담일지 없음'}</small></td>`
   +`<td><b>${cv!==null?d1(cv*100)+'%':'—'}</b><small>${cv!==null&&ca?`${fy}년 평균 ${d1(ca*100)}%`:''}</small></td>`
   +`<td><span class="ct-pk-tag ${tag[0]}">${esc(tag[1])}</span></td></tr>`;}).join('');
 /* 읽기: 몰린 달 평균 · 마케팅 비중 · 앞달 문의 · 판단 수 · 해마다 상담일지 마케팅 문의와 전환 */
 const tr=top.flatMap(([,rs])=>rs),tq=tr.map(r=>ctInqOf(r)).filter(q=>q.state==='ok'),lag1=tq.filter(q=>{const k=top.find(([,rs])=>rs.some(r=>ctInqOf(r)===q));return k&&k[0]-mi(q.y,q.m)===1;}).length;
 const byYear=[...new Set(ripe.map(k=>Math.floor(k/12)))].sort().map(y=>{const ks=ripe.filter(k=>Math.floor(k/12)===y);return `${y}년 달 평균 ${i(Math.round(ks.reduce((a,k)=>a+led.get(k),0)/ks.length))}건 · 전환 ${d1(ks.reduce((a,k)=>a+conv(k),0)/ks.length*100)}%`;});
 const read=`<ul class="ct-pk-read">`
  +`<li>계약이 몰린 다섯 달은 달마다 평균 <b>${show(top.reduce((a,[,rs])=>a+val(rs),0)/top.length)}</b> — 그 범위 달 평균 ${show(avg)}의 <b>${d1(top.reduce((a,[,rs])=>a+val(rs),0)/top.length/Math.max(1e-9,avg))}배</b>입니다.</li>`
  +`<li>그 달 계약의 마케팅 비중 <b>${pct(tr.filter(r=>ctSrcName(r)==='마케팅').length,tr.length)}</b>(전체 ${Math.round(mkAll*100)}%) · 문의는 <b>바로 앞달</b>에 들어온 것이 ${pct(lag1,tq.length)}로 가장 많습니다 — 계약이 몰린 달은 대개 앞달 문의(마케팅)의 결과입니다.</li>`
  +`<li>판단: ${Object.entries(tags).map(([t,n])=>`${esc(t)} ${n}달`).join(' · ')}.</li>`
  +(byYear.length?`<li>상담일지 마케팅 문의(문의 뒤 석 달이 지난 달만): ${byYear.join(' → ')}.</li>`:'')+`</ul>`;
 return v10Panel(`${yTag}계약 집중 월 원인 분석 · ${F.part==='전체'?'전체 파트':F.part}`,`계약이 많았던 달(많은 순 5달) → 유입(마케팅 · 소개) · 그 계약의 문의가 들어온 때(상담번호) · 주된 문의 달의 상담일지 마케팅 문의 수와 계약 전환 → 당시 마케팅 효과 · 유입은 위 고르기와 상관없이 모두 · 계약 달 = 계약 원장 보고 월 · 진행 중인 이번 달은 뺌`,
  read+`<div class="v10-table ct-pk"><table><thead><tr><th>계약 달</th><th>계약</th><th>유입</th><th>문의가 들어온 때</th><th>주된 문의 달</th><th>그 달 마케팅 문의<br><small>상담일지</small></th><th>그 달 문의 전환<br><small>마케팅 문의 → 계약</small></th><th>판단</th></tr></thead><tbody>${body}</tbody></table></div>`);
}
/* ── 상담일지(문의 원장)로 보는 분석 두 칸(2026-12-15 사용자: "이런 분석은 아주 좋다 · 이런 식으로 더 분석할 게 없나 · 아주 디테일하게 검토") ──
   상담일지 = 2025 · 2026 탭(yearData — 문의마다 상담번호 · 문의 달 · 상태(B열 — 소개 · 진행 · 계약 …) · 사업형태 · 권역 · 용량 · 미팅날짜). 손님 정보는 화면에 내지 않고 숫자만 센다.
   사업형태 이름은 상담일지에 적힌 그대로(발전사업 (토지) · 발전사업 (공장, 창고) · 자가소비 (…) · 무응답 …).
   계약 = 그 상담번호로 맺은 계약 건수(상담일지와 맞춘 번호 — 외주 G번호 등은 상담일지에 없어 여기서 빠진다). 미팅함 = 상담일지에 미팅날짜가 있다.
   익은 달 = 문의 뒤 석 달이 지난 달(그 앞 달 문의는 아직 계약 중이라 비율이 낮게 보인다 — 평균 · 견주기는 익은 달만). */
/* 상담일지 쪽 줄(rows) = 고른 유입의 문의(이번 달 제외). 계약 쪽 줄(wins) = 고른 유입 · 파트의 계약 가운데 상담일지 번호와 맞은 것 — 한 계약에 한 줄, 사업형태 · 권역 · 용량 · 미팅 여부는 맞은 문의의 것.
   계약 비율 = wins ÷ rows(문의 100건당 계약 건수 — 한 문의에서 계약이 두 건 나오면 두 건으로 센다). 성적표 · 원인 분석과 같은 기준이라 합계가 서로 맞는다. */
function ctInqLed(S,F,Y){
 const L=ctInqLedger(),t=v10Today(),cur=Number(t.slice(0,4))*12+Number(t.slice(5,7))-1,byKey=new Map(),rows=[];
 const shape=(y,r)=>{const m=Number(r.cmo),k=y*12+m-1;return {y,m,k,no:txt(r.no),ripe:k<=cur-3,met:!!txt(r.date),type:txt(r.type)||'미기재',st:txt(r.ct).replace(/\s+/g,' ').slice(0,14)||'미기재',reg:txt(r.reg)||'미분류',cap:parseFloat(r.cap)||0};};
 for(const [ys,rs] of Object.entries(L.recs||{})){const y=Number(ys);if(Y&&y!==Y)continue;
  rs.forEach(r=>{const m=Number(r.cmo);if(!(m>=1&&m<=12))return;const x=shape(y,r),key=y+'|'+ctInqNorm(r.no);if(!byKey.has(key))byKey.set(key,x);if(x.k>=cur)return;if(F.src==='전체'||r.src===F.src)rows.push(x);});}
 const wins=[];S.ok.forEach(x=>{if(x.q.how!=='일지')return;const hit=byKey.get(x.q.y+'|'+x.q.no);if(hit&&hit.k<cur)wins.push({...hit,cy:Number(x.r.reportYear),cm:Number(x.r.reportMonth)});});
 return {rows,wins};
}
const ctInqCapBand=c=>!c?'용량 미기재':c<100?'100kW 미만':c<300?'100~300kW':c<1000?'300kW~1MW':'1MW 이상';
const ctInqPctTxt=(a,b)=>b?d1(a/b*100)+'%':'—';
/* ③ 문의 → 미팅 → 계약 단계별 전환: 2026년에 계약 전환이 떨어졌다면 어디서(미팅까지 / 미팅 뒤 계약) 떨어졌나. 해마다 큰 숫자 석 장 + 읽기(달마다의 숫자는 문의 달 성적표에). */
function ctInqFunnel(S,F,Y,yTag,who){
 if(!(F.part==='전체'||F.part==='직영'))return '';
 const D=ctInqLed(S,F,Y);if(!D.rows.length)return '';
 const years=[...new Set(D.rows.map(x=>x.y))].sort();
 const sum=y=>{const rs=D.rows.filter(x=>x.y===y&&x.ripe),ws=D.wins.filter(x=>x.y===y&&x.ripe);return {y,n:rs.length,met:rs.filter(x=>x.met).length,won:ws.length,wm:ws.filter(x=>x.met).length,months:new Set(rs.map(x=>x.m)).size,last:rs.length?Math.max(...rs.map(x=>x.m)):0};};
 const R=years.map(sum).filter(x=>x.n),per=(a,b)=>b?d1(a/b*100):'—';
 const card=s=>`<div class="ct-fn-card"><b>${s.y}년 <small>${s.last<12?`1~${s.last}월 문의(문의 뒤 석 달이 지난 달)`:'1~12월 문의'}</small></b><div class="ct-fn-steps">`
   +`<span class="st q"><em>문의</em><strong>${i(s.n)}</strong></span><i>→</i><span class="st m"><em>미팅</em><strong>${i(s.met)}</strong><small>문의의 ${ctInqPctTxt(s.met,s.n)}</small></span><i>→</i>`
   +`<span class="st c"><em>계약</em><strong>${i(s.won)}</strong><small>문의 100건당 ${per(s.won,s.n)}건 · 미팅 100건당 ${per(s.wm,s.met)}건</small></span></div>`
   +`<p>계약 1건에 문의 <b>${s.won?i(Math.round(s.n/s.won)):'—'}건</b> · 미팅 <b>${s.wm?d1(s.met/s.wm):'—'}건</b>이 들었습니다${s.won-s.wm>0?` · 미팅날짜가 안 적힌 문의의 계약 ${i(s.won-s.wm)}건`:''}</p></div>`;
 /* 읽기: 두 해를 견줘 어느 단계가 얼마나 바뀌었나 */
 let read='';
 if(R.length>=2){const a=R[R.length-2],b=R[R.length-1],r1=x=>x.met/x.n,r2=x=>x.met?x.wm/x.met:0,r3=x=>x.won/x.n,ch=(p,q)=>p?(q-p)/p:0,c0=ch(a.n/a.months,b.n/b.months),c1=ch(r1(a),r1(b)),c2=ch(r2(a),r2(b)),arrow=c=>`${c>=0?'▲':'▼'} ${Math.abs(Math.round(c*100))}%`;
  const where=Math.abs(c1)>=Math.abs(c2)?'문의 → 미팅':'미팅 → 계약';
  read=`<ul class="ct-pk-read"><li>${b.y}년 문의는 ${a.y}년보다 달 평균 <b>${Math.abs(Math.round(c0*100))}%</b> ${c0>=0?'많고':'적고'}, 문의 100건당 계약은 <b>${d1(r3(a)*100)}건 → ${d1(r3(b)*100)}건</b>입니다.</li>`
   +`<li>문의 → 미팅 ${d1(r1(a)*100)}% → <b>${d1(r1(b)*100)}%</b>(${arrow(c1)}) · 미팅 → 계약(미팅 100건당) ${d1(r2(a)*100)}건 → <b>${d1(r2(b)*100)}건</b>(${arrow(c2)}).</li>`
   +`<li>${Math.max(Math.abs(c1),Math.abs(c2))<.1?'두 단계 모두 큰 차이는 없습니다.':`더 크게 바뀐 곳은 <b>${where}</b> 단계입니다 — ${where==='문의 → 미팅'?'문의를 미팅으로 잇는 일(문의 질 · 첫 응대 · 미팅 잡기)':'미팅 뒤 계약까지 가는 일(제안 · 가격 · 후속관리)'}을 먼저 보면 됩니다.`}</li></ul>`;}
 return v10Panel(`${yTag}문의 → 미팅 → 계약 단계별 전환 · ${who}`,`상담일지 문의(${years.map(y=>y+'년').join(' · ')})를 따라가 봅니다 · 미팅 = 상담일지에 미팅날짜가 있는 문의 · 계약 = 그 문의의 상담번호로 맺은 계약 건수 · 문의 뒤 석 달이 지난 달만 셉니다(최근 문의는 아직 계약 중) · 달마다의 숫자는 아래 「문의 달 성적표」에 있습니다`,
  read+`<div class="ct-fn-cards">${R.map(card).join('')}</div>`);
}
/* ④ 어떤 문의가 계약이 잘 되나(2026-12-16 다시 — 사용자: "이 부분 무슨 말 하는지 어렵다 · 쉽게 간단하게 하고 직관적으로" · "계약 비율이 높은 것을 위로 올려라"
   · 2026-12-17 사용자: "여기는 미팅은 몇 건 되는지도 추가하자 — 문의 · 미팅 비율 · 계약 비율" · "색상과 구분되는 형태를 좀 잘 만들어라"):
   묶음(사업형태 · 용량 · 권역)마다 줄 하나에 칸 셋 — 문의(파랑) → 미팅(주황) → 계약(초록). 칸마다 건수가 먼저, 비율은 옆에 작게, 아래에 그 색 막대.
   문의 칸 = 그 묶음 문의 건수 · 전체 문의 중 비중 / 미팅 칸 = 그 문의 중 미팅한 건수 · 미팅 비율(미팅 ÷ 문의) / 계약 칸 = 그 문의의 계약 건수 · 계약 비율(계약 ÷ 문의).
   미팅 = 상담일지에 미팅날짜가 적힌 문의(단계별 전환 · 문의 달 성적표와 같은 기준이라 합계가 서로 맞는다). 막대 길이 = 그 표 안에서 가장 큰 값 대비.
   계약 비율이 높은 것부터. 가장 최근 해(해를 고르면 그 해)만 보인다. 딱지: 계약 잘 됨(평균의 1.5배 이상 · 계약 3건 이상) · 많이 오는데 계약 안 됨(문의의 10% 이상인데 평균의 절반 이하).
   상담 상태는 계약 칸 없이(상태가 곧 결과) 문의 · 미팅만, 문의가 많은 순. 맨 위 = 쉬운 말 세 줄. 문의 뒤 석 달이 지난 달만 센다. 색은 단계별 전환 · 문의 달 성적표와 같다. */
const ctInqOneIn=r=>{if(!(r>0))return '계약 없음';const n=1/r;return `${i(n>=950?Math.round(n/100)*100:Math.max(1,Math.round(n)))}건 중 1건`;};
function ctInqMix(S,F,Y,yTag,who){
 if(!(F.part==='전체'||F.part==='직영'))return '';
 const D=ctInqLed(S,F,Y),rows=D.rows.filter(x=>x.ripe),wins=D.wins.filter(x=>x.ripe);if(rows.length<20)return '';
 const years=[...new Set(rows.map(x=>x.y))].sort(),b=years[years.length-1],a=years.length>=2?years[years.length-2]:0;
 const R=y=>rows.filter(x=>x.y===y),W=y=>wins.filter(x=>x.y===y),tot=R(b).length,avg=tot?W(b).length/tot:0,ms=R(b).map(x=>x.m),m0=Math.min(...ms),m1=Math.max(...ms);
 const plain=k=>k!=='나머지'&&!/미기재|미분류/.test(k),pc=v=>d1(v*100)+'%';
 const build=(keyOf,noRate)=>{
  const cnt=new Map();R(b).forEach(x=>{const k=keyOf(x);cnt.set(k,(cnt.get(k)||0)+1);});
  const keep=[...cnt.entries()].sort((p,q)=>q[1]-p[1]).slice(0,7).map(x=>x[0]),kOf=x=>{const k=keyOf(x);return keep.includes(k)?k:'나머지';},keys=cnt.size>keep.length?[...keep,'나머지']:keep;
  const list=keys.map(k=>{const mine=R(b).filter(x=>kOf(x)===k),n=mine.length,mets=mine.filter(x=>x.met),mt=mets.length,ws=W(b).filter(x=>kOf(x)===k),w=ws.length,pn=a?R(a).filter(x=>kOf(x)===k).length:0,pw=a?W(a).filter(x=>kOf(x)===k).length:0;
   return {k,n,mt,w,mets,ws,share:tot?n/tot:0,mrate:n?mt/n:0,rate:n?w/n:0,prevRate:pn?pw/pn:null,prevShare:a&&R(a).length?pn/R(a).length:null};});
  return noRate?list.sort((p,q)=>q.n-p.n):list.sort((p,q)=>q.rate-p.rate||q.n-p.n);};
 const isGood=x=>plain(x.k)&&x.w>=3&&x.rate>=avg*1.5,isBad=x=>plain(x.k)&&x.share>=.1&&x.rate<=avg*.5;
 /* 상담번호 보기(2026-12-17 사용자: (무응답 줄 미팅 1건 · 계약 1건을 가리키며) "몇 년도 채번 어떻게 되나"): 미팅 · 계약 칸을 누르면 그 줄 아래에 그 문의들의 상담번호(상담일지 번호)가 나온다 —
    몇 년 문의인지 · 문의 달 · (계약이면) 계약한 달. 손님 이름 등은 내지 않고 번호만. 60건까지 보이고 나머지는 「외 n건」. 고른 것 = CT_INQ.mix('표~줄~칸') — 같은 칸을 다시 누르면 닫힌다. */
 const cell=(cls,n,small,w,tip,pk)=>`<div class="ct-m3-cell ${cls}${pk&&CT_INQ.mix===pk?' on':''}"${pk&&n?` data-ct-inq="mix|${esc(pk)}"`:''} title="${esc(tip)}${pk&&n?' · 누르면 상담번호 보기':''}"><span class="ct-m3-num"><b>${i(n)}</b>건<small>${small}</small></span><span class="ct-m3-bar"><i style="width:${n?Math.max(2,w).toFixed(1):0}%"></i></span></div>`;
 const nums=(kind,name,list)=>{const srt=list.slice().sort((p,q)=>p.m-q.m||String(p.no).localeCompare(String(q.no))),cut=srt.slice(0,60);
  return `<div class="ct-m3-nums ${kind}"><b>${esc(name)} · ${kind==='m'?'미팅':'계약'} ${i(list.length)}건의 상담번호</b><small>${b}년에 들어온 문의 · 상담일지 번호${kind==='c'?' · 화살표 뒤 = 계약한 달':''}</small><p>${cut.map(x=>`<span>${esc(x.no||'번호 없음')}<small>${x.m}월 문의${kind==='c'&&x.cm?` → ${x.cy&&x.cy!==b?x.cy+'년 ':''}${x.cm}월 계약`:''}</small></span>`).join('')}${srt.length>cut.length?`<em>외 ${i(srt.length-cut.length)}건</em>`:''}</p></div>`;};
 const rowHtml=(x,mx,noRate,id)=>{const good=!noRate&&isGood(x),bad=!noRate&&isBad(x),pk=kind=>`${id}~${x.k}~${kind}`;
  return `<div class="ct-m3-row${noRate?' two':''}${good?' good':bad?' bad':''}"><div class="ct-m3-name"><b>${esc(x.k)}</b>${good?'<span class="ct-m3-tag good">✓ 계약 잘 됨</span>':bad?'<span class="ct-m3-tag bad">! 많이 오는데 계약 안 됨</span>':''}</div>`
   +cell('q',x.n,`전체의 ${pc(x.share)}`,x.share/mx.s*100,`${x.k} · 문의 ${i(x.n)}건 · 전체 문의 ${i(tot)}건의 ${pc(x.share)}`)
   +cell('m',x.mt,`미팅 비율 ${pc(x.mrate)}`,x.mrate/mx.m*100,`${x.k} · 문의 ${i(x.n)}건 가운데 미팅 ${i(x.mt)}건 · 미팅 비율 ${pc(x.mrate)}`,pk('m'))
   +(noRate?'':cell('c',x.w,`계약 비율 ${pc(x.rate)}`,x.rate/mx.r*100,`${x.k} · 문의 ${i(x.n)}건에서 계약 ${i(x.w)}건 · 계약 비율 ${pc(x.rate)}${x.rate>0?` · ${ctInqOneIn(x.rate)}`:''}`,pk('c')))+`</div>`
   +(CT_INQ.mix===pk('m')&&x.mt?nums('m',x.k,x.mets):!noRate&&CT_INQ.mix===pk('c')&&x.w?nums('c',x.k,x.ws):'');};
 const head=noRate=>`<div class="ct-m3-head${noRate?' two':''}"><span></span><span class="q"><i></i>문의<small>들어온 건수</small></span><span class="m"><i></i>미팅<small>그중 미팅한 건수</small></span>${noRate?'':'<span class="c"><i></i>계약<small>그중 계약된 건수</small></span>'}</div>`;
 const block=(title,hint,keyOf,noRate,id)=>{const list=build(keyOf,noRate),mx={s:Math.max(1e-9,...list.map(x=>x.share)),m:Math.max(1e-9,...list.map(x=>x.mrate)),r:Math.max(1e-9,...list.map(x=>x.rate))};
  return {list,html:`<div class="ct-mx"><h4>${esc(title)}<small>${esc(hint)}</small></h4><div class="ct-m3">${head(noRate)}${list.map(x=>rowHtml(x,mx,noRate,id)).join('')}</div></div>`};};
 const T=block('사업형태별','계약 비율이 높은 것부터',x=>x.type,false,'type'),C=block('용량별','상담일지에 적힌 용량 · 계약 비율이 높은 것부터',x=>ctInqCapBand(x.cap),false,'cap'),G=block('권역별','계약 비율이 높은 것부터',x=>x.reg,false,'reg'),St=block('상담 상태별','상담일지 B열에 적힌 그대로 · 문의가 많은 것부터',x=>x.st,true,'st');
 /* 쉬운 말 세 줄 */
 const best=T.list.find(x=>plain(x.k)&&x.n>=20&&x.w>=1),worst=T.list.filter(isBad).sort((p,q)=>q.share-p.share)[0];
 const known=R(b).filter(x=>x.cap>0).length,unknown=tot-known,wk=W(b).filter(x=>x.cap>0).length,wu=W(b).length-wk;
 const read=`<ul class="ct-pk-read ct-mx-read">`
  +(best?`<li><b>계약이 잘 되는 문의</b> — ${esc(best.k)}: 문의 <b>${ctInqOneIn(best.rate)}</b> 계약(${pc(best.rate)}). 전체 평균은 ${ctInqOneIn(avg)}(${pc(avg)})입니다.</li>`:'')
  +(worst?`<li><b>많이 오는데 계약이 안 되는 문의</b> — ${esc(worst.k)}: 문의의 ${pc(worst.share)}(${i(worst.n)}건)인데 <b>${ctInqOneIn(worst.rate)}</b>${worst.rate>0?' 계약':''}입니다${worst.prevShare!==null&&worst.share-worst.prevShare>=.03?` · 문의 비중이 ${a}년 ${pc(worst.prevShare)} → ${b}년 ${pc(worst.share)}로 늘었습니다`:''}.</li>`:'')
  +(known>=20&&unknown>0?`<li><b>용량이 적힌 문의</b>(${i(known)}건)는 <b>${ctInqOneIn(wk/known)}</b> 계약, <b>용량이 안 적힌 문의</b>(${i(unknown)}건 · 문의의 ${pc(unknown/tot)})는 <b>${ctInqOneIn(wu/unknown)}</b>${wu>0?' 계약':''}입니다.</li>`:'')+`</ul>`;
 const key=`<div class="ct-m3 ct-m3-key"><span class="q"><i></i><b>문의</b> 들어온 건수 · 전체 문의 중 비중</span><span class="m"><i></i><b>미팅</b> 그 문의 중 미팅한 건수 · 미팅 비율 = 미팅 ÷ 문의</span><span class="c"><i></i><b>계약</b> 그 문의의 계약 건수 · 계약 비율 = 계약 ÷ 문의</span><span class="tip">미팅 · 계약 칸을 누르면 그 문의의 상담번호가 나옵니다</span></div>`;
 return v10Panel(`${yTag}어떤 문의가 계약이 잘 되나 · ${who}`,`${b}년 ${m0}~${m1}월 문의 기준(그 뒤 문의는 아직 계약 중이라 뺌) · 문의 → 미팅 → 계약 건수와 비율 · 미팅 = 상담일지에 미팅날짜가 적힌 문의 · 계약 비율이 높은 것부터`,
  read+key+`<div class="ct-mx-grid">${T.html}${C.html}${G.html}${St.html}</div>`);
}
/* ⑦ 최근 문의에서 앞으로 더 나올 계약(예상): 지난 문의가 문의 뒤 몇 달째에 계약됐는지(계약 속도)를 최근 문의에 그대로 적용한 어림.
   · 계약 속도 = 아홉 달 넘게 지난 문의 달의 계약들 — 계약 달 − 문의 달(달 수)의 누적 비율 c(0) · c(1) · c(2) …
   · 기준일 = 계약 자료의 마지막 계약일(그 달은 그날까지만 찼다 → 그 달 몫은 날짜 비율만큼만 찼다고 본다).
   · 최근 다섯 달 문의마다: 지금까지 계약 r → 예상 최종 = r ÷ (지금까지 찼어야 할 비율) → 앞으로 = 예상 최종 − r. 기준일이 든 달의 문의는 아직 일러서 뺀다. */
function ctInqForecast(S,F,Y,who){
 const dated=S.ok.filter(x=>/^\d{4}-\d{2}-\d{2}/.test(txt(x.r.date)));if(dated.length<40)return '';
 const last=dated.map(x=>txt(x.r.date).slice(0,10)).sort().pop(),ly=Number(last.slice(0,4)),lm=Number(last.slice(5,7)),cur=ly*12+lm-1,frac=Math.min(1,Number(last.slice(8,10))/new Date(ly,lm,0).getDate());
 if(Y&&Y!==ly)return '';
 const kq=x=>x.q.y*12+x.q.m-1,kc=x=>Number(txt(x.r.date).slice(0,4))*12+Number(txt(x.r.date).slice(5,7))-1,MAXL=9;
 const old=dated.filter(x=>kq(x)<=cur-9);if(old.length<30)return '';
 const hist=Array(MAXL+1).fill(0);old.forEach(x=>{hist[Math.min(MAXL,Math.max(0,kc(x)-kq(x)))]++;});
 const cum=[];hist.reduce((a,v,k)=>(cum[k]=a+v,a+v),0);const c=L=>L<0?0:cum[Math.min(MAXL,L)]/old.length,ce=age=>c(age-1)+frac*(c(age)-c(age-1));
 const rows=[];for(let age=1;age<=5;age++){const k=cur-age,r=S.ok.filter(x=>kq(x)===k).length,f=ce(age);if(f>=.97||f<=0)continue;const e=r/f;rows.push({k,r,f,e,more:Math.max(0,e-r)});}
 if(!rows.length)return '';
 const more=rows.reduce((a,x)=>a+x.more,0),lab=k=>`${Math.floor(k/12)}년 ${k%12+1}월`,pc=v=>Math.round(v*100)+'%';
 const body=rows.map(x=>`<tr><th>${lab(x.k)} 문의</th><td><b>${i(x.r)}건</b></td><td>${pc(x.f)}</td><td><b>${d1(x.e)}건</b></td><td class="ct-fc-more"><b>+${d1(x.more)}건</b></td></tr>`).join('');
 return v10Panel(`최근 문의에서 앞으로 더 나올 계약(예상) · ${who}`,`지난 문의의 계약 속도를 최근 문의에 그대로 적용한 어림입니다 · 계약 자료 기준일 ${lm}월 ${Number(last.slice(8,10))}일(마지막 계약일) · ${lab(cur)} 문의는 아직 일러서 뺌 · 상담번호가 있는 계약만`,
  `<ul class="ct-pk-read"><li>계약 속도(아홉 달 넘게 지난 문의 ${i(old.length)}건): 문의한 달 안에 <b>${pc(c(0))}</b> · 다음 달까지 <b>${pc(c(1))}</b> · 두 달 뒤까지 <b>${pc(c(2))}</b> · 석 달 뒤까지 <b>${pc(c(3))}</b> · 여섯 달 뒤까지 ${pc(c(6))}.</li>`
  +`<li>이 속도라면 최근 다섯 달 문의에서 앞으로 <b>약 ${i(Math.round(more))}건</b>이 더 계약될 것으로 보입니다(지금까지 ${i(rows.reduce((a,x)=>a+x.r,0))}건 → 예상 최종 ${i(Math.round(rows.reduce((a,x)=>a+x.e,0)))}건).</li></ul>`
  +`<div class="v10-table ct-fc"><table><thead><tr><th>문의 달</th><th>지금까지 계약</th><th>지금쯤 찼어야 할 비율</th><th>예상 최종</th><th>앞으로 더</th></tr></thead><tbody>${body}<tr class="ct-fc-sum"><th>합계</th><td><b>${i(rows.reduce((a,x)=>a+x.r,0))}건</b></td><td></td><td><b>${d1(rows.reduce((a,x)=>a+x.e,0))}건</b></td><td class="ct-fc-more"><b>+${d1(more)}건</b></td></tr></tbody></table></div>`);
}
function ctInqView(){
 const F=CT_INQ,S=ctInqSet(),M=F.metric,who=`${F.part==='전체'?'':F.part+' · '}${F.src==='전체'?'전체':F.src}`;
 const title='유입경로 · 상담 기록 분석',lead='계약이 언제 들어온 문의에서 나왔는지 봅니다. 문의 날짜 = 계약 원장의 상담번호(07-2709 = 7월 27일 문의). 유입 칸이 「그 외」인 계약 = 마케팅입니다.';
 if(!S.yc.length)return easyLead(title,lead,'계약 원장 상담번호 기준')+`<div class="v10-callout">이 조건에 맞는 계약 파일(상담번호 · 유입 칸이 있는 해)이 없습니다.</div>`;
 const L=ctInqLedger(),last=S.yc[S.yc.length-1],first=S.yc[0],nowY=Number(v10Today().slice(0,4));
 const ok=S.ok,none=S.rows.filter(x=>x.q.state==='none'),bad=S.rows.filter(x=>x.q.state==='bad'),byLedger=ok.filter(x=>x.q.how==='일지');
 /* 문의 해 줄: 첫 계약 해 ~ 마지막 계약 해 · 그보다 앞선 문의는 「그 전」. 다 찬 줄 = 다음 해 계약 파일까지 있는 해. */
 const iys=[];for(let y=first;y<=last;y++)iys.push(y);
 const full=y=>S.yc.includes(y)&&S.yc.includes(y+1),live=y=>y===last&&last>=nowY;
 const Y=iys.includes(Number(F.year))?Number(F.year):0,yTag=Y?`${Y}년 · `:'';
 const cell=(list,y,m)=>list.filter(x=>(y==='before'?x.q.y<first:x.q.y===y)&&(!m||x.q.m===m));
 const complete=iys.filter(full),base=Y?[Y]:(complete.length?complete:iys);
 const monthTot=Array.from({length:12},(_,k)=>ctInqVal(ok.filter(x=>base.includes(x.q.y)&&x.q.m===k+1).map(x=>x.r),M)),allTot=monthTot.reduce((a,b)=>a+b,0);
 const rank=monthTot.map((v,k)=>[v,k+1]).sort((a,b)=>b[0]-a[0]),top=rank.filter(x=>x[0]>0).slice(0,3).map(x=>x[1]);
 /* 한 줄 요약: 해를 고르면 그 해 계약만(문의 → 계약 기간 · 확인 비율도 그 해 계약으로). */
 const R=Y?S.rows.filter(x=>Number(x.r.reportYear)===Y):S.rows,okR=R.filter(x=>x.q.state==='ok'),noneR=R.filter(x=>x.q.state==='none'),badR=R.filter(x=>x.q.state==='bad');
 const leads=okR.map(x=>x.q.lead).filter(v=>v!==null),med=ctInqMedian(leads),avg=leads.length?leads.reduce((a,b)=>a+b,0)/leads.length:null;
 const pct=(a,b)=>b?d1(a/b*100)+'%':'—';
 /* 계약한 달(2026-12-15 사용자: "계약했던 그래프도 · 몇 월에 문의 들어온 건에 대한 그래프도 있는 게 어떤가"): 같은 계약을 계약 원장 보고 월로 센다(다른 계약 화면과 같은 기준) ·
    상담번호가 없는 계약도 들어간다 · 올해는 진행 중이라 합계 · 순위에서 뺀다 · 문의 달 그래프와 같은 눈금 · 계약은 초록 계열(문의는 파랑). */
 const cLive=y=>y>=nowY,cFull=S.yc.filter(y=>!cLive(y)),cBase=Y?[Y]:(cFull.length?cFull:S.yc);
 const cOf=(y,m)=>S.rows.filter(x=>Number(x.r.reportYear)===y&&Number(x.r.reportMonth)===m).map(x=>x.r);
 const cTot=Array.from({length:12},(_,k)=>ctInqVal(cBase.flatMap(y=>cOf(y,k+1)),M)),cAll=cTot.reduce((a,b)=>a+b,0);
 const cTop=cTot.map((v,k)=>[v,k+1]).sort((a,b)=>b[0]-a[0]).filter(x=>x[0]>0).slice(0,3).map(x=>x[1]);
 const strip=`<div class="cw-day-pick ct-inq-strip" role="status"><b>${Y?`${Y}년${cLive(Y)?'(진행 중)':''}`:`${S.yc[0]}~${last}년`} 계약 · ${esc(who)} ${i(R.length)}건</b>`
  +`<span>문의 날짜 확인 <strong>${i(okR.length)}</strong>건 <small>${pct(okR.length,R.length)}</small></span>`
  +`<span>문의 → 계약 중간값 <strong>${med===null?'—':i(Math.round(med))}</strong>일 <small>평균 ${avg===null?'—':i(Math.round(avg))}일</small></span>`
  +`<span>계약이 많은 달 <strong>${cTop.length?cTop.map(m=>m+'월').join(' · '):'—'}</strong></span>`
  +`<span>계약이 많이 나온 문의 달 <strong>${top.length?top.map(m=>m+'월').join(' · '):'—'}</strong></span>`
  +`<span class="chg">상담일지와 맞춘 번호 ${i(okR.filter(x=>x.q.how==='일지').length)}건 · 나머지는 계약일로 해를 추정 · 상담번호 없음 ${i(noneR.length)}건${badR.length?` · 번호 확인 필요 ${i(badR.length)}건`:''}${S.skipped.length?` · 뺀 해: ${S.skipped.map(y=>y+'년').join(' · ')}(${F.src==='전체'?'상담번호 칸 없음':'유입 칸 또는 상담번호 칸 없음'})`:''}</span></div>`;
 /* ① 몇 월에 들어온 문의가 계약이 됐나(다 찬 문의 해를 쌓아서) */
 const shownAll=iys.filter(y=>full(y)||live(y)),fullYs=shownAll.filter(y=>!live(y)||!complete.length),pal=ctInqPal(fullYs.length),LIVE=CT_INQ_LIVE_Q;
 const colorOf=y=>fullYs.includes(y)?pal[fullYs.indexOf(y)]:LIVE,shown=Y?[Y]:shownAll;
 const series=shown.map(y=>({name:`${y}년 문의${live(y)?' (진행 중)':''}`,live:live(y),color:colorOf(y),values:Array.from({length:12},(_,j)=>ctInqVal(cell(ok,y,j+1).map(x=>x.r),M))}));
 const fmtV=v=>M==='capacity'?d1(v/1000):i(v);
 const scols=Array.from({length:12},(_,k)=>({label:(k+1)+'월',total:monthTot[k]?(M==='capacity'?ctMw(monthTot[k]):i(monthTot[k])+'건'):'',share:monthTot[k]?pct(monthTot[k],allTot):'',rank:top.includes(k+1)?top.indexOf(k+1)+1:0}));
 const cpal=ctInqPalC(cFull.length);
 const cSeries=(Y?S.yc.filter(y=>y===Y):S.yc).map(y=>({name:`${y}년 계약${cLive(y)?' (진행 중)':''}`,live:cLive(y),color:cFull.includes(y)?cpal[cFull.indexOf(y)]:CT_INQ_LIVE_C,values:Array.from({length:12},(_,j)=>ctInqVal(cOf(y,j+1),M))}));
 const ccols=Array.from({length:12},(_,k)=>({label:(k+1)+'월',total:cTot[k]?(M==='capacity'?ctMw(cTot[k]):i(cTot[k])+'건'):'',share:cTot[k]?pct(cTot[k],cAll):'',rank:cTop.includes(k+1)?cTop.indexOf(k+1)+1:0}));
 const same=Math.max(1,...series.concat(cSeries).flatMap(x=>x.values));
 const bars=ctInqBars(scols,series,fmtV,`위 숫자 = ${base.map(y=>y+'년').join(' · ')} 문의 합계 · 비중${M==='capacity'?' · 막대 숫자 MW':''}${!Y&&shown.some(live)&&complete.length?' · 진행 중인 해는 합계에서 뺌':''}`,same);
 const cbars=ctInqBars(ccols,cSeries,fmtV,`위 숫자 = ${cBase.map(y=>y+'년').join(' · ')} 계약 합계 · 비중${M==='capacity'?' · 막대 숫자 MW':''}${!Y&&S.yc.some(cLive)&&cFull.length?' · 진행 중인 해는 합계에서 뺌':''}`,same);
 const sec=(h,sub,body)=>`<div class="ct-inq-sec"><h4>${h}</h4><p>${esc(sub)}</p>${body}</div>`;
 const season=v10Panel(`${yTag}달별로 보기 · 계약한 달 / 문의 들어온 달 · ${who}`,`같은 계약을 두 기준으로 · ${Y?`${Y}년 계약(①) · ${Y}년 문의(②)만 · 위 「해」에서 모든 해를 누르면 해마다 나란히`:'해마다 막대를 나란히'} · 두 그래프 같은 눈금 · 문의 = 파랑 · 계약 = 초록(같은 해 = 같은 진하기) · ${M==='capacity'?'계약 용량':'계약 건수'} · 노란 칸 = 가장 많은 세 달`,
  /* 계약한 달이 위, 문의 들어온 달이 아래(2026-12-17 사용자: "문의를 아래로 계약은 위로 위치 변경해 줘") */
  sec('<span class="ct-ib-kind c">계약</span>① 몇 월에 계약했나 <small>계약한 달 · 계약 원장 보고 월</small>',`가장 많은 세 달 = ${cTop.length?cTop.map(m=>m+'월').join(' · '):'—'} · 상담번호가 없는 계약도 들어갑니다(${i(R.length)}건)`,cbars)
  +sec('<span class="ct-ib-kind q">문의</span>② 몇 월에 들어온 문의가 계약이 됐나 <small>문의 달 · 상담번호 MM-DD</small>',`가장 많은 세 달 = ${top.length?top.map(m=>m+'월').join(' · '):'—'}${Y?(full(Y)?'':' · 다음 해 계약까지 다 찬 해가 아니라 진행 중인 숫자입니다'):(complete.length?'':' · 다음 해 계약 파일이 아직 없어 진행 중인 숫자입니다')}`,bars));
 /* ⑤ 문의 달 성적표(2026-12-16 다시 — 사용자: "이것도 너무 어렵다 · 문의 수 · 미팅 수 · 계약 건수 이렇게 해야지 · 거기에 맞춰 옆에 미팅 비율 · 계약 비율을 적어 놓든지"):
    해마다 한 묶음, 줄 셋 = 문의 수 → 미팅 수 → 계약 건수(모두 건수). 미팅 · 계약 칸에는 건수 옆에 문의 대비 비율. 칸 = 문의가 들어온 달, 연간 = 그 줄의 합(비율은 합끼리 나눈 값).
    상담일지 문의를 따라간 숫자다: 미팅 = 미팅날짜가 적힌 문의, 계약 = 그 상담번호로 맺은 계약(상담일지 번호와 맞은 것 — 외주 G번호 등은 빠진다. 위 달별 그래프 ②(문의 달)에는 들어 있다).
    상담일지가 없는 해(2024)와 외주 · 입찰은 이 표가 없다. 칸 색 = 그 줄 안에서 많을수록 진함. 흐린 칸 = 문의 뒤 석 달이 안 지나 아직 계약 중. */
 const ledOK=F.part==='전체'||F.part==='직영',tys=ledOK?(Y?[Y]:iys).filter(y=>L.recs[y]):[],t0=v10Today(),curK=Number(t0.slice(0,4))*12+Number(t0.slice(5,7))-1,ripeK=(y,m)=>y*12+m-1<=curK-3,MS=Array.from({length:12},(_,k)=>k+1);
 const srcOk=r=>F.src==='전체'||r.src===F.src,srcWord=F.src==='전체'?'':F.src+' ',sumOf=v=>v.reduce((p,q)=>p+q,0);
 /* 칸 고르기(2026-12-17 사용자: "여기 문구는 해당하는 년의 월을 선택하면 맞춰 변환돼서 보여지게"): 표의 칸(해 · 달)이나 연간 칸을 누르면 위 「읽는 법」 문장이 그 달(그 해) 숫자로 바뀐다.
    고른 것 = CT_INQ.cell('해-달', 달 0 = 연간) — 같은 칸을 다시 누르면 풀린다. 고른 달의 세 칸(문의 · 미팅 · 계약)은 테두리로 표시. 고른 것이 없으면 예시(계약이 가장 많았던 문의 달). */
 const heat=(v,mx,tone)=>` style="--heat:${(mx?v/mx*44:0).toFixed(0)}%;--tone:${tone}"`,dash='<td><span class="easy-dim">—</span></td>',cands=[],[pkY,pkM]=String(CT_INQ.cell||'').split('-').map(Number);let pick=null;
 const blockOf=y=>{
  const inq=MS.map(m=>L.recs[y].filter(r=>Number(r.cmo)===m&&srcOk(r))),n=inq.map(l=>l.length),met=inq.map(l=>l.filter(r=>txt(r.date)).length),won=MS.map(m=>cell(ok,y,m).filter(x=>x.q.how==='일지').length);
  if(!n.some(v=>v))return '';
  const N=sumOf(n),MT=sumOf(met),WN=sumOf(won),nmx=Math.max(1,...n),mmx=Math.max(1,...met),wmx=Math.max(1,...won);
  MS.forEach((m,k)=>{if(ripeK(y,m)&&n[k]&&won[k])cands.push({y,m,q:n[k],mt:met[k],w:won[k],full:full(y)?1:0});});
  if(pkY===y&&pkM===0)pick={y,m:0,q:N,mt:MT,w:WN,young:live(y)};else if(pkY===y&&pkM>=1&&pkM<=12&&n[pkM-1])pick={y,m:pkM,q:n[pkM-1],mt:met[pkM-1],w:won[pkM-1],young:!ripeK(y,pkM)};
  const on=k=>pick&&pick.y===y&&pick.m===k;
  const line=(cls,label,vals,mx,tone,withRate,fade)=>`<tr class="${cls}"><th>${label}</th>${vals.map((v,k)=>!n[k]&&!v?dash:`<td class="${fade&&!ripeK(y,k+1)?'young':''}${on(k+1)?' pick':''}" data-ct-inq="cell|${y}-${k+1}" title="${y}년 ${k+1}월 숫자를 위 문장에 보기"${heat(v,mx,tone)}><b>${i(v)}</b>${withRate&&n[k]?`<small>${pct(v,n[k])}</small>`:''}</td>`).join('')}`
   +`<td class="ct-sum${on(0)?' pick':''}" data-ct-inq="cell|${y}-0" title="${y}년 한 해 숫자를 위 문장에 보기"><b>${i(sumOf(vals))}건</b>${withRate?`<small>${pct(sumOf(vals),N)}</small>`:''}</td></tr>`;
  return `<tbody><tr class="ct-sc-year"><th colspan="14">${y}년에 들어온 ${srcWord}문의${live(y)?'<small>진행 중 — 흐린 칸은 아직 계약 중인 최근 석 달</small>':''}</th></tr>`
   +line('r-inq','문의 수',n,nmx,'#2364d2',false,false)+line('r-met','미팅 수',met,mmx,'#e0622b',true,false)+line('r-won','계약 건수',won,wmx,'#1f9d63',true,true)+'</tbody>';};
 const blocks=tys.map(blockOf).join(''),ex=cands.sort((p,q)=>q.full-p.full||q.w-p.w)[0]||null;
 const grid=!blocks?'':v10Panel(`${yTag}문의 달 성적표 · 문의 → 미팅 → 계약 · ${who}`,`칸 = 문의가 들어온 달 · 그 달 문의 가운데 미팅한 건수와 계약된 건수 · 옆의 작은 숫자 = 문의 대비 비율 · 칸 색 = 그 줄에서 많을수록 진함 · 외주 G번호처럼 상담일지에 없는 번호의 계약은 빠집니다`,
  (()=>{const x=pick||ex,when=x?(x.m?`${x.y}년 ${x.m}월`:`${x.y}년 한 해`):'';
   return `<p class="ct-sc-how${pick?' picked':''}"><b>${pick?(pick.m?'고른 달':'고른 해'):'읽는 법'}</b>${x?` — ${pick?'':'예) '}<b>${when}</b>에 들어온 ${srcWord}문의 <b>${i(x.q)}건</b> → 미팅 <b>${i(x.mt)}건</b>(${pct(x.mt,x.q)}) → 계약 <b>${i(x.w)}건</b>(${pct(x.w,x.q)})`:''}${pick&&pick.young?`<small>${pick.m?'최근 석 달 문의라 계약은 더 나올 수 있습니다':'진행 중인 해라 계약은 더 나올 수 있습니다'}</small>`:''}<small>${pick?'같은 칸을 다시 누르면 풀립니다':'표에서 달을 누르면 그 달 숫자로 바뀝니다'}</small></p>`;})()
  +`<div class="ct-matrix ct-grid ct-inq-grid ct-sc"><div class="tblwrap"><table><thead><tr><th>문의가 들어온 달 →</th>${MS.map(m=>`<th>${m}월</th>`).join('')}<th class="ct-sum">연간</th></tr></thead>${blocks}</table></div></div>`);
 /* ③ 문의 → 계약 걸린 기간 */
 const bucket=v=>CT_INQ_LEAD.findIndex(([,a,b])=>v>=a&&v<=b);
 const lyAll=S.yc.filter(y=>ok.some(x=>x.r.reportYear===y&&x.q.lead!==null)),lfull=lyAll.filter(y=>!live(y)),lpal=ctInqPalC(lfull.length),lyears=Y?lyAll.filter(y=>y===Y):lyAll;
 /* 이 칸 안에서 해 고르기(2026-12-17 사용자: "여기서도 각 년도만 클릭하면 그것만 보이게끔"): 그래프 위 해 이름(범례)을 누르면 그 해 계약만 — 막대 · 위 숫자 · 오른쪽 두 표가 모두 그 해로.
    「모든 해」나 같은 해를 다시 누르면 풀린다. 고른 것 = CT_INQ.lead(맨 위 「해」 단추로 한 해만 볼 때는 쓰지 않는다). */
 const lpick=lyears.length>1&&lyears.includes(Number(CT_INQ.lead))?Number(CT_INQ.lead):0,lshow=lpick?[lpick]:lyears;
 const lseriesAll=lyears.map(y=>({id:y,name:`${y}년 계약${live(y)?' (진행 중)':''}`,live:live(y),color:lfull.includes(y)?lpal[lfull.indexOf(y)]:CT_INQ_LIVE_C,values:CT_INQ_LEAD.map((_,b)=>ok.filter(x=>x.r.reportYear===y&&x.q.lead!==null&&bucket(x.q.lead)===b).length)})),lseries=lseriesAll.filter(s=>lshow.includes(s.id));
 const ltot=CT_INQ_LEAD.map((_,b)=>lseries.reduce((a,s)=>a+s.values[b],0)),lall=ltot.reduce((a,b)=>a+b,0);
 const lbars=ctInqBars(CT_INQ_LEAD.map((x,b)=>({label:x[0],total:ltot[b]?i(ltot[b])+'건':'',share:ltot[b]?pct(ltot[b],lall):''})),lseries,v=>i(v),Y||lpick?`위 숫자 = ${Y||lpick}년 계약 · 비중`:'위 숫자 = 모든 계약 해 합계 · 비중',0,lyears.length>1?{key:'lead',cur:lpick,all:lseriesAll,allLabel:'모든 해'}:null);
 const lrows=lshow.map(y=>{const v=ok.filter(x=>x.r.reportYear===y&&x.q.lead!==null).map(x=>x.q.lead),n=v.length,m=ctInqMedian(v),a=n?v.reduce((s,x)=>s+x,0)/n:0,in1=v.filter(x=>x<=30).length,in3=v.filter(x=>x<=91).length,lg=ok.filter(x=>x.r.reportYear===y&&x.q.how==='일지').length;
  return [`${y}년${live(y)?' (진행 중)':''}`,`${i(n)}건`,m===null?'—':`${i(Math.round(m))}일`,n?`${i(Math.round(a))}일`:'—',`${i(in1)}건 · ${pct(in1,n)}`,`${i(in3)}건 · ${pct(in3,n)}`,`${i(lg)}건`];});
 const ltable=v10Table(['계약 해','문의 날짜 확인','중간값','평균','한 달 안','석 달 안','상담일지와 맞춘 번호'],lrows);
 /* 계약 크기별 걸린 기간: 큰 계약일수록 오래 걸리나(계약 용량 기준 · 고른 해의 계약) */
 const lok=ok.filter(x=>x.q.lead!==null&&(!Y||Number(x.r.reportYear)===Y)&&(!lpick||Number(x.r.reportYear)===lpick)),bands=['100kW 미만','100~300kW','300kW~1MW','1MW 이상'];
 const brows=bands.map(bn=>{const v=lok.filter(x=>ctInqCapBand(Number(x.r.capacity)||0)===bn).map(x=>x.q.lead),n=v.length,m=ctInqMedian(v);return n?[bn,`${i(n)}건`,`${i(Math.round(m))}일`,`${i(Math.round(v.reduce((a2,x)=>a2+x,0)/n))}일`,pct(v.filter(x=>x<=30).length,n),pct(v.filter(x=>x<=91).length,n)]:null;}).filter(Boolean);
 const btable=brows.length>1?`<h4 class="ct-inq-sub">계약 크기별 걸린 기간 <small>계약 용량 기준${lpick?` · ${lpick}년 계약`:''}</small></h4>`+v10Table(['계약 용량','건수','중간값','평균','한 달 안','석 달 안'],brows):'';
 const leadPanel=v10Panel(`${yTag}문의 → 계약 걸린 기간 · ${who}${lpick?` · ${lpick}년 계약만`:''}`,`계약일 − 문의 날짜(상담번호) · 계약 해마다 막대를 나란히${lyears.length>1?' · 그래프 위 해 이름을 누르면 그 해만 보입니다':''} · 상담일지에 없는 번호는 계약일보다 앞선 가장 가까운 날로 해를 정합니다(그래서 1년 넘게는 상담일지 · 번호에 해가 있는 것만)`,`<div class="ct-inq-lead"><div class="ct-inq-chart">${lbars}</div><div>${ltable}${btable}</div></div>`);
 /* ④ 상담번호 종류 · 확인 필요 */
 const kinds=[...new Set(ok.map(x=>x.q.kind))],kindLine=kinds.map(k=>`${k} ${i(ok.filter(x=>x.q.kind===k).length)}건`).join(' · ');
 const check=bad.length||none.length?ctFold('inq-check',`상담번호 확인 · 종류 ${kindLine||'—'} · 없음 ${i(none.length)}건${bad.length?` · 날짜로 읽을 수 없는 번호 ${i(bad.length)}건`:''}`,
  bad.length?v10Table(['계약 해','시트','행','상담번호'],bad.map(x=>{const p=String(x.r.id).split(':');return [x.r.reportYear+'년',esc(x.r.sheet||p[1]||''),esc(p[2]||''),esc(x.q.raw)];})):`<p class="v10-note">날짜로 읽을 수 없는 번호는 없습니다. 상담번호가 비어 있는 계약 ${i(none.length)}건은 분석에서 뺐습니다.</p>`):'';
 return easyLead(title,lead,'계약 원장 상담번호 기준 · 취소 제외')+ctInqChips(iys,Y,colorOf,live)+strip+season+ctInqPeak(F,Y,M,L,yTag)+ctInqFunnel(S,F,Y,yTag,who)+ctInqMix(S,F,Y,yTag,who)+grid+leadPanel+ctInqForecast(S,F,Y,who)+check;
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-ct-inq]');if(!b)return;const [k,v]=b.getAttribute('data-ct-inq').split('|');CT_INQ[k]=(k==='cell'||k==='mix'||k==='lead')&&CT_INQ[k]===v?'':v;cwRenderKeep();});
if(!SECTIONS.some(s=>s.k==='contractInq'))SECTIONS.push({k:'contractInq',t:'계약 · 유입 · 상담 분석',g:'실적',basis:'cohort'});
VIEWS.contractInq=ctInqView;
