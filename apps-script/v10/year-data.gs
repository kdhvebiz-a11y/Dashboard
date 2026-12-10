/* v10 additions: year discovery and a compact, read-only inquiry ledger. */
function collectYearDataV10(ss) {
  var result = {};
  ss.getSheets().forEach(function(sh) {
    var year = sh.getName();
    if (!/^20\d{2}$/.test(year) || Number(year) < 2025) return;
    var last = sh.getLastRow();
    var records = [];
    if (last >= 3) {
      var rows = sh.getRange(3, 1, last - 2, Math.min(sh.getMaxColumns(),13)).getDisplayValues();
      rows.forEach(function(v) {
        var no = String(v[0] || '').trim();
        var match = no.match(/^(?:(sp|ugs)[- ]?)?(\d{1,2})-(\d{2})\d+/i);
        // Number-only preallocated rows are not actual inquiries.
        if (!match || !v.slice(1).some(function(cell) { return String(cell || '').trim(); })) return;
        var month = Number(match[2]);
        if (month < 1 || month > 12) return;
        var day = Number(match[3]);
        var inquiryDate = day >= 1 && day <= 31 ? year+'-'+('0'+month).slice(-2)+'-'+('0'+day).slice(-2) : '';
        var dt = String(v[9] || '').match(/(20\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})/);
        var date = dt ? dt[1]+'-'+('0'+dt[2]).slice(-2)+'-'+('0'+dt[3]).slice(-2) : '';
        var status = String(v[1] || '').trim();
        var area = String(v[4] || '');
        var reg = /서울|경기|인천/.test(area)?'수도권':/충남|충북|충청|대전|세종/.test(area)?'충청권':/강원/.test(area)?'강원권':/부산|대구|울산|경남|경북|경상/.test(area)?'영남권':/광주|전남|전북|전라/.test(area)?'호남권':/제주/.test(area)?'제주':area?'기타':'미분류';
        // 제안서 작성날짜(I열): 「미팅 잡음」 점수는 제안서 작성날짜와 미팅날짜가 둘 다 있는 건만 인정한다(2026-12-09).
        var pt = String(v[8] || '').match(/(20\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})/);
        var rec = {no:no,year:Number(year),cmo:month,inquiryDate:inquiryDate,date:date,em:dt?Number(dt[2]):0,meetingYear:dt?Number(dt[1]):0,
          ct:status,src:/소개/.test(status)?'소개':status?'마케팅':'미분류',type:String(v[2]||''),reg:reg,
          prop:String(v[5]||''),cons:String(v[6]||''),own:String(v[7]||'미지정'),
          cap:parseFloat(String(v[10]||'').replace(/[^0-9.\-]/g,''))||0,
          corp:match[1]?match[1].toUpperCase():'그랜드썬'};
        if (pt) rec.pd = pt[1]+'-'+('0'+pt[2]).slice(-2)+'-'+('0'+pt[3]).slice(-2);
        records.push(rec);
      });
    }
    result[year] = {records:records,pdKnown:true,source:year+' 문의 원장',sourceRule:'소개 상태는 소개, 나머지 기재 상태는 마케팅; 법인은 상담번호 접두어 기준'};
  });
  return result;
}

/* v10: 미팅NN 시트 왼쪽 표(A~M: 주차·담당·문의일·상담번호·지역1·지역2·사업장·문의자·사업형태·미팅가망·용량·유입분류·내용).
   오른쪽 N/O 목록은 O2에 적힌 주차 하나만 보여 주므로, 대시보드가 고른 주차의 목록을 직접 만들 수 있게 원본 행을 넘긴다.
   최근 400행만(약 4~5개월) — 그 이전 주차는 예전처럼 실제 미팅 원장으로 대신한다. */
function collectMeetingRowsV10(ss) {
  try {
    var sheets = ss.getSheets().filter(function(sh) { return /^미팅\d{2}$/.test(sh.getName()); });
    if (!sheets.length) return [];
    sheets.sort(function(a, b) { return a.getName() < b.getName() ? 1 : -1; });
    var sh = sheets[0], last = sh.getLastRow();
    if (last < 3) return [];
    var first = Math.max(3, last - 399);
    var rows = sh.getRange(first, 1, last - first + 1, Math.min(sh.getMaxColumns(), 13)).getDisplayValues();
    return rows.filter(function(v) { return String(v[3] || '').trim(); })
      .map(function(v) { return v.map(function(c) { return String(c == null ? '' : c).trim(); }); });
  } catch (err) {
    return [];
  }
}

/* v10 (2026-11-30): 「법인별 문의미팅계약」 — 모든 연도 탭(2018~)을 「문의 접수월 × 사업형태 × 법인」으로 세어 숫자만 넘긴다(고객 정보 없음).
   탭마다 열 배치가 달라(2018~2023 옛 양식) 위 3행 머리글 글자로 열을 찾는다:
   '진행'·'진행 최종' = 상태, '유입 유형'·'유형' = 사업형태, '미팅날짜' = 미팅일, '미팅자'·'미팅' = 미팅 기재(미팅날짜 칸이 없는 해).
   법인: 상담번호 앞 SP = SP, U·UGS = 유지에스(위 collectYearDataV10은 U 번호를 읽지 않음), 그 외 그랜드썬.
   상태(또는 유입 유형)에 '소개'가 있으면 소개 — 통계 시트 사업형태별 표와 같은 4칸(그랜드썬·SP·유지에스·소개).
   미팅 = 미팅날짜(없는 해는 미팅자/미팅 칸)가 적힌 문의, 계약 = 상태에 '계약'(미계약·계약 취소/예정/검토/전 제외).
   2026 통계 시트 BO~CH 블록과 같은 규칙(11-30 대조: 10월 미팅 37/7/0/19 · 계약 3/0/0/6 일치).
   반환: {연도: {types:[사업형태], cells:[[월, 사업형태 번호, 법인 0~3, 문의, 미팅, 계약]], rows, has:{status,type,meet,sp,ug,ref}}} */
function collectFunnelV10(ss) {
  var out = {};
  try {
    ss.getSheets().forEach(function(sh) {
      var name = sh.getName();
      if (!/^20\d{2}$/.test(name) || Number(name) < 2018) return;
      var last = sh.getLastRow();
      if (last < 2) return;
      out[name] = funnelYearV10(sh.getRange(1, 1, last, Math.min(sh.getMaxColumns(), 12)).getDisplayValues(), Number(name));
    });
  } catch (err) {
    out.error = String(err && err.message || err);
  }
  return out;
}

/* 2026-12-10 추가(년도별 미팅 비교): 같은 줄에서 「미팅을 한 해」 기준 집계도 만든다 — 숫자와 담당자 이름만(고객 정보 없음).
   meets  = [[미팅 연도, 미팅 월, 법인 0~3, 건수, 용량 합]]  · 미팅날짜가 있으면 그 날짜의 연 · 월, 없는 해(옛 양식 · 미팅자만 적음)는 그 탭의 연도 · 문의 월.
   owners = [[미팅 연도, 현장 담당자, 건수, 용량 합, 마케팅, 소개]] · 담당자 칸 = '필드영업 담당자'(없으면 '미팅자').
   용량 칸 = '용량' 또는 '배치 용량'. has.cap / has.own 으로 그 탭에 칸이 있는지 알린다. */
function funnelYearV10(rows, tabYear) {
  var norm = function(s) { return String(s == null ? '' : s).replace(/\s+/g, ''); };
  var col = {status: -1, type: -1, date: -1, meet: [], cap: -1, own: -1, meetName: -1};
  for (var r = 0; r < Math.min(3, rows.length); r++) {
    for (var k = 0; k < rows[r].length; k++) {
      var h = norm(rows[r][k]);
      if ((h === '진행' || h === '진행최종') && col.status < 0) col.status = k;
      else if ((h === '유입유형' || h === '유형') && col.type < 0) col.type = k;
      else if (h === '미팅날짜' && col.date < 0) col.date = k;
      else if ((h === '미팅자' || h === '미팅') && col.meet.indexOf(k) < 0) { col.meet.push(k); if (h === '미팅자' && col.meetName < 0) col.meetName = k; }
      else if ((h === '용량' || h === '배치용량') && col.cap < 0) col.cap = k;
      else if (h === '필드영업담당자' && col.own < 0) col.own = k;
    }
  }
  var idRx = /^(sp|ugs|u)?[- ]?(\d{1,2})-(\d{2})\d+/i;
  var dateRx = /(20\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})/;
  var notContract = /미계약|계약\s*(취소|예정|검토)|계약\s*전/;
  var types = [], tix = {}, map = {}, n = {rows: 0, typed: 0, sp: 0, ug: 0, ref: 0};
  var ownCol = col.own >= 0 ? col.own : col.meetName, meetMap = {}, ownMap = {};
  rows.forEach(function(v) {
    var m = String(v[0] || '').trim().match(idRx);
    if (!m) return;
    var any = false;
    for (var c = 1; c < v.length; c++) if (String(v[c] || '').trim()) { any = true; break; }
    if (!any) return; // 번호만 미리 적어 둔 빈 줄
    var month = Number(m[2]);
    if (month < 1 || month > 12) return;
    var status = col.status >= 0 ? String(v[col.status] || '').trim() : '';
    var type = col.type >= 0 ? String(v[col.type] || '').replace(/\s+/g, ' ').trim() : '';
    var pre = String(m[1] || '').toLowerCase();
    var g = /소개/.test(status) || /^소개/.test(type) ? 3 : pre === 'sp' ? 1 : pre ? 2 : 0;
    if (/^소개/.test(type)) type = ''; // 2022~2023 '유입 유형'의 '소개'는 사업형태가 아니라 유입 경로
    if (type) n.typed++;
    var label = type || '(사업형태 미기재)';
    if (!(label in tix)) { tix[label] = types.length; types.push(label); }
    var meet = 0;
    if (col.date >= 0) meet = dateRx.test(String(v[col.date] || '')) ? 1 : 0;
    else col.meet.forEach(function(k2) { if (String(v[k2] || '').trim()) meet = 1; });
    var ctr = col.status >= 0 && /계약/.test(status) && !notContract.test(status) ? 1 : 0;
    var key = month + '|' + tix[label] + '|' + g;
    var cell = map[key] || (map[key] = [month, tix[label], g, 0, 0, 0]);
    cell[3]++; cell[4] += meet; cell[5] += ctr;
    if (meet) {
      var dm = col.date >= 0 ? String(v[col.date] || '').match(dateRx) : null;
      var my = dm ? Number(dm[1]) : (Number(tabYear) || 0), mm = dm ? Number(dm[2]) : month;
      if (my) {
        var cap = col.cap >= 0 ? (parseFloat(String(v[col.cap] || '').replace(/[^0-9.\-]/g, '')) || 0) : 0;
        var mkey = my + '|' + mm + '|' + g, mc = meetMap[mkey] || (meetMap[mkey] = [my, mm, g, 0, 0]);
        mc[3]++; mc[4] += cap;
        if (ownCol >= 0) {
          var who = String(v[ownCol] || '').replace(/\s+/g, ' ').trim();
          if (who.length < 2) who = '미지정'; else if (who.length > 12) who = '기타';
          var okey = my + '|' + who, oc = ownMap[okey] || (ownMap[okey] = [my, who, 0, 0, 0, 0]);
          oc[2]++; oc[3] += cap; if (g === 3) oc[5]++; else oc[4]++;
        }
      }
    }
    n.rows++;
    if (g === 1) n.sp++;
    if (g === 2) n.ug++;
    if (g === 3) n.ref++;
  });
  var cells = [];
  for (var key in map) cells.push(map[key]);
  var round3 = function(x) { return Math.round(x * 1000) / 1000; }, meets = [], owners = [];
  for (var mk in meetMap) { meetMap[mk][4] = round3(meetMap[mk][4]); meets.push(meetMap[mk]); }
  for (var ok in ownMap) { ownMap[ok][3] = round3(ownMap[ok][3]); owners.push(ownMap[ok]); }
  return {types: types, cells: cells, rows: n.rows, meets: meets, owners: owners,
    has: {status: col.status >= 0, type: col.type >= 0 && n.typed > 0, meet: col.date >= 0 ? 'date' : col.meet.length ? 'flag' : '',
      sp: n.sp > 0, ug: n.ug > 0, ref: n.ref > 0, cap: col.cap >= 0, own: ownCol >= 0}};
}
