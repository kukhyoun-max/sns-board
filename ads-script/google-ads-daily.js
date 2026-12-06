/**
 * 구글애즈 스크립트 — 매일 스냅샷 시트에 광고 실적 쓰기 (02_광고/2026-10-17_광고데이터_자동화_설계안.md 2장)
 *
 * 구글애즈 → 도구 → 일괄 작업 → 스크립트 → + → 이 파일 전체를 붙여 넣음 → 승인 → 미리보기 → 실행 → 일정: 매일 06:00
 * - 「구글애즈 리포트」 탭: FROM ~ 어제 일별 캠페인 실적(Day · Campaign · Impr. · Clicks · Cost)을 통째로 다시 씀
 *   Apps Script(gadsCols_)가 읽는 열 이름 그대로라 대시보드 코드는 그대로 둠. 비용은 계정 통화(원).
 * - 「구글애즈 동영상」 탭: 캠페인 × 영상 합계(Campaign · Video ID · Video title · Impr. · Views · Cost)
 *   영상 ID로 유튜브 게시물에 광고 「확인」 표시가 붙음(loadAdLinks_).
 * - 「구글애즈 캠페인」 탭: 캠페인 상태·게재 상태·시작·종료·하루 예산·유형(2026-12-03). 보드 광고 탭 「지금 집행 중」이 읽음
 * - 「구글애즈 분해」 탭: FROM ~ 어제 캠페인 × 연령 · 게재 위치(캠페인마다 클릭 많은 30곳) · 동영상 입찰 목표(2026-12-06). 보드 「테스트 결론」이 읽음
 *   열: Kind(age·place·target) · Campaign · Key · Impr. · Clicks · Cost · Views
 * - 「실행 로그」 탭에 결과 한 줄을 남김. 08:00 Apps Script 기록이 이 값을 읽어 대시보드에 반영.
 * - 시트 편집 권한이 있는 구글 계정으로 승인해야 함. 이 스크립트는 시트에 쓰기만 하고 광고 설정은 바꾸지 않음.
 */
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1WshbvV-foluKpVu79vdZ75BBfH-ycME_nPe0RcJuwr4/edit';
const FROM = '2019-01-01';                 // 계정에 남아 있는 가장 오래된 광고(2019-06)보다 앞
const DAILY_TAB = '구글애즈 리포트', VIDEO_TAB = '구글애즈 동영상', LIVE_TAB = '구글애즈 캠페인', BRK_TAB = '구글애즈 분해', LOG_TAB = '실행 로그';
// 분해(연령·게재 위치)도 FROM부터 전체(2026-12-06 「수집을 늘리면 과거도 함께」) — 날짜로 나누지 않고 캠페인별 합이라 줄 수가 적음

function main() {
  const ss = SpreadsheetApp.openByUrl(SHEET_URL);
  const tz = AdsApp.currentAccount().getTimeZone();
  const to = Utilities.formatDate(new Date(Date.now() - 864e5), tz, 'yyyy-MM-dd');
  const range = "segments.date BETWEEN '" + FROM + "' AND '" + to + "'";
  const won = micros => Math.round(Number(micros || 0) / 1e4) / 100;
  try {
    // 1) 일별 캠페인
    const daily = [];
    const it = AdsApp.search('SELECT segments.date, campaign.name, metrics.impressions, metrics.clicks, metrics.cost_micros ' +
      'FROM campaign WHERE ' + range + ' AND metrics.impressions > 0');
    while (it.hasNext()) {
      const r = it.next();
      daily.push([r.segments.date, r.campaign.name, Number(r.metrics.impressions) || 0, Number(r.metrics.clicks) || 0, won(r.metrics.costMicros)]);
    }
    daily.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1);
    write_(ss, DAILY_TAB, ['Day', 'Campaign', 'Impr.', 'Clicks', 'Cost'], daily, 1);

    // 2) 캠페인 × 영상 (조회수 필드 이름이 API 버전에 따라 달라서 새 이름 → 옛 이름 순서로 시도)
    let video = [], vField = '';
    ['video_trueview_views', 'video_views'].some(f => {
      try {
        const rows = [];
        const v = AdsApp.search('SELECT campaign.name, video.id, video.title, metrics.impressions, metrics.' + f + ', metrics.cost_micros ' +
          'FROM video WHERE ' + range + ' AND metrics.impressions > 0');
        const key = f.replace(/_(\w)/g, (m, c) => c.toUpperCase());
        while (v.hasNext()) {
          const r = v.next();
          rows.push([r.campaign.name, r.video.id, r.video.title || '', Number(r.metrics.impressions) || 0, Number(r.metrics[key]) || 0, won(r.metrics.costMicros)]);
        }
        video = rows; vField = f;
        return true;
      } catch (e) { Logger.log(f + ': ' + e.message); return false; }
    });
    video.sort((a, b) => b[5] - a[5]);
    write_(ss, VIDEO_TAB, ['Campaign', 'Video ID', 'Video title', 'Impr.', 'Views', 'Cost'], video, 0);

    // 3) 캠페인 상태·기간·하루 예산(2026-12-03 「현재 진행 중인 광고가 나와야」) — 보드 광고 탭 맨 위 「지금 집행 중」이 읽음.
    //    실적이 없는 오늘 켠 캠페인도 보이게 metrics 조건 없이 삭제 안 된 캠페인 전부. 기간 필드 이름이 API 버전에 따라 달라서 두 가지로 시도
    let live = [];
    [['start_date', 'end_date'], ['start_date_time', 'end_date_time']].some(f => {
      try {
        const rows = [];
        const q = AdsApp.search('SELECT campaign.name, campaign.status, campaign.serving_status, campaign.' + f[0] + ', campaign.' + f[1] + ', campaign_budget.amount_micros, campaign.advertising_channel_type ' +
          "FROM campaign WHERE campaign.status != 'REMOVED'");
        const k = s => s.replace(/_(\w)/g, (m, c) => c.toUpperCase());
        while (q.hasNext()) {
          const r = q.next(), c = r.campaign;
          rows.push([c.name, c.status || '', c.servingStatus || '', String(c[k(f[0])] || '').slice(0, 10), String(c[k(f[1])] || '').slice(0, 10), won(r.campaignBudget ? r.campaignBudget.amountMicros : 0), c.advertisingChannelType || '']);
        }
        live = rows;
        return true;
      } catch (e) { Logger.log(f[0] + ': ' + e.message); return false; }
    });
    write_(ss, LIVE_TAB, ['Campaign', 'Status', 'Serving', 'Start', 'End', 'Daily budget', 'Type'], live, 5);

    // 4) 분해(2026-12-06 「현재 진행 중인 광고 정보 더, 분석도」): 연령 · 게재 위치 · 동영상 입찰 목표. 실패해도 1~3은 그대로 씀
    const brk = [], bLog = [];
    const bFrom = FROM;
    const bRange = "segments.date BETWEEN '" + bFrom + "' AND '" + to + "'";
    const vKey = vField ? vField.replace(/_(\w)/g, (m, c) => c.toUpperCase()) : '';
    // 연령: 광고 그룹이 여럿이면 캠페인 × 연령으로 더함
    try {
      const agg = {};
      const q = AdsApp.search('SELECT campaign.name, ad_group_criterion.age_range.type, metrics.impressions, metrics.clicks, metrics.cost_micros' + (vField ? ', metrics.' + vField : '') +
        ' FROM age_range_view WHERE ' + bRange + ' AND metrics.impressions > 0');
      while (q.hasNext()) {
        const r = q.next(), k = r.campaign.name + '§' + String((r.adGroupCriterion && r.adGroupCriterion.ageRange && r.adGroupCriterion.ageRange.type) || 'UNKNOWN');
        const o = agg[k] = agg[k] || [0, 0, 0, 0];
        o[0] += Number(r.metrics.impressions) || 0; o[1] += Number(r.metrics.clicks) || 0; o[2] += won(r.metrics.costMicros); o[3] += vKey ? Number(r.metrics[vKey]) || 0 : 0;
      }
      Object.keys(agg).forEach(k => { const p = k.split('§'), o = agg[k]; brk.push(['age', p[0], p[1], o[0], o[1], Math.round(o[2]), o[3]]); });
      bLog.push('연령 ' + Object.keys(agg).length);
    } catch (e) { bLog.push('연령 실패: ' + e.message); }
    // 게재 위치: 캠페인마다 클릭 많은 30곳(유형::이름)
    try {
      const agg = {};
      const q = AdsApp.search('SELECT campaign.name, group_placement_view.placement_type, group_placement_view.display_name, group_placement_view.placement, metrics.impressions, metrics.clicks, metrics.cost_micros' +
        ' FROM group_placement_view WHERE ' + bRange + ' AND metrics.impressions > 0');
      while (q.hasNext()) {
        const r = q.next(), g = r.groupPlacementView || {};
        const k = r.campaign.name + '§' + String(g.placementType || '') + '::' + String(g.displayName || g.placement || '').replace(/§/g, ' ');
        const o = agg[k] = agg[k] || [0, 0, 0];
        o[0] += Number(r.metrics.impressions) || 0; o[1] += Number(r.metrics.clicks) || 0; o[2] += won(r.metrics.costMicros);
      }
      const byC = {};
      Object.keys(agg).forEach(k => { const i = k.indexOf('§'); (byC[k.slice(0, i)] = byC[k.slice(0, i)] || []).push([k.slice(i + 1), agg[k]]); });
      Object.keys(byC).forEach(c => byC[c].sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0]).slice(0, 30)
        .forEach(([key, o]) => brk.push(['place', c, key, o[0], o[1], Math.round(o[2]), 0])));
      bLog.push('게재 위치 ' + Object.keys(agg).length);
    } catch (e) { bLog.push('게재 위치 실패: ' + e.message); }
    // 동영상 입찰 목표(타겟 CPV, 원): 필드 이름이 API 버전마다 달라 차례로 시도
    if (!['ad_group.target_cpv_micros', 'ad_group.cpv_bid_micros'].some(f => {
      try {
        const got = {}, key = f.split('.')[1].replace(/_(\w)/g, (m, c) => c.toUpperCase());
        const q = AdsApp.search('SELECT campaign.name, ' + f + " FROM ad_group WHERE campaign.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND campaign.advertising_channel_type = 'VIDEO'");
        while (q.hasNext()) { const r = q.next(), v = won(r.adGroup[key]); if (v > 0) got[r.campaign.name] = Math.max(got[r.campaign.name] || 0, v); }
        Object.keys(got).forEach(c => brk.push(['target', c, 'cpv', 0, 0, got[c], 0]));
        bLog.push('입찰 목표 ' + Object.keys(got).length + '(' + f + ')');
        return true;
      } catch (e) { Logger.log(f + ': ' + e.message); return false; }
    })) bLog.push('입찰 목표 못 읽음');
    write_(ss, BRK_TAB, ['Kind', 'Campaign', 'Key', 'Impr.', 'Clicks', 'Cost', 'Views'], brk, 3);

    const cost = daily.reduce((s, r) => s + r[4], 0);
    log_(ss, daily.length, '정상 — ' + FROM + '~' + to + ' 일별 ' + daily.length + '행(비용 ' + Math.round(cost).toLocaleString() + '원) · 영상 ' + video.length + '행 · 캠페인 ' + live.length + '개(켜짐 ' + live.filter(r => r[1] === 'ENABLED').length + ') · 분해 ' + bLog.join(', '));
  } catch (e) {
    log_(ss, 0, '오류: ' + e.message);
    throw e;
  }
}

// 탭을 비우고 머리글 + 행을 씀. textCols: 앞에서부터 글자로 둘 열 수(날짜가 날짜값으로 바뀌지 않게)
function write_(ss, name, head, rows, textCols) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  if (rows.length) {
    if (textCols) sh.getRange(2, 1, rows.length, textCols).setNumberFormat('@');
    sh.getRange(2, 1, rows.length, head.length).setValues(rows);
  }
  sh.setFrozenRows(1);
}

function log_(ss, n, msg) {
  const sh = ss.getSheetByName(LOG_TAB);
  if (sh) sh.appendRow([new Date(), '구글애즈 스크립트', n, msg]);
}
