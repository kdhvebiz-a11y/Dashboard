// 위쪽 파트 탭(컨설팅 · 필드 · 외주 · 입찰): 외주 탭은 외주영업팀 대시보드를 그 탭 안에 불러온다(2026-12-08).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../apps-script/v10/business-parts.js',import.meta.url),'utf8');
const URL_OUT='https://script.google.com/macros/s/AKfycbweOQ3yJ_KLP0OhwOoFFWeoHxIbHIOBxX0IPyAWmBE8oIuGEZCLeHKXqD-4OZnRGQF61A/exec';
function setup(){
 const timers=[];
 const make=(extra={})=>({hidden:false,dataset:{},textContent:'',listeners:{},attrs:{},tabIndex:0,addEventListener(type,fn){this.listeners[type]=fn;},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},focus(){},querySelector(){return null;},querySelectorAll(){return [];},...extra});
 const parts=['consulting','field','outsourcing','bidding'];
 const frame=make({hidden:false,src:'',contentWindow:{length:0}}),note=make(),fallback=make({hidden:true}),links=[make({href:''}),make({href:''})],back=make();
 const panels=Object.fromEntries(parts.map(p=>['part-panel-'+p,make({hidden:p!=='consulting'})]));
 Object.assign(panels['part-panel-outsourcing'],{querySelector:sel=>sel==='[data-business-frame]'?frame:sel==='[data-business-note]'?note:sel==='[data-business-fallback]'?fallback:null,querySelectorAll:sel=>sel==='[data-business-link]'?links:[]});
 const tabs=parts.map(p=>{const t=make();t.dataset.businessPart=p;t.attrs['aria-controls']='part-panel-'+p;return t;});
 const document={querySelectorAll:sel=>sel==='[data-business-part]'?tabs:sel==='[data-business-return]'?[back]:[],querySelector:()=>null,getElementById:id=>panels[id]||null};
 const context=vm.createContext({document,window:{scrollY:0,scrollTo(){}},Map,Array,String,setInterval(fn,ms){timers.push({fn,ms,on:true});return timers.length-1;},clearInterval(id){if(timers[id])timers[id].on=false;}});
 vm.runInContext(source,context);
 const tick=(n=1)=>{for(let k=0;k<n;k++)timers.forEach(t=>{if(t.on)t.fn();});};
 const click=part=>tabs[parts.indexOf(part)].listeners.click();
 return {frame,note,fallback,links,back,panels,tabs,timers,tick,click};
}
// 1) 처음에는 불러오지 않는다. 외주 탭을 누르면 그때 한 번 불러오고, 「새 창에서 열기」 주소도 같은 주소다.
{
 const t=setup();
 assert.equal(t.frame.src,'','the outsourcing dashboard is not loaded with the consulting page');
 t.click('field');assert.equal(t.frame.src,'','other tabs do not load it');assert.equal(t.panels['part-panel-field'].hidden,false);
 t.click('outsourcing');
 assert.equal(t.frame.src,URL_OUT);
 assert.deepEqual(t.links.map(l=>l.href),[URL_OUT,URL_OUT]);
 assert.equal(t.panels['part-panel-outsourcing'].hidden,false);assert.equal(t.panels['part-panel-consulting'].hidden,true);
 assert.equal(t.note.textContent,'불러오는 중입니다…');
 assert.equal(t.timers.length,1);
 // 웹앱이 뜨면(안쪽 틀이 생기면) 안내 글을 지우고 살피기를 멈춘다
 t.tick(2);assert.equal(t.fallback.hidden,true);
 t.frame.contentWindow.length=1;t.tick();
 assert.equal(t.note.textContent,'');assert.equal(t.frame.hidden,false);assert.equal(t.fallback.hidden,true);assert.equal(t.timers[0].on,false);
 // 컨설팅으로 갔다가 다시 와도 새로 불러오지 않는다(외주 화면이 그대로 남아 있음)
 t.frame.src='(loaded)';t.back.listeners.click();assert.equal(t.panels['part-panel-consulting'].hidden,false);
 t.click('outsourcing');assert.equal(t.frame.src,'(loaded)');assert.equal(t.timers.length,1);
}
// 2) 12초가 지나도 안 뜨면(막힘 · 로그인 필요) 새 창 안내를 보이고, 뒤늦게 뜨면 다시 화면을 보인다.
{
 const t=setup();t.click('outsourcing');
 t.tick(11);assert.equal(t.fallback.hidden,true,'still waiting at 11 seconds');
 t.tick();assert.equal(t.fallback.hidden,false);assert.equal(t.frame.hidden,true);assert.equal(t.note.textContent,'');
 assert.equal(t.timers[0].on,true,'keeps watching for a late load');
 t.frame.contentWindow.length=1;t.tick();
 assert.equal(t.fallback.hidden,true);assert.equal(t.frame.hidden,false);assert.equal(t.timers[0].on,false);
}
// 3) 끝내 안 뜨면 90초에 살피기를 멈춘다. 틀을 읽다 오류가 나도 멈추지 않는다.
{
 const t=setup();t.click('outsourcing');
 Object.defineProperty(t.frame,'contentWindow',{get(){throw new Error('blocked');}});
 t.tick(89);assert.equal(t.timers[0].on,true);t.tick();assert.equal(t.timers[0].on,false);assert.equal(t.fallback.hidden,false);
}
// 4) 빌드본: 외주 탭은 「준비 중」 화면이 아니고, 주소는 빗금 두 개가 없는 꼴로 들어간다. 필드 · 입찰은 그대로 준비 중.
const html=await readFile(new URL('../apps-script/v10/index.html',import.meta.url),'utf8');
const panel=html.slice(html.indexOf('id="part-panel-outsourcing"'),html.indexOf('id="part-panel-bidding"'));
assert.ok(panel.includes('data-business-frame')&&panel.includes('data-business-fallback')&&panel.includes('새 창에서 열기'));
assert.ok(!panel.includes('준비 중'),'the outsourcing tab is no longer a placeholder');
assert.equal((html.match(/<span class="business-status">준비 중<\/span>/g)||[]).length,2,'field and bidding stay as placeholders');
assert.ok(html.includes("outsourcing:'https:\\/\\/script.google.com/macros/s/AKfycbweOQ3yJ_KLP0OhwOoFFWeoHxIbHIOBxX0IPyAWmBE8oIuGEZCLeHKXqD-4OZnRGQF61A/exec'"),'the address is written without a raw "//" (Apps Script would cut it as a comment)');
assert.ok(!/<iframe[^>]*data-business-frame[^>]*\ssrc=/.test(html),'the frame has no address until the tab is pressed');
console.log('PASS: business part tabs — outsourcing dashboard is embedded on first click with a new-window fallback');
