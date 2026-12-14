// 대시보드 비밀번호(2026-12-08): 서버가 자료를 잠그는지 확인한다. 빌드된 서버 파일(대시보드.gs)을 가짜 Apps Script 환경에서 돌린다.
// 여기 쓰는 비밀번호는 모두 테스트용 가짜 글자다.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHmac} from 'node:crypto';
import vm from 'node:vm';
const base=new URL('../apps-script/v10/',import.meta.url);
const server=await readFile(new URL('대시보드.gs',base),'utf8');
const html=await readFile(new URL('index.html',base),'utf8');
// 배포 번호: 내 PC에서 빌드하면 'local', GitHub 에서 빌드하면 커밋 번호다. 빌드된 서버에서 읽는다(글자를 박아 두면 GitHub 에서만 실패한다).
const RELEASE=(/\{ok:true,release:'([^']+)'\}/.exec(server)||[])[1];
assert.ok(RELEASE,'the built server carries its release id');

function boot(){
 const props=new Map(),cache=new Map(),clock={now:Date.parse('2026-12-08T03:00:00Z'),slept:0};let uuid=0;
 class FakeDate extends Date{constructor(...a){if(a.length)super(...a);else super(clock.now);}static now(){return clock.now;}}
 const text=(value)=>({value,mime:'',setMimeType(m){this.mime=m;return this;}});
 let page=null;
 const ctx=vm.createContext({
  Date:FakeDate,JSON,Math,Object,String,Number,Array,RegExp,Error,parseInt,parseFloat,isNaN,isFinite,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.has(k)?props.get(k):null,setProperty:(k,v)=>{props.set(k,String(v));},deleteProperty:k=>{props.delete(k);},getProperties:()=>Object.fromEntries(props),getKeys:()=>[...props.keys()]})},
  CacheService:{getScriptCache:()=>({get:k=>cache.has(k)?cache.get(k):null,put:(k,v)=>{cache.set(k,String(v));},putAll:m=>{Object.entries(m).forEach(([k,v])=>cache.set(k,String(v)));},remove:k=>{cache.delete(k);},removeAll:ks=>ks.forEach(k=>cache.delete(k))})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{getUuid:()=>'uuid-'+(++uuid)+'-'+Math.abs(Math.sin(uuid)*1e9|0),sleep:ms=>{clock.slept+=ms;},Charset:{UTF_8:'utf8'},
   computeHmacSha256Signature:(value,key)=>[...createHmac('sha256',String(key)).update(String(value),'utf8').digest()].map(b=>b>127?b-256:b)},
  ContentService:{MimeType:{JSON:'json',JAVASCRIPT:'js'},createTextOutput:text},
  HtmlService:{createTemplateFromFile:()=>({set DATA(v){page=v;},evaluate:()=>({setTitle(){return this;},addMetaTag(){return this;}})})},
  SpreadsheetApp:{openById(){throw new Error('no sheets in the test');}},Session:{getActiveUser:()=>({getEmail:()=>''}),getEffectiveUser:()=>({getEmail:()=>'owner@example.com'})},Logger:{log(){}}
 });
 vm.runInContext(server,ctx);
 // 자료 캐시가 차 있다고 치고(시트는 읽지 않는다) 그 값이 잠기는지 본다
 vm.runInContext("readCache_=function(){return JSON.stringify({at:'x',tongye:[['원장 한 줄']],mal:[]});};",ctx);
 const run=s=>vm.runInContext(s,ctx);
 const call=(name,...args)=>{ctx.__args=args;return JSON.parse(JSON.stringify(run(name+'.apply(null,__args)')??null));};
 const get=query=>{ctx.__q=query;return run('doGet({parameter:__q})');};
 return {ctx,props,cache,clock,run,call,get,page:()=>page};
}
const denied=(fn,pattern=/AUTH_REQUIRED/)=>assert.throws(fn,pattern);

// 0) 화면에서 직접 부를 수 있는 함수는 정해 둔 것뿐이고, 자료 함수는 모두 숨겨져 있다
{
 const pub=[...server.matchAll(/(?:^|\n)function\s+([^\s(]+)\s*\(/g)].map(m=>m[1]).filter(n=>!n.endsWith('_')).sort();
 assert.deepEqual(pub,['api','dashAuthChange','dashAuthLogin','dashAuthSetup','dashAuthStatus','doGet','forgetFollowupAccess','fuInstallWarmTrigger','fuWarmCache','getFollowupDetail','getFollowupWorkspace','issueFollowupAccess','rememberFollowupAccess','saveFollowupRecord','설치','속도점검','캐시비우기','캐시채우기'].sort());
 const t=boot();
 for(const name of ['getDashboardData','getPayloadJson','collectData','readCache','writeCache','collectWeeklyMeetingDataV10','collectDailyInquiryV10','getPresentationComment','savePresentationComment','restorePresentationComment','listPresentationCommentMonths','collectYearDataV10','collectFunnelV10','getSalesMeetingSpecial','saveSalesMeetingSpecial'])assert.equal(t.run('typeof '+name),'undefined',name+' must not be callable from the page');
 assert.equal(t.run('typeof getDashboardData_'),'function');
 assert.equal(t.run('캐시채우기()'),undefined,'the trigger function returns no data');
 assert.equal(t.run('캐시비우기()'),undefined);
}

// 1) 비밀번호를 정하기 전에도 열리지 않는다: 자료는 하나도 안 나오고, 화면은 「비밀번호 정하기」부터 띄운다(AUTH_SETUP)
const DATA_CALLS=[['getDashboardData',[false]],['getContractData',[]],['collectWeeklyMeetingDataV10',[]],['getPresentationComment',[2026,9]],['listPresentationCommentMonths',[2026]],['savePresentationComment',[{year:2026,month:8,text:'몰래 쓰기'}]],['restorePresentationComment',[2026,9]],['getSalesMeetingSpecial',['2026-12-2-2026-12-07']],['saveSalesMeetingSpecial',[{key:'2026-12-2-2026-12-07',text:'몰래 쓰기'}]]];
{
 const t=boot();
 assert.deepEqual(t.call('dashAuthStatus',''),{set:false,ok:false});
 for(const [name,args] of DATA_CALLS)for(const token of ['',null,'v1.9999999999999.'+'0'.repeat(64)])denied(()=>t.call('api',token,name,args),/AUTH_SETUP/);
 for(const query of [{data:'1'},{callback:'cb'},{weekly:'1'},{data:'1',fresh:'1'}])assert.deepEqual(JSON.parse(t.get(query).value),{error:'비밀번호가 필요합니다.'});
 assert.throws(()=>t.call('dashAuthLogin','아무거나',true),/AUTH_SETUP/,'nothing to log in to yet');
 assert.throws(()=>t.call('dashAuthChange','','아무거나','new-password-77',true),/AUTH_SETUP/);
 assert.equal(t.props.has('dash_auth_password_v1'),false);
 t.get({});assert.equal(t.page(),'null');
}

// 2) 처음 정하기 → 잠김
const t=boot();
assert.throws(()=>t.call('dashAuthSetup','123',true),/4자 이상/);
assert.throws(()=>t.call('dashAuthSetup','',true),/4자 이상/);
{const four=boot();assert.match(four.call('dashAuthSetup','1234',true).token,/^v1\./,'four characters are enough (2026-12-08 사용자 요청)');}
assert.deepEqual(t.call('dashAuthStatus',''),{set:false,ok:false},'a rejected password sets nothing');
const first=t.call('dashAuthSetup','solar-team-2026',true).token;
assert.match(first,/^v1\.\d{13}\.[a-f0-9]{64}$/);
assert.throws(()=>t.call('dashAuthSetup','other-password',true),/AUTH_EXISTS/,'only the first one sets it');
const stored=[...t.props.entries()].map(([k,v])=>k+'='+v).join('\n');
assert.ok(!stored.includes('solar-team-2026'),'the password itself is never stored');
assert.ok(t.props.has('dash_auth_password_v1')&&t.props.has('dash_auth_secret_v1'));
assert.deepEqual(t.call('dashAuthStatus',''),{set:true,ok:false});
assert.deepEqual(t.call('dashAuthStatus',first),{set:true,ok:true});

// 3) 로그인 없이는 어떤 자료도 안 나온다
for(const [name,args] of DATA_CALLS){
 denied(()=>t.call('api','',name,args));denied(()=>t.call('api',null,name,args));denied(()=>t.call('api','v1.9999999999999.'+'0'.repeat(64),name,args));
}
assert.equal(t.call('api',first,'getPresentationComment',[2026,8]).text,'','the denied save wrote nothing');
assert.ok(t.call('api',first,'getDashboardData',[false]).includes('원장 한 줄'));
// 영업회의 자료 「4. 특이사항」(2026-12-14): 로그인 뒤에만 읽고 쓴다. 주차별로 따로, 지우면 기록도 지운다. 막힌 쓰기는 아무것도 남기지 않는다.
{
 const K='2026-12-2-2026-12-07';
 assert.equal(t.call('api',first,'getSalesMeetingSpecial',[K]).text,'','the denied save wrote nothing');
 assert.equal(t.call('api',first,'saveSalesMeetingSpecial',[{key:K,text:'계통포화지역 토지문의 증가\r\nPEB구조 문의'}]).text,'계통포화지역 토지문의 증가\nPEB구조 문의');
 assert.equal(t.call('api',first,'getSalesMeetingSpecial',[K]).text,'계통포화지역 토지문의 증가\nPEB구조 문의','the note survives a reload');
 assert.equal(t.call('api',first,'getSalesMeetingSpecial',['2026-12-3-2026-12-14']).text,'','another week is separate');
 assert.throws(()=>t.call('api',first,'saveSalesMeetingSpecial',[{key:K,text:'가'.repeat(2001)}]),/2000자/);
 assert.throws(()=>t.call('api',first,'saveSalesMeetingSpecial',[{key:'../x y',text:'a'}]),/주차 값/);
 assert.equal(t.call('api',first,'getSalesMeetingSpecial',[K]).text,'계통포화지역 토지문의 증가\nPEB구조 문의','a rejected save keeps the old note');
 assert.equal(t.call('api',first,'saveSalesMeetingSpecial',[{key:K,text:'  \n'}]).text,'');
 assert.ok(![...t.props.keys()].some(k=>k.startsWith('sales_meeting_special_v1_')),'clearing removes the stored record');
 for(let n=0;n<65;n++){t.clock.now+=1000;t.call('api',first,'saveSalesMeetingSpecial',[{key:'w'+n,text:'글'+n}]);}
 const kept=[...t.props.keys()].filter(k=>k.startsWith('sales_meeting_special_v1_'));
 assert.equal(kept.length,60,'old weeks are trimmed');assert.ok(!kept.includes('sales_meeting_special_v1_w0')&&kept.includes('sales_meeting_special_v1_w64'),'the oldest go first');
 kept.forEach(k=>t.props.delete(k));
}
assert.throws(()=>t.call('api',first,'toString',[]),/알 수 없는 요청/);
assert.throws(()=>t.call('api',first,'dashAuthSecret_',[]),/알 수 없는 요청/,'only listed data functions can be reached');
assert.equal(JSON.parse(t.call('api',first,'getContractData',[])).schema,1);
assert.equal(t.call('api',first,'savePresentationComment',[{year:2026,month:8,text:'로그인 뒤 저장'}]).text,'로그인 뒤 저장');
// 주소로 받는 길도 잠긴다. health · warm 은 자료를 주지 않는다.
assert.deepEqual(JSON.parse(t.get({data:'1'}).value),{error:'비밀번호가 필요합니다.'});
assert.deepEqual(JSON.parse(t.get({callback:'cb'}).value),{error:'비밀번호가 필요합니다.'});
assert.deepEqual(JSON.parse(t.get({weekly:'1'}).value),{error:'비밀번호가 필요합니다.'});
assert.ok(t.get({data:'1',token:first}).value.includes('원장 한 줄'));
assert.deepEqual(JSON.parse(t.get({health:'1'}).value),{ok:true,release:RELEASE});
t.run("getPayloadJson_=function(){return JSON.stringify({tongye:[['원장 한 줄']],mal:[]});};");
const warm=t.get({warm:'1',release:RELEASE}).value;
assert.deepEqual(Object.keys(JSON.parse(warm)).sort(),['bytes','error','ok']);assert.ok(!warm.includes('원장'),'warm-up reports size only');
assert.ok(!t.get({warm:'1',release:'someone-else'}).value?.includes?.('"bytes"'),'warm-up needs the release id');
t.get({});assert.equal(t.page(),'null','the page never carries data inline');

// 4) 로그인: 틀리면 늦추고 세며, 10번 틀리면 5분 막는다
assert.throws(()=>t.call('dashAuthLogin','wrong-password',true),/비밀번호가 맞지 않습니다/);
assert.equal(t.clock.slept,700);assert.equal(t.cache.get('dash_auth_fail_v1'),'1');
assert.throws(()=>t.call('dashAuthLogin','',true),/맞지 않습니다/);
assert.throws(()=>t.call('dashAuthLogin',null,true),/맞지 않습니다/);
const kept=t.call('dashAuthLogin','solar-team-2026',true).token,short=t.call('dashAuthLogin','solar-team-2026',false).token;
const exp=token=>Number(token.split('.')[1])-t.clock.now;
assert.equal(exp(kept),180*24*3600*1000,'「로그인 유지」 = 180 days');assert.equal(exp(short),12*3600*1000,'otherwise 12 hours');
for(let k=0;k<7;k++)assert.throws(()=>t.call('dashAuthLogin','guess-'+k,true),/맞지 않습니다/);
assert.throws(()=>t.call('dashAuthLogin','solar-team-2026',true),/잠시 막았습니다/,'locked after ten wrong tries, even for the right password');
assert.ok(t.call('api',kept,'getDashboardData',[false]),'people already logged in keep working during the lock');
t.cache.delete('dash_auth_fail_v1');
assert.ok(t.call('dashAuthLogin','solar-team-2026',true).token);

// 5) 토큰: 기간이 지나면 끝, 글자를 고치면 끝
t.clock.now+=12*3600*1000+1;
denied(()=>t.call('api',short,'getDashboardData',[false]));assert.ok(t.call('api',kept,'getDashboardData',[false]));
const [v,e,sig]=kept.split('.');
denied(()=>t.call('api',[v,String(Number(e)+1000),sig].join('.'),'getDashboardData',[false]),/AUTH_REQUIRED/);
denied(()=>t.call('api',[v,e,sig.slice(0,-1)+(sig.endsWith('0')?'1':'0')].join('.'),'getDashboardData',[false]));
t.clock.now+=181*24*3600*1000;
denied(()=>t.call('api',kept,'getDashboardData',[false]));
assert.deepEqual(t.call('dashAuthStatus',kept),{set:true,ok:false});
t.clock.now=Date.parse('2026-12-09T03:00:00Z');

// 6) 비밀번호 변경: 로그인 + 지금 비밀번호가 있어야 하고, 바꾸면 예전 로그인은 모두 풀린다
const before=t.call('dashAuthLogin','solar-team-2026',true).token;
denied(()=>t.call('dashAuthChange','','solar-team-2026','new-password-77',true));
assert.throws(()=>t.call('dashAuthChange',before,'wrong-current','new-password-77',true),/맞지 않습니다/);
assert.throws(()=>t.call('dashAuthChange',before,'solar-team-2026','abc',true),/4자 이상/);
assert.ok(t.call('api',before,'getDashboardData',[false]),'a failed change leaves everything as it was');
t.cache.delete('dash_auth_fail_v1');
const after=t.call('dashAuthChange',before,'solar-team-2026','new-password-77',true).token;
denied(()=>t.call('api',before,'getDashboardData',[false]));
assert.ok(t.call('api',after,'getDashboardData',[false]));
assert.throws(()=>t.call('dashAuthLogin','solar-team-2026',true),/맞지 않습니다/,'the old password no longer works');
t.cache.delete('dash_auth_fail_v1');
assert.ok(t.call('dashAuthLogin','new-password-77',false).token);

// 7) 잊었을 때: 저장소의 재설정 숫자(auth-reset.txt)가 바뀐 빌드가 올라오면 비밀번호가 풀리고 다시 정할 수 있다
t.run("DASH_AUTH_RESET_='2';");
assert.deepEqual(t.call('dashAuthStatus',after),{set:false,ok:false});
denied(()=>t.call('api',after,'getDashboardData',[false]),/AUTH_SETUP/);
const again=t.call('dashAuthSetup','brand-new-password',false).token;
assert.deepEqual(t.call('dashAuthStatus',again),{set:true,ok:true});
denied(()=>t.call('api',after,'getDashboardData',[false]));

// 8) 화면 파일: 계약 자료가 없고, 자료 요청은 api() 로만 간다. 비밀번호는 저장하지 않는다.
assert.ok(!/"reportMonth"\s*:|"plant"\s*:\s*"/.test(html),'index.html carries no contract rows');
assert.ok(server.includes('var DASH_CONTRACT_JSON_ = "{'),'the contract data lives in the server file');
assert.ok(!server.includes('__DASH_CONTRACT_JSON__')&&!server.includes('__DASH_AUTH_RESET__'));
assert.ok(html.includes("dashRun('api',[dashAuth.token,name,args||[]])"));
for(const name of ['getDashboardData','collectWeeklyMeetingDataV10','getPresentationComment','savePresentationComment'])assert.ok(!new RegExp('google\\.script\\.run[^;]{0,300}\\.'+name+'\\(').test(html),name+' is not called directly');
assert.ok(html.includes('await dashAuthEnsure();'),'the password screen comes before any data request');
const client=await readFile(new URL('auth.js',base),'utf8');
assert.ok(!client.includes('//'),'auth.js must not contain "//"');
assert.deepEqual([...client.matchAll(/Storage\.setItem\(([^)]*)\)/g)].map(m=>m[1]),['DASH_AUTH_KEY,token','DASH_AUTH_KEY,token'],'only the login token is kept in the browser, never the password');
assert.equal((await readFile(new URL('auth-reset.txt',base),'utf8')).trim().length>0,true);
const deploy=await readFile(new URL('../../scripts/deploy-dashboard.mjs',base),'utf8');
assert.ok(deploy.includes("'?warm=1&release='+env.GITHUB_SHA")&&!deploy.includes("'?data=1&fresh=1'"),'the deploy warm-up no longer downloads the data through a public address');
assert.ok(!client.includes('dashAuthNotice'),'there is no open-without-password state any more');
console.log('PASS: dashboard password — locked before setup, setup, login, lockout, token expiry, change, reset, and every data path locked');
