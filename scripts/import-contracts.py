#!/usr/bin/env python3
"""RPS 계약 엑셀 → apps-script/v10/contracts-data.json (+ GitHub 비밀값용 gzip/base64).

사용: python scripts/import-contracts.py [엑셀 경로 …]
      경로를 주지 않으면 저장소 루트에서 `YYYY년_RPS프로젝트_YYYY-MM-DD.xlsx`를 찾아
      연도별로 파일명 날짜가 가장 늦은 것(같으면 수정 시각이 늦은 것) 하나만 읽는다.

출력: apps-script/v10/contracts-data.json            (빌드 입력, git 제외)
      apps-script/v10/contracts-data.gzip.b64         (GitHub 비밀값 CONTRACT_DATA_GZIP_BASE64 값, git 제외)

원본 엑셀은 읽기만 한다. 사업별 상세 시트(이름이 "(A)"~"(Z)"로 끝나는 시트)의 O열 발전소명이 있는 행을 계약 원장으로 가져오고,
요약표(상태분류·정리base)는 대조·목표 용도로만 읽는다.
"""
import base64, gzip, hashlib, json, re, sys
from datetime import datetime, timezone, date
from pathlib import Path

try:
    import openpyxl
except ImportError:
    sys.exit('openpyxl 이 필요합니다: pip install openpyxl')

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / 'apps-script/v10/contracts-data.json'
OUT_B64 = ROOT / 'apps-script/v10/contracts-data.gzip.b64'
NAME_RX = re.compile(r'^(\d{4})년_RPS프로젝트_(\d{4}-\d{2}-\d{2})\.xlsx$')
DETAIL_RX = re.compile(r'\(([A-Z])\)\s*$')


def pick_files(paths):
    """연도별 최신 파일 하나씩."""
    chosen = {}
    for p in paths:
        m = NAME_RX.match(p.name)
        if not m:
            continue
        year, fdate = int(m.group(1)), m.group(2)
        key = (fdate, p.stat().st_mtime)
        if year not in chosen or key > chosen[year][0]:
            chosen[year] = (key, p)
    return [(year, v[1]) for year, v in sorted(chosen.items())]


def text(v):
    return '' if v is None else str(v).strip()


def num(v):
    if v is None or v == '':
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = re.sub(r'[^0-9.\-]', '', str(v))
    try:
        return float(s) if s not in ('', '-', '.') else None
    except ValueError:
        return None


def parse_date(v):
    """F열 계약일 → ISO 날짜. 못 읽으면 None."""
    if v is None or v == '':
        return None
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date):
        return v.isoformat()
    s = str(v).strip()
    m = re.match(r'^(\d{2}|\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})', s)
    if not m:
        return None
    y, mo, d = (int(x) for x in m.groups())
    if y < 100:
        y += 2000
    try:
        return date(y, mo, d).isoformat()
    except ValueError:
        return None


def read_rows(ws, year, fname, records, issues):
    """한 상세 시트의 계약 행을 읽는다. 열: B NO, C 유입유형, D 설치유형, F 계약일, G 월, H 주, I 용량, J 금액(VAT 제외),
    M 컨설팅, N 담당자, O 발전소명, Q 지역, R 설치장소, S 시공사, T 상담번호, U 유입, 상태(머리글로 찾음).
    G 월 · H 주 = 보고 월 · 그 달 몇 주차(금~목 주차, 정리base 주차 표와 같은 칸). 계약일로 다시 계산하지 않는다 — 원장에 적힌 값이 기준이다."""
    sheet = ws.title
    business = DETAIL_RX.sub('', sheet).strip()
    # 상태 칸은 해마다 자리가 다르다(2025 = X열, 2026 = Y열 — 2026 에 「프로모션」 칸이 하나 끼었다). 머리글(2행)에서 '상태'를 찾아 쓴다. 못 찾으면 Y열.
    head = [re.sub(r'\s+', '', text(c)) for c in next(ws.iter_rows(min_row=2, max_row=2, max_col=30, values_only=True), [])]
    status_ix = head.index('상태') if '상태' in head else ord('Y') - ord('A')
    for row_no, row in enumerate(ws.iter_rows(min_row=3, max_col=30, values_only=True), start=3):
        col = lambda letter: row[ord(letter) - ord('A')] if ord(letter) - ord('A') < len(row) else None
        rid = f'{year}:{sheet}:{row_no}'
        plant = text(col('O'))
        # 발전소명이 비어 있어도 용량·월이 적힌 행은 계약 행이다(정리base 집계와 맞추기 위해). 완전히 빈 행만 건너뛴다.
        if not plant and not (num(col('I')) and num(col('G'))):
            continue
        if not plant:
            plant = '(발전소명 미기재)'
            issues.append({'id': rid, 'message': '발전소명 미기재', 'value': f'{sheet} {row_no}행'})
        raw_date = col('F')
        iso = parse_date(raw_date)
        if iso is None and text(raw_date):
            issues.append({'id': rid, 'message': '계약일 형식 확인', 'value': text(raw_date)})
        month = num(col('G'))
        week = num(col('H'))
        status = text(row[status_ix] if status_ix < len(row) else None) or '미기재'
        category = re.sub(r'\s*\(.*?\)\s*', '', text(col('C'))).strip() or '미분류'
        records.append({
            'id': rid, 'file': fname, 'sheet': sheet, 'row': row_no, 'reportYear': year,
            'reportMonth': int(month) if month else None,
            'reportWeek': int(week) if week and 1 <= week <= 6 else None,
            'date': iso, 'dateRaw': text(raw_date) if raw_date is not None else '',
            'business': business, 'installation': text(col('D')), 'category': category,
            'capacity': num(col('I')), 'amount': num(col('J')),
            'consultant': text(col('M')), 'owner': text(col('N')), 'plant': plant,
            'region': text(col('Q')), 'address': text(col('R')), 'corporation': text(col('S')),
            'inquiryNo': text(col('T')), 'source': text(col('U')) or '미분류', 'status': status,
            'cancelled': bool(re.search(r'취소|해지', status)),
        })


def find_row(ws, label, col_index=3, max_row=120):
    """D열(기본) 라벨이 label 로 시작하는 첫 행의 값 목록."""
    for row in ws.iter_rows(min_row=1, max_row=max_row, values_only=True):
        if col_index < len(row) and text(row[col_index]).startswith(label):
            return row
    return None


def read_week_calendar(ws, year):
    """정리base 주차 표(머리글: B 날짜 · D 계약일 · E 전체 계약용량 … J 전체 계약건수) → 금~목 주차 달력.
    줄마다 A 월 · C 그 달 몇 주차 · D 기간 글자("11/27~3" · "4~10"). 기간이 적힌 줄만 실제 주차다(5주차가 빈 달이 많다).
    기간 글자는 손으로 적은 것이라 ① 달이 틀린 곳이 있고("2/30~5" = 1/30, "3/27~5" = 2/27) ② 같은 주가 두 달에 다 적힌 곳도 있다
    (3월 5주차와 4월 1주차가 둘 다 "27~4/2"). 그래서 시작 '일'만 믿고, 그 일자인 금요일 가운데 앞 줄 다음 주에 가장 가까운 날을 고른다.
    같은 주가 두 번 적힌 줄은 같은 start 를 갖는다(화면에서 한 주로 합친다).
    반환: ([{month, nth, start, end, label, capacity, count}], [확인할 점]) · 못 찾으면 ([], [])."""
    rows = list(ws.iter_rows(min_row=1, max_row=140, max_col=14, values_only=True))
    head = next((i for i, r in enumerate(rows) if len(r) > 4 and text(r[1]) == '날짜' and text(r[3]) == '계약일'), None)
    if head is None:
        return [], []
    count_col = next((i for i, v in enumerate(rows[head]) if '계약건수' in re.sub(r'\s+', '', text(v))), None)
    slots = []
    for r in rows[head + 1:]:
        if text(r[1]).startswith('전체합계'):
            break
        month, nth, label = num(r[0]), num(r[2]), text(r[3])
        if not month or not nth or not label:
            continue
        slots.append({'month': int(month), 'nth': int(nth), 'label': label, 'capacity': num(r[4]) or 0,
                      'count': int(num(r[count_col]) or 0) if count_col is not None and count_col < len(r) else None})
    if not slots:
        return [], []
    # 첫 주차가 있을 자리: 그 해 첫 수요일이 든 금~목 주(시트의 달 나눔 — 9/25~10/1 은 9월, 11/27~12/3 은 12월 — 과 같은 규칙).
    first_wed = next(date(year, 1, d) for d in range(1, 8) if date(year, 1, d).weekday() == 2)
    expected, prev, warnings = first_wed.toordinal() - 5, None, []
    for slot in slots:
        m = re.match(r'^(?:\d{1,2}\s*/\s*)?(\d{1,2})\s*[~\-]', slot['label'])
        picks = []
        if m:
            day = int(m.group(1))
            for y, mo in ((year, slot['month']), (year, slot['month'] - 1) if slot['month'] > 1 else (year - 1, 12), (year, slot['month'] + 1) if slot['month'] < 12 else (year + 1, 1)):
                try:
                    d = date(y, mo, day)
                except ValueError:
                    continue
                if d.weekday() == 4 and (prev is None or d.toordinal() >= prev):
                    picks.append(d.toordinal())
        if picks:
            start = min(picks, key=lambda o: abs(o - expected))
        else:
            start = expected
            warnings.append(f"{slot['month']}월 {slot['nth']}주차 기간 표기 '{slot['label']}'를 읽지 못해 앞 주 다음 주({date.fromordinal(start).isoformat()})로 봤습니다")
        if prev is not None and start == prev:
            warnings.append(f"{slot['month']}월 {slot['nth']}주차 '{slot['label']}'는 앞 줄과 같은 주입니다 — 한 주로 합쳐 봅니다")
        elif prev is not None and start != prev + 7:
            warnings.append(f"{slot['month']}월 {slot['nth']}주차 '{slot['label']}'가 앞 줄 다음 주가 아닙니다({date.fromordinal(start).isoformat()})")
        slot['start'], slot['end'] = date.fromordinal(start).isoformat(), date.fromordinal(start + 6).isoformat()
        prev, expected = start, start + 7
    return slots, warnings


def read_summary(wb, year):
    """정리base: 목표·월별 집계, 상태분류: 전체 합계(건수·용량·금액)."""
    goals, monthly, control = {}, [], {'count': None, 'capacity': None, 'amount': None}
    if '정리base' in wb.sheetnames:
        ws = wb['정리base']
        row = find_row(ws, '목표용량')
        if row:
            goals['전체'] = [num(x) or 0 for x in row[4:16]]
            # 바로 아래 세 줄이 직영·외주·입찰 목표
            rows = list(ws.iter_rows(min_row=1, max_row=120, values_only=True))
            idx = next(i for i, r in enumerate(rows) if len(r) > 3 and text(r[3]).startswith('목표용량'))
            for r in rows[idx + 1: idx + 4]:
                name = text(r[3])
                if name in ('직영', '외주', '입찰'):
                    goals[name] = [num(x) or 0 for x in r[4:16]]
        cap = find_row(ws, '계약용량(kW)')
        cnt = find_row(ws, '계약건수(ea)')
        if cap and cnt:
            monthly = [{'month': m + 1, 'capacity': num(cap[4 + m]) or 0, 'count': num(cnt[4 + m]) or 0} for m in range(12)]
    if '상태분류' in wb.sheetnames:
        ws = wb['상태분류']
        for row in ws.iter_rows(min_row=1, max_row=40, values_only=True):
            if len(row) > 4 and text(row[1]) == '합계':
                control = {'count': num(row[2]), 'capacity': num(row[3]), 'amount': num(row[4])}
                break
    return goals, monthly, control


def import_files(files):
    records, issues, sources = [], [], []
    for year, path in files:
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        before = len(records)
        for name in wb.sheetnames:
            if DETAIL_RX.search(name):
                read_rows(wb[name], year, path.name, records, issues)
        goals, monthly, control = read_summary(wb, year)
        weeks, week_warnings = read_week_calendar(wb['정리base'], year) if '정리base' in wb.sheetnames else ([], [])
        mine = records[before:]
        sources.append({
            'name': path.name, 'reportYear': year, 'filenameDate': NAME_RX.match(path.name).group(2),
            'modifiedAt': datetime.fromtimestamp(path.stat().st_mtime, tz=timezone.utc).isoformat(),
            'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
            'rows': len(mine), 'control': control,
            'detailCapacity': sum(r['capacity'] or 0 for r in mine if not r['cancelled']),
            'detailAmount': sum(r['amount'] or 0 for r in mine if not r['cancelled']),
            'goals': goals, 'monthlyControl': monthly, 'weekControl': weeks, 'weekWarnings': week_warnings,
        })
        wb.close()
    return {'schema': 1, 'importedAt': datetime.now(timezone.utc).isoformat(), 'sources': sources, 'records': records, 'issues': issues}


def main(argv):
    paths = [Path(a) for a in argv] if argv else list(ROOT.glob('*.xlsx'))
    files = pick_files(paths)
    if not files:
        sys.exit('RPS 계약 엑셀(YYYY년_RPS프로젝트_YYYY-MM-DD.xlsx)을 찾지 못했습니다.')
    data = import_files(files)
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    raw = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    b64 = base64.b64encode(gzip.compress(raw, 9)).decode('ascii')
    OUT_B64.write_text(b64, encoding='ascii')
    for s in data['sources']:
        c = s['control']
        print(f"{s['name']}: 상세 {s['rows']}행 · 용량 {s['detailCapacity']:,.3f} kW (요약 {c['capacity'] or 0:,.3f}) · "
              f"금액 {s['detailAmount']:,.0f} (요약 {c['amount'] or 0:,.0f}) · 요약 건수 {c['count']}")
    for s in data['sources']:
        weeks = s.get('weekControl') or []
        if not weeks:
            print(f"{s['name']}: 정리base 주차 표를 찾지 못했습니다 — 주차별 계약은 계약일(금~목)로 셉니다")
            continue
        every = [r for r in data['records'] if r['reportYear'] == s['reportYear']]
        mine = [r for r in every if not r['cancelled']]
        slot = lambda rows, w: sum(r['capacity'] or 0 for r in rows if r['reportMonth'] == w['month'] and r['reportWeek'] == w['nth'])
        diff = [w for w in weeks if abs(slot(mine, w) - w['capacity']) > 0.01]
        only_cancel = [w for w in diff if abs(slot(every, w) - w['capacity']) <= 0.01]
        lost = [r for r in mine if not any(r['reportMonth'] == w['month'] and r['reportWeek'] == w['nth'] for w in weeks)]
        print(f"{s['name']}: 주차 {len(weeks)}개({weeks[0]['start']} ~ {weeks[-1]['end']}) · 정리base 주차 합계와 다른 주 {len(diff)}개"
              + (f"(그중 {len(only_cancel)}개는 정리base 가 취소 행을 넣어 더한 차이)" if only_cancel else '') + f" · 주차 표에 없는 행 {len(lost)}개 · 취소 {len(every) - len(mine)}행"
              + ''.join('\n  · ' + w for w in s.get('weekWarnings') or []))
    print(f"날짜 오류 {len(data['issues'])}건 · JSON {OUT_JSON.stat().st_size:,} bytes · 비밀값 {len(b64):,} chars "
          f"({'OK' if len(b64) < 48000 else '48KB 초과 — GitHub 비밀값 한도'})")
    # 2026-10-29부터는 비밀값 대신 암호문 파일(contracts-data.enc, 저장소에 포함)을 쓴다. 열쇠가 있으면 바로 만든다.
    import subprocess
    r = subprocess.run(['node', str(ROOT / 'scripts/encrypt-contracts.mjs')], capture_output=True, text=True)
    print(r.stdout.strip() or r.stderr.strip().splitlines()[-1] if (r.stdout or r.stderr) else '')


if __name__ == '__main__':
    main(sys.argv[1:])
