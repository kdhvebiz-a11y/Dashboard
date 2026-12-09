/* Read only the requested weekly meeting summaries; never customer rows. */
function collectWeeklyMeetingDataV10() {
  var id = '1DkUE6SYR9uyS3TGzlRTq28yuGluYpnuF2yuyCt_2lx8';
  var result = { at: new Date().toISOString(), spreadsheetId: id, sheets: [], errors: [] };
  try {
    var ss = SpreadsheetApp.openById(id);
    ss.getSheets().forEach(function(sh) {
      var m = sh.getName().match(/^(\d{2})\.(\d{2})$/);
      if (!m || Number(m[1]) < 25 || Number(m[2]) < 1 || Number(m[2]) > 12) return;
      try {
        result.sheets.push({ sheet: sh.getName(), gid: sh.getSheetId(), year: 2000 + Number(m[1]), month: Number(m[2]), rows: sh.getRange('J1:Q8').getDisplayValues() });
      } catch (e) { result.errors.push(sh.getName() + ': ' + e.message); }
    });
  } catch (e) { result.errors.push(String(e.message || e)); }
  return result;
}

/* 일자별 전체 문의(2026-12-09): 「상담문의」 파일의 월 탭(YY.MM) L~P 열 = 일 · 전체 · 그랜드썬 · SP · 유지에스 숫자만 읽는다.
   같은 탭의 다른 열(문의 내용 · 주소 등 고객 줄)은 읽지 않는다. 반환: {sheets:[{sheet, year, month, days:[[일, 전체, 그랜드썬, SP, 유지에스]]}], errors}. */
function collectDailyInquiryV10() {
  var id = '1TtAk8uoPUOp1sSjOtbr4evy2R16Y-UrEYBWItnrf08o';
  var result = { at: new Date().toISOString(), spreadsheetId: id, sheets: [], errors: [] };
  var num = function(x) { var t = String(x == null ? '' : x).replace(/[^0-9.\-]/g, ''); return t === '' || isNaN(Number(t)) ? null : Number(t); };
  try {
    var ss = SpreadsheetApp.openById(id);
    ss.getSheets().forEach(function(sh) {
      var m = sh.getName().match(/^(\d{2})\.(\d{2})$/);
      if (!m || Number(m[1]) < 25 || Number(m[2]) < 1 || Number(m[2]) > 12) return;
      try {
        var days = [];
        sh.getRange('L3:P45').getDisplayValues().forEach(function(v) {
          var d = String(v[0] || '').trim();
          if (!/^\d{1,2}$/.test(d) || Number(d) < 1 || Number(d) > 31) return;
          var total = num(v[1]);
          if (total === null) return;
          days.push([Number(d), total, num(v[2]) || 0, num(v[3]) || 0, num(v[4]) || 0]);
        });
        result.sheets.push({ sheet: sh.getName(), year: 2000 + Number(m[1]), month: Number(m[2]), days: days });
      } catch (e) { result.errors.push(sh.getName() + ': ' + e.message); }
    });
  } catch (e) { result.errors.push(String(e.message || e)); }
  return result;
}
