/* Calendar weeks connect two independently dated source reports. */
/* 고른 주차는 화면이 열려 있는 동안만 기억한다. 새로 열면(F5 포함) 항상 이번 주부터 보인다(2026-12-08 사용자 요청: 브라우저에 저장하지 않음). */
const CW={weeks:{},loading:false,error:''};
const cwISO=d=>d.toISOString().slice(0,10);
const cwShift=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return cwISO(d);};
function cwWeekOne(year){const d=new Date(Date.UTC(year,0,4));d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return cwISO(d);}
function cwWeekCount(year){return Math.round((Date.parse(cwWeekOne(year+1))-Date.parse(cwWeekOne(year)))/604800000);}
/* 문의와 미팅은 같은 주(월~금)로 본다(2026-12-08 사용자 요청). weekEnd = 그 주 일요일: 토·일에 한 미팅을 빠뜨리지 않으려고 미팅은 여기까지 센다.
   sheetStart~sheetEnd = '주간 업무 진행사항' 시트의 금~목 주차(참고용 대조에만 쓴다). */
function cwRange(year,week){const start=cwShift(cwWeekOne(year),(week-1)*7);return {year,week,start,end:cwShift(start,4),weekEnd:cwShift(start,6),sheetStart:cwShift(start,-3),sheetEnd:cwShift(start,3)};}
function cwThisWeek(year){return Math.max(1,Math.min(cwWeekCount(year),1+Math.floor((Date.parse(v10Today())-Date.parse(cwWeekOne(year)))/604800000)));}
function cwSelected(year){const saved=Number(CW.weeks[year]);if(saved>=1&&saved<=cwWeekCount(year))return saved;return Math.max(1,Math.min(cwWeekCount(year),1+Math.floor((Date.parse(v10Today())-Date.parse(cwWeekOne(year)))/604800000)));}
function cwPeriod(raw,year,month){
 const m=String(raw||'').match(/(\d{1,2})[\/-](\d{1,2})\s*[~～–—-]\s*(\d{1,2})[\/-](\d{1,2})/);if(!m)return null;
 const sm=Number(m[1]),em=Number(m[3]);let sy=year;if(month===1&&sm===12)sy--;if(month===12&&sm===1)sy++;
 const start=`${sy}-${String(sm).padStart(2,'0')}-${m[2].padStart(2,'0')}`,end=`${sy+(em<sm?1:0)}-${String(em).padStart(2,'0')}-${m[4].padStart(2,'0')}`;
 if(!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||cwISO(new Date(start+'T00:00:00Z'))!==start||cwISO(new Date(end+'T00:00:00Z'))!==end)return null;
 return {start,end};
}
const cwValue=v=>txt(v)===''?null:num(v);
/* 전체 문의: 말 시트 주차별 전체 문의 표(일~토, 월 경계에서 나뉨). 주말 문의가 없어 월~금 주와 일치한다. */
function cwMalWeeklyRows(payload){
 const rows=Array.isArray(payload?.mal)?payload.mal:[],year=num(rows[0]?.[2])||0;
 const out=[];
 rows.forEach(row=>{
  const m=txt(row?.[2]).match(/^(\d{1,2})\/(\d{1,2})\s*[~～]\s*(\d{1,2})\/(\d{1,2})$/);
  if(!m||!/주차/.test(txt(row?.[3])))return;
  const iso=(mo,d)=>`${year}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  out.push({start:iso(m[1],m[2]),end:iso(m[3],m[4]),total:cwValue(row[4]),gs:cwValue(row[5]),sp:cwValue(row[6]),ugs:cwValue(row[7])});
 });
 return {year,rows:out};
}
function cwDays(start,end){const out=[];for(let d=start;d<=end;d=cwShift(d,1))out.push(d);return out;}
function cwInquiryTotals(payload,year,range){
 const mal=cwMalWeeklyRows(payload);
 if(!mal.rows.length||mal.year!==Number(year))return null;
 const hit=mal.rows.filter(x=>x.start<=range.end&&x.end>=range.start);
 if(!hit.length||hit.every(x=>x.total===null))return null;
 const sum=key=>hit.reduce((s,x)=>s+(x[key]||0),0);
 const missing=cwDays(range.start,range.end).filter(d=>!hit.some(x=>x.start<=d&&x.end>=d));
 return {total:sum('total'),gs:sum('gs'),sp:sum('sp'),ugs:sum('ugs'),missing,rows:hit};
}
/* 사업 문의: 연도별 문의 원장(상담번호의 월-일이 접수일). 통계 AB 표의 '발전사업 주간 문의·진행'과 같은 기준. */
function cwLedger(payload,year){const y=payload?.yearData?.[year];return y?y.records||[]:null;}
const cwActive=r=>/진행|계약/.test(txt(r.ct));
function cwBusinessWeek(payload,year,range){
 const ledger=cwLedger(payload,year);if(!ledger)return null;
 const rows=ledger.filter(r=>r.inquiryDate>=range.start&&r.inquiryDate<=range.end);
 const split=list=>({gs:list.filter(r=>r.src!=='소개'&&r.corp==='그랜드썬').length,sp:list.filter(r=>r.src!=='소개'&&r.corp==='SP').length,ugs:list.filter(r=>r.src!=='소개'&&r.corp==='UGS').length,ref:list.filter(r=>r.src==='소개').length,total:list.length});
 return {all:split(rows),active:split(rows.filter(cwActive)),rows};
}
function cwMeetingRows(payload){
 const found=new Map();
 for(const sh of payload?.weeklyMeetings?.sheets||[]){
  const name=sh.sheet.match(/^(\d{2})\.(\d{2})$/);if(!name)continue;
  const year=sh.year||2000+Number(name[1]),month=sh.month||Number(name[2]);
  const header=(sh.rows||[]).find(row=>txt(row[0])==='날짜')||[];
  const hasMarketingCapacity=/마케팅.*미팅.*용량/.test(txt(header[4])),hasMarketingCount=/마케팅.*미팅.*건수/.test(txt(header[5])),hasReferralCapacity=/소개.*미팅.*용량/.test(txt(header[6])),hasReferralCount=/소개.*미팅.*건수/.test(txt(header[7]));
  for(const row of sh.rows||[]){
   if(!/^\d+주차$/.test(txt(row[1])))continue;
   const dates=cwPeriod(row[0],year,month);if(!dates||new Date(dates.start+'T00:00:00Z').getUTCDay()!==5||cwShift(dates.start,6)!==dates.end)continue;
   const item={...dates,sheet:sh.sheet,gid:sh.gid,period:txt(row[0]),week:txt(row[1]),capacity:cwValue(row[2]),count:cwValue(row[3]),marketingCapacity:hasMarketingCapacity?cwValue(row[4]):null,marketingCount:hasMarketingCount?cwValue(row[5]):null,referralCapacity:hasReferralCapacity?cwValue(row[6]):null,referralCount:hasReferralCount?cwValue(row[7]):null};
   // A week repeated at a month boundary must not be counted twice.
   if(!found.has(item.start)||item.count!==null)found.set(item.start,item);
  }
 }
 return [...found.values()].sort((a,b)=>a.start.localeCompare(b.start));
}
/* 주간 미팅: 통계 시트 A~N 미팅 원장에서 미팅날짜가 문의와 같은 주(월~금, 토·일 포함)에 드는 미팅을 센다.
   '주간 업무 진행사항' 시트 월별 탭(26.10 …)의 J~Q 주차 집계는 금~목 기준이라 기간이 달라서, 참고용 대조로만 보여 준다. */
function cwLedgerMeetings(ledger,range,today){
 const rows=(ledger||[]).filter(r=>r.date&&r.date>=range.start&&r.date<=range.weekEnd);
 const sum=list=>({n:list.length,cap:Math.round(list.reduce((s,r)=>s+(Number(r.cap)||0),0)*1000)/1000});
 const owners=[...new Set(rows.map(r=>txt(r.own)||'미지정'))].map(name=>{const list=rows.filter(r=>(txt(r.own)||'미지정')===name);return {name,...sum(list),mk:list.filter(r=>r.src==='마케팅').length,ref:list.filter(r=>r.src==='소개').length};}).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
 return {...sum(rows),marketing:sum(rows.filter(r=>r.src==='마케팅')),referral:sum(rows.filter(r=>r.src==='소개')),scheduled:today?rows.filter(r=>r.date>today).length:0,weekend:rows.filter(r=>r.date>range.end).length,owners,rows};
}
function cwData(year,week,payload=V10.payload,ledger=(typeof DB!=='undefined'&&DB?DB.ledger:[]),today=(typeof v10Today==='function'?v10Today():'')){
 const range=cwRange(year,week),totals=cwInquiryTotals(payload,year,range),biz=cwBusinessWeek(payload,year,range),sheet=cwMeetingRows(payload).find(r=>r.start===range.sheetStart&&r.end===range.sheetEnd);
 const meeting={...cwLedgerMeetings(ledger,range,today),source:'ledger'};
 return {range,totals,biz,meeting,sheet};
}
const cwLabel=(a,b)=>`${a.slice(5).replace('-','/')} ~ ${b.slice(5).replace('-','/')}`;
const cwShow=(value,unit='건')=>value===null||value===undefined?'—':`${Number(value).toLocaleString('ko-KR',{maximumFractionDigits:3})}${unit}`;
function cwCard(label,value,note,color){return `<article class="v10-kpi" style="--metric:${color}"><span class="label">${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></article>`;}
/* 연간 주차별 그래프(2026-12-08): 문의(선) · 미팅 건수(막대) · 미팅 용량(막대)을 같은 주차 축 위에 세 칸으로 나눠 그린다.
   단위와 크기가 달라 한 눈금에 겹치지 않는다. 자료가 없는 주(아직 오지 않은 주 · 원본 없음)는 0 으로 그리지 않고 비워 둔다.
   세로 칸(주차)을 누르면 그 주로 이동한다(data-cw-week). 아래 표가 같은 숫자의 표 보기다. */
/* 눈금 맨 위 값: 가운데 눈금(절반)이 깔끔한 숫자가 되도록 고른다. */
function cwNice(v){if(!(v>0))return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),m=v/p;return (p<=1?[2,4,6,8,10]:[1,2,3,4,5,6,8,10]).find(step=>m<=step+1e-9)*p;}
function cwYearChart(year,week,items){
 const N=items.length,W=1280,PL=66,PR=18,cw=(W-PL-PR)/N,X=k=>PL+cw*(k+.5);
 const LINES=[['total','전체 문의',V10.colors[0]],['biz','발전사업 문의',V10.colors[1]],['active','발전사업 진행',V10.colors[4]]],BAR=V10.colors[3];
 const top=v=>cwNice(Math.max(1,...v.map(x=>x||0)));
 const bands=[{y:36,h:150,title:'문의',unit:'건',max:top(items.flatMap(x=>LINES.map(([k])=>x[k])))},{y:230,h:86,title:'미팅 건수',unit:'건',key:'mt',max:top(items.map(x=>x.mt))},{y:360,h:86,title:'미팅 용량',unit:'kW',key:'cap',max:top(items.map(x=>x.cap))}];
 const last=bands[bands.length-1],y0=bands[0].y-8,y1=last.y+last.h,H=y1+46,num=(v,digits=1)=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:digits});
 const now=year===Number(v10Today().slice(0,4))?cwThisWeek(year):0,known=v=>v!==null&&v!==undefined;
 let g=`<rect class="cw-year-sel" x="${(PL+cw*(week-1)).toFixed(1)}" y="${y0}" width="${cw.toFixed(1)}" height="${y1-y0}" rx="3"/>`;
 if(now&&now!==week)g+=`<line class="cw-year-now" x1="${X(now-1).toFixed(1)}" y1="${y0}" x2="${X(now-1).toFixed(1)}" y2="${y1}"/>`;
 for(const b of bands){
  const Y=v=>b.y+b.h-b.h*(v/b.max);
  g+=`<text class="cw-year-title" x="${PL}" y="${b.y-16}">${esc(b.title)} <tspan class="cw-year-unit">(${esc(b.unit)})</tspan></text>`;
  for(const f of [0,.5,1]){const y=Y(b.max*f).toFixed(1);g+=`<line class="${f?'gl':'ax'}" x1="${PL}" y1="${y}" x2="${W-PR}" y2="${y}"/><text x="${PL-9}" y="${(Number(y)+4.5).toFixed(1)}" text-anchor="end">${esc(num(b.max*f))}</text>`;}
  if(b.key){
   const bw=Math.max(3,cw*.6),base=b.y+b.h;
   items.forEach((x,k)=>{const v=x[b.key];if(!known(v)||!(v>0))return;const l=X(k)-bw/2,t=Y(v),r=Math.min(3,bw/2,base-t);
    g+=`<path d="M${l.toFixed(1)},${base}V${(t+r).toFixed(1)}Q${l.toFixed(1)},${t.toFixed(1)} ${(l+r).toFixed(1)},${t.toFixed(1)}H${(l+bw-r).toFixed(1)}Q${(l+bw).toFixed(1)},${t.toFixed(1)} ${(l+bw).toFixed(1)},${(t+r).toFixed(1)}V${base}Z" fill="${BAR}"/>`;});
   const sel=items[week-1]?.[b.key];if(known(sel))g+=`<text class="cw-year-val" x="${X(week-1).toFixed(1)}" y="${(Y(sel)-7).toFixed(1)}" text-anchor="middle">${esc(num(sel,b.key==='cap'?0:1))}</text>`;
  }else for(const [key,,color] of LINES){
   let d='',pen=false;
   items.forEach((x,k)=>{const v=x[key];if(!known(v)){pen=false;return;}d+=`${pen?'L':'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`;pen=true;});
   if(d)g+=`<path class="cw-year-line" d="${d}" stroke="${color}"/>`;
   items.forEach((x,k)=>{const v=x[key];if(!known(v))return;const lone=!known(items[k-1]?.[key])&&!known(items[k+1]?.[key]),on=k===week-1;
    if(lone||on)g+=`<circle cx="${X(k).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${on?4.5:2.5}" fill="${color}" stroke="var(--surface)" stroke-width="2"/>`;});
  }
 }
 for(let w=1;w<=N;w++){const on=w===week;if(!on&&((w-1)%4||Math.abs(w-week)<3))continue;g+=`<text class="cw-year-x${on?' on':''}" x="${X(w-1).toFixed(1)}" y="${y1+20}" text-anchor="middle">${w}주</text>`;}
 if(now)g+=`<text class="cw-year-x${now===week?' on':''}" x="${X(now-1).toFixed(1)}" y="${y1+38}" text-anchor="middle">이번 주</text>`;
 g+=`<line class="cw-year-cross" x1="0" y1="${y0}" x2="0" y2="${y1}" opacity="0"/>`+items.map((_,k)=>`<rect class="cw-year-hit" data-cw-week="${k+1}" data-k="${k}" x="${(PL+cw*k).toFixed(1)}" y="${y0}" width="${cw.toFixed(1)}" height="${y1-y0}"/>`).join('');
 const row=(color,name,value,unit)=>`<div class="row"><span class="nm"><i style="background:${color}"></i>${esc(name)}</span><span class="nv">${esc(cwShow(value,unit))}</span></div>`;
 CW.yearTip=items.map((x,k)=>`<b>${k+1}주차 · ${esc(cwLabel(x.range.start,x.range.end))}</b>`+LINES.map(([key,name,color])=>row(color,name,x[key],'건')).join('')+row(BAR,'미팅 건수',x.mt,'건')+row(BAR,'미팅 용량',x.cap,' kW'));
 const legend=LINES.map(([,name,color])=>`<span><i class="ln" style="background:${color}"></i>${esc(name)}</span>`).join('')+`<span><i style="background:${BAR}"></i>미팅 (건수 · 용량)</span>`;
 return `<div class="cw-year-chart"><div class="cw-legend">${legend}</div><div class="cw-year-scroll"><svg class="cw-year-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${year}년 주차별 문의 · 미팅 건수 · 미팅 용량 그래프. 같은 숫자가 아래 표에 있습니다.">${g}</svg></div><div class="tip" role="status"></div></div>`;
}
function cwView(){
 const year=Number(DB.year),week=cwSelected(year),{range:r,totals,biz,meeting,sheet}=cwData(year,week),count=cwWeekCount(year);
 const meetingRows=cwMeetingRows(V10.payload),malYear=cwMalWeeklyRows(V10.payload).year;
 const missingNote=totals?.missing?.length?` · ${totals.missing.map(d=>d.slice(5).replace('-','/')).join(', ')} 구간은 원본 표에 없음`:'';
 const totalSub=totals?`말 시트 주차 표${missingNote}`:(malYear&&malYear!==year?`${year}년 전체 문의 주차 원본 없음 (말 시트는 ${malYear}년)`:'말 시트 주차 표에 이 주가 아직 없음');
 const bizSub=biz?`문의 원장 접수일 기준 · 진행 ${i(biz.active.total)}건${biz.all.ref?` · 소개 ${i(biz.all.ref)}건`:''}`:`${year}년 문의 원장 미연결`;
 const sheetRef=sheet&&sheet.count!==null?` 참고: 주간 업무 진행사항 시트 ${esc(sheet.sheet)} 탭의 금~목(${cwLabel(r.sheetStart,r.sheetEnd)}) 집계는 ${i(sheet.count)}건 · ${esc(cwShow(sheet.capacity,' kW'))}입니다. 기간이 달라 숫자가 다를 수 있습니다.`:'';
 const meetingSub=`미팅 원장 미팅날짜 기준${meeting.weekend?` · 토·일 ${i(meeting.weekend)}건 포함`:''}${meeting.scheduled?` · 예정 ${i(meeting.scheduled)}건 포함`:''}`;
 const tile=(color,label,period,value,unit,line2,sub)=>`<article class="cw-tile" style="--metric:${color}"><header><b>${esc(label)}</b><span>${esc(period)}</span></header><div class="cw-tile-value">${value}<em>${unit}</em></div><div class="cw-tile-line">${line2}</div><small>${sub}</small></article>`;
 const summary=`<div class="cw-tiles">`
  +tile(V10.colors[0],'주간 문의',`${cwLabel(r.start,r.end)} · 월~금`,cwShow(totals?totals.total:null,''),totals?'건':'',totals?`그랜드썬 ${cwShow(totals.gs)} · SP ${cwShow(totals.sp)} · 유지에스 ${cwShow(totals.ugs)}`:'—',esc(totalSub))
  +tile(V10.colors[1],'발전사업 주간 문의',`${cwLabel(r.start,r.end)} · 월~금`,cwShow(biz?biz.all.total:null,''),biz?'건':'',biz?`진행 <b>${i(biz.active.total)}건</b> · 마케팅 ${i(biz.all.total-biz.all.ref)}건 · 소개 ${i(biz.all.ref)}건`:'—',esc(biz?'문의 원장 접수일 기준':bizSub))
  +tile(V10.colors[3],'주간 미팅',`${cwLabel(r.start,r.end)} · 월~금`,i(meeting.n),'건',`용량 <b>${esc(cwShow(meeting.cap,' kW'))}</b>${meeting.n&&meeting.cap?` · 건당 ${d1(meeting.cap/meeting.n)} kW`:''} · 마케팅 ${cwShow(meeting.marketing.n)} · 소개 ${cwShow(meeting.referral.n)}`,esc(meetingSub))
  +`</div>`;
 // Stacked horizontal bars: every row shares one scale so lengths compare directly.
 const CW_CORP=[['gs','그랜드썬',V10.colors[0]],['sp','SP',V10.colors[2]],['ugs','유지에스',V10.colors[4]],['ref','소개',V10.colors[5]]];
 const cwBar=(segments,total,max,label,valueText,note)=>{
  const segs=segments.filter(x=>x.value>0).map(x=>`<span style="flex:${x.value};background:${x.color}" title="${esc(x.name)} ${i(x.value)}건">${x.value/max>0.09?i(x.value):''}</span>`).join('');
  const width=max>0&&total!==null?Math.max(total/max*100,total>0?2:0):0;
  return `<div class="cw-bar-row"><div class="cw-bar-label">${label}</div><div class="cw-bar-track"><div class="cw-bar" style="width:${width.toFixed(1)}%">${segs}</div></div><div class="cw-bar-value">${valueText}</div><div class="cw-bar-note">${note||''}</div></div>`;
 };
 const legend=items=>`<div class="cw-legend">${items.map(([name,color])=>`<span><i style="background:${color}"></i>${esc(name)}</span>`).join('')}</div>`;
 const rate=(a,b)=>a!==null&&b?`${Math.round(a/b*100)}%`:'—';
 const inqMax=Math.max(totals?totals.total:0,biz?biz.all.total:0,1);
 const corpSegs=src=>CW_CORP.map(([k,name,color])=>({name,color,value:src?.[k]||0}));
 const inquiryBody=(totals||biz)?`<div class="cw-bars">`
  +cwBar(corpSegs(totals),totals?totals.total:null,inqMax,'전체 문의',`<b>${cwShow(totals?totals.total:null)}</b>`,totals?`그랜드썬 ${i(totals.gs)} · SP ${i(totals.sp)} · 유지에스 ${i(totals.ugs)}`:esc(totalSub))
  +cwBar(corpSegs(biz?.all),biz?biz.all.total:null,inqMax,'발전사업 문의',`<b>${cwShow(biz?biz.all.total:null)}</b>`,biz&&totals?`전체의 ${rate(biz.all.total,totals.total)} · 소개 ${i(biz.all.ref)}건`:(biz?`소개 ${i(biz.all.ref)}건`:'문의 원장 미연결'))
  +cwBar(corpSegs(biz?.active),biz?biz.active.total:null,inqMax,'발전사업 진행',`<b>${cwShow(biz?biz.active.total:null)}</b>`,biz?`발전사업 문의의 ${rate(biz.active.total,biz.all.total)} · 진행·계약 상태`:'')
  +`</div>`+legend(CW_CORP.map(([k,name,color])=>[name,color]))
  :v10Empty('이 주의 문의 원본 자료가 연결되지 않았습니다.');
 const SRC_COLORS={마케팅:V10.colors[0],소개:V10.colors[5]};
 const mtMax=Math.max(meeting.n,...meeting.owners.map(o=>o.n),1);
 const SRC_ETC='#9aa3b2',srcSeg=(mk,ref,n)=>[{name:'마케팅',color:SRC_COLORS.마케팅,value:mk||0},{name:'소개',color:SRC_COLORS.소개,value:ref||0},{name:'그 외',color:SRC_ETC,value:Math.max(0,(n||0)-(mk||0)-(ref||0))}];
 const mkN=meeting.marketing.n,refN=meeting.referral.n,splitKnown=mkN!==null&&refN!==null;
 const meetingBody=`<div class="cw-bars">`
  +cwBar(splitKnown?srcSeg(mkN,refN,meeting.n):[{name:'전체',color:V10.colors[3],value:meeting.n}],meeting.n,mtMax,'<b>전체</b>',`<b>${i(meeting.n)}건</b>`,`${esc(cwShow(meeting.cap,' kW'))}${meeting.n&&meeting.cap?` · 건당 ${d1(meeting.cap/meeting.n)} kW`:''}${splitKnown?` · 마케팅 ${i(mkN)} / 소개 ${i(refN)}`:''}`)
  +meeting.owners.map(o=>cwBar(srcSeg(o.mk,o.ref,o.n),o.n,mtMax,esc(o.name),`<b>${i(o.n)}건</b>`,`${esc(cwShow(o.cap,' kW'))}${o.n?` · 건당 ${d1(o.cap/o.n)} kW`:''}`)).join('')
  +`</div>`+legend([['마케팅',SRC_COLORS.마케팅],['소개',SRC_COLORS.소개]].concat(meeting.n-(mkN||0)-(refN||0)>0?[['그 외',SRC_ETC]]:[]))
  +(meeting.owners.length?'':v10Empty(meeting.n?'원장에 담당자가 적힌 미팅이 없습니다.':'이 주에 기록된 미팅이 없습니다.'));
 const today=v10Today();
 const items=Array.from({length:count},(_,n)=>{const d=cwData(year,n+1),future=d.range.start>today,noMeeting=future&&!d.meeting.n;return {range:d.range,total:d.totals?d.totals.total:null,biz:future||!d.biz?null:d.biz.all.total,active:future||!d.biz?null:d.biz.active.total,mt:noMeeting?null:d.meeting.n,cap:noMeeting?null:d.meeting.cap};});
 const rows=items.map((x,n)=>[`<button class="easy-link ${n+1===week?'cw-selected':''}" data-cw-week="${n+1}">${n+1}주차</button>`,cwLabel(x.range.start,x.range.end),cwShow(x.total),cwShow(x.biz),cwShow(x.active),cwShow(x.mt),cwShow(x.cap,' kW')]);
 return easyLead('컨설팅 주간 실적',`${year}년 ${week}주차 · 같은 주(월~금)의 문의와 미팅입니다. 주차는 위 조회 바에서 바꿉니다.`,`${year}년 ${week}주차${week===cwThisWeek(year)?' · 이번 주':''}`)+summary
 +`<div class="cw-panels">${v10Panel('유입별 주간 문의',`${cwLabel(r.start,r.end)} · 월~금 · 전체 → 발전사업 → 진행 순으로 좁아집니다`,inquiryBody+`<p class="v10-note">전체 문의는 말 시트 주차 표(법인별), 발전사업 문의·진행은 ${year}년 문의 원장 접수일 기준. 막대 길이는 세 줄이 같은 눈금입니다.</p><a class="easy-link" href="${SALES_MEETING_SOURCE.inquiry}" target="_blank" rel="noopener">문의 원본 열기 ↗</a>`)}${v10Panel('주간 미팅 실적',`${cwLabel(r.start,r.end)} · 월~금 · 전체와 담당자별, 마케팅·소개로 나눔`,meetingBody+`<p class="v10-note">미팅은 통계 시트 미팅 원장의 미팅날짜 기준으로, 문의와 같은 주(월~금)에 한 미팅을 셉니다.${sheetRef}</p><a class="easy-link" href="${SALES_MEETING_SOURCE.meeting}" target="_blank" rel="noopener">미팅 원본 열기 ↗</a>${sheetRef?` · <a class="easy-link" href="https://docs.google.com/spreadsheets/d/1DkUE6SYR9uyS3TGzlRTq28yuGluYpnuF2yuyCt_2lx8/edit?gid=${sheet?.gid||1866167974}" target="_blank" rel="noopener">주간 업무 진행사항 시트 열기 ↗</a>`:''}`)}</div>`
 +((CW.error||V10.payload?.weeklyMeetings?.errors?.length)?`<div class="v10-callout" role="status">참고용 주간 업무 진행사항 시트 연결 확인 필요: ${esc(CW.error||V10.payload.weeklyMeetings.errors.join(' / '))}</div>`:'')
 +`<p class="v10-note">주차는 ISO 연간 주차를 사용합니다.${count===53?' '+year+'년은 달력상 53주차가 있어 연말 누락 없이 표시합니다.':''} 문의와 미팅은 같은 주(월~금)로 봅니다. 같은 주라도 서로 다른 건이므로 전환율로 읽지 않습니다. 전체 문의는 말 시트 주차 표, 발전사업 문의는 문의 원장 접수일, 미팅은 통계 시트 미팅 원장의 미팅날짜 기준입니다.</p>`
 +v10Panel('연간 주차별 비교','그래프나 표의 주차를 누르면 해당 주의 상세 자료로 이동합니다.',cwYearChart(year,week,items)+v10Table(['주차','기간 (월~금)','전체 문의','발전사업 문의','발전사업 진행','미팅 건수','미팅 용량'],rows))
 +`<p class="v10-note">참고용 주간 업무 진행사항 시트 갱신: ${esc(V10.payload?.weeklyMeetings?.at?new Date(V10.payload.weeklyMeetings.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'연결 대기')}</p>`;
}
function cwLoad(){
 if(V10.payload?.weeklyMeetings||CW.loading||CW.error||typeof google==='undefined'||!google.script?.run)return;
 CW.loading=true;dashApi('collectWeeklyMeetingDataV10',[]).then(d=>{CW.loading=false;V10.payload.weeklyMeetings=d;if(state.sect==='weekly')render();},e=>{CW.loading=false;CW.error=String(e.message||e);if(state.sect==='weekly')render();});
}
SECTIONS.push({k:'weekly',t:'주간 실적',g:'실적',basis:'exec'});
VIEWS.weekly=()=>{cwLoad();return cwView();};
EASY_MENU.find(x=>x.k==='summary').items.push(['weekly','주간 실적']);
if(state.sect==='overall')state.sect='weekly'; // the weekly view is the landing screen
const cwOriginalPeriod=renderPeriod;
// The week picker lives in the top toolbar, right after the year, so the period bar and the
// weekly view read as one control: 연간 주차 [select] → 이전 주 · 이번 주 · 다음 주.
function cwToolbarHTML(year){
 const week=cwSelected(year),count=cwWeekCount(year),today=cwThisWeek(year),range=cwRange(year,week);
 const options=Array.from({length:count},(_,n)=>{const w=cwRange(year,n+1);return `<option value="${n+1}" ${week===n+1?'selected':''}>${n+1}주차 · ${cwLabel(w.start,w.end)}${n+1===today?' · 이번 주':''}</option>`;}).join('');
 return `<label class="cw-pick">연간 주차<select id="consultingWeek" aria-label="연간 주차">${options}</select></label><div class="cw-nav" role="group" aria-label="주차 이동"><button class="btn cw-step" type="button" data-cw-step="-1" ${week===1?'disabled':''}>◀ 이전 주</button><button class="btn cw-now${week===today?' on':''}" type="button" data-cw-today ${week===today?'aria-current="true"':''}>이번 주</button><button class="btn cw-step" type="button" data-cw-step="1" ${week===count?'disabled':''}>다음 주 ▶</button></div><strong class="cw-current">${year}년 ${week}주차 <small>문의 · 미팅 ${cwLabel(range.start,range.end)} (월~금)</small></strong>`;
}
/* 주간 범위를 지원하는 화면: 문의·미팅 전환, 유입·법인·지역·용량. 월별 ↔ 주간 토글은 브라우저에 기억한다. */
const CW_SCOPED=['inquiry','meetCoh','source','corp','region','capacity'];
CW.scope=store.get('v10_cwScope','month');
const cwScopeActive=()=>state.sect==='weekly'||(CW_SCOPED.includes(state.sect)&&CW.scope==='week');
const cwScopeToggle=()=>`<div class="seg cw-scope" role="group" aria-label="조회 단위"><button type="button" data-cw-scope="month" class="${CW.scope==='month'?'on':''}">월별</button><button type="button" data-cw-scope="week" class="${CW.scope==='week'?'on':''}">주간</button></div>`;
renderPeriod=function(){cwOriginalPeriod();const weekly=cwScopeActive(),scoped=CW_SCOPED.includes(state.sect);document.body.classList.toggle('cw-weekly',weekly);document.body.classList.toggle('cw-scoped',scoped);
 const toolbar=document.querySelector('.easy-toolbar');let slot=document.getElementById('cwToolbarWeek'),toggle=document.getElementById('cwScopeToggle');
 if(scoped&&toolbar){if(!toggle){toggle=document.createElement('div');toggle.id='cwScopeToggle';toggle.className='cw-toolbar';const period=toolbar.querySelector('.easy-period');period?period.before(toggle):toolbar.prepend(toggle);}toggle.innerHTML=cwScopeToggle();}
 else toggle?.remove?.();
 if(weekly&&toolbar){if(!slot){slot=document.createElement('div');slot.id='cwToolbarWeek';slot.className='cw-toolbar';const period=toolbar.querySelector('.easy-period');period?period.after(slot):toolbar.prepend(slot);}slot.innerHTML=cwToolbarHTML(Number(DB.year));}
 else slot?.remove?.();
 if(weekly){const w=cwSelected(Number(DB.year)),r=cwRange(Number(DB.year),w);$('#easyPeriodNote').textContent=`${DB.year}년 ${w}주차 · ${cwLabel(r.start,r.end)} (월~금) · 문의와 미팅 같은 주 · 부서 전체`;} };
document.addEventListener('click',e=>{const b=e.target.closest('[data-cw-scope]');if(!b)return;CW.scope=b.dataset.cwScope;store.set('v10_cwScope',CW.scope);render();});

/* ---- 주간 모드의 문의·상담 화면 ---- */
function cwInquiryNoDate(no,year){const m=txt(no).match(/^(?:(?:sp|ugs)[- ]?)?(\d{1,2})-(\d{2})/i);return m?`${year}-${String(m[1]).padStart(2,'0')}-${m[2]}`:'';}
function cwWeekSet(year,week){
 const r=cwRange(year,week),totals=cwInquiryTotals(V10.payload,year,r),ledger=cwLedger(V10.payload,year)||[];
 const inquiries=ledger.filter(x=>x.inquiryDate>=r.start&&x.inquiryDate<=r.end);
 const meetings=DB.ledger.filter(x=>{const d=cwInquiryNoDate(x.no,year);return d>=r.start&&d<=r.end&&x.date;});
 return {range:r,totals,inquiries,meetings,sum:sumRows(meetings),power:inquiries.filter(x=>/^발전사업/.test(x.type)),powerMeet:meetings.filter(x=>/^발전사업/.test(x.type))};
}
function cwWeekAxis(year,week,n=12){const out=[];for(let w=Math.max(1,week-n+1);w<=week;w++)out.push({label:`${w}주`,week:w});return out;}
function cwWeeklyInquiry(){
 const year=Number(DB.year),week=cwSelected(year),d=cwWeekSet(year,week),axis=cwWeekAxis(year,week),sets=axis.map(a=>cwWeekSet(year,a.week));
 const credits=v10ConsultingCredits(d.meetings),people=[...credits.values()].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'ko'));
 const byName=name=>d.meetings.filter(x=>(txt(x.cons)||'미지정')===name);
 // 주간 집계를 월별 화면과 같은 모양(easyConversionPoint)으로 맞춘다: 발전사업 문의는 원장 접수일, 마케팅/소개는 원장의 유입.
 const point=x=>easyConversionPoint(x.totals?x.totals.total:null,x.inquiries.length,x.inquiries.filter(q=>v10Source(q.src)==='마케팅').length,x.inquiries.filter(q=>v10Source(q.src)==='소개').length,x.meetings);
 const p=point(d),points=sets.map(point);
 return easyLead(`${week}주차에 들어온 문의가 미팅으로 이어졌나요?`,`${cwLabel(d.range.start,d.range.end)} 월~금에 접수된 문의의 후속 성과입니다. 이후 다른 주에 진행한 미팅도 포함합니다.`,'문의 접수일 기준')
 +easyConversionKpis(p,'말 시트 주차 표 · 월~금',cwShow(d.totals?d.totals.total:null,' 건'))
 +easyConversionBody(axis,points,{noun:'주차',partial:year===Number(v10Today().slice(0,4))?axis.findIndex(a=>a.week===cwThisWeek(year)):-1,powerName:'발전사업 문의',inquirySub:'전체 문의는 말 시트 주차 표, 발전사업 문의는 문의 원장 접수일 · 월~금',cohortSub:'접수 주차 기준 · 이후에 진행한 미팅 포함',rateSub:`최근 ${axis.length}주 · 분자·분모 모두 발전사업 기준 · 최근 주는 계속 올라갑니다`,
   splitPanel:easySourceSplit([['마케팅',null,p.pwrMk,p.mk],['소개',null,p.pwrRef,p.ref]],d.totals?d.totals.total:null,d.inquiries.length,d.meetings,`${week}주차 접수 문의 · 발전사업 문의는 문의 원장 접수일, 미팅은 그 문의에서 이어진 미팅 원장`),
   peoplePanel:v10Panel('컨설팅 담당자 실적',`${week}주차 접수 문의에서 이어진 미팅 · 통계 시트 미팅 원장 기준`,people.length?v10Table(['담당자','실적 점수','단독 (1점)','분담 (0.5점)','컨설팅 담당','제안서 작성','미팅 용량'],people.map(p=>[esc(p.name),`<b>${v10Score(p.score)}점</b>`,i(p.solo)+'건',i(p.shared)+'건',i(p.asCons)+'건',i(p.asProp)+'건',capS(sumRows(byName(p.name)).cap)]))+`<p class="v10-note">컨설팅 담당자와 제안서 작성자가 같으면 1점, 다르면 0.5점씩. 점수 합계 ${v10Score(people.reduce((s,p)=>s+p.score,0))}점 = 미팅 ${i(d.meetings.length)}건.</p>`:v10Empty('이 주 문의에서 이어진 미팅이 아직 없습니다.'))});
}
function cwWeeklyMarket(k){
 const year=Number(DB.year),week=cwSelected(year),d=cwWeekSet(year,week),label=`${week}주차 · 문의 ${cwLabel(d.range.start,d.range.end)}`;
 const row=(name,inqAll,inqRows,mtRows)=>{const s=sumRows(mtRows),pw=inqRows.filter(x=>/^발전사업/.test(x.type)).length,pm=mtRows.filter(x=>/^발전사업/.test(x.type)).length;return [esc(name),inqAll===undefined?'—':cwShow(inqAll),i(inqRows.length),i(mtRows.length),v10Rate(pm,pw),capS(s.cap),d1(s.avg)+' kW'];};
 const head=['구분','전체 문의 (말)','발전사업 문의','미팅','발전 미팅 전환율','미팅 용량','평균 용량'];
 if(k==='source'){
  const rows=[['마케팅','소개'].map(name=>row(name,undefined,d.inquiries.filter(x=>x.src===name),d.meetings.filter(x=>v10Source(x.src)===name)))].flat();
  return v10Banner('마케팅 · 소개 성과',label)+v10Panel('문의부터 미팅까지','발전사업 문의는 문의 원장 접수일(월~금), 미팅은 그 문의에서 이어진 미팅 원장 기준. 말 시트 주차 표에는 유입 구분이 없어 전체 문의는 —.',v10Table(head,rows));
 }
 if(k==='corp'){
  const map={그랜드썬:d.totals?.gs,SP:d.totals?.sp,UGS:d.totals?.ugs};
  const rows=['그랜드썬','SP','UGS'].map(name=>row(name,map[name]===undefined?undefined:(map[name]??null),d.inquiries.filter(x=>v10Corp(x.corp)===name),d.meetings.filter(x=>v10Corp(x.corp)===name)));
  return v10Banner('법인별 문의 성과',label)+v10Panel('문의부터 미팅까지','전체 문의는 말 시트 주차 표의 법인별 건수, 발전사업 문의는 문의 원장, 미팅은 그 문의에서 이어진 미팅 원장 기준.',v10Table(head,rows));
 }
 if(k==='region'){
  const rows=RG_ORDER.map(name=>row(name,undefined,d.inquiries.filter(x=>regionOf(x.reg)===name||x.reg===name),d.meetings.filter(x=>regionOf(x.reg)===name||x.reg===name)));
  return v10Banner('지역별 문의와 미팅',label)+v10Panel('권역별 실적','발전사업 문의는 문의 원장의 지역(접수일 기준), 미팅은 그 문의에서 이어진 미팅 원장 기준. 지역 미기재 건은 제외.',v10Table(head,rows));
 }
 const recorded=d.meetings.filter(r=>r.cap>0),bands=capBands(recorded),labels=['50 kW 미만','50~100 kW 미만','100~300 kW 미만','300~500 kW 미만','500~1,000 kW 미만','1,000~1,500 kW 미만','1,500~2,000 kW 미만','2,000 kW 이상'];
 return v10Banner('미팅 용량 분석',label)+v10Panel('용량 구간별 비율',`${week}주차 문의에서 이어진 미팅 중 용량이 기록된 ${i(recorded.length)}건 기준`,v10Table(['용량 구간','미팅','건수 비중','미팅 용량','평균 용량'],bands.map((b,j)=>[v10RankLabel(labels[j],v10BandRank(bands,j)),i(b.n),v10Rate(b.n,recorded.length),capS(b.cap),d1(b.n?b.cap/b.n:0)+' kW'])));
}
for(const key of ['inquiry','meetCoh']){const orig=VIEWS[key];VIEWS[key]=()=>cwScopeActive()?cwWeeklyInquiry():orig();}
for(const key of ['source','corp','region','capacity']){const orig=VIEWS[key];VIEWS[key]=()=>{const k=key==='source'?'region':key;return cwScopeActive()?cwWeeklyMarket(k):orig();};}
const cwToolbar=document.querySelector('.easy-toolbar');
if(cwToolbar){const button=document.createElement('button');button.className='easy-preset cw-open';button.dataset.v10Section='weekly';button.textContent='주간 조회';cwToolbar.insertBefore(button,cwToolbar.firstChild);}
document.addEventListener('change',e=>{if(e.target.id==='consultingWeek'){CW.weeks[DB.year]=Number(e.target.value);render();}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-cw-week],[data-cw-step],[data-cw-today]');if(!b)return;const year=Number(DB.year);if(b.hasAttribute('data-cw-today')){delete CW.weeks[year];}else CW.weeks[year]=Math.max(1,Math.min(cwWeekCount(year),b.dataset.cwWeek?Number(b.dataset.cwWeek):cwSelected(year)+Number(b.dataset.cwStep)));render();});

/* 연간 주차별 그래프 위에 마우스를 올리면 그 주의 숫자를 보여 준다(세로 안내선 + 말풍선). 누르면 위의 data-cw-week 처리로 그 주로 이동한다. */
function cwYearTip(hit,show){
 const box=hit.closest('.cw-year-chart');if(!box)return;
 const tip=box.querySelector('.tip'),cross=box.querySelector('.cw-year-cross');
 if(!show){tip.classList.remove('on');if(cross)cross.setAttribute('opacity','0');return;}
 tip.innerHTML=(CW.yearTip||[])[Number(hit.dataset.k)]||'';tip.classList.add('on');
 if(cross){const x=Number(hit.getAttribute('x'))+Number(hit.getAttribute('width'))/2;cross.setAttribute('x1',x);cross.setAttribute('x2',x);cross.setAttribute('opacity','1');}
 const br=box.getBoundingClientRect(),hr=hit.getBoundingClientRect(),center=hr.left-br.left+hr.width/2,width=tip.offsetWidth;
 const left=center<br.width/2?center+14:center-width-14;
 tip.style.left=Math.max(4,Math.min(left,br.width-width-4))+'px';tip.style.top=Math.max(4,hr.top-br.top+8)+'px';
}
document.addEventListener('mouseover',e=>{const hit=e.target.closest?.('.cw-year-hit');if(hit)cwYearTip(hit,true);});
document.addEventListener('mouseout',e=>{const hit=e.target.closest?.('.cw-year-hit');if(hit&&!e.relatedTarget?.closest?.('.cw-year-hit'))cwYearTip(hit,false);});
