/* 법인별 문의미팅계약 (02 문의 · 상담 > 법인별 문의미팅계약). 2026-11-30.
   자료: 서버 collectFunnelV10 — 모든 연도 탭(2018~)을 문의 접수월 × 사업형태 × 법인(그랜드썬 · SP · 유지에스 · 소개)으로 센 숫자.
   미팅 = 그 문의에 미팅날짜가 적힌 건(2024~; 2021~2023은 '미팅자/미팅' 칸 기재, 2018~2020은 칸 없음),
   계약 = 진행 상태에 '계약'(미계약 · 계약 취소 등 제외, 2018은 상태 칸 없음).
   2026 통계 시트 사업형태별 블록(BO~CH)의 미팅 · 계약 숫자와 같은 규칙이다.
   서버가 아직 funnel을 주지 않으면(배포 직후 캐시) 연도 탭 문의 원장(2025~, 유지에스 번호 제외)으로 같은 규칙을 계산한다. */
const CF_GROUPS=[{k:'gs',name:'그랜드썬',color:'#2364d2',tint:'#e8f0fe'},{k:'sp',name:'SP',color:'#7a4fc0',tint:'#f1ebfb'},{k:'ug',name:'유지에스',color:'#0e7a55',tint:'#e3f5ee'},{k:'ref',name:'소개',color:'#c2477b',tint:'#fce8f0'}];
const CF_NONE='(사업형태 미기재)';
const cfState={year:null,month:0};
function cfSource(){
 const f=V10.payload?.funnel;
 if(f&&Object.keys(f).some(y=>/^20\d\d$/.test(y)&&f[y]?.cells))return {years:f,server:true};
 const years={};
 Object.entries(V10.payload?.yearData||{}).forEach(([y,d])=>{
  const types=[],tix={},map=new Map();let sp=0,ref=0;
  (d?.records||[]).forEach(r=>{
   const m=Number(r.cmo);if(!(m>=1&&m<=12))return;
   const t=txt(r.type)||CF_NONE;if(!(t in tix)){tix[t]=types.length;types.push(t);}
   const g=CF_GROUPS.findIndex(x=>x.k===bizCorpKey(r));if(g===1)sp++;if(g===3)ref++;
   const key=`${m}|${tix[t]}|${g}`,c=map.get(key)||[m,tix[t],g,0,0,0];
   c[3]++;if(r.date)c[4]++;if(isContract(r))c[5]++;map.set(key,c);
  });
  years[y]={types,cells:[...map.values()],rows:(d?.records||[]).length,has:{status:true,type:true,meet:'date',sp:sp>0,ug:false,ref:ref>0}};
 });
 return {years,server:false};
}
const cfZero=()=>[0,0,0];
const cfAdd=(a,c)=>{a[0]+=c[3];a[1]+=c[4];a[2]+=c[5];};
/* months = null이면 그 해 전체 */
function cfSum(yd,months){
 const out={types:new Map(),groups:CF_GROUPS.map(cfZero),all:cfZero()};
 (yd?.cells||[]).forEach(c=>{
  if(months&&!months.includes(c[0]))return;
  const t=yd.types[c[1]];let row=out.types.get(t);
  if(!row){row={g:CF_GROUPS.map(cfZero),all:cfZero()};out.types.set(t,row);}
  cfAdd(row.g[c[2]],c);cfAdd(row.all,c);cfAdd(out.groups[c[2]],c);cfAdd(out.all,c);
 });
 return out;
}
const cfKnown=yd=>({meet:!!yd?.has?.meet,ctr:!!yd?.has?.status});
const cfN=(v,known=true)=>!known?'<span class="easy-dim">—</span>':v?i(v):'<span class="easy-dim">0</span>';
const cfR=(a,b,known=true)=>!known||!b?'<span class="easy-dim">—</span>':`${bizF(a/b*100)}%`;
function cfScope(yd){
 const h=yd?.has||{},modern=(yd?.types||[]).some(t=>/^발전사업 \(/.test(t));
 const tag=(cls,text)=>`<span class="${cls}">${esc(text)}</span>`;
 return [
  tag('ok','문의 ✓'),
  h.sp||h.ug?tag('ok',`법인 ✓ (${[h.sp?'SP':'',h.ug?'유지에스':''].filter(Boolean).join(' · ')} 번호)`):tag('part','법인: 그랜드썬 번호만'),
  h.ref?tag('ok','소개 ✓'):tag('no','소개 구분 ✗'),
  !h.type?tag('no','사업형태 ✗'):modern?tag('ok','사업형태 ✓'):tag('part','사업형태: 옛 분류'),
  h.meet==='date'?tag('ok','미팅 ✓ (미팅날짜)'):h.meet==='flag'?tag('part','미팅 △ (미팅자 칸 기재)'):tag('no','미팅 ✗'),
  h.status?tag('ok','계약 ✓ (진행 상태)'):tag('no','계약 ✗')
 ].join('');
}
function cfCards(sum,yd,groupsOn){
 const k=cfKnown(yd);
 const card=(name,color,v)=>`<div class="cf-card" style="--metric:${color}"><span>${esc(name)}</span><strong>${i(v[0])}<em>건 문의</em></strong><div class="cf-steps">`
  +`<p><b>미팅</b>${k.meet?`${i(v[1])}건 <small>문의의 ${cfR(v[1],v[0])}</small>`:'<small>자료 없음</small>'}</p>`
  +`<p><b>계약</b>${k.ctr?`${i(v[2])}건 <small>문의의 ${cfR(v[2],v[0])}${k.meet?` · 미팅의 ${cfR(v[2],v[1])}`:''}</small>`:'<small>자료 없음</small>'}</p></div></div>`;
 return `<div class="cf-cards">${groupsOn.map(gi=>card(CF_GROUPS[gi].name,CF_GROUPS[gi].color,sum.groups[gi])).join('')}${card('전체','#1c4f91',sum.all)}</div>`;
}
/* 공통 표: rows = [{label(html), g:[[문의,미팅,계약]×4], all, known, cls}] */
function cfTable(first,rows,groupsOn){
 const head1=`<tr><th rowspan="2">${esc(first)}</th>${groupsOn.map(gi=>`<th colspan="3" class="cf-gh" style="--tint:${CF_GROUPS[gi].tint};--c:${CF_GROUPS[gi].color}">${esc(CF_GROUPS[gi].name)}</th>`).join('')}<th colspan="5" class="cf-gh" style="--tint:#e6edf7;--c:#1c4f91">전체</th></tr>`;
 const sub=`<th class="cf-sub cf-first">문의</th><th class="cf-sub">미팅</th><th class="cf-sub">계약</th>`;
 const head2=`<tr>${groupsOn.map(()=>sub).join('')}${sub}<th class="cf-sub">미팅률</th><th class="cf-sub">계약률</th></tr>`;
 const three=(v,k)=>`<td class="cf-i">${cfN(v[0])}</td><td class="cf-m">${cfN(v[1],k.meet)}</td><td class="cf-c">${k.ctr&&v[2]?`<b>${i(v[2])}</b>`:cfN(v[2],k.ctr)}</td>`;
 const body=rows.map(r=>`<tr class="${r.cls||''}"><th scope="row">${r.label}</th>${groupsOn.map(gi=>three(r.g[gi],r.known)).join('')}${three(r.all,r.known)}<td class="cf-rate">${cfR(r.all[1],r.all[0],r.known.meet)}</td><td class="cf-rate">${cfR(r.all[2],r.all[0],r.known.ctr)}</td></tr>`).join('');
 return `<div class="v10-table cf-table"><table><thead>${head1}${head2}</thead><tbody>${body}</tbody></table></div>`;
}
function cfTypeTable(yd,sum,groupsOn,period){
 const known=cfKnown(yd);
 const types=[...sum.types].filter(([,r])=>r.all[0]>0).sort((a,b)=>(a[0]===CF_NONE)-(b[0]===CF_NONE)||b[1].all[0]-a[1].all[0]);
 if(!types.length)return v10Panel(`${period} 사업형태별 문의 · 미팅 · 계약`,'',v10Empty('이 기간에 접수된 문의가 없습니다.'));
 const rows=types.map(([t,r])=>({label:esc(t),g:r.g,all:r.all,known}));
 rows.push({label:'합계',g:sum.groups,all:sum.all,known,cls:'cf-total'});
 const modern=(yd.types||[]).some(t=>/^발전사업 \(/.test(t));
 return v10Panel(`${period} 사업형태별 문의 · 미팅 · 계약`,`법인마다 「문의 → 그중 미팅 → 그중 계약」 · 문의 접수월 기준(그 문의가 나중에 미팅 · 계약된 것까지) · 문의가 많은 순${yd.has?.type&&!modern?' · 이 해는 사업형태를 옛 분류로 적었습니다':''}${!yd.has?.type?' · 이 해 탭에는 사업형태 칸이 없습니다':''}`,cfTable('사업형태',rows,groupsOn));
}
function cfMonthTable(yd,groupsOn,y){
 const known=cfKnown(yd),months=[...new Set(yd.cells.map(c=>c[0]))].sort((a,b)=>a-b);
 if(!months.length)return '';
 const rows=BIZ_MONTHS.filter(m=>m<=months[months.length-1]).map(m=>{const s=cfSum(yd,[m]);return {label:`<button type="button" class="cf-pick" data-cf-month="${m}">${m}월</button>`,g:s.groups,all:s.all,known,cls:cfState.month===m?'cf-on':''};});
 const s=cfSum(yd,null);rows.push({label:'합계',g:s.groups,all:s.all,known,cls:'cf-total'});
 return v10Panel(`${y}년 월별 법인 문의 · 미팅 · 계약`,'문의 접수월 기준 · 월 이름을 누르면 위 사업형태 표가 그 달로 바뀝니다',cfTable('월',rows,groupsOn));
}
function cfYearTable(src,years,y){
 const groupsOn=CF_GROUPS.map((_,gi)=>gi).filter(gi=>years.some(v=>cfSum(src.years[v],null).groups[gi][0]>0));
 const rows=years.map(v=>{const yd=src.years[v],s=cfSum(yd,null),ms=[...new Set(yd.cells.map(c=>c[0]))].sort((a,b)=>a-b);
  const part=v===Number(v10Today().slice(0,4))&&ms.length?` (${bizRange(ms)})`:'';
  const h=yd.has||{},miss=[!h.type?'사업형태 ✗':'',h.meet==='flag'?'미팅 △':!h.meet?'미팅 ✗':'',!h.status?'계약 ✗':''].filter(Boolean).join(' · ');
  return {label:`<button type="button" class="cf-pick" data-cf-year="${v}">${v}년${part}</button>${miss?`<small>${esc(miss)}</small>`:''}`,g:s.groups,all:s.all,known:cfKnown(yd),cls:v===y?'cf-on':''};});
 return v10Panel('연도별 법인 문의 · 미팅 · 계약',`연도 탭마다 적힌 칸이 달라 확인할 수 있는 것만 셉니다(— = 그 해 탭에 칸이 없음) · 미팅 △ = 미팅자 칸이 일부만 적힌 해 · 연도를 누르면 위 표가 그 해로 바뀝니다`,cfTable('연도',rows,groupsOn));
}
function cfBody(){
 const src=cfSource(),years=Object.keys(src.years).filter(y=>/^20\d\d$/.test(y)&&src.years[y]?.cells?.length).map(Number).sort((a,b)=>a-b);
 if(!years.length)return v10Panel('법인별 문의미팅계약','',v10Empty('연도 탭 문의 자료가 없습니다. 왼쪽 아래 「새로고침」을 눌러 주세요.'));
 let y=cfState.year;if(!years.includes(y))y=years.includes(Number(DB.year))?Number(DB.year):years[years.length-1];cfState.year=y;
 const yd=src.years[y],months=[...new Set(yd.cells.map(c=>c[0]))].sort((a,b)=>a-b);
 if(cfState.month&&!months.includes(cfState.month))cfState.month=0;
 const sum=cfSum(yd,cfState.month?[cfState.month]:null),whole=cfSum(yd,null);
 const groupsOn=CF_GROUPS.map((_,gi)=>gi).filter(gi=>whole.groups[gi][0]>0);
 const period=cfState.month?`${y}년 ${cfState.month}월`:`${y}년 연간${months.length?` (${bizRange(months)})`:''}`;
 const note=src.server?'':'<p class="biz-scope">지금은 2025~2026년 문의 원장으로만 계산했습니다(유지에스 번호 제외). 배포 뒤 왼쪽 아래 「새로고침」을 누르면 2018년부터 모든 연도 탭을 읽습니다.</p>';
 const chips=`<div class="cf-controls"><div class="biz-chips" role="group" aria-label="연도">${years.map(v=>`<button type="button" data-cf-year="${v}" class="${v===y?'on':''}" style="--chip:#1c4f91">${v}년</button>`).join('')}</div>`
  +`<div class="biz-chips" role="group" aria-label="기간"><button type="button" data-cf-month="0" class="${cfState.month?'':'on'}" style="--chip:#2364d2">연간</button>${BIZ_MONTHS.map(m=>`<button type="button" data-cf-month="${m}" class="${cfState.month===m?'on':''}" style="--chip:#2364d2"${months.includes(m)?'':' disabled'}>${m}월</button>`).join('')}</div></div>`;
 return note+chips+`<p class="cf-scope"><b>${y}년 탭에서 확인되는 것</b>${cfScope(yd)}</p>`
  +`<h3 class="cf-period">${esc(period)}</h3>`+cfCards(sum,yd,groupsOn)+cfTypeTable(yd,sum,groupsOn,period)+cfMonthTable(yd,groupsOn,y)+cfYearTable(src,years,y);
}
function easyCorpFunnel(){
 return easyLead('법인별 문의미팅계약','어느 법인 · 어떤 사업형태에서 문의가 몇 건 들어왔고, 그중 미팅을 몇 건 갔고, 계약을 몇 건 했는지 연도별 · 월별로 봅니다. 위쪽 기간 선택 대신 아래 연도 · 월 버튼을 씁니다.','문의 접수월 기준')
  +`<div id="cfBox" class="cf-box">${cfBody()}</div>`;
}
if(!SECTIONS.some(s=>s.k==='corpFunnel'))SECTIONS.push({k:'corpFunnel',t:'법인별 문의미팅계약',g:'분석',basis:'cohort'});
Object.assign(VIEWS,{corpFunnel:easyCorpFunnel});
/* 연도 · 월 버튼은 이 상자만 다시 그려 화면이 위로 튀지 않게 한다 */
document.addEventListener('click',e=>{
 const y=e.target.closest?.('[data-cf-year]'),m=e.target.closest?.('[data-cf-month]');
 if(!y&&!m)return;
 const box=document.getElementById('cfBox');if(!box)return;
 if(y){cfState.year=Number(y.dataset.cfYear);cfState.month=0;}
 if(m){if(m.disabled)return;cfState.month=Number(m.dataset.cfMonth)||0;}
 box.innerHTML=cfBody();
 if(m&&m.classList.contains('cf-pick'))box.querySelector('.cf-period')?.scrollIntoView({block:'start',behavior:'smooth'});
});
