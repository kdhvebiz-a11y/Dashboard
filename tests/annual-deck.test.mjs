// 연간 실적발표(06 실적발표 > 연간 발표)와 연간 목표(2026-12-07).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const html=await readFile(new URL('../apps-script/v10/index.html',import.meta.url),'utf8');
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
const elements=new Map();
function element(key){
 if(elements.has(key))return elements.get(key);
 const e={value:'전체',innerHTML:'',textContent:'',checked:false,dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},firstChild:{textContent:''},addEventListener(){},querySelectorAll(){return [];},querySelector(){return element('child');},setAttribute(){},getAttribute(){return null;},closest(){return element('parent');},prepend(){},insertBefore(){},appendChild(){},replaceWith(){},cloneNode(){return element(key+'clone');}};
 elements.set(key,e);e.parentNode=key==='parent'?e:element('parent');return e;
}
const document={body:element('body'),querySelector:element,querySelectorAll:()=>[],getElementById:id=>element('#'+id),addEventListener(){},createElement:tag=>element('create-'+tag),documentElement:element('html')};
// 오늘 = 2026-12-07 (12월이 진행 중인 해)
class FixedDate extends Date{constructor(...a){if(a.length)super(...a);else super('2026-12-07T03:00:00Z');}static now(){return new Date('2026-12-07T03:00:00Z').getTime();}}
class FakeForm{constructor(form){this.form=form;}get(name){return Object.hasOwn(this.form.fields,name)?this.form.fields[name]:null;}}
const context=vm.createContext({document,window:{scrollTo(){},addEventListener(){},__INLINE_DATA__:null},navigator:{},localStorage:{getItem(){return null;},setItem(){},removeItem(){}},console,Intl,Date:FixedDate,Map,Set,setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},URL,Blob,FormData:FakeForm,alert(){}});
vm.runInContext(blocks[1].replace('v10InstallControls();','').replace('easyInstall();','').replace('v10Boot();',''),context);
const run=s=>vm.runInContext(s,context);
run(`
 let seq=0;const ledger=[];const owners=['조성현','최창민','임준길','진으뜸','담당E'];
 for(let m=1;m<=12;m++)for(let k=0;k<(m===12?6:40+(m*7)%23);k++){const own=owners[(k+m)%5],ref=(k+m)%4===0;ledger.push({no:String(m).padStart(2,'0')+'-'+String(++seq).padStart(4,'0'),cmo:m,em:m,cap:60+((k*37+m*11)%900),cons:'상담'+'ABC'[k%3],prop:'',src:ref?'소개':'마케팅',ct:k%9===0?'계약':'',own,corp:'그랜드썬',type:k%5===0?'자가소비':'발전사업 (공장, 창고)',reg:['경기','경남','충남','전남','강원','제주'][k%6],date:'2026-'+String(m).padStart(2,'0')+'-'+String(1+k%27).padStart(2,'0'),year:2026,meetingYear:2026});}
 const months=[],msum=[];
 for(let m=1;m<=12;m++){const rows=ledger.filter(r=>r.em===m);const wk=[];for(let w=0;w<4;w++){const a=1+w*7,b=a+6;const rs=rows.filter(r=>{const d=Number(r.date.slice(8,10));return d>=a&&d<=(w===3?31:b);});wk.push({label:m+'/'+a+'~'+m+'/'+(w===3?28:b),wk:(w+1)+'주차',n:rs.length,cap:rs.reduce((s,r)=>s+r.cap,0),mkN:rs.filter(r=>r.src==='마케팅').length,refN:rs.filter(r=>r.src==='소개').length});}
  months.push({m,wmeet:m===12?wk.slice(0,1):wk,mtTot:{n:rows.length,cap:rows.reduce((s,r)=>s+r.cap,0),mkN:rows.filter(r=>r.src==='마케팅').length,mkCap:0,refN:rows.filter(r=>r.src==='소개').length,refCap:0},corpMt:{},ownWk:[],buckets:[],bkTot:rows.length,bkAvg:300});
  msum.push({m,inqTot:1200+m*31,mkInq:1000+m*20,refInq:200+m*11,mkPwrInq:600+m*13,refPwrInq:80+m*3});}
 DB={year:'2026',ledger,months,msum,sum:null,sectors:[],regions:[],regionDefs:[],owners:null,stamp:1};
 V10.current=DB;V10.selectedYear=2026;V10.payload={at:1};
 state.owner='전체';state.cons='전체';state.type='전체';state.src='전체';state.corp='전체';state.region='전체';state.query='';
 state.mode='month';state.months=[11];state.quarters=[];state.sect='presentation';state.basis='exec';
 // 계약 원장은 가짜 자료로 바꾼다(실제 자료와 무관하게 같은 결과가 나오도록).
 CONTRACT_DATA.sources.length=0;CONTRACT_DATA.records.length=0;
 CONTRACT_DATA.sources.push({name:'test.xlsx',reportYear:2026,goals:{전체:Array(12).fill(12500),직영:Array(12).fill(7000),외주:Array(12).fill(2500),입찰:Array(12).fill(3000)}});
 const caps={1:9000,2:14000,3:15000,4:9500,5:4000,6:7000,7:9200,8:6000,9:8800,10:13000,11:11000,12:300};
 for(const [m,cap] of Object.entries(caps))['직영','외주','입찰'].forEach((category,j)=>CONTRACT_DATA.records.push({id:m+'-'+j,reportYear:2026,reportMonth:Number(m),category,capacity:cap*[0.6,0.25,0.15][j],amount:cap*[0.6,0.25,0.15][j]*1000000,owner:['담당A','담당B','담당C'][j],consultant:'상담A',cancelled:false,business:'',source:'마케팅',corporation:'',region:'',plant:'발전소',address:'',status:'',inquiryNo:''}));
`);

// 1) 기본은 월간 발표, 맨 위에 [월간 발표 | 연간 발표] 버튼
const monthly=run('easyPresentation()');
assert.ok(monthly.startsWith('<div class="perf-mode v10-no-print">'),'the mode buttons sit above the deck, outside it (not printed)');
assert.ok(/class="on" data-perf-mode="month">월간 발표/.test(monthly),'monthly is selected first');
assert.ok(monthly.includes('2026년 11월<br>컨설팅 실적발표'),'monthly deck is unchanged');
assert.equal((monthly.match(/class="perf-slide"/g)||[]).length,7);

// 2) 연간 발표: 표지 + 8장
run("easyAnnualState.mode='year'");
const annual=run('easyPresentation()');
assert.ok(/class="on" data-perf-mode="year">연간 발표/.test(annual));
assert.ok(annual.includes('2026년 연간<br>컨설팅 실적발표'));
assert.ok(annual.includes('2026-12-07 현재'),'an unfinished year says as of which day');
const titles=[...annual.matchAll(/<header class="perf-slide-head"><span>(\d+)<\/span><div><h2>([^<]*)<\/h2>/g)].map(m=>m[1]+' '+m[2]);
assert.deepEqual(titles,['01 연간 계약 목표와 실적','02 월별 계약 추이','03 발전사업 신규 문의와 미팅','04 2026년 지역별 발전사업 신규 문의·미팅','05 사업주 미팅 목표 달성','06 담당자별 연간 실적','07 2027년 목표','08 종합분석 및 개선방안']);
assert.ok(!/undefined|NaN|\[object/.test(annual),'no broken values in the annual deck');
assert.ok(annual.includes('유형별 연간 목표와 실적')&&annual.includes('상반기')&&annual.includes('하반기'));
assert.ok(annual.includes('연간 합계'),'tables end with a yearly total');
assert.ok(annual.includes('data-month="0"'),'the annual comment is saved in slot 0 of the year');
assert.ok(annual.includes('id="easyYearGoalForm" data-year="2027"'),'next year goals are saved for 2027');
assert.ok(annual.includes('담당자별 계약 실적')&&annual.includes('담당A'));

// 3) 월별 계약: 진행 중인 달(12월)은 가장 적은 달 · 달성한 달 계산에서 뺀다
const P=run('easyAnnualPeriod()');
assert.equal(P.last,12);assert.equal(P.thisYear,true);assert.equal(P.next,2027);
const slide2=run('easyAnnualMonthlyContractSlide(easyAnnualPeriod())');
assert.ok(slide2.includes('12월<small>진행 중</small>'));
assert.ok(/<span class="perf-annual-best">15\.00<\/span>/.test(slide2),'March (15.00 MW) is the best month');
assert.ok(/<span class="perf-annual-worst">4\.00<\/span>/.test(slide2),'May (4.00 MW) is the worst month, not unfinished December (0.30 MW)');
assert.ok(slide2.includes('11개월 중 · 2월 · 3월 · 10월'),'months that met the 12.5 MW goal, out of the eleven finished months');
assert.ok(slide2.includes('12월은 진행 중이라 비교에서 뺐습니다'));

// 4) 사업주 미팅: 달마다 주 목표 × 보고 주차 수
const meeting=JSON.parse(run('JSON.stringify(easyAnnualMeetingData(easyAnnualPeriod()))'));
assert.equal(meeting.weekly,17);
assert.equal(meeting.months[0].goal,68,'four report weeks × 17');
assert.equal(meeting.months[11].goal,17,'December has one report week so far');
assert.equal(meeting.total.weeks,45);assert.equal(meeting.total.goal,765);
assert.equal(meeting.total.n,meeting.months.reduce((t,x)=>t+x.n,0));

// 5) 연간 목표: 저장 형식 · 읽기 · 기본값
assert.equal(run("easyYearGoalText({direct:'',outsource:null,bid:undefined,meetingWeekly:'',inquiryWeekly:'',powerMonthly:'',note:'  '})"),'','an empty form clears the record');
const text=run("easyYearGoalText({direct:'95',outsource:'35.5',bid:'40',meetingWeekly:'20',inquiryWeekly:'380',powerMonthly:'',note:' 직영 확대 '})");
assert.deepEqual(JSON.parse(text),{version:1,contract:{direct:95,outsource:35.5,bid:40},meetingWeekly:20,inquiryWeekly:380,powerMonthly:null,note:'직영 확대'});
assert.equal(run("easyYearGoalParse('아무 글')"),null);
assert.equal(run("easyYearGoalParse('{\"version\":3,\"analysis\":\"x\"}')"),null,'a comment record is not a goal record');
assert.equal(run("easyYearGoalText({direct:-5,outsource:'abc',bid:0,meetingWeekly:20})"),'{"version":1,"contract":{"direct":null,"outsource":null,"bid":null},"meetingWeekly":20,"inquiryWeekly":null,"powerMonthly":null,"note":""}','negative, zero and non-numbers are left empty');
// 저장된 값이 없으면 지금까지의 기본값
assert.equal(run('easyMeetingWeeklyGoal()'),17);assert.equal(run('easyMeetingMonthlyGoal()'),72);
assert.deepEqual(JSON.parse(run('JSON.stringify(easyInquiryTargets())')),{daily:50,weekly:350,monthly:1516});
assert.equal(run('easyPowerInquiryMonthlyGoal()'),787);
assert.equal(run("easyYearContractGoal(2026,'전체')"),null);
// 2027년 목표를 저장하면 2027년 화면에서만 쓰인다
run(`easyPresentationComments.records['2027-13']={year:2027,month:13,text:${JSON.stringify(text)},locked:true,updatedAt:'2026-12-07T01:00:00Z'};easyPresentationComments.drafts['2027-13']=${JSON.stringify(text)};`);
assert.equal(run('easyMeetingWeeklyGoal(2027)'),20);assert.equal(run('easyMeetingMonthlyGoal(2027)'),87);
assert.deepEqual(JSON.parse(run('JSON.stringify(easyInquiryTargets(2027))')),{daily:54,weekly:380,monthly:1646});
assert.equal(run('easyPowerInquiryMonthlyGoal(2027)'),787,'an empty goal keeps the default');
assert.equal(run("easyYearContractGoal(2027,'전체')"),170500);assert.equal(run("easyYearContractGoal(2027,'외주')"),35500);
assert.equal(run('easyMeetingWeeklyGoal(2026)'),17,'this year is not affected by next year goals');
// 계약 월 목표: 그 해 엑셀 목표가 있으면 엑셀, 없으면 저장한 연간 목표 ÷ 12
assert.equal(run("contractGoal('전체',[1,2,3])"),37500);
run("DB.year='2027'");
assert.equal(run("contractGoal('전체',[1,2,3])"),170500*3/12);
assert.equal(run("contractGoal('입찰',[1])"),40000/12);
assert.equal(run("v10GoalMonth(1).total"),1646,'the 2027 monthly inquiry goal follows the saved weekly goal');
run("DB.year='2026'");
assert.equal(run("v10GoalMonth(1).total"),1516);

// 6) 7번 장: 확정된 목표는 숫자로 보이고(입력칸 없음), 합계 · 증감이 계산된다
const goalSlide=run('easyAnnualGoalSlide(easyAnnualPeriod())');
assert.ok(!goalSlide.includes('<input'),'a confirmed goal is read-only until 수정하기');
assert.ok(goalSlide.includes('data-goal-total>170.50<'),'total = 직영 + 외주 + 입찰');
assert.ok(goalSlide.includes('data-v10-action="presentationCommentEdit" data-year="2027" data-month="13"'));
assert.ok(goalSlide.includes('직영 확대'));
assert.ok(/data-goal-row="meetingWeekly"[\s\S]*?data-goal-change="base">\+17\.6%</.test(goalSlide),'20 per week is +17.6% over the 17 goal');
run("easyPresentationComments.editing['2027-13']=true");
const editing=run('easyAnnualGoalSlide(easyAnnualPeriod())');
assert.ok(/<input type="number"[^>]*name="direct" value="95"/.test(editing),'수정하기 opens the inputs with the saved values');
assert.ok(/name="powerMonthly" value=""/.test(editing));
// 입력값 → 저장 글. 잠긴 화면(입력칸이 없는 폼)에서는 앞서 적어 둔 값이 유지된다.
assert.equal(JSON.parse(run("easyYearGoalFormText({dataset:{year:'2027'},fields:{direct:'100',outsource:'35.5',bid:'40',meetingWeekly:'22',inquiryWeekly:'380',powerMonthly:'900',note:'메모'}})")).meetingWeekly,22);
assert.equal(JSON.parse(run("easyYearGoalFormText({dataset:{year:'2027'},fields:{note:'메모만'}})")).contract.direct,95);
run("easyPresentationComments.editing['2027-13']=false");

// 7) 저장 문구 · PDF 이름
assert.equal(run('easyPresentationSlotLabel(2026,0)'),'2026년 연간 발표 코멘트');
assert.equal(run('easyPresentationSlotLabel(2027,13)'),'2027년 목표');
assert.equal(run('easyPresentationSlotLabel(2026,9)'),'2026년 9월 코멘트');
await run("easySavePresentationRecord(2026,0,easyPresentationCommentText({analysis:'연간 분석',inquiryAnalysis:'',improvement:'내년 계획'}))");
assert.equal(run("easyPresentationComments.message['2026-00']"),'2026년 연간 발표 코멘트를 저장하고 확정했습니다.');
assert.equal(run("easyPresentationComments.records['2026-00'].locked"),true);
const saved=run('easyAnnualCommentSlide(easyAnnualPeriod())');
assert.ok(saved.includes('연간 분석')&&saved.includes('내년 계획')&&saved.includes('수정하기'));
assert.ok(saved.includes('perf-annual-print'),'the print block puts the yearly summary across the top');
const src=await readFile(new URL('../apps-script/v10/easy-ui.js',import.meta.url),'utf8');
assert.ok(src.includes('`${DB.year} 연간 컨설팅 실적발표`'),'annual PDF gets its own file name');
assert.ok(src.includes('[[Number(DB.year),0],[Number(DB.year)+1,13]]'),'annual PDF waits for both the annual comment and next year goals');
// 연간 덱 코드에는 빗금 두 개를 쓰지 않는다(Apps Script 가 주석으로 보고 줄 끝까지 지움)
const deck=await readFile(new URL('../apps-script/v10/annual-deck.js',import.meta.url),'utf8');
assert.ok(!deck.includes('//'),'annual-deck.js must not contain "//"');
// 지난 해(진행 중인 달 없음)도 그려진다
run("DB.year='2025'");
const past=run('easyPresentation()');
assert.ok(past.includes('2025년 연간<br>컨설팅 실적발표')&&!past.includes('현재</p>'));
assert.ok(past.includes('2025년 RPS 계약 원장이 연결되어 있지 않'),'a year without a contract ledger says so instead of showing zeros');
assert.ok(!/undefined|NaN/.test(past));
console.log('PASS: annual presentation deck, yearly goals and their fallbacks');
