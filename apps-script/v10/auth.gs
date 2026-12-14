/* 대시보드 비밀번호 (2026-12-08).
   이 웹앱은 「모든 사용자」로 배포되어 있어 링크만 알면 열린다. 그래서 자료를 서버에서 잠근다.
   · 비밀번호는 팀 전체가 하나를 같이 쓴다(필드 대시보드와 같은 방식). 코드 · 저장소 어디에도 적지 않는다.
     비밀번호를 정하기 전에는 자료를 주지 않는다(열리지 않음). 처음 연 사람이 「비밀번호 정하기」 화면에서 한 번 정한다.
   · 저장: 스크립트 속성에 비밀번호 자체가 아니라 서명값만 둔다(dash_auth_password_v1).
     서명 열쇠(dash_auth_secret_v1)는 이 프로젝트 안에서 한 번 만들어지고 밖으로 나가지 않는다.
   · 로그인하면 토큰을 준다(v1.만료시각.서명). 「이 기기에서 로그인 유지」면 180일, 아니면 12시간.
     비밀번호를 바꾸면 그 전에 받은 토큰은 모두 못 쓴다.
   · 자료를 주는 함수는 모두 이름 끝에 _ 가 붙어 화면에서 직접 부를 수 없다(빌드가 붙인다). 화면은 api() 로만 부른다.
   · 비밀번호를 잊었을 때: 저장소의 apps-script/v10/auth-reset.txt 숫자를 바꿔 올리면 비밀번호가 풀리고 다시 정할 수 있다. */
var DASH_AUTH_RESET_ = '__DASH_AUTH_RESET__';
var DASH_AUTH_PW_KEY_ = 'dash_auth_password_v1';
var DASH_AUTH_SECRET_KEY_ = 'dash_auth_secret_v1';
var DASH_AUTH_KEEP_MS_ = 180 * 24 * 3600 * 1000;
var DASH_AUTH_SESSION_MS_ = 12 * 3600 * 1000;
var DASH_AUTH_MIN_ = 4;
var DASH_AUTH_MAX_ = 100;
var DASH_AUTH_FAIL_KEY_ = 'dash_auth_fail_v1';
var DASH_AUTH_FAIL_MAX_ = 10;
/* 계약 자료(RPS 원장). 화면 코드에 넣지 않고 서버에 두었다가 비밀번호 확인 뒤에만 준다. 빌드가 채운다. */
var DASH_CONTRACT_JSON_ = '__DASH_CONTRACT_JSON__';

function dashAuthProps_() { return PropertiesService.getScriptProperties(); }

function dashAuthHex_(bytes) {
  var out = '';
  for (var i = 0; i < bytes.length; i++) out += ('0' + ((bytes[i] + 256) % 256).toString(16)).slice(-2);
  return out;
}

function dashAuthMac_(secret, text) {
  return dashAuthHex_(Utilities.computeHmacSha256Signature(String(text), String(secret), Utilities.Charset.UTF_8));
}

/* 길이가 같으면 끝까지 비교한다(먼저 틀린 자리에서 멈추지 않는다). */
function dashAuthSame_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function dashAuthSecret_(props) {
  var secret = props.getProperty(DASH_AUTH_SECRET_KEY_);
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid();
    props.setProperty(DASH_AUTH_SECRET_KEY_, secret);
  }
  return secret;
}

/* 정해 둔 비밀번호 기록. 없거나, 저장소의 재설정 숫자가 바뀌었으면 null(= 비밀번호 없음). */
function dashAuthRecord_(props) {
  var raw = props.getProperty(DASH_AUTH_PW_KEY_);
  if (!raw) return null;
  try {
    var rec = JSON.parse(raw);
    return rec && rec.id && rec.salt && rec.mac && rec.reset === DASH_AUTH_RESET_ ? rec : null;
  } catch (err) { return null; }
}

function dashAuthPassword_(value) {
  var s = String(value == null ? '' : value);
  if (s.length < DASH_AUTH_MIN_) throw new Error('비밀번호는 ' + DASH_AUTH_MIN_ + '자 이상으로 정해 주세요.');
  if (s.length > DASH_AUTH_MAX_) throw new Error('비밀번호가 너무 깁니다.');
  return s;
}

function dashAuthStore_(props, password) {
  var secret = dashAuthSecret_(props), salt = Utilities.getUuid();
  var rec = { id: Utilities.getUuid(), salt: salt, mac: dashAuthMac_(secret, 'pw|' + salt + '|' + password), setAt: new Date().toISOString(), reset: DASH_AUTH_RESET_ };
  props.setProperty(DASH_AUTH_PW_KEY_, JSON.stringify(rec));
  return rec;
}

function dashAuthMatches_(props, rec, password) {
  return dashAuthSame_(rec.mac, dashAuthMac_(dashAuthSecret_(props), 'pw|' + rec.salt + '|' + String(password == null ? '' : password)));
}

function dashAuthToken_(props, rec, keep) {
  var exp = new Date().getTime() + (keep ? DASH_AUTH_KEEP_MS_ : DASH_AUTH_SESSION_MS_);
  return 'v1.' + exp + '.' + dashAuthMac_(dashAuthSecret_(props), 'token|' + exp + '|' + rec.id);
}

function dashAuthValid_(props, rec, token) {
  var m = /^v1\.(\d{10,16})\.([a-f0-9]{64})$/.exec(String(token == null ? '' : token));
  if (!m || Number(m[1]) < new Date().getTime()) return false;
  return dashAuthSame_(m[2], dashAuthMac_(dashAuthSecret_(props), 'token|' + m[1] + '|' + rec.id));
}

/* 자료를 주기 전에 항상 부른다. 비밀번호가 아직 없으면 AUTH_SETUP(화면: 정하기), 로그인이 없으면 AUTH_REQUIRED(화면: 입력). */
function dashAuthRequire_(token) {
  var props = dashAuthProps_(), rec = dashAuthRecord_(props);
  if (!rec) throw new Error('AUTH_SETUP');
  if (!dashAuthValid_(props, rec, token)) throw new Error('AUTH_REQUIRED');
}

/* 틀린 횟수는 모두 합쳐서 센다(접속한 사람을 구분할 수 없음). 5분 안에 10번 틀리면 5분 동안 막는다. */
function dashAuthThrottle_() {
  var cache = CacheService.getScriptCache(), fails = Number(cache.get(DASH_AUTH_FAIL_KEY_) || 0);
  if (fails >= DASH_AUTH_FAIL_MAX_) throw new Error('여러 번 틀려 잠시 막았습니다. 5분 뒤에 다시 해 주세요.');
  return { cache: cache, fails: fails };
}

function dashAuthFail_(throttle) {
  throttle.cache.put(DASH_AUTH_FAIL_KEY_, String(throttle.fails + 1), 300);
  Utilities.sleep(700);
  throw new Error('비밀번호가 맞지 않습니다.');
}

/* ───── 화면이 직접 부르는 것(자료는 주지 않는다) ───── */

/* 화면이 열릴 때: 비밀번호가 정해져 있는지(set), 이 브라우저의 로그인이 아직 유효한지(ok). */
function dashAuthStatus(token) {
  var props = dashAuthProps_(), rec = dashAuthRecord_(props);
  return { set: !!rec, ok: !!rec && dashAuthValid_(props, rec, token) };
}

/* 처음 한 번: 비밀번호가 없을 때만 정할 수 있다. */
function dashAuthSetup(password, keep) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = dashAuthProps_();
    if (dashAuthRecord_(props)) throw new Error('AUTH_EXISTS');
    var rec = dashAuthStore_(props, dashAuthPassword_(password));
    return { token: dashAuthToken_(props, rec, !!keep) };
  } finally { lock.releaseLock(); }
}

function dashAuthLogin(password, keep) {
  var props = dashAuthProps_(), rec = dashAuthRecord_(props);
  if (!rec) throw new Error('AUTH_SETUP');
  var throttle = dashAuthThrottle_();
  if (!dashAuthMatches_(props, rec, password)) dashAuthFail_(throttle);
  return { token: dashAuthToken_(props, rec, !!keep) };
}

/* 바꾸기: 로그인한 상태에서 지금 비밀번호를 한 번 더 확인한다. 바꾸면 다른 기기의 로그인은 모두 풀린다. */
function dashAuthChange(token, current, next, keep) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = dashAuthProps_(), rec = dashAuthRecord_(props);
    if (!rec) throw new Error('AUTH_SETUP');
    if (!dashAuthValid_(props, rec, token)) throw new Error('AUTH_REQUIRED');
    var throttle = dashAuthThrottle_();
    if (!dashAuthMatches_(props, rec, current)) dashAuthFail_(throttle);
    var fresh = dashAuthStore_(props, dashAuthPassword_(next));
    return { token: dashAuthToken_(props, fresh, !!keep) };
  } finally { lock.releaseLock(); }
}

/* ───── 자료: 비밀번호 확인 뒤에만 ───── */
function dashContractData_() { return DASH_CONTRACT_JSON_; }

function dashApiTable_() {
  return {
    getDashboardData: getDashboardData_,
    getContractData: dashContractData_,
    collectWeeklyMeetingDataV10: collectWeeklyMeetingDataV10_,
    collectDailyInquiryV10: collectDailyInquiryV10_,
    getPresentationComment: getPresentationComment_,
    listPresentationCommentMonths: listPresentationCommentMonths_,
    savePresentationComment: savePresentationComment_,
    restorePresentationComment: restorePresentationComment_,
    getSalesMeetingSpecial: getSalesMeetingSpecial_,
    saveSalesMeetingSpecial: saveSalesMeetingSpecial_
  };
}

function api(token, name, args) {
  dashAuthRequire_(token);
  var table = dashApiTable_();
  if (typeof name !== 'string' || !Object.prototype.hasOwnProperty.call(table, name)) throw new Error('알 수 없는 요청입니다.');
  return table[name].apply(null, Object.prototype.toString.call(args) === '[object Array]' ? args : []);
}
