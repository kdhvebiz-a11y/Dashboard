/* 한글 회의자료 내려받기 — 02 문의 · 상담의 「문의 · 미팅 전환」 「사업형태」 「법인별 문의미팅계약」. 2026-12-01.
   지금 화면에 보이는 표 · 카드 · 요약 문장 중 회의에 필요한 것만 골라 한글 문서(.hwpx, 한글 2014 이상)로 만든다.
   - 글자는 인쇄해서 읽히도록 본문 · 표 모두 10pt 고정(2026-12-02). 2쪽을 넘으면 글자를 줄이지 않고 긴 표의 아래 줄부터 뺀다.
   - 색상 강조: 표 머리글(남색 바탕 · 흰 글씨), 합계 줄, 화면의 칸 바탕색(비율이 높은 칸 · 연도 색)과 글자색, ▲ 빨강 · ▼ 파랑.
   - 그래프는 그림 대신 같은 값의 표로(화면에 값 표가 이미 있으면 그 표만).
   - 버튼 · 선택 칩 · 접힌 상세 · 미팅 원장 · 막대만 있는 칸은 넣지 않는다.
   - 문서 뼈대(header.xml 등)는 한글이 저장한 빈 문서(python-hwpx Skeleton.hwpx, Apache-2.0)를 쓰고
     글자 모양 · 문단 모양 · 표 테두리만 덧붙인다. 압축 없이(stored) ZIP으로 묶는다. */
const HWPX_SKELETON=__HWPX_SKELETON__;
const HX_PARA={left:20,center:21,title:22,cellLeft:23};
/* 글자 크기(pt) · 줄 간격(%) — 본문 · 표 · 설명 모두 10pt. HX_SCALES 가 [1] 이라 글자는 줄어들지 않는다. */
const HX_PT={title:16,h2:12,text:10,note:10,cell:10,small:10};
const HX_LINE={text:135,cell:115};
const HX_SCALES=[1];
const HX_FILL=0.92; // 2쪽 높이의 92%까지만 채운다(줄바꿈 어림이 조금 빗나가도 3쪽으로 넘어가지 않게)
const HX_MIN_ROWS=5; // 표마다 본문은 적어도 이만큼 남긴다
/* 색상 강조 */
const HX_COLOR={ink:'#000000',sub:'#333333',note:'#555555',title:'#1C4F91',h2:'#1C4F91',accent:'#1C4F91',up:'#C62828',down:'#1558B0',headFill:'#1F4E8C',totalFill:'#DCE8F7',onFill:'#FFF3CF'};
/* 글자 모양(크기 · 색 · 굵기)과 칸 바탕색은 문서에 쓰인 것만 header.xml 에 등록한다. 뼈대에 이미 글자 모양 0~6 · 테두리 1~2 가 있어 그다음 번호부터. */
const HX_STYLE={chars:new Map(),fills:new Map()};
const HX_BASE={char:7,fill:3};
function hxStyleReset(){HX_STYLE.chars.clear();HX_STYLE.fills.clear();}
const hxCharId=(pt,color,bold)=>{const k=[pt,color,bold?1:0].join('|');if(!HX_STYLE.chars.has(k))HX_STYLE.chars.set(k,HX_BASE.char+HX_STYLE.chars.size);return HX_STYLE.chars.get(k);};
const hxFillId=fill=>{const k=fill||'';if(!HX_STYLE.fills.has(k))HX_STYLE.fills.set(k,HX_BASE.fill+HX_STYLE.fills.size);return HX_STYLE.fills.get(k);};
const hxHex=(r,g,b)=>'#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase();
const hxRgba=v=>{const s=String(v||''),m=s.match(/[\d.]+/g);if(!m||m.length<3)return null;const [r,g,b,a=1]=m.map(Number),k=/^color\(/.test(s)?255:1;return {r:r*k,g:g*k,b:b*k,a};}; // rgb()/rgba() 와 color-mix 결과인 color(srgb 0~1 …) 둘 다
const hxLum=c=>{const o=typeof c==='string'?{r:parseInt(c.slice(1,3),16),g:parseInt(c.slice(3,5),16),b:parseInt(c.slice(5,7),16)}:c;return (0.299*o.r+0.587*o.g+0.114*o.b)/255;};
/* 화면의 칸 바탕색 → 흰 종이 위의 색. 거의 흰색(줄무늬 등)은 버리고, 색 가짓수가 늘지 않게 16단계로 맞춘다. */
function hxBg(el){
 const c=hxRgba(getComputedStyle(el).backgroundColor);if(!c||c.a<0.02)return '';
 const q=v=>Math.round((255-(255-v)*c.a)/17)*17,r=q(c.r),g=q(c.g),b=q(c.b);
 return Math.min(r,g,b)>=238?'':hxHex(r,g,b);
}
/* 머리글 바탕: 화면에서 연도 색(회색 · 녹색 · 빨강)처럼 진한 색이면 그 색(흰 글씨가 읽히게 조금 어둡게), 아니면 남색 */
function hxHeadFill(bg){
 if(!bg||hxLum(bg)>0.72)return HX_COLOR.headFill;
 const lum=hxLum(bg),k=lum>0.5?0.5/lum:1,v=i=>parseInt(bg.slice(i,i+2),16)*k;
 return hxHex(v(1),v(3),v(5));
}
/* 화면의 글자색 중 뜻이 있는 색(빨강 · 파랑 · 초록 등)만 가져온다. 회색 · 검정은 기본색으로, 색 배지 위의 흰 글씨는 배지 바탕색으로, 밝은 색은 종이에서 읽히게 어둡게. */
function hxInk(el){
 const cs=getComputedStyle(el);let c=hxRgba(cs.color);if(!c)return '';
 if(hxLum(c)>0.72){const bg=hxRgba(cs.backgroundColor);if(!bg||bg.a<0.5)return '';c=bg;}
 if(Math.max(c.r,c.g,c.b)-Math.min(c.r,c.g,c.b)<70)return '';
 const lum=hxLum(c),k=lum>0.45?0.45/lum:1,q=v=>Math.round(v*k/17)*17;
 return hxHex(q(c.r),q(c.g),q(c.b));
}
const HX_MM=283.465;
/* 쪽: A4, 여백 12mm, 머리말 · 꼬리말 없음 */
function hxPage(orient){
 const margin=3402,landscape=orient==='landscape';
 return {landscape,margin,textWidth:(landscape?84186:59528)-margin*2,textHeight:(landscape?59528:84186)-margin*2};
}
/* 화면별 보고서 구성: only = 넣을 패널 제목, rows = 표마다 최대 줄 수(합계 줄 제외) */
const HX_REPORTS={
 inquiry:{name:'문의 · 미팅 전환',orient:'auto',skip:[/원장/],rows:{'담당자':10}},
 bizType:{name:'사업형태',orient:'auto',only:[/한눈에 보는 경향/,/사업형태별 문의건수/,/월별 건수 · 비율/,/연도별 사업형태 비율 비교/],rows:{'문의건수':16}},
 corpFunnel:{name:'법인별 문의미팅계약',orient:'landscape',only:[/어디 문의에 집중할까/,/사업형태별 문의 · 미팅 · 계약/,/연도별 법인 문의 · 미팅 · 계약/],rows:{'집중':10,'사업형태별':12}}
};
const hxReportOf=sect=>HX_REPORTS[sect==='meetCoh'?'inquiry':sect]||null;
const hxEsc=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/\t/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function hxCharPr(id,pt,color,bold){
 const seven=v=>`hangul="${v}" latin="${v}" hanja="${v}" japanese="${v}" other="${v}" symbol="${v}" user="${v}"`;
 return `<hh:charPr id="${id}" height="${Math.round(pt*100)}" textColor="${color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2"><hh:fontRef ${seven(0)}/><hh:ratio ${seven(100)}/><hh:spacing ${seven(0)}/><hh:relSz ${seven(100)}/><hh:offset ${seven(0)}/>${bold?'<hh:bold/>':''}<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/><hh:outline type="NONE"/><hh:shadow type="NONE" color="#C0C0C0" offsetX="10" offsetY="10"/></hh:charPr>`;
}
function hxParaPr(id,align,line){
 const m=`<hh:margin><hc:intent value="0" unit="HWPUNIT"/><hc:left value="0" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/><hc:prev value="0" unit="HWPUNIT"/><hc:next value="0" unit="HWPUNIT"/></hh:margin><hh:lineSpacing type="PERCENT" value="${line}" unit="HWPUNIT"/>`;
 return `<hh:paraPr id="${id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0" textDir="LTR"><hh:align horizontal="${align}" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/><hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="BREAK_WORD" widowOrphan="0" keepWithNext="0" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/><hh:autoSpacing eAsianEng="0" eAsianNum="0"/><hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">${m}</hp:case><hp:default>${m}</hp:default></hp:switch><hh:border borderFillIDRef="2" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>`;
}
function hxBorderFill(id,fill){
 const side=n=>`<hh:${n} type="SOLID" width="0.12 mm" color="#8C99A8"/>`;
 return `<hh:borderFill id="${id}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0"><hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>${side('leftBorder')}${side('rightBorder')}${side('topBorder')}${side('bottomBorder')}<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>${fill?`<hc:fillBrush><hc:winBrush faceColor="${fill}" hatchColor="#999999" alpha="0"/></hc:fillBrush>`:''}</hh:borderFill>`;
}
function hxHeader(){
 let h=HWPX_SKELETON.header;
 const add=(tag,items)=>{
  h=h.replace(new RegExp(`<hh:${tag} itemCnt="(\\d+)"`),(m,n)=>`<hh:${tag} itemCnt="${Number(n)+items.length}"`);
  h=h.replace(`</hh:${tag}>`,items.join('')+`</hh:${tag}>`);
 };
 add('borderFills',[...HX_STYLE.fills.keys()].map((fill,ix)=>hxBorderFill(HX_BASE.fill+ix,fill)));
 add('charProperties',[...HX_STYLE.chars.keys()].map((k,ix)=>{const [pt,color,bold]=k.split('|');return hxCharPr(HX_BASE.char+ix,Number(pt),color,bold==='1');}));
 add('paraProperties',[hxParaPr(HX_PARA.left,'LEFT',HX_LINE.text),hxParaPr(HX_PARA.center,'CENTER',HX_LINE.cell),hxParaPr(HX_PARA.title,'LEFT',HX_LINE.text),hxParaPr(HX_PARA.cellLeft,'LEFT',HX_LINE.cell)]);
 return h;
}
/* ---------- 화면(DOM) → 블록 목록 ---------- */
const HX_SKIP='.biz-chips,.cf-controls,.seg,.biz-tools,.easy-people-src-chips,.easy-subnav,.v10-actions,details,.biz-split,.ct-split,.biz-bar,.legend,.cw-toolbar,.easy-period,.biz-group,.cf-legend,.easy-lead,.easy-chart-table-head,.cf-period,script,style,[data-hwpx-skip]';
const HX_CARD='.v10-kpi,.biz-kpi,.cf-card,.easy-big,.perf-source-card';
const hxLines=el=>String(el?.innerText||'').split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean).map(s=>s.replace(/^(\d+위)(?=\S)/,'$1 '));
const hxVisible=el=>{const cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden';};
const hxCell=(t,o={})=>({lines:(Array.isArray(t)?t:[t]).filter(x=>x!==undefined).map(x=>typeof x==='string'?{t:x}:x),cs:o.cs||1,rs:o.rs||1,kind:o.kind||'',align:o.align||'center',bg:o.bg||''});
function hxRowCells(tr,inHead){
 const rowCls=tr.className||'';
 return [...tr.children].filter(td=>/^(TD|TH)$/.test(td.tagName)).map((td,ix)=>{
  const lines=hxLines(td),firstB=td.firstElementChild&&/^(B|STRONG)$/.test(td.firstElementChild.tagName);
  const kind=inHead?'head':/total|합계/.test(rowCls)||/^합계/.test(lines[0]||'')?'total':/cf-on/.test(rowCls)?'on':'';
  // 색상 강조: 칸(없으면 줄)의 바탕색, 글자색은 줄마다 그 글자를 담은 요소의 색(없으면 칸의 색)
  const hints=[...td.querySelectorAll('*')].filter(e=>!e.children.length).map(e=>({t:String(e.innerText||'').replace(/\s+/g,' ').trim(),c:hxInk(e)})).filter(h=>h.t&&h.c),own=hxInk(td);
  const ink=t=>(hints.find(h=>h.t===t||(h.t.length>=3&&t.includes(h.t)))||{}).c||own;
  return hxCell(lines.map((t,k)=>({t,b:k===0&&(firstB||(ix===0&&td.tagName==='TH')),c:ink(t)})),{cs:Number(td.colSpan)||1,rs:Number(td.rowSpan)||1,kind,align:ix===0&&!inHead?'left':'center',bg:hxBg(td)||hxBg(tr)});
 });
}
function hxTableBlock(table,cap){
 const head=[...table.querySelectorAll(':scope>thead>tr')].map(tr=>hxRowCells(tr,true));
 const body=[...table.querySelectorAll(':scope>tbody>tr,:scope>tr')].filter(hxVisible).map(tr=>hxRowCells(tr,false));
 const isTotal=r=>r.some(c=>c.kind==='total'),spans=body.some(r=>r.some(c=>c.rs>1));
 const main=body.filter(r=>!isTotal(r)),tot=body.filter(isTotal);
 // 줄이 연도(2018년…)면 오래된 해부터, 월(1월…)이면 빼지 않는다 — 아래에서부터 빼면 가장 최근 자료가 사라진다
 const firsts=main.map(r=>r[0]?.lines[0]?.t||''),years=main.length>=3&&firsts.every(t=>/^\d{4}년/.test(t)),months=main.length>=3&&firsts.every(t=>/^\d{1,2}월/.test(t));
 const b={type:'table',rows:hxDropEmptyColumns(hxCompactWide([...head,...main,...tot]),head.length),head:head.length,total:tot.length,hidden:0,trim:!spans&&!months,top:years,note:''};
 if(cap&&b.trim)while(b.rows.length-b.head-b.total>cap)hxTrim(b);
 return b;
}
/* 12칸이 넘는 넓은 표(법인 × 문의 · 미팅 · 계약)는 10pt 로 한 줄에 「1,530(85.7%)」 가 들어가지 않는다.
   문의 칸은 건수 / (비중) 두 줄로 나누고, 미팅 · 계약 칸은 건수 / 미팅률 · 계약률만 남긴다(그 칸의 비중은 대시보드에서). */
function hxCompactWide(rows){
 if(hxLayoutCells(rows).C<12)return rows;
 rows.forEach(row=>row.forEach(cell=>{
  if(cell.kind==='head'){cell.lines.forEach(l=>{l.t=l.t.replace(/^\(비중\)\s*·\s*/,'');});return;}
  const first=cell.lines[0],m=first&&/^(.*\d건?)(\((?:—|[\d.]+%)\))$/.exec(first.t);if(!m)return;
  first.t=m[1];if(cell.lines.length===1)cell.lines.push({t:m[2],s:true});
 }));
 return rows;
}
/* 표 본문에서 한 줄을 뺀다 — 2쪽에 맞출 때. 보통은 마지막 줄(합계 줄 앞), 연도 표는 가장 오래된 해 */
function hxTrim(b){
 const end=b.rows.length-b.total-1;if(end<b.head)return false;
 let at=b.top?b.head:end,bySum=false;
 if(!b.top){
  // 합계 · 전체 열이 있으면 그 값이 가장 작은 줄부터(같으면 아래 줄부터) — 화면 순서가 건수 순이 아닌 표에서 큰 항목이 빠지지 않게
  hxLayoutCells(b.rows);let col=-1;
  b.rows.slice(0,b.head).forEach(row=>row.forEach(cell=>{if(/^(전체|합계|전체 합계|기간 합계)$/.test(cell.lines[0]?.t||''))col=cell.c;}));
  if(col>0){
   let low=Infinity;
   for(let r=b.head;r<=end;r++){const cell=b.rows[r].find(c=>c.c===col),v=cell?Number(String(cell.lines[0]?.t||'').replace(/[^\d.]/g,'')):NaN;if(Number.isFinite(v)&&v<=low){low=v;at=r;bySum=true;}}
  }
 }
 b.rows.splice(at,1);b.hidden++;b.bySum=b.bySum||bySum;const n=b.rows.length-b.head-b.total;
 b.note=b.top?`최근 ${n}개 연도만 넣었습니다 — 그 앞 ${b.hidden}개 연도는 대시보드에서 확인`:`${b.bySum?'건수가 많은':'위'} ${n}줄만 넣었습니다 — 그 밖 ${b.hidden}줄은 대시보드에서 확인`;return true;
}
/* 막대만 있던 칸처럼 본문이 모두 빈 열은 뺀다(머리글의 합친 칸은 줄인다) */
function hxDropEmptyColumns(rows,headCount){
 const lay=hxLayoutCells(rows),C=lay.C;if(!C)return rows;
 const empty=Array.from({length:C},(_,c)=>c>0&&rows.slice(headCount).length>0&&rows.slice(headCount).every(r=>r.every(cell=>cell.c>c||cell.c+cell.cs<=c||!cell.lines.some(l=>l.t))));
 if(!empty.some(Boolean))return rows;
 return rows.map(r=>r.map(cell=>{let cs=0;for(let k=cell.c;k<cell.c+cell.cs;k++)if(!empty[k])cs++;return cs?{...cell,cs}:null;}).filter(Boolean));
}
function hxLayoutCells(rows){
 const occ=[];rows.forEach((row,r)=>{occ[r]=occ[r]||[];let c=0;row.forEach(cell=>{while(occ[r][c])c++;cell.r=r;cell.c=c;for(let a=0;a<cell.rs;a++)for(let b=0;b<cell.cs;b++)(occ[r+a]=occ[r+a]||[])[c+b]=true;c+=cell.cs;});});
 return {R:rows.length,C:Math.max(0,...occ.slice(0,rows.length).map(x=>x.length))};
}
function hxChartBlock(svg){
 const cfg=typeof CH==='object'?CH[svg.getAttribute('data-line')||svg.getAttribute('data-bar')]:null;
 if(!cfg||!Array.isArray(cfg.labels)||!Array.isArray(cfg.series))return null;
 const f=cfg.fmt||d1,u=cfg.unit||'';
 return {type:'table',note:'',rows:[[hxCell('구분',{kind:'head'}),...cfg.labels.map(l=>hxCell(String(l),{kind:'head'}))],
  ...cfg.series.map(s=>[hxCell({t:String(s.name||''),b:true},{align:'left'}),...cfg.labels.map((_,k)=>{const v=s.values?.[k];return hxCell(v===null||v===undefined?'—':f(v)+u);})])]};
}
function hxCardsBlock(row){
 const cards=[...row.children].filter(c=>c.matches(HX_CARD)&&hxVisible(c));
 if(!cards.length)return null;
 const info=cards.map(c=>{const l=hxLines(c);return {label:l[0]||'',value:l[1]||'',note:l.slice(2).join(' · ')};});
 return {type:'table',note:'',rows:[info.map(x=>hxCell(x.label,{kind:'head'})),info.map(x=>hxCell({t:x.value,b:true,c:HX_COLOR.accent})),info.map(x=>hxCell(x.note?[{t:x.note,s:true}]:[]))]};
}
const HX_BLOCK=/^(DIV|P|SECTION|TABLE|UL|OL|H1|H2|H3|H4|DETAILS|SVG|svg)$/;
function hxCollect(root,spec){
 const out=[];
 const capFor=title=>{const hit=Object.entries(spec.rows||{}).find(([k])=>title.includes(k));return hit?hit[1]:30;};
 const walk=(list,ctx)=>{
  for(const ch of list){
   if(!hxVisible(ch))continue;
   if(!ch.matches(HX_CARD)&&[...ch.children].some(c=>c.matches?.(HX_CARD))){const b=hxCardsBlock(ch);if(b)out.push(b);continue;}
   if(ch.matches(HX_SKIP)||ch.tagName==='BUTTON')continue;
   if(ch.matches('section.v10-panel')){
    const h=ch.querySelector(':scope>h3'),n=ch.querySelector(':scope>.v10-note'),title=h?h.innerText.trim():'';
    if(spec.only&&!spec.only.some(rx=>rx.test(title)))continue;
    if(spec.skip&&spec.skip.some(rx=>rx.test(title)))continue;
    out.push({type:'h2',text:title});
    if(n&&n.innerText.trim())out.push({type:'note',text:n.innerText.replace(/\s+/g,' ').trim()});
    const hasTable=!!ch.querySelector('table');
    walk([...ch.children].filter(c=>c!==h&&c!==n),{title,hasTable});
    continue;
   }
   if(ch.tagName==='TABLE'){out.push(hxTableBlock(ch,capFor(ctx.title||'')));continue;}
   if(ch.matches('svg.chart')){if(!ctx.hasTable){const b=hxChartBlock(ch);if(b)out.push(b);}continue;}
   if(ch.matches('ul,ol')){
    [...ch.children].forEach(li=>{if(!hxVisible(li))return;const l=hxLines(li);if(!l.length)return;
     const fb=li.firstElementChild,head=fb&&/^(B|STRONG)$/.test(fb.tagName)&&getComputedStyle(fb).display==='block';
     out.push(head&&l.length>1?{type:'li',head:l[0],text:l.slice(1).join(' ')}:{type:'li',head:'',text:l.join(' ')});});
    continue;
   }
   if(ch.matches('h2,h3,h4')){out.push({type:'h2',text:ch.innerText.trim()});continue;}
   const hasBlock=[...ch.children].some(c=>HX_BLOCK.test(c.tagName)||c.matches(HX_CARD));
   if(!hasBlock){if(spec.only&&!ctx.title&&!ch.matches('.cf-scope,.biz-scope'))continue;const l=hxLines(ch);if(l.length)out.push({type:ch.matches('.v10-note,.cf-scope,.biz-scope')?'note':'p',text:l.join(' ')});continue;}
   walk([...ch.children],ctx);
  }
 };
 walk([...root.children],{});
 return out;
}
/* ---------- 높이 어림(mm) → 2쪽에 맞는 글자 배율 ---------- */
const hxTextMm=(t,pt)=>[...String(t)].reduce((a,ch)=>a+(/[ㄱ-힝]/.test(ch)?0.95:/\s/.test(ch)?0.3:0.56),0)*pt*0.3528;
const hxLinesFor=(t,pt,widthMm)=>Math.max(1,Math.ceil(hxTextMm(t,pt)/Math.max(widthMm,5)));
function hxColumnWidths(rows,C,W){
 const need=Array(C).fill(3);
 rows.forEach(row=>row.forEach(cell=>{if(cell.cs!==1)return;const len=Math.max(...cell.lines.map(l=>[...l.t].reduce((a,ch)=>a+(/[ㄱ-힝]/.test(ch)?1:0.6),0)),2);need[cell.c]=Math.max(need[cell.c],Math.min(len,26));}));
 const total=need.reduce((a,b)=>a+b,0),widths=need.map(n=>Math.floor(W*n/total));widths[C-1]+=W-widths.reduce((a,b)=>a+b,0);
 return widths;
}
function hxEstimate(blocks,page,scale){
 const W=page.textWidth/HX_MM,lh=(pt,line)=>pt*scale*0.3528*line/100;
 let mm=lh(HX_PT.title,HX_LINE.text)*hxLinesFor('x',HX_PT.title*scale,W)+lh(HX_PT.note,HX_LINE.text);
 blocks.forEach(b=>{
  if(b.type==='h2')mm+=lh(HX_PT.text,HX_LINE.text)*0.6+lh(HX_PT.h2,HX_LINE.text)*hxLinesFor(b.text,HX_PT.h2*scale,W);
  else if(b.type==='note'||b.type==='p'||b.type==='li'){const pt=b.type==='note'?HX_PT.note:HX_PT.text;mm+=lh(pt,HX_LINE.text)*hxLinesFor((b.head||'')+' '+b.text,pt*scale,W);}
  else if(b.type==='table'){
   const lay=hxLayoutCells(b.rows);if(!lay.C)return;
   const widths=hxColumnWidths(b.rows,lay.C,page.textWidth).map(w=>w/HX_MM-2);
   b.rows.forEach(row=>{let h=0;row.forEach(cell=>{if(cell.rs>1)return;const w=widths.slice(cell.c,cell.c+cell.cs).reduce((a,x)=>a+x+2,-2);
    const t=cell.lines.reduce((a,l,ix)=>{const pt=(ix||l.s?HX_PT.small:HX_PT.cell)*scale;return a+lh(ix||l.s?HX_PT.small:HX_PT.cell,HX_LINE.cell)*hxLinesFor(l.t,pt,w);},0)||lh(HX_PT.cell,HX_LINE.cell);
    h=Math.max(h,t+1);});mm+=h||lh(HX_PT.cell,HX_LINE.cell)+1;});
   mm+=1.5+(b.note?lh(HX_PT.note,HX_LINE.text):0);
  }
 });
 return mm;
}
function hxFitScale(blocks,page,pages=2){
 const limit=pages*(page.textHeight/HX_MM)*HX_FILL;
 return HX_SCALES.find(s=>hxEstimate(blocks,page,s)<=limit)||HX_SCALES[HX_SCALES.length-1];
}
/* 쪽 방향(auto면 세로 · 가로 중 빠지는 줄이 적은 쪽)을 정하고, 2쪽을 넘으면 글자는 그대로 두고 긴 표부터 한 줄씩 뺀다 */
function hxPlan(blocks,spec,pages=2){
 const tries=(spec.orient==='auto'?['portrait','landscape']:[spec.orient||'portrait']).map(orient=>{
  const page=hxPage(orient),list=JSON.parse(JSON.stringify(blocks)),limit=pages*(page.textHeight/HX_MM)*HX_FILL;
  let scale=hxFitScale(list,page,pages),guard=400;
  while(hxEstimate(list,page,scale)>limit&&guard--){
   const t=list.filter(b=>b.type==='table'&&b.trim&&b.rows.length-b.head-b.total>HX_MIN_ROWS).sort((a,b)=>(b.rows.length-b.head-b.total)-(a.rows.length-a.head-a.total))[0];
   if(!t||!hxTrim(t))break;
  }
  return {page,scale,blocks:list,hidden:list.reduce((a,b)=>a+(b.hidden||0),0)};
 });
 return tries.sort((a,b)=>b.scale-a.scale||a.hidden-b.hidden)[0];
}
/* ---------- 블록 → section0.xml ---------- */
function hxRender(blocks,page,title,basis){
 let pid=1,oid=1000;const parts=[],plain=[title,basis];
 const C={text:hxCharId(HX_PT.text,HX_COLOR.ink,0),head:hxCharId(HX_PT.text,HX_COLOR.accent,1),note:hxCharId(HX_PT.note,HX_COLOR.note,0),h2:hxCharId(HX_PT.h2,HX_COLOR.h2,1),title:hxCharId(HX_PT.title,HX_COLOR.title,1)};
 const para=(runs,paraId=HX_PARA.left)=>`<hp:p id="${pid++}" paraPrIDRef="${paraId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">${runs.map(([t,c])=>`<hp:run charPrIDRef="${c}">${t===''?'<hp:t/>':`<hp:t>${hxEsc(t)}</hp:t>`}</hp:run>`).join('')}</hp:p>`;
 const table=b=>{
  const rows=b.rows,lay=hxLayoutCells(rows);if(!lay.C)return '';
  const widths=hxColumnWidths(rows,lay.C,page.textWidth),rowH=282;
  const trs=rows.map((row,r)=>`<hp:tr>${row.map(cell=>{
   const w=widths.slice(cell.c,cell.c+cell.cs).reduce((a,x)=>a+x,0),head=cell.kind==='head',total=cell.kind==='total';
   // 머리글: 남색 바탕(화면에서 연도 색처럼 진한 색이면 그 색) · 흰 글씨 / 합계: 옅은 파랑 / 그 밖: 화면의 칸 바탕색
   const fill=head?hxHeadFill(cell.bg):total?HX_COLOR.totalFill:(cell.bg||(cell.kind==='on'?HX_COLOR.onFill:'')),dark=!!fill&&hxLum(fill)<0.6,bf=hxFillId(fill);
   const lines=cell.lines.length?cell.lines:[{t:''}];
   const ps=lines.map((l,ix)=>{
    const sub=!!(ix||l.s),bold=head||total||!!l.b;
    const color=dark?'#FFFFFF':/^[▲△]/.test(l.t)?HX_COLOR.up:/^[▼▽]/.test(l.t)?HX_COLOR.down:(l.c||(sub&&!bold?HX_COLOR.sub:HX_COLOR.ink));
    return para([[l.t,hxCharId(sub?HX_PT.small:HX_PT.cell,color,bold)]],cell.align==='left'?HX_PARA.cellLeft:HX_PARA.center);
   }).join('');
   return `<hp:tc name="" header="${cell.kind==='head'?1:0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${ps}</hp:subList><hp:cellAddr colAddr="${cell.c}" rowAddr="${r}"/><hp:cellSpan colSpan="${cell.cs}" rowSpan="${cell.rs}"/><hp:cellSz width="${w}" height="${rowH*cell.rs}"/><hp:cellMargin left="283" right="283" top="141" bottom="141"/></hp:tc>`;
  }).join('')}</hp:tr>`).join('');
  const repeat=rows[0].every(c=>c.kind==='head')?1:0;
  plain.push(rows.map(row=>row.map(c=>c.lines.map(l=>l.t).join(' ')).join(' | ')).join('\n'));
  return `<hp:p id="${pid++}" paraPrIDRef="${HX_PARA.left}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${C.text}"><hp:tbl id="${oid++}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="${repeat}" rowCnt="${lay.R}" colCnt="${lay.C}" cellSpacing="0" borderFillIDRef="${hxFillId('')}" noAdjust="0"><hp:sz width="${page.textWidth}" widthRelTo="ABSOLUTE" height="${rowH*lay.R}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="283" right="283" top="141" bottom="141"/>${trs}</hp:tbl></hp:run></hp:p>`;
 };
 parts.push(para([[basis,C.note]]));
 blocks.forEach(b=>{
  if(b.type==='h2'){parts.push(para([['',C.note]]));parts.push(para([['■ '+b.text,C.h2]]));plain.push(b.text);}
  else if(b.type==='note'){parts.push(para([[b.text,C.note]]));plain.push(b.text);}
  else if(b.type==='p'){parts.push(para([[b.text,C.text]]));plain.push(b.text);}
  else if(b.type==='li'){parts.push(para(b.head?[['▪ '+b.head+'  ',C.head],[b.text,C.text]]:[['▪ '+b.text,C.text]]));plain.push(b.head+' '+b.text);}
  else if(b.type==='table'){parts.push(table(b));if(b.note)parts.push(para([[b.note,C.note]]));}
 });
 const sk=HWPX_SKELETON.section,open=sk.slice(0,sk.indexOf('<hp:p ')),sec=sk.slice(sk.indexOf('<hp:secPr'),sk.indexOf('</hp:ctrl>')+'</hp:ctrl>'.length)
  .replace(/landscape="WIDELY"/,`landscape="${page.landscape?'NARROWLY':'WIDELY'}"`)
  .replace(/<hp:margin [^>]*\/>/,`<hp:margin header="0" footer="0" gutter="0" left="${page.margin}" right="${page.margin}" top="${page.margin}" bottom="${page.margin}"/>`);
 const first=`<hp:p id="0" paraPrIDRef="${HX_PARA.title}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${C.title}">${sec}</hp:run><hp:run charPrIDRef="${C.title}"><hp:t>${hxEsc(title)}</hp:t></hp:run></hp:p>`;
 return {section:open+first+parts.join('')+'</hs:sec>',plain:plain.join('\n')};
}
/* ---------- ZIP(stored) ---------- */
function hxZip(files){
 const enc=new TextEncoder(),parts=[],central=[];let offset=0;
 const now=new Date(),time=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1),date=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
 files.forEach(f=>{
  const name=enc.encode(f.name),data=typeof f.data==='string'?enc.encode(f.data):f.data,crc=hwpCrc32(data);
  const lh=new Uint8Array(30+name.length),lv=new DataView(lh.buffer);
  lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0,true);lv.setUint16(8,0,true);lv.setUint16(10,time,true);lv.setUint16(12,date,true);
  lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);lv.setUint16(28,0,true);lh.set(name,30);
  const ch=new Uint8Array(46+name.length),cv=new DataView(ch.buffer);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0,true);cv.setUint16(10,0,true);cv.setUint16(12,time,true);cv.setUint16(14,date,true);
  cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);ch.set(name,46);
  parts.push(lh,data);central.push(ch);offset+=lh.length+data.length;
 });
 const size=central.reduce((a,c)=>a+c.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
 ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,size,true);ev.setUint32(16,offset,true);
 return new Blob([...parts,...central,end],{type:'application/hwp+zip'});
}
function hxPackage(title,section,plainText){
 const S=HWPX_SKELETON,iso=new Date().toISOString().replace(/\.\d+Z$/,'Z');
 const hpf=S.hpf.replace('<opf:title/>',`<opf:title>${hxEsc(title)}</opf:title>`).replace(/synthetic-fixture-author/g,'그랜드썬 컨설팅 대시보드')
  .replace(/(name="CreatedDate" content="text">)[^<]*/,`$1${iso}`).replace(/(name="ModifiedDate" content="text">)[^<]*/,`$1${iso}`);
 return hxZip([
  {name:'mimetype',data:'application/hwp+zip'},
  {name:'version.xml',data:S.version},
  {name:'Contents/header.xml',data:hxHeader()},
  {name:'Contents/section0.xml',data:section},
  {name:'Preview/PrvText.txt',data:plainText.slice(0,1000)},
  {name:'settings.xml',data:S.settings},
  {name:'META-INF/container.rdf',data:S.rdf},
  {name:'Contents/content.hpf',data:hpf},
  {name:'META-INF/container.xml',data:S.container},
  {name:'META-INF/manifest.xml',data:S.manifest}
 ]);
}
/* 현재 화면 → 회의자료(Blob). 테스트와 버튼이 같이 쓴다. */
function hxBuildView(root=document.getElementById('view')){
 const spec=hxReportOf(state.sect);if(!spec)throw new Error('이 화면은 한글 회의자료를 지원하지 않습니다.');
 const plan=hxPlan(hxCollect(root,spec),spec),{page,scale,blocks}=plan;
 const period=spec===HX_REPORTS.corpFunnel?(root.querySelector('.cf-period')?.innerText.trim()||`${DB.year}년`):`${DB.year}년 ${periodLabel()}`;
 const title=`문의 · 상담 | ${spec.name} — ${period}`;
 const basis=`그랜드썬 컨설팅 성과 대시보드 · 문의 접수월 기준 · ${v10Today()} 내려받음`;
 hxStyleReset(); // header.xml 은 이번 문서에 쓰인 글자 모양 · 바탕색만 담는다(hxRender 가 등록 → hxPackage 가 기록)
 const {section,plain}=hxRender(blocks,page,title,basis);
 return {title,spec,period,scale,estimateMm:hxEstimate(blocks,page,scale),pageMm:page.textHeight/HX_MM,blob:hxPackage(title,section,plain),section,blocks};
}
function hxDownload(){
 try{
  const {spec,period,blob}=hxBuildView();
  const name=`${period} 문의상담 ${spec.name} 회의자료.hwpx`.replace(/[\\/:*?"<>|·()]/g,' ').replace(/\s+/g,' ').trim();
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }catch(err){alert('한글 파일을 만들지 못했습니다: '+(err?.message||err));}
}
document.addEventListener('click',e=>{if(e.target.closest?.('#easyHwpxDownload'))hxDownload();});
