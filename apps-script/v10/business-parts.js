// Keep consulting mounted so draft comments and filters survive tab changes.
(function installBusinessParts(){
 const tabs=Array.from(document.querySelectorAll('[data-business-part]'));
 if(!tabs.length)return;
 // 다른 파트가 따로 만든 대시보드. 그 탭 화면 안에 불러온다. 비밀번호 같은 값은 여기에 적지 않는다(이 저장소는 공개).
 // ready: 다 떴는지 아는 방법 — frames = Apps Script 웹앱(뜨면 안쪽에 화면 틀이 하나 생긴다), load = 일반 웹 페이지(불러오기 끝 신호).
 // preload: 컨설팅 화면이 뜬 뒤 미리 불러 둘지. 필드는 비밀번호 칸이 글자 입력 자리를 가져가고 0.3초면 뜨므로 누를 때 불러온다.
 // 2026-12-08 외주 · 필드 연결
 const BUSINESS_LINKS={
  outsourcing:{url:'https://script.google.com/macros/s/AKfycbweOQ3yJ_KLP0OhwOoFFWeoHxIbHIOBxX0IPyAWmBE8oIuGEZCLeHKXqD-4OZnRGQF61A/exec',ready:'frames',preload:true},
  field:{url:'https://tlfwjr.pages.dev/',ready:'load',preload:false}
 };
 // 초: EMBED_WAIT 만큼 기다려도 안 뜨면 안내를 보이고, EMBED_WATCH 까지는 뒤늦게 뜨는지 계속 살핀다.
 // EMBED_GRACE: 웹앱(frames) 주소가 응답은 했는데 이만큼 지나도 안쪽 틀이 안 생기면 못 연 것이다
 // (권한 없는 구글 계정이면 구글이 「현재 파일을 열 수 없습니다」 화면을 보낸다) → 기다리지 않고 바로 안내를 보인다.
 const EMBED_WAIT=12,EMBED_WATCH=90,EMBED_GRACE=4;
 // 미리 불러오기(밀리초): 컨설팅 화면이 뜬 뒤 PRELOAD_AFTER 만큼 있다가 시작한다. 컨설팅 화면이 PRELOAD_LATEST 까지 안 떠도 시작한다.
 const PRELOAD_AFTER=1500,PRELOAD_LATEST=20000;
 let current='consulting';
 const scrollPositions=new Map();
 const partPanel=part=>document.getElementById('part-panel-'+part);
 const partFrame=panel=>panel?panel.querySelector('[data-business-frame]'):null;
 function loadPart(part,quiet){
  const link=BUSINESS_LINKS[part],panel=partPanel(part);
  if(!link||!panel)return;
  const frame=partFrame(panel),note=panel.querySelector('[data-business-note]'),fallback=panel.querySelector('[data-business-fallback]');
  panel.querySelectorAll('[data-business-link]').forEach(anchor=>{anchor.href=link.url;});
  if(!frame)return;
  const waiting=!frame.dataset.businessReady&&(!fallback||fallback.hidden);
  if(note&&!quiet&&waiting)note.textContent='불러오는 중입니다…';
  if(frame.dataset.businessLoaded)return;
  frame.dataset.businessLoaded='1';
  // 다 뜨기 전에는 틀을 보이지 않는다(panel 의 data-business-state=loading → 「불러오는 중」 만 보임). 구글 오류 화면이 그대로 비치지 않게.
  panel.dataset.businessState='loading';
  const shown=()=>{frame.dataset.businessReady='1';panel.dataset.businessState='ready';if(note)note.textContent='';if(fallback)fallback.hidden=true;frame.hidden=false;};
  const failed=()=>{panel.dataset.businessState='failed';if(note)note.textContent='';if(fallback)fallback.hidden=false;frame.hidden=true;};
  let seconds=0,answeredAt=-1;
  const timer=setInterval(()=>{
   seconds++;
   if(link.ready==='frames'&&!frame.dataset.businessReady){
    // 막히거나 권한이 없으면 안쪽 틀 수가 0 으로 남는다.
    let inner=0;
    try{inner=frame.contentWindow?frame.contentWindow.length:0;}catch(error){inner=0;}
    if(inner>0)shown();
    else if(answeredAt>=0&&seconds-answeredAt>=EMBED_GRACE&&panel.dataset.businessState==='loading')failed();
   }
   if(frame.dataset.businessReady){clearInterval(timer);return;}
   if(seconds===EMBED_WAIT&&panel.dataset.businessState==='loading')failed();
   if(seconds>=EMBED_WATCH)clearInterval(timer);
  },1000);
  frame.addEventListener('load',()=>{if(link.ready==='load')shown();else if(answeredAt<0)answeredAt=seconds;});
  frame.src=link.url;
 }
 // 이미 불러온 다른 파트 화면은 지우지 않고 화면 밖에 실제 크기로 둔다(다시 누르면 바로 보이고, 그 안의 차트 크기도 틀어지지 않는다).
 function showPanel(part,active){
  const panel=partPanel(part);
  if(!panel)return;
  const frame=partFrame(panel);
  if(frame&&frame.dataset.businessLoaded){
   panel.hidden=false;panel.classList.toggle('business-preload',!active);
   if(active)panel.removeAttribute('aria-hidden');else panel.setAttribute('aria-hidden','true');
  }else panel.hidden=!active;
 }
 function selectPart(part,focus=false){
  const selected=tabs.find(tab=>tab.dataset.businessPart===part);
  if(!selected)return;
  scrollPositions.set(current,window.scrollY);
  loadPart(part);
  tabs.forEach(tab=>{
   const active=tab===selected;
   tab.setAttribute('aria-selected',String(active));
   tab.tabIndex=active?0:-1;
   showPanel(tab.dataset.businessPart,active);
  });
  current=part;
  document.querySelector('.rail')?.classList.remove('open');
  window.scrollTo({top:scrollPositions.get(part)||0,behavior:'instant'});
  if(focus)selected.focus();
 }
 // 누르기 전에 미리 불러 둔다 → 탭을 누르면 기다리지 않고 바로 보인다.
 function preloadParts(){
  Object.keys(BUSINESS_LINKS).forEach(part=>{
   const frame=partFrame(partPanel(part));
   if(!BUSINESS_LINKS[part].preload||part===current||!frame||frame.dataset.businessLoaded)return;
   loadPart(part,true);showPanel(part,false);
  });
 }
 let waited=0;
 const starter=setInterval(()=>{
  waited+=500;let ready=false;
  try{ready=typeof DB!=='undefined'&&!!DB;}catch(error){ready=false;}
  if(ready||waited>=PRELOAD_LATEST){clearInterval(starter);setTimeout(preloadParts,PRELOAD_AFTER);}
 },500);
 // 화면 밖에 둔 다른 파트 화면이 글자 입력 자리를 가져가면(예: 비밀번호 칸으로 자동 이동) 쓰던 자리로 바로 되돌린다.
 // 보고 있는 탭의 화면은 그대로 둔다.
 let lastFocus=null;
 const isPartFrame=node=>!!(node&&node.matches&&node.matches('[data-business-frame]'));
 document.addEventListener('focusin',event=>{if(event.target&&!isPartFrame(event.target))lastFocus=event.target;});
 function guardFocus(){
  const active=document.activeElement;
  if(!isPartFrame(active))return;
  const panel=active.closest('.business-panel');
  if(!panel||!panel.classList.contains('business-preload'))return;
  if(lastFocus&&document.contains(lastFocus)&&typeof lastFocus.focus==='function')lastFocus.focus({preventScroll:true});
  else active.blur();
 }
 window.addEventListener('blur',()=>setTimeout(guardFocus,0));
 tabs.forEach((tab,index)=>{
  tab.addEventListener('click',()=>selectPart(tab.dataset.businessPart));
  tab.addEventListener('keydown',event=>{
   let next;
   if(event.key==='ArrowRight')next=(index+1)%tabs.length;
   else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
   else if(event.key==='Home')next=0;
   else if(event.key==='End')next=tabs.length-1;
   else return;
   event.preventDefault();event.stopPropagation();selectPart(tabs[next].dataset.businessPart,true);
  });
 });
 document.querySelectorAll('[data-business-return]').forEach(button=>button.addEventListener('click',()=>selectPart('consulting',true)));
})();
