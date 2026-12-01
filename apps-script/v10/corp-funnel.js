/* 법인별 문의미팅계약 (02 문의 · 상담 > 법인별 문의미팅계약). 2026-11-30.
   자료: 서버 collectFunnelV10 — 모든 연도 탭(2018~)을 문의 접수월 × 사업형태 × 법인(그랜드썬 · SP · 유지에스 · 소개)으로 센 숫자.
   미팅 = 그 문의에 미팅날짜가 적힌 건(2024~; 2021~2023은 '미팅자/미팅' 칸 기재, 2018~2020은 칸 없음),
   계약 = 진행 상태에 '계약'(미계약 · 계약 취소 등 제외, 2018은 상태 칸 없음).
   2026 통계 시트 사업형태별 블록(BO~CH)의 미팅 · 계약 숫자와 같은 규칙이다.
   서버가 아직 funnel을 주지 않으면(배포 직후 캐시) 연도 탭 문의 원장(2025~, 유지에스 번호 제외)으로 같은 규칙을 계산한다. */
const CF_GROUPS=[{k:'gs',name:'그랜드썬',color:'#2364d2',tint:'#e8f0fe'},{k:'sp',name:'SP',color:'#7a4fc0',tint:'#f1ebfb'},{k:'ug',name:'UGS(유지에스)',color:'#0e7a55',tint:'#e3f5ee'},{k:'ref',name:'소개',color:'#c2477b',tint:'#fce8f0'}];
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
/* 2026-11-30 추가: 법인 4칸(그랜드썬 · SP · UGS · 소개)은 해마다 늘 보여 준다(UGS가 0건이어도 칸 유지). */
const CF_ALL=[0,1,2,3];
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
 const head=`<tr><th rowspan="2" class="cf-lab">${esc(first)}</th>${CF_ALL.map(gi=>cfGroupHead(gi,3)).join('')}${cfAllHead(3)}</tr><tr>${CF_ALL.map(()=>sub).join('')}${subAll}</tr>`;
 const share=(a,b)=>a&&b?`<span class="cf-sh">(${bizF(a/b*100)}%)</span>`:'';
 const rate=(label,a,b)=>b?`<small title="${label}">${bizF(a/b*100)}%</small>`:'';
 const three=(v,k,t)=>`<td class="cf-i">${cfN(v[0])}${t?share(v[0],t[0]):''}</td>`
  +`<td class="cf-m">${cfN(v[1],k.meet)}${k.meet&&t?share(v[1],t[1]):''}${k.meet?rate('미팅률',v[1],v[0]):''}</td>`
  +`<td class="cf-c">${k.ctr&&v[2]?`<b>${i(v[2])}</b>`:cfN(v[2],k.ctr)}${k.ctr&&t?share(v[2],t[2]):''}${k.ctr?rate('계약률',v[2],v[0]):''}</td>`;
 const body=rows.map(r=>`<tr class="${r.cls||''}"><th scope="row">${r.label}</th>${CF_ALL.map(gi=>three(r.g[gi],r.known,r.all)).join('')}${three(r.all,r.known,null)}</tr>`).join('');
 return `<div class="v10-table cf-table cf-count-table"><table><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
const cfTypeRows=sum=>[...sum.types].filter(([,r])=>r.all[0]>0).sort((a,b)=>(a[0]===CF_NONE)-(b[0]===CF_NONE)||b[1].all[0]-a[1].all[0]);
function cfTypeTable(yd,sum,period){
 const known=cfKnown(yd),types=cfTypeRows(sum);
 if(!types.length)return v10Panel(`${period} 사업형태별 문의 · 미팅 · 계약`,'',v10Empty('이 기간에 접수된 문의가 없습니다.'));
 const rows=types.map(([t,r])=>({label:esc(t),g:r.g,all:r.all,known}));
 rows.push({label:'합계',g:sum.groups,all:sum.all,known,cls:'cf-total'});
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
const CF_CLS={focus:['집중 유지','#0e7a55','계약률 평균 이상 · 문의 많음'],grow:['더 키울 곳','#2364d2','계약률 평균 이상인데 문의가 적음 → 문의를 늘리면 계약이 늘 곳'],filter:['선별 응대','#c2771b','문의는 많지만 계약률 평균 미만 → 첫 상담에서 걸러 시간 줄이기'],low:['후순위','#7d8896','문의도 적고 계약률도 평균 미만']};
/* 어디 문의에 집중할까: 법인 × 사업형태 칸을 계약률(계약 칸이 없는 해는 미팅률)로 순위 매기고 평균 · 물량 기준 4분류 */
function cfFocus(yd,sum,label,partial){
 const k=cfKnown(yd),title=`어디 문의에 집중할까 · ${label}`;
 if(!k.ctr&&!k.meet)return v10Panel(title,'',v10Empty('이 해 탭에는 미팅 · 계약 칸이 없어 전환율을 계산할 수 없습니다. 다른 연도나 「최근 3년 합산」을 눌러 보세요.'));
 const key=k.ctr?2:1,unit=k.ctr?'계약':'미팅',total=sum.all[0],avg=cfRate(sum.all[key],total)||0,minN=cfMinN(total),done=sum.all[key]||0;
 let segs=[];sum.types.forEach((r,t)=>{if(t!==CF_NONE)r.g.forEach((v,gi)=>{if(v[0])segs.push({t,gi,v});});});
 const typed=segs.length>0;if(!typed)segs=CF_ALL.map(gi=>({t:'',gi,v:sum.groups[gi]})).filter(s=>s.v[0]);
 const ok=segs.filter(s=>s.v[0]>=minN),vol=ok.length?ok.reduce((a,s)=>a+s.v[0],0)/ok.length:0;
 ok.forEach(s=>{s.rate=cfRate(s.v[key],s.v[0]);s.cls=s.rate>=avg&&s.v[key]>0?(s.v[0]>=vol?'focus':'grow'):(s.v[0]>=vol?'filter':'low');});
 ok.sort((a,b)=>b.rate-a.rate||b.v[0]-a.v[0]);
 const nm=s=>`${CF_GROUPS[s.gi].name}${s.t?` · ${s.t}`:''}`,of=c=>ok.filter(s=>s.cls===c),three=(a,f)=>a.slice(0,3).map(f).join(' · ');
 const lines=[];
 const gl=CF_ALL.filter(gi=>sum.groups[gi][0]>=minN).map(gi=>({gi,r:cfRate(sum.groups[gi][key],sum.groups[gi][0])})).sort((a,b)=>b.r-a.r);
 const gs=gl.find(x=>x.gi===0);
 if(gl.length)lines.push(`<b>법인별 문의 100건당 ${unit}</b>${gl.map(x=>`${esc(CF_GROUPS[x.gi].name)} <b>${bizF(x.r)}건</b>`).join(' · ')}${gs&&gl[0].gi!==0&&gs.r>0?` — ${esc(CF_GROUPS[gl[0].gi].name)} 문의가 그랜드썬의 <b>${bizF(gl[0].r/gs.r)}배</b>`:''}`);
 if(typed){
  const tl=[...sum.types].filter(([t,r])=>t!==CF_NONE&&r.all[0]>=minN).map(([t,r])=>({t,n:r.all[0],r:cfRate(r.all[key],r.all[0])}));
  if(tl.length){const best=[...tl].sort((a,b)=>b.r-a.r)[0],big=[...tl].sort((a,b)=>b.n-a.n)[0];
   lines.push(`<b>사업형태별 ${unit}률 (법인 합계)</b>가장 높은 곳 ${esc(best.t)} <b>${bizF(best.r)}%</b> (문의 ${i(best.n)}건)${big.t!==best.t?` · 문의가 가장 많은 ${esc(big.t)}는 <b>${bizF(big.r)}%</b> (문의 ${i(big.n)}건)`:''} · 전체 평균 ${bizF(avg)}%`);}
 }
 if(of('focus').length)lines.push(`<b>집중 유지 — ${unit}률도 높고 문의도 많은 곳</b>${three(of('focus'),s=>`${esc(nm(s))} ${bizF(s.rate)}% (문의 ${i(s.v[0])}건)`)}`);
 if(of('grow').length)lines.push(`<b>더 키울 곳 — ${unit}률은 평균 이상인데 문의가 적은 곳</b>${three(of('grow'),s=>`${esc(nm(s))} ${bizF(s.rate)}% (문의 ${i(s.v[0])}건)`)}`);
 const filt=of('filter').sort((a,b)=>b.v[0]-a.v[0]);
 if(filt.length)lines.push(`<b>선별 응대 — 문의는 많은데 ${unit}으로 잘 안 이어지는 곳</b>${three(filt,s=>`${esc(nm(s))} 문의 ${i(s.v[0])}건 → ${unit} ${i(s.v[key])}건 (${bizF(s.rate)}%)`)}`);
 if(partial)lines.push('<span class="easy-dim">올해 최근 몇 달 문의는 아직 미팅 · 계약이 진행 중이라 비율이 낮게 나옵니다. 「최근 3년 합산」으로 함께 보세요.</span>');
 const maxR=Math.max(0.0001,...ok.map(s=>s.rate));
 const rows=ok.slice(0,15).map((s,ix)=>{const [cn,cc]=CF_CLS[s.cls];
  return `<tr><td class="cf-rank">${ix+1}</td><td><span class="cf-badge" style="--b:${cc}">${cn}</span></td><th scope="row"><i class="easy-key" style="background:${CF_GROUPS[s.gi].color}"></i>${esc(CF_GROUPS[s.gi].name)}${s.t?`<small>${esc(s.t)}</small>`:''}</th>`
   +`<td>${i(s.v[0])}<small>문의의 ${bizF(s.v[0]/total*100)}%</small></td>`
   +`<td>${k.meet?`${i(s.v[1])}<small>미팅률 ${bizF(cfRate(s.v[1],s.v[0]))}%</small>`:'<span class="easy-dim">—</span>'}</td>`
   +`<td>${k.ctr?`<b>${i(s.v[2])}</b><small>계약률 ${bizF(cfRate(s.v[2],s.v[0]))}%</small>`:'<span class="easy-dim">—</span>'}</td>`
   +`<td>${k.ctr&&k.meet&&s.v[1]?`${bizF(cfRate(s.v[2],s.v[1]))}%`:'<span class="easy-dim">—</span>'}</td>`
   +`<td>${done?`${bizF(s.v[key]/done*100)}%`:'<span class="easy-dim">—</span>'}</td>`
   +`<td class="cf-bar-cell"><div class="cf-bar"><i style="width:${(s.rate/maxR*100).toFixed(1)}%;background:${cc}"></i></div><b>${bizF(s.rate)}건</b><small>평균의 ${avg?bizF(s.rate/avg):'—'}배</small></td></tr>`;}).join('');
 const hidden=segs.length-ok.length;
 const table=ok.length?`<div class="v10-table cf-table cf-focus-table"><table><thead><tr><th>순위</th><th>분류</th><th>법인 · 사업형태</th><th>문의</th><th>미팅</th><th>계약</th><th>미팅→계약</th><th>전체 ${unit} 중 비중</th><th>문의 100건당 ${unit}</th></tr></thead><tbody>${rows}</tbody></table></div>`:v10Empty(`문의 ${minN}건 이상인 칸이 없어 순위를 매기지 않았습니다.`);
 const legend=`<p class="cf-legend">${Object.values(CF_CLS).map(([n,c,d])=>`<span><i style="background:${c}"></i><b>${n}</b> ${d}</span>`).join('')}</p>`;
 return v10Panel(title,`${typed?'법인 × 사업형태':'법인'}별 ${unit}률(문의 대비 %)로 순위 · 문의 ${minN}건 이상인 칸만${hidden>0?` (그보다 적은 ${hidden}칸 제외)`:''} · 평균 = 전체 ${unit}률 ${bizF(avg)}% · 사업형태 미기재 제외 · 위 15개까지`,
  `<ul class="biz-insight cf-insight">${lines.map(l=>`<li>${l}</li>`).join('')}</ul>${legend}${table}`);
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
Object.assign(VIEWS,{corpFunnel:easyCorpFunnel});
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
