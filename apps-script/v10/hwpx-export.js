/* 한글 회의자료 내려받기 (02 문의 · 상담 각 화면). 2026-12-01.
   지금 화면에 보이는 내용(제목 · 카드 · 표 · 요약 문장 · 그래프 값)을 한글 문서(.hwpx, 한글 2014 이상)로 만든다.
   - 그래프는 그림 대신 그 그래프의 값 표로 넣는다(CH 등록값).
   - 버튼 · 선택 칩 · 접힌 상세 · 미팅 원장은 넣지 않는다.
   - 문서 뼈대(header.xml 등)는 한글이 저장한 빈 문서(python-hwpx Skeleton.hwpx, Apache-2.0)를 쓰고,
     글자 모양 · 문단 모양 · 표 테두리만 덧붙인다. 압축 없이(stored) ZIP으로 묶는다. */
const HWPX_SKELETON=__HWPX_SKELETON__;
const HX_CHAR={text:7,textB:8,cell:9,cellB:10,small:11,title:12,h2:13,note:14,cellS:15,cellSB:16};
const HX_PARA={left:20,center:21,title:22};
const HX_BF={cell:3,head:4,total:5,on:6};
/* 가로 A4, 좌우 15mm → 본문 폭(HWPUNIT, 1mm = 283.465) */
const HX_PAGE={width:59528,height:84186,margin:4252,textWidth:84186-4252*2};
const hxEsc=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/\t/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function hxCharPr(id,height,color,bold){
 const seven=v=>`hangul="${v}" latin="${v}" hanja="${v}" japanese="${v}" other="${v}" symbol="${v}" user="${v}"`;
 return `<hh:charPr id="${id}" height="${height}" textColor="${color}" shadeColor="none" useFontSpace="0" useKerning="0" symMark="NONE" borderFillIDRef="2"><hh:fontRef ${seven(0)}/><hh:ratio ${seven(100)}/><hh:spacing ${seven(0)}/><hh:relSz ${seven(100)}/><hh:offset ${seven(0)}/>${bold?'<hh:bold/>':''}<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/><hh:outline type="NONE"/><hh:shadow type="NONE" color="#C0C0C0" offsetX="10" offsetY="10"/></hh:charPr>`;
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
 add('borderFills',[hxBorderFill(HX_BF.cell,''),hxBorderFill(HX_BF.head,'#E6ECF4'),hxBorderFill(HX_BF.total,'#EEF3FA'),hxBorderFill(HX_BF.on,'#FFF3CF')]);
 add('charProperties',[hxCharPr(HX_CHAR.text,1000,'#000000',0),hxCharPr(HX_CHAR.textB,1000,'#000000',1),hxCharPr(HX_CHAR.cell,900,'#000000',0),hxCharPr(HX_CHAR.cellB,900,'#000000',1),
  hxCharPr(HX_CHAR.small,800,'#555555',0),hxCharPr(HX_CHAR.title,1600,'#1C4F91',1),hxCharPr(HX_CHAR.h2,1200,'#16263B',1),hxCharPr(HX_CHAR.note,850,'#666666',0),
  hxCharPr(HX_CHAR.cellS,800,'#000000',0),hxCharPr(HX_CHAR.cellSB,800,'#000000',1)]);
 add('paraProperties',[hxParaPr(HX_PARA.left,'LEFT',140),hxParaPr(HX_PARA.center,'CENTER',120),hxParaPr(HX_PARA.title,'LEFT',150)]);
 return h;
}
/* 문서 조립기: 문단 · 표를 차례로 쌓는다 */
function hxDoc(){
 let pid=1,oid=1000;const parts=[],plain=[];
 const para=(runs,paraId=HX_PARA.left)=>{
  const list=(Array.isArray(runs)?runs:[[runs,HX_CHAR.text]]).filter(r=>r&&r[0]!==undefined);
  const body=list.length?list.map(([t,c])=>`<hp:run charPrIDRef="${c}">${t===''?'<hp:t/>':`<hp:t>${hxEsc(t)}</hp:t>`}</hp:run>`).join(''):`<hp:run charPrIDRef="${HX_CHAR.text}"><hp:t/></hp:run>`;
  return `<hp:p id="${pid++}" paraPrIDRef="${paraId}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">${body}</hp:p>`;
 };
 const api={
  p(runs,paraId){parts.push(para(runs,paraId));plain.push((Array.isArray(runs)?runs.map(r=>r[0]).join(''):runs)||'');},
  blank(){parts.push(para([['',HX_CHAR.text]]));},
  /* rows: [[{lines:[{t,b}], cs, rs, kind:'head'|'total'|'on'|'', align:'left'|'center'}]] */
  table(rows,{small=false}={}){
   if(!rows.length)return;
   const occ=[];rows.forEach((row,r)=>{occ[r]=occ[r]||[];let c=0;row.forEach(cell=>{while(occ[r][c])c++;cell.r=r;cell.c=c;for(let a=0;a<cell.rs;a++)for(let b=0;b<cell.cs;b++)(occ[r+a]=occ[r+a]||[])[c+b]=true;c+=cell.cs;});});
   const R=rows.length,C=Math.max(1,...occ.slice(0,R).map(x=>x.length));
   // 열 너비: 한 칸짜리 셀의 가장 긴 줄 길이(한글 1, 영문 · 숫자 0.6)에 맞춰 나눈다
   const need=Array(C).fill(3);
   rows.forEach(row=>row.forEach(cell=>{if(cell.cs!==1)return;const len=Math.max(...cell.lines.map(l=>[...l.t].reduce((a,ch)=>a+(/[ㄱ-힝]/.test(ch)?1:0.6),0)),2);need[cell.c]=Math.max(need[cell.c],Math.min(len,24));}));
   const total=need.reduce((a,b)=>a+b,0),W=HX_PAGE.textWidth;
   const widths=need.map(n=>Math.floor(W*n/total));widths[C-1]+=W-widths.reduce((a,b)=>a+b,0);
   const rowH=282,small2=small||C>14;
   const trs=rows.map((row,r)=>`<hp:tr>${row.map(cell=>{
    const w=widths.slice(cell.c,cell.c+cell.cs).reduce((a,b)=>a+b,0),bf=cell.kind==='head'?HX_BF.head:cell.kind==='total'?HX_BF.total:cell.kind==='on'?HX_BF.on:HX_BF.cell;
    const bold=cell.kind==='head'||cell.kind==='total';
    const lines=cell.lines.length?cell.lines:[{t:'',b:false}];
    const ps=lines.map((l,ix)=>{const c=small2?(bold||l.b?HX_CHAR.cellSB:ix?HX_CHAR.small:HX_CHAR.cellS):(bold||l.b?HX_CHAR.cellB:ix?HX_CHAR.small:HX_CHAR.cell);return para([[l.t,c]],cell.align==='left'?HX_PARA.left:HX_PARA.center);}).join('');
    return `<hp:tc name="" header="${cell.kind==='head'?1:0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${bf}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${ps}</hp:subList><hp:cellAddr colAddr="${cell.c}" rowAddr="${r}"/><hp:cellSpan colSpan="${cell.cs}" rowSpan="${cell.rs}"/><hp:cellSz width="${w}" height="${rowH*cell.rs}"/><hp:cellMargin left="283" right="283" top="141" bottom="141"/></hp:tc>`;
   }).join('')}</hp:tr>`).join('');
   const repeat=rows[0].every(c=>c.kind==='head')?1:0;
   const tbl=`<hp:tbl id="${oid++}" zOrder="0" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="${repeat}" rowCnt="${R}" colCnt="${C}" cellSpacing="0" borderFillIDRef="${HX_BF.cell}" noAdjust="0"><hp:sz width="${W}" widthRelTo="ABSOLUTE" height="${rowH*R}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="283" right="283" top="141" bottom="141"/>${trs}</hp:tbl>`;
   parts.push(`<hp:p id="${pid++}" paraPrIDRef="${HX_PARA.left}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${HX_CHAR.text}">${tbl}</hp:run></hp:p>`);
   plain.push(rows.map(row=>row.map(c=>c.lines.map(l=>l.t).join(' ')).join(' | ')).join('\n'));
  },
  /* 첫 문단(쪽 설정 포함) + 나머지 문단 → section0.xml */
  section(title){
   const sk=HWPX_SKELETON.section,open=sk.slice(0,sk.indexOf('<hp:p ')),sec=sk.slice(sk.indexOf('<hp:secPr'),sk.indexOf('</hp:ctrl>')+'</hp:ctrl>'.length)
    .replace(/landscape="WIDELY"/,'landscape="NARROWLY"')
    .replace(/<hp:margin [^>]*\/>/,`<hp:margin header="2835" footer="2835" gutter="0" left="${HX_PAGE.margin}" right="${HX_PAGE.margin}" top="${HX_PAGE.margin}" bottom="${HX_PAGE.margin}"/>`);
   const first=`<hp:p id="0" paraPrIDRef="${HX_PARA.title}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${HX_CHAR.title}">${sec}</hp:run><hp:run charPrIDRef="${HX_CHAR.title}"><hp:t>${hxEsc(title)}</hp:t></hp:run></hp:p>`;
   return open+first+parts.join('')+'</hs:sec>';
  },
  plain:()=>plain.join('\n')
 };
 return api;
}
/* ---------- 화면(DOM) → 문서 ---------- */
const HX_SKIP='.biz-chips,.cf-controls,.seg,.biz-tools,.easy-people-src-chips,.easy-subnav,.v10-actions,details,.biz-split,.ct-split,.biz-bar,.legend,.cw-toolbar,.easy-period,.biz-group,.cf-legend,script,style,[data-hwpx-skip]';
const HX_CARD='.v10-kpi,.biz-kpi,.cf-card,.easy-big,.perf-source-card';
const hxLines=el=>String(el?.innerText||'').split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean).map(s=>s.replace(/^(\d+위)(?=\S)/,'$1 '));
const hxVisible=el=>{const cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden';};
function hxCellsFromRow(tr,inHead,rowCls){
 return [...tr.children].filter(td=>/^(TD|TH)$/.test(td.tagName)).map((td,ix)=>{
  const lines=hxLines(td),firstB=td.firstElementChild&&/^(B|STRONG)$/.test(td.firstElementChild.tagName);
  const kind=inHead?'head':/total|합계/.test(rowCls)||/^합계$/.test(lines[0]||'')?'total':/cf-on/.test(rowCls)?'on':'';
  return {lines:lines.map((t,k)=>({t,b:k===0&&(firstB||(ix===0&&td.tagName==='TH'))})),cs:Number(td.colSpan)||1,rs:Number(td.rowSpan)||1,kind,align:ix===0&&!inHead?'left':'center'};
 });
}
function hxTableFromDom(table,doc){
 const rows=[];
 table.querySelectorAll(':scope>thead>tr').forEach(tr=>rows.push(hxCellsFromRow(tr,true,tr.className)));
 table.querySelectorAll(':scope>tbody>tr,:scope>tr').forEach(tr=>{if(hxVisible(tr))rows.push(hxCellsFromRow(tr,false,tr.className));});
 doc.table(rows);
}
function hxChartTable(svg,doc){
 const cfg=typeof CH==='object'?CH[svg.getAttribute('data-line')||svg.getAttribute('data-bar')]:null;
 if(!cfg||!Array.isArray(cfg.labels)||!Array.isArray(cfg.series))return;
 const f=cfg.fmt||d1,u=cfg.unit||'';
 const head=[{lines:[{t:'구분'}],cs:1,rs:1,kind:'head',align:'center'},...cfg.labels.map(l=>({lines:[{t:String(l)}],cs:1,rs:1,kind:'head',align:'center'}))];
 const body=cfg.series.map(s=>[{lines:[{t:String(s.name||''),b:true}],cs:1,rs:1,kind:'',align:'left'},...cfg.labels.map((_,k)=>{const v=s.values?.[k];return {lines:[{t:v===null||v===undefined?'—':f(v)+u}],cs:1,rs:1,kind:'',align:'center'};})]);
 doc.p([['그래프 값',HX_CHAR.note]]);
 doc.table([head,...body]);
}
function hxCards(row,doc){
 const cards=[...row.children].filter(c=>c.matches(HX_CARD)&&hxVisible(c));
 if(!cards.length)return;
 const info=cards.map(c=>{const l=hxLines(c);return {label:l[0]||'',value:l[1]||'',note:l.slice(2).join(' · ')};});
 doc.table([
  info.map(x=>({lines:[{t:x.label}],cs:1,rs:1,kind:'head',align:'center'})),
  info.map(x=>({lines:[{t:x.value,b:true}],cs:1,rs:1,kind:'',align:'center'})),
  info.map(x=>({lines:x.note?[{t:x.note}]:[],cs:1,rs:1,kind:'',align:'center'}))
 ]);
}
const HX_BLOCK=/^(DIV|P|SECTION|TABLE|UL|OL|H1|H2|H3|H4|DETAILS|SVG|svg)$/;
function hxWalk(el,doc){
 for(const ch of el.children){
  if(!hxVisible(ch))continue;
  if([...ch.children].some(c=>c.matches?.(HX_CARD))&&!ch.matches(HX_CARD)&&!ch.matches('table,tr,td')){hxCards(ch,doc);continue;}
  if(ch.matches(HX_SKIP)||ch.tagName==='BUTTON')continue;
  if(ch.matches('.easy-lead,.v10-banner')){const h=ch.querySelector('h2'),p=ch.querySelector('p');if(h)doc.p([[h.innerText.trim(),HX_CHAR.h2]]);if(p)doc.p([[p.innerText.trim(),HX_CHAR.note]]);continue;}
  if(ch.matches('section.v10-panel')){
   const h=ch.querySelector(':scope>h3'),n=ch.querySelector(':scope>.v10-note');
   if(h&&/원장/.test(h.innerText))continue;
   doc.blank();
   if(h)doc.p([['■ '+h.innerText.trim(),HX_CHAR.h2]]);
   if(n&&n.innerText.trim())doc.p([[n.innerText.trim(),HX_CHAR.note]]);
   hxWalkList([...ch.children].filter(c=>c!==h&&c!==n),doc);
   continue;
  }
  hxWalkList([ch],doc,true);
 }
}
function hxWalkList(list,doc,already){
 for(const ch of list){
  if(!already){
   if(!hxVisible(ch))continue;
   if([...ch.children].some(c=>c.matches?.(HX_CARD))&&!ch.matches(HX_CARD)){hxCards(ch,doc);continue;}
   if(ch.matches(HX_SKIP)||ch.tagName==='BUTTON')continue;
   if(ch.matches('section.v10-panel,.easy-lead,.v10-banner')){hxWalk({children:[ch]},doc);continue;}
  }
  if(ch.tagName==='TABLE'){hxTableFromDom(ch,doc);continue;}
  if(ch.matches('svg.chart')){hxChartTable(ch,doc);continue;}
  if(ch.matches('ul,ol')){
   [...ch.children].forEach(li=>{if(!hxVisible(li))return;const l=hxLines(li);if(!l.length)return;
    const fb=li.firstElementChild,head=fb&&/^(B|STRONG)$/.test(fb.tagName)&&getComputedStyle(fb).display==='block';
    if(head&&l.length>1)doc.p([['▪ '+l[0]+'  ',HX_CHAR.textB],[l.slice(1).join(' '),HX_CHAR.text]]);
    else doc.p([['▪ '+l.join(' '),HX_CHAR.text]]);});
   continue;
  }
  if(ch.matches('h2,h3,h4')){doc.p([[ch.innerText.trim(),HX_CHAR.h2]]);continue;}
  const hasBlock=[...ch.children].some(c=>HX_BLOCK.test(c.tagName)||c.matches(HX_CARD));
  if(!hasBlock){const l=hxLines(ch);if(l.length)doc.p([[l.join(' '),ch.matches('.v10-note,.cf-scope,.biz-scope')?HX_CHAR.note:HX_CHAR.text]]);continue;}
  hxWalkList([...ch.children],doc);
 }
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
/* 현재 화면 → 한글 문서(Blob). 테스트와 버튼이 같이 쓴다. */
function hxBuildView(root=document.getElementById('view')){
 const item=(EASY_MENU.find(g=>g.k==='inquiries')?.items||[]).find(([k])=>k===state.sect||(k==='inquiry'&&state.sect==='meetCoh'));
 const sub=item?item[1]:(sectOf(state.sect)?.t||'');
 const title=`문의 · 상담 — ${sub}`;
 const doc=hxDoc();
 doc.p([[`${DB.year}년 ${periodLabel()} · 그랜드썬 컨설팅 성과 대시보드 · ${v10Today()} 내려받음`,HX_CHAR.note]]);
 hxWalk(root,doc);
 const section=doc.section(title);
 return {title,sub,blob:hxPackage(title,section,title+'\n'+doc.plain()),section};
}
function hxDownload(){
 try{
  const {sub,blob}=hxBuildView();
  const name=`${DB.year}년 ${periodLabel()} 문의상담 ${sub} 회의자료.hwpx`.replace(/[\\/:*?"<>|·]/g,' ').replace(/\s+/g,' ').trim();
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }catch(err){alert('한글 파일을 만들지 못했습니다: '+(err?.message||err));}
}
document.addEventListener('click',e=>{if(e.target.closest?.('#easyHwpxDownload'))hxDownload();});
