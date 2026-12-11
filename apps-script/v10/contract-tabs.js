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
   · 팀별 실적 맨 아래쪽에 팀마다 「사업별 흐름」 그래프(파트별 × 사업별).
   기준은 지금과 같다: 계약 원장의 보고 월(주차는 금~목 보고 주차) · 취소 제외. 계약 조건(조건 바)은 계약 현황 화면의 요약 · 목록에만 걸린다 — 여기 그래프들은 항상 부서 전체다.
   2025년 앞의 해는 대시보드에서 해로 고를 수 없어(상담일지 자료가 없다) 그래프의 그 칸은 눌러도 넘어가지 않는다 — 마우스를 올리면 숫자는 보인다. */
const CT={metric:'capacity',pick:{all:[],team:[],biz:[]},grid:{all:'전체',team:'전체',biz:'전체'}};
/* 사업(시트) 차례와 색. 「입찰(구분 없음)」 = 2023 · 2024년 입찰 시트(사업 구분이 없던 해).
   「건물지원사업」 = 계약 파일의 기타(Z) 시트(2026-12-11 사용자: "기타는 사실상 건물지원사업이기 때문에 건물지원사업으로 바꿔줘" — 가져올 때 이름을 바꿔 담는다. import-contracts.py BUSINESS_RENAME).
   맨 끝의 「기타」는 이 목록에 없는 시트 이름이 새로 생겼을 때만 쓰는 자리다. */
const CT_BIZ=[['발전사업','#2364d2'],['자가소비','#139b78'],['PPA 사업','#8b5ac4'],['리스사업','#cf5185'],['임대사업','#d38a00'],['환경부사업','#2a9d3c'],['건물지원사업','#0a9bb8'],['프로젝트','#5c6b7a'],['협력사 EPC','#e36535'],['협력사 하도','#9aa5b1'],['입찰(구분 없음)','#b08968'],['기타','#7b8794']];
const CT_TEAM=[['직영',0],['외주',1],['입찰',2]];
const ctBizName=r=>{const b=txt(r.business);return CT_BIZ.some(x=>x[0]===b)?b:'기타';};
const ctTeamName=r=>CT_TEAM.some(x=>x[0]===r.category)?r.category:'구분 없음';
const CT_KINDS={
 all:{sect:'contract',noun:'전체',title:'전체 수주',of:()=>'전체',sub:null},
 team:{sect:'contractTeam',noun:'팀',title:'팀별 계약 실적',lead:'직영 · 외주 · 입찰 파트로 나눈 계약입니다(계약 원장의 유입유형 · 2023~2024년은 시트 기준). 2022년은 팀을 나눈 자료가 없어 전체만 있습니다. 그래프는 계약 파일이 있는 모든 해를 이어서 그립니다.',of:ctTeamName,sub:ctBizName},
 biz:{sect:'contractBiz',noun:'사업',title:'사업형태별 계약 실적',lead:'계약 파일의 시트로 나뉜 사업별 계약입니다(발전사업 · 자가소비 · PPA · 리스 · 임대 · 환경부 · 건물지원사업 …). 건물지원사업은 계약 파일의 기타(Z) 시트입니다. 그 해 파일에 시트가 없는 사업은 비워 둡니다. 그래프는 계약 파일이 있는 모든 해를 이어서 그립니다.',of:ctBizName,sub:null}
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
 return !Array.isArray(src.businesses)||src.businesses.includes(name)||ctYearRows(year).some(r=>ctBizName(r)===name);
}
/* 화면에 올릴 분류: 팀 = 직영 · 외주 · 입찰(+ 구분 없음 행이 있으면 표 · 카드에만), 사업 = 어느 해에든 계약이 한 건이라도 있는 시트만(차례는 CT_BIZ). */
function ctGroups(kind,opts={}){
 const all=ctAllRows().filter(opts.filter||(()=>true));
 if(kind==='all')return [];
 if(kind==='team'){const list=CT_TEAM.map(([name,ix])=>[name,V10.colors[ix]]);if(opts.loose&&all.some(r=>ctTeamName(r)==='구분 없음'))list.push(['구분 없음','#9aa5b1']);return list;}
 return CT_BIZ.filter(([name])=>all.some(r=>ctBizName(r)===name));
}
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
   (2026-12-11 사용자: "직영 · 사업별 년도 흐름에서 모든 사업분류를 다 표시해 주고 선택할 수 있게 · 없으면 지금처럼 없게 · 외주 입찰도 마찬가지") */
function ctFlow(kind,C,title,sub,opts={}){
 const K=CT_KINDS[kind],M=CT_METRICS[CT.metric]||CT_METRICS.capacity,pass=opts.filter||(()=>true),groups=ctGroups(kind,{filter:opts.filter}),N=C.cols.length,totalName=opts.total||'전체',pickKey=opts.pickKey||kind;
 /* 한 팀의 사업별 흐름에서: 그 해 그 팀의 계약이 「입찰(구분 없음)」(사업을 나누지 않던 해)으로만 적혀 있으면 다른 사업은 0 이 아니라 '모름'이다 → 비워 둔다. */
 const loose='입찰(구분 없음)',blind=new Map(),unknown=y=>{if(!opts.filter||kind!=='biz')return false;if(!blind.has(y))blind.set(y,ctYearRows(y).some(r=>pass(r)&&ctBizName(r)===loose));return blind.get(y);};
 const val=(c,name)=>{if(!c.rows)return null;if(name!==totalName&&!ctAvail(kind,name,c.year))return null;if(opts.need&&!opts.need(c.year))return null;if(name!==totalName&&name!==loose&&unknown(c.year))return null;return M.of(c.rows.filter(r=>pass(r)&&(name===totalName||K.of(r)===name)));};
 const series=[{name:totalName,color:'var(--ink2)',values:C.cols.map(c=>val(c,totalName))},...groups.map(([name,color])=>({name,color,values:C.cols.map(c=>val(c,name))}))];
 const picked=opts.plain?[]:(CT.pick[pickKey]||[]).filter(n=>series.some(s=>s.name===n)),shown=picked.length?series.filter(s=>picked.includes(s.name)):series;
 const metric=`<div class="seg ct-metric" role="group" aria-label="그래프에 그릴 값">${Object.entries(CT_METRICS).map(([key,m])=>`<button type="button" data-ct-metric="${key}" class="${M===m?'on':''}">${m.label}</button>`).join('')}</div>`;
 /* 칩: 합계 + 분류. opts.every 가 있으면 이 그래프에 선이 없는 분류도 칩으로는 보여 준다(흐리게 · 누를 수 없음) — 선 · 말풍선에는 지금처럼 넣지 않는다. */
 const chipList=[series[0],...(opts.every||groups).map(([name,color])=>series.find(s=>s.name===name)||{name,color,none:true})];
 const chips=chipList.length>1?`<div class="biz-chips cw-own-chips" role="group" aria-label="그래프에 표시할 ${esc(K.noun)}"><button type="button" class="${picked.length?'':'on'}" data-ct-pick="${esc(pickKey)}|*" style="--chip:var(--s1)">모두 보기</button>${chipList.map(s=>s.none
  ?`<button type="button" class="ct-chip-none" disabled title="${esc(opts.noneTitle||'계약 없음')}" style="--chip:${s.color}">${esc(s.name)}</button>`
  :`<button type="button" class="${picked.includes(s.name)?'on':''}" data-ct-pick="${esc(pickKey)}|${esc(s.name)}" style="--chip:${s.color}">${esc(s.name)}</button>`).join('')}</div>`:'';
 const head=opts.plain?'':`<div class="ct-flow-head">${metric}${chips}</div>`;
 /* 말풍선 · 고른 칸 줄의 덧붙임: 분류를 골랐으면 고른 분류만의 건수 · 용량 · 금액, 아니면 전체. */
 const only=picked.length&&!picked.includes(totalName)?picked:null;
 const detail=k=>{const all=C.cols[k].rows;if(!all)return null;const rs=all.filter(r=>pass(r)&&(!only||only.includes(K.of(r))));return [`${only?only.join(' + ')+' ':''}건수 · 용량 · 금액`,`${i(rs.length)}건 · ${ctMw(v10Sum(rs,'capacity'))} · ${contractMoney(v10Sum(rs,'amount'))}${rs.length?` · 건당 ${i(Math.round(v10Sum(rs,'capacity')/rs.length))}kW`:''}`];};
 return cwWideLine(title,sub,C.cols,shown,{unit:M.unit,height:opts.height||340,spread:true,head,detail,attr:C.attr,selected:C.selected,now:C.now,nowLabel:C.nowLabel,stripLast:true,
  step:C.unit==='week'?CW_WIDE_STEP:Math.max(CW_WIDE_STEP,Math.min(N<=3?660:330,Math.round(1300/Math.max(N,1)))),
  hint:`◀ ▶ 로 넘겨 봅니다 · 칸에 마우스를 올리면 그 ${C.noun} 숫자가 보입니다${C.unit==='week'?' · 누르면 그 주로 바뀝니다':' · 2025년부터의 칸은 누르면 그 기간으로 바뀝니다'}`});
}
/* 고른 해의 기간 × 분류 표(년도별이면 모든 해 × 분류): 칸마다 용량(크게) · 건수 · 그 기간 안의 용량 비중. 맨 아래 남색 줄 = 전체.
   팀 표는 팀 아래에 사업 줄을 단다(파트별 × 사업별을 숫자로). 자료가 없는 해 · 아직 오지 않은 기간은 점(·). 그 기간 칸 어디를 눌러도 그 기간으로 바뀐다.
   주차별은 고른 주까지 최근 12주. */
function ctMatrix(kind,C,title,sub){
 const K=CT_KINDS[kind],sel=C.selected||[],byYear=C.unit==='year',year=Number(DB.year);
 const cols=C.unit==='week'?C.cols.slice(Math.max(0,(Number(sel[0])||C.cols.length)-12),Number(sel[0])||C.cols.length):byYear?C.cols:C.cols.filter(c=>c.year===year);
 const known=cols.flatMap(c=>c.rows||[]),groups=ctGroups(kind,{loose:true}).filter(([name])=>byYear||known.some(r=>K.of(r)===name)||kind==='team'),dim='<span class="easy-dim">—</span>',wait='<span class="easy-dim ct-wait">·</span>';
 const at=c=>c.dead?'':` ${C.attr}="${esc(c.key)}"`,cls=(c,extra)=>`class="${['cw-wide-hit',extra,sel.includes(c.key)?'on':'',c.key===C.now?'now':''].filter(Boolean).join(' ')}"`;
 const cell=(c,name,pick,share)=>{const rs=c.rows&&(name==='전체'||ctAvail(kind,name,c.year))?pick(c.rows):null;if(!rs||!rs.length)return `<td ${cls(c)}${at(c)}>${rs?dim:wait}</td>`;const cap=v10Sum(rs,'capacity');
  return `<td ${cls(c)}${at(c)}><b>${ctMw(cap)}</b><small>${i(rs.length)}건${share?` · ${v10Rate(cap,v10Sum(c.rows,'capacity'))}`:''}</small></td>`;};
 const sumCell=(rs,share)=>{if(!rs.length)return `<td class="ct-sum">${dim}</td>`;const cap=v10Sum(rs,'capacity');return `<td class="ct-sum"><b>${ctMw(cap)}</b><small>${i(rs.length)}건${share?` · ${v10Rate(cap,v10Sum(known,'capacity'))}`:''}</small></td>`;};
 /* 년도별: 합계 칸 대신 「전년 대비」(마지막 두 해의 용량 증감). */
 const yoy=(name,pick)=>{if(cols.length<2)return `<td class="ct-sum">${dim}</td>`;const A=cols[cols.length-2],B=cols[cols.length-1],okA=name==='전체'||ctAvail(kind,name,A.year),okB=name==='전체'||ctAvail(kind,name,B.year);
  const a=okA?v10Sum(pick(A.rows||[]),'capacity'):0,b=okB?v10Sum(pick(B.rows||[]),'capacity'):0;
  if(!a)return `<td class="ct-sum">${b?'<b class="ct-up">새로</b>':dim}</td>`;return `<td class="ct-sum"><b>${ctChange(a,b)}</b><small>${ctMw(a)} → ${ctMw(b)}</small></td>`;};
 const line=(label,name,pick,css,share)=>`<tr class="${css}"><th>${label}</th>${cols.map(c=>cell(c,name,pick,share)).join('')}${byYear?yoy(name,pick):sumCell(pick(known),share)}</tr>`;
 const body=groups.map(([name,color])=>{
  const mine=rows=>rows.filter(r=>K.of(r)===name),subs=K.sub?[...new Set(mine(known).map(K.sub))].sort((a,b)=>v10Sum(mine(known).filter(r=>K.sub(r)===b),'capacity')-v10Sum(mine(known).filter(r=>K.sub(r)===a),'capacity')):[];
  return line(`<i class="easy-key" style="background:${color}"></i>${esc(name)}`,name,mine,'ct-g',true)+(subs.length>1?subs.map(s=>line(`<span class="ct-sub-name">${esc(s)}</span>`,name,rows=>mine(rows).filter(r=>K.sub(r)===s),'ct-sub',false)).join(''):'');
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
function ctTrend(kind){
 const K=CT_KINDS[kind],years=ctYears(),nowY=Number(v10Today().slice(0,4)),groups=ctGroups(kind);
 if(years.length<2||!groups.length)return '';
 const rows=[['전체','var(--ink2)'],...groups].map(([name,color])=>{const vals=years.map(y=>{if(!ctAvail(kind,name,y))return null;const rs=name==='전체'?ctYearRows(y):ctYearRows(y).filter(r=>K.of(r)===name);return {cap:v10Sum(rs,'capacity'),n:rs.length};});
  return {name,color,vals,max:Math.max(1,...vals.map(v=>v?v.cap:0)),trend:ctTrendOf(vals,years)};});
 const avgOf=v=>v&&v.n?v.cap/v.n:null,kw=n=>i(Math.round(n))+'kW';
 const icon={up:'▲',new:'★',mixed:'◆',flat:'―',down:'▼',stop:'○',ended:'·',none:'·'};
 const tag=(list,label)=>list.length?`<span class="ct-trend-sum"><b>${label}</b>${list.map(r=>`<i style="--chip:${r.color}">${esc(r.name)}${r.trend.note&&r.trend.key==='new'?` <small>${esc(r.trend.note)}</small>`:''}</i>`).join('')}</span>`:'';
 const byKey=key=>rows.filter(r=>r.name!=='전체'&&r.trend.key===key);
 const summary=`<div class="ct-trend-summary">${tag(byKey('new'),'★ 새로 올라옴')}${tag(byKey('up'),'▲ 우상향')}${tag(byKey('mixed'),'◆ 늘었다가 올해 줄음')}${tag([...byKey('down'),...byKey('stop')],'▼ 줄었거나 올해 없음')}</div>`;
 const body=rows.map(r=>{const lastK=r.vals.length-1,a=r.vals[lastK-1],b=r.vals[lastK],firstK=r.vals.findIndex(v=>v&&v.cap>0),f=firstK>=0?r.vals[firstK]:null;
  return `<tr class="${r.name==='전체'?'ct-trend-all':''}"><th><i class="easy-key" style="background:${r.color}"></i>${esc(r.name)}</th>${r.vals.map((v,k)=>!v?'<td class="ct-tr-cell none"><span class="easy-dim ct-wait">·</span></td>':`<td class="ct-tr-cell"><div class="ct-tr-bar"><span style="height:${Math.max(v.cap?4:0,v.cap/r.max*100).toFixed(0)}%;background:${r.color}"></span></div><b>${v.cap?ctMw(v.cap):'—'}</b><small>${v.n?`${i(v.n)}건 · 건당 ${kw(v.cap/v.n)}`:''}</small></td>`).join('')}`
   +`<td class="ct-tr-label"><span class="ct-badge ${r.trend.key}">${icon[r.trend.key]} ${esc(r.trend.text)}</span>${r.trend.note?`<small>${esc(r.trend.note)}</small>`:''}</td>`
   +`<td class="ct-tr-chg">${a&&b&&a.cap&&b.cap?`<b>${ctChange(a.cap,b.cap)}</b><small>용량 · 전년 대비</small>`:'<span class="easy-dim">—</span>'}${f&&b&&b.cap&&firstK<lastK-1&&f.cap?`<small>${years[firstK]}년의 ${b.cap/f.cap>=10?i(Math.round(b.cap/f.cap)):d1(b.cap/f.cap)}배</small>`:''}</td>`
   /* 건당 평균 용량: 처음 계약한 해 → 올해(둘 다 계약이 있을 때), 그리고 전년 대비 */
   +`<td class="ct-tr-chg">${avgOf(b)!==null?`<b>${kw(avgOf(b))}</b>`:'<span class="easy-dim">—</span>'}${avgOf(a)!==null&&avgOf(b)!==null?`<small>전년 ${kw(avgOf(a))} → ${ctChange(avgOf(a),avgOf(b))}</small>`:''}${f&&avgOf(f)!==null&&avgOf(b)!==null&&firstK<lastK-1?`<small>${years[firstK]}년 ${kw(avgOf(f))}</small>`:''}</td></tr>`;}).join('');
 return v10Panel(`${K.noun}별 추세 한눈에`,`해마다의 계약 용량 · 건수 · 건당 평균 용량(막대 높이는 그 줄 안에서의 크기) · 맨 오른쪽 = 올해의 건당 평균 용량과 그 변화 · 점(·) = 그 해에 자료(시트 · 팀 구분)가 없음 · ${nowY}년은 진행 중인 숫자입니다`,
  summary+`<div class="ct-matrix ct-trend"><div class="tblwrap"><table><thead><tr><th>${esc(K.noun)}</th>${years.map(y=>`<th>${y}년${y===nowY?'<small>진행 중</small>':''}</th>`).join('')}<th class="ct-sum">추세</th><th class="ct-sum">용량 증감</th><th class="ct-sum">건당 평균 용량</th></tr></thead><tbody>${body}</tbody></table></div></div>`);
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
 const C=ctCols(unit),P=ctPeriod(unit,C),a={rows:P.cur},week=unit==='week',axis=week?null:easyTrendAxis(),word=ctUnitWord(unit);
 const flowSub=week?`${year}년 · 전체와 ${K.noun}별을 한 그래프에 · 위 단추로 용량 · 건수 · 공사금액 · 건당 평균을 바꿉니다 · 금~목 보고 주차 기준 · 취소 제외`
  :`${ctSpan()}을 한 줄로 이어서 · 전체와 ${K.noun}별을 한 그래프에 · 위 단추로 용량 · 건수 · 공사금액 · 건당 평균을 바꿉니다 · 자료가 없는 해는 선을 비워 둡니다 · 계약 원장 보고 월 기준`;
 const tableTitle=unit==='year'?`년도 × ${K.noun}`:week?`주차 × ${K.noun}`:`${year}년 ${word} × ${K.noun}`;
 const tableSub=`칸마다 계약 용량 · 건수 · 그 기간 안의 용량 비중${kind==='team'?' · 팀 아래 줄은 그 팀의 사업별':''} · 칸을 누르면 그 ${C.noun}로 바뀝니다${week?' · 고른 주까지 최근 12주':''}${unit==='year'?' · 점(·) = 그 해에 자료가 없음 · 올해는 진행 중인 숫자입니다':''}`;
 const goals=kind==='team'&&!week?contractTeamGoals():'';
 const top=goals||v10Panel(`${P.label} ${K.noun}별 요약`,`계약 용량 · 건수 · 전체 대비 비중${P.prev?` · ${P.prevLabel}과 견줌${P.live?'(이번 달은 진행 중이라 전년보다 적게 보일 수 있습니다)':''}`:''}`,ctCards(kind,P.cur,P.prev,P.prevLabel));
 const byBiz=v10Panel('사업형태별 계약',`${P.label} · 사업별 상세 시트 기준`,v10Table(['사업형태','건수','용량','공사금액'],contractGroup(a.rows,'business')));
 const moved=kind==='team'
  ?(week?'':contractSourceSplit(axis))+v10Panel('미팅 담당자별 계약',`${P.label} · 원본 N열 담당자(미팅) · 용량 큰 순`,v10Table(['담당자','용량','건수','공사금액'],contractGroup(a.rows,'owner',{by:'capacity'})))
  :(week?'':contractSheetTable(a.rows))+byBiz;
 /* 파트별 × 사업별: 팀마다 그 팀의 사업별 흐름을 한 장씩(같은 가로축 · 같이 넘어간다). 그 팀에 계약이 있는 사업만 선으로 그린다.
    칩은 모든 사업을 다 보여 주고(계약이 없는 사업은 흐리게), 팀마다 따로 고른다. */
 const everyBiz=ctGroups('biz');
 const perTeam=kind==='team'&&!week?CT_TEAM.map(([team,ix])=>ctFlow('biz',C,`${team} · 사업별 ${word} 흐름`,`${team} 파트가 계약한 것을 사업(시트)별로 · ${ctSpan()} 연속 · 칩으로 사업을 골라 봅니다 · 흐린 칩 = ${team} 파트 계약이 없는 사업 · 2022년은 팀 구분이 없어 비어 있습니다`,
  {filter:r=>ctTeamName(r)===team,total:`${team} 전체`,pickKey:`biz@${team}`,every:everyBiz,noneTitle:`${team} 파트 계약 없음`,height:260,need:y=>ctAvail('team',team,y)})).join(''):'';
 return easyLead(`${P.label} ${K.title}`,K.lead,week?'금~목 · 보고 주차':contractBasisLabel())
  +top
  +(week?'':ctTrend(kind))
  +ctFlow(kind,C,`${K.noun}별 ${word} 흐름`,flowSub)
  +(unit==='month'||unit==='quarter'?ctGrid(kind,unit):'')
  +ctMatrix(kind,C,tableTitle,tableSub)
  +perTeam
  +moved;
}
/* 계약 현황의 「과거부터 지금까지」 묶음(2026-12-11 사용자: "탭 하나는 과거에서 지금까지 계약 용량과 흐름, 새롭게 계약되고 있는 사업형태가 뜨고 있는지 — 이런 것들이 필요하다"):
   전체 수주 흐름(계약 파일이 있는 모든 해를 이어서 — 년도 · 분기 · 월) → 월 · 분기 단위면 연도 × 월(분기) 표 → 사업별 추세 한눈에(우상향 · 새로 올라옴 딱지).
   사업별 · 팀별로 더 자세한 것은 아래 두 탭에 있다. */
function ctStatusFlow(){
 const unit=cwUnit('contract');if(unit==='week'||ctYears().length<2)return '';
 const C=ctCols(unit),word=ctUnitWord(unit);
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
/* 칩 · 단추 · 칸 누르기: 보던 자리를 그대로 두고 다시 그린다. */
document.addEventListener('click',e=>{
 const m=e.target.closest?.('[data-ct-metric]');if(m){CT.metric=m.getAttribute('data-ct-metric');cwRenderKeep();return;}
 const g=e.target.closest?.('[data-ct-grid]');if(g){const [kind,name]=g.getAttribute('data-ct-grid').split('|');CT.grid[kind]=name;cwRenderKeep();return;}
 const b=e.target.closest?.('[data-ct-pick]');
 if(b){const [kind,name]=b.getAttribute('data-ct-pick').split('|'),list=(CT.pick[kind]||[]).slice();CT.pick[kind]=name==='*'?[]:list.includes(name)?list.filter(n=>n!==name):[...list,name];cwRenderKeep();return;}
 /* 연속 그래프 · 표의 칸: '2026' · '2026-Q4' · '2026-12' → 그 해 · 분기 · 달로. 대시보드에서 고를 수 없는 해(2025년 앞)는 넘어가지 않는다. */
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
