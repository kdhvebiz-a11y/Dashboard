// Keep consulting mounted so draft comments and filters survive tab changes.
(function installBusinessParts(){
 const tabs=Array.from(document.querySelectorAll('[data-business-part]'));
 if(!tabs.length)return;
 // 다른 파트가 따로 만든 대시보드(웹앱 주소). 탭을 처음 누를 때 그 탭 화면 안에 불러온다. 2026-12-08 외주 연결
 const BUSINESS_LINKS={outsourcing:'https://script.google.com/macros/s/AKfycbweOQ3yJ_KLP0OhwOoFFWeoHxIbHIOBxX0IPyAWmBE8oIuGEZCLeHKXqD-4OZnRGQF61A/exec'};
 // 초: EMBED_WAIT 만큼 기다려도 안 뜨면 안내를 보이고, EMBED_WATCH 까지는 뒤늦게 뜨는지 계속 살핀다.
 const EMBED_WAIT=12,EMBED_WATCH=90;
 let current='consulting';
 const scrollPositions=new Map();
 function loadPart(part){
  const url=BUSINESS_LINKS[part],panel=document.getElementById('part-panel-'+part);
  if(!url||!panel)return;
  const frame=panel.querySelector('[data-business-frame]'),note=panel.querySelector('[data-business-note]'),fallback=panel.querySelector('[data-business-fallback]');
  panel.querySelectorAll('[data-business-link]').forEach(link=>{link.href=url;});
  if(!frame||frame.dataset.businessLoaded)return;
  frame.dataset.businessLoaded='1';frame.src=url;
  if(note)note.textContent='불러오는 중입니다…';
  // 웹앱이 뜨면 그 안에 화면 틀(frame)이 하나 생긴다. 막히거나 로그인 화면으로 넘어가면 0 으로 남는다.
  let seconds=0;
  const timer=setInterval(()=>{
   seconds++;let inner=0;
   try{inner=frame.contentWindow?frame.contentWindow.length:0;}catch(error){inner=0;}
   if(inner>0){clearInterval(timer);if(note)note.textContent='';if(fallback)fallback.hidden=true;frame.hidden=false;return;}
   if(seconds===EMBED_WAIT){if(note)note.textContent='';if(fallback)fallback.hidden=false;frame.hidden=true;}
   if(seconds>=EMBED_WATCH)clearInterval(timer);
  },1000);
 }
 function selectPart(part,focus=false){
  const selected=tabs.find(tab=>tab.dataset.businessPart===part);
  if(!selected)return;
  scrollPositions.set(current,window.scrollY);
  tabs.forEach(tab=>{
   const active=tab===selected;
   tab.setAttribute('aria-selected',String(active));
   tab.tabIndex=active?0:-1;
   document.getElementById(tab.getAttribute('aria-controls')).hidden=!active;
  });
  current=part;
  document.querySelector('.rail')?.classList.remove('open');
  window.scrollTo({top:scrollPositions.get(part)||0,behavior:'instant'});
  loadPart(part);
  if(focus)selected.focus();
 }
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
