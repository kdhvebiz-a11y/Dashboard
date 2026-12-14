/* 영업회의 자료 「4. 특이사항」: 주차별 글을 팀 공용 저장소(스크립트 속성)에 둔다.
   (2026-12-14 사용자: "특이사항 저장하고 껐다 켜면 없어진다 · 자동 저장하게")
   전에는 브라우저에만 저장했다(localStorage). 그 저장은 배포가 바뀌거나 다른 PC · 다른 브라우저에서 열면 보이지 않아 글이 사라진 것처럼 보였다.
   키 = 화면의 문의 주차 키(예: 2026-12-2-2026-12-07). 한 주 2,000자. 주차가 60개를 넘으면 오래 전에 고친 것부터 지운다.
   화면에서는 api(token, 이름, …) 로만 부른다(비밀번호 확인 뒤) — 아래 읽기 · 쓰기 두 함수는 빌드에서 이름 끝에 _ 가 붙는다. */
var SALES_SPECIAL_PREFIX = 'sales_meeting_special_v1_';
var SALES_SPECIAL_MAX = 2000;
var SALES_SPECIAL_KEEP = 60;

function salesSpecialKey_(key) {
  key = String(key == null ? '' : key);
  if (!/^[0-9A-Za-z_\-]{1,60}$/.test(key)) throw new Error('특이사항의 주차 값이 올바르지 않습니다.');
  return key;
}

function salesSpecialShape_(key, raw) {
  var rec = null;
  try { rec = raw ? JSON.parse(raw) : null; } catch (err) { rec = null; }
  return { key: key, text: rec ? String(rec.text || '') : '', updatedAt: rec ? String(rec.updatedAt || '') : '' };
}

function getSalesMeetingSpecial(key) {
  key = salesSpecialKey_(key);
  return salesSpecialShape_(key, PropertiesService.getScriptProperties().getProperty(SALES_SPECIAL_PREFIX + key));
}

function saveSalesMeetingSpecial(input) {
  input = input || {};
  var key = salesSpecialKey_(input.key);
  var text = String(input.text == null ? '' : input.text).replace(/\r\n?/g, '\n');
  if (text.length > SALES_SPECIAL_MAX) throw new Error('특이사항은 ' + SALES_SPECIAL_MAX + '자까지 저장할 수 있습니다.');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = PropertiesService.getScriptProperties(), name = SALES_SPECIAL_PREFIX + key;
    /* 글을 다 지우면 그 주차의 기록도 지운다. */
    if (!text.trim()) { props.deleteProperty(name); return { key: key, text: '', updatedAt: '' }; }
    var raw = JSON.stringify({ text: text, updatedAt: new Date().toISOString() });
    props.setProperty(name, raw);
    salesSpecialTrim_(props);
    return salesSpecialShape_(key, raw);
  } finally {
    lock.releaseLock();
  }
}

/* 주차가 너무 많이 쌓이면(저장소 크기 한도) 오래 전에 고친 것부터 지운다. */
function salesSpecialTrim_(props) {
  var names = props.getKeys().filter(function (k) { return k.indexOf(SALES_SPECIAL_PREFIX) === 0; });
  if (names.length <= SALES_SPECIAL_KEEP) return;
  var all = props.getProperties();
  names.map(function (k) { return { k: k, at: salesSpecialShape_('', all[k]).updatedAt }; })
    .sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; })
    .slice(0, names.length - SALES_SPECIAL_KEEP)
    .forEach(function (x) { props.deleteProperty(x.k); });
}
