import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const [html,server,source]=await Promise.all([
 readFile(new URL('../apps-script/v10/index.html',import.meta.url),'utf8'),
 readFile(new URL('../apps-script/v10/대시보드.gs',import.meta.url),'utf8'),
 readFile(new URL('../apps-script/v10/sales-meeting.js',import.meta.url),'utf8')
]);
assert.match(server,/sheet:\s*'미팅26'/,'server reads the weekly meeting sheet');
assert.match(server,/\[\s*1,\s*225,\s*28,\s*41\]/,'server includes the copy-ready inquiry area');
assert.match(server,/out\.meeting26\s*=\s*got\['미팅26'\]/,'API path returns weekly meeting data');
assert.match(server,/out\.meeting26\s*=\s*readViaSheet/,'SpreadsheetApp path returns weekly meeting data');
assert.ok(html.includes('영업회의 자료'),'generated dashboard contains the new workspace');
assert.ok(html.includes('회의록 형식 복사'),'generated dashboard exposes the HWP-ready copy action');
assert.ok(html.includes('원본 상세 전체 복사'),'generated dashboard retains raw-detail copy');
assert.ok(html.includes('문의표만 복사')&&html.includes('미팅표만 복사'));
assert.ok(html.includes('text/html'),'clipboard keeps table formatting for Hangul');
assert.ok(source.includes('1. 유입별 문의건수')&&source.includes('2. 사업형태별 문의건수')&&source.includes('3. 미팅가망</h3>')&&source.includes('4. 특이사항'),'minutes preview follows the supplied meeting-note order');
assert.ok(source.includes('후속 조치 · 담당/기한'),'minutes can append accountable next actions');
assert.ok(source.includes("kind==='minutes'?'#salesMinutesCopy'"),'minutes copy is isolated from raw-detail tables');
assert.ok(source.includes('상단에서 선택한 연도·월의 문의 접수일을 기준'),'selected dashboard month controls the meeting report');
assert.ok(source.includes('smParseInquiryLedger'),'historical months are rebuilt from inquiry dates');
assert.ok(source.includes("같은 기간의 실제 미팅 원장"),'historical weeks use the matching meeting ledger range');
assert.ok(source.includes('미팅26 시트의 N1:AE70'),'missing-source error is actionable');
assert.ok(source.includes('보고 주차 선택'),'sales meeting report exposes week selection above the preview');
assert.ok(source.includes('smDetailMeetingMatch'),'inquiry and meeting periods are paired by dates');
assert.ok(source.includes('minutes-period-basis'),'copied minutes state both inquiry and meeting week ranges');
// 4. 특이사항: 미리보기에서 직접 적고(주차별 저장), 복사 · 한글 파일에는 줄마다 ' - ' 가 붙는다
assert.ok(source.includes('id="salesMeetingSpecial"')&&source.includes('v10_salesMeetingSpecial')&&source.includes('data-sm-special-key'),'special notes are typed in the preview and stored per week');
assert.ok(source.includes("clone.querySelectorAll('.minutes-special-copy')")&&source.includes("lines.map(line=>' - '+line):[' - ']"),'copy and hwp use dash-prefixed lines, a lone dash when empty');
{
 const vm=await import('node:vm');const saved={};
 const ctx=vm.createContext({store:{get:(k,d)=>saved[k]??d,set:(k,v)=>{saved[k]=JSON.parse(JSON.stringify(v));}},esc:t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'),salesMeetingState:{}});
 const from=source.indexOf("salesMeetingState.special=store.get"),to=source.indexOf('// 미팅가망 목록에서 뺄 번호');
 vm.runInContext(source.slice(from,to),ctx);
 const run=code=>vm.runInContext(code,ctx);
 run("smSetSpecial('2026-12-1-2026-11-30','- 첫째 건 회신 대기\\n\\n  · 둘째 <건>\\n셋째')");
 assert.equal(run("smSpecialLines('2026-12-1-2026-11-30').join('|')"),'첫째 건 회신 대기|둘째 <건>|셋째','one item per line, typed bullets stripped, blank lines dropped');
 assert.equal(run("smSpecialLines('2026-12-2-2026-12-07').length"),0,'another week starts empty');
 assert.equal(run("smSpecialCopyHtml('2026-12-1-2026-11-30')"),'<div class="minutes-special">&nbsp;-&nbsp;첫째 건 회신 대기</div><div class="minutes-special">&nbsp;-&nbsp;둘째 &lt;건></div><div class="minutes-special">&nbsp;-&nbsp;셋째</div>','copy lines are escaped');
 assert.equal(run("smSpecialCopyHtml('none')"),'<div class="minutes-special">&nbsp;-&nbsp;</div>','empty note keeps the lone dash line');
 run("smSetSpecial('2026-12-1-2026-11-30','  ')");assert.deepEqual(Object.keys(saved.v10_salesMeetingSpecial),[],'clearing the box removes the stored note');
}
// 4. 특이사항 자동 저장(2026-12-14): 브라우저 저장만으로는 껐다 켜면 사라진다 → 서버(팀 공용 저장소)에 주차별로 저장하고, 열 때 가져온다.
assert.ok(server.includes("var SALES_SPECIAL_PREFIX = 'sales_meeting_special_v1_'")&&/\nfunction getSalesMeetingSpecial_\(/.test(server)&&/\nfunction saveSalesMeetingSpecial_\(/.test(server),'server keeps the special notes, reachable only through api()');
assert.ok(server.includes('getSalesMeetingSpecial: getSalesMeetingSpecial_')&&server.includes('saveSalesMeetingSpecial: saveSalesMeetingSpecial_'),'both calls are listed in the api table');
assert.ok(source.includes("dashApi('saveSalesMeetingSpecial'")&&source.includes("dashApi('getSalesMeetingSpecial'")&&source.includes('id="salesMeetingSpecialState"')&&source.includes("smSpecialLoad(smDetailKey(detail))"),'the page loads and auto-saves the notes');
assert.ok(html.includes('minutes-special-state')&&html.includes("addEventListener('pagehide',smSpecialFlush)"),'status line and flush-on-leave are in the built page');
{
 const vm=await import('node:vm');const saved={},calls=[],timers=[];let serverText={},fail=false;
 const settle=async()=>{for(let k=0;k<12;k++)await Promise.resolve();};
 const ctx=vm.createContext({store:{get:(k,d)=>saved[k]??d,set:(k,v)=>{saved[k]=JSON.parse(JSON.stringify(v));}},esc:t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'),salesMeetingState:{},RUN_MODE:true,Date,Promise,Object,String,Math,
  setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length;},clearTimeout:id=>{if(timers[id-1])timers[id-1].fn=null;},
  dashApi:(name,args)=>{calls.push([name,JSON.parse(JSON.stringify(args))]);if(fail)return Promise.reject(Error('끊김'));
   if(name==='getSalesMeetingSpecial')return Promise.resolve({key:args[0],text:serverText[args[0]]||'',updatedAt:''});
   serverText[args[0].key]=args[0].text;return Promise.resolve({key:args[0].key,text:args[0].text,updatedAt:'x'});}});
 const from=source.indexOf("salesMeetingState.special=store.get"),to=source.indexOf('// 미팅가망 목록에서 뺄 번호');
 vm.runInContext(source.slice(from,to),ctx);
 const run=code=>vm.runInContext(code,ctx),fire=()=>{const list=timers.splice(0);list.forEach(x=>x.fn&&x.fn());};
 // ① 열 때: 서버에 글이 있으면 그 글을 쓴다(다른 PC · 껐다 켠 뒤에도 보인다)
 serverText={'2026-12-2-2026-12-07':'계통포화지역 토지문의 증가\nPEB구조 문의'};
 run("smSpecialLoad('2026-12-2-2026-12-07')");await settle();
 assert.equal(run("smSpecialText('2026-12-2-2026-12-07')"),'계통포화지역 토지문의 증가\nPEB구조 문의','saved text comes back from the server');
 assert.equal(run("smSpecialStateText('2026-12-2-2026-12-07')").startsWith('자동 저장됨'),true);
 run("smSpecialLoad('2026-12-2-2026-12-07')");await settle();assert.equal(calls.filter(c=>c[0]==='getSalesMeetingSpecial').length,1,'a week is fetched once');
 // ② 적으면 잠깐 뒤 자동 저장(0.8초), 적는 동안에는 한 번만 보낸다
 calls.length=0;run("smSetSpecial('2026-12-2-2026-12-07','새 글');smSpecialQueue('2026-12-2-2026-12-07');smSetSpecial('2026-12-2-2026-12-07','새 글 더');smSpecialQueue('2026-12-2-2026-12-07')");
 assert.equal(calls.length,0,'nothing is sent while typing');assert.equal(timers.filter(x=>x.fn).length,1);assert.equal(timers.filter(x=>x.fn)[0].ms,800);
 assert.equal(run("smSpecialStateText('2026-12-2-2026-12-07')"),'저장 중…');
 fire();await settle();
 assert.deepEqual(calls,[['saveSalesMeetingSpecial',[{key:'2026-12-2-2026-12-07',text:'새 글 더'}]]],'the latest text is saved once');
 assert.equal(serverText['2026-12-2-2026-12-07'],'새 글 더');assert.equal(run("salesMeetingState.specialSynced['2026-12-2-2026-12-07']"),true);
 // ③ 서버에는 없고 이 브라우저에만 아직 못 올린 글 → 열 때 올린다. 서버와 맞춰 본 뒤 서버에서 지워진 글은 되살리지 않는다
 calls.length=0;run("smSetSpecial('2026-11-4-2026-11-23','옛 글')");run("smSpecialLoad('2026-11-4-2026-11-23')");await settle();
 assert.equal(serverText['2026-11-4-2026-11-23'],'옛 글','a note left only in this browser is uploaded');
 serverText['2026-12-2-2026-12-07']='';run("smSpecialSync.loaded={}");run("smSpecialLoad('2026-12-2-2026-12-07')");await settle();
 assert.equal(run("smSpecialText('2026-12-2-2026-12-07')"),'','a note cleared elsewhere is not resurrected from this browser');
 // ④ 저장이 안 되면 글은 그대로 두고 다시 시도한다
 fail=true;calls.length=0;timers.length=0;run("smSetSpecial('2026-12-3-2026-12-14','끊긴 동안 적은 글');smSpecialQueue('2026-12-3-2026-12-14',true)");await settle();
 assert.equal(run("smSpecialSync.state['2026-12-3-2026-12-14']"),'error');assert.equal(run("smSpecialText('2026-12-3-2026-12-14')"),'끊긴 동안 적은 글');assert.equal(timers.filter(x=>x.fn)[0].ms,15000,'retry is scheduled');
 fail=false;fire();await settle();assert.equal(serverText['2026-12-3-2026-12-14'],'끊긴 동안 적은 글','the retry saves it');assert.equal(run("smSpecialSync.state['2026-12-3-2026-12-14']"),'saved');
 // ⑤ 미리보기(서버 없음)에서는 조용히 브라우저 저장만
 run("RUN_MODE=false");calls.length=0;run("smSpecialQueue('x');smSpecialLoad('x')");assert.equal(calls.length,0);assert.equal(run("smSpecialStateText('x')"),'');
 assert.equal(run("smSpecialServerKey('2026-12-2-12/07~12/11 주')"),'2026-12-2-12_07_12_11__','server key keeps only safe characters');
}
console.log('PASS: sales meeting data source, navigation and Hangul copy UI');
