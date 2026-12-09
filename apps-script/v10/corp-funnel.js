/* 법인별 문의미팅계약 (02 문의 · 상담 > 법인별 문의미팅계약). 2026-11-30.
   자료: 서버 collectFunnelV10 — 모든 연도 탭(2018~)을 문의 접수월 × 사업형태 × 법인(그랜드썬 · SP · 유지에스 · 소개)으로 센 숫자.
   미팅 = 그 문의에 미팅날짜가 적힌 건(2024~; 2021~2023은 '미팅자/미팅' 칸 기재, 2018~2020은 칸 없음),
   계약 = 진행 상태에 '계약'(미계약 · 계약 취소 등 제외, 2018은 상태 칸 없음).
   2026 통계 시트 사업형태별 블록(BO~CH)의 미팅 · 계약 숫자와 같은 규칙이다.
   서버가 아직 funnel을 주지 않으면(배포 직후 캐시) 연도 탭 문의 원장(2025~, 유지에스 번호 제외)으로 같은 규칙을 계산한다. */
const CF_GROUPS=[{k:'gs',name:'그랜드썬',color:'#2364d2',tint:'#e8f0fe'},{k:'sp',name:'SP',color:'#7a4fc0',tint:'#f1ebfb'},{k:'ug',name:'UGS(유지에스)',color:'#0e7a55',tint:'#e3f5ee'},{k:'ref',name:'소개',color:'#c2477b',tint:'#fce8f0'}];
const CF_NONE='(사업형태 미기재)';
const cfState={year:null,month:0};
/* 문의 원장 줄(records) → 서버 funnel 과 같은 모양 {types, cells:[[월, 사업형태 번호, 법인 0~3, 문의, 미팅, 계약]], has}. 주차별은 그 주 줄만 넘긴다. */
function cfFromRecords(records){
 const types=[],tix={},map=new Map();let sp=0,ug=0,ref=0;
 (records||[]).forEach(r=>{
  const m=Number(r.cmo);if(!(m>=1&&m<=12))return;
  const t=txt(r.type)||CF_NONE;if(!(t in tix)){tix[t]=types.length;types.push(t);}
  const g=CF_GROUPS.findIndex(x=>x.k===bizCorpKey(r));if(g===1)sp++;if(g===2)ug++;if(g===3)ref++;
  const key=`${m}|${tix[t]}|${g}`,c=map.get(key)||[m,tix[t],g,0,0,0];
  c[3]++;if(r.date)c[4]++;if(isContract(r))c[5]++;map.set(key,c);
 });
 return {types,cells:[...map.values()],rows:(records||[]).length,has:{status:true,type:true,meet:'date',sp:sp>0,ug:ug>0,ref:ref>0}};
}
function cfSource(){
 const f=V10.payload?.funnel;
 if(f&&Object.keys(f).some(y=>/^20\d\d$/.test(y)&&f[y]?.cells))return {years:f,server:true};
 const years={};
 Object.entries(V10.payload?.yearData||{}).forEach(([y,d])=>{const yd=cfFromRecords(d?.records);yd.has.ug=false;years[y]=yd;});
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
/* 2026-11-30 추가: 법인 4칸(그랜드썬 · SP · UGS · 소개)은 해마다 늘 보여 준다(UGS가 0건이어도 칸 유지). */
const CF_ALL=[0,1,2,3];
/* 마케팅 = 소개가 아닌 묶음(그랜드썬 · SP · 유지에스), 소개 = 네 번째 묶음 */
const CF_MARKETING=[0,1,2],CF_REFERRAL=3;
const cfRate=(a,b)=>b?a/b*100:null;
/* 비율을 믿을 만한 최소 문의 수: 기간 문의의 1/300, 최소 10건 */
const cfMinN=total=>Math.max(10,Math.round(total/300));
/* 「최근 3년 합산」: 미팅날짜 · 상태 · 지금 사업형태 분류가 모두 있는 해(2024~) 중 마지막 3개 */
function cfRecent(src,years){return years.filter(y=>{const d=src.years[y],h=d?.has||{};return h.meet==='date'&&h.status&&(d.types||[]).some(t=>/^발전사업 \(/.test(t));}).slice(-3);}
function cfMerge(src,years){
 const types=[],tix={},cells=[],has={status:true,type:true,meet:'date',sp:false,ug:false,ref:false};
 years.forEach(y=>{const yd=src.years[y];(yd?.cells||[]).forEach(c=>{const t=yd.types[c[1]];if(!(t in tix)){tix[t]=types.length;types.push(t);}cells.push([c[0],tix[t],c[2],c[3],c[4],c[5]]);});['sp','ug','ref'].forEach(k=>{if(yd?.has?.[k])has[k]=true;});});
 return {types,cells,has,multi:years};
}
function cfCards(sum,yd){
 const k=cfKnown(yd),h=yd?.has||{};
 const none=gi=>gi===1&&!h.sp?'이 해에는 SP 번호가 없습니다':gi===2&&!h.ug?'이 해에는 UGS(U) 번호가 없습니다':gi===3&&!h.ref?'이 해 탭은 소개를 따로 적지 않았습니다':'이 기간 문의 없음';
 const card=(name,color,v,gi)=>`<div class="cf-card" style="--metric:${color}"><span>${esc(name)}</span><strong>${i(v[0])}<em>건 문의</em></strong><div class="cf-steps">`
  +(!v[0]?`<p><small>${none(gi)}</small></p>`:
   `<p><b>미팅</b>${k.meet?`${i(v[1])}건 <small>미팅률 ${cfR(v[1],v[0])}</small>`:'<small>자료 없음</small>'}</p>`
  +`<p><b>계약</b>${k.ctr?`${i(v[2])}건 <small>계약률 ${cfR(v[2],v[0])}${k.meet?` · 미팅의 ${cfR(v[2],v[1])}`:''}</small>`:'<small>자료 없음</small>'}</p>`)+`</div></div>`;
 return `<div class="cf-cards">${CF_ALL.map(gi=>card(CF_GROUPS[gi].name,CF_GROUPS[gi].color,sum.groups[gi],gi)).join('')}${card('전체','#1c4f91',sum.all,-1)}</div>`;
}
const cfGroupHead=(gi,span)=>`<th${span?` colspan="${span}"`:''} class="cf-gh" style="--tint:${CF_GROUPS[gi].tint};--c:${CF_GROUPS[gi].color}">${esc(CF_GROUPS[gi].name)}</th>`;
const cfAllHead=span=>`<th${span?` colspan="${span}"`:''} class="cf-gh" style="--tint:#e6edf7;--c:#1c4f91">전체</th>`;
/* 건수 표: rows = [{label(html), g:[[문의,미팅,계약]×4], all, known, cls}]
   2026-11-30: 미팅 · 계약 칸 아래 작은 글씨 = 문의 대비 %(미팅률 · 계약률).
   2026-12-01: 법인 칸 숫자 옆 괄호 = 그 줄 전체 중 이 법인 비중(예: 토지 문의 1,784건 중 그랜드썬 1,532건 = 85.9%). */
function cfTable(first,rows){
 const sub=`<th class="cf-sub cf-first">문의<small>(비중)</small></th><th class="cf-sub">미팅<small>(비중) · 미팅률</small></th><th class="cf-sub">계약<small>(비중) · 계약률</small></th>`;
 const subAll=`<th class="cf-sub cf-first">문의</th><th class="cf-sub">미팅<small>미팅률</small></th><th class="cf-sub">계약<small>계약률</small></th>`;
 /* 2026-12-09 사용자 요청: 「전체」 묶음을 그랜드썬 왼쪽(맨 앞)에 둔다. */
 const head=`<tr><th rowspan="2" class="cf-lab">${esc(first)}</th>${cfAllHead(3)}${CF_ALL.map(gi=>cfGroupHead(gi,3)).join('')}</tr><tr>${subAll}${CF_ALL.map(()=>sub).join('')}</tr>`;
 const share=(a,b)=>a&&b?`<span class="cf-sh">(${bizF(a/b*100)}%)</span>`:'';
 const rate=(label,a,b)=>b?`<small title="${label}">${bizF(a/b*100)}%</small>`:'';
 /* 「전체」 묶음 세 칸에는 cf-all을 붙여 옅은 바탕으로 구분한다(2026-12-09 표 다듬기). */
 const three=(v,k,t)=>{const all=t?'':' cf-all';return `<td class="cf-i${all}">${cfN(v[0])}${t?share(v[0],t[0]):''}</td>`
  +`<td class="cf-m${all}">${cfN(v[1],k.meet)}${k.meet&&t?share(v[1],t[1]):''}${k.meet?rate('미팅률',v[1],v[0]):''}</td>`
  +`<td class="cf-c${all}">${k.ctr&&v[2]?`<b>${i(v[2])}</b>`:cfN(v[2],k.ctr)}${k.ctr&&t?share(v[2],t[2]):''}${k.ctr?rate('계약률',v[2],v[0]):''}</td>`;};
 const body=rows.map(r=>`<tr class="${r.cls||''}"><th scope="row">${r.label}</th>${three(r.all,r.known,null)}${CF_ALL.map(gi=>three(r.g[gi],r.known,r.all)).join('')}</tr>`).join('');
 /* 2026-12-09: 첫 칸만 고정 너비, 나머지 15칸(법인 4 + 전체 × 문의·미팅·계약)은 똑같은 너비(table-layout:fixed). */
 return `<div class="v10-table cf-table cf-count-table"><table><colgroup><col class="cf-col-lab"><col span="15"></colgroup><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
const cfTypeRows=sum=>[...sum.types].filter(([,r])=>r.all[0]>0).sort((a,b)=>(a[0]===CF_NONE)-(b[0]===CF_NONE)||b[1].all[0]-a[1].all[0]);
function cfTypeTable(yd,sum,period){
 const known=cfKnown(yd),types=cfTypeRows(sum);
 if(!types.length)return v10Panel(`${period} 사업형태별 문의 · 미팅 · 계약`,'',v10Empty('이 기간에 접수된 문의가 없습니다.'));
 const rows=types.map(([t,r])=>({label:esc(t),g:r.g,all:r.all,known}));
 /* 2026-12-09 사용자 요청: 이 표는 합계 줄을 맨 위에 둔다(월별 · 연도별 법인 표는 그대로 맨 아래). */
 rows.unshift({label:'합계',g:sum.groups,all:sum.all,known,cls:'cf-total cf-total-top'});
 const modern=(yd.types||[]).some(t=>/^발전사업 \(/.test(t));
 return v10Panel(`${period} 사업형태별 문의 · 미팅 · 계약`,`법인마다 「문의 → 그중 미팅 → 그중 계약」 건수 · 괄호 = 그 줄 전체 중 이 법인 비중 · 아래 작은 글씨 = 미팅률 · 계약률(문의 대비) · 문의 접수월 기준(그 문의가 나중에 미팅 · 계약된 것까지) · 문의가 많은 순${yd.has?.type&&!modern?' · 이 해는 사업형태를 옛 분류로 적었습니다':''}${!yd.has?.type?' · 이 해 탭에는 사업형태 칸이 없습니다':''}`,cfTable('사업형태',rows));
}
/* 비율 칸: 계약률(굵게) · 미팅률 · 문의 수. 계약률이 높을수록 진한 초록, 표본이 적으면 흐리게 */
function cfRateCell(v,k,minN,max){
 if(!v[0])return '<td class="cf-rc"><span class="easy-dim">—</span></td>';
 const cr=k.ctr?cfRate(v[2],v[0]):null,mr=k.meet?cfRate(v[1],v[0]):null,few=v[0]<minN;
 const alpha=cr===null||!max||few?0:Math.min(.42,cr/max*.42);
 return `<td class="cf-rc${few?' cf-few':''}"${alpha?` style="background:rgba(14,122,85,${alpha.toFixed(3)})"`:''}>`
  +(k.ctr?`<b>계약 ${bizF(cr)}%</b>`:'')+(k.meet?`<span>미팅 ${bizF(mr)}%</span>`:'')+(!k.ctr&&!k.meet?'<span class="easy-dim">—</span>':'')
  +`<small>문의 ${i(v[0])}건${few?' · 표본 적음':''}</small></td>`;
}
const cfRateMax=(cells,k,minN)=>Math.max(0.0001,...cells.map(v=>k.ctr&&v[0]>=minN?cfRate(v[2],v[0]):0));
function cfRateTable(yd,sum,period){
 const k=cfKnown(yd);if(!k.ctr&&!k.meet)return '';
 const minN=cfMinN(sum.all[0]),types=cfTypeRows(sum);if(!types.length)return '';
 const max=cfRateMax(types.flatMap(([,r])=>[...r.g,r.all]).concat(sum.groups),k,minN);
 const row=(label,g,all,cls='')=>`<tr class="${cls}"><th scope="row">${label}</th>${g.map(v=>cfRateCell(v,k,minN,max)).join('')}${cfRateCell(all,k,minN,max)}</tr>`;
 const body=types.map(([t,r])=>row(esc(t),r.g,r.all)).join('')+row('합계',sum.groups,sum.all,'cf-total');
 return v10Panel(`${period} 사업형태 × 법인 미팅률 · 계약률`,`문의 대비 % · 칸마다 계약률(굵게) · 미팅률 · 문의 수 · 계약률이 높을수록 진한 초록 · 문의 ${minN}건 미만 칸은 표본이 적어 흐리게`,
  `<div class="v10-table cf-table cf-rate-table"><table><thead><tr><th>사업형태</th>${CF_ALL.map(gi=>cfGroupHead(gi)).join('')}${cfAllHead()}</tr></thead><tbody>${body}</tbody></table></div>`);
}
const CF_CLS={focus:['집중 유지','#0e7a55','계약률 평균 이상 · 문의 많음'],grow:['더 키울 곳','#2364d2','계약률 평균 이상인데 문의가 적음 → 문의를 늘리면 계약이 늘 곳'],filter:['문의만 많은 곳','#c2771b','문의는 많은데 계약으로 거의 안 이어짐(계약률 평균 미만) → 첫 상담에서 빨리 가려내기'],low:['후순위','#7d8896','문의도 적고 계약률도 평균 미만']};
/* 어디 문의에 집중할까: 법인 × 사업형태 칸을 계약률(계약 칸이 없는 해는 미팅률)로 순위 매기고 평균 · 물량 기준 4분류.
   2026-12-09: 긴 문장 목록을 액자(cfFocusFrames)로 바꿨다. 계산(cfFocusData) · 액자 · 순위표(cfFocusRank)를 나눠 통합 화면이 액자만 따로 쓴다. */
function cfFocusData(yd,sum){
 const k=cfKnown(yd);if(!k.ctr&&!k.meet)return null;
 const key=k.ctr?2:1,unit=k.ctr?'계약':'미팅',total=sum.all[0],avg=cfRate(sum.all[key],total)||0,minN=cfMinN(total),done=sum.all[key]||0;
 let segs=[];sum.types.forEach((r,t)=>{if(t!==CF_NONE)r.g.forEach((v,gi)=>{if(v[0])segs.push({t,gi,v});});});
 const typed=segs.length>0;if(!typed)segs=CF_ALL.map(gi=>({t:'',gi,v:sum.groups[gi]})).filter(s=>s.v[0]);
 const ok=segs.filter(s=>s.v[0]>=minN),vol=ok.length?ok.reduce((a,s)=>a+s.v[0],0)/ok.length:0;
 ok.forEach(s=>{s.rate=cfRate(s.v[key],s.v[0]);s.cls=s.rate>=avg&&s.v[key]>0?(s.v[0]>=vol?'focus':'grow'):(s.v[0]>=vol?'filter':'low');});
 ok.sort((a,b)=>b.rate-a.rate||b.v[0]-a.v[0]);
 const gl=CF_ALL.filter(gi=>sum.groups[gi][0]>=minN).map(gi=>({gi,r:cfRate(sum.groups[gi][key],sum.groups[gi][0])})).sort((a,b)=>b.r-a.r);
 const tl=typed?[...sum.types].filter(([t,r])=>t!==CF_NONE&&r.all[0]>=minN).map(([t,r])=>({t,n:r.all[0],r:cfRate(r.all[key],r.all[0])})):[];
 return {k,key,unit,total,avg,minN,done,segs,typed,ok,gl,tl};
}
const cfSegName=s=>`${CF_GROUPS[s.gi].name}${s.t?` · ${s.t}`:''}`;
function cfFocusFrames(d,sum){
 const {key,unit,ok,gl,tl,avg}=d,of=c=>ok.filter(s=>s.cls===c),dot=gi=>`<i class="easy-key" style="background:${CF_GROUPS[gi].color}"></i>`;
 /* 「그랜드썬 · 토지 계약 0건」처럼 보여도 같은 사업형태의 계약이 다른 묶음(주로 소개)에 잡혀 있으면 그 사실을 한 줄로 알려 준다(2026-12-09 "토지 계약 있지 않나" 질문). */
 const also=s=>{if(!s.t||s.v[key])return '';const r=sum.types.get(s.t),hit=r?CF_ALL.filter(gi=>gi!==s.gi&&r.g[gi]&&r.g[gi][key]>0):[];
  return hit.length?`<em class="pic-also">같은 사업형태 ${unit} ${i(hit.reduce((a,gi)=>a+r.g[gi][key],0))}건은 「${hit.map(gi=>esc(CF_GROUPS[gi].name)).join(' · ')}」 쪽에 있음</em>`:'';};
 const seg=s=>picRow({name:`${dot(s.gi)}${esc(cfSegName(s))}`,value:`${bizF(s.rate)}%`,sub:`문의 ${i(s.v[0])}건 → ${unit} ${i(s.v[key])}건${also(s)}`});
 const top=[];
 /* 법인별 계약률: 네모 100칸은 계약률이 1%도 안 되는 달에 한 칸도 안 칠해져 뜻이 안 통한다는 지적(2026-12-09)으로 뺐다.
    비율(%)과 「문의 N건 → 계약 M건」, 1위 대비 막대 길이로 보여 주고, 문의 수 1위와 비율 1위를 아래에 따로 적는다. */
 if(gl.length){
  const gs=gl.find(x=>x.gi===0),big=[...gl].sort((a,b)=>sum.groups[b.gi][0]-sum.groups[a.gi][0])[0],best=gl[0],bn=esc(CF_GROUPS[best.gi].name),gn=esc(CF_GROUPS[big.gi].name),maxR=Math.max(...gl.map(x=>x.r));
  const foot=!(maxR>0)?`이 기간 문의 중 아직 ${unit}으로 이어진 건이 없습니다`
   :big.gi===best.gi?`문의 수도, ${unit}으로 이어지는 비율도 1위는 <b>${bn}</b>`
   :`문의 수 1위는 ${gn}(${i(sum.groups[big.gi][0])}건)이지만, ${unit}으로 이어지는 비율 1위는 <b>${bn}</b>${gs&&best.gi!==0&&gs.r>0?` — 그랜드썬의 <b>${bizF(best.r/gs.r)}배</b>`:''}`;
  top.push(picFrame(`법인별 ${unit}률`,`문의가 ${unit}으로 이어진 비율 · 막대가 길수록 잘 이어지는 곳`,'#1c4f91',
   gl.map(x=>picRow({name:`${dot(x.gi)}${esc(CF_GROUPS[x.gi].name)}`,value:`${bizF(x.r)}%`,sub:`문의 ${i(sum.groups[x.gi][0])}건 → ${unit} ${i(sum.groups[x.gi][key])}건`,bar:maxR>0?x.r/maxR*100:0,color:CF_GROUPS[x.gi].color})),foot));
 }
 /* 2026-12-09 사용자 요청: 사업형태별 계약률도 「마케팅 · 소개」로 나눠 보여 준다. 마케팅 = 소개가 아닌 문의(그랜드썬 · SP · 유지에스), 소개 = 진행 칸에 '소개'가 적힌 문의.
    사업형태 줄에는 합계(문의 N건 → 계약 M건)를 적어 토지처럼 비율이 0.1%여도 계약이 몇 건인지 바로 보이게 한다. */
 if(tl.length){const best=[...tl].sort((a,b)=>b.r-a.r)[0],big=[...tl].sort((a,b)=>b.n-a.n)[0];
  const part=(name,color,n,c)=>`<span class="pic-split-row"><b><i class="easy-key" style="background:${color}"></i>${name}</b><em>${n?`${bizF(cfRate(c,n))}%`:'—'}</em><span>${n?`문의 ${i(n)}건 → ${unit} ${i(c)}건`:'문의 없음'}</span></span>`;
  const row=(x,tag)=>{const r=sum.types.get(x.t),mk=CF_MARKETING.reduce((a,gi)=>[a[0]+r.g[gi][0],a[1]+r.g[gi][key]],[0,0]),rf=r.g[CF_REFERRAL];
   return picRow({name:esc(x.t),value:`${bizF(x.r)}%`,sub:`문의 ${i(x.n)}건 → ${unit} ${i(r.all[key])}건 · ${tag}`,extra:`<div class="pic-split">${part('마케팅',EASY_SRC.마케팅,mk[0],mk[1])}${part('소개',EASY_SRC.소개,rf[0],rf[key])}</div>`});};
  const rows=[row(best,`${unit}률이 가장 높은 곳`)];
  if(big.t!==best.t)rows.push(row(big,'문의가 가장 많은 곳'));
  top.push(picFrame(`사업형태별 ${unit}률`,'마케팅 · 소개로 나눠 봄 (마케팅 = 소개가 아닌 문의)','#5b6b7d',rows,`전체 평균 <b>${bizF(avg)}%</b>`));}
 /* 2026-12-09 사용자 요청: 「더 키울 곳」 액자는 빼고, 네 장(법인별 계약률 · 사업형태별 계약률 · 집중 유지 · 문의만 많은 곳)을 한 줄에 놓는다. (순위표의 「더 키울 곳」 분류는 그대로) */
 const act=[['focus','집중 유지',`${unit}도 잘 되고 문의도 많은 곳`,of('focus')],['filter','문의만 많은 곳',`문의는 많은데 ${unit}으로 거의 안 이어지는 곳 → 첫 상담에서 빨리 가려내기`,of('filter').sort((a,b)=>b.v[0]-a.v[0])]]
  .map(([c,title,note,list])=>picFrame(title,note,CF_CLS[c][1],list.slice(0,3).map(seg)));
 return picGrid([...top,...act]);
}
function cfFocusRank(d){
 const {k,key,unit,total,avg,done,ok,minN}=d,maxR=Math.max(0.0001,...ok.map(s=>s.rate));
 const rows=ok.slice(0,15).map((s,ix)=>{const [cn,cc]=CF_CLS[s.cls];
  return `<tr><td class="cf-rank">${ix+1}</td><td><span class="cf-badge" style="--b:${cc}">${cn}</span></td><th scope="row"><i class="easy-key" style="background:${CF_GROUPS[s.gi].color}"></i>${esc(CF_GROUPS[s.gi].name)}${s.t?`<small>${esc(s.t)}</small>`:''}</th>`
   +`<td>${i(s.v[0])}<small>문의의 ${bizF(s.v[0]/total*100)}%</small></td>`
   +`<td>${k.meet?`${i(s.v[1])}<small>미팅률 ${bizF(cfRate(s.v[1],s.v[0]))}%</small>`:'<span class="easy-dim">—</span>'}</td>`
   +`<td>${k.ctr?`<b>${i(s.v[2])}</b><small>계약률 ${bizF(cfRate(s.v[2],s.v[0]))}%</small>`:'<span class="easy-dim">—</span>'}</td>`
   +`<td>${k.ctr&&k.meet&&s.v[1]?`${bizF(cfRate(s.v[2],s.v[1]))}%`:'<span class="easy-dim">—</span>'}</td>`
   +`<td>${done?`${bizF(s.v[key]/done*100)}%`:'<span class="easy-dim">—</span>'}</td>`
   +`<td class="cf-bar-cell"><div class="cf-bar"><i style="width:${(s.rate/maxR*100).toFixed(1)}%;background:${cc}"></i></div><b>${bizF(s.rate)}건</b><small>평균의 ${avg?bizF(s.rate/avg):'—'}배</small></td></tr>`;}).join('');
 const table=ok.length?`<div class="v10-table cf-table cf-focus-table"><table><thead><tr><th>순위</th><th>분류</th><th>법인 · 사업형태</th><th>문의</th><th>미팅</th><th>계약</th><th>미팅→계약</th><th>전체 ${unit} 중 비중</th><th>문의 100건당 ${unit}</th></tr></thead><tbody>${rows}</tbody></table></div>`:v10Empty(`문의 ${minN}건 이상인 칸이 없어 순위를 매기지 않았습니다.`);
 return `<p class="cf-legend">${Object.values(CF_CLS).map(([n,c,t])=>`<span><i style="background:${c}"></i><b>${n}</b> ${t}</span>`).join('')}</p>${table}`;
}
const CF_PARTIAL='<p class="v10-note">올해 최근 몇 달 문의는 아직 미팅 · 계약이 진행 중이라 비율이 낮게 나옵니다. 「최근 3년 합산」으로 함께 보세요.</p>';
const cfFocusSub=d=>{const hidden=d.segs.length-d.ok.length;return `${d.typed?'법인 × 사업형태':'법인'}별 ${d.unit}률(문의 100건당 ${d.unit})이 높은 순 · 문의 ${d.minN}건 이상인 칸만${hidden>0?` (${hidden}칸 제외)`:''} · 전체 평균 ${bizF(d.avg)}%`;};
function cfFocus(yd,sum,label,partial){
 const title=`어디 문의에 집중할까 · ${label}`,d=cfFocusData(yd,sum);
 if(!d)return v10Panel(title,'',v10Empty('이 해 탭에는 미팅 · 계약 칸이 없어 전환율을 계산할 수 없습니다. 다른 연도나 「최근 3년 합산」을 눌러 보세요.'));
 return v10Panel(title,cfFocusSub(d),cfFocusFrames(d,sum)+(partial?CF_PARTIAL:'')+cfFocusRank(d));
}
function cfMonthTable(yd,y){
 const known=cfKnown(yd),months=[...new Set(yd.cells.map(c=>c[0]))].sort((a,b)=>a-b);
 if(!months.length)return '';
 const rows=BIZ_MONTHS.filter(m=>m<=months[months.length-1]).map(m=>{const s=cfSum(yd,[m]);return {label:`<button type="button" class="cf-pick" data-cf-month="${m}">${m}월</button>`,g:s.groups,all:s.all,known,cls:cfState.month===m?'cf-on':''};});
 const s=cfSum(yd,null);rows.push({label:'합계',g:s.groups,all:s.all,known,cls:'cf-total'});
 return v10Panel(`${y}년 월별 법인 문의 · 미팅 · 계약`,'괄호 = 그 달 전체 중 이 법인 비중 · 아래 작은 글씨 = 미팅률 · 계약률(문의 대비) · 문의 접수월 기준 · 월 이름을 누르면 위 표들이 그 달로 바뀝니다',cfTable('월',rows));
}
function cfYearLabel(src,v){
 const yd=src.years[v],ms=[...new Set(yd.cells.map(c=>c[0]))].sort((a,b)=>a-b),h=yd.has||{};
 const part=v===Number(v10Today().slice(0,4))&&ms.length?` (${bizRange(ms)})`:'';
 const miss=[!h.type?'사업형태 ✗':'',h.meet==='flag'?'미팅 △':!h.meet?'미팅 ✗':'',!h.status?'계약 ✗':''].filter(Boolean).join(' · ');
 return `<button type="button" class="cf-pick" data-cf-year="${v}">${v}년${part}</button>${miss?`<small>${esc(miss)}</small>`:''}`;
}
function cfYearTable(src,years,sel,recent=[]){
 const rows=years.map(v=>{const yd=src.years[v],s=cfSum(yd,null);return {label:cfYearLabel(src,v),g:s.groups,all:s.all,known:cfKnown(yd),cls:v===sel?'cf-on':''};});
 if(recent.length>1){const yd=cfMerge(src,recent),s=cfSum(yd,null);rows.push({label:`<button type="button" class="cf-pick" data-cf-year="recent">${recent[0]}~${recent[recent.length-1]}년 합산</button>`,g:s.groups,all:s.all,known:cfKnown(yd),cls:`cf-total${sel==='recent'?' cf-on':''}`});}
 return v10Panel('연도별 법인 문의 · 미팅 · 계약',`괄호 = 그 해 전체 중 이 법인 비중 · 아래 작은 글씨 = 미팅률 · 계약률(문의 대비) · 연도 탭마다 적힌 칸이 달라 확인할 수 있는 것만 셉니다(— = 그 해 탭에 칸이 없음) · 미팅 △ = 미팅자 칸이 일부만 적힌 해 · 올해는 최근 문의가 아직 진행 중이라 비율이 낮게 나올 수 있음 · 연도를 누르면 위 표가 그 해로 바뀝니다`,cfTable('연도',rows));
}
function cfBody(){
 const src=cfSource(),years=Object.keys(src.years).filter(y=>/^20\d\d$/.test(y)&&src.years[y]?.cells?.length).map(Number).sort((a,b)=>a-b);
 if(!years.length)return v10Panel('법인별 문의미팅계약','',v10Empty('연도 탭 문의 자료가 없습니다. 왼쪽 아래 「새로고침」을 눌러 주세요.'));
 const recent=cfRecent(src,years),multi=cfState.year==='recent'&&recent.length>1;
 let y=cfState.year;
 if(!multi){if(!years.includes(y))y=years.includes(Number(DB.year))?Number(DB.year):years[years.length-1];cfState.year=y;}
 const yd=multi?cfMerge(src,recent):src.years[y],months=multi?[]:[...new Set(yd.cells.map(c=>c[0]))].sort((a,b)=>a-b);
 if(cfState.month&&!months.includes(cfState.month))cfState.month=0;
 const sum=cfSum(yd,cfState.month?[cfState.month]:null);
 const label=multi?`${recent[0]}~${recent[recent.length-1]}년 합산`:cfState.month?`${y}년 ${cfState.month}월`:`${y}년 연간${months.length?` (${bizRange(months)})`:''}`;
 const partial=!multi&&y===Number(v10Today().slice(0,4));
 const note=src.server?'':'<p class="biz-scope">지금은 2025~2026년 문의 원장으로만 계산했습니다(UGS 번호 제외). 배포 뒤 왼쪽 아래 「새로고침」을 누르면 2018년부터 모든 연도 탭과 UGS를 읽습니다.</p>';
 const chips=`<div class="cf-controls"><div class="biz-chips" role="group" aria-label="연도">${years.map(v=>`<button type="button" data-cf-year="${v}" class="${!multi&&v===y?'on':''}" style="--chip:#1c4f91">${v}년</button>`).join('')}${recent.length>1?`<button type="button" data-cf-year="recent" class="${multi?'on':''}" style="--chip:#0e7a55">최근 ${recent.length}년 합산 (${recent[0]}~${recent[recent.length-1]})</button>`:''}</div>`
  +`<div class="biz-chips" role="group" aria-label="기간"><button type="button" data-cf-month="0" class="${cfState.month?'':'on'}" style="--chip:#2364d2">연간</button>${BIZ_MONTHS.map(m=>`<button type="button" data-cf-month="${m}" class="${cfState.month===m?'on':''}" style="--chip:#2364d2"${months.includes(m)?'':' disabled'}>${m}월</button>`).join('')}</div></div>`;
 return note+chips+`<p class="cf-scope"><b>${multi?`${esc(label)} (같은 양식 ${recent.length}년)`:`${y}년 탭`}에서 확인되는 것</b>${cfScope(yd)}</p>`
  +`<h3 class="cf-period">${esc(label)}</h3>`+cfCards(sum,yd)+cfFocus(yd,sum,label,partial)+cfRateTable(yd,sum,label)+cfTypeTable(yd,sum,label)
  +(multi?'':cfMonthTable(yd,y))+cfYearTable(src,years,multi?'recent':y,recent);
}
function easyCorpFunnel(){
 return easyLead('법인별 문의미팅계약','어느 법인 · 어떤 사업형태에서 문의가 몇 건 들어왔고, 그중 미팅을 몇 건 갔고, 계약을 몇 건 했는지 — 미팅률 · 계약률(%)과 어디 문의에 집중할지까지 봅니다. 위쪽 기간 선택 대신 아래 연도 · 월 버튼을 씁니다.','문의 접수월 기준')
  +`<div id="cfBox" class="cf-box">${cfBody()}</div>`;
}
if(!SECTIONS.some(s=>s.k==='corpFunnel'))SECTIONS.push({k:'corpFunnel',t:'법인별 문의미팅계약',g:'분석',basis:'cohort'});
/* 연도 · 월 버튼은 이 상자만 다시 그려 화면이 위로 튀지 않게 한다 */
document.addEventListener('click',e=>{
 const y=e.target.closest?.('[data-cf-year]'),m=e.target.closest?.('[data-cf-month]');
 if(!y&&!m)return;
 const box=document.getElementById('cfBox');if(!box)return;
 if(y){cfState.year=y.dataset.cfYear==='recent'?'recent':Number(y.dataset.cfYear);cfState.month=0;}
 if(m){if(m.disabled)return;cfState.month=Number(m.dataset.cfMonth)||0;}
 box.innerHTML=cfBody();
 if(m&&m.classList.contains('cf-pick')||y&&y.classList.contains('cf-pick'))box.querySelector('.cf-period')?.scrollIntoView({block:'start',behavior:'smooth'});
});

/* ===== 사업형태 · 법인 (통합 화면) — 2026-12-09 사용자 요청: 「사업형태」와 「법인별 문의미팅계약」이 겹치니 하나로 =====
   위쪽 = 조회 바의 기간([년도별 | 분기별 | 월별 | 주차별])을 따르는 요약: 법인 카드 → 한눈에 보는 경향(액자) → 어디 문의에 집중할까(액자) → 사업형태 × 법인 표 → 추이.
   아래쪽 = 접어 둔 자세한 표(예전 두 화면의 표가 그대로 들어 있다 · 지난 연도 · 최근 3년 합산 포함).
   위쪽 숫자는 모두 연도 탭 문의 원장 한 가지 자료로 센다(서버 funnel · 주차별은 문의 원장 줄의 접수일 월~금). */
const mixState={focus:'period',open:{}};
const mixModern=yd=>(yd?.types||[]).some(t=>/^발전사업 \(/.test(t));
/* 사업형태별 문의 수. parts = [[연도 자료, 달 목록|null], …] · 사업형태 미기재는 뺀다. */
function mixTypes(parts){
 const map=new Map();let total=0;
 parts.forEach(([yd,months])=>(yd?.cells||[]).forEach(c=>{if(months&&!months.includes(c[0]))return;const t=yd.types[c[1]];if(!t||t===CF_NONE||!c[3])return;map.set(t,(map.get(t)||0)+c[3]);total+=c[3];}));
 return {map,total,share:t=>total?(map.get(t)||0)/total*100:null,ranked:[...map].sort((a,b)=>b[1]-a[1]).map(x=>x[0])};
}
/* 지금 보는 기간과 견줄 기간: base = 바로 앞(주 = 직전 4주, 월 = 직전 3개월, 분기 = 직전 분기, 연 = 전년), last = 작년 같은 기간. */
function mixScope(){
 const src=cfSource(),years=Object.keys(src.years).filter(y=>/^20\d\d$/.test(y)&&src.years[y]?.cells?.length).map(Number).sort((a,b)=>a-b);
 const year=Number(DB.year),unit=typeof cwUnit==='function'?cwUnit('bizType'):'month',partial=year===Number(v10Today().slice(0,4)),out={src,years,year,unit,partial,base:null,last:null};
 if(unit==='week'){
  const week=cwSelected(year),range=cwRange(year,week),all=cwLedger(V10.payload,year)||[],pick=w=>{const r=cwRange(year,w);return cfFromRecords(all.filter(x=>x.inquiryDate>=r.start&&x.inquiryDate<=r.end));};
  const yd=pick(week),first=Math.max(1,week-4);
  if(week>1)out.base={label:`직전 ${week-first}주(${first}~${week-1}주차)`,short:'직전',parts:Array.from({length:week-first},(_,n)=>[pick(first+n),null])};
  return Object.assign(out,{week,range,records:all,yd,months:null,sum:cfSum(yd,null),label:`${year}년 ${week}주차`});
 }
 const yd=src.years[year]||{types:[],cells:[],rows:0,has:{}},prev=src.years[year-1],same=prev&&mixModern(prev)===mixModern(yd),full=unit==='year',ms=full?null:selMonths();
 if(full){if(same)out.base={label:`${year-1}년${partial?' 같은 기간':''}`,short:`${year-1}년`,parts:[[prev,partial?[...new Set(yd.cells.map(c=>c[0]))]:null]]};}
 else if(ms.length){
  const n=Math.min(12,ms.length===1?3:ms.length),cur=[],old=[];for(let k=n;k>=1;k--){const m=ms[0]-k;if(m>=1)cur.push(m);else old.push(m+12);}
  const parts=[];if(old.length&&same)parts.push([prev,old]);if(cur.length)parts.push([yd,cur]);
  if(parts.length)out.base={label:`직전 ${n}개월(${[old.length&&same?`${year-1}년 ${bizRange(old)}`:'',cur.length?bizRange(cur):''].filter(Boolean).join(' · ')})`,short:'직전',parts};
  if(same)out.last={label:`${year-1}년 같은 기간`,parts:[[prev,ms]]};
 }
 return Object.assign(out,{yd,months:ms,sum:cfSum(yd,ms),label:full?`${year}년 연간`:`${year}년 ${periodLabel()}`});
}
/* 한눈에 보는 경향(문의): 가장 많은 문의 · 늘어난 문의 · 줄어든 문의 · 작년과 비교 — 액자 4장 + 한 줄 요약. */
/* 2026-12-09 사용자 요청: 제목을 「2026년 12월 한눈에 보는 경향」처럼 기간과 합치고, 액자 바로 아래에 법인 카드(문의 → 미팅 → 계약)를 붙인다. data-hx-period = 한글 회의자료 제목에 쓰는 기간. */
function mixInquiryPanel(sc){
 const now=mixTypes([[sc.yd,sc.months]]),title=`${sc.label} 한눈에 보는 경향`,when=sc.unit==='week'?`${cwLabel(sc.range.start,sc.range.end)} 월~금 · `:'';
 const cards=`<div class="mix-cards" data-hx-period="${esc(sc.label)}">${cfCards(sc.sum,sc.yd)}</div>`;
 if(!now.total)return v10Panel(title,`${when}연도 탭 문의 원장`,v10Empty('이 기간에 사업형태가 적힌 문의가 없습니다.')+cards);
 const top=now.ranked.slice(0,3),max=now.share(top[0])||1,arrow=d=>d>=0.05?'▲ ':d<=-0.05?'▼ ':'',tone=d=>d>=0.05?'up':d<=-0.05?'down':'';
 const frames=[picFrame('가장 많이 들어온 문의',`${esc(sc.label)} · 문의 ${i(now.total)}건`,'#1c4f91',top.map((t,ix)=>picRow({rank:ix+1,name:esc(t),value:bizP(now.share(t)),sub:`${i(now.map.get(t))}건`,bar:now.share(t)/max*100,color:bizColor(t,ix)})))];
 let up=[],down=[];
 const base=sc.base?mixTypes(sc.base.parts):null;
 if(base&&base.total){
  const moves=[...new Set([...now.ranked,...base.ranked])].map(t=>{const cur=now.share(t)||0,was=base.share(t)||0;return {t,cur,was,d:cur-was};}).filter(x=>Math.max(x.cur,x.was)>=2);
  up=moves.filter(x=>x.d>=0.5).sort((a,b)=>b.d-a.d).slice(0,3);down=moves.filter(x=>x.d<=-0.5).sort((a,b)=>a.d-b.d).slice(0,3);
  const row=x=>picRow({name:esc(x.t),value:bizP(x.cur),sub:`${esc(sc.base.short)} ${bizP(x.was)} <span class="biz-delta ${tone(x.d)}">${arrow(x.d)}${bizF(Math.abs(x.d))}p</span>`});
  frames.push(picFrame('늘어난 문의 ▲',`${esc(sc.base.label)}보다 비율이 오른 곳`,'#c8442f',up.map(row)),picFrame('줄어든 문의 ▼',`${esc(sc.base.label)}보다 비율이 내린 곳`,'#2364d2',down.map(row)));
 }
 const last=sc.last?mixTypes(sc.last.parts):null;
 if(last&&last.total)frames.push(picFrame('작년과 비교',`${esc(sc.last.label)} → 지금`,'#5b6b7d',top.map(t=>{const cur=now.share(t)||0,was=last.share(t)||0,d=cur-was;return picRow({name:esc(t),value:bizP(cur),sub:`작년 ${bizP(was)} <span class="biz-delta ${tone(d)}">${arrow(d)}${bizF(Math.abs(d))}p</span>`});})));
 const ten=Math.round(now.share(top[0])/10);
 /* 한 줄 요약은 이 칸에서 가장 중요한 말이라 눈에 띄게 강조한다(「핵심」 꼬리표 + 굵은 글씨 + 형광펜 · 2026-12-09 사용자 요청). */
 const say=`<p class="pic-say"><span class="pic-say-tag">핵심</span>문의 10건 중 <b>${ten>=1?`약 ${ten}건`:'1건 미만'}</b>이 <b>${esc(top[0])}</b>입니다${up[0]?` · 요즘 늘어나는 곳은 <b>${esc(up[0].t)}</b>`:''}${down[0]?` · 줄어드는 곳은 <b>${esc(down[0].t)}</b>`:''}</p>`;
 return v10Panel(title,`${when}연도 탭 문의 원장 · 비율 = 사업형태가 적힌 문의 ${i(now.total)}건 대비 · 아래 카드 = 법인별 문의 → 미팅 → 계약`,say+picGrid(frames)+cards);
}
/* 어디 문의에 집중할까(계약): 기준을 [고른 기간 | 올해 연간 | 최근 3년 합산] 중에 고른다. 주차별도 그 주를 고를 수 있다(2026-12-09 사용자 요청 — 건수가 적으면 안내 문구가 붙는다). */
function mixFocusPanel(sc){
 const recent=cfRecent(sc.src,sc.years),opts=[];
 opts.push(['period',sc.label]);
 if(sc.unit!=='year'&&sc.src.years[sc.year])opts.push(['year',`${sc.year}년 연간`]);
 if(recent.length>1)opts.push(['recent',`최근 ${recent.length}년 합산 (${recent[0]}~${recent[recent.length-1]})`]);
 if(!opts.length)return '';
 const mode=opts.some(o=>o[0]===mixState.focus)?mixState.focus:opts[0][0],label=opts.find(o=>o[0]===mode)[1];
 const yd=mode==='recent'?cfMerge(sc.src,recent):mode==='year'?sc.src.years[sc.year]:sc.yd,sum=mode==='period'?sc.sum:cfSum(yd,null),d=cfFocusData(yd,sum),title=`어디 문의에 집중할까 · ${label}`;
 const chips=opts.length>1?`<div class="biz-chips mix-chips" role="group" aria-label="분석 기준">${opts.map(([k,t])=>`<button type="button" data-mix-focus="${k}" class="${k===mode?'on':''}" style="--chip:#1c4f91">${esc(t)}</button>`).join('')}</div>`:'';
 if(!d)return v10Panel(title,'',chips+v10Empty('이 기간에는 미팅 · 계약 칸이 없어 전환율을 계산할 수 없습니다.'));
 const few=mode==='period'&&d.done<5?`<p class="v10-note">이 기간은 ${d.unit}이 ${i(d.done)}건이라 순위가 쉽게 바뀝니다. 위 「${sc.year}년 연간」이나 「최근 3년 합산」을 눌러 함께 보세요.</p>`:'';
 return v10Panel(title,cfFocusSub(d),chips+cfFocusFrames(d,sum)+few+(mode!=='recent'&&sc.partial&&!few?CF_PARTIAL:''));
}
/* 추이: 월 단위는 사업형태 추이 그래프(눌러서 켜고 끄기), 주차별은 가로로 긴 주차 그래프(문의가 많은 사업형태 3개). */
function mixTrend(sc){
 if(sc.unit!=='week'){const data=bizYear(DB.year);return data.last?`<div id="bizTrendBox" class="biz-box">${bizTrend(data)}</div>`:'';}
 const year=sc.year,nowWeek=sc.partial?cwThisWeek(year):0,last=Math.max(sc.week,nowWeek||cwWeekCount(year)),one=Date.parse(cwWeekOne(year)),weeks=Array.from({length:last},()=>new Map()),tot=new Map();
 sc.records.forEach(r=>{const t=txt(r.type);if(!t||!r.inquiryDate)return;const d=Math.round((Date.parse(r.inquiryDate)-one)/864e5),w=Math.floor(d/7);if(d<0||w>=last||d%7>4)return;weeks[w].set(t,(weeks[w].get(t)||0)+1);tot.set(t,(tot.get(t)||0)+1);});
 const top=[...tot].sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);if(!top.length)return '';
 return cwWideLine('주차별 사업형태 문의',`1~${last}주차 · 문의가 많은 사업형태 3개 · 연도 탭 문의 원장 접수일 · 월~금`,weeks.map((_,n)=>{const r=cwRange(year,n+1);return {week:n+1,period:cwLabel(r.start,r.end)};}),top.map((t,ix)=>({name:t,color:bizColor(t,ix),values:weeks.map(m=>m.get(t)||0)})),{week:sc.week,now:nowWeek});
}
/* 접는 묶음: 닫혀 있어도 내용은 그려 둔다(한글 회의자료를 만들 때 잠깐 펴서 읽는다 — hxBuildView). 펼친 상태는 화면을 다시 그려도 유지. */
const mixFold=(key,title,note,body,attrs='')=>`<section class="mix-fold${mixState.open[key]?' open':''}"${attrs}><button type="button" class="mix-fold-head" data-mix-toggle="${key}" aria-expanded="${mixState.open[key]?'true':'false'}"><b>${esc(title)}</b><small>${esc(note)}</small><span class="mix-fold-act">${mixState.open[key]?'접기':'펼쳐 보기'}</span></button><div class="mix-fold-body">${body}</div></section>`;
function mixView(){
 const sc=mixScope(),data=bizYear(DB.year);
 const lead=easyLead('어떤 문의가 들어오고, 어디서 계약이 나오나요?','사업형태와 법인(그랜드썬 · SP · UGS · 소개)별로 문의 → 미팅 → 계약을 한 화면에서 봅니다. 위 [년도별 | 분기별 | 월별 | 주차별] 버튼으로 기간을 바꿉니다.',sc.unit==='week'?'문의 접수일 기준':'문의 접수월 기준');
 if(!sc.years.length&&!data.last)return lead+v10Panel('사업형태 · 법인','',v10Empty('연도 탭 문의 자료가 없습니다. 왼쪽 아래 「새로고침」을 눌러 주세요.'));
 const notes=(sc.src.server?'':'<p class="biz-scope">지금은 2025~2026년 문의 원장으로만 계산했습니다(UGS 번호 제외). 배포 뒤 왼쪽 아래 「새로고침」을 누르면 2018년부터 모든 연도 탭과 UGS를 읽습니다.</p>')
  +(v10Scoped()?'<p class="biz-scope">위쪽 필터(담당자 · 유입 · 법인 등)는 이 화면에 적용되지 않습니다. 부서 전체 문의 기준입니다.</p>':'');
 const ms=selMonths();
 const foldBiz=data.last?mixFold('biz','사업형태 자세한 표','통계 시트 기준 · 선택 기간 표 · 월별 건수와 비율 · 사업형태 하나만 보기 · 연도 비교',bizDetail(data,ms,bizSum(data,ms),sc.unit==='week')):'';
 const foldCorp=sc.years.length?mixFold('corp','법인별 자세한 표 · 지난 연도','연도 · 월을 직접 골라 보기(2018년~) · 최근 3년 합산 · 계약률 표 · 집중 순위표 · 월별 · 연도별 법인 표',`<div id="cfBox" class="cf-box">${cfBody()}</div>`,' data-hwpx-skip'):'';
 return lead+notes+mixInquiryPanel(sc)+`<div id="mixFocusBox">${mixFocusPanel(sc)}</div>`+cfTypeTable(sc.yd,sc.sum,sc.label)+mixTrend(sc)+foldBiz+foldCorp;
}
{const s=SECTIONS.find(x=>x.k==='bizType');if(s)s.t='사업형태 · 법인';}
Object.assign(VIEWS,{bizType:mixView,corpFunnel:mixView});
if(state.sect==='corpFunnel')state.sect='bizType'; /* 예전 「법인별 문의미팅계약」 화면은 통합 화면으로 */
document.addEventListener('click',e=>{
 const t=e.target.closest?.('[data-mix-toggle]'),f=e.target.closest?.('[data-mix-focus]');
 if(t){const sec=t.closest('.mix-fold'),open=!sec.classList.contains('open'),act=t.querySelector('.mix-fold-act');sec.classList.toggle('open',open);t.setAttribute('aria-expanded',String(open));if(act)act.textContent=open?'접기':'펼쳐 보기';mixState.open[t.dataset.mixToggle]=open;return;}
 if(f){mixState.focus=f.dataset.mixFocus;const box=document.getElementById('mixFocusBox');if(box)box.innerHTML=mixFocusPanel(mixScope());}
});
