/* Calendar weeks connect two independently dated source reports. */
/* 고른 주차는 화면이 열려 있는 동안만 기억한다. 새로 열면(F5 포함) 항상 이번 주부터 보인다(2026-12-08 사용자 요청: 브라우저에 저장하지 않음). */
const CW={weeks:{},loading:false,error:''};
const cwISO=d=>d.toISOString().slice(0,10);
const cwShift=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return cwISO(d);};
/* 연간 1주차 = 1월 5일이 든 주의 월요일(= 그 주 수요일이 새해에 드는 첫 주 · 월~금 다섯 근무일 중 사흘 이상이 새해).
   2026-12-14 사용자: "이번 주차는 50주차다"(상담문의 26담당 탭: 12/14~12/18 = 50주차). 전에는 ISO 주차(1월 4일이 든 주)라 2026년이 한 주씩 앞서 있었다(51주차).
   이 기준이면 2026년 1주차 = 1/5~1/9(52주), 2025년 1주차 = 12/30~1/3(53주 — 12/29~1/2 가 2025년 53주차) — 계약 파일 정리base 주차 표(2026: 1/2 금 시작 52주 · 2025: 12/27 금 시작 53주)와도 같다. */
function cwWeekOne(year){const d=new Date(Date.UTC(year,0,5));d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return cwISO(d);}
function cwWeekCount(year){return Math.round((Date.parse(cwWeekOne(year+1))-Date.parse(cwWeekOne(year)))/604800000);}
/* 문의는 그 주 월~금(start~end), 미팅은 보고 주차 금~목(meetStart~meetEnd = 그 주 월요일 직전 금요일 ~ 그 주 목요일)으로 본다.
   2026-12-10 사용자: "49주차가 11/30~12/04로 되어 있는데 실제로는 11/27~12/3 — 금요일부터 목요일까지 확인하기 때문".
   '주간 업무 진행사항' 시트와 월별 화면의 보고 주차가 같은 금~목이라, 주차별 미팅을 더하면 월별 보고 미팅 숫자가 된다(12월 = 8 + 12 + 3 = 23건 확인).
   (2026-12-08 에는 미팅도 문의와 같은 월~금으로 셌다 — 그래서 월별과 주차별 숫자가 달랐다.)
   계약도 금~목이다(2026-12-10 사용자: "계약실적의 주차는 금요일부터 목요일까지 · 주차가 모두 월~금이 아니다 · 건마다 다르다") — cwContractWeek 참고.
   정리: 문의 = 월~금(start~end) · 미팅 = 금~목(meetStart~meetEnd) · 계약 = 금~목(계약 원장의 보고 주차).
   weekEnd = 그 주 일요일(그 주가 끝났는지 볼 때만 쓴다). sheetStart/sheetEnd = meetStart/meetEnd 와 같은 값(시트의 같은 주차 줄을 찾을 때). */
function cwRange(year,week){const start=cwShift(cwWeekOne(year),(week-1)*7),meetStart=cwShift(start,-3),meetEnd=cwShift(start,3);return {year,week,start,end:cwShift(start,4),weekEnd:cwShift(start,6),meetStart,meetEnd,sheetStart:meetStart,sheetEnd:meetEnd};}
/* 보고 월(2026-12-10 사용자: "각 월이 시작하는 주차 위에 11월 · 12월 시작 표시" · "월별은 1~30일이 아니라 주차별로 들어간 걸로"):
   미팅 주차(금~목)가 어느 달의 몇 주차인지. 말 시트 미팅 주차 표(월별 화면의 보고 주차 — v10ReportRanges)에 적힌 주는 그대로 따르고,
   표에 없는 주(아직 안 적힌 달 · 다른 해)는 그 주 화요일이 든 달로 본다 — 금 · 월 · 화 · 수 · 목 다섯 근무일의 가운데 날이라
   11/27~12/3 → 12월 1주차, 10/30~11/5 → 11월 1주차, 9/25~10/1 → 9월처럼 시트와 같은 결과가 나온다.
   반환: [{week, month, nth(그 달 몇 주차), first(그 달이 시작하는 주)}] */
function cwReportMonths(year){
 const count=cwWeekCount(year),byStart=new Map();
 try{if(typeof v10ReportRanges==='function'&&typeof DB!=='undefined'&&DB&&Number(DB.year)===Number(year))for(let m=1;m<=12;m++)v10ReportRanges([m]).forEach(r=>{if(!byStart.has(r.start))byStart.set(r.start,m);});}catch(error){}
 const out=[];let prev=0,nth=0;
 for(let w=1;w<=count;w++){const r=cwRange(year,w),tue=cwShift(r.start,1),ty=Number(tue.slice(0,4));
  let m=byStart.get(r.meetStart)||(ty===Number(year)?Number(tue.slice(5,7)):ty<Number(year)?1:12);
  if(m<prev)m=prev;
  nth=m===prev?nth+1:1;out.push({week:w,month:m,nth,first:m!==prev});prev=m;}
 return out;
}
/* 미팅실적 화면들(미팅 현황 · 담당자별 실적): 조회 바의 주차 기간을 미팅 기준(금~목)으로 적는다. */
const cwMeetSect=sect=>['meetExe','owner'].includes(sect||(typeof state!=='undefined'&&state?state.sect:''));
/* 계약 화면: 조회 바의 주차 기간을 계약 기준(금~목)으로 적는다. */
const cwContractSect=sect=>['contract','contractTeam','contractBiz','contractInq'].includes(sect||(typeof state!=='undefined'&&state?state.sect:''));
function cwThisWeek(year){return Math.max(1,Math.min(cwWeekCount(year),1+Math.floor((Date.parse(v10Today())-Date.parse(cwWeekOne(year)))/604800000)));}
/* 지난 해를 볼 때는 「이번 주」가 없다(2026-12-14: 2025년을 고르면 마지막 주에 「이번 주」가 붙던 것). */
const cwNowWeek=year=>Number(year)===Number(v10Today().slice(0,4))?cwThisWeek(year):0;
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
/* 전체 문의(주): 「상담문의」 파일 월 탭의 일별 표(문의 · 상담 일자별 화면과 같은 자료)에서 그 주 월~금을 더한다.
   2026-12-14 사용자: "전체 주간 문의 확인" — 말 시트 주차 표는 해(2026년)가 하나뿐이고 늦게 채워지는 일이 있어 일별 표를 먼저 쓴다.
   그 주의 달 탭이 없거나(아직 안 받아 옴 · 옛 해) 오늘 이후의 주면 null → 말 시트 주차 표로. */
function cwDailyWeek(payload,year,range,today=(typeof v10Today==='function'?v10Today():'9999-12-31')){
 const sheets=payload?.dailyInquiry?.sheets||[];if(!sheets.length||range.start>today)return null;
 const pad=n=>String(n).padStart(2,'0'),have=new Set(sheets.map(sh=>`${sh.year}-${pad(sh.month)}`)),days=cwDays(range.start,range.end).filter(d=>d<=today);
 if(!days.length||!days.every(d=>have.has(d.slice(0,7))))return null;
 const want=new Set(days),out={total:0,gs:0,sp:0,ugs:0,missing:[],rows:[],src:'daily'};
 sheets.forEach(sh=>(sh.days||[]).forEach(([d,t,gs,sp,ug])=>{const iso=`${sh.year}-${pad(sh.month)}-${pad(d)}`;if(!want.has(iso)||t===null||t===undefined)return;out.total+=Number(t)||0;out.gs+=Number(gs)||0;out.sp+=Number(sp)||0;out.ugs+=Number(ug)||0;out.rows.push(iso);}));
 return out;
}
function cwInquiryTotals(payload,year,range){
 const daily=cwDailyWeek(payload,year,range);if(daily)return daily;
 const mal=cwMalWeeklyRows(payload);
 if(!mal.rows.length||mal.year!==Number(year))return null;
 const hit=mal.rows.filter(x=>x.start<=range.end&&x.end>=range.start);
 if(!hit.length||hit.every(x=>x.total===null))return null;
 const sum=key=>hit.reduce((s,x)=>s+(x[key]||0),0);
 const missing=cwDays(range.start,range.end).filter(d=>!hit.some(x=>x.start<=d&&x.end>=d));
 return {total:sum('total'),gs:sum('gs'),sp:sum('sp'),ugs:sum('ugs'),missing,rows:hit,src:'mal'};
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
/* 주간 미팅: 통계 시트 A~N 미팅 원장에서 미팅날짜가 그 주차의 보고 주차(금~목 7일)에 드는 미팅을 센다. weekend = 그중 토·일 건수(참고).
   '주간 업무 진행사항' 시트 월별 탭(26.10 …)의 J~Q 주차 집계는 금~목 기준이라 기간이 달라서, 참고용 대조로만 보여 준다. */
function cwLedgerMeetings(ledger,range,today){
 const rows=(ledger||[]).filter(r=>r.date&&r.date>=range.meetStart&&r.date<=range.meetEnd);
 const sum=list=>({n:list.length,cap:Math.round(list.reduce((s,r)=>s+(Number(r.cap)||0),0)*1000)/1000});
 const owners=[...new Set(rows.map(r=>txt(r.own)||'미지정'))].map(name=>{const list=rows.filter(r=>(txt(r.own)||'미지정')===name);return {name,...sum(list),mk:list.filter(r=>r.src==='마케팅').length,ref:list.filter(r=>r.src==='소개').length};}).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
 return {...sum(rows),marketing:sum(rows.filter(r=>r.src==='마케팅')),referral:sum(rows.filter(r=>r.src==='소개')),scheduled:today?rows.filter(r=>r.date>today).length:0,weekend:rows.filter(r=>[0,6].includes(new Date(r.date+'T00:00:00Z').getUTCDay())).length,owners,rows};
}
function cwData(year,week,payload=V10.payload,ledger=(typeof DB!=='undefined'&&DB?DB.ledger:[]),today=(typeof v10Today==='function'?v10Today():'')){
 const range=cwRange(year,week),totals=cwInquiryTotals(payload,year,range),biz=cwBusinessWeek(payload,year,range),sheet=cwMeetingRows(payload).find(r=>r.start===range.sheetStart&&r.end===range.sheetEnd);
 const meeting={...cwLedgerMeetings(ledger,range,today),source:'ledger'};
 return {range,totals,biz,meeting,sheet};
}
const cwLabel=(a,b)=>`${a.slice(5).replace('-','/')} ~ ${b.slice(5).replace('-','/')}`;
const cwShow=(value,unit='건')=>value===null||value===undefined?'—':`${Number(value).toLocaleString('ko-KR',{maximumFractionDigits:3})}${unit}`;
function cwCard(label,value,note,color){return `<article class="v10-kpi" style="--metric:${color}"><span class="label">${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></article>`;}
/* 주차별 · 월별 그래프(2026-12-08): 같은 가로 축 위에 세 칸으로 나눠 그린다 — 문의(선) / 미팅 건수(막대 = 실제 한 미팅, 선 = 문의에서 이어진 미팅) / 미팅 용량(막대).
   단위와 크기가 달라 한 눈금에 겹치지 않는다. 자료가 없는 칸(아직 오지 않은 주 · 달, 원본 없음)은 0 으로 그리지 않고 비워 둔다.
   세로 칸을 누르면 그 주(data-cw-week) · 그 달(data-cw-month)로 이동한다. 아래 표가 같은 숫자의 표 보기다.
   opts.unit='month' 이면 월 12칸(opts.selected = 고른 달의 0부터 번호, opts.now = 이번 달 번호). */
const cwKnown=v=>v!==null&&v!==undefined;
/* 눈금 맨 위 값: 가운데 눈금(절반)이 깔끔한 숫자가 되도록 고른다. */
function cwNice(v){if(!(v>0))return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),m=v/p;return (p<=1?[2,4,6,8,10]:[1,2,3,4,5,6,8,10]).find(step=>m<=step+1e-9)*p;}
function cwYearChart(year,week,items,opts={}){
 /* wide = 주차가 아닌 단위(월 12칸 · 분기 4칸): 칸이 넓어서 점 · 막대마다 숫자를 적는다. opts.labels = 칸 이름, opts.attr = 누를 때 쓰는 data 속성, opts.nowLabel = 지금 칸 표시 글자. */
 const wide=!!opts.unit,N=items.length,W=1280,PL=66,PR=18,cw=(W-PL-PR)/N,X=k=>PL+cw*(k+.5);
 const picked=new Set(wide?(opts.selected||[]):[week-1]),one=picked.size===1?[...picked][0]:-1,name=k=>opts.labels?opts.labels[k]:wide?`${k+1}월`:`${k+1}주`,attr=opts.attr||(wide?'data-cw-month':'data-cw-week');
 const LINES=[['total','전체 문의',V10.colors[0]],['biz','발전사업 문의',V10.colors[1]],['active','발전사업 진행',V10.colors[4]]].filter(([key])=>items.some(x=>cwKnown(x[key]))),BAR=V10.colors[3],LINK=V10.colors[2],linked=items.some(x=>cwKnown(x.link));
 const top=v=>cwNice(Math.max(1,...v.map(x=>x||0))*(wide?1.12:1));
 const bands=[{y:36,h:wide?150:170,title:'문의',unit:'건',max:top(items.flatMap(x=>LINES.map(([key])=>x[key])))},{y:wide?230:252,h:wide?100:92,title:'미팅 건수',unit:linked?'건 · 막대 = 실제 한 미팅, 선 = 문의에서 이어진 미팅':'건',key:'mt',max:top(items.flatMap(x=>[x.mt,x.link]))},{y:wide?374:392,h:86,title:'미팅 용량',unit:'kW',key:'cap',max:top(items.map(x=>x.cap))}];
 const last=bands[bands.length-1],y0=bands[0].y-8,y1=last.y+last.h,H=y1+46,num=(v,digits=1)=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:digits});
 const now=cwKnown(opts.now)?opts.now:(wide?-1:(year===Number(v10Today().slice(0,4))?cwThisWeek(year)-1:-1));
 /* 주차 그래프(53칸)는 숫자를 다 적으면 빽빽하다 → 아래 눈금 글자가 있는 주(4주마다)와 고른 주에만 숫자와 점을 찍는다(2026-12-09 사용자 요청). 나머지는 마우스를 올리면 보인다. */
 const tick=k=>!wide&&k%4===0&&!picked.has(k)&&!(one>=0&&Math.abs(k-one)<3);
 const path=(key,Y)=>{let d='',pen=false;items.forEach((x,k)=>{const v=x[key];if(!cwKnown(v)){pen=false;return;}d+=`${pen?'L':'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`;pen=true;});return d;};
 const dots=(key,Y,color)=>items.map((x,k)=>{const v=x[key];if(!cwKnown(v))return '';const lone=!cwKnown(items[k-1]?.[key])&&!cwKnown(items[k+1]?.[key]),on=picked.has(k);
  return lone||on||wide||tick(k)?`<circle cx="${X(k).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${on?4.5:wide?3.2:tick(k)?3:2.5}" fill="${color}" stroke="var(--surface)" stroke-width="2"/>`:'';}).join('');
 const label=(k,y,text,color)=>`<text class="cw-year-val" x="${X(k).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle"${color?` style="fill:${color}"`:''}>${esc(text)}</text>`;
 let g=[...picked].filter(k=>k>=0&&k<N).map(k=>`<rect class="cw-year-sel" x="${(PL+cw*k).toFixed(1)}" y="${y0}" width="${cw.toFixed(1)}" height="${y1-y0}" rx="3"/>`).join('');
 if(now>=0&&now<N&&!picked.has(now))g+=`<line class="cw-year-now" x1="${X(now).toFixed(1)}" y1="${y0}" x2="${X(now).toFixed(1)}" y2="${y1}"/>`;
 for(const b of bands){
  const Y=v=>b.y+b.h-b.h*(v/b.max);
  g+=`<text class="cw-year-title" x="${PL}" y="${b.y-16}">${esc(b.title)} <tspan class="cw-year-unit">(${esc(b.unit)})</tspan></text>`;
  for(const f of [0,.5,1]){const y=Y(b.max*f).toFixed(1);g+=`<line class="${f?'gl':'ax'}" x1="${PL}" y1="${y}" x2="${W-PR}" y2="${y}"/><text x="${PL-9}" y="${(Number(y)+4.5).toFixed(1)}" text-anchor="end">${esc(num(b.max*f))}</text>`;}
  if(b.key){
   const bw=Math.min(34,Math.max(3,cw*.6)),base=b.y+b.h,digits=b.key==='cap'?0:1;
   items.forEach((x,k)=>{const v=x[b.key];if(!cwKnown(v)||!(v>0))return;const l=X(k)-bw/2,t=Y(v),r=Math.min(3,bw/2,base-t);
    g+=`<path d="M${l.toFixed(1)},${base}V${(t+r).toFixed(1)}Q${l.toFixed(1)},${t.toFixed(1)} ${(l+r).toFixed(1)},${t.toFixed(1)}H${(l+bw-r).toFixed(1)}Q${(l+bw).toFixed(1)},${t.toFixed(1)} ${(l+bw).toFixed(1)},${(t+r).toFixed(1)}V${base}Z" fill="${BAR}"/>`;});
   if(b.key==='mt'&&linked){const d=path('link',Y);if(d)g+=`<path class="cw-year-line" d="${d}" stroke="${LINK}"/>`;g+=dots('link',Y,LINK);}
   if(wide)items.forEach((x,k)=>{const v=x[b.key],link=b.key==='mt'?x.link:null;
    if(cwKnown(v))g+=label(k,Y(v)-7,num(v,digits));
    /* 선(이어진 미팅)의 숫자는 막대 숫자와 겹치지 않게: 가까우면 점 옆(오른쪽)으로 뺀다. */
    if(cwKnown(link))g+=cwKnown(v)&&Math.abs(Y(link)-Y(v))<18?`<text class="cw-year-val" x="${(X(k)+bw/2+6).toFixed(1)}" y="${(Y(link)+4.5).toFixed(1)}" text-anchor="start" style="fill:${LINK}">${esc(num(link))}</text>`:label(k,Y(link)-8,num(link),LINK);});
   else{const pick=one>=0?items[one]?.[b.key]:null;if(cwKnown(pick))g+=label(one,Y(Math.max(pick,b.key==='mt'&&cwKnown(items[one].link)?items[one].link:0))-8,num(pick,digits));
    items.forEach((x,k)=>{const v=x[b.key];if(tick(k)&&cwKnown(v)&&v>0)g+=`<text class="cw-year-val cw-year-some" x="${(k?X(k):X(k)-cw*.4).toFixed(1)}" y="${(Y(Math.max(v,b.key==='mt'&&cwKnown(x.link)?x.link:0))-7).toFixed(1)}" text-anchor="${k?'middle':'start'}">${esc(num(v,digits))}</text>`;});}
  }else for(const [key,,color] of LINES){const d=path(key,Y);if(d)g+=`<path class="cw-year-line" d="${d}" stroke="${color}"/>`;g+=dots(key,Y,color);if(wide)items.forEach((x,k)=>{if(cwKnown(x[key]))g+=label(k,Y(x[key])-9,num(x[key]));});
   else items.forEach((x,k)=>{if((tick(k)||k===one)&&cwKnown(x[key]))g+=`<text class="cw-year-val cw-year-some" x="${(k?X(k):X(k)-cw*.4).toFixed(1)}" y="${(Y(x[key])-8).toFixed(1)}" text-anchor="${k?'middle':'start'}" style="fill:${color}">${esc(num(x[key]))}</text>`;});}
 }
 for(let k=0;k<N;k++){const on=picked.has(k);if(!wide&&!on&&(k%4||(one>=0&&Math.abs(k-one)<3)))continue;g+=`<text class="cw-year-x${on?' on':''}" x="${X(k).toFixed(1)}" y="${y1+20}" text-anchor="middle">${esc(name(k))}</text>`;}
 if(now>=0&&now<N)g+=`<text class="cw-year-x${picked.has(now)?' on':''}" x="${X(now).toFixed(1)}" y="${y1+38}" text-anchor="middle">${esc(opts.nowLabel||(wide?'이번 달':'이번 주'))}</text>`;
 g+=`<line class="cw-year-cross" x1="0" y1="${y0}" x2="0" y2="${y1}" opacity="0"/>`+items.map((_,k)=>`<rect class="cw-year-hit" ${attr}="${opts.values?opts.values[k]:k+1}" data-k="${k}" x="${(PL+cw*k).toFixed(1)}" y="${y0}" width="${cw.toFixed(1)}" height="${y1-y0}"/>`).join('');
 const row=(color,label,text)=>`<div class="row"><span class="nm"><i style="background:${color}"></i>${esc(label)}</span><span class="nv">${esc(text)}</span></div>`;
 CW.yearTip=items.map((x,k)=>`<b>${wide?esc(name(k)):`${k+1}주차 · ${esc(cwLabel(x.range.start,x.range.end))}`}</b>`+LINES.map(([key,label,color])=>row(color,label,cwShow(x[key]))).join('')+row(BAR,'실제 한 미팅',cwShow(x.mt))+row(BAR,'미팅 용량',cwShow(x.cap,' kW'))+(linked?row(LINK,'이어진 미팅',cwShow(x.link)+(cwKnown(x.rate)?` · ${num(x.rate)}%`:'')):''));
 const legend=LINES.map(([,label,color])=>`<span><i class="ln" style="background:${color}"></i>${esc(label)}</span>`).join('')+`<span><i style="background:${BAR}"></i>실제 한 미팅 (건수 · 용량)</span>`+(linked?`<span><i class="ln" style="background:${LINK}"></i>문의에서 이어진 미팅</span>`:'');
 return `<div class="cw-year-chart"><div class="cw-legend">${legend}</div><div class="cw-year-scroll"><svg class="cw-year-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${year}년 ${opts.unit==='quarter'?'분기별':wide?'월별':'주차별'} 문의 · 미팅 건수 · 미팅 용량 그래프. 같은 숫자가 아래 표에 있습니다.">${g}</svg></div><div class="tip" role="status"></div></div>`;
}
/* 현황 화면의 숫자 칸(타일). 주간 · 월간 화면이 같이 쓴다. */
const cwTile=(color,label,period,value,unit,line2,sub)=>`<article class="cw-tile" style="--metric:${color}"><header><b>${esc(label)}</b><span>${esc(period)}</span></header><div class="cw-tile-value">${value}<em>${unit}</em></div><div class="cw-tile-line">${line2}</div><small>${sub}</small></article>`;
/* 그 주에 들어온 문의에서 이어진 미팅(전환). 미팅을 한 날짜는 그 주가 아니어도 된다 — 문의·상담 화면의 주간 전환과 같은 기준. */
/* 전환율은 전체(발전사업 미팅 ÷ 발전사업 문의)와 유입별(마케팅 · 소개)을 같이 낸다. 분모는 위 「발전사업 주간 문의」 칸의 마케팅 · 소개 건수와 같다. */
function cwLinked(year,week,biz){
 const s=cwWeekSet(year,week),base=biz?biz.all.total:null,refBase=biz?biz.all.ref:null,mkBase=biz?biz.all.total-biz.all.ref:null,refMeet=s.powerMeet.filter(x=>x.src==='소개').length,mkMeet=s.powerMeet.length-refMeet,rate=(n,d)=>d?n/d*100:null;
 return {link:s.meetings.length,pending:s.pending,power:s.powerMeet.length,rate:rate(s.powerMeet.length,base),mkBase,refBase,mkMeet,refMeet,rateMk:rate(mkMeet,mkBase),rateRef:rate(refMeet,refBase)};
}
const cwRateSplit=x=>cwRateText(x.rate)+(cwKnown(x.rate)?`<small class="cw-rate-split">마케팅 ${cwRateText(x.rateMk)} · 소개 ${cwRateText(x.rateRef)}</small>`:'');
const cwRateText=v=>cwKnown(v)?`${Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1})}%`:'—';
function cwView(){
 const year=Number(DB.year),week=cwSelected(year),{range:r,totals,biz,meeting,sheet}=cwData(year,week),count=cwWeekCount(year);
 const meetingRows=cwMeetingRows(V10.payload),malYear=cwMalWeeklyRows(V10.payload).year;
 const missingNote=totals?.missing?.length?` · ${totals.missing.map(d=>d.slice(5).replace('-','/')).join(', ')} 구간은 원본 표에 없음`:'';
 const totalSub=totals?(totals.src==='daily'?'상담문의 일별 표(월~금 합)':`말 시트 주차 표${missingNote}`):(malYear&&malYear!==year?`${year}년 전체 문의 주차 원본 없음 (말 시트는 ${malYear}년)`:'말 시트 주차 표에 이 주가 아직 없음');
 const bizSub=biz?`문의 원장 접수일 기준 · 진행 ${i(biz.active.total)}건${biz.all.ref?` · 소개 ${i(biz.all.ref)}건`:''}`:`${year}년 문의 원장 미연결`;
 const sheetRef=sheet&&sheet.count!==null?` 참고: 주간 업무 진행사항 시트 ${esc(sheet.sheet)} 탭의 같은 주차(${cwLabel(r.meetStart,r.meetEnd)}) 집계는 ${i(sheet.count)}건 · ${esc(cwShow(sheet.capacity,' kW'))}입니다.${sheet.count!==meeting.n?` 미팅 원장(${i(meeting.n)}건)과 ${i(Math.abs(sheet.count-meeting.n))}건 차이가 있어 확인이 필요합니다.`:''}`:'';
 const meetingSub=`미팅 원장 미팅날짜 기준${meeting.scheduled?` · 예정 ${i(meeting.scheduled)}건 포함`:''}`;
 const tile=cwTile,today=v10Today(),linkNow=cwRange(year,week).start>today?{link:null,power:null,rate:null}:cwLinked(year,week,biz);
 /* 이번 주를 보고 있으면 맨 위 「오늘 · 이번 주 · 이번 달」 판이 이 주의 숫자 칸을 대신한다(같은 숫자를 두 번 적지 않는다). 다른 주를 고르면 판 아래에 그 주의 숫자 칸. */
 const nowW=cwNowWeek(year),board=nowW?cwTodayBoard(week===nowW?linkNow:cwLinked(year,nowW,cwBusinessWeek(V10.payload,year,cwRange(year,nowW)))):'';
 const summary=`<div class="cw-tiles">`
  +tile(V10.colors[0],'전체 주간 문의',`${cwLabel(r.start,r.end)} · 월~금`,cwShow(totals?totals.total:null,''),totals?'건':'',totals?`그랜드썬 ${cwShow(totals.gs)} · SP ${cwShow(totals.sp)} · 유지에스 ${cwShow(totals.ugs)}`:'—',esc(totalSub))
  +tile(V10.colors[1],'발전사업 주간 문의',`${cwLabel(r.start,r.end)} · 월~금`,cwShow(biz?biz.all.total:null,''),biz?'건':'',biz?`진행 <b>${i(biz.active.total)}건</b> · 마케팅 ${i(biz.all.total-biz.all.ref)}건 · 소개 ${i(biz.all.ref)}건`:'—',esc(biz?'문의 원장 접수일 기준':bizSub))
  +tile(V10.colors[3],'실제 한 미팅',`${cwLabel(r.meetStart,r.meetEnd)} · 금~목`,i(meeting.n),'건',`용량 <b>${esc(cwShow(meeting.cap,' kW'))}</b>${meeting.n&&meeting.cap?` · 건당 ${d1(meeting.cap/meeting.n)} kW`:''} · 마케팅 ${cwShow(meeting.marketing.n)} · 소개 ${cwShow(meeting.referral.n)}`,esc(meetingSub))
  +tile(V10.colors[2],'문의에서 이어진 미팅','이 주에 들어온 문의 기준',cwShow(linkNow.link,''),cwKnown(linkNow.link)?'건':'',`전환율 <b>${cwRateText(linkNow.rate)}</b> · 마케팅 <b>${cwRateText(linkNow.rateMk)}</b> · 소개 <b>${cwRateText(linkNow.rateRef)}</b>`,(biz&&cwKnown(linkNow.power)?`발전사업 문의 ${i(biz.all.total)}건 중 ${i(linkNow.power)}건 (마케팅 ${i(linkNow.mkBase)}건 중 ${i(linkNow.mkMeet)}건 · 소개 ${i(linkNow.refBase)}건 중 ${i(linkNow.refMeet)}건) · `:'')+`다른 주에 하는 미팅도 포함${linkNow.pending?` · 예정 ${i(linkNow.pending)}건 포함`:''}`)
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
 return easyLead('컨설팅 주간 실적',`${year}년 ${week}주차 · 문의는 월~금(${cwLabel(r.start,r.end)}), 미팅은 보고 주차 금~목(${cwLabel(r.meetStart,r.meetEnd)}) 기준입니다. 주차는 위 조회 바에서 바꿉니다.`,`${year}년 ${week}주차${week===cwNowWeek(year)?' · 이번 주':''}`)+(board&&week===cwNowWeek(year)?board:board+summary)
 /* 주간 현황의 목적(2026-12-14 사용자): 오늘 · 이번 주 · 이번 달 문의와 목표 · 달성률, 미팅 건수, 담당자별로 마케팅 미팅이 고르게 나뉘는지 — 그래서 담당자 표를 바로 다음에 둔다. */
 +cwOwnerMonth(year,week,{meeting,totals,biz,link:linkNow})
 +`<div class="cw-panels">${v10Panel('유입별 주간 문의',`${cwLabel(r.start,r.end)} · 월~금 · 전체 → 발전사업 → 진행 순으로 좁아집니다`,inquiryBody+`<p class="v10-note">전체 문의는 ${totals&&totals.src==='daily'?'상담문의 파일 일별 표(그 주 월~금 합 · 문의 · 상담 일자별과 같은 자료)':'말 시트 주차 표(법인별)'}, 발전사업 문의·진행은 ${year}년 문의 원장 접수일 기준. 막대 길이는 세 줄이 같은 눈금입니다.</p><a class="easy-link" href="${SALES_MEETING_SOURCE.inquiry}" target="_blank" rel="noopener">문의 원본 열기 ↗</a>`)}${v10Panel('주간 미팅 실적',`${cwLabel(r.meetStart,r.meetEnd)} · 금~목 · 전체와 담당자별, 마케팅·소개로 나눔`,meetingBody+`<p class="v10-note">미팅은 통계 시트 미팅 원장의 미팅날짜 기준으로, 보고 주차(금~목)에 한 미팅을 셉니다. 월별 화면의 보고 주차와 같은 기간입니다.${sheetRef}</p><a class="easy-link" href="${SALES_MEETING_SOURCE.meeting}" target="_blank" rel="noopener">미팅 원본 열기 ↗</a>${sheetRef?` · <a class="easy-link" href="https://docs.google.com/spreadsheets/d/1DkUE6SYR9uyS3TGzlRTq28yuGluYpnuF2yuyCt_2lx8/edit?gid=${sheet?.gid||1866167974}" target="_blank" rel="noopener">주간 업무 진행사항 시트 열기 ↗</a>`:''}`)}</div>`
 +((CW.error||V10.payload?.weeklyMeetings?.errors?.length)?`<div class="v10-callout" role="status">참고용 주간 업무 진행사항 시트 연결 확인 필요: ${esc(CW.error||V10.payload.weeklyMeetings.errors.join(' / '))}</div>`:'')
 +`<p class="v10-note">주차는 상담문의 시트(담당 탭)와 같은 연간 주차입니다 — 1월 5일이 든 주가 1주차(2026년 50주차 = 12/14~12/18).${count===53?' '+year+'년은 53주차까지 있습니다(해가 바뀌는 주).':''} 문의는 그 주 월~금, 미팅은 보고 주차(직전 금요일 ~ 그 주 목요일)로 봅니다. 「실제 한 미팅」은 그 보고 주차에 미팅을 한 건, 「이어진 미팅」은 그 주에 들어온 문의가 나중에라도 미팅이 된 건입니다(통계 탭 미팅 원장에 미팅날짜가 있는 건 · 예정 포함 · 전환율 = 발전사업 미팅 ÷ 발전사업 문의). 실제로 한 미팅만 보려면 미팅실적 화면을 보세요. 전체 문의는 상담문의 일별 표(없으면 말 시트 주차 표), 발전사업 문의는 문의 원장 접수일, 미팅은 통계 시트 미팅 원장의 미팅날짜 기준입니다.</p>`
 /* 「연간 주차별 비교」(그래프 + 52주 표)와 그 아래 시트 갱신 글은 뺐다(2026-12-14 사용자: "연간 주차별 비교 포함 그 아래 내용은 모두 삭제 · 필요 없음"). */
}
/* 오늘 · 이번 주 · 이번 달 한눈에(2026-12-14 사용자: "주간 현황에는 기본 세팅이 오늘 것과 이번 주 것 12월 합계를 한 번에 보여 주고 · 오늘의 매일 문의 목표도 같이").
   조회 바에서 다른 주를 골라도 이 판은 언제나 오늘 기준이다. 올해 자료가 열려 있을 때만 그린다(지난 해를 고르면 빠진다).
   전체 문의 = 상담문의 일별 표(아직 못 받아 왔으면 말 시트) · 발전사업 문의 = 문의 원장 접수일 · 미팅 = 미팅 원장 미팅날짜(주 = 보고 주차 금~목, 달 = 보고 월 — 미팅 현황 · 목표관리와 같은 숫자).
   목표 = 목표관리의 일 · 주 · 월 목표(문의) · 주 · 월 목표(미팅). 「하루 N건 필요」 = 남은 목표 ÷ 오늘 뒤 남은 평일(월~금, 공휴일은 따로 빼지 않음). */
function cwTodayBoard(link){
 const today=v10Today(),y=Number(today.slice(0,4)),m=Number(today.slice(5,7));
 if(Number(DB.year)!==y||typeof easyInquiryTargets!=='function')return '';
 const week=cwThisWeek(y),r=cwRange(y,week),monthStart=`${today.slice(0,7)}-01`,G=easyInquiryTargets(y);
 const pad=n=>String(n).padStart(2,'0'),days=cwDailyData(y),hasDaily=(V10.payload?.dailyInquiry?.sheets||[]).some(sh=>Number(sh.year)===y&&Number(sh.month)===m);
 const hasLedger=!!cwLedger(V10.payload,y);
 const sumDays=(a,b)=>{const list=days.filter(d=>d.date>=a&&d.date<=b),t=list.filter(d=>d.total!==null);return {total:hasDaily?t.reduce((s,d)=>s+d.total,0):null,gs:t.reduce((s,d)=>s+(d.gs||0),0),sp:t.reduce((s,d)=>s+(d.sp||0),0),ugs:t.reduce((s,d)=>s+(d.ugs||0),0),power:hasLedger?list.reduce((s,d)=>s+(d.power||0),0):null,mk:list.reduce((s,d)=>s+(d.mk||0),0),ref:list.reduce((s,d)=>s+(d.ref||0),0)};};
 const dayInq=sumDays(today,today),weekInq=sumDays(r.start,r.end),monthInq=sumDays(monthStart,today);
 const weekMal=hasDaily?null:cwData(y,week).totals,agg=v10Aggregate([m]);
 if(!hasDaily){weekInq.total=weekMal?weekMal.total:null;monthInq.total=agg.total??null;}
 const left=(from,to)=>{let n=0;for(let d=cwShift(from,1);d<=to;d=cwShift(d,1)){const w=new Date(d+'T00:00:00Z').getUTCDay();if(w>0&&w<6)n++;}return n;};
 const monthEnd=cwShift(`${m===12?y+1:y}-${pad(m===12?1:m+1)}-01`,-1),leftMonth=left(today,monthEnd),leftWeek=left(today,r.end);
 const need=(goal,done,n)=>goal&&done!==null&&n>0&&goal>done?Math.ceil((goal-done)/n):null;
 const md=iso=>`${Number(iso.slice(5,7))}/${Number(iso.slice(8,10))}`,wd=iso=>CW_WEEKDAY[new Date(iso+'T00:00:00Z').getUTCDay()];
 /* 한 줄: 이름 · 값 · (목표가 있으면) 목표 · 달성률 · 막대 · 아래 작은 글 */
 const row=(label,value,unit,goal,sub,goalName='목표')=>{const rate=goal&&value!==null&&value!==undefined?value/goal*100:null,cls=rate===null?'':rate>=100?'ok':'live';
  return `<div class="cw-today-row"><div class="cw-today-head"><span>${label}</span>${goal?`<em class="cw-today-goalnum">${goalName} ${i(goal)}${unit}</em>`:''}</div>`
   +`<div class="cw-today-num"><b>${value===null||value===undefined?'—':`${i(value)}<small>${unit}</small>`}</b>${rate!==null?`<strong class="cw-today-rate ${cls}">${d1(rate)}%</strong>`:''}</div>`
   +(goal?`<div class="v10-track cw-today-track"><span class="${cls}" style="width:${rate===null?0:Math.min(rate,100).toFixed(1)}%"></span></div>`:'')
   +(sub?`<small class="cw-today-sub">${sub}</small>`:'')+`</div>`;};
 const srcLine=(mk,ref)=>`마케팅 <b>${i(mk)}</b> · 소개 <b>${i(ref)}</b>`;
 const corp=x=>x.total===null?'':`그랜드썬 ${i(x.gs)} · SP ${i(x.sp)} · 유지에스 ${i(x.ugs)}`;
 const card=(color,title,period,body,foot,cls='')=>`<article class="cw-today-card${cls}" style="--metric:${color}"><header><b>${title}</b><span>${period}</span></header>${body}${foot?`<div class="cw-today-foot">${foot}</div>`:''}</article>`;
 const dayNeed=need(G.monthly,monthInq.total,leftMonth),weekNeed=need(G.weekly,weekInq.total,leftWeek),pc=(a,b)=>b?`${d1(a/b*100)}%`:'—';
 /* 2026-12-23 사용자: "오늘 발전사업 문의는 일을 선택할 수 없기 때문에 이번 주 일자별로 전체 문의 · 발전사업 문의 적고 · 오늘 미팅은 제외해라 ·
    총 이번 주 51주차 합산으로 하고 · 12월 합계를 한눈에 보기 쉽게 · 여기 칸에서는 미팅을 제외해라"
    → ① 이번 주 일자별(월~금 한 줄씩 · 전체 문의 · 발전사업 문의 · 오늘 줄 표시) ② 이번 주 N주차 합계 ③ N월 합계 — 세 칸 모두 문의만(미팅 · 이어진 미팅은 아래 담당자 표 · 미팅 패널에). */
 const byDay=new Map(days.map(d=>[d.date,d]));
 const dayRows=cwDays(r.start,r.end).filter(d=>{const w=new Date(d+'T00:00:00Z').getUTCDay();return w>0&&w<6;}).map(d=>{const x=byDay.get(d),fut=d>today,now=d===today;
  const tot=fut||!hasDaily?null:(x&&x.total!==null?x.total:0),pw=fut||!hasLedger?null:(x?x.power||0:0);
  return `<tr class="${now?'now':fut?'future':''}"><th>${md(d)} <small>(${wd(d)})</small>${now?'<em>오늘</em>':''}</th>`
   +`<td>${tot===null?'<span class="easy-dim">—</span>':`<b>${i(tot)}</b>건${G.daily?`<small>목표의 ${pc(tot,G.daily)}</small>`:''}`}</td>`
   +`<td>${pw===null?'<span class="easy-dim">—</span>':`<b>${i(pw)}</b>건${pw?`<small>마케팅 ${i(x.mk||0)} · 소개 ${i(x.ref||0)}</small>`:''}`}</td></tr>`;}).join('');
 const dayCard=card(V10.colors[0],'이번 주 일자별 문의',`${md(r.start)}~${md(r.end)} (월~금)`,
   `<div class="cw-today-days"><table><thead><tr><th>날짜</th><th>전체 문의${G.daily?`<small>매일 목표 ${i(G.daily)}건</small>`:''}</th><th>발전사업 문의</th></tr></thead><tbody>${dayRows}</tbody></table></div>`,
   `매일 문의 목표 <b>${i(G.daily)}건</b>${dayNeed?` · ${m}월 목표 ${i(G.monthly)}건을 채우려면 남은 평일 ${i(leftMonth)}일 동안 <b>하루 ${i(dayNeed)}건</b>`:''}`,' days');
 /* 발전사업 문의 줄: 건수 크게 · 전체 문의의 몇 % · 마케팅 | 소개 막대(파랑 | 분홍) */
 const powerRow=x=>{const mk=x.mk||0,ref=x.ref||0,n=x.power;
  return `<div class="cw-today-row"><div class="cw-today-head"><span>발전사업 문의</span>${n!==null&&x.total?`<em class="cw-today-goalnum">전체의 ${pc(n,x.total)}</em>`:''}</div>`
   +`<div class="cw-today-num"><b>${n===null?'—':`${i(n)}<small>건</small>`}</b></div>`
   +(n?`<div class="cw-today-split" title="마케팅 ${i(mk)}건 · 소개 ${i(ref)}건"><span class="mk" style="flex:${mk}"></span><span class="ref" style="flex:${ref}"></span></div>`:'')
   +`<small class="cw-today-sub">${hasLedger?`<i class="cw-dot mk"></i>${srcLine(mk,ref).replace(' · 소개','</span> · <i class="cw-dot ref"></i>소개').replace(/^/,'<span>')}`:'문의 원장 미연결'}</small></div>`;};
 const cards=dayCard
  +card(V10.colors[3],`이번 주 · ${week}주차 합계`,`${md(r.start)}~${md(r.end)} (월~금)`,
   row('전체 문의',weekInq.total,'건',G.weekly,[corp(weekInq),weekNeed?`남은 평일 ${i(leftWeek)}일 · 하루 ${i(weekNeed)}건 필요`:''].filter(Boolean).join(' · '),'주 목표')
   +powerRow(weekInq),'')
  +card(V10.colors[4],`${m}월 합계`,`${md(monthStart)} ~ ${md(today)}`,
   row('전체 문의',monthInq.total,'건',G.monthly,hasDaily?corp(monthInq):'말 시트 월 합계','월 목표')
   +powerRow(monthInq),'');
 return `<section class="cw-today" aria-label="이번 주 일자별 · 이번 주 · ${m}월 문의 한눈에">${cards}</section>`;
}
/* 그 달(보고 월)의 주차 칸 — 미팅 현황 월별 표의 「N월 주차별 미팅」과 같은 주(금~목). 여러 달이면 달마다 한 칸. */
function cwMonthWeekCols(months,pickStart){
 const today=v10Today(),md=iso=>`${Number(iso.slice(5,7))}/${Number(iso.slice(8,10))}`,rows=typeof easyMeetingWeekRows==='function'?easyMeetingWeekRows(months):[];
 if(months.length>1)return months.map(m=>{const list=rows.filter(x=>x.month===m);if(!list.length)return null;const start=list[0].start,end=list[list.length-1].end;return {label:`${m}월`,sub:`${md(start)} ~ ${md(end)}`,start,end,pick:today>=start&&today<=end,future:start>today};}).filter(Boolean);
 return rows.map(x=>{const live=today>=x.start&&today<=x.end,future=x.start>today;return {label:`${x.nth}주차`,sub:`${md(x.start)} ~ ${md(x.end)}${live?' · 진행 중':future?' · 예정':''}`,start:x.start,end:x.end,week:x.week,pick:pickStart?x.start===pickStart:live,future};});
}
/* 담당자별 주차별 미팅 · 마케팅 / 소개(2026-12-14 사용자: "미팅 현황에서 1, 2, 3, 4주차에 각 담당자별 주차별 마케팅 소개도 같이 보여 주게 추가하고 그것을 주간 현황에 끌고 가라" · "담당자들 월별 미팅 실적도 같이").
   줄 = 미팅 담당자(그 달 건수 많은 순) + 맨 아래 전체, 칸 = 주차(금~목)마다 건수와 마케팅 · 소개, 맨 오른쪽 = 그 달 합계(건수 · 마케팅 · 소개 · 용량 · 건당 = 담당자 월별 실적).
   자료 = 미팅 원장 미팅날짜(ledger 로 넘긴 행 — 미팅 현황은 위 조건을 따른다). 파란 칸 = 고른 주(주간 현황) · 진행 중인 주(미팅 현황). */
/* 담당자 × 주차 표 — 스프레드시트 모양(2026-12-14 사용자: "이 부분도 스프레드시트처럼 시안성 좋게 · 용량 건수 같이 적고").
   줄 = 주차(날짜 · 주차), 칸 = 담당자마다 마케팅 | 소개, 칸 글 = "405.71 kW, 2건". 아래 = 합계(마케팅 · 소개) · 총 합계(담당자) · 전체 합산.
   담당자 = 주간 업무 진행사항 시트와 같은 네 사람 · 같은 차례(2026-12-14 사용자: "해당 스프레드 표현 순서는 이름 순서대로 조성현 최창민 임준길 진으뜸까지만 표현해라")
   — 실적발표의 현장 담당자 목록(EASY_PRESENTATION_STAFF_DEFAULT)을 그대로 쓴다. 미팅이 없는 주 · 달도 칸은 그대로(0건). 그 밖의 담당자(미지정 포함) 미팅은 전체 합산에만 들어간다.
   opts.people = 담당자 목록을 따로 줄 때(테스트). 목록이 없으면 그 기간에 미팅이 있는 담당자(많은 순).
   opts.go = 주차 줄을 누르면 그 주로 바뀐다(주간 현황 — data-cw-ow-week). */
function cwOwnerWeeks(cols,ledger,totalLabel,opts={}){
 const today=v10Today(),first=cols[0].start,last=cols[cols.length-1].end,own=x=>txt(x.own)||'미지정',all=(ledger||[]).filter(x=>x.date);
 const rows=all.filter(x=>x.date>=first&&x.date<=last);
 const fixed=opts.people||(typeof EASY_PRESENTATION_STAFF_DEFAULT!=='undefined'?EASY_PRESENTATION_STAFF_DEFAULT:null);
 const tally=list=>{const mk=list.filter(x=>x.src==='마케팅'),ref=list.filter(x=>x.src==='소개'),cap=l=>l.reduce((s,x)=>s+(Number(x.cap)||0),0),sch=l=>l.filter(x=>x.date>today).length;
  return {n:list.length,cap:cap(list),sch:sch(list),mk:mk.length,mkCap:cap(mk),mkSch:sch(mk),ref:ref.length,refCap:cap(ref),refSch:sch(ref)};};
 const inCol=(list,c)=>list.filter(x=>x.date>=c.start&&x.date<=c.end);
 const count=new Map();rows.forEach(x=>count.set(own(x),(count.get(own(x))||0)+1));
 const people=(fixed&&fixed.length?fixed.slice():[...count.keys()].sort((a,b)=>(a==='미지정')-(b==='미지정')||count.get(b)-count.get(a)||a.localeCompare(b)))
  .map(name=>{const mine=rows.filter(x=>own(x)===name);return {name,cells:cols.map(c=>tally(inCol(mine,c))),all:tally(mine)};});
 if(!people.length||!rows.length&&!fixed)return v10Empty('이 기간에 미팅 원장에 적힌 미팅이 없습니다.');
 const others=rows.filter(x=>!people.some(p=>p.name===own(x))).length;
 const total=tally(rows),PAL=['#2f6fde','#e09a12','#1c9c6b','#e36535','#1aa6b7','#8b5ac4','#cf5185','#5c6b7a'],color=(p,k)=>p.name==='미지정'?'#9aa5b1':PAL[k%PAL.length];
 /* 마케팅 미팅이 담당자마다 고르게 나뉘는지(2026-12-14 사용자: "담당자별로 마케팅 미팅이 균등하게 진행되고 있는지를 보기 위함"):
    1인 평균(미지정 제외) 대비 — 평균의 25%(최소 1건) 안이면 「평균 수준」. */
 const named=people.filter(p=>p.name!=='미지정'),avg=named.length?named.reduce((t,p)=>t+p.all.mk,0)/named.length:0,band=Math.max(1,avg*.25);
 const bal=p=>{if(p.name==='미지정'||named.length<2)return '';const d=p.all.mk-avg;return Math.abs(d)<=band?'<small class="cw-ow-bal even">마케팅 평균 수준</small>':`<small class="cw-ow-bal ${d>0?'more':'less'}">${d>0?'▲':'▼'} 마케팅 평균보다 ${d1(Math.abs(d))}건 ${d>0?'많음':'적음'}</small>`;};
 const kw=v=>`${Number(v).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})} kW`;
 const val=(n,cap,sch)=>n?`<span class="cw-ow-v"><span>${kw(cap)},</span> <b>${i(n)}건</b>${sch?`<small>예정 ${i(sch)}</small>`:''}</span>`:'';
 const md=iso=>`${Number(iso.slice(5,7))}/${Number(iso.slice(8,10))}`;
 const hi=named.slice().sort((a,b)=>b.all.mk-a.all.mk)[0],lo=named.slice().sort((a,b)=>a.all.mk-b.all.mk)[0],gap=hi&&lo?hi.all.mk-lo.all.mk:0,even=gap<=Math.max(2,Math.round(avg*.5));
 const verdict=named.length>1?`<div class="cw-ow-even ${even?'ok':'warn'}"><b>마케팅 미팅 균등 확인</b><span>${esc(totalLabel.replace(' 합계',''))} 마케팅 <strong>${i(named.reduce((t,p)=>t+p.all.mk,0))}</strong>건 · 담당자 ${i(named.length)}명 · 1인 평균 <strong>${d1(avg)}</strong>건</span><span>가장 많은 ${esc(hi.name)} ${i(hi.all.mk)}건 · 가장 적은 ${esc(lo.name)} ${i(lo.all.mk)}건 · 차이 ${i(gap)}건</span><em>${even?'고르게 나뉜 편':'차이가 큼 — 적은 담당자 확인'}</em></div>`:'';
 const head=`<tr><th class="cw-ow-corner" colspan="2">담당자</th>${people.map((p,k)=>`<th class="cw-ow-name" colspan="2" style="--own:${color(p,k)}">${esc(p.name)}</th>`).join('')}</tr>`
  +`<tr><th class="cw-ow-sub">날짜</th><th class="cw-ow-sub">주차</th>${people.map(()=>'<th class="cw-ow-sub mk">마케팅</th><th class="cw-ow-sub ref">소개</th>').join('')}</tr>`;
 const body=cols.map((c,k)=>{const live=today>=c.start&&today<=c.end,go=opts.go&&c.week;
  return `<tr class="${[c.pick?'on':'',c.future?'future':'',go?'cw-ow-go':''].filter(Boolean).join(' ')}"${go?` data-cw-ow-week="${c.week}" title="${esc(c.label)}(연간 ${c.week}주차)로 바꾸기"`:''}>`
   +`<td class="cw-ow-date">${md(c.start)}~${md(c.end)}</td><th class="cw-ow-wk">${esc(c.label)}${live?'<small>진행 중</small>':c.future?'<small>예정</small>':''}</th>`
   +people.map(p=>{const t=p.cells[k];return `<td class="mk">${val(t.mk,t.mkCap,t.mkSch)}</td><td class="ref">${val(t.ref,t.refCap,t.refSch)}</td>`;}).join('')+`</tr>`;}).join('')
  +`<tr class="cw-ow-sum"><th colspan="2">합계</th>${people.map(p=>`<td class="mk">${val(p.all.mk,p.all.mkCap)}</td><td class="ref">${val(p.all.ref,p.all.refCap)}</td>`).join('')}</tr>`
  +`<tr class="cw-ow-grand"><th colspan="2">총 합계</th>${people.map((p,k)=>`<td colspan="2" style="--own:${color(p,k)}"><b>${p.all.n?`${kw(p.all.cap)}, ${i(p.all.n)}건`:'0건'}</b>${bal(p)}</td>`).join('')}</tr>`
  +`<tr class="cw-ow-total"><th colspan="2">전체 합산</th><td colspan="${people.length*2}"><b>${kw(total.cap)}, ${i(total.n)}건</b><span>마케팅 ${kw(total.mkCap)}, ${i(total.mk)}건 · 소개 ${kw(total.refCap)}, ${i(total.ref)}건${total.n-total.mk-total.ref?` · 유입 미분류 ${i(total.n-total.mk-total.ref)}건`:''}${others?` · 표에 없는 담당자 ${i(others)}건 포함`:''}${total.sch?` · 예정 ${i(total.sch)}건 포함`:''}</span></td></tr>`;
 return verdict+`<div class="cw-ow"><div class="tblwrap"><table><colgroup><col class="c-date"><col class="c-wk">${people.map(()=>'<col><col>').join('')}</colgroup><thead>${head}</thead><tbody>${body}</tbody></table></div></div>`;
}
/* 주차별 총 미팅 · 법인별 마케팅(2026-12-22 사용자: "여기에 주차별 총 미팅 건수하고 법인별 마케팅 용량 별도 같이 만들어 줘" — 미팅 현황 시트 위쪽 두 표와 같은 내용):
   줄 = 주차(날짜 · 주차) + 합계, 칸 = 총 미팅 · 마케팅 · 소개 | 법인별 마케팅(그랜드썬 · SP · 유지에스), 칸 글 = 담당자 표와 같은 "1,398.36 kW, 5건".
   자료 = 담당자 표와 같은 미팅 원장 미팅날짜(담당자와 상관없이 모두 — 아래 담당자 표의 전체 합산과 같은 숫자). 법인 = 상담번호 앞글자(sp · U · 없음 = 그랜드썬).
   주차 줄을 누르면 주간 현황이 그 주로 바뀐다(담당자 표와 같은 data-cw-ow-week). */
const CW_WT_CORP=[['그랜드썬','그랜드썬'],['SP','SP'],['UGS','유지에스']];
function cwWeekTotals(cols,ledger,opts={}){
 const today=v10Today(),first=cols[0].start,last=cols[cols.length-1].end,rows=(ledger||[]).filter(x=>x.date&&x.date>=first&&x.date<=last);
 const cap=l=>l.reduce((s,x)=>s+(Number(x.cap)||0),0),sch=l=>l.filter(x=>x.date>today).length,inCol=(l,c)=>l.filter(x=>x.date>=c.start&&x.date<=c.end);
 const kw=v=>`${Number(v).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})} kW`;
 const val=l=>l.length?`<span class="cw-ow-v"><span>${kw(cap(l))},</span> <b>${i(l.length)}건</b>${sch(l)?`<small>예정 ${i(sch(l))}</small>`:''}</span>`:'';
 const parts=l=>{const mk=l.filter(x=>x.src==='마케팅');return [['all',l],['mk',mk],['ref',l.filter(x=>x.src==='소개')],...CW_WT_CORP.map(([k],j)=>[j?'mk corp':'mk corp first',mk.filter(x=>x.corp===k)])];};
 const cells=l=>parts(l).map(([cls,x])=>`<td class="${cls}">${val(x)}</td>`).join('');
 const md=iso=>`${Number(iso.slice(5,7))}/${Number(iso.slice(8,10))}`;
 const head=`<tr><th class="cw-ow-corner" colspan="2" rowspan="2">주차</th><th class="cw-ow-name" colspan="3" style="--own:#1f3f6e">주차별 미팅</th><th class="cw-ow-name first" colspan="3" style="--own:#2f6fde">법인별 마케팅 미팅</th></tr>`
  +`<tr><th class="cw-ow-sub all">총 미팅</th><th class="cw-ow-sub mk">마케팅</th><th class="cw-ow-sub ref">소개</th>${CW_WT_CORP.map(([,n],j)=>`<th class="cw-ow-sub mk${j?'':' first'}">${esc(n)}</th>`).join('')}</tr>`;
 const body=cols.map(c=>{const live=today>=c.start&&today<=c.end,go=opts.go&&c.week;
  return `<tr class="${[c.pick?'on':'',c.future?'future':'',go?'cw-ow-go':''].filter(Boolean).join(' ')}"${go?` data-cw-ow-week="${c.week}" title="${esc(c.label)}(연간 ${c.week}주차)로 바꾸기"`:''}>`
   +`<td class="cw-ow-date">${md(c.start)}~${md(c.end)}</td><th class="cw-ow-wk">${esc(c.label)}${live?'<small>진행 중</small>':c.future?'<small>예정</small>':''}</th>${cells(inCol(rows,c))}</tr>`;}).join('')
  +`<tr class="cw-ow-sum"><th colspan="2">합계</th>${cells(rows)}</tr>`;
 const mk=rows.filter(x=>x.src==='마케팅'),odd=mk.filter(x=>!CW_WT_CORP.some(([k])=>k===x.corp)).length,un=rows.filter(x=>x.src!=='마케팅'&&x.src!=='소개').length;
 const note=odd||un?`<p class="cw-wt-note">${[un?`총 미팅에 유입 미분류 ${i(un)}건 포함`:'',odd?`법인을 알 수 없는 마케팅 미팅 ${i(odd)}건은 법인별 칸에서 빠짐`:''].filter(Boolean).join(' · ')}</p>`:'';
 return `<div class="cw-ow cw-wt"><div class="tblwrap"><table><colgroup><col class="c-date"><col class="c-wk"><col><col><col><col><col><col></colgroup><thead>${head}</thead><tbody>${body}</tbody></table></div>${note}</div>`;
}
/* 2026-12-14 사용자: "여기서도 각 주차를 누르면 해당하는 값의 내용으로 변경되게" — 주차 칸을 누르면 주간 현황 전체가 그 주로 바뀌고(위 숫자 칸 · 두 패널),
   표 위 한 줄에 그 주 숫자(미팅 · 문의 · 이어진 미팅)를 적는다. 화면은 이 표 자리에 그대로 둔다. info = cwView 가 이미 센 그 주 숫자. */
function cwOwnerMonth(year,week,info={}){
 const rm=cwReportMonths(year)[week-1];if(!rm)return '';
 const m=rm.month,r=cwRange(year,week),cols=cwMonthWeekCols([m],r.meetStart);if(!cols.length)return '';
 const mt=info.meeting,tot=info.totals,biz=info.biz,link=info.link,now=week===cwNowWeek(year);
 /* 표 바로 위에서도 주를 넘긴다(2026-12-14 사용자: "이쯤에도 이전 주 · 다음 주 버튼") — 위 조회 바까지 올라가지 않게. 누른 뒤에도 이 줄이 화면의 같은 자리에 온다. */
 const count=cwWeekCount(year),nav=`<span class="cw-nav cw-ow-nav" role="group" aria-label="주차 이동"><button class="btn cw-step" type="button" data-cw-ow-step="-1" ${week===1?'disabled':''}>◀ 이전 주</button><button class="btn cw-now${now?' on':''}" type="button" data-cw-ow-now ${now?'aria-current="true"':''}>이번 주</button><button class="btn cw-step" type="button" data-cw-ow-step="1" ${week===count?'disabled':''}>다음 주 ▶</button></span>`;
 const strip=`<div class="cw-day-pick cw-wide-pick cw-ow-pick" role="status">${nav}<b>${week}주차 · ${cwLabel(r.meetStart,r.meetEnd)} (금~목) · ${m}월 ${rm.nth}주차${now?' · 이번 주':''}</b>`
  +(mt?`<span>미팅 <strong>${i(mt.n)}</strong>건</span><span><i class="easy-key" style="background:${EASY_SRC.마케팅}"></i>마케팅 <strong>${cwShow(mt.marketing.n,'')}</strong>건</span><span><i class="easy-key" style="background:${EASY_SRC.소개}"></i>소개 <strong>${cwShow(mt.referral.n,'')}</strong>건</span>`
  +`<span class="chg">미팅 용량 ${esc(cwShow(mt.cap,' kW'))}${mt.n&&mt.cap?` · 건당 ${d1(mt.cap/mt.n)} kW`:''}${mt.scheduled?` · 예정 ${i(mt.scheduled)}건 포함`:''} · 문의(${cwLabel(r.start,r.end)}) 전체 ${cwShow(tot?tot.total:null)} · 발전사업 ${cwShow(biz?biz.all.total:null)}${link&&cwKnown(link.link)?` · 이어진 미팅 ${i(link.link)}건`:''}</span>`:'')+`</div>`;
 return v10Panel(`${m}월 담당자별 미팅 · 주차별 마케팅 / 소개`,`${year}년 ${m}월 보고 주차(금~목) · 미팅 원장 미팅날짜 · 담당자 = 미팅 담당 · 줄 = 주차, 칸 = 담당자마다 마케팅 | 소개(용량, 건수) · 아래 = 합계 · 총 합계(담당자 월별 실적) · 전체 합산 · 주차 줄을 누르면 주간 현황이 그 주로 바뀝니다 · 파란 줄 = 고른 주 · 맨 위 표 = 주차별 총 미팅과 법인별 마케팅 미팅`,strip+cwWeekTotals(cols,DB.ledger,{go:true})+cwOwnerWeeks(cols,DB.ledger,`${m}월 합계`,{go:true}));
}
/* 담당자 표의 주차 칸 누르기: 그 주로 바꾸고, 다시 그린 뒤에도 이 표가 화면의 같은 자리에 오게 스크롤을 맞춘다(위에 숫자 칸이 생기거나 없어져도 튀지 않게). */
if(typeof document!=='undefined')document.addEventListener('click',e=>{const b=e.target.closest?.('[data-cw-ow-week],[data-cw-ow-step],[data-cw-ow-now]');if(!b||b.disabled)return;
 const year=Number(DB.year),now=b.hasAttribute('data-cw-ow-now'),w=now?0:b.hasAttribute('data-cw-ow-step')?cwSelected(year)+Number(b.getAttribute('data-cw-ow-step')):Number(b.getAttribute('data-cw-ow-week'));
 if(!now&&!(w>=1&&w<=cwWeekCount(year)))return;
 /* 이전 · 이번 · 다음 주 단추는 그 단추 줄을, 표의 주차 줄은 표를 같은 자리에 둔다. */
 const sel=b.closest('.cw-ow-pick')?'.cw-ow-pick':b.closest('.cw-wt')?'.cw-wt':'.cw-ow:not(.cw-wt)',box=b.closest(sel),before=box?box.getBoundingClientRect().top:null,left=document.querySelector('#view .cw-ow:not(.cw-wt) .tblwrap')?.scrollLeft||0;
 if(now){const cy=Number(v10Today().slice(0,4));if(year!==cy&&v10Years().includes(cy))cwGoYear(cy);delete CW.weeks[year];delete CW.weeks[cy];}else CW.weeks[year]=w;
 render();
 const again=document.querySelector('#view '+sel);if(again&&before!==null)window.scrollBy(0,again.getBoundingClientRect().top-before);
 const tw=document.querySelector('#view .cw-ow:not(.cw-wt) .tblwrap');if(tw)tw.scrollLeft=left;
});
/* 미팅 현황 · 월별(분기별): 「N월 주차별 미팅」 표 바로 아래 — 위 조건(담당자 · 사업형태 …)을 따른다. */
function cwOwnerGroup(group,nav=''){
 const cols=cwMonthWeekCols(group.months);if(!cols.length)return '';
 const multi=group.months.length>1;
 return `<div class="easy-mw cw-ow-block"><div class="easy-mw-head"><h4>${esc(group.label)} 담당자별 ${multi?'월별':'주차별'} 미팅 · 마케팅 / 소개</h4><p>줄 = ${multi?'달':'보고 주차(금~목)'}, 칸 = 담당자마다 마케팅 | 소개(용량, 건수) · 아래 = 합계 · 총 합계 · 전체 합산 · 미팅 원장 미팅날짜 기준(담당자 = 미팅 담당) · 주간 현황에도 같은 표가 있습니다</p>${nav}</div>${cwOwnerWeeks(cols,(DB.ledger||[]).filter(x=>v10Match(x)),`${group.label} 합계`)}</div>`;
}
/* 주간 현황으로 들어올 때(메뉴): 언제나 올해 · 이번 주 · 주차별에서 시작한다(2026-12-14 사용자: "주간 현황에는 기본 세팅이 오늘 것과 이번 주 것 12월 합계를 한 번에").
   다른 화면에서 지난 해를 골라 두었어도(해는 화면끼리 같이 쓴다) 주간 현황은 오늘부터 보인다. 들어온 뒤 조회 바로 다른 해 · 주를 고르는 것은 그대로 된다. */
function cwWeeklyDefault(){
 const y=Number(v10Today().slice(0,4));
 if(v10Years().includes(y)&&Number(DB.year)!==y){v10ActivateYear(y,false);if(typeof v10CurrentMonth==='function')v10CurrentMonth();if(typeof refreshFilters==='function')refreshFilters();}
 delete CW.weeks[y];
 if(CW.unit!=='week')CW.unit=null;
}
function cwLoad(){
 if(V10.payload?.weeklyMeetings||CW.loading||CW.error||typeof google==='undefined'||!google.script?.run)return;
 CW.loading=true;dashApi('collectWeeklyMeetingDataV10',[]).then(d=>{CW.loading=false;V10.payload.weeklyMeetings=d;if(state.sect==='weekly')render();},e=>{CW.loading=false;CW.error=String(e.message||e);if(state.sect==='weekly')render();});
}
SECTIONS.push({k:'weekly',t:'주간 실적',g:'실적',basis:'exec'});
VIEWS.weekly=()=>{cwLoad();cwDailyLoad();return v10LedgerGapNote()+(cwUnit('weekly')==='week'?cwView():cwPeriodView());};
EASY_MENU.find(x=>x.k==='summary').items.push(['weekly','주간 실적']);
if(state.sect==='overall')state.sect='weekly'; // the weekly view is the landing screen
if(state.sect==='corp')state.sect='inquiry'; /* 「법인」 메뉴는 없앴다 — 표는 문의 · 미팅 전환 화면에 있다 */
const cwOriginalPeriod=renderPeriod;
// The week picker lives in the top toolbar, right after the year, so the period bar and the
// weekly view read as one control: 연간 주차 [select] → 이전 주 · 이번 주 · 다음 주.
function cwToolbarHTML(year){
 const week=cwSelected(year),count=cwWeekCount(year),today=cwNowWeek(year),range=cwRange(year,week);
 const ctr=cwContractSect(),meet=cwMeetSect()||ctr;
 const options=Array.from({length:count},(_,n)=>{const w=cwRange(year,n+1);return `<option value="${n+1}" ${week===n+1?'selected':''}>${n+1}주차 · ${meet?cwLabel(w.meetStart,w.meetEnd):cwLabel(w.start,w.end)}${n+1===today?' · 이번 주':''}</option>`;}).join('');
 return `<label class="cw-pick">연간 주차<select id="consultingWeek" aria-label="연간 주차">${options}</select></label><div class="cw-nav" role="group" aria-label="주차 이동"><button class="btn cw-step" type="button" data-cw-step="-1" ${week===1?'disabled':''}>◀ 이전 주</button><button class="btn cw-now${week===today?' on':''}" type="button" data-cw-today ${week===today?'aria-current="true"':''}>이번 주</button><button class="btn cw-step" type="button" data-cw-step="1" ${week===count?'disabled':''}>다음 주 ▶</button></div><strong class="cw-current">${year}년 ${week}주차 <small>${ctr?`계약 ${cwLabel(range.meetStart,range.meetEnd)} (금~목)${cwContractSlotLabel(range)}`:meet?`미팅 ${cwLabel(range.meetStart,range.meetEnd)} (금~목)`:`문의 ${cwLabel(range.start,range.end)} (월~금) · 미팅 ${cwLabel(range.meetStart,range.meetEnd)} (금~목)`}</small></strong>`;
}
/* 조회 단위 [년도별 | 분기별 | 월별 | 주차별] (2026-12-08 월별·주차별, 2026-12-09 년도별·분기별 추가 — 사용자 요청).
   화면마다 같은 자리에 버튼을 둔다. 누르면 다른 화면으로 넘어가지 않고 지금 화면이 그 단위로 바뀐다.
   · 주차별 = CW.unit==='week'. 년도별 · 분기별 · 월별은 기간 상태(state.mode)가 곧 단위다: all/year = 년도별, quarter = 분기별, 그 밖 = 월별.
     그래서 월별 화면들은 따로 고치지 않아도 분기 · 연 합계로 바뀐다(원래 기간 고르기와 같은 동작).
   · CW_UNIT = 주차별까지 되는 화면. CW_MONTH_ONLY = 주차별이 아직 없는 화면(버튼은 보이되 「주차별」은 눌리지 않는다) — 지금은 없다(사업형태 · 법인 통합 화면도 주차별 지원, corp-funnel.js mixView).
   · 한 번 누르면 다른 화면으로 옮겨도 유지된다. 새로 열면 처음 상태(주간 현황 = 주차별, 그 밖 = 월별)로 돌아간다 — 브라우저에 저장하지 않는다. */
const CW_SCOPED=['inquiry','meetCoh','source','corp','region','capacity'];
const CW_UNIT=['weekly',...CW_SCOPED,'goal','meetExe','owner','contract','bizType','corpFunnel','consScore'],CW_MONTH_ONLY=[];
CW.unit=null;
const cwHasUnit=(sect=state.sect)=>CW_UNIT.includes(sect)||CW_MONTH_ONLY.includes(sect);
function cwUnit(sect=state.sect){
 if(!cwHasUnit(sect))return 'month';
 /* 일자별(2026-12-09)은 문의 · 미팅 전환 화면에만 있다. 다른 화면으로 옮기면 주차별로 보여 준다. */
 if(CW.unit==='day'&&CW_DAY.includes(sect))return 'day';
 if(CW_UNIT.includes(sect)&&(CW.unit==='week'||CW.unit==='day'||(CW.unit===null&&sect==='weekly')))return 'week';
 return state.mode==='quarter'&&state.quarters.length?'quarter':state.mode==='all'||state.mode==='year'?'year':'month';
}
/* 단위 버튼을 눌렀을 때: 기간 상태를 그 단위에 맞춘다(이미 그 단위면 고른 기간을 그대로 둔다). */
function cwSetUnit(unit){
 const today=v10Today(),current=Number(DB.year)===Number(today.slice(0,4)),month=current?Number(today.slice(5,7)):12,was=cwUnit();
 const base=state.mode==='month'&&state.months.length===1?Number(state.months[0]):state.mode==='quarter'&&state.quarters.length?Number(state.quarters[0])*3:month;
 CW.unit=unit;
 if(unit==='year'){state.mode='all';state.months=[];state.quarters=[];}
 else if(unit==='quarter'){if(!(state.mode==='quarter'&&state.quarters.length)){state.mode='quarter';state.quarters=[qOf(base)];state.months=[];}}
 else if(unit==='month'){if(state.mode==='all'||state.mode==='year'||state.mode==='quarter'){state.mode='month';state.months=[was==='quarter'?Math.min(base,month):month];state.quarters=[];}}
 if(typeof refreshFilters==='function')refreshFilters();
 render();
}
const cwScopeActive=()=>cwUnit()==='week';
const cwScopeToggle=()=>{const unit=cwUnit(),only=CW_MONTH_ONLY.includes(state.sect);return `<div class="seg cw-scope" role="group" aria-label="조회 단위">${[['year','년도별'],['quarter','분기별'],['month','월별'],['week','주차별'],...(CW_DAY.includes(state.sect)?[['day','일자별']]:[])].map(([key,label])=>`<button type="button" data-cw-scope="${key}" class="${unit===key?'on':''}"${key==='week'&&only?' disabled title="이 화면은 아직 주차별로 볼 수 없습니다"':''}>${label}</button>`).join('')}</div>`;};
/* 분기별 · 년도별일 때 조회 바에 놓는 고르기(주차별의 「연간 주차 · 이전 주 · 이번 주 · 다음 주」와 같은 모양). */
function cwUnitToolbarHTML(unit){
 const year=Number(DB.year),today=v10Today(),nowYear=Number(today.slice(0,4)),nowQ=qOf(Number(today.slice(5,7))),years=v10Years();
 if(unit==='quarter'){
  const q=Number(state.quarters[0])||nowQ,options=[1,2,3,4].map(n=>`<option value="${n}" ${n===q?'selected':''}>${n}분기 · ${n*3-2}~${n*3}월${year===nowYear&&n===nowQ?' · 이번 분기':''}</option>`).join('');
  return `<label class="cw-pick">분기<select id="cwQuarter" aria-label="분기">${options}</select></label><div class="cw-nav" role="group" aria-label="분기 이동"><button class="btn cw-step" type="button" data-cw-qstep="-1" ${q>1||years.includes(year-1)?'':'disabled'}>◀ 이전 분기</button><button class="btn cw-now${year===nowYear&&q===nowQ?' on':''}" type="button" data-cw-qnow>이번 분기</button><button class="btn cw-step" type="button" data-cw-qstep="1" ${q<4||years.includes(year+1)?'':'disabled'}>다음 분기 ▶</button></div><strong class="cw-current">${year}년 ${q}분기 <small>${q*3-2}~${q*3}월</small></strong>`;
 }
 return `<div class="cw-nav" role="group" aria-label="연도 이동"><button class="btn cw-step" type="button" data-cw-ystep="-1" ${years.includes(year-1)?'':'disabled'}>◀ 이전 해</button><button class="btn cw-now${year===nowYear?' on':''}" type="button" data-cw-ynow>올해</button><button class="btn cw-step" type="button" data-cw-ystep="1" ${years.includes(year+1)?'':'disabled'}>다음 해 ▶</button></div><strong class="cw-current">${year}년 <small>연 전체</small></strong>`;
}
function cwGoYear(y){if(v10Years().includes(y)&&Number(DB.year)!==y)v10ActivateYear(y,false);}
function cwGoQuarter(q,y){cwGoYear(y);state.mode='quarter';state.quarters=[q];state.months=[];CW.unit='quarter';if(typeof refreshFilters==='function')refreshFilters();render();}
/* 현황 화면의 제목은 고른 단위를 따른다(주간 현황 ↔ 월간 현황). */
function cwTitle(){if(state.sect!=='weekly')return;const unit=cwUnit(),title=document.getElementById('sectTitle'),sub=document.getElementById('easySubtitle');if(title)title.textContent={week:'주간 현황',month:'월간 현황',quarter:'분기 현황',year:'연간 현황'}[unit];if(sub)sub.textContent={week:'이번 주 문의와 미팅',month:'월별 문의와 미팅',quarter:'분기별 문의와 미팅',year:'년도별 문의와 미팅'}[unit];}
const cwNavOriginal=renderNav;renderNav=function(){cwNavOriginal();cwTitle();};
renderPeriod=function(){cwOriginalPeriod();cwTitle();document.body.classList.toggle('cw-home',state.sect==='weekly');
 const scoped=cwHasUnit(),unit=scoped?cwUnit():'',daily=unit==='day',weekly=unit==='week',picker=unit==='quarter'||unit==='year';
 document.body.classList.toggle('cw-weekly',weekly||daily);document.body.classList.toggle('cw-scoped',scoped);
 for(const key of ['year','quarter','month'])document.body.classList.toggle('cw-u-'+key,unit===key);
 const toolbar=document.querySelector('.easy-toolbar'),period=toolbar?.querySelector('.easy-period');
 let slot=document.getElementById('cwToolbarWeek'),toggle=document.getElementById('cwScopeToggle');
 if(scoped&&toolbar){if(!toggle){toggle=document.createElement('div');toggle.id='cwScopeToggle';toggle.className='cw-toolbar';period?period.before(toggle):toolbar.prepend(toggle);}toggle.innerHTML=cwScopeToggle();}
 else toggle?.remove?.();
 if((weekly||picker||daily)&&toolbar){if(!slot){slot=document.createElement('div');slot.id='cwToolbarWeek';slot.className='cw-toolbar';period?period.after(slot):toolbar.prepend(slot);}slot.innerHTML=weekly?cwToolbarHTML(Number(DB.year)):daily?cwDayToolbarHTML(Number(DB.year)):cwUnitToolbarHTML(unit);}
 else slot?.remove?.();
 if(daily){const days=cwDailyData(Number(DB.year)),sel=days.length?days[cwDayIndex(Number(DB.year),days)].date:'';$('#easyPeriodNote').textContent=`${DB.year}년 일자별${sel?` · ${cwDayLabel(sel)}`:''} · 날마다 들어온 문의 · 부서 전체`;}
 if(weekly){const w=cwSelected(Number(DB.year)),r=cwRange(Number(DB.year),w);$('#easyPeriodNote').textContent=cwContractSect()?`${DB.year}년 ${w}주차 · 계약 ${cwLabel(r.meetStart,r.meetEnd)} (금~목 · 보고 주차)${cwContractSlotLabel(r)} · 부서 전체`:cwMeetSect()?`${DB.year}년 ${w}주차 · 미팅 ${cwLabel(r.meetStart,r.meetEnd)} (금~목 · 보고 주차) · 부서 전체`:`${DB.year}년 ${w}주차 · 문의 ${cwLabel(r.start,r.end)} (월~금) · 미팅 ${cwLabel(r.meetStart,r.meetEnd)} (금~목) · 부서 전체`;} };
document.addEventListener('click',e=>{const b=e.target.closest('[data-cw-scope]');if(!b||b.disabled)return;cwSetUnit(b.dataset.cwScope);});
document.addEventListener('change',e=>{if(e.target.id==='cwQuarter')cwGoQuarter(Number(e.target.value),Number(DB.year));});
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-cw-qstep],[data-cw-qnow],[data-cw-ystep],[data-cw-ynow],[data-cw-quarter],[data-cw-year]');if(!b||b.disabled)return;
 const today=v10Today(),nowYear=Number(today.slice(0,4)),year=Number(DB.year),inChart=!!b.classList?.contains('cw-wide-hit');
 if(b.hasAttribute('data-cw-quarter')){const go=()=>cwGoQuarter(Number(b.dataset.cwQuarter),year);if(inChart)cwKeepScroll(go);else go();return;}
 if(b.hasAttribute('data-cw-qnow')){cwGoQuarter(qOf(Number(today.slice(5,7))),nowYear);return;}
 if(b.hasAttribute('data-cw-qstep')){let q=(Number(state.quarters[0])||1)+Number(b.dataset.cwQstep),y=year;if(q<1){q=4;y--;}if(q>4){q=1;y++;}if(y!==year&&!v10Years().includes(y))return;cwGoQuarter(q,y);return;}
 const target=b.hasAttribute('data-cw-year')?Number(b.dataset.cwYear):b.hasAttribute('data-cw-ynow')?nowYear:year+Number(b.dataset.cwYstep);
 if(!v10Years().includes(target))return;
 const goYear=()=>{cwGoYear(target);state.mode='all';state.months=[];state.quarters=[];CW.unit='year';if(typeof refreshFilters==='function')refreshFilters();render();};
 if(inChart)cwKeepScroll(goYear);else goYear();
});
/* 분기별일 때 추세 그래프는 고른 분기 한 점이 아니라 그 해의 분기를 모두 보여 준다(고른 분기 숫자는 위 칸에). */
const cwAxisOriginal=v10TrendAxis;
v10TrendAxis=function(){
 if(state.mode==='quarter'&&state.quarters.length===1&&cwHasUnit()){const keep=state.quarters;state.quarters=[];try{return compareGroups();}finally{state.quarters=keep;}}
 return cwAxisOriginal();
};

/* ===== 월별 화면 · 주차별 화면 (2026-12-08 사용자 요청: 「주간 조회」를 누르면 주간 현황으로 넘어가지 말고, 보고 있던 화면이 주 단위로 바뀌게) ===== */
/* 현황 · 월별/분기별/년도별: 주간 현황과 같은 모양(숫자 칸 4개 + 비교)을 고른 단위로. 미팅은 「실제 한 미팅」(보고 주차 기준 집계)과 「문의에서 이어진 미팅」(문의 접수 기준)을 나란히 둔다. */
function cwPeriodView(){
 const unit=cwUnit('weekly'),year=Number(DB.year),today=v10Today(),thisYear=year===Number(today.slice(0,4)),nowM=thisYear?Number(today.slice(5,7)):12,ms=selMonths();
 const label=unit==='year'?'연 전체':periodLabel(),word=unit==='year'?'해':unit==='quarter'?'분기':'달';
 const pick=list=>{const a=v10Aggregate(list);return {a,p:easyConversionPoint(a.total,a.power,a.pwrMk,a.pwrRef,a.rows)};},{a,p}=pick(ms),power=list=>list.filter(r=>/^발전사업/.test(r.type)).length;
 const summary=`<div class="cw-tiles">`
  +cwTile(V10.colors[0],'전체 문의',`${label} · 접수월`,cwShow(a.total,''),cwKnown(a.total)?'건':'',`마케팅 ${cwShow(a.inqMk)} · 소개 ${cwShow(a.inqRef)}`,'말 시트 월 집계')
  +cwTile(V10.colors[1],'발전사업 문의',`${label} · 접수월`,cwShow(a.power,''),cwKnown(a.power)?'건':'',`마케팅 ${cwShow(a.pwrMk)} · 소개 ${cwShow(a.pwrRef)}`,'문의 접수월 기준')
  +cwTile(V10.colors[3],'실제 한 미팅',`${label} · 보고 주차`,i(a.actual),'건',`용량 <b>${esc(capS(a.actualCap))}</b>${a.actual&&a.actualCap?` · 건당 ${d1(a.actualCap/a.actual)} kW`:''} · 마케팅 ${cwShow(a.actualMk)} · 소개 ${cwShow(a.actualRef)}`,esc(a.actualSource||'')+(a.scheduled?` · 예정 ${i(a.scheduled)}건 포함`:''))
  +cwTile(V10.colors[2],'문의에서 이어진 미팅',`이 ${word}에 들어온 문의 기준`,i(p.cohort),'건',`전환율 <b>${cwRateText(p.rate)}</b> · 마케팅 <b>${cwRateText(p.rateMk)}</b> · 소개 <b>${cwRateText(p.rateRef)}</b>`,(cwKnown(a.power)?`발전사업 문의 ${i(a.power)}건 중 ${i(p.powerCohort)}건 (마케팅 ${cwShow(a.pwrMk)} 중 ${i(power(p.mk))}건 · 소개 ${cwShow(a.pwrRef)} 중 ${i(power(p.ref))}건) · `:'')+`나중에 하는 미팅도 포함${p.scheduled?` · 예정 ${i(p.scheduled)}건 포함`:''}`)
  +`</div>`;
 const title=unit==='year'?'컨설팅 연간 실적':unit==='quarter'?'컨설팅 분기 실적':'컨설팅 월간 실적';
 const lead=easyLead(title,`${year}년 ${label} · 문의와 미팅을 ${unit==='year'?'한 해':unit==='quarter'?'분기':'월'} 단위로 봅니다. 위 [년도별 | 분기별 | 월별 | 주차별] 버튼으로 단위를 바꿉니다.`,`${year}년 ${label}`)+summary;
 const basis=`<p class="v10-note">「실제 한 미팅」은 그 기간 보고 주차에 미팅을 한 건(미팅실적 화면과 같은 숫자), 「이어진 미팅」은 그 기간에 들어온 문의에서 발생된 미팅입니다(통계 탭 미팅 원장에 미팅날짜가 있는 건 · 예정 포함 · 문의·상담 화면과 같은 숫자 · 전환율 = 발전사업 미팅 ÷ 발전사업 문의).</p>`;
 if(unit==='year')return lead+cwYearCompare(year)+basis;
 const groups=unit==='quarter'?[1,2,3,4].map(q=>({value:q,label:`${q}분기`,months:QMONTHS[q]})):Array.from({length:12},(_,n)=>({value:n+1,label:`${n+1}월`,months:[n+1]}));
 const on=g=>unit==='quarter'?state.mode==='quarter'&&state.quarters.includes(g.value):ms.includes(g.value);
 const items=groups.map(g=>{const months=g.months.filter(m=>!thisYear||m<=nowM);if(!months.length)return {total:null,biz:null,mt:null,cap:null,link:null,rate:null};const x=pick(months);return {total:x.a.total,biz:x.a.power,mt:x.a.actual,cap:x.a.actualCap,link:x.p.cohort,rate:x.p.rate,rateMk:x.p.rateMk,rateRef:x.p.rateRef};});
 const attr=unit==='quarter'?'data-cw-quarter':'data-cw-month',now=thisYear?(unit==='quarter'?qOf(nowM)-1:nowM-1):-1;
 const rows=items.map((x,n)=>[`<button class="easy-link ${on(groups[n])?'cw-selected':''}" ${attr}="${groups[n].value}">${groups[n].label}</button>`,cwShow(x.total),cwShow(x.biz),cwShow(x.mt),cwKnown(x.cap)?esc(capS(x.cap)):'—',cwShow(x.link),cwRateSplit(x)]);
 return lead
 +v10Panel(unit==='quarter'?'분기별 비교':'월별 비교',`그래프나 표의 ${unit==='quarter'?'분기':'달'}를 누르면 그 ${unit==='quarter'?'분기':'달'}로 바뀝니다.${thisYear?` 이번 ${unit==='quarter'?'분기':'달'}는 진행 중인 숫자입니다.`:''}`,cwYearChart(year,0,items,{unit,labels:groups.map(g=>g.label),attr,selected:groups.map((g,k)=>on(g)?k:-1).filter(k=>k>=0),now,nowLabel:unit==='quarter'?'이번 분기':'이번 달'})+v10Table([unit==='quarter'?'분기':'월','전체 문의','발전사업 문의','실제 한 미팅','미팅 용량','이어진 미팅','전환율'],rows))
 +basis;
}
/* 년도별 비교: 연도끼리는 상담일지 연도 탭(「법인별 문의미팅계약」 화면과 같은 자료)으로만 나란히 볼 수 있다. 문의 접수 연도 기준. 작은 글씨 = 전년 대비. */
function cwYearCompare(year){
 if(typeof cfSource!=='function'||typeof cfSum!=='function')return '';
 const nowY=Number(v10Today().slice(0,4)),src=cfSource(),years=Object.keys(src.years||{}).filter(y=>/^20\d\d$/.test(y)).map(Number).filter(y=>y<=nowY).sort((a,b)=>a-b).slice(-4);
 if(!years.length)return '';
 const data=years.map(y=>{const yd=src.years[y],s=cfSum(yd,null),known=cfKnown(yd);let pi=0,pm=0,ri=0,rm=0;
  s.types.forEach((row,type)=>{if(!/^발전사업/.test(type))return;pi+=row.all[0];pm+=row.all[1];ri+=row.g[3][0];rm+=row.g[3][1];});
  const rate=(n,d)=>known.meet&&pi&&d?n/d*100:null;
  return {y,total:s.all[0],biz:pi||null,link:known.meet?s.all[1]:null,ctr:known.ctr?s.all[2]:null,rate:rate(pm,pi),rateMk:rate(pm-rm,pi-ri),rateRef:rate(rm,ri)};});
 const change=(x,prev,key)=>x.y===nowY?'<small class="cw-rate-split">진행 중</small>':prev&&cwKnown(x[key])&&prev[key]?`<small class="cw-rate-split">전년 대비 ${x[key]>=prev[key]?'+':''}${d1((x[key]-prev[key])/prev[key]*100)}%</small>`:'';
 const can=v10Years(),rows=data.map((x,j)=>{const prev=j?data[j-1]:null,cell=key=>cwShow(x[key])+change(x,prev,key);
  return [can.includes(x.y)?`<button class="easy-link ${x.y===year?'cw-selected':''}" data-cw-year="${x.y}">${x.y}년</button>`:`${x.y}년`,cell('total'),cell('biz'),cell('link'),cwRateSplit(x),cell('ctr')];});
 return v10Panel('년도별 비교',`최근 ${years.length}개 연도 · 연도를 누르면 그 해로 바뀝니다. 작은 글씨는 전년 대비 증감입니다.`,v10Table(['연도','전체 문의','발전사업 문의','이어진 미팅','전환율','계약'],rows))
 +`<p class="v10-note">년도별 비교는 상담일지 연도 탭 기준입니다(「법인별 문의미팅계약」 화면과 같은 숫자 · 문의 접수 연도 기준). 위 칸의 숫자(말 · 통계 탭 기준)와 조금 다를 수 있고, 올해는 진행 중인 숫자입니다.</p>`;
}
/* 계약 · 주차별(2026-12-10 사용자: "계약실적의 주차별 연간주차는 금요일부터 목요일까지 · 주차가 모두 월~금이 아니다 · 건마다 다르다").
   계약 주차 = 금~목(= cwRange 의 meetStart~meetEnd). 계약 원장의 보고 월 · 주 칸(G · H열)이 기준이다 — 정리base 주차 표가 그 칸으로 더한 것이라
   화면 숫자가 정리base 와 같다(2026-12-10 파일로 53주 모두 일치 확인). 계약일로 다시 세지 않는다: 계약일이 앞뒤 주인데 다른 주차로 적은 건이 있다.
   주차 달력(source.weekControl = [{month,nth,start(금요일),end,capacity,count}])은 정리base 주차 표에서 읽는다. 같은 주가 두 달에 다 적힌 곳
   (3월 5주차 = 4월 1주차)은 start 가 같아 한 주로 합쳐진다.
   주차 표가 없는 자료(옛 자료 · 표가 없는 해)는 계약일이 그 금~목에 든 계약으로 센다. 취소는 뺀다. */
function cwContractSlots(){
 const data=typeof CONTRACT_DATA==='undefined'||!CONTRACT_DATA?null:CONTRACT_DATA;
 if(CW.ctSlots&&CW.ctSlots.data===data)return CW.ctSlots;
 const byStart=new Map(),years=new Set();
 (data?data.sources||[]:[]).forEach(src=>(src.weekControl||[]).forEach(w=>{if(!w||!w.start)return;years.add(Number(src.reportYear));if(!byStart.has(w.start))byStart.set(w.start,[]);byStart.get(w.start).push({year:Number(src.reportYear),month:Number(w.month),nth:Number(w.nth),capacity:Number(w.capacity)||0,count:w.count});}));
 return CW.ctSlots={data,byStart,years};
}
/* 그 주가 계약 원장에서 몇 월 몇 주차인지(자료가 든 칸 먼저). 없으면 ''. */
function cwContractSlotName(range){
 const list=cwContractSlots().byStart.get(range.meetStart)||[];
 if(!list.length)return '';
 const pick=list.filter(x=>x.count>0||x.capacity>0).pop()||list[list.length-1];
 return `${pick.month}월 ${pick.nth}주차`;
}
const cwContractSlotLabel=range=>{const name=cwContractSlotName(range);return name?` · ${name}`:'';};
/* 그 주가 속한 계약 보고 월: 계약 원장 주차 표의 달 → 표에 없으면 그 주(금~목)의 수요일이 든 달(정리base 가 달을 나누는 방식과 같다: 11/27~12/3 = 12월, 9/25~10/1 = 9월). */
function cwContractMonth(range,year){
 const list=(cwContractSlots().byStart.get(range.meetStart)||[]).filter(x=>x.year===Number(year));
 if(list.length)return (list.filter(x=>x.count>0||x.capacity>0).pop()||list[list.length-1]).month;
 const wed=cwShift(range.meetEnd,-1);
 return Number(wed.slice(0,4))===Number(year)?Number(wed.slice(5,7)):null;
}
function cwContractWeek(range){
 const all=typeof CONTRACT_DATA==='undefined'||!CONTRACT_DATA?[]:CONTRACT_DATA.records,cal=cwContractSlots(),slots=cal.byStart.get(range.meetStart)||[];
 const rows=all.filter(r=>{
  if(r.cancelled)return false;
  if(r.reportWeek&&cal.years.has(Number(r.reportYear)))return slots.some(x=>x.year===Number(r.reportYear)&&x.month===r.reportMonth&&x.nth===r.reportWeek);
  return !!r.date&&r.date>=range.meetStart&&r.date<=range.meetEnd;
 });
 const sum=key=>rows.reduce((t,r)=>t+(Number(r[key])||0),0);
 return {rows,count:rows.length,capacity:sum('capacity'),amount:sum('amount'),byReport:slots.length>0};
}
function cwContractView(){
 const year=Number(DB.year),week=cwSelected(year),r=cwRange(year,week),c=cwContractWeek(r),axis=cwWeekAxis(year,week),sets=axis.map(a=>cwContractWeek(cwRange(year,a.week)));
 const rows=c.rows.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))),slot=cwContractSlotName(r),basis=c.byReport?'계약 원장의 보고 주차':'계약일',cats=['직영','외주','입찰'].map(cat=>{const list=c.rows.filter(x=>x.category===cat);return [cat,i(list.length)+'건',esc(capS(list.reduce((t,x)=>t+(Number(x.capacity)||0),0)))];});
 return easyLead(`${week}주차 계약 실적`,c.byReport?`${cwLabel(r.meetStart,r.meetEnd)} 금~목${slot?` · ${slot}`:''} · 계약 원장에 이 주차로 적힌 계약입니다. 정리base 주차 표와 같은 숫자이고, 주차를 더하면 월별 화면의 보고 월 숫자가 됩니다.`:`${cwLabel(r.meetStart,r.meetEnd)} 금~목에 계약일이 든 계약입니다(이 주는 계약 원장 주차 표에 없어 계약일로 셉니다).`,c.byReport?'금~목 · 보고 주차':'금~목 · 계약일')
 +`<div class="v10-kpis">${v10Card('계약 건수',i(c.count)+' 건','발전소별 원장 행 · 취소 제외',V10.colors[4],'contract')}${v10Card('계약 용량',capS(c.capacity),'원본 계약용량',V10.colors[3],'contract')}${v10Card('공사금액',typeof contractMoney==='function'?contractMoney(c.amount):i(c.amount),'VAT 제외 · 금액 기재분',V10.colors[0],'contract')}${v10Card('건당 평균 용량',c.count?d1(c.capacity/c.count)+' kW':'—','계약 용량 ÷ 건수',V10.colors[5],'contract')}</div>`
 +`<div class="v10-grid">${v10Line('주차별 계약 건수',`최근 ${axis.length}주 · 금~목 · ${basis} 기준`,axis,[{name:'계약',color:V10.colors[4],values:sets.map(x=>x.count)}])}${v10Line('주차별 계약 용량',`최근 ${axis.length}주 · 금~목 · 단위 kWp`,axis,[{name:'계약 용량',color:V10.colors[3],values:sets.map(x=>x.capacity)}],'kWp')}</div>`
 +v10Panel('구분별 계약',`${week}주차 (${cwLabel(r.meetStart,r.meetEnd)} 금~목) · 직영 · 외주 · 입찰`,v10Table(['구분','건수','용량'],cats))
 +v10Panel(`${week}주차 계약 상세`,`${i(rows.length)}행 · 계약일 순`,rows.length&&typeof contractTable==='function'?contractTable(rows):v10Empty('이 주차(금~목)에 든 계약이 없습니다.'));
}
/* 목표관리 · 주차별: 주 목표(전체 문의 · 사업주 미팅)와 주차별 실적. 계약 목표는 월 단위뿐이라 주에는 실적만 보여 준다. */
function cwGoalView(){
 if(v10Scoped())return v10Panel('목표관리','상세 조건이 걸려 있으면 목표를 비교할 수 없습니다.',v10Empty('상단 상세 조건을 초기화하면 부서 전체 목표 달성을 볼 수 있습니다.'));
 const D=goalBoardData(),year=Number(DB.year),count=cwWeekCount(year),week=cwSelected(year),today=v10Today(),goals={inq:D.board.marketing.week,mt:D.board.consulting.week};
 const weeks=Array.from({length:count},(_,n)=>{const d=cwData(year,n+1),future=d.range.start>today;return {w:n+1,range:d.range,future,live:!future&&d.range.weekEnd>=today,inq:future?null:(d.totals?d.totals.total:null),mt:future?null:d.meeting.n,ct:future?null:cwContractWeek(d.range)};});
 const cur=weeks[week-1],done=weeks.filter(x=>!x.future),rate=(act,goal)=>goal&&cwKnown(act)?act/goal*100:null;
 const line=(title,act,goal,unit,isLive,note)=>{const pc=rate(act,goal);return `<div class="gb-line"><div class="gb-line-head"><span>${title}</span>${goalBadge(pc,isLive)}</div><div class="gb-line-nums"><b class="${goalCls(pc,isLive)}">${pc===null?'—':d1(pc)+'%'}</b><span><strong>${goalFmt(act,unit)}</strong><small>목표 ${goalFmt(goal,unit)}</small></span></div><div class="v10-track gb-track"><span class="${goalCls(pc,isLive)}" style="width:${pc===null?0:Math.min(pc,100)}%"></span></div>${note?`<small class="gb-note">${note}</small>`:''}</div>`;};
 const card=(team,sub,color,body)=>`<article class="gb-card" style="--team:${color}"><header class="gb-head"><h4><i></i>${team}</h4><div class="gb-chips">${String(sub).split(' · ').map((c,ix)=>`<span class="${ix===0?'gb-chip-what':'gb-chip'}">${esc(c)}</span>`).join('')}</div></header>${body}</article>`;
 const total=key=>{const list=done.filter(x=>cwKnown(x[key]));return {n:list.length,act:list.reduce((t,x)=>t+x[key],0),hit:list.filter(x=>!x.live&&x[key]>=goals[key]).length,due:list.filter(x=>!x.live).length};};
 const ti=total('inq'),tm=total('mt'),period=`${cwLabel(cur.range.start,cur.range.end)} 월~금`,m=cwContractMonth(cur.range,year),fa=D.rows.find(x=>x.k==='field-전체');
 const cards=`<div class="gb-cards">`
  +card('마케팅',`전체 문의 · 주 목표 ${i(goals.inq)}건`,V10.colors[0],line(`${week}주차`,cur.inq,goals.inq,'건',cur.live,`${period} · 말 시트 주차 표`)+line(`${year}년 누적 (${ti.n}주)`,ti.n?ti.act:null,goals.inq*ti.n,'건',false,`끝난 ${ti.due}주 중 ${ti.hit}주 달성`))
  +card('컨설팅',`사업주 미팅 · 주 목표 ${i(goals.mt)}건`,V10.colors[3],line(`${week}주차`,cur.mt,goals.mt,'건',cur.live,`${cwLabel(cur.range.meetStart,cur.range.meetEnd)} 금~목 · 실제 한 미팅(미팅 원장 미팅날짜)`)+line(`${year}년 누적 (${tm.n}주)`,tm.n?tm.act:null,goals.mt*tm.n,'건',false,`끝난 ${tm.due}주 중 ${tm.hit}주 달성`))
  +card('계약','계약 용량 · 목표는 월 단위',V10.colors[4],`<div class="gb-line"><div class="gb-line-head"><span>${week}주차 계약 (금~목)</span></div><div class="gb-line-nums"><b>${cur.ct?i(cur.ct.count)+'건':'—'}</b><span><strong>${cur.ct?goalFmt(cur.ct.capacity,'kW'):'—'}</strong><small>주 목표 없음</small></span></div><small class="gb-note">${cwLabel(cur.range.meetStart,cur.range.meetEnd)} 금~목${cwContractSlotLabel(cur.range)} · 계약 원장 보고 주차</small></div>`+(m&&fa&&cwKnown(fa.acts[m-1])?line(`${m}월 계약 전체 (보고 월 기준)`,fa.acts[m-1],fa.goals[m-1],'kW',D.thisYear&&m===D.nowM,'이 주가 속한 달의 월 목표'):''))
  +`</div>`;
 const cell=(act,goal,x)=>{if(x.future||!cwKnown(act))return `<td class="ct-cell future"><b>—</b><em></em></td>`;const pc=rate(act,goal);return `<td class="ct-cell ${goalCls(pc,x.live)}"><b>${i(act)}건</b><em>${pc===null?'':d1(pc)+'%'}${x.live?' · 진행':''}</em></td>`;};
 const body=weeks.map(x=>`<tr class="${x.w===week?'gb-week-on':''}"><td><button class="easy-link ${x.w===week?'cw-selected':''}" data-cw-week="${x.w}">${x.w}주차</button></td><td class="gb-week-span"><span><small>문의</small>${cwLabel(x.range.start,x.range.end)}</span><span><small>미팅·계약</small>${cwLabel(x.range.meetStart,x.range.meetEnd)}</span></td>${cell(x.inq,goals.inq,x)}${cell(x.mt,goals.mt,x)}<td>${x.ct?`${i(x.ct.count)}건 · ${goalFmt(x.ct.capacity,'kW')}`:'—'}</td></tr>`).join('');
 const axis=cwWeekAxis(year,week),pts=axis.map(a=>weeks[a.week-1]);
 return cards
 +`<div class="v10-grid">${v10Line('주차별 전체 문의',`최근 ${axis.length}주 · 가로 선 = 주 목표 ${i(goals.inq)}건`,axis,[{name:'전체 문의',color:V10.colors[0],values:pts.map(x=>x.inq)}],'건',{rule:{value:goals.inq,label:' '}})}${v10Line('주차별 사업주 미팅',`최근 ${axis.length}주 · 가로 선 = 주 목표 ${i(goals.mt)}건`,axis,[{name:'사업주 미팅',color:V10.colors[3],values:pts.map(x=>x.mt)}],'건',{rule:{value:goals.mt,label:' '}})}</div>`
 +v10Panel('주차별 목표 달성',`${year}년 · 칸마다 실적 / 달성률 · 100% 이상 초록(달성), 70% 이상 노랑, 그 아래 빨강 · 이번 주는 진행 중(파랑) · 주차를 누르면 그 주로 바뀝니다 · 주차 기간은 항목마다 다릅니다(문의 월~금 · 미팅과 계약 금~목)`,`<div class="easy-chart-table ct-goal gb-weeks"><div class="tblwrap"><table><thead><tr><th>주차</th><th>기간</th><th>전체 문의 (월~금) · 목표 ${i(goals.inq)}건</th><th>사업주 미팅 (금~목) · 목표 ${i(goals.mt)}건</th><th>계약 (금~목)</th></tr></thead><tbody>${body}</tbody></table></div></div>`)
 +`<p class="v10-note gb-basis">전체 문의 = 말 시트 주차 표(월~금), 사업주 미팅 = 보고 주차(직전 금요일 ~ 그 주 목요일)에 실제로 한 미팅(미팅 원장 미팅날짜), 계약 = 계약 원장에 그 주차(금~목 · 정리base 주차 표와 같은 보고 주차)로 적힌 계약. 주 목표는 실적발표 화면의 연간 목표 설정에서 바꿉니다. 월 목표와 팀별 계약 목표는 「월별」을 누르면 나옵니다.</p>`;
}
/* 미팅 현황 · 주차별: 그 주차의 보고 주차(금~목)에 실제로 한 사업주 미팅. 월별 화면의 보고 주차와 같은 기간이라 주차를 더하면 월 숫자가 된다. */
function cwMeetingView(){
 const year=Number(DB.year),week=cwSelected(year),d=cwData(year,week),r=d.range,m=d.meeting,today=v10Today(),nowWeek=year===Number(today.slice(0,4))?cwThisWeek(year):0;
 const rows=m.rows.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 /* 주차별 미팅 추세(2026-12-10 사용자 요청): 1주차부터 가로로 길게 그려 좌우로 넘겨 보고, 전체(마케팅 + 소개 합산) 선을 같이 그린다.
    주차 칸을 누르면 그 주로 바뀌며 그 열이 색으로 표시되고, 그래프 위 한 줄에 그 주 숫자가 적힌다. 아직 오지 않은 주는 비워 둔다(예정 미팅이 잡힌 주는 그린다). */
 const all=Array.from({length:cwWeekCount(year)},(_,n)=>{const range=cwRange(year,n+1);return {range,meeting:cwLedgerMeetings(DB.ledger,range,today)};});
 let last=Math.max(week,nowWeek||all.length);for(let k=all.length;k>last;k--)if(all[k-1].meeting.n){last=k;break;}
 const sets=all.slice(0,last),blank=x=>x.range.meetStart>today&&!x.meeting.n,val=pick=>sets.map(x=>blank(x)?null:pick(x.meeting));
 const rm=cwReportMonths(year),chart=cwWideLine('주차별 미팅 추세',`1~${last}주차 · 보고 주차(금~목)에 실제로 한 미팅 · 전체 = 마케팅 + 소개(유입 미분류 포함) · 점선 = 그 달(보고 월)이 시작하는 주`,sets.map((x,n)=>({week:n+1,period:`${cwLabel(x.range.meetStart,x.range.meetEnd)} (금~목) · ${rm[n].month}월 ${rm[n].nth}주차`,mark:rm[n].first?`${rm[n].month}월 시작`:''})),
  [{name:'전체',color:V10.colors[3],values:val(x=>x.n)},{name:'마케팅',color:EASY_SRC.마케팅,values:val(x=>x.marketing.n)},{name:'소개',color:EASY_SRC.소개,values:val(x=>x.referral.n)}],
  {week,now:nowWeek,spread:true,detail:k=>blank(sets[k])?null:['미팅 용량',`${capS(sets[k].meeting.cap)}${sets[k].meeting.scheduled?` · 예정 ${i(sets[k].meeting.scheduled)}건 포함`:''}`]});
 return easyLead(`${week}주차 미팅 현황`,`${cwLabel(r.meetStart,r.meetEnd)} 금~목(보고 주차)에 실제로 한 사업주 미팅입니다(미팅 원장의 미팅날짜 기준). 월별 화면의 보고 주차와 같은 기간입니다.`,`보고 주차 기준 · ${cwLabel(r.meetStart,r.meetEnd)}`)
 +`<div class="v10-kpis">${v10Card('주간 미팅',i(m.n)+' 건','미팅 원장 미팅날짜',V10.colors[3],'meetExe')}${v10Card('총 미팅 용량',capS(m.cap),'이 주 사업주 미팅',V10.colors[0],'meetExe')}${v10Card('건당 평균 용량',m.n?d1(m.cap/m.n)+' kW':'—','총 용량 ÷ 미팅 건수',V10.colors[5],'meetExe')}${v10Card('이 주 예정',i(m.scheduled)+' 건','오늘 이후 날짜 · 위 건수에 포함',V10.colors[1],'meetExe')}</div>`
 +chart
 +v10Panel('현장 담당자별',`${week}주차 · 미팅 원장 담당자`,m.owners.length?v10Table(['담당자','미팅','마케팅','소개','미팅 용량','건당 평균'],m.owners.map(o=>[esc(o.name),`<b>${i(o.n)}건</b>`,i(o.mk),i(o.ref),esc(capS(o.cap)),o.n?d1(o.cap/o.n)+' kW':'—'])):v10Empty('이 주에 기록된 미팅이 없습니다.'))
 /* 미팅 원장은 항상 접어 둔다(2026-12-10 사용자 요청 — 월별 화면의 미팅 원장과 같게). */
 +`<details class="easy-details cw-ledger-fold"><summary>${week}주차 미팅 원장 · ${i(rows.length)}건 (펼치려면 클릭)</summary>${v10Panel(`${week}주차 미팅 원장`,`${i(rows.length)}건 · 미팅날짜 순 · 문의 상세와 연락처는 표시하지 않습니다.`,rows.length?v10Table(['상담번호','미팅일','유입','법인','사업형태','컨설팅 담당','미팅 담당','권역','용량'],rows.map(x=>[esc(x.no),esc(x.date),esc(x.src),esc(x.corp),esc(x.type),esc(x.cons||'미지정'),esc(x.own||'미지정'),esc(regionOf(x.reg)==='기타'?x.reg:regionOf(x.reg)),d1(x.cap)+' kW'])):v10Empty('이 주에 기록된 미팅이 없습니다.'))}</details>`;
}
/* 담당자별 실적 · 주차별: 현장 미팅 담당자의 주간 실적과 최근 주 흐름. (컨설팅 담당자 실적은 주차별에서 보여 주지 않는다 — 2026-12-09 사용자 요청) */
/* 담당자별 미팅 흐름 그래프(주 · 월 · 분기 · 년도 공통 — 2026-12-10 사용자: "월별도 분기별도 년도별도 똑같이 그래프 적용").
   전체(담당자 합산)와 담당자별을 한 그래프에, 점마다 숫자, 고른 칸은 색 + 그래프 위 한 줄, 칸에 마우스를 올리면 말풍선.
   사람 고르기 칩("사람을 선택하게 해서 특정인만 볼 수 있게"): 고르지 않았으면 모두, 이름을 누르면 그 사람(들)만. 전체(합산)도 칩 하나. 색은 사람마다 고정.
   고른 이름은 화면이 열려 있는 동안만 기억한다(CW.ownPick — 단위를 바꿔도 유지).
   rows = [{name, values:[건수…], mk:[…], ref:[…], cap:[…]}] (건수 많은 순 · values 가 null 인 칸은 자료 없음),
   opts.totals = 전체 선 값(없으면 rows 합), opts.all(k) = 전원의 {mk,ref,cap}(없으면 rows 합), opts.wide = cwWideLine 에 넘길 것(attr · selected · now …). */
function cwOwnerFlow(title,sub,cols,rows,opts={}){
 const palette=[...V10.colors,'#5c6b7a','#9aa5b1'],N=cols.length,sumAt=(list,key,k)=>list.reduce((t,r)=>t+((r[key]&&r[key][k])||0),0);
 const totals=opts.totals||cols.map((_,k)=>rows.every(r=>!cwKnown(r.values[k]))?null:sumAt(rows,'values',k));
 const full=[{name:'전체',color:'var(--ink2)',values:totals},...rows.map((r,j)=>({name:r.name,color:palette[j%palette.length],values:r.values}))];
 const picked=(CW.ownPick||[]).filter(n=>full.some(sv=>sv.name===n)),shown=picked.length?full.filter(sv=>picked.includes(sv.name)):full,who=picked.filter(n=>n!=='전체'),part=who.length&&!picked.includes('전체');
 const chips=`<div class="biz-chips cw-own-chips" role="group" aria-label="그래프에 표시할 담당자"><button type="button" class="${picked.length?'':'on'}" data-cw-own="*" style="--chip:var(--s1)">모두 보기</button>${full.map(sv=>`<button type="button" class="${picked.includes(sv.name)?'on':''}" data-cw-own="${esc(sv.name)}" style="--chip:${sv.color}">${esc(sv.name)}</button>`).join('')}<small class="cw-own-hint">이름을 누르면 그 사람만 봅니다 · 여러 명을 같이 고를 수 있습니다</small></div>`;
 const detail=k=>{if(!cwKnown(totals[k]))return null;
  if(!part){const a=opts.all?opts.all(k):{mk:sumAt(rows,'mk',k),ref:sumAt(rows,'ref',k),cap:sumAt(rows,'cap',k)};return ['마케팅 / 소개',`${i(a.mk)}건 / ${i(a.ref)}건${a.cap?` · ${capS(a.cap)}`:''}`];}
  const list=rows.filter(r=>who.includes(r.name));return [`${who.length===1?who[0]:`고른 ${who.length}명`} 마케팅 / 소개`,`${i(sumAt(list,'mk',k))}건 / ${i(sumAt(list,'ref',k))}건 · ${capS(sumAt(list,'cap',k))}`];};
 return cwWideLine(title,sub,cols,shown,{height:400,spread:true,head:chips,detail,step:opts.step||(N<=20?Math.max(CW_WIDE_STEP,Math.min(330,Math.round(1300/Math.max(N,1)))):CW_WIDE_STEP),...(opts.wide||{})});
}
function cwPeopleView(){
 const year=Number(DB.year),week=cwSelected(year),d=cwData(year,week),r=d.range,m=d.meeting,today=v10Today(),nowWeek=year===Number(today.slice(0,4))?cwThisWeek(year):0;
 /* 담당자별 주간 미팅 흐름(2026-12-10 사용자 요청): 1주차부터 가로로 길게(좌우로 넘김) · 점마다 숫자 · 전체(담당자 합산) 선 추가 · 마케팅/소개 합산은 말풍선과 고른 주 줄에.
    주차 칸을 누르면 그 주로 바뀌며 그 열이 색으로 표시되고 그래프 위 한 줄에 그 주 숫자가 적힌다.
    전체와 담당자별은 한 그래프(한 눈금)에 같이 그린다(2026-12-10 사용자 요청 — 처음에는 위아래 두 칸으로 나눴었다). 대신 그림을 높게 그려 담당자 선이 눌리지 않게 한다. */
 const all=Array.from({length:cwWeekCount(year)},(_,n)=>{const range=cwRange(year,n+1);return {range,meeting:cwLedgerMeetings(DB.ledger,range,today)};});
 let last=Math.max(week,nowWeek||all.length);for(let k=all.length;k>last;k--)if(all[k-1].meeting.n){last=k;break;}
 const wide=all.slice(0,last),blank=x=>x.range.meetStart>today&&!x.meeting.n,axis=cwWeekAxis(year,week),sets=axis.map(a=>all[a.week-1].meeting);
 const totals=new Map();wide.forEach(x=>x.meeting.owners.forEach(o=>totals.set(o.name,(totals.get(o.name)||0)+o.n)));
 const names=[...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ko')).map(x=>x[0]),of=(s,name)=>s.owners.find(o=>o.name===name)||{n:0,mk:0,ref:0,cap:0};
 const ownColors=[...V10.colors,'#5c6b7a','#9aa5b1'],series=names.map((name,j)=>({name,color:ownColors[j%ownColors.length],values:sets.map(s=>of(s,name).n)}));
 const cell=o=>o.n?`<b>${i(o.n)}건</b><small><i class="easy-src-dot" style="background:${EASY_SRC.마케팅}"></i>${i(o.mk)} <i class="easy-src-dot" style="background:${EASY_SRC.소개}"></i>${i(o.ref)}</small>`:'<span class="easy-dim">—</span>';
 const trend=series.map(s=>{const list=sets.map(x=>of(x,s.name)),sum=key=>list.reduce((t,o)=>t+(o[key]||0),0);return [`<span class="easy-person-key"><i style="background:${s.color}"></i>${esc(s.name)}</span>`,...list.map(cell),cell({n:sum('n'),mk:sum('mk'),ref:sum('ref')})];});
 const top=m.owners[0];
 const rm=cwReportMonths(year),flow=names.map(name=>{const list=wide.map(x=>blank(x)?null:of(x.meeting,name));return {name,values:list.map(o=>o?o.n:null),mk:list.map(o=>o?o.mk:0),ref:list.map(o=>o?o.ref:0),cap:list.map(o=>o?o.cap:0)};});
 const chart=cwOwnerFlow('담당자별 주간 미팅 흐름',`1~${last}주차 · 보고 주차(금~목)에 실제로 한 미팅 · 전체(담당자 합산)와 담당자별을 한 그래프에 · 0건은 숫자를 적지 않습니다 · 점선 = 그 달(보고 월)이 시작하는 주`,wide.map((x,n)=>({week:n+1,period:`${cwLabel(x.range.meetStart,x.range.meetEnd)} (금~목) · ${rm[n].month}월 ${rm[n].nth}주차`,mark:rm[n].first?`${rm[n].month}월 시작`:''})),flow,
  {totals:wide.map(x=>blank(x)?null:x.meeting.n),all:k=>({mk:wide[k].meeting.marketing.n,ref:wide[k].meeting.referral.n,cap:wide[k].meeting.cap}),step:CW_WIDE_STEP,wide:{week,now:nowWeek}});
 return easyLead(`${week}주차 현장 미팅 담당자별 실적`,`${cwLabel(r.meetStart,r.meetEnd)} 금~목(보고 주차)에 실제로 한 미팅을 미팅 원장의 담당자별로 나눴습니다.`,`보고 주차 기준 · ${cwLabel(r.meetStart,r.meetEnd)}`)
 +`<div class="v10-kpis">${v10Card('담당자 수',i(m.owners.length)+' 명',`${week}주차 참여 인원`,V10.colors[0],'owner')}${v10Card('미팅 건수',i(m.n)+' 건','실제 한 미팅',V10.colors[3],'owner')}${v10Card('미팅 용량',capS(m.cap),'담당자 합계',V10.colors[4],'owner')}${v10Card('최다 담당자',top?top.name:'—',top?`${i(top.n)}건 · ${capS(top.cap)}`:'이 주 미팅 없음',V10.colors[5],'owner')}</div>`
 +v10Panel(`${week}주차 담당자별 미팅`,'현장 미팅 담당자 · 마케팅 / 소개',m.owners.length?v10Table(['담당자','미팅','마케팅','소개','미팅 용량','건당 평균'],m.owners.map(o=>[esc(o.name),`<b>${i(o.n)}건</b>`,i(o.mk),i(o.ref),esc(capS(o.cap)),o.n?d1(o.cap/o.n)+' kW':'—'])):v10Empty('이 주에 기록된 미팅이 없습니다.'))
 +chart
 +v10Panel('담당자별 주간 미팅 수치',`최근 ${axis.length}주 · 칸마다 전체 건수와 그 아래 마케팅(파랑) / 소개(분홍) 건수`,v10Table(['담당자',...axis.map(a=>a.label),'합계'],trend)).replace('<section class="v10-panel">','<section class="v10-panel easy-people-months">');
}

/* 주차가 많이 보이는 가로로 긴 그래프(2026-12-09 사용자 요청): 1주차부터 최근 주까지 한 줄에 그리고, 좌우 화살표로 부드럽게 넘긴다.
   세로 눈금은 왼쪽에 고정되고 그림만 옆으로 움직인다. 처음에는 고른 주가 보이는 자리에서 시작한다. 주차 칸을 누르면 그 주로 바뀐다. */
const CW_WIDE_STEP=68,CW_WIDE_AXIS=58;
function cwWideLine(title,sub,weeks,series,opts={}){
 /* 칸(band) 나누기: 눈금이 크게 다른 숫자를 한 눈금에 겹치지 않게 위아래 칸으로 나눈다.
    · opts.split = 선마다 칸 하나(발전사업 문의 수백 건 · 미팅 수십 건)
    · opts.bands = [[선 번호…],[…]] 처럼 칸을 직접 묶는다. opts.bandNames · opts.bandHeights 로 칸 이름 · 높이. 칸을 나누지 않을 때 opts.height 로 그림 높이를 키울 수 있다.
    숫자 자리: 칸에 선이 하나면 점 위, 둘 · 셋이면 위 / 옆 / 아래. 넷 이상이거나 opts.spread 면 주마다 겹치지 않는 자리(위 → 아래 → 오른쪽 → 왼쪽)를 찾아 적는다
    (넷 이상일 때 0건은 적지 않고, 같은 주에 같은 숫자가 여럿이면 한 번만 적는다 — 2026-12-10). */
 /* 칸은 주차가 기본이지만 월 · 분기 · 해도 된다(2026-12-10 담당자별 흐름을 네 단위 모두 같은 그래프로): 칸마다 key(누르면 넘길 값 · 기본 week) · label(가로축 글 · 기본 'N주')
    · title(말풍선 · 고른 칸 줄의 제목 · 기본 'N주차') · dead(누를 수 없는 칸 — opts.deadAttr 를 주면 그 속성으로 누를 수 있다: 계약 흐름의 2022~2024년). opts.attr = 누를 때 쓰는 속성(data-cw-week | data-cw-month | data-cw-quarter | data-cw-year),
    opts.selected = 고른 칸 key 목록(기본 [opts.week]), opts.now / opts.nowLabel = 지금 칸과 그 글('이번 주'), opts.step = 칸 너비, opts.stripLast = 고른 칸이 하나가 아닐 때 자료가 있는 마지막 칸을 위 줄에 적는다. */
 const N=weeks.length,STEP=opts.step||CW_WIDE_STEP,PW=Math.max(N,opts.step?1:4)*STEP,X=k=>STEP*(k+.5),unit=opts.unit||'건';
 const keyOf=w=>w.key!==undefined?w.key:w.week,labelOf=w=>w.label!==undefined?w.label:`${w.week}주`,titleOf=w=>w.title!==undefined?w.title:`${w.week}주차`,attr=opts.attr||'data-cw-week',nowLabel=opts.nowLabel||'이번 주';
 const picks=Array.isArray(opts.selected)?opts.selected:(opts.week!==undefined&&opts.week!==null?[opts.week]:[]),isSel=w=>picks.includes(keyOf(w)),isNow=w=>opts.now!==undefined&&opts.now!==null&&opts.now!==0&&keyOf(w)===opts.now;
 const bands=opts.bands||(opts.split&&series.length>1?series.map((_,j)=>[j]):[series.map((_,j)=>j)]),split=bands.length>1,bandOf=series.map((_,j)=>Math.max(0,bands.findIndex(list=>list.includes(j))));
 /* 칸에 mark 글이 있으면(예: '12월 시작') 그 칸 왼쪽에 점선을 긋고 맨 위에 글을 적는다. 글 자리를 위해 위 여백을 조금 키운다. */
 const marked=weeks.some(w=>w.mark),T=(split?42:34)+(marked?16:0),B=62,GAP=split?48:0,heights=bands.map((_,b)=>(opts.bandHeights&&opts.bandHeights[b])||(split?112:opts.height||196)),grid=split?[0,.5,1]:[0,.25,.5,.75,1];
 const num=v=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1}),fine=v=>{const p=Math.pow(10,Math.floor(Math.log10(v))),m=v/p;return [1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(x=>x>=m-1e-9)*p;};
 let edge=T;
 const scales=bands.map((list,b)=>{const top=edge,h=heights[b],max=(split?fine:cwNice)(Math.max(1,...list.flatMap(j=>series[j].values).filter(cwKnown))*1.15);edge+=h+GAP;return {top,h,max,Y:v=>top+h*(1-v/max)};});
 const H=edge-GAP+B,base=H-B;
 const axis=`<svg class="cw-wide-axis" width="${CW_WIDE_AXIS}" height="${H}" viewBox="0 0 ${CW_WIDE_AXIS} ${H}" aria-hidden="true">${scales.map(sc=>grid.map(f=>`<text x="${CW_WIDE_AXIS-6}" y="${(sc.Y(sc.max*f)+4.5).toFixed(1)}" text-anchor="end">${esc(num(sc.max*f))}${esc(unit)}</text>`).join('')).join('')}</svg>`;
 let g=scales.map(sc=>grid.map(f=>`<line class="${f?'gl':'ax'}" x1="0" y1="${sc.Y(sc.max*f).toFixed(1)}" x2="${PW}" y2="${sc.Y(sc.max*f).toFixed(1)}"/>`).join('')).join(''),focus=N-1;
 weeks.forEach((w,k)=>{if(isSel(w)){focus=k;g+=`<rect class="cw-year-sel" x="${STEP*k}" y="${T-16}" width="${STEP}" height="${base-T+16}" rx="4"/>`;}});
 weeks.forEach((w,k)=>{if(w.mark)g+=`<line class="cw-day-month" x1="${STEP*k}" y1="${T-32}" x2="${STEP*k}" y2="${base}"/><text class="cw-day-mlabel cw-wide-mark" x="${STEP*k+5}" y="${T-21}">${esc(w.mark)}</text>`;});
 const spread=bands.map(list=>list.length>3||(!!opts.spread&&list.length>1)),pend=bands.map((_,b)=>spread[b]?weeks.map(()=>[]):null);
 series.forEach((s,j)=>{
  const b=bandOf[j],list=bands[b],at=list.indexOf(j),sc=scales[b],Y=sc.Y;
  let d='',pen=false;
  s.values.forEach((v,k)=>{if(!cwKnown(v)){pen=false;return;}d+=`${pen?'L':'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`;pen=true;});
  if(d)g+=`<path class="cw-year-line" d="${d}" stroke="${s.color}"/>`;
  const place=list.length===1||at===0?'top':at===list.length-1?'bottom':'side';
  s.values.forEach((v,k)=>{if(!cwKnown(v))return;const x=X(k),y=Y(v),text=`${esc(num(v))}${esc(unit)}`;
   g+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`;
   /* opts.thin = 선이 여럿이고 칸이 많을 때 숫자를 줄인다: 합계 선(opts.rankFirst)과 고른 칸 · 지금 칸에만 적고, 나머지는 말풍선으로 본다.
      (2026-12-11: 월 단위 계약 흐름은 선 5~6개 × 60개월이라 점마다 숫자를 적으면 겹쳐서 읽기 어렵다) */
   if(opts.thin&&series.length>2&&s.name!==opts.rankFirst&&!isSel(weeks[k])&&!isNow(weeks[k]))return;
   if(pend[b]){if(v||list.length<=3)pend[b][k].push({y,v,color:s.color,text:`${num(v)}${unit}`});return;}
   g+=(place==='top'?`<text class="cw-wide-val" x="${x.toFixed(1)}" y="${(y-9).toFixed(1)}" text-anchor="middle" style="fill:${s.color}">${text}</text>`
     :place==='bottom'?`<text class="cw-wide-val" x="${x.toFixed(1)}" y="${(y+18).toFixed(1)}" text-anchor="middle" style="fill:${s.color}">${text}</text>`
     :`<text class="cw-wide-val" x="${(x+7).toFixed(1)}" y="${(y+4.5).toFixed(1)}" text-anchor="start" style="fill:${s.color}">${text}</text>`);});
 });
 {const wid=t=>[...t].reduce((a,ch)=>a+(/[0-9]/.test(ch)?8.2:/[.,]/.test(ch)?4:13.5),0);
  pend.forEach((cols,b)=>{if(!cols)return;const sc=scales[b],lo=sc.top-20,hi=sc.top+sc.h+16;
   cols.forEach((list,k)=>{const used=[],seen=new Set(),x=X(k);
    list.sort((a,c)=>a.y-c.y).forEach(p=>{if(seen.has(p.v))return;seen.add(p.v);const w=wid(p.text);
     const box=([lx,ly,a])=>{const x0=a==='middle'?lx-w/2:a==='end'?lx-w:lx;return {x0,x1:x0+w,y:ly};};
     const pick=[[x,p.y-9,'middle'],[x,p.y+18,'middle'],[x+8,p.y+4.5,'start'],[x-8,p.y+4.5,'end']].find(c=>{const q=box(c);return q.y>lo&&q.y<hi&&!used.some(u=>Math.abs(u.y-q.y)<14&&q.x0<u.x1+2&&u.x0<q.x1+2);});
     if(!pick)return;used.push(box(pick));
     g+=`<text class="cw-wide-val" x="${pick[0].toFixed(1)}" y="${pick[1].toFixed(1)}" text-anchor="${pick[2]}" style="fill:${p.color}">${esc(p.text)}</text>`;});});});}
 /* 2026-12-10 사용자 요청(일자별과 같게): ① 주차 칸에 마우스를 올리면 그 주 숫자 말풍선(CW.wideTips) ② 고른 주의 숫자를 그래프 바로 위 한 줄로 적는다
    ③ 주차 칸을 눌러 고르면 화면이 맨 위로 튀지 않는다(아래 data-cw-week 누르기 처리). opts.detail(k) = [이름, 글] 한 줄을 덧붙인다(예: 미팅 용량). */
 const wideId=CW.wideSeq=(CW.wideSeq||0)+1,cellText=(sv,k)=>cwKnown(sv.values[k])?`${num(sv.values[k])}${unit}`:'—',more=k=>opts.detail?opts.detail(k):null;
 /* opts.rank = 말풍선 · 고른 칸 줄에서 그 칸의 값이 큰 차례로 적는다(값이 없는 선은 맨 뒤). opts.rankFirst = 그래도 맨 앞에 둘 선 이름(합계).
    (2026-12-11 사용자: 계약 흐름 그래프 "마우스 올릴 때 용량 많은 순서대로 보여지게") */
 const rankOf=(sv,k)=>cwKnown(sv.values[k])?Number(sv.values[k]):-Infinity,ranked=k=>opts.rank?series.map((sv,n)=>({sv,n})).sort((a,b)=>(b.sv.name===opts.rankFirst)-(a.sv.name===opts.rankFirst)||rankOf(b.sv,k)-rankOf(a.sv,k)||a.n-b.n).map(x=>x.sv):series;
 (CW.wideTips=CW.wideTips||{})[wideId]=weeks.map((w,k)=>{const x=more(k);return `<b>${esc(titleOf(w))}${w.period?` · ${esc(w.period)}`:''}${isNow(w)?` · ${esc(nowLabel)}`:''}</b>`
  +ranked(k).map(sv=>`<div class="row"><span class="nm"><i style="background:${sv.color}"></i>${esc(sv.name)}</span><span class="nv">${esc(cellText(sv,k))}</span></div>`).join('')
  +(x?`<div class="row note"><span class="nm">${esc(x[0])}</span><span class="nv">${esc(x[1])}</span></div>`:'');});
 const chosen=weeks.map((w,k)=>isSel(w)?k:-1).filter(k=>k>=0),lastKnown=weeks.map((_,k)=>k).filter(k=>series.some(sv=>cwKnown(sv.values[k]))).pop();
 const pickK=chosen.length===1?chosen[0]:(opts.stripLast&&lastKnown!==undefined?lastKnown:-1),pickMore=pickK>=0?more(pickK):null;
 const strip=pickK>=0?`<div class="cw-day-pick cw-wide-pick" role="status"><b>${esc(titleOf(weeks[pickK]))}${weeks[pickK].period?` · ${esc(weeks[pickK].period)}`:''}${isNow(weeks[pickK])?` · ${esc(nowLabel)}`:''}</b>`
  +ranked(pickK).map(sv=>`<span><i class="easy-key" style="background:${sv.color}"></i>${esc(sv.name)} <strong>${cwKnown(sv.values[pickK])?esc(num(sv.values[pickK])):'—'}</strong>${cwKnown(sv.values[pickK])?esc(unit):''}</span>`).join('')
  +(pickMore?`<span class="chg">${esc(pickMore[0])} ${esc(pickMore[1])}</span>`:'')+`</div>`:'';
 weeks.forEach((w,k)=>{g+=`<text class="cw-wide-x${isSel(w)?' on':''}" x="${X(k).toFixed(1)}" y="${base+38}" text-anchor="middle">${esc(labelOf(w))}</text>`+(isNow(w)?`<text class="cw-wide-x${isSel(w)?' on':''}" x="${X(k).toFixed(1)}" y="${base+55}" text-anchor="middle">${esc(nowLabel)}</text>`:'')
  +`<rect class="cw-wide-hit${w.dead&&!opts.deadAttr?' dead':''}" ${w.dead?(opts.deadAttr||'data-cw-dead'):attr}="${esc(keyOf(w))}" data-cw-wide-id="${wideId}" data-k="${k}" x="${STEP*k}" y="${T-16}" width="${STEP}" height="${H-T+16}"/>`;});
 /* 칸 이름(나눈 그래프): 옆으로 넘겨도 왼쪽에 붙어 있는 글자 */
 const names=split?`<div class="cw-wide-names" style="left:${CW_WIDE_AXIS}px">${bands.map((list,b)=>{const one=list.length===1?series[list[0]]:null,name=(opts.bandNames&&opts.bandNames[b])||(one?one.name:'');return name?`<b style="top:${scales[b].top-36}px;color:${one?one.color:'var(--ink)'}">${esc(name)} <small>(${esc(unit)})</small></b>`:'';}).join('')}</div>`:'';
 const legend=series.map(s=>`<span><i class="ln" style="background:${s.color}"></i>${esc(s.name)}</span>`).join('');
 return v10Panel(title,sub,(opts.head||'')+strip+`<div class="cw-wide"><button type="button" class="cw-wide-arrow prev" data-cw-wide-step="-1" aria-label="앞 주차 보기" title="앞 주차">◀</button><div class="cw-wide-scroll" data-cw-wide-focus="${focus}"${opts.step?` data-cw-wide-step-px="${STEP}"`:''}>${axis}${names}<svg class="cw-wide-plot" width="${PW}" height="${H}" viewBox="0 0 ${PW} ${H}" role="img" aria-label="${esc(title)} · ${N}칸 · 좌우 화살표로 넘겨 봅니다">${g}</svg></div><button type="button" class="cw-wide-arrow next" data-cw-wide-step="1" aria-label="최근 주차 보기" title="최근 주차">▶</button><div class="tip cw-day-tip cw-wide-tip" role="status"></div></div><div class="cw-legend cw-wide-legend">${legend}<span class="cw-wide-hint">${esc(opts.hint||'◀ ▶ 로 앞뒤 주차를 넘겨 봅니다 · 주차에 마우스를 올리면 그 주 숫자가 보이고, 누르면 그 주로 바뀝니다')}</span></div>`).replace('<section class="v10-panel">','<section class="v10-panel cw-wide-panel">');
}
function cwWideSync(scroll){
 const box=scroll.closest('.cw-wide');if(!box)return;
 const max=scroll.scrollWidth-scroll.clientWidth,prev=box.querySelector('.cw-wide-arrow.prev'),next=box.querySelector('.cw-wide-arrow.next');
 if(prev)prev.disabled=scroll.scrollLeft<=2;if(next)next.disabled=scroll.scrollLeft>=max-2;
}
/* 한 그래프를 옆으로 넘기면(스크롤 바 · 화살표 · 손가락) 같은 화면의 다른 가로 그래프도 같은 주차 자리로 같이 움직인다(2026-12-09 사용자 요청).
   내가 맞춰 준 움직임이 다시 돌아오는 것(메아리)은 무시해서 서로 끌어당기지 않게 한다. */
function cwWideOnScroll(el){
 cwWideSync(el);
 const echo=el._cwEcho;el._cwEcho=undefined;
 if(echo!==undefined&&Math.abs(el.scrollLeft-echo)<=1)return;
 const left=el.scrollLeft;
 document.querySelectorAll('.cw-wide-scroll').forEach(other=>{
  if(other===el)return;
  const target=Math.max(0,Math.min(left,other.scrollWidth-other.clientWidth));
  if(Math.abs(other.scrollLeft-target)<=1)return;
  other._cwEcho=target;other.scrollLeft=target;
 });
}
/* 화면을 그린 뒤 한 번: 고른 주가 오른쪽에서 두 칸 안쪽에 보이게 자리를 잡고(이때는 미끄러지지 않게), 화살표 켜짐/꺼짐을 맞춘다. */
function cwWideInit(){
 document.querySelectorAll('.cw-wide-scroll').forEach(scroll=>{
  if(scroll.dataset.cwWideReady)return;scroll.dataset.cwWideReady='1';
  const focus=Number(scroll.dataset.cwWideFocus)||0,axisW=Number(scroll.dataset.cwWideAxis)||CW_WIDE_AXIS,stepW=Number(scroll.dataset.cwWideStepPx)||CW_WIDE_STEP;
  scroll.style.scrollBehavior='auto';
  scroll.scrollLeft=Math.max(0,axisW+stepW*(focus+3)-scroll.clientWidth);
  scroll.style.scrollBehavior='';
  scroll.addEventListener('scroll',()=>cwWideOnScroll(scroll),{passive:true});
  cwWideSync(scroll);
 });
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-cw-wide-step]');if(!b||b.disabled)return;const scroll=b.closest('.cw-wide')?.querySelector('.cw-wide-scroll');if(!scroll)return;scroll.scrollBy({left:Number(b.dataset.cwWideStep)*Math.max(CW_WIDE_STEP*4,scroll.clientWidth*.7),behavior:'smooth'});});
{const cwRenderBase=render;render=function(...args){CW.wideTips={};const out=cwRenderBase.apply(this,args);try{cwWideInit();}catch(error){}return out;};}
/* 가로로 긴 주차 그래프: 주차 칸에 마우스를 올리면 그 주 숫자 말풍선(2026-12-10). 자료는 cwWideLine 이 CW.wideTips[그래프 번호][칸 번호]에 넣어 둔다. */
function cwWideTip(hit,show){
 const box=hit.closest('.cw-wide'),tip=box?.querySelector('.cw-wide-tip');if(!tip)return;
 if(!show){tip.classList.remove('on');return;}
 const html=((CW.wideTips||{})[hit.getAttribute('data-cw-wide-id')]||[])[Number(hit.getAttribute('data-k'))];if(!html)return;
 tip.innerHTML=html;tip.classList.add('on');
 const br=box.getBoundingClientRect(),hr=hit.getBoundingClientRect(),center=hr.left-br.left+hr.width/2,width=tip.offsetWidth,height=tip.offsetHeight;
 const left=center<br.width/2?center+hr.width/2+10:center-hr.width/2-width-10;
 tip.style.left=Math.max(4,Math.min(left,br.width-width-4))+'px';tip.style.top=Math.max(4,Math.min(hr.top-br.top+6,br.height-height-4))+'px';
}
/* 화면을 다시 그리되 보던 자리(세로 스크롤 · 가로 그래프 스크롤)를 그대로 둔다 — 그래프 안에서 고르는 조작(담당자 칩 등)에 쓴다. */
function cwKeepScroll(run){
 const y=window.scrollY,old=document.querySelector('.cw-wide-scroll'),left=old?old.scrollLeft:null;run();
 if(left!==null)document.querySelectorAll('.cw-wide-scroll').forEach(sc=>{sc.style.scrollBehavior='auto';sc._cwEcho=left;sc.scrollLeft=left;sc.style.scrollBehavior='';try{cwWideSync(sc);}catch(error){}});
 try{window.scrollTo({top:y,behavior:'instant'});}catch(error){window.scrollTo(0,y);}
}
function cwRenderKeep(){cwKeepScroll(render);}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-cw-own]');if(!b)return;const name=b.getAttribute('data-cw-own'),list=(CW.ownPick||[]).slice();
 CW.ownPick=name==='*'?[]:list.includes(name)?list.filter(n=>n!==name):[...list,name];cwRenderKeep();});
document.addEventListener('mouseover',e=>{const hit=e.target.closest?.('.cw-wide-hit[data-cw-wide-id]');if(hit)cwWideTip(hit,true);});
document.addEventListener('mouseout',e=>{const hit=e.target.closest?.('.cw-wide-hit[data-cw-wide-id]');if(hit&&!e.relatedTarget?.closest?.('.cw-wide-hit[data-cw-wide-id]'))cwWideTip(hit,false);});

/* 위아래로 나눈 그래프: 눈금이 크게 다른 숫자(문의 수백 건 · 미팅 수십 건)를 한 눈금에 겹치지 않고 칸을 나눠 그린다. 칸마다 선 하나 + 점마다 숫자, 가로축은 같이 쓴다.
   문의 · 미팅 전환 화면의 「발전사업 문의 · 전체 미팅」(2026-12-09 사용자 요청). bands = [{name,color,values,unit?}], opts.partial = 진행 중인 칸(빈 점). */
function cwBandChart(title,sub,axis,bands,opts={}){
 const N=axis.length,W=780,PL=58,PR=16,BH=118,GAP=46,T=32,cw=(W-PL-PR)/Math.max(1,N),X=k=>PL+cw*(k+.5),num=v=>Number(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
 if(!N||!bands.some(b=>b.values.some(cwKnown)))return v10Panel(title,sub,v10Empty('이 기간에 표시할 숫자가 없습니다.'));
 const base=T+bands.length*BH+(bands.length-1)*GAP,H=base+34;
 /* 눈금 맨 위 값: 선이 칸을 넉넉히 쓰도록 cwNice(1·2·5)보다 촘촘하게 고른다. */
 const nice=v=>{const p=Math.pow(10,Math.floor(Math.log10(v))),m=v/p;return [1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(x=>x>=m-1e-9)*p;};
 let g='';
 bands.forEach((b,j)=>{
  const top=T+j*(BH+GAP),max=nice(Math.max(1,...b.values.filter(cwKnown))*1.18),Y=v=>top+BH*(1-v/max);
  g+=`<text class="cw-year-title" x="${PL}" y="${top-13}">${esc(b.name)} <tspan class="cw-year-unit">(${esc(b.unit||'건')})</tspan></text>`;
  [0,.5,1].forEach(f=>{g+=`<line class="${f?'gl':'ax'}" x1="${PL}" y1="${Y(max*f).toFixed(1)}" x2="${W-PR}" y2="${Y(max*f).toFixed(1)}"/><text x="${PL-8}" y="${(Y(max*f)+4.5).toFixed(1)}" text-anchor="end">${num(max*f)}</text>`;});
  let d='',pen=false;b.values.forEach((v,k)=>{if(!cwKnown(v)){pen=false;return;}d+=`${pen?'L':'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`;pen=true;});
  if(d)g+=`<path class="cw-year-line" d="${d}" stroke="${b.color}"/>`;
  b.values.forEach((v,k)=>{if(!cwKnown(v))return;const hollow=k===opts.partial;g+=`<circle cx="${X(k).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="4" fill="${hollow?'var(--surface)':b.color}" stroke="${hollow?b.color:'var(--surface)'}" stroke-width="2"/><text class="cw-year-val" x="${X(k).toFixed(1)}" y="${(Y(v)-10).toFixed(1)}" text-anchor="middle">${num(v)}</text>`;});
 });
 axis.forEach((a,k)=>{g+=`<text class="cw-year-x" x="${X(k).toFixed(1)}" y="${base+22}" text-anchor="middle">${esc(a.label)}</text>`;});
 const legend=`<div class="cw-legend">${bands.map(b=>`<span><i class="ln" style="background:${b.color}"></i>${esc(b.name)}</span>`).join('')}${Number.isInteger(opts.partial)&&opts.partial>=0?'<span class="cw-band-note">빈 점 = 진행 중</span>':''}</div>`;
 return v10Panel(title,sub,`<div class="cw-band"><svg class="cw-year-svg cw-band-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${g}</svg>${legend}</div>`);
}
/* ===== 일자별 문의 (2026-12-09 사용자 요청: 날마다 문의가 얼마나 왔는지 — 그래프와 표, 주차 그래프처럼 좌우로 넘겨 보기) =====
   · 전체 문의(그랜드썬 · SP · 유지에스) = 「상담문의」 파일 월 탭의 일별 표(서버 collectDailyInquiryV10 — 숫자 칸만 읽는다). 화면을 열 때 따로 받아 온다.
   · 발전사업 문의 = 연도 탭 문의 원장의 접수일(상담번호의 월-일).
   · 그래프와 표가 한 칸 안에서 같이 옆으로 움직인다(날짜 한 칸 = CW_DAY_STEP). 처음엔 가장 최근 날짜가 보이는 자리. */
const CW_DAY=['inquiry','meetCoh'],CW_DAY_STEP=50,CW_DAY_AXIS=132;
function cwDailyLoad(){
 if(V10.payload?.dailyInquiry||CW.dailyLoading||CW.dailyError||typeof google==='undefined'||!google.script?.run)return;
 CW.dailyLoading=true;
 const again=()=>{if(cwUnit()==='day'||['weekly','goal'].includes(state.sect))cwRenderKeep();};
 dashApi('collectDailyInquiryV10',[]).then(d=>{CW.dailyLoading=false;if(V10.payload)V10.payload.dailyInquiry=d;again();},e=>{CW.dailyLoading=false;CW.dailyError=String(e&&e.message||e);again();});
}
function cwDailyData(year,payload=V10.payload,today=v10Today()){
 const pad=n=>String(n).padStart(2,'0'),total=new Map(),power=new Map();
 (payload?.dailyInquiry?.sheets||[]).forEach(sh=>{if(Number(sh.year)!==year)return;(sh.days||[]).forEach(([d,t,gs,sp,ug])=>{if(t===null||t===undefined)return;total.set(`${year}-${pad(sh.month)}-${pad(d)}`,{total:Number(t),gs:Number(gs)||0,sp:Number(sp)||0,ugs:Number(ug)||0});});});
 const ledger=cwLedger(payload,year);
 (ledger||[]).forEach(r=>{const d=r.inquiryDate;if(!d||d.slice(0,4)!==String(year))return;const p=power.get(d)||{n:0,mk:0,ref:0};p.n++;if(v10Source(r.src)==='소개')p.ref++;else p.mk++;power.set(d,p);});
 const dates=[...new Set([...total.keys(),...power.keys()])].filter(d=>d<=today).sort();
 return dates.map(d=>{const t=total.get(d),p=power.get(d);return {date:d,total:t?t.total:null,gs:t?t.gs:null,sp:t?t.sp:null,ugs:t?t.ugs:null,power:ledger?(p?p.n:0):null,mk:ledger?(p?p.mk:0):null,ref:ledger?(p?p.ref:0):null};});
}
const CW_WEEKDAY=['일','월','화','수','목','금','토'];
const cwDayLabel=iso=>`${Number(iso.slice(5,7))}/${Number(iso.slice(8))} (${CW_WEEKDAY[new Date(iso+'T00:00:00Z').getUTCDay()]})`;
/* 날짜 고르기(2026-12-10 사용자 요청: 주차별의 「이전 주 · 이번 주 · 다음 주」처럼 일자별에도 「전날 · 오늘 · 다음날」을 두고, 위 숫자 칸을 고른 날 기준으로).
   · 고를 수 있는 날 = 그래프 · 표에 나오는 날(문의가 적힌 날). 전날 · 다음날은 그 목록에서 한 칸씩 움직인다(문의가 없는 주말은 건너뛴다).
   · 고른 날은 화면이 열려 있는 동안만 기억한다(주차와 같음). 고르지 않았으면 오늘, 오늘이 목록에 없으면 가장 최근 날. */
CW.days={};
function cwDayIndex(year,days){
 const at=d=>days.findIndex(x=>x.date===d);
 let k=CW.days[year]?at(CW.days[year]):-1;if(k<0)k=at(v10Today());
 return k<0?days.length-1:k;
}
function cwDayToolbarHTML(year){
 const days=cwDailyData(year),today=v10Today();
 if(!days.length)return `<strong class="cw-current">${year}년 일자별 <small>날마다 들어온 문의</small></strong>`;
 const k=cwDayIndex(year,days),sel=days[k].date,months=[...new Set(days.map(d=>d.date.slice(5,7)))];
 const options=months.map(m=>`<optgroup label="${Number(m)}월">${days.filter(d=>d.date.slice(5,7)===m).map(d=>`<option value="${d.date}" ${d.date===sel?'selected':''}>${cwDayLabel(d.date)}${d.date===today?' · 오늘':''}</option>`).join('')}</optgroup>`).join('');
 return `<label class="cw-pick">날짜<select id="consultingDay" aria-label="날짜">${options}</select></label><div class="cw-nav" role="group" aria-label="날짜 이동"><button class="btn cw-step" type="button" data-cw-day-step="-1" ${k===0?'disabled':''}>◀ 전날</button><button class="btn cw-now${sel===today?' on':''}" type="button" data-cw-day-now ${sel===today?'aria-current="true"':''}>오늘</button><button class="btn cw-step" type="button" data-cw-day-step="1" ${k===days.length-1?'disabled':''}>다음날 ▶</button></div><strong class="cw-current">${year}년 ${Number(sel.slice(5,7))}월 ${Number(sel.slice(8))}일 (${CW_WEEKDAY[new Date(sel+'T00:00:00Z').getUTCDay()]}) <small>${sel===today?'오늘 · ':''}이 날 들어온 문의</small></strong>`;
}
document.addEventListener('change',e=>{if(e.target.id==='consultingDay'){CW.days[Number(DB.year)]=e.target.value;render();}});
/* 2026-12-10 사용자 요청: 그래프 · 표에서 마우스로 날짜를 골라도 그 날 숫자가 바로 보이게.
   ① 날짜 칸(그래프 세로 칸 · 표의 날짜 칸 · 표의 숫자 칸)에 마우스를 올리면 그 날 숫자 말풍선이 뜨고 그 날 칸이 표시된다.
   ② 누르면 그 날로 바뀌되 화면이 맨 위로 튀지 않고(render 가 맨 위로 올리므로 세로 · 가로 스크롤 자리를 되돌린다), 그래프 바로 위 「고른 날」 줄에 그 날 숫자가 적힌다. */
function cwDayOf(el){
 const hit=el?.closest?.('.cw-day-wide [data-cw-day]');if(hit)return {el:hit,date:hit.getAttribute('data-cw-day')};
 const td=el?.closest?.('.cw-day-table tbody td');if(!td)return null;
 const th=td.closest('table').tHead?.rows[0]?.cells[td.cellIndex],date=th?.getAttribute('data-cw-day');
 return date?{el:td,date}:null;
}
function cwDayPick(year,date){
 const y=window.scrollY,old=document.querySelector('.cw-day-scroll'),left=old?old.scrollLeft:null;
 CW.days[year]=date;render();
 const now=document.querySelector('.cw-day-scroll');
 if(now&&left!==null){now.style.scrollBehavior='auto';now.scrollLeft=left;now.style.scrollBehavior='';try{cwWideSync(now);}catch(error){}}
 try{window.scrollTo({top:y,behavior:'instant'});}catch(error){window.scrollTo(0,y);}
}
function cwDayTip(at,show){
 const box=at.el.closest('.cw-day-wide');if(!box)return;
 const tip=box.querySelector('.cw-day-tip'),cross=box.querySelector('.cw-day-cross');if(!tip)return;
 box.querySelectorAll('.cw-day-table .hov').forEach(x=>x.classList.remove('hov'));
 if(!show){tip.classList.remove('on');if(cross)cross.setAttribute('opacity','0');return;}
 const html=(CW.dayTip||{})[at.date];if(!html)return;
 tip.innerHTML=html;tip.classList.add('on');
 const hit=box.querySelector(`.cw-wide-hit[data-cw-day="${at.date}"]`),th=box.querySelector(`.cw-day-table thead th[data-cw-day="${at.date}"]`);
 if(cross&&hit){cross.setAttribute('x',hit.getAttribute('x'));cross.setAttribute('opacity','1');}
 if(th)[...th.closest('table').rows].forEach(tr=>tr.cells[th.cellIndex]?.classList.add('hov'));
 const br=box.getBoundingClientRect(),hr=at.el.getBoundingClientRect(),center=hr.left-br.left+hr.width/2,width=tip.offsetWidth,height=tip.offsetHeight;
 const left=center<br.width/2?center+hr.width/2+10:center-hr.width/2-width-10;
 const top=at.el.tagName.toLowerCase()==='rect'?hr.top-br.top+6:hr.top-br.top+hr.height/2-height/2;
 tip.style.left=Math.max(4,Math.min(left,br.width-width-4))+'px';tip.style.top=Math.max(4,Math.min(top,br.height-height-4))+'px';
}
document.addEventListener('mouseover',e=>{const at=cwDayOf(e.target);if(at)cwDayTip(at,true);});
document.addEventListener('mouseout',e=>{const at=cwDayOf(e.target);if(at&&!cwDayOf(e.relatedTarget))cwDayTip(at,false);});
document.addEventListener('click',e=>{
 const cell=e.target.closest?.('.cw-day-table tbody td')?cwDayOf(e.target):null;if(cell){cwDayPick(Number(DB.year),cell.date);return;}
 const b=e.target.closest?.('[data-cw-day],[data-cw-day-step],[data-cw-day-now]');if(!b||b.disabled)return;
 const nowYear=Number(v10Today().slice(0,4));let year=Number(DB.year);
 if(b.hasAttribute('data-cw-day-now')){if(year!==nowYear&&v10Years().includes(nowYear)){cwGoYear(nowYear);year=nowYear;}delete CW.days[year];render();return;}
 if(b.hasAttribute('data-cw-day')){cwDayPick(year,b.getAttribute('data-cw-day'));return;}
 const days=cwDailyData(year);if(!days.length)return;
 CW.days[year]=days[Math.max(0,Math.min(days.length-1,cwDayIndex(year,days)+Number(b.getAttribute('data-cw-day-step'))))].date;render();
});
/* pick = 고른 날의 자리(파란 칸). 주지 않으면 가장 최근 날. */
function cwDayBoard(days,pick=days.length-1){
 const N=days.length,STEP=CW_DAY_STEP,AX=CW_DAY_AXIS,PW=N*STEP,T=34,PH=176,B=50,H=T+PH+B,base=T+PH,X=k=>STEP*(k+.5),c=V10.colors,today=v10Today(),picked=days[pick]?.date;
 const series=[{name:'전체 문의',color:c[0],key:'total'},{name:'발전사업 문의',color:c[1],key:'power'}];
 const max=cwNice(Math.max(1,...days.flatMap(d=>[d.total,d.power]).filter(cwKnown))*1.15),Y=v=>T+PH*(1-v/max),num=v=>Number(v).toLocaleString('ko-KR'),grid=[0,.25,.5,.75,1];
 const dow=d=>new Date(d+'T00:00:00Z').getUTCDay(),first=k=>k===0||days[k].date.slice(5,7)!==days[k-1].date.slice(5,7);
 /* 월요일 열 구분(2026-12-10 사용자 요청): 그래프에는 연한 초록 세로 띠, 표에는 같은 열 바탕색 — 한 주의 시작이 한눈에 보이게. 고른 날 칸(파랑)이 먼저다. */
 const monday=d=>dow(d.date)===1,tag=(d,k)=>[first(k)?'m':'',monday(d)?'monday':'',d.date===picked?'on':''].filter(Boolean).join(' ');
 const axis=`<svg class="cw-wide-axis" width="${AX}" height="${H}" viewBox="0 0 ${AX} ${H}" aria-hidden="true">${grid.map(f=>`<text x="${AX-8}" y="${(Y(max*f)+4.5).toFixed(1)}" text-anchor="end">${num(max*f)}건</text>`).join('')}</svg>`;
 let g=days.map((d,k)=>monday(d)&&d.date!==picked?`<rect class="cw-day-monday" x="${STEP*k}" y="${T-18}" width="${STEP}" height="${H-T+26}" rx="4"/>`:'').join('')
  +`<rect class="cw-day-cross" x="0" y="${T-18}" width="${STEP}" height="${PH+18}" rx="4" opacity="0"/>`
  +grid.map(f=>`<line class="${f?'gl':'ax'}" x1="0" y1="${Y(max*f).toFixed(1)}" x2="${PW}" y2="${Y(max*f).toFixed(1)}"/>`).join('');
 /* 마우스를 올렸을 때 보여 줄 그 날 숫자(말풍선) — cwDayTip 이 꺼내 쓴다. */
 const n0=v=>cwKnown(v)?`${num(v)}건`:'—',gap=(a,b)=>cwKnown(a)&&cwKnown(b)?(a===b?'전날과 같음':`전날보다 ${a>b?'▲':'▼'} ${num(Math.abs(a-b))}건`):'';
 const trow=(color,name,text,cls)=>`<div class="row${cls?' '+cls:''}"><span class="nm">${color?`<i style="background:${color}"></i>`:''}${esc(name)}</span><span class="nv">${esc(text)}</span></div>`;
 CW.dayTip={};
 days.forEach((d,k)=>{const p=k?days[k-1]:null,change=p?gap(d.total,p.total):'';
  CW.dayTip[d.date]=`<b>${cwDayLabel(d.date)}${d.date===today?' · 오늘':''}</b>`+trow(c[0],'전체 문의',n0(d.total))
   +(cwKnown(d.total)?trow('','그랜드썬',n0(d.gs),'sub')+trow('','SP',n0(d.sp),'sub')+trow('','유지에스',n0(d.ugs),'sub'):'')
   +trow(c[1],'발전사업 문의',n0(d.power))+(cwKnown(d.power)?trow('','마케팅',n0(d.mk),'sub')+trow('','소개',n0(d.ref),'sub'):'')
   +(change?trow('','전체 문의',change,'note'):'');});
 days.forEach((d,k)=>{
  if(d.date===picked)g+=`<rect class="cw-year-sel" x="${STEP*k}" y="${T-18}" width="${STEP}" height="${PH+18}" rx="4"/>`;
  if(first(k))g+=`<line class="cw-day-month" x1="${STEP*k}" y1="${T-22}" x2="${STEP*k}" y2="${H}"/><text class="cw-day-mlabel" x="${STEP*k+6}" y="${T-12}">${Number(d.date.slice(5,7))}월</text>`;
 });
 series.forEach((s,j)=>{
  let path='',pen=false;
  days.forEach((d,k)=>{const v=d[s.key];if(!cwKnown(v)){pen=false;return;}path+=`${pen?'L':'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`;pen=true;});
  if(path)g+=`<path class="cw-year-line" d="${path}" stroke="${s.color}"/>`;
  days.forEach((d,k)=>{const v=d[s.key];if(!cwKnown(v))return;const x=X(k),y=Y(v),other=d[series[1-j].key],above=!cwKnown(other)||v>other||(v===other&&j===0);
   g+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/><text class="cw-wide-val" x="${x.toFixed(1)}" y="${(above?y-8:y+17).toFixed(1)}" text-anchor="middle" style="fill:${s.color}">${num(v)}</text>`;});
 });
 days.forEach((d,k)=>{const w=dow(d.date),off=w===0||w===6,on=d.date===picked,now=d.date===today,mon=w===1&&!on;
  g+=`<text class="cw-wide-x${on?' on':''}${mon?' monday':''}" x="${X(k).toFixed(1)}" y="${base+19}" text-anchor="middle">${Number(d.date.slice(5,7))}/${Number(d.date.slice(8))}</text><text class="cw-wide-x cw-day-dow${off?' off':''}${on?' on':''}${mon?' monday':''}${now&&!on?' now':''}" x="${X(k).toFixed(1)}" y="${base+36}" text-anchor="middle">${now?'오늘':CW_WEEKDAY[w]}</text>`;});
 /* 날짜 칸을 누르면 그 날로 바뀐다(주차 그래프의 cw-wide-hit 과 같음). 맨 위에 그려야 눌린다. */
 days.forEach((d,k)=>{g+=`<rect class="cw-wide-hit" data-cw-day="${d.date}" x="${STEP*k}" y="${T-16}" width="${STEP}" height="${H-T+16}"/>`;});
 const cell=(d,k,key)=>`<td class="${tag(d,k)}">${cwKnown(d[key])?num(d[key]):'<span class="easy-dim">—</span>'}</td>`;
 const rows=[['전체 문의','total',c[0]],['그랜드썬','gs',''],['SP','sp',''],['유지에스','ugs',''],['발전사업 문의','power',c[1]],['마케팅','mk',''],['소개','ref','']]
  .map(([name,key,color])=>`<tr class="${color?'main':'sub'}"><th scope="row">${color?`<i class="easy-key" style="background:${color}"></i>`:''}${esc(name)}</th>${days.map((d,k)=>cell(d,k,key)).join('')}</tr>`).join('');
 const head=`<tr><th scope="col">날짜</th>${days.map((d,k)=>`<th scope="col" class="${tag(d,k)}" data-cw-day="${d.date}">${Number(d.date.slice(5,7))}/${Number(d.date.slice(8))}<small>${CW_WEEKDAY[dow(d.date)]}</small></th>`).join('')}</tr>`;
 const table=`<table class="cw-day-table" style="width:${AX+PW}px"><colgroup><col style="width:${AX}px"><col span="${N}" style="width:${STEP}px"></colgroup><thead>${head}</thead><tbody>${rows}</tbody></table>`;
 const legend=series.map(s=>`<span><i class="ln" style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')+(days.some(monday)?'<span><i class="cw-day-monday-key"></i>월요일</span>':'');
 /* 고른 날 숫자 줄: 그래프 바로 위에 두어, 그래프 · 표에서 날짜를 눌렀을 때 화면을 올리지 않아도 그 날 숫자가 보인다. */
 const sel=days[pick],strip=sel?`<div class="cw-day-pick" role="status"><b>${cwDayLabel(sel.date)}${sel.date===today?' · 오늘':''}</b>`
  +`<span><i class="easy-key" style="background:${c[0]}"></i>전체 문의 <strong>${cwKnown(sel.total)?num(sel.total):'—'}</strong>${cwKnown(sel.total)?`건 <small>그랜드썬 ${n0(sel.gs)} · SP ${n0(sel.sp)} · 유지에스 ${n0(sel.ugs)}</small>`:''}</span>`
  +`<span><i class="easy-key" style="background:${c[1]}"></i>발전사업 문의 <strong>${cwKnown(sel.power)?num(sel.power):'—'}</strong>${cwKnown(sel.power)?`건 <small>마케팅 ${n0(sel.mk)} · 소개 ${n0(sel.ref)}</small>`:''}</span>`
  +(pick>0&&gap(sel.total,days[pick-1].total)?`<span class="chg">전체 문의 ${gap(sel.total,days[pick-1].total)}</span>`:'')+`</div>`:'';
 return strip+`<div class="cw-wide cw-day-wide"><button type="button" class="cw-wide-arrow prev" data-cw-wide-step="-1" aria-label="앞 날짜 보기" title="앞 날짜">◀</button><div class="cw-wide-scroll cw-day-scroll" data-cw-wide-focus="${Math.max(0,Math.min(N-1,pick))}" data-cw-wide-axis="${AX}" data-cw-wide-step-px="${STEP}"><div class="cw-day-chart">${axis}<svg class="cw-wide-plot" width="${PW}" height="${H}" viewBox="0 0 ${PW} ${H}" role="img" aria-label="일자별 문의 · ${N}일 · 좌우 화살표로 넘겨 봅니다">${g}</svg></div>${table}</div><button type="button" class="cw-wide-arrow next" data-cw-wide-step="1" aria-label="최근 날짜 보기" title="최근 날짜">▶</button><div class="tip cw-day-tip" role="status"></div></div><div class="cw-legend cw-wide-legend">${legend}<span class="cw-wide-hint">◀ ▶ 로 앞뒤 날짜를 넘겨 봅니다 · 날짜에 마우스를 올리면 그 날 숫자가 보이고, 누르면 그 날로 바뀝니다</span></div>`;
}
function cwDailyInquiry(){
 cwDailyLoad();
 const year=Number(DB.year),today=v10Today(),days=cwDailyData(year),src=V10.payload?.dailyInquiry,c=V10.colors;
 const lead=easyLead('날마다 문의가 얼마나 들어왔나요?',`${year}년 문의를 하루 단위로 봅니다. 전체 문의는 「상담문의」 시트의 일별 표, 발전사업 문의는 문의 원장 접수일 기준입니다.`,'문의 접수일 기준');
 const state1=CW.dailyLoading?'<div class="v10-callout" role="status">「상담문의」 시트에서 일자별 전체 문의를 읽는 중입니다. 잠시 뒤 전체 문의 선이 채워집니다.</div>'
  :(CW.dailyError||src?.errors?.length)?`<div class="v10-callout" role="alert"><b>일자별 전체 문의를 읽지 못했습니다.</b> 「상담문의」 시트 연결 확인 필요: ${esc(CW.dailyError||src.errors.slice(0,2).join(' · '))} — 발전사업 문의만 보여 줍니다.</div>`:'';
 if(!days.length)return lead+state1+v10Panel('일자별 문의','',v10Empty(`${year}년 일자별 문의 자료가 없습니다.`));
 /* 숫자 칸 4개는 위에서 고른 날 기준(2026-12-10): 그 날 전체 문의 · 그 날 발전사업 문의 · 그 날이 든 주(월~일) 합계 · 그 날이 든 달 합계. */
 const sum=(list,key)=>{const v=list.map(d=>d[key]).filter(cwKnown);return v.length?v.reduce((a,b)=>a+b,0):null;},last=days[days.length-1],pick=cwDayIndex(year,days),sel=days[pick],prev=pick>0?days[pick-1]:null;
 const weekStart=cwShift(sel.date,-((new Date(sel.date+'T00:00:00Z').getUTCDay()+6)%7)),weekEnd=cwShift(weekStart,6),thisWeek=today>=weekStart&&today<=weekEnd;
 const week=days.filter(d=>d.date>=weekStart&&d.date<=weekEnd),month=days.filter(d=>d.date.slice(0,7)===sel.date.slice(0,7)),worked=month.filter(d=>cwKnown(d.total)).length,monthLast=month[month.length-1],mm=Number(sel.date.slice(5,7));
 const label=d=>cwDayLabel(d.date),diff=(a,b)=>cwKnown(a)&&cwKnown(b)?(a===b?'전날과 같음':`전날보다 ${a>b?'▲':'▼'} ${i(Math.abs(a-b))}건`):'';
 const word=sel.date===today?'오늘':sel.date===cwShift(today,-1)?'어제':'고른 날';
 const tiles=`<div class="cw-tiles">`
  +cwTile(c[0],`${word} 전체 문의`,label(sel),cwShow(sel.total,''),cwKnown(sel.total)?'건':'',cwKnown(sel.total)?`그랜드썬 ${i(sel.gs)} · SP ${i(sel.sp)} · 유지에스 ${i(sel.ugs)}${prev?` · ${diff(sel.total,prev.total)}`:''}`:'상담문의 시트에 아직 없는 날',`「상담문의」 시트 일별 표`)
  +cwTile(c[1],`${word} 발전사업 문의`,label(sel),cwShow(sel.power,''),cwKnown(sel.power)?'건':'',cwKnown(sel.power)?`마케팅 ${i(sel.mk)} · 소개 ${i(sel.ref)}${prev?` · ${diff(sel.power,prev.power)}`:''}`:'',`문의 원장 접수일`)
  +cwTile(c[4],thisWeek?'이번 주 합계':'그 주 합계',`${cwLabel(weekStart,cwShift(weekStart,4))} · 월~금`,cwShow(sum(week,'total'),''),cwKnown(sum(week,'total'))?'건':'',`발전사업 문의 ${cwShow(sum(week,'power'))}`,thisWeek?'오늘까지 들어온 문의':'그 주(월~일)에 들어온 문의')
  +cwTile(c[3],`${mm}월 합계`,`${mm}월 1일 ~ ${label(monthLast)}`,cwShow(sum(month,'total'),''),cwKnown(sum(month,'total'))?'건':'',`발전사업 문의 ${cwShow(sum(month,'power'))}${worked?` · 하루 평균 ${d1(sum(month,'total')/worked)}건`:''}`,`전체 문의가 적힌 ${i(worked)}일 기준 평균`)
  +`</div>`;
 const from=days[0],note=`${Number(from.date.slice(5,7))}/${Number(from.date.slice(8))} ~ ${Number(last.date.slice(5,7))}/${Number(last.date.slice(8))} · ${i(days.length)}일 · 문의가 적힌 날만 · 위 = 그래프, 아래 = 같은 날짜의 표${src?.at?` · 상담문의 시트 ${new Date(src.at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})} 기준`:''}`;
 return lead+state1+tiles+v10Panel(`${year}년 일자별 문의`,note,cwDayBoard(days,pick)).replace('<section class="v10-panel">','<section class="v10-panel cw-wide-panel">');
}
/* ---- 주간 모드의 문의·상담 화면 ---- */
function cwInquiryNoDate(no,year){const m=txt(no).match(/^(?:(?:sp|ugs)[- ]?)?(\d{1,2})-(\d{2})/i);return m?`${year}-${String(m[1]).padStart(2,'0')}-${m[2]}`:'';}
function cwWeekSet(year,week){
 const r=cwRange(year,week),totals=cwInquiryTotals(V10.payload,year,r),ledger=cwLedger(V10.payload,year)||[];
 const inquiries=ledger.filter(x=>x.inquiryDate>=r.start&&x.inquiryDate<=r.end);
 /* 「이어진 미팅」 = 그 주에 들어온 문의에서 발생된 미팅: 미팅날짜가 잡힌 건(아직 가지 않은 예정 건 포함 — 월별 화면과 같은 규칙, 2026-12-09 사용자 요청).
    실제로 한 미팅은 미팅실적 화면에서 본다. pending = 그중 미팅날짜가 오늘 이후인 건수(표시용). */
 const today=v10Today(),meetings=DB.ledger.filter(x=>{const d=cwInquiryNoDate(x.no,year);return d>=r.start&&d<=r.end&&x.date;}),pending=meetings.filter(x=>x.date>today).length;
 return {range:r,totals,inquiries,meetings,pending,sum:sumRows(meetings),power:inquiries.filter(x=>/^발전사업/.test(x.type)),powerMeet:meetings.filter(x=>/^발전사업/.test(x.type))};
}
function cwWeekAxis(year,week,n=12){const out=[];for(let w=Math.max(1,week-n+1);w<=week;w++)out.push({label:`${w}주`,week:w});return out;}
function cwWeeklyInquiry(){
 const year=Number(DB.year),week=cwSelected(year),nowWeek=year===Number(v10Today().slice(0,4))?cwThisWeek(year):0,lastWeek=Math.max(week,nowWeek||cwWeekCount(year));
 /* 1주차부터 최근 주까지 한 번만 계산해 두고, 가로로 긴 그래프 네 장이 같이 쓴다. */
 const allSets=Array.from({length:lastWeek},(_,n)=>cwWeekSet(year,n+1)),d=allSets[week-1];
 // 주간 집계를 월별 화면과 같은 모양(easyConversionPoint)으로 맞춘다: 발전사업 문의는 원장 접수일, 마케팅/소개는 원장의 유입.
 const point=x=>easyConversionPoint(x.totals?x.totals.total:null,x.inquiries.length,x.inquiries.filter(q=>v10Source(q.src)==='마케팅').length,x.inquiries.filter(q=>v10Source(q.src)==='소개').length,x.meetings);
 const p=point(d),allPoints=allSets.map(point),weeks=allSets.map((x,n)=>({week:n+1,period:cwLabel(x.range.start,x.range.end)})),c=V10.colors,wide={week,now:nowWeek};
 /* 전체 문의(말 시트 주차 표)가 비어 있는 지난 주를 묶어서 알린다 — 예: 2026년 8월 표가 #REF! 라 32~35주가 비어 있었음. */
 const gapWeeks=allPoints.map((x,n)=>(x.total===null||x.total===undefined)&&(!nowWeek||n+1<=nowWeek)?n+1:0).filter(Boolean),gapText=gapWeeks.reduce((list,w)=>{const last=list[list.length-1];if(last&&last[1]===w-1)last[1]=w;else list.push([w,w]);return list;},[]).map(([a,b])=>a===b?`${a}`:`${a}~${b}`).join(' · ');
 /* 2026-12-09 사용자 요청: 주차별은 가로로 긴 그래프 네 장(문의 · 문의→미팅 · 발전사업 문의→전체 미팅 · 전환율). 「마케팅 · 소개별 전환」 표와 컨설팅 담당자 실적은 넣지 않는다. */
 const charts=cwWideLine('주차별 문의',`1~${lastWeek}주차 · 전체 문의는 말 시트 주차 표, 발전사업 문의는 문의 원장 접수일 · 월~금${gapText?` · 전체 문의가 끊긴 ${gapText}주차는 말 시트 주차 표에 값이 없는 주입니다`:''}`,weeks,[{name:'전체 문의',color:c[0],values:allPoints.map(x=>x.total)},{name:'발전사업 문의',color:c[1],values:allPoints.map(x=>x.power)}],wide)
  +cwWideLine('주차별 문의 → 미팅',`1~${lastWeek}주차 · 접수 주차 기준 · 이후에 진행한 미팅 포함`,weeks,[{name:'전체',color:c[2],values:allPoints.map(x=>x.cohort)},{name:'마케팅',color:EASY_SRC.마케팅,values:allPoints.map(x=>x.mkCohort)},{name:'소개',color:EASY_SRC.소개,values:allPoints.map(x=>x.refCohort)}],wide)
  +cwWideLine('주차별 발전사업 문의 → 전체 미팅',`1~${lastWeek}주차 · 위 = 발전사업 문의, 아래 = 그 주 문의에서 이어진 미팅 전체 · 눈금이 달라 위아래로 나눠 그립니다`,weeks,[{name:'발전사업 문의',color:c[1],values:allPoints.map(x=>x.power)},{name:'전체 미팅',color:c[2],values:allPoints.map(x=>x.cohort)}],{...wide,split:true})
  +cwWideLine('주차별 발전사업 미팅 전환율',`1~${lastWeek}주차 · 발전사업 미팅 ÷ 발전사업 문의 · 최근 주는 후속 미팅으로 계속 올라갑니다`,weeks,[{name:'전체',color:c[4],values:allPoints.map(x=>x.rate)},{name:'마케팅',color:EASY_SRC.마케팅,values:allPoints.map(x=>x.rateMk)},{name:'소개',color:EASY_SRC.소개,values:allPoints.map(x=>x.rateRef)}],{...wide,unit:'%'});
 return easyLead(`${week}주차에 들어온 문의가 미팅으로 이어졌나요?`,`${cwLabel(d.range.start,d.range.end)} 월~금에 접수된 문의의 후속 성과입니다. 이후 다른 주에 진행한 미팅도 포함합니다.`,'문의 접수일 기준')
 +easyConversionKpis(p,'말 시트 주차 표 · 월~금',cwShow(d.totals?d.totals.total:null,' 건'))
 +charts
 +cwWeeklyMarket('corp',true);
}
function cwWeeklyMarket(k,only=false){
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
  const panel=v10Panel(only?'법인별 문의부터 미팅까지':'문의부터 미팅까지','전체 문의는 말 시트 주차 표의 법인별 건수, 발전사업 문의는 문의 원장, 미팅은 그 문의에서 이어진 미팅 원장 기준.',v10Table(head,rows));
  return only?panel:v10Banner('법인별 문의 성과',label)+panel;
 }
 if(k==='region'){
  const rows=RG_ORDER.map(name=>row(name,undefined,d.inquiries.filter(x=>regionOf(x.reg)===name||x.reg===name),d.meetings.filter(x=>regionOf(x.reg)===name||x.reg===name)));
  return v10Banner('지역별 문의와 미팅',label)+v10Panel('권역별 실적','발전사업 문의는 문의 원장의 지역(접수일 기준), 미팅은 그 문의에서 이어진 미팅 원장 기준. 지역 미기재 건은 제외.',v10Table(head,rows));
 }
 const recorded=d.meetings.filter(r=>r.cap>0),bands=capBands(recorded),labels=['50 kW 미만','50~100 kW 미만','100~300 kW 미만','300~500 kW 미만','500~1,000 kW 미만','1,000~1,500 kW 미만','1,500~2,000 kW 미만','2,000 kW 이상'];
 return v10Banner('미팅 용량 분석',label)+v10Panel('용량 구간별 비율',`${week}주차 문의에서 이어진 미팅 중 용량이 기록된 ${i(recorded.length)}건 기준`,v10Table(['용량 구간','미팅','건수 비중','미팅 용량','평균 용량'],bands.map((b,j)=>[v10RankLabel(labels[j],v10BandRank(bands,j)),i(b.n),v10Rate(b.n,recorded.length),capS(b.cap),d1(b.n?b.cap/b.n:0)+' kW'])));
}
for(const key of ['inquiry','meetCoh']){const orig=VIEWS[key];VIEWS[key]=()=>{const unit=cwUnit(key);return unit==='day'?cwDailyInquiry():v10LedgerGapNote()+(unit==='week'?cwWeeklyInquiry():orig());};}
for(const key of ['source','corp','region','capacity']){const orig=VIEWS[key];VIEWS[key]=()=>{const k=key==='source'?'region':key;return cwScopeActive()?cwWeeklyMarket(k):orig();};}
/* 주차별 화면 연결: 월별일 때는 원래 화면, 주차별일 때는 같은 화면의 주 단위 판. (예전 「주간 조회」 버튼은 주간 현황으로 넘어가 버려서 없앴다) */
for(const [key,view] of [['goal',cwGoalView],['meetExe',cwMeetingView],['owner',cwPeopleView],['contract',cwContractView]]){const orig=VIEWS[key];VIEWS[key]=()=>(key==='contract'?'':v10LedgerGapNote())+(cwScopeActive()?view():orig());}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-cw-month]');if(!b)return;const go=()=>{state.mode='month';state.quarters=[];state.months=[Number(b.dataset.cwMonth)];if(typeof refreshFilters==='function')refreshFilters();render();};
 /* 가로로 긴 그래프 안의 칸을 누른 것이면 보던 자리를 그대로 둔다(2026-12-10). */
 if(b.classList?.contains('cw-wide-hit'))cwKeepScroll(go);else go();});
document.addEventListener('change',e=>{if(e.target.id==='consultingWeek'){CW.weeks[DB.year]=Number(e.target.value);render();}});
/* 가로로 긴 그래프의 주차 칸(cw-wide-hit)을 눌러 고르면 화면이 맨 위로 튀지 않게 세로 · 가로 스크롤 자리를 되돌린다(2026-12-10). 조회 바 · 표의 주차 버튼은 전처럼 맨 위로 간다. */
document.addEventListener('click',e=>{const b=e.target.closest('[data-cw-week],[data-cw-step],[data-cw-today]');if(!b)return;const year=Number(DB.year);
 const keep=!!b.classList?.contains('cw-wide-hit'),y=window.scrollY,old=keep?b.closest('.cw-wide-scroll'):null,left=old?old.scrollLeft:null;
 if(b.hasAttribute('data-cw-today')){const cy=Number(v10Today().slice(0,4));if(year!==cy&&v10Years().includes(cy))cwGoYear(cy);delete CW.weeks[year];delete CW.weeks[cy];}else CW.weeks[year]=Math.max(1,Math.min(cwWeekCount(year),b.dataset.cwWeek?Number(b.dataset.cwWeek):cwSelected(year)+Number(b.dataset.cwStep)));render();
 if(keep){if(left!==null)document.querySelectorAll('.cw-wide-scroll').forEach(sc=>{sc.style.scrollBehavior='auto';sc._cwEcho=left;sc.scrollLeft=left;sc.style.scrollBehavior='';try{cwWideSync(sc);}catch(error){}});try{window.scrollTo({top:y,behavior:'instant'});}catch(error){window.scrollTo(0,y);}}
});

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

/* ===== 문의 · 상담 > 담당자별 실적 (컨설팅 담당자 점수) — 2026-12-09 사용자 요청 =====
   미팅을 잡은 건마다 제안서 작성자 0.5점 + 컨설팅 담당자 0.5점(같은 사람이면 1점).
   제안서 작성날짜와 미팅날짜가 둘 다 적힌 건만 센다(v10ConsultingCredits · v10HasProposal, dashboard.js).
   기간은 조회 바를 따른다: 그 주 · 달 · 분기 · 해에 들어온 문의에서 이어진 미팅(문의 · 상담 화면과 같은 묶음). */
function cwConsScope(){
 const year=Number(DB.year),unit=cwUnit('consScore');
 if(unit==='week'){const week=cwSelected(year),d=cwWeekSet(year,week);return {unit,year,week,rows:d.meetings,label:`${year}년 ${week}주차`,basis:`${cwLabel(d.range.start,d.range.end)} 월~금에 들어온 문의에서 이어진 미팅`};}
 return {unit,year,rows:v10Rows(selMonths(),'cohort'),label:`${year}년 ${unit==='year'?'연 전체':periodLabel()}`,basis:`이 ${unit==='year'?'해':unit==='quarter'?'분기':'달'}에 들어온 문의에서 이어진 미팅`};
}
function cwConsView(){
 const sc=cwConsScope(),credits=v10ConsultingCredits(sc.rows),known=v10ProposalDates().known,skipped=credits.skipped||0;
 const people=[...credits.values()].filter(p=>p.score>0).sort((a,b)=>b.score-a.score||(b.solo+b.shared)-(a.solo+a.shared)||a.name.localeCompare(b.name,'ko'));
 const total=people.reduce((s,p)=>s+p.score,0),max=people[0]?.score||1,first=people[0],n=p=>p.solo+p.shared;
 const lead=easyLead('컨설팅 담당자별 실적','미팅을 잡은 건마다 제안서 작성자 0.5점 + 컨설팅 담당자 0.5점입니다(같은 사람이면 1점). 제안서 작성날짜와 미팅날짜가 둘 다 적힌 건만 셉니다.','문의 접수 기준');
 const warn=known?'':'<div class="v10-callout" role="alert"><b>제안서 작성날짜를 아직 읽지 못했습니다.</b> 왼쪽 아래 「새로고침」을 누르면 제안서 작성날짜가 없는 건을 빼고 다시 셉니다. 지금은 미팅날짜가 있는 건을 모두 셌습니다.</div>';
 const tiles=`<div class="cw-tiles">`
  +cwTile(V10.colors[0],'점수 합계',sc.label,v10Score(total),'점',`점수로 인정한 미팅 <b>${i(Math.round(total))}건</b>`,esc(sc.basis))
  +cwTile(V10.colors[2],'1위',sc.label,first?esc(first.name):'—','',first?`<b>${v10Score(first.score)}점</b> · 관여한 미팅 ${i(n(first))}건`:'점수가 있는 담당자가 없습니다','점수가 가장 높은 담당자')
  +cwTile(V10.colors[1],'참여 인원',sc.label,i(people.length),'명','점수가 있는 담당자 수','컨설팅 담당 또는 제안서 작성')
  +cwTile(V10.colors[3],'점수에서 뺀 미팅',sc.label,known?i(skipped):'—',known?'건':'','미팅날짜만 있고 제안서 작성날짜가 없는 건','연도 탭 제안서 작성날짜 칸 기준')
  +`</div>`;
 const medal=['#b7791f','#64748b','#9a5b1e'];
 const podium=people.length?picGrid(people.slice(0,3).map((p,ix)=>picFrame(`${ix+1}위`,'',medal[ix],[picRow({name:esc(p.name),value:`${v10Score(p.score)}점`,sub:`관여한 미팅 ${i(n(p))}건 · 혼자 ${i(p.solo)}건 · 나눠서 ${i(p.shared)}건`,bar:p.score/max*100})]))):'';
 const list=people.length?`<div class="cs-list">${people.map((p,ix)=>`<div class="cs-row"><i class="cs-rank${ix<3?' top':''}">${ix+1}</i><b class="cs-name">${esc(p.name)}</b><div class="cs-bar"><i style="width:${Math.max(2,p.score/max*100).toFixed(1)}%"></i></div><strong>${v10Score(p.score)}<em>점</em></strong><small>관여한 미팅 ${i(n(p))}건 (혼자 ${i(p.solo)} · 나눠서 ${i(p.shared)}) · 컨설팅 담당 ${i(p.asCons)}건 · 제안서 작성 ${i(p.asProp)}건</small></div>`).join('')}</div>`:v10Empty('이 기간에 점수로 인정한 미팅이 없습니다.');
 const board=v10Panel(`담당자별 점수 · ${sc.label}`,`${sc.basis} · 점수 높은 순 · 혼자 = 컨설팅 담당과 제안서 작성을 같은 사람이 한 건(1점), 나눠서 = 서로 다른 사람이 한 건(0.5점씩)`,podium+list);
 let trend='';
 if(sc.unit==='week'){
  const nowWeek=sc.year===Number(v10Today().slice(0,4))?cwThisWeek(sc.year):0,axis=cwWeekAxis(sc.year,sc.week).map(a=>({...a,months:[]}));
  trend=easyConsultantMonthly(axis,{rowsOf:g=>cwWeekSet(sc.year,g.week).meetings,title:'컨설팅 담당자 주차별 실적',sub:`문의 접수 주차 기준 · 최근 ${axis.length}주 · 칸마다 관여한 미팅 건수와 점수 · 주마다 점수 1·2위 표시(진행 중인 주 제외)`,partial:nowWeek?axis.findIndex(a=>a.week===nowWeek):-1});
 }else trend=easyConsultantMonthly(easyTrendAxis());
 return lead+warn+tiles+board+trend;
}
if(!SECTIONS.some(s=>s.k==='consScore'))SECTIONS.push({k:'consScore',t:'담당자별 실적',g:'분석',basis:'cohort'});
VIEWS.consScore=()=>v10LedgerGapNote()+cwConsView();
{const g=EASY_MENU.find(x=>x.k==='inquiries');if(g&&!g.items.some(x=>x[0]==='consScore'))g.items.push(['consScore','담당자별 실적']);} /* 메뉴 자리: 용량 아래(2026-12-09 사용자 요청) */

/* 분기별일 때 추세 축이 분기로 바뀌는 그래프 · 표의 제목을 맞춘다(2026-12-09 사용자 지적: 분기별인데 「월별」이라고 적혀 있음). 축이 분기인 것만 골라 바꾼다. */
const CW_QUARTER_TITLES=[['월별 미팅 추세','분기별 미팅 추세'],['월별 미팅 요약','분기별 미팅 요약'],['담당자별 월간 미팅 흐름','담당자별 분기 미팅 흐름'],['담당자별 월간 미팅 수치','담당자별 분기 미팅 수치'],['권역별 월별 비교','권역별 분기별 비교'],['권역별 월간 미팅 추세','권역별 분기 미팅 추세'],['용량 구간별 월별 비교','용량 구간별 분기별 비교'],['컨설팅 담당자 월별 실적','컨설팅 담당자 분기별 실적']];
for(const key of ['inquiry','meetCoh','consScore','meetExe','owner','region','capacity']){
 const base=VIEWS[key];if(typeof base!=='function')continue;
 VIEWS[key]=function(){let out=base.apply(this,arguments);if(typeof out==='string'&&cwUnit(key)==='quarter')CW_QUARTER_TITLES.forEach(([a,b])=>{out=out.split(`>${a}<`).join(`>${b}<`);});return out;};
}
