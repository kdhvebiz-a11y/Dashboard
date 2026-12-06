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
console.log('PASS: sales meeting data source, navigation and Hangul copy UI');
