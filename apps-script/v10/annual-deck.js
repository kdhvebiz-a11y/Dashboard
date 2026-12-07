/* 연간 실적발표 (06 실적발표 > 연간 발표) + 연간 목표. 2026-12-07
   · 화면: 맨 위 [월간 발표 | 연간 발표] 버튼. 연간은 위쪽 조회 기간과 관계없이 그 해 1월 ~ (올해면 이번 달, 지난 해면 12월)을 집계한다.
   · 저장: 실적발표 코멘트 저장소를 같이 쓴다 — (연도, 0) = 그 해 연간 발표 코멘트, (연도, 13) = 그 해 연간 목표.
   · 연간 목표는 연간 발표 7번 장에서 "다음 해" 것을 적는다. 그 해 화면에서는 사업주 미팅 · 문의 목표로 쓰이고,
     계약은 그 해 RPS 엑셀(정리base)에 월별 목표가 없을 때만 12로 나눠 쓴다. 저장된 값이 없으면 지금까지의 기본값 그대로.
   · 이 파일에는 주석을 이 모양으로만 쓴다(빗금 두 개를 쓰지 않는다). */
const EASY_SLOT_ANNUAL=0,EASY_SLOT_GOAL=13;
const easyAnnualState={mode:'month'};
const easyPresentationIsAnnual=()=>easyAnnualState.mode==='year';
function easyPresentationModeBar(){
 const annual=easyPresentationIsAnnual();
 return `<div class="perf-mode v10-no-print"><div class="easy-goalmode"><button type="button" class="${annual?'':'on'}" data-perf-mode="month">월간 발표</button><button type="button" class="${annual?'on':''}" data-perf-mode="year">연간 발표</button></div><span>${annual?`${esc(DB.year)}년 전체를 집계합니다. 위쪽 조회 기간(월 선택)과는 관계없습니다.`:'위쪽에서 고른 월의 발표 자료입니다. 한 해 전체는 「연간 발표」를 누르세요.'}</span></div>`;
}

/* ───── 연간 목표: 저장된 값 읽기 ───── */
const easyGoalYear=()=>Number(typeof DB!=='undefined'&&DB?DB.year:NaN);
const easyGoalNumber=v=>{if(v===null||v===undefined||v==='')return null;const n=Number(v);return Number.isFinite(n)&&n>0?n:null;};
function easyYearGoalParse(text){
 try{
  const p=JSON.parse(txt(text));
  if(p&&typeof p==='object'&&p.version===1){const c=p.contract||{};return {direct:easyGoalNumber(c.direct),outsource:easyGoalNumber(c.outsource),bid:easyGoalNumber(c.bid),meetingWeekly:easyGoalNumber(p.meetingWeekly),inquiryWeekly:easyGoalNumber(p.inquiryWeekly),powerMonthly:easyGoalNumber(p.powerMonthly),note:txt(p.note)};}
 }catch(error){}
 return null;
}
/* 계약 용량은 MW, 미팅 · 문의는 건. 아무것도 없으면 빈 글자(= 저장 비우기). */
function easyYearGoalText(goal){
 const g={direct:easyGoalNumber(goal.direct),outsource:easyGoalNumber(goal.outsource),bid:easyGoalNumber(goal.bid),meetingWeekly:easyGoalNumber(goal.meetingWeekly),inquiryWeekly:easyGoalNumber(goal.inquiryWeekly),powerMonthly:easyGoalNumber(goal.powerMonthly),note:txt(goal.note).slice(0,600)};
 if(!g.note&&[g.direct,g.outsource,g.bid,g.meetingWeekly,g.inquiryWeekly,g.powerMonthly].every(v=>v===null))return '';
 return JSON.stringify({version:1,contract:{direct:g.direct,outsource:g.outsource,bid:g.bid},meetingWeekly:g.meetingWeekly,inquiryWeekly:g.inquiryWeekly,powerMonthly:g.powerMonthly,note:g.note});
}
/* 그 해에 저장된 목표(없으면 null). 처음 부를 때 서버에서 불러오고, 값이 있으면 화면을 한 번 다시 그린다(easyEnsurePresentationComment). */
function easyYearGoalSaved(year){
 const y=Number(year);
 if(!(y>=2018&&y<=2100))return null;
 easyEnsurePresentationComment(y,EASY_SLOT_GOAL);
 return easyYearGoalParse(easyPresentationComments.records[easyPresentationCommentKey(y,EASY_SLOT_GOAL)]?.text);
}
function easyMeetingWeeklyGoal(year){return easyYearGoalSaved(year??easyGoalYear())?.meetingWeekly||17;}
function easyMeetingMonthlyGoal(year){const w=easyYearGoalSaved(year??easyGoalYear())?.meetingWeekly;return w?Math.round(w*52/12):72;}
function easyInquiryTargets(year){const w=easyYearGoalSaved(year??easyGoalYear())?.inquiryWeekly;return w?{daily:Math.round(w/7),weekly:w,monthly:Math.floor(w*52/12)}:EASY_INQUIRY_TARGETS;}
function easyPowerInquiryMonthlyGoal(year){return easyYearGoalSaved(year??easyGoalYear())?.powerMonthly||GOAL.inqPwr;}
/* 저장된 연간 계약 목표(kW). category = 전체 · 직영 · 외주 · 입찰. 없으면 null. */
function easyYearContractGoal(year,category){
 const g=easyYearGoalSaved(year);if(!g)return null;
 const mw=category==='전체'?(g.direct||0)+(g.outsource||0)+(g.bid||0):({직영:g.direct,외주:g.outsource,입찰:g.bid})[category]||0;
 return mw>0?mw*1000:null;
}

/* ───── 연간 발표: 공통 ───── */
function easyAnnualPeriod(){
 const year=Number(DB.year),today=v10Today(),thisYear=year===Number(today.slice(0,4)),last=thisYear?Number(today.slice(5,7)):12;
 return {year,next:year+1,today,thisYear,last,all:Array.from({length:12},(_,j)=>j+1),months:Array.from({length:last},(_,j)=>j+1)};
}
const easyAnnualRateClass=rate=>rate===null?'':rate>=100?'ok':rate>=70?'warm':'low';
const easyAnnualRateValue=(actual,goal)=>actual===null||actual===undefined||!goal?null:actual/goal*100;
function easyAnnualRate(actual,goal,bar){
 const rate=easyAnnualRateValue(actual,goal);
 if(rate===null)return '—';
 const cls=easyAnnualRateClass(rate);
 return `<b class="perf-rate ${cls}">${d1(rate)}%</b>${bar?`<span class="perf-annual-bar"><i class="${cls}" style="width:${Math.min(rate,100).toFixed(1)}%"></i></span>`:''}`;
}
/* 표: rows = [[칸…]] 또는 {cells:[…],cls:'…'}; total = 맨 아래 합계 줄(굵게). 칸 글은 이미 안전하게 만든 HTML. */
function easyAnnualTable(headers,rows,total){
 const line=(r,tag)=>{const cells=Array.isArray(r)?r:r.cells,cls=Array.isArray(r)?'':r.cls||'';return `<tr${cls?` class="${cls}"`:''}>${cells.map((c,j)=>tag==='th'&&j===0?`<th>${c}</th>`:`<td>${c}</td>`).join('')}</tr>`;};
 return `<div class="v10-table perf-annual-table"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>line(r,'td')).join('')}${total?line({cells:total,cls:'perf-total'},'th'):''}</tbody></table></div>`;
}
const easyAnnualCard=(kind,eyebrow,title,value,unit,note)=>`<article class="perf-source-card ${kind}"><span>${esc(eyebrow)}</span><h3>${esc(title)}</h3><strong>${value}${unit?`<small>${esc(unit)}</small>`:''}</strong><p>${note}</p></article>`;

/* ───── 1. 연간 계약 목표와 실적 ───── */
function easyAnnualContractSlide(P){
 const covered=CONTRACT_DATA.sources.some(s=>Number(s.reportYear)===P.year);
 const {quarterChart}=easyPresentationQuarterBlock();
 if(!covered)return quarterChart+`<div class="perf-data-comment"><strong>계약 원장</strong><span>${P.year}년 RPS 계약 원장이 연결되어 있지 않아 계약 실적을 표시하지 못했습니다.</span></div>`;
 const half=(cat,ms)=>{const goal=contractGoal(cat,ms),actual=contractCategoryAggregate(ms,cat).capacity;return `<div>${easyPerfMW(actual)}<small class="perf-inline">/ ${easyPerfMW(goal)}</small></div>${easyAnnualRate(actual,goal)}`;};
 const rows=['전체','직영','외주','입찰'].map(cat=>{
  const goal=contractGoal(cat,P.all),a=contractCategoryAggregate(P.all,cat),known=a.rows.filter(r=>r.amount!==null);
  return {cls:cat==='전체'?'perf-annual-all':'',cells:[cat==='전체'?'부서 전체':cat,easyPerfMW(goal),`<b>${easyPerfMW(a.capacity)}</b>`,easyAnnualRate(a.capacity,goal,true),i(a.count)+'건',known.length?contractMoney(v10Sum(known,'amount')):'—',goal===null?'—':easyPerfMW(Math.max(goal-a.capacity,0)),half(cat,[1,2,3,4,5,6]),half(cat,[7,8,9,10,11,12])]};
 });
 return quarterChart+`<h4 class="perf-sub-title perf-annual-gap">유형별 연간 목표와 실적<small>취소 제외 · 공사금액은 VAT 제외${P.thisYear?` · ${esc(P.today)} 현재(${P.last}월은 진행 중)`:''}</small></h4>`+easyAnnualTable(['구분','연간 목표 (MW)','계약 용량 (MW)','달성률','계약 건수','공사금액','잔여 (MW)','상반기<small>실적 / 목표</small>','하반기<small>실적 / 목표</small>'],rows);
}

/* ───── 2. 월별 계약 추이 ───── */
function easyAnnualMonthlyContractSlide(P){
 const covered=CONTRACT_DATA.sources.some(s=>Number(s.reportYear)===P.year);
 if(!covered)return `<div class="perf-data-comment"><strong>계약 원장</strong><span>${P.year}년 RPS 계약 원장이 연결되어 있지 않습니다.</span></div>`;
 const annualGoal=contractGoal('전체',P.all);
 let running=0;
 const data=P.all.map(m=>{
  const future=m>P.last,a=future?null:contractAggregate([m],{filtered:false});
  if(a)running+=a.capacity||0;
  return {m,future,goal:contractGoal('전체',[m]),cap:a?a.capacity:null,count:a?a.count:null,amount:a?a.amount:null,cats:['직영','외주','입찰'].map(cat=>a?contractCategoryAggregate([m],cat).capacity:null),running:a?running:null};
 });
 /* 진행 중인 달(올해의 이번 달)은 아직 다 차지 않았으므로 가장 많은 달 · 적은 달 · 달성한 달 수에서 뺀다. */
 const live=P.thisYear?P.last:0,past=data.filter(x=>!x.future&&x.cap!==null&&x.m!==live),best=past.length?past.reduce((a,b)=>b.cap>a.cap?b:a):null,worst=past.length>1?past.reduce((a,b)=>b.cap<a.cap?b:a):null;
 const met=past.filter(x=>x.goal&&x.cap>=x.goal);
 const chart=v10Panel('월별 계약 용량',`목표(주황)와 계약 실적(초록)을 달마다 비교합니다. 단위: MW${live?` · ${live}월은 진행 중`:''}`,chartBars({labels:data.map(x=>x.m+'월'),series:[{name:'목표',color:V10.colors[1],values:data.map(x=>x.goal===null?null:x.goal/1000)},{name:'실적',color:V10.colors[4],values:data.map(x=>x.cap===null?null:x.cap/1000)}],unit:'MW',fmt:v=>Number(v).toFixed(1),height:280,stacked:false,noTable:true}));
 const rows=data.map(x=>({cls:x.future?'perf-future':'',cells:[x.m+'월'+(x.m===live?'<small>진행 중</small>':''),easyPerfMW(x.goal),x.cap===null?'—':`<span class="${best&&x.m===best.m?'perf-annual-best':worst&&x.m===worst.m?'perf-annual-worst':''}">${easyPerfMW(x.cap)}</span>`,easyAnnualRate(x.cap,x.goal),x.count===null?'—':i(x.count)+'건',x.amount===null||x.amount===undefined?'—':contractMoney(x.amount),...x.cats.map(v=>v===null?'—':easyPerfMW(v)),x.running===null?'—':easyPerfMW(x.running),x.running===null||!annualGoal?'—':d1(x.running/annualGoal*100)+'%']}));
 const all=contractAggregate(P.all,{filtered:false}),closed=past.reduce((t,x)=>t+x.cap,0);
 const cards=`<div class="perf-annual-kpis">`
  +easyAnnualCard('meeting referral',`${P.year}년 계약 용량`,'연간 계약',easyPerfMW(all.capacity),'MW',annualGoal?`목표 ${easyPerfMW(annualGoal)} MW 중 <b>${d1(all.capacity/annualGoal*100)}%</b> · ${i(all.count)}건`:`${i(all.count)}건`)
  +easyAnnualCard('inquiry marketing',`마감된 ${past.length}개월 평균`,'월평균 계약',past.length?easyPerfMW(closed/past.length):'—',past.length?'MW':'',annualGoal?`월 목표 평균 ${easyPerfMW(annualGoal/12)} MW`:'월 목표 미설정')
  +easyAnnualCard('meeting marketing','계약 용량이 가장 많은 달','최고 실적',best?best.m+'월':'—','',best?`<b>${easyPerfMW(best.cap)} MW</b> · ${i(best.count)}건${worst&&worst.m!==best.m?` · 가장 적은 달 ${worst.m}월 ${easyPerfMW(worst.cap)} MW`:''}`:'집계된 계약이 없습니다.')
  +easyAnnualCard('inquiry referral','월 목표를 달성한 달','목표 달성',i(met.length),'개월',met.length?`${past.length}개월 중 · ${met.map(x=>x.m+'월').join(' · ')}`:`${past.length}개월 중 달성한 달이 없습니다.`)
  +'</div>';
 const total=['연간 합계',easyPerfMW(annualGoal),easyPerfMW(all.capacity),easyAnnualRate(all.capacity,annualGoal),all.count===null?'—':i(all.count)+'건',all.amount===null?'—':contractMoney(all.amount),...['직영','외주','입찰'].map(cat=>easyPerfMW(contractCategoryAggregate(P.all,cat).capacity)),easyPerfMW(all.capacity),easyAnnualRate(all.capacity,annualGoal)];
 return `<div class="perf-annual-monthly">`+cards+chart+easyAnnualTable(['월','목표 (MW)','계약 용량 (MW)','달성률','건수','공사금액','직영','외주','입찰','누적 (MW)<small>1월~그 달</small>','연간 목표 대비<small>누적 기준</small>'],rows,total)
  +`<p class="v10-note">초록 칸 = 계약 용량이 가장 많은 달 · 빨강 칸 = 가장 적은 달${live?` · ${live}월은 진행 중이라 비교에서 뺐습니다`:''}</p></div>`;
}

/* ───── 3. 문의 → 미팅 → 계약 ───── */
function easyAnnualYearCompare(P){
 if(typeof cfSource!=='function'||typeof cfRecent!=='function')return '';
 const src=cfSource(),years=Object.keys(src.years||{}).filter(y=>/^20[0-9][0-9]$/.test(y)).map(Number).filter(y=>y<=P.year).sort((a,b)=>a-b),recent=cfRecent(src,years);
 if(recent.length<2||!recent.includes(P.year))return '';
 const months=P.thisYear?P.months:null,sums=recent.map(y=>cfSum(src.years[y],months).all);
 const change=(now,before)=>before?`${now>=before?'+':''}${d1((now-before)/before*100)}%`:'—';
 const rows=recent.map((y,j)=>{const [inq,meet,ctr]=sums[j],prev=j?sums[j-1]:null;return {cls:y===P.year?'perf-annual-all':'',cells:[y+'년',i(inq)+'건',prev?change(inq,prev[0]):'—',i(meet)+'건',v10Rate(meet,inq),prev?change(meet,prev[1]):'—',i(ctr)+'건',v10Rate(ctr,inq),prev?change(ctr,prev[2]):'—']};});
 return `<div class="perf-annual-block perf-annual-compare"><h4 class="perf-sub-title perf-annual-gap">최근 ${recent.length}년 문의 · 미팅 · 계약${months?` (같은 기간 1~${P.last}월)`:''}</h4>`+easyAnnualTable(['연도','문의','전년 대비','미팅','미팅률','전년 대비','계약','계약률','전년 대비'],rows)
  +`<p class="v10-note">상담일지 연도 탭 기준(「법인별 문의미팅계약」 화면과 같은 숫자) · 문의 접수월 기준이라 최근 문의는 미팅 · 계약이 더 늘 수 있습니다.</p></div>`;
}
function easyAnnualFunnelSlide(P){
 const axis=P.months.map(m=>({label:m+'월',months:[m]})),funnel=easyPresentationFunnelBlock(axis,P.months,`${P.year}년`,null,'연간 합계');
 return `<p class="v10-note">${P.year}년 1~${P.last}월 · 왼쪽 카드는 연간 합계입니다.</p>`+funnel.rows+funnel.table+easyAnnualYearCompare(P);
}

/* ───── 4. 지역별 ───── */
function easyAnnualRegionSlide(P){
 const region=easyPresentationRegion(P.months);
 return `<div class="perf-region-table">${v10Table(['권역','발전사업 문의','미팅','전환율','미팅 용량','평균 용량'],region.rows)}</div><p class="perf-region-guide"><strong>권역 구분</strong> 수도권: 서울·경기·인천 / 충청권: 대전·세종·충북·충남 / 강원권: 강원<br>영남권: 부산·대구·울산·경북·경남 / 호남권: 광주·전북·전남 / 제주: 제주</p><div class="perf-data-comment"><strong>지역별 코멘트</strong><span>${esc(easyPresentationRegionComment(region))}</span></div>`;
}

/* ───── 5. 사업주 미팅 목표 달성 ───── */
function easyAnnualMeetingData(P){
 const weekly=easyMeetingWeeklyGoal(P.year);
 const months=P.months.map(m=>{const a=v10Aggregate([m]),weeks=easyPresentationWeeks(m).length;return {m,weeks,goal:weeks?weeks*weekly:null,n:a.actual,mk:a.actualMk,ref:a.actualRef,cap:a.actualCap};});
 const sum=k=>months.reduce((t,x)=>t+(Number(x[k])||0),0);
 const total={weeks:sum('weeks'),goal:months.some(x=>x.goal!==null)?sum('goal'):null,n:sum('n'),mk:sum('mk'),ref:sum('ref'),cap:sum('cap')};
 return {weekly,months,total};
}
function easyAnnualMeetingSlide(P){
 const M=easyAnnualMeetingData(P),T=M.total,rate=easyAnnualRateValue(T.n,T.goal);
 const split=(mk,ref)=>`<span style="color:#eb6834;font-weight:700">${i(mk)}</span> · <span style="color:#2364d2;font-weight:700">${i(ref)}</span>`;
 const cards=`<div class="perf-annual-kpis">`
  +easyAnnualCard('meeting marketing',`${P.year}년 1~${P.last}월 · 월별 보고 주차 기준`,'사업주 미팅',i(T.n),'건',`<b style="color:#eb6834">마케팅 ${i(T.mk)}건</b> · <b style="color:#2364d2">소개 ${i(T.ref)}건</b>`)
  +easyAnnualCard('meeting referral',`주 ${i(M.weekly)}건 × 보고 주차 ${i(T.weeks)}주`,'목표 달성률',rate===null?'—':d1(rate),rate===null?'':'%',T.goal===null?'보고 주차 자료가 없습니다.':`목표 ${i(T.goal)}건 중 ${i(T.n)}건 · ${T.n>=T.goal?'목표 달성':`${i(T.goal-T.n)}건 부족`}`)
  +easyAnnualCard('inquiry marketing','사업주 미팅 전체 용량','총 미팅 용량',esc(capS(T.cap)),'','보고 주차에 진행한 미팅의 용량 합계')
  +easyAnnualCard('inquiry referral','총 용량 ÷ 미팅 건수','건당 평균 용량',d1(T.n?T.cap/T.n:0),'kW',`주 평균 ${T.weeks?d1(T.n/T.weeks):'—'}건 진행`)
  +'</div>';
 const rows=M.months.map(x=>({cls:x.goal&&x.n>=x.goal?'perf-goal-met':'',cells:[x.m+'월',x.weeks?i(x.weeks)+'주':'—',x.goal===null?'—':i(x.goal)+'건',`<b>${i(x.n)}건</b>`,split(x.mk,x.ref),d1(x.cap),d1(x.n?x.cap/x.n:0),easyAnnualRate(x.n,x.goal,true)]}));
 const total=['연간 합계',T.weeks?i(T.weeks)+'주':'—',T.goal===null?'—':i(T.goal)+'건',i(T.n)+'건',`${i(T.mk)} · ${i(T.ref)}`,d1(T.cap),d1(T.n?T.cap/T.n:0),easyAnnualRate(T.n,T.goal)];
 return cards+easyAnnualTable(['월','보고 주차','월 목표','미팅 건수','마케팅 · 소개','미팅 용량 (kW)','건당 평균 (kW)','달성률'],rows,total)
  +`<p class="v10-note">월 목표 = 주 ${i(M.weekly)}건 × 그 달 보고 주차 수 · 달성률 100% 이상 초록, 70% 이상 노랑, 그 아래 빨강 · 초록 줄 = 목표를 달성한 달</p>`
  +v10Panel(`1~${P.last}월 미팅 용량 구간`,'각 월 미팅 건수 1위(노랑)·2위(파랑)를 강조했습니다. 동점은 공동 순위로 표시합니다.',easyPresentationCapacityMatrix(P.last));
}

/* ───── 6. 담당자별 연간 실적 ───── */
function easyAnnualStaffSlide(P){
 const byMonth=P.months.map(m=>({m,rows:v10Rows([m],'exec')})),all=byMonth.flatMap(x=>x.rows);
 const available=[...new Set(all.map(r=>r.own||'미지정'))].filter(n=>!EASY_PRESENTATION_STAFF_DEFAULT.includes(n)).sort();
 const selected=[...EASY_PRESENTATION_STAFF_DEFAULT,...easyPresentationStaff.extra.filter(n=>available.includes(n))];
 const picker=`<div class="perf-staff-picker v10-no-print"><strong>추가 담당자 선택</strong>${available.length?available.map(n=>`<label><input type="checkbox" data-perf-staff="${esc(n)}" ${easyPresentationStaff.extra.includes(n)?'checked':''}> ${esc(n)}</label>`).join(''):'<span>추가 담당자가 없습니다.</span>'}</div>`;
 const metric=rows=>{const a=sumRows(rows);return `<b>${i(a.n)}건</b><small>${d1(a.cap)} kW</small>`;};
 const own=(rows,name)=>rows.filter(r=>(r.own||'미지정')===name);
 const cells=(rows,name)=>['마케팅','소개'].map((src,j)=>`<td class="${j===0?'perf-person-start':''}">${metric(own(rows,name).filter(r=>v10Source(r.src)===src))}</td>`).join('');
 const count=(name,src)=>i(own(all,name).filter(r=>v10Source(r.src)===src).length);
 const tables=[];
 for(let offset=0;offset<selected.length;offset+=4){
  const names=selected.slice(offset,offset+4);
  tables.push(`<div class="v10-table perf-staff-table perf-annual-staff"><table><thead><tr><th rowspan="2">월</th>${names.map((name,j)=>`<th colspan="2" class="perf-person-head perf-person-start person-${(offset+j)%4}">${esc(name)}</th>`).join('')}</tr><tr>${names.map(()=>'<th class="perf-person-start perf-marketing-head">마케팅</th><th class="perf-referral-head">소개</th>').join('')}</tr></thead><tbody>${byMonth.map(x=>`<tr><td><b>${x.m}월</b></td>${names.map(name=>cells(x.rows,name)).join('')}</tr>`).join('')}<tr class="perf-total"><th>연간 소계</th>${names.map(name=>cells(all,name)).join('')}</tr><tr class="perf-staff-month-total"><th>${P.year}년 전체 실적</th>${names.map((name,j)=>`<td colspan="2" class="perf-person-start person-${(offset+j)%4}">${metric(own(all,name))}<span>마케팅 ${count(name,'마케팅')}건 · 소개 ${count(name,'소개')}건${own(all,name).some(r=>v10Source(r.src)==='미분류')?` · 기타 ${count(name,'미분류')}건`:''}</span></td>`).join('')}</tr></tbody></table></div>`);
 }
 const picked=sumRows(all.filter(r=>selected.includes(r.own||'미지정')));
 /* 계약: RPS 원장의 담당자(N열). 용량이 큰 순서로 10명, 나머지는 한 줄로 묶는다. */
 const contracts=contractAggregate(P.all,{filtered:false});
 let contractTable='';
 if(contracts.covered&&contracts.rows.length){
  const map=new Map();
  contracts.rows.forEach(r=>{const key=txt(r.owner)||'미지정',o=map.get(key)||{name:key,n:0,cap:0,amount:0};o.n++;o.cap+=Number(r.capacity)||0;o.amount+=Number(r.amount)||0;map.set(key,o);});
  const list=[...map.values()].sort((a,b)=>b.cap-a.cap),top=list.slice(0,10),rest=list.slice(10),capAll=list.reduce((t,o)=>t+o.cap,0);
  if(rest.length)top.push({name:`그 외 ${rest.length}명`,n:rest.reduce((t,o)=>t+o.n,0),cap:rest.reduce((t,o)=>t+o.cap,0),amount:rest.reduce((t,o)=>t+o.amount,0)});
  const row=o=>[esc(o.name),i(o.n)+'건',easyPerfMW(o.cap),capAll?d1(o.cap/capAll*100)+'%':'—',contractMoney(o.amount),d1(o.n?o.cap/o.n:0)];
  contractTable=`<div class="perf-annual-block"><h4 class="perf-sub-title perf-annual-gap">담당자별 계약 실적</h4>`+easyAnnualTable(['담당자','계약 건수','계약 용량 (MW)','용량 비중','공사금액','건당 평균 (kW)'],top.map(row),['합계',i(contracts.count)+'건',easyPerfMW(capAll),'100.0%',contractMoney(list.reduce((t,o)=>t+o.amount,0)),d1(contracts.count?capAll/contracts.count:0)])
   +`<p class="v10-note">RPS 계약 원장의 담당자 칸 기준 · 취소 제외 · 공사금액은 VAT 제외</p></div>`;
 }
 return picker+tables.join('')+`<div class="perf-data-comment"><strong>선택 담당자 전체 합계</strong><span>${i(picked.n)}건 · ${d1(picked.cap)} kW</span></div><p class="v10-note">사업주 미팅은 월별 보고 주차 기준입니다. 전체 실적에는 유입 미분류가 있으면 함께 포함합니다.</p>`+contractTable;
}

/* ───── 7 · 8 공통: 저장 상태 한 줄 ───── */
function easyAnnualStatus(record,key,noun){
 const C=easyPresentationComments;
 if(C.error[key])return `<span class="perf-comment-error" role="alert">${esc(C.error[key])}</span><button class="btn" type="button" data-v10-action="presentationCommentRetry" data-year="${record.year}" data-month="${record.month}">저장 내용 다시 불러오기</button>`;
 if(C.loading[key])return `<span role="status">저장된 ${esc(noun)}를 불러오는 중입니다… 다 불러온 뒤에 작성·수정할 수 있습니다.</span>`;
 if(C.message[key])return `<span class="perf-comment-success" role="status">${esc(C.message[key])}</span>`;
 if(record?.updatedAt){const at=easyPresentationStamp(record.updatedAt);return `<span class="${record.locked?'perf-comment-locked':''}">${record.locked?'확정됨 · ':''}마지막 저장 ${esc(at)}${record.updatedBy?' · '+esc(record.updatedBy):''}</span>`;}
 return `<span>아직 저장된 ${esc(noun)}가 없습니다.</span>`;
}
function easyAnnualActions(record,key,locked,saving,pending){
 const at=`data-year="${record.year}" data-month="${record.month}"`,restore=record.hasPrevious?`<button class="btn" type="button" data-v10-action="presentationCommentRestore" ${at}>이전 저장본으로 되돌리기</button>`:'';
 return locked?`<button class="btn primary" type="button" data-v10-action="presentationCommentEdit" ${at}>수정하기</button>${restore}`
  :`<button class="btn primary" ${saving||pending?'disabled':''}>${saving?'저장 중…':pending?'불러오는 중…':'저장하고 확정'}</button>${record.text?`<button class="btn" type="button" data-v10-action="presentationCommentCancel" ${at}>취소</button>`:''}${restore}`;
}
/* 한 칸(연도 · 칸 번호)의 저장 상태를 읽어 편집기가 쓰기 좋게 묶는다. */
function easyAnnualSlot(year,slot){
 const C=easyPresentationComments,key=easyPresentationCommentKey(year,slot);
 easyEnsurePresentationComment(year,slot);
 const record=C.records[key]||easyPresentationCommentBlank(year,slot),saving=!!C.saving[key];
 if(!Object.hasOwn(C.drafts,key))C.drafts[key]=record.text||'';
 /* 저장본을 아직 못 읽었으면(불러오는 중 · 실패) 빈 양식을 보여 주지 않는다 — 그 상태로 저장하면 덮어쓰게 된다. */
 const pending=RUN_MODE&&!C.dirty[key]&&(!C.loaded[key]||!!C.error[key]);
 const locked=easyPresentationCommentLocked(record,key);
 return {key,record,saving,pending,locked,readonly:locked||saving||pending,draft:C.drafts[key]};
}

/* ───── 7. 다음 해 목표 ───── */
function easyAnnualGoalRows(P){
 const M=easyAnnualMeetingData(P),a=v10Aggregate(P.months);
 const day=Number(P.today.slice(8,10)),daysInMonth=new Date(Date.UTC(P.year,P.last,0)).getUTCDate();
 const weeksElapsed=P.thisYear?((Date.UTC(P.year,P.last-1,day)-Date.UTC(P.year,0,1))/86400000+1)/7:52;
 const monthsElapsed=P.thisYear?P.last-1+day/daysInMonth:12;
 const covered=CONTRACT_DATA.sources.some(s=>Number(s.reportYear)===P.year);
 const contract=cat=>({goal:contractGoal(cat,P.all)===null?null:contractGoal(cat,P.all)/1000,actual:covered?contractCategoryAggregate(P.all,cat).capacity/1000:null});
 return [
  {k:'direct',label:'계약 용량 · 직영',unit:'MW',digits:2,step:'0.1',...contract('직영')},
  {k:'outsource',label:'계약 용량 · 외주',unit:'MW',digits:2,step:'0.1',...contract('외주')},
  {k:'bid',label:'계약 용량 · 입찰',unit:'MW',digits:2,step:'0.1',...contract('입찰')},
  {k:'total',label:'계약 용량 · 전체',unit:'MW',digits:2,computed:true,...contract('전체')},
  {k:'meetingWeekly',label:'사업주 미팅',unit:'건 / 주',digits:1,step:'1',goal:M.weekly,actual:M.total.weeks?M.total.n/M.total.weeks:null},
  {k:'inquiryWeekly',label:'전체 문의',unit:'건 / 주',digits:1,step:'1',goal:easyInquiryTargets(P.year).weekly,actual:a.total===null||a.total===undefined?null:a.total/weeksElapsed},
  {k:'powerMonthly',label:'발전사업 문의',unit:'건 / 월',digits:1,step:'1',goal:easyPowerInquiryMonthlyGoal(P.year),actual:a.power===null||a.power===undefined?null:a.power/monthsElapsed}
 ];
}
const easyGoalFigure=(v,digits)=>v===null||v===undefined?'—':Number(v).toLocaleString('ko-KR',{minimumFractionDigits:digits===2?2:0,maximumFractionDigits:digits});
const easyGoalChange=(next,base)=>next===null||next===undefined||!base?'—':`${next>=base?'+':''}${d1((next-base)/base*100)}%`;
const easyGoalTotal=g=>{const parts=[g.direct,g.outsource,g.bid].filter(v=>v!==null&&v!==undefined);return parts.length?parts.reduce((t,v)=>t+v,0):null;};
function easyAnnualGoalSlide(P){
 const S=easyAnnualSlot(P.next,EASY_SLOT_GOAL),rows=easyAnnualGoalRows(P);
 const goal=easyYearGoalParse(S.draft)||{direct:null,outsource:null,bid:null,meetingWeekly:null,inquiryWeekly:null,powerMonthly:null,note:''};
 const value=r=>r.computed?easyGoalTotal(goal):goal[r.k];
 const body=rows.map(r=>{
  const v=value(r),shown=easyGoalFigure(v,r.digits);
  const cell=r.computed?`<b class="perf-goal-value" data-goal-total>${shown}</b><small>직영 + 외주 + 입찰</small>`
   :S.readonly?`<b class="perf-goal-value">${S.pending?'…':shown}</b>`
   :`<input type="number" inputmode="decimal" min="0" step="${r.step}" name="${r.k}" value="${v===null||v===undefined?'':v}" placeholder="입력" aria-label="${P.next}년 ${esc(r.label)} 목표">`;
  return `<tr class="${r.computed?'perf-goal-sum':''}" data-goal-row="${r.k}" data-goal-digits="${r.digits}" data-goal-actual="${r.actual===null||r.actual===undefined?'':r.actual}" data-goal-base="${r.goal===null||r.goal===undefined?'':r.goal}"><th>${esc(r.label)}<small>${esc(r.unit)}</small></th><td>${easyGoalFigure(r.goal,r.digits)}</td><td>${easyGoalFigure(r.actual,r.digits)}</td><td>${easyAnnualRate(r.actual,r.goal)}</td><td class="perf-goal-next">${cell}</td><td data-goal-change="actual">${easyGoalChange(v,r.actual)}</td><td data-goal-change="base">${easyGoalChange(v,r.goal)}</td></tr>`;
 }).join('');
 const guide=S.locked?`확정된 목표는 그대로 유지됩니다. 고치려면 <b>수정하기</b>를 누른 뒤 저장하세요.`:`숫자를 적고 <b>저장하고 확정</b>을 누르면 팀 모두에게 같은 값이 보입니다. 빈칸은 「미정」으로 둡니다.`;
 return `<div class="perf-goal-editor${S.locked?' perf-comment-readonly':''}"><div class="perf-comment-head v10-no-print"><div><h3>${P.next}년 목표 입력·저장</h3><p>${P.year}년 목표와 실적을 보면서 ${P.next}년 목표를 적습니다. ${guide}</p></div></div>`
  +`<form id="easyYearGoalForm" data-year="${P.next}" data-locked="${S.locked?'1':'0'}"><div class="v10-table perf-goal-table"><table><thead><tr><th>구분</th><th>${P.year}년 목표</th><th>${P.year}년 실적${P.thisYear?'<small>'+esc(P.today.slice(5).replace('-','/'))+' 현재</small>':''}</th><th>달성률</th><th class="perf-goal-next">${P.next}년 목표</th><th>${P.year}년 실적 대비</th><th>${P.year}년 목표 대비</th></tr></thead><tbody>${body}</tbody></table></div>`
  +`<label class="perf-goal-note"><strong>목표 설정 근거 · 메모</strong><textarea name="note" maxlength="600" rows="3" ${S.readonly?'readonly':''} placeholder="${S.pending?'저장된 내용을 불러오는 중입니다…':'예) 직영 비중 확대, 외주 영업 채널 정비 등'}">${esc(S.pending?'':goal.note)}</textarea><p class="perf-goal-note-print">${goal.note?esc(goal.note):''}</p></label>`
  +`<div class="perf-comment-actions v10-no-print">${easyAnnualActions(S.record,S.key,S.locked,S.saving,S.pending)}${easyAnnualStatus(S.record,S.key,'목표')}</div></form></div>`
  +`<div class="perf-next"><strong>쓰이는 곳</strong><span>대시보드 연도를 ${P.next}년으로 바꾸면 사업주 미팅(주 목표)과 문의 목표가 이 값으로 바뀝니다. 계약 월별 목표는 ${P.next}년 RPS 엑셀(정리base)에 목표가 있으면 그 값을, 없으면 여기 연간 목표를 12로 나눠 씁니다.<br>실적 기준: 계약 = 연간 계약 용량${P.thisYear?'(현재까지)':''}, 사업주 미팅 = 미팅 건수 ÷ 보고 주차 수, 전체 문의 = 문의 ÷ 지난 주 수, 발전사업 문의 = 문의 ÷ 지난 달 수.</span></div>`;
}
/* 입력한 값으로 저장할 글을 만든다(잠긴 칸은 앞서 적어 둔 값 유지). */
function easyYearGoalFormText(form){
 const key=easyPresentationCommentKey(form.dataset.year,EASY_SLOT_GOAL),data=new FormData(form);
 const previous=easyYearGoalParse(easyPresentationComments.drafts[key]??easyPresentationComments.records[key]?.text??'')||{};
 const pick=k=>data.get(k)===null?previous[k]:data.get(k);
 return easyYearGoalText({direct:pick('direct'),outsource:pick('outsource'),bid:pick('bid'),meetingWeekly:pick('meetingWeekly'),inquiryWeekly:pick('inquiryWeekly'),powerMonthly:pick('powerMonthly'),note:pick('note')});
}
/* 적는 동안 화면을 다시 그리지 않고 합계 · 증감 칸만 고친다. */
function easyYearGoalRefresh(form,goal){
 form.querySelectorAll('[data-goal-row]').forEach(tr=>{
  const k=tr.dataset.goalRow,digits=Number(tr.dataset.goalDigits),v=k==='total'?easyGoalTotal(goal):goal[k];
  const num=s=>s===''||s===undefined?null:Number(s);
  if(k==='total'){const cell=tr.querySelector('[data-goal-total]');if(cell)cell.textContent=easyGoalFigure(v,digits);}
  const a=tr.querySelector('[data-goal-change="actual"]'),b=tr.querySelector('[data-goal-change="base"]');
  if(a)a.textContent=easyGoalChange(v,num(tr.dataset.goalActual));
  if(b)b.textContent=easyGoalChange(v,num(tr.dataset.goalBase));
 });
}

/* ───── 8. 종합분석 및 개선방안(연간) ───── */
function easyAnnualInsights(P){
 const a=v10Aggregate(P.months),s=easyPresentationSource(a),M=easyAnnualMeetingData(P),T=M.total,c=contractAggregate(P.all,{filtered:false}),goal=contractGoal('전체',P.all);
 const cards=[
  ['marketing','마케팅 문의 → 미팅',[['전체 문의',v10Number(s.mkAll)+'건'],['발전사업 문의',v10Number(s.mkPower)+'건'],['미팅',i(s.mkMeet)+'건'],['전환율',v10Rate(s.mkMeet,s.mkPower)]]],
  ['referral','소개 문의 → 미팅',[['전체 문의',v10Number(s.refAll)+'건'],['발전사업 문의',v10Number(s.refPower)+'건'],['미팅',i(s.refMeet)+'건'],['전환율',v10Rate(s.refMeet,s.refPower)]]],
  ['meeting','사업주 미팅 목표',[['주 목표',i(M.weekly)+'건'],['보고 주차',i(T.weeks)+'주'],['연 목표',T.goal===null?'—':i(T.goal)+'건'],['진행 미팅',i(T.n)+'건'],['달성률',T.goal?v10Rate(T.n,T.goal):'—'],['잔여',T.goal===null?'—':i(Math.max(T.goal-T.n,0))+'건']]],
  ['contract','계약 실적',c.covered?[['계약 건수',i(c.count)+'건'],['계약 용량',easyPerfMW(c.capacity)+' MW'],['공사금액',contractMoney(c.amount)],['연간 목표',easyPerfMW(goal)+' MW'],['달성률',v10Rate(c.capacity,goal)]]:[['계약 건수','—'],['계약 용량','—'],['공사금액','—']]]
 ];
 return `<div class="perf-inquiry-metrics">${cards.map(([kind,title,items])=>`<article class="${kind}"><h4>${esc(title)}</h4><dl>${items.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></article>`).join('')}</div>`;
}
function easyAnnualDefaultParts(P){return {
 analysis:`· 연간 목표 대비 실적: \n· 잘된 점: \n· 부족했던 점: \n· 원인 및 특이사항: `,
 inquiryAnalysis:'',
 improvement:`① 마케팅\n· \n\n② 컨설팅\n· \n\n③ 한전수전합리화 사업\n· \n\n④ 교육 및 역량 강화\n· `
};}
function easyAnnualCommentSlide(P){
 const S=easyAnnualSlot(P.year,EASY_SLOT_ANNUAL),saved=easyPresentationCommentParts(S.record.text),insights=easyAnnualInsights(P);
 const parts=S.pending?{analysis:'',inquiryAnalysis:'',improvement:''}:S.draft?easyPresentationCommentParts(S.draft):easyAnnualDefaultParts(P);
 const pendingNote=easyPresentationComments.error[S.key]?'저장된 내용을 불러오지 못했습니다. 아래 「저장 내용 다시 불러오기」를 눌러 주세요.':'저장된 내용을 불러오는 중입니다…';
 const hold=S.pending?`placeholder="${esc(pendingNote)}"`:'';
 const guide=S.locked?'확정된 코멘트는 그대로 유지됩니다. 고치려면 <b>수정하기</b>를 누른 뒤 저장하세요.':'저장하면 확정되어 다시 <b>수정하기</b>를 누르기 전에는 바뀌지 않습니다. 월간 발표 코멘트와는 따로 저장됩니다.';
 return `<div class="perf-next perf-annual-basis"><strong>집계 기준</strong><span>문의 후속 미팅은 문의월 기준, 사업주 미팅은 월별 보고 주차 기준, 계약은 RPS 원장의 계약연도·보고 월 기준입니다.</span></div>`
  +`<div class="perf-comment-editor v10-no-print${S.locked?' perf-comment-readonly':''}"><div class="perf-comment-head"><div><h3>연간 발표 코멘트 작성·저장</h3><p>왼쪽 위에는 자동 집계된 연간 실적을 표시하고, 그 아래 종합분석과 오른쪽 ${P.next}년 개선방안을 직접 작성합니다. ${guide}</p></div></div>`
  +`<form id="easyPresentationCommentForm" data-year="${P.year}" data-month="${EASY_SLOT_ANNUAL}" data-locked="${S.locked?'1':'0'}"><div class="perf-comment-columns"><div class="perf-comment-analysis-stack"><section class="perf-auto-inquiry"><div class="perf-comment-block-title"><strong>연간 실적 요약</strong><span>문의·미팅·계약 실적 자동 집계</span></div>${insights}</section><label><strong>종합분석</strong><span>${P.year}년 목표 대비 실적의 원인과 발표 핵심</span><textarea name="analysis" maxlength="1600" ${S.readonly?'readonly':''} ${hold}>${esc(parts.analysis)}</textarea></label></div><label class="perf-comment-improvement"><strong>${P.next}년 개선방안</strong><span>마케팅·컨설팅·사업·교육별 실행 계획</span><textarea name="improvement" maxlength="1600" ${S.readonly?'readonly':''} ${hold}>${esc(parts.improvement)}</textarea></label></div><div class="perf-comment-actions">${easyAnnualActions(S.record,S.key,S.locked,S.saving,S.pending)}${easyAnnualStatus(S.record,S.key,'코멘트')}<small id="easyPresentationCommentCount">${(parts.analysis.length+parts.improvement.length).toLocaleString()} / 3,200자</small></div></form></div>`
  +`<div class="perf-comment-print perf-annual-print"><div class="perf-annual-print-top"><h3>연간 실적 요약</h3>${insights}</div><div><h3>종합분석</h3><p>${saved.analysis?esc(saved.analysis):'저장된 종합분석이 없습니다.'}</p></div><div><h3>${P.next}년 개선방안</h3><p>${saved.improvement?esc(saved.improvement):'저장된 개선방안이 없습니다.'}</p></div>${S.record.updatedAt?`<small>저장 ${esc(easyPresentationStamp(S.record.updatedAt))}</small>`:''}</div>`;
}

/* ───── 연간 덱 ───── */
function easyPresentationAnnual(){
 const P=easyAnnualPeriod(),range=`1~${P.last}월`;
 return `<div class="perf-deck perf-annual"><div class="perf-cover"><div><span class="perf-eyebrow">GRANDSUN · ANNUAL CONSULTING PERFORMANCE</span><h2>${P.year}년 연간<br>컨설팅 실적발표</h2><p>${range} 계약·문의·사업주 미팅 실적과 ${P.next}년 목표${P.thisYear?` · ${esc(P.today)} 현재`:''}</p></div>${v10Scoped()?'<div class="perf-cover-actions"><span>상세 조건 적용</span></div>':''}</div>`
  +easyPerfSlide(1,'연간 계약 목표와 실적',`${P.year}년 계약 원장 연도·보고 월 기준 · 전체·직영·외주·입찰`,easyAnnualContractSlide(P))
  +easyPerfSlide(2,'월별 계약 추이',`${P.year}년 1~12월 목표와 계약 용량 · 건수 · 공사금액`,easyAnnualMonthlyContractSlide(P))
  +easyPerfSlide(3,'발전사업 신규 문의와 미팅','마케팅과 소개를 분리하고, 문의 접수월 기준으로 후속 미팅을 연결합니다.',easyAnnualFunnelSlide(P))
  +easyPerfSlide(4,`${P.year}년 지역별 발전사업 신규 문의·미팅`,`${range} 마케팅·소개 발전사업 문의만 집계하며 문의월 기준 후속 미팅을 연결합니다.`,easyAnnualRegionSlide(P))
  +easyPerfSlide(5,'사업주 미팅 목표 달성',`${range} ${v10ReportPeriodLabel(P.months)} · 달마다 보고 주차 수만큼 목표를 잡습니다.`,easyAnnualMeetingSlide(P))
  +easyPerfSlide(6,'담당자별 연간 실적','기본 담당자 4명의 마케팅·소개 미팅을 월별로 표시하며 다른 담당자를 추가할 수 있습니다.',easyAnnualStaffSlide(P))
  +easyPerfSlide(7,`${P.next}년 목표`,`${P.year}년 목표·실적과 나란히 놓고 ${P.next}년 목표를 정합니다.`,easyAnnualGoalSlide(P))
  +easyPerfSlide(8,'종합분석 및 개선방안',`${P.year}년 실적을 정리하고 ${P.next}년 개선방안을 직접 작성합니다.`,easyAnnualCommentSlide(P))
  +'</div>';
}

/* ───── 버튼 · 입력 ───── */
function easyAnnualInstall(){
 document.addEventListener('click',e=>{const b=e.target.closest('[data-perf-mode]');if(!b)return;const mode=b.dataset.perfMode==='year'?'year':'month';if(mode===easyAnnualState.mode)return;easyAnnualState.mode=mode;render();window.scrollTo({top:0,behavior:'instant'});});
 document.addEventListener('input',e=>{
  const form=e.target.closest?.('#easyYearGoalForm');if(!form)return;
  const key=easyPresentationCommentKey(form.dataset.year,EASY_SLOT_GOAL),text=easyYearGoalFormText(form);
  easyPresentationComments.drafts[key]=text;easyPresentationComments.dirty[key]=text!==(easyPresentationComments.records[key]?.text||'');
  easyYearGoalRefresh(form,easyYearGoalParse(text)||{});
 });
 document.addEventListener('submit',e=>{
  if(e.target.id!=='easyYearGoalForm')return;e.preventDefault();
  if(e.target.dataset.locked==='1')return;
  easySavePresentationRecord(Number(e.target.dataset.year),EASY_SLOT_GOAL,easyYearGoalFormText(e.target));
 });
}
