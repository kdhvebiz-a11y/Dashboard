/* 대시보드 비밀번호 화면 (서버 auth.gs 와 짝). 2026-12-08
   · 화면이 열리면 서버에 묻는다: 비밀번호가 정해져 있는지, 이 브라우저의 로그인이 아직 유효한지.
     정해져 있는데 로그인이 없으면 비밀번호 화면을 먼저 띄우고, 맞게 넣은 뒤에야 자료를 받아 온다.
   · 자료 요청은 모두 dashApi() 로 보낸다(서버 api(token, 이름, 값)). 서버가 토큰을 확인한다 — 화면을 가리는 것만으로는 막지 않는다.
   · 로그인 토큰은 이 탭(sessionStorage)에 두고, 「이 기기에서 로그인 유지」를 켜면 이 브라우저(localStorage)에도 둔다. 비밀번호 자체는 어디에도 두지 않는다.
   · 비밀번호가 아직 없으면(처음 한 번) 「비밀번호 정하기」 화면이 먼저 나온다. 정하기 전에는 서버가 자료를 주지 않는다.
   · 이 파일에는 주석을 이 모양으로만 쓴다(빗금 두 개를 쓰지 않는다). */
const DASH_AUTH_KEY='gs_dash_auth_token_v1';
const DASH_AUTH_MIN=4;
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
  if(!/AUTH_REQUIRED|AUTH_SETUP/.test(error.message))throw error;
  dashAuthLocked(/AUTH_SETUP/.test(error.message)?'setup':'login');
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
 setup:{title:'비밀번호 정하기',lead:'처음 한 번만 정합니다. 팀이 함께 쓰는 비밀번호 하나이며, 앞으로는 이 비밀번호를 넣어야 대시보드가 열립니다.',button:'이 비밀번호로 시작',busy:'저장하는 중…'},
 change:{title:'비밀번호 변경',lead:'바꾸면 다른 PC · 휴대폰의 로그인은 모두 풀리고, 새 비밀번호로 다시 들어와야 합니다.',button:'변경',busy:'바꾸는 중…'}
};
function dashAuthPanel(){return document.getElementById('part-panel-consulting')||document.body;}
function dashAuthClose(){const gate=document.getElementById('dashAuthGate');if(gate)gate.remove();dashAuth.open=null;}
/* mode: login · setup(둘 다 닫을 수 없음) · change · menu. 끝나면 true(성공) / false(닫음). note = 처음에 보여 줄 한 줄. */
function dashAuthOpen(mode,note){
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
    +`<label class="dash-auth-keep"><input type="checkbox" name="keep" checked> 이 기기에서 로그인 유지</label><p class="dash-auth-error" role="alert"></p><div class="dash-auth-actions"><button class="btn primary" type="submit">${text.button}</button>${mode==='change'?'<button class="btn" type="button" data-dash-auth-go="close">취소</button>':''}</div></form>`;
   const form=gate.querySelector('form'),error=gate.querySelector('.dash-auth-error'),submit=gate.querySelector('button[type="submit"]');
   if(note)error.textContent=note;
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
     dashAuthRemember(result&&result.token||'',keep);dashAuth.set=true;finish(true);
    },problem=>{
     /* 그 사이 상태가 바뀜: 다른 사람이 먼저 정했거나(AUTH_EXISTS) · 비밀번호가 초기화됐거나(AUTH_SETUP) · 로그인이 풀렸다(AUTH_REQUIRED). 맞는 화면으로 바꾼다. */
     const code=String(problem.message||''),next=/AUTH_EXISTS|AUTH_REQUIRED/.test(code)?'login':/AUTH_SETUP/.test(code)?'setup':'';
     if(next){
      dashAuth.set=next==='login';
      if(mode==='change'){dashAuthClose();resolve(false);dashAuthLocked(next);return;}
      dashAuthRemember('',false);
      dashAuthOpen(next,/AUTH_EXISTS/.test(code)?'방금 다른 분이 비밀번호를 정했습니다. 그 비밀번호를 입력해 주세요.':'').then(resolve);return;
     }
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
function dashAuthLocked(mode){
 dashAuthRemember('',false);
 if(mode==='setup')dashAuth.set=false;
 if(dashAuth.open==='login'||dashAuth.open==='setup')return;
 try{const box=document.getElementById('view');if(box)box.innerHTML='';}catch(error){}
 dashAuthOpen(mode==='setup'?'setup':'login').then(ok=>{if(ok)dashAuthReload();});
}
function dashAuthLogout(){
 dashAuthRemember('',false);
 try{const box=document.getElementById('view');if(box)box.innerHTML='';}catch(error){}
 dashAuthOpen('login').then(ok=>{if(ok)dashAuthReload();});
}
/* 왼쪽 아래 「비밀번호」 버튼: 변경 · 로그아웃. */
function dashAuthInstall(){
 if(dashAuth.installed)return;
 const foot=document.querySelector('.railfoot');
 if(!foot)return;
 dashAuth.installed=true;
 const button=document.createElement('button');button.type='button';button.className='btn sm';button.id='dashAuthBtn';button.textContent='비밀번호';
 button.addEventListener('click',()=>{if(!dashAuth.open)dashAuthOpen('menu');});
 foot.appendChild(button);
}
/* 자료를 받기 전에 한 번: 필요하면 비밀번호 화면에서 기다린다. */
async function dashAuthEnsure(){
 if(!RUN_MODE)return;
 dashAuth.token=dashAuthStored();
 if(dashAuth.token)dashAuthEarly();
 let status=null;
 try{status=await dashRun('dashAuthStatus',[dashAuth.token]);}catch(error){status=null;}
 dashAuthInstall();
 if(!status)return;
 dashAuth.set=!!status.set;
 if(!status.ok){dashAuth.early=null;dashAuthRemember('',false);await dashAuthOpen(status.set?'login':'setup');}
}
