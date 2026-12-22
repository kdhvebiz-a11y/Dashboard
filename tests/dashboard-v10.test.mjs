import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../apps-script/v10/index.html',import.meta.url),'utf8');
const server=await readFile(new URL('../apps-script/v10/대시보드.gs',import.meta.url),'utf8');
assert.ok(!html.includes('id="presentBtn"'),'legacy presentation-mode button is removed');
assert.ok(!html.includes('발표 모드'),'legacy presentation-mode label is removed');
new vm.Script(server);
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
blocks.forEach(s=>new vm.Script(s.replace('<?!= DATA ?>','null')));
const elements=new Map();
function element(key){
 if(elements.has(key))return elements.get(key);
 const e={value:'전체',innerHTML:'',textContent:'',checked:false,dataset:{},style:{},
  classList:{add(){},remove(){},toggle(){}},firstChild:{textContent:''},
  addEventListener(){},querySelectorAll(){return [];},querySelector(){return element('child');},
  setAttribute(){},getAttribute(){return null;},closest(){return element('parent');},
  prepend(){},insertBefore(){},appendChild(){},replaceWith(){},cloneNode(){return element(key+'clone');}};
 elements.set(key,e);e.parentNode=key==='parent'?e:element('parent');return e;
}
const document={body:element('body'),querySelector:element,querySelectorAll:()=>[],getElementById:id=>element('#'+id),addEventListener(){},createElement:tag=>element('create-'+tag),documentElement:element('html')};
const context=vm.createContext({document,window:{scrollTo(){},addEventListener(){},__INLINE_DATA__:null},navigator:{},localStorage:{getItem(){return null;},setItem(){},removeItem(){}},console,Intl,Date,Map,Set,setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},URL,Blob,FormData,alert(){}});
let source=blocks[1].replace('v10InstallControls();','').replace('easyInstall();','').replace('v10Boot();','');
vm.runInContext(source,context);
const run=s=>vm.runInContext(s,context);
// 2026-12-08 비밀번호: 계약 자료는 화면 파일에 없고 서버 파일에만 있다(비밀번호 확인 뒤 받아 옴). 테스트는 서버 파일에서 꺼내 넣는다.
assert.equal(run('CONTRACT_DATA.records.length'),0,'the page itself carries no contract records');
assert.ok(!/"reportMonth"\s*:|"plant"\s*:\s*"/.test(html),'no contract rows in index.html');
{const m=server.match(/var DASH_CONTRACT_JSON_ = ("(?:[^"\\]|\\.)*");/);assert.ok(m,'server file keeps the contract data');context.__contracts=JSON.parse(JSON.parse(m[1]));run('CONTRACT_DATA=__contracts');}
assert.equal(run("num('413건 (57.6%)')"),413,'mixed percent cells must use count only');
assert.equal(run("num('17,523.42 kW')"),17523.42);
assert.equal(run("isContract({ct:'미계약'})"),false);
assert.equal(run("isContract({ct:'소개 (계약)'})"),true);
assert.equal(run("isContract({ct:'계약 취소'})"),false);
run(`
 const r=(no,cmo,em,cap,cons,src='마케팅')=>({no,cmo,em,cap,cons,src,ct:'',own:'현장A',corp:'그랜드썬',type:'발전사업 (공장, 창고)',reg:'경기',date:'2026-'+String(em).padStart(2,'0')+'-01',year:2026,meetingYear:2026});
 DB={year:'2026',ledger:[r('01-01',1,7,100,'상담A'),r('07-02',7,7,300,'상담B','소개'),r('08-03',8,8,500,'상담A')],months:[{m:7,mtTot:{n:3,cap:600,mkN:2,mkCap:300,refN:1,refCap:300},corpMt:{},ownWk:[]}],msum:[{m:1,inqTot:100,mkInq:80,refInq:20,mkPwrInq:60,refPwrInq:10},{m:7,inqTot:200,mkInq:150,refInq:50,mkPwrInq:120,refPwrInq:30}],sum:null,sectors:[],regions:[],regionDefs:[],owners:null,stamp:Date.now()};
 V10.current=DB;V10.selectedYear=2026;
 state.owner='전체';state.cons='전체';state.type='전체';state.src='전체';state.corp='전체';state.region='전체';state.query='';
`);
const credits=JSON.parse(run("JSON.stringify(Object.fromEntries(v10ConsultingCredits([{cons:'A',prop:'A'},{cons:'A',prop:'B'},{cons:'',prop:'C'},{cons:'',prop:''},{cons:'B',prop:''}])))"));
assert.equal(credits.A.score,1.5,'same person on both roles earns 1, split earns 0.5');
assert.equal(credits.B.score,1.5,'0.5 from the shared meeting plus 1 as sole consultant');
assert.equal(credits.C.score,1,'proposal author alone earns the full point');
assert.equal(credits['미지정'].score,1,'a meeting with no names goes to 미지정');
assert.equal(credits.A.solo+credits.B.solo+credits.C.solo+credits['미지정'].solo+(credits.A.shared+credits.B.shared)/2,5,'points add up to one per meeting');
assert.ok(run("v10PeoplePanel('cons','cohort')").includes('실적 점수'),'consulting table shows the score column');
assert.equal(run('v10Aggregate([1]).cohort'),1,'Jan inquiry meeting remains in Jan cohort');
assert.equal(run('v10Aggregate([7]).cohort'),1,'July cohort must not include Jan inquiry');
assert.equal(run('v10Aggregate([7]).actual'),3,'actual month uses authoritative mal aggregate');
assert.equal(run('v10Aggregate([7]).actualCap'),600);
assert.equal(run('v10Aggregate([7]).gap'),1,'reconciliation retains difference from ledger');
assert.equal(run('v10Aggregate([7]).power'),150);
run("DB.ledger.push({...DB.ledger[0],no:'future',date:'2099-07-01',meetingYear:2099});DB.ledger.push({...DB.ledger[0],no:'undated',date:'',em:0});");
// 2026-12-09 사용자 요청: 「미팅으로 이어진 건」은 그 달(주)에 들어온 문의에서 발생된 미팅 — 미팅날짜가 잡혀 있으면 아직 가지 않았어도 센다. 날짜가 없는 줄은 세지 않는다.
assert.equal(run('v10Aggregate([1]).cohort'),2,'a booked (future-dated) meeting counts for its inquiry month; an undated row does not');
assert.equal(run("v10Rows([1],'cohort').filter(r=>r.no==='undated').length"),0);
assert.equal(run("easyConversionPoint(1,1,1,0,v10Rows([1],'cohort')).scheduled"),1,'the not-yet-held one is reported as 예정');
run("DB.ledger=DB.ledger.filter(r=>!['future','undated'].includes(r.no));");
assert.equal(run("regionOf('충청권')"),'충청권');
run("state.cons='상담A'");
assert.equal(run('v10Aggregate([7]).actual'),1,'consultant filter uses actual dated ledger');
assert.equal(run('v10Aggregate([7]).actualCap'),100);
assert.equal(run('v10Aggregate([7]).total'),null,'do not claim whole-department inquiries for a person');
assert.equal(run('v10Goals([7]).meeting'),null,'department targets are not personal targets');
run("state.cons='전체';state.src='소개'");
assert.equal(run('v10Aggregate([7]).actual'),1);
assert.equal(run('v10Aggregate([7]).actualCap'),300);
run("state.corp='그랜드썬'");assert.equal(run('v10Aggregate([7]).power'),null,'unknown corporate/referral cross-tab must not be zero');
run("state.corp='전체'");
run("state.src='전체';state.mode='cumulative';state.months=[7]");
assert.equal(run('v10Aggregate(selMonths()).avg'),200,'weighted mean uses summed capacity/count');
run("state.mode='month';state.months=[1,7]");
assert.equal(run('selMonths().join()'),'1,7');
run("state.mode='quarter';state.quarters=[1,3]");
assert.equal(run('selMonths().join()'),'1,2,3,7,8,9');
run("state.query='no match'");assert.equal(run('v10Rows([1,7],"cohort").length'),0);
run("state.query='';state.mode='month';state.months=[7];state.quarters=[]");
for(const key of run('SECTIONS.map(s=>s.k)')){
 run(`state.sect=${JSON.stringify(key)};state.basis=sectOf(state.sect).basis==='exec'?'exec':'cohort'`);
 const result=run(`VIEWS[${JSON.stringify(key)}]()`);
 assert.ok(result.length>0,key+' renders');
 assert.ok(!/NaN|undefined/.test(result),key+' contains no invalid metric');
}
assert.equal(run('v10Goals(Array.from({length:12},(_,j)=>j+1)).contractCap'),150000,'2026 annual capacity target is 150 MW');
assert.equal(run('v10Goals([1,2,3]).contractCap'),39300,'quarter capacity target follows the RPS workbook');
assert.equal(run('v10GoalMonth(9).contractCap'),12100,'monthly capacity target follows the RPS workbook');
assert.ok(run('easyOverview()').includes('2026년 연간 목표, 얼마나 달성했나요?'));
assert.ok(run('contractGoalProgress()').includes('목표 <b>150MW</b>'));
assert.ok(run('contractGoalProgress()').includes('2026년 연간 목표, 얼마나 달성했나요?'));
assert.ok(run('contractGoalProgress()').includes('더 필요'));
run("contractFilter.owner='no match';state.cons='no match'");
assert.ok(!run('contractGoalProgress()').includes('실적 미확정'),'department contract target uses independent whole-department actuals');
run("contractFilter.owner='전체';state.cons='전체'");
run("V10.localGoals={'2026-7':{total:200,power:150,meeting:5,contractCount:2,contractCap:1000}};");
assert.equal(run('v10Goals([7]).meeting'),5);
assert.equal(run('v10Goals([7]).contractCount'),2);
run("V10.payload={yearData:{2025:{records:[]},2027:{records:[]}}};v10ActivateYear(2025,false)");
assert.equal(run('DB.ledger.length'),0);assert.equal(run('Number(DB.year)'),2025);
assert.ok(run('v10Years().includes(2027)'));
assert.equal(run('v10Aggregate([1]).total'),0);
run('v10ActivateYear(2026,false);v10CurrentMonth()');
assert.equal(run('state.months[0]'),Number(run('v10Today().slice(5,7)')));
assert.equal(run('EASY_NAV.length'),9,'workspaces include contract, follow-up, presentation and sales-meeting navigation (overview folded into the report)');
assert.ok(!run('SECTIONS.some(s=>s.k==="overall")'),'the overview screen is gone from the rail');
assert.equal(run("EASY_MENU[0].open"),'weekly','weekly view is the landing screen');
assert.equal(run("EASY_NAV.find(x=>x.label==='담당자별 실적').k"),'owner','team navigation opens field meeting owner first');
assert.equal(run("EASY_NAV.findIndex(x=>x.k==='owner')"),3,'team performance is menu 4');
assert.equal(run("EASY_NAV.findIndex(x=>x.k==='followup')"),4,'follow-up is menu 5');
assert.equal(run("EASY_NAV.findIndex(x=>x.k==='presentation')"),7,'performance presentation is menu 9');
assert.equal(run("EASY_NAV.findIndex(x=>x.k==='salesMeeting')"),8,'copy-ready sales meeting report is menu 10');
run(`
 var smInquiryFixture=Array.from({length:40},()=>[]),smMeetingFixture=Array.from({length:25},()=>[]);
 smInquiryFixture[0][27]='2026';smInquiryFixture[0][28]='9';smInquiryFixture[3][27]='09월 전체';
 [['전체 주간문의',616,37,1,0,665],['발전사업 주간 문의',434,35,2,63,534],['발전사업 주간 진행',172,14,1,53,240]].forEach((r,j)=>{smInquiryFixture[6+j][28]=r[0];r.slice(1).forEach((v,k)=>smInquiryFixture[6+j][29+k]=String(v));});
 smInquiryFixture[12][27]='1주차\\n08-31 ~ 09-04';
 [['전체 주간문의',144,11,'','',155],['발전사업 주간 문의',84,10,'',7,101],['발전사업 주간 진행',22,4,'',6,32]].forEach((r,j)=>{smInquiryFixture[12+j][28]=r[0];r.slice(1).forEach((v,k)=>smInquiryFixture[12+j][29+k]=String(v));});
 smInquiryFixture[18][27]='2026년 9월 1주 진행사항 (8/31~9/4)';
 smInquiryFixture[20][27]='08-31';
 [['전체 주간문의',37,2,'','',39],['발전사업 주간 문의',17,2,'',3,22],['발전사업 주간 진행',4,'','',2,6]].forEach((r,j)=>{smInquiryFixture[20+j][28]=r[0];r.slice(1).forEach((v,k)=>smInquiryFixture[20+j][29+k]=String(v));});
 smInquiryFixture[25][27]='주간전체';
 [['전체 주간문의',144,11,'','',155],['발전사업 주간 문의',84,10,'',7,101],['발전사업 주간 진행',22,4,'',6,32]].forEach((r,j)=>{smInquiryFixture[25+j][28]=r[0];r.slice(1).forEach((v,k)=>smInquiryFixture[25+j][29+k]=String(v));});
 smInquiryFixture[30][27]='그랜드썬 문의 TOP 3';smInquiryFixture[30][29]='SP 문의 TOP 3';smInquiryFixture[30][31]='유지에스 문의 TOP 3';smInquiryFixture[30][33]='소개 문의 TOP 3';
 smInquiryFixture[31][27]='발전사업 (토지)';smInquiryFixture[31][28]='24';smInquiryFixture[31][33]='발전사업 (공장, 창고)';smInquiryFixture[31][34]='5';
 smMeetingFixture[0][16]='2 건';smMeetingFixture[1][13]='2026';smMeetingFixture[1][14]='41';smMeetingFixture[1][15]='2026/10/05(월)~2026/10/09(금)';smMeetingFixture[1][17]='이번주는 42 주차';
 smMeetingFixture[2][13]='1.';smMeetingFixture[2][14]='10-0602_경남_김해시_공장_대표_발전사업_미팅가망_소개_상세';
 smMeetingFixture[3][13]='2.';smMeetingFixture[3][14]='10-0619_경기_화성시_근생_직원_발전사업_2026/10/06(화)_그랜드썬_상세';
`);
assert.equal(run('smParseInquiryReport(smInquiryFixture).monthly.length'),3);
assert.equal(run('smParseInquiryReport(smInquiryFixture).weekly[0].metrics[2].values[4]'),'32');
assert.equal(run('smParseInquiryReport(smInquiryFixture).details[0].days[0].metrics[1].values[4]'),'22');
assert.equal(run('smParseInquiryReport(smInquiryFixture).details[0].top[0].items[0].value'),'24');
assert.equal(run('smParseMeetingReport(smMeetingFixture).entries.length'),2);
assert.deepEqual(JSON.parse(run("JSON.stringify(smMinuteEntryParts('10-1926_충남_천안_공장_직원_자가소비_미팅가망_그랜드썬_(주)아마셀코리아 / 자가소비 / 1MW'))")),{main:'10-1926_충남_천안_공장_직원_자가소비_미팅가망_그랜드썬',note:'_(주)아마셀코리아 / 자가소비 / 1MW',source:'그랜드썬'},'source token ends the line; memo becomes the red "_" line');
assert.deepEqual(JSON.parse(run("JSON.stringify(smMinuteEntryParts('10-2202_경기_화성_공장_대표_발전사업_미팅가망_276.06 kW_소개_최창민 수석 / 재진행'))")),{main:'10-2202_경기_화성_공장_대표_발전사업_미팅가망_276.06 kW_소개',note:'',source:'소개'},'referral entries carry no memo line');
run("smSetHidden(smParseMeetingReport(smMeetingFixture),['1'])");
assert.ok(!run("smMinutesReport(smParseInquiryReport(smInquiryFixture),smParseInquiryReport(smInquiryFixture).details[0],smParseMeetingReport(smMeetingFixture))").includes('10-0602_경남'),'hidden meeting rows leave the minutes');
assert.ok(run("smMinutesReport(smParseInquiryReport(smInquiryFixture),smParseInquiryReport(smInquiryFixture).details[0],smParseMeetingReport(smMeetingFixture))").includes('10-0619_경기'),'remaining rows stay');
run("smSetHidden(smParseMeetingReport(smMeetingFixture),[])");
assert.equal(run("smParseMeetingReport(smMeetingFixture).summary.source.find(x=>x[0]==='소개')[1]"),1);
assert.equal(run("smPeriodBounds('2026/10/12(월)~2026/10/16(금)',2026,10).start"),'2026-10-12');
assert.equal(run("smPeriodBounds('11/2~11/6',2026,10).end"),'2026-11-06');
run("state.mode='month';state.months=[9];state.quarters=[];salesMeetingState.target='2026-09-04';V10.payload.tongye=smInquiryFixture;V10.payload.meeting26=smMeetingFixture");
const salesMeetingView=run('easySalesMeeting()');
assert.ok(salesMeetingView.includes('보고 주차 선택'));
assert.ok(salesMeetingView.includes('이전 주')&&salesMeetingView.includes('다음 주')&&salesMeetingView.includes('이번 주'),'sales meeting moves by week only');
assert.ok(salesMeetingView.includes('2026년 35주차'),'annual week follows the sheet numbering (week 1 = 1/5~1/9)');
assert.ok(salesMeetingView.includes('2026/08/31(월)~2026/09/04(금)'));
assert.ok(!salesMeetingView.includes('sm-week-warn'),'the selected inquiry week drives the historical meeting range');
assert.ok(salesMeetingView.includes('월간 · 주차별 문의 현황'));
assert.ok(salesMeetingView.includes('발전사업 (토지)'));
assert.ok(salesMeetingView.includes('이번 주 사업주 미팅'));
assert.ok(salesMeetingView.includes('회의록 형식 복사'));
assert.ok(salesMeetingView.includes('1. 유입별 문의건수'));
assert.ok(salesMeetingView.includes('2. 사업형태별 문의건수'));
assert.ok(salesMeetingView.includes('3. 미팅가망</h3>'));
assert.ok(salesMeetingView.includes('컨설팅-김동호'));
run(`
 V10.payload.yearData[2026]={records:[
  {no:'02-0201',year:2026,cmo:2,inquiryDate:'2026-02-02',ct:'진행',src:'마케팅',type:'발전사업 (토지)',corp:'그랜드썬'},
  {no:'sp02-0301',year:2026,cmo:2,inquiryDate:'2026-02-03',ct:'진행',src:'마케팅',type:'발전사업 (공장, 창고)',corp:'SP'},
  {no:'02-0401',year:2026,cmo:2,inquiryDate:'2026-02-04',ct:'소개',src:'소개',type:'발전사업 (공장, 창고)',corp:'그랜드썬'}
 ]};
 state.mode='month';state.months=[2];salesMeetingState.detailKey='';salesMeetingState.target='2026-02-06';
`);
assert.equal(run('smInquiryForSelection().month'),2,'sales report follows the selected dashboard month');
assert.equal(run('smInquiryForSelection().details.length'),4,'February 2026 exposes four Monday-Friday reporting weeks');
assert.equal(run("smInquiryForSelection().details[0].period"),'2/2~2/6');
// 연도 탭 원장 = 발전사업 문의 원장: 원장 건수는 '발전사업 주간 문의'로, 상태 '진행'은 '발전사업 주간 진행'으로 센다. '전체 주간문의'는 말 시트 주차 표에서만 온다(없으면 빈칸).
assert.equal(run("smInquiryForSelection().details[0].total[1].label"),'발전사업 주간 문의');
assert.equal(run("smInquiryForSelection().details[0].total[1].values[4]"),3,'selected week is rebuilt from inquiry dates');
assert.equal(run("smInquiryForSelection().details[0].total[2].values[4]"),2,'progress counts records whose status says 진행');
assert.equal(run("smInquiryForSelection().details[0].total[0].label"),'전체 주간문의');
assert.ok(run("String(smInquiryForSelection().details[0].total[0].values[4])")!=='3','전체 주간문의 is never the ledger row count');
// 같은 주가 이번 달 마지막 주와 다음 달 1주차에 함께 적혀 있으면 다음 달 것으로 본다(11월은 4주차까지).
assert.equal(JSON.stringify(run(`(()=>{const w=(label,wk,n,cap)=>({label,wk,n,cap,mkN:n,mkCap:cap,refN:0,refCap:0});
 const months=[{m:10,wmeet:[w('10/2~10/8','1주차',16,100),w('10/23~10/29','4주차',10,50)],mtTot:{n:26,cap:150,mkN:26,mkCap:150,refN:0,refCap:0}},
  {m:11,wmeet:[w('10/30~11/5','1주차',16,600),w('11/20~11/26','4주차',8,300),w('11/27~12/3','5주차',1,40)],mtTot:{n:25,cap:940,mkN:25,mkCap:940,refN:0,refCap:0}},
  {m:12,wmeet:[w('11/27 ~ 12/3','1주차',1,40),w('12/4~12/10','2주차',0,0)],mtTot:{n:1,cap:40,mkN:1,mkCap:40,refN:0,refCap:0}}];
 v10TrimSharedReportWeeks(months);return [months[0].wmeet.length,months[1].wmeet.length,months[1].wmeet.at(-1).wk,months[1].mtTot.n,months[1].mtTot.cap,months[1].cutWeek.wk,months[2].wmeet.length,months[2].mtTot.n];})()`)),
 JSON.stringify([2,2,'4주차',24,900,'5주차',2,1]));
// 미팅가망 목록은 미팅 시트 왼쪽 표(A~M)에서 선택 주차(A열)를 직접 골라 만든다 — 시트 오른쪽 목록(O2 주차)이 다른 주를 보고 있어도 같다.
assert.equal(JSON.stringify(run(`(()=>{const rows=[
 ['45','김','2026/11/03(화)','11-0311','부산','영도구','공장','직원','발전사업','2026/11/09(월)','177.375 kW','그랜드썬','메모A'],
 ['46','김','2026/11/12(목)','11-1217','경기','고양시','창고','대표','발전사업','미팅가망','','그랜드썬','메모B'],
 ['46','배','2026/11/13(금)','11-1310','부산','사하구','공장','대표','발전사업','미팅가망','','소개','메모C'],
 ['47','김','2026/11/16(월)','11-1601','경기','','공장','대표','발전사업','미팅가망','','그랜드썬','메모D']];
 const m=smParseMeetingRows(rows,{year:2026,month:11,week:2,period:'11/9~11/13'});
 /* 2026-12-14: 연간 주차가 시트 기준(1/5 = 1주차)으로 바뀌어 11/9~11/13 은 45주차. 위 행들은 예전 ISO 번호(46)로 적혀 있어도, 시트 기준(45)으로 고쳐 적혀 있어도 같은 두 행을 고른다. */
 const fixed=smParseMeetingRows(rows.map(r=>[String(Number(r[0])-1),...r.slice(1)]),{year:2026,month:11,week:2,period:'11/9~11/13'});
 if(fixed.entries.map(e=>e.text).join()!==m.entries.map(e=>e.text).join())return 'numbering mismatch';
 return [m.week,m.entries.length,m.entries[0].text,m.entries[1].text,smParseMeetingRows([],{year:2026,month:11,period:'11/9~11/13'}).ready,JSON.stringify(m.summary.source),JSON.stringify(m.summary.branch),JSON.stringify(m.summary.status)];})()`)),
 JSON.stringify([45,2,'11-1217_경기_고양시_창고_대표_발전사업_미팅가망_그랜드썬_메모B','11-1310_부산_사하구_공장_대표_발전사업_미팅가망_소개_메모C',false,'[["그랜드썬",1],["소개",1]]','[["부산지사",1],["안성지사",1]]','[["미팅가망",2]]']));
// 시트 블록 제목이 지난달 주차(10월 5주)여도 기간이 11/2~11/6이면 11월 1주로 읽는다.
assert.equal(JSON.stringify(run(`(()=>{const r=[];r[0]=[];r[0][27]='2026';r[0][28]='10';const put=(i,ab,ac,v)=>{r[i]=r[i]||[];r[i][27]=ab;r[i][28]=ac;if(v)v.forEach((x,j)=>r[i][29+j]=x);};
 put(3,'2026년 10월 5주 진행사항 (11/2~11/6)','');put(4,'주간전체','전체 주간문의',['144','7','','','151']);put(5,'','발전사업 주간 문의',['107','6','','12','125']);put(6,'','발전사업 주간 진행',['30','5','','8','43']);
 const d=smParseInquiryReport(r).details[0];return [d.month,d.week,d.sheetMonth,d.sheetWeek,d.total[1].values[4]];})()`)),JSON.stringify([11,1,10,5,'125']));
const februarySalesView=run('easySalesMeeting()');
assert.ok(februarySalesView.includes('2026년 2월 1주차'));
assert.ok(!februarySalesView.includes('문의 2026년 10월'),'February must never silently show October inquiry weeks');
assert.equal(run("easyGroup('cons')"),'owner','consultant subtab keeps team navigation active');
assert.equal(run("easyGroup('owner')"),'owner');
run("state.sect='owner';state.basis='cohort'");
const teamView=run("easyPeople('own')");
assert.ok(!teamView.includes('data-v10-section="cons"'),'consultant tab moved out of the team view');
assert.ok(teamView.includes('현장 미팅 담당자'),'team view is field-owner only');
run("state.sect='inquiry'");
const inquiryView=run("easyInquiry()");
// 2026-12-09 사용자 요청: 컨설팅 담당자 실적 표는 문의 · 미팅 전환에서 빼고 「담당자별 실적」 화면(용량 아래)에서만 본다.
assert.ok(!inquiryView.includes('컨설팅 담당자 월별 실적'),'the consultant score table is no longer on the inquiry view');
const consScoreView=run("(()=>{const keep=state.sect,keepU=CW.unit;state.sect='consScore';CW.unit='month';const out=VIEWS.consScore();state.sect=keep;CW.unit=keepU;return out;})()");
assert.ok(consScoreView.includes('컨설팅 담당자 월별 실적'),'it lives on the 담당자별 실적 page');
assert.equal(run("EASY_MENU.find(g=>g.k==='inquiries').items.map(x=>x[0]).join(',')"),'inquiry,bizType,region,capacity,consScore','담당자별 실적 메뉴는 용량 아래');
assert.ok(/\d+건<\/b><small>[\d.]+점/.test(consScoreView),'each consultant cell shows meetings and score');
run("state.sect='owner'");
assert.ok(teamView.includes('담당자 수'),'team view explains the selected period before the table');
assert.ok(teamView.includes('현장A'),'team trend keeps people who worked in another visible month');
assert.ok(teamView.includes('담당자별 월간 미팅 수치'),'team trend includes a visible numeric table below the chart');
assert.ok(teamView.includes('월평균'),'team trend table includes monthly average');
run("state.sect='cons'");
assert.ok(run("easyPeople('cons')").includes('현장 미팅 담당자'),'an old consultant link still opens the field-owner view');
run("state.mode='month';state.months=[9];state.quarters=[]");
const presentation=run('easyPresentation()');
assert.ok(presentation.includes('컨설팅 실적발표'));
assert.ok(presentation.includes('분기별 계약 목표와 실적'));
assert.ok(presentation.includes('분기마다 목표와 실적을 나란히 비교'));
assert.ok(presentation.includes('발전사업 신규 문의와 미팅'),'presentation labels the funnel with development inquiries');
assert.ok(presentation.includes('마케팅 신규 문의와 미팅'),'marketing inquiry trend is separated');
assert.ok(presentation.includes('소개 신규 문의와 미팅'),'referral inquiry trend is separated');
assert.ok(presentation.includes('마케팅 문의 → 미팅'),'marketing conversion is visible above the charts');
assert.ok(presentation.includes('소개 문의 → 미팅'),'referral conversion is visible above the charts');
assert.ok(presentation.includes('전환율'),'the numeric table shows conversion rates');
assert.ok(!presentation.includes('유입별 월간 추세'),'the unreadable combined-scale chart was removed');
const quarterChart=run("v10GroupedBars('분기','비교',[{label:'1분기'},{label:'2분기'}],[{name:'목표',color:'#d38a00',values:[37.5,37.5]},{name:'실적',color:'#139b78',values:[36.3,null]}],'MW')");
assert.ok(quarterChart.includes('1분기'));
assert.ok(!quarterChart.includes('2분기'),'unknown actual is not displayed as zero');
assert.ok(quarterChart.includes('37.5')&&quarterChart.includes('36.3'),'bar values remain visible');
assert.ok(presentation.includes('종합분석 및 개선방안'));
assert.ok(presentation.includes('발표 코멘트 작성·저장'),'presentation clearly labels the editable monthly comment area');
assert.ok(presentation.includes('저장하고 확정'),'presentation exposes a monthly comment save button that confirms the text');
assert.ok(presentation.includes('수정하기')||presentation.includes('저장하고 확정'),'confirmed comments are edited only through 수정하기');
assert.ok(!presentation.includes('최근 문의월은 후속 미팅으로 성과가 더 늘 수 있으므로'),'automatic insight excludes prescriptive advice');
assert.ok(!presentation.includes('data-v10-action="presentationPdf"'),'cover does not duplicate the title PDF button');
assert.ok(presentation.includes('data-month="9"'),'comment editor is keyed to the selected month');
// 2026-12-08 비밀번호: 자료 함수는 이름 끝에 _ 가 붙어 화면에서 직접 부를 수 없고, api() 를 거친다.
assert.ok(server.includes('function getPresentationComment_(year, month)'),'server can load a monthly presentation comment');
assert.ok(server.includes('function savePresentationComment_(input)'),'server can save a monthly presentation comment');
assert.ok(!/\nfunction (getPresentationComment|savePresentationComment|getDashboardData|writeCache)\(/.test(server),'data functions are not callable from the page without the password check');
// 2026-12-14: 연간 주차 = 시트 기준(2026년 1주차 = 1/5~1/9) — 9/14~9/18 은 37주차, 12/14~12/18 은 50주차.
assert.equal(run("easyWeekRange(2026,37).start"),'2026-09-14','week 37 starts on Monday');
assert.equal(run("easyWeekRange(2026,37).end"),'2026-09-18','week 37 ends on Friday');
assert.equal(run("easyWeekRange(2026,50).start+'~'+easyWeekRange(2026,50).end+'/'+easyIsoWeek('2026-12-14')+'/'+easyIsoWeek('2026-01-05')+'/'+easyIsoWeek('2026-01-02')+'/'+easyIsoWeek('2025-12-24')"),'2026-12-14~2026-12-18/50/1/52/52','this week (12/14) is week 50; 12/29~1/2 belongs to 2025 (clamped to 52 for the 52-row goal table)');
assert.equal(run("Array.from({length:52},(_,i)=>easyWeekRange(2026,i+1)).length"),52,'weekly target selector has 52 weeks');
assert.equal(run('easyWeekDefaultGoals().total'),350,'weekly inquiry target is independent of monthly / 52');
assert.equal(run('EASY_INQUIRY_TARGETS.daily'),50);
assert.equal(run('v10GoalMonth(9).total'),1516);
assert.equal(run('v10Goals([1,2,3]).total'),4548,'quarter retains monthly target totals');
assert.equal(run('v10Goals([7,8,9]).total'),3232,'saved July override remains intact');
run("easyGoalState.mode='week';easyGoalState.weeks[2026]=37;state.sect='goal';state.owner='전체';state.cons='전체';state.type='전체';state.src='전체';state.corp='전체';state.region='전체';state.query=''");
const weeklyGoalView=run('VIEWS.goal()');
assert.ok(weeklyGoalView.includes('37주차 · 9/14(월)~9/18(금)'),'weekly goal shows exact Monday-Friday range');
assert.ok(weeklyGoalView.includes('주간 목표 · 52주'),'weekly goal mode remains available');
assert.ok(weeklyGoalView.includes('월간 목표'),'monthly goals remain selectable');
// 2026-12-08 월별 | 주차별: 버튼은 다른 화면으로 넘어가지 않고, 보고 있던 화면을 그 단위로 바꾼다.
{
 assert.ok(!html.includes('cw-open')&&!html.includes("textContent='주간 조회'"),'the 주간 조회 jump button is gone');
 assert.equal(run("CW.unit"),null,'nothing is restored from the browser');
 assert.equal(run("cwUnit('weekly')"),'week','the landing page opens weekly');
 for(const key of ['inquiry','goal','meetExe','owner','contract','region'])assert.equal(run(`cwUnit(${JSON.stringify(key)})`),'month',key+' opens monthly');
 assert.ok(run('VIEWS.goal()').includes('매월 목표 달성'));
 run("CW.unit='week'");
 const goalWeek=run('VIEWS.goal()');
 assert.ok(goalWeek.includes('주차별 목표 달성')&&!goalWeek.includes('매월 목표 달성'),'목표관리 turns weekly in place');
 assert.equal(run('state.sect'),'goal','the unit button never leaves the page');
 assert.ok(goalWeek.includes('주 목표 '+run('i(goalBoardGoals().marketing.week)')+'건'),'weekly inquiry goal is shown');
 assert.equal((goalWeek.match(/data-cw-week="/g)||[]).length,run('cwWeekCount(Number(DB.year))'),'one row per week');
 for(const [key,text] of [['meetExe','주차 미팅 현황'],['owner','주차 현장 미팅 담당자별 실적'],['contract','주차 계약 실적']]){run(`state.sect=${JSON.stringify(key)}`);const out=run(`VIEWS.${key}()`);assert.ok(out.includes(text),key+' has a weekly page');assert.ok(!/NaN|undefined|\[object/.test(out),key+' weekly page has no broken values');}
 // 2026-12-10 계약 주차 = 금~목 · 계약 원장의 보고 월 · 주 칸(정리base 주차 표와 같은 숫자). 사용자: "계약실적의 주차는 금요일부터 목요일까지 · 주차가 모두 월~금이 아니다 · 건마다 다르다".
 assert.equal(run("(()=>{const y=Number(DB.year);let n=0;for(let w=1;w<=cwWeekCount(y);w++)n+=cwContractWeek(cwRange(y,w)).count;return n;})()"),run("(()=>{const y=Number(DB.year);return CONTRACT_DATA.records.filter(r=>!r.cancelled&&r.reportYear===y).length;})()"),'every contract of the year lands in exactly one Fri~Thu report week');
 assert.equal(run(`(()=>{const y=Number(DB.year),src=CONTRACT_DATA.sources.find(s=>Number(s.reportYear)===y),ctl=new Map();if(!src||!(src.weekControl||[]).length)return 'no week table';
  src.weekControl.forEach(w=>ctl.set(w.start,(ctl.get(w.start)||0)+w.capacity));let seen=0,bad=[];
  for(let w=1;w<=cwWeekCount(y);w++){const r=cwRange(y,w);if(!ctl.has(r.meetStart))continue;seen++;const c=cwContractWeek(r);if(!c.byReport||Math.abs(c.capacity-ctl.get(r.meetStart))>0.01)bad.push(w);}
  return seen>=50&&!bad.length?'ok':'seen '+seen+' bad '+bad.join(',');})()`),'ok','each Fri~Thu week equals the 정리base week table (same week listed under two months is merged)');
 assert.equal(run(`(()=>{const keep=CONTRACT_DATA,keepSlots=CW.ctSlots;
  CONTRACT_DATA={sources:[{reportYear:2026,weekControl:[{month:3,nth:5,start:'2026-03-27',end:'2026-04-02',capacity:0,count:0},{month:4,nth:1,start:'2026-03-27',end:'2026-04-02',capacity:300,count:2},{month:12,nth:1,start:'2026-11-27',end:'2026-12-03',capacity:100,count:1}]},{reportYear:2025}],issues:[],
   records:[{reportYear:2026,reportMonth:4,reportWeek:1,date:'2026-04-06',capacity:100,amount:1},{reportYear:2026,reportMonth:4,reportWeek:1,date:'2026-03-30',capacity:200,amount:1},{reportYear:2026,reportMonth:3,reportWeek:5,date:'2026-03-28',capacity:50,amount:1,cancelled:true},
    {reportYear:2026,reportMonth:12,reportWeek:1,date:'2026-12-08',capacity:100,amount:1},{reportYear:2026,reportMonth:12,reportWeek:2,date:'2026-12-01',capacity:70,amount:1},{reportYear:2025,reportMonth:12,reportWeek:1,date:'2025-12-02',capacity:40,amount:1},{reportYear:2025,reportMonth:1,reportWeek:1,date:'2026-12-02',capacity:9,amount:1}]};
  const wk=w=>{const r=cwRange(2026,w),c=cwContractWeek(r);return [r.meetStart.slice(5)+'~'+r.meetEnd.slice(5),cwContractSlotName(r),c.count,c.capacity,c.byReport,cwContractMonth(r,2026)].join('/');};
  const out=[wk(13),wk(48),wk(49),wk(14)].join(' | ');CONTRACT_DATA=keep;CW.ctSlots=keepSlots;return out;})()`),
  '03-27~04-02/4월 1주차/2/300/true/4 | 11-27~12-03/12월 1주차/2/109/true/12 | 12-04~12-10//0/0/false/12 | 04-03~04-09//0/0/false/4',
  '보고 주차 칸이 기준(계약일이 다른 주여도 적힌 주차로) · 두 달에 적힌 같은 주는 합침 · 취소 제외 · 주차 표가 없는 해(2025)는 계약일이 든 금~목 주');
 {const w=run('cwSelected(Number(DB.year))'),r=JSON.parse(run(`JSON.stringify(cwRange(Number(DB.year),${w}))`)),period=run(`cwLabel(${JSON.stringify(r.meetStart)},${JSON.stringify(r.meetEnd)})`);
  run("state.sect='contract'");const ctWeek=run('VIEWS.contract()'),bar=run('cwToolbarHTML(Number(DB.year))');
  assert.ok(ctWeek.includes(period+' 금~목')&&!ctWeek.includes('월~금')&&!ctWeek.includes('계약일 기준'),'the weekly contract page names its Fri~Thu period');
  assert.ok(bar.includes('<small>계약 '+period+' (금~목)')&&bar.includes(w+'주차 · '+period),'the toolbar shows the contract week as Fri~Thu');
  run("state.sect='goal'");const goalWk=run('VIEWS.goal()');
  assert.ok(goalWk.includes('<th>계약 (금~목)</th>')&&goalWk.includes('<small>미팅·계약</small>'+period)&&goalWk.includes('<small>문의</small>'+run(`cwLabel(${JSON.stringify(r.start)},${JSON.stringify(r.end)})`))&&goalWk.includes('주차 기간은 항목마다 다릅니다'),'목표관리 weekly table shows both periods (문의 월~금 · 미팅과 계약 금~목)');}
 run("state.sect='weekly'");
 const weekHome=run('VIEWS.weekly()');
 assert.ok(weekHome.includes('컨설팅 주간 실적')&&weekHome.includes('실제 한 미팅')&&weekHome.includes('이어진 미팅'),'the weekly page shows both ways of counting meetings');
// 2026-12-23 사용자: "이번 주 일자별로 전체 문의 · 발전사업 문의 · 오늘 미팅은 제외 · 이번 주 N주차 합산 · N월 합계 한눈에 · 여기 칸에서는 미팅을 제외" — 맨 위 세 칸은 문의만
{const board=run('cwTodayBoard(null)'),y=Number(run('v10Today().slice(0,4)')),wk=Number(run('cwThisWeek(Number(v10Today().slice(0,4)))'));
 if(board){const days=(board.match(/<tbody>([\s\S]*?)<\/tbody>/)||['',''])[1];
  assert.ok(board.includes('이번 주 일자별 문의')&&board.includes('이번 주 · '+wk+'주차 합계')&&board.includes('월 합계')&&!board.includes('미팅')&&!board.includes('>오늘</b>'),'today board: days of this week · week total · month total, no meetings');
  assert.ok((days.match(/<tr/g)||[]).length===5&&/\(월\)/.test(days)&&/\(금\)/.test(days)&&!/\((토|일)\)/.test(days)&&board.includes('매일 목표 ')&&board.includes('주 목표 ')&&board.includes('월 목표 ')&&!/NaN|undefined/.test(board),'today board: five weekday rows with daily goal');}}
 run("CW.unit='month'");
 const monthHome=run('VIEWS.weekly()');
 assert.ok(monthHome.includes('컨설팅 월간 실적')&&monthHome.includes('실제 한 미팅')&&monthHome.includes('문의에서 이어진 미팅')&&monthHome.includes('data-cw-month="12"'),'월별 on the same page shows the monthly version');
 assert.ok(!/NaN|undefined|\[object/.test(weekHome+monthHome));
 // 월간 화면의 숫자는 기존 월별 화면과 같은 집계를 쓴다
 assert.ok(monthHome.includes(`>${run('i(v10Aggregate(selMonths()).actual)')}<em>건</em>`),'실제 한 미팅 = 미팅실적 화면의 월 집계');
 // 2026-12-09: 조회 단위 버튼은 [년도별 | 분기별 | 월별 | 주차별] 네 개. 년도별 · 분기별 · 월별은 기간 상태가 곧 단위다.
 assert.deepEqual(JSON.parse(run(`JSON.stringify((cwScopeToggle().match(/data-cw-scope="[a-z]+"/g)||[]).map(x=>x.slice(15,-1)))`)),['year','quarter','month','week'],'four unit buttons');
 assert.equal(run(`(()=>{const keep=JSON.stringify(state);state.sect='weekly';const out=[];
  for(const [mode,quarters,months] of [['all',[],[]],['quarter',[4],[]],['month',[],[12]]]){Object.assign(state,{mode,quarters,months});CW.unit='month';out.push(cwUnit()+':'+['컨설팅 연간 실적','컨설팅 분기 실적','컨설팅 월간 실적'].map(t=>VIEWS.weekly().includes(t)?1:0).join(''));}
  const quarter=(()=>{Object.assign(state,{mode:'quarter',quarters:[4],months:[]});return VIEWS.weekly();})();out.push((quarter.match(/data-cw-quarter="/g)||[]).length>=4,!/NaN|undefined|\\[object/.test(quarter));
  const year=(()=>{Object.assign(state,{mode:'all',quarters:[],months:[]});return VIEWS.weekly();})();out.push(year.includes('data-cw-year='),!/NaN|undefined|\\[object/.test(year));
  Object.assign(state,JSON.parse(keep));CW.unit='month';return out.join('|');})()`),'year:100|quarter:010|month:001|true|true|true|true','현황 화면이 년도별 · 분기별 · 월별로 바뀐다');
 // 월별 · 분기별 그래프는 점마다 숫자를 적는다(2026-12-09 사용자 요청)
 assert.ok((monthHome.match(/class="cw-year-val/g)||[]).length>=12,'monthly graph labels every point');
 // 사업형태 · 법인 통합 화면(2026-12-09): 메뉴 한 개, 주차별까지 네 단위 모두.
 run("state.sect='bizType'");
 assert.ok(!run('cwScopeToggle()').includes('disabled'),'every unit button works on the merged page');
 assert.equal(run('VIEWS.bizType===VIEWS.corpFunnel'),true,'both old pages open the merged page');
 {
  const mixMonth=run('VIEWS.bizType()');
  for(const text of ['한눈에 보는 경향','사업형태별 문의 · 미팅 · 계약','cf-cards','mix-fold','id="cfBox"','<colgroup><col class="cf-col-lab"><col span="15"></colgroup>'])assert.ok(mixMonth.includes(text),'merged page has '+text);
  assert.ok((mixMonth.match(/id="bizTrendBox"/g)||[]).length<=1,'the trend box is drawn at most once');
  assert.ok(!mixMonth.includes('biz-insight'),'no long sentence list on the merged page');
  run("CW.unit='week'");assert.equal(run('cwUnit()'),'week');
  const mixWeek=run('VIEWS.bizType()');
  assert.ok(mixWeek.includes(run("DB.year+'년 '+cwSelected(Number(DB.year))+'주차'"))&&mixWeek.includes('한눈에 보는 경향')&&mixWeek.includes('사업형태별 문의 · 미팅 · 계약'),'the merged page turns weekly in place');
  assert.ok(!/NaN|undefined|\[object/.test(mixMonth+mixWeek),'merged page has no broken values');
  // 주차별 숫자 = 그 주 월~금에 접수된 문의 원장 줄
  assert.equal(run("(()=>{const sc=mixScope();return sc.sum.all[0];})()"),run("(()=>{const y=Number(DB.year),r=cwRange(y,cwSelected(y));return (cwLedger(V10.payload,y)||[]).filter(x=>x.inquiryDate>=r.start&&x.inquiryDate<=r.end).length;})()"),'weekly inquiries on the merged page = ledger rows of that Mon-Fri week');
  // 주차별에서도 「어디 문의에 집중할까」 기준에 그 주를 고를 수 있다(2026-12-09 사용자 요청)
  assert.ok(mixWeek.includes('data-mix-focus="period"'),'the week itself is offered as a focus basis');
  run("CW.unit='month'");
 }
 // 주차별 문의 · 상담: 가로로 긴 그래프 두 장(1주차부터) + 좌우 화살표, 컨설팅 담당자 실적은 뺀다, 법인 표는 여기로 옮겼다.
 {
  run("state.sect='inquiry';CW.unit='week'");
  const wk=run('VIEWS.inquiry()');
  assert.equal((wk.match(/class="cw-wide-scroll"/g)||[]).length,4,'four wide weekly charts: 문의 · 문의→미팅 · 발전사업 문의→전체 미팅 · 전환율');
  assert.equal((wk.match(/data-cw-wide-step="-1"/g)||[]).length,4,'each has a back arrow');
  for(const title of ['주차별 문의','주차별 문의 → 미팅','주차별 발전사업 문의 → 전체 미팅','주차별 발전사업 미팅 전환율'])assert.ok(wk.includes(`>${title}<`),title);
  assert.ok(wk.indexOf('>주차별 발전사업 문의 → 전체 미팅<')<wk.indexOf('>주차별 발전사업 미팅 전환율<')&&wk.includes('cw-wide-names')&&!wk.includes('마케팅 · 소개별 전환'),'넷째 줄까지 순서대로 · 마케팅 · 소개별 전환 표는 없다');
  assert.ok(wk.includes('data-cw-wide-step="1"')&&wk.includes('>1주<'),'forward arrow and week 1 are drawn');
  assert.ok(!wk.includes('컨설팅 담당자 실적'),'주차별에는 컨설팅 담당자 실적이 없다');
  assert.ok(wk.includes('법인별 문의부터 미팅까지'),'법인 표는 문의 · 미팅 전환(주차별)에 있다');
  run("state.sect='owner'");assert.ok(!run('VIEWS.owner()').includes('컨설팅 담당자 점수'),'주차별 담당자 화면에도 컨설팅 담당자 표가 없다');
  run("CW.unit='month';state.sect='inquiry'");
  assert.ok(run('VIEWS.inquiry()').includes('법인별 문의부터 미팅까지'),'법인 표는 문의 · 미팅 전환(월별)에 있다');
  assert.ok(!run("EASY_MENU.find(g=>g.k==='inquiries').items.some(x=>x[0]==='corp'||x[0]==='corpFunnel')"),'법인 · 법인별 문의미팅계약 메뉴는 없다');
 }
 // 2026-12-09: 「이어진 미팅」 = 그 주 · 그 달에 들어온 문의에서 발생된 미팅(미팅날짜가 잡힌 건, 예정 포함). 주간과 월별이 같은 규칙.
 assert.deepEqual(JSON.parse(run(`(()=>{const y=Number(DB.year),keep=DB.ledger,week=1+Math.floor((Date.parse(y+'-12-07')-Date.parse(cwWeekOne(y)))/604800000);
  DB.ledger=[{no:'sp12-0710',date:'2999-01-01',cap:100,src:'마케팅',type:'발전사업 (공장, 창고)'},{no:'12-0711',date:'2000-01-03',cap:50,src:'마케팅',type:'발전사업 (토지)'},{no:'12-1401',date:'2000-01-03',cap:50,src:'마케팅',type:'발전사업 (토지)'}];
  const s=cwWeekSet(y,week),out=JSON.stringify({held:s.meetings.length,pending:s.pending,power:s.powerMeet.length,start:s.range.start.slice(5)});DB.ledger=keep;return out;})()`)),{held:2,pending:1,power:2,start:'12-07'},'a booked meeting counts as 이어진 미팅 even before it is held; the next week\'s inquiry does not');
 assert.equal(run(`(()=>{const keep=DB.ledger,y=Number(DB.year);DB.ledger=[{no:'12-0710',cmo:12,year:y,meetingYear:2999,date:'2999-01-01',cap:1,src:'마케팅',type:'발전사업 (토지)'},{no:'12-0711',cmo:12,year:y,meetingYear:y,date:y+'-01-03',cap:1,src:'마케팅',type:'발전사업 (토지)'},{no:'11-0101',cmo:11,year:y,meetingYear:y,date:y+'-01-03',cap:1,src:'마케팅',type:'발전사업 (토지)'}];const n=v10Rows([12],'cohort').length;DB.ledger=keep;return n;})()`),2,'monthly 이어진 미팅 uses the same rule (booked meetings included)');
 // 2026-12-09: 미팅 숫자는 통계 탭 미팅 원장만 쓴다. 연도 탭에 미팅날짜가 적혀 있는데 통계 탭에 없는 문의는 숫자에 더하지 않고 경고로 알린다(통계 탭 수식 줄 수가 모자랐던 일).
 assert.deepEqual(JSON.parse(run(`(()=>{const y=Number(DB.year),keepL=DB.ledger,keepR=DB.rawYear,keepP=V10.payload.yearData,week=1+Math.floor((Date.parse(y+'-12-07')-Date.parse(cwWeekOne(y)))/604800000);
  const rec=(no,date)=>({no,year:y,cmo:12,inquiryDate:y+'-12-07',date,em:date?12:0,meetingYear:date?Number(date.slice(0,4)):0,ct:'진행',src:'마케팅',type:'발전사업 (공장, 창고)',reg:'강원권',prop:'P',cons:'C',own:'O',cap:0,corp:'SP'});
  DB.rawYear=false;DB.ledger=[{no:'12-0701',cmo:12,year:y,meetingYear:y,date:y+'-12-08',em:12,cap:10,src:'마케팅',corp:'그랜드썬',type:'발전사업 (토지)',cons:'C',prop:'',own:'O',reg:'경기'}];
  V10.payload.yearData={[y]:{records:[rec('SP12-0710',y+'-12-15'),rec('12-0701',y+'-12-08'),rec('12-0733','')]}};
  const note=v10LedgerGapNote(),out=JSON.stringify({month:v10Rows([12],'cohort').map(r=>r.no),week:cwWeekSet(y,week).meetings.map(r=>r.no),gap:v10LedgerGap().map(r=>r.no),note:note.includes('통계 탭에 빠진 미팅 1건')&&note.includes('SP12-0710')});
  V10.payload.yearData={[y]:{records:[rec('12-0701',y+'-12-08'),rec('12-0733','')]}};const clean=v10LedgerGapNote();
  DB.ledger=keepL;DB.rawYear=keepR;V10.payload.yearData=keepP;return JSON.stringify({...JSON.parse(out),clean});})()`)),{month:['12-0701'],week:['12-0701'],gap:['SP12-0710'],note:true,clean:''},'numbers come from 통계 only; a dated inquiry missing from 통계 is reported, not counted; no warning when nothing is missing');
 // 2026-12-09: 전환율은 전체 · 마케팅 · 소개를 각각 보여 준다(분모 = 그 주 발전사업 문의의 마케팅 · 소개 건수).
 assert.deepEqual(JSON.parse(run(`(()=>{const y=Number(DB.year),keep=DB.ledger,week=1+Math.floor((Date.parse(y+'-12-07')-Date.parse(cwWeekOne(y)))/604800000),row=(no,src,type)=>({no,date:y+'-12-08',cap:1,src,type});
  DB.ledger=[row('12-0701','마케팅','발전사업 (토지)'),row('12-0702','마케팅','발전사업 (공장, 창고)'),row('12-0803','소개','발전사업 (토지)'),row('12-0904','마케팅','자가소비 (공장, 창고)')];
  const x=cwLinked(y,week,{all:{total:10,ref:4}}),out=JSON.stringify({link:x.link,power:x.power,rate:x.rate,mk:[x.mkMeet,x.mkBase,Math.round(x.rateMk*10)/10],ref:[x.refMeet,x.refBase,x.rateRef],cell:cwRateSplit(x)});DB.ledger=keep;return out;})()`)),{link:4,power:3,rate:30,mk:[2,6,33.3],ref:[1,4,25],cell:'30%<small class="cw-rate-split">마케팅 33.3% · 소개 25%</small>'},'weekly conversion is split into 마케팅 and 소개');
 /* 2026-12-23: 이번 주 판(맨 위 세 칸)에서는 미팅 · 전환율을 뺐다 — 다른 주를 고르면 나오는 숫자 칸에 세 비율이 있다 */
 run("state.sect='weekly';CW.unit='week';CW.keepWk=JSON.stringify(CW.weeks);CW.weeks[Number(DB.year)]=Math.max(1,cwThisWeek(Number(DB.year))-1)");
 assert.ok(/전환율 <b>[^<]*<\/b> · 마케팅 <b>[^<]*<\/b> · 소개 <b>[^<]*<\/b>/.test(run('VIEWS.weekly()')),'the weekly tile shows all three rates');
 run("CW.weeks=JSON.parse(CW.keepWk);delete CW.keepWk");
 run("CW.unit='month'");
 assert.ok(/전환율 <b>[^<]*<\/b> · 마케팅 <b>[^<]*<\/b> · 소개 <b>[^<]*<\/b>/.test(run('VIEWS.weekly()')),'the monthly tile shows all three rates');
 run("CW.unit=null;state.sect='goal'");
}
// 계약 자료는 파일마다 바뀌므로 숫자를 고정하지 않고, 원장이 요약표(정리base 월별 집계)와 맞는지로 검사한다.
// 2026-12-10: 계약 파일이 여러 해(2025 · 2026 …) 들어 있다. 화면의 해(DB.year)에 맞는 파일과 그 해의 행으로 견준다(취소 행은 화면 숫자에서 빠진다).
const contractSource=JSON.parse(run('JSON.stringify(CONTRACT_DATA.sources.find(s=>Number(s.reportYear)===Number(DB.year)))'));
const contractYearRows=Number(run('CONTRACT_DATA.records.filter(r=>r.reportYear===Number(DB.year)).length'));
const contractTotal=Number(run('CONTRACT_DATA.records.filter(r=>r.reportYear===Number(DB.year)&&!r.cancelled).length'));
assert.ok(contractTotal>0&&contractSource.rows===contractYearRows,'source row count matches the ledger');
assert.equal(run('CONTRACT_DATA.sources.reduce((t,s)=>t+s.rows,0)'),run('CONTRACT_DATA.records.length'),'every record belongs to one source file');
assert.equal(run('new Set(CONTRACT_DATA.sources.map(s=>s.reportYear)).size'),run('CONTRACT_DATA.sources.length'),'one contract file per year');
assert.ok(/^\d{4}년_RPS프로젝트_\d{4}-\d{2}-\d{2}\.xlsx$/.test(contractSource.name),'source is the RPS workbook');
// 날짜 형식 오류 목록은 원본 파일에 따라 달라진다(10-06 파일 '26.26.29' 1건, 10-27 파일 0건) — 모양만 검사.
assert.ok(Array.isArray(JSON.parse(run('JSON.stringify(CONTRACT_DATA.issues)'))),'issues list exists');
assert.ok(Number(run('CONTRACT_DATA.issues.length'))<=3,'date issues stay rare');
run("state.mode='month';state.months=[1];contractFilter.basis='report'");
assert.equal(run('contractAggregate([1]).count'),contractSource.monthlyControl[0].count,'report month preserves January grouping');
run("contractFilter.basis='date'");
assert.equal(run('contractAggregate([1]).count'),contractSource.monthlyControl[0].count,'contract date cannot change the workbook report-month result');
assert.ok(run("contractMap(CONTRACT_DATA.records.find(r=>r.reportYear===Number(DB.year)&&r.address)).startsWith('https://map.kakao.com/link/search/')"));
// 2026-12-11 사용자: "2025년 포함 그 이전은 그 외가 마케팅" → 가져올 때 「그 외」를 「마케팅」으로 맞춰 담는다(예전에는 단정하지 않았다).
assert.equal(run("CONTRACT_DATA.records.filter(r=>r.source==='그 외').length"),0,'「그 외」 is stored as 마케팅');
assert.ok(run("CONTRACT_DATA.records.some(r=>r.source==='마케팅')"),'marketing rows exist');
assert.equal(run('contractAggregate(Array.from({length:12},(_,i)=>i+1),{basis:"report"}).count'),contractTotal);
assert.equal(run('contractAggregate(Array.from({length:12},(_,i)=>i+1),{basis:"date"}).count'),contractTotal,'workbook rows remain that year\'s results regardless of contract date');
assert.ok(Math.abs(run('contractAggregate(Array.from({length:12},(_,i)=>i+1),{basis:"date"}).capacity')-contractSource.detailCapacity)<0.001);
const lastMonth=contractSource.monthlyControl.filter(m=>m.count>0).pop();
assert.equal(run(`contractAggregate([${lastMonth.month}],{basis:"date"}).count`),lastMonth.count,'latest month count matches the summary sheet');
assert.ok(Math.abs(run(`contractAggregate([${lastMonth.month}],{basis:"date"}).capacity`)-lastMonth.capacity)<0.001,'latest month capacity matches the summary sheet');
assert.ok(run("contractView().includes('카카오맵에서 위치 보기')"));
assert.ok(Number(run('CONTRACT_DATA.issues.length'))===0||run("contractView().includes(CONTRACT_DATA.issues[0].value)"),'date issues, when present, are listed on the contract page');
// 월별 마케팅·소개 계약 비율: 고른 파트의 계약을 마케팅(예전 파일의 '그 외' 포함)·소개(·외주영업·미기재)로 나누고, 합계가 그 파트 건수와 맞아야 한다.
// 2026-12-10: 계약실적을 하위 탭 3개로 나눴다 — 계약 현황 · 팀별 실적 · 사업형태별 실적. 있던 내용은 없애지 않고 자리만 옮겼다.
assert.equal(run("JSON.stringify(EASY_MENU.find(x=>x.k==='contracts').items)"),JSON.stringify([['contract','계약 현황'],['contractTeam','팀별 실적'],['contractBiz','사업형태별 실적'],['contractInq','유입 · 상담 분석']]),'계약실적 has four sub tabs');
// 2026-12-15 사용자: "유입이 소개를 제외하고 그 외로 되어 있으면 마케팅 · 07-2709 면 7월에 유입되었던 건이고 계약일은 8월 · 몇 월에 유입이 많이 되었는지 — 유입경로 · 상담 기록 분석 탭"
assert.equal(run(`(()=>{const keep=CONTRACT_DATA,keepP=V10.payload,keepF=JSON.stringify(CT_INQ);
 const R=(id,y,m,date,no,src,cat='직영',cap=100)=>({id:y+':발전사업(A):'+id,sheet:'발전사업(A)',reportYear:y,reportMonth:m,date,inquiryNo:no,source:src,category:cat,business:'발전사업',capacity:cap,cancelled:false});
 CONTRACT_DATA={sources:[{reportYear:2025},{reportYear:2026}],records:[R(1,2026,8,'2026-08-19','07-2709','마케팅'),R(2,2026,2,'2026-02-10','11-0501','마케팅'),R(3,2026,3,'2026-03-02','G02-2001','마케팅','외주'),R(4,2026,9,'2026-09-01','16-2410','마케팅'),
  R(5,2026,5,'2026-05-02','','마케팅'),R(6,2026,6,'2026-06-02','05-0101','소개'),R(7,2025,12,'2025-12-20','12-0103','마케팅'),R(8,2026,1,'2026-01-15','(24)12-0101','마케팅'),R(9,2026,4,'2026-04-01','sp03-0101','마케팅')]};
 V10.payload={...(keepP||{}),yearData:{2025:{records:[{no:'11-0501',cmo:11,src:'마케팅',date:'2025-11-20',type:'발전사업 (토지)',ct:'계약'},{no:'12-0103',cmo:12,src:'마케팅'},{no:'12-0201',cmo:12,src:'마케팅'}]},2026:{records:[{no:'07-2709',cmo:7,src:'마케팅'},{no:'SP03-0101',cmo:3,src:'마케팅'}]}}};
 CT.cache=null;CT.inqLedger=null;
 const q=id=>{const x=ctInqOf(CONTRACT_DATA.records.find(r=>r.id.endsWith(':'+id)));return [x.state,x.y,x.m,x.how,x.kind,x.lead].filter(v=>v!==undefined).join('/');};
 const parsed=[1,2,3,4,5,8,9].map(q).join(' | ');
 Object.assign(CT_INQ,{src:'마케팅',part:'전체',metric:'count'});const v=VIEWS.contractInq();
 CT_INQ.part='외주';const out=VIEWS.contractInq();CT_INQ.metric='capacity';CT_INQ.part='전체';const cap=VIEWS.contractInq();
 /* 2026-12-15 사용자: "년도별로 볼 수 있게 선택할 수 있게 해라" — 해를 고르면 그 해만 */
 CT_INQ.metric='count';CT_INQ.year='2025';const yv=VIEWS.contractInq();CT_INQ.year='0';const yall=VIEWS.contractInq();
 CONTRACT_DATA=keep;V10.payload=keepP;Object.assign(CT_INQ,JSON.parse(keepF));CT.cache=null;CT.inqLedger=null;
 return [parsed,v.includes('유입경로 · 상담 기록 분석')&&v.includes('2025~2026년 계약 · 마케팅 8건')&&v.includes('문의 날짜 확인 <strong>6</strong>건')&&v.includes('번호 확인 필요 1건')&&v.includes('상담번호 없음 1건'),
  v.includes('문의 달 성적표')&&v.includes('2025년에 들어온 마케팅 문의')&&v.includes('<th>문의 수</th>')&&v.includes('<th>미팅 수</th>')&&v.includes('<th>계약 건수</th>')&&v.includes('<b>1</b><small>50%</small>')&&v.includes('<b>1</b><small>100%</small>')&&v.includes('읽는 법')&&!v.includes('문의 해 × 문의 달')&&!v.includes('2024년에 들어온')
   /* 2026-12-15 사용자: "이런 식으로 더 분석할 게 없나 · 아주 디테일하게" — 문의 → 미팅 → 계약 단계(상담일지 미팅날짜 · 상담번호로 맞춘 계약) */
   &&v.includes('문의 → 미팅 → 계약 단계별 전환')&&v.includes('<em>문의</em><strong>3</strong>')&&v.includes('<em>미팅</em><strong>1</strong>')&&v.includes('<em>계약</em><strong>2</strong>')&&v.includes('문의 → 계약 걸린 기간')&&v.includes('data-ct-inq="src|소개"')&&v.includes('16-2410'),
  out.includes('외주 · 마케팅 1건')&&!out.includes('문의 달 성적표'),cap.includes('MW')&&!/NaN|undefined/.test(v+out+cap),
  yv.includes('class="on" data-ct-inq="year|2025"')&&yv.includes('2025년 계약 · 마케팅 1건')&&yv.includes('2025년 문의')&&!yv.includes('2026년 문의')&&!yv.includes('2026년 계약 (진행 중)')&&!yv.includes('2026년에 들어온')&&yv.includes('2025년 · 문의 달 성적표')
   &&yall.includes('class="on" data-ct-inq="year|0"')&&yall.includes('2026년 문의')&&!/NaN|undefined/.test(yv)].join(' # ');})()`),
 'ok/2026/7/일지/상담일지/23 | ok/2025/11/일지/상담일지/97 | ok/2026/2/추정/G(외주)/10 | bad | none | ok/2024/12/번호/상담일지/410 | ok/2026/3/일지/SP/31 # true # true # true # true # true','inquiry month from the consult number · ledger year · analysis tab');
// 2026-12-17 사용자: "한눈에 · 해마다 팀별 계약 여기도 팀별 년도 흐름처럼 전체 직영 외주 입찰 선택할 수 있게 하는 버튼" — 고른 팀만 쌓고 머리 숫자 · 표도 그 합으로
// 2026-12-17 사용자: "여기서는 직영 외주 입찰이 중복 선택이 안 되게" — 팀 단추는 하나씩(다른 팀을 누르면 바뀌고, 같은 팀을 다시 누르면 전체로). 사업 단추도 2026-12-18 부터 하나씩
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepP=CT.pick.headTeam,keepB=CT.pick.headBiz;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractTeam';
 const head=h=>(h.split('한눈에 · 해마다 팀별 계약')[1]||'').split('</section>')[0];
 CT.pick.headTeam=[];const all=head(VIEWS.contractTeam());CT.pick.headTeam=['직영'];const one=head(VIEWS.contractTeam());CT.pick.headTeam=['입찰','외주'];const two=head(VIEWS.contractTeam());
 CT.pick.headTeam=[];const t1=ctPickToggle('headTeam','직영').join(),t2=ctPickToggle('headTeam','외주').join(),t3=ctPickToggle('headTeam','외주').join(),t4=(ctPickToggle('headTeam','입찰'),ctPickToggle('headTeam','*').join());
 CT.pick.headBiz=[];const b1=(ctPickToggle('headBiz','가'),ctPickToggle('headBiz','나').join());
 /* 2026-12-18 사용자: "사업별 년도 흐름도 하나 선택하면 하나씩만 보이게" — 흐름 그래프의 사업 칩(biz)도 하나씩, 팀 칩(team)은 여러 개 그대로 */
 const keepFB=CT.pick.biz,keepFT=CT.pick.team;CT.pick.biz=[];CT.pick.team=[];const f1=(ctPickToggle('biz','발전사업'),ctPickToggle('biz','PPA 사업').join()),f2=ctPickToggle('biz','PPA 사업').join(),f3=(ctPickToggle('team','직영'),ctPickToggle('team','외주').join());CT.pick.biz=keepFB;CT.pick.team=keepFT;
 CT.pick.headTeam=keepP;CT.pick.headBiz=keepB;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 const rows=ctYearRows(Number(DB.year)),cap=n=>v10Sum(rows.filter(r=>r.category===n),'capacity');
 return [all.includes('class="on" data-ct-pick="headTeam|*"')&&all.includes('data-ct-pick="headTeam|직영"')&&all.includes('data-ct-pick="headTeam|외주"')&&all.includes('data-ct-pick="headTeam|입찰"')&&all.includes('년 직영 ')&&all.includes('골라 볼 수 있습니다(하나씩)'),
  one.includes('class="on" data-ct-pick="headTeam|직영"')&&one.includes('class="" data-ct-pick="headTeam|*"')&&one.includes('직영 계약 <strong>'+ctMw(cap('직영'))+'</strong>')&&one.includes('전체의 ')&&!one.includes('년 외주 '),
  two.includes('외주 계약 <strong>'+ctMw(cap('외주'))+'</strong>')&&!two.includes(' + ')&&!two.includes('class="on" data-ct-pick="headTeam|입찰"')&&two.includes('팀 구분 없음'),
  [t1,t2,t3,t4,b1,f1,f2,f3].join('/')==='직영/외주///나/PPA 사업//직영,외주',!/NaN|undefined/.test(all+two+one)].join();})()`),'true,true,true,true,true','team pick buttons on the yearly team headline');
// 2026-12-17 사용자: "여기서도 각 년도만 클릭하면 그것만 보이게끔" — 걸린 기간 칸: 그래프 위 해 이름을 누르면 그 해 계약만(막대 · 표), 모든 해를 누르면 풀림
assert.equal(run(`(()=>{const keepF=JSON.stringify(CT_INQ);Object.assign(CT_INQ,{src:'전체',part:'전체',metric:'count',year:'0',lead:''});
 const lead=h=>(h.split('문의 → 계약 걸린 기간')[1]||'').split('</section>')[0],years=ctInqSet().yc,y=years[years.length-2];
 const all=lead(VIEWS.contractInq());CT_INQ.lead=String(y);const one=lead(VIEWS.contractInq());CT_INQ.year=String(y);CT_INQ.lead=String(years[0]);const top=lead(VIEWS.contractInq());
 Object.assign(CT_INQ,JSON.parse(keepF));
 const rowsOf=h=>(h.split('<tbody>')[1]||'').split('</tbody>')[0].split('<tr').length-1;
 return [years.length>=3&&all.includes('class="on" data-ct-inq="lead|"')&&years.every(v=>all.includes('data-ct-inq="lead|'+v+'"'))&&rowsOf(all)===years.filter(v=>all.includes('>'+v+'년')).length&&rowsOf(all)>=3,
  one.includes(' on" data-ct-inq="lead|'+y+'"')&&one.includes('class="" data-ct-inq="lead|"')&&one.includes(y+'년 계약만')&&rowsOf(one)===1&&one.includes('위 숫자 = '+y+'년 계약')&&years.every(v=>one.includes('data-ct-inq="lead|'+v+'"')),
  !top.includes('data-ct-inq="lead|')&&!top.includes('계약만')&&rowsOf(top)===1,!/NaN|undefined/.test(all+one+top)].join();})()`),'true,true,true,true','pick one contract year inside the lead-time panel');
// 2026-12-18 사용자: "발전사업 : 발전사업, 임대사업, 협력사EPC, PPA사업 / 자가소비 : 건물지원사업, 환경부사업, 자가소비, 임대사업 — 2개를 각각 합산해서 매년 발전사업 비율이 높아지는지 자가소비 비율이 높아지는지"
// — 두 묶음의 해마다 용량 비중(임대사업은 발전사업 묶음에 한 번만, 리스사업은 자가소비 묶음), 앞 해보다 높아진 쪽을 %p 로
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';
 const h=VIEWS.contractBiz(),sd=(h.split('발전사업 vs 자가소비 · 해마다 어느 쪽 비중이 높아지나')[1]||'').split('</section>')[0];state.sect='contractTeam';const team=VIEWS.contractTeam();
 Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 const D=ctSideData(),L=D[D.length-1],P=D[D.length-2],pc=v=>d1(v*100)+'%',rows=ctYearRows(L.y),cap=ns=>v10Sum(rows.filter(r=>ns.includes(ctBizName(r))),'capacity');
 return [['발전사업','임대사업','협력사 EPC','PPA 사업'].every(b=>ctSideOf({business:b})==='발전사업 묶음')&&['건물지원사업','환경부사업','자가소비','리스사업'].every(b=>ctSideOf({business:b})==='자가소비 묶음')&&ctSideOf({business:'없는 시트'})==='그 밖',
  D.length>=3&&D.every(d=>Math.abs(d.gen.cap+d.self.cap+d.etc.cap-d.tot)<1e-6&&d.gen.n+d.self.n+d.etc.n===d.n)&&Math.abs(L.gen.cap-cap(['발전사업','임대사업','협력사 EPC','PPA 사업']))<1e-6&&Math.abs(L.self.cap-cap(['건물지원사업','환경부사업','자가소비','리스사업']))<1e-6,
  (sd.match(/class="ct-sd-row/g)||[]).length===D.length&&sd.includes('발전사업 묶음 <strong>'+pc(L.gen.share)+'</strong>'+ctMw(L.gen.cap))&&sd.includes('자가소비 묶음 <strong>'+pc(L.self.share)+'</strong>'+ctMw(L.self.cap))&&sd.includes('= 건물지원사업 · 환경부사업 · 자가소비 · 리스사업'),
  (()=>{const ds=L.self.share-P.self.share,dg=L.gen.share-P.gen.share,w=ds>=dg?['자가소비',ds]:['발전사업',dg];return w[1]>0&&sd.includes(w[0]+' ▲ '+d1(w[1]*100)+'%p')&&sd.includes('<b>'+L.y+'년</b>에는 <mark class="'+(w[0]==='자가소비'?'s':'g')+'">'+w[0]+' 묶음</mark> 비중이 높아졌습니다<strong>');})()
   /* 2026-12-18 사용자: "이 부분을 좀 더 강조 · 자가소비 묶음 비중 / 발전사업 묶음 비중 각각 표현" — 큰 한 줄 + 묶음마다 카드(해마다 비중) */
   &&sd.indexOf('자가소비 묶음 비중<em>')>0&&sd.indexOf('자가소비 묶음 비중<em>')<sd.indexOf('발전사업 묶음 비중<em>')&&(sd.match(/class="ct-sd-card /g)||[]).length===2&&(sd.match(/class="ct-sd-step[ "]/g)||[]).length===D.length*2
   &&D.every(d=>sd.includes('<small>'+d.y+'년</small><b>'+pc(d.self.share)+'</b>')&&sd.includes('<small>'+d.y+'년</small><b>'+pc(d.gen.share)+'</b>'))&&!sd.includes('ct-pk-read')
   &&D.every((d,k)=>{if(!k)return true;const p=D[k-1],ds=d.self.share-p.self.share,dg=d.gen.share-p.gen.share;return !(ds<0&&dg<0)||!d.etc.cap||sd.includes('그 밖 ▲ '+d1((d.etc.share-p.etc.share)*100)+'%p');}),
  h.indexOf('한눈에 · 해마다 사업별 계약')<h.indexOf('발전사업 vs 자가소비 · 해마다')&&!team.includes('발전사업 vs 자가소비 · 해마다'),!/NaN|undefined|Infinity/.test(sd)].join();})()`),'true,true,true,true,true,true','generation vs self-consumption share by year');
// 2026-12-17 사용자: "마케팅만 하고 소개는 안 한 이유는?" → "전체로 바꾸길 원한다" — 유입 · 상담 분석을 처음 열 때 유입 = 전체(마케팅 + 소개)
assert.equal(run('CT_INQ.src'),'전체','inquiry analysis opens with every source');
// 2026-12-17 사용자: "여기에도 위에 발전사업 건물지원 환경부사업 버튼 눌러서 보이게" — 사업형태별 실적의 한눈에 칸에도 사업 고르기 단추(고른 사업만 쌓고 머리 숫자 · 표도 그 합으로)
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepP=CT.pick.headBiz;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';
 const head=h=>(h.split('한눈에 · 해마다 사업별 계약')[1]||'').split('</section>')[0];
 const rows=ctYearRows(Number(DB.year)),cap=n=>v10Sum(rows.filter(r=>ctBizName(r)===n),'capacity'),names=ctGroups('biz',{loose:true}).map(g=>g[0]).filter(n=>cap(n)>0).sort((a,b)=>cap(b)-cap(a)),A=names[0],B=names[1];
 CT.pick.headBiz=[];const all=head(VIEWS.contractBiz());CT.pick.headBiz=[A];const one=head(VIEWS.contractBiz());CT.pick.headBiz=[B,A];const two=head(VIEWS.contractBiz());
 CT.pick.headBiz=keepP;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 return [names.length>=2&&all.includes('class="on" data-ct-pick="headBiz|*"')&&names.every(n=>all.includes('data-ct-pick="headBiz|'+n+'"'))&&all.includes('단추로 사업을 골라 볼 수 있습니다(하나씩)'),
  one.includes('class="on" data-ct-pick="headBiz|'+A+'"')&&one.includes('class="" data-ct-pick="headBiz|*"')&&one.includes(A+' 계약 <strong>'+ctMw(cap(A))+'</strong>')&&one.includes('전체의 ')&&!one.includes('년 '+B+' '),
  /* 2026-12-18 사용자: "건물지원사업 클릭하고 환경부사업 클릭하면 하나씩만 보이게 · 같이 보이게 하지 말고" — 둘이 들어 있어도 하나만 */
  two.includes(A+' 계약 <strong>'+ctMw(cap(A))+'</strong>')&&!two.includes(' + ')&&!two.includes('class="on" data-ct-pick="headBiz|'+B+'"'),!/NaN|undefined/.test(all+one+two)].join();})()`),'true,true,true,true','business pick buttons on the yearly business headline');
// 2026-12-17 사용자: "여기는 미팅은 몇 건 되는지도 추가하자 — 문의 · 미팅 비율 · 계약 비율" — 묶음마다 문의 → 미팅 → 계약 세 칸(건수 먼저 · 비율 옆에 작게), 상담 상태는 문의 · 미팅만
// 2026-12-15 사용자: "이런 분석은 아주 좋다 · 이런 식으로 더 분석할 게 없나 · 아주 디테일하게" — 상담일지로 보는 두 칸: 단계별 전환(문의 → 미팅 → 계약) · 어떤 문의가 계약이 되나(사업형태 · 용량 · 권역 · 상태)
assert.equal(run(`(()=>{const keepP=V10.payload,keepF=JSON.stringify(CT_INQ);
 const mk=(y,n,type)=>Array.from({length:n},(_,k)=>({no:'zz'+y+type+k,cmo:1+k%6,src:'마케팅',type,reg:'영남권',cap:k%2?50:500,ct:k%3?'종료':'진행',date:k%4?'':y+'-01-20'}));
 V10.payload={...(keepP||{}),yearData:{2025:{records:[...mk(2025,20,'발전사업 (토지)'),...mk(2025,4,'무응답')]},2026:{records:[...mk(2026,14,'발전사업 (토지)'),...mk(2026,12,'무응답')]}}};
 CT.cache=null;CT.inqLedger=null;Object.assign(CT_INQ,{src:'마케팅',part:'전체',metric:'count',year:'0',cell:''});const v=VIEWS.contractInq();CT_INQ.cell='2026-1';const pk=VIEWS.contractInq();CT_INQ.cell='2026-0';const pkY=VIEWS.contractInq();CT_INQ.cell='';CT_INQ.mix='type~발전사업 (토지)~m';const nm=VIEWS.contractInq();CT_INQ.mix='';CT_INQ.part='외주';const out=VIEWS.contractInq();
 V10.payload=keepP;Object.assign(CT_INQ,JSON.parse(keepF));CT.cache=null;CT.inqLedger=null;
 const mx=(v.split('어떤 문의가 계약이 잘 되나')[1]||'').split('</section>')[0];
 return [mx.includes('사업형태별')&&mx.includes('용량별')&&mx.includes('권역별')&&mx.includes('상담 상태별'),mx.includes('<div class="ct-m3-name"><b>무응답</b>')&&mx.includes('<div class="ct-m3-name"><b>100kW 미만</b>')&&mx.includes('<div class="ct-m3-name"><b>진행</b>')&&mx.includes('class="ct-m3-cell q"')&&mx.includes('class="ct-m3-cell m"')&&mx.includes('class="ct-m3-cell c"')&&mx.includes('<b>4</b>건<small>미팅 비율 28.6%</small>')&&mx.includes('<b>3</b>건<small>미팅 비율 25%</small>')&&mx.includes('<b>0</b>건<small>계약 비율 0%</small>')&&mx.split('상담 상태별')[1].includes('class="ct-m3-cell m"')&&!mx.split('상담 상태별')[1].includes('class="ct-m3-cell c"')&&!mx.includes('<table'),
  v.includes('<em>문의</em><strong>24</strong>')&&v.includes('<em>미팅</em><strong>6</strong>')&&v.includes('<th>미팅 수</th>'),!out.includes('단계별 전환')&&!out.includes('어떤 문의가 계약이 잘 되나'),!/NaN|undefined|Infinity/.test(v+out+pk+pkY),
  /* 2026-12-17 사용자: "여기 문구는 해당하는 년의 월을 선택하면 맞춰 변환돼서 보여지게" — 칸을 고르면 읽는 법 문장이 그 달(연간 칸이면 그 해) 숫자로 */
  v.includes('표에서 달을 누르면 그 달 숫자로 바뀝니다')&&v.includes('data-ct-inq="cell|2026-1"')&&!v.includes(' pick" data-ct-inq="cell|')&&pk.includes('<b>고른 달</b> — <b>2026년 1월</b>에 들어온 마케팅 문의 <b>5건</b> → 미팅 <b>3건</b>(60%) → 계약 <b>0건</b>(0%)')&&pk.split(' pick" data-ct-inq="cell|2026-1"').length===4&&pkY.includes('<b>고른 해</b> — <b>2026년 한 해</b>에 들어온 마케팅 문의 <b>26건</b> → 미팅 <b>7건</b>'),
  /* 2026-12-17 사용자: "몇 년도 채번 어떻게 되나" — 미팅 · 계약 칸을 누르면 그 문의의 상담번호(몇 년 문의 · 문의 달)가 줄 아래에 */
  v.includes('data-ct-inq="mix|type~발전사업 (토지)~m"')&&!v.includes('ct-m3-nums')&&!v.includes('data-ct-inq="mix|type~발전사업 (토지)~c"')&&nm.includes('발전사업 (토지) · 미팅 4건의 상담번호</b><small>2026년에 들어온 문의')&&['0','4','8','12'].every(k=>nm.includes('<span>zz2026발전사업 (토지)'+k+'<small>'))&&nm.split('<div class="ct-m3-nums').length===2&&!/NaN|undefined/.test(nm)].join();})()`),
 'true,true,true,true,true,true,true','funnel and inquiry-mix panels from the consult ledger');
assert.ok((()=>{const v=run('VIEWS.contractInq()');/* 2026-12-15 사용자: "2024~2026년 그래프 겹치니까 보기 힘들다" → 해마다 막대를 나란히(쌓지 않음) · 달마다 합계 · 많은 세 달 순위 */
 /* 2026-12-17 사용자: "문의를 아래로 계약은 위로 위치 변경해 줘" → ① 계약한 달, ② 문의 들어온 달 */
 const season=v.split('① 몇 월에 계약했나')[1]||'';
 return v.includes('문의 달 성적표')&&v.includes('최근 문의에서 앞으로 더 나올 계약(예상)')&&v.includes('계약 크기별 걸린 기간')&&season.includes('class="ct-ib"')&&(season.match(/class="ct-ib-col/g)||[]).length>=24&&season.includes('1위')&&season.includes('② 몇 월에 들어온 문의가 계약이 됐나')&&!v.includes('① 몇 월에 들어온')&&v.includes('달별로 보기 · 계약한 달 / 문의 들어온 달')&&v.indexOf('계약이 많은 달 <strong>')<v.indexOf('계약이 많이 나온 문의 달 <strong>')&&v.includes('계약이 많은 달 <strong>')
  /* 2026-12-15 사용자: "계약 집중 월 원인 분석 — 계약이 많았던 월의 유입 경로 · 상담 기록 → 당시 마케팅 효과" */
  &&v.includes('계약 집중 월 원인 분석')&&(v.split('class="v10-table ct-pk"')[1]||'').split('</tbody>')[0].split('<tr>').length===7&&v.includes('class="ct-pk-tag ')&&v.includes('바로 앞달')&&!season.includes('stacked')&&!/NaN|undefined/.test(v);})(),'inquiry analysis tab renders with the real contract data · side-by-side year bars');
assert.ok((()=>{const v=run('VIEWS.contractInq()');/* 2026-12-15 사용자: "문의 된 것과 계약된 것 색상으로 구분하자" → 문의 = 파랑 계열, 계약 = 초록 계열(진행 중인 해도 같은 계열 빗금) */
 const c=(v.split('① 몇 월에 계약했나')[1]||'').split('② 몇 월에 들어온 문의가 계약이 됐나')[0],q=(v.split('② 몇 월에 들어온 문의가 계약이 됐나')[1]||'').split('계약 집중 월 원인 분석')[0];
 const cols=t=>[...t.matchAll(/class="ct-ib-bar[^"]*" style="--h:[^;]*;--c:(#[0-9a-f]{6})/g)].map(m=>m[1]);
 const green=run('[...ctInqPalC(1),...ctInqPalC(2),...ctInqPalC(3),...ctInqPalC(4),...ctInqPalC(6),CT_INQ_LIVE_C]'),blue=run('[...ctInqPal(1),...ctInqPal(2),...ctInqPal(3),...ctInqPal(4),...ctInqPal(6),CT_INQ_LIVE_Q]');
 const qc=cols(q),cc=cols(c);
 return v.includes('class="ct-ib-kind q">문의</span>')&&v.includes('class="ct-ib-kind c">계약</span>')&&qc.length>0&&cc.length>0&&qc.every(x=>blue.includes(x))&&cc.every(x=>green.includes(x))&&!v.includes('#e8a317');})(),'inquiry bars are blue and contract bars are green');
assert.equal(run("['contract','contractTeam','contractBiz'].map(easyMenuGroup).join()"),'contracts,contracts,contracts');
assert.equal(run("['contractTeam','contractBiz'].every(k=>SECTIONS.some(s=>s.k===k)&&CW_UNIT.includes(k)&&cwContractSect(k)&&typeof VIEWS[k]==='function')"),true,'new tabs are real sections with the unit buttons and the Fri~Thu week bar');
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepF=JSON.stringify(contractFilter),keepPick=JSON.stringify(CT.pick),keepMetric=CT.metric,keepScope=JSON.stringify(CT.scope),y=Number(DB.year),nowM=Number(v10Today().slice(5,7));
 const bad=h=>/NaN|undefined|\\[object/.test(h),set=(unit,extra)=>{Object.assign(state,{mode:unit==='year'?'all':unit==='quarter'?'quarter':'month',months:unit==='month'||unit==='week'?[nowM]:[],quarters:unit==='quarter'?[qOf(nowM)]:[]},extra||{});CW.unit=unit;};
 const out=[];
 /* ① 계약 현황: 옮긴 것은 빠지고, 목록은 접혀 있고(조건이 걸리면 펼침), 월 15MW 선 · 년도별 비교가 붙는다 */
 set('month');state.sect='contract';const st=VIEWS.contract();
 out.push(st.includes('<h2>계약 현황</h2>')&&st.includes('계약 건수 추세')&&st.includes('월별 목표 대비 계약 달성')&&st.includes('카카오맵에서 위치 보기')&&!st.includes('월별 마케팅 · 소개 계약 비율')&&!st.includes('사업 분류별 계약')&&!st.includes('미팅 담당자별 계약')&&!st.includes('팀별 목표 달성'));
 out.push(st.includes('<details class="easy-details ct-list-fold"><summary>계약 상세 목록 · ')&&st.includes('점선 = 월 15MW'));
 contractFilter.query='가';const scoped=VIEWS.contract();contractFilter.query='';out.push(scoped.includes('<details class="easy-details ct-list-fold" open>'));
 set('year');const stYear=VIEWS.contract();out.push(ctYears().length<2||(stYear.includes('년도별 계약 비교')&&stYear.includes('월별 계약 용량 · 해마다 겹쳐 보기')&&stYear.includes('<b>'+y+'년</b>')));
 /* ② 팀별 실적 */
 set('month');state.sect='contractTeam';const team=VIEWS.contractTeam();
 out.push(team.includes(' 팀별 계약 실적</h2>')&&(team.includes('팀별 목표 달성')||team.includes('팀별 요약'))&&team.includes('팀별 월 흐름')&&team.includes(y+'년 월 × 팀')&&team.includes('월별 마케팅 · 소개 계약 비율')&&!team.includes('미팅 담당자별 계약')&&!team.includes('사업 분류별 계약'));
 out.push(team.includes('data-ct-metric="capacity" class="on"')&&team.includes('data-ct-pick="team|직영"')&&team.includes('data-ct-go="'+y+'-01"')&&team.includes('<tr class="ct-total"><th>전체</th>'));
 /* ③ 사업형태별 실적 */
 state.sect='contractBiz';const biz=VIEWS.contractBiz();
 out.push(biz.includes(' 사업형태별 계약 실적</h2>')&&biz.includes('사업별 요약')&&biz.includes('사업별 월 흐름')&&biz.includes(y+'년 월 × 사업')&&biz.includes('사업 분류별 계약')&&!biz.includes('<h3>사업형태별 계약')&&!biz.includes('월별 마케팅 · 소개 계약 비율'));
 out.push(biz.includes('data-ct-pick="biz|발전사업"')&&biz.includes('data-ct-pick="biz|자가소비"')&&biz.includes('<h4><i></i>발전사업</h4>')&&!biz.includes('data-ct-pick="biz|한전 판매"'));
 /* 단위 넷 모두 · 고르기 */
 const units=[];for(const k of ['contractTeam','contractBiz'])for(const u of ['year','quarter','month','week']){set(u);state.sect=k;const h=VIEWS[k]();units.push(!bad(h)&&h.includes(u==='year'?'년도 흐름':u==='quarter'?'분기 흐름':u==='week'?'주차 흐름':'월 흐름')&&h.includes(u==='week'?'금~목 · 보고 주차':'계약 원장 연도·보고 월'));}
 out.push(units.every(Boolean));
 set('year');state.sect='contractBiz';const bizYear=VIEWS.contractBiz();out.push(ctYears().length<2||(bizYear.includes('<th class="ct-sum">전년 대비 (용량)</th>')&&bizYear.includes('사업별 년도 흐름')&&bizYear.includes('<h3>사업별 추세 한눈에 · 년도 × 사업</h3>')&&!bizYear.includes('<h3>년도 × 사업')&&bizYear.split('추세 한눈에').length===2));
 set('month');CT.pick.team=['외주'];CT.metric='count';state.sect='contractTeam';const one=VIEWS.contractTeam();
 out.push(one.includes('data-ct-pick="team|외주" style="--chip:'+V10.colors[1]+'"')&&one.includes('class="on" data-ct-pick="team|외주"')&&one.includes('data-ct-metric="count" class="on"')&&!one.includes('class="on" data-ct-pick="team|*"'));
 /* 사업별 흐름은 사업형태별 실적 한 곳에만 있다(2026-12-14: 팀별 실적의 같은 그래프 · 파트 단추는 뺐다). 위 「파트」에서 전체 · 직영 · 외주 · 입찰을 골라 본다(마케팅 · 소개는 여기서 뺐다).
    칩은 모든 사업을 다 보여 주고(그 파트에 계약이 없는 사업은 흐린 칩 · 누를 수 없음) 파트마다 따로 고른다 */
 CT.pick.team=[];CT.metric='capacity';set('year');state.sect='contractBiz';const everyBiz=ctGroups('biz'),scopeView=name=>{CT.scope.biz=name;return VIEWS.contractBiz();},flowName=n=>(n==='전체'?'':n+' · ')+'사업별 년도 흐름',pk=n=>n==='전체'?'biz':'biz#'+n;
 const allYear=scopeView('전체'),names=ctScopes().filter(x=>!x.lead).map(x=>x.name),scopeOk=names.join()==='전체,직영,외주,입찰'&&!allYear.includes('data-ct-scope="biz|마케팅"')&&!allYear.includes('data-ct-scope="biz|소개"')&&names.every(n=>{const h=scopeView(n);return h.includes('<h3>'+flowName(n))&&h.includes('class="on" data-ct-scope="biz|'+n+'"')&&names.every(m=>m===n||m==='전체'||!h.includes(m+' · 사업별 년도 흐름'));})
  &&allYear.includes('<span class="ct-scope-label">파트</span>')&&allYear.includes('data-ct-pick="biz|*"')&&everyBiz.every(([b])=>allYear.includes('data-ct-pick="biz|'+b+'"'));
 const chipsOk=everyBiz.length>0&&ctScopes().filter(x=>x.filter&&!x.lead).every(x=>{const h=scopeView(x.name);return everyBiz.every(([b,color])=>{const has=ctAllRows().some(r=>x.filter(r)&&ctBizName(r)===b);
  return h.includes(has?'data-ct-pick="'+pk(x.name)+'|'+b+'" style="--chip:'+color+'"':'class="ct-chip-none" disabled title="'+x.name+' 계약 없음" style="--chip:'+color+'">'+b+'</button>');});});
 const mine=ctGroups('biz',{filter:r=>ctTeamName(r)==='직영'})[0],b0=mine?mine[0]:'';if(b0)CT.pick['biz#직영']=[b0];const pickedTeam=scopeView('직영'),otherTeam=scopeView('외주');CT.scope.biz='전체';state.sect='contractTeam';const teamYear=VIEWS.contractTeam();
 out.push(scopeOk&&chipsOk&&(!b0||(pickedTeam.includes('class="on" data-ct-pick="biz#직영|'+b0+'"')&&!pickedTeam.includes('class="on" data-ct-pick="biz#직영|*"')&&otherTeam.includes('class="on" data-ct-pick="biz#외주|*"')))
  &&!teamYear.includes('사업별 년도 흐름')&&!teamYear.includes('data-ct-pick="biz')&&!teamYear.includes('data-ct-scope="team|마케팅"')&&teamYear.includes('class="on" data-ct-pick="team|*"'));
 /* 2026-12-14: 팀별 흐름의 마케팅 · 소개 칩은 뺐다(바로 아래 유입 묶음에 따로 있다). 예전에 골라 둔 값이 남아 있어도 선은 팀만(모두 보기) */
 delete CT.pick['biz@직영'];const leadOff=VIEWS.contractTeam();CT.pick.team=['마케팅','소개'];const leadOn=VIEWS.contractTeam();CT.pick.team=[];
 out.push(!leadOff.includes('data-ct-pick="team|마케팅"')&&!leadOff.includes('data-ct-pick="team|소개"')&&!leadOff.includes('직영 유입</span>')&&leadOff.includes('data-ct-pick="team|직영"')&&leadOn.includes('class="on" data-ct-pick="team|*"')&&!biz.includes('data-ct-pick="biz|마케팅"')&&!bad(leadOff+leadOn)
  &&ctYears().every(y=>{const rows=ctYearRows(y),mk=rows.filter(r=>ctLead(r)==='마케팅').length,ref=rows.filter(r=>ctLead(r)==='소개').length;return ctLeadAvail(y)===(mk+ref>0)&&mk+ref===rows.filter(r=>r.category==='직영'&&(r.source==='마케팅'||r.source==='그 외'||r.source==='소개')).length;})&&CONTRACT_DATA.records.every(r=>r.source!=='그 외'));
 /* 팀별 실적의 묶음(틀 하나) = 팀별 흐름 그래프(위) + 기간 × 팀 표(아래 — 그 백데이터). 년도 단위의 표는 「팀별 추세 한눈에」와 합친 표 하나(2026-12-14). 표는 팀 줄만(2026-12-14: 팀 아래 사업 줄 · 마케팅 · 소개 줄은 뺐다). 파트 단추 · 파란 줄은 없다. 주차 단위에는 묶음이 없다 */
 const inBundle=h=>{const a=h.indexOf('<section class="ct-bundle">'),g=h.indexOf('<h3>팀별 년도 흐름'),m=h.indexOf('<h3>팀별 추세 한눈에 · 년도 × 팀</h3>'),e=h.indexOf('</section></div></details></section>',m),f=h.indexOf('<details class="easy-details ct-fold ct-bundle-fold" data-ct-fold="team-back">');return a>=0&&a<g&&g<f&&f<m&&m<e&&h.split('class="ct-bundle"').length===2&&h.includes('<b>팀별 계약 흐름</b>')&&h.indexOf('ct-bundle-tag">그래프')<g&&h.indexOf('ct-bundle-tag">백데이터')>g&&h.slice(a,g).indexOf('ct-scope')<0;};
 set('week');const weekTeam=VIEWS.contractTeam();set('year');
 out.push(inBundle(teamYear)&&!teamYear.includes(' ct-mark">')&&!teamYear.includes('<tr class="ct-sub')&&!teamYear.includes('ct-lead-tag')&&teamYear.includes('<tr class="ct-trend-all">')&&!teamYear.includes('<h3>년도 × 팀')&&teamYear.split('<h3>팀별 추세 한눈에').length===2&&!biz.includes('ct-lead-tag')&&!weekTeam.includes('ct-bundle')&&!weekTeam.includes('ct-lead-tag')&&!bad(teamYear+weekTeam));
 /* 2026-12-11: 유입 묶음(모든 해를 이은 마케팅 · 소개 흐름 + 월별 비율 표) — 위의 파트(전체 · 직영 · 외주 · 입찰) 단추로 바꾼다(미팅 담당자별 계약 표는 2026-12-14 에 뺐다). 표는 낮은 줄, 합계 = 그 파트의 건수 */
 const srcOf=name=>{CT.scope.team=name;return VIEWS.contractTeam();},yearRows=ctYearRows(y),n=k=>k.toLocaleString('ko-KR');
 const srcOk=['전체','직영','외주','입찰'].every(name=>{const h=srcOf(name),rows=name==='전체'?yearRows:yearRows.filter(r=>r.category===name),mk=rows.filter(r=>ctSrcName(r)==='마케팅').length,ref=rows.filter(r=>ctSrcName(r)==='소개').length;
  const part=(h.split('<section class="ct-bundle ct-bundle-src">')[1]||'').split('</section></div></section>')[0];
  return part.includes('class="on" data-ct-scope="team|'+name+'"')&&part.includes('<h3>'+(name==='전체'?'':name+' · ')+'마케팅 / 소개 흐름</h3>')&&part.includes('ct-src-table ct-src-tight')&&part.indexOf('마케팅 / 소개 흐름')<part.indexOf('년도별 마케팅 · 소개 계약 비율')&&(name!=='전체'||(part.indexOf('마케팅 / 소개 읽기')>part.indexOf('마케팅 / 소개 흐름')&&part.indexOf('마케팅 / 소개 읽기')<part.indexOf('년도별 마케팅 · 소개 계약 비율')))
   &&(!rows.length||(part.includes('<tr class="ct-src-total"><th>합계</th>')&&part.includes('<td class="ct-src-all"><b>'+n(rows.length)+'건</b>')&&part.includes('>'+n(mk)+'건</b>')&&part.includes('>'+n(ref)+'건</b>')))
   &&!part.includes('직영 합계</th><th')&&h.split('class="on" data-ct-scope="team|'+name+'"').length===3&&!h.includes('미팅 담당자별 계약')
   /* 2026-12-14 사용자: 비율 표 "여기에 직영, 외주, 입찰 선택하게 해서 각각 볼 수 있게" — 표 바로 위에도 파트 단추(묶음 머리의 것과 같이 움직인다) */
   &&(p=>p.includes('class="on" data-ct-scope="team|'+name+'"')&&['전체','직영','외주','입찰'].every(n=>p.includes('data-ct-scope="team|'+n+'"'))&&p.indexOf('ct-scope')>=0&&p.indexOf('ct-scope')<p.indexOf('ct-src-table'))((h.split('<section class="v10-panel ct-src-panel">')[1]||'').split('</section>')[0]);});
 /* 한 탭의 파트 단추(유입 묶음 · 담당자 표)는 같이 움직인다. 이 탭에서는 마케팅 · 소개를 파트로 고를 수 없고, 그런 값이 남아 있으면 직영으로 본다 */
 const leadPick=srcOf('마케팅');out.push(srcOk&&!leadPick.includes('data-ct-scope="team|마케팅"')&&leadPick.includes('<h3>직영 · 마케팅 / 소개 흐름</h3>')&&!leadPick.includes('미팅 담당자별 계약')&&leadPick.split('class="on" data-ct-scope="team|직영"').length===3&&!bad(srcOf('전체')));
 /* 2026-12-11: 사업형태별 실적도 같은 틀 — 묶음(사업별 흐름 + 기간 × 사업 표) 위에서 파트를 고르면 그래프와 표가 그 파트의 계약만, 사업형태별 계약 표도 파트 단추 · 용량 큰 순 */
 state.sect='contractBiz';const bizAll=VIEWS.contractBiz();CT.scope.biz='외주';const bizOut=VIEWS.contractBiz();CT.open['biz-grid']=true;set('month');const bizOpen=VIEWS.contractBiz();CT.open={};const bizShut=VIEWS.contractBiz();set('year');CT.scope.biz='전체';state.sect='contractTeam';
 const outRows=yearRows.filter(r=>r.category==='외주'),outCap=ctMw(v10Sum(outRows,'capacity'));
 out.push(bizAll.split('class="ct-bundle"').length===2&&bizAll.includes('<b>사업형태별 계약 흐름</b>')&&bizAll.includes('class="on" data-ct-scope="biz|전체"')&&bizAll.includes('data-ct-pick="biz|발전사업"')&&bizAll.indexOf('사업별 년도 흐름')<bizAll.indexOf('년도 × 사업')
  &&bizOut.includes('외주 · 사업별 년도 흐름')&&bizOut.includes('<h3>외주 · 사업별 추세 한눈에 · 년도 × 사업</h3>')&&bizOut.includes('class="on" data-ct-scope="biz|외주"')&&bizOut.includes('data-ct-pick="biz#외주|*"')&&!bizOut.includes('<h3>사업형태별 계약')&&bizOut.split('class="on" data-ct-scope="biz|외주"').length===2&&bizOut.split('외주 · 사업별 추세 한눈에').length===2
  /* 주목할 변화: 전체 · 직영 · 외주 · 입찰 네 칸, 고른 파트의 칸에 테두리, 칸 머리를 누르면 그 파트로 */
  &&bizAll.includes('주목할 변화 · 전체와 팀별 사업')&&bizAll.split('class="ct-watch-col').length===5&&bizOut.includes('class="ct-watch-col on" style="--team:'+V10.colors[1]+'"')&&bizAll.includes('class="ct-watch-head" data-ct-scope="biz|직영"')&&bizAll.indexOf('주목할 변화')<bizAll.indexOf('사업별 추세 한눈에')
  /* 겹치는 표는 접어 두고, 펼친 것은 다시 그려도 펼친 채로 */
  &&bizShut.includes('<details class="easy-details ct-fold" data-ct-fold="biz-grid"><summary>연도 × 월 표 보기')&&bizOpen.includes('<details class="easy-details ct-fold" data-ct-fold="biz-grid" open>')&&!bizShut.includes('data-ct-fold="biz-sheet"')&&bizShut.includes('<h3>'+y+'년 사업 분류별 계약</h3>')
  &&(!outRows.length||(bizOut.split('외주 · 사업별 추세 한눈에 · 년도 × 사업')[1]||'').split('</table>')[0].includes('<b>'+outCap+'</b>'))&&!bad(bizAll+bizOut));
 out.push(!bad(st+scoped+stYear+team+biz+bizYear+one+teamYear+pickedTeam+allYear+otherTeam));
 Object.assign(state,JSON.parse(keepS));CW.unit=keepU;Object.assign(contractFilter,JSON.parse(keepF));CT.pick=JSON.parse(keepPick);CT.metric=keepMetric;CT.scope=JSON.parse(keepScope);
 return out.join('|');})()`),Array(17).fill('true').join('|'),'계약 현황 · 팀별 실적 · 사업형태별 실적: 자리 옮김 · 네 단위 · 칩과 단추');
// 2026-12-11: 미팅 담당자별 계약 = 용량 칸을 앞에 두고 용량 큰 순(사용자 요청). 다른 표(사업형태별 계약)는 그대로 건수 많은 순.
assert.equal(run(`(()=>{const rows=[{owner:'가',capacity:100,amount:1},{owner:'가',capacity:50,amount:null},{owner:'나',capacity:900,amount:5},{owner:'다',capacity:null,amount:null}],strip=h=>String(h).replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
 return contractGroup(rows,'owner',{by:'capacity'}).map(r=>strip(r[0]).split(' ')[0]+':'+strip(r[2])).join()+'|'+contractGroup(rows,'owner').map(r=>strip(r[0]).split(' ')[0]+':'+strip(r[1])).join();})()`),'나:1,가:2,다:1|가:2,나:1,다:1');
// 2026-12-14 사용자: "미팅 담당자별 계약은 삭제하자" — 팀별 실적 어느 단위에도 그 표가 없다(년도 · 월 · 주차).
assert.equal(run("(()=>{const keepS=JSON.stringify(state),u=CW.unit;state.sect='contractTeam';const out=['year','month','week'].map(unit=>{CW.unit=unit;Object.assign(state,unit==='month'?{mode:'month',months:[Number(v10Today().slice(5,7))],quarters:[]}:{mode:'all',months:[],quarters:[]});const h=VIEWS.contractTeam();return !h.includes('미팅 담당자별 계약')&&!h.includes('원본 N열 담당자')&&!h.includes('담당자 차례');});Object.assign(state,JSON.parse(keepS));CW.unit=u;return out.join();})()"),'true,true,true','owner table removed from the team tab');
/* 숫자: 분류로 나눠도 빠지는 행이 없다(분류 합 = 전체), 사업형태 큰 묶음은 시트 이름으로 정한다, 주차 칸은 금~목 보고 주차 */
assert.equal(run(`(()=>{const y=Number(DB.year),rows=ctYearRows(y),sum=list=>Math.round(v10Sum(list,'capacity')*1000);
 return ['team','biz'].map(kind=>{const K=CT_KINDS[kind],names=ctGroups(kind,{loose:true}).map(g=>g[0]);return sum(rows)===names.reduce((t,n)=>t+sum(rows.filter(r=>K.of(r)===n)),0)&&rows.every(r=>names.includes(K.of(r)));}).join()
  +'|'+['발전사업','자가소비','환경부사업','PPA 사업','리스사업','임대사업','건물지원사업','협력사 EPC','입찰(구분 없음)','처음 보는 시트'].map(b=>ctBizName({business:b})).join()
  +'|'+(()=>{const keepU=CW.unit,keepS=JSON.stringify(state);CW.unit='week';const C=ctCols('week'),w=cwSelected(y),same=C.cols.every((c,k)=>!c.rows||c.rows.length===cwContractWeek(cwRange(y,k+1)).count);Object.assign(state,JSON.parse(keepS));CW.unit=keepU;return same&&C.attr==='data-cw-week'&&C.selected[0]===w;})()
  +'|'+(()=>{const C=ctCols('month'),mine=C.cols.filter(c=>c.year===y);return C.cols.length===12*ctYears().length&&mine.length===12&&mine.filter(c=>c.rows).reduce((t,c)=>t+c.rows.length,0)===rows.length&&C.cols.filter(c=>c.rows).reduce((t,c)=>t+c.rows.length,0)===ctAllRows().length;})();})()`),
 'true,true|발전사업,자가소비,환경부사업,PPA 사업,리스사업,임대사업,건물지원사업,협력사 EPC,입찰(구분 없음),기타|true|true','분류 합 = 전체 · 사업 = 시트 이름 · 주차 = 금~목 보고 주차 · 월 칸은 모든 해를 이어 붙이고 합 = 전체');
// 2026-12-11: 기타(Z) 시트는 사실상 건물지원사업 → 「건물지원사업」으로 담고 부른다(사용자 요청). 원래 시트 이름은 sheet 칸에 남는다.
assert.equal(run("CONTRACT_DATA.records.filter(r=>r.business==='기타').length"),0,'no record is called 기타 any more');
assert.equal(run("CONTRACT_DATA.records.filter(r=>/^기타/.test(r.sheet||'')).every(r=>r.business==='건물지원사업')"),true,'rows of the 기타 sheet are 건물지원사업');
assert.equal(run("CONTRACT_DATA.sources.every(s=>!Array.isArray(s.businesses)||!s.businesses.includes('기타'))&&CT_BIZ.some(x=>x[0]==='건물지원사업')"),true);
// 2026-12-11: 5개년 연속 흐름 — 년도 · 분기 · 월 그래프는 계약 파일이 있는 모든 해를 이어서 그리고, 자료가 없는 해는 비워 둔다. 사업 = 시트 이름. 추세 딱지 · 건당 평균 용량.
assert.equal(run(`(()=>{const years=ctYears(),y=Number(DB.year),C={year:ctCols('year'),quarter:ctCols('quarter'),month:ctCols('month')};
 return [years.length>=2&&years.every((v,k)=>!k||v>years[k-1])&&years.includes(y),
  C.year.cols.map(c=>c.key).join()===years.join()&&C.quarter.cols.length===years.length*4&&C.month.cols.length===years.length*12,
  C.month.cols[0].key===years[0]+'-01'&&C.month.cols[0].mark===years[0]+'년'&&C.month.cols[1].mark===''&&C.quarter.cols[4].key===years[1]+'-Q1'&&C.month.attr==='data-ct-go',
  /* 대시보드에서 고를 수 없는 해의 칸은 눌러도 넘어가지 않는다 */
  C.year.cols.every(c=>!!c.dead===!v10Years().includes(c.year)),
  /* 자료가 없는 해는 빈칸: 팀 구분이 없는 해 · 그 해 파일에 시트가 없는 사업 */
  CONTRACT_DATA.sources.every(s=>s.teams!==false||!ctAvail('team','직영',s.reportYear))&&CONTRACT_DATA.sources.every(s=>!Array.isArray(s.businesses)||s.businesses.includes('PPA 사업')||ctYearRows(s.reportYear).some(r=>ctBizName(r)==='PPA 사업')||!ctAvail('biz','PPA 사업',s.reportYear)),
  ctAvail('biz','발전사업',y)&&ctAvail('team','직영',y)&&ctAvail('all','전체',years[0]),
  /* 해 합계 = 그 해 달 합(월을 알 수 없는 행은 어디에도 넣지 않는다) */
  years.every(v=>ctYearRows(v).every(r=>r.reportMonth&&!r.cancelled))].join();})()`),'true,true,true,true,true,true,true','연속 축 · 빈 해 · 해 합계');
// 2026-12-11: 한눈에(맨 위) — 결론 한 줄 + 해마다 쌓은 막대 + 고른 해의 구성 표. 보고받는 사람이 첫 화면에서 큰 흐름을 본다. 주차 단위에는 없다.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';const y=Number(DB.year),years=ctYears();
 state.sect='contractTeam';const team=VIEWS.contractTeam(),hT=ctHeadline('team');state.sect='contractBiz';const biz=VIEWS.contractBiz(),hB=ctHeadline('biz');CW.unit='week';const wk=VIEWS.contractBiz();CW.unit='month';Object.assign(state,{mode:'month',months:[Number(v10Today().slice(5,7))]});const bizM=VIEWS.contractBiz();
 Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 const cols=h=>(h.match(/class="ct-stack-col/g)||[]).length,total=ctMw(v10Sum(ctYearRows(y),'capacity')),bad=h=>/NaN|undefined|\\[object/.test(h);
 return [years.length<2||(cols(hT)===years.length&&cols(hB)===years.length&&hT.includes('class="ct-stack-col on"')&&hT.includes('<strong>'+total+'</strong>')&&hB.includes('<strong>'+total+'</strong>')&&!bad(hT+hB)),
  years.length<2||(team.indexOf('ct-head-panel')>0&&team.indexOf('ct-head-panel')<team.indexOf('팀별 추세 한눈에')&&biz.indexOf('ct-head-panel')>0&&biz.indexOf('ct-head-panel')<biz.indexOf('사업별 추세 한눈에')),
  /* 사업형태별 · 년도 단위: 요약 카드는 뺀다(같은 숫자가 한눈에 표에 있다). 월 단위에는 둘 다 */
  years.length<2||(!biz.includes('사업별 요약')&&bizM.includes('사업별 요약')&&bizM.includes('ct-head-panel')),
  !wk.includes('ct-head-panel'),
  /* 한 해 전체를 고르면 목표 카드의 숫자는 한 번만(1~12월 = 연간) */
  !team.includes('팀별 목표 달성')||team.split('class="ct-team-row').length-1===4].join();})()`),'true,true,true,true,true','한눈에 패널 · 같은 숫자를 두 번 적지 않기');
// 2026-12-14: 팀별 목표 달성 카드 — 기간 · 연간 두 줄 모두 큰 글자, 팀 색으로 상자 전체를 두르고, 달성률 색의 기준(100% 이상 · 70% 이상 · 70% 미만)을 위에 적고 숫자마다 꼬리표를 단다. 실적발표 슬라이드의 카드는 그대로.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'month',months:[6],quarters:[]});CW.unit='month';const h=contractTeamGoals(),plain=contractTeamCards([6],'6월',[1,2,3,4,5,6,7,8,9,10,11,12],'연간');Object.assign(state,JSON.parse(keepS));CW.unit=keepU;if(!h)return 'no goals';
 const rows=h.split('class="ct-team-row').length-1,big=h.split('class="ct-team-row big"').length-1,tags=[...h.matchAll(/<b>([0-9.,]+)%<\\/b><span class="ct-rate-tag (ok|warm|low)">([^<]+)</g)];
 return [rows===8&&big===8,h.includes('class="ct-teams ct-teams-framed"'),h.includes('<span class="ct-rate-tag ok">100% 이상 · 달성</span><span class="ct-rate-tag warm">70% 이상</span><span class="ct-rate-tag low">70% 미만</span>')&&h.includes('상자 테두리 색 = 팀'),
  tags.length>0&&tags.every(m=>{const r=Number(m[1].replace(/,/g,''));return r>=100?m[2]==='ok'&&m[3]==='달성':r>=70?m[2]==='warm'&&m[3]==='70% 이상':m[2]==='low'&&m[3]==='70% 미만';}),
  !plain.includes('ct-rate-tag')&&!plain.includes('ct-teams-framed')].join();})()`).replace('no goals','true,true,true,true,true'),'true,true,true,true,true','goal cards: framed, both rows big, labelled rate colours');
// 2026-12-14 사용자: 한눈에 오른쪽 구성 표 "글자 크기 좀 크게" — 줄이 4개 이하(팀별)면 더 크게(.few), 많으면(사업별) 한 단계만 키우고 줄 간격을 줄여 첫 화면에 다 들어오게.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';
 state.sect='contractTeam';const hT=ctHeadline('team');state.sect='contractBiz';const hB=ctHeadline('biz');Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 const ul=h=>h.match(/<ul class="ct-stack-legend([^"]*)">([\\s\\S]*?)<\\/ul>/)||['','',''],n=h=>ul(h)[2].split('<li').length-1,few=h=>ul(h)[1]===' few';
 return ctYears().length<2?'true':[n(hT)>0&&n(hB)>0,(n(hT)<=4)===few(hT),(n(hB)<=4)===few(hB),n(hT),n(hB)].slice(0,3).join();})()`).replace(/^true$/,'true,true,true'),'true,true,true','headline legend: few rows get the larger letters');
assert.ok(html.includes('.ct-stack-legend.few li{font-size:21px')&&/\.ct-stack-legend li\{[^}]*font-size:17\.5px\}/.test(html)&&html.includes('.ct-stack-legend-head{margin:0 0 8px;font-size:16px'),'headline legend letters enlarged (2026-12-14)');
// 2026-12-14: 유입 비율 표는 유입 칸이 있는 모든 해를 위에서 아래로 이어 적는다(줄 = 고른 단위 · 해마다 합계 줄 · 고른 기간은 테두리 · 줄을 누르면 그 기간으로).
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'month',months:[3],quarters:[]});CW.unit='month';const y=Number(DB.year),S=ctScopes()[0],C=ctCols('month'),h=ctSourceTable(C,S);Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 const years=ctYears().filter(v=>ctSrcAvail(v)),months=C.cols.filter(c=>c.rows&&years.includes(c.year)).length,n=k=>k.toLocaleString('ko-KR'),all=years.flatMap(v=>ctYearRows(v));
 return [years.length>=2,h.split('class="ct-src-band"').length-1===years.length,h.split('<tr class="ct-src-year">').length-1===years.length,h.split('<tr class="ct-src-row').length-1===months,
  years.every((v,k)=>!k||h.indexOf('>'+years[k-1]+'년')<h.indexOf('>'+v+'년')),h.includes('<tr class="ct-src-row on" data-ct-go="'+y+'-03"'),h.includes('<tr class="ct-src-total"><th>합계</th>')&&h.includes('<td class="ct-src-all"><b>'+n(all.length)+'건</b>'),
  h.includes('월별 마케팅 · 소개 계약 비율 · '+years[0]+'~'+years[years.length-1]+'년')].join();})()`),'true,true,true,true,true,true,true,true','source table runs through every year with a source column');
// 2026-12-14: 마케팅 / 소개 읽기 — 언제 많고 적었나 · 계절 · 마케팅 뒤 소개는 몇 달 뒤(추세를 뺀 시차 상관). 시차 계산은 만든 자료로 확인한다(석 달 늦게 따라오는 선 → 3개월 뒤가 가장 높다).
assert.equal(run(`(()=>{const a=Array.from({length:36},(_,k)=>10+k*.5+6*Math.sin(k*1.1)),b=a.map((_,k)=>k<3?5:a[k-3]*.5+2),lags=ctLagCorr(a,b,6),best=lags.reduce((p,q)=>q.r>p.r?q:p);
 const flat=ctLagCorr(a,a.map((_,k)=>(k*7)%5),6);return [lags.length===7,best.lag===3,best.r>.95,lags[0].r<best.r,Math.max(...flat.map(x=>x.r))<.5,ctLagCorr([1,2,3],[1,2,3],6).length===0].join();})()`),'true,true,true,true,true,true','lag correlation finds the delay');
assert.equal(run(`(()=>{const S=ctScopes()[0],keepM=CT.metric;CT.metric='count';const R=ctSourceSeries(S,'count'),h=ctSourceRead(S);CT.metric='avg';const viaAvg=ctSourceSeries(S,'avg').M.unit;CT.metric=keepM;if(R.keys.length<18)return 'short';
 const nowY=Number(v10Today().slice(0,4)),nowM=Number(v10Today().slice(5,7)),rows=ctAllRows();
 return [R.keys.every(k=>ctSrcAvail(k.y)&&!(k.y===nowY&&k.m>=nowM)),R.keys.reduce((t,k)=>t+k.mk,0)===rows.filter(r=>ctSrcName(r)==='마케팅'&&R.keys.some(k=>k.y===Number(r.reportYear)&&k.m===Number(r.reportMonth))).length,
  h.includes('<h4>언제 많고 적었나</h4>')&&h.includes('<h4>계절 · 달마다 평균</h4>')&&h.includes('<h4>마케팅 뒤 소개는 몇 달 뒤?</h4>'),h.split('title="마케팅이 늘어난 ').length-1===7,(h.match(/ct-read-bars">(.*?)<\\/div><ul/)||['',''])[1].split('<small>').length-1===12,
  /뚜렷합니다|약하게 보입니다|보이지 않습니다/.test(h),viaAvg==='건',!/NaN|undefined|Infinity/.test(h)].join();})()`).replace('short','true,true,true,true,true,true,true,true'),'true,true,true,true,true,true,true,true','marketing / referral reading panel');
// 2026-12-14 사용자: 「마케팅 / 소개 읽기」 "글자 크기 좀 키워 봐" — 글자를 키우고, 줄이 어중간하게 꺾이지 않게 한 줄에 한 가지씩(가장 많은 달 / 가장 적은 달 / 최근 석 달 + 증감 / 그 앞 석 달).
assert.equal(run(`(()=>{const h=ctSourceRead(ctScopes()[0]);if(!h)return 'short';const when=h.split('<h4>언제 많고 적었나</h4>')[1].split('</article>')[0],season=h.split('<h4>계절 · 달마다 평균</h4>')[1].split('</article>')[0];
 return [when.split('<span>가장 많은 달 ').length-1===2&&when.split('<span>가장 적은 달 ').length-1===2&&when.split('<span>최근 석 달 평균 <strong>').length-1===2,
  !when.includes(' · 가장 적은 달')&&(when.split('class="ct-read-sub">그 앞 석 달 평균 ').length-1)===(when.split('<em class="ct-').length-1),
  season.split('에 가장 많음 · 달 평균 ').length-1===2&&season.split('에 가장 적음 · 달 평균 ').length-1===2&&season.split('<span>달로는 <strong>').length-1===2].join();})()`).replace('short','true,true,true'),'true,true,true','reading panel: one fact per line');
// 2026-12-14 사용자: 주목할 변화 "상승분 옆에 전체 용량 대비 발전사업 등 각각 비율 몇 %" — 줄마다 비중(그 칸 합계 대비) 칸, 칸 이름 줄(사업 · 용량 · 비중 · 전년 대비).
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';const h=ctWatch(ctScopes()[0]);Object.assign(state,JSON.parse(keepS));CW.unit=keepU;if(!h)return 'none';
 const cols=h.split('<article class="ct-watch-col').slice(1),num=t=>Number(t.replace(/[^0-9.]/g,''));
 const ok=cols.every(c=>{const rows=c.split('<li class="').slice(1).filter(r=>!r.startsWith('ct-watch-labels')),shares=rows.map(r=>(r.match(/<u class="ct-watch-share">([^<]*)<\\/u>/)||['',null])[1]);
  const live=rows.filter(r=>!/<span>—<\\/span>/.test(r)).length,sum=shares.reduce((t,v)=>t+(v?num(v):0),0);
  return shares.every(v=>v!==null)&&shares.filter(Boolean).length===live&&shares.filter(Boolean).every(v=>/^[0-9.]+%$/.test(v))&&(!live||Math.abs(sum-100)<0.6)&&c.split('class="ct-watch-labels"').length===2&&c.includes('<u class="ct-watch-share">비중</u>');});
 return [cols.length===4,ok,h.includes('비중 = 그 칸(전체 · 팀) 합계에서 그 사업이 차지하는 비율'),!/NaN|undefined/.test(h)].join();})()`).replace('none','true,true,true,true'),'true,true,true,true','watch panel: share of the column total beside each change');
// 2026-12-14 사용자: "사업별 추세 한눈에와 년도 × 사업을 하나로 만들 수 있나 · 내용은 중복되는 것 같은데" → 년도 단위에서는 합친 표 하나(추세 표 + 그 해 안의 비중 · 앞 해 → 올해 · 해 누르기)가 흐름 그래프의 백데이터 자리에. 월 단위는 그대로(추세 표 따로 + 월 × 사업 표).
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';CT.scope.biz='전체';
 const y=Number(DB.year),years=ctYears(),h=ctTrend('biz',{go:true}),plain=ctTrend('biz'),tabY=VIEWS.contractBiz();state.sect='contractTeam';const teamY=VIEWS.contractTeam();
 CW.unit='month';Object.assign(state,{mode:'month',months:[Number(v10Today().slice(5,7))]});state.sect='contractBiz';const tabM=VIEWS.contractBiz();Object.assign(state,JSON.parse(keepS));CW.unit=keepU;if(years.length<2||!h)return 'none';
 const rows=ctYearRows(y),all=v10Sum(rows,'capacity'),biz=ctGroups('biz').map(([n])=>n).find(n=>rows.some(r=>ctBizName(r)===n)),mine=rows.filter(r=>ctBizName(r)===biz),prev=v10Sum(ctYearRows(y-1),'capacity');
 const totalRow=h.split('<tr class="ct-trend-all">')[1].split('</tr>')[0],last=h.split('</table>')[0];
 return [h.includes('<h3>사업별 추세 한눈에 · 년도 × 사업</h3>')&&plain.includes('<h3>사업별 추세 한눈에</h3>'),
  /* 비중: 그 해 합계 대비 · 합계 줄에는 없다 */
  h.includes('<span>'+i(mine.length)+'건 · '+v10Rate(v10Sum(mine,'capacity'),all)+'</span><span>건당 ')&&!/건 · [0-9.]+%/.test(totalRow)&&plain.includes('<span>'+i(mine.length)+'건 · '+v10Rate(v10Sum(mine,'capacity'),all)+'</span>'),
  /* 해 누르기 · 고른 해 테두리는 합친 표(go)에만 */
  h.includes('<th class="cw-wide-hit on'+(y===Number(v10Today().slice(0,4))?' now':'')+'" data-ct-go="'+y+'"')&&h.split('data-ct-go="'+y+'"').length-1===1+h.split('<tr').length-2&&!plain.includes('data-ct-go')&&!plain.includes('cw-wide-hit'),
  years.filter(v=>!v10Years().includes(v)).every(v=>!h.includes('data-ct-go="'+v+'"')),
  /* 전년 대비 칸: 앞 해 → 올해 용량 */
  h.includes('<th class="ct-sum">전년 대비 (용량)</th>')&&(!prev||!all||totalRow.includes('<small>'+ctMw(prev)+' → '+ctMw(all)+'</small>')),
  /* 탭: 년도 = 합친 표 하나(묶음 안) · 월 = 추세 표 따로 + 월 × 사업 */
  tabY.split('추세 한눈에').length===2&&!tabY.includes('<h3>년도 × 사업')&&tabY.indexOf('<section class="ct-bundle">')<tabY.indexOf('사업별 추세 한눈에 · 년도 × 사업')&&tabY.indexOf('사업별 년도 흐름')<tabY.indexOf('사업별 추세 한눈에 · 년도 × 사업'),
  teamY.split('추세 한눈에').length===2&&!teamY.includes('<h3>년도 × 팀')&&teamY.indexOf('팀별 년도 흐름')<teamY.indexOf('팀별 추세 한눈에 · 년도 × 팀'),
  tabM.includes('<h3>사업별 추세 한눈에</h3>')&&tabM.includes('월 × 사업</h3>')&&tabM.indexOf('<h3>사업별 추세 한눈에</h3>')<tabM.indexOf('<section class="ct-bundle">'),!/NaN|undefined/.test(h+plain)].join();})()`).replace('none','true,true,true,true,true,true,true,true,true'),'true,true,true,true,true,true,true,true,true','trend table and year × table merged into one (year unit)');
// 2026-12-14 사용자: "팀별 목표 달성을 한눈에 · 해마다 팀별 계약 위로 올리자" — 팀별 실적은 목표 달성 → 한눈에 차례(년도 · 월 모두). 사업형태별 실적은 한눈에가 맨 위 그대로.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractTeam';const tY=VIEWS.contractTeam();
 CW.unit='month';Object.assign(state,{mode:'month',months:[Number(v10Today().slice(5,7))]});const tM=VIEWS.contractTeam();CW.unit='year';Object.assign(state,{mode:'all',months:[]});state.sect='contractBiz';const bY=VIEWS.contractBiz();Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 const goal=h=>h.indexOf('<h3>팀별 목표 달성</h3>'),head=h=>h.indexOf('ct-head-panel');
 return [[tY,tM].every(h=>goal(h)<0||head(h)<0||(goal(h)<head(h)&&h.split('<h3>팀별 목표 달성</h3>').length===2)),goal(bY)<0,head(bY)<0||head(bY)<bY.indexOf('<h3>주목할 변화')].join();})()`),'true,true,true','team tab: goals above the headline panel');
// 2026-12-14 사용자: "그래프 년도를 선택하면 옆에 표에서 수치가 자세히 나오게" · "2024년 이전은 왜 선택이 안 돼" — 한눈에 막대는 모든 해를 누를 수 있고(대시보드의 해는 그대로), 누른 해의 구성이 오른쪽 표에 나온다.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepH=CT.head;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';const y=Number(DB.year),years=ctYears();
 CT.head=null;const base=ctHeadline('biz'),old=years[0],mid=years[1];CT.head={y:mid,base:y};const pick=ctHeadline('biz'),pickT=ctHeadline('team');CT.head={y:old,base:y};const first=ctHeadline('biz');CT.head={y:mid,base:y-1};const stale=ctHeadline('biz');CT.head=keepH;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 if(years.length<3||!base)return 'none';
 const rowsOf=v=>ctYearRows(v),cap=v=>ctMw(v10Sum(rowsOf(v),'capacity')),headOf=h=>(h.match(/<p class="ct-stack-legend-head">(.*?)<\\/p>/)||['',''])[1],onCol=h=>(h.match(/class="ct-stack-col on" data-ct-head="(\\d+)"/)||['',''])[1];
 const top=rowsOf(mid).reduce((m,r)=>{const k=ctBizName(r);m[k]=(m[k]||0)+(Number(r.capacity)||0);return m;},{}),big=Object.keys(top).sort((a,b)=>top[b]-top[a])[0];
 return [years.every(v=>base.includes('data-ct-head="'+v+'"'))&&!base.includes('data-ct-go'),
  headOf(base).startsWith('<b>'+y+'년</b>')&&onCol(base)===String(y),
  /* 누른 해: 표 머리 · 테두리 · 합계 · 그 해에 가장 큰 사업이 첫 줄. 머리 문장은 대시보드의 해 그대로 */
  headOf(pick).startsWith('<b>'+mid+'년</b> 사업별 구성 · 합계 '+cap(mid)+' · '+i(rowsOf(mid).length)+'건 · '+(mid-1)+'년 대비')&&onCol(pick)===String(mid)&&pick.includes('<p class="ct-head-main"><b>'+y+'년</b>'),
  (pick.split('<ul class="ct-stack-legend')[1]||'').split('<b>')[1].startsWith(big+'</b>'),
  /* 첫 해: 앞 해가 없으니 「대비」도 증감도 없다 */
  headOf(first).startsWith('<b>'+old+'년</b>')&&!headOf(first).includes('대비')&&!/class="chg"><em/.test((first.split('<ul class="ct-stack-legend')[1]||'')),
  /* 팀: 앞 해에 팀 구분이 없었으면 「새로」라 하지 않는다 */
  ctAvail('team','직영',mid-1)||!(pickT.split('<ul class="ct-stack-legend')[1]||'').includes('새로'),
  /* 대시보드의 해가 바뀌면 고른 것은 풀린다 */
  onCol(stale)===String(y),!/NaN|undefined/.test(base+pick+first+pickT)].join();})()`).replace('none','true,true,true,true,true,true,true,true'),'true,true,true,true,true,true,true,true','headline: any year can be picked into the side table');
// 2026-12-14 사용자(목표 카드에 빨간 상자): "여기 박스 안에 글자 좀 크게 해라" — 숫자 크기는 카드 너비에 맞추고(cqw), 1500px 아래에서는 카드를 두 줄로.
assert.ok(html.includes('.ct-teams-framed .ct-team{container-type:inline-size}')&&html.includes('.ct-teams-framed .ct-team-row.big .ct-team-nums b{font-size:clamp(18px,7.7cqw,26px)}')&&html.includes('.ct-teams-framed .ct-team-row.big .ct-rate b{font-size:clamp(21px,8.9cqw,30px)}')&&html.includes('.ct-teams-framed .ct-team h4{font-size:22px')&&html.includes('@media(max-width:1500px){.ct-teams-framed{grid-template-columns:repeat(2,minmax(0,1fr))}}'),'goal cards: larger letters that follow the card width');
// 2026-12-14 사용자: "이 백데이터는 접어 놓자"(년도 단위의 합친 추세 표) · "사업형태별 계약은 삭제하고" — 년도 단위: 흐름 묶음의 백데이터는 접힌 채로(펼치면 기억), 월 단위의 월 × 표는 그대로 펼쳐 둠. 사업형태별 계약 표는 어느 단위에도 없다.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepO=CT.open;CT.open={};Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';CT.scope.biz='전체';const bY=VIEWS.contractBiz();CT.open={'biz-back':true};const bOpen=VIEWS.contractBiz();CT.open={};
 state.sect='contractTeam';const tY=VIEWS.contractTeam();CW.unit='month';Object.assign(state,{mode:'month',months:[Number(v10Today().slice(5,7))]});state.sect='contractBiz';const bM=VIEWS.contractBiz();CW.unit='week';Object.assign(state,{mode:'all',months:[]});const bW=VIEWS.contractBiz();CT.open=keepO;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 if(ctYears().length<2)return 'none';
 const fold=(h,key)=>{const k=h.indexOf('<details class="easy-details ct-fold ct-bundle-fold" data-ct-fold="'+key+'"');return k<0?null:h.slice(k,h.indexOf('</details>',k));};
 return [!!fold(bY,'biz-back')&&fold(bY,'biz-back').startsWith('<details class="easy-details ct-fold ct-bundle-fold" data-ct-fold="biz-back"><summary>백데이터 보기')&&fold(bY,'biz-back').includes('<h3>사업별 추세 한눈에 · 년도 × 사업</h3>')&&!bY.includes('ct-bundle-link'),
  bOpen.includes('data-ct-fold="biz-back" open>'),!!fold(tY,'team-back')&&fold(tY,'team-back').includes('<h3>팀별 추세 한눈에 · 년도 × 팀</h3>')&&tY.split('ct-bundle-link').length===2,
  /* 월 단위: 접지 않는다 */
  !bM.includes('ct-bundle-fold')&&bM.includes('ct-bundle-link')&&bM.includes('월 × 사업</h3>'),
  [bY,bM,bW].every(h=>!h.includes('<h3>사업형태별 계약')&&!h.includes('사업별 상세 시트 기준')),bY.split('class="on" data-ct-scope="biz|전체"').length===2].join();})()`).replace('none','true,true,true,true,true,true'),'true,true,true,true,true,true','flow bundle backdata folded in the year unit · by-business table removed');
// 2026-12-14 사용자: 목표관리 맨 위 카드 "큰 건 너무 크고 작은 건 너무 작다 · 적정 수준으로" — 달성률 40→31px, 목표 · 설명 · 팀 줄의 작은 글자는 14~15px.
assert.ok(html.includes('.gb-line-nums b{font-size:31px')&&html.includes('.gb-line-nums small{font-weight:600;color:var(--ink2);font-size:15px}')&&/\.gb-note\{[^}]*font-size:14px/.test(html)&&html.includes('.gb-team small{font-size:14px}')&&html.includes('.gb-card h4{margin:0 0 8px;font-size:20px'),'goal board cards: balanced letter sizes');
// 2026-12-14 사용자: "사업 분류별 계약은 펼쳐 놓고 2022~2024년도를 클릭해도 그래프로 반영하게" — 사업 분류별 계약은 접지 않고, 대시보드에서 고를 수 없는 해도 년도 흐름 그래프 · 추세 표 · 한눈에 막대에서 누를 수 있다(data-ct-head).
// 누른 해는 그래프의 고른 칸 · 추세 표의 테두리 · 사업 분류별 계약에 반영된다. 월 단위의 흐름 그래프는 그대로(누를 수 없는 칸).
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepH=CT.head,keepO=CT.open;CT.open={};Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';CT.scope.biz='전체';
 const y=Number(DB.year),years=ctYears(),dead=years.filter(v=>!v10Years().includes(v)),old=dead[0];CT.head=null;const base=VIEWS.contractBiz();if(!old){CT.head=keepH;CT.open=keepO;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;return 'none';}
 CT.head={y:old,base:y};const pick=VIEWS.contractBiz(),colsPick=ctColsPicked('year').selected.join();CT.open={'biz-back':true};const pickOpen=VIEWS.contractBiz();CT.open={};state.sect='contractTeam';const pickTeam=VIEWS.contractTeam();
 CW.unit='month';Object.assign(state,{mode:'month',months:[Number(v10Today().slice(5,7))]});state.sect='contractBiz';const month=VIEWS.contractBiz();CT.head=keepH;CT.open=keepO;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 const sheet=r=>/^기타/.test(r.sheet||'')?'건물지원사업 · '+r.sheet+' 시트':(r.sheet||r.business),oldSheets=[...new Set(ctYearRows(old).map(sheet))],sect=h=>(h.split('년 사업 분류별 계약</h3>')[1]||'').split('</section>')[0];
 return [base.includes('<h3>'+y+'년 사업 분류별 계약</h3>')&&!base.includes('data-ct-fold="biz-sheet"'),
  /* 년도 흐름 그래프: 옛 해도 누를 수 있다 */
  dead.every(v=>base.includes('class="cw-wide-hit" data-ct-head="'+v+'"'))&&!base.includes('data-cw-dead'),
  /* 누른 해 → 사업 분류별 계약이 그 해의 시트로 */
  pick.includes('<h3>'+old+'년 사업 분류별 계약</h3>')&&oldSheets.length>0&&oldSheets.every(n=>sect(pick).includes(esc(n)))&&colsPick===String(old),
  /* 추세 표: 누른 해에 테두리 · 옛 해 머리는 data-ct-head, 요즘 해는 data-ct-go */
  pickOpen.includes('<th class="cw-wide-hit on" data-ct-head="'+old+'"')&&pickOpen.includes('data-ct-go="'+y+'"')&&!pickOpen.includes('data-ct-go="'+old+'"'),
  pickTeam.includes('class="cw-wide-hit" data-ct-head="'+old+'"')||pickTeam.includes('data-ct-head="'+old+'"'),
  /* 월 단위: 흐름 그래프의 옛 달은 그대로 누를 수 없다 */
  month.includes('data-cw-dead')&&!/<rect class="cw-wide-hit[^"]*" data-ct-head/.test(month),!/NaN|undefined/.test(base+pick+pickOpen)].join();})()`).replace('none','true,true,true,true,true,true,true'),'true,true,true,true,true,true,true','sheet table unfolded · old years can be picked from the flow chart and trend table');
// 2026-12-14 사용자: 사업 분류별 계약 "칸 간격 맞추고 · 건수 · 건수 비중 / 계약 용량 · 용량 비중을 색으로 구분" — 두 줄 머리글(건수 | 계약 용량 묶음) · 칸 너비 고정 · 미기재는 금액 옆 한 줄.
assert.equal(run(`(()=>{const y=Number(DB.year),rows=ctYearRows(y),h=contractSheetTable(rows);if(!h)return 'none';
 return [h.includes('<colgroup><col class="c-name"><col class="c-bar"><col class="c-v"><col class="c-p"><col class="c-v"><col class="c-p"><col class="c-money"></colgroup>'),
  h.includes('<th colspan="2" class="g-n gs">건수</th><th colspan="2" class="g-cap gs">계약 용량</th>')&&h.includes('<th class="g-n gs">건수</th><th class="g-n">비중</th><th class="g-cap gs">용량</th><th class="g-cap">비중</th>'),
  !h.includes('<br><small>미기재')&&(h.split('<tr>').length-3)===h.split('<td class="g-n gs v">').length-1].join();})()`).replace('none','true,true,true'),'true,true,true','sheet table: grouped, colored columns with fixed widths');
// 2026-12-14 사용자: 미팅 현황 아래 두 표 "여기서도 바로 저런 버튼(이전 달 · 이번 달 · 다음 달) 만들어서 위에 올라가서 변경 안 해도" · "월별 미팅 요약 제일 끝에 전체 합산 넣어줘"
assert.equal(run(`(()=>{const keepK=EASY_MEET_PICK.key,y=Number(DB.year),nowM=Number(v10Today().slice(5,7)),thisYear=y===Number(v10Today().slice(0,4));
 const axis=[{label:'1월',months:[1]},{label:'2월',months:[2]},{label:'3월',months:[3]}],vals=[{actual:5,actualMk:4,actualRef:1,actualCap:500},{actual:3,actualMk:2,actualRef:1,actualCap:300},{actual:null,actualMk:null,actualRef:null,actualCap:0}];
 EASY_MEET_PICK.key='2';const h=easyMeetingMonthlyTable(axis,vals);EASY_MEET_PICK.key=keepK;
 const navs=h.split('class="cw-nav easy-mw-nav"').length-1;
 return [h.includes('<th class="easy-total">전체 합산</th>')&&h.includes('<td class="easy-total"><b>8건</b></td>')&&h.includes('<td class="easy-total"><b>6건</b></td>')&&h.includes('<td class="easy-total"><b>2건</b></td>'),
  h.includes('<b>'+capS(800)+'</b>')&&h.includes('<b>100 kW</b>'),
  navs===2&&h.includes('data-easy-meet-nav="1" >◀ 이전 달</button>')&&h.includes('data-easy-meet-nav="3" >다음 달 ▶</button>'),
  /* 다른 표(문의 등)에는 합계 칸이 없다 */
  !easyChartTable(axis,[{name:'x',color:'#000',values:[1,2,3]}],'건','월',-1).includes('easy-total')].join();})()`),'true,true,true,true','month nav in the week / owner tables · total column in the monthly meeting summary');
// 2026-12-14 사용자: "이번 주차는 50주차다 · 전체 주간 문의 확인 · 주간 현황에는 기본 세팅이 오늘 것과 이번 주 것 12월 합계를 한 번에 · 오늘의 매일 문의 목표도 · 담당자들 월별 미팅 실적도 ·
// 미팅 현황에서 1, 2, 3, 4주차에 각 담당자별 주차별 마케팅 소개도 같이 보여 주게 추가하고 그것을 주간 현황에 끌고 가라"
assert.equal(run(`(()=>{const t=v10Today(),y=Number(t.slice(0,4)),pad=n=>String(n).padStart(2,'0');
 /* ① 주 전체 문의 = 상담문의 일별 표(그 주 월~금 합) — 그 달 탭이 없으면 말 시트 */
 const r=cwRange(2026,50),P={dailyInquiry:{sheets:[{year:2026,month:12,days:[[11,22,18,4,0],[14,33,33,0,0],[15,17,15,2,0],[19,5,5,0,0]]}]}};
 const daily=cwDailyWeek(P,2026,r,'2026-12-15'),none=cwDailyWeek({dailyInquiry:{sheets:[{year:2026,month:11,days:[[2,1,1,0,0]]}]}},2026,r,'2026-12-15'),future=cwDailyWeek(P,2026,cwRange(2026,51),'2026-12-15');
 const viaMal=cwInquiryTotals({mal:[]},2026,r);
 /* ② 지난 해에는 「이번 주」가 없다 */
 const nowPast=cwNowWeek(y-1),nowThis=cwNowWeek(y);
 /* ③ 메뉴로 들어오면 이번 주 · 주차별 */
 const keepW=CW.weeks,keepU=CW.unit,keepS=JSON.stringify(state);CW.weeks={[y]:3};CW.unit='month';cwWeeklyDefault();const afterW=cwSelected(y),afterU=CW.unit;
 /* ④ 담당자 × 주차 표 */
 const cols=[{label:'1주차',sub:'',start:'2026-11-27',end:'2026-12-03'},{label:'2주차',sub:'',start:'2026-12-04',end:'2026-12-10',pick:true}];
 const L=[{date:'2026-11-27',own:'가',src:'마케팅',cap:100},{date:'2026-12-04',own:'가',src:'소개',cap:50},{date:'2026-12-05',own:'나',src:'마케팅',cap:30},{date:'2026-12-03',own:'',src:'마케팅',cap:20},{date:'2026-12-11',own:'가',src:'마케팅',cap:999}];
 const OP={people:['가','나']},ow=cwOwnerWeeks(cols,L,'12월 합계',OP),body=ow.split('<tbody>')[1]||'',trs=body.split('<tr').slice(1);
 const go=cwOwnerWeeks(cols.map((c,k)=>({...c,week:48+k})),L,'12월 합계',{...OP,go:true});
 /* 기본 = 실적발표 현장 담당자 네 사람 · 그 차례 그대로(미팅이 없어도 칸이 있다) */
 const def=cwOwnerWeeks(cols,[],'12월 합계'),defOk=EASY_PRESENTATION_STAFF_DEFAULT.length===4&&EASY_PRESENTATION_STAFF_DEFAULT.every((n,k)=>def.split('class="cw-ow-name"')[k+1].includes('>'+n+'</th>'))&&def.split('class="cw-ow-name"').length===5;
 /* 고르지 않은 달: 가 = 마케팅 5건, 나 = 1건, 다 = 이번 달 0건(그 앞 두 달 안에 미팅이 있던 사람도 줄로 나온다) */
 const M=k=>({date:'2026-12-0'+(1+k%3),own:'가',src:'마케팅',cap:10}),uneven=cwOwnerWeeks(cols,[...[0,1,2,3,4].map(M),{date:'2026-12-05',own:'나',src:'마케팅',cap:10},{date:'2026-10-20',own:'다',src:'마케팅',cap:10}],'12월 합계',{people:['가','나','다']});
 /* ⑤ 화면: 주간 현황 = 한눈에 판 + 담당자 표, 미팅 현황 월별 = 주차별 표 아래 담당자 표 */
 state.sect='weekly';CW.unit=null;CW.weeks={};const wk=VIEWS.weekly();
 state.sect='meetExe';CW.unit='month';Object.assign(state,{mode:'month',months:[Number(t.slice(5,7))],quarters:[]});EASY_MEET_PICK.key=null;const me=VIEWS.meetExe();
 CW.weeks=keepW;CW.unit=keepU;Object.assign(state,JSON.parse(keepS));
 /* 「이번 주」 = 오늘이 든 주(월요일부터 7일) — 처음엔 12-14 기준 50주차로 박아 두어 날이 지나면 틀렸다(2026-12-22 고침) */
 return [y!==2026||(()=>{const s=Date.parse(cwRange(2026,cwThisWeek(2026)).start),n=Date.parse(v10Today());return n>=s&&n<s+7*864e5;})(),r.start+'~'+r.end,
  daily&&daily.src==='daily'&&daily.total===50&&daily.gs===48&&daily.sp===2,none===null&&future===null,viaMal===null,
  nowPast===0&&nowThis===cwThisWeek(y),afterW===cwThisWeek(y)&&afterU===null,
  /* 스프레드시트 모양: 줄 = 주차 + 합계 · 총 합계 · 전체 합산, 칸 = 담당자마다 마케팅 | 소개, 글 = "100.00 kW, 1건" */
  defOk&&trs.length===5&&ow.indexOf('>가</th>')<ow.indexOf('>나</th>')&&!ow.includes('>미지정</th>')&&ow.split('<th class="cw-ow-sub mk">마케팅</th><th class="cw-ow-sub ref">소개</th>').length===3,
  trs[0].includes('<td class="mk"><span class="cw-ow-v"><span>100.00 kW,</span> <b>1건</b></span></td>')&&trs[1].startsWith(' class="on"')&&trs[1].includes('<td class="ref"><span class="cw-ow-v"><span>50.00 kW,</span> <b>1건</b>')
   &&body.includes('<b>150.00 kW, 2건</b>')&&body.includes('<tr class="cw-ow-total"><th colspan="2">전체 합산</th><td colspan="4"><b>200.00 kW, 4건</b>')&&body.includes('표에 없는 담당자 1건 포함')&&!body.includes('999'),
  wk.includes('class="cw-today"')&&wk.includes('매일 목표 '+i(easyInquiryTargets(y).daily)+'건')&&wk.includes('주 목표 '+i(easyInquiryTargets(y).weekly)+'건')&&wk.includes('월 목표 '+i(easyInquiryTargets(y).monthly)+'건')&&wk.includes('담당자별 미팅 · 주차별 마케팅 / 소개')&&!wk.includes('class="cw-tiles"'),
  me.includes('담당자별 주차별 미팅 · 마케팅 / 소개')&&me.indexOf('주차별 미팅</h4>')<me.indexOf('담당자별 주차별 미팅'),!/NaN|undefined/.test(wk+me+ow),
  /* 2026-12-14 사용자: "연간 주차별 비교 포함 그 아래 내용은 모두 삭제" · "여기서도 각 주차를 누르면 그 주로" · "담당자별로 마케팅 미팅이 균등하게 진행되는지 보기 위함" */
  !wk.includes('연간 주차별 비교')&&!wk.includes('참고용 주간 업무 진행사항 시트 갱신')&&wk.indexOf('담당자별 미팅 · 주차별')<wk.indexOf('유입별 주간 문의')&&(!wk.includes('<div class="cw-ow">')||wk.includes('data-cw-ow-week="'))&&!me.includes('data-cw-ow-week'),
  go.includes('<tr class="on cw-ow-go" data-cw-ow-week="49"')&&go.includes('<tr class="cw-ow-go" data-cw-ow-week="48"')&&go.split('data-cw-ow-week=').length===3,
  ow.includes('마케팅 미팅 균등 확인')&&ow.includes('담당자 2명')&&ow.includes('마케팅 평균 수준')&&uneven.includes('class="cw-ow-even warn"')&&uneven.includes('▼ 마케팅 평균보다')&&uneven.includes('>다</th>')&&uneven.includes('<b>0건</b>')].join();})()`),
 'true,2026-12-14~2026-12-18,true,true,true,true,true,true,true,true,true,true,true,true,true','this week = 50 · weekly inquiry from the daily table · today board · owner × week table');
// 2026-12-22 사용자: "여기에 주차별 총 미팅 건수하고 법인별 마케팅 용량 별도 같이 만들어 줘" — 담당자 표 위에 주차별 총 미팅 · 마케팅 · 소개 | 법인별 마케팅(그랜드썬 · SP · 유지에스)
assert.equal(run(`(()=>{const cols=[{label:'1주차',start:'2026-11-27',end:'2026-12-03',week:48},{label:'2주차',start:'2026-12-04',end:'2026-12-10',week:49,pick:true}];
 const L=[{date:'2026-11-27',own:'가',src:'마케팅',corp:'그랜드썬',cap:100},{date:'2026-11-28',own:'나',src:'마케팅',corp:'SP',cap:40},{date:'2026-12-04',own:'가',src:'소개',corp:'그랜드썬',cap:50},{date:'2026-12-05',own:'',src:'마케팅',corp:'UGS',cap:30},{date:'2026-12-06',own:'다',src:'마케팅',corp:'',cap:5},{date:'2026-12-11',own:'가',src:'마케팅',corp:'그랜드썬',cap:999}];
 const h=cwWeekTotals(cols,L,{go:true}),body=h.split('<tbody>')[1]||'',trs=body.split('<tr').slice(1),v=(c,n)=>'<span class="cw-ow-v"><span>'+c+' kW,</span> <b>'+n+'건</b></span>';
 const y=Number(v10Today().slice(0,4)),w=cwNowWeek(y)||2,om=cwOwnerMonth(y,w,{});
 return [h.includes('>주차별 미팅</th>')&&h.includes('>법인별 마케팅 미팅</th>')&&['총 미팅','마케팅','소개','그랜드썬','SP','유지에스'].every(n=>h.includes('">'+n+'</th>'))&&trs.length===3,
  trs[0].includes('<td class="all">'+v('140.00',2)+'</td><td class="mk">'+v('140.00',2)+'</td><td class="ref"></td><td class="mk corp first">'+v('100.00',1)+'</td><td class="mk corp">'+v('40.00',1)+'</td><td class="mk corp"></td>'),
  trs[1].startsWith(' class="on cw-ow-go" data-cw-ow-week="49"')&&trs[1].includes('<td class="all">'+v('85.00',3)+'</td>')&&trs[1].includes('<td class="ref">'+v('50.00',1)+'</td>')&&trs[1].includes('<td class="mk corp">'+v('30.00',1)+'</td></tr>'),
  trs[2].startsWith(' class="cw-ow-sum"')&&trs[2].includes('<td class="all">'+v('225.00',5)+'</td><td class="mk">'+v('175.00',4)+'</td>')&&h.includes('법인을 알 수 없는 마케팅 미팅 1건')&&!h.includes('999'),
  om.indexOf('class="cw-ow cw-wt"')>0&&om.indexOf('class="cw-ow cw-wt"')<om.indexOf('<div class="cw-ow">')||!om.includes('<div class="cw-ow">'),!/NaN|undefined/.test(h+om)].join();})()`),'true,true,true,true,true,true','weekly totals and marketing meetings by company above the owner table');
// 2026-12-14 사용자: "이쯤에도 이전 주 · 다음 주 버튼" — 담당자 표 바로 위 숫자 줄 맨 앞에 조회 바와 같은 세 단추(따로 이름을 써서 조회 바 처리와 겹치지 않는다).
assert.equal(run(`(()=>{const y=Number(v10Today().slice(0,4)),w=cwNowWeek(y)||2,h=cwOwnerMonth(y,w,{}),one=cwOwnerMonth(y,1,{}),last=cwOwnerMonth(y,cwWeekCount(y),{});
 return [h.includes('class="cw-nav cw-ow-nav"')&&h.includes('data-cw-ow-step="-1"')&&h.includes('data-cw-ow-step="1"')&&h.includes('data-cw-ow-now')&&!h.includes('data-cw-step=')&&!h.includes('data-cw-today'),
  h.indexOf('cw-ow-nav')<h.indexOf('주차 · ')&&(!h.includes('<div class="cw-ow">')||h.indexOf('cw-ow-nav')<h.indexOf('<div class="cw-ow">')),
  one.includes('data-cw-ow-step="-1" disabled')&&!one.includes('data-cw-ow-step="1" disabled')&&last.includes('data-cw-ow-step="1" disabled'),!/NaN|undefined/.test(h+one+last)].join();})()`),'true,true,true,true','week nav buttons above the owner table');
assert.ok(html.includes('.ct-read h4{margin:0 0 12px;font-size:19px')&&/\.ct-read-list li\{[^}]*font-size:17px/.test(html)&&/\.ct-read-lags>div\{[^}]*font-size:16px/.test(html)&&html.includes('.ct-read-verdict{margin:0 0 8px;font-size:18px')&&/\.ct-read\{[^}]*word-break:keep-all\}/.test(html),'reading panel letters enlarged (2026-12-14)');
// 2026-12-11: 계약 흐름 그래프의 말풍선 · 고른 칸 줄은 그 칸의 값이 큰 차례(합계가 맨 앞) — 사용자: "마우스 올릴 때 용량 많은 순서대로". 다른 그래프(문의 · 미팅)는 그대로 선 차례.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepM=CT.metric;Object.assign(state,{mode:'all',months:[],quarters:[]});CW.unit='year';state.sect='contractBiz';CT.metric='capacity';const before=CW.wideSeq||0,html=VIEWS.contractBiz(),tips=CW.wideTips[before+1];Object.assign(state,JSON.parse(keepS));CW.unit=keepU;CT.metric=keepM;
 const nums=h=>[...h.matchAll(/class="nv">([0-9.,]+)MW/g)].map(m=>Number(m[1].replace(/,/g,''))),down=v=>v.every((x,k)=>!k||v[k-1]>=x),strip=(html.split('cw-wide-pick')[1]||'').split('</div>')[0],sv=[...strip.matchAll(/<strong>([0-9.,]+)<\\/strong>MW/g)].map(m=>Number(m[1].replace(/,/g,'')));
 return tips.every(h=>down(nums(h)))&&tips.some(h=>nums(h).length>=3)&&tips.every(h=>!nums(h).length||/class="nm"><i[^>]*><\\/i>전체</.test(h.split('class="row"')[1]||''))&&sv.length>=3&&down(sv);})()`),true,'contract flow tooltip is ranked by value');
// 2026-12-11: 칸이 많고 선이 여럿이면 숫자는 합계 선과 고른 칸 · 지금 칸에만(나머지는 말풍선) — 월 단위 계약 흐름이 숫자로 뒤덮이지 않게.
assert.equal(run("(()=>{const cols=Array.from({length:10},(_,k)=>({week:k+1})),vals=n=>cols.map((_,k)=>n*100+k),mk=thin=>cwWideLine('t','s',cols,[{name:'합',color:'#000',values:vals(9)},{name:'가',color:'#111',values:vals(5)},{name:'나',color:'#222',values:vals(1)}],{unit:'건',spread:true,thin,rankFirst:'합',selected:[3]}),count=h=>(h.match(/class=\"cw-wide-val\"/g)||[]).length;return count(mk(false))+'>'+count(mk(true));})()"),'30>12','thin labels: total line (10) + the picked column of the other two lines (2)');
assert.equal(run("(()=>{const before=CW.wideSeq||0;cwWideLine('t','s',[{week:1},{week:2}],[{name:'가',color:'#000',values:[1,5]},{name:'나',color:'#111',values:[9,2]}],{unit:'건'});return CW.wideTips[before+1][0].indexOf('가')<CW.wideTips[before+1][0].indexOf('나');})()"),true,'other wide charts keep the series order');
// 2026-12-11: 추세 표의 막대는 표 전체에서 같은 기준(가장 큰 칸 하나만 꽉 참) — 줄마다 따로 맞추면 653kW 도 76MW 만큼 커 보인다(사용자: "리스사업 653kW 인데 엄청 작아야지").
assert.equal(run(`(()=>{const h=ctTrend('biz'),hs=[...h.matchAll(/class="ct-tr-bar"><span(?: class="has")? style="height:([0-9.]+)%/g)].map(m=>Number(m[1]));if(ctYears().length<2)return 'ok';
 const top=Math.max(...ctYears().map(y=>v10Sum(ctYearRows(y),'capacity'))),small=ctGroups('biz').flatMap(([b])=>ctYears().map(y=>v10Sum(ctYearRows(y).filter(r=>ctBizName(r)===b),'capacity'))).filter(c=>c>0&&c<top/50);
 return hs.length>0&&hs.filter(x=>x===100).length===1&&(!small.length||hs.filter(x=>x>0&&x<=2).length>=small.length)&&h.includes('표 전체에서 같은 기준')?'ok':'bad '+hs.join();})()`),'ok','trend bars share one scale');
assert.equal(run(`(()=>{const Y=[2022,2023,2024,2025,2026],v=list=>list.map(x=>x===null?null:{cap:x,n:x?1:0}),k=list=>{const t=ctTrendOf(v(list),Y);return t.key+(t.note&&/년/.test(t.note)&&t.key==='new'?':'+t.note:'')+(t.key==='ended'?':'+t.text:'');};
 return [k([10,20,20,40,50]),k([.125,.106,1.35,6.5,7.25]),k([null,null,null,9,9]),k([null,null,.02,0,13]),k([null,null,null,7,0]),k([null,3,5,null,null]),k([null,2.4,1,.07,.07]),k([0,2.2,.9,7.5,2.9]),k([10,10,10,10,10]),k([null,null,null,null,null])].join(' ');})()`),
 'up up new:2025년부터 new:2026년부터 stop ended:2024년까지 down mixed flat none','추세 딱지: 우상향 · 새로 올라옴 · 올해 없음 · 끝남 · 하락 · 늘었다가 줄음 · 비슷');
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit,keepM=CT.metric,keepG=JSON.stringify(CT.grid),keepScope=CT.scope.team,nowM=Number(v10Today().slice(5,7)),bad=h=>/NaN|undefined|\\[object/.test(h),many=ctYears().length>=2;
 Object.assign(state,{mode:'month',months:[nowM],quarters:[]});CW.unit='month';CT.scope.team='전체';
 state.sect='contract';const st=VIEWS.contract();state.sect='contractTeam';const team=VIEWS.contractTeam();state.sect='contractBiz';const biz=VIEWS.contractBiz();
 CT.metric='avg';CT.grid.biz='자가소비';const avg=VIEWS.contractBiz();CT.metric=keepM;CT.grid=JSON.parse(keepG);
 Object.assign(state,{mode:'quarter',quarters:[qOf(nowM)],months:[]});CW.unit='quarter';state.sect='contractTeam';CT.scope.team='직영';const teamQ=VIEWS.contractTeam();CT.scope.team=keepScope;
 Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 return [!many||(st.includes('전체 수주 월 흐름')&&st.includes('연도 × 월 · 전체 수주')&&st.includes('사업별 추세 한눈에')&&st.indexOf('전체 수주 월 흐름')<st.indexOf('사업별 추세 한눈에')&&st.indexOf('사업별 추세 한눈에')<st.indexOf('계약 건수 추세')),
  !many||(team.includes('팀별 추세 한눈에')&&!team.includes('사업별 월 흐름')&&team.includes('<b>팀별 계약 흐름</b>')&&['전체','직영','외주','입찰'].every(n=>team.includes('data-ct-scope="team|'+n+'"'))&&!team.includes('data-ct-scope="team|마케팅"')&&team.includes('data-ct-grid="team|직영"')),
  !many||(biz.includes('사업별 추세 한눈에')&&biz.includes('<th class="ct-sum">건당 평균 용량</th>')&&biz.includes('class="ct-badge ')&&biz.includes('data-ct-grid="biz|발전사업"')),
  avg.includes('data-ct-metric="avg" class="on"')&&avg.includes('연도 × 월 · 자가소비')&&avg.includes('class="on" data-ct-grid="biz|자가소비"'),
  !many||(teamQ.includes('팀별 분기 흐름')&&teamQ.includes('연도 × 분기 · 전체 수주')&&!teamQ.includes('사업별 분기 흐름')&&teamQ.includes('<h3>직영 · 마케팅 / 소개 흐름</h3>')&&teamQ.includes('분기별 마케팅 · 소개 계약 비율')&&teamQ.includes('class="on" data-ct-scope="team|직영"')&&teamQ.includes('data-ct-fold="team-grid"><summary>연도 × 분기 표 보기')),
  !bad(st+team+biz+avg+teamQ)].join();})()`),'true,true,true,true,true,true','전체 수주 흐름 · 추세 한눈에 · 파트별 × 사업별 · 연도 × 월 표 · 건당 평균');
assert.ok(run("(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;state.mode='month';state.months=[1];CW.unit='month';state.sect='contractTeam';const h=VIEWS.contractTeam();Object.assign(state,JSON.parse(keepS));CW.unit=keepU;return h.includes('월별 마케팅 · 소개 계약 비율');})()"),'팀별 실적 shows the marketing/referral split (moved from the contract page)');
assert.equal(run(`(()=>{const y=Number(DB.year),rows=ctYearRows(y),S=ctScopes().find(x=>x.name==='직영'),html=ctSourceTable(ctCols('year'),S);
 const direct=rows.filter(S.filter);if(!direct.length)return html.includes('계약이 없습니다');const mk=direct.filter(r=>r.source==='마케팅'||r.source==='그 외').length,ref=direct.filter(r=>r.source==='소개').length;
 return html.includes('>'+mk.toLocaleString('ko-KR')+'건</b>')&&html.includes('>'+ref.toLocaleString('ko-KR')+'건</b>')&&html.includes('<td class="ct-src-all"><b>'+direct.length.toLocaleString('ko-KR')+'건</b>')&&html.includes('직영 합계</th>');})()`),true,'split counts reconcile with the ledger');
run('v10InstallControls();easyInstall();render()');
assert.ok(!element('#view').innerHTML.includes('화면을 그리지 못했습니다'),'startup render smoke test');
// Validate server serialization against inline script injection and UTF-8 cache limits.
const sv=vm.createContext({});vm.runInContext(server,sv);
assert.equal(vm.runInContext('CHUNK',sv),24000);
let output;
sv.readCache_=()=>JSON.stringify({tongye:[['</script><script>bad()</script>']],mal:[]});
sv.HtmlService={createTemplateFromFile:()=>({set DATA(v){output=v;},evaluate:()=>({setTitle(){return this;},addMetaTag(){return this;}})})};
vm.runInContext('doGet({parameter:{}})',sv);
assert.ok(!output.includes('</script>'));
assert.equal(output,'null','large data and user cell content must load asynchronously, never inline');
console.log('PASS: v10 aggregation, period comparison, all 16 views, years, goals, search, and safe serialization');
// Presentation uses one inquiry-cohort source for cards, charts and analysis.
assert.deepEqual(JSON.parse(run(`JSON.stringify(easyPresentationSource({total:621,pwrMk:453,inqRef:59,pwrRef:59,rows:[{type:'발전사업',src:'마케팅'},{type:'발전사업',src:'소개'},{type:'임대',src:'마케팅'}]}))`)),{mkAll:621,mkPower:453,mkMeet:1,refAll:59,refPower:59,refMeet:1});
assert.equal(run('easyPerfMW(765.6)'),'0.77');
assert.equal(run('easyPerfMW(null)'),'—');
const comparison=run("easyPresentationContractComparison('9월',[9])");
assert.ok(!/rotate\(-90\)|kWp|MWp/.test(comparison),'contract units and labels stay consistent');
assert.ok(presentation.includes('연간 합계'));
assert.ok(presentation.includes('perf-value-highlight'),'only selected values are highlighted');
assert.ok(!presentation.includes('perf-selected-month-row'),'no full-row highlight');
assert.ok(presentation.includes('해당 월'),'selected month is identified in text, not color alone');
const highlighted=run("chartLine({labels:['8월','9월'],series:[{name:'문의',color:'#2364d2',values:[10,20]}],highlightLabel:'9월',tableAlwaysOpen:true})");
assert.ok(!highlighted.includes('selected-month-band'),'no vertical shading in the chart');
assert.equal((highlighted.match(/perf-value-highlight/g)||[]).length,1,'only selected month numeric value is highlighted');
assert.ok(highlighted.includes('<th class="num">9월</th>'),'month header stays plain');
assert.ok(highlighted.includes('<span class="perf-value-highlight">20</span>'));
const monthCells=run("easyPresentationHighlightMonthTable('<table><tr><td>8월</td><td>10</td></tr><tr><td>9월</td><td>20</td><td><b>30%</b></td></tr></table>',9)");
assert.equal((monthCells.match(/perf-value-highlight/g)||[]).length,2);
assert.ok(monthCells.includes('<td>8월</td><td>10</td>'),'other months unchanged');
run("var rankLedger=DB.ledger; DB.ledger=[...DB.ledger,...Array.from({length:8},(_,j)=>({...DB.ledger[0],no:'rank-'+j,cmo:9,reg:'경북',type:'발전사업',date:'2026-09-01',meetingYear:2026}))]");
assert.equal(run("easyPresentationRegion([9]).values[0].name"),'영남권','regions are sorted by meetings descending');
run('DB.ledger=rankLedger');
if(process.argv.includes('--visual')){
 const styles=[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
 const chartScript='const CH='+run('JSON.stringify(CH)')+';let chartReadabilityObserver;'+run('wireCharts.toString()')+';wireCharts(document);';
 await writeFile(new URL('../work/readability-preview.html',import.meta.url),`<!doctype html><html lang="ko"><meta charset="utf-8"><style>${styles}</style><body><div class="shell"><aside class="rail">가독성 검증</aside><main class="main">${presentation}</main></div><script>${chartScript}</script></body></html>`);
}
assert.ok(!presentation.includes('선택 문의월 전체 사업 문의'));
run("var savedPresentationMonths=DB.months; DB.months=[{m:9,wmeet:Array.from({length:5},(_,j)=>({wk:(j+1)+'주차',label:'9/'+(j*5+1)+'~9/'+(j*5+5),n:j===0?18:10,cap:100,mkN:8,refN:2})),buckets:[{n:18},{n:14},{n:14},{n:0}],bkTot:46,bkAvg:100}]");
assert.ok(run('easyPresentationInsights(9)').includes('<dt>주 목표</dt><dd>17건</dd>'));
assert.ok(run('easyPresentationInsights(9)').includes('<dt>보고 주차</dt><dd>5주</dd>'));
assert.ok(run('easyPresentationInsights(9)').includes('<dt>월 목표</dt><dd>85건</dd>'));
assert.ok(run('easyPresentationMeetingMonth(9)').includes('perf-goal-met'));
assert.ok(run('easyPresentationMeetingMonth(9)').includes('전체 합계'));
assert.equal((run('easyPresentationCapacityMatrix(9)').match(/공동 2위/g)||[]).length,2,'second place ties are all highlighted');
run('DB.months[0].wmeet.pop()');
assert.ok(run('easyPresentationInsights(9)').includes('<dt>보고 주차</dt><dd>4주</dd>'));
assert.ok(run('easyPresentationInsights(9)').includes('<dt>월 목표</dt><dd>68건</dd>'));
run('DB.months=savedPresentationMonths');
run(`var reconciliationDB=DB; DB={year:'2026',months:[{m:9,mtTot:{n:3},wmeet:[{label:'8/28~9/3',n:2,cap:200},{label:'9/25~10/1',n:1,cap:100}]}],ledger:[{date:'2026-08-28',em:8,cap:100,year:2026,meetingYear:2026},{date:'2026-09-01',em:9,cap:100,year:2026,meetingYear:2026},{date:'2026-10-01',em:10,cap:100,year:2026,meetingYear:2026}]};`);
assert.equal(run("v10Rows([9],'exec').length"),3,'September reporting weeks include August and October dates');
assert.equal(run('easyPresentationWeekRows(9).flatMap(w=>w.rows).length'),3,'staff and weekly tables use identical reporting weeks');
assert.ok(run('v10ReportPeriodLabel([9])').includes('08/28~10/01'));
assert.equal(run("v10ReportWeekBounds('12/26~1/1',1).start"),'2025-12-26','January report weeks can start in the previous calendar year');
assert.equal(run("v10ReportWeekBounds('12/25~1/1',12).end"),'2027-01-01','December report weeks can end in the next calendar year');
run('DB=reconciliationDB');
if(process.argv.includes('--live')){
 const res=await fetch('http://127.0.0.1:4176/data.json',{signal:AbortSignal.timeout(80000)});
 const payload=await res.json();assert.ok(res.ok,payload.error);
 context.payload=payload;run("v10AcceptPayload(payload,'live verification');state.mode='month';state.months=[9];state.query='';state.cons='전체';state.owner='전체';state.src='전체';state.corp='전체';state.type='전체';state.region='전체';");
 const liveInquiry=JSON.parse(run('JSON.stringify(smParseInquiryReport(payload.tongye))'));
 const liveMeeting=JSON.parse(run('JSON.stringify(smParseMeetingReport(payload.meeting26))'));
 assert.equal(liveInquiry.monthly[0].values[4],'665','calendar-month inquiry total matches the copy source');
 assert.equal(liveInquiry.weekly.length,5,'five weekly inquiry blocks are available');
 assert.equal(liveInquiry.details.length,5,'five daily inquiry and TOP 3 blocks are available');
 assert.equal(liveMeeting.entries.length,17,'weekly owner-meeting list matches the source');
 assert.equal(liveMeeting.summary.source.find(x=>x[0]==='그랜드썬')?.[1],14);
 assert.equal(liveMeeting.summary.source.find(x=>x[0]==='소개')?.[1],3);
 for(const key of run('SECTIONS.map(s=>s.k)')){
  run(`state.sect=${JSON.stringify(key)};state.basis=sectOf(state.sect).basis==='exec'?'exec':'cohort'`);
  const output=run(`VIEWS[${JSON.stringify(key)}]()`);assert.ok(!/NaN|undefined/.test(output),key+' live data');
 }
 console.log('LIVE:',run('JSON.stringify({year:DB.year,years:v10Years(),september:v10Aggregate([9]).actual,inquiries:v10Aggregate([9]).total,ledger:DB.ledger.length})'));
 const audit=[];
 for(let m=1;m<=12;m++){
  context.auditMonth=m;
  const a=JSON.parse(run('JSON.stringify(v10Aggregate([auditMonth]))'));
  const number=v=>Number(String(v||'').replace(/,/g,'').match(/-?\d+(?:\.\d+)?/)?.[0]||0);
  const b=9+(m-1)*47;
  assert.equal(a.total,number(payload.tongye[193]?.[28+m]),'inquiry summary month '+m);
  assert.equal(a.power,number(payload.tongye[194]?.[28+m]),'power summary month '+m);
  assert.equal(a.actual,number(payload.mal[b]?.[53]),'actual meetings month '+m);
  assert.ok(Math.abs(a.actualCap-number(payload.mal[b]?.[52]))<0.001,'capacity month '+m);
  run("state.owner='전체';state.cons='전체';state.src='전체';state.corp='전체';state.type='전체';state.region='전체';state.query='';state.sect='owner';state.basis='exec';state.mode='month';state.months=[auditMonth];state.quarters=[]");
  assert.equal(run("v10PeopleData('own','exec',[auditMonth]).people.reduce((s,p)=>s+p.n,0)"),a.actual,'owner rows match actual meeting total for month '+m);
  const peopleView=run("easyPeople('own')");assert.ok(!/NaN|undefined|화면을 그리지 못했습니다/.test(peopleView),'owner view renders for month '+m);
  audit.push({month:m,inquiries:a.total,power:a.power,cohort:a.cohort,actual:a.actual,capacityKW:a.actualCap,checks:JSON.parse(run('JSON.stringify(v10SourceChecks([auditMonth]))'))});
 }
 run("state.src='마케팅'");assert.equal(run('v10Aggregate([9]).power'),Number(payload.tongye[195][37]));run("state.src='전체'");
 assert.equal(run('v10Goals([9]).meeting'),72,'monthly consulting meeting target is 72');
 assert.equal(run("v10Rows([9],'exec').length"),run('v10Aggregate([9]).actual'),'September ledger uses all reporting weeks');
 assert.equal(run('easyPresentationWeekRows(9).reduce((s,w)=>s+w.rows.length,0)'),run('v10Aggregate([9]).actual'),'staff weekly rows match monthly reported meetings');
 assert.equal(run('v10ReportLedgerComplete([9])'),true,'reported capacity and count reconcile to the same reporting-week rows');
 assert.ok(run('easyPresentationCapacityMatrix(9)').includes('58건'),'capacity bands include the entire reporting month');
 assert.ok(!run('easyPresentationInsights(9)').includes('월보고와 실제 진행월의 차이'));
 await writeFile(new URL('../output/원본대조_검증결과.json',import.meta.url),JSON.stringify({checkedAt:new Date().toISOString(),source:payload.provenance,months:audit},null,2));
 console.log('PASS: all 12 months match source inquiry/development/actual/capacity cells; reconciliation report generated.');
}
assert.equal(run("smReportFriday('2026-10-26')"),'2026-10-23','Monday reports the previous Monday-Friday week');
assert.equal(run("smReportFriday('2026-10-31')"),'2026-10-30','weekend reports the week that just ended');

// 사업형태별 문의 (02 문의 · 상담 > 사업형태, 2026-11-30): 올해는 통계 시트 숫자 그대로, 다른 해는 문의 원장을 같은 이름으로 센다.
assert.ok(run("EASY_MENU.find(g=>g.k==='inquiries').items.some(x=>x[0]==='bizType')"),'사업형태 메뉴가 문의 · 상담 아래에 있다');
assert.equal(run("easyMenuGroup('bizType')"),'inquiries');
assert.equal(run("typeof VIEWS.bizType"),'function');
assert.equal(run(`(()=>{
 const keepDB=DB,keepCur=V10.current,keepPay=V10.payload,keepState=JSON.stringify(state);
 const z=()=>({gs:0,sp:0,ug:0,ref:0,tot:0}),g=(gs,sp,ug,ref)=>({gs,sp,ug,ref,tot:gs+sp+ug+ref});
 const names=['발전사업 (공장, 창고)','발전사업 (토지)','자가소비 (공장, 창고)','임대','분양','무응답'];
 const month=vals=>names.map((sec,k)=>({sec,inq:vals[k]||z(),mt:z(),ctr:z()}));
 const sectors=Array.from({length:12},(_,ix)=>({m:ix+1,rows:ix===9?month([g(64,14,0,24),g(174,13,0,20),g(14,6,0,3),g(8,1,0,3),z(),g(82,4,0,0)]):ix===10?month([g(67,15,0,20),g(122,19,0,11),g(13,3,0,3),g(18,2,0,0),g(2,1,0,0),g(49,14,0,0)]):month([]),tot:null}));
 const rec=(cmo,type,corp,src)=>({cmo,type,corp,src,ct:src==='소개'?'소개':''});
 const records=[rec(11,'발전사업 (토지)','그랜드썬','마케팅'),rec(11,'발전사업 (토지)','SP','마케팅'),rec(11,'발전사업 (토지)','그랜드썬','소개'),rec(11,'무응답','그랜드썬','마케팅'),rec(11,'','그랜드썬','마케팅'),rec(10,'임대','UGS','마케팅')];
 DB={year:'2026',ledger:[],months:[],sectors,stamp:77};V10.current=DB;V10.payload={at:77,yearData:{2025:{records}}};
 state.mode='month';state.months=[11];state.quarters=[];
 const cur=bizYear(2026),old=bizYear(2025),nov=bizSum(cur,[11]),oldNov=bizSum(old,[11]);
 const html=easyBizType();
 const out=[cur.sheet,cur.last,nov.total.tot,nov.total.gs,nov.total.sp,nov.total.ref,bizPick(nov,'발전사업 (토지)'),bizF(bizShare(bizPick(nov,'발전사업 (토지)'),nov.total.tot)),bizPick(nov,'발전사업 전체'),
  old.sheet,oldNov.total.tot,oldNov.total.gs,oldNov.total.sp,oldNov.total.ref,bizSum(old,[10]).total.ug,bizCompare(2026).year,
  html.includes('11월 사업형태별 문의건수'),html.includes('id="bizTrendBox"'),html.includes('id="bizOneBox"'),html.includes('연도별 사업형태 비율 비교'),/<th scope="row">합계<\\/th><td>271<\\/td><td>54<\\/td><td>0<\\/td><td>34<\\/td>/.test(html),html.includes('152건<span class="biz-of">/359건</span>'),html.includes('3건<span class="biz-of">/4건</span>'),html.includes('2026년 연간 사업형태별 문의건수')].join('|');
 DB=keepDB;V10.current=keepCur;V10.payload=keepPay;Object.assign(state,JSON.parse(keepState));bizYear.cache={};
 return out;})()`),'true|11|359|271|54|34|152|42.3|254|false|4|2|1|1|1|2025|true|true|true|true|true|true|true|true','사업형태별 문의: 시트 합계 · 비율 · 원장 분류가 맞는다');

// 법인별 문의미팅계약 (2026-11-30): 서버가 모든 연도 탭을 머리글로 열을 찾아 「월 × 사업형태 × 법인」 문의·미팅·계약으로 센다.
assert.ok(run("EASY_MENU.find(g=>g.k==='inquiries').items.some(x=>x[0]==='bizType'&&x[1]==='사업형태 · 법인')"),'사업형태와 법인별 문의미팅계약은 한 메뉴(2026-12-09 통합)');
assert.equal(run("easyMenuGroup('corpFunnel')"),'inquiries');
{
 const sctx=vm.createContext({});vm.runInContext(server,sctx);
 const year=rows=>{sctx.rows=rows;return JSON.parse(vm.runInContext('JSON.stringify(funnelYearV10_(rows))',sctx));};
 const modern=year([['','','해당 작성형식'],['그랜드썬\nUGS','진행 최종','유입\n유형','이름','주소','제안서\n작성자','컨설팅\n담당자','필드영업\n담당자','제안서\n작성날짜','미팅날짜','용량'],
  ['10-0101','소개 (계약)','발전사업 (토지)','a','b','','','','','2026/10/03(금)',''],
  ['sp10-0102','진행','발전사업 (토지)','a','','','','','','',''],
  ['U10-0103','계약','무응답','a','','','','','','2026/10/05(일)',''],
  ['10-0104','미계약','','a','','','','','','2026/10/06',''],
  ['10-0105','','','','','','','','','',''],
  ['11-0101','계약 취소','발전사업 (토지)','x','','','','','','','']]);
 assert.deepEqual(modern.types,['발전사업 (토지)','무응답','(사업형태 미기재)']);
 assert.deepEqual(modern.cells,[[10,0,3,1,1,1],[10,0,1,1,0,0],[10,1,2,1,1,1],[10,2,0,1,1,0],[11,0,0,1,0,0]],'소개 · SP · 유지에스(U 번호) · 미계약/계약 취소 · 번호만 있는 줄');
 assert.deepEqual(modern.has,{status:true,type:true,meet:'date',sp:true,ug:true,ref:true,cap:true,own:true});
 // 2026-12-10: 년도별 미팅 비교용 — 미팅을 한 해 · 월 · 법인별 건수와 용량(meets), 현장 담당자별(owners). 숫자와 담당자 이름만.
 const met=year([['','','해당 작성형식'],['그랜드썬','진행 최종','유입\n유형','이름','주소','제안서\n작성자','컨설팅\n담당자','필드영업\n담당자','제안서\n작성날짜','미팅날짜','용량'],
  ['12-2001','진행','발전사업 (토지)','a','b','','','김가','','2027/01/05(화)','100.5 kW'],['12-2002','소개 (진행)','발전사업 (토지)','a','b','','','김가','','2026/12/28','50'],
  ['sp12-2003','진행','무응답','a','b','','','','','2026-12-29','30'],['12-2004','진행','무응답','a','b','','','이나','','','999']]);
 assert.deepEqual(met.meets.slice().sort((a,b)=>String(a).localeCompare(String(b))),[[2026,12,1,1,30],[2026,12,3,1,50],[2027,1,0,1,100.5]],'미팅날짜의 연 · 월로 묶는다(다음 해에 한 미팅은 다음 해) · 미팅날짜 없는 줄은 뺀다');
 assert.deepEqual(met.owners.slice().sort((a,b)=>String(a).localeCompare(String(b))),[[2026,'김가',1,50,0,1],[2026,'미지정',1,30,1,0],[2027,'김가',1,100.5,1,0]],'현장 담당자별 건수 · 용량 · 마케팅/소개(빈 칸 · 한 글자는 미지정)');
 const old=year([['','진행\n최종','유입\n유형','문자','이름','주소','컨설팅','미팅자','모듈'],['01-0201','계약','소개','','n','','c','m',''],['01-0202','종료','발전사업 건물 미팅가능한 건','','n','','','',''],['U01-0203','보류','태양광 단순 문의','','n','','','m','']]);
 assert.deepEqual(old.cells,[[1,0,3,1,1,1],[1,1,0,1,0,0],[1,2,2,1,1,0]],'2022~2023 양식: 유입 유형 소개 = 소개, 미팅자 기재 = 미팅');
 assert.equal(old.has.meet,'flag');
 sctx.rows=[['','진행\n최종','유입\n유형','문자','이름','주소','컨설팅','미팅자','모듈','배치 용량'],['01-0201','계약','소개','','n','','c','홍길동','','99.9'],['03-0202','종료','발전사업','','n','','','','','10']];
 const oldMeet=JSON.parse(vm.runInContext('JSON.stringify(funnelYearV10_(rows,2023))',sctx));
 assert.deepEqual([oldMeet.meets,oldMeet.owners,oldMeet.has.cap,oldMeet.has.own],[[[2023,1,3,1,99.9]],[[2023,'홍길동',1,99.9,0,1]],true,true],'옛 양식: 미팅날짜가 없으면 그 탭의 연도 · 문의 월, 담당자 = 미팅자, 용량 = 배치 용량');
 const y2018=year([['그랜드썬\n기술단','','','이름','e-mail','지역'],['03-0101','','','x','','강원']]);
 assert.deepEqual([y2018.has.status,y2018.has.type,y2018.has.meet,y2018.rows],[false,false,'',1]);
 assert.equal(run(`(()=>{const keep=V10.payload;V10.payload={at:9,funnel:{2025:${JSON.stringify(modern)},2018:${JSON.stringify(y2018)}}};cfState.year=2025;cfState.month=0;
  const s=cfSum(cfSource().years[2025],[10]),html=easyCorpFunnel();V10.payload=keep;
  return [s.all.join('/'),s.groups.map(g=>g.join('/')).join(' '),html.includes('2025년 연간 (10~11월) 사업형태별 문의 · 미팅 · 계약'),html.includes('data-cf-year="2018"'),html.includes('연도별 법인 문의 · 미팅 · 계약'),html.includes('어디 문의에 집중할까'),html.includes('UGS(유지에스)'),html.includes('사업형태 × 법인 미팅률 · 계약률'),html.includes('3<small title="미팅률">60.0%</small>'),html.includes('<span class="cf-sh">(20.0%)</span>')].join('|');})()`),
  '4/3/2|1/1/0 1/0/0 1/1/1 1/1/1|true|true|true|true|true|true|true|true','법인별 문의미팅계약 화면 집계');
 // 통합 화면의 액자(2026-12-09): 가장 많은 문의 · 직전 3개월 대비 늘고 준 곳 · 작년 같은 기간 · 집중 분석. 숫자는 연도 탭 funnel 한 가지 자료.
 assert.equal(run(`(()=>{const keepP=V10.payload,keepDB=DB,keepS=JSON.stringify(state),keepU=CW.unit;
  const yd=cells=>({types:['발전사업 (토지)','발전사업 (공장, 창고)','무응답'],cells,rows:0,has:{status:true,type:true,meet:'date',sp:true,ug:false,ref:true}});
  V10.payload={at:10,funnel:{2026:yd([[8,0,0,10,1,0],[8,1,0,30,5,2],[9,0,0,10,1,0],[9,1,0,30,6,3],[10,0,0,10,2,0],[10,1,0,30,6,2],[11,0,0,60,3,1],[11,1,0,30,9,4],[11,2,3,10,4,3]]),2025:yd([[11,0,0,20,1,0],[11,1,0,70,2,1],[11,2,0,10,0,0]])}};
  DB={...DB,year:'2026'};state.mode='month';state.months=[11];state.quarters=[];CW.unit='month';mixState.focus='period';
  const sc=mixScope(),a=mixInquiryPanel(sc),f=mixFocusPanel(sc);
  state.mode='all';state.months=[];const yr=mixScope();
  const out=[sc.label,sc.sum.all.join('/'),sc.base.label,sc.last.label,a.includes('가장 많이 들어온 문의'),a.includes('늘어난 문의')&&a.includes('줄어든 문의')&&a.includes('작년과 비교'),a.includes('문의 10건 중 <b>약 6건</b>이 <b>발전사업 (토지)</b>'),
   a.includes('<i class="pic-rank">1</i><span class="pic-name">발전사업 (토지)</span><strong>60.0%</strong><small>60건</small>'),a.includes('직전 25.0% <span class="biz-delta up">▲ 35.0p</span>'),a.includes('작년 70.0% <span class="biz-delta down">▼ 40.0p</span>'),
   f.includes('법인별 계약률')&&!f.includes('pic-waffle')&&!f.includes('100건 중')&&f.includes('<div class="pic-bar"><i style="width:100.0%;background:#c2477b">')&&f.includes('집중 유지')&&!f.includes('더 키울 곳')&&f.split('class="pic-grid').length-1===1&&f.includes('class="pic-grid c4"')&&f.includes('문의만 많은 곳')&&!f.includes('선별 응대'),f.includes('data-mix-focus="year"')&&f.includes('data-mix-focus="recent"'),!a.includes('biz-insight')&&!f.includes('cf-insight'),
   yr.unit+':'+yr.label+':'+yr.sum.all[0]].join('|');
  V10.payload=keepP;DB=keepDB;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;bizYear.cache={};return out;})()`),
  '2026년 11월|100/16/8|직전 3개월(8~10월)|2025년 같은 기간|true|true|true|true|true|true|true|true|true|year:2026년 연간:220','통합 화면 액자: 순위 · 직전 대비 · 작년 대비 · 집중 분석');
 // 2026-12-09: 「그랜드썬 · 토지 계약 0건」 줄에 같은 사업형태 계약이 소개 쪽에 있음을 알려 준다. 계약이 하나도 없는 달은 막대를 그리지 않는다.
 assert.equal(run(`(()=>{const keep=V10.payload,fy=cells=>({types:['발전사업 (토지)','발전사업 (공장, 창고)'],cells,rows:0,has:{status:true,type:true,meet:'date',sp:false,ug:false,ref:true}});
  V10.payload={at:11,funnel:{2026:fy([[11,0,0,60,1,0],[11,0,3,20,2,1],[11,1,0,30,9,4],[12,0,0,40,1,0],[12,1,0,20,2,0]])}};
  const yd=cfSource().years[2026],s11=cfSum(yd,[11]),f=cfFocusFrames(cfFocusData(yd,s11),s11),s12=cfSum(yd,[12]),z=cfFocusFrames(cfFocusData(yd,s12),s12);V10.payload=keep;
  return [f.includes('문의 60건 → 계약 0건<em class="pic-also">같은 사업형태 계약 1건은 「소개」 쪽에 있음</em>'),f.includes('문의 80건 → 계약 1건 · 문의가 가장 많은 곳')&&f.includes('마케팅</b><em>0.0%</em><span>문의 60건 → 계약 0건</span>')&&f.includes('소개</b><em>5.0%</em><span>문의 20건 → 계약 1건</span>')&&f.includes('소개</b><em>—</em><span>문의 없음</span>'),f.split('pic-also').length-1,z.includes('아직 계약으로 이어진 건이 없습니다'),z.includes('<div class="pic-bar"><i style="width:0.0%')].join('|');})()`),
  'true|true|1|true|true','집중 분석: 다른 묶음 계약 안내 · 계약 없는 달');
}

// 2026-12-09 컨설팅 담당자 점수: 제안서 작성자 0.5 + 컨설팅 담당자 0.5(같은 사람 1점) · 제안서 작성날짜와 미팅날짜가 둘 다 적힌 건만.
{
 const sctx=vm.createContext({});vm.runInContext(server,sctx);
 sctx.book={getSheets:()=>[{getName:()=>'2026',getLastRow:()=>5,getMaxColumns:()=>13,getRange:()=>({getDisplayValues:()=>[
  ['10-0101','진행','발전사업 (토지)','a','경기','김','이','박','2026/10/01(목)','2026/10/05(월)','100','',''],
  ['10-0102','진행','발전사업 (토지)','a','경기','김','김','박','','2026/10/06(화)','100','',''],
  ['10-0103','종료','발전사업 (토지)','a','경기','김','김','박','2026/10/02(금)','','','','']]})}]};
 const yd=JSON.parse(vm.runInContext('JSON.stringify(collectYearDataV10_(book))',sctx))[2026];
 assert.equal(yd.pdKnown,true,'the server says it read the proposal-date column');
 assert.deepEqual(yd.records.map(r=>[r.no,r.pd||'',r.date]),[['10-0101','2026-10-01','2026-10-05'],['10-0102','','2026-10-06'],['10-0103','2026-10-02','']],'제안서 작성날짜(I열)와 미팅날짜(J열)');
 assert.equal(run(`(()=>{const keepP=V10.payload,keepDB=DB,keepS=JSON.stringify(state),keepU=CW.unit;
  const rows=[{no:'10-0101',date:'2026-10-05',prop:'김',cons:'이',src:'마케팅',type:'발전사업 (토지)',cap:100},{no:'10-0102',date:'2026-10-06',prop:'김',cons:'김',src:'마케팅',type:'발전사업 (토지)',cap:100},{no:'10-0109',date:'2026-10-07',prop:'박',cons:'박',src:'소개',type:'발전사업 (토지)',cap:50}];
  const score=m=>[...m.values()].map(c=>c.name+c.score).sort().join(',')+'/'+m.skipped;
  V10.payload={at:21,yearData:{2026:${JSON.stringify(yd)}}};DB={...DB,year:'2026',rawYear:false,ledger:rows.map(r=>({...r,year:2026,meetingYear:2026,cmo:10,em:10}))};
  const strict=score(v10ConsultingCredits(rows));
  state.sect='consScore';state.mode='month';state.months=[10];state.quarters=[];CW.unit='month';
  const page=VIEWS.consScore();
  V10.payload={at:22,yearData:{2026:{records:${JSON.stringify(yd.records)}}}};
  const loose=score(v10ConsultingCredits(rows)),old=VIEWS.consScore();
  V10.payload=keepP;DB=keepDB;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;V10.pdCache=null;
  return [strict,loose,page.includes('컨설팅 담당자별 실적'),page.includes('점수에서 뺀 미팅')&&/점수에서 뺀 미팅[\\s\\S]{0,200}>1<em>건/.test(page),page.includes('cs-list')&&page.includes('pic-grid'),!page.includes('제안서 작성날짜를 아직 읽지 못했습니다'),old.includes('제안서 작성날짜를 아직 읽지 못했습니다'),!/NaN|undefined|\\[object/.test(page+old)].join('|');})()`),
  '김0.5,박1,이0.5/1|김1.5,박1,이0.5/0|true|true|true|true|true|true','제안서 작성날짜가 없는 미팅은 점수에서 빠진다(서버가 날짜를 주기 전에는 모두 센다)');
 assert.ok(run("EASY_MENU.find(g=>g.k==='inquiries').items.some(x=>x[0]==='consScore'&&x[1]==='담당자별 실적')"),'문의 · 상담 아래 담당자별 실적 메뉴');
 assert.equal(run("easyMenuGroup('consScore')+'|'+cwHasUnit('consScore')"),'inquiries|true');
 run("state.sect='consScore';CW.unit='week'");
 const consWeek=run('VIEWS.consScore()');
 assert.ok(consWeek.includes('주차')&&consWeek.includes('컨설팅 담당자별 실적')&&!/NaN|undefined|\[object/.test(consWeek),'담당자별 실적도 주차별로 바뀐다');
 run("CW.unit='month'");
}
// 2026-12-09 문의 · 미팅 전환: 분기별이면 「분기별 …」, 년도별이면 지난 해와 비교(가로축 = 해). 문의 → 미팅 그래프의 첫 선은 「전체」.
assert.equal(run(`(()=>{const keepP=V10.payload,keepS=JSON.stringify(state),keepU=CW.unit;
 const yd=(cells,meet='date')=>({types:['발전사업 (토지)','무응답'],cells,rows:0,has:{status:true,type:true,meet,sp:true,ug:false,ref:true}});
 V10.payload={...V10.payload,funnel:{2024:yd([[3,0,0,50,5,1],[3,1,3,10,4,2]]),2025:yd([[3,0,0,80,8,1],[3,1,3,20,2,0]]),[DB.year]:yd([[3,0,0,100,10,1],[3,0,3,20,5,2]])}};
 state.sect='inquiry';CW.unit='month';
 state.mode='month';state.months=[3];state.quarters=[];const month=VIEWS.inquiry();
 state.mode='quarter';state.quarters=[1];state.months=[];const quarter=VIEWS.inquiry();
 state.mode='all';state.quarters=[];state.months=[];const year=VIEWS.inquiry(),pts=easyYearPoints();
 V10.payload=keepP;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 return [month.includes('>월별 문의<')&&month.includes('>월별 문의 → 미팅<'),quarter.includes('>분기별 문의<')&&quarter.includes('>분기별 문의 → 미팅<')&&quarter.includes('>분기별 발전사업 미팅 전환율<')&&!quarter.includes('>월별 문의<')&&quarter.includes('선택한 분기에 접수된 문의'),
  year.includes('>년도별 문의<')&&year.includes('>년도별 문의 → 미팅<')&&!year.includes('>월별 문의<')&&year.includes('2024년')&&year.includes('2025년')&&year.includes('선택한 해에 접수된 문의'),
  pts.years.join('/'),pts.points.map(x=>[x.power,x.pwrMk,x.pwrRef,x.cohort,Math.round(x.rate*10)/10].join(':')).join(' '),!(month+quarter+year).includes("'미팅으로 이어진 건',color"),!/NaN|undefined|\\[object/.test(quarter+year)].join('|');})()`),
 `true|true|true|2024/2025/${run('DB.year')}|60:50:10:9:8.3 100:80:20:10:8 120:100:20:15:12.5|true|true`,'문의 · 미팅 전환: 분기별 · 년도별 그래프');
// 2026-12-09 새로고침: 누르면 진행 알림이 뜨고, 화면을 열 때마다 뒤에서 최신 자료를 확인한다. 「자동 갱신」 버튼은 숨긴다.
assert.ok(html.includes('#syncToggle{display:none!important}'),'자동 갱신 버튼은 숨긴다');
assert.ok(html.includes("v10RefreshNote('busy',busy+'.')")||html.includes("note('busy',busy+'.')"),'새로고침을 누르면 진행 알림이 뜬다');
assert.ok(/refreshFilters\(\);render\(\);setStatus\('live','시트 연결'\);\s*v10BackgroundFresh\(\);/.test(html),'저장본을 보여 준 뒤 뒤에서 최신 자료를 확인한다');
assert.equal(run(`(()=>{const a={at:'1',tongye:[[1]],mal:[[2]],yearData:{2026:{records:[{no:'01-0101'}]}},weeklyMeetings:{at:'x',sheets:[]}},b=JSON.parse(JSON.stringify(a));b.at='2';b.weeklyMeetings.at='y';
 const same=v10PayloadKey(a)===v10PayloadKey(b);b.mal=[[3]];return [same,v10PayloadKey(a)===v10PayloadKey(b),typeof v10BackgroundFresh,typeof v10ApplyFresh].join('|');})()`),'true|false|function|function','읽은 시각만 다르면 같은 자료로 본다');
// 2026-12-09 문의 · 미팅 전환(년도별 · 분기별 · 월별): 「마케팅 · 소개별 전환」 표는 빼고, 둘째 줄 = 「발전사업 문의 · 전체 미팅」(위아래 두 그래프) + 전환율. 주차별은 가로로 긴 그래프 네 장.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;state.sect='inquiry';CW.unit='month';state.mode='month';state.months=[Number(v10Today().slice(5,7))];state.quarters=[];
 const m=VIEWS.inquiry(),pairAt=m.indexOf('>월별 발전사업 문의 · 전체 미팅<'),rateAt=m.indexOf('>월별 발전사업 미팅 전환율<');
 CW.unit='week';const w=VIEWS.inquiry();Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 return [!m.includes('마케팅 · 소개별 전환'),pairAt>0&&rateAt>pairAt,m.includes('cw-band-svg'),(m.slice(pairAt,rateAt).match(/class="cw-year-title"/g)||[]).length,!w.includes('마케팅 · 소개별 전환')&&!w.includes('cw-band-svg'),!/NaN|undefined|\\[object/.test(m)].join('|');})()`),'true|true|true|2|true|true','문의 · 미팅 전환 둘째 줄: 발전사업 문의 · 전체 미팅 → 전환율');
// 2026-12-09 일자별 문의: 서버는 「상담문의」 월 탭의 숫자 칸(L~P)만 읽고, 화면은 그래프 + 같은 날짜의 표를 한 칸에서 같이 넘긴다. 일자별 버튼은 문의 · 미팅 전환 화면에만.
{
 const sctx=vm.createContext({});vm.runInContext(server,sctx);
 const asked=[];
 sctx.SpreadsheetApp={openById:id=>({getSheets:()=>[
  {getName:()=>'26.12',getRange:a1=>{asked.push(a1);return {getDisplayValues:()=>[['','','','',''],['01','24','23','1',''],['02','17 건','17','',''],['','41','40','1',''],['합계','9','9','','']]};}},
  {getName:()=>'26담당',getRange:()=>{throw new Error('must not read other tabs');}},
  {getName:()=>'24.12',getRange:()=>{throw new Error('must not read old tabs');}}]})};
 const daily=JSON.parse(vm.runInContext('JSON.stringify(collectDailyInquiryV10_())',sctx));
 assert.deepEqual([asked,daily.errors,daily.sheets],[['L3:P45'],[],[{sheet:'26.12',year:2026,month:12,days:[[1,24,23,1,0],[2,17,17,0,0]]}]],'일별 숫자 칸만 읽는다(합계 줄 · 다른 탭 제외)');
 assert.equal(run(`(()=>{const keepP=V10.payload,keepS=JSON.stringify(state),keepU=CW.unit,y=Number(DB.year);
  const rec=(no,day,src)=>({no,year:y,cmo:12,inquiryDate:y+'-12-'+day,date:'',ct:src==='소개'?'소개':'진행',src,type:'발전사업 (토지)',corp:'그랜드썬'});
  V10.payload={...V10.payload,yearData:{[y]:{records:[rec('12-0101','01','마케팅'),rec('12-0102','01','소개'),rec('12-0201','02','마케팅'),rec('12-0601','06','마케팅')]}},dailyInquiry:{at:'2026-12-09T00:00:00Z',errors:[],sheets:[{sheet:'x',year:y,month:12,days:[[1,24,23,1,0],[2,17,17,0,0]]}]}};
  const days=cwDailyData(y,V10.payload,y+'-12-31');
  state.sect='inquiry';CW.unit='day';const unit=cwUnit(),toggle=cwScopeToggle(),view=VIEWS.inquiry();
  state.sect='goal';const other=cwUnit()+'/'+cwScopeToggle().includes('일자별');
  V10.payload=keepP;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
  return [days.map(d=>[d.date.slice(5),d.total,d.gs,d.power,d.mk,d.ref].join(':')).join(' '),unit,toggle.includes('data-cw-scope="day"'),view.includes('일자별 문의')&&view.includes('cw-day-table')&&view.includes('cw-day-scroll')&&view.includes('data-cw-wide-step="-1"'),other,!/NaN|undefined|\\[object/.test(view)].join('|');})()`),
  '12-01:24:23:2:1:1 12-02:17:17:1:1:0 12-06:::1:1:0|day|true|true|week/false|true','일자별: 전체 문의(상담문의 시트) + 발전사업 문의(문의 원장) · 버튼은 문의 화면에만');
}
// 2026-12-10 일자별: ① 월요일 열은 색으로 구분(그래프 띠 + 표의 같은 열, 고른 날이 먼저) ② 날짜 고르기(전날 · 오늘 · 다음날) — 숫자 칸 4개는 고른 날 기준.
assert.equal(run(`(()=>{const keepP=V10.payload,keepS=JSON.stringify(state),keepU=CW.unit,keepD=CW.days,y=Number(DB.year);
 const rec=(no,day)=>({no,year:y,cmo:12,inquiryDate:y+'-12-'+day,date:'',ct:'진행',src:'마케팅',type:'발전사업 (토지)',corp:'그랜드썬'});
 V10.payload={...V10.payload,yearData:{[y]:{records:[rec('12-0401','04'),rec('12-0701','07'),rec('12-0702','07'),rec('12-0801','08')]}},dailyInquiry:{at:'2026-12-09T00:00:00Z',errors:[],sheets:[{sheet:'x',year:y,month:12,days:[[4,10,9,1,0],[7,30,28,1,1],[8,20,20,0,0]]}]}};
 const days=cwDailyData(y,V10.payload,y+'-12-31'),count=(html,re)=>(html.match(re)||[]).length;
 const fri=cwDayBoard(days,0),mon=cwDayBoard(days,1);
 const board=[count(fri,/class="cw-day-monday"/g),count(mon,/class="cw-day-monday"/g),count(fri,/<td class="monday">/g),count(mon,/<td class="monday on">/g),
  fri.includes('<th scope="col" class="monday" data-cw-day="'+y+'-12-07"'),fri.includes('cw-day-monday-key'),count(fri,/class="cw-wide-hit" data-cw-day=/g),
  fri.includes('data-cw-wide-focus="0"')&&mon.includes('data-cw-wide-focus="1"'),count(mon,/class="cw-year-sel"/g)].join(',');
 state.sect='inquiry';CW.unit='day';
 CW.days={[y]:y+'-12-07'};const bar=cwDayToolbarHTML(y),view=VIEWS.inquiry();
 CW.days={[y]:y+'-12-04'};const first=cwDayToolbarHTML(y);
 CW.days={[y]:y+'-01-01'};const lost=cwDayIndex(y,days);CW.days={};const none=cwDayIndex(y,days);
 V10.payload=keepP;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;CW.days=keepD;
 const picker=[bar.includes('id="consultingDay"'),bar.includes('<option value="'+y+'-12-07" selected>12/7 (월)'),bar.includes('<optgroup label="12월">'),/data-cw-day-step="-1" >◀ 전날/.test(bar),/data-cw-day-step="1" >다음날 ▶/.test(bar),bar.includes('data-cw-day-now'),/data-cw-day-step="-1" disabled>/.test(first),lost,none].join(',');
 const tiles=[view.includes('<b>고른 날 전체 문의</b><span>12/7 (월)</span>'),view.includes('<div class="cw-tile-value">30<em>건</em>'),view.includes('그랜드썬 28 · SP 1 · 유지에스 1 · 전날보다 ▲ 20건'),
  view.includes('<b>고른 날 발전사업 문의</b><span>12/7 (월)</span>'),view.includes('마케팅 2 · 소개 0 · 전날보다 ▲ 1건'),
  (view.includes('<b>그 주 합계</b><span>12/07 ~ 12/11 · 월~금</span>')||view.includes('<b>이번 주 합계</b><span>12/07 ~ 12/11 · 월~금</span>'))&&view.includes('<div class="cw-tile-value">50<em>건</em>'),view.includes('발전사업 문의 3건'),
  view.includes('<b>12월 합계</b><span>12월 1일 ~ 12/8 (화)</span>')&&view.includes('<div class="cw-tile-value">60<em>건</em>'),view.includes('발전사업 문의 4건 · 하루 평균 20건'),!/NaN|undefined|\\[object/.test(view+bar)].join(',');
 return board+'|'+picker+'|'+tiles;})()`),
 '1,0,7,7,true,true,3,true,1|true,true,true,true,true,true,true,2,2|true,true,true,true,true,true,true,true,true,true','일자별: 월요일 열 구분 · 날짜 고르기 · 고른 날 기준 숫자 칸');
// 2026-12-10 일자별: 마우스로 날짜를 골라도 그 날 숫자가 보인다 — 올리면 말풍선(CW.dayTip) + 그 날 칸 표시, 누르면 그래프 위 「고른 날」 줄(화면은 맨 위로 튀지 않음).
assert.equal(run(`(()=>{const keepP=V10.payload,keepD=CW.days,y=Number(DB.year);
 const rec=(no,day,src)=>({no,year:y,cmo:12,inquiryDate:y+'-12-'+day,date:'',ct:src==='소개'?'소개':'진행',src,type:'발전사업 (토지)',corp:'그랜드썬'});
 V10.payload={...V10.payload,yearData:{[y]:{records:[rec('12-0401','04','마케팅'),rec('12-0701','07','마케팅'),rec('12-0702','07','소개')]}},dailyInquiry:{at:'2026-12-09T00:00:00Z',errors:[],sheets:[{sheet:'x',year:y,month:12,days:[[4,10,9,1,0],[7,30,28,1,1]]}]}};
 const days=cwDailyData(y,V10.payload,y+'-12-31'),board=cwDayBoard(days,1),tip=CW.dayTip[y+'-12-07']||'',first=CW.dayTip[y+'-12-04']||'';
 V10.payload=keepP;CW.days=keepD;
 return [board.includes('<div class="cw-day-pick" role="status"><b>12/7 (월)')&&board.includes('전체 문의 <strong>30</strong>건 <small>그랜드썬 28건 · SP 1건 · 유지에스 1건</small>')&&board.includes('발전사업 문의 <strong>2</strong>건 <small>마케팅 1건 · 소개 1건</small>')&&board.includes('<span class="chg">전체 문의 전날보다 ▲ 20건</span>'),
  board.includes('class="cw-wide cw-day-wide"')&&board.includes('<div class="tip cw-day-tip" role="status"></div>')&&board.split('class="cw-day-cross"').length-1===1&&!board.includes('<title>'),
  tip.includes('<b>12/7 (월)</b>')&&tip.includes('전체 문의</span><span class="nv">30건')&&tip.includes('그랜드썬</span><span class="nv">28건')&&tip.includes('발전사업 문의</span><span class="nv">2건')&&tip.includes('소개</span><span class="nv">1건')&&tip.includes('전날보다 ▲ 20건'),
  !first.includes('전날'),typeof cwDayOf==='function'&&typeof cwDayPick==='function'&&cwDayOf(null)===null,!/NaN|undefined|\\[object/.test(board+tip)].join('|');})()`),
 'true|true|true|true|true|true','일자별: 마우스로 고른 날 숫자(말풍선 · 고른 날 줄)');
// 2026-12-10: 미팅 주차 = 보고 주차 금~목(49주차 = 11/27~12/3). 주차별 미팅 추세 · 담당자별 주간 흐름은 가로로 긴 그래프(전체 합산 선 · 점마다 숫자 · 말풍선 · 고른 주 줄), 미팅 원장은 접어 둔다.
assert.equal(run(`(()=>{const keepL=DB.ledger,keepS=JSON.stringify(state),keepU=CW.unit,keepW=CW.weeks,y=Number(DB.year),r=cwRange(y,48);
 const L=(date,src,own,cap)=>({no:'t-'+date,date,src,own,cap,type:'발전사업 (토지)',corp:'그랜드썬',cons:'',reg:'',cmo:11,em:Number(date.slice(5,7)),year:y,meetingYear:y});
 DB.ledger=[L(r.meetStart,'마케팅','가',100),L(cwShift(r.meetStart,4),'소개','나',50),L(r.meetEnd,'마케팅','가',30),L(cwShift(r.meetEnd,1),'마케팅','가',70)];
 CW.weeks={[y]:48};CW.unit='week';state.sect='meetExe';CW.wideTips={};
 const period=cwLabel(r.meetStart,r.meetEnd),view=cwMeetingView(),tip=Object.values(CW.wideTips).pop()[47],bar=cwToolbarHTML(y);
 state.sect='owner';const keepPick=CW.ownPick;CW.ownPick=[];const people=cwPeopleView();CW.ownPick=['가','없는사람'];const only=cwPeopleView();CW.ownPick=keepPick;state.sect='inquiry';const other=cwToolbarHTML(y);
 const wk=[cwData(y,48).meeting.n,cwData(y,48).meeting.cap,cwData(y,49).meeting.n,cwData(y,47).meeting.n].join('/');
 DB.ledger=keepL;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;CW.weeks=keepW;
 return [r.meetStart.slice(5)+'~'+r.meetEnd.slice(5)+'|'+r.start.slice(5)+'~'+r.end.slice(5),wk,
  view.includes('<div class="cw-day-pick cw-wide-pick" role="status"><b>48주차 · '+period+' (금~목)')&&view.includes('전체 <strong>3</strong>건')&&view.includes('마케팅 <strong>2</strong>건')&&view.includes('소개 <strong>1</strong>건')&&view.includes('<span class="chg">미팅 용량 180 kW'),
  view.includes('<details class="easy-details cw-ledger-fold"><summary>48주차 미팅 원장 · 3건 (펼치려면 클릭)</summary>')&&!view.includes('<details class="easy-details cw-ledger-fold" open'),
  view.includes('data-cw-week="48" data-cw-wide-id=')&&view.includes('class="tip cw-day-tip cw-wide-tip"')&&view.includes(period+' 금~목(보고 주차)에 실제로 한 사업주 미팅'),
  /* 그 달(보고 월)이 시작하는 주 위에 'N월 시작' 표시 + 말풍선 · 고른 주 줄에 '12월 1주차' */
  view.includes('class="cw-day-mlabel cw-wide-mark"')&&view.includes('>12월 시작</text>')&&view.includes('>11월 시작</text>')&&view.includes(' (금~목) · 12월 1주차')&&people.includes('>12월 시작</text>'),
  tip.includes('<b>48주차 · '+period+' (금~목)')&&tip.includes('전체</span><span class="nv">3건')&&tip.includes('소개</span><span class="nv">1건')&&tip.includes('미팅 용량'),
  bar.includes('48주차 · '+period)&&bar.includes('<small>미팅 '+period+' (금~목)</small>'),other.includes('문의 '+cwLabel(r.start,r.end)+' (월~금) · 미팅 '+period+' (금~목)'),
  !people.includes('cw-wide-names')&&people.includes('전체(담당자 합산)와 담당자별을 한 그래프에')&&people.includes('전체 <strong>3</strong>건')&&people.includes('가 <strong>2</strong>건')&&people.includes('나 <strong>1</strong>건')&&people.includes('<span class="chg">마케팅 / 소개 2건 / 1건')&&people.includes('<button type="button" class="on" data-cw-own="*"')&&people.includes('<button type="button" class="" data-cw-own="가"'),
  only.includes('<button type="button" class="on" data-cw-own="가"')&&only.includes('<button type="button" class="" data-cw-own="*"')&&only.includes('가 <strong>2</strong>건')&&!only.includes('나 <strong>')&&!only.includes('전체 <strong>')&&only.includes('<span class="chg">가 마케팅 / 소개 2건 / 0건'),
  !/NaN|undefined|\\[object/.test(view+people+bar)].join('|');})()`),
 '11-27~12-03|11-30~12-04|3/180/1/0|true|true|true|true|true|true|true|true|true|true','미팅 주차 = 금~목 · 주차별 미팅 추세(가로 그래프 · 고른 주 줄 · 말풍선) · 원장 접기');
// 2026-12-10: 미팅 현황의 월별 미팅 요약에서 월을 누르면 그 달의 주차별 표가 아래에 나온다(사용자: "12월 열을 클릭하면 해당 월의 주차별 내용이 아래 표로 · 시안성 좋게").
assert.equal(run(`(()=>{const keepL=DB.ledger,keepM=DB.months,keepS=JSON.stringify(state),keepU=CW.unit,keepP=EASY_MEET_PICK.key,y=Number(DB.year);
 const row=(date,src,cap,own)=>({no:'w'+date+src+cap,date,year:y,meetingYear:y,cmo:Number(date.slice(5,7)),em:Number(date.slice(5,7)),src,cap,own:own||'가',cons:'',type:'발전사업 (공장, 창고)',corp:'그랜드썬',reg:'경남',ct:'진행'});
 DB.ledger=[row(y+'-03-03','마케팅',100),row(y+'-03-04','소개',50,'나'),row(y+'-03-10','마케팅',200),row(y+'-02-27','마케팅',30)];
 const wk=(label,n,cap,mkN,mkCap,refN,refCap)=>({label,wk:'',n,cap,mkN,mkCap,refN,refCap}),tot=list=>({n:list.reduce((a,x)=>a+x.n,0),cap:list.reduce((a,x)=>a+x.cap,0),mkN:list.reduce((a,x)=>a+x.mkN,0),mkCap:list.reduce((a,x)=>a+x.mkCap,0),refN:list.reduce((a,x)=>a+x.refN,0),refCap:list.reduce((a,x)=>a+x.refCap,0)});
 const feb=[wk('2/20~2/26',0,0,0,0,0,0)],mar=[wk('2/27~3/5',3,180,2,130,1,50),wk('3/6~3/12',1,200,1,200,0,0)];
 DB.months=[{m:2,wmeet:feb,mtTot:tot(feb),corpMt:{}},{m:3,wmeet:mar,mtTot:tot(mar),corpMt:{}}];
 Object.assign(state,{mode:'month',months:[3],quarters:[],owner:'전체',cons:'전체',type:'전체',src:'전체',corp:'전체',region:'전체',query:'',basis:'exec',sect:'meetExe'});CW.unit='month';
 const axis=[{label:'2월',months:[2]},{label:'3월',months:[3]}],vals=axis.map(g=>v10Aggregate(g.months));
 EASY_MEET_PICK.key='3';const mar3=easyMeetingMonthlyTable(axis,vals),rows=easyMeetingWeekRows([3]);
 EASY_MEET_PICK.key='2';const feb2=easyMeetingMonthlyTable(axis,vals);
 state.owner='나';const own=easyMeetingWeekRows([3]);state.owner='전체';
 DB.ledger=keepL;DB.months=keepM;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;EASY_MEET_PICK.key=keepP;
 return [rows.map(r=>[r.nth,r.start.slice(5)+'~'+r.end.slice(5),r.week,r.n,r.cap,r.mkN,r.refN].join(':')).join(' '),own.map(r=>r.n+':'+r.cap).join(' '),
  mar3.includes('<h4>3월 주차별 미팅</h4>')&&mar3.includes('data-easy-meet-pick="3" aria-pressed="true"')&&mar3.includes('data-easy-meet-pick="2" aria-pressed="false"')&&mar3.includes('<th class="easy-picked" data-easy-meet-pick="3">')
   /* 머리글뿐 아니라 그 달의 숫자 칸(건수 표 3줄 + 용량 표 2줄) 어디를 눌러도 바뀐다 */
   &&(mar3.match(/<td[^>]*data-easy-meet-pick="2"/g)||[]).length===5&&(mar3.match(/<td class="[^"]*easy-picked" [^>]*data-easy-meet-pick="3"|<td class="easy-picked" data-easy-meet-pick="3"/g)||[]).length>=4&&(mar3.match(/<td[^>]*data-easy-meet-pick="3"/g)||[]).length===5,
  mar3.includes('<th>1주차<small>연간 9주차</small></th><td class="easy-mw-date">2/27 ~ 3/5')&&mar3.includes('<tr class="easy-mw-total"><th>합계</th><td class="easy-mw-date">2/27 ~ 3/12</td><td class="easy-mw-n tot"><b>4</b>'),
  feb2.includes('<h4>2월 주차별 미팅</h4>')&&feb2.includes('data-easy-meet-pick="2" aria-pressed="true"')&&!feb2.includes('<h4>3월 주차별 미팅</h4>'),
  !/NaN|undefined|\\[object/.test(mar3+feb2)].join('|');})()`),
 '1:02-27~03-05:9:3:180:2:1 2:03-06~03-12:10:1:200:1:0|1:50 0:0|true|true|true|true','월을 누르면 그 달 주차별 표: 말 시트 주차(금~목) 그대로 · 합계 = 월 숫자 · 조건이 걸리면 원장으로 셈');

// 2026-12-10: 미팅실적의 「년도별」은 지난 해와 견준다(서버 funnel meets/owners). 자료가 없으면(예전 캐시) 새로고침 안내 + 월별만.
assert.equal(run(`(()=>{const keepP=V10.payload,keepS=JSON.stringify(state),keepU=CW.unit,nowY=Number(v10Today().slice(0,4));
 const tab=(meets,owners,has)=>({types:[],cells:[],rows:0,meets,owners,has:{status:true,type:true,meet:'date',cap:true,own:true,...has}});
 V10.payload={...V10.payload,funnel:{[nowY]:tab([[nowY,3,0,4,400],[nowY,5,3,2,100]],[[nowY,'김가',4,300,3,1],[nowY,'이나',2,200,1,1]]),
  [nowY-1]:tab([[nowY-1,6,0,6,900],[nowY-1,7,3,4,100],[nowY,1,0,1,50]],[[nowY-1,'김가',10,1000,6,4],[nowY,'김가',1,50,1,0]]),
  [nowY-2]:tab([[nowY-2,2,0,3,0]],[],{meet:'flag',cap:false,own:false})}};
 const my=easyMeetYears(),sum=my.years.map(x=>[x.year-nowY,x.n,x.mk,x.ref,x.cap,x.capKnown,x.owners.size].join(':')).join(' ');
 state.mode='all';state.months=[];state.quarters=[];CW.unit='year';state.basis='exec';
 state.sect='meetExe';const exe=VIEWS.meetExe();state.sect='owner';const own=VIEWS.owner();
 state.mode='month';state.months=[3];CW.unit='month';state.sect='meetExe';const month=VIEWS.meetExe();state.sect='owner';const ownMonth=VIEWS.owner();state.mode='quarter';state.quarters=[1];state.months=[];CW.unit='quarter';const ownQuarter=VIEWS.owner();
 V10.payload={...V10.payload,funnel:{}};state.mode='all';state.months=[];CW.unit='year';const wait=VIEWS.meetExe();
 V10.payload=keepP;Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 return [sum,my.partial,my.basis.includes((nowY-2)+'년은 미팅날짜 칸이 없어'),
  exe.includes('연도별 미팅 추세')&&exe.includes('연도별 미팅 요약')&&exe.includes('<th>'+(nowY-1)+'년</th>')&&exe.includes('월별 미팅 요약'),exe.includes('<b>1.0 MW</b>')||exe.includes('1,000'),
  own.includes('담당자별 연도별 미팅 흐름')&&own.includes('담당자별 연도별 미팅 수치')&&own.includes('김가')&&own.includes('<b>10건</b>'),
  /* 2026-12-10: 담당자별 흐름은 월별 · 분기별 · 년도별도 주차별과 같은 그래프(사람 고르기 칩 · 고른 칸 줄 · 칸 누르기) */
  own.includes('cw-own-chips')&&own.includes('data-cw-own="김가"')&&own.includes('class="cw-wide-hit" data-cw-year="'+nowY+'"')&&own.includes('<b>'+nowY+'년 · 올해</b>')&&own.includes('김가 <strong>5</strong>건'),
  ownMonth.includes('cw-own-chips')&&ownMonth.includes('class="cw-wide-hit" data-cw-month="3"')&&ownMonth.includes('class="cw-day-pick cw-wide-pick"')&&ownMonth.includes('담당자별 월간 미팅 흐름')&&!ownMonth.includes('담당자별 연도별 미팅 흐름'),
  ownQuarter.includes('class="cw-wide-hit" data-cw-quarter="1"')&&ownQuarter.includes('담당자별 분기 미팅 흐름')&&!/NaN|undefined|\\[object/.test(ownMonth+ownQuarter),
  !month.includes('연도별 미팅 추세'),wait.includes('년도별 자료를 아직 받지 못했습니다')&&!wait.includes('연도별 미팅 추세'),!/NaN|undefined|\\[object/.test(exe+own)].join('|');})()`),
 '-2:3:3:0:0:false:0 -1:10:6:4:1000:true:1 0:7:5:2:550:true:2|2|true|true|true|true|true|true|true|true|true|true','미팅실적 년도별 = 지난 해와 비교 · 담당자별 흐름 그래프는 네 단위 공통');
// 2026-12-09: 사업형태별 문의 · 미팅 · 계약 표는 합계 줄이 맨 위.
assert.equal(run(`(()=>{const yd={types:['발전사업 (토지)','무응답'],cells:[[3,0,0,50,5,1],[3,1,3,10,4,2]],rows:60,has:{status:true,type:true,meet:'date',sp:true,ug:false,ref:true}},html=cfTypeTable(yd,cfSum(yd,null),'시험');
 const body=html.slice(html.indexOf('<tbody>')),first=body.indexOf('<tr class="cf-total cf-total-top">'),land=body.indexOf('발전사업 (토지)');
 const headRow=html.slice(html.indexOf('<thead>'),html.indexOf('</thead>'));
 return [first>=0&&first<land,(body.match(/<tr class="cf-total/g)||[]).length,body.includes('>합계</th>'),headRow.indexOf('>전체</th>')>0&&headRow.indexOf('>전체</th>')<headRow.indexOf('>그랜드썬</th>'),body.includes('<th scope="row">합계</th><td class="cf-i cf-all">60</td>')&&body.split('cf-all').length-1===9].join('|');})()`),'true|1|true|true|true','합계 줄이 맨 위 · 전체 묶음이 그랜드썬 왼쪽');
// 2026-12-09: 통합 화면 첫 칸 제목 = 「기간 + 한눈에 보는 경향」, 액자 바로 아래에 법인 카드.
assert.equal(run(`(()=>{const keepS=JSON.stringify(state),keepU=CW.unit;state.sect='bizType';CW.unit='month';state.mode='month';state.months=[Number(v10Today().slice(5,7))];state.quarters=[];
 const sc=mixScope(),v=VIEWS.bizType(),at=v.indexOf('<h3>'+sc.label+' 한눈에 보는 경향</h3>'),cards=v.indexOf('class="mix-cards"'),focus=v.indexOf('id="mixFocusBox"');
 Object.assign(state,JSON.parse(keepS));CW.unit=keepU;
 return [at>0,cards>at&&cards<focus,v.includes('data-hx-period="'+sc.label+'"'),v.slice(0,focus).split('class="cf-cards"').length-1,!v.slice(0,at).includes('cf-cards')].join('|');})()`),'true|true|true|1|true','기간 + 한눈에 보는 경향 → 액자 → 법인 카드');
// 2026-12-09: 가로로 긴 주차 그래프는 하나를 넘기면 나머지도 같이 움직인다.
assert.equal(run(`(()=>{const mk=(left,width)=>({scrollLeft:left,scrollWidth:width,clientWidth:1000,closest:()=>null,_cwEcho:undefined});
 const a=mk(400,3000),b=mk(0,3000),c=mk(0,1200),keep=document.querySelectorAll;document.querySelectorAll=sel=>sel==='.cw-wide-scroll'?[a,b,c]:[];
 cwWideOnScroll(a);const first=[b.scrollLeft,c.scrollLeft,b._cwEcho,c._cwEcho].join('/');
 cwWideOnScroll(b);const echo=[a.scrollLeft,b._cwEcho===undefined].join('/');   /* b 의 움직임은 내가 맞춘 것 → 다른 그래프를 다시 건드리지 않는다 */
 b.scrollLeft=900;cwWideOnScroll(b);const user=[a.scrollLeft,c.scrollLeft].join('/');
 document.querySelectorAll=keep;return [first,echo,user].join('|');})()`),'400/200/400/200|400/true|900/200','scrolling one wide chart moves the others to the same place');
// 2026-12-09: 「선택 기간」 칸은 다른 달 · 분기 · 단위를 고르면 다시 닫힌다.
assert.ok(html.includes("const closeCustom=()=>{custom.classList.add('hide');")&&html.includes("(id==='easyMonth'&&t.value!=='custom')"),'picking another month closes the custom period panel');
// 한글 회의자료(.hwpx) 내려받기 (2026-12-01): 문의 · 미팅 전환 · 사업형태 · 법인별 화면에 버튼, 문서 XML 짝, 2쪽 맞춤.
assert.ok(html.includes("hwpxButton.id='easyHwpxDownload'"),'한글 파일 내려받기 버튼');
// Apps Script HtmlService 는 "<?" 를 서버 스크립틀릿으로 실행한다 → "<?xml" 이 한 개라도 섞이면 사이트 전체가 SyntaxError(2026-12-02 사고).
assert.deepEqual((html.match(/<\?[^>]{0,12}/g)||[]).map(x=>x.slice(0,11)),['<?!= DATA ?'],'index.html 의 "<?" 는 DATA 스크립틀릿 한 개뿐이어야 함');
assert.ok(html.includes('\\u003c?xml version='),'뼈대 XML 선언은 \\u003c 로 가려서 넣는다');
assert.ok(!/https?:\/\//.test(html.slice(html.indexOf('HWPX_SKELETON='),html.indexOf('HWPX_SKELETON=')+60000)),'뼈대 XML의 주소도 // 가 가려져 있어야 함');
assert.equal(run("[hxReportOf('inquiry')?.name,hxReportOf('meetCoh')?.name,hxReportOf('bizType')?.name,hxReportOf('corpFunnel')?.orient,hxReportOf('region')].join('|')"),'문의 · 미팅 전환|문의 · 미팅 전환|사업형태 · 법인|landscape|');
{
 const xmlBalanced=s=>{const st=[];for(const m of s.matchAll(/<(\/?)([A-Za-z][\w:.-]*)[^>]*?(\/?)>/g)){if(m[0].startsWith('<?'))continue;if(m[3])continue;if(m[1]){if(st.pop()!==m[2])return false;}else st.push(m[2]);}return st.length===0;};
 const out=JSON.parse(run(`(()=>{
  const rows=[[hxCell('구분',{kind:'head',rs:2}),hxCell('2026년',{kind:'head',cs:2}),hxCell('비율 비교',{kind:'head',rs:2})],[hxCell('건수',{kind:'head'}),hxCell('비율',{kind:'head'})],
   [hxCell({t:'토지',b:true},{align:'left'}),hxCell(['152건','33.6%']),hxCell('33.6%'),hxCell([])],[hxCell('합계',{kind:'total'}),hxCell('453'),hxCell('100%'),hxCell([])]];
  const dropped=hxDropEmptyColumns(rows.map(r=>r.map(c=>({...c}))),2);
  const blocks=[{type:'h2',text:'사업형태별 문의건수'},{type:'note',text:'설명 <특수> & "따옴표"'},{type:'li',head:'요약',text:'토지 33.6%'},{type:'table',rows:dropped,note:''},
   {type:'table',note:'',rows:[[hxCell('사업형태',{kind:'head'}),hxCell('2026년',{kind:'head',bg:'#DD4444'}),hxCell('증감',{kind:'head'})],[hxCell('토지',{align:'left'}),hxCell(['152건','33.6%'],{bg:'#CCDDEE'}),hxCell('▲ 11.4p')],[hxCell('임대',{align:'left'}),hxCell([{t:'20건',c:'#117755'}]),hxCell('▼ 4.4p')]]}];
  const page=hxPage('portrait');hxStyleReset();const r=hxRender(blocks,page,'문의 · 상담 | 사업형태 — 2026년 11월','기준'),head=hxHeader();
  const big=Array.from({length:12},()=>({type:'table',note:'',rows:[[hxCell('구분',{kind:'head'}),...Array.from({length:12},(_,k)=>hxCell(k+1+'월',{kind:'head'}))],...Array.from({length:16},()=>[hxCell('발전사업 (공장, 창고)',{align:'left'}),...Array.from({length:12},()=>hxCell(['138건','27.8%']))])]}));
  // 줄 빼기: 합계 열이 있으면 값이 작은 줄부터, 연도 표는 오래된 해부터
  const sumT={type:'table',head:1,total:1,hidden:0,trim:true,note:'',rows:[[hxCell('사업형태',{kind:'head'}),hxCell('전체 합계',{kind:'head'})],[hxCell('공장'),hxCell('102')],[hxCell('축사'),hxCell('11')],[hxCell('토지'),hxCell('1,152')],[hxCell('합계',{kind:'total'}),hxCell('1,265',{kind:'total'})]]};hxTrim(sumT);
  const yearT={type:'table',head:1,total:0,hidden:0,trim:true,top:true,note:'',rows:[[hxCell('연도',{kind:'head'}),hxCell('문의',{kind:'head'})],[hxCell('2024년'),hxCell('1')],[hxCell('2025년'),hxCell('2')],[hxCell('2026년'),hxCell('3')]]};hxTrim(yearT);
  const wide=hxCompactWide([[hxCell('사업형태',{kind:'head'}),...Array.from({length:12},(_,k)=>hxCell(k%3===0?['문의','(비중)']:['미팅','(비중) · 미팅률'],{kind:'head'}))],[hxCell('토지'),...Array.from({length:12},(_,k)=>hxCell(k%3===0?'1,530(85.7%)':['1(25.0%)','0.1%']))]]);
  const used=k=>[...new Set([...r.section.matchAll(new RegExp(k+'IDRef="([0-9]+)"','g'))].map(m=>Number(m[1])))];
  const ids=tag=>[...head.matchAll(new RegExp('<hh:'+tag+' id="([0-9]+)"','g'))].map(m=>Number(m[1]));
  const charOf=t=>{const m=new RegExp('charPrIDRef="([0-9]+)"><hp:t>'+t).exec(r.section);return m?new RegExp('<hh:charPr id="'+m[1]+'" height="([0-9]+)" textColor="([^"]+)"').exec(head).slice(1).join(' '):'';};
  return JSON.stringify({sec:r.section,head,cols:dropped.map(r=>r.map(c=>c.cs).join(',')).join('/'),small:hxFitScale(blocks,page),bigScale:hxFitScale(big,page),plan:(p=>[p.scale,p.hidden,p.blocks.every(b=>b.rows.length-1>=HX_MIN_ROWS&&b.rows.length<=18)].join('|'))(hxPlan(big.map(b=>({...b,head:1,total:0,hidden:0,trim:true})),{orient:'portrait'})),
   missing:[used('charPr').filter(x=>!ids('charPr').includes(x)),used('borderFill').filter(x=>!ids('borderFill').includes(x))],
   cnt:[Number(/charProperties itemCnt="(\\d+)"/.exec(head)[1])-ids('charPr').length,Number(/borderFills itemCnt="(\\d+)"/.exec(head)[1])-ids('borderFill').length,/paraProperties itemCnt="(\\d+)"/.exec(head)[1]],
   minPt:Math.min(...[...head.matchAll(/<hh:charPr id="(\\d+)" height="(\\d+)"/g)].filter(m=>Number(m[1])>=HX_BASE.char).map(m=>Number(m[2]))),
   fills:[...head.matchAll(/faceColor="(#[0-9A-F]{6})"/g)].map(m=>m[1]).sort().join(','),
   ink:[charOf('구분'),charOf('▲ 11.4p'),charOf('▼ 4.4p'),charOf('20건'),charOf('33.6%'),charOf('합계')],
   trim:[sumT.rows.map(r=>r[0].lines[0].t).join(','),sumT.note,yearT.rows.map(r=>r[0].lines[0].t).join(','),yearT.note],
   wide:[wide[0][1].lines.map(l=>l.t).join('/'),wide[0][2].lines.map(l=>l.t).join('/'),wide[1][1].lines.map(l=>l.t).join('/'),wide[1][2].lines.map(l=>l.t).join('/')]});})()`));
 assert.equal(run("hxReorder([{type:'table'},{type:'h2',text:'2026년 월별 문의'},{type:'table',k:1},{type:'h2',text:'마케팅 · 소개별 전환'},{type:'note'},{type:'table',k:2},{type:'h2',text:'선택 기간 실적 비교'}],hxReportOf('inquiry'),'11월').map(b=>b.type==='h2'?b.text+(b.scope?'['+b.scope+']':''):b.type+(b.k||'')).join('|')"),
  'table|11월 마케팅 · 소개별 전환|note|table2|11월 선택 기간 실적 비교|2026년 월별 문의[year]|table1','한글 문서: 그 달 실적은 맨 위 카드 다음 · 제목 앞에 기간, 한 해 전체 표는 ■ 색을 달리(scope=year)');
 // .hwp 본문 줄 나누기: 폭을 넘으면 빈칸에서 끊고, 글자 모양(조각)은 유지, 둘째 줄부터 들여쓰기
 assert.equal(run("hxWrapRuns([['▪ ',1],['요약  ',2],['가나다라 마바사아 자차카타 파하',3]],30,10,'   ').map(l=>l.map(r=>r[0]+'#'+r[1]).join('+')).join(' / ')"),
  '▪ #1+요약#2 /    #3+가나다라#3 /    #3+마바사아#3 /    #3+자차카타 파하#3','줄 나누기(폭 30mm): 빈칸에서 끊고 줄 끝 빈칸은 버린다');
 assert.ok(run("hxWrapRuns([['가'.repeat(120),1]],186*0.97,10).every(l=>hxTextMm(l.map(r=>r[0]).join(''),10)<=186)"),'끊을 빈칸이 없으면 글자 단위로 — 어느 줄도 쪽 폭을 넘지 않는다');
 assert.equal(run("hxWrapRuns([['짧은 글',1]],186,10).length+'|'+hxWrapRuns([['',1]],186,10).length"),'1|1','짧은 글 · 빈 글은 한 줄');
 // 열 폭: 가장 긴 줄 + 여백은 보장(이름 3자 열이 꺾이지 않게)
 assert.ok(run(`(()=>{const rows=[[hxCell('구분',{kind:'head'}),...Array.from({length:13},(_,k)=>hxCell(k+1+'월',{kind:'head'}))],[hxCell('김세종',{align:'left'}),...Array.from({length:13},()=>hxCell(['17건','16.5점']))]];
  hxLayoutCells(rows);const w=hxColumnWidths(rows,14,hxPage('portrait').textWidth);return w[0]/HX_MM>=hxTextMm('김세종',10)+2*HX_PAD.x/HX_MM&&w.reduce((a,b)=>a+b,0)===hxPage('portrait').textWidth;})()`),'이름 열 폭 · 열 폭 합 = 표 폭');
 // 표 폭이 모자랄 때: 한 낱말짜리 칸(기간 · 12월)은 지키고, 빈칸이 있는 긴 머리글이 줄바꿈된다
 assert.ok(run(`(()=>{const heads=['기간','전체 문의','전체 사업 문의','접수월 미팅 (전체)','발전 미팅 전환율','실제 미팅','실제 용량','평균 용량','시트 계약 참고'],vals=['12월','40','39','0','0%','14','3,292.7 kW','235.2 kW','0'];
  const rows=[heads.map(t=>hxCell(t,{kind:'head'})),vals.map(t=>hxCell(t))];hxLayoutCells(rows);const W=hxPage('portrait').textWidth,w=hxColumnWidths(rows,9,W),inner=c=>w[c]/HX_MM-2*HX_PAD.x/HX_MM;
  return w.reduce((a,b)=>a+b,0)===W&&inner(0)>=hxTextMm('기간',10)*1.06&&inner(0)>=hxTextMm('12월',10)&&inner(6)>=hxTextMm('3,292.7',10)&&inner(2)<hxTextMm('전체 사업 문의',10)*1.06;})()`),'좁은 표: 낱말은 꺾이지 않고 긴 머리글만 줄바꿈');
 assert.equal(run("hxReportOf('inquiry').cards+'|'+hxReportOf('bizType').cards"),'false|undefined','문의 · 미팅 전환 문서는 맨 위 카드 표를 넣지 않는다');
 assert.ok(xmlBalanced(out.sec),'section0.xml 태그 짝');
 assert.ok(xmlBalanced(out.head),'header.xml 태그 짝');
 assert.deepEqual(out.missing,[[],[]],'본문이 쓰는 글자 모양 · 칸 바탕은 모두 header.xml 에 있다');
 assert.deepEqual(out.cnt,[0,0,'25'],'itemCnt 가 실제 개수와 같다 · 문단 모양 20+5');
 assert.equal(run("hxMarkKeep([{type:'note'},{type:'table'},{type:'h2'},{type:'note'},{type:'table'},{type:'note'},{type:'h2'},{type:'li'},{type:'li'},{type:'h2'}]).map(b=>b.keep?1:0).join('')"),'1011001000','표 앞의 소제목 · 설명은 표와 함께(다음 문단과 함께), 표 뒤의 설명은 아님, 표 없는 묶음은 소제목만');
 assert.equal(run("['월별 문의','컨설팅 담당자 월별 실적','마케팅 · 소개별 전환','선택 기간 실적 비교','2025년 월별 법인 문의'].map(t=>hxYearTitle(t,'2026')).join('|')"),
  '2026년 월별 문의|2026년 컨설팅 담당자 월별 실적|마케팅 · 소개별 전환|선택 기간 실적 비교|2025년 월별 법인 문의','한 해 전체(월별) 표의 소제목 앞에 연도');
 assert.ok(/<hh:paraPr id="24"[^>]*>.*?keepWithNext="1"/.test(out.head.slice(out.head.indexOf('<hh:paraPr id="24"'),out.head.indexOf('<hh:paraPr id="24"')+600)),'문단 모양 24 = 다음 문단과 함께');
 assert.equal(out.cols,'1,2/1,1/1,1,1/1,1,1','본문이 빈 「비율 비교」 열은 빠진다');
 assert.equal(out.minPt,1000,'덧붙인 글자 모양은 모두 10pt 이상(인쇄해서 읽히게)');
 assert.deepEqual([out.small,out.bigScale],[1,1],'문서가 길어도 글자는 줄이지 않는다');
 assert.ok(/^1\|[1-9]\d*\|true$/.test(out.plan),'2쪽을 넘으면 긴 표부터 줄을 뺀다(표마다 5줄은 남긴다): '+out.plan);
 assert.equal(out.fills,'#17365D,#CB3F3F,#E9ECEF,#FFDD80','머리글 남색 · 화면의 진한 머리글 색(흰 글씨가 읽히게 어둡게) · 합계 회색 · 비율 칸은 노랑~주황');
 assert.equal(run("[hxHeadFill(''),hxHeadFill('#EEEEFF'),hxHeadFill('#99AABB'),hxHeadFill('#119977')].join()"),'#17365D,#17365D,#656F7A,#0F8264','머리글 바탕: 옅으면 남색, 그 밖은 흰 글씨가 4.5:1 이상 되도록 어둡게');
 assert.ok(run("['#99AABB','#119977','#DD4444','#2266CC','#BB4477'].every(c=>hxContrast('#FFFFFF',hxHeadFill(c))>=4.5)"),'머리글 바탕과 흰 글씨의 명도 대비 4.5:1 이상');
 assert.deepEqual(out.ink,['1000 #FFFFFF','1000 #C92A2A','1000 #1864AB','1000 #117755','1000 #333333','1000 #000000'],'머리글 흰 글씨 · ▲ 빨강 · ▼ 파랑 · 화면 글자색 · 둘째 줄 · 합계');
 // 색 설계: 강조는 색 바탕 + 진한 글자, 어떤 조합이든 글자와 바탕의 명도 대비 4.5:1 이상(WCAG AA)
 assert.equal(run(`(()=>{const cells=[];
  for(const em of ['','max','min','rank1','rank2'])for(const bg of ['','#CCDDEE','#AABBDD','#FFEECC'])for(const kind of ['','head','total','on'])for(const c of ['','#117755','#2266CC','#CC4433','#FFFFFF','#FFE14D'])
   cells.push(Object.assign(hxCell([{t:'152건',c},{t:'▲ 3.1p'},{t:'▼ 2.0p'},{t:'33.6%',c}],{kind,bg}),{em}));
  cells.push(Object.assign(hxCell({t:'629 건',b:true,c:HX_COLOR.kpi,pt:HX_PT.kpi}),{fill:HX_COLOR.kpiFill}));
  let worst=99;cells.forEach(cell=>{const look=hxCellLook(cell);look.lines.forEach(l=>{worst=Math.min(worst,hxContrast(l.color,look.fill||'#FFFFFF'));});});
  const look=em=>hxCellLook(Object.assign(hxCell(['1,063건']),{em}));
  return [worst>=4.5,look('max').fill,look('max').lines[0].bold,look('min').fill,look('min').lines[0].color,look('rank1').fill,look('rank2').fill,hxCellLook(hxCell(['27.8%'],{bg:'#DDEEFF'})).fill,hxCellLook(hxCell(['27.8%'],{bg:'#AACCEE'})).fill,hxCellLook(hxCell(['x'],{bg:'#FFEECC'})).fill,hxCellLook(hxCell([{t:'그랜드썬',c:'#2266CC'}],{kind:'head'})).fill].join('|');})()`),
  'true|#FFE14D|true|#FFD9CF|#A3180B|#C4EBD7|#CFE6FA|#FFF1B8|#FFC247|#FFEECC|#2266CC','최고 노랑 · 최저 연빨강 · 1위 청록 · 2위 하늘 · 열 지도 노랑~주황 · 따뜻한 바탕은 그대로 · 법인 머리글은 그 색');
 assert.deepEqual(JSON.parse(run("JSON.stringify(hxTitleParts('문의 · 상담 | 사업형태 — 2026년 11월'))")),{main:'문의 · 상담 | 사업형태 — ',period:'2026년 11월'},'제목 = 앞부분(남색) + 기간(주홍)');
 assert.deepEqual(out.trim,['사업형태,공장,토지,합계','건수가 많은 2줄만 넣었습니다 — 그 밖 1줄은 대시보드에서 확인','연도,2025년,2026년','최근 2개 연도만 넣었습니다 — 그 앞 1개 연도는 대시보드에서 확인'],'줄 빼기: 작은 값부터 · 연도는 오래된 해부터');
 assert.deepEqual(out.wide,['문의/(비중)','미팅/미팅률','1,530/(85.7%)','1/0.1%'],'넓은 표: 문의 = 건수/(비중), 미팅 · 계약 = 건수/비율');
 assert.ok(out.sec.includes('landscape="WIDELY"')&&out.sec.includes('header="0" footer="0"'),'세로 A4 · 머리말 없음');
 assert.ok(out.sec.includes('설명 &lt;특수&gt; &amp; &quot;따옴표&quot;'),'XML 특수문자 처리');
 assert.ok(/rowCnt="4" colCnt="3"/.test(out.sec)&&out.sec.includes('<hp:cellSpan colSpan="1" rowSpan="2"/>'),'병합 셀');
}
