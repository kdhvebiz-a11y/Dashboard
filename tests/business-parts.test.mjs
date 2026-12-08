// 위쪽 파트 탭(컨설팅 · 필드 · 외주 · 입찰), 2026-12-08.
// 외주 = 외주영업팀 대시보드(Apps Script 웹앱): 컨설팅 화면이 뜬 뒤 미리 불러 두어 누르면 바로 보인다.
// 필드 = 필드 실적 대시보드(일반 웹 페이지, 비밀번호 화면): 누를 때 불러온다. 주소만 연결하고 비밀번호는 코드에 넣지 않는다.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../apps-script/v10/business-parts.js',import.meta.url),'utf8');
const URL_OUT='https://script.google.com/macros/s/AKfycbweOQ3yJ_KLP0OhwOoFFWeoHxIbHIOBxX0IPyAWmBE8oIuGEZCLeHKXqD-4OZnRGQF61A/exec';
const URL_FIELD='https://tlfwjr.pages.dev/';
function setup({db}={}){
 const intervals=[],timeouts=[],docListeners={},winListeners={};
 const make=(extra={})=>{const cls=new Set();return {hidden:false,dataset:{},textContent:'',listeners:{},attrs:{},tabIndex:0,cls,focused:0,blurred:0,classList:{toggle(name,on){if(on)cls.add(name);else cls.delete(name);},add(name){cls.add(name);},remove(name){cls.delete(name);},contains:name=>cls.has(name)},addEventListener(type,fn){this.listeners[type]=fn;},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},removeAttribute(k){delete this.attrs[k];},focus(){this.focused++;},blur(){this.blurred++;},matches(){return false;},closest(){return null;},querySelector(){return null;},querySelectorAll(){return [];},...extra};};
 const parts=['consulting','field','outsourcing','bidding'];
 const panels=Object.fromEntries(parts.map(p=>['part-panel-'+p,make({hidden:p!=='consulting'})]));
 const embed=part=>{
  const panel=panels['part-panel-'+part];
  const frame=make({hidden:false,src:'',contentWindow:{length:0},matches:sel=>sel==='[data-business-frame]',closest:sel=>sel==='.business-panel'?panel:null}),note=make(),fallback=make({hidden:true}),links=[make({href:''}),make({href:''})];
  Object.assign(panel,{querySelector:sel=>sel==='[data-business-frame]'?frame:sel==='[data-business-note]'?note:sel==='[data-business-fallback]'?fallback:null,querySelectorAll:sel=>sel==='[data-business-link]'?links:[]});
  return {panel,frame,note,fallback,links};
 };
 const out=embed('outsourcing'),field=embed('field'),back=make();
 const tabs=parts.map(p=>{const t=make();t.dataset.businessPart=p;t.attrs['aria-controls']='part-panel-'+p;return t;});
 const document={activeElement:null,querySelectorAll:sel=>sel==='[data-business-part]'?tabs:sel==='[data-business-return]'?[back]:[],querySelector:()=>null,getElementById:id=>panels[id]||null,addEventListener(type,fn){docListeners[type]=fn;},contains:()=>true};
 const globals={document,window:{scrollY:0,scrollTo(){},addEventListener(type,fn){winListeners[type]=fn;}},Map,Array,String,Object,setInterval(fn,ms){intervals.push({fn,ms,on:true});return intervals.length-1;},clearInterval(id){if(intervals[id])intervals[id].on=false;},setTimeout(fn,ms){timeouts.push({fn,ms,on:true});return timeouts.length-1;}};
 if(db!==undefined)globals.DB=db;
 const context=vm.createContext(globals);
 vm.runInContext(source,context);
 // 1초마다 도는 것(화면이 떴는지 살피기)과 0.5초마다 도는 것(미리 불러오기 시작 기다리기)을 따로 돌린다
 const tick=(n=1)=>{for(let k=0;k<n;k++)intervals.forEach(t=>{if(t.on&&t.ms===1000)t.fn();});};
 const wait=(n=1)=>{for(let k=0;k<n;k++)intervals.forEach(t=>{if(t.on&&t.ms===500)t.fn();});};
 const flush=()=>timeouts.forEach(t=>{if(t.on){t.on=false;t.fn();}});
 const click=part=>tabs[parts.indexOf(part)].listeners.click();
 const watchers=()=>intervals.filter(x=>x.ms===1000);
 return {out,field,back,panels,tabs,intervals,timeouts,tick,wait,flush,click,watchers,context,document,docListeners,winListeners,make};
}
// 1) 외주 미리 불러오기: 컨설팅 자료가 들어온 뒤(DB 가 채워진 뒤) 1.5초 있다가, 화면 밖에서 실제 크기로 불러 둔다. 필드는 미리 불러오지 않는다.
{
 const t=setup({db:null}),o=t.out;
 assert.equal(o.frame.src,'','nothing is loaded while the consulting page itself is still loading');
 t.wait(4);assert.equal(t.timeouts.length,0,'waits for the consulting data');
 t.context.DB={year:'2026'};t.wait();
 assert.equal(t.timeouts.length,1);assert.equal(t.timeouts[0].ms,1500);assert.equal(o.frame.src,'');
 t.flush();
 assert.equal(o.frame.src,URL_OUT,'the outsourcing dashboard starts loading in the background');
 assert.equal(o.panel.hidden,false);assert.ok(o.panel.cls.has('business-preload'),'kept off-screen at real size, not display:none');
 assert.equal(o.panel.attrs['aria-hidden'],'true');assert.equal(o.note.textContent,'','no loading note while preloading');
 assert.equal(t.panels['part-panel-consulting'].hidden,false,'the consulting screen stays as it is');
 assert.equal(t.field.frame.src,'','the field dashboard (password screen) is not preloaded');assert.equal(t.field.panel.hidden,true);
 // 다 뜨기 전에 누르면 「불러오는 중」, 뜨면 지운다
 t.click('outsourcing');
 assert.ok(!o.panel.cls.has('business-preload'));assert.equal(o.panel.attrs['aria-hidden'],undefined);assert.equal(o.note.textContent,'불러오는 중입니다…');
 assert.equal(t.panels['part-panel-consulting'].hidden,true);
 o.frame.contentWindow.length=1;t.tick();
 assert.equal(o.note.textContent,'');assert.equal(o.frame.dataset.businessReady,'1');
 // 컨설팅으로 돌아가도 외주 화면은 지우지 않고 화면 밖에 둔다 → 다시 누르면 바로 보인다(새로 불러오지 않음)
 o.frame.src='(loaded)';t.back.listeners.click();
 assert.equal(o.panel.hidden,false);assert.ok(o.panel.cls.has('business-preload'));assert.equal(t.panels['part-panel-consulting'].hidden,false);
 t.click('outsourcing');
 assert.equal(o.frame.src,'(loaded)');assert.ok(!o.panel.cls.has('business-preload'));assert.equal(o.note.textContent,'','already loaded: no waiting note');
 assert.equal(t.watchers().length,1,'loaded once');
}
// 2) 외주를 미리 다 불러온 뒤에 누르면 기다림 없이 바로 보인다.
{
 const t=setup({db:{year:'2026'}}),o=t.out;
 t.wait();t.flush();o.frame.contentWindow.length=1;t.tick();
 assert.equal(o.frame.dataset.businessReady,'1');
 t.click('outsourcing');
 assert.equal(o.note.textContent,'');assert.equal(o.fallback.hidden,true);assert.equal(o.frame.hidden,false);assert.ok(!o.panel.cls.has('business-preload'));
 assert.deepEqual(o.links.map(l=>l.href),[URL_OUT,URL_OUT]);
}
// 3) 필드: 누를 때 불러온다. 일반 웹 페이지라 「불러오기 끝」 신호로 뜬 것을 안다(안쪽 틀 수는 0 이어도 됨).
{
 const t=setup({db:{}}),f=t.field;
 t.wait();t.flush();assert.equal(f.frame.src,'');
 t.click('field');
 assert.equal(f.frame.src,URL_FIELD);assert.deepEqual(f.links.map(l=>l.href),[URL_FIELD,URL_FIELD]);
 assert.equal(f.panel.hidden,false);assert.ok(!f.panel.cls.has('business-preload'));assert.equal(f.note.textContent,'불러오는 중입니다…');
 assert.equal(t.panels['part-panel-consulting'].hidden,true);assert.ok(t.out.panel.cls.has('business-preload'),'the preloaded outsourcing screen stays off-screen');
 assert.equal(typeof f.frame.listeners.load,'function');assert.equal(f.panel.dataset.businessState,'loading','the frame stays invisible until the page has loaded');
 f.frame.contentWindow.length=3;t.tick(3);assert.equal(f.frame.dataset.businessReady,undefined,'inner frame count is not used for a plain web page');
 f.frame.listeners.load();
 assert.equal(f.frame.dataset.businessReady,'1');assert.equal(f.panel.dataset.businessState,'ready');assert.equal(f.note.textContent,'');assert.equal(f.fallback.hidden,true);
 t.tick();assert.equal(t.watchers().filter(x=>x.on).length,1,'the field watcher stopped; only the outsourcing one may still run');
 // 다른 탭으로 가면 필드 화면도 지우지 않고 화면 밖에 둔다(비밀번호를 다시 넣지 않아도 됨)
 f.frame.src='(loaded)';t.click('outsourcing');
 assert.ok(f.panel.cls.has('business-preload'));assert.equal(f.panel.hidden,false);
 t.click('field');assert.equal(f.frame.src,'(loaded)');assert.ok(!f.panel.cls.has('business-preload'));
}
// 4) 필드가 12초 안에 안 뜨면 새 창 안내, 뒤늦게 뜨면 다시 화면.
{
 const t=setup({db:null}),f=t.field;
 t.click('field');t.tick(11);assert.equal(f.fallback.hidden,true);t.tick();
 assert.equal(f.fallback.hidden,false);assert.equal(f.frame.hidden,true);assert.equal(f.note.textContent,'');assert.equal(f.panel.dataset.businessState,'failed');
 f.frame.listeners.load();
 assert.equal(f.fallback.hidden,true);assert.equal(f.frame.hidden,false);assert.equal(f.panel.dataset.businessState,'ready');
}
// 5) 글자 입력 자리 지키기: 화면 밖에 둔 파트 화면이 입력 자리를 가져가면 쓰던 자리로 되돌린다. 보고 있는 탭이면 그대로 둔다.
{
 const t=setup({db:{}}),f=t.field,textarea=t.make();
 t.click('field');f.frame.listeners.load();t.back.listeners.click();
 assert.ok(f.panel.cls.has('business-preload'));
 t.docListeners.focusin({target:textarea});
 t.document.activeElement=f.frame;t.winListeners.blur();t.flush();
 assert.equal(textarea.focused,1,'focus goes back to where the user was typing');
 t.docListeners.focusin({target:f.frame});
 t.document.activeElement=f.frame;t.winListeners.blur();t.flush();
 assert.equal(textarea.focused,2,'the frame itself is never remembered as the place to return to');
 t.click('field');
 t.document.activeElement=f.frame;t.winListeners.blur();t.flush();
 assert.equal(textarea.focused,2,'the tab being looked at keeps the focus (typing the password)');
 // 돌아갈 자리가 없으면 그 화면에서 입력 자리만 뗀다
 const u=setup({db:{}});u.click('field');u.back.listeners.click();
 u.document.activeElement=u.field.frame;u.winListeners.blur();u.flush();
 assert.equal(u.field.frame.blurred,1);
}
// 6) 외주: 미리 불러오기 전에 먼저 눌러도 되고, 컨설팅 자료가 끝내 안 들어와도 20초 뒤에는 미리 불러온다.
{
 const t=setup({db:null}),o=t.out;
 t.click('outsourcing');
 assert.equal(o.frame.src,URL_OUT);assert.equal(o.note.textContent,'불러오는 중입니다…');assert.ok(!o.panel.cls.has('business-preload'));
 o.frame.src='(loading)';t.context.DB={};t.wait();t.flush();
 assert.equal(o.frame.src,'(loading)');assert.ok(!o.panel.cls.has('business-preload'),'the tab being looked at is never moved off-screen');
 const u=setup();
 u.wait(39);assert.equal(u.timeouts.length,0);u.wait();assert.equal(u.timeouts.length,1);u.flush();assert.equal(u.out.frame.src,URL_OUT);
}
// 7) 외주가 응답이 없으면(막힘) 12초 뒤 새 창 안내를 보이고, 뒤늦게 뜨면 다시 화면을 보인다. 끝내 안 뜨면 90초에 멈춘다.
{
 const t=setup({db:{}}),o=t.out;t.wait();t.flush();
 assert.equal(o.panel.dataset.businessState,'loading','while loading the frame is invisible (a Google error page never shows through)');
 t.tick(11);assert.equal(o.fallback.hidden,true,'still waiting at 11 seconds');
 t.tick();assert.equal(o.fallback.hidden,false);assert.equal(o.frame.hidden,true);assert.equal(o.panel.dataset.businessState,'failed');
 t.click('outsourcing');assert.equal(o.note.textContent,'','the fallback is shown instead of a loading note');
 const watch=t.watchers()[0];assert.equal(watch.on,true,'keeps watching for a late load');
 o.frame.contentWindow.length=1;t.tick();
 assert.equal(o.fallback.hidden,true);assert.equal(o.frame.hidden,false);assert.equal(watch.on,false);
 const u=setup({db:{}});u.wait();u.flush();
 Object.defineProperty(u.out.frame,'contentWindow',{get(){throw new Error('blocked');}});
 const w=u.watchers()[0];u.tick(89);assert.equal(w.on,true);u.tick();assert.equal(w.on,false);assert.equal(u.out.fallback.hidden,false);
}
// 7-2) 권한 없는 구글 계정: 주소는 응답하지만(구글의 「현재 파일을 열 수 없습니다」 화면) 안쪽 틀이 안 생긴다 → 12초를 기다리지 않고 4초 뒤 안내.
{
 const t=setup({db:{}}),o=t.out;t.wait();t.flush();
 t.tick(2);o.frame.listeners.load();
 t.tick(3);assert.equal(o.fallback.hidden,true);assert.equal(o.panel.dataset.businessState,'loading');
 t.tick();assert.equal(o.fallback.hidden,false,'shown 4 seconds after the address answered without the app');assert.equal(o.panel.dataset.businessState,'failed');assert.equal(o.frame.hidden,true);
 t.click('outsourcing');assert.equal(o.note.textContent,'','pressing the tab shows the guidance at once, no waiting note');
 // 정상인 경우: 응답 뒤 곧 안쪽 틀이 생기면 안내 없이 바로 보인다(여러 번 load 가 와도 됨)
 const u=setup({db:{}}),p=u.out;u.wait();u.flush();
 p.frame.listeners.load();u.tick();p.frame.contentWindow.length=1;p.frame.listeners.load();u.tick();
 assert.equal(p.panel.dataset.businessState,'ready');assert.equal(p.fallback.hidden,true);u.tick(6);assert.equal(p.fallback.hidden,true);
}
// 8) 빌드본: 외주 · 필드 탭은 「준비 중」 화면이 아니고, 주소는 빗금 두 개가 없는 꼴로 들어간다. 입찰만 준비 중.
const html=await readFile(new URL('../apps-script/v10/index.html',import.meta.url),'utf8');
for(const [id,next] of [['part-panel-field','part-panel-outsourcing'],['part-panel-outsourcing','part-panel-bidding']]){
 const panel=html.slice(html.indexOf(`id="${id}"`),html.indexOf(`id="${next}"`));
 assert.ok(panel.includes('data-business-frame')&&panel.includes('data-business-fallback')&&panel.includes('data-business-loading')&&panel.includes('새 창에서 열기'),id);
 assert.ok(!panel.includes('준비 중'),id+' is no longer a placeholder');
}
assert.equal((html.match(/<span class="business-status">준비 중<\/span>/g)||[]).length,1,'only bidding stays as a placeholder');
assert.ok(html.includes("url:'https:\\/\\/script.google.com/macros/s/AKfycbweOQ3yJ_KLP0OhwOoFFWeoHxIbHIOBxX0IPyAWmBE8oIuGEZCLeHKXqD-4OZnRGQF61A/exec'"),'the address is written without a raw "//" (Apps Script would cut it as a comment)');
assert.ok(html.includes("field:{url:'https:\\/\\/tlfwjr.pages.dev/',ready:'load',preload:false}"));
assert.ok(!/<iframe[^>]*data-business-frame[^>]*\ssrc=/.test(html),'the frames have no address in the page source');
assert.ok(/\.business-embed\.business-preload\{position:fixed;left:-300vw;[^}]*visibility:hidden/.test(html),'preloaded screens keep their real size off-screen');
assert.ok(html.includes('.business-embed[data-business-state="loading"] .business-embed-frame{visibility:hidden}'),'the frame is invisible until the dashboard is really up');
assert.ok(html.includes('권한이 있는 구글 계정'),'the outsourcing guidance names the real cause (Google account permission)');
// 비밀번호는 코드에 없다(공개 저장소). 주소와 불러오는 방법만 적는다.
const links=source.slice(source.indexOf('const BUSINESS_LINKS='),source.indexOf('};',source.indexOf('const BUSINESS_LINKS=')));
assert.ok(!/pass|pw|password|비번|secret|key/i.test(links.replace(/AKfycb[\w-]+/g,'')),'link settings carry no password-like field');
console.log('PASS: business part tabs — outsourcing (preloaded) and field (on click) dashboards are embedded with a new-window fallback');
