// 문의 · 상담 회의자료 한글(.hwp) 만들기(hxHwpBytes): 양식 파일을 뼈대로 본문 · 표를 새로 쓴다.
// 한글 프로그램으로 열어 볼 수 없으므로, 한글이 저장한 양식 파일이 지키는 구조 규칙을 그대로 검사한다(같은 검사를 양식에도 돌린다).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const read=name=>readFile(new URL('../apps-script/v10/'+name,import.meta.url),'utf8');
const b64=(await read('sales-minutes-template.hwp.b64')).replace(/\s+/g,'');
const ctx=vm.createContext({atob,DecompressionStream,CompressionStream,Response,Blob,Uint8Array,Math,String,Error,Array,Object,RegExp,Number,Promise,Map,Set,JSON,console,
 document:{addEventListener(){}},SM_HWP_TEMPLATE:b64});
vm.runInContext((await read('hwp-fill.js'))+'\n'+(await read('hwpx-export.js')).replace('__HWPX_SKELETON__','{}')
 +'\nthis.api={hxHwpBytes,hxCell,hxPage,hxLayoutCells,cfbRead,hwpRecords,hwpInflate,hwpB64,hwpU32,hwpU16,hwpParaText,hwpParaTokens,HX_PAD};',ctx);
const {hxHwpBytes,hxCell,hxPage,cfbRead,hwpRecords,hwpInflate,hwpB64,hwpU32,hwpU16,hwpParaText,hwpParaTokens,HX_PAD}=ctx.api;

// 구조 검사: 개수 머리말 · 번호 범위 · 제어문자 · 표 칸 배치. 틀리면 한글이 빈 문서로 열거나 손상된 파일로 본다.
async function check(bytes,label){
 const doc=cfbRead(bytes),E=p=>doc.entries.find(e=>e.path===p),errs=[],ok=(c,m)=>{if(!c)errs.push(m);};
 for(const p of ['DocInfo','BodyText/Section0']){const d=E(p).data;ok(hwpU32(d,d.length-4)===(await hwpInflate(d)).length,p+' 크기 꼬리표');}
 const info=hwpRecords(await hwpInflate(E('DocInfo').data)),recs=hwpRecords(await hwpInflate(E('BodyText/Section0').data));
 const map=info.find(r=>r.tag===17),cnt=ix=>hwpU32(map.data,ix*4),n=t=>info.filter(r=>r.tag===t).length;
 ok(n(20)===cnt(8)&&n(21)===cnt(9)&&n(25)===cnt(13),'ID_MAPPINGS 개수');
 const order=[];info.forEach(r=>{if(order.at(-1)!==r.tag)order.push(r.tag);});ok(new Set(order).size===order.length,'DocInfo 는 종류별로 모여 있어야 함');
 const nBF=cnt(8),nCS=cnt(9),nPS=cnt(13),texts=[];let tables=0,cells=0;
 recs.forEach((r,i)=>{
  if(r.tag===66){
   const d=r.data,nch=hwpU32(d,0)&0x7fffffff,kids=[];for(let j=i+1;j<recs.length&&recs[j].level>r.level;j++)if(recs[j].level===r.level+1)kids.push(recs[j]);
   const txt=kids.find(k=>k.tag===67),cs=kids.find(k=>k.tag===68),ls=kids.find(k=>k.tag===69);
   ok(d.length===24&&hwpU16(d,8)<nPS,'문단 머리말 · 문단 모양 번호 @'+i);
   ok(txt?txt.data.length/2===nch:nch===1,'글자 수 @'+i);
   ok(cs&&cs.data.length===hwpU16(d,12)*8&&ls&&ls.data.length===hwpU16(d,16)*36,'글자 모양 · 줄 배치 수 @'+i);
   if(cs)for(let o=0;o<cs.data.length;o+=8)ok(hwpU32(cs.data,o+4)<nCS&&hwpU32(cs.data,o)<nch,'글자 모양 번호 · 위치 @'+i);
   const ctrls=txt?hwpParaTokens(txt.data).filter(t=>t.ctrl&&t.code!==13):[];let mask=0;ctrls.forEach(c=>{mask|=1<<c.code;});
   ok(mask===hwpU32(d,4)&&kids.filter(k=>k.tag===71).length===ctrls.length,'제어문자 마스크 · 제어 머리말 수 @'+i);
   if(txt)texts.push(hwpParaText(txt.data));
  }
  if(r.tag===77){
   tables++;const d=r.data,R=hwpU16(d,4),C=hwpU16(d,6);ok(d.length===22+2*R,'표 레코드 길이');
   const sizes=Array.from({length:R},(_,k)=>hwpU16(d,18+k*2)),list=[];let end=i+1;for(;end<recs.length&&recs[end].level>=r.level;end++)if(recs[end].tag===72&&recs[end].level===r.level)list.push(end);
   ok(hwpU16(d,18+2*R)>=1&&hwpU16(d,18+2*R)<=nBF,'표 테두리 번호');ok(list.length===sizes.reduce((a,b)=>a+b,0),'칸 수 = 줄마다 칸 수의 합');cells+=list.length;
   const grid=Array.from({length:R},()=>Array(C).fill(0)),colW=Array(C).fill(0);let k=0;
   sizes.forEach((sz,row)=>{for(let q=0;q<sz;q++,k++){const L=recs[list[k]].data,col=hwpU16(L,8),cs=hwpU16(L,12),rs=hwpU16(L,14),w=hwpU32(L,16);
    ok(L.length===47&&hwpU16(L,10)===row&&hwpU16(L,32)>=1&&hwpU16(L,32)<=nBF&&hwpU32(L,34)===w,'칸 머리말 @'+list[k]);
    for(let a=0;a<rs;a++)for(let b=0;b<cs;b++){ok(row+a<R&&col+b<C&&!grid[row+a]?.[col+b],'칸 겹침 · 범위');if(grid[row+a])grid[row+a][col+b]=1;}
    let pc=0,last=-1;for(let x=list[k]+1;x<(list[k+1]??end);x++)if(recs[x].tag===66&&recs[x].level===r.level){pc++;last=x;}
    ok(pc===hwpU16(L,0)&&last>=0&&(hwpU32(recs[last].data,0)>>>31)===1,'칸의 문단 수 · 마지막 문단 표시 @'+list[k]);
    if(cs===1){ok(!colW[col]||colW[col]===w,'같은 열의 폭이 같아야 함');colW[col]=w;}}});
   ok(grid.every(row=>row.every(Boolean)),'표의 모든 칸이 채워져야 함');
   const ch=recs[i-1];ok(ch.tag===71&&ch.data.length===46&&hwpU32(ch.data,0)===0x74626c20,'표 앞의 제어 머리말');
   if(colW.every(Boolean))ok(colW.reduce((a,b)=>a+b,0)===hwpU32(ch.data,16),'열 폭의 합 = 표 폭');
  }
 });
 const top=recs.map((r,ix)=>r.tag===66&&r.level===0?ix:-1).filter(x=>x>=0);
 ok(top.every((ix,k)=>((hwpU32(recs[ix].data,0)>>>31)===1)===(k===top.length-1)),'본문 마지막 문단에만 끝 표시');
 assert.deepEqual([...new Set(errs)],[],label);
 return {doc,info,recs,texts,tables,cells,nBF,nCS,nPS};
}
// 1) 검사 규칙 자체가 맞는지: 한글이 저장한 양식 파일이 모두 통과해야 한다
const tpl=await check(hwpB64(b64),'양식 파일(한글이 저장) 구조');
// 2) 만든 문서
const head=t=>hxCell(t,{kind:'head'});
const blocks=[{type:'note',text:'설명 <특수> & "따옴표"'},{type:'h2',text:'사업형태별 문의건수',keep:true},{type:'li',head:'요약',text:'토지 33.6%',keep:true},{type:'p',text:''},
 {type:'table',note:'건수가 많은 2줄만 넣었습니다',rows:[[hxCell('구분',{kind:'head',rs:2}),hxCell('2026년',{kind:'head',cs:2,bg:'#DD4444'}),head('증감')],[head('건수'),head('비율'),head('p')],
  [hxCell({t:'토지',b:true},{align:'left'}),hxCell(['152건','33.6%'],{bg:'#CCDDEE'}),hxCell('33.6%'),hxCell('▲ 11.4p')],[hxCell('임대',{align:'left'}),hxCell([{t:'20건',c:'#117755'}]),hxCell([]),hxCell('▼ 4.4p')],
  [hxCell('합계',{kind:'total'}),hxCell('172',{kind:'total'}),hxCell('100%',{kind:'total'}),hxCell([],{kind:'total'})]]},
 {type:'table',note:'',rows:[[head('전체 문의'),head('발전사업 문의')],[hxCell({t:'629 건',b:true,c:'#1C4F91'}),hxCell({t:'511 건',b:true,c:'#1C4F91'})],[hxCell([{t:'선택한 달에 접수된 문의',s:true}]),hxCell([{t:'전체 대비 81.2%',s:true},{t:'마케팅 · 461 · 소개 · 50',s:true}])]]}];
for(const orient of ['portrait','landscape']){
 const page=hxPage(orient),bytes=await hxHwpBytes(blocks,page,'문의 · 상담 | 사업형태 — 2026년 11월','기준 · 2026-12-02 내려받음','미리보기\n둘째 줄');
 assert.equal(String.fromCharCode(...bytes.subarray(0,8)),'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1','OLE 복합문서');
 const out=await check(bytes,'만든 문서 구조('+orient+')');
 // 양식에서 건드리지 않는 스트림은 그대로(파일 머리말 = 한글 버전 표시 포함)
 for(const e of tpl.doc.entries){if(e.type!==2||/DocInfo|Section0|PrvText|PrvImage/.test(e.path))continue;assert.deepEqual(out.doc.entries.find(x=>x.path===e.path)?.data,e.data,'그대로 둔 스트림: '+e.path);}
 assert.deepEqual([out.tables,out.cells],[2,24],'표 2개 · 칸 24개(합친 칸 포함)');
 {const t=out.recs[1].data,cs=out.recs.find(r=>r.tag===68).data,at=hwpU32(cs,8);
  assert.equal(cs.length,16,'제목 = 글자 모양 2개(앞부분 남색 · 기간 주홍)');
  let tail='';for(let o=at*2;o<t.length-2;o+=2)tail+=String.fromCharCode(hwpU16(t,o));assert.equal(tail,'2026년 11월','기간 글자 모양이 시작하는 자리');}
 assert.ok(out.texts[0].endsWith('문의 · 상담 | 사업형태 — 2026년 11월')&&out.texts.includes('설명 <특수> & "따옴표"')&&out.texts.includes('■ 사업형태별 문의건수')&&out.texts.includes('▪ 요약  토지 33.6%'),'제목 · 설명 · 소제목 · 요약 문장');
 assert.ok(out.texts.includes('전체 대비 81.2%')&&out.texts.includes('마케팅 · 461 · 소개 · 50'),'카드 설명은 줄마다 따로');
 // 쪽: A4, 여백 12mm, 가로면 방향 비트
 const pd=out.recs.find(r=>r.tag===73).data;
 assert.deepEqual([hwpU32(pd,0),hwpU32(pd,4),hwpU32(pd,8),hwpU32(pd,12),hwpU32(pd,16),hwpU32(pd,20),hwpU32(pd,24),hwpU32(pd,28),hwpU32(pd,36)&1],[59528,84188,3402,3402,3402,3402,0,0,orient==='landscape'?1:0],'쪽 정의');
 // 덧붙인 글자 모양: 모두 10pt 이상, 머리글 흰 글씨 · ▲ 빨강 · ▼ 파랑(COLORREF = BBGGRR)
 const added=out.info.filter(r=>r.tag===21).slice(tpl.nCS),colors=added.map(r=>hwpU32(r.data,52));
 assert.ok(added.length>=6&&added.every(r=>hwpU32(r.data,42)>=1000),'덧붙인 글자는 모두 10pt 이상');
 assert.ok([0xffffff,0x2a2ac9,0xab6418,0x557711,0x0c59e8,0x0f48d9].every(c=>colors.includes(c)),'흰색 · ▲ 빨강 · ▼ 파랑 · 화면 글자색 · 소제목 표시(주황) · 제목의 기간(주홍)');
 // 덧붙인 칸 바탕: 남색 머리글 · 화면의 진한 머리글 색 · 칸 바탕 · 합계 줄
 const fills=out.info.filter(r=>r.tag===20).slice(tpl.nBF).filter(r=>r.data.length===53).map(r=>hwpU32(r.data,36));
 assert.deepEqual([...fills].sort((a,b)=>a-b),[0x5d3617,0x80ddff,0xefece9,0x3f3fcb].sort((a,b)=>a-b),'칸 바탕색: 남색 머리글 · 열 지도 노랑 · 합계 회색 · 화면의 머리글 색(어둡게)'); // [...] = 테스트 쪽 배열로(vm 안에서 만든 배열은 원형이 달라 비교가 어긋난다)
 // 표 앞의 소제목 · 요약은 「다음 문단과 함께」(문단 모양 속성 bit 17) — 표만 다음 쪽으로 넘어가고 제목이 앞 쪽에 남지 않게
 const shapes=out.info.filter(r=>r.tag===25),keepIds=shapes.map((r,ix)=>(hwpU32(r.data,0)>>>17)&1?ix:-1).filter(ix=>ix>=tpl.nPS);
 assert.equal(keepIds.length,1,'다음 문단과 함께 문단 모양 1개');
 const shapeOf=text=>{const k=out.recs.findIndex(r=>r.tag===67&&hwpParaText(r.data)===text);return hwpU16(out.recs[k-1].data,8);};
 assert.deepEqual([shapeOf('■ 사업형태별 문의건수'),shapeOf('▪ 요약  토지 33.6%'),shapeOf('설명 <특수> & "따옴표"')===keepIds[0]],[keepIds[0],keepIds[0],false],'소제목 · 요약은 표와 묶이고, 표와 무관한 글은 그대로');
 // 칸 안쪽 여백(위아래 넉넉하게)
 const cell=out.recs.find(r=>r.tag===72).data;assert.deepEqual([hwpU16(cell,24),hwpU16(cell,26),hwpU16(cell,28),hwpU16(cell,30)],[HX_PAD.x,HX_PAD.x,HX_PAD.y,HX_PAD.y],'칸 여백');
 assert.equal(HX_PAD.y,283,'칸 위아래 여백 1mm — 한글에서 Ctrl+↓ 한 번(줄마다 +1mm)에 맞춘 값');
}
console.log('hwp-report ok');
