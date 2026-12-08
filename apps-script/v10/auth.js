/* 대시보드 비밀번호 화면 (서버 auth.gs 와 짝). 2026-12-08
   · 화면이 열리면 서버에 묻는다: 비밀번호가 정해져 있는지, 이 브라우저의 로그인이 아직 유효한지.
     정해져 있는데 로그인이 없으면 비밀번호 화면을 먼저 띄우고, 맞게 넣은 뒤에야 자료를 받아 온다.
   · 자료 요청은 모두 dashApi() 로 보낸다(서버 api(token, 이름, 값)). 서버가 토큰을 확인한다 — 화면을 가리는 것만으로는 막지 않는다.
   · 로그인 토큰은 이 탭(sessionStorage)에 두고, 「이 기기에서 로그인 유지」를 켜면 이 브라우저(localStorage)에도 둔다. 비밀번호 자체는 어디에도 두지 않는다.
   · 비밀번호가 아직 없으면 지금까지처럼 열리고, 맨 위에 「비밀번호 정하기」 안내가 나온다.
   · 이 파일에는 주석을 이 모양으로만 쓴다(빗금 두 개를 쓰지 않는다). */
const DASH_AUTH_KEY='gs_dash_auth_token_v1';
const DASH_AUTH_MIN=6;
const dashAuth={token:'',set:false,installed:false,contracts:false,open:null,early:null};
function dashAuthStored(){try{return sessionStorage.getItem(DASH_AUTH_KEY)||localStorage.getItem(DASH_AUTH_KEY)||'';}catch(error){return '';}}
function dashAuthRemember(token,keep){
 dashAuth.token=token||'';
 try{
  if(token)sessionStorage.setItem(DASH_AUTH_KEY,token);else sessionStorage.removeItem(DASH_AUTH_KEY);
  if(token&&keep)localStorage.setItem(DASH_AUTH_KEY,token);else localStorage.removeItem(DASH_AUTH_KEY);
 }catch(error){}
}
const dashAuthToken=()=>dashAuth.token;
const dashAuthMessage=error=>String(error&&error.message||error||'').replace(/^(Error|Exception|ScriptError):\s*/,'');

/* 서버 함수 부르기. dashRun = 비밀번호 확인용(자료 없음), dashApi = 자료(토큰 확인 뒤). */
function dashRun(name,args){
 return new Promise((resolve,reject)=>{
  try{google.script.run.withSuccessHandler(resolve).withFailureHandler(error=>reject(Error(dashAuthMessage(error))))[name](...(args||[]));}
  catch(error){reject(error);}
 });
}
function dashApi(name,args){
 return dashRun('api',[dashAuth.token,name,args||[]]).catch(error=>{
  if(!/AUTH_REQUIRED/.test(error.message))throw error;
  dashAuthLocked();
  throw Error('비밀번호를 입력해 주세요.');
 });
}
/* 열 때 한 번: 비밀번호 확인과 같이 자료 요청도 미리 보낸다(기다리는 시간을 줄인다).
   서버가 토큰을 확인하므로 로그인이 없으면 자료는 오지 않는다. 그때는 비밀번호 화면 뒤에 새로 요청한다. */
function dashAuthEarly(){
 const token=dashAuth.token,ask=(name,args)=>dashRun('api',[token,name,args]).then(value=>({value}),()=>null);
 dashAuth.early={token,getDashboardData:ask('getDashboardData',[false]),getContractData:ask('getContractData',[])};
}
/* 미리 보낸 요청의 답을 한 번만 쓴다. 로그인이 바뀌었거나 답이 없으면 새로 요청한다. */
function dashApiFirst(name,args){
 const early=dashAuth.early,hit=early&&early.token===dashAuth.token?early[name]:null;
 if(early)early[name]=null;
 if(!hit)return dashApi(name,args);
 return hit.then(result=>result?result.value:dashApi(name,args));
}
/* 계약 자료는 화면 코드에 없다. 비밀번호 확인 뒤 한 번 받아 온다(배포 때만 바뀌므로 다시 받지 않는다). */
function dashLoadContracts(){
 if(dashAuth.contracts||!RUN_MODE)return Promise.resolve();
 return dashApiFirst('getContractData',[]).then(text=>{
  const data=JSON.parse(text);
  if(data&&Array.isArray(data.records)&&Array.isArray(data.sources)){CONTRACT_DATA=data;dashAuth.contracts=true;}
 }).catch(error=>{});
}
runGet=function(fresh){
 return (fresh?dashApi('getDashboardData',[true]):dashApiFirst('getDashboardData',[false])).then(text=>{try{return JSON.parse(text);}catch(error){throw new Error('응답을 해석하지 못했습니다');}});
};

/* ───── 화면 ───── */
const DASH_AUTH_TEXT={
 login:{title:'컨설팅 성과 대시보드',lead:'비밀번호를 입력하세요',button:'접속',busy:'확인하는 중…'},
 setup:{title:'비밀번호 정하기',lead:'지금 정하면 이 비밀번호를 아는 사람만 대시보드를 볼 수 있습니다. 팀이 함께 쓰는 비밀번호 하나입니다.',button:'이 비밀번호로 잠그기',busy:'저장하는 중…'},
 change:{title:'비밀번호 변경',lead:'바꾸면 다른 PC · 휴대폰의 로그인은 모두 풀리고, 새 비밀번호로 다시 들어와야 합니다.',button:'변경',busy:'바꾸는 중…'}
};
function dashAuthPanel(){return document.getElementById('part-panel-consulting')||document.body;}
function dashAuthClose(){const gate=document.getElementById('dashAuthGate');if(gate)gate.remove();dashAuth.open=null;}
/* mode: login(닫을 수 없음) · setup · change · menu. 끝나면 true(성공) / false(닫음). */
function dashAuthOpen(mode){
 dashAuthClose();
 return new Promise(resolve=>{
  const gate=document.createElement('div');gate.id='dashAuthGate';gate.className='dash-auth-gate v10-no-print dash-auth-'+mode;
  const finish=value=>{dashAuthClose();resolve(value);};
  if(mode==='menu'){
   gate.innerHTML=`<div class="dash-auth-card" role="dialog" aria-modal="true" aria-label="비밀번호"><h1>비밀번호</h1><p>이 대시보드는 비밀번호로 잠겨 있습니다.</p><div class="dash-auth-actions"><button type="button" class="btn primary" data-dash-auth-go="change">비밀번호 변경</button><button type="button" class="btn" data-dash-auth-go="logout">이 기기에서 로그아웃</button><button type="button" class="btn" data-dash-auth-go="close">닫기</button></div></div>`;
   gate.addEventListener('click',event=>{
    const go=event.target.closest('[data-dash-auth-go]');if(!go)return;
    if(go.dataset.dashAuthGo==='change'){dashAuthOpen('change').then(resolve);return;}
    if(go.dataset.dashAuthGo==='logout'){dashAuthLogout();resolve(false);return;}
    finish(false);
   });
  }else{
   const text=DASH_AUTH_TEXT[mode],field=(name,label,auto)=>`<label>${label}<input type="password" name="${name}" autocomplete="${auto}" maxlength="100" required></label>`;
   gate.innerHTML=`<form class="dash-auth-card" role="dialog" aria-modal="true" aria-label="${text.title}" novalidate><span class="dash-auth-mark" aria-hidden="true">G</span><h1>${text.title}</h1><p>${text.lead}</p>`
    +(mode==='login'?field('password','비밀번호','current-password'):'')
    +(mode==='change'?field('current','지금 비밀번호','current-password'):'')
    +(mode!=='login'?field('password','새 비밀번호 ('+DASH_AUTH_MIN+'자 이상)','new-password')+field('again','새 비밀번호 한 번 더','new-password'):'')
    +`<label class="dash-auth-keep"><input type="checkbox" name="keep" checked> 이 기기에서 로그인 유지</label><p class="dash-auth-error" role="alert"></p><div class="dash-auth-actions"><button class="btn primary" type="submit">${text.button}</button>${mode==='login'?'':'<button class="btn" type="button" data-dash-auth-go="close">취소</button>'}</div></form>`;
   const form=gate.querySelector('form'),error=gate.querySelector('.dash-auth-error'),submit=gate.querySelector('button[type="submit"]');
   gate.addEventListener('click',event=>{if(event.target.closest('[data-dash-auth-go="close"]'))finish(false);});
   form.addEventListener('submit',event=>{
    event.preventDefault();
    if(submit.disabled)return;
    const value=name=>form.elements[name]?form.elements[name].value:'',keep=!!form.elements.keep.checked,password=value('password');
    const fail=message=>{error.textContent=message;submit.disabled=false;submit.textContent=text.button;};
    if(mode!=='login'){
     if(password.length<DASH_AUTH_MIN){fail('비밀번호는 '+DASH_AUTH_MIN+'자 이상으로 정해 주세요.');return;}
     if(password!==value('again')){fail('새 비밀번호 두 칸이 서로 다릅니다.');return;}
    }else if(!password){fail('비밀번호를 입력해 주세요.');return;}
    error.textContent='';submit.disabled=true;submit.textContent=text.busy;
    const call=mode==='login'?dashRun('dashAuthLogin',[password,keep]):mode==='setup'?dashRun('dashAuthSetup',[password,keep]):dashRun('dashAuthChange',[dashAuth.token,value('current'),password,keep]);
    call.then(result=>{
     dashAuthRemember(result&&result.token||'',keep);dashAuth.set=true;dashAuthNotice(false);finish(true);
    },problem=>{
     if(/AUTH_REQUIRED/.test(problem.message)){dashAuthClose();resolve(false);dashAuthLocked();return;}
     fail(problem.message||'확인하지 못했습니다. 다시 해 주세요.');
     const first=form.elements[mode==='change'?'current':'password'];if(first&&mode!=='setup'){first.value='';first.focus();}
    });
   });
  }
  dashAuthPanel().appendChild(gate);dashAuth.open=mode;
  const first=gate.querySelector('input[type="password"]');if(first)first.focus();
 });
}
/* 로그인이 풀렸다(기간이 지났거나 비밀번호가 바뀜): 비밀번호 화면을 띄우고, 다시 들어오면 자료를 새로 받는다. */
function dashAuthReload(){
 try{skeleton('구글 시트에서 원본 자료를 읽는 중입니다');}catch(error){}
 return loadViaRun(false).catch(error=>{try{setStatus('err','자료 연결 확인 필요');view.innerHTML=v10Empty(error.message);}catch(ignore){}});
}
function dashAuthLocked(){
 dashAuthRemember('',false);
 if(dashAuth.open==='login')return;
 try{const box=document.getElementById('view');if(box)box.innerHTML='';}catch(error){}
 dashAuthOpen('login').then(ok=>{if(ok)dashAuthReload();});
}
function dashAuthLogout(){
 dashAuthRemember('',false);
 try{const box=document.getElementById('view');if(box)box.innerHTML='';}catch(error){}
 dashAuthOpen('login').then(ok=>{if(ok)dashAuthReload();});
}
/* 비밀번호가 아직 없을 때 맨 위 안내. */
function dashAuthNotice(show){
 const old=document.getElementById('dashAuthNotice');
 if(!show){if(old)old.remove();return;}
 if(old)return;
 const main=document.querySelector('#part-panel-consulting .main')||dashAuthPanel(),bar=document.createElement('div');
 bar.id='dashAuthNotice';bar.className='dash-auth-notice v10-no-print';
 bar.innerHTML='<span><b>아직 비밀번호가 없습니다.</b> 지금은 링크를 아는 사람은 누구나 볼 수 있습니다.</span><button type="button" class="btn primary" data-dash-auth-go="setup">비밀번호 정하기</button>';
 bar.addEventListener('click',event=>{if(event.target.closest('[data-dash-auth-go="setup"]'))dashAuthOpen('setup');});
 main.prepend(bar);
}
/* 왼쪽 아래 「비밀번호」 버튼: 없으면 정하기, 있으면 변경 · 로그아웃. */
function dashAuthInstall(){
 if(dashAuth.installed)return;
 const foot=document.querySelector('.railfoot');
 if(!foot)return;
 dashAuth.installed=true;
 const button=document.createElement('button');button.type='button';button.className='btn sm';button.id='dashAuthBtn';button.textContent='비밀번호';
 button.addEventListener('click',()=>{dashAuthOpen(dashAuth.set?'menu':'setup');});
 foot.appendChild(button);
}
/* 자료를 받기 전에 한 번: 필요하면 비밀번호 화면에서 기다린다. */
async function dashAuthEnsure(){
 if(!RUN_MODE)return;
 dashAuth.token=dashAuthStored();
 dashAuthEarly();
 let status=null;
 try{status=await dashRun('dashAuthStatus',[dashAuth.token]);}catch(error){status=null;}
 dashAuthInstall();
 if(!status)return;
 dashAuth.set=!!status.set;
 if(status.set&&!status.ok){dashAuth.early=null;dashAuthRemember('',false);await dashAuthOpen('login');}
 else if(!status.set)dashAuthNotice(true);
}
