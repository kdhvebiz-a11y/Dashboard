import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const base=new URL('../apps-script/v10/',import.meta.url);
const source=(await readFile(new URL('sales-meeting.js',base),'utf8')).split('function smCountMap')[0];
const weekly=(await readFile(new URL('weekly.js',base),'utf8')).split("SECTIONS.push({k:'weekly'")[0];
const c=vm.createContext({store:{get:(_,fallback)=>fallback},txt:v=>String(v??'').trim(),num:v=>Number(String(v??'').replace(/,/g,'').match(/\d+(?:\.\d+)?/)?.[0]||0),V10:{payload:{}},Date,Intl});
vm.runInContext(source+'\n'+weekly,c);const run=s=>vm.runInContext(s,c);
// 2026-12-14 사용자: "이번 주차는 50주차다"(상담문의 26담당 탭 12/14~12/18 = 50주차) — 연간 1주차 = 1월 5일이 든 주. 2026년 = 1/5 시작 52주, 2025년 = 12/30 시작 53주(계약 파일 주차 표와 같다).
assert.equal(run('cwWeekOne(2026)'),'2026-01-05');assert.equal(run('cwWeekOne(2025)'),'2024-12-30');assert.equal(run('cwWeekOne(2027)'),'2027-01-04');
assert.equal(run('cwWeekCount(2025)'),53,'12/29~1/2 is week 53 of 2025');
assert.equal(run('cwWeekCount(2026)'),52);
assert.equal(run('cwRange(2026,50).start+"~"+cwRange(2026,50).end'),'2026-12-14~2026-12-18','week 50 = 12/14~12/18 as in the sheet');
assert.equal(run('cwRange(2026,52).start+"~"+cwRange(2026,52).end'),'2026-12-28~2027-01-01');
assert.equal(run('cwRange(2026,41).start'),'2026-10-12');
assert.equal(run('cwRange(2026,41).end'),'2026-10-16');
assert.equal(run('cwRange(2026,41).weekEnd'),'2026-10-18','the calendar week ends on Sunday (only used to tell whether a week is over)');
// 2026-12-10: 미팅 주차 = 보고 주차 금~목(그 주 월요일 직전 금요일 ~ 그 주 목요일). 사용자: "49주차는 11/27~12/3 — 금요일부터 목요일까지 확인".
assert.equal(run('cwRange(2026,41).meetStart'),'2026-10-09','the meeting week starts on the Friday before');
assert.equal(run('cwRange(2026,41).meetEnd'),'2026-10-15','and ends on Thursday');
assert.equal(run('cwRange(2026,48).meetStart+"~"+cwRange(2026,48).meetEnd'),'2026-11-27~2026-12-03','week 49 meetings = 11/27~12/3');
assert.equal(run('cwRange(2026,48).start+"~"+cwRange(2026,48).end'),'2026-11-30~2026-12-04','week 49 inquiries stay Mon~Fri');
assert.equal(run('cwRange(2026,41).sheetStart+"~"+cwRange(2026,41).sheetEnd'),'2026-10-09~2026-10-15','the sheet week row is the same Fri~Thu week');
assert.equal(run("cwMeetSect('meetExe')&&cwMeetSect('owner')&&!cwMeetSect('inquiry')&&!cwMeetSect('weekly')"),true,'meeting screens label the week by the meeting period');
// 2026-12-10: 보고 월 — 미팅 주차가 어느 달 몇 주차인지(시트 표가 없으면 그 주 화요일이 든 달). 11/27~12/3 = 12월 1주차, 10/30~11/5 = 11월 1주차, 9/25~10/1 = 9월.
assert.equal(run("JSON.stringify(cwReportMonths(2026).filter(x=>[39,40,44,47,48,49].includes(x.week)).map(x=>[x.week,x.month,x.nth,x.first]))"),'[[39,9,5,false],[40,10,1,true],[44,11,1,true],[47,11,4,false],[48,12,1,true],[49,12,2,false]]','report months follow the Fri~Thu weeks');
assert.equal(run("cwReportMonths(2026).filter(x=>x.first).map(x=>x.month).join(',')"),'1,2,3,4,5,6,7,8,9,10,11,12','every month starts exactly once');
assert.equal(run("cwReportMonths(2026).length"),52);
assert.equal(run("cwPeriod('12/26~1/1',2026,1).start"),'2025-12-26');
assert.equal(run("cwPeriod('12/26~1/1',2026,1).end"),'2026-01-01');
run(`V10.payload={tongye:[],weeklyMeetings:{sheets:[{sheet:'26.10',rows:[['날짜','주차','총 미팅용량','총 미팅건수','마케팅 미팅용량','마케팅 미팅건수','소개 미팅용량','소개 미팅건수'],['10/9~10/15','2주차','3017.305 kW','11 건','2620.63 kW','9 건','396.675 kW','2 건'],['10/23~10/29','4주차','','','','','','']]},{sheet:'26.11',rows:[['10/23~10/29','4주차','','','','']]}]},
 mal:[['','','2026'],[],['','','9월 전체 문의'],['','','날짜','주차','총 문의건수','그랜드썬 문의건수','SP 문의건수','유지에스 문의건수'],
  ['','','09/27 ~ 10/03','5주차','124 건','116 건','8 건',''],['','','10/01 ~ 10/03','1주차','43 건','43 건','',''],['','','10/04 ~ 10/10','2주차','139 건','138 건','1 건',''],['','','10/11 ~ 10/17','3주차','167 건','162 건','5 건',''],['','','10/18 ~ 10/24','4주차','','','','']],
 yearData:{2026:{records:[
  {no:'10-1201',inquiryDate:'2026-10-12',ct:'진행',src:'마케팅',corp:'그랜드썬'},{no:'10-1202',inquiryDate:'2026-10-12',ct:'종료',src:'마케팅',corp:'그랜드썬'},{no:'sp10-1301',inquiryDate:'2026-10-13',ct:'진행',src:'마케팅',corp:'SP'},
  {no:'10-1401',inquiryDate:'2026-10-14',ct:'소개 (진행)',src:'소개',corp:'그랜드썬'},{no:'10-1601',inquiryDate:'2026-10-16',ct:'',src:'마케팅',corp:'그랜드썬'},{no:'10-1701',inquiryDate:'2026-10-17',ct:'진행',src:'마케팅',corp:'그랜드썬'},
  {no:'10-0101',inquiryDate:'2026-10-01',ct:'계약',src:'마케팅',corp:'그랜드썬'}]}}};`);
assert.equal(run('cwData(2026,41).sheet.count'),11,'monthly sheet week row is kept for cross-checking');
assert.equal(run('cwData(2026,41).sheet.capacity'),3017.305);
run(`const LEDGER=[{date:'2026-10-09',cap:100,src:'마케팅',own:'조성현'},{date:'2026-10-15',cap:250.5,src:'소개',own:'진으뜸'},{date:'2026-10-16',cap:50,src:'마케팅',own:'조성현'},{date:'2026-10-08',cap:70,src:'마케팅',own:''}];`);
// 2026-12-10: 주간 미팅 = 미팅 원장의 미팅날짜가 그 주차의 보고 주차(금~목)에 든 미팅. 주간 업무 진행사항 시트의 같은 주차 줄과 같은 기간.
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.source'),'ledger','weekly meetings are counted from the ledger');
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.n'),2,'10/09 (Fri) and 10/15 (Thu) fall in 10/09~10/15; 10/16 (Fri) starts the next meeting week');
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.cap'),350.5);
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.marketing.n'),1);
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.referral.n'),1);
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.referral.cap'),250.5);
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").sheet.count'),11,'the sheet row of the same Fri~Thu week stays available for cross-checking');
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.scheduled'),1,'future-dated ledger meetings (10/15) are flagged as scheduled');
assert.equal(run('cwData(2026,41,V10.payload,LEDGER,"2026-10-10").meeting.owners[0].name'),'조성현','owner split comes from the ledger');
assert.equal(run('cwData(2026,40,V10.payload,LEDGER,"2026-10-10").meeting.n'),1,'only 10/08 falls in 10/02~10/08');
assert.equal(run('cwData(2026,40,V10.payload,LEDGER,"2026-10-10").meeting.cap'),70);
assert.equal(run('cwData(2026,42,V10.payload,LEDGER,"2026-10-10").meeting.n'),1,'10/16 (Fri) belongs to week 43 (10/16~10/22)');
assert.equal(run('cwData(2026,40,V10.payload,LEDGER,"2026-10-10").meeting.owners[0].name'),'미지정','blank owner is labelled');
assert.equal(run('cwData(2026,40,V10.payload,LEDGER,"2026-10-10").meeting.weekend'),0);
run(`const WEEKEND=[{date:'2026-10-17',cap:10,src:'마케팅',own:'A'},{date:'2026-10-18',cap:20,src:'소개',own:'A'},{date:'2026-10-19',cap:40,src:'마케팅',own:'A'}];`);
assert.equal(run('cwData(2026,41,V10.payload,WEEKEND,"2026-10-30").meeting.n'),0,'10/17 (Sat) is after 10/15 (Thu)');
assert.equal(run('cwData(2026,42,V10.payload,WEEKEND,"2026-10-30").meeting.n'),3,'Sat/Sun/Mon 10/17~10/19 all fall in 10/16~10/22');
assert.equal(run('cwData(2026,42,V10.payload,WEEKEND,"2026-10-30").meeting.weekend'),2,'weekend meetings inside the Fri~Thu week are counted too');
// 주차를 더하면 그 기간 미팅이 빠짐없이 한 번씩 들어간다(겹치거나 비는 날이 없다).
assert.equal(run('[40,41,42].reduce((n,w)=>n+cwData(2026,w,V10.payload,LEDGER,"2026-12-31").meeting.n,0)'),4,'consecutive Fri~Thu weeks neither overlap nor leave gaps');
assert.equal(run('cwData(2026,41).totals.total'),167,'whole-inquiry week comes from the 말 weekly table');
assert.equal(run('cwData(2026,41).totals.gs'),162);
assert.deepEqual(JSON.parse(JSON.stringify(run('cwData(2026,41).totals.missing'))),[]);
assert.equal(run('cwData(2026,39).totals.total'),167,'a week across the month boundary sums both partial rows (09/27~10/03 + 10/01~10/03)');
assert.equal(run('cwData(2026,42).totals'),null,'a blank 말 row is not zero');
assert.equal(run('cwData(2026,41).biz.all.total'),5,'business inquiries are counted from the ledger by inquiry date, Mon~Fri only');
assert.equal(run('cwData(2026,41).biz.all.gs'),3,'그랜드썬 column excludes referrals');
assert.equal(run('cwData(2026,41).biz.all.ref'),1);
assert.equal(run('cwData(2026,41).biz.active.total'),3,'진행 counts 진행 and 소개 (진행), not blank or 종료');
assert.equal(run('cwData(2026,39).biz.active.total'),1,'계약 counts as active');
assert.equal(run('cwData(2025,42).totals'),null,'no leakage across selected years');
assert.equal(run('cwData(2025,42).biz'),null,'years without a ledger stay blank');
assert.equal(run('cwData(2026,43).sheet.count'),null,'blank future rows are not zero');
assert.equal(run('cwMeetingRows(V10.payload).length'),2,'same week across sheets is deduplicated');
assert.equal(run("cwValue('0 건')"),0);
assert.equal(run("cwValue('')"),null);
assert.equal(run("cwPeriod('13/1~13/7',2026,1)"),null);
run(`const oldSheet={sheet:'25.10',rows:[['날짜','주차','총 미팅용량','총 미팅건수','마케팅 계약','소개 계약'],['10/10~10/16','2주차','1200 kW','5 건','2 건','3 건']]};`);
assert.equal(run('cwMeetingRows({weeklyMeetings:{sheets:[oldSheet]}})[0].marketingCount'),null,'old contract columns must not be reported as meeting counts');
run(`oldSheet.rows[0][4]='마케팅 미팅용량';oldSheet.rows[0][5]='마케팅 미팅건수';`);
assert.equal(run('cwMeetingRows({weeklyMeetings:{sheets:[oldSheet]}})[0].marketingCount'),3);
// 2026-12-08: 새로 열면 항상 이번 주 — 고른 주차를 브라우저에 저장하지 않는다.
assert.ok(!(await readFile(new URL('weekly.js',base),'utf8')).includes('v10_consultingWeeks'),'the selected week is not persisted');
assert.equal(run('Object.keys(CW.weeks).length'),0);
// 2026-12-08: 연간 주차별 그래프 — 자료 없는 주는 비우고(0 으로 그리지 않음), 주차마다 누를 수 있는 칸이 있다.
run(`var esc=s=>String(s),v10Today=()=>'2026-10-15';V10.colors=['#1','#2','#3','#4','#5','#6'];
 var CHART_ITEMS=Array.from({length:53},(_,n)=>({range:cwRange(2026,n+1),total:n<40?100+n:null,biz:n<40&&n!==20?50+n:null,active:n<40?10:null,mt:n<40?(n%7):null,cap:n<40?(n%7)*120.5:null}));
 var CHART=cwYearChart(2026,30,CHART_ITEMS);`);
assert.equal((run('CHART').match(/class="cw-year-hit"/g)||[]).length,53,'one clickable column per week');
assert.ok(run('CHART').includes('data-cw-week="53"'));
assert.ok(!/NaN|undefined|Infinity/.test(run('CHART')),'no broken numbers in the chart');
assert.equal((run('CHART').match(/class="cw-year-line"/g)||[]).length,3,'three inquiry lines');
assert.equal((run('CHART').match(/class="cw-year-line" d="([^"]*)"/g)||[])[1].split('M').length-1,2,'a missing week breaks the line instead of dropping to zero');
assert.equal((run('CHART').match(/<path d="M[^"]*Z" fill="#4"/g)||[]).length,2*run('CHART_ITEMS.filter(x=>x.mt>0).length'),'bars only where there is a value');
assert.equal(run('CW.yearTip.length'),53);
assert.ok(run('CW.yearTip[45]').includes('—'),'future weeks read as no data, not zero');
assert.ok(run('CHART').includes('이번 주'),'this week is marked');
assert.equal(run('cwNice(21)'),30);assert.equal(run('cwNice(142)'),200);assert.equal(run('cwNice(6837)'),8000);assert.equal(run('cwNice(7)'),8);assert.equal(run('cwNice(1)'),2);assert.equal(run('cwNice(0)'),1);
const gs=await readFile(new URL('weekly-data.gs',base),'utf8');
const server=vm.createContext({SpreadsheetApp:{openById(){throw Error('access denied');}},Date});
vm.runInContext(gs,server);
assert.equal(vm.runInContext('collectWeeklyMeetingDataV10().errors[0]',server),'access denied');
console.log('PASS: independent week boundaries, 52/53 weeks, cross-year matching, source values, missing-data semantics and isolated source errors');
