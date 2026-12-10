/* 계약실적 하위 탭 3개(2026-12-10 사용자: "계약실적 탭을 3개로 … 만들어").
   ① 계약 현황(contract — 지금 있던 화면: 요약 · 목표 · 추세 · 계약 목록) ② 팀별 실적(contractTeam: 직영 · 외주 · 입찰) ③ 사업형태별 실적(contractBiz).
   지금 있던 내용은 없애지 않고 자리만 옮겼다: 팀별 목표 달성 · 월별 마케팅/소개 비율 · 미팅 담당자별 계약 → ②, 사업 분류별 · 사업형태별 계약 → ③.
   ② ③ 은 같은 틀이다: 요약 카드 → 흐름 그래프(가로로 긴 그래프 · 칩으로 고르기 · 용량/건수/금액 바꾸기) → 기간 × 분류 표 → 옮겨 온 표.
   단위 버튼(년도별 · 분기별 · 월별 · 주차별)은 다른 화면과 같이 쓴다. 기준도 지금과 같다: 계약 원장의 보고 월(주차는 금~목 보고 주차) · 취소 제외.
   팀 = 원장 유입유형(C열) 직영 · 외주 · 입찰. 사업형태 큰 묶음 = 상세 시트 이름으로: 발전사업 → 한전 판매, 자가소비 · 환경부 · PPA · 리스 → 자가,
   임대 → 임대, 그 밖(기타 · 프로젝트 · 협력사) → 기타 (2026-12-10 사용자: "기타는 기타로 두고").
   계약 조건(조건 바)은 계약 현황 화면에만 걸린다 — ② ③ 은 항상 부서 전체다.
   년도 비교는 계약 파일이 들어 있는 해끼리만 한다(CONTRACT_DATA.sources — 2026-12-10 현재 2025 · 2026). */
const CT={metric:'capacity',pick:{team:[],biz:[]}};
const ctBizGroup=r=>{const b=txt(r.business);return /^(발전사업|건물|토지|소용량|외주영업|입찰)/.test(b)?'한전 판매':/자가|환경부|PPA|리스/.test(b)?'자가':/임대/.test(b)?'임대':'기타';};
const CT_KINDS={
 team:{sect:'contractTeam',noun:'팀',title:'팀별 계약 실적',lead:'직영 · 외주 · 입찰로 나눈 계약입니다(계약 원장의 유입유형). 팀끼리 견주는 화면이라 계약 조건(검색 · 담당자 등)은 걸리지 않습니다.',
  groups:[['직영',0],['외주',1],['입찰',2]],of:r=>['직영','외주','입찰'].includes(r.category)?r.category:'미분류',sub:null},
 biz:{sect:'contractBiz',noun:'사업형태',title:'사업형태별 계약 실적',lead:'한전 판매(발전사업) · 자가(자가소비 · 환경부 · PPA · 리스) · 임대 · 기타로 묶었습니다(계약 원장의 상세 시트 기준).',
  groups:[['한전 판매',0],['자가',4],['임대',3],['기타',-1]],of:ctBizGroup,sub:r=>txt(r.business)||'미기재'}
};
const CT_METRICS={
 capacity:{label:'용량',unit:'MW',of:rows=>Math.round(v10Sum(rows,'capacity')/100)/10},
 count:{label:'건수',unit:'건',of:rows=>rows.length},
 amount:{label:'공사금액',unit:'억',of:rows=>Math.round(v10Sum(rows,'amount')/10000000)/10}
};
const ctColor=ix=>ix<0?'#7b8794':V10.colors[ix];
const ctMw=n=>n>=1000?d1(n/1000)+'MW':i(Math.round(n))+'kW';
/* 증감 글: 보통은 ▲ 8.1%, 열 배가 넘게 늘면 '▲ 188배'(퍼센트가 수천이 되어 읽기 어렵다). a = 앞 기간, b = 뒤 기간(둘 다 0 보다 큼). */
const ctChange=(a,b)=>{const r=(b-a)/a*100;return `<em class="${b>=a?'ct-up':'ct-down'}">${b>=a?'▲':'▼'} ${r>=1000?i(Math.round(b/a))+'배':d1(Math.abs(r))+'%'}</em>`;};
const ctYears=()=>[...new Set((CONTRACT_DATA.sources||[]).map(s=>Number(s.reportYear)))].sort((a,b)=>a-b);
const ctYearRows=y=>CONTRACT_DATA.records.filter(r=>!r.cancelled&&Number(r.reportYear)===Number(y));
function ctGroups(kind,rows){
 const K=CT_KINDS[kind],list=K.groups.map(([name,ix])=>[name,ctColor(ix)]);
 if(rows.some(r=>!list.some(g=>g[0]===K.of(r))))list.push(['미분류','#9aa5b1']);
 return list;
}
/* 단위별 칸: 칸마다 key(누르면 넘길 값) · label · title · rows(그 칸의 계약 행 — 아직 오지 않은 칸은 null). */
function ctCols(unit){
 const year=Number(DB.year),today=v10Today(),nowY=Number(today.slice(0,4)),nowM=Number(today.slice(5,7)),thisYear=year===nowY,rows=ctYearRows(year);
 const lastM=Math.max(thisYear?nowM:12,...rows.map(r=>Number(r.reportMonth)||0));
 if(unit==='week'){
  const count=cwWeekCount(year),week=cwSelected(year),nowWeek=thisYear?cwThisWeek(year):0,all=Array.from({length:count},(_,n)=>{const range=cwRange(year,n+1);return {range,c:cwContractWeek(range)};});
  let last=Math.max(week,nowWeek||count);for(let k=count;k>last;k--)if(all[k-1].c.count){last=k;break;}
  let prev=0;
  const cols=all.slice(0,last).map((x,n)=>{const m=cwContractMonth(x.range,year),name=cwContractSlotName(x.range),first=!!m&&m!==prev;if(m)prev=m;
   return {week:n+1,key:n+1,label:`${n+1}주`,title:`${n+1}주차`,span:cwLabel(x.range.meetStart,x.range.meetEnd),period:`${cwLabel(x.range.meetStart,x.range.meetEnd)} (금~목)${name?` · ${name}`:''}`,mark:first?`${m}월 시작`:'',rows:x.range.meetStart>today&&!x.c.count?null:x.c.rows};});
  return {unit,noun:'주차',attr:'data-cw-week',selected:[week],now:nowWeek,nowLabel:'이번 주',cols};
 }
 if(unit==='year'){
  const ok=v10Years();
  return {unit,noun:'해',attr:'data-cw-year',selected:[year],now:nowY,nowLabel:'올해',cols:ctYears().map(y=>({key:y,label:`${y}년`,title:`${y}년`,period:y===nowY?`${nowM}월까지 · 진행 중`:'',rows:ctYearRows(y),dead:!ok.includes(y)}))};
 }
 if(unit==='quarter')return {unit,noun:'분기',attr:'data-cw-quarter',selected:state.mode==='quarter'?state.quarters.map(Number):[],now:thisYear?qOf(nowM):null,nowLabel:'이번 분기',
  cols:[1,2,3,4].map(q=>{const ms=[q*3-2,q*3-1,q*3];return {key:q,label:`${q}분기`,title:`${year}년 ${q}분기`,period:`${ms[0]}~${ms[2]}월`,rows:ms[0]>lastM?null:rows.filter(r=>ms.includes(Number(r.reportMonth)))};})};
 return {unit:'month',noun:'달',attr:'data-cw-month',selected:state.mode==='month'?state.months.map(Number):[],now:thisYear?nowM:null,nowLabel:'이번 달',
  cols:Array.from({length:12},(_,j)=>j+1).map(m=>({key:m,label:`${m}월`,title:`${year}년 ${m}월`,rows:m>lastM?null:rows.filter(r=>Number(r.reportMonth)===m)}))};
}
/* 흐름 그래프: 전체 + 분류별 선을 한 그래프에. 위에 [용량 | 건수 | 공사금액] 과 분류 고르기 칩. 칸을 누르면 그 기간으로 바뀐다(가로 그래프 공통 동작). */
function ctFlow(kind,C,title,sub){
 const K=CT_KINDS[kind],M=CT_METRICS[CT.metric]||CT_METRICS.capacity,groups=ctGroups(kind,C.cols.flatMap(c=>c.rows||[])),N=C.cols.length;
 const series=[{name:'전체',color:'var(--ink2)',values:C.cols.map(c=>c.rows?M.of(c.rows):null)},...groups.map(([name,color])=>({name,color,values:C.cols.map(c=>c.rows?M.of(c.rows.filter(r=>K.of(r)===name)):null)}))];
 const picked=(CT.pick[kind]||[]).filter(n=>series.some(s=>s.name===n)),shown=picked.length?series.filter(s=>picked.includes(s.name)):series;
 const head=`<div class="ct-flow-head"><div class="seg ct-metric" role="group" aria-label="그래프에 그릴 값">${Object.entries(CT_METRICS).map(([key,m])=>`<button type="button" data-ct-metric="${key}" class="${M===m?'on':''}">${m.label}</button>`).join('')}</div>`
  +`<div class="biz-chips cw-own-chips" role="group" aria-label="그래프에 표시할 ${esc(K.noun)}"><button type="button" class="${picked.length?'':'on'}" data-ct-pick="${kind}|*" style="--chip:var(--s1)">모두 보기</button>${series.map(s=>`<button type="button" class="${picked.includes(s.name)?'on':''}" data-ct-pick="${kind}|${esc(s.name)}" style="--chip:${s.color}">${esc(s.name)}</button>`).join('')}</div></div>`;
 const detail=k=>{const rs=C.cols[k].rows;return rs?['건수 · 용량 · 금액',`${i(rs.length)}건 · ${ctMw(v10Sum(rs,'capacity'))} · ${contractMoney(v10Sum(rs,'amount'))}`]:null;};
 return cwWideLine(title,sub,C.cols,shown,{unit:M.unit,height:340,spread:true,head,detail,attr:C.attr,selected:C.selected,now:C.now,nowLabel:C.nowLabel,stripLast:true,
  step:C.unit==='week'?CW_WIDE_STEP:Math.max(CW_WIDE_STEP,Math.min(N<=3?660:330,Math.round(1300/Math.max(N,1)))),
  hint:`◀ ▶ 로 넘겨 봅니다 · 칸에 마우스를 올리면 그 ${C.noun} 숫자가 보이고, 누르면 그 ${C.noun}로 바뀝니다`});
}
/* 기간 × 분류 표: 칸마다 용량(크게) · 건수 · 그 기간 안의 용량 비중. 맨 아래 남색 줄 = 전체. 사업형태 탭은 묶음 아래에 상세 시트 줄을 단다.
   그 기간 칸(머리글 · 숫자) 어디를 눌러도 그 기간으로 바뀐다(보던 자리 그대로). 주차별은 고른 주까지 최근 12주. */
function ctMatrix(kind,C,title,sub){
 const K=CT_KINDS[kind],sel=C.selected||[],end=C.unit==='week'?(sel[0]||C.cols.length):C.cols.length,cols=C.unit==='week'?C.cols.slice(Math.max(0,end-12),end):C.cols;
 const known=cols.flatMap(c=>c.rows||[]),groups=ctGroups(kind,known),byYear=C.unit==='year',dim='<span class="easy-dim">—</span>';
 const at=c=>c.dead?'':` ${C.attr}="${esc(c.key)}"`,cls=(c,extra)=>`class="${['cw-wide-hit',extra,sel.includes(c.key)?'on':'',c.key===C.now?'now':''].filter(Boolean).join(' ')}"`;
 const cell=(c,rs,share)=>{if(!rs||!rs.length)return `<td ${cls(c)}${at(c)}>${rs?dim:'<span class="easy-dim ct-wait">·</span>'}</td>`;const cap=v10Sum(rs,'capacity');
  return `<td ${cls(c)}${at(c)}><b>${ctMw(cap)}</b><small>${i(rs.length)}건${share?` · ${v10Rate(cap,v10Sum(c.rows,'capacity'))}`:''}</small></td>`;};
 const sumCell=(rs,share)=>{if(!rs.length)return `<td class="ct-sum">${dim}</td>`;const cap=v10Sum(rs,'capacity');return `<td class="ct-sum"><b>${ctMw(cap)}</b><small>${i(rs.length)}건${share?` · ${v10Rate(cap,v10Sum(known,'capacity'))}`:''}</small></td>`;};
 /* 년도별: 합계 칸 대신 「전년 대비」(마지막 두 해의 용량 증감). */
 const yoy=pick=>{if(cols.length<2)return `<td class="ct-sum">${dim}</td>`;const a=v10Sum(pick(cols[cols.length-2].rows||[]),'capacity'),b=v10Sum(pick(cols[cols.length-1].rows||[]),'capacity');
  if(!a)return `<td class="ct-sum">${b?'<b class="ct-up">새로</b>':dim}</td>`;return `<td class="ct-sum"><b>${ctChange(a,b)}</b><small>${ctMw(a)} → ${ctMw(b)}</small></td>`;};
 const line=(label,pick,css,share)=>`<tr class="${css}"><th>${label}</th>${cols.map(c=>cell(c,c.rows?pick(c.rows):null,share)).join('')}${byYear?yoy(pick):sumCell(pick(known),share)}</tr>`;
 const body=groups.map(([name,color])=>{
  const mine=rows=>rows.filter(r=>K.of(r)===name),subs=K.sub?[...new Set(mine(known).map(K.sub))].sort((a,b)=>v10Sum(mine(known).filter(r=>K.sub(r)===b),'capacity')-v10Sum(mine(known).filter(r=>K.sub(r)===a),'capacity')):[];
  return line(`<i class="easy-key" style="background:${color}"></i>${esc(name)}`,mine,'ct-g',true)+(subs.length>1?subs.map(s=>line(`<span class="ct-sub-name">${esc(s)}</span>`,rows=>mine(rows).filter(r=>K.sub(r)===s),'ct-sub',false)).join(''):'');
 }).join('')+line('전체',rows=>rows,'ct-total',false);
 const head=cols.map(c=>`<th ${cls(c)}${at(c)}>${esc(c.label)}${c.span?`<small>${esc(c.span)}</small>`:c.key===C.now?`<small>${esc(C.nowLabel)}</small>`:''}</th>`).join('');
 const last=byYear?'전년 대비':C.unit==='week'?`최근 ${cols.length}주`:'연간';
 return v10Panel(title,sub,`<div class="ct-matrix${byYear?' by-year':''}"><div class="tblwrap"><table><thead><tr><th>${esc(K.noun)}</th>${head}<th class="ct-sum">${last}</th></tr></thead><tbody>${body}</tbody></table></div></div>`);
}
/* 요약 카드: 분류마다 고른 기간의 용량(크게) · 건수 · 전체 대비 비중. prev 가 있으면(전년 같은 기간) 증감도 적는다. 사업형태 탭은 묶음 안의 상세 시트도 적는다. */
function ctCards(kind,cur,prev,prevLabel){
 const K=CT_KINDS[kind],groups=ctGroups(kind,[...cur,...(prev||[])]),total=v10Sum(cur,'capacity');
 return `<div class="ct-teams ct-cards" style="grid-template-columns:repeat(${groups.length},minmax(0,1fr))">${groups.map(([name,color])=>{
  const rs=cur.filter(r=>K.of(r)===name),cap=v10Sum(rs,'capacity'),ps=prev?prev.filter(r=>K.of(r)===name):null,pcap=ps?v10Sum(ps,'capacity'):0,share=total?cap/total*100:0;
  const change=!ps?'':!pcap?`<small class="ct-card-prev">${esc(prevLabel)} 없음${cap?' → <em class="ct-up">새로</em>':''}</small>`:`<small class="ct-card-prev">${esc(prevLabel)} ${ctMw(pcap)} · ${i(ps.length)}건 → ${ctChange(pcap,cap)}</small>`;
  const subs=K.sub?[...new Set(rs.map(K.sub))].map(s=>{const list=rs.filter(r=>K.sub(r)===s);return {s,n:list.length,cap:v10Sum(list,'capacity')};}).sort((a,b)=>b.cap-a.cap):[];
  const detail=subs.length>1?`<ul class="ct-card-subs">${subs.map(x=>`<li><span>${esc(x.s)}</span><b>${ctMw(x.cap)}</b><small>${i(x.n)}건</small></li>`).join('')}</ul>`:'';
  return `<article class="ct-team ct-card" style="--team:${color}"><h4><i></i>${esc(name)}</h4><div class="ct-card-main"><b>${rs.length?ctMw(cap):'—'}</b><span>${i(rs.length)}건</span></div><div class="v10-track ct-team-track"><span style="width:${Math.min(share,100).toFixed(1)}%"></span></div><small class="ct-card-share">전체 용량의 ${total?d1(share)+'%':'—'}</small>${change}${detail}</article>`;}).join('')}</div>`;
}
/* 고른 기간의 행과 전년 같은 기간의 행(전년 계약 파일이 있을 때만). 주차별은 전년과 견주지 않는다. */
function ctPeriod(unit,C){
 const year=Number(DB.year),rows=ctYearRows(year);
 if(unit==='week'){const w=C.selected[0],col=C.cols[w-1];return {cur:col&&col.rows?col.rows:[],prev:null,label:`${w}주차`,prevLabel:''};}
 const ms=unit==='year'?Array.from({length:12},(_,j)=>j+1):[...new Set(selMonths().map(Number))],has=ctYears().includes(year-1);
 const pick=list=>list.filter(r=>ms.includes(Number(r.reportMonth)));
 const today=v10Today(),live=year===Number(today.slice(0,4))&&ms.includes(Number(today.slice(5,7)));
 return {cur:unit==='year'?rows:pick(rows),prev:has?(unit==='year'?ctYearRows(year-1):pick(ctYearRows(year-1))):null,label:unit==='year'?`${year}년`:periodLabel(),prevLabel:unit==='year'?`${year-1}년`:`${year-1}년 같은 기간`,live};
}
function ctTabView(kind){
 const K=CT_KINDS[kind],unit=cwUnit(K.sect),year=Number(DB.year);
 if(!ctYears().includes(year))return easyLead(K.title,K.lead,contractBasisLabel())+`<div class="v10-callout">${esc(year)}년 계약 파일이 없습니다. 계약 파일이 들어 있는 해(${ctYears().map(y=>y+'년').join(' · ')||'없음'})를 골라 주세요.</div>`;
 const C=ctCols(unit),P=ctPeriod(unit,C),a={rows:P.cur},week=unit==='week',axis=week?null:easyTrendAxis();
 const flowSub=`${year}년 · 전체와 ${K.noun}별을 한 그래프에 · 위 단추로 용량 · 건수 · 공사금액을 바꿉니다 · ${week?'금~목 보고 주차':'계약 원장 보고 월'} 기준 · 취소 제외`;
 const flowTitle=unit==='year'?`${K.noun}별 년도 흐름`:unit==='quarter'?`${K.noun}별 분기 흐름`:week?`${K.noun}별 주차 흐름`:`${K.noun}별 월 흐름`;
 const tableTitle=unit==='year'?`년도 × ${K.noun}`:unit==='quarter'?`분기 × ${K.noun}`:week?`주차 × ${K.noun}`:`월 × ${K.noun}`;
 const tableSub=`칸마다 계약 용량 · 건수 · 그 기간 안의 용량 비중 · ${C.noun} 칸을 누르면 그 ${C.noun}로 바뀝니다${week?' · 고른 주까지 최근 12주':''}${unit==='year'?' · 올해는 진행 중인 숫자입니다':''}`;
 /* 년도별: 맨 위에 해끼리 견주는 그래프 · 표, 그 아래에 고른 해의 월별 흐름(다른 화면의 년도별과 같은 차례). */
 const monthly=unit==='year'?ctCols('month'):null;
 const goals=kind==='team'&&!week?contractTeamGoals():'';
 const top=goals||v10Panel(`${P.label} ${K.noun}별 요약`,`계약 용량 · 건수 · 전체 대비 비중${P.prev?` · ${P.prevLabel}과 견줌${P.live?'(이번 달은 진행 중이라 전년보다 적게 보일 수 있습니다)':''}`:''}`,ctCards(kind,P.cur,P.prev,P.prevLabel));
 const byBiz=v10Panel('사업형태별 계약',`${P.label} · 사업별 상세 시트 기준`,v10Table(['사업형태','건수','용량','공사금액'],contractGroup(a.rows,'business')));
 const moved=kind==='team'
  ?(week?'':contractSourceSplit(axis))+v10Panel('미팅 담당자별 계약',`${P.label} · 원본 N열 담당자(미팅)`,v10Table(['담당자','건수','용량','공사금액'],contractGroup(a.rows,'owner')))
  :(week?'':contractSheetTable(a.rows))+byBiz;
 return easyLead(`${P.label} ${K.title}`,K.lead,week?'금~목 · 보고 주차':contractBasisLabel())
  +top
  +ctFlow(kind,C,flowTitle,flowSub)
  +ctMatrix(kind,C,tableTitle,tableSub)
  +(monthly?ctFlow(kind,monthly,`${year}년 ${K.noun}별 월 흐름`,`${year}년 · 계약 원장 보고 월 기준 · 달을 누르면 그 달의 월별 화면으로 바뀝니다`)+ctMatrix(kind,monthly,`${year}년 월 × ${K.noun}`,'칸마다 계약 용량 · 건수 · 그 달 안의 용량 비중 · 달 칸을 누르면 그 달로 바뀝니다'):'')
  +moved;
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
/* 칩 · 단추: 보던 자리를 그대로 두고 다시 그린다. */
document.addEventListener('click',e=>{
 const m=e.target.closest?.('[data-ct-metric]');if(m){CT.metric=m.getAttribute('data-ct-metric');cwRenderKeep();return;}
 const b=e.target.closest?.('[data-ct-pick]');if(!b)return;
 const [kind,name]=b.getAttribute('data-ct-pick').split('|'),list=(CT.pick[kind]||[]).slice();
 CT.pick[kind]=name==='*'?[]:list.includes(name)?list.filter(n=>n!==name):[...list,name];cwRenderKeep();
});
for(const [k,t] of [['contractTeam','계약 · 팀별 실적'],['contractBiz','계약 · 사업형태별 실적']])if(!SECTIONS.some(s=>s.k===k))SECTIONS.push({k,t,g:'실적',basis:'cohort'});
for(const k of ['contractTeam','contractBiz'])if(!CW_UNIT.includes(k))CW_UNIT.push(k);
VIEWS.contractTeam=()=>ctTabView('team');
VIEWS.contractBiz=()=>ctTabView('biz');
