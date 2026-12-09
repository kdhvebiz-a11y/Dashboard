/* 한글 회의자료 내려받기 — 02 문의 · 상담의 「문의 · 미팅 전환」 「사업형태」 「법인별 문의미팅계약」. 2026-12-01.
   지금 화면에 보이는 표 · 카드 · 요약 문장 중 회의에 필요한 것만 골라 한글 문서로 만든다.
   - 내려받는 파일은 .hwp(아래 hxHwpBytes). 같은 블록으로 .hwpx 도 만들 수 있고(hxRender · hxPackage), .hwp 만들기가 실패할 때만 그것을 내려준다.
   - 글자는 인쇄해서 읽히도록 본문 · 표 모두 10pt 고정(2026-12-02). 2쪽을 넘으면 글자를 줄이지 않고 긴 표의 아래 줄부터 뺀다.
   - 색상 강조: 표 머리글(남색 바탕 · 흰 글씨), 합계 줄, 화면의 칸 바탕색(비율이 높은 칸 · 연도 색)과 글자색, ▲ 빨강 · ▼ 파랑.
   - 그래프는 그림 대신 같은 값의 표로(화면에 값 표가 이미 있으면 그 표만).
   - 버튼 · 선택 칩 · 접힌 상세 · 미팅 원장 · 막대만 있는 칸은 넣지 않는다.
   - 문서 뼈대(header.xml 등)는 한글이 저장한 빈 문서(python-hwpx Skeleton.hwpx, Apache-2.0)를 쓰고
     글자 모양 · 문단 모양 · 표 테두리만 덧붙인다. 압축 없이(stored) ZIP으로 묶는다. */
const HWPX_SKELETON=__HWPX_SKELETON__;
const HX_PARA={left:20,center:21,title:22,cellLeft:23,leftKeep:24}; // leftKeep = 왼쪽 정렬 + 「다음 문단과 함께」
/* 글자 크기(pt) · 줄 간격(%) — 본문 · 표 · 설명 모두 10pt. HX_SCALES 가 [1] 이라 글자는 줄어들지 않는다. */
const HX_PT={title:16,h2:12,text:10,note:10,cell:10,small:10,kpi:14}; // kpi = 맨 위 카드의 큰 숫자
const HX_LINE={text:135,cell:115};
const HX_SCALES=[1];
const HX_FILL=0.92; // 2쪽 높이의 92%까지만 채운다(줄바꿈 어림이 조금 빗나가도 3쪽으로 넘어가지 않게)
const HX_MIN_ROWS=5; // 표마다 본문은 적어도 이만큼 남긴다
const HX_PAD={x:283,y:283}; // 표 칸 안쪽 여백(HWPUNIT): 좌우 1mm · 위아래 1mm. 전에는 위아래 0.5mm 라 숫자가 테두리에 붙어 보였다 →
// 한글에서 칸을 고르고 Ctrl+↓ 한 번 누른 높이(줄마다 +1mm, 한 줄짜리 줄 4.5mm → 5.5mm)에 맞췄다(2026-12-02, 사용자 화면으로 잰 값).
/* 색상 강조 */
/* 색 설계(2026-12-02, 사용자 요청: 파란색 한 톤 대신 강조는 화려하게 · 눈에 잘 띄게). 근거:
   - 가독성은 색상(빨강 · 파랑…)보다 글자와 바탕의 밝기 차이가 좌우한다 → 모든 글자/바탕 조합을 명도 대비 4.5:1 이상으로(WCAG 2.1 AA, hxLegible 이 보장).
     (정혜헌 · 조경자 · 한광희 2006 「인지과학」: 밝기 차이가 클수록 · 밝은 바탕에 어두운 글자일수록 가독성 · 선호도가 높다. 색의 느낌은 글자보다 바탕에 넣는 편이 낫다.)
   - 그래서 강조는 「색 글자」가 아니라 「색 바탕 + 진한 굵은 글자」로 한다. 검정 글자 + 노랑 바탕이 가장 눈에 띈다.
   - 색 종류는 색각 이상이 있어도 구분되는 Okabe–Ito 팔레트(주황 · 하늘 · 청록 · 노랑 · 파랑 · 주홍 · 자주) 계열에서 고른다.
   구조(제목 · 표 머리글) = 남색, 강조 = 노랑 · 주황 · 주홍, 좋음 = 청록, 낮음 = 빨강, 중립(합계) = 회색. */
const HX_COLOR={ink:'#000000',sub:'#333333',note:'#555555',title:'#17365D',h2:'#17365D',accent:'#17365D',mark:'#E8590C',markYear:'#009E73',period:'#D9480F',kpi:'#C2410C',up:'#C92A2A',down:'#1864AB',
 headFill:'#17365D',totalFill:'#E9ECEF',onFill:'#FFF3BF',kpiFill:'#FFF4D6',
 max:'#FFE14D',min:'#FFD9CF',minInk:'#A3180B',rank1:'#C4EBD7',rank2:'#CFE6FA',heat:['#FFF1B8','#FFDD80','#FFC247']};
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
 let c=bg;for(let k=0;k<16&&hxContrast('#FFFFFF',c)<4.5;k++)c=hxDarken(c,0.92); // 흰 글씨가 4.5:1 이상 되도록 조금씩 어둡게
 return c;
}
/* 명도 대비(WCAG 2.1 상대 휘도) — 글자와 바탕의 밝기 차이. 4.5:1 이상이면 보통 크기 글자도 읽기 좋다. */
const hxRelLum=hex=>{const f=i=>{const v=parseInt(hex.slice(i,i+2),16)/255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};return 0.2126*f(1)+0.7152*f(3)+0.0722*f(5);};
const hxContrast=(a,b)=>{const x=hxRelLum(a),y=hxRelLum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};
const hxDarken=(hex,k)=>hxHex(parseInt(hex.slice(1,3),16)*k,parseInt(hex.slice(3,5),16)*k,parseInt(hex.slice(5,7),16)*k);
/* 글자색을 바탕(없으면 흰 종이)에서 4.5:1 이상이 되게 맞춘다: 진한 바탕이면 흰색, 아니면 같은 색을 어둡게 */
function hxLegible(color,fill){
 const bg=fill||'#FFFFFF';if(hxContrast(color,bg)>=4.5)return color;
 if(hxContrast('#FFFFFF',bg)>=4.5)return '#FFFFFF';
 let c=color;for(let k=0;k<14&&hxContrast(c,bg)<4.5;k++)c=hxDarken(c,0.88);
 return hxContrast(c,bg)>=4.5?c:'#000000';
}
/* 비율이 높을수록 진해지는 화면의 푸른 · 초록 바탕(열 지도) → 노랑~주황 3단계. 종이에서 남색 머리글과 섞이지 않고 진할수록 눈에 띈다. */
function hxHeat(bg){
 if(!bg)return '';const r=parseInt(bg.slice(1,3),16),g=parseInt(bg.slice(3,5),16),b=parseInt(bg.slice(5,7),16);
 if(Math.max(g,b)-r<16)return bg; // 따뜻한 색 · 회색은 그대로
 const strength=(255-r)/230;return HX_COLOR.heat[strength<0.18?0:strength<0.26?1:2]; // 화면 바탕은 16단계로 맞춰져 있다: 빨강 값 DD → 옅음, CC → 중간, BB 이하 → 진함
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
/* 화면별 보고서 구성: only = 넣을 패널 제목, rows = 표마다 최대 줄 수(합계 줄 제외, 0 = 그 패널의 표는 넣지 않음),
   cards:false = 맨 위 카드(큰 숫자) 표를 넣지 않음 — 문의 · 미팅 전환은 「마케팅 · 소개별 전환」 표의 마케팅 · 소개 · 합계 줄에 같은 숫자가 다 있다(2026-12-02 사용자 지정),
   first = 문서에서 맨 앞으로 올릴 패널(그 달 실적은 월별 추이 표보다 먼저 — 2026-12-02 사용자 지정. 화면 순서는 그대로) */
const HX_REPORTS={
 inquiry:{name:'문의 · 미팅 전환',orient:'auto',cards:false,skip:[/원장/],first:[/마케팅 · 소개별 전환/,/선택 기간 실적 비교/],rows:{'담당자':10}},
 /* 2026-12-09: 「사업형태」와 「법인별 문의미팅계약」을 한 화면으로 합쳤다 → 회의자료도 한 문서(가로). 접어 둔 사업형태 표는 만들 때 잠깐 펴서 읽는다. */
 bizType:{name:'사업형태 · 법인',orient:'landscape',only:[/한눈에 보는 경향/,/어디 문의에 집중할까/,/사업형태별 문의 · 미팅 · 계약/,/월별 건수 · 비율/,/연도별 사업형태 비율 비교/],rows:{'집중':0,'문의 · 미팅 · 계약':12}}
};
HX_REPORTS.corpFunnel=HX_REPORTS.bizType;
const hxReportOf=sect=>HX_REPORTS[sect==='meetCoh'?'inquiry':sect]||null;
const hxEsc=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/\t/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function hxCharPr(id,pt,color,bold){
 const seven=v=>`hangul="${v}" latin="${v}" hanja="${v}" japanese="${v}" other="${v}" symbol="${v}" user="${v}"`;
 return `<hh:charPr id="${id}" height="${Math.round(pt*100)}" textColor="${color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2"><hh:fontRef ${seven(0)}/><hh:ratio ${seven(100)}/><hh:spacing ${seven(0)}/><hh:relSz ${seven(100)}/><hh:offset ${seven(0)}/>${bold?'<hh:bold/>':''}<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/><hh:outline type="NONE"/><hh:shadow type="NONE" color="#C0C0C0" offsetX="10" offsetY="10"/></hh:charPr>`;
}
function hxParaPr(id,align,line,keep=0){
 const m=`<hh:margin><hc:intent value="0" unit="HWPUNIT"/><hc:left value="0" unit="HWPUNIT"/><hc:right value="0" unit="HWPUNIT"/><hc:prev value="0" unit="HWPUNIT"/><hc:next value="0" unit="HWPUNIT"/></hh:margin><hh:lineSpacing type="PERCENT" value="${line}" unit="HWPUNIT"/>`;
 return `<hh:paraPr id="${id}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="1" suppressLineNumbers="0" checked="0" textDir="LTR"><hh:align horizontal="${align}" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/><hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="BREAK_WORD" widowOrphan="0" keepWithNext="${keep?1:0}" keepLines="0" pageBreakBefore="0" lineWrap="BREAK"/><hh:autoSpacing eAsianEng="0" eAsianNum="0"/><hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">${m}</hp:case><hp:default>${m}</hp:default></hp:switch><hh:border borderFillIDRef="2" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>`;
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
 add('paraProperties',[hxParaPr(HX_PARA.left,'LEFT',HX_LINE.text),hxParaPr(HX_PARA.center,'CENTER',HX_LINE.cell),hxParaPr(HX_PARA.title,'LEFT',HX_LINE.text),hxParaPr(HX_PARA.cellLeft,'LEFT',HX_LINE.cell),hxParaPr(HX_PARA.leftKeep,'LEFT',HX_LINE.text,1)]);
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
 const cells=hxRowCellList(tr,inHead,rowCls);
 if(!inHead&&cells[0]?.kind==='total')cells.forEach(c=>{c.kind='total';}); // 첫 칸이 「합계」면 그 줄 전체가 합계 줄
 return cells;
}
function hxRowCellList(tr,inHead,rowCls){
 return [...tr.children].filter(td=>/^(TD|TH)$/.test(td.tagName)).map((td,ix)=>{
  const lines=hxLines(td),firstB=td.firstElementChild&&/^(B|STRONG)$/.test(td.firstElementChild.tagName);
  const kind=inHead?'head':/total|합계/.test(rowCls)||/^합계/.test(lines[0]||'')?'total':/cf-on/.test(rowCls)?'on':'';
  // 색상 강조: 칸(없으면 줄)의 바탕색, 글자색은 줄마다 그 글자를 담은 요소의 색(없으면 칸의 색)
  const hints=[...td.querySelectorAll('*')].filter(e=>!e.children.length).map(e=>({t:String(e.innerText||'').replace(/\s+/g,' ').trim(),c:hxInk(e)})).filter(h=>h.t&&h.c),own=hxInk(td);
  const ink=t=>(hints.find(h=>h.t===t||(h.t.length>=3&&t.includes(h.t)))||{}).c||own;
  // 강조 종류: 최고 · 최저 칸(easy-max/min), 1위 · 2위 배지가 든 칸
  const em=inHead?'':td.classList.contains('easy-max')?'max':td.classList.contains('easy-min')?'min':td.querySelector('.easy-rank-1')?'rank1':td.querySelector('.easy-rank-2')?'rank2':'';
  const cell=hxCell(lines.map((t,k)=>({t,b:k===0&&(firstB||(ix===0&&td.tagName==='TH')),c:ink(t)})),{cs:Number(td.colSpan)||1,rs:Number(td.rowSpan)||1,kind,align:ix===0&&!inHead?'left':'center',bg:hxBg(td)||hxBg(tr)});
  cell.em=em;return cell;
 });
}
function hxTableBlock(table,cap){
 const head=[...table.querySelectorAll(':scope>thead>tr')].map(tr=>hxRowCells(tr,true));
 const body=[...table.querySelectorAll(':scope>tbody>tr,:scope>tr')].filter(hxVisible).map(tr=>hxRowCells(tr,false));
 const isTotal=r=>r.some(c=>c.kind==='total'),spans=body.some(r=>r.some(c=>c.rs>1));
 const main=body.filter(r=>!isTotal(r)),tot=body.filter(isTotal);
 // 줄이 연도(2018년…)면 오래된 해부터, 월(1월…)이면 빼지 않는다 — 아래에서부터 빼면 가장 최근 자료가 사라진다
 const firsts=main.map(r=>r[0]?.lines[0]?.t||''),years=main.length>=3&&firsts.every(t=>/^\d{4}년/.test(t)),months=main.length>=3&&firsts.every(t=>/^\d{1,2}월/.test(t));
 // 본문 칸의 절반 넘게 같은 바탕색이면 줄무늬 · 표 바탕이지 강조가 아니다 → 뺀다(정말 강조한 칸만 색이 남게)
 const tint={},cells=main.flat().filter(c=>c.kind!=='on');cells.forEach(c=>{if(c.bg)tint[c.bg]=(tint[c.bg]||0)+1;});
 cells.forEach(c=>{if(c.bg&&tint[c.bg]>cells.length*0.5)c.bg='';});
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
/* 카드 한 장 → {label, value, notes[]}. 설명은 카드 안의 요소마다 한 줄씩 — 사용자가 정한 모양(2026-12-02):
   「전체 대비 81.2%」
   「마케팅 · 461 · 소개 · 50」
   한 요소 안의 조각은 전처럼 ' · ' 로 잇고, 요소가 바뀌면 줄을 바꾼다. 줄 묶음(<p> 여러 개)은 묶음마다 한 줄. */
function hxCardInfo(card){
 const kids=[...card.children].filter(c=>hxVisible(c)&&hxLines(c).length);
 const value=kids.find(c=>c.tagName==='STRONG')||kids[1],label=kids.find(c=>c!==value&&(c.tagName==='H3'||c.matches('.label')))||kids.find(c=>c!==value);
 const one=el=>hxLines(el).join(' · '),notes=[];
 kids.filter(c=>c!==value&&c!==label).forEach(el=>{
  const subs=[...el.children].filter(c=>hxVisible(c)&&hxLines(c).length);
  if(subs.length>=2&&subs.every(c=>/^(P|DIV|LI)$/.test(c.tagName)))subs.forEach(c=>notes.push(one(c)));
  else notes.push(one(el));
 });
 return {label:label?hxLines(label).join(' '):'',value:value?hxLines(value).join(' '):'',notes};
}
function hxCardsBlock(row){
 const cards=[...row.children].filter(c=>c.matches(HX_CARD)&&hxVisible(c));
 if(!cards.length)return null;
 const info=cards.map(hxCardInfo);
 return {type:'table',note:'',rows:[info.map(x=>hxCell(x.label,{kind:'head'})),info.map(x=>Object.assign(hxCell({t:x.value,b:true,c:HX_COLOR.kpi,pt:HX_PT.kpi}),{fill:HX_COLOR.kpiFill})),info.map(x=>hxCell(x.notes.map(t=>({t,s:true}))))]};
}
const HX_BLOCK=/^(DIV|P|SECTION|TABLE|UL|OL|H1|H2|H3|H4|DETAILS|SVG|svg)$/;
/* 한 해 전체를 월별로 보여 주는 표의 소제목은 앞에 연도를 붙인다(「2026년 월별 문의」) — 그 달 실적 표와 구분되게(2026-12-02 사용자 지정). 이미 연도가 있으면 그대로. */
const hxYearTitle=(title,year=typeof DB==='object'&&DB?DB.year:'')=>year&&/월별/.test(title)&&!/\d{4}년/.test(title)?`${year}년 ${title}`:title;
function hxCollect(root,spec){
 const out=[];
 const capFor=title=>{const hit=Object.entries(spec.rows||{}).find(([k])=>title.includes(k));return hit?hit[1]:30;};
 const walk=(list,ctx)=>{
  for(const ch of list){
   if(!hxVisible(ch))continue;
   if(!ch.matches(HX_CARD)&&[...ch.children].some(c=>c.matches?.(HX_CARD))){const b=spec.cards===false?null:hxCardsBlock(ch);if(b)out.push(b);continue;}
   if(ch.matches(HX_SKIP)||ch.tagName==='BUTTON')continue;
   if(ch.matches('section.v10-panel')){
    const h=ch.querySelector(':scope>h3'),n=ch.querySelector(':scope>.v10-note'),title=h?h.innerText.trim():'';
    if(spec.only&&!spec.only.some(rx=>rx.test(title)))continue;
    if(spec.skip&&spec.skip.some(rx=>rx.test(title)))continue;
    out.push({type:'h2',text:hxYearTitle(title)});
    if(n&&n.innerText.trim())out.push({type:'note',text:n.innerText.replace(/\s+/g,' ').trim()});
    const hasTable=!!ch.querySelector('table');
    walk([...ch.children].filter(c=>c!==h&&c!==n),{title,hasTable});
    continue;
   }
   if(ch.tagName==='TABLE'){const cap=capFor(ctx.title||'');if(cap!==0)out.push(hxTableBlock(ch,cap));continue;}
   if(ch.matches('svg.chart')){if(!ctx.hasTable){const b=hxChartBlock(ch);if(b)out.push(b);}continue;}
   if(ch.matches('ul,ol')){
    [...ch.children].forEach(li=>{if(!hxVisible(li))return;const l=hxLines(li);if(!l.length)return;
     const fb=li.firstElementChild,head=fb&&/^(B|STRONG)$/.test(fb.tagName)&&getComputedStyle(fb).display==='block';
     out.push(head&&l.length>1?{type:'li',head:l[0],text:l.slice(1).join(' ')}:{type:'li',head:'',text:l.join(' ')});});
    continue;
   }
   if(ch.matches('h2,h3,h4')){out.push({type:'h2',text:hxYearTitle(ch.innerText.trim())});continue;}
   const hasBlock=[...ch.children].some(c=>HX_BLOCK.test(c.tagName)||c.matches(HX_CARD));
   if(!hasBlock){if(spec.only&&!ctx.title&&!ch.matches('.cf-scope,.biz-scope'))continue;const l=hxLines(ch);if(l.length)out.push({type:ch.matches('.v10-note,.cf-scope,.biz-scope')?'note':'p',text:l.join(' ')});continue;}
   walk([...ch.children],ctx);
  }
 };
 walk([...root.children],{});
 return out;
}
/* 표는 통째로 다음 쪽으로 넘어가는데 그 위의 소제목 · 설명만 앞 쪽 끝에 남으면 안 된다(2026-12-02 사용자 지적: 「컨설팅 담당자 월별 실적」).
   소제목부터 표 바로 앞까지의 글에 「다음 문단과 함께」를 걸어 표와 같은 쪽에 놓이게 한다. 표가 없는 묶음도 소제목이 혼자 남지 않게 다음 글과 묶는다. */
function hxMarkKeep(blocks){
 blocks.forEach((b,i)=>{
  if(b.type==='table'){b.keep=false;return;}
  let j=i+1;while(j<blocks.length&&blocks[j].type!=='table'&&blocks[j].type!=='h2')j++;
  b.keep=(j<blocks.length&&blocks[j].type==='table')||(b.type==='h2'&&i+1<blocks.length&&blocks[i+1].type!=='h2');
 });
 return blocks;
}
/* 소제목(h2)으로 시작하는 묶음 단위로, spec.first 에 맞는 묶음을 첫 소제목 앞(= 맨 위 카드 바로 다음)으로 옮긴다 */
function hxReorder(blocks,spec,period=''){
 // 소제목 앞 ■ 색: 연도로 시작하는 제목(한 해 전체) = 청록, 그 밖(그 달 · 선택 기간) = 주황 — 범위가 바뀌는 곳이 눈에 띄게(2026-12-02 사용자 지정)
 blocks.forEach(b=>{if(b.type==='h2')b.scope=/^\d{4}년/.test(b.text)?'year':'';});
 if(!spec.first||!spec.first.length)return blocks;
 const at=blocks.findIndex(b=>b.type==='h2');if(at<0)return blocks;
 const lead=blocks.slice(0,at),groups=[];blocks.slice(at).forEach(b=>{if(b.type==='h2')groups.push([b]);else groups[groups.length-1].push(b);});
 const rank=g=>{const k=spec.first.findIndex(rx=>rx.test(g[0].text));return k<0?Infinity:k;};
 const up=groups.filter(g=>rank(g)!==Infinity).sort((a,b)=>rank(a)-rank(b)),rest=groups.filter(g=>rank(g)===Infinity);
 // 위로 올린 묶음은 그 달(선택 기간) 실적 → 제목 앞에 기간을 붙인다: 「11월 마케팅 · 소개별 전환」
 if(period)up.forEach(g=>{if(!g[0].text.startsWith(period)){g[0].text=period+' '+g[0].text;g[0].scope='';}});
 return [...lead,...up.flat(),...rest.flat()];
}
/* ---------- 높이 어림(mm) → 2쪽에 맞는 글자 배율 ---------- */
/* 글자 폭(글자 크기 = 1). 한글의 맑은 고딕 화면에서 잰 값에 맞췄다: 한글 · 기호 1, 빈칸 0.5, 숫자 · 영문 0.55~0.7, 문장 부호 0.4 (조금 넉넉하게) */
const hxCharEm=ch=>ch===' '?0.5:/[0-9a-z]/.test(ch)?0.58:/[A-Z%]/.test(ch)?0.75:/[.,:;'|!()\[\]\-\/·]/.test(ch)?0.4:ch<'\u0080'?0.65:1;
const hxTextMm=(t,pt)=>[...String(t)].reduce((a,ch)=>a+hxCharEm(ch),0)*pt*0.3528;
const hxLinesFor=(t,pt,widthMm)=>Math.max(1,Math.ceil(hxTextMm(t,pt)/Math.max(widthMm,5)));
/* 열 폭. need = 열에서 가장 긴 줄의 폭 + 좌우 여백, min = 가장 긴 낱말(빈칸으로 못 끊는 덩어리)의 폭 + 여백.
   - 표 폭이 넉넉하면 need 비율대로 넓힌다(줄바꿈 없음).
   - 모자라면 열마다 min 은 지키고 남는 폭만 (need - min) 비율로 나눈다 → 「전체 사업 문의」는 빈칸에서 두 줄이 되어도 「기간」「12월」「김세종」은 글자 중간에서 꺾이지 않는다.
   - min 의 합도 표 폭을 넘으면 min 비율로 줄인다. */
function hxColumnWidths(rows,C,W){
 const pad=2*HX_PAD.x/HX_MM+0.9,need=Array(C).fill(4+pad),min=Array(C).fill(4+pad);
 rows.forEach(row=>row.forEach(cell=>{if(cell.cs!==1)return;const k=cell.kind==='head'||cell.kind==='total'||cell.em?1.06:1;
  cell.lines.forEach(l=>{const pt=l.pt||HX_PT.cell,f=l.b?1.06:k;
   need[cell.c]=Math.max(need[cell.c],Math.min(hxTextMm(l.t,pt)*f+pad,62));
   min[cell.c]=Math.max(min[cell.c],Math.min(Math.max(0,...String(l.t).split(' ').map(w=>hxTextMm(w,pt)))*f+pad,62));});}));
 const sum=a=>a.reduce((x,y)=>x+y,0),Wmm=W/HX_MM,N=sum(need),M=sum(min);
 const mm=N<=Wmm?need.map(n=>n*Wmm/N):M>=Wmm?min.map(n=>n*Wmm/M):min.map((n,c)=>n+(need[c]-n)*(Wmm-M)/(N-M));
 const widths=mm.map(n=>Math.floor(n*HX_MM));widths[C-1]+=W-sum(widths);
 return widths;
}
function hxEstimate(blocks,page,scale){
 const W=page.textWidth/HX_MM,lh=(pt,line)=>pt*scale*0.3528*line/100,pad=2*HX_PAD.y/HX_MM;
 // 한글의 표 줄 높이 = 글자 높이 + (줄 수-1) × 줄 간격 + 위아래 여백(사용자 화면에서 잰 값: 10pt 한 줄 4.5mm, 두 줄 8.7mm, 여백 0.5mm 일 때) → 마지막 줄의 줄 간격 여분(slack)은 뺀다
 const slack=HX_PT.cell*scale*0.3528*(HX_LINE.cell-100)/100;
 let mm=lh(HX_PT.title,HX_LINE.text)*hxLinesFor('x',HX_PT.title*scale,W)+lh(HX_PT.note,HX_LINE.text);
 blocks.forEach(b=>{
  if(b.type==='h2')mm+=lh(HX_PT.text,HX_LINE.text)*0.6+lh(HX_PT.h2,HX_LINE.text)*hxLinesFor(b.text,HX_PT.h2*scale,W);
  else if(b.type==='note'||b.type==='p'||b.type==='li'){const pt=b.type==='note'?HX_PT.note:HX_PT.text;mm+=lh(pt,HX_LINE.text)*hxLinesFor((b.head||'')+' '+b.text,pt*scale,W);}
  else if(b.type==='table'){
   const lay=hxLayoutCells(b.rows);if(!lay.C)return;
   const widths=hxColumnWidths(b.rows,lay.C,page.textWidth).map(w=>w/HX_MM-2);
   b.rows.forEach(row=>{let h=0;row.forEach(cell=>{if(cell.rs>1)return;const w=widths.slice(cell.c,cell.c+cell.cs).reduce((a,x)=>a+x+2,-2);
    const t=cell.lines.reduce((a,l,ix)=>{const pt=(ix||l.s?HX_PT.small:HX_PT.cell)*scale;return a+lh(ix||l.s?HX_PT.small:HX_PT.cell,HX_LINE.cell)*hxLinesFor(l.t,pt,w);},0)||lh(HX_PT.cell,HX_LINE.cell);
    h=Math.max(h,t-slack+pad);});mm+=h||lh(HX_PT.cell,HX_LINE.cell)-slack+pad;});
   mm+=1.5+(b.note?lh(HX_PT.note,HX_LINE.text):0);
  }
 });
 return mm;
}
function hxFitScale(blocks,page,pages=2){
 const limit=pages*(page.textHeight/HX_MM)*HX_FILL;
 return HX_SCALES.find(s=>hxEstimate(blocks,page,s)<=limit)||HX_SCALES[HX_SCALES.length-1];
}
/* 쪽 수 어림. 표는 「글자처럼 취급」이라 쪽 끝에서 나뉘지 않고 통째로 다음 쪽으로 넘어가고(사용자 화면에서 확인),
   그 앞에 묶인 소제목 · 설명(hxMarkKeep)도 같이 간다 → 묶음이 남은 자리에 안 들어가면 다음 쪽에서 시작하는 것으로 센다(빈 자리가 생긴다). */
function hxPageCount(blocks,page,scale=1){
 const base=hxEstimate([],page,scale),H=page.textHeight/HX_MM*HX_FILL,units=[];let cur=[];
 hxMarkKeep(blocks).forEach(b=>{cur.push(b);if(!b.keep){units.push(cur);cur=[];}});if(cur.length)units.push(cur);
 let pages=1,y=base;
 units.forEach(u=>{const h=hxEstimate(u,page,scale)-base;if(y+h>H&&y>base+0.01){pages++;y=0;}y+=h;while(y>H){pages++;y-=H;}});
 return pages;
}
/* 쪽 방향(auto면 세로 · 가로 중 빠지는 줄이 적은 쪽)을 정하고, 2쪽을 넘으면 글자는 그대로 두고 긴 표부터 한 줄씩 뺀다 */
function hxPlan(blocks,spec,pages=2){
 const tries=(spec.orient==='auto'?['portrait','landscape']:[spec.orient||'portrait']).map(orient=>{
  const page=hxPage(orient),list=JSON.parse(JSON.stringify(blocks));
  let scale=hxFitScale(list,page,pages),guard=400;
  while(hxPageCount(list,page,scale)>pages&&guard--){
   const t=list.filter(b=>b.type==='table'&&b.trim&&b.rows.length-b.head-b.total>HX_MIN_ROWS).sort((a,b)=>(b.rows.length-b.head-b.total)-(a.rows.length-a.head-a.total))[0];
   if(!t||!hxTrim(t))break;
  }
  return {page,scale,blocks:list,hidden:list.reduce((a,b)=>a+(b.hidden||0),0)};
 });
 return tries.sort((a,b)=>b.scale-a.scale||a.hidden-b.hidden)[0];
}
/* 칸 모양(.hwpx · .hwp 공통).
   바탕: 머리글 = 남색(화면에서 연도 · 법인 색을 쓰는 머리글은 그 색) / 합계 = 회색 / 최고 = 노랑 · 최저 = 연한 빨강 / 1위 = 청록 · 2위 = 하늘 /
         비율 열 지도 = 노랑~주황 / 지금 보는 줄 = 연노랑 / 그 밖 = 화면의 칸 바탕색.
   글자: 강조 칸은 굵게, ▲ 빨강 · ▼ 파랑, 화면의 글자색 — 어느 경우든 바탕과 4.5:1 이상(hxLegible). */
function hxCellLook(cell){
 const head=cell.kind==='head',total=cell.kind==='total',em=cell.em||'';
 const headInk=head&&!cell.bg?cell.lines.map(l=>l.c).find(Boolean):''; // 법인 이름처럼 색 글씨인 머리글 → 그 색을 바탕으로
 const fill=head?hxHeadFill(cell.bg||headInk):total?HX_COLOR.totalFill:em?HX_COLOR[em]:(cell.fill||hxHeat(cell.bg)||(cell.kind==='on'?HX_COLOR.onFill:''));
 const lines=(cell.lines.length?cell.lines:[{t:''}]).map((l,ix)=>{
  const sub=!!(ix||l.s),bold=head||total||!!em||!!l.b;
  const want=head?'#FFFFFF':/^[▲△]/.test(l.t)?HX_COLOR.up:/^[▼▽]/.test(l.t)?HX_COLOR.down:em==='min'?HX_COLOR.minInk:em?HX_COLOR.ink:(l.c||(sub&&!bold?HX_COLOR.sub:HX_COLOR.ink));
  return {t:l.t,pt:l.pt||(sub?HX_PT.small:HX_PT.cell),bold,color:hxLegible(want,fill)};
 });
 return {fill,lines};
}
/* 제목 「문의 · 상담 | 사업형태 — 2026년 11월」 → 앞부분(남색) + 기간(주홍) */
function hxTitleParts(title){const at=String(title).lastIndexOf(' — ');return at<0?{main:String(title),period:''}:{main:title.slice(0,at+3),period:title.slice(at+3)};}
/* ---------- 블록 → section0.xml ---------- */
function hxRender(blocks,page,title,basis){
 let pid=1,oid=1000;const parts=[],plain=[title,basis];
 const C={text:hxCharId(HX_PT.text,HX_COLOR.ink,0),head:hxCharId(HX_PT.text,HX_COLOR.accent,1),note:hxCharId(HX_PT.note,HX_COLOR.note,0),h2:hxCharId(HX_PT.h2,HX_COLOR.h2,1),title:hxCharId(HX_PT.title,HX_COLOR.title,1),
  period:hxCharId(HX_PT.title,HX_COLOR.period,1),mark2:hxCharId(HX_PT.h2,HX_COLOR.mark,1),markYear:hxCharId(HX_PT.h2,HX_COLOR.markYear,1),mark:hxCharId(HX_PT.text,HX_COLOR.mark,1)};
 const para=(runs,paraId=HX_PARA.left)=>`<hp:p id="${pid++}" paraPrIDRef="${paraId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">${runs.map(([t,c])=>`<hp:run charPrIDRef="${c}">${t===''?'<hp:t/>':`<hp:t>${hxEsc(t)}</hp:t>`}</hp:run>`).join('')}</hp:p>`;
 const table=b=>{
  const rows=b.rows,lay=hxLayoutCells(rows);if(!lay.C)return '';
  const widths=hxColumnWidths(rows,lay.C,page.textWidth),rowH=282;
  const trs=rows.map((row,r)=>`<hp:tr>${row.map(cell=>{
   const w=widths.slice(cell.c,cell.c+cell.cs).reduce((a,x)=>a+x,0),look=hxCellLook(cell),bf=hxFillId(look.fill);
   const ps=look.lines.map(l=>para([[l.t,hxCharId(l.pt,l.color,l.bold)]],cell.align==='left'?HX_PARA.cellLeft:HX_PARA.center)).join('');
   return `<hp:tc name="" header="${cell.kind==='head'?1:0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${ps}</hp:subList><hp:cellAddr colAddr="${cell.c}" rowAddr="${r}"/><hp:cellSpan colSpan="${cell.cs}" rowSpan="${cell.rs}"/><hp:cellSz width="${w}" height="${rowH*cell.rs}"/><hp:cellMargin left="${HX_PAD.x}" right="${HX_PAD.x}" top="${HX_PAD.y}" bottom="${HX_PAD.y}"/></hp:tc>`;
  }).join('')}</hp:tr>`).join('');
  const repeat=rows[0].every(c=>c.kind==='head')?1:0;
  plain.push(rows.map(row=>row.map(c=>c.lines.map(l=>l.t).join(' ')).join(' | ')).join('\n'));
  return `<hp:p id="${pid++}" paraPrIDRef="${HX_PARA.left}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${C.text}"><hp:tbl id="${oid++}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="${repeat}" rowCnt="${lay.R}" colCnt="${lay.C}" cellSpacing="0" borderFillIDRef="${hxFillId('')}" noAdjust="0"><hp:sz width="${page.textWidth}" widthRelTo="ABSOLUTE" height="${rowH*lay.R}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="${HX_PAD.x}" right="${HX_PAD.x}" top="${HX_PAD.y}" bottom="${HX_PAD.y}"/>${trs}</hp:tbl></hp:run></hp:p>`;
 };
 parts.push(para([[basis,C.note]]));
 blocks.forEach(b=>{
  const shape=b.keep?HX_PARA.leftKeep:HX_PARA.left; // 표 앞의 소제목 · 설명은 표와 같은 쪽에(hxMarkKeep)
  if(b.type==='h2'){parts.push(para([['',C.note]]));parts.push(para([['■ ',b.scope==='year'?C.markYear:C.mark2],[b.text,C.h2]],shape));plain.push(b.text);}
  else if(b.type==='note'){parts.push(para([[b.text,C.note]],shape));plain.push(b.text);}
  else if(b.type==='p'){parts.push(para([[b.text,C.text]],shape));plain.push(b.text);}
  else if(b.type==='li'){parts.push(para(b.head?[['▪ ',C.mark],[b.head+'  ',C.head],[b.text,C.text]]:[['▪ ',C.mark],[b.text,C.text]],shape));plain.push(b.head+' '+b.text);}
  else if(b.type==='table'){parts.push(table(b));if(b.note)parts.push(para([[b.note,C.note]]));}
 });
 const tt=hxTitleParts(title);
 const sk=HWPX_SKELETON.section,open=sk.slice(0,sk.indexOf('<hp:p ')),sec=sk.slice(sk.indexOf('<hp:secPr'),sk.indexOf('</hp:ctrl>')+'</hp:ctrl>'.length)
  .replace(/landscape="WIDELY"/,`landscape="${page.landscape?'NARROWLY':'WIDELY'}"`)
  .replace(/<hp:margin [^>]*\/>/,`<hp:margin header="0" footer="0" gutter="0" left="${page.margin}" right="${page.margin}" top="${page.margin}" bottom="${page.margin}"/>`);
 const first=`<hp:p id="0" paraPrIDRef="${HX_PARA.title}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${C.title}">${sec}</hp:run><hp:run charPrIDRef="${C.title}"><hp:t>${hxEsc(tt.main)}</hp:t></hp:run>${tt.period?`<hp:run charPrIDRef="${C.period}"><hp:t>${hxEsc(tt.period)}</hp:t></hp:run>`:''}</hp:p>`;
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
/* ---------- 블록 → 한글 5.0(.hwp) ----------
   .hwpx 는 한글 버전에 따라 「상위 버전에서 작성한 문서」 안내가 떠서, 내려받기는 .hwp 로 한다(2026-12-02).
   영업회의 자료가 쓰는 양식 파일(SM_HWP_TEMPLATE, 사용자의 한글에서 저장한 문서)을 뼈대로 쓴다 — hwp-fill.js 의 CFB · 레코드 도구를 그대로 쓴다.
   - DocInfo: 양식의 글자 모양 · 문단 모양을 본떠 필요한 것만 덧붙이고(크기 · 굵기 · 색 / 정렬 · 줄 간격), 테두리/배경을 새로 만든 뒤 ID_MAPPINGS 개수를 고친다.
   - 본문: 양식의 첫 문단(구역 · 단 정의, 쪽 설정)만 남기고 나머지는 블록에서 새로 만든다. 줄 배치(LINE_SEG)는 한 줄만 적는다 — 한글이 열면서 다시 배치한다.
   레코드 배치(양식 파일로 확인): PARA_HEADER 24바이트 = 글자 수 · 제어 마스크 · 문단 모양 · 스타일 · 나눔 · 글자 모양 수 · 범위 태그 수 · 줄 수 · 인스턴스;
   표 = 문단(제어문자 11 'tbl ') → CTRL_HEADER 46 → TABLE(속성 · 줄 · 칸 · 여백 · 줄마다 칸 수 · 테두리) → 칸마다 LIST_HEADER 47(문단 수 · 속성 · 칸 · 줄 · 합친 칸 · 폭 · 높이 · 여백 · 테두리 · 폭) + 문단들. */
const hxU16=(d,o,v)=>{d[o]=v&255;d[o+1]=(v>>>8)&255;};
const hxLE32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255],hxLE16=v=>[v&255,(v>>>8)&255];
const hxColorRef=hex=>(parseInt(hex.slice(1,3),16)|(parseInt(hex.slice(3,5),16)<<8)|(parseInt(hex.slice(5,7),16)<<16))>>>0; // COLORREF = 0x00BBGGRR
const HX_PNG_1PX='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
async function hxHwpBytes(blocks,page,title,basis,plain){
 if(typeof SM_HWP_TEMPLATE!=='string'||!/^0M8R4KGxGuE/.test(SM_HWP_TEMPLATE))throw Error('한글 양식(뼈대)이 아직 배포되지 않았습니다.');
 const doc=cfbRead(hwpB64(SM_HWP_TEMPLATE)),entry=path=>{const e=doc.entries.find(x=>x.path===path);if(!e)throw Error('양식에 '+path+' 이(가) 없습니다.');return e;};
 if(!(hwpU32(entry('FileHeader').data,36)&1))throw Error('압축하지 않은 양식은 쓸 수 없습니다.');
 const info=hwpRecords(await hwpInflate(entry('DocInfo').data)),src=hwpRecords(await hwpInflate(entry('BodyText/Section0').data));
 const T={DOC:16,ID:17,FACE:19,BF:20,CS:21,PS:25,PAGE:73};
 const idmap=info.find(r=>r.tag===T.ID);if(!idmap||idmap.data.length<56)throw Error('양식의 ID_MAPPINGS 를 읽지 못했습니다.');
 const count=ix=>hwpU32(idmap.data,ix*4),base={fill:count(8),char:count(9),para:count(13)};
 const of=tag=>info.filter(r=>r.tag===tag);
 if(of(T.BF).length!==base.fill||of(T.CS).length!==base.char||of(T.PS).length!==base.para)throw Error('양식의 글자 · 문단 모양 개수가 맞지 않습니다.');
 // 본뜰 원본: 맑은 고딕 · 보통 글자 모양, 왼쪽 정렬 · 여백 없는 문단 모양
 const faceName=r=>{const n=hwpU16(r.data,1);let t='';for(let k=0;k<n;k++)t+=String.fromCharCode(hwpU16(r.data,3+k*2));return t;};
 const gothic=of(T.FACE).slice(0,count(1)).findIndex(r=>faceName(r)==='맑은 고딕');
 const csProto=of(T.CS).find(r=>r.data.length>=72&&hwpU16(r.data,0)===gothic&&hwpU32(r.data,46)===0)||of(T.CS).find(r=>r.data.length>=72);
 const psProto=of(T.PS).find(r=>r.data.length>=54&&hwpU32(r.data,0)===4&&![4,8,12,16,20].some(o=>hwpU32(r.data,o)))||of(T.PS).find(r=>r.data.length>=54);
 if(!csProto||!psProto)throw Error('양식에서 본뜰 글자 · 문단 모양을 찾지 못했습니다.');
 // 쓰이는 모양만 등록(번호는 양식에 있던 것 다음부터 — 테두리/배경은 1부터 세므로 +1)
 const reg={chars:new Map(),fills:new Map(),paras:new Map()};
 const charId=(pt,color,bold)=>{const k=[pt,color,bold?1:0].join('|');if(!reg.chars.has(k))reg.chars.set(k,base.char+reg.chars.size);return reg.chars.get(k);};
 const fillId=fill=>{const k=fill||'';if(!reg.fills.has(k))reg.fills.set(k,base.fill+1+reg.fills.size);return reg.fills.get(k);};
 const paraId=(align,line,keep=0)=>{const k=[align,line,keep?1:0].join('|');if(!reg.paras.has(k))reg.paras.set(k,base.para+reg.paras.size);return reg.paras.get(k);};
 const P={left:paraId('left',HX_LINE.text),center:paraId('center',HX_LINE.cell),cellLeft:paraId('left',HX_LINE.cell),leftKeep:paraId('left',HX_LINE.text,1)};
 const C={text:charId(HX_PT.text,HX_COLOR.ink,0),head:charId(HX_PT.text,HX_COLOR.accent,1),note:charId(HX_PT.note,HX_COLOR.note,0),h2:charId(HX_PT.h2,HX_COLOR.h2,1),title:charId(HX_PT.title,HX_COLOR.title,1),
  period:charId(HX_PT.title,HX_COLOR.period,1),mark2:charId(HX_PT.h2,HX_COLOR.mark,1),markYear:charId(HX_PT.h2,HX_COLOR.markYear,1),mark:charId(HX_PT.text,HX_COLOR.mark,1)};
 const clean=t=>String(t??'').replace(/[\u0000-\u001f]/g,' ');
 const lineSeg=(pt,line,width,height)=>{const h=height||Math.round(pt*100);return new Uint8Array([...hxLE32(0),...hxLE32(0),...hxLE32(h),...hxLE32(h),...hxLE32(Math.round(h*0.85)),...hxLE32(Math.round(pt*(line-100))),...hxLE32(0),...hxLE32(width),...hxLE32(0x00060000)]);};
 // 문단 하나 = PARA_HEADER + (글이 있으면) PARA_TEXT + 글자 모양 + 줄 배치. runs = [[글, 글자 모양 번호], …]
 const para=(runs,shape,level,width,pt=HX_PT.text,line=HX_LINE.text)=>{
  const parts=runs.map(([t,c])=>[clean(t),c]).filter(([t])=>t.length),text=parts.map(([t])=>t).join(''),shapes=[];let pos=0;
  (parts.length?parts:[['',runs[0][1]]]).forEach(([t,c])=>{shapes.push(...hxLE32(pos),...hxLE32(c));pos+=t.length;});
  const head=new Uint8Array(24);hwpSetU32(head,0,text.length+1);hxU16(head,8,shape);hxU16(head,12,shapes.length/8);hxU16(head,16,1);hwpSetU32(head,18,level?0x80000000:0);
  const out=[{tag:HWP_TAG.PARA_HEADER,level,data:head}];
  if(text.length)out.push({tag:HWP_TAG.PARA_TEXT,level:level+1,data:hwpConcat([hwpEncode(text),new Uint8Array([13,0])])});
  out.push({tag:HWP_TAG.CHAR_SHAPE,level:level+1,data:new Uint8Array(shapes)},{tag:HWP_TAG.LINE_SEG,level:level+1,data:lineSeg(pt,line,width)});
  return out;
 };
 let zorder=1,instance=0x5a000001+Math.floor(Math.random()*0x00ffffff);
 const table=b=>{
  const rows=b.rows,lay=hxLayoutCells(rows);if(!lay.C)return [];
  const widths=hxColumnWidths(rows,lay.C,page.textWidth),lineH=Math.round(HX_PT.cell*HX_LINE.cell);
  // 줄 높이 어림: 글자 높이 + (줄 수-1) × 줄 간격 + 위아래 여백(한글이 열면서 다시 잰다)
  const rowH=rows.map(row=>Math.max(1,...row.filter(c=>c.rs===1).map(c=>c.lines.length))*lineH-(lineH-HX_PT.cell*100)+HX_PAD.y*2+(row.some(c=>c.lines.some(l=>l.pt>HX_PT.cell))?(HX_PT.kpi-HX_PT.cell)*100:0)),total=rowH.reduce((a,x)=>a+x,0);
  const head=new Uint8Array(24);hwpSetU32(head,0,9);hwpSetU32(head,4,0x800);hxU16(head,8,P.left);hxU16(head,12,1);hxU16(head,16,1);
  const out=[{tag:HWP_TAG.PARA_HEADER,level:0,data:head},
   {tag:HWP_TAG.PARA_TEXT,level:1,data:new Uint8Array([11,0,0x20,0x6c,0x62,0x74,0,0,0,0,0,0,0,0,11,0,13,0])},
   {tag:HWP_TAG.CHAR_SHAPE,level:1,data:new Uint8Array([...hxLE32(0),...hxLE32(C.text)])},
   {tag:HWP_TAG.LINE_SEG,level:1,data:lineSeg(HX_PT.text,HX_LINE.text,page.textWidth,total)},
   // 'tbl ' · 속성(글자처럼 취급) · 세로/가로 위치 · 폭 · 높이 · 순서 · 바깥 여백 4 · 인스턴스 · 쪽 나눔 방지 · 설명 길이
   {tag:HWP_TAG.CTRL_HEADER,level:1,data:new Uint8Array([0x20,0x6c,0x62,0x74,...hxLE32(0x082a2311),...hxLE32(0),...hxLE32(0),...hxLE32(page.textWidth),...hxLE32(total),...hxLE32(zorder++),...hxLE16(0),...hxLE16(0),...hxLE16(0),...hxLE16(0),...hxLE32(instance++),...hxLE32(0),...hxLE16(0)])},
   // 속성(셀 단위로 쪽 나눔) · 줄 수 · 칸 수 · 칸 사이 · 안쪽 여백 4 · 줄마다 칸 수 · 테두리/배경 · 영역 속성 수
   {tag:HWP_TAG.TABLE,level:2,data:new Uint8Array([...hxLE32(0x06000005),...hxLE16(lay.R),...hxLE16(lay.C),...hxLE16(0),...hxLE16(HX_PAD.x),...hxLE16(HX_PAD.x),...hxLE16(HX_PAD.y),...hxLE16(HX_PAD.y),...rows.flatMap(row=>hxLE16(row.length)),...hxLE16(fillId('')),...hxLE16(0)])}];
  rows.forEach((row,r)=>row.forEach(cell=>{
   const w=widths.slice(cell.c,cell.c+cell.cs).reduce((a,x)=>a+x,0),h=rowH.slice(r,r+cell.rs).reduce((a,x)=>a+x,0),look=hxCellLook(cell);
   const lh=new Uint8Array(47);hwpSetU32(lh,0,look.lines.length);hwpSetU32(lh,4,0x20);hxU16(lh,8,cell.c);hxU16(lh,10,r);hxU16(lh,12,cell.cs);hxU16(lh,14,cell.rs);hwpSetU32(lh,16,w);hwpSetU32(lh,20,h);
   hxU16(lh,24,HX_PAD.x);hxU16(lh,26,HX_PAD.x);hxU16(lh,28,HX_PAD.y);hxU16(lh,30,HX_PAD.y);hxU16(lh,32,fillId(look.fill));hwpSetU32(lh,34,w);
   out.push({tag:HWP_TAG.LIST_HEADER,level:2,data:lh});
   look.lines.forEach(l=>out.push(...para([[l.t,charId(l.pt,l.color,l.bold)]],cell.align==='left'?P.cellLeft:P.center,2,Math.max(283,w-HX_PAD.x*2),l.pt,HX_LINE.cell)));
  }));
  return out;
 };
 // 첫 문단: 양식의 구역 · 단 정의를 그대로 두고 쪽 여백 · 방향과 제목만 바꾼다
 const first=hwpParagraphs(src)[0];if(!first||first.start!==0)throw Error('양식의 첫 문단을 읽지 못했습니다.');
 const recs=src.slice(first.start,first.end).map(r=>({tag:r.tag,level:r.level,data:r.data.slice()}));
 const pageDef=recs.find(r=>r.tag===T.PAGE);if(!pageDef||pageDef.data.length<40)throw Error('양식에 쪽 정의가 없습니다.');
 [8,12,16,20].forEach(o=>hwpSetU32(pageDef.data,o,page.margin));[24,28,32].forEach(o=>hwpSetU32(pageDef.data,o,0)); // 왼 · 오른 · 위 · 아래 = 12mm, 머리말 · 꼬리말 · 제본 = 0
 hwpSetU32(pageDef.data,36,((hwpU32(pageDef.data,36)&~1)|(page.landscape?1:0))>>>0); // bit 0 = 용지 방향(가로)
 const tt=hxTitleParts(clean(title));
 hwpSetParaText(recs,hwpParagraphs(recs)[0],tt.main+tt.period);
 const firstText=recs.find(r=>r.tag===HWP_TAG.PARA_TEXT&&r.level===1),firstShape=recs.find(r=>r.tag===HWP_TAG.CHAR_SHAPE&&r.level===1);if(!firstText||!firstShape)throw Error('양식 첫 문단에 글 · 글자 모양이 없습니다.');
 // 글자 모양 위치는 문단 안의 글자 순번(구역 · 단 정의 제어문자 포함) — 기간은 제목 끝에서 거꾸로 센다(끝의 문단 끝 문자 1개 제외)
 const periodAt=firstText.data.length/2-1-tt.period.length,shapes=tt.period?[...hxLE32(0),...hxLE32(C.title),...hxLE32(periodAt),...hxLE32(C.period)]:[...hxLE32(0),...hxLE32(C.title)];
 firstShape.data=new Uint8Array(shapes);hxU16(recs[0].data,8,P.left);hxU16(recs[0].data,12,shapes.length/8);
 // 표 밖의 문단은 한글이 줄을 다시 나누지 않는다(줄 배치를 한 줄로 적어 두면 긴 글이 한 줄에 눌려 겹친다 — 2026-12-02 사용자 화면에서 확인. 표 칸 안은 다시 나눈다).
 // 그래서 긴 글은 여기서 줄을 나눠 줄마다 한 문단으로 쓴다. 폭은 조금 넉넉하게 잡아(97%) 눌리지 않게 한다.
 const W=page.textWidth,text=(runs,pt=HX_PT.text,keep=false,hang='')=>hxWrapRuns(runs.map(([t,c])=>[clean(t),c]),W/HX_MM*0.97,pt,hang).forEach(line=>recs.push(...para(line,keep?P.leftKeep:P.left,0,W,pt)));
 text([[basis,C.note]],HX_PT.note);
 blocks.forEach(b=>{
  if(b.type==='h2'){text([['',C.note]],HX_PT.note);text([['■ ',b.scope==='year'?C.markYear:C.mark2],[b.text,C.h2]],HX_PT.h2,b.keep);}
  else if(b.type==='note')text([[b.text,C.note]],HX_PT.note,b.keep);
  else if(b.type==='p')text([[b.text,C.text]],HX_PT.text,b.keep);
  else if(b.type==='li')text(b.head?[['▪ ',C.mark],[b.head+'  ',C.head],[b.text,C.text]]:[['▪ ',C.mark],[b.text,C.text]],HX_PT.text,b.keep,'   '); // 이어지는 줄은 글머리 뒤에 맞춰 들여 쓴다
  else if(b.type==='table'){recs.push(...table(b));if(b.note)text([[b.note,C.note]],HX_PT.note);}
 });
 hwpFixListCounts(recs); // 칸마다 문단 수 · 목록의 마지막 문단 표시
 // DocInfo: 덧붙인 모양 기록 + 개수 고치기 + 커서 위치 초기화(없는 문단을 가리키지 않게)
 const line=[1,1,...hxLE32(hxColorRef('#8C99A8'))]; // 실선 · 0.12mm · 회색
 const made={
  [T.BF]:[...reg.fills.keys()].map(k=>({tag:T.BF,level:of(T.BF)[0].level,data:new Uint8Array([0,0,...line,...line,...line,...line,1,0,0,0,0,0,...(k?[1,0,0,0,...hxLE32(hxColorRef(k)),0,0,0,0,255,255,255,255,0,0,0,0,0]:[0,0,0,0,0,0,0,0])])})),
  [T.CS]:[...reg.chars.keys()].map(k=>{const [pt,color,bold]=k.split('|'),d=csProto.data.slice();hwpSetU32(d,42,Math.round(Number(pt)*100));hwpSetU32(d,46,bold==='1'?2:0);hwpSetU32(d,52,hxColorRef(color));return {tag:T.CS,level:csProto.level,data:d};}),
  [T.PS]:[...reg.paras.keys()].map(k=>{const [align,ls,keep]=k.split('|'),d=psProto.data.slice();hwpSetU32(d,0,(((align==='center'?3:1)<<2)|(keep==='1'?1<<17:0))>>>0); // bit 2~4 정렬, bit 17 다음 문단과 함께
   hwpSetU32(d,24,Number(ls));hwpSetU32(d,50,Number(ls));return {tag:T.PS,level:psProto.level,data:d};})
 };
 [T.BF,T.CS,T.PS].forEach(tag=>{let at=-1;info.forEach((r,ix)=>{if(r.tag===tag)at=ix;});info.splice(at+1,0,...made[tag]);});
 const map=info.find(r=>r.tag===T.ID);map.data=map.data.slice();hwpSetU32(map.data,8*4,base.fill+made[T.BF].length);hwpSetU32(map.data,9*4,base.char+made[T.CS].length);hwpSetU32(map.data,13*4,base.para+made[T.PS].length);
 const prop=info.find(r=>r.tag===T.DOC);if(prop&&prop.data.length>=26){prop.data=prop.data.slice();[14,18,22].forEach(o=>hwpSetU32(prop.data,o,0));}
 const preview=hwpEncode(String(plain||title).replace(/\r?\n/g,'\r\n').slice(0,1000));
 return cfbWrite(doc,{'DocInfo':await hwpCompress(hwpPack(info)),'BodyText/Section0':await hwpCompress(hwpPack(recs)),'PrvText':preview,'PrvImage':hwpB64(HX_PNG_1PX)});
}
/* 글 조각들(runs = [[글, 글자 모양], …])을 폭(mm)에 맞춰 줄로 나눈다. 빈칸 · 「·」 뒤에서 끊고, 끊을 곳이 없으면 글자 단위로 끊는다.
   hang = 둘째 줄부터 앞에 붙일 글(글머리 들여쓰기). 돌려주는 값 = 줄마다 runs. */
function hxWrapRuns(runs,widthMm,pt,hang=''){
 const chars=[];runs.forEach(([t,c],ri)=>[...String(t)].forEach(ch=>chars.push({ch,c,ri})));
 const lines=[];let cur=[],w=0,brk=-1;const em=pt*0.3528,hangW=hxTextMm(hang,pt),limit=()=>widthMm-(lines.length?hangW:0);
 const push=list=>{while(list.length&&list[list.length-1].ch===' ')list.pop();lines.push(list);};
 chars.forEach(x=>{
  const cw=hxCharEm(x.ch)*em*1.03; // 굵은 글씨 · 글꼴 차이 여유
  if(w+cw>limit()&&cur.length&&x.ch!==' '){
   if(brk>=0){const next=cur.slice(brk+1);push(cur.slice(0,brk+1));cur=next;}else{push(cur);cur=[];}
   w=cur.reduce((a,y)=>a+hxCharEm(y.ch)*em*1.03,0);brk=-1;
  }
  if(!(x.ch===' '&&!cur.length&&lines.length)){cur.push(x);w+=cw;if(x.ch===' ')brk=cur.length-1;}
 });
 if(cur.length||!lines.length)push(cur);
 return lines.map((list,ix)=>{const out=[];if(ix&&hang)out.push([hang,list[0]?list[0].c:runs[0][1]]);list.forEach(x=>{const last=out[out.length-1];if(last&&last[1]===x.c&&last.ri===x.ri)last[0]+=x.ch;else{const r=[x.ch,x.c];r.ri=x.ri;out.push(r);}});return out.length?out:[['',runs[0][1]]];});
}
/* 현재 화면 → 회의자료. 테스트와 버튼이 같이 쓴다. blob = .hwpx(예비), hxHwpBytes 로 .hwp 를 만든다. */
function hxBuildView(root=document.getElementById('view')){
 const spec=hxReportOf(state.sect);if(!spec)throw new Error('이 화면은 한글 회의자료를 지원하지 않습니다.');
 const folds=[...(root.querySelectorAll?.('.mix-fold:not(.open)')||[])];folds.forEach(f=>f.classList.add('open'));
 let found;try{found=hxCollect(root,spec);}finally{folds.forEach(f=>f.classList.remove('open'));}
 const plan=hxPlan(hxReorder(found,spec,spec===HX_REPORTS.inquiry?periodLabel():''),spec),{page,scale}=plan,blocks=hxMarkKeep(plan.blocks);
 const period=spec===HX_REPORTS.corpFunnel?(root.querySelector('[data-hx-period]')?.dataset.hxPeriod||root.querySelector('.cf-period')?.innerText.trim()||`${DB.year}년`):`${DB.year}년 ${periodLabel()}`;
 const title=`문의 · 상담 | ${spec.name} — ${period}`;
 const basis=`그랜드썬 컨설팅 성과 대시보드 · 문의 접수월 기준 · ${v10Today()} 내려받음`;
 hxStyleReset(); // header.xml 은 이번 문서에 쓰인 글자 모양 · 바탕색만 담는다(hxRender 가 등록 → hxPackage 가 기록)
 const {section,plain}=hxRender(blocks,page,title,basis);
 return {title,basis,plain,page,spec,period,scale,estimateMm:hxEstimate(blocks,page,scale),pageMm:page.textHeight/HX_MM,blob:hxPackage(title,section,plain),section,blocks};
}
async function hxDownload(){
 try{
  const built=hxBuildView();let blob=built.blob,ext='hwpx';
  // 한글(.hwp)로 저장. 만들다 실패하면 같은 내용의 .hwpx 로라도 내려준다.
  try{blob=new Blob([await hxHwpBytes(built.blocks,built.page,built.title,built.basis,built.plain)],{type:'application/x-hwp'});ext='hwp';}
  catch(err){console.warn('hwp 저장 실패 — hwpx 로 내려받습니다:',err);alert('한글(.hwp) 파일을 만들지 못해 같은 내용의 .hwpx 로 내려받습니다.\n이유: '+(err?.message||err));}
  const name=`${built.period} 문의상담 ${built.spec.name} 회의자료`.replace(/[\\/:*?"<>|·()]/g,' ').replace(/\s+/g,' ').trim()+'.'+ext;
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }catch(err){alert('한글 파일을 만들지 못했습니다: '+(err?.message||err));}
}
document.addEventListener('click',e=>{if(e.target.closest?.('#easyHwpxDownload'))hxDownload();});
