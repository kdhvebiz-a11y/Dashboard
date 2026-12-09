/* 사업형태별 문의 (02 문의 · 상담 > 사업형태). 2026-11-30.
   올해: 통계 시트 「N월 진행사항 · 사업 형태별 문의건수」(DB.sectors) 숫자를 그대로 쓴다.
   다른 해: 연도 탭 문의 원장을 같은 사업형태 이름으로 센다 (사업형태가 빈칸인 행은 제외).
   비율 = 그 기간 사업형태별 문의 합계 대비 (모든 사업형태를 더하면 100%).
   화면 위쪽 필터(담당자·유입·법인 등)는 적용하지 않는다 — 부서 전체 집계. */
const BIZ_COLORS={'발전사업 (토지)':'#139b78','발전사업 (공장, 창고)':'#2364d2','무응답':'#7d8896','기타':'#a9793d','자가소비 (공장, 창고)':'#d38a00','발전사업 (상가, 주거)':'#8b5ac4','자가소비 (상가, 주거)':'#cf5185','임대':'#e36535','발전사업 전체':'#1c4f91','자가소비 전체':'#b06d00'};
const BIZ_SPARE=['#3f8fb5','#6a8f2a','#b0566b','#5c6b7a','#9a6bd0','#c2772e','#2f9d9d','#8d8f3a'];
const BIZ_GROUPS=['발전사업','자가소비'];
const BIZ_PARTS=['gs','sp','ug','ref','tot'];
const BIZ_MONTHS=Array.from({length:12},(_,k)=>k+1);
const bizState={types:null,one:store.get('v10_bizOne','발전사업 (토지)'),unit:'pct'};
const bizZero=()=>({gs:0,sp:0,ug:0,ref:0,tot:0});
const bizShare=(n,total)=>total?n/total*100:null;
/* 비율 · 증감은 소수 첫째 자리 고정 (15 → 15.0) — 표에서 자릿수가 들쭉날쭉하지 않게 */
const bizF=v=>(Math.round((Number(v)||0)*10)/10).toFixed(1);
const bizP=v=>v===null||v===undefined?'—':bizF(v)+'%';
const bizColor=(key,ix=0)=>BIZ_COLORS[key]||BIZ_SPARE[Math.max(0,ix)%BIZ_SPARE.length];
const bizRange=ms=>!ms.length?'':ms.length>1?`${ms[0]}~${ms[ms.length-1]}월`:`${ms[0]}월`;
const bizSigned=d=>`${d>0?'+':d<0?'−':''}${bizF(Math.abs(d))}p`;
const bizDelta=(a,b)=>a===null||b===null?'<span class="easy-dim">—</span>':`<span class="biz-delta ${a-b>=0.05?'up':a-b<=-0.05?'down':''}">${a-b>=0.05?'▲ ':a-b<=-0.05?'▼ ':''}${bizF(Math.abs(a-b))}p</span>`;
function bizCorpKey(r){
 if(/소개/.test(`${txt(r?.src)} ${txt(r?.ct)}`))return 'ref';
 const corp=v10Corp(r?.corp);
 return corp==='SP'?'sp':corp==='UGS'?'ug':'gs';
}
/* 한 해의 월별 × 사업형태 문의. months[m-1] = Map(사업형태 → {gs,sp,ug,ref,tot}) */
function bizYear(year){
 year=Number(year);
 const stamp=`${V10.payload?.at||''}:${V10.current?.stamp||''}:${V10.current?.year||''}`,cache=bizYear.cache||(bizYear.cache={});
 if(cache[year]?.stamp===stamp)return cache[year];
 const months=BIZ_MONTHS.map(()=>new Map()),seen=[];
 const put=(m,type,g)=>{if(!seen.includes(type))seen.push(type);const cur=months[m-1].get(type)||bizZero();BIZ_PARTS.forEach(k=>{cur[k]+=g[k]||0;});months[m-1].set(type,cur);};
 const sheet=!!V10.current&&year===Number(V10.current.year)&&(V10.current.sectors||[]).some(b=>b.rows.length);
 if(sheet)V10.current.sectors.forEach(b=>b.rows.forEach(r=>{const g=r.inq||bizZero();put(b.m,r.sec,{...g,tot:g.tot||g.gs+g.sp+g.ug+g.ref});}));
 else{
  /* 2026-11-30: 서버 funnel(모든 연도 탭, 유지에스 U 번호 포함)이 있으면 그것을 쓴다. 없으면 예전처럼 문의 원장(유지에스 번호 빠짐). */
  const funnel=V10.payload?.funnel?.[year];
  if(funnel?.cells)funnel.cells.forEach(([m,t,g,inq])=>{const type=funnel.types[t];if(!type||type==='(사업형태 미기재)'||!inq)return;const p=bizZero();p[['gs','sp','ug','ref'][g]]=inq;p.tot=inq;put(m,type,p);});
  const records=funnel?.cells?[]:V10.payload?.yearData?.[year]?.records||(typeof v10LegacyYear==='function'?v10LegacyYear(year):null)||[];
  records.forEach(r=>{const m=Number(r.cmo),type=txt(r.type);if(!(m>=1&&m<=12)||!type)return;const g=bizZero();g[bizCorpKey(r)]=1;g.tot=1;put(m,type,g);});
 }
 const sheetOrder=(V10.current?.sectors||[]).flatMap(b=>b.rows.map(r=>r.sec));
 const last=months.reduce((a,map,ix)=>[...map.values()].some(g=>g.tot>0)?ix+1:a,0);
 return cache[year]={stamp,year,sheet,source:sheet?'통계 시트 「월 진행사항 · 사업 형태별 문의건수」':'연도 탭 문의 원장',months,order:[...new Set([...sheetOrder,...seen])],last};
}
const bizHas=(data,m)=>[...data.months[m-1].values()].some(g=>g.tot>0);
function bizSum(data,ms){
 const map=new Map(),total=bizZero();
 ms.forEach(m=>(data.months[m-1]||new Map()).forEach((g,type)=>{const cur=map.get(type)||bizZero();BIZ_PARTS.forEach(k=>{cur[k]+=g[k];total[k]+=g[k];});map.set(type,cur);}));
 return {map,total};
}
/* key = 사업형태 이름, 또는 묶음('발전사업 전체' · '자가소비 전체') */
function bizPick(sum,key){
 const group=BIZ_GROUPS.find(g=>key===`${g} 전체`);
 if(!group)return sum.map.get(key)?.tot||0;
 let n=0;sum.map.forEach((g,type)=>{if(type.startsWith(group))n+=g.tot;});return n;
}
const bizRanked=sum=>[...sum.map].filter(x=>x[1].tot>0).sort((a,b)=>b[1].tot-a[1].tot).map(x=>x[0]);
/* 비율 0.5% 미만인 사업형태는 표 · 선택 버튼에서 '그 밖'으로 묶는다 (선택 기간 표에는 그대로 다 나온다) */
const BIZ_MINOR=0.5;
const bizMany=(sum,keys)=>keys.reduce((a,k)=>a+bizPick(sum,k),0);
function bizSplit(ranked,sums){const main=ranked.filter(type=>sums.some(s=>(bizShare(bizPick(s,type),s.total.tot)||0)>=BIZ_MINOR));return {main,minor:ranked.filter(type=>!main.includes(type))};}
/* 비교 연도: 대시보드 연도 + 서버 funnel 중 지금과 같은 사업형태 분류('발전사업 (…)')로 적은 해(2024~) */
function bizYears(){
 const f=V10.payload?.funnel||{},extra=Object.keys(f).filter(y=>/^20\d\d$/.test(y)&&(f[y]?.types||[]).some(t=>/^발전사업 \(/.test(t))).map(Number);
 return [...new Set([...v10Years(),...extra])].filter(y=>bizYear(y).last>0).sort((a,b)=>a-b);
}
/* 연도 색(2026-12-01 사용자 요청: 2024 회색 · 2025 녹색 · 2026 빨강) — 가장 최근 해 빨강, 그 앞 해 녹색, 그 이전 회색.
   연도 비교표 머리글 · 막대, 유형 연도 비교 차트 · 표에 같은 색을 쓴다. */
const BIZ_YEAR_COLORS=['#d64545','#139b78'];
function bizYearColor(year){const ys=bizYears(),k=ys.length-1-ys.indexOf(Number(year));return ys.includes(Number(year))&&k<2?BIZ_YEAR_COLORS[k]:'#9aa5b1';}
const bizYearKey=year=>`<i class="biz-ykey" style="background:${bizYearColor(year)}"></i>`;
/* 비교 연도: 바로 앞 해가 있으면 그 해, 없으면 자료가 있는 다른 해 */
function bizCompare(year){
 const others=bizYears().filter(y=>y!==Number(year));if(!others.length)return null;
 const before=others.filter(y=>y<year);
 return bizYear(before.length?before[before.length-1]:others[0]);
}
/* 올해는 오늘이 속한 달까지만 */
function bizDataMonths(data){
 const today=v10Today(),nowYear=Number(today.slice(0,4)),nowMonth=Number(today.slice(5,7));
 return BIZ_MONTHS.filter(m=>(data.year!==nowYear||m<=nowMonth)&&bizHas(data,m));
}
function bizKpis(data,ms,sum){
 const total=sum.total.tot,cmp=bizCompare(data.year),other=cmp?bizSum(cmp,ms):null;
 const card=(label,value,note,color)=>`<div class="biz-kpi" style="--metric:${color}"><span>${esc(label)}</span><strong>${value}</strong><small>${note}</small></div>`;
 const share=key=>{
  const n=bizPick(sum,key),s=bizShare(n,total),o=other&&other.total.tot?bizShare(bizPick(other,key),other.total.tot):null;
  return card(`${key} 비율`,`${s===null?'—':bizF(s)}<em>%</em>`,`${i(n)}건${o!==null&&s!==null?` · ${cmp.year}년 같은 기간 ${bizP(o)} ${bizDelta(s,o)}`:''}`,bizColor(key));
 };
 return `<div class="biz-kpis">${card('사업형태별 문의 합계',`${i(total)}<em>건</em>`,`그랜드썬 ${i(sum.total.gs)} · SP ${i(sum.total.sp)} · 유지에스 ${i(sum.total.ug)} · 소개 ${i(sum.total.ref)}`,'#1c4f91')}${share('발전사업 (토지)')}${share('발전사업 (공장, 창고)')}${share('무응답')}</div>`;
}
/* 자동 요약: 누계 순위 · 최근 3개월에 비율이 오르내린 사업형태 · 연도 비교 */
function bizInsight(data){
 const ms=bizDataMonths(data);if(!ms.length)return '';
 const all=bizSum(data,ms),ranked=bizRanked(all);
 const lines=[`<b>${data.year}년 ${bizRange(ms)} 누계</b>${ranked.slice(0,3).map((type,ix)=>`${ix+1}위 ${esc(type)} <b>${bizP(bizShare(bizPick(all,type),all.total.tot))}</b> (${i(bizPick(all,type))}건)`).join(' · ')}`];
 if(ms.length>=4){
  const recent=ms.slice(-3),before=ms.slice(0,-3),r=bizSum(data,recent),b=bizSum(data,before);
  const moves=ranked.filter(type=>bizShare(bizPick(all,type),all.total.tot)>=2).map(type=>{const now=bizShare(bizPick(r,type),r.total.tot),was=bizShare(bizPick(b,type),b.total.tot);return {type,now,was,d:now-was};});
  const up=moves.filter(x=>x.d>=0.5).sort((x,y)=>y.d-x.d).slice(0,3),down=moves.filter(x=>x.d<=-0.5).sort((x,y)=>x.d-y.d).slice(0,3);
  const item=x=>`${esc(x.type)} ${bizP(x.was)} → <b>${bizP(x.now)}</b> <span class="biz-delta ${x.d>0?'up':'down'}">(${bizSigned(x.d)})</span>`;
  lines.push(`<b>최근 3개월(${bizRange(recent)}) 비율이 오른 사업형태</b>${up.length?up.map(item).join(' · '):'뚜렷하게 오른 사업형태 없음'} <span class="easy-dim">· 그 전(${bizRange(before)}) 평균과 비교</span>`);
  lines.push(`<b>최근 3개월 비율이 내린 사업형태</b>${down.length?down.map(item).join(' · '):'뚜렷하게 내린 사업형태 없음'}`);
 }
 const cmp=bizCompare(data.year);
 if(cmp){
  const common=ms.filter(m=>bizHas(cmp,m));
  if(common.length){
   const [older,newer]=cmp.year<data.year?[cmp,data]:[data,cmp],a=bizSum(older,common),c=bizSum(newer,common);
   const keys=['발전사업 (토지)','발전사업 (공장, 창고)','무응답'].filter(k=>bizPick(a,k)||bizPick(c,k));
   lines.push(`<b>${older.year}년 → ${newer.year}년 (같은 기간 ${bizRange(common)})</b>${keys.map(k=>{const was=bizShare(bizPick(a,k),a.total.tot),now=bizShare(bizPick(c,k),c.total.tot);return `${esc(k)} ${bizP(was)} → <b>${bizP(now)}</b> <span class="biz-delta ${now-was>0?'up':'down'}">(${bizSigned(now-was)})</span>`;}).join(' · ')}`);
  }
 }
 return v10Panel('한눈에 보는 경향',`${data.source} · 비율은 사업형태별 문의 합계 대비`,`<ul class="biz-insight">${lines.map(l=>`<li>${l}</li>`).join('')}</ul>`);
}
/* 큰 묶음 구성 막대: 발전사업 / 자가소비 / 무응답 / 그 외 */
function bizGroupBar(sum){
 const total=sum.total.tot;if(!total)return '';
 const power=bizPick(sum,'발전사업 전체'),self=bizPick(sum,'자가소비 전체'),none=bizPick(sum,'무응답');
 const seg=[['발전사업',power,'#2364d2'],['자가소비',self,'#d38a00'],['무응답',none,'#7d8896'],['그 외 (임대·분양·방수·기타 등)',total-power-self-none,'#a9793d']].filter(x=>x[1]>0);
 return `<div class="biz-group"><div class="ct-split biz-split">${seg.map(([name,n,color])=>`<span style="width:${(n/total*100).toFixed(2)}%;background:${color}">${n/total>=0.08?`${esc(name.split(' (')[0])} ${bizF(n/total*100)}%`:''}</span>`).join('')}</div><p class="biz-group-legend">${seg.map(([name,n,color])=>`<span><i style="background:${color}"></i>${esc(name)} <b>${i(n)}건</b> ${bizF(n/total*100)}%</span>`).join('')}</p></div>`;
}
/* 선택 기간 표 — 통계 시트와 같은 모양(그랜드썬 · SP · 유지에스 · 소개 · 전체 합계 · 비율) */
/* title · note를 주면 같은 모양으로 다른 기간(연간 누계)을 그린다 */
function bizPeriodTable(data,ms,sum,title=`${periodLabel()} 사업형태별 문의건수`,note=''){
 const total=sum.total.tot,rows=data.order.map(type=>[type,sum.map.get(type)||bizZero()]).filter(x=>x[1].tot>0);
 if(!rows.length)return v10Panel(title,data.source+note,v10Empty('선택한 기간에 집계된 사업형태별 문의가 없습니다.'));
 const hidden=data.order.length-rows.length,rank=bizRanked(sum),max=Math.max(...rows.map(x=>x[1].tot));
 const n=v=>v?i(v):'<span class="easy-dim">—</span>';
 const body=rows.map(([type,g])=>{
  const r=rank.indexOf(type)+1,s=g.tot/total*100;
  return `<tr><th scope="row">${r<=3?`<span class="easy-rank easy-rank-${r}">${r}위</span>`:''}${esc(type)}</th><td>${n(g.gs)}</td><td>${n(g.sp)}</td><td>${n(g.ug)}</td><td>${n(g.ref)}</td><td class="biz-tot"><b>${i(g.tot)}</b></td><td class="biz-share"><div class="biz-bar"><i style="width:${(g.tot/max*100).toFixed(1)}%;background:${bizColor(type,data.order.indexOf(type))}"></i></div><b>${bizF(s)}%</b></td></tr>`;
 }).join('');
 const t=sum.total;
 return v10Panel(title,`${data.source}${note} · 비율 = 전체 합계 ${i(total)}건 대비${hidden?` · 0건인 사업형태 ${hidden}개는 숨김`:''}`,
  bizGroupBar(sum)+`<div class="v10-table biz-table"><table><thead><tr><th>사업형태</th><th>그랜드썬</th><th>SP</th><th>유지에스</th><th>소개</th><th>전체 합계</th><th>비율</th></tr></thead><tbody>${body}<tr class="biz-total"><th scope="row">합계</th><td>${i(t.gs)}</td><td>${i(t.sp)}</td><td>${i(t.ug)}</td><td>${i(t.ref)}</td><td class="biz-tot"><b>${i(t.tot)}</b></td><td class="biz-share"><b>100%</b></td></tr></tbody></table></div>`);
}
/* 월별 추이 차트: 사업형태를 눌러 켜고 끈다 (기본 = 기간 합계 상위 4개) */
function bizTrend(data){
 const axis=easyTrendAxis(),sums=axis.map(g=>bizSum(data,g.months)),all=bizSum(data,[...new Set(axis.flatMap(g=>g.months))]);
 const ranked=bizSplit(bizRanked(all),[all]).main;if(!ranked.length)return '';
 const options=[...BIZ_GROUPS.map(g=>`${g} 전체`),...ranked];
 let picked=(bizState.types||ranked.slice(0,4)).filter(k=>options.includes(k));if(!picked.length)picked=ranked.slice(0,4);
 const pct=bizState.unit==='pct';
 const series=picked.map(key=>({name:key,color:bizColor(key,options.indexOf(key)),values:sums.map(s=>s.total.tot?(pct?bizShare(bizPick(s,key),s.total.tot):bizPick(s,key)):null)}));
 const chips=`<div class="biz-tools"><div class="seg biz-unit" role="group" aria-label="표시 단위"><button type="button" data-biz-unit="pct" class="${pct?'on':''}">비율 %</button><button type="button" data-biz-unit="n" class="${pct?'':'on'}">건수</button></div><div class="biz-chips" role="group" aria-label="차트에 표시할 사업형태">${options.map(k=>`<button type="button" class="${picked.includes(k)?'on':''}" data-biz-type="${esc(k)}" style="--chip:${bizColor(k,options.indexOf(k))}">${esc(k)}</button>`).join('')}</div></div>`;
 const chart=v10Line(pct?'사업형태별 문의 비율 추이':'사업형태별 문의 건수 추이',pct?'그 달 사업형태별 문의 합계 대비 비율(%) · 점마다 값 표시 · 아래 사업형태를 눌러 선을 켜고 끕니다(숫자가 겹치면 선을 줄이세요)':'월별 문의 건수 · 점마다 값 표시 · 아래 사업형태를 눌러 선을 켜고 끕니다(숫자가 겹치면 선을 줄이세요)',axis,series,pct?'%':'건',{noLabels:true,fmt:pct?bizF:i,valueSeries:series.length}); /* 2026-12-09 사용자 요청: 선이 몇 개든 점마다 숫자(%)를 적는다 */
 return chart.replace('</p>','</p>'+chips);
}
const bizTint=s=>`rgba(35,100,210,${Math.min(0.34,s/100*0.85).toFixed(3)})`;
/* 사업형태 × 월 비교표: 칸마다 비율(굵게)과 건수, 비율이 높을수록 진한 바탕 */
function bizMonthTable(data){
 const axis=easyTrendAxis(),sums=axis.map(g=>bizSum(data,g.months)),all=bizSum(data,[...new Set(axis.flatMap(g=>g.months))]);
 const split=bizSplit(bizRanked(all),[all]),ranked=split.main;if(!ranked.length)return '';
 const cell=(n,total)=>!total?'<td><span class="easy-dim">—</span></td>':!n?'<td><span class="easy-dim">0</span></td>':`<td style="background:${bizTint(n/total*100)}"><b>${i(n)}건</b><small>${bizF(n/total*100)}%</small></td>`; // 2026-12-01: 건수(굵게) 위, 비율 아래
 const rows=ranked.map(type=>`<tr><td><i class="easy-key" style="background:${bizColor(type,ranked.indexOf(type)+2)}"></i>${esc(type)}</td>${sums.map(s=>cell(bizPick(s,type),s.total.tot)).join('')}${cell(bizPick(all,type),all.total.tot).replace('<td','<td class="biz-sum"')}</tr>`).join('')
  +(split.minor.length?`<tr class="biz-minor"><td><i class="easy-key" style="background:#c3c9d2"></i>그 밖 ${split.minor.length}개</td>${sums.map(s=>cell(bizMany(s,split.minor),s.total.tot)).join('')}${cell(bizMany(all,split.minor),all.total.tot).replace('<td','<td class="biz-sum"')}</tr>`:'');
 const total=`<tr class="biz-total"><td>합계</td>${sums.map(s=>`<td><b>${s.total.tot?i(s.total.tot)+'건':'—'}</b></td>`).join('')}<td class="biz-sum"><b>${i(all.total.tot)}건</b></td></tr>`;
 return v10Panel('사업형태별 월별 건수 · 비율',`칸마다 건수(굵게)와 그 달 비율 · 비율이 높을수록 바탕이 진합니다 · 기간 합계 건수가 많은 순 · ${data.source}${split.minor.length?` · 그 밖 = 기간 비율 ${BIZ_MINOR}% 미만(${split.minor.join(', ')})`:''}`,
  `<div class="easy-chart-table easy-plain-table easy-wide biz-month"><div class="tblwrap"><table><thead><tr><th>사업형태</th>${axis.map(a=>`<th>${esc(a.label)}</th>`).join('')}<th>기간 합계</th></tr></thead><tbody>${rows}${total}</tbody></table></div></div>`);
}
/* 사업형태 하나를 골라 월별 비율을 연도끼리 비교 */
function bizOne(data){
 const whole=bizSum(data,BIZ_MONTHS),ranked=bizSplit(bizRanked(whole),[whole]).main;if(!ranked.length)return '';
 const options=[...BIZ_GROUPS.map(g=>`${g} 전체`),...ranked],key=options.includes(bizState.one)?bizState.one:ranked[0];
 const cmp=bizCompare(data.year),pair=cmp?[cmp,data].sort((a,b)=>a.year-b.year):[data];
 const axis=BIZ_MONTHS.map(m=>({label:`${m}월`,months:[m]}));
 const per=pair.map(d=>BIZ_MONTHS.map(m=>{const s=bizSum(d,[m]);return {n:bizPick(s,key),total:s.total.tot};}));
 const color=bizColor(key,options.indexOf(key));
 const series=pair.map((d,ix)=>({name:`${d.year}년`,color:bizYearColor(d.year),values:per[ix].map(v=>v.total?bizShare(v.n,v.total):null)}));
 const chips=`<div class="biz-chips biz-one-chips" role="group" aria-label="비교할 사업형태">${options.map(k=>`<button type="button" class="${k===key?'on':''}" data-biz-one="${esc(k)}" style="--chip:${bizColor(k,options.indexOf(k))}">${esc(k)}</button>`).join('')}</div>`;
 const chart=v10Line(`「${key}」 월별 비율 · 연도 비교`,`그 달 사업형태별 문의 합계 대비 비율(%) · ${pair.map(d=>`${d.year}년 ${d.sheet?'통계 시트':'문의 원장'}`).join(' / ')} · 두 해 모두 자료가 있는 달만 그립니다`,axis,series,'%',{noLabels:false,fmt:bizF,height:215})
  /* 2026-12-01: 선택 버튼은 그래프 왼쪽에 2열로, 그래프는 조금 작게 → 아래 비율표까지 한 화면에 */
  .replace('</p>','</p><div class="biz-one-grid"><div class="biz-one-side">'+chips+'</div><div class="biz-one-chart">').replace(/<\/section>$/,'</div></div></section>');
 const common=BIZ_MONTHS.filter(m=>pair.every(d=>bizHas(d,m))),sums=pair.map(d=>bizSum(d,common));
 /* 칸 아랫줄 = 그 사업형태 건수/그 달 전체 문의(사업형태별 문의 합계 = 비율의 분모) — 예: 138건/496건 */
 const cell=v=>!v.total?'<td><span class="easy-dim">—</span></td>':`<td><b>${i(v.n)}건<span class="biz-of">/${i(v.total)}건</span></b><small>${bizF(v.n/v.total*100)}%</small></td>`; // 2026-12-01: 건수 위, 비율 아래
 const rows=pair.map((d,ix)=>`<tr><td><i class="easy-key" style="background:${bizYearColor(d.year)}"></i>${d.year}년</td>${per[ix].map(cell).join('')}${cell({n:bizPick(sums[ix],key),total:sums[ix].total.tot}).replace('<td','<td class="biz-sum"')}</tr>`).join('');
 const diff=pair.length>1?`<tr class="biz-diff"><td>증감 (p)</td>${BIZ_MONTHS.map((_,k)=>`<td>${per[0][k].total&&per[1][k].total?bizDelta(per[1][k].n/per[1][k].total*100,per[0][k].n/per[0][k].total*100):'<span class="easy-dim">—</span>'}</td>`).join('')}<td class="biz-sum">${sums[0].total.tot&&sums[1].total.tot?bizDelta(bizShare(bizPick(sums[1],key),sums[1].total.tot),bizShare(bizPick(sums[0],key),sums[0].total.tot)):'<span class="easy-dim">—</span>'}</td></tr>`:'';
 return chart+v10Panel(`「${key}」 월별 · 연도별 비율표`,`칸마다 「그 사업형태 건수/그 달 전체 문의」(위)와 비율(아래) · 마지막 칸은 같은 기간(${bizRange(common)||'—'}) 누계${pair.length>1?` · 증감 = ${pair[1].year}년 − ${pair[0].year}년 비율 차이(p = 퍼센트포인트)`:''}`,
  `<div class="easy-chart-table easy-plain-table easy-wide biz-month biz-one"><div class="tblwrap"><table><thead><tr><th>연도</th>${BIZ_MONTHS.map(m=>`<th>${m}월</th>`).join('')}<th>같은 기간 누계</th></tr></thead><tbody>${rows}${diff}</tbody></table></div></div>`);
}
/* 연도별 비교표: 자료가 있는 모든 해를 같은 기간으로 맞춰 사업형태별 건수 · 비율 · 증감 */
function bizYearTable(data){
 const years=bizYears();
 if(years.length<2)return v10Panel('연도별 사업형태 비율 비교','',v10Empty('비교할 다른 연도의 문의 자료가 없습니다.'));
 const datas=years.map(bizYear),common=BIZ_MONTHS.filter(m=>datas.every(d=>bizHas(d,m))),sums=datas.map(d=>bizSum(d,common));
 const last=sums.length-1,cur=sums[last];
 const split=bizSplit([...new Set(sums.flatMap(bizRanked))].sort((a,b)=>bizPick(cur,b)-bizPick(cur,a)||bizPick(sums[0],b)-bizPick(sums[0],a)),sums),types=split.main;
 const share=(s,type)=>bizShare(type===null?bizMany(s,split.minor):bizPick(s,type),s.total.tot),count=(s,type)=>type===null?bizMany(s,split.minor):bizPick(s,type);
 const max=Math.max(1,...types.flatMap(type=>sums.map(s=>share(s,type)||0)));
 const rows=[...types,...(split.minor.length?[null]:[])].map((type,ix)=>{
  const color=type===null?'#8a94a3':bizColor(type,ix);
  return `<tr><th scope="row">${type===null?`그 밖 ${split.minor.length}개`:esc(type)}</th>${sums.map(s=>`<td>${i(count(s,type))}</td><td class="biz-yshare"><b>${bizP(share(s,type))}</b></td>`).join('')}<td class="biz-ybars"><div>${sums.map((s,k)=>`<i style="width:${((share(s,type)||0)/max*100).toFixed(1)}%;background:${bizYearColor(years[k])}"></i>`).join('')}</div></td><td>${bizDelta(share(sums[last],type),share(sums[last-1],type))}</td></tr>`;
 }).join('');
 const total=`<tr class="biz-total"><th scope="row">합계</th>${sums.map(s=>`<td>${i(s.total.tot)}</td><td class="biz-yshare"><b>100%</b></td>`).join('')}<td></td><td></td></tr>`;
 return v10Panel(`연도별 사업형태 비율 비교 · 같은 기간(${bizRange(common)||'—'})`,`${datas.map(d=>`${d.year}년 ${d.sheet?'통계 시트':'연도 탭 문의 원장'}`).join(' / ')} · 모든 해에 자료가 있는 달만 더해 비교 · 증감 = ${years[last]}년 비율 − ${years[last-1]}년 비율(p)${split.minor.length?` · 그 밖 = 어느 해에도 ${BIZ_MINOR}% 미만(${split.minor.join(', ')})`:''}`,
  `<div class="v10-table biz-table biz-year"><table><thead><tr><th rowspan="2">사업형태</th>${years.map(y=>`<th colspan="2" class="biz-yh" style="--yc:${bizYearColor(y)}">${y}년</th>`).join('')}<th rowspan="2">비율 비교<span class="biz-ylegend">${years.map(y=>`<span>${bizYearKey(y)}${y}</span>`).join('')}</span></th><th rowspan="2">증감</th></tr><tr>${years.map(y=>`<th class="biz-ysub" style="--yc:${bizYearColor(y)}">건수</th><th class="biz-ysub" style="--yc:${bizYearColor(y)}">비율</th>`).join('')}</tr></thead><tbody>${rows}${total}</tbody></table></div>`);
}
/* ===== 액자(카드) 한 장 (2026-12-09 사용자 요청: 긴 문장 대신 「액자」 모양으로 중요한 것만 딱딱) =====
   ul.pic-grid > li.pic 으로 그린다 — 한글 회의자료(hwpx-export)가 ul/li 를 글머리 줄로 읽기 때문(첫 줄 굵은 글씨 = 제목).
   한 줄(picRow) = 이름 · 큰 숫자 · 작은 설명 · (있으면) 막대. */
const picRow=({rank,name,value,sub,bar,color,extra})=>`<div class="pic-row">${rank?`<i class="pic-rank">${rank}</i>`:''}<span class="pic-name">${name}</span><strong>${value}</strong>${sub?`<small>${sub}</small>`:''}${bar===undefined?'':`<div class="pic-bar"><i style="width:${Math.max(2,Math.min(100,bar||0)).toFixed(1)}%${color?`;background:${color}`:''}"></i></div>`}${extra||''}</div>`;
/* 네모 100칸(= 문의 100건) 중 몇 칸이 색칠됐는지로 비율을 보여 준다 — 건수가 많아 보이는 막대 대신 「문의 대비」라는 뜻이 바로 읽히게(2026-12-09 사용자 요청). */
const picWaffle=(rate,color)=>{const on=Math.max(0,Math.min(100,Math.round(rate||0)));return `<div class="pic-waffle" style="--w:${color}" role="img" aria-label="100칸 중 ${on}칸">${'<i class="on"></i>'.repeat(on)}${'<i></i>'.repeat(100-on)}</div>`;};
const picFrame=(title,note,color,rows,foot='')=>`<li class="pic" style="--c:${color}"><b class="pic-title">${esc(title)}</b>${note?`<small class="pic-note">${note}</small>`:''}${rows.length?rows.join(''):'<p class="pic-none">해당하는 곳이 없습니다</p>'}${foot?`<p class="pic-foot">${foot}</p>`:''}</li>`;
const picGrid=frames=>`<ul class="pic-grid c${Math.min(4,frames.length)}">${frames.join('')}</ul>`;
/* 자세한 표 묶음: 선택 기간 표 · 연간 표 · (추이 그래프) · 월별 표 · 사업형태 하나 보기 · 연도 비교. 통합 화면에서는 접어 둔다. */
function bizDetail(data,ms,sum,trend=true){
 /* 연간 표: 선택한 달 표 바로 아래에 같은 모양으로 그 해 누계(올해는 이번 달까지) */
 const yearMonths=bizDataMonths(data),annual=yearMonths.length?bizPeriodTable(data,yearMonths,bizSum(data,yearMonths),`${data.year}년 연간 사업형태별 문의건수`,` · ${bizRange(yearMonths)} 누계`):'';
 return bizPeriodTable(data,ms,sum)+annual+(trend?`<div id="bizTrendBox" class="biz-box">${bizTrend(data)}</div>`:'')+bizMonthTable(data)+`<div id="bizOneBox" class="biz-box">${bizOne(data)}</div>`+bizYearTable(data);
}
function easyBizType(){
 const data=bizYear(DB.year),ms=selMonths(),sum=bizSum(data,ms);
 const lead=easyLead('어떤 사업형태 문의가 많이 들어오나요?','사업형태별 문의 건수와 비율을 월별 · 연도별로 봅니다. 비율은 그 기간 사업형태별 문의 합계를 100%로 계산합니다.','문의 접수월 기준');
 if(!data.last)return lead+v10Panel('사업형태별 문의','',v10Empty(`${DB.year}년 사업형태별 문의 자료가 없습니다.`));
 const scope=v10Scoped()?'<p class="biz-scope">위쪽 필터(담당자 · 유입 · 법인 등)는 이 화면에 적용되지 않습니다. 부서 전체 문의 기준입니다.</p>':'';
 return lead+scope+bizKpis(data,ms,sum)+bizInsight(data)+bizDetail(data,ms,sum);
}
if(!SECTIONS.some(s=>s.k==='bizType'))SECTIONS.push({k:'bizType',t:'사업형태별 문의',g:'분석',basis:'cohort'});
Object.assign(VIEWS,{bizType:easyBizType});
/* 칩을 눌러도 화면이 맨 위로 튀지 않게 해당 상자만 다시 그린다 */
document.addEventListener('click',e=>{
 const redraw=(id,html)=>{const box=document.getElementById(id);if(!box)return;box.innerHTML=html;if(typeof wireCharts==='function')wireCharts(box);};
 const type=e.target.closest?.('[data-biz-type]'),unit=e.target.closest?.('[data-biz-unit]'),one=e.target.closest?.('[data-biz-one]');
 if(type){
  const box=document.getElementById('bizTrendBox');if(!box)return;
  const on=[...box.querySelectorAll('[data-biz-type].on')].map(b=>b.dataset.bizType),key=type.dataset.bizType;
  const next=on.includes(key)?on.filter(k=>k!==key):[...on,key];
  if(!next.length||next.length>8)return;
  bizState.types=next;redraw('bizTrendBox',bizTrend(bizYear(DB.year)));
 }else if(unit){bizState.unit=unit.dataset.bizUnit==='n'?'n':'pct';redraw('bizTrendBox',bizTrend(bizYear(DB.year)));}
 else if(one){bizState.one=one.dataset.bizOne;store.set('v10_bizOne',bizState.one);redraw('bizOneBox',bizOne(bizYear(DB.year)));}
});
