// Assemble self-contained Apps Script files from the supplied source and v10 extension.
import { readFile,writeFile } from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const base=new URL('../apps-script/v10/',import.meta.url);
const read=name=>readFile(new URL(name,base),'utf8');
let html=await read('template.html');
const css=(await read('dashboard.css'))+'\n'+(await read('easy-ui.css'))+'\n'+await read('followup.css')+'\n'+await read('readability.css')+'\n'+await read('sales-meeting.css')+'\n'+await read('sales-minutes.css')+'\n'+await read('business-parts.css')+'\n'+await read('weekly.css')+'\n'+await read('auth.css')+'\n'+await read('print-deck.css');
// 계약 자료 입력 순서: ① 열쇠(CONTRACT_DATA_KEY)+암호문 contracts-data.enc(저장소) → ② 옛 비밀값 CONTRACT_DATA_GZIP_BASE64 → ③ contracts-data.json(로컬).
// 2026-10-29: GitHub에 저장한 24KB 비밀값이 "incorrect data check"로 풀리지 않아 ①로 바꿨다(scripts/contract-crypto.mjs).
const contractInput=await (async()=>{
 const {loadKey,decryptContracts}=await import('./contract-crypto.mjs');
 const key=loadKey();
 if(key){const text=await decryptContracts(await read('contracts-data.enc'),key);console.log('contract data: decrypted contracts-data.enc ('+text.length.toLocaleString()+' chars)');return text;}
 const b64=process.env.CONTRACT_DATA_GZIP_BASE64;
 if(!b64)return read('contracts-data.json');
 const {createHash}=await import('node:crypto');const {inflateRawSync}=await import('node:zlib');
 const clean=b64.replace(/\s+/g,'');
 console.log('contract secret: chars '+b64.length+' (no-space '+clean.length+') sha256 '+createHash('sha256').update(clean).digest('hex').slice(0,16)+' head '+clean.slice(0,8)+' tail '+clean.slice(-8));
 const bytes=Buffer.from(clean,'base64');
 try{return gunzipSync(bytes).toString('utf8');}
 catch(e){console.log('gunzip failed ('+e.message+'); bytes '+bytes.length+' — trying raw deflate without the trailer check');
  if(bytes[0]!==0x1f||bytes[1]!==0x8b)throw e;
  return inflateRawSync(bytes.subarray(10)).toString('utf8');}
})();
const parsedContracts=JSON.parse(contractInput);
if(!Array.isArray(parsedContracts.sources))throw Error('Contract build data is missing or invalid');
// 2026-12-08 비밀번호: 계약 자료는 화면 코드(누구나 받아 볼 수 있음)에 넣지 않는다. 서버 파일에만 넣고(DASH_CONTRACT_JSON_),
// 화면은 비밀번호 확인 뒤 api('getContractData') 로 받아 온다. 화면에는 빈 틀만 들어간다.
const contractJson=JSON.stringify(parsedContracts);
const contracts=(await read('contracts.js')).replace('__CONTRACT_DATA__','{"schema":1,"importedAt":"","sources":[],"records":[],"issues":[]}');
// 영업회의록 한글 양식(.hwp, base64 텍스트로 보관 — 회사 DRM이 .hwp를 암호화할 수 있어 원본 파일은 저장소에 두지 않는다)
const minutesTemplate=(await read('sales-minutes-template.hwp.b64')).replace(/\s+/g,'');
if(!minutesTemplate.startsWith('0M8R4KGxGuE'))throw new Error('sales-minutes-template.hwp.b64 is not an OLE/HWP file');
// Apps Script는 배포 HTML의 "//"를 주석으로 보고 줄 끝까지 지운다(CFB 헤더의 0xFF… 가 base64 "////"로 나옴 → 양식 문자열이 잘려 화면 전체가 멈춘 사고 10-27).
// 그래서 base64url('-','_')로 바꿔 심고, 브라우저(hwpB64)에서 되돌린다.
const minutesTemplateUrl=minutesTemplate.replace(/\+/g,'-').replace(/\//g,'_');
if(/[+/]/.test(minutesTemplateUrl))throw new Error('template base64url still contains + or /');
const salesMeeting=(await read('sales-meeting.js')).replace('__SALES_MINUTES_HWP_B64__',minutesTemplateUrl);
const extension=(await read('dashboard.js')).replace('v10Boot();','')+'\n'+await read('auth.js')+'\n'+await read('source-audit.js')+'\n'+await read('easy-ui.js')+'\n'+await read('annual-deck.js')+'\n'+await read('biz-type.js')+'\n'+await read('corp-funnel.js')+'\n'+(await read('hwpx-export.js')).replace('__HWPX_SKELETON__',(skel=>()=>skel)(JSON.stringify(JSON.parse(await read('hwpx-skeleton.json'))).replace(/<\//g,'<\\/').replace(/<\?/g,'\\u003c?')))+'\n'+await read('hwp-fill.js')+'\n'+salesMeeting+'\n'+contracts+'\n'+await read('followup.js')+'\n'+await read('weekly.js')+'\n'+await read('contract-tabs.js')+'\nv10Boot();';
// Apps Script strips JS comments before serving, and its scanner can lose track of quotes around nested template literals,
// so a "//" inside a string may be cut off as if it were a comment (this broke contractMap's Kakao link and the whole page).
// Writing every "https://" as "https:\/\/" in the v10 scripts keeps the same value but never looks like a comment.
const guardSlashes=s=>s.replace(/(https?:)\/\//g,'$1\\/\\/');
if(!html.includes('(function boot(){'))throw new Error('Template boot marker missing');
html=html.replace('</head>',`<style>\n${css}\n</style>\n</head>`);
html=html.replace('처음 열 때는 몇 초 걸립니다. 이후에는 훨씬 빠릅니다.','통계·말·문의 원장을 모두 읽습니다. 처음 열 때는 1~3분 걸릴 수 있고, 평소에는 미리 읽어 둔 자료로 바로 열립니다. 새로고침을 누르면 지금 바로 다시 읽습니다.');
html=html.slice(0,html.indexOf('(function boot(){'))+'\n'+guardSlashes(extension)+'\n</script>\n<script>\n'+guardSlashes(await read('business-parts.js'))+'\n</script>\n</body>\n</html>\n';
html=html.replace('const isContract = r => r.ct.indexOf(\'계약\') >= 0;',"const isContract = r => /계약/.test(r.ct) && !/미계약|계약\\s*(취소|예정|검토)|계약\\s*전/.test(r.ct);");
// Line charts: series names live in the legend, so the right margin shrinks when end labels are off, and the first `valueSeries` lines can carry value labels even with three series.
// Optional end-of-line labels for chosen series only (cfg.endLabels = series indices; s.endLabel overrides the text), e.g. the top-ranked regions.
html=html.replace('const showDL = cfg.series.length<=4 && cfg.labels.length>0 && !cfg.noLabels;','const showDL = (cfg.series.length<=4 || Array.isArray(cfg.endLabels)) && cfg.labels.length>0 && !cfg.noLabels;');
html=html.replace('const pts=cfg.series.map((s,si)=>({s,si,y:Y(s.values[n-1])}))','const pts=cfg.series.map((s,si)=>({s,si,y:Y(s.values[n-1])})).filter(p=>!Array.isArray(cfg.endLabels)||cfg.endLabels.includes(p.si))');
html=html.replace('text-anchor="start" style="fill:${p.s.color};font-weight:600">${esc(p.s.name)}</text>`;','text-anchor="start" style="fill:${p.s.color};font-weight:700">${esc(p.s.endLabel||p.s.name)}</text>`;');
html=html.replace('const P={l:100,r:Math.max(dlPad,150),t:32,b:42};','const P={l:100,r:showDL?Math.max(dlPad,150):48,t:32,b:42};');
// Hover: tag x-axis labels (data-xk) and line points (data-pk) with their index so the hovered month can be highlighted (v10 wireCharts).
const swap=(from,to)=>{if(!html.includes(from))throw new Error('Template chart marker missing: '+from.slice(0,60));html=html.replace(from,to);};
// Bar charts: cfg.topLabels = [{text,color}] per category → big label above each group (e.g. quarterly achievement rate).
swap("const P={l:110,r:24,t: cfg.ghost?36 : vRot?Math.min(90,_lw+16) : 34, b:42};","const P={l:110,r:24,t: cfg.ghost?36 : vRot?Math.min(90,_lw+16) : 34, b:42};\nif(cfg.topLabels)P.t+=30;");
swap("hit+=`<rect x=\"${(P.l+iw*k).toFixed(1)}\" y=\"${P.t}\" width=\"${iw.toFixed(1)}\"","if(cfg.topLabels&&cfg.topLabels[k])dl+=`<text class=\"val top\" x=\"${cx.toFixed(1)}\" y=\"${(P.t-12).toFixed(1)}\" text-anchor=\"middle\" style=\"fill:${cfg.topLabels[k].color||'var(--ink)'}\">${esc(cfg.topLabels[k].text)}</text>`;\nhit+=`<rect x=\"${(P.l+iw*k).toFixed(1)}\" y=\"${P.t}\" width=\"${iw.toFixed(1)}\"");
swap('xl+=`<text x="${X(k).toFixed(1)}" y="${H-P.b+24}" text-anchor="middle" ${k===selectedIndex','xl+=`<text data-xk="${k}" x="${X(k).toFixed(1)}" y="${H-P.b+24}" text-anchor="middle" ${k===selectedIndex');
swap('xl+=`<text x="${cx.toFixed(1)}" y="${H-P.b+26}" text-anchor="middle">','xl+=`<text data-xk="${k}" x="${cx.toFixed(1)}" y="${H-P.b+26}" text-anchor="middle">');
swap('paths+=`<circle cx="${X(k).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="4"','paths+=`<circle data-pk="${k}" cx="${X(k).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="4"');
// Bar charts: cfg.barLabels = true → grouped bars get their series name ('목표'/'실적') right under each bar, and the category label moves one line down.
swap("if(cfg.topLabels)P.t+=30;","if(cfg.topLabels)P.t+=30;\nif(cfg.barLabels&&!cfg.stacked)P.b+=16;");
swap('xl+=`<text data-xk="${k}" x="${cx.toFixed(1)}" y="${H-P.b+26}" text-anchor="middle">','xl+=`<text data-xk="${k}" x="${cx.toFixed(1)}" y="${H-P.b+(cfg.barLabels&&!cfg.stacked?40:26)}" text-anchor="middle">');
swap("if(h>0) bars+=`<path d=\"${roundTopPath(x, Y(v), bw, h, 4)}\" fill=\"${col}\"/>`;","if(h>0) bars+=`<path d=\"${roundTopPath(x, Y(v), bw, h, 4)}\" fill=\"${col}\"/>`;\nif(cfg.barLabels)xl+=`<text class=\"bl\" x=\"${(x+bw/2).toFixed(1)}\" y=\"${H-P.b+18}\" text-anchor=\"middle\" style=\"fill:${col}\">${esc(s.name)}</text>`;");
{
 // Value labels on up to three lines. At every x the highest point is labelled above, the lowest below and a middle one to the right, so crossing lines do not stack their labels.
 // With four or more labelled lines (cfg.valueSeries>3) each label also carries its point (data-vk/px/py) so v10SpreadValueLabels (dashboard.js) can move overlapping numbers apart once the font size is known.
 const from=html.indexOf('if(!cfg.noVals && cfg.series.length<=2 && n<=13){'),to=html.indexOf('let hit=\'\';',from);
 if(from<0||to<0)throw Error('chartLine value-label block not found');
 html=html.slice(0,from)+`const labelCount = cfg.noVals ? 0 : n<=13 ? (cfg.valueSeries || (cfg.series.length<=3 ? cfg.series.length : 0)) : 0;
if(labelCount>0){
const multi=cfg.series.length>1;
for(let k=0;k<n;k++){
const pts=cfg.series.slice(0,labelCount).map((sv,si)=>({sv,si,v:sv.values[k]})).filter(p=>p.v>0).sort((a,b)=>b.v-a.v);
pts.forEach((p,rank)=>{
const y=Y(p.v);let ly,lx=X(k),anchor='middle';
if(!multi||pts.length===1||rank===0)ly=y-10;
else if(rank===pts.length-1){ly=y+17;if(ly>H-P.b-5)ly=y-10;}
else {ly=y+4;lx=X(k)+8;anchor='start';}
dl+=\`<text class="val\${multi?' vs':''}"\${labelCount>3?\` data-vk="\${k}" data-px="\${X(k).toFixed(1)}" data-py="\${y.toFixed(1)}" data-vb="\${H-P.b}" data-ve="\${k===n-1&&showDL?1:0}"\`:''} x="\${lx.toFixed(1)}" y="\${ly.toFixed(1)}" text-anchor="\${anchor}"\${multi?\` style="fill:\${p.sv.color}"\`:''}>\${esc((cfg.fmt||d1)(p.v))}\${esc(cfg.unit||'')}</text>\`;
});
}
}
`+html.slice(to);
}
html=html.replace("no.match(/^(?:sp)?(\\d{1,2})-/i)","no.match(/^(?:(?:sp|ugs)[- ]?)?(\\d{1,2})-/i)");
html=html.replace("const s=String(v).replace(/[^0-9.\\-]/g,'');\nconst n=parseFloat(s);", "const hit=String(v).match(/-?\\d[\\d,]*(?:\\.\\d+)?/);\nconst n=hit?parseFloat(hit[0].replace(/,/g,'')):NaN;");
let server=await read('template.gs');
server=server.replace("'gsdash_v9'","'gsdash_v10'").replace('var CHUNK     = 90000','var CHUNK     = 24000');
// A cold read of the source sheets takes minutes; keep the payload cached for 2 hours. The 30-minute
// 캐시채우기 trigger and the post-deploy warm-up refresh it, so visitors almost never wait for a cold read.
// 새로고침 and the client's timed refresh still force a fresh read (fresh=true).
server=server.replace('var CACHE_SEC = 21600','var CACHE_SEC = 7200');
server=server.replace('[  5,   0,   3,  14]','[  1,   0,   1,  14]');
server=server.replace('var out = { at: new Date().toISOString() };','var out = { at: new Date().toISOString(), version: 10 };');
server=server.replace('    return out;\n  } catch (err)',"    var v10Book = SpreadsheetApp.openById(SHEET_ID);\n    out.yearData = collectYearDataV10(v10Book);\n    out.meeting26Rows = collectMeetingRowsV10(v10Book);\n    out.funnel = collectFunnelV10(v10Book);\n    return out;\n  } catch (err)");
// Large year ledgers make HtmlService template evaluation very slow when embedded.
// Render the shell immediately, then use the existing google.script.run loader.
server=server.replace('var warm = fresh ? null : readCache();','var warm = null;');
server=server.replace("t.DATA = warm ? warm : 'null';","t.DATA = 'null';");
server=server.replace('  writeCache(json);','  if (!JSON.parse(json).error) writeCache(json);');
server+='\n'+await read('year-data.gs');
// 30분 캐시채우기 트리거가 상담 후속관리 목록 캐시도 함께 채운다(메뉴를 누르면 바로 열리게).
if(!server.includes('  var json = getPayloadJson(true);\n'))throw new Error('캐시채우기 marker missing');
server=server.replace('  var json = getPayloadJson(true);\n',"  var json = getPayloadJson(true);\n  try { fuWarmCache(); } catch (e) { Logger.log('상담 후속관리 캐시 실패: ' + e.message); }\n");
server+='\n'+await read('followup.gs');
server+='\n'+await read('followup-source.gs');
server+='\n'+await read('presentation-comments.gs');
server+='\n'+await read('sales-special.gs');
server+='\n'+await read('weekly-data.gs');
server+='\n'+await read('auth.gs');
// 주소로 자료를 받는 길(?data=1 · ?callback= · ?weekly=1)도 비밀번호가 있으면 로그인 토큰(&token=)이 있어야 한다.
const authJson="ContentService.createTextOutput(JSON.stringify({error:'비밀번호가 필요합니다.'})).setMimeType(ContentService.MimeType.JSON)";
if(!server.includes('  if (p.data || p.callback) {\n'))throw new Error('doGet data marker missing');
server=server.replace('  if (p.data || p.callback) {\n',`  if (p.data || p.callback) {\n    try { dashAuthRequire_(p.token); } catch (authErr) { return ${authJson}; }\n`);
server=server.replace('  var fresh = !!p.fresh;',`  if (p.weekly === '1') { try { dashAuthRequire_(p.token); } catch (authErr) { return ${authJson}; } return ContentService.createTextOutput(JSON.stringify(collectWeeklyMeetingDataV10())).setMimeType(ContentService.MimeType.JSON); }\n  var fresh = !!p.fresh;`);
// The access secret is local-only; only its SHA-256 hash enters server code.
const adminHash=process.env.FOLLOWUP_ADMIN_HASH||JSON.parse(await readFile(new URL('../.codex-work/followup-access.json',import.meta.url),'utf8')).hash;
if(!/^[a-f0-9]{64}$/i.test(adminHash))throw Error('Valid administrator hash is required; authentication cannot be reset during deployment');
server=server.replace('__FOLLOWUP_ADMIN_HASH__',adminHash);
const release=process.env.GITHUB_SHA||'local';
if(release!=='local'&&!/^[a-f0-9]{40}$/i.test(release))throw Error('Invalid release identifier');
html=html.replace('</head>',`<meta name="dashboard-release" content="${release}">\n</head>`);
server=server.replace('  var fresh = !!p.fresh;',`  if (p.health === '1') return ContentService.createTextOutput(JSON.stringify({ok:true,release:'${release}'})).setMimeType(ContentService.MimeType.JSON);\n  var fresh = !!p.fresh;`);
// 배포 직후 1회: 자료 캐시를 채운다. 자료는 돌려주지 않고 크기만 알려 준다(배포 커밋을 알아야 호출 가능). 예전에는 ?data=1&fresh=1 로 채웠다.
server=server.replace('  var fresh = !!p.fresh;',`  if (p.warm === '1' && p.release === '${release}') { var warmJson = getPayloadJson(true); return ContentService.createTextOutput(JSON.stringify({ok:true,bytes:warmJson.length,error:/^\\{"error"/.test(warmJson)})).setMimeType(ContentService.MimeType.JSON); }\n  var fresh = !!p.fresh;`);
// 배포 직후 1회: 이 배포 버전으로 상담 후속관리 캐시 트리거를 다시 만들고 캐시를 채운다(배포 커밋을 알아야 호출 가능).
server=server.replace('  var fresh = !!p.fresh;',`  if (p.followup === 'warm' && p.release === '${release}') return ContentService.createTextOutput(JSON.stringify(fuInstallWarmTrigger())).setMimeType(ContentService.MimeType.JSON);\n  var fresh = !!p.fresh;`);
// Apps Script HtmlService 는 "<?" 를 서버 스크립틀릿으로 실행한다. 허용된 "<?!= DATA ?>" 한 개 말고 "<?" 가 섞이면
// (예: 문자열 안의 "<?xml") 페이지 전체가 SyntaxError 로 열리지 않으므로 빌드에서 막는다.
{const tags=html.match(/<\?[^>]{0,30}/g)||[];if(tags.length!==1||!tags[0].startsWith('<?!= DATA ?'))throw new Error('index.html 에 허용되지 않은 "<?" 가 있습니다: '+tags.filter(x=>!x.startsWith('<?!= DATA ?')).slice(0,3).join(' | '));}
// ── 비밀번호(auth.gs) ──
const authReset=(await read('auth-reset.txt')).trim();
if(!/^[A-Za-z0-9._-]{1,40}$/.test(authReset))throw new Error('auth-reset.txt 는 짧은 숫자 · 영문 한 줄이어야 합니다');
if(!server.includes("'__DASH_AUTH_RESET__'")||!server.includes("'__DASH_CONTRACT_JSON__'"))throw new Error('auth.gs markers missing');
server=server.replace("'__DASH_AUTH_RESET__'",JSON.stringify(authReset)).replace("'__DASH_CONTRACT_JSON__'",()=>JSON.stringify(contractJson));
// 자료를 주거나 바꾸는 함수는 이름 끝에 _ 를 붙여 화면(google.script.run)에서 직접 부를 수 없게 한다. 화면은 api(token,…) 로만 부른다.
const PRIVATE_FUNCTIONS=['getDashboardData','getPayloadJson','collectData','readCache','writeCache','readViaApi','readViaSheet','paint','flatten','colA1','collectYearDataV10','collectMeetingRowsV10','collectFunnelV10','funnelYearV10','collectWeeklyMeetingDataV10','collectDailyInquiryV10','getPresentationComment','listPresentationCommentMonths','savePresentationComment','restorePresentationComment','getSalesMeetingSpecial','saveSalesMeetingSpecial'];
for(const name of PRIVATE_FUNCTIONS){
 if(!new RegExp('(^|\\n)function '+name+'\\(').test(server))throw new Error('private function not found: '+name);
 // 낱말 전체가 그 이름일 때만(앞에 점 · 글자 없음, 뒤에 글자 없음). 객체의 칸 이름(name:)이나 글자열 안에는 쓰이지 않는지 아래에서 확인한다.
 const word=new RegExp('(?<![\\w$.\'"])'+name+'(?![\\w$\'"]|\\s*:)','g');
 server=server.replace(word,name+'_');
 // 남아도 되는 것은 api 표의 칸 이름(이름:)뿐이다. 그 밖에 남았으면(글자열 · obj.이름 등) 빌드를 멈춘다.
 const left=[...server.matchAll(new RegExp('(?<![\\w$])'+name+'(?![\\w$])(?!\\s*:)','g'))].map(m=>server.slice(Math.max(0,m.index-30),m.index+name.length+12).replace(/\s+/g,' '));
 if(left.length)throw new Error('private function name still used in another form: '+name+' → '+left.slice(0,3).join(' | '));
}
// 화면에서 직접 부를 수 있는 함수는 이 목록뿐이어야 한다(새 함수를 만들면 여기에 넣을지, 끝에 _ 를 붙일지 정한다).
const PUBLIC_FUNCTIONS=['doGet','api','dashAuthStatus','dashAuthSetup','dashAuthLogin','dashAuthChange','캐시채우기','설치','속도점검','캐시비우기','fuInstallWarmTrigger','fuWarmCache','rememberFollowupAccess','forgetFollowupAccess','getFollowupWorkspace','getFollowupDetail','saveFollowupRecord','issueFollowupAccess'];
const publicNow=[...server.matchAll(/(?:^|\n)function\s+([^\s(]+)\s*\(/g)].map(m=>m[1]).filter(n=>!n.endsWith('_'));
const unexpected=publicNow.filter(n=>!PUBLIC_FUNCTIONS.includes(n)),missing=PUBLIC_FUNCTIONS.filter(n=>!publicNow.includes(n));
if(unexpected.length||missing.length)throw new Error('server public functions changed — unexpected: '+unexpected.join(', ')+' / missing: '+missing.join(', '));
// 화면 파일에는 계약 자료가 한 줄도 없어야 한다.
if(/"reportMonth"\s*:|"plant"\s*:\s*"/.test(html))throw new Error('index.html 에 계약 자료가 들어 있습니다');
await writeFile(new URL('index.html',base),html);
await writeFile(new URL('대시보드.gs',base),server);
console.log('v10 Apps Script HTML and server assembled.');
