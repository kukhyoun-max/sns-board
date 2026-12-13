/**
 * 주간 성과 스냅샷 — 전주대 SNS 콘텐츠별 1주 증가량 기록
 *
 * - 원본 시트 3개는 "읽기만" 합니다 (수정·서식 변경 없음).
 * - 매일 08:00(KST) 스냅샷을 갱신하고 분석 탭을 다시 계산합니다 (dailySnapshot).
 *   · 월요일 기록 = 그 주의 확정 기록 / 화~일 기록 = 「이번 주 진행 중」 임시 기록(다음 날 최신값으로 교체)
 *   · 주간 증가_인스타 / _유튜브 / _hong : 콘텐츠별 증가량 + 참여율·시청 완료율
 *   · 유형별 요약 : 릴스·캐러셀·영상 길이 등 유형별 성과
 *   · 벤치마크   : 퍼블릭 데이터의 타 대학 계정 비교 (최근 180일 게시물)
 *   · 계정 지표  : 「계정_인스타원본」「계정_유튜브원본」 탭(Supermetrics)이 있으면 주간 누적
 * - 최초 1회: 함수 선택 → setup → 실행 (권한 승인)
 */

const TZ = 'Asia/Seoul';
const SNAP = '스냅샷';
const LEGACY_WEEKLY = '주간 증가'; // 이전 버전 통합 탭(있으면 삭제)
const LOG = '실행 로그';
const TYPE_SUMMARY = '유형별 요약';
const BENCH = '벤치마크';
const ACCOUNT = '계정 지표';
const ACCT_ERR = '수집 오류';                 // 계정 지표 칸에 Supermetrics 오류 문구가 들어왔을 때 남기는 값

// 실행 안정성 · 응답 캐시
const TIME_LIMIT_MS = 5 * 60 * 1000;          // 실행 시간이 이만큼 넘으면 남은 단계를 멈추고 1분 뒤 이어서 실행
const RESUME_MAX = 3;                         // 이어서 실행은 최대 N번까지
const JSONP_CB = '__sbData';                  // 대시보드(src/app.js)가 쓰는 JSONP 함수 이름 — 이것만 허용
const CACHE_PREFIX = 'resp';                  // 응답 캐시 키 (CacheService, gzip+base64 조각)
const CACHE_TTL = 21600;                      // 6시간(최대값)
const CACHE_CHUNK = 90000;                    // 키당 100KB 제한 → 9만 자씩 (base64라 1자 = 1바이트)
const PROP_FRESH = 'FRESH';                   // 원본 갱신 여부(채널별) — 기록 때 저장, 응답 fresh 키로 냄
const PROP_PENDING = 'PENDING';               // 시간 초과로 남은 단계
const PROP_RUNNING = 'SNAP_RUNNING';          // 기록 중 표시(이때 doGet은 캐시에 넣지 않음)

const BENCH_PREFIX = '벤치·';
const BENCH_DAYS = 180;                       // 벤치마크는 최근 N일 게시물만 기록
const OUR_ACCOUNTS = ['hong._.video', 'jjuniv']; // 벤치마크 표에서 (우리) 표시

// Supermetrics 계정 단위 쿼리를 받을 탭 (이 스프레드시트 안)
const ACCOUNT_SOURCES = [
  { channel: '인스타그램', tab: '계정_인스타원본' },
  { channel: '유튜브', tab: '계정_유튜브원본' },
];

// 스냅샷 열 구조 (0부터)
const SNAP_HEADER = ['기록일', '채널', '콘텐츠키', '게시일', '제목/캡션', 'URL',
  '조회수', '좋아요', '댓글', '공유', '저장',
  '유형', '리치', '참여 조회수', '평균 시청(초)', '영상 길이(초)'];
const METRICS = ['views', 'likes', 'comments', 'shares', 'saves'];
const NUMF = METRICS.concat(['reach', 'engaged', 'avgSec']);
const C = { date: 3, title: 4, url: 5, views: 6, likes: 7, comments: 8, shares: 9, saves: 10,
  type: 11, reach: 12, engaged: 13, avgSec: 14, lengthSec: 15 };
const M0 = C.views;

// ───────── 원본 정의 ─────────
const SOURCES = [
  {
    channel: '인스타그램',
    id: '1qejkY4IaDvwI30gqmo7O1MkS2HJkR5wqnHCkZpTE0gQ',
    anchor: ['날짜'],
    fields: {
      date: ['날짜'],
      title: ['미디어 캡션'],
      url: ['미디어 퍼머링크', '퍼머링크', '미디어 URL'],
      views: ['조회수'],
      likes: ['좋아요 수', '좋아요'],
      comments: ['댓글 수', '댓글'],
      shares: ['공유'],
      saves: ['고유 저장', '저장'],
      reach: ['미디어 리치'],
      type: ['미디어 제품 유형'],
      mediaType: ['미디어 유형'],
    },
    keyFn: (d, t, u) => /instagram\.com\/(p|reel|reels|tv)\//.test(u) ? u.split('?')[0] : capKey_(d, t),
    typeFn: (product, media) => typeLabel_(product, media),
  },
  {
    channel: '유튜브',
    id: '1K6MHQMgs8aa_tiE_QCm9wc-dklMM5CZ3kaYZK-LXNGo',
    anchor: ['게시 날짜'], // 시트에 쿼리 블록이 2개(A~K, L~T) 있어 둘 다 읽음
    needDisplay: true,
    fields: {
      date: ['게시 날짜'],
      title: ['비디오 제목'],
      url: ['비디오 URL'],
      views: ['동영상 조회'],
      likes: ['좋아요'],
      comments: ['댓글'],
      engaged: ['참여한 조회수'],
      avgSec: ['평균 조회 시간(초)'],
      length: ['비디오 길이'],
      desc: ['비디오 설명'],
    },
    keyFn: (d, t, u) => {
      const m = u.match(/(?:v=|shorts\/|youtu\.be\/)([\w-]{11})/);
      return m ? 'yt:' + m[1] : (u || capKey_(d, t));
    },
    typeFn: (p, m, item) => lengthBucket_(item.lengthSec),
  },
  {
    channel: 'hong._.video',
    id: '1eTHTdR9dFutwtNAOG2us6rFw7hqjPdMOH8-IuEYXDC4',
    anchor: ['Date'],
    filter: { col: 'Username', value: 'hong._.video' },
    fields: {
      date: ['Date'],
      title: ['Post caption'],
      url: ['Post media URL'],
      views: ['Reels views'],
      likes: ['Likes'],
      comments: ['Comments'],
      mediaType: ['Post type'],
    },
    keyFn: (d, t, u) => capKey_(d, t), // Post media URL은 CDN 주소라 매주 바뀜
    typeFn: (p, media) => typeLabel_('', media),
  },
  {
    // 퍼블릭 데이터의 타 계정 → 채널명 "벤치·{username}"
    channel: '벤치마크',
    bench: true,
    id: '1eTHTdR9dFutwtNAOG2us6rFw7hqjPdMOH8-IuEYXDC4',
    anchor: ['Date'],
    skipUsers: ['hong._.video'],
    maxDays: BENCH_DAYS,
    fields: {
      user: ['Username'],
      date: ['Date'],
      title: ['Post caption'],
      url: ['Post media URL'],
      views: ['Reels views'],
      likes: ['Likes'],
      comments: ['Comments'],
      mediaType: ['Post type'],
    },
    keyFn: (d, t, u) => capKey_(d, t),
    typeFn: (p, media) => typeLabel_('', media),
  },
];

// ───────── 채널별 주간 증가 탭 열 정의 ─────────
// ctx: { c: 현재 행, p: 직전 행, inc: [조회,좋아요,댓글,공유,저장 증가], rate(i) }
const COL_BASE = [
  { h: '게시일', v: x => x.c[C.date] },
  { h: '유형', v: x => x.c[C.type] },
  { h: '제목/캡션', v: x => x.c[C.title] },
  { h: 'URL', v: x => x.c[C.url] },
  { h: '현재 조회수', v: x => x.c[C.views], f: '#,##0' },
  { h: '조회수 증가', v: x => x.inc[0], f: '#,##0' },
  { h: '조회수 증가율', v: x => x.rate(0), f: '0.0%' },
  { h: '현재 좋아요', v: x => x.c[C.likes], f: '#,##0' },
  { h: '좋아요 증가', v: x => x.inc[1], f: '#,##0' },
  { h: '좋아요 증가율', v: x => x.rate(1), f: '0.0%' },
  { h: '댓글 증가', v: x => x.inc[2], f: '#,##0' },
];
const COL_TAIL = [
  { h: '비교 기간', v: x => x.period },
  { h: '비고', v: x => x.note },
];
const WEEKLY_TABS = [
  {
    channel: '인스타그램', tab: '주간 증가_인스타',
    cols: COL_BASE.concat([
      { h: '공유 증가', v: x => x.inc[3], f: '#,##0' },
      { h: '저장 증가', v: x => x.inc[4], f: '#,##0' },
      { h: '리치', v: x => x.c[C.reach], f: '#,##0' },
      { h: '참여율(누적)', v: x => igEngagement_(x.c), f: '0.0%' },
      { h: '저장률', v: x => ratio_(x.c[C.saves], x.c[C.reach]), f: '0.0%' },
      { h: '공유율', v: x => ratio_(x.c[C.shares], x.c[C.reach]), f: '0.0%' },
    ], COL_TAIL),
  },
  {
    channel: '유튜브', tab: '주간 증가_유튜브',
    cols: COL_BASE.concat([
      { h: '참여 조회 비율', v: x => ratio_(x.c[C.engaged], x.c[C.views]), f: '0.0%' },
      { h: '영상 길이(초)', v: x => x.c[C.lengthSec], f: '#,##0' },
      { h: '평균 시청(초)', v: x => x.c[C.avgSec], f: '#,##0' },
      { h: '시청 완료율', v: x => ratio_(x.c[C.avgSec], x.c[C.lengthSec]), f: '0.0%' },
    ], COL_TAIL),
  },
  {
    channel: 'hong._.video', tab: '주간 증가_hong',
    cols: COL_BASE.concat([
      { h: '좋아요율(조회 대비)', v: x => ratio_(x.c[C.likes], x.c[C.views]), f: '0.0%' },
    ], COL_TAIL),
  },
];

// ───────── 메뉴 / 최초 설정 ─────────
function onOpen() {
  SpreadsheetApp.getUi().createMenu('📊 스냅샷')
    .addItem('지금 스냅샷 기록', 'dailySnapshot') // 월요일 = 확정, 그 밖 = 임시 기록(다음 실행 때 교체)
    .addItem('분석 탭만 다시 계산', 'buildAll')
    .addItem('태그 다시 계산(분류·제작·참여자)', 'recalcTags')
    .addItem('과거 기록 가져오기(_hist_ 탭)', 'importHistory')
    .addItem('게시 후 조회 다시 채우기(스냅샷 기록으로)', 'backfillAgeViews')
    .addItem('일별 합계 다시 채우기(스냅샷 기록으로)', 'backfillDailyTotals')
    .addItem('대시보드 데이터 새로 고침(캐시 비우기)', 'clearDashboardCache')
    .addItem('보드 접속 키 만들기(「보드 접근」 탭)', 'makeBoardKeys')
    .addItem('메타 광고 과거 채우기(API, 처음 한 번)', 'backfillMeta')
    .addItem('유튜브 분석 승인(브랜드 계정, 처음 한 번)', 'ytAuthorize')
    .addItem('유튜브 분석 승인 마무리(YT_AUTH_CODE 넣은 뒤)', 'ytAuthFinish')
    .addItem('인스타 스토리·계정 일별·팔로워 분포 지금 받기', 'collectInstagramExtras')
    .addItem('유튜브·인스타 추가 지표 지금 받기(매일 몫)', 'collectMoreNow')
    .addItem('주간 추가 수집 지금(시청 지속률·전체 게시물 등)', 'weeklyExtras')
    .addItem('과거 데이터 채우기(끝날 때까지 여러 번)', 'backfillExtras')
    .addItem('페이스북 페이지 지금 받기', 'facebookNow')
    .addItem('API만으로 만든 목록과 비교 지금(Supermetrics 전환 점검)', 'shadowCompare')
    .addItem('Supermetrics 없이 기록 켜기(SM_OFF)', 'smTurnOn')
    .addItem('Supermetrics 없이 기록 끄기(되돌리기)', 'smTurnOff')
    .addSeparator()
    .addItem('최초 설정(탭·트리거)', 'setup')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  ensureSheets_(ss);
  setupDaily();
  weeklySnapshot();
}

// 트리거: 매일 08:00(KST) dailySnapshot (기존 주간 트리거는 지움)
function setupDaily() {
  ScriptApp.getProjectTriggers()
    .filter(t => ['weeklySnapshot', 'dailySnapshot'].indexOf(t.getHandlerFunction()) >= 0)
    .forEach(t => ScriptApp.deleteTrigger(t));
  SNAP_HOURS.forEach(h => ScriptApp.newTrigger('dailySnapshot').timeBased().everyDays(1).atHour(h).nearMinute(0).inTimezone(TZ).create());
}
// 하루 여러 번 기록: 같은 날 기록은 바꿔 써서(runSnapshot_ 3단계) 줄이 쌓이지 않음. 원본 읽기·API 단계가 다시 돌아 화면 값이 그만큼 새로워짐
const SNAP_HOURS = [8, 12, 16, 20];
const TRIG_VER = '2026-11-17 새벽 5시 유튜브 분석·하루 4번·스토리 1시간·API 단독 비교 14시·아침 분석 9시·오늘 칸 10분';
// 트리거 버전이 바뀌면 기록·스토리·밤 브리핑 트리거를 다시 맞춤(편집기에서 setup을 다시 돌리지 않아도 되게). 과거 채우기·스토리 실행이 부름
function ensureTriggers_() {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('TRIG_VER') === TRIG_VER) return;
  const ts = ScriptApp.getProjectTriggers();
  setupDaily();
  ts.filter(t => t.getHandlerFunction() === 'storySnapshot').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('storySnapshot').timeBased().everyHours(1).create();
  ts.filter(t => t.getHandlerFunction() === 'todayWarm').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('todayWarm').timeBased().everyMinutes(10).create();
  // 2026-11-17: 유튜브 분석(ytaStep_)을 새벽 5시에 따로 — 8시 기록이 6분 한도에 걸리지 않게, 9시 아침 분석 전에 값이 들어와 있게
  ts.filter(t => t.getHandlerFunction() === 'dawnExtras').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('dawnExtras').timeBased().everyDays(1).atHour(5).nearMinute(0).inTimezone(TZ).create();
  if (!ts.some(t => t.getHandlerFunction() === 'nightBrief')) ScriptApp.newTrigger('nightBrief').timeBased().everyDays(1).atHour(22).nearMinute(0).inTimezone(TZ).create();
  // Supermetrics 없이 API만으로 만든 목록과 비교(2026-11-01~, 전환이 끝나면 지움). 12시 기록이 끝난 뒤
  if (!ts.some(t => t.getHandlerFunction() === 'morningBrief')) ScriptApp.newTrigger('morningBrief').timeBased().everyDays(1).atHour(9).nearMinute(0).inTimezone(TZ).create();
  if (!ts.some(t => t.getHandlerFunction() === 'shadowCompare')) ScriptApp.newTrigger('shadowCompare').timeBased().everyDays(1).atHour(14).nearMinute(0).inTimezone(TZ).create();
  p.setProperty('TRIG_VER', TRIG_VER);
}

// ───────── 매일 갱신 (트리거 실행 함수) ─────────
// 월요일 기록은 확정으로 남기고, 화~일 기록은 최신 1개만 남긴다 (스냅샷 탭 용량 유지)
// 순서: 원본을 모두 읽음 → 원본 갱신 여부(fresh) 계산 → 모두 성공했을 때만 지난 임시 기록을 지움 → 오늘 기록 추가 → 분석·캐시
function dailySnapshot() {
  return withLock_('스냅샷 기록', () => runSnapshot_());
}

// 예전 주간 트리거·setup 호환용 이름. 지금은 dailySnapshot과 같다(월요일 = 확정, 그 밖 = 임시).
function weeklySnapshot() {
  return dailySnapshot();
}

// 스크립트 잠금: 트리거·메뉴가 겹쳐 같은 날 기록이 두 번 쌓이는 것을 막는다 (안에서 다시 부르면 그대로 실행)
let LOCK_DEPTH_ = 0;
function withLock_(name, fn) {
  if (LOCK_DEPTH_ > 0) return fn();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    try { logRows_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID), [[new Date(), name, 0, '건너뜀: 다른 기록 작업이 실행 중(잠금)']]); } catch (e) {}
    return null;
  }
  LOCK_DEPTH_++;
  try { return fn(); }
  finally { LOCK_DEPTH_--; lock.releaseLock(); }
}

// 확인용 실행 로그(2026-10-21): 「실행 로그」 최근 300줄을 작은 별도 시트에 복사 — 스냅샷 시트가 커서 드라이브 연결로 행을 못 읽어, Claude가 캡처 없이 결과를 확인하려고.
// 첫 탭에 [실행 시각, 단계, 줄 수, 상태]. 시트 ID는 스크립트 속성 LOG_MIRROR_ID(없으면 새로 만듦). 10분에 한 번까지
function logMirror_(force) {
  const p = PropertiesService.getScriptProperties(), now = Date.now();
  if (!force && now - Number(p.getProperty("LOG_MIRROR_AT") || 0) < 10 * 60 * 1000) return;
  p.setProperty("LOG_MIRROR_AT", String(now));
  const ss = SpreadsheetApp.openById(SS_ID), log = ss.getSheetByName(LOG);
  if (!log || log.getLastRow() < 2) return;
  const n = Math.min(300, log.getLastRow() - 1), rows = log.getRange(log.getLastRow() - n + 1, 1, n, 4).getDisplayValues().reverse();
  let id = p.getProperty("LOG_MIRROR_ID"), m = null;
  try { if (id) m = SpreadsheetApp.openById(id); } catch (e) { m = null; }
  if (!m) { m = SpreadsheetApp.create("SNS 보드 실행 로그(확인용)"); p.setProperty("LOG_MIRROR_ID", m.getId()); }
  const sh = m.getSheets()[0];
  sh.clearContents();
  sh.getRange(1, 1, rows.length + 1, 4).setValues([["실행 시각(최근 순)", "단계", "줄 수", "상태"]].concat(rows.map(r => r.map(x => String(x).slice(0, 20000)))));
}
function logRows_(ss, rows) {
  if (!rows || !rows.length) return;
  let log = ss.getSheetByName(LOG);
  if (!log) { ensureSheets_(ss); log = ss.getSheetByName(LOG); }
  log.getRange(log.getLastRow() + 1, 1, rows.length, 4).setValues(rows);
  try { alertNow_(rows); } catch (e) {}
}
// 바로 알림(2026-10-30 「메타 데이터 잃는 건 절대 금지」): 데이터가 끊기기 시작하는 오류는 밤 브리핑을 기다리지 않고 BRIEF_TO로 메일, 하루 1번까지(속성 ALERT_DAY)
// 메타 토큰 만료(code 190) · 유튜브 브랜드 계정 토큰 갱신 실패. 나머지 오류·경고는 밤 브리핑 「오늘 수집 오류」에 모음
const ALERT_RE = [[/code 190\b|토큰 만료·무효/, '메타 토큰 만료 — 인스타·hong·페이스북·메타 광고 수집이 멈춤'], [/브랜드 계정 토큰 갱신 실패/, '유튜브 브랜드 토큰 갱신 실패 — 유튜브 분석 값 수집이 멈춤']];
function alertNow_(rows) {
  const hit = rows.filter(r => ALERT_RE.some(a => a[0].test(String(r[3]))));
  if (!hit.length) return;
  const p = PropertiesService.getScriptProperties(), today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const to = String(p.getProperty('BRIEF_TO') || '').trim();
  if (!to || p.getProperty('ALERT_DAY') === today) return;
  const kinds = ALERT_RE.filter(a => hit.some(r => a[0].test(String(r[3])))).map(a => a[1]);
  const body = kinds.join('\n') + '\n\n실행 로그:\n' + hit.slice(0, 10).map(r => '· ' + String(r[1]) + ' — ' + String(r[3]).replace(/access_token=[^&\s"]+/g, 'access_token=…').slice(0, 200)).join('\n')
    + '\n\n메타 토큰은 비즈니스 설정에서 시스템 사용자 토큰을 다시 만들어 스크립트 속성 META_TOKEN에, 유튜브는 메뉴 「유튜브 분석 승인」으로 다시 승인해요.\n이미 시트에 있는 줄은 지우지 않아요. 오늘은 이 메일을 다시 보내지 않아요.\n' + BOARD_URL;
  MailApp.sendEmail({ to: to, subject: '[SNS 보드] 수집 중단 경고 · ' + kinds.map(k => k.split(' — ')[0]).join(' · '), body: body, name: 'SNS 성과 보드' });
  p.setProperty('ALERT_DAY', today);
}

// 요일(1=월 … 7=일). getDay()는 스크립트 프로젝트 시간대를 따르므로 TZ로 직접 계산한다
function weekday_(ymd) { return Number(Utilities.formatDate(new Date(ymd + 'T12:00:00+09:00'), TZ, 'u')); }
function isMonday_(ymd) { return weekday_(ymd) === 1; }

// 이번 주 임시 기록인가 (월요일 아님 · 최근 7일 안 · 오늘 아님)
function isProvisional_(d, today) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d !== today && d < today && d > shiftDate_(today, -7) && !isMonday_(d);
}

// 스냅샷 맨 아래부터: 오늘 기록 블록 [todayFrom, end), 그 위로 이어진 임시 기록 블록 [provFrom, todayFrom)
// col: A열 표시값(2행부터). 반환 인덱스는 col 기준(0 = 2행)
function scanTail_(col, today) {
  let i = col.length - 1;
  while (i >= 0 && col[i] === today) i--;
  const todayFrom = i + 1;
  const prov = [];
  while (i >= 0 && isProvisional_(col[i], today)) { if (prov.indexOf(col[i]) < 0) prov.push(col[i]); i--; }
  return { todayFrom: todayFrom, provFrom: i + 1, provDates: prov };
}

function runSnapshot_() {
  const t0 = Date.now();
  const ss = SpreadsheetApp.getActive();
  ensureSheets_(ss);
  const props = PropertiesService.getScriptProperties();
  props.setProperty(PROP_RUNNING, String(t0));
  props.deleteProperty(PROP_PENDING);
  try { clearResumeTriggers_(); } catch (e) {}
  // 응답 캐시는 여기서 비우지 않음(2026-10-30): 기록하는 몇 분 동안 보드는 앞 기록의 캐시를 그대로 받고, 마지막 cache 단계가 한 번에 바꿈
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const snap = ss.getSheetByName(SNAP);
  const logs = [];
  try {
    // 1) 원본 읽기 (아직 시트에 아무것도 쓰지 않음)
    const rows = [];
    const bySrc = [];
    const failed = [];
    SOURCES.forEach(src => {
      try {
        const byCh = readSource_(src, today);
        const chs = Object.keys(byCh);
        let total = 0;
        const part = [];
        chs.forEach(ch => {
          Object.keys(byCh[ch]).forEach(k => {
            const it = byCh[ch][k];
            part.push([today, ch, k, it.date, it.title, it.url]
              .concat(METRICS.map(m => it[m]))
              .concat([it.type, it.reach, it.engaged, it.avgSec, it.lengthSec]));
            total++;
          });
        });
        if (!total) throw new Error('읽은 콘텐츠가 0건');
        bySrc.push(byCh);
        Array.prototype.push.apply(rows, part);
        logs.push([new Date(), src.channel, total, src.bench ? '정상 (계정 ' + chs.length + '개)' : '정상']);
        if (src.channel === '유튜브' && YT_API_LOG_) logs.push([new Date(), '유튜브 API', YT_API_LOG_.n, YT_API_LOG_.msg]);
        if (src.bench && BENCH_API_LOG_.msg) logs.push([new Date(), '타대학 API', BENCH_API_LOG_.n, BENCH_API_LOG_.msg]);
        if (IG_API_LOG_[src.channel]) logs.push([new Date(), IG_CH[src.channel].log, IG_API_LOG_[src.channel].n, IG_API_LOG_[src.channel].msg]);
      } catch (e) {
        failed.push({ src: src, msg: e.message });
        logs.push([new Date(), src.channel, 0, '오류: ' + e.message]);
      }
    });
    // 2) 원본 갱신 여부(SM_OFF면 API 갱신 여부): 직전 기록 대비 값이 바뀐 게시물 수
    const last0 = snap.getLastRow();
    const col = last0 >= 2 ? snap.getRange(2, 1, last0 - 1, 1).getDisplayValues().map(r => r[0]) : [];
    try {
      const prevDate = col.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d < today).sort().pop() || '';
      let prevRows = [];
      if (prevDate) {
        let a = -1, b = -1;
        col.forEach((d, i) => { if (d === prevDate) { if (a < 0) a = i; b = i; } });
        prevRows = snap.getRange(a + 2, 1, b - a + 1, M0 + METRICS.length).getValues()
          .filter(r => fmtDate_(r[0]) === prevDate);
      }
      // 우리 채널 게시물 수가 직전 기록의 절반도 안 되면 읽기 실패로 봄(2026-10-30 「메타 데이터 잃는 건 절대 금지」)
      // — 원본 시트가 반쯤 비어 들어온 날 그 값으로 오늘·임시 기록을 바꾸거나 일별 합계·게시물 일별을 쌓지 않게
      const prevN = {};
      prevRows.forEach(r => { prevN[String(r[1])] = (prevN[String(r[1])] || 0) + 1; });
      SOURCES.filter(s => !s.bench && !failed.some(f => f.src === s)).forEach(s => {
        const i = bySrc.findIndex(b => b[s.channel]);
        if (i < 0) return;
        const n = Object.keys(bySrc[i][s.channel]).length, was = prevN[s.channel] || 0;
        if (was < 20 || n >= was * 0.5) return;
        const msg = '게시물 수가 직전 기록의 절반도 안 됨(' + was + ' → ' + n + ') — 읽기 실패로 보고 오늘 앞서 기록한 값·임시 기록을 그대로 둠';
        failed.push({ src: s, msg: msg });
        bySrc.splice(i, 1);
        const keep = rows.filter(r => r[1] !== s.channel);
        rows.length = 0; Array.prototype.push.apply(rows, keep);
        logs.push([new Date(), s.channel, n, '오류: ' + msg]);
      });
      const fresh = freshStats_(prevRows, bySrc, prevDate, today);
      failed.filter(f => !f.src.bench).forEach(f => { fresh[f.src.channel] = { changed: null, total: 0, latest: '', prev: prevDate, d: today, error: f.msg }; });
      props.setProperty(PROP_FRESH, JSON.stringify(fresh));
      Object.keys(fresh).forEach(ch => logs.push(freshLog_(ch, fresh[ch])));
    } catch (e) { logs.push([new Date(), freshStep_(), 0, '오류: ' + e.message]); }
    const allOk = failed.length === 0;
    const isFailedCh = ch => failed.some(f => f.src.bench ? ch.indexOf(BENCH_PREFIX) === 0 : ch === f.src.channel);

    // 3) 쓰기: 오늘 기존 기록 중 이번에 읽은 채널만 교체, 모든 원본이 성공했을 때만 지난 임시 기록 삭제
    const tail = scanTail_(col, today);
    const keepToday = [];
    if (tail.todayFrom < col.length) {
      snap.getRange(tail.todayFrom + 2, 1, col.length - tail.todayFrom, SNAP_HEADER.length).getValues()
        .forEach(r => { if (isFailedCh(String(r[1]))) keepToday.push(r); });
    }
    const clearFrom = allOk ? tail.provFrom : tail.todayFrom;
    if (clearFrom < col.length) snap.getRange(clearFrom + 2, 1, col.length - clearFrom, SNAP_HEADER.length).clearContent();
    const out = keepToday.concat(rows);
    if (out.length) snap.getRange(snap.getLastRow() + 1, 1, out.length, SNAP_HEADER.length).setValues(out);
    // 「계정 지표」의 같은 임시 기록일 줄은 여기서 지우지 않고, acct 단계가 오늘 줄을 쓴 채널만 지움(2026-10-30 — 예전엔 먼저 지워서 Supermetrics 탭 오류인 날 그 주 계정 기록이 사라졌음)
    if (allOk && tail.provDates.length) {
      logs.push([new Date(), '임시 기록 교체', 0, tail.provDates.join(', ') + ' → ' + today]);
    } else if (!allOk && tail.provDates.length) {
      logs.push([new Date(), '임시 기록 교체', 0, '보류: 원본 읽기 실패가 있어 ' + tail.provDates.join(', ') + ' 기록을 남겨 둠']);
    }
    if (keepToday.length) logs.push([new Date(), '스냅샷', keepToday.length, '읽기 실패 채널은 오늘 앞서 기록한 값 유지']);
    try { logs.push([new Date(), '게시 시각 넘기기', tsMidSave_(bySrc, today), '정상 — 이어서 실행에서 경과 시간·미디어 ID용']); } catch (e) {}
    logRows_(ss, logs.splice(0));

    // 4) 나머지 단계 (5분이 넘으면 멈추고 이어서 실행)
    runSteps_({ ss: ss, today: today, bySrc: bySrc, logs: logs, t0: t0, n: 0, provDel: allOk ? tail.provDates : [] }, SNAP_STEPS.slice());
  } finally {
    try { logRows_(ss, logs); } catch (e) {}
    props.deleteProperty(PROP_RUNNING);
  }
}

// prevRows: 직전 기록일의 스냅샷 행, bySrc: 이번에 읽은 원본 → { 채널(벤치 접두어 없음): {changed, total, latest, prev, d} }
// changed = 두 기록에 모두 있는 게시물 중 조회·좋아요·댓글·공유·저장 중 하나라도 바뀐 수, latest = 원본 최신 게시일
function freshStats_(prevRows, bySrc, prevDate, today) {
  const val = x => (x === '' || x === null || x === undefined || isNaN(Number(x))) ? null : Number(x);
  const prev = {};
  (prevRows || []).forEach(r => { prev[String(r[1]) + '§' + String(r[2])] = r; });
  const out = {};
  (bySrc || []).forEach(byCh => Object.keys(byCh).forEach(ch => {
    let changed = 0, total = 0, latest = '', liked = 0;
    Object.keys(byCh[ch]).forEach(k => {
      const it = byCh[ch][k];
      if (it.date && it.date > latest) latest = it.date;
      const p = prev[ch + '§' + k];
      if (!p) return;
      total++;
      if (val(it.likes) > 0) liked++;
      if (METRICS.some((m, i) => val(it[m]) !== val(p[M0 + i]))) changed++;
    });
    const name = ch.indexOf(BENCH_PREFIX) === 0 ? ch.slice(BENCH_PREFIX.length) : ch;
    out[name] = { changed: changed, total: total, latest: latest, prev: prevDate || '', d: today };
    // 타 대학이 좋아요를 숨기면(원광대) 조회는 주 1회 원본·좋아요는 늘 0이라 댓글만 바뀜 → 하루 사이 댓글이 그대로면 멈춘 게 아닌데 「미갱신」으로 보였음(2026-11-01 밤 메일). 미갱신 판정에서 뺌
    if (name !== ch && total >= 5 && !liked) out[name].hidden = 1;
    if (name !== ch && BENCH_API_OK_[name]) out[name].api = 1;
  }));
  return out;
}

// SM_OFF(2026-11-17~)에서는 원본 시트가 아니라 「직전 기록 + API」 값을 직전 기록과 비교 → 「API 갱신」(2026-12-03 담당자 「이름·문구만 고침」, 판정은 그대로)
const freshStep_ = () => smOff_() ? 'API 갱신' : '원본 갱신';
const srcKeep_ = () => smOff_() ? '직전 기록 값 사용' : '원본 시트 값 사용';
function freshLog_(ch, f) {
  const step = freshStep_() + '·' + ch;
  if (f.error) return [new Date(), step, 0, '오류: ' + f.error];
  const stale = f.total >= 5 && f.changed === 0 && !f.hidden && !f.api;
  const msg = (stale ? (smOff_() ? '경고: API 값 안 바뀜(자료 멈춤) — ' : '경고: 원본 미갱신 — ') : '정상 — ') + (f.hidden ? '좋아요 비공개라 댓글만 비교 · ' : '')+ (f.api && !f.changed ? '타대학 API로 받아 그대로여도 정상 · ' : '') + '바뀐 게시물 ' + f.changed + '/' + f.total +
    (f.prev ? ' (비교 ' + f.prev + ')' : ' (첫 기록)') + ' · 최신 게시 ' + (f.latest || '없음');
  return [new Date(), step, f.changed, msg];
}

function loadFresh_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(PROP_FRESH) || '{}'); } catch (e) { return {}; }
}

// ───────── 기록 뒤 단계 (시간 초과 시 다음 실행에서 이어 받음) ─────────
const SNAP_STEPS = ['acct', 'meta', 'igx', 'yta', 'ytb', 'hreel', 'igm', 'hong', 'fb', 'pday', 'tags', 'daily', 'age', 'build', 'cache'];
const STEP_FN = {
  acct: x => {
    try { accountSnapshot_(x.ss, x.today, x.logs, x.provDel || []); } catch (e) { x.logs.push([new Date(), '계정 지표', 0, '오류: ' + e.message]); }
  },
  meta: x => {
    try { metaStep_(x.ss, x.today, x.logs); } catch (e) { x.logs.push([new Date(), '메타 광고 API', 0, '오류: ' + e.message]); }
  },
  igx: x => {
    try { igxStep_(x.ss, x.today, x.logs); } catch (e) { x.logs.push([new Date(), '인스타 추가 수집', 0, '오류: ' + e.message]); }
  },
  yta: x => {
    try { ytaStep_(x.ss, x.today, x.logs); } catch (e) { x.logs.push([new Date(), '유튜브 추가 수집', 0, '오류: ' + e.message]); }
  },
  ytb: x => {
    try { ytbStep_(x.ss, x.today, x.logs); } catch (e) { x.logs.push([new Date(), '타대학 유튜브', 0, '오류: ' + String(e.message).slice(0, 120)]); }
  },
  hreel: x => {
    try { hreelStep_(x.ss, x.today, x.logs); } catch (e) { x.logs.push([new Date(), HREEL_SHEET, 0, '오류: ' + String(e.message).slice(0, 120)]); }
  },
  igm: x => {
    try { igmStep_(x.ss, x.today, x.logs); } catch (e) { x.logs.push([new Date(), '인스타 게시물 추가', 0, '오류: ' + e.message]); }
  },
  hong: x => {
    try { hongPostsStep_(x.ss, x.logs); } catch (e) { x.logs.push([new Date(), HONG_POSTS, 0, '오류: ' + e.message]); }
    try { officialPostsStep_(x.ss, x.logs); } catch (e) { x.logs.push([new Date(), OFF_IG_POSTS, 0, '오류: ' + e.message]); }
  },
  fb: x => {
    try { fbStep_(x.ss, x.today, x.logs); } catch (e) { x.logs.push([new Date(), '페이스북', 0, '오류: ' + e.message]); }
  },
  pday: x => {
    try { postDailyStep_(x); } catch (e) { x.logs.push([new Date(), PDAY_SHEET, 0, '오류: ' + e.message]); }
  },
  tags: x => {
    try { const b = stepBySrc_(x, true); saveTags_(x.ss, b, x.today); x.logs.push([new Date(), '태그', b.length, '정상']); }
    catch (e) { x.logs.push([new Date(), '태그', 0, '오류: ' + e.message]); }
  },
  daily: x => {
    try { const n = saveDailyTotals_(x.ss, stepBySrc_(x, false), x.today); x.logs.push([new Date(), '일별 합계', n, '정상']); }
    catch (e) { x.logs.push([new Date(), '일별 합계', 0, '오류: ' + e.message]); }
  },
  age: x => {
    try { const n = saveAgeViews_(x.ss, stepBySrc_(x, false), x.today, new Date(x.t0)); x.logs.push([new Date(), '게시 후 조회', n, '정상']); }
    catch (e) { x.logs.push([new Date(), '게시 후 조회', 0, '오류: ' + e.message]); }
  },
  build: x => {
    try { buildAll(); } catch (e) { x.logs.push([new Date(), '분석 탭', 0, '오류: ' + e.message]); }
  },
  // 보드 응답을 한 번 만들어 「일별 합계」의 광고 등 뺀 값(I~N열)을 쓰고, 분석(part) 캐시를 비운 뒤 기본 응답 캐시를 새것으로 바꿈
  // (2026-10-30: 기록 시작 때 비우던 것을 여기로 — 실패하면 비워서 다음 doGet이 새로 계산)
  cache: x => {
    try {
      const D = buildDashboardData_();
      try { const n = saveDailyClean_(x.ss, D, x.today); x.logs.push([new Date(), '일별 합계(광고 등 뺌)', n, '정상']); }
      catch (e) { x.logs.push([new Date(), '일별 합계(광고 등 뺌)', 0, '오류: ' + e.message]); }
      try { const n = pairSync_(x.ss, D.items); if (n) x.logs.push([new Date(), '릴스·쇼츠 짝', n, '정상']); } catch (e) { x.logs.push([new Date(), '릴스·쇼츠 짝', 0, '오류: ' + e.message]); }
      try { CacheService.getScriptCache().removeAll(['part:yt:meta', 'part:ig:meta', 'part:ytb:meta', 'part:hreel:meta', 'part:pair:meta']); } catch (e) {}
      const r = cachePut_(JSON.stringify(D));
      x.logs.push([new Date(), '응답 캐시', r.n, '정상 (' + Math.round(r.raw / 1024) + 'KB → 압축 ' + Math.round(r.bytes / 1024) + 'KB)']);
    } catch (e) { dropCache_(); x.logs.push([new Date(), '응답 캐시', 0, '오류: ' + e.message]); }
  },
};

function runSteps_(ctx, steps) {
  for (let i = 0; i < steps.length; i++) {
    if (Date.now() - ctx.t0 > TIME_LIMIT_MS) {
      const rest = steps.slice(i);
      const again = ctx.n < RESUME_MAX;
      if (again) savePending_(ctx.today, rest, ctx.n + 1);
      else dropCache_(); // 마지막 cache 단계까지 못 가면 앞 기록의 캐시를 6시간 들고 있지 않게 비움(다음 doGet이 지금 시트로 계산)
      ctx.logs.push([new Date(), '시간 초과', 0, '경고: 실행 ' + Math.round((Date.now() - ctx.t0) / 1000) + '초 — 남은 단계 ' + rest.join(', ') +
        (again ? ' 는 1분 뒤 이어서 실행' : ' 는 이어서 실행 한도(' + RESUME_MAX + '번)를 넘어 다음 정기 실행으로 넘김')]);
      return false;
    }
    STEP_FN[steps[i]](ctx);
  }
  return true;
}

// 단계에 쓸 원본: 이번 실행에서 읽은 것 → 없으면(이어서 실행) 태그는 원본을 다시 읽고, 합계·나이는 스냅샷 기록으로
function stepBySrc_(ctx, needFull) {
  if (ctx.bySrc) return ctx.bySrc;
  if (needFull) {
    const b = [];
    SOURCES.forEach(src => { try { b.push(readSource_(src, ctx.today)); } catch (e) { ctx.logs.push([new Date(), src.channel, 0, '오류(이어서 실행): ' + e.message]); } });
    return b;
  }
  if (!ctx.snapBySrc) {
    const snap = ctx.ss.getSheetByName(SNAP);
    const last = snap.getLastRow();
    const col = last >= 2 ? snap.getRange(2, 1, last - 1, 1).getDisplayValues().map(r => r[0]) : [];
    const t = scanTail_(col, ctx.today);
    const byCh = {};
    if (t.todayFrom < col.length) snap.getRange(t.todayFrom + 2, 1, col.length - t.todayFrom, SNAP_HEADER.length).getValues().forEach(r => {
      const ch = String(r[1]), k = String(r[2]); if (!ch || !k) return;
      const it = { date: fmtDate_(r[C.date]), reach: r[C.reach], url: String(r[C.url] || '') }; // 도달·주소는 「게시물 일별」용
      METRICS.forEach((m, i) => { it[m] = r[M0 + i]; });
      (byCh[ch] = byCh[ch] || {})[k] = it;
    });
    tsMidAttach_(byCh, ctx.today);
    ctx.snapBySrc = [byCh];
  }
  return ctx.snapBySrc;
}

// 게시 시각·미디어 ID 넘기기(2026-11-16): 「게시물 일별」·「게시 후 조회」는 거의 늘 시간 초과 뒤 「이어서 실행」에서 돌고, 그때는 스냅샷 탭에서 다시 읽어
// it.ts·it.mid가 없었음 → 경과 시간 열·인스타 미디어 ID(조회 속도 sp 연결)가 늘 비었음. 첫 실행에서 읽은 값을 캐시(6시간)에 두고 이어서 실행이 붙임
const TSMID_DAYS = 120; // 「게시물 일별」 90일·「게시 후 조회」 20일보다 넉넉히
function tsMidSave_(bySrc, today) {
  const m = {}, from = shiftDate_(today, -TSMID_DAYS);
  (bySrc || []).forEach(byCh => Object.keys(byCh).forEach(ch => {
    if (OWN_CHANNELS.indexOf(ch) < 0) return;
    Object.keys(byCh[ch]).forEach(k => { const it = byCh[ch][k]; if ((it.ts || it.mid) && it.date >= from) m[ch + '§' + k] = [String(it.mid || ''), String(it.ts || '')]; });
  }));
  try { CacheService.getScriptCache().put('TSMID', JSON.stringify({ d: today, m: m }), 21600); } catch (e) {}
  return Object.keys(m).length;
}
function tsMidAttach_(byCh, today) {
  let o = null;
  try { o = JSON.parse(CacheService.getScriptCache().get('TSMID') || 'null'); } catch (e) {}
  if (!o || o.d !== today || !o.m) return 0;
  let n = 0;
  Object.keys(byCh).forEach(ch => Object.keys(byCh[ch]).forEach(k => {
    const v = o.m[ch + '§' + k], it = byCh[ch][k]; if (!v) return;
    if (v[0] && !it.mid) it.mid = v[0];
    if (v[1] && !it.ts) it.ts = v[1];
    n++;
  }));
  return n;
}

function savePending_(date, steps, n) {
  PropertiesService.getScriptProperties().setProperty(PROP_PENDING, JSON.stringify({ date: date, steps: steps, n: n }));
  clearResumeTriggers_();
  ScriptApp.newTrigger('resumeSnapshot').timeBased().after(60 * 1000).create();
}

function clearResumeTriggers_() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'resumeSnapshot').forEach(t => ScriptApp.deleteTrigger(t));
}

// 시간 초과로 남은 단계 이어서 실행 (savePending_이 만든 1회용 트리거가 부름)
function resumeSnapshot() {
  try { clearResumeTriggers_(); } catch (e) {}
  return withLock_('이어서 실행', () => {
    const props = PropertiesService.getScriptProperties();
    let p = null;
    try { p = JSON.parse(props.getProperty(PROP_PENDING) || 'null'); } catch (e) {}
    props.deleteProperty(PROP_PENDING);
    if (!p || !p.steps || !p.steps.length) return;
    const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
    const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    if (p.date !== today) { dropCache_(); logRows_(ss, [[new Date(), '이어서 실행', 0, '건너뜀: ' + p.date + ' 기록의 남은 단계(다음 정기 실행이 다시 계산)']]); return; }
    props.setProperty(PROP_RUNNING, String(Date.now()));
    const ctx = { ss: ss, today: today, bySrc: null, logs: [[new Date(), '이어서 실행', p.n, p.steps.join(', ')]], t0: Date.now(), n: p.n };
    try { runSteps_(ctx, p.steps.filter(s => STEP_FN[s])); }
    finally { try { logRows_(ss, ctx.logs); } catch (e) {} props.deleteProperty(PROP_RUNNING); }
  });
}

// ───────── 원본 읽기 ─────────
// 반환: { 채널명: { 콘텐츠키: item } }
// 같은 원본 시트(퍼블릭 원본: hong·벤치마크)는 한 실행에서 한 번만 읽음
const SRC_VALUES_ = {};
// ───────── Supermetrics 전환(2026-11-07, 구독 12-01 만료): 스크립트 속성 SM_OFF = on 이면 원본 시트 대신 「직전 기록 + API」로 기록 ─────────
//  · 직전 기록을 기준으로 삼아 키·2024년 전 영상의 기간 값·API에 없는 게시물(보관·비공개)의 마지막 값이 그대로 이어짐
//  · 꺼져 있으면 지금과 똑같음. 켜기 전에는 shadowBase_가 같은 경로를 돌려 실제 기록과 비교만 함(SM_FORCE_)
let SM_FORCE_ = null;
const SM_BASE_ = {}, SM_NEWMAP_ = [];
let SM_KEYMAP_ = null;
const smOff_ = () => SM_FORCE_ ? true : PropertiesService.getScriptProperties().getProperty('SM_OFF') === 'on';
function smTurn_(on) {
  const p = PropertiesService.getScriptProperties();
  if (on) p.setProperty('SM_OFF', 'on'); else p.deleteProperty('SM_OFF');
  logRows_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID), [[new Date(), 'Supermetrics 전환', 0, on ? 'SM_OFF 켬: 다음 기록부터 직전 기록 + API' : 'SM_OFF 끔: 다음 기록부터 원본 시트']]);
}
function smTurnOn() { smTurn_(true); }
function smTurnOff() { smTurn_(false); }
function smBaseAll_(today, strict) {
  const ck = strict ? 'b' : 'e';
  if (SM_BASE_[ck]) return SM_BASE_[ck];
  const snap = (SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID)).getSheetByName(SNAP), last = snap.getLastRow();
  if (last < 2) throw new Error('기준 기록 없음');
  const col = snap.getRange(2, 1, last - 1, 1).getDisplayValues().map(r => r[0]);
  // 오늘(strict면 뺌)·임시·월요일 확정이 함께 있으므로 최근 기록일 3개를 읽고, 채널마다 그중 가장 최근 날짜를 씀
  const dates = Array.from(new Set(col)).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && (strict ? d < today : d <= today)).sort().slice(-3);
  if (!dates.length) throw new Error('기준 기록 없음');
  const from = col.findIndex(d => dates.indexOf(d) >= 0);
  const rows = snap.getRange(from + 2, 1, col.length - from, SNAP_HEADER.length).getValues();
  const latest = {}, all = {};
  rows.forEach(r => { const d = fmtDate_(r[0]), ch = String(r[1]); if (ch && dates.indexOf(d) >= 0 && (!latest[ch] || d > latest[ch])) latest[ch] = d; });
  rows.forEach(r => {
    const ch = String(r[1]), k = String(r[2]);
    if (!ch || !k || fmtDate_(r[0]) !== latest[ch]) return;
    const title = String(r[C.title]);
    const it = { date: fmtDate_(r[C.date]), title: title, url: String(r[C.url] || ''), full: title, desc: '', baseOnly: true,
      type: String(r[C.type] || ''), reach: r[C.reach], engaged: r[C.engaged], avgSec: r[C.avgSec], lengthSec: r[C.lengthSec] };
    METRICS.forEach((m, i) => { it[m] = r[M0 + i]; });
    (all[ch] = all[ch] || {})[k] = it;
  });
  return SM_BASE_[ck] = all;
}
function smBase_(src, today, strict) {
  const all = smBaseAll_(today, strict), out = {};
  const cutoff = src.maxDays ? shiftDate_(today, -src.maxDays) : '';
  Object.keys(all).forEach(ch => {
    if (src.bench ? ch.indexOf(BENCH_PREFIX) !== 0 : ch !== src.channel) return;
    Object.keys(all[ch]).forEach(k => {
      if (cutoff && all[ch][k].date && all[ch][k].date < cutoff) return;
      (out[ch] = out[ch] || {})[k] = Object.assign({}, all[ch][k]); // 덮어쓰기가 기준을 건드리지 않게 복사
    });
  });
  return out;
}
// API 게시물 ↔ 기록 키: 저장된 연결(「API 키 대응」) → 캡션·날짜 → 같은 캡션 키. 게시 뒤 캡션을 고쳐도 같은 줄로 이어지게
function igMatchKeyed_(ch, media, chName, today) {
  if (!SM_KEYMAP_) {
    SM_KEYMAP_ = {};
    const km = (SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID)).getSheetByName(KEYMAP_SHEET);
    if (km && km.getLastRow() > 1) km.getRange(2, 1, km.getLastRow() - 1, 3).getValues().forEach(r => { (SM_KEYMAP_[String(r[0])] = SM_KEYMAP_[String(r[0])] || {})[String(r[1])] = String(r[2]); });
  }
  const map = SM_KEYMAP_[chName] || {}, byId = {}, used = {}, rest = {};
  media.forEach(a => { const k = map[a.id]; if (k && ch[k] && !used[k]) { byId[a.id] = k; used[k] = 1; } });
  Object.keys(ch).forEach(k => { if (!used[k]) rest[k] = ch[k]; });
  const mt = igMatch_(rest, media.filter(a => !byId[a.id]));
  Object.keys(mt.byId).forEach(id => { byId[id] = mt.byId[id]; used[mt.byId[id]] = 1; });
  media.forEach(a => { if (byId[a.id]) return; const k = capKey_(a.date, a.caption); if (ch[k] && !used[k]) { byId[a.id] = k; used[k] = 1; } });
  Object.keys(byId).forEach(id => { if (map[id] !== byId[id]) { SM_NEWMAP_.push([chName, id, byId[id], today]); map[id] = byId[id]; SM_KEYMAP_[chName] = map; } });
  return { byId: byId, amb: mt.amb, sameDay: mt.sameDay, offDay: mt.offDay, dateOnly: mt.dateOnly };
}
// 타 대학 릴스 조회(SM_OFF): 메타 API가 안 주므로 「호남권 릴스」 탭(Apify, 주 1회)의 재생으로 채움. 게시물 코드로 연결, 값을 낮추지 않음, 탭에 없는 릴스는 마지막 값 유지(2026-11-07 담당자 결정)
function hreelViews_() {
  const sh = (SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID)).getSheetByName(HREEL_SHEET), o = {};
  if (!sh || sh.getLastRow() < 2) return o;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(r => {
    const c = String(r[0]).trim(), v = r[5];
    if (c && v !== '' && !isNaN(Number(v))) o[c] = Math.max(o[c] || 0, Number(v));
  });
  return o;
}
function smOverlay_(src, out, today, cutoff) {
  if (src.channel === '유튜브') ytOverlay_(out, today);
  if (IG_CH[src.channel]) igOverlay_(out, today, src.channel);
  if (src.bench) benchOverlay_(out, today, cutoff);
}
function readSource_(src, today) {
  if (smOff_() && !src.sheet) {
    const out = smBase_(src, today, !!SM_FORCE_);
    smOverlay_(src, out, today, src.maxDays ? shiftDate_(today, -src.maxDays) : '');
    if (SM_NEWMAP_.length) igxUpsert_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID), KEYMAP_SHEET, ['채널', 'API ID', '콘텐츠키', '기록일'], [0, 1], SM_NEWMAP_.splice(0));
    return out;
  }
  const ck = src.id + '|' + (src.sheet || '') + '|' + (src.needDisplay ? 1 : 0);
  let got = SRC_VALUES_[ck];
  if (!got) {
    const ss = SpreadsheetApp.openById(src.id);
    const sh = ss.getSheetByName(src.sheet || '시트1') || ss.getSheets()[0];
    const rng = sh.getDataRange();
    got = { values: rng.getValues(), disp: src.needDisplay ? rng.getDisplayValues() : null };
    if (!src.sheet) SRC_VALUES_[ck] = got; // _hist_ 탭(importHistory)은 저장하지 않음
  }
  const values = got.values;
  const disp = got.disp;
  if (values.length < 2) throw new Error('데이터 없음');

  const header = values[0].map(h => String(h).trim());
  const anchors = [];
  header.forEach((h, i) => { if (src.anchor.indexOf(h) >= 0) anchors.push(i); });
  if (!anchors.length) {
    // Supermetrics 인증 만료 등으로 A1에 오류 문구가 찍힌 경우
    throw new Error('헤더 없음 — ' + String(values[0][0]).slice(0, 100));
  }
  const starts = anchors.slice();
  starts[0] = 0;
  const cutoff = src.maxDays ? shiftDate_(today, -src.maxDays) : '';

  const out = {};
  starts.forEach((start, b) => {
    const end = b + 1 < starts.length ? starts[b + 1] : header.length;
    const find = names => {
      for (const n of names) {
        const i = header.indexOf(n, start);
        if (i >= 0 && i < end) return i;
      }
      return -1;
    };
    const idx = {};
    Object.keys(src.fields).forEach(f => { idx[f] = find(src.fields[f]); });
    const fIdx = src.filter ? find([src.filter.col]) : -1;
    if (src.filter && fIdx < 0) return;
    if (src.bench && idx.user < 0) return;

    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      const get = f => (idx[f] >= 0 ? row[idx[f]] : '');
      if (src.filter && String(row[fIdx]).trim() !== src.filter.value) continue;

      let channel = src.channel;
      if (src.bench) {
        const u = String(get('user')).trim();
        if (!u || (src.skipUsers || []).indexOf(u) >= 0) continue;
        channel = BENCH_PREFIX + u;
      }

      const date = idx.date >= 0 ? fmtDate_(row[idx.date]) : '';
      const title = String(get('title'));
      const url = String(get('url')).trim();
      if (!date && !title && !url) continue;
      if (cutoff && date && date < cutoff) continue;

      const key = src.keyFn(date, title, url);
      if (!key) continue;

      const item = { date: date, title: cut_(title.replace(/\s+/g, ' ').trim(), 80), url: url, full: title, desc: idx.desc >= 0 ? String(row[idx.desc] || '') : '' };
      NUMF.forEach(m => { item[m] = idx[m] >= 0 ? num_(row[idx[m]]) : ''; });
      item.lengthSec = (idx.length >= 0 && disp) ? parseDur_(disp[r][idx.length]) : '';
      item.type = src.typeFn
        ? src.typeFn(String(get('type')).trim(), String(get('mediaType')).trim(), item)
        : '';

      out[channel] = out[channel] || {};
      const prev = out[channel][key];
      if (!prev) { out[channel][key] = item; continue; }
      // 키 중복 시 누적값이 큰 쪽 유지
      NUMF.forEach(m => {
        if (item[m] !== '' && (prev[m] === '' || item[m] > prev[m])) prev[m] = item[m];
      });
      if (!prev.lengthSec && item.lengthSec) prev.lengthSec = item.lengthSec;
      if (!prev.type && item.type) prev.type = item.type;
    }
  });
  if (!src.sheet) smOverlay_(src, out, today, cutoff);
  return out;
}

// ───────── 계정 단위 지표 (Supermetrics 탭 → 계정 지표 누적) ─────────
// provDel: 이번 기록이 교체한 임시 기록일 — 그 채널 오늘 줄을 쓴 뒤에만 그 날짜 줄을 지움(쓰기 전에 실패하면 옛 줄이 남음)
function accountSnapshot_(ss, today, logs, provDel) {
  const acc = ss.getSheetByName(ACCOUNT);
  ACCOUNT_SOURCES.forEach(a => {
    const name = '계정·' + a.channel;
    const api = smOff_();
    const src = api ? null : ss.getSheetByName(a.tab);
    if (!api && !src) { logs.push([new Date(), name, 0, '대기: 「' + a.tab + '」 탭 없음']); return; }
    const v = api ? acctFromApi_(ss, a.channel, today) : src.getDataRange().getValues();
    if (!v) { logs.push([new Date(), name, 0, '오류: API 일별 탭에 값이 없어 오늘 줄을 쓰지 않음']); return; } // 빈 값으로 덮지 않음
    if (v.length < 2 || /^error/i.test(String(v[0][0]))) {
      logs.push([new Date(), name, 0, '오류: ' + String(v[0][0]).slice(0, 100)]);
      return;
    }
    // 가로형(1행 지표명 / 2행 값) · 세로형(A열 지표명 / B열 값) 모두 지원
    const vertical = v[0].length === 2 && v[0][1] !== '' && !isNaN(Number(v[0][1]));
    const hdr = vertical ? v.map(r => String(r[0]).trim()) : v[0].map(h => String(h).trim());
    // Supermetrics 오류 문구(예: 유튜브 「Channel total subscribers」의 "Can't be calculated… ALLOW_SUM_UNIQUE")는 '수집 오류'로 기록
    // (응답에서는 숫자가 아니라 m에서 빠지고, acct[].e 에 지표 이름이 들어감)
    const errCols = [];
    const data = (vertical ? v.map(r => r[1]) : v[1])
      .map((x, j) => {
        if (typeof x === 'string' && (x.length > 40 || /can'?t be calculated|ALLOW_SUM_UNIQUE|^#?error/i.test(x))) {
          // 유튜브 구독자는 Supermetrics가 기간 합으로 못 세는 날이 많아 유튜브 API 값으로 채움(2026-10-30 「오류 체크」)
          if (a.channel === '유튜브' && /subscribers/i.test(hdr[j] || '')) { try { return Number(ytaGet_('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true').items[0].statistics.subscriberCount); } catch (e) {} }
          errCols.push(hdr[j] || ('열' + (j + 1))); return ACCT_ERR;
        }
        return x;
      });

    // 헤더 병합 (새 지표가 생기면 열 추가)
    const lastCol = Math.max(acc.getLastColumn(), 2);
    let head = acc.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    hdr.forEach(h => { if (h && head.indexOf(h) < 0) head.push(h); });
    acc.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');

    const row = head.map((h, i) => {
      if (i === 0) return today;
      if (i === 1) return a.channel;
      const j = hdr.indexOf(h);
      return j >= 0 ? data[j] : '';
    });

    // 같은 날·같은 채널 행이 있으면 덮어쓰기
    const last = acc.getLastRow();
    let target = last + 1;
    if (last >= 2) {
      const keys = acc.getRange(2, 1, last - 1, 2).getDisplayValues();
      for (let i = keys.length - 1; i >= 0; i--) {
        if (keys[i][0] === today && keys[i][1] === a.channel) { target = i + 2; break; }
      }
    }
    acc.getRange(target, 1, 1, head.length).setValues([row]);
    if (provDel && provDel.length) {
      const kd = acc.getRange(2, 1, acc.getLastRow() - 1, 2).getDisplayValues();
      for (let i = kd.length - 1; i >= 0; i--) if (kd[i][1] === a.channel && provDel.indexOf(kd[i][0]) >= 0) acc.deleteRow(i + 2);
    }
    logs.push([new Date(), name, 1, errCols.length ? '정상 · 경고: 수집 오류 지표 — ' + errCols.join(', ') : '정상']);
  });
}

// SM_OFF일 때 계정 지표: API 일별 탭 → [머리글, 값]. 기간은 Supermetrics 쿼리와 같은 지난주 월~일(유튜브 비교로 확인)
// 보드가 읽는 지표만 만든다. Profile views·Profile reach·평균 시청률은 읽는 곳이 없고 API와 뜻이 달라 이어 쓰지 않음(값은 일별 탭에 있음)
function acctFromApi_(ss, channel, today) {
  const wd = weekday_(today), from = shiftDate_(today, -(wd - 1) - 7), to = shiftDate_(from, 6);
  const read = (name, dc) => { const sh = ss.getSheetByName(name); return sh && sh.getLastRow() > 1 ? sh.getDataRange().getValues().slice(1).map(r => { r[dc] = fmtDate_(r[dc]); return r; }) : []; };
  const isNum = x => x !== '' && x != null && !isNaN(Number(x));
  const sum = (R, dc, vc) => { let s = 0, n = 0; R.forEach(r => { if (r[dc] >= from && r[dc] <= to && isNum(r[vc])) { s += Number(r[vc]); n++; } }); return n ? s : null; };
  const H = [], V = [];
  const add = (h, x) => { if (x != null && x !== '') { H.push(h); V.push(x); } };
  if (channel === '인스타그램') {
    const IG = read(IGX_DAY_SHEET, 1).filter(r => String(r[0]) === channel);
    const f = IG.filter(r => r[1] <= today && isNum(r[2])).sort((p, q) => p[1] < q[1] ? -1 : 1).pop();
    if (!f) return null;
    add('Profile followers', Number(f[2]));
    add('New followers', sum(IG, 1, 5));
  } else {
    const YT = read('유튜브 채널 일별', 0);
    const g = sum(YT, 0, 4);
    if (g == null) return null;
    add('Gained subscribers', g);
    add('Lost subscribers', sum(YT, 0, 5));
    add('Video views', sum(YT, 0, 1));
    add('Estimated minutes watched', sum(YT, 0, 2));
    try { add('Channel total subscribers', Number(ytaGet_('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true').items[0].statistics.subscriberCount)); } catch (e) {}
  }
  return [H, V];
}

// ───────── 분석 탭 ─────────
function buildAll() {
  return withLock_('분석 탭', () => buildAll_());
}
function buildAll_() {
  const ss = SpreadsheetApp.getActive();
  ensureSheets_(ss);
  const byCh = loadSnap_(ss);
  buildWeekly_(ss, byCh);
  buildTypeSummary_(ss, byCh);
  buildBench_(ss, byCh);
}

// 채널 → 기록일 → 콘텐츠키 → 행
function loadSnap_(ss) {
  const data = ss.getSheetByName(SNAP).getDataRange().getValues().slice(1);
  const byCh = {};
  data.forEach(r => {
    while (r.length < SNAP_HEADER.length) r.push('');
    const d = String(r[0]), ch = String(r[1]), k = String(r[2]);
    if (!d || !ch || !k) return;
    byCh[ch] = byCh[ch] || {};
    byCh[ch][d] = byCh[ch][d] || {};
    byCh[ch][d][k] = r;
  });
  return byCh;
}

// 한 채널의 최신 기록일 vs 직전 기록일 비교
function compareChannel_(chData) {
  if (!chData) return null;
  const dates = Object.keys(chData).sort();
  const cur = dates[dates.length - 1];
  const prev = dates.length > 1 ? dates[dates.length - 2] : null;
  const curMap = chData[cur];
  const prevMap = prev ? chData[prev] : null;
  const list = Object.keys(curMap).map(k => {
    const c = curMap[k];
    const p = prevMap ? prevMap[k] : null;
    const inc = METRICS.map((m, i) => {
      const cv = c[M0 + i];
      if (cv === '' || cv === null) return '';
      if (!prev) return '';
      if (!p) return cv;               // 직전 기록 이후 새로 올라온 콘텐츠
      const pv = p[M0 + i];
      return pv === '' ? '' : cv - pv;
    });
    const note = !prev ? '첫 기록(다음 주부터 비교)' : (!p ? '신규 — 게시 후 누적' : '');
    return {
      c: c, p: p, inc: inc, isNew: !!(prev && !p), note: note,
      period: prev ? prev + ' → ' + cur : cur,
      rate: i => (p && inc[i] !== '' && Number(p[M0 + i]) > 0) ? inc[i] / p[M0 + i] : '',
    };
  });
  return { cur: cur, prev: prev, list: list };
}

function buildWeekly_(ss, byCh) {
  WEEKLY_TABS.forEach(cfg => {
    const cmp = compareChannel_(byCh[cfg.channel]);
    const header = cfg.cols.map(c => c.h);
    const vi = header.indexOf('조회수 증가'), ci = header.indexOf('현재 조회수');
    const out = cmp ? cmp.list.map(x => cfg.cols.map(col => {
      const v = col.v(x);
      return (v === undefined || v === null) ? '' : v;
    })) : [];
    const key = r => (r[vi] === '' ? -Infinity : r[vi]);
    out.sort((a, b) => (key(b) - key(a)) || (Number(b[ci]) - Number(a[ci])));
    writeTable_(ss.getSheetByName(cfg.tab), header, out, cfg.cols.map(c => c.f || null));
  });
}

function buildTypeSummary_(ss, byCh) {
  const header = ['채널', '유형', '콘텐츠 수', '신규 콘텐츠', '조회수 증가 합계', '콘텐츠당 조회수 증가',
    '좋아요 증가 합계', '평균 현재 조회수', '평균 참여율(인스타)', '평균 시청 완료율(유튜브)', '비교 기간'];
  const fmts = [null, null, '#,##0', '#,##0', '#,##0', '#,##0', '#,##0', '#,##0', '0.0%', '0.0%', null];
  const out = [];
  WEEKLY_TABS.forEach(cfg => {
    const cmp = compareChannel_(byCh[cfg.channel]);
    if (!cmp) return;
    const g = {};
    cmp.list.forEach(x => {
      const t = x.c[C.type] || '(미분류)';
      const s = g[t] = g[t] || { n: 0, nNew: 0, vSum: 0, vN: 0, lSum: 0, cur: 0, eng: [], comp: [] };
      s.n++;
      if (x.isNew) s.nNew++;
      if (x.inc[0] !== '') { s.vSum += Number(x.inc[0]); s.vN++; }
      if (x.inc[1] !== '') s.lSum += Number(x.inc[1]);
      s.cur += Number(x.c[C.views]) || 0;
      const e = igEngagement_(x.c); if (e !== '') s.eng.push(e);
      const cp = ratio_(x.c[C.avgSec], x.c[C.lengthSec]); if (cp !== '') s.comp.push(cp);
    });
    Object.keys(g).forEach(t => {
      const s = g[t];
      out.push([cfg.channel, t, s.n, s.nNew,
        s.vN ? s.vSum : '', s.vN ? s.vSum / s.vN : '',
        s.vN ? s.lSum : '', s.cur / s.n,
        cfg.channel === '인스타그램' ? avg_(s.eng) : '',
        cfg.channel === '유튜브' ? avg_(s.comp) : '',
        cmp.prev ? cmp.prev + ' → ' + cmp.cur : cmp.cur]);
    });
  });
  // 채널 순서 유지, 채널 안에서는 조회수 증가 합계(없으면 평균 조회수) 순
  const order = WEEKLY_TABS.map(c => c.channel);
  out.sort((a, b) => (order.indexOf(a[0]) - order.indexOf(b[0]))
    || ((b[4] === '' ? b[7] : b[4]) - (a[4] === '' ? a[7] : a[4])));
  writeTable_(ss.getSheetByName(TYPE_SUMMARY), header, out, fmts);
}

function buildBench_(ss, byCh) {
  const sh = ss.getSheetByName(BENCH);
  if (sh.getFilter()) sh.getFilter().remove();
  sh.clear();

  const chs = Object.keys(byCh).filter(ch => ch.indexOf(BENCH_PREFIX) === 0);
  OUR_ACCOUNTS.forEach(u => { if (byCh[u]) chs.push(u); });
  const label = ch => {
    const u = ch.indexOf(BENCH_PREFIX) === 0 ? ch.slice(BENCH_PREFIX.length) : ch;
    return OUR_ACCOUNTS.indexOf(u) >= 0 ? u + ' (우리)' : u;
  };

  const summary = [];
  const top = [];
  chs.forEach(ch => {
    const cmp = compareChannel_(byCh[ch]);
    if (!cmp) return;
    const cut180 = shiftDate_(cmp.cur, -BENCH_DAYS);
    const cut7 = shiftDate_(cmp.cur, -7);
    const list = cmp.list.filter(x => String(x.c[C.date]) >= cut180);
    if (!list.length) return;
    let n7 = 0, likeInc = '', comInc = '', viewInc = '', likes = 0, coms = 0;
    const add = (acc, v) => (v === '' ? acc : (acc === '' ? 0 : acc) + Number(v));
    list.forEach(x => {
      if (String(x.c[C.date]) >= cut7) n7++;
      likeInc = add(likeInc, x.inc[1]);
      comInc = add(comInc, x.inc[2]);
      viewInc = add(viewInc, x.inc[0]);
      likes += Number(x.c[C.likes]) || 0;
      coms += Number(x.c[C.comments]) || 0;
      top.push([label(ch), x.c[C.date], x.c[C.type], x.c[C.title],
        x.inc[1], x.inc[0], x.c[C.likes], x.c[C.views]]);
    });
    summary.push([label(ch), list.length, n7, likeInc, comInc, viewInc,
      likes / list.length, coms / list.length,
      cmp.prev ? cmp.prev + ' → ' + cmp.cur : cmp.cur]);
  });

  const sKey = r => (r[3] === '' ? r[6] : r[3]);
  summary.sort((a, b) => sKey(b) - sKey(a));
  const tKey = r => (r[4] === '' ? Number(r[6]) || 0 : r[4]);
  top.sort((a, b) => tKey(b) - tKey(a));
  const top20 = top.slice(0, 20);

  const sHead = ['계정', '최근 180일 게시물', '최근 7일 신규 게시물', '좋아요 증가 합계', '댓글 증가 합계',
    '릴스 조회 증가 합계', '게시물당 평균 좋아요', '게시물당 평균 댓글', '비교 기간'];
  const tHead = ['계정', '게시일', '유형', '캡션', '좋아요 증가', '릴스 조회 증가', '현재 좋아요', '현재 릴스 조회'];

  sh.getRange(1, 1).setValue('계정별 요약 — 최근 ' + BENCH_DAYS + '일 게시물 기준 (좋아요 증가 순)').setFontWeight('bold');
  sh.getRange(2, 1, 1, sHead.length).setValues([sHead]).setFontWeight('bold').setBackground('#f1f3f4');
  if (summary.length) {
    sh.getRange(3, 1, summary.length, sHead.length).setValues(summary);
    sh.getRange(3, 2, summary.length, 7).setNumberFormat('#,##0');
  }
  const t0 = 3 + summary.length + 2;
  sh.getRange(t0, 1).setValue('이번 주 TOP 20 콘텐츠 (좋아요 증가 순, 첫 기록 주에는 현재 좋아요 순)').setFontWeight('bold');
  sh.getRange(t0 + 1, 1, 1, tHead.length).setValues([tHead]).setFontWeight('bold').setBackground('#f1f3f4');
  if (top20.length) {
    sh.getRange(t0 + 2, 1, top20.length, tHead.length).setValues(top20);
    sh.getRange(t0 + 2, 5, top20.length, 4).setNumberFormat('#,##0');
  }
  sh.setFrozenRows(0);
}

// ───────── 유틸 ─────────
function writeTable_(sh, header, rows, fmts) {
  if (sh.getFilter()) sh.getFilter().remove();
  sh.clearContents();
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
  if (rows.length) {
    const n = rows.length;
    sh.getRange(2, 1, n, header.length).setValues(rows);
    fmts.forEach((f, i) => { if (f) sh.getRange(2, i + 1, n, 1).setNumberFormat(f); });
    sh.getRange(1, 1, n + 1, header.length).createFilter();
  }
  sh.setFrozenRows(1);
}
// 쌓는 탭 다시 쓰기(2026-10-30 「메타 데이터 잃는 건 절대 금지」): 2행부터 rows를 먼저 쓰고, 예전 줄이 더 많았을 때만 남는 아래 줄을 비움.
// 예전엔 먼저 비우고 썼다 → 그 사이 실행이 끊기면(6분 한도·시트 오류) 탭이 빈 채로 남았음
function putRows_(sh, rows, width) {
  const old = Math.max(sh.getLastRow() - 1, 0);
  if (rows.length) sh.getRange(2, 1, rows.length, width).setValues(rows);
  if (old > rows.length) sh.getRange(rows.length + 2, 1, old - rows.length, width).clearContent();
}
// 열 머리글이 바뀐 탭(2026-10-30): 예전 igxUpsert_는 탭을 통째로 비웠다 → 옛 줄을 지우지 않고 옮김
//  · 끝에 열만 더해졌으면 머리글만 바꿈 · 옛 열 이름이 새 머리글에 다 있으면 이름으로 열을 맞춰 다시 씀
//  · 그 밖(열이 빠지거나 이름이 바뀜)은 옛 탭을 「<이름> (옛 열 yyyy-MM-dd HHmm)」으로 남기고 새 탭을 만듦
function headMove_(ss, sh, name, head, was) {
  was = was.slice();
  while (was.length && !was[was.length - 1]) was.pop();
  if (was.length <= head.length && was.every((h, i) => h === head[i])) { sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); return sh; }
  const map = was.map(h => h ? head.indexOf(h) : -1);
  if (map.every(j => j >= 0) && new Set(map).size === map.length) {
    const n = sh.getLastRow() - 1;
    const rows = (n > 0 ? sh.getRange(2, 1, n, was.length).getValues() : []).map(r => { const o = head.map(() => ''); map.forEach((j, i) => { o[j] = r[i]; }); return o; });
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    putRows_(sh, rows, head.length);
    return sh;
  }
  sh.setName(name + ' (옛 열 ' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HHmm') + ')');
  const nw = ss.insertSheet(name);
  nw.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  nw.setFrozenRows(1);
  return nw;
}

function ensureSheets_(ss) {
  let snap = ss.getSheetByName(SNAP);
  if (!snap) {
    const def = ss.getSheetByName('시트1') || ss.getSheetByName('Sheet1');
    snap = (def && def.getLastRow() === 0) ? def.setName(SNAP) : ss.insertSheet(SNAP);
  }
  if (snap.getLastRow() === 0 || snap.getLastColumn() < SNAP_HEADER.length) {
    snap.getRange(1, 1, 1, SNAP_HEADER.length).setValues([SNAP_HEADER]).setFontWeight('bold');
    snap.setFrozenRows(1);
    snap.getRange('A:F').setNumberFormat('@'); // 날짜·캡션을 텍스트로 고정
    snap.getRange('G:K').setNumberFormat('#,##0');
    snap.getRange('L:L').setNumberFormat('@');
    snap.getRange('M:P').setNumberFormat('#,##0');
  }
  WEEKLY_TABS.forEach(cfg => { if (!ss.getSheetByName(cfg.tab)) ss.insertSheet(cfg.tab); });
  [TYPE_SUMMARY, BENCH].forEach(n => { if (!ss.getSheetByName(n)) ss.insertSheet(n); });
  let acc = ss.getSheetByName(ACCOUNT);
  if (!acc) {
    acc = ss.insertSheet(ACCOUNT);
    acc.getRange(1, 1, 1, 2).setValues([['기록일', '채널']]).setFontWeight('bold');
    acc.setFrozenRows(1);
    acc.getRange('A:B').setNumberFormat('@');
  }
  const legacy = ss.getSheetByName(LEGACY_WEEKLY);
  if (legacy) ss.deleteSheet(legacy);
  let log = ss.getSheetByName(LOG);
  if (!log) {
    log = ss.insertSheet(LOG);
    log.getRange(1, 1, 1, 4).setValues([['실행 시각', '채널', '기록 행수', '상태']]).setFontWeight('bold');
    log.setFrozenRows(1);
    log.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');
  }
}

function clearDate_(sh, date) {
  const last = sh.getLastRow();
  if (last < 2) return;
  const col = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
  let first = -1;
  for (let i = col.length - 1; i >= 0; i--) {
    if (col[i][0] === date) first = i; else break;
  }
  if (first >= 0) sh.getRange(first + 2, 1, col.length - first, SNAP_HEADER.length).clearContent();
}

function typeLabel_(product, media) {
  const p = String(product || '').toUpperCase(), m = String(media || '').toUpperCase();
  if (p === 'REELS') return '릴스';
  if (p === 'STORY') return '스토리';
  if (m === 'CAROUSEL_ALBUM') return '캐러셀';
  if (m === 'IMAGE') return '이미지';
  if (m === 'VIDEO') return p === 'FEED' ? '영상' : '릴스/영상';
  return product || media || '';
}

function lengthBucket_(sec) {
  if (sec === '' || sec === null || sec === undefined) return '';
  if (sec <= 60) return '1분 이하';
  if (sec <= 180) return '1~3분';
  if (sec <= 600) return '3~10분';
  return '10분 초과';
}

function igEngagement_(c) {
  const reach = Number(c[C.reach]);
  if (!(reach > 0)) return '';
  const sum = [C.likes, C.comments, C.shares, C.saves].reduce((a, i) => a + (Number(c[i]) || 0), 0);
  return sum / reach;
}

function ratio_(a, b) {
  if (a === '' || a === null || b === '' || b === null) return '';
  const nb = Number(b);
  return nb > 0 ? Number(a) / nb : '';
}

function avg_(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : '';
}

function parseDur_(s) {
  const parts = String(s || '').trim().split(':');
  if (parts.length < 2) return '';
  let sec = 0;
  for (const p of parts) {
    const n = Number(p);
    if (isNaN(n)) return '';
    sec = sec * 60 + n;
  }
  return sec;
}

function shiftDate_(ymd, days) {
  const d = new Date(ymd + 'T12:00:00+09:00');
  d.setDate(d.getDate() + days);
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}

function capKey_(d, t) {
  const c = String(t || '').replace(/\s+/g, '').slice(0, 40);
  return (d || c) ? d + '|' + c : '';
}

function num_(v) {
  if (typeof v === 'number') return v;
  const s = String(v).replace(/[,\s]/g, '');
  if (!s) return 0;
  const n = Number(s);
  return isNaN(n) ? 0 : n;
}

function fmtDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v || '').trim().slice(0, 10);
}

// ───────── 게시 후 1·3·7일 시점 조회 (「게시 후 조회」 탭) ─────────
// 같은 나이에서 비교하려고, 게시물이 1·3·7일째가 됐을 때의 조회를 한 번만 적어 둔다.
// 원본이 안 바뀐 채널(staleChs_)은 어제 값 그대로라 건너뛴다 → 「경과일」에 실제 나이를 같이 기록.
// (2026-10-30 주말 건너뛰기 없앰: 인스타·hong·유튜브는 API로 주말에도 값이 바뀜. 요일이 아니라 실제로 안 바뀐 채널만 뺌)
// 경과 시간(K~M열, 2026-10-30): 게시 시각을 아는 게시물(인스타·hong·유튜브 API)은 「게시 시각 → 기록 시각」 시간으로 나이를 셈.
//  · 1일 = 올린 지 24시간이 지난 첫 기록(예전 날짜 차이로는 23시에 올린 게시물이 다음 날 08시 = 9시간째도 「1일」이었음)
//  · 경과 열(E·G·I)은 그대로 「온전히 지난 날 수」, 시간 열이 빈 칸은 예전처럼 날짜 차이로 센 값 → 두 뜻을 시간 열로 가를 수 있음
//  · 같은 칸에서 시간 기준 값은 날짜 차이 값으로 덮지 않고, 날짜 차이 값은 시간 기준 값이 오면 바꿈
const AGE_SHEET = '게시 후 조회';
// 14일 열·출처 열(2026-11-16 담당자 「진행해」): 앞 13열 위치는 그대로 두고 끝에 더함. 출처 = 「분석 API 3·7·14일」처럼 유튜브 분석 API 일별 합으로 채운 칸
const AGE_HEADER = ['채널', '콘텐츠키', '게시일', '1일 조회', '1일 경과', '3일 조회', '3일 경과', '7일 조회', '7일 경과', '갱신일', '1일 시간', '3일 시간', '7일 시간',
  '14일 조회', '14일 경과', '14일 시간', '출처'];
const AGE_WIN = [[1, 2], [3, 6], [7, 10], [14, 20]]; // [최소, 최대] 경과일
const AGE_VC = [3, 5, 7, 13], AGE_HC = [10, 11, 12, 15], AGE_SRC = 16; // 구간별 조회 열·시간 열(경과 = 조회 열 + 1), 출처 열
function ageSheet_(ss) {
  let sh = ss.getSheetByName(AGE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(AGE_SHEET);
    sh.setFrozenRows(1);
  }
  wideHead_(sh, AGE_HEADER);
  return sh;
}
// 머리글을 끝까지 맞춤(열을 끝에 더한 탭) — 열이 모자라면 늘림
function wideHead_(sh, head) {
  if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
  if (sh.getLastColumn() < head.length || sh.getLastRow() === 0) sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
}
// obs: [[채널, 키, 게시일, 조회, 기록일, 경과 시간(모르면 null)], ...] → 탭에 반영. 반환: 새로 채운 칸 수
// opt.fill = 처음부터 비어 있던 칸만 채움(과거 채우기: 실제로 기록한 값은 덮지 않음), opt.src = 채운 칸을 「출처」 열에 적을 이름
function mergeAgeViews_(ss, obs, opt) {
  opt = opt || {};
  const sh = ageSheet_(ss);
  const W = AGE_HEADER.length, map = {}, order = [];
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, W).getValues().forEach(r => {
    const k = r[0] + '§' + r[1]; if (!map[k]) order.push(k); map[k] = r.map((x, j) => j === 2 ? fmtDate_(x) : j === 9 ? fmtDate_(x) : x);
  });
  const blank = x => x === '' || x === null || x === undefined;
  const was = {}; // 처음 값이 있던 칸(opt.fill일 때 건드리지 않음)
  if (opt.fill) Object.keys(map).forEach(k => AGE_VC.forEach((c, j) => { if (!blank(map[k][c])) was[k + '|' + j] = 1; }));
  const srcOf = {}; // 키 → 이번에 opt.src로 채운 구간
  let n = 0;
  obs.forEach(o => {
    const ch = o[0], key = o[1], posted = fmtDate_(o[2]), views = o[3] === '' || o[3] == null ? null : num_(o[3]), day = fmtDate_(o[4]);
    if (OWN_CHANNELS.indexOf(ch) < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(posted) || views == null) return;
    const hrs = o[5] == null || o[5] === '' || isNaN(Number(o[5])) ? null : Number(o[5]);
    const age = hrs != null ? Math.floor(hrs / 24) : Math.round((new Date(day + 'T00:00:00Z') - new Date(posted + 'T00:00:00Z')) / 864e5);
    const k = ch + '§' + key;
    let r = map[k];
    AGE_WIN.forEach((w, j) => {
      if (age < w[0] || age > w[1]) return;
      if (opt.fill && was[k + '|' + j]) return;
      if (!r) { r = map[k] = AGE_HEADER.map(() => ''); r[0] = ch; r[1] = key; r[2] = posted; r[9] = day; order.push(k); }
      const c = AGE_VC[j], hc = AGE_HC[j], oldH = blank(r[hc]) ? null : Number(r[hc]);
      // 같은 구간에서는 목표 나이(최소값)에 가장 가까운 관측을 남김. 시간 기준 > 날짜 차이
      let take;
      if (blank(r[c])) take = true;
      else if (hrs != null && oldH == null) take = true;
      else if (hrs == null && oldH != null) take = false;
      else if (hrs != null) take = Math.abs(hrs - w[0] * 24) < Math.abs(oldH - w[0] * 24);
      else take = Math.abs(age - w[0]) < Math.abs(Number(r[c + 1]) - w[0]);
      if (take) {
        if (blank(r[c])) n++;
        r[c] = views; r[c + 1] = age; r[hc] = hrs == null ? '' : Math.round(hrs * 10) / 10; r[9] = day;
        (srcOf[k] = srcOf[k] || {})[j] = opt.src ? 1 : -1; // -1 = 기록 값으로 바뀐 칸(출처 표시에서 뺌)
      }
    });
  });
  // 출처: 이번에 채운 구간을 기존 표시와 합쳐 「분석 API 1·3·7·14일」로
  Object.keys(srcOf).forEach(k => {
    const r = map[k], old = String(r[AGE_SRC] || ''), m = old.match(/^(.*) (\d+(?:·\d+)*)일$/), had = m ? m[2].split('·') : [];
    if (!m && !opt.src) return;
    const days = AGE_WIN.map(w => String(w[0])).filter((d, j) => srcOf[k][j] === 1 || (srcOf[k][j] !== -1 && had.indexOf(d) >= 0));
    r[AGE_SRC] = days.length ? (opt.src || m[1]) + ' ' + days.join('·') + '일' : '';
  });
  putRows_(sh, order.map(k => { const r = map[k]; while (r.length < W) r.push(''); return r.slice(0, W); }), W);
  return n;
}
// at: 이번 기록이 값을 받은 시각(경과 시간 계산용). 게시 시각(it.ts)은 인스타·유튜브 API로 받은 게시물에만 있음
function saveAgeViews_(ss, bySrc, today, at) {
  if (!ss.getSheetByName(AGE_SHEET)) backfillAgeViews(); // 처음 한 번: 기존 스냅샷 기록으로 채움
  const stale = staleChs_(), obs = [], t = at instanceof Date ? at.getTime() : Date.now();
  bySrc.forEach(byCh => Object.keys(byCh).forEach(ch => {
    if (stale[ch]) return;
    Object.keys(byCh[ch]).forEach(k => {
      const it = byCh[ch][k], ts = it.ts ? new Date(it.ts).getTime() : NaN;
      obs.push([ch, k, it.date, it.views, today, isNaN(ts) || ts > t ? null : (t - ts) / 36e5]);
    });
  }));
  return mergeAgeViews_(ss, obs);
}
// 원본이 안 바뀐 채널 {채널: 1} — 이번 기록의 원본 갱신 여부(FRESH)에서 두 기록에 모두 있는 게시물 5개 이상인데 값이 하나도 안 바뀐 채널(벤치는 「벤치·계정」 이름으로)
function staleChs_() {
  const f = loadFresh_(), out = {};
  Object.keys(f).forEach(c => { const x = f[c]; if (x && x.total >= 5 && x.changed === 0 && !x.hidden && !x.api) { out[c] = 1; out[BENCH_PREFIX + c] = 1; } });
  return out;
}
// 한 번만: 「스냅샷」 탭에 이미 있는 기록으로 채우기 (메뉴·편집기에서 실행)
function backfillAgeViews() {
  return withLock_('게시 후 조회 다시 채우기', () => { const n = backfillAgeViews_(); dropCache_(); return n; });
}
function backfillAgeViews_() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const v = ss.getSheetByName(SNAP).getDataRange().getValues().slice(1);
  const obs = v.filter(r => r[0] && r[1]).map(r => [String(r[1]), String(r[2]), r[C.date], r[C.views], r[0]]);
  return mergeAgeViews_(ss, obs);
}
function loadAgeViews_(ss) {
  const sh = ss.getSheetByName(AGE_SHEET), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  // [조회, 경과일, 경과 시간(모르면 null), 분석 API로 채운 칸이면 1] × 1·3·7·14일 — 보드·ana.js는 앞 두 값만 씀
  const W = Math.min(AGE_HEADER.length, sh.getLastColumn());
  sh.getRange(2, 1, sh.getLastRow() - 1, W).getValues().forEach(r => {
    const src = String(r[AGE_SRC] || '').match(/(\d+(?:·\d+)*)일$/), sd = src ? src[1].split('·') : [];
    const g = j => { const c = AGE_VC[j], h = r[AGE_HC[j]]; if (c >= W || r[c] === '' || r[c] === null) return null;
      return [Number(r[c]), Number(r[c + 1]), h === '' || h == null ? null : Number(h), sd.indexOf(String(AGE_WIN[j][0])) >= 0 ? 1 : 0]; };
    out[r[0] + '§' + r[1]] = AGE_WIN.map((w, j) => g(j));
  });
  return out;
}

// ───────── 일별 합계 (「일별 합계」 탭) ─────────
// 「스냅샷」 탭은 용량 때문에 화~일 기록을 최신 1개만 남긴다 → 채널별 합계만 매일 따로 남겨 일별 증가를 볼 수 있게 함
// 원본이 안 바뀐 채널(staleChs_)은 그날 줄을 쓰지 않음 → 다음 날 값 − 그 전 기록 = 며칠치(2026-10-30 주말 건너뛰기 대신, 인스타·hong·유튜브는 API로 주말에도 바뀜)
// I~N열 「광고 등 뺌」(2026-10-30): 광고 집행·유튜브 일부 공개·비공개·「태그 수정」 제외 게시물을 뺀 합계. 보드 응답을 만드는 cache 단계가 씀(saveDailyClean_)
//  · 새 열로 따로 둔 이유: A~H(전체 합계)는 지금까지와 같은 뜻으로 남기고, 뺀 값은 쓰기 시작한 날부터만 있음 → 보드가 두 값을 한 증가 안에서 섞지 않게 이어 붙임(app.js prep)
const DAILY_SHEET = '일별 합계';
const DAILY_HEADER = ['기록일', '채널', '게시물 수', '조회수', '좋아요', '댓글', '공유', '저장'];
const DAILY_CLEAN = ['게시물 수(광고 등 뺌)', '조회수(광고 등 뺌)', '좋아요(광고 등 뺌)', '댓글(광고 등 뺌)', '공유(광고 등 뺌)', '저장(광고 등 뺌)'];
const DAILY_ALL = DAILY_HEADER.concat(DAILY_CLEAN);
function dailySheet_(ss) {
  let sh = ss.getSheetByName(DAILY_SHEET);
  if (!sh) { sh = ss.insertSheet(DAILY_SHEET); sh.setFrozenRows(1); }
  wideHead_(sh, DAILY_ALL);
  return sh;
}
// rows: [[기록일, 채널, 콘텐츠키, 조회, 좋아요, 댓글, 공유, 저장], ...] → 날짜·채널별 합계로 탭에 반영(같은 날짜는 A~H를 덮어쓰고 I~N은 그대로)
function mergeDailyTotals_(ss, rows) {
  const sh = dailySheet_(ss), W = DAILY_ALL.length;
  const agg = {};
  rows.forEach(r => {
    const d = fmtDate_(r[0]), ch = String(r[1]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !ch) return;
    const k = d + '§' + ch, a = agg[k] || (agg[k] = [d, ch, 0, 0, 0, 0, 0, 0]);
    a[2]++;
    for (let j = 0; j < 5; j++) { const v = r[3 + j]; if (v !== '' && v != null && !isNaN(Number(v))) a[3 + j] += Number(v); }
  });
  const keep = [], ext = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, W).getValues().forEach(r => {
    const k = fmtDate_(r[0]) + '§' + r[1];
    if (!agg[k]) keep.push([fmtDate_(r[0])].concat(r.slice(1))); else ext[k] = r.slice(DAILY_HEADER.length);
  });
  const blank = DAILY_CLEAN.map(() => '');
  const out = keep.concat(Object.keys(agg).map(k => agg[k].concat(ext[k] || blank))).sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : String(x[1]).localeCompare(String(y[1])));
  putRows_(sh, out, W);
  return Object.keys(agg).length;
}
function saveDailyTotals_(ss, bySrc, today) {
  if (!ss.getSheetByName(DAILY_SHEET)) backfillDailyTotals();
  const stale = staleChs_(), rows = [];
  bySrc.forEach(byCh => Object.keys(byCh).forEach(ch => {
    if (stale[ch]) return;
    Object.keys(byCh[ch]).forEach(k => { const it = byCh[ch][k]; rows.push([today, ch, k].concat(METRICS.map(m => it[m]))); });
  }));
  return mergeDailyTotals_(ss, rows);
}
// 보드 응답(D)으로 오늘 우리 채널 줄의 I~N열을 채움: D.items는 이미 「태그 수정」 제외·유튜브 일부 공개·비공개를 뺐고, 여기서 광고 표시(it.ad)를 더 뺌
// 오늘 A~H 줄이 있는 채널만(원본이 안 바뀌어 건너뛴 채널은 쓰지 않음). 반환: 채운 줄 수
function saveDailyClean_(ss, D, today) {
  const di = (D && D.dates || []).indexOf(today);
  if (di < 0) return 0;
  const agg = {};
  (D.items || []).forEach(it => {
    if (OWN_CHANNELS.indexOf(it.c) < 0 || it.ad || !it.h || !it.h[di]) return;
    const a = agg[it.c] || (agg[it.c] = [0, 0, 0, 0, 0, 0]);
    a[0]++;
    for (let j = 0; j < 5; j++) { const v = it.h[di][j]; if (v != null) a[1 + j] += v; }
  });
  const sh = dailySheet_(ss);
  if (sh.getLastRow() < 2) return 0;
  let n = 0;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach((r, i) => {
    const a = agg[String(r[1])];
    if (fmtDate_(r[0]) !== today || !a) return;
    sh.getRange(i + 2, DAILY_HEADER.length + 1, 1, DAILY_CLEAN.length).setValues([a]);
    n++;
  });
  // 캐시에 넣을 D에도 같은 값을 넣음(2026-12-08): D.daily는 이 함수보다 먼저 시트에서 읽혀 오늘 줄 I~N이 직전 기록 값이었음
  // → 「이번 주 늘어난 조회」가 직전 기록 뒤에 올린 게시물을 빼고 계산됨(12-07 +2,342 표시, 실제 +18,689)
  (D.daily || []).forEach(r => { const a = agg[String(r[1])]; if (r[0] === today && a) for (let j = 0; j < a.length; j++) r[DAILY_HEADER.length + j] = a[j]; });
  return n;
}
// 한 번만: 「스냅샷」 탭의 기록일별로 합계 채우기
function backfillDailyTotals() {
  return withLock_('일별 합계 다시 채우기', () => { const n = backfillDailyTotals_(); dropCache_(); return n; });
}
function backfillDailyTotals_() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const v = ss.getSheetByName(SNAP).getDataRange().getValues().slice(1).filter(r => r[0] && r[1]);
  return mergeDailyTotals_(ss, v.map(r => [r[0], r[1], r[2]].concat([0, 1, 2, 3, 4].map(j => r[M0 + j]))));
}
// 팔로워 일별(최근 400일): 타 대학(「타대학 일별」 [날짜, 계정, 팔로워…]) + 우리 계정(IGX_DAY_SHEET [채널, 날짜, 팔로워…])
function loadFollowers_(ss) {
  const out = [], from = shiftDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), -400);
  const ymd = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10);
  const b = ss.getSheetByName('타대학 일별');
  if (b && b.getLastRow() > 1) b.getRange(2, 1, b.getLastRow() - 1, 3).getValues().forEach(r => { const d = ymd(r[0]), n = Number(r[2]); if (d >= from && n > 0) out.push([d, String(r[1]).trim(), n]); });
  const o = ss.getSheetByName(IGX_DAY_SHEET);
  if (o && o.getLastRow() > 1) o.getRange(2, 1, o.getLastRow() - 1, 3).getValues().forEach(r => { const d = ymd(r[1]), n = Number(r[2]); if (d >= from && n > 0) out.push([d, String(r[0]).trim(), n]); });
  return out.sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
}
function loadDailyTotals_(ss) {
  const sh = ss.getSheetByName(DAILY_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  // [기록일, 채널, 게시물 수, 조회, 좋아요, 댓글, 공유, 저장, 같은 6개(광고 등 뺌, 없으면 null)]
  return sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(DAILY_ALL.length, Math.max(sh.getLastColumn(), DAILY_HEADER.length))).getValues().map(r => {
    const raw = String(r[1]); const ch = raw.indexOf(BENCH_PREFIX) === 0 ? raw.slice(BENCH_PREFIX.length) : raw;
    return [fmtDate_(r[0]), ch].concat(r.slice(2).map(x => x === '' ? null : Number(x)));
  });
}

// ───────── 게시물 일별 (「게시물 일별」 탭, 2026-10-30) ─────────
// 「스냅샷」은 화~일 기록을 최신 1개만 남겨 게시물마다 날짜별 값이 사라짐 → 최근 90일에 올린 우리 게시물 값을 하루 1줄씩 쌓는다(지우지 않음)
//  · 키 = 날짜 + 채널 + 게시물 키(「스냅샷」 콘텐츠키, 페이스북은 게시물 ID). 채널마다 그날 처음 받은 값 한 번만 덧붙임(PDAY_DONE) → 하루 간격이 일정하고 탭을 다시 읽지 않음
//  · 미디어 ID·주소 = 나중에 게시물 키를 바꿀 때 쓸 대응표(인스타·hong = 메타 미디어 ID·게시물 주소, 유튜브 = 영상 ID). 키 자체는 바꾸지 않음
//  · 원본이 안 바뀐 채널(staleChs_)은 어제 값 그대로라 쓰지 않음. 페이스북은 오늘 「페이스북 게시물」에서 다시 받은 줄만(fb 단계 뒤)
//  · 셀: 13열 × 하루 약 150개 ≈ 1년 70만 칸
const PDAY_SHEET = '게시물 일별';
const PDAY_HEAD = ['날짜', '채널', '게시물 키', '게시일', '조회', '좋아요', '댓글', '공유', '저장', '도달', '미디어 ID', '주소', '기록 시각'];
const PDAY_DAYS = 90;
function postDailyStep_(x) {
  const p = PropertiesService.getScriptProperties(), today = x.today, from = shiftDate_(today, -PDAY_DAYS);
  const done = {};
  try { const o = JSON.parse(p.getProperty('PDAY_DONE') || '{}'); if (o.d === today) (o.ch || []).forEach(c => { done[c] = 1; }); } catch (e) {}
  const stale = staleChs_(), stamp = Utilities.formatDate(new Date(), TZ, 'HH:mm'), rows = [], got = {}, skip = [];
  const v_ = v => v === '' || v == null || isNaN(Number(v)) ? '' : Number(v);
  const ymd = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10);
  stepBySrc_(x, false).forEach(byCh => Object.keys(byCh).forEach(ch => {
    if (OWN_CHANNELS.indexOf(ch) < 0 || done[ch]) return;
    if (stale[ch]) { if (skip.indexOf(ch) < 0) skip.push(ch); return; }
    Object.keys(byCh[ch]).forEach(k => {
      const it = byCh[ch][k];
      if (!it.date || it.date < from) return;
      const yt = ch === '유튜브' && k.indexOf('yt:') === 0;
      rows.push([today, ch, k, it.date, v_(it.views), v_(it.likes), v_(it.comments), v_(it.shares), v_(it.saves), v_(it.reach),
        yt ? k.slice(3) : String(it.mid || ''), yt ? '' : igPermalink_(it.url), stamp]);
      got[ch] = 1;
    });
  }));
  if (!done['페이스북']) {
    const fs = x.ss.getSheetByName(FB_POST_SHEET);
    if (fs && fs.getLastRow() > 1) fs.getRange(2, 1, fs.getLastRow() - 1, FB_POST_HEAD.length).getValues().forEach(r => {
      const d = ymd(r[1]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < from || ymd(r[13]) !== today) return;
      rows.push([today, '페이스북', String(r[0]), d, v_(r[8]), v_(r[5]), v_(r[6]), v_(r[7]), '', v_(r[9]), String(r[0]), String(r[3] || ''), stamp]);
      got['페이스북'] = 1;
    });
  }
  if (rows.length) {
    let sh = x.ss.getSheetByName(PDAY_SHEET);
    if (!sh) { sh = x.ss.insertSheet(PDAY_SHEET); sh.getRange(1, 1, 1, PDAY_HEAD.length).setValues([PDAY_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); }
    const at = sh.getLastRow() + 1;
    sh.getRange(at, 1, rows.length, 4).setNumberFormat('@');  // 날짜·채널·키·게시일은 글자로
    sh.getRange(at, 11, rows.length, 3).setNumberFormat('@'); // 미디어 ID(17자리 넘음)·주소·기록 시각
    sh.getRange(at, 1, rows.length, PDAY_HEAD.length).setValues(rows);
    Object.keys(got).forEach(c => { done[c] = 1; });
    p.setProperty('PDAY_DONE', JSON.stringify({ d: today, ch: Object.keys(done) }));
  }
  x.logs.push([new Date(), PDAY_SHEET, rows.length, '정상 — ' + (Object.keys(got).join('·') || '새로 쓸 채널 없음(오늘 이미 씀)') + (skip.length ? ' · 원본이 안 바뀌어 건너뜀: ' + skip.join(', ') : '')]);
}

// ───────── 대시보드용 데이터 API (GitHub Pages에서 JSONP로 읽음) ─────────
const SS_ID = '1WshbvV-foluKpVu79vdZ75BBfH-ycME_nPe0RcJuwr4';

// ───────── 보드 접근: 사람별 접속 키 (2026-10-18) ─────────
// 「보드 접근」 탭 [이름, 키, 사용, 메모, 만든 날, 마지막 접속, 접속 수, 접속 링크]
//  · 이름만 적으면 키·접속 링크가 생김(탭을 고칠 때 바로, 또는 메뉴 「보드 접속 키 만들기」)
//  · 줄을 지우거나 사용을 X로 바꾸면 그 사람만 막힘(탭을 고치면 바로, 늦어도 5분 안)
//  · 키는 이 탭에만 있음(저장소·코드에 넣지 않음)
const ACCESS_SHEET = '보드 접근';
const ACCESS_HEAD = ['이름', '키', '사용', '메모', '만든 날', '마지막 접속', '접속 수', '접속 링크'];
const BOARD_URL = 'https://kukhyoun-max.github.io/sns-board/';
const ACCESS_CACHE = 'acc:keys';
const accessSS_ = () => SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
const newKey_ = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 24);
// 탭이 없으면 만들고(담당자·분석 스크립트 두 줄), 키가 빈 줄에 키·사용·만든 날·링크를 채움
function accessFill_(ss) {
  let sh = ss.getSheetByName(ACCESS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ACCESS_SHEET);
    sh.getRange(1, 1, 1, ACCESS_HEAD.length).setValues([ACCESS_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, 2, 4).setValues([['담당자', '', 'O', ''], ['분석 스크립트', '', 'O', 'run_all.sh가 성과 JSON을 받을 때 씀']]);
  }
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  const v = sh.getRange(2, 1, n, ACCESS_HEAD.length).getValues();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  let made = 0;
  v.forEach(r => {
    if (!String(r[0]).trim()) return;
    if (!String(r[1]).trim()) { r[1] = newKey_(); r[4] = today; made++; }
    if (!String(r[2]).trim()) r[2] = 'O';
    r[7] = BOARD_URL + '#k=' + String(r[1]).trim();
  });
  sh.getRange(2, 1, n, ACCESS_HEAD.length).setValues(v);
  CacheService.getScriptCache().remove(ACCESS_CACHE);
  return made;
}
// 메뉴: 보드 접속 키 만들기
function makeBoardKeys() {
  const ss = accessSS_();
  const made = accessFill_(ss);
  try { ss.toast(made ? '접속 키 ' + made + '개를 만들었어요. 「접속 링크」 열을 그 사람에게 보내 주세요.' : '새로 만들 키가 없어요. 이름을 적은 줄에만 키가 생겨요.', '보드 접근'); } catch (e) {}
}
// 기한 있는 링크(2026-10-27 「내일 저녁까지는 누구나 들어올 수 있는 링크」): 메모에 「만료 yyyy-MM-dd HH:mm」이 있으면 그 시각부터 막힘
const ACCESS_TEMP = { name: '총장 보고 임시 링크', until: '2026-10-28 22:00' };
const accessUntil_ = memo => { const m = String(memo).match(/만료\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2})/); return m ? new Date(m[1].replace(' ', 'T') + ':00+09:00').getTime() : null; };
// 임시 링크 줄이 없고 기한 전이면 한 번 만들고, 링크는 실행 로그(→ 확인용 시트)에 남김
function accessTemp_(sh) {
  if (!sh || Date.now() >= accessUntil_('만료 ' + ACCESS_TEMP.until)) return;
  if (sh.getLastRow() > 1 && sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().some(r => String(r[0]).trim() === ACCESS_TEMP.name)) return;
  const key = newKey_(), url = BOARD_URL + '#k=' + key;
  sh.appendRow([ACCESS_TEMP.name, key, 'O', '만료 ' + ACCESS_TEMP.until + ' (그때 자동으로 막힘)', Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), '', '', url]);
  const ss = accessSS_();
  logRows_(ss, [[new Date(), '보드 임시 링크', 1, url]]);
  try { logMirror_(true); } catch (e) {}
}
// 허용된 키 → {이름, 줄}. 5분 캐시(기한이 그보다 빨리 오면 그때까지)
function accessKeys_() {
  const c = CacheService.getScriptCache();
  const hit = c.get(ACCESS_CACHE);
  if (hit) return JSON.parse(hit);
  const sh = accessSS_().getSheetByName(ACCESS_SHEET);
  try { accessTemp_(sh); } catch (e) {}
  const o = {}, now = Date.now();
  let ttl = 300;
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach((r, i) => {
      const k = String(r[1]).trim(), until = accessUntil_(r[3]);
      if (until != null && now >= until) return;
      if (String(r[0]).trim() && k.length >= 16 && String(r[2]).trim().toUpperCase() === 'O') {
        o[k] = { n: String(r[0]).trim(), row: i + 2 };
        if (until != null) ttl = Math.max(1, Math.min(ttl, Math.floor((until - now) / 1000)));
      }
    });
  }
  c.put(ACCESS_CACHE, JSON.stringify(o), ttl);
  return o;
}
// 키 확인. 맞으면 이름, 아니면 null. 마지막 접속·접속 수는 키마다 30분에 한 번만 적음
function accessCheck_(key) {
  if (!key || key.length < 16) return null;
  const hit = accessKeys_()[key];
  if (!hit) return null;
  const c = CacheService.getScriptCache(), tk = 'acc:t:' + key;
  if (!c.get(tk)) {
    c.put(tk, '1', 1800);
    const lock = LockService.getScriptLock();
    if (lock.tryLock(2000)) {
      try {
        const sh = accessSS_().getSheetByName(ACCESS_SHEET);
        if (sh && String(sh.getRange(hit.row, 2).getValue()).trim() === key) {
          const cnt = Number(sh.getRange(hit.row, 7).getValue()) || 0;
          sh.getRange(hit.row, 6, 1, 2).setValues([[Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), cnt + 1]]);
        }
      } catch (e) {} finally { lock.releaseLock(); }
    }
  }
  return hit.n;
}
const OWN_CHANNELS = ['인스타그램', '유튜브', 'hong._.video'];
const DASH_METRICS = ['조회수', '좋아요', '댓글', '공유', '저장'];

// 읽기 전용. ?callback=__sbData 이면 JSONP, 그 밖의 callback 값이나 없으면 일반 JSON.
// ?key=<접속 키>가 「보드 접근」 탭에 있고 사용 = O일 때만 데이터를 줌. 아니면 {error:'auth'}
// 응답은 기록 때 CacheService에 미리 만들어 둔 것을 쓰고, 없으면 계산해서 캐시(기록 중이면 캐시에 넣지 않음).
function doGet(e) {
  const cb = (e && e.parameter && e.parameter.callback) || '';
  const key = String((e && e.parameter && e.parameter.key) || '').trim();
  let json = null;
  let who = null;
  try { who = accessCheck_(key); } catch (err) { who = null; }
  if (who === '분석 스크립트' && e.parameter.dump) return tidyDump_(String(e.parameter.dump)); // 시트 칸 정리 백업(2026-11-16)
  if (who === '분석 스크립트' && e.parameter.part === 'th') return ContentService.createTextOutput(JSON.stringify(partTh_())).setMimeType(ContentService.MimeType.JSON); // 보드 썸네일 모으기(2026-12-03)
  if (!who) json = JSON.stringify({ error: 'auth', msg: key ? '접속 키가 맞지 않거나 막혔어요' : '접속 키가 필요해요' });
  // 분석 데이터(part): 키가 맞을 때만, part마다 따로 캐시
  const part = String((e && e.parameter && e.parameter.part) || '');
  if (!json && part) {
    if (!PART_TABS[part]) json = JSON.stringify({ error: 'part' });
    else {
      const pre = part === 'yv' ? 'pyv:' + String(e.parameter.v || '').replace(/[^\w-]/g, '').slice(0, 20) : 'part:' + part;
      try { json = part === 'yc' || part === 'ma' || part === 'sm' || (part === 'ytb' && e.parameter.fresh) ? null : cacheGet_(pre); } catch (err) { json = null; }
      if (json && part === 'pair' && json.indexOf('"rows":[]') >= 0) json = null; // 빈 응답은 캐시로 쓰지 않음(처음 값을 넣기 전에 끊긴 경우)
      if (json && part === 'today' && e.parameter.fresh) { try { if (Date.now() - Number(JSON.parse(json).ts || 0) > 2 * 60 * 1000) json = null; } catch (err) { json = null; } }
      if (!json) {
        try { json = JSON.stringify(buildPart_(part, e)); if (part !== 'yc' && part !== 'ma' && part !== 'sm' && (!isRecording_() || part === 'today' || part === 'mt') && !(part === 'pair' && json.indexOf('"rows":[]') >= 0) && !(part === 'mt' && json.indexOf('"error"') >= 0)) { try { cachePut_(json, pre, part === 'today' || part === 'mt' ? TODAY_TTL : 0); } catch (err) {} } }
        catch (err) { json = JSON.stringify({ error: '분석 데이터를 만들지 못했어요: ' + String(err && err.message || err) }); }
      }
    }
  }
  if (!json) { try { json = cacheGet_(); } catch (err) { json = null; } }
  if (!json) {
    try {
      json = JSON.stringify(buildDashboardData_());
      if (!isRecording_()) { try { cachePut_(json); } catch (err) {} }
    } catch (err) {
      json = JSON.stringify({ error: '데이터를 만들지 못했어요: ' + String(err && err.message || err) });
    }
  }
  if (cb === JSONP_CB || PART_CB.test(cb)) {
    return ContentService.createTextOutput(cb + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

// ───────── 응답 캐시 (CacheService · gzip+base64 조각, Drive 파일 저장 없음) ─────────
function isRecording_() {
  const t = Number(PropertiesService.getScriptProperties().getProperty(PROP_RUNNING) || 0);
  return t > 0 && Date.now() - t < 10 * 60 * 1000; // 10분 넘은 표시는 실패한 실행의 흔적으로 보고 무시
}
function cachePut_(json, pre, ttl) {
  pre = pre || CACHE_PREFIX;
  ttl = ttl || CACHE_TTL;
  const gz = Utilities.gzip(Utilities.newBlob('', 'application/json').setDataFromString(json, 'UTF-8'));
  const b64 = Utilities.base64Encode(gz.getBytes());
  const id = String(Date.now());
  const parts = {};
  let n = 0;
  for (let i = 0; i < b64.length; i += CACHE_CHUNK) parts[pre + ':' + id + ':' + (n++)] = b64.slice(i, i + CACHE_CHUNK);
  const c = CacheService.getScriptCache();
  c.putAll(parts, ttl);
  c.put(pre + ':meta', JSON.stringify({ id: id, n: n, len: b64.length }), ttl); // 조각을 다 넣은 뒤 마지막에
  return { n: n, bytes: b64.length, raw: json.length };
}
function cacheGet_(pre) {
  pre = pre || CACHE_PREFIX;
  const c = CacheService.getScriptCache();
  const meta = JSON.parse(c.get(pre + ':meta') || 'null');
  if (!meta || !meta.n) return null;
  const keys = [];
  for (let i = 0; i < meta.n; i++) keys.push(pre + ':' + meta.id + ':' + i);
  const got = c.getAll(keys);
  let b64 = '';
  for (const k of keys) { if (got[k] == null) return null; b64 += got[k]; } // 조각 하나라도 빠지면 캐시 없음으로
  if (b64.length !== meta.len) return null;
  return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b64), 'application/x-gzip')).getDataAsString('UTF-8');
}
function cacheClear_() {
  CacheService.getScriptCache().removeAll([CACHE_PREFIX + ':meta', 'part:yt:meta', 'part:ig:meta', 'part:ytb:meta', 'part:hreel:meta', 'part:pair:meta']); // 영상 하나(pyv)는 6시간 뒤 저절로 지워짐
}
function dropCache_() { try { cacheClear_(); } catch (e) {} }
function cacheBuild_() {
  return cachePut_(JSON.stringify(buildDashboardData_()));
}
// 메뉴: 사람이 적는 탭(태그 수정·명단·전략 기록·채널 목표 등)을 고친 뒤 대시보드에 바로 반영하고 싶을 때
function clearDashboardCache() {
  dropCache_();
  try { SpreadsheetApp.getActive().toast('대시보드 캐시를 비웠어요. 다음에 대시보드를 열 때 새로 계산해요(15초 안팎).'); } catch (e) {}
}
// 단순 트리거: 사람이 적는 탭을 고치면 캐시를 비움 (실패해도 무시 — 메뉴로 비울 수 있음)
function onEdit(e) {
  try {
    const name = e && e.range && e.range.getSheet().getName();
    if (name === ACCESS_SHEET) { accessFill_(e.source); return; }
    if ([ROSTER_SHEET, ID_SHEET, ADMAP_SHEET, ADPLAN_SHEET, TAGFIX_SHEET, STRAT_SHEET, GOAL_SHEET, META_SHEET, IG_HIST_SHEET, AD_EXTRA_SHEET, GADS_SHEET, PAIR_SHEET].indexOf(name) >= 0) dropCache_();
  } catch (err) {}
}

function buildDashboardData_() {
  const ss = SpreadsheetApp.openById(SS_ID);
  const v = ss.getSheetByName(SNAP).getDataRange().getValues();
  const n_ = x => (x === '' || x === null || isNaN(Number(x))) ? null : Number(x);
  const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();

  const rows = v.slice(1).filter(r => s_(r[0]) && s_(r[1]));
  const dates = Array.from(new Set(rows.map(r => s_(r[0]).slice(0, 10)))).sort();
  const di = {}; dates.forEach((d, i) => { di[d] = i; });

  const channels = [];
  const items = {};
  const rawKey = {};
  rows.forEach(r => {
    const raw = s_(r[1]);
    const bench = raw.indexOf(BENCH_PREFIX) === 0;
    const ch = bench ? raw.slice(BENCH_PREFIX.length) : raw;
    if (channels.indexOf(ch) < 0) channels.push(ch);
    const key = ch + '§' + s_(r[2]);
    rawKey[key] = raw + '§' + s_(r[2]);
    let it = items[key];
    if (!it) {
      const url = s_(r[C.url]);
      it = items[key] = {
        c: ch, t: s_(r[C.type]) || '미분류', d: s_(r[C.date]).slice(0, 10),
        n: cut_(s_(r[C.title]), 70),
        // 유튜브 URL · 인스타·타 대학은 퍼머링크 모양일 때만(타 대학은 2026-11-01 「어제 올린 콘텐츠」 바로 가기, 지금 인스타 원본 「미디어 URL」은 만료되는 CDN 주소라 비움)
        u: /youtube\.com|youtu\.be/.test(url) ? url : (ch === '인스타그램' || ch === 'hong._.video' || bench ? (igPermalink_(url) || igPermalink_(s_(r[2]))) : ''),
        h: dates.map(() => null),
      };
      // 캡션 특징(2026-11-03 매일 분석): 자르기 전 캡션 전체로 — 장소 정보(p)·질문형 첫 줄(q), 규칙은 Ana.gs(= src/ana.js)
      if (!bench) { const f = Ana.featOf(s_(r[C.title])); if (f) it.ft = f; }
    }
    // 인스타: 예전 기록에는 CDN 주소뿐이라, 나중 기록(인스타 API)에 게시물 주소가 있으면 그것을 씀
    if (!it.u && (ch === '인스타그램' || ch === 'hong._.video' || bench)) it.u = igPermalink_(s_(r[C.url])); // hong도 주소를 실음(2026-11-05 공동작업·보관 표시가 주소로 맞춤)
    it.h[di[s_(r[0]).slice(0, 10)]] = [0, 1, 2, 3, 4].map(i => n_(r[M0 + i]));
    it.r = n_(r[C.reach]); it.e = n_(r[C.engaged]); it.a = n_(r[C.avgSec]); it.l = n_(r[C.lengthSec]);
    if (s_(r[C.type])) it.t = s_(r[C.type]);
  });

  const order = OWN_CHANNELS.filter(c => channels.indexOf(c) >= 0)
    .concat(channels.filter(c => OWN_CHANNELS.indexOf(c) < 0).sort());

  const acct = [];
  const accSh = ss.getSheetByName(ACCOUNT);
  if (accSh && accSh.getLastRow() > 1) {
    const a = accSh.getDataRange().getValues();
    const head = a[0].map(String);
    a.slice(1).forEach(r => {
      const d = s_(r[0]).slice(0, 10), ch = s_(r[1]);
      if (!d || !ch) return;
      const m = {}, er = [];
      head.slice(2).forEach((h, j) => {
        const x = n_(r[j + 2]);
        if (x !== null && h) m[h] = x;
        else if (h && String(r[j + 2]).trim() === ACCT_ERR) er.push(h); // 숫자가 아니므로 m에는 넣지 않음
      });
      const row = { d: d, ch: ch, m: m };
      if (er.length) row.e = er; // 수집 오류 지표 이름 (예: 유튜브 Channel total subscribers)
      const pv = acct.filter(x => x.ch === ch && x.d < d).sort((p, q) => p.d < q.d ? -1 : 1).pop();
      if (pv) { row.from = shiftDate_(pv.d, 1); if (JSON.stringify(pv.m) === JSON.stringify(m)) row.same = pv.d; }
      acct.push(row);
    });
  }

  let hist = null;
  try { hist = loadIgHistory_(ss, items, rawKey, dates); } catch (e) { hist = { error: e.message }; }

  // 게시 후 1·3·7일 조회: it.ag = [[조회, 경과일] | null × 3]
  try { const AG = loadAgeViews_(ss); Object.keys(items).forEach(k => { const g = AG[rawKey[k]]; if (g) items[k].ag = g; }); } catch (e) {}

  const keys = Object.keys(items);
  const list = keys.map(k => items[k]);
  let extra = { roles: {}, ads: null };
  try { extra = attachTags_(ss, list, keys.map(k => rawKey[k])); } catch (e) { extra.tagError = e.message; }
  try { coMark_(ss, list); } catch (e) {}
  try { arcMark_(ss, list); } catch (e) {}
  try { aiMark_(list); } catch (e) {}
  try { rlMark_(ss, list); } catch (e) {}
  try { const SP = loadSpeed_(ss); list.forEach(it => { const s = it.u && SP[it.u]; if (s) it.sp = s; }); } catch (e) {}

  return {
    updated: dates[dates.length - 1] || '',
    built: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), // 이 응답을 만든 시각(하루 여러 번 기록, 보드가 새 기록인지 봄)
    dates: dates,
    channels: order.map(c => ({ name: c, bench: OWN_CHANNELS.indexOf(c) < 0 })),
    metrics: DASH_METRICS,
    items: list.filter(it => !it._drop && !ytHidden_(it)),
    acct: acct,
    roles: extra.roles,
    left: LEFT.slice(),
    ads: extra.ads,
    coverage: COVERAGE,
    hist: hist,
    strat: loadStrat_(ss),
    note: loadNote_(),
    goals: loadGoals_(ss),
    daily: (function () { try { return loadDailyTotals_(ss); } catch (e) { return []; } })(),
    // 팔로워 일별 [날짜, 계정, 팔로워] — 타 대학 비교의 팔로워당 반응·증가용
    fol: (function () { try { return loadFollowers_(ss); } catch (e) { return []; } })(),
    tagError: extra.tagError || '',
    // 원본 갱신 여부 { 채널: {changed: 직전 기록 대비 값이 바뀐 게시물 수, total: 두 기록 모두 있는 게시물 수, latest: 원본 최신 게시일, prev, d} }
    // 마지막 기록 때 계산해 스크립트 속성에 저장한 값 (응답 때 다시 계산하지 않음)
    fresh: loadFresh_(),
  };
}

// 인스타 퍼머링크(https://www.instagram.com/p|reel|tv/…)만 남김, 아니면 ''
// 구글애즈 스크립트 마지막 실행(실행 로그): 집행이 없어 데이터가 끊긴 것과 스크립트가 멈춘 것을 가름(2026-11-05)
function gadsRun_(ss) {
  const lg = ss.getSheetByName(LOG), n = lg ? Math.min(400, lg.getLastRow() - 1) : 0;
  if (n <= 0) return null;
  const v = lg.getRange(lg.getLastRow() - n + 1, 1, n, 4).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (String(v[i][1]) === '구글애즈 스크립트') return { d: fmtDate_(v[i][0]), ok: /^정상/.test(String(v[i][3])) };
  return null;
}
function igPermalink_(s) {
  const t = String(s || '').trim();
  return /^https?:\/\/(www\.)?instagram\.com\/(p|reel|reels|tv)\/[\w-]+/.test(t) ? t.split('?')[0] : '';
}

// 글자(코드 포인트) 단위로 자르기 — UTF-16 slice는 이모지 가운데를 끊어 짝 없는 서로게이트를 남김
// 이미 시트에 반쪽으로 저장된 서로게이트도 함께 지움
function cut_(s, n) {
  const t = String(s == null ? '' : s).replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
  const a = Array.from(t);
  return a.length > n ? a.slice(0, n).join('') : t;
}


// ═════════════════ 태깅·광고 ═════════════════
/**
 * 태깅·광고 — 콘텐츠 분류 / 제작 주체 / 참여자 / 광고 여부
 * 대시보드(GitHub·아티팩트)와 같은 규칙. 시트에서 고칠 수 있는 탭:
 *  「명단」      이름 → 역할(홍보대사/근로장학생/직원) — 여기 적은 게 코드 기본값보다 우선
 *  「광고 매핑」  구글애즈 캠페인 → 유튜브 영상 ID(쉼표로 여러 개, @제목일부 도 가능) / 확인·추정
 *  「태그 수정」  콘텐츠키(또는 URL) → 분류·제작을 직접 지정 (자동 태그보다 우선)
 * 자동 결과는 「태그」 탭에 저장(매주 스냅샷 때 갱신).
 */
const TAG_SHEET = '태그';
const ROSTER_SHEET = '명단';
// 「아이디 매칭」 탭: 이름 · 인스타 아이디(hong 크레딧 「🎬by. 아이디」) · 담당 시리즈(크레딧 없는 hong 게시물의 캡션 낱말). 실명이라 코드에 넣지 않고 시트에만 둔다
const ID_SHEET = '아이디 매칭';
var HANDLES = {}, SERIES = [];
const ADMAP_SHEET = '광고 매핑';
const ADPLAN_SHEET = '광고 계획';
const TAGFIX_SHEET = '태그 수정';
const ADS_ID = '1KWALIRH1NfizDTtiKa6koega5ECAirOuOCc8pXNU5pE'; // 전주대_구글애즈_캠페인리포트
const COVERAGE = { '유튜브': '2024-01-01', '인스타그램': '2024-12-27', 'hong._.video': '2021-01-01', acct: '기록마다 원본이 준 기간 값 · 계정 기록의 from~d가 실제 기간 · same이 있으면 그 날짜 기록과 같은 값(원본 미갱신)' };
const ADMAP_SEED = [["2019 전주대학교  CF", "rTFFwv7w5X0", "확인"], ["2020 CF 본편", "d46MRvYKTYM, zQTtrjirNoI, E8XcB6NX-Yg", "추정"], ["2020 CF 본편 건너뛸 수 있는 광고", "d46MRvYKTYM, zQTtrjirNoI, E8XcB6NX-Yg", "추정"], ["하림융합전공 소개_센터장 디스플레이 광고", "atZ_KytBKb0", "추정"], ["동영상광고 2021 C F", "UwbBowD8UwA, EmABQ1PvB1M, F7FzHL90j0o", "확인"], ["2021 CF", "UwbBowD8UwA, EmABQ1PvB1M, F7FzHL90j0o", "확인"], ["2021 CF_키워드", "UwbBowD8UwA, EmABQ1PvB1M, F7FzHL90j0o", "확인"], ["2021 CF_지역", "UwbBowD8UwA, EmABQ1PvB1M, F7FzHL90j0o", "확인"], ["입학_2021 CF_지역", "UwbBowD8UwA, EmABQ1PvB1M, F7FzHL90j0o", "확인"], ["입학_2021 CF 키워드", "UwbBowD8UwA, EmABQ1PvB1M, F7FzHL90j0o", "확인"], ["10월_CF_성장_취업", "EmABQ1PvB1M, F7FzHL90j0o", "확인"], ["10월_CF_창업", "UwbBowD8UwA", "확인"], ["CF 동영상 창업", "UwbBowD8UwA", "추정"], ["20220811_2022 CF 영상 '신입생'편", "XeFvocm3LEM", "확인"], ["20220721 스킵 불가_2022 CF 티저", "XeFvocm3LEM, AuNPHA1_7Bs", "추정"], ["스킵가능_2022 CF 영상 티저", "XeFvocm3LEM, AuNPHA1_7Bs", "추정"], ["전라북도의 중심, 전주대학교", "_o_ORvqXk-w", "확인"], ["기숙사 소개 영상 광고", "Y-VTucYX-C0", "추정"], ["천원의 아침밥 소개", "8tWIqtvGCAU", "확인"], ["학과 동영상 공모전", "@2022 천하제일", "추정"], ["전주대학교 캠퍼스 스토리", "NjYhL4pFfGM", "확인"], ["2023 ESG 동영상 광고", "7n_vNR4Z8QI", "추정"], ["(디스커버리) 2023 유웨이 온터뷰 광고", "fHn9rzClVaI, b125ICdQy4Y", "확인"], ["천원의 아침밥 - 사장님의 마음", "JfC9Ax3ifrY", "확인"], ["선행릴레이 캠페인 영상", "JocZENhjodk", "확인"], ["브랜드 광고 '시설'편", "HP2hSCEWRd0", "추정"], ["(전주대 HP 방문자/18--24) 개교 60주년 30초 광고", "MODUK0zsLiM", "확인"], ["(전주대 HP 방문자_40-50대) 개교 60주년 30초 광고", "MODUK0zsLiM", "확인"], ["(전주대 HP 방문자_전연령) 개교 60주년 15초 광고", "MODUK0zsLiM", "추정"], ["FPV 드론 영상(18-24세/전국)", "d7sEsLmKhvc", "확인"], ["[도서관] FPV 드론 영상(18-24세/전국)", "lcf3SN9ad-A", "확인"], ["[방송광고/인근지역/18-24] '도서관'편", "b1dxndu1rgo", "확인"], ["[방송광고/인근지역/40-60] '도서관'편", "b1dxndu1rgo", "확인"], ["(18-24) 카카오클라우드센터 유치", "gI0zmwS3Dok", "확인"], ["(18-24/전국) 2025 정시모집 TV 광고", "UyS82wPiEJg", "추정"], ["(45-64/전국) 2025 정시모집 TV 광고", "UyS82wPiEJg", "추정"], ["2025 동영상 광고 - 51초", "LyrHjY20PXs", "추정"], ["2025 동영상 광고 - 숏츠", "axUL_0OPwtg", "추정"], ["2025 농촌봉사활동", "goCPo6bqm8o", "확인"], ["2025 국토대장정", "SML_fJsyBTQ", "추정"], ["[20초 Ver] 새로운 별들의 새로운 시작 '전주대학교'", "el1j8k0C_ek, _C0mUel-abs, bdAIJziubkk, YIa0V8JRiUg", "확인"], ["[20초_B Ver] 새로운 별들의 새로운 시작 '전주대학교'", "el1j8k0C_ek, _C0mUel-abs, bdAIJziubkk, YIa0V8JRiUg", "확인"], ["글로컬대학30 응원 & 릴스 영상", "Gzw0jIEYp6U, Dba7HtkPltg", "확인"], ["자유전공학부 팟캐스트 인터뷰", "TEOyPw5SxdM, F6aAIU-pqXE", "확인"]];
// 「광고 매핑」 탭에 없으면 덧붙이는 줄 (2026-10-16 광고 연결 점검)
//  · 2027 수시 동영상·범퍼 캠페인 ↔ 'AI를 넘어 AX' 영상 3개: 캠페인 기간(8/28~)에 올라왔고 조회 39만~90만에 좋아요 1~189라 광고 영상으로 봄. 캠페인별 소재는 구글애즈에서 확인 필요 → 추정
//  · 메타 트래픽 광고 「체험콘텐츠4종」: 수시 마감 브리핑에 '씨름부+밤과내일'로 적힌 두 게시물만 확인, 나머지 2종은 미확인
const ADMAP_ADD = [
  ['2027-수시모집-동영상 광고', 'pEYNhKpZXug, kRX6YAzXnW8, VbT4hrrlFxg', '추정'],
  ['2027-수시모집-동영상 광고-18~24세', 'pEYNhKpZXug, kRX6YAzXnW8, VbT4hrrlFxg', '추정'],
  ['2027-수시모집-범퍼 광고', 'pEYNhKpZXug, kRX6YAzXnW8, VbT4hrrlFxg', '추정'],
  ['2027-수시모집-트래픽 광고-체험콘텐츠4종', '@씨름부 VS 체험왕, @각자의 밤', '확인'],
  // 메타 캠페인 이름이 게시물 캡션이 아니라 자동 연결이 안 되는 2024년 캠페인
  ['카카오클라우드 유치 광고 캠페인', '@전북 카카오클라우드 디지털혁신센터 유치', '추정'],
  ['공연예술학과 홍보 영상 홍보 캠페인', '@공연예술학과 홍보 영상', '추정']
];
function addAdMapRows_(sh) {
  const have = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(r => { have[String(r[0]).trim()] = 1; });
  const add = ADMAP_ADD.filter(r => !have[r[0]]);
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setValues(add);
  // 있는 줄에 영상 더하기: B열에 has가 있고 id가 없으면 덧붙임
  if (sh.getLastRow() > 1) {
    const r = sh.getRange(2, 2, sh.getLastRow() - 1, 1), b = r.getValues();
    let ch = 0;
    b.forEach(x => ADMAP_VID_ADD.forEach(p => { const s = String(x[0]); if (s.indexOf(p.has) >= 0 && s.indexOf(p.id) < 0) { x[0] = s + ', ' + p.id; ch++; } }));
    if (ch) r.setValues(b);
  }
}
// 2026-10-26 담당자 「저거 다 광고영상」: 「이곳에서 함께」 CF 2020 3편도 2020 CF 본편 캠페인 소재(1·2편 줄에 3편 추가)
const ADMAP_VID_ADD = [{ has: 'E8XcB6NX-Yg', id: 'cO8P14eAFys' }];

/* 콘텐츠 분류 태깅 규칙 (서버에서만 계산 — src/app.js에는 이 규칙이 없고 응답의 g를 그대로 씀)
 * 위에서부터 처음 맞는 분류. 2026-10-16 개선:
 *  · 일반 낱말이 섞이는 키워드에 경계 추가 — 수시로(자주)·정시에·개발자·유치원·스트리트·컨트리·알려드립니다(공지 투)
 *  · '댓글로'는 참여 유도(댓글로 참여·응모·신청…)일 때만 이벤트, '모집 중'은 신입생·편입생 등 입시 대상일 때만 입시
 *  · 브랜드 영상의 고유 문구(새로운 별들·AI를 넘어 등)는 입시·모집보다 먼저 확인
 *  · '알려드립니다'는 안내·일정·기간·신청·공지·마감이 함께 있으면 정보·꿀팁으로 보지 않음
 *  2026-10-16 (태깅 점검 반영):
 *  · 이벤트·참여는 첫머리(60자)에 이벤트·당첨자 발표가 있거나 본문에 참여 방법·응모가 있을 때만 — 경기·행사 안내 속 경품 한 줄로는 이벤트가 되지 않음
 *  · 유튜브는 제목 + 설명란 첫머리(링크·크레딧 전)로 분류 — ytHead_()
 *  · '숏폼·예능' → '예능·챌린지'로 이름을 바꾸고, hong·60초 이하 자동 배정은 없앰(형식은 t 필드가 따로 나타냄)
 *  · 유튜브 「기타」에 많던 낱말 보강: ○○대학 소개·편의 시설·기숙사·학식·연수·간담회·JUNI:ON·패션왕 등
 *  2026-10-24 (「기타가 너무 많아」): 「태그 수정」에 손으로 넣은 250여 건에서 낱말을 뽑아 보강 — 날씨·계절 풍경, 솔까말 같은 예능 시리즈,
 *    학사 안내(증명서·공결·수강 바구니 등), 후원의 집·맛집 추천, 성공 스토리·롱터뷰. hong은 주제 낱말이 없으면 예능·챌린지.
 *    10-22 데이터 시험: 사람 분류와 맞게 바뀐 것 184건, 맞던 것이 바뀐 것 7건. '공모전'·'맛집'·'룩북'은 학과 자랑 출품작 등을 잘못 옮겨 넣지 않음 */
var TAG_CATEGORIES = [
  ['이벤트·참여', function (t) {
    return /이벤트|𝗘𝗩𝗘𝗡𝗧|𝐄𝐕𝐄𝐍𝐓|EVENT|당첨자\s?(발표|안내)|경품|추첨/i.test(t.slice(0, 60)) ||
      /참여\s?(방법|대상)|응모\s?(방법|기간)|댓글로\s*(참여|응모|신청|도전|남겨\s*주시면|달아\s*주시면)|댓글\s*이벤트|달꾸|기프티콘을?\s?(선물|드립|증정)/.test(t);
  }],
  ['홍보대사 모집', /홍보대사\s?(모집|선발)/],
  ['브랜드 영상', /새로운 별들|AI를 넘어|AX 시대|빛나는 순간|가장 나다운|나다운 라이프|같이 만드는 가치|진심을 다합니다|다큐 온도|경계를 넘어|다음엔 뭘 넘지|Đại học|全州大学/],
  ['입시·모집', /수시(?!로)|정시(?![에간])|입시|원서|모집요강|신입생 모집|모집기간|모집 기간|예비\s?신입생|입학정보|입학 상담|편입|추가\s?모집|대입\s?전형|입학처|(신입생|편입생|수시|정시|학생)\s?모집\s?중|대학입학/],
  ['학생 이야기', /패션왕을 찾아라/], // 단과대 이름이 붙는 시리즈라 학과·전공보다 먼저
  ['동문 소식', null], // 동문 이름(ALUMNI · 「명단」 탭 역할 '동문') 또는 '동문'·'졸업생 근황' 등 — alumniRe_()
  ['행사·축제', /^(?![\s\S]*(축구부|운동부))[\s\S]*(전북현대|K\s?리그|프로\s?(축구|야구|농구|배구)|직관(?!적))/i], // 외부 구단 방문·직관 (우리 운동부 언급이 없을 때)
  ['체육부 소식', /축구부|U-?\s?리그|U-?LEAGUE|유리그|대학축구|연맹전|왕중왕전|씨름|레슬링|싸울아비|태권도\s?(시범단|대회)|시범단|전국체육대회|전국체전|운동부|체육부|선수단|경기 결과/i],
  ['학사·생활 안내', /수강\s?신청|등록 (기간|일정|안내)|재학생 등록|장학|국가장학금|생활관|기숙사 (신청|입사)|셔틀|직통 버스|버스 운행|천원의 아침밥|아침밥|학사|휴학|복학 신청|전과|만족도 조사|도서관 이용|안내📢|안내 📢|이용 (방법|안내)|운영 안내|신청 안내|증명서|학생증|우유팩|분리수거|쓰레기|공결|예방\s?교육|취업\s?(프로그램|상담)|수강\s?바구니|성적\s?공개|시내버스|푸드코트|투표/],
  ['성과·뉴스', /선정|우승|수상|최우수|S등급|최고 등급|금메달|협약|유치(?!원)|개발(?![자팀])|1위|1등|최초|획득|성과|기록 경신|글로컬|체결|개소|출범식|📰|갓\s?탤런트/],
  ['행사·축제', /체육대회|JJ체전|체전|전북현대|직관(?!적)|특강|강연|포럼|세미나|컨퍼런스|전시|축제|대동제|중동제|스케치|𝗦𝗞𝗘𝗧𝗖𝗛|SKETCH|학위수여식|입학식|졸업식|기념식|JUMF|페스티벌|공연|패션쇼|FASHION SHOW|선서식|팝업|박람회|부스|토크 콘서트|Major Fair|MAJOR FAIR|메이저 ?페어|가맥|낙화|(?<![스컨])트리(?!트)|오리엔테이션|적응력|학생성공주간|간담회|축하연|워크숍|발대식|해단식|문학기행|제이제이 랜드|JJ ?LAND|롤드컵|e-?sports|이스포츠|전우전|학위\s?수여|멘토링|환영\s?인사|라이브\s?중계|콘서트|영화제|취임|시무|환영\s?주간|초대\s?가수|임관식|헌혈|MAKER/i],
  ['시설·공간', /도서관|(?<!(📍|장소)\s*)스타(센터|타워)|해치\s?라운지|글로벌\s?라운지|편의\s?시설|시설\s?(소개|안내|투어|이용|모음)|기숙사|[1-4]인실|보존\s?서고|루디아\s?홀|학습\s?공간|진리관|신축|개관|리모델링|열람실|좋은 공간|공간\s?(소개|추천)|카페 투어|공부하기 좋은|휴식 장소|장소 추천|랜선 투어|캠퍼스 투어|둘러보기|박물관 구경|라운지|LOUNGE|메타버스 ICC/],
  ['학과·전공', /[가-힣]+(학과|학부)|과잠|전공|오늘의 강의|복담화|단과대|[가-힣]{2,6}대학(을|를)?\s?소개|교수님|약학|간호|출품작|학과별/],
  ['정보·꿀팁', /꿀팁|팁(?!스)|알려\s?(줄게|줄께|줌|주는|주고|줍니다|드릴게|드릴께|드릴|드려요)|^(?![\s\S]*(안내|일정|기간|신청|공지|마감))[\s\S]*알려\s?드립니다|방법|가이드|용어|미리 알|재테크|해결|백과|요리|퇴치|공부법|Q&A|FAQ|홍알홍알|용돈|취업을 원해|Dream ?JOB|맛집 추천|카페 추천|빵지순례|코디하기|후원의 집|퍼스널\s?컬러|괴한|킥보드/i],
  ['학생 이야기', /인터뷰|브이로그|vlog|후기|탐방|봉사|국토대장정|해외|자기소개|What'?s in my|하루|공강|MBTI|데이트|고백|새내기|대학생활|갓생|방학|룸투어|어디서,?\s?(어떻게\s)?살|여름 기록|방학 기록|일상|선배|동아리|은하수|UCDC|연수|한\s?달 살기|교환학생|파란사다리|학식|썰|RC\s?공동체|서포터즈|JUNI:?ON|주니온|체험기|체험하기|취미|필수 활동|자주 가는|신입생에게|재학생에게|궁금하다면|이야기,? 들어|온 이유|강철부대|합격한|성공\s?스토리|수퍼스타를 만나다|롱터뷰|입학\s?소감|선택한 이유|열공|공부하고|대면\s?수업|대학\s?로망|캠핑/i],
  ['캠퍼스·계절', /벚꽃|겹벚꽃|유채|철쭉|단풍|가을|봄꽃|눈 내린|눈사람|겨울|캠퍼스|핫스팟|일출|명소|피크닉|전망대|드론|FPV|포토 ?스팟|스타정원|야간 개장|해 질|Sunset|노을|새벽|과거와 현재|인생샷|호수|새하얗게|날씨|하늘|구름|장마|소나기|비가|비 ?온다|첫눈|눈이 (많이|내)|눈꽃|흰\s?눈|태풍|폭염|더운 날|추위|낙엽|봄옷|봄으로|입추|대서|별빛|풍경|산책|교정|햇빛|그늘|여름이야기/i],
  ['시즌 인사', /새해|크리스마스|𝐂𝐡𝐫𝐢𝐬𝐭𝐦𝐚𝐬|𝐂𝐡𝐢𝐫𝐬𝐭𝐦𝐚𝐬|Merry Christmas|성탄|어버이날|스승의 (날|은혜)|스승(님)?에게|한글날|현충일|기림의 날|년은 어땠|광복절|추석|설날|애도|추모|수능|응원합니다|파이팅|화이팅|종강|개강|중간고사|기말고사|시험 ?기간|시험 (공부|끝)|설\s?연휴|Happy New Year|어린이(날|는)|되돌아보기|남은 \d+일|응원의 메시지|수퍼스타 릴레이/],
  ['예능·챌린지', /POV|𝗣𝗢𝗩|VS|챌린지|밈|유형|체험왕|스피드 ?게임|소개팅|마음의 소리|드래곤|ㅋㅋ|레전드|몇 초|맞혀|퀴즈|노래|커버|댄스|Dance|𝘿𝙖𝙣𝙘𝙚|ASMR|비밀|토템|연애|토론회|들어주마|갸루|다섯 글자|초\s?안에|웃으면|눈 마주치면|오싹|공포|복학생|\d{2}학번|TOP\s?\d|게임|버티기|challenge|이상형|하우머치|알고리즘|솔까말|솔직히 까놓고|한심좌|환심좌|패러디|방위대|EYES|대신맨|고딩|대딩|조별\s?과제|자취생|단톡방|보이는 라디오|전주(남자|여자)|매C손|슬릭백|학년별|A\+|HEY MAMA|홍비디오/i],
  ['브랜드 영상', /60년|세상의 중심|슬로건|캠페인|선행\s?릴레이|\bCF\b|홍보\s?동영상|수퍼스타를 키우는|함께 한다는 것|^Jeonju University\s*$/], // 고유 문구는 맨 위(입시·모집 앞)에서 먼저 확인
];

// 캡션에서 제작 크레딧 앞부분만 분류에 사용
function categoryText(caption) {
  var c = String(caption || '');
  var cut = c.search(/\n\s*(🎬|📸|🎥|▪️?\s*제작|제작\s*[:|▪])|Created by|🎬\s*by/);
  if (cut > 0) c = c.slice(0, cut);
  return c.slice(0, 220);
}

// 유튜브 설명란 첫머리: 구독 안내·링크·구분선·크레딧·해시태그 앞까지 (설명란 대부분이 인스타 캡션과 같은 본문으로 시작함)
function ytHead_(desc) {
  var d = String(desc || '');
  // 첫 문단 구분('.'·'-' 두 줄) 뒤에는 입시 일정·운영 안내가 덧붙는 경우가 많아 첫 문단만 씀
  var cut = d.search(/\n\s*[.\-]\s*\n\s*[.\-]\s*\n|👇|👉|https?:\/\/|입학처 (홈페이지|누리집)|【온라인 상담|【𝐍𝐄𝐖𝐒】|─|━|🎬|📸|🎥|▪️?\s*제작|제작\s*[:|▪]|Created by|\n\s*#|\s#전주대학교/);
  if (cut >= 0) d = d.slice(0, cut);
  return d.slice(0, 200);
}

// 분류가 안 되면 '기타' (예전에는 hong 전부와 60초 이하 유튜브를 숏폼으로 넣었으나 형식과 주제가 섞여 없앰)
function tagCategory(text, channel, opts) {
  var t = String(text || '');
  for (var i = 0; i < TAG_CATEGORIES.length; i++) {
    var re = TAG_CATEGORIES[i][1] || alumniRe_();
    if (typeof re === 'function' ? re(t) : re.test(t)) return TAG_CATEGORIES[i][0];
  }
  // hong._.video는 계정 자체가 상황극·예능이라, 주제 낱말이 없는 한 줄 캡션은 예능·챌린지로 본다(2026-10-16 수동 분류 63건 기준, 2026-10-24)
  return /hong/.test(channel || '') ? '예능·챌린지' : '기타';
}

// 동문(졸업생) — 「명단」 탭에 역할 '동문'으로 추가하면 여기에 더해짐
var ALUMNI = ['김영권', '구자철'];
function alumniRe_() {
  var names = ALUMNI.filter(function (n) { return /^[가-힣A-Za-z]{2,10}$/.test(n); });
  return new RegExp((names.length ? names.join('|') + '|' : '') + '동문의 밤|동문인의 밤|동문회|총동문|당선\\s?동문|동문\\s?축하연|동문 (소식|근황|선배)|졸업생\\s?(소식|근황|활약|인터뷰)');
}
// 체육부 소식 → 세부(종목)
function sportSub(text) {
  var t = String(text || '');
  if (/씨름/.test(t)) return '씨름부';
  if (/레슬링|류한수|류인탁/i.test(t)) return '레슬링부';
  if (/싸울아비|태권도|시범단/.test(t)) return '태권도 시범단';
  if (/축구|U-?\s?리그|U-?LEAGUE|유리그|연맹전|왕중왕전/i.test(t)) return '축구부';
  return '기타 운동부';
}
// 예전 분류 '스포츠'(2026-10-15 폐지) → 새 분류
function legacySport_(text) {
  var g = tagCategory(categoryText(text), '');
  if (g === '체육부 소식' || g === '동문 소식' || g === '행사·축제' || g === '학과·전공' || g === '성과·뉴스') return g;
  return /축구|태권도|씨름|레슬링/.test(String(text || '')) ? '체육부 소식' : '행사·축제';
}

/* ───────── 분류표: 주제 + 유형 (2026-10-24 담당자 「합쳐서 효율화」 → 「유형과 형식으로 따로」·「브이로그, 스케치 이런식」·「상황극 패러디는 묶어도」) ─────────
 * 게시물마다 세 칸: 주제 = 경험 영역 코드(E01~E20, 없으면 「주제 없음」), 유형 = 어떻게 찍고 엮었나(T01~T29 → 큰 유형 7개), 형식 = it.t(릴스·캐러셀…).
 * 위 TAG_CATEGORIES(옛 주제 분류)는 1단계 판정으로 남김: 옛 분류마다 고를 수 있는 주제 코드 중 경험 사전(EXP_RE)이 맞는 것, 유형은 낱말(TYPE_RE) → 없으면 옛 분류 기본값.
 * items: g 주제 큰 분류 · s 주제 이름 · ec 주제 코드 · tg 큰 유형 · ty 세부 유형 · tc 유형 코드 · tya 1 = 유형 자동(사람이 안 정함) · ega 1 = 주제 자동 · src 「태그 수정」 H열 출처(r 검토 · c Claude 확인 전, 없으면 사람).
 * 경험 사전 원본은 _도구/scripts/성과분석/경험영역.tsv, 유형표는 같은 폴더 유형.tsv — 낱말을 바꾸면 둘 다 고친다 */
var CODE_TABLE = {
  E01: ['수업·강의·실습', '수업·학과'], E02: ['학과·전공 소개', '수업·학과'],
  E07: ['수강신청·전과·학사', '학사·장학'], E08: ['장학·등록', '학사·장학'],
  E04: ['기숙사·생활관', '캠퍼스 생활'], E05: ['학식·밥·카페', '캠퍼스 생활'], E06: ['시험기간', '캠퍼스 생활'], E16: ['연애·친구·관계', '캠퍼스 생활'],
  E03: ['동아리·학생 활동', '활동·진로'], E10: ['운동부·스포츠', '활동·진로'], E11: ['해외·교환학생·유학생', '활동·진로'],
  E12: ['취업·진로·현장실습', '활동·진로'], E13: ['창업', '활동·진로'], E14: ['봉사·국토대장정', '활동·진로'],
  E09: ['축제·공연', '행사·축제'], E20: ['학교 행사', '행사·축제'],
  E15: ['전주·지역', '전주·지역'], E18: ['캠퍼스 공간·계절', '캠퍼스 공간'], // 2026-10-24 담당자 「캠퍼스랑 전주는 구분」: 학교 안(캠퍼스 공간)과 학교 밖(전주·지역)을 큰 분류에서도 나눔(8 → 9)
  E17: ['선배·동문 이야기', '사람 이야기'],
  E19: ['입시·입학', '입시·입학']
};
var NO_TOPIC = '주제 없음';
var EXP_RE = [
  ['E08', /장학|등록금|국가근로|근로장학|학자금|등록\s?(기간|일정|안내)/],
  ['E19', /수시(?!로)|정시(?![에간])|입시|원서|모집\s?요강|예비\s?신입생|입학\s?(정보|상담|설명회|처)|편입|추가\s?모집|대입|학생부(종합|교과)|(수시|정시)\s?전형/],
  ['E07', /수강\s?(신청|바구니)|학사|전과|복수전공|(휴학|복학)\s?(신청|안내|기간)|졸업\s?(요건|사정|논문)|성적|증명서|학생증|공결/],
  ['E06', /시험|중간고사|기말고사|열람실|벼락치기|공부/],
  ['E04', /기숙사|생활관|스타(타워|홈|빌)|[1-4]인실|룸투어|자취/],
  ['E05', /(?<![입개])학식|학생식당|아침밥|카페|급식|맛집|식당|빵지순례|푸드코트|후원의 집|요리/],
  ['E13', /창업|스타트업|팝업/],
  ['E12', /취업|진로|현장\s?실습|인턴|자격증|직무|채용|커리어|대기업|beSTAR/i],
  ['E11', /해외|교환학생|유학생|연수|글로벌|외국인|International|한\s?달 살기|파란사다리/i],
  ['E14', /봉사|국토대장정|나눔|헌혈/],
  ['E03', /동아리|학생회|총학|선거|투표|밴드|동방|서포터즈|JUNI:?ON|주니온|홍보대사\s?(모집|선발)/i],
  ['E09', /축제|대동제|페스티벌|JUMF/], // 2026-10-31 대동제 스케치가 「태권도 시범 무대」로 운동부에 가던 것: 축제 낱말은 운동 종목보다 먼저(공연·부스는 아래 E09에서)
  ['E10', /운동부|씨름|태권|축구|농구|야구|풋살|레슬링|싸울아비|체전|체육대회|U-?\s?리그/i],
  ['E20', /입학식|학위\s?수여|졸업식|개강식|기념식|선서식|오리엔테이션|\bOT\b|환영\s?(주간|프로그램|인사)|신입생 환영|특강|강연|포럼|세미나|간담회|발대식|해단식|학생\s?성공\s?주간|취임|출범식|개소식|개관식/],
  ['E09', /축제|대동제|공연|페스티벌|JUMF|부스|콘서트|버스킹|초대\s?가수/],
  ['E01', /수업|강의|실습|실기|과제|캡스톤|교수님|클래스/],
  ['E02', /[가-힣]+(학과|학부)|전공|과잠|단과대|[가-힣]{2,6}대학(을|를)?\s?소개/],
  ['E16', /소개팅|연애|커플|동기|선후배|썸|고백|데이트|단톡방|친구/],
  ['E17', /선배|동문|졸업생|조언|꿀팁|신입생|새내기|합격|후기|인터뷰|Q&A|브이로그|vlog|성공\s?스토리|롱터뷰/i],
  ['E15', /전주(?!대|캠퍼스)|한옥마을|객사|전북(?!대)|지역(?!\s?사회)|통학|시내버스|신시가지/], // 2026-10-30 「전북대학교」·「우석대 전주캠퍼스」·「지역사회 협력」이 타 대학 게시물을 전주·지역으로 끌어오던 것 막음
  ['E18', /캠퍼스|계절|봄|여름|가을|겨울|벚꽃|단풍|눈|공간|풍경|포토\s?(존|스팟)|날씨|하늘|노을|도서관|라운지|박물관/]
];
// 옛 분류 → [기본 주제 코드, 고를 수 있는 코드(null = 경험 코드 전부)]
var OLD2CODE = {
  '이벤트·참여': ['', null], '홍보대사 모집': ['E03', []], '입시·모집': ['E19', []], '브랜드 영상': ['', null],
  '동문 소식': ['E17', []], '성과·뉴스': ['', null], '체육부 소식': ['E10', []],
  '학사·생활 안내': ['E07', ['E08', 'E04', 'E05', 'E06', 'E12', 'E03', 'E15']],
  '행사·축제': ['E20', ['E09', 'E12', 'E13', 'E10', 'E14', 'E11', 'E03']],
  '시설·공간': ['E18', ['E04', 'E05']],
  '학과·전공': ['E02', ['E01']],
  '캠퍼스·계절': ['E18', ['E15']],
  '시즌 인사': ['', ['E06']],
  '정보·꿀팁': ['E17', null], '학생 이야기': ['E17', null], '예능·챌린지': ['', null], '기타': ['', null]
};
// 유형표: 코드 → [세부 유형, 큰 유형]
var TYPE_TABLE = {
  T01: ['브이로그', '브이로그·체험'], T02: ['하루 따라가기', '브이로그·체험'], T03: ['직접 체험', '브이로그·체험'], T04: ['먹방·맛 리뷰', '브이로그·체험'], T05: ['룸투어·왓츠인마이백', '브이로그·체험'],
  T06: ['1인 인터뷰', '인터뷰·토크'], T07: ['즉석 질문', '인터뷰·토크'], T08: ['토크·대담', '인터뷰·토크'],
  T09: ['학과 소개', '꿀팁·소개'], T10: ['수업 소개', '꿀팁·소개'], T11: ['공간 투어', '꿀팁·소개'], T12: ['정보·꿀팁', '꿀팁·소개'], T13: ['순위·추천', '꿀팁·소개'],
  T14: ['상황극·패러디', '예능·밈'], T15: ['POV·1인칭', '예능·밈'], T16: ['유형·공감 밈', '예능·밈'], T17: ['게임·퀴즈', '예능·밈'], T18: ['챌린지·댄스', '예능·밈'],
  T19: ['행사 스케치', '행사 스케치'], T20: ['무대·하이라이트', '행사 스케치'], T21: ['다큐', '행사 스케치'],
  T22: ['풍경·계절', '풍경·화보'], T23: ['룩북·화보', '풍경·화보'], T24: ['뮤직비디오', '풍경·화보'], T25: ['브랜드 필름', '풍경·화보'],
  T26: ['안내', '공지·소식'], T27: ['소식', '공지·소식'], T28: ['이벤트', '이벤트'], T29: ['인사 카드', '공지·소식'],
  // 큰 유형만 고른 경우(2026-10-24 담당자 확정: 학생은 질문 순서로 큰 유형 7개만, 세부는 선택). 번호 = 질문 순서
  G1: ['공지·소식', '공지·소식'], G2: ['예능·밈', '예능·밈'], G3: ['인터뷰·토크', '인터뷰·토크'], G4: ['브이로그·체험', '브이로그·체험'],
  G5: ['행사 스케치', '행사 스케치'], G6: ['꿀팁·소개', '꿀팁·소개'], G7: ['풍경·화보', '풍경·화보'],
  // 2026-10-24 담당자 「이벤트도 추가」: 참여형(댓글·응모·추첨)은 도달·저장·공유가 낮고 댓글이 약 28배 → 따로 봄. 질문은 맨 앞(참여를 받나?)
  G8: ['이벤트', '이벤트']
};
// 10-24 오전까지 쓴 큰 유형 이름 → 새 코드(「태그 수정」에 옛 이름이 적혀 있어도 읽히게)
var OLD_BIG_TYPE = { '따라가기': 'G4', '사람': 'G3', '소개·정보': 'G6', '예능': 'G2', '현장': 'G5', '비주얼': 'G7', '알림 카드': 'G1' };
// 참여형 이벤트 낱말(2026-10-24). 공지·소식으로 붙은 값도 이 낱말이 있으면 이벤트로 읽음(attachTags_)
var EVENT_RE = /이벤트|EVENT|𝗘𝗩𝗘𝗡𝗧|추첨|응모|당첨자?|댓글을? ?남겨|기프티콘|경품|선착순|증정|드롭!|나눠\s?드(려|립)/i; // 오프라인 배포(선착순·증정·굿즈 드롭)도 참여형(2026-10-24)
// 위에서부터 처음 맞는 것. 강한 안내 표시(【…안내】·신청 기간 등)는 영상 낱말보다 먼저
var TYPE_RE = [
  ['T28', EVENT_RE],
  ['T26', /【[^】]*(안내|모집|일정)[^】]*】|안내\s?📢|📢\s?안내|(신청|접수|모집)\s?기간|모집\s?요강|운영\s?(시간|안내)|오픈(해요|합니다|했어요|예정)|문을 열어요|서비스\s?(시작|오픈)/], // 새 서비스·공간 오픈 안내(2026-10-31 JJ AI 오픈)
  ['T15', /POV|𝗣𝗢𝗩|𝙋𝙊𝙑|1인칭/],
  ['T18', /챌린지|challenge|댄스|Dance|𝘿𝙖𝙣𝙘𝙚|춤/i],
  ['T17', /게임|퀴즈|맞혀|이상형\s?월드컵|밸런스|당신의 선택|버티기|초성|몇 초|초\s?안에/i], // VS·월드컵은 경기 안내·국가대표 소식에도 나와서 뺌
  ['T16', /유형|공감|특징|국룰/],
  ['T14', /상황극|콩트|패러디|복학생|대신맨|할 때\b|했을 때|현실|방위대/],
  ['T07', /물었|물어봤|즉석|길거리|Q&A|QnA|질문 Time/i],
  ['T08', /토크|솔까말|솔직히 까놓고|대담|라디오|수다/],
  ['T06', /인터뷰|만나다|성공\s?스토리|롱터뷰|이야기,? 들어/],
  ['T05', /룸투어|What'?s in my|왓츠인|가방\s?검사|필통/i],
  ['T04', /먹방|학식 (대전|투어|먹자)|맛 ?리뷰|메뉴 (TOP|추천)|먹어 ?봤/i],
  ['T01', /브이로그|vlog/i],
  ['T02', /의 하루|하루 (일과|루틴)|24시|공강/],
  ['T03', /체험왕|체험(?!\s?프로그램)|해 ?보기|해봤|가능할까|도전기/],
  ['T24', /\bMV\b|뮤직비디오/],
  ['T21', /다큐|documentary/i],
  ['T20', /하이라이트|무대|직캠|LIVE|라이브|공연 영상/i],
  ['T19', /스케치|𝗦𝗞𝗘𝗧𝗖𝗛|SKETCH|현장|비하인드/i],
  ['T23', /룩북|Look ?Book|화보|코디|패션/i],
  ['T13', /TOP\s?\d|순위|BEST\s?\d|추천/i],
  ['T12', /꿀팁|팁(?!스)|총?정리|방법|가이드/],
  ['T10', /오늘의 강의|수업|강의/],
  ['T09', /학과 투어|(학과|학부|대학|전공)[을를]?\s?소개|Login|전공 체험/],
  ['T11', /투어|둘러보기|구경|명소|공간 (소개|추천)|(라운지|홀|도서관|센터|기숙사|박물관)[을를]?\s?소개/],
  ['T22', /벚꽃|단풍|첫눈|눈 내|노을|풍경|하늘|드론|FPV|야경/],
  ['T29', /새해|크리스마스|추석|설날|어버이날|스승의|화이팅|파이팅|응원합니다/],
  ['T27', /선정|수상|우승|획득|📰|뉴스|성황리/]
];
// 옛 분류 → 유형 기본값 [영상일 때, 사진·카드일 때]
var OLD2TYPE = {
  '이벤트·참여': ['T28', 'T28'], '홍보대사 모집': ['T26', 'T26'], '입시·모집': ['T26', 'T26'], '브랜드 영상': ['T25', 'T25'],
  '동문 소식': ['T19', 'T27'], '성과·뉴스': ['T27', 'T27'], '체육부 소식': ['T19', 'T27'],
  '학사·생활 안내': ['T12', 'T26'], '행사·축제': ['T19', 'T19'], '시설·공간': ['T11', 'T11'], '학과·전공': ['T09', 'T09'],
  '정보·꿀팁': ['T12', 'T12'], '학생 이야기': ['T01', 'T19'], '캠퍼스·계절': ['T22', 'T22'], '시즌 인사': ['T29', 'T29'],
  '예능·챌린지': ['T14', 'T14'], '기타': ['', '']
};
var BIG_NAMES = ['수업·학과', '학사·장학', '캠퍼스 생활', '활동·진로', '행사·축제', '캠퍼스 공간', '전주·지역', '사람 이야기', '입시·입학'];
var N_OLD = { N1: '입시·모집', N2: '성과·뉴스', N3: '이벤트·참여', N4: '브랜드 영상' }; // 10-24 오전 @78에서 잠깐 쓴 경험 아닌 코드

function pickCode_(old, text) {
  var m = OLD2CODE[old] || OLD2CODE['기타'], t = String(text || '');
  var cand = m[1] === null ? EXP_RE.map(function (e) { return e[0]; }) : m[1];
  for (var i = 0; i < EXP_RE.length; i++) if (cand.indexOf(EXP_RE[i][0]) >= 0 && EXP_RE[i][1].test(t)) return EXP_RE[i][0];
  return m[0];
}
// 주제 코드 → {ec, g, s}. 코드가 없으면 「주제 없음」
function codeInfo_(ec) {
  var c = CODE_TABLE[ec];
  return c ? { ec: ec, g: c[1], s: c[0] } : { ec: '', g: NO_TOPIC, s: '' };
}
// 옛 분류 이름(「옛 분류/세부」·「숏폼·예능」·「스포츠」 포함) → 정리된 옛 분류, 아니면 ''
function oldCat_(v, text) {
  var old = String(v || '').split('/')[0].trim();
  if (old === '숏폼·예능') old = '예능·챌린지';
  if (old === '스포츠') old = legacySport_(text);
  var m = /^N\d\b/i.exec(old); if (m && N_OLD[m[0].toUpperCase()]) old = N_OLD[m[0].toUpperCase()];
  return OLD2CODE[old] ? old : '';
}
// 시트에 적힌 주제 값(코드 「E05」, 주제 이름, 큰 분류 이름, 옛 분류 이름)을 주제 코드로 — 「태그」 탭 옛 값·「태그 수정」 B열 공용
function resolveCode_(val, text) {
  var v = String(val || '').trim();
  if (!v || v === '기타' || v === NO_TOPIC || v === '없음') return '';
  var m = /^E(\d{1,2})\b/i.exec(v);
  if (m) { var k = 'E' + ('0' + m[1]).slice(-2); if (CODE_TABLE[k]) return k; }
  for (var ec in CODE_TABLE) if (CODE_TABLE[ec][0] === v) return ec;
  var old = oldCat_(v, text);
  if (old) return pickCode_(old, text); // 옛 이름이 먼저(행사·축제는 새 큰 분류와 이름이 같음)
  if (v === '캠퍼스·전주') { var e15 = EXP_RE.filter(function (e) { return e[0] === 'E15'; })[0]; return e15 && e15[1].test(text || '') ? 'E15' : 'E18'; } // 10-24 오전까지 쓴 큰 분류 이름
  if (BIG_NAMES.indexOf(v) >= 0) { for (var i = 0; i < EXP_RE.length; i++) if (CODE_TABLE[EXP_RE[i][0]][1] === v && EXP_RE[i][1].test(text || '')) return EXP_RE[i][0]; for (var c in CODE_TABLE) if (CODE_TABLE[c][1] === v) return c; }
  return '';
}
// 유형: 낱말 → 옛 분류 기본값. video = 영상 게시물(유튜브·hong·릴스)
function pickType_(old, text, video) {
  var t = String(text || '');
  for (var i = 0; i < TYPE_RE.length; i++) if (TYPE_RE[i][1].test(t)) return TYPE_RE[i][0];
  var d = OLD2TYPE[old] || OLD2TYPE['기타'];
  return d[video ? 0 : 1];
}
// 시트에 적힌 유형 값(코드 「T14」, 세부 유형 이름) → 코드
function resolveType_(val) {
  var v = String(val || '').trim();
  if (!v) return '';
  var m = /^T(\d{1,2})\b/i.exec(v);
  if (m) { var k = 'T' + ('0' + m[1]).slice(-2); if (TYPE_TABLE[k]) return k; }
  var g = /^G([1-8])\b/i.exec(v);
  if (g) return 'G' + g[1];
  if (OLD_BIG_TYPE[v]) return OLD_BIG_TYPE[v];
  var vn = v.replace(/[·\s]/g, '');
  for (var tc in TYPE_TABLE) if (TYPE_TABLE[tc][0].replace(/[·\s]/g, '') === vn) return tc;
  if (v === '상황극·콩트' || v === '상황극' || v === '패러디') return 'T14';
  return '';
}
function typeInfo_(tc) {
  var t = TYPE_TABLE[tc];
  return t ? { tc: tc, ty: t[0], tg: t[1] } : { tc: '', ty: '', tg: '' };
}
function isVideo_(channel, type) {
  return !/인스타/.test(channel || '') || /릴스|영상|reel|video/i.test(String(type || ''));
}
function tagCode_(text, channel, type) {
  var t = String(text || ''), old = tagCategory(t, channel);
  return { ec: seriesCode_(t) || pickCode_(old, t), tc: pickType_(old, t, isVideo_(channel, type)) };
}
// 시리즈별 주제(2026-10-28 담당자 「아바타 소개팅은 기본적으로 학과/체육부/동아리 소개 콘텐츠」): 「소개팅」 낱말로 연애·관계(E16)에 가지 않게
// 학과·학부·전공 → E02 학과·전공 소개, 동아리 → E03, 운동부·종목 → E10, 그 밖 → E02
function seriesCode_(t) {
  if (!/아바타\s?소개팅/.test(t)) return '';
  if (/학과|학부|전공/.test(t)) return 'E02';
  if (/동아리/.test(t)) return 'E03';
  if (/운동부|체육부|씨름|축구|농구|야구|배구|태권도|유도|검도|싸울아비/.test(t)) return 'E10';
  return 'E02';
}

// ───────── 제작 주체 · 참여자 ─────────
// 기본 명단(홍보대사·근로장학생·직원 실명)은 git 밖 gas/Names.gs에 둠(2026-10-30, 공개 저장소라). clasp로는 Apps Script에 함께 올라감(.claspignore !Names.gs)
// 파일을 읽는 순서와 상관없이 Names.gs 값이 남게 이미 있는 값을 그대로 씀. Names.gs가 없으면 빈 목록 → 「명단」 탭 값만 씀
// 홍보실 직원(STAFF) — 이름이 있어도 자체 제작 · 근로장학생(WORKSTUDY) — 홍보대사가 아닌 이름은 기본적으로 근로장학생으로 봄
var AMBASSADORS = typeof AMBASSADORS !== 'undefined' && AMBASSADORS ? AMBASSADORS : [];
var WORKSTUDY = typeof WORKSTUDY !== 'undefined' && WORKSTUDY ? WORKSTUDY : [];
var STAFF = typeof STAFF !== 'undefined' && STAFF ? STAFF : [];
// 「명단」 역할 '서포터즈'(대학혁신지원사업 JUNI:ON 등 학과·기관 학생 기자단) → 제작 주체 학과·기관 협업
// 「명단」 역할 '출연'(크레딧에 이름이 있지만 제작자가 아닌 동아리원·출연자) → 참여자·제작 판단에서 뺌
var PARTNER = [], EXCLUDE = [];
var LEFT = []; // 「명단」 메모에 「활동 끝」이 있는 사람(2026-10-27) — 보드 사람별 성과에 표시
var NAME_STOP = /(학과|학부|대학|대학교|교수|센터|사업단|위원회|학생회|홍보실|홍보대사|서포터즈|콘텐츠|숏폼|유튜브|인스타|기획|제작|촬영|편집|출연|시나리오|재학생|박물관|지원실|입학처|입학|협조|제공|그림|디자인|사진|영상|음악|내레이션|나레이션|썸네일|자막|모델|도움|주니온|홈페이지|전주대|자세히|애플워치|졸업생|베이스|글로벌|호텔리어|서비스|이벤트|당첨자|안내|일정|장소|기간|문의|블로그|페이스북|트위터|카카오톡)$/;

function creditBlock(caption) {
  var c = String(caption || '');
  var i = c.search(/(^|\n)[^\p{L}\p{N}\n]*(제작|촬영|편집|기획|Created by)\s*($|\n|[:|▪]|&| 및|·|by)/u);
  if (i < 0) {
    // JJ 스튜디오 「크레딧 복사」 형식: 「🎬 제목(또는 시리즈 | 회차)」 다음 줄이 「▪️ 이름 | 학과」(2026-11-04). 제목 줄은 이름·홍보대사 판정에서 뺌
    var jj = /(?:^|\n)[ \t]*🎬[^\n]*\n(?=[ \t]*[▪🔸])/u.exec(c);
    if (!jj) return '';
    i = jj.index + jj[0].length;
  }
  var b = c.slice(i, i + 420);
  var j = b.search(/\n\s*-\s*\n|\n\s*#|\n\s*\n\s*[^▪🔸\s]/u);
  if (j > 0) b = b.slice(0, j);
  return b;
}
// 크레딧 블록에서 이름 추출 → [{n, amb}] (amb: 그 줄이나 머리줄에 '홍보대사'가 있음)
function creditNames(caption) {
  var b = creditBlock(caption);
  if (!b) return [];
  var lines = b.split('\n');
  var headAmb = /홍보대사/.test(lines[0]);
  var out = [], seen = {}, skip = false;
  for (var k = 0; k < lines.length; k++) {
    var line = lines[k];
    if (/출연|교수님/.test(line)) { skip = /출연/.test(line); continue; }
    if (skip && /^\s*🔸/u.test(line)) continue;
    skip = false;
    if (/대외협력홍보실/.test(line)) continue;
    var amb = headAmb || /홍보대사/.test(line);
    var toks = line.replace(/\([^)]*\)/g, ' ').split(/[\s,&·|:▪️🔸@\/]+/u);
    for (var t = 0; t < toks.length; t++) {
      var n = toks[t];
      if (seen[n] || STAFF.indexOf(n) >= 0 || EXCLUDE.indexOf(n) >= 0) continue;
      if (!inRoster_(n) && !nameLike_(n)) continue; // 명단 이름(2~4자) 또는 이름 모양(성+2자)만
      seen[n] = 1; out.push({ n: n, amb: amb });
    }
  }
  return out;
}
function inRoster_(n) { return AMBASSADORS.indexOf(n) >= 0 || WORKSTUDY.indexOf(n) >= 0 || PARTNER.indexOf(n) >= 0; }
// 명단에 없는 크레딧 토큰이 사람 이름처럼 보이는가: 한글 3자 · 흔한 성으로 시작 · 불용어·조사·기관 접미어가 아님
// (2자·4자는 '안내'·'신청'·'홍보대사'처럼 이름이 아닌 말이 많아 명단에 있을 때만 인정)
var NAME_SURNAMES = '김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진나지엄채원천방공현함변금';
var NAME_STOP2 = /(을|를|에서|으로|에게|까지|부터|처럼|도록|니다|해요|하는|하고|했던|있는|없는|들의|들이|생|팀|단|님|회|실|청|처|관|시|군|가)$|^(오류가|정확한|금요일|금메달|이야기|이번에|이번주|이용권|정보원|전주시|한국어|한국인|홍보팀|홍보부|기획단|기자단|운영진|지원단|관계자|선생님|작업물|안녕하|감사합|최고의|최신판|김치전|조회수|장학금|장학생|전공자|전체적|오리엔|유튜버|성공적|차세대|주인공|구독자|진로탐|나만의|우리의|함께한)$/;
function nameLike_(n) {
  return /^[가-힣]{3}$/.test(n) && NAME_SURNAMES.indexOf(n.charAt(0)) >= 0 && !NAME_STOP.test(n) && !NAME_STOP2.test(n);
}
// 역할은 「명단」(없으면 코드 기본 명단) 기준. 명단에 없는 이름은 '미확인'
function roleOf(name, ambCtx) {
  if (/^@/.test(name)) return '홍보대사'; // hong 크레딧 아이디 중 「아이디 매칭」에 이름이 없는 것
  if (WORKSTUDY.indexOf(name) >= 0) return '근로장학생';
  if (PARTNER.indexOf(name) >= 0) return '서포터즈';
  if (AMBASSADORS.indexOf(name) >= 0) return '홍보대사';
  return '미확인';
}

// channel: 인스타그램 | 유튜브 | hong._.video | (타 대학 계정명)
// m: { views, likes } — 유튜브 광고 추정에 사용
// 반환: { p: 제작 주체, w: [참여자 이름], roles: {이름: 역할} }
function tagProducer(channel, caption, m) {
  var c = String(caption || '');
  var res = { p: '자체 제작', w: [], roles: {} };
  if (channel === 'hong._.video') {
    // 홍보대사 운영 계정: 크레딧(「🎬 by …」)과 상관없이 모두 홍보대사 제작
    res.p = '홍보대사';
    // 참여자: 「🎬by. 아이디」 → 「아이디 매칭」 이름(없으면 @아이디). 크레딧이 없으면 「담당 시리즈」 낱말이 캡션에 있는 사람
    var mm = /\bby\.?\s*:?\s*((?:@?[A-Za-z0-9._]{2,30}(?:\s*[,&\/·]\s*|\s+(?=@)))*@?[A-Za-z0-9._]{2,30})/i.exec(c);
    var ids = mm ? mm[1].split(/[\s,&\/·]+/).map(function (x) { return x.replace(/^@/, '').replace(/\.+$/, ''); }).filter(function (x) { return x.length >= 2; }) : [];
    ids.forEach(function (id) { var nm = HANDLES[id.toLowerCase()] || '@' + id; if (res.w.indexOf(nm) < 0) { res.w.push(nm); res.roles[nm] = roleOf(nm); } });
    if (!res.w.length) SERIES.forEach(function (x) { if (x[0] && c.indexOf(x[0]) >= 0 && res.w.indexOf(x[1]) < 0) { res.w.push(x[1]); res.roles[x[1]] = roleOf(x[1]); } });
    return res;
  }
  if (channel !== '인스타그램' && channel !== '유튜브') { res.p = '타 대학'; return res; }
  var credit = creditBlock(c);
  var names = creditNames(c);
  var hasAmb = /홍보대사/.test(credit), hasWork = false, hasPartner = /서포터즈|JUNI:?ON|주니온/i.test(credit); // 크레딧에 서포터즈가 적혀 있으면 명단 없이도 협업
  names.forEach(function (x) {
    var r = roleOf(x.n, x.amb);
    res.w.push(x.n); res.roles[x.n] = r;
    if (r === '홍보대사') hasAmb = true; else if (r === '서포터즈') hasPartner = true; else hasWork = true; // '미확인'(명단에 없는 이름)도 예전처럼 근로장학생 제작으로 봄
  });
  if (hasAmb) res.p = '홍보대사';
  else if (hasWork && !(hasPartner && names.every(function (x) { return roleOf(x.n) !== '근로장학생'; }))) res.p = '근로장학생'; // 서포터즈와 미확인만 있으면 협업으로
  else if (hasPartner) res.p = '학과·기관 협업';
  else if (/Created by|by\s*@/.test(credit)) res.p = '학생 크리에이터';
  else if (/(협조|제공|서포터즈|총학생회|주니온|JUNI:?ON|사업단|위원회)/i.test(credit) && !/대외협력홍보실/.test(credit)) res.p = '학과·기관 협업';
  return res;
}

// 광고 조회 패턴 (광고 리포트에 없는 기간의 보조 판단): 조회 10만 이상인데 1만 조회당 좋아요 3개 미만
function isAdPattern(m) { return !!(m && m.views >= 100000 && (m.likes || 0) / m.views * 1e4 < 3); }


// ───────── 시트 연동 ─────────
function ensureTagSheets_(ss) {
  let sh = ss.getSheetByName(ROSTER_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ROSTER_SHEET);
    const rows = [['이름', '역할', '메모']]
      .concat(AMBASSADORS.map(n => [n, '홍보대사', '']))
      .concat(WORKSTUDY.map(n => [n, '근로장학생', '']))
      .concat(STAFF.map(n => [n, '직원', '이름이 있어도 자체 제작']));
    sh.getRange(1, 1, rows.length, 3).setValues(rows);
    sh.setFrozenRows(1); sh.getRange('A1:C1').setFontWeight('bold');
    sh.getRange(rows.length + 2, 1).setValue('※ 홍보대사·근로장학생 명단. 역할을 바꾸거나 이름을 추가하면 다음 태그 계산부터 반영돼요. 역할: 홍보대사 · 근로장학생 · 직원 · 동문 · 서포터즈(학과·기관 협업으로 집계) · 출연(제작자가 아님, 참여자에서 뺌). 명단에 없는 크레딧 이름은 역할 「미확인」으로 표시하고, 제작 주체는 근로장학생으로 봐요.');
  }
  sh = ss.getSheetByName(ID_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ID_SHEET);
    sh.getRange(1, 1, 1, 3).setValues([['이름', '인스타 아이디', '담당 시리즈']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 2).setNote('캡션 크레딧에 이름 대신 적히는 인스타 아이디(예: 🎬by. jarchiveo). @ 없이, 여러 개면 쉼표로.');
    sh.getRange(1, 3).setNote('크레딧이 없는 hong 게시물을 이 사람 것으로 볼 캡션 낱말(예: 복학생). 여러 개면 쉼표로.');
  }
  // 첫 채움: 탭이 비어 있고 Apps Script 프로젝트에 idSeed_(실명이라 git 밖 IdSeed.gs)가 있으면 그 줄을 넣는다
  if (sh.getLastRow() < 2 && typeof idSeed_ === 'function') { const seed = idSeed_(); if (seed && seed.length) sh.getRange(2, 1, seed.length, 3).setNumberFormat('@').setValues(seed); }
  sh = ss.getSheetByName(ADMAP_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ADMAP_SHEET);
    const rows = [['캠페인 이름(구글애즈)', '유튜브 영상 ID (쉼표로 여러 개, @제목일부)', '연결 확실도(확인/추정)']].concat(ADMAP_SEED);
    sh.getRange(1, 1, rows.length, 3).setValues(rows);
    sh.setFrozenRows(1); sh.getRange('A1:C1').setFontWeight('bold');
  }
  sh = ss.getSheetByName(ADPLAN_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ADPLAN_SHEET);
    sh.getRange(1, 1, 1, 7).setValues([['캠페인 이름(일부)', '시작일', '종료일', '예산(원)', '목표', '대상 영상 ID', '메모']]);
    sh.setFrozenRows(1); sh.getRange('A1:G1').setFontWeight('bold');
    sh.getRange(3, 1).setValue('※ 앞으로 집행할 광고를 한 줄씩 적어요. 캠페인 이름은 구글애즈 캠페인 이름의 일부만 적어도 되고, 그 이름이 들어간 캠페인 실적을 합산해 대시보드 「광고」 탭에 예산 소진율·기간 경과로 보여줘요. (이 안내 줄은 지워도 돼요)');
  }
  sh = ss.getSheetByName(TAGFIX_SHEET);
  if (!sh) {
    sh = ss.insertSheet(TAGFIX_SHEET);
    sh.getRange(1, 1, 1, 4).setValues([['콘텐츠키 또는 URL', '분류', '제작', '메모']]);
    sh.setFrozenRows(1); sh.getRange('A1:D1').setFontWeight('bold');
  }
  if (sh.getLastColumn() < 6 || String(sh.getRange(1, 5).getValue()) !== '경험영역') {
    sh.getRange(1, 5, 1, 2).setValues([['경험영역', '코너']]).setFontWeight('bold');
    sh.getRange(1, 5).setNote('경험 영역 코드 최대 2개(예: E04,E05). 코드는 _도구/scripts/성과분석/경험영역.tsv · 비우면 보드가 자동 제안을 「제안」으로 표시');
    sh.getRange(1, 6).setNote('코너 이름(예: 가이드·피플·클래스·스팟·뉴스·없음). 이름은 바뀔 수 있어 보드는 적힌 그대로 씀');
  }
  if (sh.getMaxColumns() < 7) sh.insertColumnsAfter(sh.getMaxColumns(), 7 - sh.getMaxColumns());
  if (String(sh.getRange(1, 7).getValue()) !== '유형') {
    sh.getRange(1, 7).setValue('유형').setFontWeight('bold').setNote('세부 유형 이름이나 코드(예: 브이로그 · T01, 상황극·패러디 · T14). 유형표는 _도구/scripts/성과분석/유형.tsv · 비우면 자동값(보드에 「자동」)');
    sh.getRange(1, 2).setNote('주제: 경험 영역 코드(E05)·이름이나 예전 분류 이름. 「제외」 = 보드에서 뺌');
  }
  if (sh.getMaxColumns() < 8) sh.insertColumnsAfter(sh.getMaxColumns(), 8 - sh.getMaxColumns());
  if (String(sh.getRange(1, 8).getValue()) !== '출처') {
    sh.getRange(1, 8).setValue('출처').setFontWeight('bold').setNote('이 줄의 주제·유형을 누가 붙였나. 비움 = 사람 · 「검토」 = Claude가 붙이고 담당자가 확인 · 「Claude」 = 아직 확인 전. 보드 성과 비교는 사람·검토만 씀');
  }
  sh = ss.getSheetByName(TAG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(TAG_SHEET);
    sh.getRange(1, 1, 1, 7).setValues([['채널', '콘텐츠키', '분류', '제작', '참여자', '계산일', 'URL']]);
    sh.setFrozenRows(1);
  }
  if (sh.getMaxColumns() < 9) sh.insertColumnsAfter(sh.getMaxColumns(), 9 - sh.getMaxColumns());
  if (sh.getRange(1, 9).getValue() !== '유형 코드(자동)') {
    sh.getRange(1, 3).setValue('주제 코드(자동)').setNote('분류표(2026-10-24): 주제 = 경험 영역 E01~E20(빈칸 = 주제 없음). 규칙이 붙인 값');
    sh.getRange(1, 8).setValue('최종 분류').setNote('「태그 수정」을 반영한 값 = 보드·분석이 쓰는 값. 주제 · 유형');
    sh.getRange(1, 9).setValue('유형 코드(자동)').setNote('유형 T01~T29(브이로그·행사 스케치·상황극·패러디 등, 큰 유형 7개). 규칙이 붙인 값 — 사람이 정하면 「태그 수정」 G열');
  }
  importTagFixOnce_(ss);
  promoteTagFixOnce_(ss);
  promoteYtTagFixOnce_(ss);
  setExpOnce_(ss);
  markLeftOnce_(ss);
  rosterAddOnce_(ss);
  tagFixSetOnce_(ss);
}
// 담당자가 채팅에서 정한 주제를 「태그 수정」에 한 번 적음(출처 비움 = 사람). 같은 주소 줄이 있으면 B열만 바꿈. 키마다 한 번만
// 2026-11-08: 정림건축 강연 캐러셀(자동 규칙 「창업」 E13) → 짠중앙 강연 릴스와 같은 「취업·진로·현장실습」 E12
// 2026-11-10: 축구학과 인터뷰 카드뉴스 — 크레딧 이름이 명단에 없어 근로장학생으로 잡힘 → 제작 「자체 제작」(일반 재학생 섭외, 주제는 그대로)
// 줄: [주소, 주제 코드(비우면 그대로), 메모, 제작(비우면 그대로)]
const TAGFIX_SET = [['https://www.instagram.com/p/DfRq72mkxeb/', 'E12', '2026-11-08 담당자 확인: 기업 실무자 강연(창업 아님)'],
  ['https://www.instagram.com/p/DfhFY-akzCS/', '', '2026-11-10 담당자 확인: 일반 재학생 섭외 인터뷰(근로장학생 아님)', '자체 제작']];
function tagFixSetOnce_(ss) {
  const p = PropertiesService.getScriptProperties(), sh = ss.getSheetByName(TAGFIX_SHEET);
  if (!sh) return;
  TAGFIX_SET.forEach(([k, code, memo, prod]) => {
    const pk = 'TAGFIX_SET_' + k.replace(/\W/g, '').slice(-24) + '_' + (code || '') + (prod ? '_' + prod.replace(/\s/g, '') : '');
    if (p.getProperty(pk)) return;
    const n = sh.getLastRow() - 1, v = n > 0 ? sh.getRange(2, 1, n, 1).getValues() : [];
    const i = v.findIndex(r => String(r[0]).trim() === k);
    if (i >= 0) {
      if (code) { sh.getRange(i + 2, 2).setValue(code); sh.getRange(i + 2, 8).setValue(''); }
      if (prod) sh.getRange(i + 2, 3).setValue(prod);
      sh.getRange(i + 2, 4).setValue(memo);
    } else { const at = sh.getLastRow() + 1; sh.getRange(at, 1).setNumberFormat('@'); sh.getRange(at, 1, 1, 8).setValues([[k, code || '', prod || '', memo, '', '', '', '']]); }
    p.setProperty(pk, new Date().toISOString());
  });
}
// 「명단」에 사람 한 번 넣기(2026-11-10): 실명이라 git 밖 IdSeed.gs의 rosterAddSeed_()에만 둠. 이름이 이미 있으면 그대로
function rosterAddOnce_(ss) {
  if (typeof rosterAddSeed_ !== 'function') return;
  const sh = ss.getSheetByName(ROSTER_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const have = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0]).trim());
  rosterAddSeed_().forEach(row => {
    if (have.indexOf(row[0]) >= 0) return;
    // 맨 아래 안내 문구(※) 줄 위에 넣음
    const last = sh.getLastRow(), note = /^※/.test(String(sh.getRange(last, 1).getValue()));
    if (note) { sh.insertRowBefore(last); sh.getRange(last, 1, 1, 3).setValues([row]); }
    else sh.getRange(last + 1, 1, 1, 3).setValues([row]);
    have.push(row[0]);
  });
}
// 나간 홍보대사(2026-10-27): 이름은 실명이라 git 밖 IdSeed.gs의 leftSeed_()에만 둠 → 「명단」 메모에 「활동 끝」을 한 번 적음(이미 있으면 그대로). 앞으로는 메모 칸에 직접 적으면 됨
function markLeftOnce_(ss) {
  if (typeof leftSeed_ !== 'function') return;
  const sh = ss.getSheetByName(ROSTER_SHEET), L = leftSeed_();
  if (!sh || sh.getLastRow() < 2 || !L || !L.length) return;
  const rg = sh.getRange(2, 1, sh.getLastRow() - 1, 3), v = rg.getValues();
  let ch = 0;
  v.forEach(r => { if (L.indexOf(String(r[0]).trim()) >= 0 && !/활동 ?끝/.test(String(r[2]))) { r[2] = String(r[2] || '') ? r[2] + ' · 활동 끝' : '활동 끝'; ch++; } });
  if (ch) sh.getRange(2, 3, v.length, 1).setValues(v.map(r => [r[2]]));
}

// 「태그 수정」 한 번만 가져오기(2026-10-24 담당자 「진행」): Claude가 글을 읽고 붙인 주제·유형(2025-01 이후 400건)을 출처 「Claude」(확인 전)로 맨 아래에 붙임.
// 원본 = 드라이브 시트(URL·분류·메모·유형·출처). 이미 같은 URL 줄이 있으면 건너뜀(사람이 적은 값 우선). 가져온 뒤 스크립트 속성에 기록해 다시 하지 않음
const TAGFIX_IMPORT_ID = '1-DTwIOT2vfE09ZJljB5q5_hQyg5UCtHRcE-M0ZFGfKg';
// 같은 날 두 번째: 유튜브 2021~2024(+인스타 1건) Claude 판정 662건. 유튜브는 영상 ID만 적혀 있어 주소로 되돌림, 메모 「낮음」 = 확신 낮음
const TAGFIX_IMPORTS = [
  { id: TAGFIX_IMPORT_ID, memo: 'Claude 판정 2026-10-24' },
  { id: '1B0beVZ2eQnH27DGsd-IpIwMydn34tFUKe9GyIDfCha4', memo: 'Claude 판정 2026-10-24 (2021~2024)' },
  { id: '1YrSqczcdBxZ8YRTO2uGXckZcDB5lOAaOlHZ5Q8foikc', memo: 'Claude 판정 2026-10-24 (2017~2020)' }
];
function importTagFixOnce_(ss) {
  TAGFIX_IMPORTS.forEach(s => { try { importTagFixFrom_(ss, s.id, s.memo); } catch (e) {} });
  // 2026-10-29 1,005건(TagSeed.gs)은 「태그 수정」에 이미 들어가 2026-11-10 파일을 뺌. 원본 = 05_데이터 분석/02_분석 결과/2026-10-29_주제·유형 정독 라벨 인스타 과거·hong(시험).tsv
}
function importTagFixFrom_(ss, id, memo) {
  const pk = 'TAGFIX_IMPORTED_' + id.slice(0, 12);
  if (PropertiesService.getScriptProperties().getProperty(pk)) return;
  let src = null;
  try { src = SpreadsheetApp.openById(id).getSheets()[0]; } catch (e) { return; }
  if (!src || src.getLastRow() < 2) return;
  importTagFixRows_(ss, pk, src.getRange(2, 1, src.getLastRow() - 1, Math.min(5, src.getLastColumn())).getDisplayValues(), memo);
}
// 원본 줄 [주소 또는 콘텐츠키, 주제, 메모(낮음), 유형, 출처] → 「태그 수정」 맨 아래
function importTagFixRows_(ss, pk, src, memo) {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty(pk)) return;
  const sh = ss.getSheetByName(TAGFIX_SHEET);
  if (!sh || !src || !src.length) return;
  const have = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(r => { have[String(r[0]).trim()] = 1; });
  const url = v => { const s = String(v).trim(); return /^[\w-]{11}$/.test(s) ? 'https://www.youtube.com/watch?v=' + s : s; };
  const rows = src
    .map(r => [url(r[0])].concat(r.slice(1)))
    .filter(r => (/^https:\/\//.test(r[0]) || /^\d{4}-\d{2}-\d{2}\|/.test(r[0])) && !have[r[0]]) // 주소 없는 게시물(인스타 과거·hong)은 콘텐츠키(2026-10-29)
    .map(r => { const m = String(r[2] || '').trim(); return [r[0], String(r[1]).trim(), '', memo + (m ? ' · ' + (m === '낮음' ? '확신 낮음' : m) : ''), '', '', String(r[3]).trim(), String(r[4] || '').trim() || 'Claude']; });
  if (rows.length) { const at = sh.getLastRow() + 1; sh.getRange(at, 1, rows.length, 1).setNumberFormat('@'); sh.getRange(at, 1, rows.length, 8).setValues(rows); }
  p.setProperty(pk, new Date().toISOString() + ' · ' + rows.length + '줄');
}
// 담당자 30건 확인(2026-10-24, 26/30 맞음 · 유형 30/30 · 주제 4건 틀림 「태그 확인 30건」 https://claude.ai/artifact/FL6aHcJxozszhn2SWinNGs)
// → 확신 높은 Claude 판정 줄(메모가 정확히 「Claude 판정 2026-10-24」)을 출처 「검토」로. 확인에서 주제가 틀린 4건과 「확신 낮음」은 「Claude」로 남김. 가져오기 뒤 한 번만
const TAGFIX_PROMOTE_SKIP = ['https://www.instagram.com/p/DdQTvb-k0od/', 'https://www.youtube.com/watch?v=sO_1i6NcvHU', 'https://www.instagram.com/p/DZMuSzPkxcF/', 'https://www.youtube.com/watch?v=woN03we0iy4'];
function promoteTagFixOnce_(ss) {
  const p = PropertiesService.getScriptProperties(), pk = 'TAGFIX_PROMOTED_20261024';
  if (p.getProperty(pk) || !p.getProperty('TAGFIX_IMPORTED_' + TAGFIX_IMPORT_ID.slice(0, 12))) return;
  const sh = ss.getSheetByName(TAGFIX_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const rg = sh.getRange(2, 1, sh.getLastRow() - 1, 8), v = rg.getValues();
  let n = 0;
  const h = v.map(r => {
    const ok = String(r[3]).trim() === 'Claude 판정 2026-10-24' && String(r[7]).trim() === 'Claude' && TAGFIX_PROMOTE_SKIP.indexOf(String(r[0]).trim()) < 0;
    if (ok) n++;
    return [ok ? '검토' : r[7]];
  });
  if (n) sh.getRange(2, 8, h.length, 1).setValues(h);
  p.setProperty(pk, new Date().toISOString() + ' · ' + n + '줄');
}
// 담당자 유튜브 30건 확인(2026-10-26, 26/27 맞음 · 3건 빈칸 · 15번 주제 틀림 「유튜브 태그 확인 30건」 https://claude.ai/artifact/LVyNtQ4v4cAp4Skxk1QqrV)
// → 유튜브 2017~2024 확신 높은 Claude 판정 줄(메모가 정확히 아래 둘 중 하나)을 출처 「검토」로. 15번은 주제를 E18로 고쳐 「검토」, 7번(광고 집행 기록 없는 CF)은 「Claude」로 남김. 한 번만
const YT_PROMOTE_MEMO = ['Claude 판정 2026-10-24 (2021~2024)', 'Claude 판정 2026-10-24 (2017~2020)'];
const YT_PROMOTE_SKIP = ['https://www.youtube.com/watch?v=cO8P14eAFys'];
const YT_PROMOTE_FIX = { 'https://www.youtube.com/watch?v=HlKoJrggqss': 'E18' };
function promoteYtTagFixOnce_(ss) {
  const p = PropertiesService.getScriptProperties(), pk = 'TAGFIX_YT_PROMOTED_20261026';
  if (p.getProperty(pk)) return;
  const sh = ss.getSheetByName(TAGFIX_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues();
  let n = 0;
  const b = [], h = v.map((r, i) => {
    const u = String(r[0]).trim();
    b.push([YT_PROMOTE_FIX[u] || r[1]]);
    const ok = /^https:\/\/www\.youtube\.com\//.test(u) && YT_PROMOTE_MEMO.indexOf(String(r[3]).trim()) >= 0 && String(r[7]).trim() === 'Claude' && YT_PROMOTE_SKIP.indexOf(u) < 0;
    if (ok) n++;
    return [ok ? '검토' : r[7]];
  });
  if (n) { sh.getRange(2, 2, b.length, 1).setValues(b); sh.getRange(2, 8, h.length, 1).setValues(h); }
  p.setProperty(pk, new Date().toISOString() + ' · ' + n + '줄');
}
// 경험영역 두 번째 코드(2026-10-24 담당자 「응」, 이번 분기 29개 대조): 「태그 수정」 E열이 비었으면 채움. 줄이 없으면 A·D·E·H(Claude)만 새로 붙임.
// g = 주제(B열)도 바꿈(축제가 아닌 사인회 등). hong은 주소가 없어 「hong 게시물」 탭에서 게시일 + 캡션 앞부분으로 주소를 찾음. 한 번만(스크립트 속성)
const EXP_SET_20261024 = [
  { u: 'https://www.youtube.com/watch?v=OUeQ02IaHdM', ex: 'E08,E12' },
  { u: 'https://www.instagram.com/reel/Ded_06iTVjV/', ex: 'E13,E12' },
  { u: 'https://www.youtube.com/watch?v=IMLUSm0l-l8', ex: 'E13,E12' },
  { u: 'https://www.youtube.com/watch?v=3dfJnFj2P5Y', ex: 'E10,E20', g: 'E10' },
  { u: 'https://www.youtube.com/watch?v=4xgaV6TM0mI', ex: 'E02,E16' },
  { hong: ['2026-10-14', '한식조리학과 4학년'], ex: 'E02,E12' },
  { u: 'https://www.instagram.com/p/Dd_HkROEx28/', ex: 'E09,E20', g: 'E09' },
  { u: 'https://www.instagram.com/p/DejJVm0E8ZN/', ex: 'E19,E02' },
  { u: 'https://www.instagram.com/p/DeqldZpkxWg/', ex: 'E18,E06' },
  { u: 'https://www.instagram.com/p/DeterXdE2rD/', ex: 'E18,E06' }
];
function setExpOnce_(ss) {
  const p = PropertiesService.getScriptProperties(), pk = 'EXP_SET_20261024';
  if (p.getProperty(pk)) return;
  const sh = ss.getSheetByName(TAGFIX_SHEET); if (!sh) return;
  const hs = ss.getSheetByName(HONG_POSTS), hv = hs && hs.getLastRow() > 1 ? hs.getRange(2, 1, hs.getLastRow() - 1, 5).getDisplayValues() : [];
  const hongUrl = h => { const r = hv.find(x => String(x[1]).slice(0, 10) === h[0] && String(x[3]).indexOf(h[1]) >= 0); return r ? String(r[4]).trim() : ''; };
  const last = sh.getLastRow(), v = last > 1 ? sh.getRange(2, 1, last - 1, 8).getValues() : [], at = {};
  v.forEach((r, i) => { at[String(r[0]).trim()] = i; });
  const add = []; let n = 0;
  EXP_SET_20261024.forEach(e => {
    const u = e.u || hongUrl(e.hong); if (!u) return;
    const i = at[u];
    if (i == null) { add.push([u, e.g || '', '', '경험영역 두 번째 코드 Claude 2026-10-24', e.ex, '', '', 'Claude']); n++; return; }
    if (!String(v[i][4]).trim()) { sh.getRange(i + 2, 5).setValue(e.ex); n++; }
    if (e.g && String(v[i][1]).trim()) sh.getRange(i + 2, 2).setValue(e.g);
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 8).setValues(add);
  p.setProperty(pk, new Date().toISOString() + ' · ' + n + '줄');
}

// 「명단」 → 코드 기본 명단 덮어쓰기
function loadRoster_(ss) {
  const sh = ss.getSheetByName(ROSTER_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  const amb = [], ws = [], st = [], pt = [], ex = [];
  LEFT = [];
  v.forEach(r => {
    const n = String(r[0]).trim(), role = String(r[1]).trim();
    if (!/^[가-힣]{2,4}$/.test(n)) return;
    if (/활동 ?끝/.test(String(r[2]))) LEFT.push(n);
    if (role === '홍보대사') amb.push(n); else if (role === '근로장학생') ws.push(n); else if (role === '직원') st.push(n);
    else if (role === '동문' && ALUMNI.indexOf(n) < 0) ALUMNI.push(n);
    else if (role === '서포터즈' || role === '협업') pt.push(n);
    else if (role === '출연' || role === '제외') ex.push(n);
  });
  if (amb.length || ws.length) { AMBASSADORS = amb; WORKSTUDY = ws; STAFF = st; }
  PARTNER = pt; EXCLUDE = ex;
  // 아이디 매칭
  HANDLES = {}; SERIES = [];
  const ih = ss.getSheetByName(ID_SHEET);
  if (ih && ih.getLastRow() > 1) ih.getRange(2, 1, ih.getLastRow() - 1, 3).getValues().forEach(r => {
    const nm = String(r[0]).trim(); if (!/^[가-힣]{2,4}$/.test(nm)) return;
    if (!inRoster_(nm)) AMBASSADORS.push(nm); // 명단에 없으면 hong 제작자 = 홍보대사로 본다
    String(r[1] || '').split(/[,\s]+/).map(x => x.replace(/^@/, '').trim().toLowerCase()).filter(Boolean).forEach(id => { HANDLES[id] = nm; });
    String(r[2] || '').split(',').map(x => x.trim()).filter(Boolean).forEach(k => SERIES.push([k, nm]));
  });
}

// 원본 item(전체 캡션 포함) → 태그
function tagItem_(channel, it) {
  const ch = channel.indexOf(BENCH_PREFIX) === 0 ? channel.slice(BENCH_PREFIX.length) : channel;
  const cap = it.full || it.title || '';
  const tx = ch === '유튜브' ? cap + '\n' + ytHead_(it.desc) : categoryText(cap);
  const c = tagCode_(tx, ch, it.type); // 주제 코드(E01~E20, 없으면 '') + 유형 코드(T01~T29)
  const pr = tagProducer(ch, cap + '\n' + (it.desc || ''), { views: it.views, likes: it.likes });
  return { g: c.ec, tc: c.tc, tx: tx, p: pr.p, w: pr.w, roles: pr.roles };
}

// 스냅샷에서 읽은 원본 → 「태그」 탭 갱신 (기존 키는 유지, 이번에 읽은 키는 덮어씀)
// 열: A 채널 · B 콘텐츠키 · C 주제 코드(자동) · D 제작 · E 참여자 · F 계산일 · G URL · H 최종(「태그 수정」 반영) · I 유형 코드(자동)
function saveTags_(ss, bySrc, today) {
  ensureTagSheets_(ss);
  loadRoster_(ss);
  const sh = ss.getSheetByName(TAG_SHEET);
  const map = {}, txt = {}, meta = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues().forEach(r => { map[r[0] + '§' + r[1]] = r; });
  bySrc.forEach(byCh => Object.keys(byCh).forEach(ch => Object.keys(byCh[ch]).forEach(k => {
    const it = byCh[ch][k];
    if (it.baseOnly && map[ch + '§' + k]) return; // SM_OFF: API에 없어 캡션 전문이 없는 게시물은 잘린 제목으로 다시 판정하지 않고 태그 유지
    const t = tagItem_(ch, it);
    map[ch + '§' + k] = [ch, k, t.g, t.p, t.w.join(', '), today, it.url || '', '', t.tc];
    txt[ch + '§' + k] = t.tx;
    if (ch.indexOf(BENCH_PREFIX) !== 0) meta[ch + '§' + k] = { ch: ch, d: fmtDate_(it.date), h: tagHead_(it.title) };
  })));
  tagSibling_(map, meta);
  const fx = tagFixG_(ss);
  const rows = Object.keys(map).map(k => { const r = map[k].slice(0, 9); while (r.length < 9) r.push(''); r[7] = finalG_(r, fx, txt[k]); return r; });
  putRows_(sh, rows, 9); // 먼저 쓰고 남는 줄만 비움(2026-10-30, 예전엔 비운 뒤 써서 그 사이 끊기면 탭이 빈 채로 남았음)
}

// 같은 영상을 채널마다 올린 것(2026-10-28 「오늘 올린 아바타 소개팅이 주제가 없어?」): 인스타 릴스 캡션엔 낱말이 없고 유튜브 쇼츠 제목엔 「태권도학과 아바타 소개팅」이 있음
// → 자동 주제가 빈 게시물은 다른 우리 채널에 ±3일 안에 제목 앞부분(글자·숫자 8자)이 같은 게시물이 있으면 그 주제·유형을 물려받음. 「태그 수정」이 늘 먼저
const tagHead_ = t => String(t || '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 8);
function tagSibling_(map, meta) {
  const K = Object.keys(meta).filter(k => meta[k].h.length >= 6 && meta[k].d);
  K.filter(k => !map[k][2]).forEach(k => {
    const a = meta[k];
    const b = K.find(j => j !== k && meta[j].ch !== a.ch && map[j][2] && meta[j].h === a.h && Math.abs(new Date(meta[j].d) - new Date(a.d)) <= 3 * 864e5);
    if (!b) return;
    map[k][2] = map[b][2];
    if (!map[k][8]) map[k][8] = map[b][8];
  });
}
// 「태그 수정」 B열(주제)·G열(유형) — 「태그」 탭 H열 「최종」을 보드와 같게 보여 주려고(2026-10-24)
function tagFixG_(ss) {
  const fx = {}, fs = ss.getSheetByName(TAGFIX_SHEET);
  if (fs && fs.getLastRow() > 1) fs.getRange(2, 1, fs.getLastRow() - 1, Math.min(8, fs.getMaxColumns())).getValues().forEach(r => {
    const k = String(r[0]).trim(); if (k) fx[k] = { g: String(r[1] || '').trim(), ty: String(r[6] || '').trim() };
  });
  return fx;
}
// 「캠퍼스 생활 E05 학식·밥·카페 · 브이로그·체험 T04 먹방·맛 리뷰」 꼴. 「태그 수정」 값이 옛 분류 이름이면 캡션으로 코드를 고름
function finalG_(r, fx, tx) {
  const f = fx[r[1]] || (r[6] && fx[r[6]]) || {};
  if (f.g === '제외') return '제외';
  const c = codeInfo_(resolveCode_(f.g || r[2], tx || ''));
  const old = oldCat_(f.g || r[2], tx || '');
  const y = typeInfo_(resolveType_(f.ty) || resolveType_(r[8]) || (old ? pickType_(old, tx || '', !/인스타/.test(r[0])) : ''));
  return (c.ec ? c.g + ' ' + c.ec + ' ' + c.s : NO_TOPIC) + ' · ' + (y.tc ? y.tg + ' ' + y.tc + ' ' + y.ty : '유형 없음');
}

// 메뉴: 지금 원본을 읽어 태그만 다시 계산 (스냅샷은 기록하지 않음)
function recalcTags() {
  return withLock_('태그 다시 계산', () => {
    const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
    const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    const bySrc = [];
    SOURCES.forEach(src => { try { bySrc.push(readSource_(src, today)); } catch (e) { Logger.log(src.channel + ' 오류: ' + e.message); } });
    saveTags_(ss, bySrc, today);
    dropCache_();
  });
}

// 대시보드용: 태그 맵 · 역할 · 수정값
// 「태그 수정」 H열 출처(2026-10-24): 비움·사람 = 사람이 정함, 검토 = Claude가 붙이고 담당자가 확인, Claude = Claude가 붙이고 아직 확인 전
// 보드는 사람·검토 값만 성과 비교에 쓰고, Claude(검토 전)와 자동 값은 목록 표시·커버리지에만 씀
function srcOf_(v) {
  const s = String(v || '').trim();
  return /^검토/.test(s) ? 'r' : /^claude/i.test(s) ? 'c' : '';
}
function loadTagData_(ss) {
  loadRoster_(ss);
  const tags = {}, roles = {};
  const sh = ss.getSheetByName(TAG_SHEET);
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(9, sh.getMaxColumns())).getValues().forEach(r => {
    // 예전 규칙으로 저장된 참여자 중 이름이 아닌 말(「영상을」「있도록」 등)은 여기서 뺌
    const w = String(r[4] || '').split(',').map(x => x.trim()).filter(n => n && STAFF.indexOf(n) < 0 && EXCLUDE.indexOf(n) < 0 && (inRoster_(n) || nameLike_(n) || /^@[A-Za-z0-9._]+$/.test(n)));
    tags[r[0] + '§' + r[1]] = { g: String(r[2] || ''), p: String(r[3] || ''), w: w, u: String(r[6] || ''), tc: String(r[8] || '').trim() };
    w.forEach(n => { roles[n] = roleOf(n); });
  });
  // 역할은 명단 기준만: 홍보대사 / 근로장학생 / 미확인(명단에 없는 이름 — 「명단」 탭에 추가하면 다음 응답부터 반영)
  const fix = {};
  const fs = ss.getSheetByName(TAGFIX_SHEET);
  if (fs && fs.getLastRow() > 1) fs.getRange(2, 1, fs.getLastRow() - 1, Math.min(8, fs.getMaxColumns())).getValues().forEach(r => {
    const k = String(r[0]).trim(); if (!k) return;
    const ex = String(r[4] || '').toUpperCase().match(/E\d{2}/g);
    fix[k] = { g: String(r[1] || '').trim(), p: String(r[2] || '').trim(), ex: ex ? ex.slice(0, 2).join(',') : '', cn: String(r[5] || '').trim(), ty: String(r[6] || '').trim(), src: srcOf_(r[7]) };
  });
  return { tags: tags, roles: roles, fix: fix };
}

// 구글애즈 리포트 + 「광고 매핑」
// ───────── 광고 원본 ─────────
// 구글애즈 일별 리포트는 두 곳에서 읽어 합친다(같은 날짜·캠페인은 스냅샷 시트 탭이 우선):
//  ① ADS_ID 시트(개인 계정, 2026-07-17에 한 번 내보낸 정적 파일 — 2026-01-30까지)
//  ② 스냅샷 시트 「구글애즈 리포트」 탭 — 구글애즈 → 보고서 → 일별 캠페인 보고서를 내보내 그대로 붙여 넣는 곳
// 일별 리포트가 없는 기간은 「광고 추가 입력」 탭의 캠페인 합계(브리핑·결과 보고 수치)로 채운다.
const GADS_SHEET = '구글애즈 리포트';
const AD_EXTRA_SHEET = '광고 추가 입력';
const AD_EXTRA_HEAD = ['매체(구글/메타)', '캠페인 이름', '시작일', '종료일', '노출', '클릭', '비용(원)', '지출(USD)', '도달', '결과(전환·랜딩 조회)', '출처·메모'];
// 2027 수시 광고(2026-08-01~09-11) — 02_광고/2026-08 수시 광고/ad_report.html(9/11 18시 마감 브리핑) 캠페인별 합계
const AD_EXTRA_SEED = [
  ['구글', '2027-수시모집-디스플레이 광고', '2026-08-01', '2026-09-11', 8300744, 42810, 10336935, '', '', 952.76, '수시 마감 브리핑(9/11) 캠페인 합계'],
  ['구글', '2027-수시모집-동영상 광고-18~24세', '2026-08-01', '2026-09-11', 1223476, 3051, 5663291, '', '', 81, '수시 마감 브리핑(9/11) 캠페인 합계'],
  ['구글', '2027-수시모집-동영상 광고', '2026-08-01', '2026-09-11', 1035412, 1664, 4348301, '', '', 11, '수시 마감 브리핑(9/11) 캠페인 합계'],
  ['구글', '2027-수시모집-디스플레이 광고-18~24세', '2026-08-01', '2026-09-11', 2861725, 23749, 3714378, '', '', 261.24, '수시 마감 브리핑(9/11) 캠페인 합계'],
  ['구글', '2027-수시모집-범퍼 광고', '2026-08-01', '2026-09-11', 904771, 888, 1452745, '', '', 3, '수시 마감 브리핑(9/11) 캠페인 합계'],
  ['구글', '2027-수시모집-체험콘텐츠 인피드-18~24세', '2026-08-01', '2026-09-11', 639758, 201, 786062, '', '', 9, '수시 마감 브리핑(9/11) 캠페인 합계'],
  ['구글', '2027-수시모집-검색 광고', '2026-08-01', '2026-09-11', 23, 5, 20461, '', '', 6, '수시 마감 브리핑(9/11) 캠페인 합계'],
  ['메타', '2027-수시모집-트래픽 광고-체험콘텐츠4종', '2026-08-01', '2026-09-11', '', '', '', 1627.91, 264517, 12594, '수시 마감 브리핑(9/11) · 결과=랜딩 페이지 조회'],
  ['메타', '2027-수시모집-트래픽 광고-고등학생', '2026-08-01', '2026-09-11', '', '', '', 1737.76, 184285, 2409, '수시 마감 브리핑(9/11) · 결과=랜딩 페이지 조회'],
  ['메타', '2027-수시모집-트래픽 광고-AI콘텐츠', '2026-09-11', '2026-09-11', '', '', '', 9.98, 6384, 133, '수시 마감 브리핑(9/11) · 9/11 신규 게시']
];
function ensureAdSheets_(ss) {
  if (!ss.getSheetByName(AD_EXTRA_SHEET)) {
    const sh = ss.insertSheet(AD_EXTRA_SHEET);
    sh.getRange(1, 1, 1, AD_EXTRA_HEAD.length).setValues([AD_EXTRA_HEAD]).setFontWeight('bold');
    sh.getRange(2, 1, AD_EXTRA_SEED.length, AD_EXTRA_HEAD.length).setValues(AD_EXTRA_SEED);
    sh.getRange(AD_EXTRA_SEED.length + 3, 1).setValue('※ 일별 리포트(「' + GADS_SHEET + '」 탭·「' + META_SHEET + '」 탭)가 없는 광고를 캠페인 합계로 적는 곳. 같은 캠페인이 일별 리포트에 들어오면 이 줄은 자동으로 빠져요. 구글 금액은 원, 메타는 USD.');
    sh.setFrozenRows(1);
  }
  if (!ss.getSheetByName(GADS_SHEET)) {
    const sh = ss.insertSheet(GADS_SHEET);
    sh.getRange(1, 1).setValue('※ 구글애즈 → 보고서 → 「캠페인」 보고서(열: 일·캠페인·노출수·클릭수·비용, 기간: 2026-02-01 ~ 어제)를 내보내 A1부터 그대로 붙여 넣으세요. 영어(Day·Campaign·Impr.·Clicks·Cost)도 돼요. 이 안내 줄은 지워도 돼요.');
  }
  if (!ss.getSheetByName(GVID_SHEET)) {
    const sh = ss.insertSheet(GVID_SHEET);
    sh.getRange(1, 1).setValue('※ 구글애즈 → 보고서 → 「동영상」 보고서(열: 캠페인·동영상 URL 또는 동영상 ID·동영상·비용·노출수·조회수, 기간: 전체)를 내보내 A1부터 그대로 붙여 넣으세요. 여기 있는 영상은 광고 집행 영상으로 「확인」 표시돼요. 이 안내 줄은 지워도 돼요.');
  }
  if (!ss.getSheetByName(META_AD_SHEET)) {
    const sh = ss.insertSheet(META_AD_SHEET);
    sh.getRange(1, 1).setValue('※ 메타 광고 관리자 → 「광고」 탭 → 내보내기(열: 캠페인 이름·광고 이름·본문·인스타그램 게시물 링크·시작·종료·지출 금액·노출·도달, 기간: 전체)를 A1부터 그대로 붙여 넣으세요. 게시물 링크나 본문(캡션)으로 인스타 게시물에 광고 표시를 붙여요. 이 안내 줄은 지워도 돼요.');
  }
}
// ───────── 광고 소재 ↔ 콘텐츠 연결 (ID·링크·본문이 있는 광고 보고서) ─────────
// 캠페인 보고서에는 영상·게시물 정보가 없어서 「광고 매핑」(사람이 적음)·캡션 앞부분·조회 패턴으로 짐작했는데,
// 구글 「동영상」 보고서와 메타 「광고」 단위 보고서를 붙여 두면 소재를 직접 맞춘다(이 연결이 가장 우선).
const GVID_SHEET = '구글애즈 동영상';
const META_AD_SHEET = '메타 광고(광고별)';
function adHead_(v, need) {
  for (let r = 0; r < Math.min(v.length, 8); r++) {
    const head = v[r].map(h => String(h).trim());
    if (head.some(h => need.test(h))) return { r: r, head: head };
  }
  return null;
}
function loadAdLinks_(ss) {
  const out = { g: [], m: [] };
  const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();
  const find = (head, re) => head.findIndex(h => re.test(h));
  const ytId = x => { const m = /(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/.exec(x); return m ? m[1] : (/^[\w-]{11}$/.test(x) ? x : ''); };
  try {
    const sh = ss.getSheetByName(GVID_SHEET);
    const v = sh && sh.getLastRow() > 1 ? sh.getDataRange().getValues() : [];
    const h = v.length ? adHead_(v, /^(캠페인|Campaign)$/i) : null;
    if (h) {
      const cc = find(h.head, /^(캠페인|Campaign)$/i);
      const ic = find(h.head, /(동영상|Video|YouTube).*(ID|URL)|^URL$/i);
      const tc = find(h.head, /^(동영상|Video|동영상 제목|Video title)$/i);
      v.slice(h.r + 1).forEach(r => {
        const c = s_(r[cc]); if (!c || /^(합계|Total)/i.test(c)) return;
        let id = ic >= 0 ? ytId(s_(r[ic])) : '';
        if (!id) { const u = r.map(s_).find(x => /youtu/.test(x)); id = u ? ytId(u) : ''; }
        const title = tc >= 0 ? s_(r[tc]) : '';
        if (id || title) out.g.push({ c: c, id: id, title: title });
      });
    }
  } catch (e) {}
  try {
    const sh = ss.getSheetByName(META_AD_SHEET);
    const v = sh && sh.getLastRow() > 1 ? sh.getDataRange().getValues() : [];
    const h = v.length ? adHead_(v, /^(캠페인 이름|Campaign name)$/i) : null;
    if (h) {
      const cc = find(h.head, /^(캠페인 이름|Campaign name)$/i), ac = find(h.head, /^(광고 이름|Ad name)$/i);
      const bc = find(h.head, /본문|Body|광고 문구|Primary text/i), lc = find(h.head, /(게시물|post).*(링크|link|URL)|퍼머링크|permalink/i);
      const ec = find(h.head, /^(종료|보고 종료|Ends|Reporting ends)$/i);
      v.slice(h.r + 1).forEach(r => {
        const c = s_(r[cc]); if (!c) return;
        const link = lc >= 0 ? s_(r[lc]) : (r.map(s_).filter(x => /instagram\.com\//.test(x))[0] || '');
        out.m.push({ c: c, ad: ac >= 0 ? s_(r[ac]) : '', body: bc >= 0 ? s_(r[bc]) : '', link: link, end: ec >= 0 ? s_(r[ec]).slice(0, 10) : '' });
      });
    }
  } catch (e) {}
  // API로 받은 「메타 소재」(캠페인 ID·이름·광고 ID·광고 이름·본문·게시물 링크) — 종료일은 「메타 일별」의 캠페인 마지막 날
  try {
    const sh = ss.getSheetByName(META_CR_SHEET);
    if (sh && sh.getLastRow() > 1) {
      const last = {};
      const ds = ss.getSheetByName(META_DAILY_SHEET);
      if (ds && ds.getLastRow() > 1) ds.getRange(2, 1, ds.getLastRow() - 1, 2).getValues().forEach(r => {
        const d = fmtDate_(r[0]), id = String(r[1]); if (!last[id] || d > last[id]) last[id] = d;
      });
      sh.getRange(2, 1, sh.getLastRow() - 1, META_CR_HEAD.length).getValues().forEach(r => {
        const c = s_(r[1]); if (!c || !last[String(r[0])]) return; // 한 번도 노출되지 않은 캠페인의 광고는 빼고
        out.m.push({ c: c, ad: s_(r[3]), body: s_(r[4]), link: s_(r[5]), end: last[String(r[0])] || '' });
      });
    }
  } catch (e) {}
  return out;
}
// 머리글 행을 찾아(안내 줄·보고서 제목 줄 건너뜀) 일·캠페인·노출·비용·클릭 열 위치를 돌려준다
function gadsCols_(v) {
  const pick = (head, names) => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
  for (let r = 0; r < Math.min(v.length, 6); r++) {
    const head = v[r].map(h => String(h).trim());
    const c = { d: pick(head, ['Day', '일', '날짜']), c: pick(head, ['Campaign', '캠페인']), i: pick(head, ['Impr.', 'Impressions', '노출수']), co: pick(head, ['Cost', '비용']), k: pick(head, ['Clicks', '클릭수']) };
    if (c.d >= 0 && c.c >= 0) return Object.assign(c, { r: r });
  }
  return null;
}
function loadAds_(ss) {
  const out = { end: '', daily: [], camps: [], rows: [], plans: [], v2c: {}, src: [] };
  const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x).trim();
  const n_ = x => Number(String(x).replace(/[,₩\s]/g, '')) || 0;
  // 일별 행 모으기: key 날짜§캠페인 → [날짜, 캠페인, 노출, 비용, 클릭] (뒤에 읽은 원본이 덮어씀)
  const day = {};
  const take = (v, label) => {
    const c = v && v.length ? gadsCols_(v) : null;
    if (!c) return 0;
    let n = 0;
    v.slice(c.r + 1).forEach(r => {
      const d = s_(r[c.d]).slice(0, 10), cn = String(r[c.c]).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !cn || /^(합계|Total)/i.test(cn)) return;
      day[d + '§' + cn] = [d, cn, c.i >= 0 ? n_(r[c.i]) : 0, c.co >= 0 ? n_(r[c.co]) : 0, c.k >= 0 ? n_(r[c.k]) : 0]; n++;
    });
    out.src.push(label + ' ' + n + '행');
    return n;
  };
  try { take(SpreadsheetApp.openById(ADS_ID).getSheets()[0].getDataRange().getValues(), '구글애즈 리포트 시트'); } catch (e) { out.error = '구글애즈 리포트 시트: ' + e.message; }
  try { ensureAdSheets_(ss); const gs = ss.getSheetByName(GADS_SHEET); if (gs && gs.getLastRow() > 1) take(gs.getDataRange().getValues(), '「' + GADS_SHEET + '」 탭'); } catch (e) { out.error = (out.error ? out.error + ' / ' : '') + GADS_SHEET + ': ' + e.message; }
  const camps = {}, daily = {}, cd = {};
  Object.keys(day).forEach(k => {
    const [d, c, imp, cost, clk] = day[k];
    const o = camps[c] = camps[c] || { n: c, from: d, to: d, imp: 0, cost: 0, clk: 0, videos: [], conf: '' };
    if (d < o.from) o.from = d; if (d > o.to) o.to = d;
    o.imp += imp; o.cost += cost; o.clk += clk;
    const x = daily[d] = daily[d] || [0, 0]; x[0] += cost; x[1] += imp;
    const y = cd[c + '§' + d] = cd[c + '§' + d] || [c, d, 0, 0, 0]; y[2] += cost; y[3] += imp; y[4] += clk;
    if (d > out.end) out.end = d;
  });
  // 「광고 추가 입력」의 구글 캠페인 합계 — 같은 캠페인이 일별 리포트에 그 기간 데이터로 있으면 건너뜀
  loadAdExtra_(ss).filter(x => x.pf === '구글').forEach(x => {
    const o = camps[x.n];
    if (o && o.to >= x.from && o.from <= x.to) return;
    camps[x.n] = { n: x.n, from: x.from, to: x.to, imp: x.imp || 0, cost: x.cost || 0, clk: x.clk || 0, videos: [], conf: '', manual: x.memo || '합계 입력' };
    // 일별 값이 없으니 월별 그래프에는 종료일에 합계를 둔다(화면에 '종료월 기준' 표시)
    const y = cd[x.n + '§' + x.to] = cd[x.n + '§' + x.to] || [x.n, x.to, 0, 0, 0]; y[2] += x.cost || 0; y[3] += x.imp || 0; y[4] += x.clk || 0;
    const z = daily[x.to] = daily[x.to] || [0, 0]; z[0] += x.cost || 0; z[1] += x.imp || 0;
    if (x.to > out.end) out.end = x.to;
    out.manualEnd = out.manualEnd && out.manualEnd > x.to ? out.manualEnd : x.to;
  });
  const ms = ss.getSheetByName(ADMAP_SHEET);
  if (ms) try { addAdMapRows_(ms); } catch (e) {}
  const map = ms && ms.getLastRow() > 1 ? ms.getRange(2, 1, ms.getLastRow() - 1, 3).getValues() : ADMAP_SEED.concat(ADMAP_ADD);
  out.map = map.map(r => [String(r[0]).trim(), String(r[1] || '').trim(), String(r[2] || '').trim()]).filter(r => r[0] && r[0].charAt(0) !== '※');
  map.forEach(r => {
    const c = String(r[0]).trim(); if (!c || !camps[c]) return;
    camps[c].videos = String(r[1] || '').split(',').map(x => x.trim()).filter(Boolean);
    camps[c].conf = String(r[2] || '추정').trim() || '추정';
  });
  out.daily = Object.keys(daily).sort().map(d => [d, Math.round(daily[d][0]), Math.round(daily[d][1])]);
  out.camps = Object.keys(camps).map(k => camps[k]).sort((a, b) => a.from < b.from ? -1 : 1)
    .map(c => Object.assign({ n: c.n, from: c.from, to: c.to, imp: Math.round(c.imp), cost: Math.round(c.cost), clk: Math.round(c.clk), videos: c.videos, conf: c.conf }, c.manual ? { manual: c.manual } : {}));
  const ci = {}; out.camps.forEach((c, i) => { ci[c.n] = i; });
  out.rows = Object.keys(cd).map(k => cd[k]).filter(y => y[2] || y[3] || y[4])
    .map(y => [ci[y[0]], y[1], Math.round(y[2]), Math.round(y[3]), Math.round(y[4])])
    .sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] - b[0]);
  const ps = ss.getSheetByName(ADPLAN_SHEET);
  if (ps && ps.getLastRow() > 1) ps.getRange(2, 1, ps.getLastRow() - 1, 7).getValues().forEach(r => {
    const n = String(r[0]).trim();
    if (!n || n.charAt(0) === '※') return;
    out.plans.push({ n: n, from: s_(r[1]).slice(0, 10), to: s_(r[2]).slice(0, 10), budget: n_(r[3]) || null, goal: String(r[4] || '').trim(),
      videos: String(r[5] || '').split(',').map(x => x.trim()).filter(Boolean), memo: String(r[6] || '').trim() });
  });
  // 「구글애즈 캠페인」 탭(구글애즈 스크립트가 매일 06:00 다시 씀, 2026-12-03): 상태·기간·하루 예산 → 보드 광고 탭 「지금 집행 중」
  // 켜진 캠페인과 최근 30일 안에 끝난 캠페인만 보냄(응답 크기)
  try {
    const ls = ss.getSheetByName(GLIVE_SHEET);
    if (ls && ls.getLastRow() > 1) {
      const cut = Utilities.formatDate(new Date(Date.now() - 30 * 864e5), TZ, 'yyyy-MM-dd');
      out.live = ls.getRange(2, 1, ls.getLastRow() - 1, 7).getValues().map(r => ({ n: String(r[0]).trim(), st: String(r[1]).trim(), sv: String(r[2]).trim(),
        from: s_(r[3]).slice(0, 10), to: s_(r[4]).slice(0, 10), bud: n_(r[5]) || null, ty: String(r[6]).trim() }))
        .filter(c => c.n && (c.st === 'ENABLED' || (c.to && c.to >= cut && c.from <= c.to)));
    }
  } catch (e) { out.error = (out.error ? out.error + ' / ' : '') + GLIVE_SHEET + ': ' + e.message; }
  // 2026-12-06 「지금 집행 중 정보 더·분석도」: 동영상 조회수 · 연령 · 게재 위치 · 입찰 목표
  //  · camps[].v = [조회, 그 영상 노출, 그 영상 비용] — 「구글애즈 동영상」 탭(구글애즈 스크립트) 캠페인 합. 조회율·조회당 비용과 직전 비교
  //  · gv = 최근 30일 안에 집행한 캠페인의 영상별 [캠페인, 영상 ID, 제목, 노출, 조회, 비용]
  //  · gx = 같은 캠페인의 { age: [[연령, 노출, 클릭, 비용, 조회]], place: [[유형::이름, 노출, 클릭, 비용]], cpv: 입찰 목표(원) } — 「구글애즈 분해」 탭
  try {
    const cut30 = Utilities.formatDate(new Date(Date.now() - 30 * 864e5), TZ, 'yyyy-MM-dd');
    const recent = {}, byN = {};
    out.camps.forEach(c => { byN[c.n] = c; if (c.to >= cut30) recent[c.n] = 1; });
    (out.live || []).forEach(c => { recent[c.n] = 1; });
    const vs = ss.getSheetByName(GVID_SHEET), vv = vs && vs.getLastRow() > 1 ? vs.getDataRange().getValues() : [];
    const vh = vv.length ? vv[0].map(h => String(h).trim()) : [], at = h => vh.indexOf(h);
    const ci = at('Campaign'), ii = at('Video ID'), ti = at('Video title'), mi = at('Impr.'), wi = at('Views'), oi = at('Cost');
    out.gv = [];
    if (ci >= 0 && wi >= 0) vv.slice(1).forEach(r => {
      const c = String(r[ci]).trim(), o = byN[c]; if (!o) return;
      const imp = n_(r[mi]), w = n_(r[wi]), cost = n_(r[oi]);
      const v = o.v = o.v || [0, 0, 0]; v[0] += w; v[1] += imp; v[2] += cost;
      if (recent[c]) out.gv.push([c, String(r[ii] || ''), String(r[ti] || ''), imp, w, Math.round(cost)]);
    });
    out.camps.forEach(c => { if (c.v) c.v = c.v.map(x => Math.round(x)); });
    out.gx = {};
    const bs = ss.getSheetByName(GBRK_SHEET);
    if (bs && bs.getLastRow() > 1) bs.getRange(2, 1, bs.getLastRow() - 1, 7).getValues().forEach(r => {
      const k = String(r[0]).trim(), c = String(r[1]).trim(); if (!recent[c]) return;
      const o = out.gx[c] = out.gx[c] || { age: [], place: [] };
      if (k === 'age') o.age.push([String(r[2]), n_(r[3]), n_(r[4]), n_(r[5]), n_(r[6])]);
      else if (k === 'place') o.place.push([String(r[2]), n_(r[3]), n_(r[4]), n_(r[5])]);
      else if (k === 'target' && String(r[2]) === 'cpv') o.cpv = n_(r[5]);
    });
  } catch (e) { out.error = (out.error ? out.error + ' / ' : '') + '동영상 조회·분해: ' + e.message; }
  return out;
}
const GLIVE_SHEET = '구글애즈 캠페인', GBRK_SHEET = '구글애즈 분해';

// 대시보드 items에 태그·광고 붙이기 (items: buildDashboardData_의 결과, keys: 같은 순서의 원본 키)
function attachTags_(ss, items, keys) {
  const T = loadTagData_(ss);
  const A = loadAds_(ss);
  const vid = u => { const m = /(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/.exec(u || ''); return m ? m[1] : ''; };
  // 영상 → 캠페인
  const v2c = {};
  A.camps.forEach(c => c.videos.forEach(x => {
    let ids = [];
    if (x.charAt(0) === '@') ids = items.filter(it => it.c === '유튜브' && it.n.indexOf(x.slice(1)) >= 0).map(it => vid(it.u));
    else ids = [x];
    ids.forEach(id => { if (id) (v2c[id] = v2c[id] || []).push(c); });
  }));
  A.camps.forEach(c => { c.videos = c.videos.filter(x => x.charAt(0) !== '@'); });
  items.forEach((it, i) => {
    const t = T.tags[keys[i]] || {};
    const f = T.fix[keys[i].split('§')[1]] || (it.u && T.fix[it.u]) || (t.u && T.fix[t.u]) || {};
    // 「태그 수정」 분류에 「제외」(비공개·테스트 업로드 등) → 대시보드 데이터에서 뺌(기록은 시트에 그대로)
    if (f.g === '제외') { it._drop = 1; return; }
    // 분류표(2026-10-24): 반영 순서 「태그 수정」 B열 > 「태그 수정」 E열 경험영역 첫 코드 > 「태그」 탭 자동 코드 > it.g(「인스타_과거기록」 탭 옛 이름) — 옛 분류 이름은 캡션으로 코드를 고름
    // 「태그」 탭에 아직 줄이 없는 새 게시물(인스타 API로 막 들어온 것)은 캡션 낱말로 바로 자동 판정(2026-10-31 「왜 아직 없지?」)
    const auto0 = !f.g && !f.ex && !t.g && !t.tc && !it.g ? tagCode_(it.n, it.c, it.t) : null;
    const raw = f.g || (f.ex ? f.ex.split(',')[0] : '') || t.g || it.g || (auto0 ? auto0.ec : '');
    const ci = codeInfo_(resolveCode_(raw, it.n));
    it.g = ci.g; it.ec = ci.ec; if (ci.s) it.s = ci.s; else delete it.s;
    if (!f.g && !f.ex) it.ega = 1; // 주제가 자동(사람이 안 정함) — 유형의 tya와 같은 뜻
    if (f.src) it.src = f.src;     // 「태그 수정」 H열 출처: r 검토 · c Claude(확인 전)
    if (!it.u || it.c === 'hong._.video') it.k = keys[i].split('§')[1]; // 주소 없는 게시물(인스타 과거 기록·hong)은 콘텐츠키를 실어 「태그 수정」 A열에 쓸 수 있게(2026-10-24)
    // 유형: 「태그 수정」 G열(사람) > 「태그」 탭 I열 자동 코드 > 옛 분류 이름으로 짐작(「태그 다시 계산」 전 값·과거 기록 탭)
    const tcH = resolveType_(f.ty), old = oldCat_(f.g, it.n) || oldCat_(t.g, it.n) || oldCat_(it.g, it.n);
    // 자동 유형은 지금 규칙으로 다시 판정(「태그」 탭 I열은 예전 규칙으로 저장된 값이 남아 있음, 2026-10-24 「키캡 드롭」이 행사 스케치로 보인 문제). 옛 분류를 모를 때만 I열 값
    const yi = typeInfo_(tcH || (old ? pickType_(old, it.n, isVideo_(it.c, it.t)) : '') || resolveType_(t.tc) || (auto0 ? auto0.tc : ''));
    if (yi.tc) { it.tc = yi.tc; it.ty = yi.ty; it.tg = yi.tg; if (!tcH) it.tya = 1; }
    if (it.tg === '공지·소식' && EVENT_RE.test(it.n || '')) { const ev = typeInfo_('T28'); it.tc = ev.tc; it.ty = ev.ty; it.tg = ev.tg; } // 이벤트는 따로(2026-10-24)
    // 입시 게시물 표시(입시 시즌 리포트·보관 후보 제외용) — 주제에서 빠진 옛 「입시·모집」을 따로 남김
    if ((old || tagCategory(categoryText(it.n), it.c)) === '입시·모집') it.adm = 1;
    it.p = f.p || t.p || it.p || (OWN_CHANNELS.indexOf(it.c) >= 0 ? '자체 제작' : '타 대학');
    if (t.w && t.w.length) it.w = t.w;
    if (f.ex) it.ex = f.ex; // 경험 영역 확정값(사람이 적음) — 자동 제안은 보드가 exs로 따로 붙임
    if (f.cn) it.cn = f.cn;
    if (it.c === '유튜브') {
      const cs = v2c[vid(it.u)];
      if (cs) it.ad = { s: cs.some(c => c.conf === '확인') ? '확인' : '추정', k: cs.map(c => c.n) };
    }
  });
  // 「광고 매핑」의 메타 캠페인(구글애즈 리포트에 없는 캠페인 이름) → 인스타그램 게시물
  //  대상 칸: 인스타 URL·숏코드(쉼표로 여러 개) 또는 @캡션 일부. 메타 「Instagram 게시물: …」 캠페인은 대시보드가 캡션 앞부분으로 자동 연결하므로
  //  여기에는 자동 연결이 안 되는 캠페인(트래픽 광고 등)만 적으면 돼요
  const gNames = {}; A.camps.forEach(c => { gNames[c.n] = 1; });
  const igCode = u => { const m = /instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/.exec(u || ''); return m ? m[1] : ''; };
  (A.map || []).forEach(([c, target, conf]) => {
    if (gNames[c] || !target) return;
    target.split(',').map(x => x.trim()).filter(Boolean).forEach(x => {
      const code = x.charAt(0) === '@' ? '' : (igCode(x) || (/^[\w-]{6,20}$/.test(x) ? x : ''));
      items.filter(it => it.c === '인스타그램' && (code ? igCode(it.u) === code : x.charAt(0) === '@' && String(it.n || '').indexOf(x.slice(1)) >= 0)).forEach(it => {
        it.ad = it.ad || { s: conf === '확인' ? '확인' : '추정', k: [] };
        if (conf === '확인') it.ad.s = '확인';
        it.ad.mk = it.ad.mk || [];
        if (it.ad.mk.indexOf(c) < 0) it.ad.mk.push(c);
      });
    });
  });
  // 유튜브 전체 기간(「유튜브_전체기간」 탭, Supermetrics 2012~어제) → it.L = [조회, 좋아요, 댓글, 공유]
  try {
    // SM_OFF: 멈춘 옛 탭을 깔고 API 탭으로 덮음(API 목록에 없는 비공개 영상은 마지막 값 유지)
    const L = {};
    ['유튜브_전체기간'].concat(smOff_() ? [YT_LIFE_API] : []).forEach(tab => {
      const ls = ss.getSheetByName(tab);
      if (!ls || ls.getLastRow() < 2) return;
      const lv = ls.getDataRange().getValues(), lh = lv[0].map(h => String(h).trim());
      const iu = lh.indexOf('Video URL'), iv = lh.indexOf('Video views'), il = lh.indexOf('Likes'), ic = lh.indexOf('Comments'), ish = lh.indexOf('Shares');
      if (iu >= 0 && iv >= 0) lv.slice(1).forEach(r => { const id = vid(String(r[iu])); if (id) L[id] = [Number(r[iv]) || 0, il >= 0 ? Number(r[il]) || 0 : null, ic >= 0 ? Number(r[ic]) || 0 : null, ish >= 0 ? Number(r[ish]) || 0 : null]; });
    });
    items.forEach(it => { if (it.c === '유튜브') { const x = L[vid(it.u)]; if (x) it.L = x; } });
  } catch (e) {}
  // 소재 보고서(「구글애즈 동영상」·「메타 광고(광고별)」)로 직접 연결 — 가장 확실하므로 추정·패턴보다 우선해 「확인」으로 올림
  try {
    const L = loadAdLinks_(ss);
    const nz = x => String(x || '').replace(/(\.\.\.|…)\s*$/, '').replace(/[\s⠀.]+/g, '');
    const tn = x => String(x || '').replace(/\s+/g, ' ').trim();
    const camp = {}; A.camps.forEach(c => { camp[c.n] = c; });
    const mark = (it, c, meta) => {
      it.ad = it.ad || { s: '확인', k: [] };
      if (it.ad.s !== '확인') { it.ad.s = '확인'; if (!meta) it.ad.k = []; } // 추정·패턴 연결은 확인된 소재로 대체
      if (meta) { it.ad.mk = it.ad.mk || []; if (it.ad.mk.indexOf(c) < 0) it.ad.mk.push(c); }
      else if (it.ad.k.indexOf(c) < 0) it.ad.k.push(c);
    };
    const yts = items.filter(it => it.c === '유튜브');
    L.g.forEach(x => {
      const hits = x.id ? yts.filter(it => vid(it.u) === x.id) : yts.filter(it => tn(it.n) === tn(x.title));
      hits.forEach(it => {
        mark(it, x.c, false);
        const c = camp[x.c], id = vid(it.u);
        if (c && id && c.videos.indexOf(id) < 0) { c.videos.push(id); c.conf = '확인'; }
      });
    });
    const igs = items.filter(it => it.c === '인스타그램').map(it => [it, nz(it.n)]);
    L.m.forEach(x => {
      const code = igCode(x.link);
      let hits = code ? igs.filter(([it]) => igCode(it.u) === code).map(p => p[0]) : [];
      if (!hits.length) {
        // 본문(캡션) 또는 광고 이름(「Instagram 게시물: 캡션…」) 앞 30자로 맞춤
        const t = x.body || String(x.ad).replace(/^(Instagram (게시물|post)|게시물):\s*"?/i, '');
        const key = nz(t).slice(0, 30);
        if (key.length >= 8) {
          hits = igs.filter(([it, n]) => n.length >= 8 && (!x.end || it.d <= x.end) && n.startsWith(key.slice(0, Math.min(key.length, n.length)))).map(p => p[0]);
          if (hits.length > 1) hits = [hits.sort((a, b) => a.d < b.d ? 1 : -1)[0]]; // 같은 문구로 시작하는 시리즈면 종료일 직전 게시물
        }
      }
      hits.forEach(it => mark(it, x.c, true));
    });
  } catch (e) {}
  // 캠페인 연결이 없는 유튜브 영상도 조회 패턴(조회 10만 이상·1만 조회당 좋아요 3개 미만)이면 광고 추정 — 기간과 관계없이
  // (예전에는 광고 리포트 이후 영상만 봤으나, 리포트 안에도 영상 연결이 없는 캠페인이 많아 전 기간으로 넓힘)
  items.forEach(it => {
    if (it.c !== '유튜브' || it.ad) return;
    const v = it.L || it.h.filter(Boolean).pop() || [];
    if (isAdPattern({ views: v[0], likes: v[1] })) it.ad = { s: '패턴', k: [] };
  });
  return { roles: T.roles, ads: { end: A.end, daily: A.daily, camps: A.camps, rows: A.rows, plans: A.plans, live: A.live || [], gv: A.gv || [], gx: A.gx || {}, meta: loadMeta_(ss), fx: Number(PropertiesService.getScriptProperties().getProperty('META_KRW_PER_USD')) || 0, error: A.error || '', src: A.src || [], manualEnd: A.manualEnd || '', ran: gadsRun_(ss) } };
}

// ───────── 인스타그램 과거 기록 (엑셀로 기록하던 시기) ─────────
// 「인스타_과거기록」 탭: Supermetrics로 다시 받을 수 없는 2024-12-26 이전 인스타그램 게시물 (사람이 정리해 넣는 탭)
// 기록일 없이 한 번 적은 값이라 h는 비우고 P = [조회, 좋아요, 댓글, 공유, 저장] 에 둔다. x = 1 은 과거 기록 표시
// 스냅샷에 같은 콘텐츠키가 있으면 스냅샷(Supermetrics) 값을 쓴다
const IG_HIST_SHEET = '인스타_과거기록';
function loadIgHistory_(ss, items, rawKey, dates) {
  const sh = ss.getSheetByName(IG_HIST_SHEET);
  if (!sh || sh.getLastRow() < 2) return null;
  const v = sh.getDataRange().getValues();
  const head = v[0].map(h => String(h).trim());
  const col = n => head.indexOf(n);
  const ix = { key: col('콘텐츠키'), date: col('게시일'), title: col('제목/캡션'), url: col('URL'), type: col('유형'), reach: col('리치'),
    g: col('분류'), p: col('제작'), imp: col('노출'), ad: col('광고'), m: ['조회수', '좋아요', '댓글', '공유', '저장'].map(col) };
  if (ix.key < 0 || ix.date < 0) throw new Error(IG_HIST_SHEET + ' 탭에 콘텐츠키·게시일 열이 없어요');
  const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();
  const n_ = x => (x === '' || x === null || isNaN(Number(x))) ? null : Number(x);
  const at = (r, i) => i >= 0 ? r[i] : '';
  let n = 0, skip = 0, from = '', to = '';
  v.slice(1).forEach(r => {
    const k = s_(at(r, ix.key)), d = s_(at(r, ix.date)).slice(0, 10);
    if (!k || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    const key = '인스타그램§' + k;
    if (items[key]) { skip++; return; }
    const url = s_(at(r, ix.url));
    items[key] = {
      c: '인스타그램', t: s_(at(r, ix.type)) || '미분류', d: d, n: cut_(s_(at(r, ix.title)), 70),
      u: /instagram\.com\/(p|reel)\//.test(url) ? url : '',
      h: dates.map(() => null), P: ix.m.map(i => n_(at(r, i))),
      r: n_(at(r, ix.reach)), im: n_(at(r, ix.imp)), x: 1,
      g: s_(at(r, ix.g)), p: s_(at(r, ix.p)),
    };
    // 「광고」 열에 값이 있으면(과거 엑셀에 '광고 집행'으로 적힌 게시물) 광고 표시 — 평소 대비·히트율 기준에서 빠짐
    if (s_(at(r, ix.ad))) items[key].ad = { s: '확인', k: [], x: '과거 기록: ' + s_(at(r, ix.ad)) };
    rawKey[key] = key;
    n++; if (!from || d < from) from = d; if (d > to) to = d;
  });
  return { '인스타그램': { n: n, from: from, to: to, skip: skip } };
}

// ───────── 과거 기록 가져오기 ─────────
// 「_hist_채널_yyyy-MM-dd」 탭(과거 Supermetrics 원본 그대로)을 같은 규칙으로 읽어 스냅샷 맨 위에 넣고, 탭은 지움
// 「_meta_ads」 탭은 「메타 광고」 탭으로 바꿔 둠
function importHistory() {
  return withLock_('과거 기록 가져오기', () => { importHistory_(); dropCache_(); });
}
function importHistory_() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const snap = ss.getSheetByName(SNAP);
  const tabs = ss.getSheets().filter(s => /^_hist_/.test(s.getName()))
    .sort((a, b) => a.getName() < b.getName() ? -1 : 1);
  const have = {};
  if (snap.getLastRow() > 1) snap.getRange(2, 1, snap.getLastRow() - 1, 2).getDisplayValues().forEach(r => { have[r[0] + '§' + r[1]] = 1; });
  const rows = [], logs = [], bySrc = [];
  tabs.forEach(sh => {
    const m = sh.getName().match(/^_hist_(.+)_(\d{4}-\d{2}-\d{2})$/);
    if (!m) return;
    const ch = m[1], date = m[2];
    const base = SOURCES.filter(s => s.channel === ch)[0];
    if (!base) { logs.push([new Date(), '과거·' + ch + ' ' + date, 0, '오류: 알 수 없는 채널']); return; }
    if (have[date + '§' + ch]) { logs.push([new Date(), '과거·' + ch + ' ' + date, 0, '이미 있어서 건너뜀']); return; }
    try {
      const byCh = readSource_(Object.assign({}, base, { id: ss.getId(), sheet: sh.getName() }), date);
      let n = 0;
      Object.keys(byCh).forEach(c => Object.keys(byCh[c]).forEach(k => {
        const it = byCh[c][k];
        rows.push([date, c, k, it.date, it.title, it.url]
          .concat(METRICS.map(x => it[x]))
          .concat([it.type, it.reach, it.engaged, it.avgSec, it.lengthSec]));
        n++;
      }));
      // 0건이면 열 이름이 안 맞는 등 읽기 실패로 보고 경고만 남김 — 탭은 지우지 않음(아래 삭제는 '정상'·'건너뜀'만)
      if (!n) { logs.push([new Date(), '과거·' + ch + ' ' + date, 0, '경고: 읽은 콘텐츠 0건 — 열 이름을 확인해 주세요(탭은 그대로 둠)']); return; }
      bySrc.push(byCh);
      logs.push([new Date(), '과거·' + ch + ' ' + date, n, '정상']);
    } catch (e) {
      logs.push([new Date(), '과거·' + ch + ' ' + date, 0, '오류: ' + e.message]);
    }
  });
  if (rows.length) {
    rows.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    snap.insertRowsBefore(2, rows.length);
    snap.getRange(2, 1, rows.length, SNAP_HEADER.length).setValues(rows);
    snap.getRange(rows.length + 2, 1, 1, SNAP_HEADER.length)
      .copyFormatToRange(snap, 1, SNAP_HEADER.length, 2, rows.length + 1);
    try { saveTagsMissing_(ss, bySrc); logs.push([new Date(), '과거·태그', bySrc.length, '정상']); }
    catch (e) { logs.push([new Date(), '과거·태그', 0, '오류: ' + e.message]); }
  }
  logs.filter(l => /정상|건너뜀/.test(l[3])).forEach(l => {
    const sh = ss.getSheetByName('_hist_' + l[1].replace('과거·', '').replace(' ', '_'));
    if (sh) ss.deleteSheet(sh);
  });
  const mt = ss.getSheetByName('_meta_ads');
  if (mt) {
    const old = ss.getSheetByName(META_SHEET);
    if (old) ss.deleteSheet(old);
    mt.setName(META_SHEET);
    logs.push([new Date(), '메타 광고', Math.max(mt.getLastRow() - 1, 0), '정상']);
  }
  if (logs.length) {
    const log = ss.getSheetByName(LOG);
    log.getRange(log.getLastRow() + 1, 1, logs.length, 4).setValues(logs);
  }
}

// 「태그」 탭에 없는 콘텐츠만 태그 추가 (기존 태그는 그대로)
function saveTagsMissing_(ss, bySrc) {
  ensureTagSheets_(ss);
  loadRoster_(ss);
  const sh = ss.getSheetByName(TAG_SHEET);
  const have = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { have[r[0] + '§' + r[1]] = 1; });
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const add = [];
  bySrc.forEach(byCh => Object.keys(byCh).forEach(ch => Object.keys(byCh[ch]).forEach(k => {
    if (have[ch + '§' + k]) return;
    have[ch + '§' + k] = 1;
    const it = byCh[ch][k];
    const t = tagItem_(ch, it);
    add.push([ch, k, t.g, t.p, t.w.join(', '), today, it.url || '', t.tx, t.tc]);
  })));
  const fx = tagFixG_(ss);
  add.forEach(r => { r[7] = finalG_(r, fx, r[7]); });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 9).setValues(add);
}

// ───────── 메타(인스타·페북) 광고: 「메타 광고」 탭 (광고 관리자 캠페인 보고서 내보내기) ─────────
const META_SHEET = '메타 광고';
// 「광고 추가 입력」 탭 읽기(매체·캠페인·기간·노출·클릭·비용(원)·지출(USD)·도달·결과·메모)
function loadAdExtra_(ss) {
  try {
    ensureAdSheets_(ss);
    const sh = ss.getSheetByName(AD_EXTRA_SHEET);
    if (!sh || sh.getLastRow() < 2) return [];
    const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();
    const n_ = x => { const n = Number(String(x).replace(/[,₩$\s]/g, '')); return x === '' || x === null || isNaN(n) ? null : n; };
    return sh.getRange(2, 1, sh.getLastRow() - 1, AD_EXTRA_HEAD.length).getValues().map(r => {
      const pf = /메타|meta|인스타|페이스북/i.test(s_(r[0])) ? '메타' : /구글|google|유튜브/i.test(s_(r[0])) ? '구글' : '';
      return { pf: pf, n: s_(r[1]), from: s_(r[2]).slice(0, 10), to: s_(r[3]).slice(0, 10), imp: n_(r[4]), clk: n_(r[5]), cost: n_(r[6]), spend: n_(r[7]), reach: n_(r[8]), res: n_(r[9]), memo: s_(r[10]) };
    }).filter(x => x.pf && x.n && /^\d{4}-\d{2}-\d{2}$/.test(x.to) && x.n.charAt(0) !== '※');
  } catch (e) { return []; }
}
function loadMeta_(ss) {
  // 메타 탭은 내보내기 전체를 통째로 바꿔 붙이는 방식(같은 이름의 서로 다른 캠페인이 있어 중복 제거는 하지 않음)
  // API로 받은 캠페인(「메타 일별」)이 있으면 그것을 쓰고, 수동 탭에서는 같은 이름·겹치는 기간의 캠페인을 뺌(API 이전 과거분만 남음)
  let api = [];
  try { api = loadMetaApi_(ss); } catch (e) {}
  const out = loadMetaTab_(ss).filter(c => !api.some(a => a.n === c.n && (!c.end || a.from <= c.end) && (!c.from || a.end >= c.from))).concat(api);
  // 「광고 추가 입력」의 메타 캠페인 합계 — 같은 이름의 캠페인이 그 기간에 메타 탭에 있으면 건너뜀
  loadAdExtra_(ss).filter(x => x.pf === '메타').forEach(x => {
    if (out.some(c => c.n === x.n && (!c.end || c.end >= x.from))) return;
    out.push({ n: x.n, st: 'completed', res: x.res, rt: 'landing_page_view', reach: x.reach, budget: null, spend: x.spend, cur: 'USD', end: x.to, from: x.from, imp: x.imp, clk: x.clk, lpv: x.res, manual: x.memo || '합계 입력' });
  });
  return out;
}
function loadMetaTab_(ss) {
  const sh = ss.getSheetByName(META_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues();
  const head = v[0].map(h => String(h).trim());
  const ix = names => { for (const n of names) { const i = head.indexOf(n); if (i >= 0) return i; } return -1; };
  const col = {
    n: ix(['캠페인 이름']), st: ix(['캠페인 게재']), res: ix(['결과']), rt: ix(['결과 표시 도구']),
    reach: ix(['도달']), budget: ix(['광고 세트 예산']), spend: ix(['지출 금액 (USD)', '지출 금액 (KRW)', '지출 금액']),
    end: ix(['종료']), imp: ix(['노출']), clk: ix(['링크 클릭']), lpv: ix(['랜딩 페이지 조회']), from: ix(['시작'])
  };
  const cur = /KRW/.test(head[col.spend] || '') ? 'KRW' : 'USD';
  const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();
  const n_ = x => { const n = Number(String(x).replace(/,/g, '')); return x === '' || x === null || isNaN(n) ? null : n; };
  return v.slice(1).filter(r => s_(r[col.n])).map(r => {
    const g = k => col[k] >= 0 ? r[col[k]] : '';
    return { n: s_(g('n')), st: s_(g('st')), res: n_(g('res')), rt: s_(g('rt')).replace('actions:', ''), reach: n_(g('reach')),
      budget: n_(g('budget')), spend: n_(g('spend')), cur: cur, end: s_(g('end')).slice(0, 10), from: s_(g('from')).slice(0, 10),
      imp: n_(g('imp')), clk: n_(g('clk')), lpv: n_(g('lpv')) };
  });
}

// ───────── 전략 기록 · 채널 목표 (대시보드 「전략」 탭에서 읽음) ─────────
const STRAT_SHEET = '전략 기록', GOAL_SHEET = '채널 목표';
function ensureStratSheets_(ss) {
  if (!ss.getSheetByName(STRAT_SHEET)) {
    const sh = ss.insertSheet(STRAT_SHEET);
    sh.getRange(1, 1, 1, 8).setValues([['시작일', '종료일', '채널(인스타/유튜브/hong, 비우면 전체)', '분류(일부만 적어도 됨)', '형식(릴스/캐러셀/쇼츠 등)', '제목 키워드', '시도 내용', '메모']]);
    sh.setFrozenRows(1); sh.getRange('A1:H1').setFontWeight('bold');
    sh.getRange(3, 1).setValue('※ 한 줄에 시도 하나. 대시보드 「전략」 탭이 조건에 맞는 게시물을 모아 평소 대비 성과로 자동 채점해요. (이 안내 줄은 지워도 돼요)');
  }
  if (!ss.getSheetByName(GOAL_SHEET)) {
    const sh = ss.insertSheet(GOAL_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['월(YYYY-MM, 비우면 매월)', '채널(인스타/유튜브/hong)', '지표(게시 수/조회수/히트율/평균 조회/팔로워 순증)', '목표값', '메모']]);
    sh.setFrozenRows(1); sh.getRange('A1:E1').setFontWeight('bold');
    sh.getRange(3, 1).setValue('※ 예) (비움) · 인스타 · 게시 수 · 12  /  (비움) · 유튜브 · 히트율 · 25  — 히트율은 % 숫자로 적어요. (이 안내 줄은 지워도 돼요)');
  }
}
function loadStrat_(ss) {
  try {
    ensureStratSheets_(ss);
    const sh = ss.getSheetByName(STRAT_SHEET);
    if (sh.getLastRow() < 2) return [];
    const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();
    return sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues()
      .filter(r => /^\d{4}-\d{2}-\d{2}/.test(s_(r[0])) && s_(r[6]))
      .map(r => ({ from: s_(r[0]).slice(0, 10), to: s_(r[1]).slice(0, 10), ch: s_(r[2]), g: s_(r[3]), t: s_(r[4]), kw: s_(r[5]), what: s_(r[6]), memo: s_(r[7]) }));
  } catch (e) { return []; }
}
function loadGoals_(ss) {
  try {
    ensureStratSheets_(ss);
    const sh = ss.getSheetByName(GOAL_SHEET);
    if (sh.getLastRow() < 2) return [];
    const s_ = x => (x instanceof Date) ? Utilities.formatDate(x, TZ, 'yyyy-MM') : String(x == null ? '' : x).trim();
    return sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues()
      .filter(r => s_(r[1]) && s_(r[2]) && r[3] !== '' && !isNaN(Number(String(r[3]).replace(/[,%]/g, ''))))
      .map(r => ({ ym: s_(r[0]).slice(0, 7), ch: s_(r[1]), metric: s_(r[2]), target: Number(String(r[3]).replace(/[,%]/g, '')), memo: s_(r[4]) }));
  } catch (e) { return []; }
}

// ───────── 메타 광고 API: 매일 기록 때 광고 관리자 데이터를 직접 받음 (02_광고/2026-10-17_광고데이터_자동화_설계안.md 3장) ─────────
// 스크립트 속성(프로젝트 설정 → 스크립트 속성)에만 둠 — 코드·저장소·로그에 값을 쓰지 않음
//  · META_TOKEN   : 비즈니스 설정 → 시스템 사용자 토큰(ads_read 권한만, 만료 없음)
//  · META_ACCOUNT : 광고 계정 ID(숫자만 또는 act_숫자)
// 쓰는 탭(스크립트가 채움, 손으로 고치지 않음)
//  · 「메타 일별」  : 날짜 × 캠페인 지출·노출·링크 클릭·랜딩 페이지 조회 (매일 최근 META_DAYS일만 다시 씀)
//  · 「메타 캠페인」: 캠페인별 상태·목표·전체 기간 도달(도달은 날짜별 값을 더하면 안 돼서 기간 단위로 따로 받음)
//  · 「메타 소재」  : 광고별 인스타 게시물 링크·본문 → 인스타 게시물에 광고 「확인」 표시
// 처음 한 번: 편집기에서 backfillMeta 실행(외부 요청 권한 승인 + 36개월치 일별 채우기). 그 뒤는 매일 08:00 기록의 meta 단계.
// 토큰이 없으면 meta 단계는 건너뛰고 지금처럼 「메타 광고」 수동 탭·「광고 추가 입력」만 써요.
const META_API = 'https://graph.facebook.com/v24.0/';   // 그래프 API 버전 — 지원 종료(약 2년) 전에 올림
const META_DAILY_SHEET = '메타 일별', META_CAMP_SHEET = '메타 캠페인', META_CR_SHEET = '메타 소재';
const META_DAILY_HEAD = ['날짜', '캠페인 ID', '캠페인 이름', '지출', '노출', '링크 클릭', '랜딩 페이지 조회', '게시물 참여', '영상 조회'];
const META_CAMP_HEAD = ['캠페인 ID', '캠페인 이름', '상태', '목표', '도달(전체 기간)', '통화', '받은 시각'];
const META_CR_HEAD = ['캠페인 ID', '캠페인 이름', '광고 ID', '광고 이름', '본문', '인스타그램 게시물 링크'];
const META_DAYS = 37;        // 매일 다시 받는 기간(늦게 잡히는 지출·전환 보정 포함)
const META_MONTHS = 37;      // 메타 인사이트 보관 한도(37개월) — 처음 채울 때 여기까지 거슬러 올라감
const META_STATUS = '["ACTIVE","PAUSED","ARCHIVED","CAMPAIGN_PAUSED","ADSET_PAUSED","IN_PROCESS","WITH_ISSUES"]';

function metaConf_() {
  const p = PropertiesService.getScriptProperties();
  // META_ACCOUNT: 광고 계정 ID 하나 또는 쉼표로 여러 개(예전 계정 + 지금 계정)
  const token = p.getProperty('META_TOKEN');
  const acts = String(p.getProperty('META_ACCOUNT') || '').split(/[,\s]+/).map(x => x.replace(/^act_/, '').trim()).filter(x => /^\d+$/.test(x)).map(x => 'act_' + x);
  return token && acts.length ? { token: token, act: acts[0], acts: acts, warn: [] } : null;
}
// 광고 계정 자동 추가(2026-10-29): 10/27에 「예전 계정」으로 뺀 0075는 실제로는 2027 수시 광고 계정이었음(10/19 토큰 재발급 때 시스템 사용자 할당이 빠졌던 것).
// 이제 시스템 사용자 「sns-board」에 할당된 광고 계정(me/adaccounts)이 META_ACCOUNT에 없으면 매일 기록 때 더함. 계정을 빼는 일은 하지 않음
function addMetaActs_(logs) {
  const p = PropertiesService.getScriptProperties(), token = p.getProperty('META_TOKEN');
  if (!token) return;
  const ids = String(p.getProperty('META_ACCOUNT') || '').split(/[,\s]+/).map(x => x.replace(/^act_/, '').trim()).filter(x => /^\d+$/.test(x));
  let got = [];
  try { got = metaGet_({ token: token }, 'me/adaccounts', { fields: 'account_id', limit: 50 }).map(a => String(a.account_id)); }
  catch (e) { logs.push([new Date(), '메타 광고 API', 0, '광고 계정 목록 못 받음: ' + e.message]); return; }
  const add = got.filter(x => ids.indexOf(x) < 0);
  if (!add.length) return;
  p.setProperty('META_ACCOUNT', ids.concat(add).join(','));
  // 새 계정의 2026-07 이후 일별을 다시 받음(2027 수시 8/1~9/11 포함). 이미 과거 채우기 중이면 그대로 둠
  if (!p.getProperty('META_BF')) { const y = shiftDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), -1); p.setProperty('META_BF', JSON.stringify({ start: '2026-07-01', a: '2026-07-01', end: y, got: 1, n: 0, skipped: [], warn: [] })); }
  logs.push([new Date(), '메타 광고 API', 0, '설정 — 시스템 사용자에 할당된 광고 계정 ' + add.length + '개(끝 ' + add.map(x => x.slice(-4)).join('·') + ')를 META_ACCOUNT에 더함']);
}
// 모든 광고 계정에서 같은 요청 → 행을 합침. 일부 계정만 실패하면 conf.warn에 남기고 나머지로 진행, 전부 실패하면 오류
function metaAll_(conf, edge, params) {
  const out = [], errs = [];
  conf.acts.forEach(act => {
    try { Array.prototype.push.apply(out, metaGet_(conf, act + edge, params)); }
    catch (e) { errs.push(act.slice(-4) + ': ' + e.message); }
  });
  if (errs.length === conf.acts.length) throw new Error(errs.join(' / '));
  errs.forEach(x => { if (conf.warn.indexOf(x) < 0) conf.warn.push(x); });
  return out;
}
// GET + 다음 쪽(paging.next)까지 모음. 오류에는 메타 메시지만 남김(토큰이 섞이지 않게)
function metaGet_(conf, path, params) {
  const q = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
  let url = META_API + path + '?' + q + '&access_token=' + encodeURIComponent(conf.token);
  const out = [];
  for (let page = 0; url && page < 200; page++) {
    let res, j;
    // 메타 일시 오류(code 1·2, is_transient, HTTP 5xx)는 잠깐 쉬고 한 번 더 시도
    for (let t = 0; ; t++) {
      res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
      try { j = JSON.parse(res.getContentText()); } catch (e) { j = null; }
      const temp = !j ? res.getResponseCode() >= 500 : !!(j.error && (j.error.is_transient || j.error.code === 1 || j.error.code === 2));
      if (!temp || t >= 1) break; // 한 번만 다시 — 계속 실패하면 metaDailySplit_가 기간을 나눔
      Utilities.sleep(2000);
    }
    if (!j) throw new Error('메타 응답을 읽지 못함(HTTP ' + res.getResponseCode() + ')');
    if (j.error) throw new Error((j.error.code === 190 ? '토큰 만료·무효 — ' : '') + 'code ' + j.error.code + ': ' + String(j.error.message || '').replace(/access_token=[^&\s]+/g, 'access_token=…'));
    Array.prototype.push.apply(out, j.data || []);
    url = j.paging && j.paging.next || '';
  }
  return out;
}
function metaAct_(r, type) {
  const a = (r.actions || []).filter(x => x.action_type === type)[0];
  return a ? Number(a.value) || 0 : 0;
}
// 비동기 보고서: 무거운 인사이트 조회(캠페인 × 날짜)는 바로 받으면 메타가 30초쯤 뒤 code 2로 포기해서,
// 보고서 작업을 맡기고(POST) 끝날 때까지 기다린 뒤 결과를 쪽별로 받음
function metaAsync_(conf, act, params) {
  const err = j => new Error((j.error.code === 190 ? '토큰 만료·무효 — ' : '') + 'code ' + j.error.code + ': ' + String(j.error.message || '').replace(/access_token=[^&\s]+/g, 'access_token=…'));
  // 값은 본문이 아니라 주소(쿼리)에 붙임 — 본문(form)으로 보내면 메타가 "name_placeholder must be an integer"(code 100)로 거절
  const q = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
  const res = UrlFetchApp.fetch(META_API + act + '/insights?' + q + '&access_token=' + encodeURIComponent(conf.token), { method: 'post', muteHttpExceptions: true });
  let j; try { j = JSON.parse(res.getContentText()); } catch (e) { throw new Error('메타 응답을 읽지 못함(HTTP ' + res.getResponseCode() + ')'); }
  if (j.error) throw err(j);
  const id = j.report_run_id;
  if (!id) throw new Error('메타 비동기 보고서 ID를 받지 못함');
  for (let i = 0; ; i++) {
    if (i >= 60) throw new Error('code 2: 비동기 보고서가 4분 안에 끝나지 않음');
    Utilities.sleep(i < 5 ? 2000 : 5000);
    const s = JSON.parse(UrlFetchApp.fetch(META_API + id + '?fields=async_status&access_token=' + encodeURIComponent(conf.token), { muteHttpExceptions: true }).getContentText());
    if (s.error) throw err(s);
    if (s.async_status === 'Job Completed') break;
    if (/Failed|Skipped/.test(s.async_status || '')) throw new Error('code 2: 비동기 보고서 실패(' + s.async_status + ')');
  }
  return metaGet_(conf, id + '/insights', { limit: 500 });
}
// 일별 캠페인 실적 [from, to] → 「메타 일별」 행 (계정마다 비동기 보고서, 일부 계정 실패는 conf.warn)
function metaDailyRows_(conf, from, to) {
  const params = { level: 'campaign', time_increment: 1, time_range: JSON.stringify({ since: from, until: to }),
    fields: 'campaign_id,campaign_name,spend,impressions,inline_link_clicks,actions' };
  const out = [], errs = [];
  conf.acts.forEach(act => {
    try { Array.prototype.push.apply(out, metaAsync_(conf, act, params)); }
    catch (e) { errs.push(act.slice(-4) + ': ' + e.message); }
  });
  if (errs.length === conf.acts.length) throw new Error(errs.join(' / '));
  errs.forEach(x => { if (conf.warn.indexOf(x) < 0) conf.warn.push(x); });
  return out.filter(r => Number(r.spend) || Number(r.impressions))
    .map(r => [r.date_start, String(r.campaign_id), r.campaign_name, Number(r.spend) || 0, Number(r.impressions) || 0,
      Number(r.inline_link_clicks) || 0, metaAct_(r, 'landing_page_view'), metaAct_(r, 'post_engagement'), metaAct_(r, 'video_view')]);
}
// 기간이 길어 메타가 일시 오류(code 1·2)로 포기하면 기간을 반으로 나눠 다시 받음. 7일 미만도 실패하면 그 구간은 건너뛰고 conf.warn에 남김
function metaDailySplit_(conf, from, to) {
  try { return metaDailyRows_(conf, from, to); }
  catch (e) {
    if (!/code [12]\b/.test(e.message)) throw e;
    const days = Math.round((new Date(to + 'T00:00:00Z') - new Date(from + 'T00:00:00Z')) / 864e5);
    if (days < 7) { conf.warn.push('일시 오류로 건너뜀 ' + from + '~' + to); return []; }
    const mid = shiftDate_(from, Math.floor(days / 2));
    return metaDailySplit_(conf, from, mid).concat(metaDailySplit_(conf, shiftDate_(mid, 1), to));
  }
}
// 메타 연령·게재 위치(2026-12-06 「지금 집행 중 정보 더·분석도」) → 「메타 분해」 탭. 캠페인 전체 기간 합.
// (종류, 캠페인 ID, 구분)으로 합쳐 씀 — 이번에 못 받은 줄은 그대로 둠(메타 데이터 지키기). ids: 매일은 최근 집행 캠페인 ID, null이면 전체(과거 채우기, 비동기 보고서)
const META_BRK_SHEET = '메타 분해';
const META_BRK_HEAD = ['종류', '캠페인 ID', '캠페인 이름', '구분', '지출', '노출', '링크 클릭', '랜딩 조회', '받은 시각'];
const META_BRK = [['age', 'age'], ['place', 'publisher_platform,platform_position']];
function metaBrk_(ss, conf, ids) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), rows = [];
  if (ids && !ids.length) return 0;
  META_BRK.forEach(([kind, b]) => {
    const params = { level: 'campaign', date_preset: 'maximum', breakdowns: b, limit: 500, fields: 'campaign_id,campaign_name,spend,impressions,inline_link_clicks,actions' };
    let got = [];
    if (ids) { params.filtering = JSON.stringify([{ field: 'campaign.id', operator: 'IN', value: ids }]); got = metaAll_(conf, '/insights', params); }
    else conf.acts.forEach(act => { try { Array.prototype.push.apply(got, metaAsync_(conf, act, params)); } catch (e) { conf.warn.push(act.slice(-4) + ' ' + kind + ': ' + e.message); } });
    got.filter(r => Number(r.spend) || Number(r.impressions)).forEach(r => rows.push([kind, String(r.campaign_id), r.campaign_name,
      kind === 'age' ? String(r.age || '') : String(r.publisher_platform || '') + '::' + String(r.platform_position || ''),
      Number(r.spend) || 0, Number(r.impressions) || 0, Number(r.inline_link_clicks) || 0, metaAct_(r, 'landing_page_view'), now]));
  });
  if (!rows.length) return 0;
  const sh = ss.getSheetByName(META_BRK_SHEET) || ss.insertSheet(META_BRK_SHEET);
  const W = META_BRK_HEAD.length;
  const all = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, W).getValues().map(r => [String(r[0]), String(r[1]), String(r[2]), String(r[3])].concat(r.slice(4))) : [];
  const at = {}, key = r => r[0] + '§' + r[1] + '§' + r[3];
  all.forEach((r, i) => { at[key(r)] = i; });
  rows.forEach(r => { const k = key(r); if (k in at) all[at[k]] = r; else { at[k] = all.length; all.push(r); } });
  sh.getRange(1, 1, 1, W).setValues([META_BRK_HEAD]).setFontWeight('bold');
  if (all.length) sh.getRange(2, 1, all.length, 4).setNumberFormat('@');
  putRows_(sh, all, W);
  sh.setFrozenRows(1);
  return rows.length;
}
// 「메타 일별」에 (날짜, 캠페인 ID)로 합쳐 씀: 새로 받은 줄만 바꾸고, 이번에 못 받은 줄(일부 계정 실패·일시 오류로 건너뛴 구간·지출 0으로 빠진 날)은 그대로 둠
// (2026-10-30 「메타 데이터 잃는 건 절대 금지」 — 예전엔 from~to 줄을 다 지우고 새로 받은 것만 써서, 계정 하나가 실패하면 그 계정 37일치가 사라졌음)
function metaMergeDaily_(ss, rows) {
  const sh = ss.getSheetByName(META_DAILY_SHEET) || ss.insertSheet(META_DAILY_SHEET);
  const W = META_DAILY_HEAD.length;
  const all = (sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, W).getValues() : [])
    .map(r => [fmtDate_(r[0]), String(r[1]), String(r[2])].concat(r.slice(3))).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r[0]));
  const at = {}, key = r => r[0] + '§' + r[1];
  all.forEach((r, i) => { at[key(r)] = i; });
  rows.forEach(r => { const k = key(r); if (k in at) all[at[k]] = r; else { at[k] = all.length; all.push(r); } });
  all.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[2] < b[2] ? -1 : 1);
  sh.getRange(1, 1, 1, W).setValues([META_DAILY_HEAD]).setFontWeight('bold');
  if (all.length) sh.getRange(2, 1, all.length, 3).setNumberFormat('@'); // 날짜·ID가 숫자·날짜로 바뀌지 않게
  putRows_(sh, all, W);
  sh.setFrozenRows(1);
  return all.length;
}
// 캠페인 상태·목표·전체 기간 도달과 광고 소재 → 두 탭을 통째로 다시 씀
function metaRefreshInfo_(ss, conf) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const st = {};
  metaAll_(conf, '/campaigns', { fields: 'name,effective_status,objective', effective_status: META_STATUS, limit: 500 })
    .forEach(c => { st[c.id] = c; });
  const camp = metaAll_(conf, '/insights', {
    level: 'campaign', date_preset: 'maximum', limit: 500, fields: 'campaign_id,campaign_name,reach,objective,account_currency'
  }).map(r => {
    const c = st[r.campaign_id] || {};
    return [String(r.campaign_id), r.campaign_name, c.effective_status || '', r.objective || c.objective || '', Number(r.reach) || 0, r.account_currency || '', now];
  });
  const ads = metaAll_(conf, '/ads', {
    fields: 'name,campaign_id,campaign{name},creative{body,instagram_permalink_url}', effective_status: META_STATUS, limit: 200
  }).map(a => [String(a.campaign_id || ''), (a.campaign && a.campaign.name) || '', String(a.id), a.name || '',
    (a.creative && a.creative.body) || '', (a.creative && a.creative.instagram_permalink_url) || '']);
  // 캠페인 ID·광고 ID로 합쳐 씀(2026-10-30): 이번에 못 받은 캠페인·소재(일부 계정 실패·지운 광고)는 옛 줄을 그대로 둠 — 예전엔 탭을 비우고 다시 써서
  // 계정 하나가 실패하면 그 계정 캠페인 이름·도달과 광고 소재 연결(인스타 게시물 광고 표시)이 사라졌음
  [[META_CAMP_SHEET, META_CAMP_HEAD, camp, 0], [META_CR_SHEET, META_CR_HEAD, ads, 2]].forEach(([name, head, rows, kc]) => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    const all = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, head.length).getValues().map(r => r.map(String)) : [];
    const at = {};
    all.forEach((r, i) => { if (r[kc]) at[r[kc]] = i; });
    rows.map(r => r.map(String)).forEach(r => { if (r[kc] in at) all[at[r[kc]]] = r; else { at[r[kc]] = all.length; all.push(r); } });
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    if (all.length) sh.getRange(2, 1, all.length, head.length).setNumberFormat('@');
    putRows_(sh, all, head.length);
    sh.setFrozenRows(1);
  });
  return { camps: camp.length, ads: ads.length };
}
// 매일 기록 단계: 최근 META_DAYS일 일별 + 캠페인·소재 갱신
function metaStep_(ss, today, logs) {
  addMetaActs_(logs);
  const conf = metaConf_();
  if (!conf) { logs.push([new Date(), '메타 광고 API', 0, '건너뜀: 스크립트 속성 META_TOKEN·META_ACCOUNT 없음']); return; }
  // 과거 채우기가 덜 끝났으면 예약을 새로 걺(편집기에서 다시 누르지 않아도 이어짐).
  // 2026-12-04: 「예약이 없을 때만」이던 조건을 없앰 — 한 번 울린 1회용 예약은 지워지기 전까지 목록에 남아서, 10/29 잠금으로 건너뛴 뒤
  // 「예약 있음」으로 보여 5주 동안 다시 걸리지 않았음(0075 계정 2026-07~10 일별이 비어 있던 원인). 기록은 잠금 안에서 돌아 채우기가 동시에 돌 일은 없음
  if (PropertiesService.getScriptProperties().getProperty('META_BF')) metaBfSchedule_(10);
  const ds = ss.getSheetByName(META_DAILY_SHEET);
  if (!ds || ds.getLastRow() < 2) logs.push([new Date(), '메타 광고 API', 0, '경고: 「' + META_DAILY_SHEET + '」 탭이 비어 있음 — 편집기에서 backfillMeta를 한 번 실행하세요']);
  const to = shiftDate_(today, -1), from = shiftDate_(today, -META_DAYS);
  const rows = metaDailySplit_(conf, from, to);
  const n = metaMergeDaily_(ss, rows);
  const r = metaRefreshInfo_(ss, conf);
  let nb = '';
  try { nb = ' · 연령·게재 위치 ' + metaBrk_(ss, conf, rows.filter(x => x[3] > 0 || x[4] > 0).map(x => x[1]).filter((x, i, a) => a.indexOf(x) === i)) + '줄'; } catch (e) { nb = ' · 연령·게재 위치 실패: ' + e.message; }
  logs.push([new Date(), '메타 광고 API', rows.length, '정상 — ' + from + '~' + to + ' 일별 ' + rows.length + '행(탭 전체 ' + n + '행) · 캠페인 ' + r.camps + '개 · 소재 ' + r.ads + '개' + nb + (conf.warn.length ? ' · 일부 계정 실패: ' + conf.warn.join(' / ').slice(0, 200) : '')]);
}
// 처음 한 번(편집기에서 실행): 메타가 허용하는 가장 오래된 날(37개월 전 다음 날)부터 어제까지 한 달씩 받아 「메타 일별」을 채움
// 첫 구간이 기간 한도(code 100)에 걸리면 그 달은 건너뛰고 다음 달부터 받음. 그 이전은 「메타 광고」 수동 탭(2023-06~)이 맡음
// 한 달 받을 때마다 탭에 바로 쓰고 진행 위치를 스크립트 속성 META_BF에 남김. 4분 30초가 지나면 멈추고 1분 뒤 자기 자신을 다시 예약(끝까지 자동)
// backfillMeta 예약을 모두 지우고 min분 뒤 하나만 다시 걺
function metaBfSchedule_(min) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'backfillMeta').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('backfillMeta').timeBased().after(min * 60 * 1000).create();
}
function backfillMeta() {
  const r = backfillMetaRun_();
  // 다른 기록이 잠금을 잡고 있어 건너뛰었으면(null) 10분 뒤 다시(2026-12-04, 예전엔 여기서 끊겨 다시 걸리지 않았음)
  if (r === null && PropertiesService.getScriptProperties().getProperty('META_BF')) metaBfSchedule_(10);
  return r;
}
function backfillMetaRun_() {
  return withLock_('메타 과거 채우기', () => {
    const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
    const p = PropertiesService.getScriptProperties(), t0 = Date.now();
    const conf = metaConf_();
    if (!conf) throw new Error('스크립트 속성 META_TOKEN·META_ACCOUNT를 먼저 넣으세요');
    const ym = (y, m) => { const d = new Date(Date.UTC(y, m, 1)); return d.toISOString().slice(0, 10); };
    let s = JSON.parse(p.getProperty('META_BF') || 'null');
    if (!s) {
      const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
      const Y = Number(today.slice(0, 4)), Mo = Number(today.slice(5, 7)) - 1;
      const back = ym(Y, Mo - META_MONTHS).slice(0, 8) + today.slice(8, 10); // 37개월 전 같은 날(말일 넘침은 아래 비교로 걸러짐)
      const start = shiftDate_(/^\d{4}-\d{2}-(29|30|31)$/.test(back) ? ym(Y, Mo - META_MONTHS + 1) : back, 1);
      s = { start: start, a: start, end: shiftDate_(today, -1), got: 0, n: 0, skipped: [], warn: [] };
    }
    conf.warn = s.warn;
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'backfillMeta').forEach(t => ScriptApp.deleteTrigger(t));
    while (s.a <= s.end) {
      if (Date.now() - t0 > 270 * 1000) {
        p.setProperty('META_BF', JSON.stringify(s));
        ScriptApp.newTrigger('backfillMeta').timeBased().after(60 * 1000).create();
        logRows_(ss, [[new Date(), '메타 과거 채우기', s.n, '진행 중 — ' + s.start + '~' + s.a + ' 전날까지 ' + s.n + '행 · 1분 뒤 자동으로 이어서']]);
        return s.n;
      }
      const a = s.a, next = ym(Number(a.slice(0, 4)), Number(a.slice(5, 7))), b = shiftDate_(next, -1) < s.end ? shiftDate_(next, -1) : s.end;
      let rows;
      try { rows = metaDailySplit_(conf, a, b); }
      catch (e) {
        // 보관 기간(37개월) 밖이라는 code 100만 건너뜀 — 다른 code 100(잘못된 요청)까지 건너뛰면 37개월이 조용히 비어 버림
        // 요청 한도(code 4·17·32·613)면 위치를 저장하고 30분 뒤 자동으로 다시(최대 20번)
        if (/code (4|17|32|613)\b/.test(e.message) && (s.rl = (s.rl || 0) + 1) <= 20) {
          p.setProperty('META_BF', JSON.stringify(s));
          ScriptApp.newTrigger('backfillMeta').timeBased().after(30 * 60 * 1000).create();
          logRows_(ss, [[new Date(), '메타 과거 채우기', s.n, '요청 한도 — ' + a + '부터 30분 뒤 자동으로 이어서(' + s.rl + '번째)']]);
          return s.n;
        }
        if (s.got || !/code 100\b/.test(e.message) || !/37|month|start date|time.?range|date range/i.test(e.message)) { p.setProperty('META_BF', JSON.stringify(s)); throw e; } // 다시 실행하면 이 달부터 이어서
        s.skipped.push(a.slice(0, 7)); s.start = next; s.a = next; continue;
      }
      s.n = metaMergeDaily_(ss, rows);
      s.got += rows.length; s.a = next;
      p.setProperty('META_BF', JSON.stringify(s));
    }
    p.deleteProperty('META_BF');
    const r = metaRefreshInfo_(ss, conf);
    logRows_(ss, [[new Date(), '메타 과거 채우기', s.n, '정상 — ' + s.start + '~' + s.end + (s.skipped.length ? ' (기간 한도로 건너뜀: ' + s.skipped.join(', ') + ')' : '') + ' · 캠페인 ' + r.camps + '개 · 소재 ' + r.ads + '개' + (conf.warn.length ? ' · 일부 계정 실패: ' + conf.warn.join(' / ').slice(0, 200) : '')]]);
    dropCache_();
    return s.n;
  });
}
// 대시보드용: 「메타 일별」 + 「메타 캠페인」 → loadMetaTab_와 같은 모양의 캠페인 목록 (+ api: 1, mo: 월별 [YYYY-MM, 지출, 노출])
function loadMetaApi_(ss) {
  const ds = ss.getSheetByName(META_DAILY_SHEET), cs = ss.getSheetByName(META_CAMP_SHEET);
  if (!ds || ds.getLastRow() < 2) return [];
  const info = {};
  if (cs && cs.getLastRow() > 1) cs.getRange(2, 1, cs.getLastRow() - 1, META_CAMP_HEAD.length).getValues()
    .forEach(r => { info[String(r[0])] = { st: String(r[2]), obj: String(r[3]), reach: Number(r[4]) || null, cur: String(r[5] || '') }; });
  const by = {};
  ds.getRange(2, 1, ds.getLastRow() - 1, META_DAILY_HEAD.length).getValues().forEach(r => {
    const d = fmtDate_(r[0]), id = String(r[1]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !id) return;
    const o = by[id] = by[id] || { n: String(r[2]), from: d, end: d, spend: 0, imp: 0, clk: 0, lpv: 0, eng: 0, vv: 0, mo: {}, dy: {} };
    if (d < o.from) o.from = d;
    if (d >= o.end) { o.end = d; o.n = String(r[2]); } // 이름을 바꾼 캠페인은 마지막 이름
    o.spend += Number(r[3]) || 0; o.imp += Number(r[4]) || 0; o.clk += Number(r[5]) || 0;
    o.lpv += Number(r[6]) || 0; o.eng += Number(r[7]) || 0; o.vv += Number(r[8]) || 0;
    const x = o.mo[d.slice(0, 7)] = o.mo[d.slice(0, 7)] || [0, 0]; x[0] += Number(r[3]) || 0; x[1] += Number(r[4]) || 0;
    const y = o.dy[d] = o.dy[d] || [0, 0, 0]; y[0] += Number(r[3]) || 0; y[1] += Number(r[4]) || 0; y[2] += Number(r[5]) || 0;
  });
  const recent = shiftDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), -3);
  const r2 = v => Math.round(v * 100) / 100;
  const cut30 = shiftDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), -30), bx = {};
  try {
    const bs = ss.getSheetByName(META_BRK_SHEET);
    if (bs && bs.getLastRow() > 1) bs.getRange(2, 1, bs.getLastRow() - 1, META_BRK_HEAD.length).getValues().forEach(r => {
      const id = String(r[1]), k = String(r[0]); if (!by[id] || by[id].end < cut30 || (k !== 'age' && k !== 'place')) return;
      const o = bx[id] = bx[id] || { age: [], place: [] };
      o[k].push([String(r[3]), r2(Number(r[4]) || 0), Number(r[5]) || 0, Number(r[6]) || 0, Number(r[7]) || 0]);
    });
  } catch (e) {}
  return Object.keys(by).map(id => {
    const o = by[id], c = info[id] || {}, obj = c.obj || '';
    // 목표별 결과: 트래픽 = 랜딩 페이지 조회(없으면 링크 클릭), 참여 = 게시물 참여, 인지도 = 도달, 동영상 = 영상 조회
    const rt = /TRAFFIC|LINK_CLICKS/.test(obj) ? (o.lpv ? 'landing_page_view' : 'link_click')
      : /ENGAGEMENT|PAGE_LIKES/.test(obj) ? 'post_engagement' : /AWARENESS|REACH/.test(obj) ? 'reach' : /VIDEO_VIEWS/.test(obj) ? 'video_view' : 'link_click';
    const res = { landing_page_view: o.lpv, link_click: o.clk, post_engagement: o.eng, reach: c.reach, video_view: o.vv }[rt];
    const st = c.st === 'ACTIVE' && o.end >= recent ? 'active' : c.st === 'ARCHIVED' ? 'archived' : /PAUSED/.test(c.st || '') ? 'inactive' : 'completed';
    return { n: o.n, st: st, res: res == null ? null : Math.round(res), rt: rt, reach: c.reach || null, budget: null, spend: r2(o.spend), cur: c.cur || 'USD',
      end: o.end, from: o.from, imp: o.imp, clk: o.clk, lpv: o.lpv, api: 1, mo: Object.keys(o.mo).sort().map(k => [k, r2(o.mo[k][0]), o.mo[k][1]]),
      // 켜진 캠페인만 날짜별 [날짜, 지출, 노출, 링크 클릭] — 보드 광고 탭 「지금 집행 중」 그래프(2026-12-03, 응답 크기 때문에 켜진 것만)
      dy: st === 'active' ? Object.keys(o.dy).sort().map(k => [k, r2(o.dy[k][0]), o.dy[k][1], o.dy[k][2]]) : undefined,
      bx: bx[id] };
  });
}

// ───────── 유튜브 API: 매일 기록 때 유튜브에서 직접 받음 (Supermetrics 원본 시트는 월요일에만 갱신) ─────────
// 원본 시트(「유튜브 데이터 수집」)를 읽은 뒤 같은 영상(yt:영상ID)의 값을 API 값으로 덮어쓰고, 시트에 아직 없는 새 영상을 더한다.
//  · 조회·좋아요·댓글·참여 조회·평균 시청은 유튜브 분석 API, 기간은 YT_PERIOD_START ~ 오늘 — 원본 시트(Supermetrics)와 같은 기준이라 기록이 이어진다
//  · 제목·게시일·설명·길이는 유튜브 데이터 API
//  · 켜기: 스크립트 속성 YT_API = on. 끄거나 API가 실패하면 지금처럼 원본 시트 값만 쓴다
//  · 처음 한 번: 편집기에서 testYouTubeApi 실행(유튜브 읽기 권한 승인 + 원본 시트와 숫자 비교, 시트에는 쓰지 않음)
const YT_PERIOD_START = '2024-01-01';         // 원본 시트 쿼리의 시작일(이 날 이후 게시 영상은 조회 = 전체 기간 조회)
const YT_BATCH = 80;                           // 분석 API 한 번에 묻는 영상 수 — 주소 길이 한도(약 2,000자) 때문에 200개는 넘침
const YT_NEW_DAYS = 60;                        // 원본 시트에 없는 영상은 최근 N일 안에 올라온 것만 더함
let YT_API_ = null, YT_API_LOG_ = null;

function ytOverlay_(out, today) {
  if (PropertiesService.getScriptProperties().getProperty('YT_API') !== 'on') return;
  const ch = out['유튜브'] = out['유튜브'] || {};
  try {
    const api = YT_API_ || (YT_API_ = fetchYouTube_(Object.keys(ch).filter(k => k.indexOf('yt:') === 0).map(k => k.slice(3)), today));
    const base = ytLifetime_(); // 원본 시트와 같은 시점(월요일)의 전체 기간 값
    let upd = 0, add = 0;
    Object.keys(api.videos).forEach(id => {
      const v = api.videos[id], a = api.stats[id], k = 'yt:' + id, it = ch[k];
      if (it) {
        if (it.baseOnly) { it.full = v.title; it.desc = v.desc; delete it.baseOnly; } // SM_OFF: 태그 판정용 전문은 API에서
        if (v.ts) it.ts = v.ts; // 게시 시각(「게시 후 조회」 경과 시간용, 스냅샷 탭에는 안 씀)
        if (!it.lengthSec && v.lengthSec) { it.lengthSec = v.lengthSec; it.type = lengthBucket_(v.lengthSec); }
        if (a) { // 분석 API(채널 권한이 있을 때): 원본 시트와 같은 기간 값으로 바로 교체
          // 분석 값은 1~2일 늦어 새 영상은 0~1로 나옴(2026-11-01 대동제 영상 조회 1, 공개 269). 기간 시작 뒤 영상은 공개 수치 = 기간 값이라 큰 쪽을 씀
          const nw = v.date >= YT_PERIOD_START, mx = (x, y) => nw && y > x ? y : x;
          it.views = mx(a.views, v.views); it.likes = mx(a.likes, v.likes); it.comments = mx(a.comments, v.comments);
          if (a.engaged !== '') it.engaged = a.engaged;
          if (a.avgSec !== '') it.avgSec = a.avgSec;
          upd++;
          return;
        }
        // SM_OFF: 기준이 직전 기록이라 아래 차이 방식을 쓰면 같은 증가를 매번 더함. 기간 시작 뒤 영상은 공개 수치, 2024년 전 영상은 마지막 값 유지
        if (smOff_()) {
          if (v.date >= YT_PERIOD_START) ['views', 'likes', 'comments'].forEach(f => { it[f] = Math.max(Number(it[f]) || 0, v[f]); });
          upd++;
          return;
        }
        // 분석 API가 안 되면: 원본 시트 값 + (지금 공개 수치 − 월요일 전체 기간 값). 원본 시트는 기간 조회라 전체 조회로 바로 바꾸면 기록이 튄다
        const b = base[id];
        if (!b) return;
        const add_ = (cur, now, then) => (cur === '' || then == null || now < then) ? cur : cur + (now - then);
        it.views = add_(it.views, v.views, b[0]);
        it.likes = add_(it.likes, v.likes, b[1]);
        it.comments = add_(it.comments, v.comments, b[2]);
        upd++;
      } else if (v.date >= shiftDate_(today, -YT_NEW_DAYS) && v.date >= YT_PERIOD_START) {
        // 새 영상: 분석 값이 아직 없으면(게시 1~2일) 데이터 API의 공개 수치 — 이 기간 영상은 전체 조회 = 기간 조회
        const s = a ? Object.assign({}, a, { views: Math.max(a.views, v.views), likes: Math.max(a.likes, v.likes), comments: Math.max(a.comments, v.comments) })
          : { views: v.views, likes: v.likes, comments: v.comments, engaged: '', avgSec: '' };
        ch[k] = { date: v.date, ts: v.ts, title: cut_(v.title.replace(/\s+/g, ' ').trim(), 80), url: 'https://www.youtube.com/watch?v=' + id, full: v.title, desc: v.desc,
          views: s.views, likes: s.likes, comments: s.comments, shares: '', saves: '', reach: '', engaged: s.engaged, avgSec: s.avgSec,
          lengthSec: v.lengthSec, type: lengthBucket_(v.lengthSec) };
        add++;
      }
    });
    YT_API_LOG_ = { n: upd + add, msg: '정상 (갱신 ' + upd + ' · 새 영상 ' + add + (api.note ? ' · ' + api.note : '') + ')' };
  } catch (e) {
    YT_API_LOG_ = { n: 0, msg: '오류(' + srcKeep_() + '): ' + e.message };
  }
}

// 반환: { videos: {id: {date, title, desc, lengthSec, views, likes, comments}}, stats: {id: {views, likes, comments, engaged, avgSec}}, chId, note }
function fetchYouTube_(seedIds, today) {
  if (!seedIds.length) throw new Error('원본 시트에 영상이 없어 채널을 찾을 수 없음');
  // 채널 ID: 원본 시트에 있는 영상들의 채널(브랜드 계정이어도 ID로 찾음)
  const v0 = YouTube.Videos.list('snippet', { id: seedIds.slice(0, 50).join(',') });
  if (!v0.items || !v0.items.length) throw new Error('영상 정보를 받지 못함');
  const cnt = {};
  v0.items.forEach(x => { cnt[x.snippet.channelId] = (cnt[x.snippet.channelId] || 0) + 1; });
  const chId = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
  const uploads = YouTube.Channels.list('contentDetails', { id: chId }).items[0].contentDetails.relatedPlaylists.uploads;
  const ids = [];
  let tok = '';
  do {
    const r = YouTube.PlaylistItems.list('contentDetails', { playlistId: uploads, maxResults: 50, pageToken: tok });
    (r.items || []).forEach(x => ids.push(x.contentDetails.videoId));
    tok = r.nextPageToken || '';
  } while (tok);
  const videos = {};
  for (let i = 0; i < ids.length; i += 50) {
    const r = YouTube.Videos.list('snippet,statistics,contentDetails', { id: ids.slice(i, i + 50).join(','), maxResults: 50 });
    (r.items || []).forEach(x => {
      const st = x.statistics || {};
      videos[x.id] = {
        date: Utilities.formatDate(new Date(x.snippet.publishedAt), TZ, 'yyyy-MM-dd'), ts: String(x.snippet.publishedAt || ''),
        title: String(x.snippet.title || ''), desc: String(x.snippet.description || ''),
        lengthSec: isoDur_(x.contentDetails && x.contentDetails.duration),
        views: Number(st.viewCount) || 0, likes: Number(st.likeCount) || 0, comments: Number(st.commentCount) || 0,
      };
    });
  }
  // 분석 API: 원본 시트와 같은 기간 값. 채널 관리 권한이 없으면 실패 → 기존 영상은 원본 시트 값 유지
  const stats = {};
  let note = '';
  const want = Object.keys(videos).filter(id => videos[id].date >= YT_PERIOD_START || seedIds.indexOf(id) >= 0);
  let metrics = 'views,likes,comments,engagedViews,averageViewDuration';
  // 브랜드 계정으로 승인받은 토큰(ytAuthorize)이 있으면 그것으로, 없으면 스크립트 소유 계정으로(브랜드 채널이면 Forbidden)
  try {
    const bearer = ytBrandToken_(); // 토큰 갱신이 실패하면 분석 값 없이 차이 방식으로 넘어감
    for (let i = 0; i < want.length; i += YT_BATCH) {
      const q = m => {
        const prm = { ids: 'channel==' + chId, startDate: YT_PERIOD_START, endDate: today, metrics: m, dimensions: 'video', filters: 'video==' + want.slice(i, i + YT_BATCH).join(','), maxResults: 200 };
        if (!bearer) return YouTubeAnalytics.Reports.query(prm);
        const res = UrlFetchApp.fetch('https://youtubeanalytics.googleapis.com/v2/reports?' + Object.keys(prm).map(k => k + '=' + encodeURIComponent(prm[k])).join('&'),
          { headers: { Authorization: 'Bearer ' + bearer }, muteHttpExceptions: true });
        const j = JSON.parse(res.getContentText() || '{}');
        if (j.error) throw new Error('HTTP ' + res.getResponseCode() + ' ' + String(j.error.message || '').slice(0, 120));
        return j;
      };
      let r;
      try { r = q(metrics); }
      catch (e) {
        if (metrics.indexOf('engagedViews') < 0) throw e;
        metrics = 'views,likes,comments,averageViewDuration'; note = '참여 조회 지표 없음';
        r = q(metrics);
      }
      const head = (r.columnHeaders || []).map(h => h.name);
      const at = n => head.indexOf(n);
      (r.rows || []).forEach(row => {
        stats[row[at('video')]] = {
          views: row[at('views')], likes: row[at('likes')], comments: row[at('comments')],
          engaged: at('engagedViews') >= 0 ? row[at('engagedViews')] : '',
          avgSec: at('averageViewDuration') >= 0 ? row[at('averageViewDuration')] : '',
        };
      });
    }
  } catch (e) {
    note = '분석 API 실패(채널 권한 확인): ' + String(e.message).slice(0, 80);
  }
  return { videos: videos, stats: stats, chId: chId, note: note };
}

// 「유튜브_전체기간」 탭(Supermetrics, 원본 시트와 같은 월요일 갱신) → {영상ID: [조회, 좋아요, 댓글]}
function ytLifetime_() {
  const out = {};
  const sh = (SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID)).getSheetByName('유튜브_전체기간');
  if (!sh || sh.getLastRow() < 2) return out;
  const v = sh.getDataRange().getValues(), h = v[0].map(x => String(x).trim());
  const iu = h.indexOf('Video URL'), iv = h.indexOf('Video views'), il = h.indexOf('Likes'), ic = h.indexOf('Comments');
  if (iu < 0 || iv < 0) return out;
  v.slice(1).forEach(r => {
    const m = /(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/.exec(String(r[iu]));
    if (m) out[m[1]] = [Number(r[iv]) || 0, il >= 0 ? Number(r[il]) || 0 : null, ic >= 0 ? Number(r[ic]) || 0 : null];
  });
  return out;
}

// ISO 8601 길이(PT1H2M3S) → 초
function isoDur_(s) {
  const m = String(s || '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return '';
  return Number(m[1] || 0) * 86400 + Number(m[2] || 0) * 3600 + Number(m[3] || 0) * 60 + Number(m[4] || 0);
}

// 편집기에서 실행: 권한 승인 + 원본 시트 값과 API 값 비교 (시트에 쓰지 않음, 결과는 실행 로그에 출력)
function testYouTubeApi() {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const props = PropertiesService.getScriptProperties();
  const was = props.getProperty('YT_API');
  props.deleteProperty('YT_API'); // 원본 시트 값만 읽기
  let sheet;
  try { sheet = readSource_(SOURCES.filter(s => s.channel === '유튜브')[0], today)['유튜브'] || {}; }
  finally { if (was) props.setProperty('YT_API', was); }
  const ids = Object.keys(sheet).filter(k => k.indexOf('yt:') === 0).map(k => k.slice(3));
  const api = fetchYouTube_(ids, today);
  const ratios = [], base = ytLifetime_(), lr = [];
  let miss = 0, nob = 0;
  ids.forEach(id => {
    const a = api.stats[id], s = sheet['yt:' + id], v = api.videos[id], b = base[id];
    if (v && b && b[0] > 100) lr.push(v.views / b[0]); else nob++;
    if (!a) { miss++; return; }
    if (s.views > 100) ratios.push(a.views / s.views);
  });
  lr.sort((a, b) => a - b);
  const ql = p => lr.length ? lr[Math.floor((lr.length - 1) * p)].toFixed(3) : '-';
  Logger.log('공개 조회÷「유튜브_전체기간」(월요일) 비율(%s개, 기준 없음 %s개): 하위10%% %s · 중앙 %s · 상위10%% %s — 1.000~1.05면 차이 방식으로 이어 붙일 수 있음', lr.length, nob, ql(0.1), ql(0.5), ql(0.9));
  ratios.sort((a, b) => a - b);
  const q = p => ratios.length ? ratios[Math.floor((ratios.length - 1) * p)].toFixed(3) : '-';
  const fresh = Object.keys(api.videos).filter(id => !sheet['yt:' + id] && api.videos[id].date >= shiftDate_(today, -YT_NEW_DAYS));
  Logger.log('채널 영상 %s개 · 원본 시트 %s개 · 분석 값 있음 %s개 · 분석 값 없음 %s개', Object.keys(api.videos).length, ids.length, Object.keys(api.stats).length, miss);
  Logger.log('조회 API÷시트 비율(조회 100 초과 %s개): 하위10%% %s · 중앙 %s · 상위10%% %s — 1.000 근처(조금 큼)면 같은 기준', ratios.length, q(0.1), q(0.5), q(0.9));
  Logger.log('시트에 없는 최근 %s일 새 영상 %s개: %s', YT_NEW_DAYS, fresh.length, fresh.map(id => api.videos[id].date + ' ' + api.videos[id].title.slice(0, 20)).join(' / '));
  if (api.note) Logger.log('참고: %s', api.note);
}

// ───────── 인스타 API: 매일 기록 때 우리 계정(jjuniv·hong._.video) 게시물 값을 메타 그래프 API로 직접 받음 ─────────
// 원본 시트(「인스타그램」·공개 원본, Supermetrics 월요일 갱신)를 읽은 뒤 같은 게시물의 값을 API 값으로 덮어쓰고, 시트에 아직 없는 새 게시물을 더한다.
//  · 토큰: 메타 광고와 같은 스크립트 속성 META_TOKEN(시스템 사용자, instagram_basic·instagram_manage_insights·pages_show_list·pages_read_engagement 포함)
//  · 인스타 계정 ID는 토큰에 연결된 페이지에서 username으로 찾음(IG_CH의 prop 속성에 ID를 넣으면 그 값 우선)
//    hong._.video는 페이스북 페이지에 연결하고, 그 페이지·인스타 계정을 비즈니스 설정에서 시스템 사용자 sns-board에 할당해야 보임
//  · 게시물 연결: 원본 시트 키(날짜|캡션 앞 40자)를 바꾸지 않고, 캡션 앞 40자 + 날짜 ±1일로 같은 게시물을 찾음. URL 열에는 게시물 주소를 넣음
//  · 켜기: 스크립트 속성 IG_API = on(jjuniv) · HONG_API = on(hong). 끄거나 API가 실패하면 지금처럼 원본 시트 값만 쓴다
//  · 처음 한 번: 편집기에서 testInstagramApi / testHongApi 실행(시트에 쓰지 않음, 원본 시트와 숫자·날짜 기준 비교)
const IG_CH = {
  '인스타그램':   { user: 'jjuniv',       prop: 'IG_USER',      on: 'IG_API',   from: '2024-12-27', log: '인스타 API' },
  'hong._.video': { user: 'hong._.video', prop: 'IG_USER_HONG', on: 'HONG_API', from: '2021-01-01', log: 'hong API', allNew: true },
};
const IG_NEW_DAYS = 60;                        // 원본 시트에 없는 게시물은 최근 N일 것만 더함
// allNew(hong, 2026-10-18): 공개 원본에 hong 게시물이 일부만 있어 from 이후 전부 더함. 단 N일보다 오래된 것은 원본 시트에 연결 안 된 게시물이 ±1일 안에 있으면 같은 게시물일 수 있어 뺌
const IG_DATE_TZ = TZ;                         // 원본 시트 「날짜」의 기준 시간대 — testInstagramApi 결과로 확인
const IG_API_ = {}, IG_API_LOG_ = {};          // 채널별 API 결과·실행 로그
const IG_EACH_MAX = 200;                      // 인사이트를 게시물마다 받을 때 최대 개수

function igOverlay_(out, today, chName) {
  const cf = IG_CH[chName];
  if (PropertiesService.getScriptProperties().getProperty(cf.on) !== 'on') return;
  const ch = out[chName] = out[chName] || {};
  try {
    const api = IG_API_[chName] || (IG_API_[chName] = fetchInstagram_(chName));
    const m = smOff_() ? igMatchKeyed_(ch, api.media.filter(x => x.product !== 'STORY'), chName, today) : igMatch_(ch, api.media);
    let upd = 0, add = 0, held = 0;
    const recent = shiftDate_(today, -IG_NEW_DAYS), newFrom = cf.allNew ? cf.from : recent;
    const linked = {}, loose = {};
    Object.keys(m.byId).forEach(id => { linked[m.byId[id]] = 1; });
    Object.keys(ch).forEach(k => { if (!linked[k]) loose[ch[k].date] = 1; });
    const nearLoose = d => [-1, 0, 1].some(i => loose[shiftDate_(d, i)]);
    api.media.forEach(x => {
      const k = m.byId[x.id], it = k ? ch[k] : null;
      if (it) {
        delete it.baseOnly;
        ['views', 'likes', 'comments', 'shares', 'saves', 'reach'].forEach(f => { if (x[f] !== '') it[f] = x[f]; });
        if (x.url) it.url = x.url;
        if (x.caption) it.full = x.caption; // 게시 뒤 고친 캡션(크레딧 추가 등)도 판정에 쓰게: 원본 시트는 받아 둔 옛 캡션(2026-11-05 정림 강연이 계속 자체 제작). 키·제목은 안 바꿈
        it.mid = x.id; it.ts = x.ts; // 메타 미디어 ID·게시 시각(「게시물 일별」 대응표·「게시 후 조회」 경과 시간용, 스냅샷 탭에는 안 씀)
        upd++;
      } else if (x.date >= newFrom && x.product !== 'STORY') {
        const key = capKey_(x.date, x.caption);
        if (!key || ch[key]) return;
        if (x.date < recent && nearLoose(x.date)) { held++; return; }
        ch[key] = { date: x.date, mid: x.id, ts: x.ts, title: cut_(x.caption.replace(/\s+/g, ' ').trim(), 80), url: x.url, full: x.caption, desc: '',
          views: x.views, likes: x.likes, comments: x.comments, shares: x.shares, saves: x.saves, reach: x.reach, engaged: '', avgSec: '',
          lengthSec: '', type: typeLabel_(x.product, x.mediaType) };
        add++;
      }
    });
    IG_API_LOG_[chName] = { n: upd + add, msg: '정상 (갱신 ' + upd + ' · 새 게시물 ' + add + (held ? ' · 겹칠 수 있어 뺌 ' + held : '') + (m.amb ? ' · 캡션 겹침 ' + m.amb : '') + (api.note ? ' · ' + api.note : '') + ')' };
  } catch (e) {
    IG_API_LOG_[chName] = { n: 0, msg: '오류(' + srcKeep_() + '): ' + e.message };
  }
}

// 원본 시트 게시물 ↔ API 게시물: 캡션 앞 30자(글자·숫자만 — 이모지·공백·특수 공백 차이 무시)가 같고 날짜 차이 1일 이내. 후보가 여럿이면 날짜가 같은 쪽, 그래도 여럿이면 연결하지 않음
// 남은 것: 같은 날짜에 시트·API 양쪽 모두 연결 안 된 게시물이 하나씩뿐이면 짝으로 봄(dateOnly)
function igMatch_(ch, media) {
  const norm = t => String(t || '').replace(/[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, '').slice(0, 30);
  const idx = {};
  Object.keys(ch).forEach(k => { const c = norm(ch[k].full || ch[k].title); (idx[c] = idx[c] || []).push(k); });
  const byId = {}, used = {};
  let amb = 0, sameDay = 0, offDay = 0, dateOnly = 0;
  media.forEach(x => {
    let c = (idx[norm(x.caption)] || []).filter(k => !used[k] && Math.abs(dayDiff_(ch[k].date, x.date)) <= 1);
    if (c.length > 1) c = c.filter(k => ch[k].date === x.date);
    if (c.length !== 1) { if (c.length > 1) amb++; return; }
    byId[x.id] = c[0]; used[c[0]] = 1;
    if (ch[c[0]].date === x.date) sameDay++; else offDay++;
  });
  const sDay = {}, aDay = {};
  Object.keys(ch).forEach(k => { if (!used[k]) (sDay[ch[k].date] = sDay[ch[k].date] || []).push(k); });
  media.forEach(x => { if (!byId[x.id] && x.product !== 'STORY') (aDay[x.date] = aDay[x.date] || []).push(x); });
  Object.keys(aDay).forEach(d => {
    if (aDay[d].length === 1 && sDay[d] && sDay[d].length === 1) { byId[aDay[d][0].id] = sDay[d][0]; used[sDay[d][0]] = 1; dateOnly++; }
  });
  return { byId: byId, amb: amb, sameDay: sameDay, offDay: offDay, dateOnly: dateOnly };
}
function dayDiff_(a, b) {
  if (!a || !b) return 99;
  return Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 86400000);
}

// 반환: { media: [{id, date, caption, url, product, mediaType, views, likes, comments, shares, saves, reach}], user, note }
function fetchInstagram_(chName) {
  const cf = IG_CH[chName];
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty('META_TOKEN');
  if (!token) throw new Error('스크립트 속성 META_TOKEN 없음');
  const conf = { token: token };
  let user = String(p.getProperty(cf.prop) || '').trim();
  if (!user) {
    const pages = metaGet_(conf, 'me/accounts', { fields: 'name,instagram_business_account{id,username}', limit: 100 });
    const igs = pages.map(x => x.instagram_business_account).filter(Boolean);
    const pick = igs.filter(x => x.username === cf.user)[0];
    if (pick) user = pick.id;
    else if (igs.length) {
      // 페이지 없이 포트폴리오에만 있는 계정(hong): 페이지에 연결된 다른 계정의 business_discovery로 ID를 찾음 — 게시물 조회는 시스템 사용자 자산 할당이 있어야 됨
      const res = UrlFetchApp.fetch(META_API + igs[0].id + '?fields=' + encodeURIComponent('business_discovery.username(' + cf.user + '){id}') + '&access_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
      const j = JSON.parse(res.getContentText() || '{}');
      user = j.business_discovery && j.business_discovery.id || '';
    }
    if (!user) throw new Error('토큰에 연결된 페이지에서 ' + cf.user + '을 찾지 못함(보이는 계정: ' + (igs.map(x => x.username).join(', ') || '없음') + ' — 페이지 연결·시스템 사용자 자산 할당 확인)');
  }
  const base = 'id,caption,timestamp,permalink,media_type,media_product_type,like_count,comments_count';
  let note = '', list;
  try {
    // 게시물 목록에 인사이트를 함께 받음(요청 수 최소)
    list = igMedia_(conf, user, base + ',insights.metric(views,reach,saved,shares)', 50, cf.from);
  } catch (e) {
    // 일부 게시물 형식이 지표를 지원하지 않으면 목록만 받고 게시물마다 따로 받음
    note = '인사이트 개별 조회';
    list = igMedia_(conf, user, base, 100, cf.from);
    // 게시물이 많으면(hong) 실행 시간 한도에 걸리므로 최근 IG_EACH_MAX개만 따로 받고, 나머지는 원본 시트 값을 유지(조회 칸을 비워 둠)
    list.forEach((x, i) => {
      if (i >= IG_EACH_MAX) { x.insights = { data: [] }; return; }
      try { x.insights = { data: metaGet_(conf, x.id + '/insights', { metric: 'views,reach,saved,shares' }) }; } catch (e2) { x.insights = { data: [] }; }
    });
  }
  const media = list.map(x => {
    const ins = {};
    ((x.insights && x.insights.data) || []).forEach(d => { ins[d.name] = d.values && d.values[0] ? Number(d.values[0].value) || 0 : (d.total_value ? Number(d.total_value.value) || 0 : ''); });
    const has = n => Object.prototype.hasOwnProperty.call(ins, n) ? ins[n] : '';
    return {
      id: String(x.id), date: Utilities.formatDate(new Date(x.timestamp), IG_DATE_TZ, 'yyyy-MM-dd'), ts: String(x.timestamp || ''),
      caption: String(x.caption || ''), url: String(x.permalink || ''),
      product: String(x.media_product_type || ''), mediaType: String(x.media_type || ''),
      views: has('views'), likes: Number(x.like_count) || 0, comments: Number(x.comments_count) || 0,
      shares: has('shares'), saves: has('saved'), reach: has('reach'),
    };
  });
  return { media: media, user: user, note: note };
}

// 게시물 목록(최신순)을 from(IG_CH) 이전 게시물이 나올 때까지만 받음 — 오래된 게시물은 인사이트가 없어 요청이 실패할 수 있고, 원본 시트도 그 이후만 다룸
function igMedia_(conf, user, fields, limit, from) {
  let url = META_API + user + '/media?fields=' + encodeURIComponent(fields) + '&limit=' + limit + '&access_token=' + encodeURIComponent(conf.token);
  const out = [];
  for (let page = 0; url && page < 50; page++) {
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    let j;
    try { j = JSON.parse(res.getContentText()); } catch (e) { throw new Error('메타 응답을 읽지 못함(HTTP ' + res.getResponseCode() + ')'); }
    if (j.error) throw new Error((j.error.code === 190 ? '토큰 만료·무효 — ' : '') + 'code ' + j.error.code + ': ' + String(j.error.message || '').replace(/access_token=[^&\s]+/g, 'access_token=…'));
    const d = j.data || [];
    let old = false;
    d.forEach(x => { if (Utilities.formatDate(new Date(x.timestamp), TZ, 'yyyy-MM-dd') >= from) out.push(x); else old = true; });
    url = !old && j.paging && j.paging.next || '';
  }
  return out;
}

// ───────── 「hong 게시물」 탭: hong 게시물의 캡션 전문·주소·지표 (JJ 스튜디오 자동매칭·조회수 패치가 읽음) ─────────
// 스냅샷의 제목은 앞 80자뿐이라 캡션 끝 「🎬 by 아이디」가 잘림 → 전문을 따로 둔다. 미디어 ID 기준으로 갱신(지워진 게시물 줄은 남음)
//  · 열: 미디어 ID · 게시일 · 형식 · 캡션 · 게시물 주소 · 조회 · 좋아요 · 댓글 · 공유 · 저장 · 도달 · 기록 시각. 열을 바꾸면 JJ 스튜디오도 같이 고쳐야 함
//  · HONG_API = on일 때만. 매일 기록의 hong 단계
const HONG_POSTS = 'hong 게시물';
function hongPostsStep_(ss, logs) {
  const ch = 'hong._.video';
  if (PropertiesService.getScriptProperties().getProperty(IG_CH[ch].on) !== 'on') { logs.push([new Date(), HONG_POSTS, 0, '건너뜀: HONG_API 꺼짐']); return; }
  const api = IG_API_[ch] || (IG_API_[ch] = fetchInstagram_(ch));
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const rows = api.media.filter(x => x.product !== 'STORY')
    .map(x => [x.id, x.date, typeLabel_(x.product, x.mediaType), x.caption, x.url, x.views, x.likes, x.comments, x.shares, x.saves, x.reach, now]);
  const r = igxUpsert_(ss, HONG_POSTS, ['미디어 ID', '게시일', '형식', '캡션', '게시물 주소', '조회', '좋아요', '댓글', '공유', '저장', '도달', '기록 시각'], [0], rows);
  logs.push([new Date(), HONG_POSTS, rows.length, '정상 (갱신 ' + r.updated + ' · 새 게시물 ' + r.added + ')']);
  archiveCheck_(ss, ch, HONG_POSTS, api, logs);
}
// ───────── 보관한 게시물(2026-11-01 담당자 「보관 처리된 건 따로 모아서 원인 분석하고 전략·기획 때 하면 안 되는 것으로 제안」) ─────────
// 「jjuniv 게시물」·「hong 게시물」 탭(지우지 않고 쌓임)에 있는데 이번 API 목록에 없는 게시물 = 보관(또는 삭제). 「보관 게시물」 탭에 마지막 값과 함께 모음(지우지 않음)
//  · API가 덜 받은 날 오판하지 않게: 이번 목록이 탭 줄 수의 90%보다 적으면 건너뜀
//  · 다시 보이면(보관 해제) 상태만 「다시 보임」. P열 「이유」는 사람이 적음(분석 문서 01_전략·기획/01_전략/보관 게시물 분석.md와 함께)
const ARCH_SHEET = '보관 게시물';
const ARCH_HEAD = ['채널', '미디어 ID', '게시일', '형식', '캡션', '게시물 주소', '조회', '좋아요', '댓글', '공유', '저장', '도달', '마지막으로 보인 때', '처음 안 보인 날', '상태', '이유'];
function archiveCheck_(ss, ch, tab, api, logs) {
  try {
    const sh = ss.getSheetByName(tab);
    if (!sh || sh.getLastRow() < 2) return;
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().filter(r => String(r[0]) && !/스토리|STORY/.test(String(r[2])));
    const ids = {};
    api.media.forEach(x => { ids[String(x.id)] = 1; });
    const as = ss.getSheetByName(ARCH_SHEET), old = {};
    if (as && as.getLastRow() > 1) as.getRange(2, 1, as.getLastRow() - 1, ARCH_HEAD.length).getValues().forEach(r => { if (String(r[0]) === ch) old[String(r[1])] = r; });
    // 이미 「보관 중」으로 모아 둔 줄은 빼고 견줌(2026-11-26): 보관이 탭의 10%를 넘으면(hong 159줄 중 24줄) 이 안전장치에 걸려 점검이 계속 건너뛰어졌음
    const act = rows.filter(r => { const o = old[String(r[0])]; return !(o && o[14] === '보관 중'); }).length;
    if (api.media.length < act * 0.9) { logs.push([new Date(), ARCH_SHEET + '·' + ch, 0, '건너뜀: 이번 목록 ' + api.media.length + '개가 탭 ' + act + '줄(보관 중 빼고)보다 너무 적음']); return; }
    const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), out = [];
    let added = 0, now = 0;
    rows.forEach(r => {
      const id = String(r[0]), o = old[id], d = r[1] instanceof Date ? fmtDate_(r[1]) : String(r[1]);
      if (ids[id]) { if (o && o[14] !== '다시 보임') out.push(o.slice(0, 14).concat(['다시 보임', o[15]])); return; }
      now++;
      if (o && o[14] === '보관 중') return; // 이미 모아 둠(값은 보관 전 마지막 값 그대로)
      if (!o) added++;
      out.push([ch, id, d, r[2], cut_(String(r[3] || '').replace(/\s+/g, ' ').trim(), 80), r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], o ? o[13] : today, '보관 중', o ? o[15] : '']);
    });
    if (out.length) igxUpsert_(ss, ARCH_SHEET, ARCH_HEAD, [0, 1], out);
    logs.push([new Date(), ARCH_SHEET + '·' + ch, added, '정상 — 새로 안 보임 ' + added + ' · 지금 보관 ' + now]);
  } catch (e) { logs.push([new Date(), ARCH_SHEET + '·' + ch, 0, '오류: ' + e.message]); }
}
// 보드: 보관 중인 게시물에 it.arc = 처음 안 보인 날, it.arw = 이유(사람이 적은 것)
function arcMark_(ss, list) {
  const sh = ss.getSheetByName(ARCH_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const map = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, ARCH_HEAD.length).getValues().forEach(r => { if (r[14] === '보관 중' && String(r[5])) map[igShort_(r[5])] = [r[13] instanceof Date ? fmtDate_(r[13]) : String(r[13]), String(r[15] || '').trim()]; });
  list.forEach(it => { if (it.c !== '유튜브' && it.u) { const a = map[igShort_(it.u)]; if (a) { it.arc = a[0]; if (a[1]) it.arw = a[1]; } } });
}
// ───────── 「jjuniv 게시물」·「유튜브 게시물」 탭: 공식 계정 게시물 캡션·설명란 전문 (JJ 스튜디오 자동매칭이 읽음, 2026-10-20) ─────────
// JJ 스튜디오는 크레딧 줄(「🎬 시리즈 | 회차」)로 기획서에 「업로드 완료」를 붙인다. 예전엔 Supermetrics 원본(월요일만 갱신)을 읽어 화~일 업로드가 다음 주까지 안 붙었다.
//  · 인스타 열: 「hong 게시물」과 같음. 유튜브 열: 영상 ID · 게시일 · 형식 · 제목 · 설명 · 영상 주소 · 조회 · 좋아요 · 댓글 · 기록 시각. 열 이름을 바꾸면 JJ 서버(AM_CFG.IG_TAB·YT_TAB)도 같이
//  · 유튜브는 일부 공개·비공개(예약 포함)로 확인된 영상을 뺀다(업로드 완료가 먼저 붙지 않게). 조회는 공개 수치(전체 기간)
//  · 요청서: 05_데이터 분석/03_대시보드 작업/2026-10-20_공식 계정 게시물 탭 요청(JJ 스튜디오).md
const OFF_IG_POSTS = 'jjuniv 게시물', OFF_YT_POSTS = '유튜브 게시물';
function officialPostsStep_(ss, logs) {
  const p = PropertiesService.getScriptProperties();
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  if (p.getProperty(IG_CH['인스타그램'].on) !== 'on') logs.push([new Date(), OFF_IG_POSTS, 0, '건너뜀: IG_API 꺼짐']);
  else {
    try {
      const api = IG_API_['인스타그램'] || (IG_API_['인스타그램'] = fetchInstagram_('인스타그램'));
      const rows = api.media.filter(x => x.product !== 'STORY')
        .map(x => [x.id, x.date, typeLabel_(x.product, x.mediaType), x.caption, x.url, x.views, x.likes, x.comments, x.shares, x.saves, x.reach, now]);
      const r = igxUpsert_(ss, OFF_IG_POSTS, ['미디어 ID', '게시일', '형식', '캡션', '게시물 주소', '조회', '좋아요', '댓글', '공유', '저장', '도달', '기록 시각'], [0], rows);
      logs.push([new Date(), OFF_IG_POSTS, rows.length, '정상 (갱신 ' + r.updated + ' · 새 게시물 ' + r.added + ')']);
      archiveCheck_(ss, '인스타그램', OFF_IG_POSTS, api, logs);
    } catch (e) { logs.push([new Date(), OFF_IG_POSTS, 0, '오류: ' + e.message]); }
  }
  if (p.getProperty('YT_API') !== 'on') logs.push([new Date(), OFF_YT_POSTS, 0, '건너뜀: YT_API 꺼짐']);
  else {
    try {
      const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
      const api = YT_API_ || (YT_API_ = fetchYouTube_(Object.keys(ytLifetime_()), today));
      let priv = {};
      try { priv = ytPrivMap_(); } catch (e) {}
      let hidden = 0;
      const rows = [];
      Object.keys(api.videos).forEach(id => {
        const v = api.videos[id];
        if (priv[id] && priv[id] !== 'public') { hidden++; return; }
        rows.push([id, v.date, lengthBucket_(v.lengthSec), v.title, v.desc, 'https://www.youtube.com/watch?v=' + id, v.views, v.likes, v.comments, now]);
      });
      const r = igxUpsert_(ss, OFF_YT_POSTS, ['영상 ID', '게시일', '형식', '제목', '설명', '영상 주소', '조회', '좋아요', '댓글', '기록 시각'], [0], rows);
      logs.push([new Date(), OFF_YT_POSTS, rows.length, '정상 (갱신 ' + r.updated + ' · 새 영상 ' + r.added + (hidden ? ' · 비공개·일부 공개 뺌 ' + hidden : '') + ')']);
    } catch (e) { logs.push([new Date(), OFF_YT_POSTS, 0, '오류: ' + e.message]); }
  }
}
// 편집기에서 실행: 기록을 기다리지 않고 두 탭을 지금 채움(결과는 「실행 로그」 탭)
function officialPostsNow() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const logs = [];
  officialPostsStep_(ss, logs);
  logRows_(ss, logs);
  Logger.log(JSON.stringify(logs));
}

// 편집기에서 실행: 매일 기록을 기다리지 않고 「hong 게시물」 탭만 지금 채움(결과는 「실행 로그」 탭)
function hongPostsNow() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const logs = [];
  try { hongPostsStep_(ss, logs); } catch (e) { logs.push([new Date(), HONG_POSTS, 0, '오류: ' + e.message]); }
  logRows_(ss, logs);
  Logger.log(JSON.stringify(logs));
}

// 편집기에서 실행: 원본 시트 값과 API 값 비교 (시트에 쓰지 않음, 결과는 실행 로그에 출력)
function testInstagramApi() { testIgApi_('인스타그램'); }
function testHongApi() { testIgApi_('hong._.video'); }
function testIgApi_(chName) {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const props = PropertiesService.getScriptProperties();
  const on = IG_CH[chName].on, was = props.getProperty(on);
  props.deleteProperty(on);
  let sheet;
  try { sheet = readSource_(SOURCES.filter(s => s.channel === chName)[0], today)[chName] || {}; }
  finally { if (was) props.setProperty(on, was); }
  const api = fetchInstagram_(chName);
  Logger.log('%s 계정 ID %s', IG_CH[chName].user, api.user);
  const m = igMatch_(sheet, api.media);
  const r = { views: [], reach: [], likes: [], saves: [] };
  api.media.forEach(x => {
    const k = m.byId[x.id]; if (!k) return;
    Object.keys(r).forEach(f => { const s = Number(sheet[k][f]); if (s > 20 && x[f] !== '') r[f].push(x[f] / s); });
  });
  const med = a => { a.sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)].toFixed(3) + '(' + a.length + '개)' : '-'; };
  const fresh = api.media.filter(x => !m.byId[x.id] && x.date >= shiftDate_(today, -IG_NEW_DAYS));
  Logger.log('API 게시물 %s개 · 원본 시트 %s개 · 연결 %s개(날짜 같음 %s · 하루 차이 %s · 날짜만 %s) · 캡션 겹침 %s', api.media.length, Object.keys(sheet).length, Object.keys(m.byId).length, m.sameDay, m.offDay, m.dateOnly, m.amb);
  // 연결 안 된 게시물 진단: 시트 날짜 범위, API 쪽 몇 개와 같은 날짜(±1일) 시트 캡션 앞부분(숨은 문자가 보이게 JSON으로)
  const sd = Object.keys(sheet).map(k => sheet[k].date).filter(Boolean).sort();
  const usedK = {}; Object.keys(m.byId).forEach(id => { usedK[m.byId[id]] = 1; });
  Logger.log('원본 시트 날짜 범위 %s ~ %s · 연결 안 된 시트 게시물 %s개', sd[0], sd[sd.length - 1], Object.keys(sheet).filter(k => !usedK[k]).length);
  api.media.filter(x => !m.byId[x.id]).slice(0, 6).forEach(x => {
    const near = Object.keys(sheet).filter(k => !usedK[k] && Math.abs(dayDiff_(sheet[k].date, x.date)) <= 1).map(k => sheet[k].date + ' ' + JSON.stringify(String(sheet[k].full || sheet[k].title).slice(0, 25)));
    Logger.log('미연결 API %s %s ↔ 시트 후보: %s', x.date, JSON.stringify(x.caption.slice(0, 25)), near.join(' | ') || '없음');
  });
  Logger.log('API÷시트 중앙값 — 조회 %s · 도달 %s · 좋아요 %s · 저장 %s (1.000~1.05면 같은 기준, 시트는 월요일 값)', med(r.views), med(r.reach), med(r.likes), med(r.saves));
  Logger.log('「하루 차이」가 많으면 원본 시트 날짜가 다른 시간대 기준 → IG_DATE_TZ를 바꿔야 새 게시물이 월요일에 중복되지 않음');
  Logger.log('시트에 없는 최근 %s일 게시물 %s개: %s', IG_NEW_DAYS, fresh.length, fresh.map(x => x.date + ' ' + x.caption.replace(/\s+/g, ' ').slice(0, 18)).join(' / '));
  if (api.note) Logger.log('참고: %s', api.note);
}

// ───────── 페이스북 페이지 API 시험 (2026-10-19): 받을 수 있는지만 확인, 시트에 쓰지 않음 ─────────
// 편집기에서 testFacebookApi 실행 → 실행 로그에 페이지 찾기·게시물 수·지표별 성공/실패를 출력
//  · 토큰: 메타 광고·인스타와 같은 META_TOKEN(시스템 사용자 sns-board). 페이지가 시스템 사용자에 할당돼 있어야 me/accounts에 보임
//  · 페이지: FB_PAGE(아이디) — 스크립트 속성 FB_PAGE_ID에 숫자 ID를 넣으면 그 값 우선
//  · 지표 이름은 메타가 자주 바꿔서(2025-11 노출 계열 폐지 등) 후보를 하나씩 따로 불러 보고 되는 것만 고른다
const FB_PAGE = 'discoveryjjss';
const FB_FROM = '2021-07-01';                  // 과거 엑셀은 2021-07 이후가 거의 비어 있음(2023 3건·2024 1~2월만) → 그때부터 API로 채움(2026-10-19 2025-01에서 앞당김)
const FB_POST_METRICS = ['post_media_view', 'post_total_media_view_unique', 'post_impressions_unique', 'post_clicks', 'post_reactions_by_type_total', 'post_video_views'];
const FB_PAGE_METRICS = ['page_follows', 'page_daily_follows_unique', 'page_daily_unfollows_unique', 'page_media_view', 'page_total_media_view_unique', 'page_impressions_unique', 'page_post_engagements', 'page_views_total', 'page_video_views'];

// 한 번만 GET(다음 쪽 안 따라감). 오류에는 메타 메시지만 남김
function fbGet1_(token, path, params) {
  const q = Object.keys(params || {}).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
  const res = UrlFetchApp.fetch(META_API + path + '?' + (q ? q + '&' : '') + 'access_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  let j;
  try { j = JSON.parse(res.getContentText()); } catch (e) { throw new Error('메타 응답을 읽지 못함(HTTP ' + res.getResponseCode() + ')'); }
  if (j.error) throw new Error((j.error.code === 190 ? '토큰 만료·무효 — ' : '') + 'code ' + j.error.code + ': ' + String(j.error.message || '').replace(/access_token=[^&\s]+/g, 'access_token=…'));
  return j;
}

function testFacebookApi() {
  // 결과는 편집기 실행 로그와 시트 「실행 로그」 탭에 함께 남김(로그 창에서 복사하기 번거로워서)
  const lines = [];
  // 토큰이 섞인 문자열(paging 주소 등)은 남기기 전에 가림 — 2026-10-19 응답 paging.previous에 페이지 토큰이 그대로 찍혔음
  const L = (f, ...a) => { let i = 0; const s = String(f).replace(/%s/g, () => String(a[i++])).replace(/access_token=[^&\s"]+/g, 'access_token=…'); lines.push(s); Logger.log(s); };
  try { testFacebookApi_(L); }
  catch (e) { L('오류: %s', e.message); }
  finally { logRows_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID), lines.map(s => [new Date(), '페이스북 시험', 0, s.slice(0, 500)])); }
}
function testFacebookApi_(L) {
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty('META_TOKEN');
  if (!token) throw new Error('스크립트 속성 META_TOKEN 없음');
  // 1) 페이지 찾기: 시스템 사용자에 할당된 페이지 목록(페이지 토큰 포함 — 로그에 쓰지 않음)
  let pages = [];
  try { pages = metaGet_({ token: token }, 'me/accounts', { fields: 'id,name,username,link,tasks,access_token,instagram_business_account{username}', limit: 100 }); }
  catch (e) { L('me/accounts 실패: %s', e.message); }
  L('토큰에 보이는 페이지 %s개: %s', pages.length, pages.map(x => x.name + '(' + (x.username || '-') + ' · ' + x.id + ' · 인스타 ' + (x.instagram_business_account ? x.instagram_business_account.username : '없음') + ' · 권한 ' + (x.tasks || []).join('/') + ')').join(' | ') || '없음');
  const want = String(p.getProperty('FB_PAGE_ID') || '').trim();
  const page = pages.filter(x => want ? x.id === want : (x.username === FB_PAGE || String(x.link || '').indexOf('/' + FB_PAGE) >= 0))[0];
  if (!page) {
    // 할당 안 된 경우: 공개 페이지로 찾아지는지만 확인
    try { const j = fbGet1_(token, want || FB_PAGE, { fields: 'id,name,link,followers_count' }); L('할당 목록엔 없고 공개 조회는 됨: %s', JSON.stringify(j)); }
    catch (e) { L('공개 조회도 안 됨: %s', e.message); }
    L('→ 비즈니스 설정에서 %s 페이지를 시스템 사용자 sns-board에 할당(콘텐츠·인사이트)한 뒤 다시 실행', FB_PAGE);
    return;
  }
  const pt = page.access_token || token;
  L('페이지 찾음: %s (ID %s) · 페이지 토큰 %s', page.name, page.id, page.access_token ? '있음' : '없음(시스템 사용자 토큰으로 시도)');
  try { L('페이지 정보: %s', JSON.stringify(fbGet1_(pt, page.id, { fields: 'name,link,followers_count,fan_count' }))); }
  catch (e) { L('페이지 정보 실패: %s', e.message); }

  // 2) 게시물: FB_FROM 이후 몇 개까지 받아지는지, 반응·댓글·공유 수가 오는지
  const posts = [];
  let url = META_API + page.id + '/posts?fields=' + encodeURIComponent('id,message,created_time,permalink_url,status_type,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)') + '&limit=25&access_token=' + encodeURIComponent(pt); // 100이면 code 1 「Please reduce the amount of data」(2026-10-19)
  try {
    for (let n = 0; url && n < 30; n++) {
      const j = JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText());
      if (j.error) throw new Error('code ' + j.error.code + ': ' + j.error.message);
      let old = false;
      (j.data || []).forEach(x => { if (Utilities.formatDate(new Date(x.created_time), TZ, 'yyyy-MM-dd') >= FB_FROM) posts.push(x); else old = true; });
      url = !old && j.paging && j.paging.next || '';
    }
  } catch (e) { L('게시물 목록 실패: %s', String(e.message).replace(/access_token=[^&\s]+/g, 'access_token=…')); }
  const d = x => Utilities.formatDate(new Date(x.created_time), TZ, 'yyyy-MM-dd');
  L('%s 이후 게시물 %s개%s', FB_FROM, posts.length, posts.length ? ' · ' + d(posts[posts.length - 1]) + ' ~ ' + d(posts[0]) : '');
  posts.slice(0, 5).forEach(x => L('  %s %s · 반응 %s · 댓글 %s · 공유 %s · %s', d(x), JSON.stringify(String(x.message || '').replace(/\s+/g, ' ').slice(0, 20)),
    x.reactions && x.reactions.summary ? x.reactions.summary.total_count : '-', x.comments && x.comments.summary ? x.comments.summary.total_count : '-', x.shares ? x.shares.count : 0, x.status_type || ''));

  // 3) 게시물 인사이트: 최근 게시물 하나로 지표별 시험
  if (posts[0]) FB_POST_METRICS.forEach(m => {
    try { const j = fbGet1_(pt, posts[0].id + '/insights', { metric: m }); const v = j.data && j.data[0] && j.data[0].values && j.data[0].values[0]; L('  게시물 지표 %s: 됨 %s', m, v ? JSON.stringify(v.value) : '(값 없음)'); }
    catch (e) { L('  게시물 지표 %s: 안 됨 — %s', m, e.message); }
  });

  // 4) 페이지 일별 인사이트: 최근 7일 합
  const until = Math.floor(Date.now() / 1000), since = until - 7 * 86400;
  FB_PAGE_METRICS.forEach(m => {
    try {
      const j = fbGet1_(pt, page.id + '/insights', { metric: m, period: 'day', since: since, until: until });
      const vals = (j.data && j.data[0] && j.data[0].values || []).map(v => Number(v.value) || 0);
      let note = '';
      // 7일 범위로 빈 목록이면(2026-10-19 전부 data: []) 기간 없이 기본값(최근 2일)으로 한 번 더
      if (!vals.length) { const k = fbGet1_(pt, page.id + '/insights', { metric: m, period: 'day' }); note = ' · 기간 없이: ' + JSON.stringify((k.data || []).map(x => (x.values || []).map(v => v.value))).slice(0, 150); }
      L('  페이지 지표 %s: 됨 · 최근 %s일 합 %s%s', m, vals.length, vals.reduce((a, b) => a + b, 0), note); // paging은 토큰이 들어 있어 남기지 않음
    } catch (e) { L('  페이지 지표 %s: 안 됨 — %s', m, e.message); }
  });
}

// ───────── 페이스북 페이지 매일 수집(fb, 2026-10-19): 쌓기만 하고 보드에는 아직 연결하지 않음 ─────────
//  · 「페이스북 일별」  : 날짜별 팔로워·새 팔로우·팔로우 취소·조회·본 사람·반응·페이지 방문·영상 조회. 처음엔 최근 FB_DAY_FIRST일, 이후 최근 7일 다시 씀(늦게 잡히는 값 보정)
//  · 「페이스북 게시물」: FB_FROM 이후 게시물별 반응·댓글·공유 + 조회·본 사람·클릭·반응 종류·영상 조회. 지표는 처음엔 전부, 이후 최근 FB_POST_DAYS일 게시물만 다시 받음(그 전 값은 유지)
//  · 켜기: 스크립트 속성 FB_API = on. 토큰은 META_TOKEN(pages_read_user_content·read_insights 포함, 2026-10-19 재발급)
//  · 메타의 「day」는 태평양 시간 기준 하루라 우리 날짜와 몇 시간 어긋난다(인스타 계정 일별과 같음)
const FB_DAY_SHEET = '페이스북 일별', FB_POST_SHEET = '페이스북 게시물';
const FB_DAY_HEAD = ['날짜', '팔로워', '새 팔로우', '팔로우 취소', '조회', '본 사람', '반응', '페이지 방문', '영상 조회', '기록 시각'];
const FB_DAY_M = ['page_follows', 'page_daily_follows_unique', 'page_daily_unfollows_unique', 'page_media_view', 'page_total_media_view_unique', 'page_post_engagements', 'page_views_total', 'page_video_views'];
const FB_POST_HEAD = ['게시물 ID', '게시 시각', '유형', '게시물 주소', '글', '반응', '댓글', '공유', '조회', '본 사람', '클릭', '반응 종류', '영상 조회', '기록 시각'];
const FB_POST_M = ['post_media_view', 'post_total_media_view_unique', 'post_clicks', 'post_reactions_by_type_total', 'post_video_views'];
const FB_DAY_FIRST = 90;     // 처음 채울 때 거슬러 갈 날 수(메타 한 번 요청 한도 90일)
const FB_POST_DAYS = 60;     // 매일 지표를 다시 받는 최근 게시물 기간

// 시스템 사용자에 할당된 페이지와 페이지 토큰
function fbPage_(token) {
  const want = String(PropertiesService.getScriptProperties().getProperty('FB_PAGE_ID') || '').trim();
  const pages = metaGet_({ token: token }, 'me/accounts', { fields: 'id,username,link,access_token', limit: 100 });
  const page = pages.filter(x => want ? x.id === want : (x.username === FB_PAGE || String(x.link || '').indexOf('/' + FB_PAGE) >= 0))[0];
  if (!page) throw new Error(FB_PAGE + ' 페이지가 토큰에 보이지 않음(시스템 사용자 자산 할당 확인)');
  return { id: page.id, pt: page.access_token || token };
}
// 인사이트 여러 지표를 한 번에, 실패하면 지표마다 따로(안 되는 지표는 miss에)
function fbInsights_(pt, id, metrics, extra, miss) {
  const get = m => fbGet1_(pt, id + '/insights', Object.assign({ metric: m }, extra || {})).data || [];
  try { return get(metrics.join(',')); }
  catch (e) {
    const out = [];
    metrics.forEach(m => { try { Array.prototype.push.apply(out, get(m)); } catch (e2) { if (miss.indexOf(m) < 0) miss.push(m); } });
    return out;
  }
}
// 기존 줄의 값을 바탕으로 빈칸만 남기고 덮어씀(지표를 다시 받지 않은 옛 게시물 값 유지)
function fbMerge_(ss, name, head, rows) {
  const sh = ss.getSheetByName(name);
  const old = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, head.length).getValues().forEach(r => { old[String(r[0] instanceof Date ? fmtDate_(r[0]) : r[0])] = r; });
  return rows.map(r => { const b = old[String(r[0])]; return b ? r.map((v, i) => (v === '' || v == null) ? (b[i] instanceof Date ? fmtDate_(b[i]) : b[i]) : v) : r; });
}

function fbDaily_(ss, c, today, miss) {
  const sh = ss.getSheetByName(FB_DAY_SHEET);
  const first = !sh || sh.getLastRow() < 2;
  const unix = d => Math.floor(new Date(d + 'T00:00:00+09:00').getTime() / 1000);
  const data = fbInsights_(c.pt, c.id, FB_DAY_M, { period: 'day', since: unix(shiftDate_(today, first ? -FB_DAY_FIRST : -7)), until: unix(today) }, miss);
  const by = {};
  data.forEach(d => (d.values || []).forEach(v => {
    const day = shiftDate_(Utilities.formatDate(new Date(v.end_time), TZ, 'yyyy-MM-dd'), -1); // end_time = 그 날이 끝난 시각
    (by[day] = by[day] || {})[d.name] = Number(v.value) || 0;
  }));
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const rows = Object.keys(by).sort().map(day => [day].concat(FB_DAY_M.map(m => by[day][m] === undefined ? '' : by[day][m])).concat([now]));
  if (rows.length) igxUpsert_(ss, FB_DAY_SHEET, FB_DAY_HEAD, [0], fbMerge_(ss, FB_DAY_SHEET, FB_DAY_HEAD, rows));
  return rows.length;
}

// 일별 과거 채우기: 탭의 가장 이른 날짜 앞으로 90일씩 거슬러 받음. 값이 하나도 없는 구간이 나오면(메타 보관 기간 끝) 스크립트 속성 FB_DAY_BACK = done
function fbDailyBack_(ss, c, miss, deadline) {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('FB_DAY_BACK') === 'done') return { n: 0, done: true };
  const unix = d => Math.floor(new Date(d + 'T00:00:00+09:00').getTime() / 1000);
  const sh = ss.getSheetByName(FB_DAY_SHEET);
  if (!sh || sh.getLastRow() < 2) return { n: 0, done: false };
  let to = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().map(r => r[0]).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()[0];
  let n = 0, done = false;
  while (to > FB_FROM && !(deadline && Date.now() > deadline)) {
    const from = shiftDate_(to, -FB_DAY_FIRST) < FB_FROM ? FB_FROM : shiftDate_(to, -FB_DAY_FIRST);
    const by = {};
    fbInsights_(c.pt, c.id, FB_DAY_M, { period: 'day', since: unix(from), until: unix(to) }, miss).forEach(d => (d.values || []).forEach(v => {
      const day = shiftDate_(Utilities.formatDate(new Date(v.end_time), TZ, 'yyyy-MM-dd'), -1);
      if (day < to) (by[day] = by[day] || {})[d.name] = Number(v.value) || 0;
    }));
    const days = Object.keys(by).sort().filter(day => FB_DAY_M.some(m => by[day][m]));  // 0만 있는 날은 보관 기간 밖으로 봄
    if (!days.length) { done = true; break; }
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    igxUpsert_(ss, FB_DAY_SHEET, FB_DAY_HEAD, [0], days.map(day => [day].concat(FB_DAY_M.map(m => by[day][m] === undefined ? '' : by[day][m])).concat([now])));
    n += days.length;
    to = days[0];
  }
  if (done || to <= FB_FROM) { p.setProperty('FB_DAY_BACK', 'done'); done = true; }
  return { n: n, done: done, to: to };
}

// 지표는 최근 FB_POST_DAYS일 게시물 + 아직 탭에 없는 게시물만 받음. deadline이 지나면 지표가 필요한 게시물은 탭에 쓰지 않고 남겨 둠 → 다음 실행이 이어서 받음
// quick: 과거 채우기가 끝났고 월요일이 아니면 최근 FB_POST_DAYS일 밖의, 이미 탭에 있는 게시물이 나온 쪽에서 멈춤
// (2026-10-29 중복 점검 C3: 기록마다 2021-07 이후 720개를 다 넘겼는데 새 게시물은 0. 옛 게시물 반응 수는 월요일 전체 훑기에서 갱신)
function fbPosts_(ss, c, today, miss, deadline, quick) {
  const sh = ss.getSheetByName(FB_POST_SHEET);
  const have = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(r => { have[r[0]] = 1; });
  const recent = shiftDate_(today, -FB_POST_DAYS);
  const list = [];
  let url = META_API + c.id + '/posts?fields=' + encodeURIComponent('id,message,created_time,permalink_url,status_type,shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)') + '&limit=25&access_token=' + encodeURIComponent(c.pt);
  let end = '더 없음';
  for (let n = 0; url; n++) {
    if (n >= 60) { end = '쪽 한도'; break; }
    let j;
    try { j = JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText()); } catch (e) { throw new Error('메타 응답을 읽지 못함'); }
    if (j.error) throw new Error('code ' + j.error.code + ': ' + String(j.error.message || '').replace(/access_token=[^&\s"]+/g, 'access_token=…'));
    let old = false;
    let seenOld = false;
    (j.data || []).forEach(x => {
      const d = Utilities.formatDate(new Date(x.created_time), TZ, 'yyyy-MM-dd');
      if (d >= FB_FROM) list.push(x); else old = true;
      if (quick && d < recent && have[String(x.id)]) seenOld = true;
    });
    if (old) { end = FB_FROM + ' 이전 도달'; break; }
    if (seenOld) { end = '최근 ' + FB_POST_DAYS + '일까지(전체는 월요일)'; break; }
    url = j.paging && j.paging.next || '';
  }
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  let ins = 0, left = 0;
  const rows = [];
  list.forEach(x => {
    const at = Utilities.formatDate(new Date(x.created_time), TZ, 'yyyy-MM-dd HH:mm');
    const v = {};
    if (!have[String(x.id)] || at.slice(0, 10) >= recent) {
      if (deadline && Date.now() > deadline) { if (!have[String(x.id)]) { left++; return; } } // 시간이 모자라면 새 게시물은 다음 실행으로
      else {
        fbInsights_(c.pt, x.id, FB_POST_M, null, miss).forEach(d => { const a = d.values && d.values[0] ? d.values[0].value : ''; v[d.name] = typeof a === 'object' && a !== null ? JSON.stringify(a) : a; });
        ins++;
      }
    }
    const g = m => v[m] === undefined ? '' : v[m];
    rows.push([String(x.id), at, x.status_type || '', x.permalink_url || '', String(x.message || '').slice(0, 1000),
      x.reactions && x.reactions.summary ? x.reactions.summary.total_count : '', x.comments && x.comments.summary ? x.comments.summary.total_count : '', x.shares ? x.shares.count : 0,
      g('post_media_view'), g('post_total_media_view_unique'), g('post_clicks'), g('post_reactions_by_type_total'), g('post_video_views'), now]);
  });
  const r = rows.length ? igxUpsert_(ss, FB_POST_SHEET, FB_POST_HEAD, [0], fbMerge_(ss, FB_POST_SHEET, FB_POST_HEAD, rows)) : { added: 0 };
  return { n: rows.length, added: r.added, ins: ins, end: end, left: left, from: list.length ? list[list.length - 1].created_time.slice(0, 10) : '' };
}

// 매일 기록 단계(fb). 「끝」은 게시물 목록이 어디서 멈췄는지 — 「더 없음」이면 메타가 준 게시물이 전부(개수 상한 확인용)
// sec: 이 단계에 쓸 시간(초). 매일 기록 때는 다른 단계 몫을 남기려고 짧게, facebookNow는 길게 — 모자라면 다음 실행이 이어서 받음
function fbStep_(ss, today, logs, sec) {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('FB_API') !== 'on') { logs.push([new Date(), '페이스북', 0, '건너뜀: FB_API 꺼짐']); return; }
  const token = p.getProperty('META_TOKEN');
  if (!token) { logs.push([new Date(), '페이스북', 0, '건너뜀: META_TOKEN 없음']); return; }
  const deadline = Date.now() + (sec || 90) * 1000;
  const c = fbPage_(token), parts = [], miss = [];
  try { parts.push('일별 ' + fbDaily_(ss, c, today, miss) + '일'); } catch (e) { parts.push('일별 오류: ' + String(e.message).slice(0, 120)); }
  try { const r = fbPosts_(ss, c, today, miss, deadline, p.getProperty('FB_POST_BACK') === 'done' && !isMonday_(today)); if (!r.left && r.end !== '쪽 한도') p.setProperty('FB_POST_BACK', 'done'); else p.deleteProperty('FB_POST_BACK'); parts.push('게시물 ' + r.n + '개(' + r.from + '~ · 새 ' + r.added + ' · 지표 받음 ' + r.ins + (r.left ? ' · 다음에 이어서 ' + r.left : '') + ' · 끝: ' + r.end + ')'); } catch (e) { parts.push('게시물 오류: ' + String(e.message).slice(0, 120)); }
  try { const b = fbDailyBack_(ss, c, miss, deadline); if (b.n || !b.done) parts.push('일별 과거 ' + b.n + '일' + (b.done ? '(끝)' : '(다음에 이어서, ' + (b.to || '') + '까지 받음)')); } catch (e) { parts.push('일별 과거 오류: ' + String(e.message).slice(0, 120)); }
  logs.push([new Date(), '페이스북', 0, parts.join(' · ') + (miss.length ? ' · 받지 못한 지표: ' + miss.join(', ') : '')]);
}
// 편집기·메뉴에서 바로 한 번(처음 켤 때)
function facebookNow() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const logs = [];
  try { fbStep_(ss, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), logs, 280); } catch (e) { logs.push([new Date(), '페이스북', 0, '오류: ' + e.message]); }
  logRows_(ss, logs);
  logs.forEach(l => Logger.log(l[3]));
}

// 과거 채우기 자동 이어서(2026-10-19): 게시물 지표(FB_POST_BACK)·일별 과거(FB_DAY_BACK)가 다 끝날 때까지 1분 뒤 자기 자신을 다시 예약.
// 시작은 storySnapshot(2시간마다)의 ensureFbBackfill_이 맡아 사람이 누르지 않아도 됨. 같은 오류가 반복돼도 20번에서 멈춤(FB_BF_RUNS)
function fbBackfill() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'fbBackfill').forEach(t => ScriptApp.deleteTrigger(t));
  const p = PropertiesService.getScriptProperties();
  facebookNow();
  const done = p.getProperty('FB_POST_BACK') === 'done' && p.getProperty('FB_DAY_BACK') === 'done';
  const runs = Number(p.getProperty('FB_BF_RUNS') || 0) + 1;
  p.setProperty('FB_BF_RUNS', String(done ? 0 : runs));
  if (!done && runs < 20) ScriptApp.newTrigger('fbBackfill').timeBased().after(60 * 1000).create();
  else logRows_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID), [[new Date(), '페이스북', 0, done ? '과거 채우기 끝' : '과거 채우기 자동 반복 20번에서 멈춤 — 실행 로그의 오류를 확인하세요']]);
}
function ensureFbBackfill_() {
  const p = PropertiesService.getScriptProperties();
  if (p.getProperty('FB_API') !== 'on' || Number(p.getProperty('FB_BF_RUNS') || 0) >= 20) return;
  if (p.getProperty('FB_POST_BACK') === 'done' && p.getProperty('FB_DAY_BACK') === 'done') return;
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'fbBackfill')) return;
  ScriptApp.newTrigger('fbBackfill').timeBased().after(60 * 1000).create();
}

// ───────── 유튜브 분석 API: 「전주대학교」 브랜드 계정으로 한 번 승인받기 ─────────
// 채널이 브랜드 계정이라 Apps Script 기본 권한(개인 계정)으로는 분석 API가 Forbidden이다.
// 구글 클라우드에서 만든 OAuth 클라이언트로 브랜드 계정을 골라 승인받고, 갱신 토큰을 스크립트 속성에 둔다.
// 승인 뒤 돌아오는 곳은 http://localhost(열리지 않는 주소)다. 브랜드 계정을 고르면 브라우저가 브랜드 계정으로 바뀌어
// 스크립트 전용 콜백(…/usercallback)은 「인증이 필요합니다」로 막히기 때문 — 대신 주소창의 코드를 붙여 넣어 마무리한다.
//  · 스크립트 속성: YT_OAUTH_ID(클라이언트 ID) · YT_OAUTH_SECRET(클라이언트 보안 비밀) — 사람이 넣음
//                   YT_AUTH_CODE — 승인 뒤 열리지 않는 페이지의 주소창 주소 전체를 사람이 붙여 넣음(마무리 후 자동 삭제)
//                   YT_REFRESH(갱신 토큰) — 마무리 때 자동 저장. 코드·저장소·로그에 값을 쓰지 않음
//  · 클라우드 콘솔 OAuth 클라이언트의 「승인된 리디렉션 URI」에 http://localhost 가 있어야 한다
//  · 순서: 메뉴 「유튜브 분석 승인」 → 「실행 로그」 탭 링크 → 「전주대학교」 채널 허용 → 주소창 주소를 YT_AUTH_CODE에 → 메뉴 「유튜브 분석 승인 마무리」(10분 안)
const YT_SCOPES = 'https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube.readonly';
const YT_REDIRECT = 'http://localhost';

function ytAuthorize() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('YT_OAUTH_ID');
  if (!id || !p.getProperty('YT_OAUTH_SECRET')) throw new Error('스크립트 속성 YT_OAUTH_ID·YT_OAUTH_SECRET을 먼저 넣으세요');
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + [
    ['client_id', id], ['redirect_uri', YT_REDIRECT], ['response_type', 'code'], ['scope', YT_SCOPES],
    ['access_type', 'offline'], ['prompt', 'consent select_account'],
  ].map(x => x[0] + '=' + encodeURIComponent(x[1])).join('&');
  // 누를 수 있는 링크를 「실행 로그」 탭 맨 아래에 씀(로그 창의 긴 주소는 복사하다 끊기기 쉬움)
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  logRows_(ss, [[new Date(), '유튜브 분석 승인', 0, '아래 링크 → 「전주대학교」 채널 허용 → 열리지 않는 페이지의 주소창 주소 전체를 스크립트 속성 YT_AUTH_CODE에 → 메뉴 「유튜브 분석 승인 마무리」(10분 안)']]);
  const log = ss.getSheetByName(LOG), row = log.getLastRow() + 1;
  log.getRange(row, 1, 1, 4).setValues([[new Date(), '유튜브 분석 승인', 0, '']]);
  log.getRange(row, 4).setRichTextValue(SpreadsheetApp.newRichTextValue().setText('▶ 유튜브 분석 승인하기 (클릭)').setLinkUrl(url).build());
  try { log.activate(); log.getRange(row, 4).activate(); } catch (e) {}
  Logger.log(url);
}

// 승인 마무리: YT_AUTH_CODE(주소창 주소 전체 또는 코드만) → 갱신 토큰 저장
function ytAuthFinish() {
  const p = PropertiesService.getScriptProperties();
  const raw = String(p.getProperty('YT_AUTH_CODE') || '').trim();
  const m = raw.match(/[?&]code=([^&#\s]+)/);
  const code = m ? decodeURIComponent(m[1]) : raw;
  if (!code) throw new Error('스크립트 속성 YT_AUTH_CODE에 승인 후 주소창 주소를 먼저 넣으세요');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true, payload: {
    code: code, client_id: p.getProperty('YT_OAUTH_ID'), client_secret: p.getProperty('YT_OAUTH_SECRET'),
    redirect_uri: YT_REDIRECT, grant_type: 'authorization_code' } });
  p.deleteProperty('YT_AUTH_CODE'); // 한 번만 쓰는 코드라 성공·실패와 관계없이 지움
  const j = JSON.parse(res.getContentText() || '{}');
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  if (!j.refresh_token) {
    const msg = '실패: ' + (j.error_description || j.error || ('HTTP ' + res.getResponseCode())) + ' — 코드는 10분 안에 한 번만 쓸 수 있어요. 메뉴 「유튜브 분석 승인」부터 다시';
    logRows_(ss, [[new Date(), '유튜브 분석 승인 마무리', 0, msg]]);
    throw new Error(msg);
  }
  p.setProperty('YT_REFRESH', j.refresh_token);
  CacheService.getScriptCache().remove('ytBrandToken');
  let ch = '';
  try {
    const c = JSON.parse(UrlFetchApp.fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + j.access_token } }).getContentText());
    ch = c.items && c.items[0] ? c.items[0].snippet.title : '';
  } catch (e) {}
  logRows_(ss, [[new Date(), '유튜브 분석 승인 마무리', 1, '승인 완료 — 채널: ' + (ch || '확인 못 함') + ' · testYouTubeApi로 「분석 값 있음」 확인']]);
  Logger.log('승인 완료 — 채널: %s', ch || '확인 못 함');
}

// 갱신 토큰 → 접근 토큰(50분 캐시). 승인 전이면 ''
function ytBrandToken_() {
  const p = PropertiesService.getScriptProperties();
  const rt = p.getProperty('YT_REFRESH');
  if (!rt) return '';
  const cache = CacheService.getScriptCache();
  const hit = cache.get('ytBrandToken');
  if (hit) return hit;
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true, payload: {
    client_id: p.getProperty('YT_OAUTH_ID'), client_secret: p.getProperty('YT_OAUTH_SECRET'), refresh_token: rt, grant_type: 'refresh_token' } });
  const j = JSON.parse(res.getContentText() || '{}');
  if (!j.access_token) throw new Error('유튜브 브랜드 계정 토큰 갱신 실패(' + (j.error || res.getResponseCode()) + ') — ytAuthorize로 다시 승인');
  cache.put('ytBrandToken', j.access_token, 3000);
  return j.access_token;
}

// ───────── 인스타: 지나면 다시 받을 수 없는 데이터 쌓기 ─────────
// API가 과거를 돌려주지 않아 매일(스토리는 2시간마다) 받아 두어야 하는 것만 모은다. 채널은 IG_CH 중 켜진 것(IG_API·HONG_API = on).
//  · 「인스타 스토리」      : 스토리는 게시 24시간 뒤 사라지면 지표도 못 받음 → storySnapshot(2시간마다)이 살아 있는 스토리의 최신 값을 덮어씀
//  · 「인스타 계정 일별」   : 팔로워 수(그날 값만 줌)·하루 새 팔로워·도달·프로필 방문·링크 클릭(API는 최근 30일 정도만 줌)
//  · 「인스타 팔로워 분포」 : 팔로워 연령·성별·도시(지금 시점 값만 줌) → 월요일마다 한 번 기록
// 지표 이름은 메타가 자주 바꾼다. 받을 수 없는 지표는 빈칸으로 두고 「실행 로그」에 남김(나머지는 계속 받음).
const IGX_STORY_SHEET = '인스타 스토리', IGX_DAY_SHEET = '인스타 계정 일별', IGX_DEMO_SHEET = '인스타 팔로워 분포';
const IGX_STORY_HEAD = ['채널', '스토리 ID', '게시 시각', '유형', '링크', '조회', '도달', '답장', '공유', '상호작용', '팔로우', '프로필 방문', '탭 다음', '탭 이전', '나가기', '다음 스토리', '마지막 수집', '링크 클릭'];
const IGX_STORY_M2 = ['link_clicks']; // 2026-11-16 추가, 스토리는 24시간 지나면 못 받으므로 과거 채우기 없음
const IGX_STORY_M = ['views', 'reach', 'replies', 'shares', 'total_interactions', 'follows', 'profile_visits'];
const IGX_DAY_HEAD = ['채널', '날짜', '팔로워', '팔로잉', '게시물 수', '새 팔로워', '도달', '조회', '프로필 방문', '링크 클릭', '참여 계정', '기록 시각'];
const IGX_DAY_M = ['reach', 'views', 'profile_views', 'website_clicks', 'accounts_engaged'];
const IGX_DEMO_HEAD = ['기록일', '채널', '구분', '항목', '팔로워 수'];

let IGX_CH_ = null;
// 보드 썸네일 모으기(2026-12-03 담당자 「역대 썸네일 다 보여줘」): 우리 인스타 계정(jjuniv·hong)의 모든 게시물 사진 주소.
// 「분석 스크립트」 키만 부름(캐시 없음). PC의 _도구/scripts/썸네일/thumbs.py가 받아 작게 줄여 sns-board/th/에 넣음 — 메타 주소는 며칠 뒤 만료라 받은 즉시 저장
function partTh_() {
  const rows = [], notes = [];
  igxChannels_().forEach(c => {
    let after = '';
    for (let pg = 0; pg < 40; pg++) {
      const prm = { fields: 'permalink,timestamp,caption,media_type,media_url,thumbnail_url', limit: 100 };
      if (after) prm.after = after;
      let j;
      try { j = igxGet_(c.conf, c.user + '/media', prm); } catch (e) { notes.push(c.ch + ' ' + e.message); break; }
      (j.data || []).forEach(x => {
        const m = String(x.permalink || '').match(/\/(?:p|reel|reels|tv)\/([^/?#]+)/), img = x.thumbnail_url || (x.media_type === 'VIDEO' ? '' : x.media_url) || '';
        if (m) rows.push([m[1], Utilities.formatDate(new Date(x.timestamp), TZ, 'yyyy-MM-dd'), String(x.caption || '').replace(/\s+/g, ' ').trim().slice(0, 30), img, c.ch]);
      });
      after = j.paging && j.paging.next && j.paging.cursors && j.paging.cursors.after || '';
      if (!after) break;
    }
  });
  return { ts: Date.now(), rows: rows, notes: notes };
}
function igxChannels_() {
  if (IGX_CH_) return IGX_CH_;
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty('META_TOKEN');
  if (!token) return [];
  // 계정을 못 찾는 채널(예: 아직 연결 안 된 hong)은 빼고 나머지로 진행
  return (IGX_CH_ = Object.keys(IG_CH).filter(ch => p.getProperty(IG_CH[ch].on) === 'on').map(ch => {
    try { return { ch: ch, conf: { token: token }, user: igUserId_(ch, { token: token }) }; } catch (e) { return null; }
  }).filter(Boolean));
}
// 인스타 계정 ID: 속성(IG_USER 등)에 있으면 그것, 없으면 토큰에 연결된 페이지에서 찾음
function igUserId_(chName, conf) {
  const cf = IG_CH[chName];
  const fixed = String(PropertiesService.getScriptProperties().getProperty(cf.prop) || '').trim();
  if (fixed) return fixed;
  const igs = metaGet_(conf, 'me/accounts', { fields: 'instagram_business_account{id,username}', limit: 100 }).map(x => x.instagram_business_account).filter(Boolean);
  const pick = igs.filter(x => x.username === cf.user)[0];
  if (!pick) throw new Error(cf.user + ' 계정을 토큰에서 찾지 못함');
  return pick.id;
}
// GET 한 번(쪽 넘김 없음). 오류는 메타 메시지만
let igxCalls_ = 0, igxUse_ = 0; // 한 실행의 메타 요청 수 · 응답 머리글이 알려 준 사용량 중 가장 큰 %(오늘 칸 tm에 실음)
function igxGet_(conf, path, params) {
  const q = Object.keys(params).map(k => k + '=' + encodeURIComponent(params[k])).join('&');
  const res = UrlFetchApp.fetch(META_API + path + '?' + q + '&access_token=' + encodeURIComponent(conf.token), { muteHttpExceptions: true });
  igxCalls_++;
  try { const hd = res.getHeaders(); Object.keys(hd).forEach(k => { if (/usage/i.test(k)) String(hd[k]).replace(/"(?:call_count|total_cputime|total_time)":(\d+)/g, (m, v) => { igxUse_ = Math.max(igxUse_, Number(v)); return m; }); }); } catch (e) {}
  let j;
  try { j = JSON.parse(res.getContentText()); } catch (e) { throw new Error('메타 응답을 읽지 못함(HTTP ' + res.getResponseCode() + ')'); }
  if (j.error) throw new Error('code ' + j.error.code + ': ' + String(j.error.message || '').replace(/access_token=[^&\s]+/g, 'access_token=…').slice(0, 160));
  return j;
}
// 인사이트 값 → {지표: 값}. 한꺼번에 실패하면 지표마다 따로 받아 되는 것만 씀. 안 되는 지표는 miss에 모음
function igxInsights_(conf, id, metrics, extra, miss) {
  const read = data => {
    const o = {};
    (data || []).forEach(d => {
      const v = d.total_value ? d.total_value.value : (d.values && d.values.length ? d.values[d.values.length - 1].value : '');
      o[d.name] = typeof v === 'number' ? v : (v === '' || v == null ? '' : Number(v) || 0);
    });
    return o;
  };
  try { return read(igxGet_(conf, id + '/insights', Object.assign({ metric: metrics.join(',') }, extra || {})).data); }
  catch (e) {
    const o = {};
    metrics.forEach(m => {
      try { Object.assign(o, read(igxGet_(conf, id + '/insights', Object.assign({ metric: m }, extra || {})).data)); }
      catch (e2) { if (miss && miss.indexOf(m) < 0) miss.push(m); }
    });
    return o;
  }
}
// 행 머리글이 있는 탭을 키(열 번호들)로 덮어쓰거나 덧붙임
// 2026-10-30 「메타 데이터 잃는 건 절대 금지」: ① 새 줄의 빈칸(이번에 못 받은 지표)은 옛 값을 남김 ② 머리글이 바뀌어도 탭을 비우지 않음(headMove_)
function igxUpsert_(ss, name, head, keyCols, rows) {
  let sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() > 0) {
    const was = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), head.length)).getDisplayValues()[0];
    if (was.join('§').replace(/§+$/, '') !== head.join('§')) sh = headMove_(ss, sh, name, head, was);
  }
  if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  const n = sh.getLastRow() - 1;
  const old = n > 0 ? sh.getRange(2, 1, n, head.length).getValues() : [];
  const key = r => keyCols.map(i => String(r[i] instanceof Date ? fmtDate_(r[i]) : r[i])).join('§');
  const at = {};
  old.forEach((r, i) => { at[key(r)] = i; });
  const add = [];
  const fill = (r, b) => r.map((v, i) => (v === '' || v == null) && b[i] !== '' && b[i] != null ? b[i] : v);
  // 같은 키가 이번 묶음 안에 두 번 오면 덧붙인 줄을 바꿈(예전엔 빈 줄이 생겨 「열 수가 일치하지 않음」)
  rows.forEach(r => { const k = key(r); if (!(k in at)) { at[k] = old.length + add.length; add.push(r); } else if (at[k] < old.length) old[at[k]] = fill(r, old[at[k]]); else add[at[k] - old.length] = fill(r, add[at[k] - old.length]); });
  const all = old.concat(add);
  if (all.length) {
    keyCols.forEach(i => sh.getRange(2, i + 1, all.length, 1).setNumberFormat('@')); // 채널·ID·날짜는 글자로(긴 ID가 숫자로 바뀌지 않게), 지표는 숫자 그대로
    sh.getRange(2, 1, all.length, head.length).setValues(all.map(r => r.map((v, i) => v == null ? '' : keyCols.indexOf(i) >= 0 ? String(v instanceof Date ? fmtDate_(v) : v) : v)));
  }
  return { updated: rows.length - add.length, added: add.length };
}

// 스토리: 지금 살아 있는 스토리의 지표를 받아 「인스타 스토리」에 덮어씀(2시간마다 + 매일 기록 때)
function igxStories_(ss) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const rows = [], miss = [];
  igxChannels_().forEach(c => {
    const list = igxGet_(c.conf, c.user + '/stories', { fields: 'id,timestamp,media_type,media_product_type,permalink', limit: 100 }).data || [];
    list.forEach(s => {
      const v = igxInsights_(c.conf, s.id, IGX_STORY_M.concat(IGX_STORY_M2), null, miss);
      let nav = {};
      try {
        const d = igxGet_(c.conf, s.id + '/insights', { metric: 'navigation', breakdown: 'story_navigation_action_type' }).data || [];
        ((d[0] && d[0].total_value && d[0].total_value.breakdowns && d[0].total_value.breakdowns[0].results) || [])
          .forEach(x => { nav[String(x.dimension_values[0]).toUpperCase()] = x.value; });
      } catch (e) { if (miss.indexOf('navigation') < 0) miss.push('navigation'); }
      rows.push([c.ch, String(s.id), Utilities.formatDate(new Date(s.timestamp), TZ, 'yyyy-MM-dd HH:mm'), s.media_type || '', s.permalink || '']
        .concat(IGX_STORY_M.map(m => v[m] === undefined ? '' : v[m]))
        .concat(['TAP_FORWARD', 'TAP_BACK', 'TAP_EXIT', 'SWIPE_FORWARD'].map(k => nav[k] === undefined ? '' : nav[k]))
        .concat([now])
        .concat(IGX_STORY_M2.map(m => v[m] === undefined ? '' : v[m])));
    });
  });
  const r = rows.length ? igxUpsert_(ss, IGX_STORY_SHEET, IGX_STORY_HEAD, [0, 1], rows) : { updated: 0, added: 0 };
  return { n: rows.length, added: r.added, miss: miss };
}

// 계정 일별: 오늘 기준 팔로워 수 + 어제 하루 지표 + 새 팔로워 최근 30일
function igxAccountDay_(ss, today) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const yday = shiftDate_(today, -1);
  const unix = d => Math.floor(new Date(d + 'T00:00:00+09:00').getTime() / 1000);
  const rows = [], miss = [];
  igxChannels_().forEach(c => {
    const u = igxGet_(c.conf, c.user, { fields: 'followers_count,follows_count,media_count' });
    const day = igxInsights_(c.conf, c.user, IGX_DAY_M, { period: 'day', metric_type: 'total_value', since: unix(yday), until: unix(today) }, miss);
    // 새 팔로워(하루씩): 매번 최근 30일(API 한도)을 다시 받음 — 메타가 1~2일 늦게 잡는 날, 나중에 켠 채널(hong, 2026-10-17)도 빈칸이 남지 않게 (2026-10-20)
    const nf = {};
    try {
      const d = igxGet_(c.conf, c.user + '/insights', { metric: 'follower_count', period: 'day', since: unix(shiftDate_(today, -29)), until: unix(today) }).data || [];
      ((d[0] && d[0].values) || []).forEach(x => { nf[shiftDate_(Utilities.formatDate(new Date(x.end_time), TZ, 'yyyy-MM-dd'), -1)] = x.value; });
    } catch (e) { miss.push('follower_count'); }
    Object.keys(nf).filter(d => d !== yday).forEach(d => rows.push([c.ch, d, '', '', '', nf[d], '', '', '', '', '', now]));
    rows.push([c.ch, yday, '', '', '', nf[yday] === undefined ? '' : nf[yday]].concat(IGX_DAY_M.map(m => day[m] === undefined ? '' : day[m])).concat([now]));
    rows.push([c.ch, today, u.followers_count, u.follows_count, u.media_count, '', '', '', '', '', '', now]);
  });
  // 같은 날짜 줄이 둘(어제 지표 / 오늘 팔로워 수)로 나뉘므로 기존 값과 합쳐 씀
  const sh2 = ss.getSheetByName(IGX_DAY_SHEET);
  const old = {};
  if (sh2 && sh2.getLastRow() > 1) sh2.getRange(2, 1, sh2.getLastRow() - 1, IGX_DAY_HEAD.length).getValues().forEach(r => { old[r[0] + '§' + fmtDate_(r[1])] = r; });
  const merged = {};
  rows.forEach(r => {
    const k = r[0] + '§' + r[1];
    const base = merged[k] || old[k] || r.map(() => '');
    merged[k] = r.map((v, i) => (v === '' || v == null) ? (base[i] instanceof Date ? fmtDate_(base[i]) : base[i]) : v);
  });
  const out = Object.keys(merged).map(k => merged[k]).sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1));
  igxUpsert_(ss, IGX_DAY_SHEET, IGX_DAY_HEAD, [0, 1], out);
  return { n: out.length, miss: miss };
}

// 팔로워 분포(연령·성별·도시): 월요일 또는 탭이 비어 있을 때 한 번
function igxDemographics_(ss, today) {
  const sh = ss.getSheetByName(IGX_DEMO_SHEET);
  if (sh && sh.getLastRow() > 1 && !isMonday_(today)) return { n: 0, skip: true, miss: [] };
  const rows = [], miss = [];
  igxChannels_().forEach(c => {
    ['age', 'gender', 'city', 'country'].forEach(b => {
      try {
        const d = igxGet_(c.conf, c.user + '/insights', { metric: 'follower_demographics', period: 'lifetime', metric_type: 'total_value', breakdown: b }).data || [];
        ((d[0] && d[0].total_value && d[0].total_value.breakdowns && d[0].total_value.breakdowns[0].results) || [])
          .forEach(x => rows.push([today, c.ch, ({ age: '연령', gender: '성별', city: '도시', country: '국가' })[b], String(x.dimension_values[0]), x.value]));
      } catch (e) { miss.push('follower_demographics/' + b); }
    });
  });
  if (rows.length) igxUpsert_(ss, IGX_DEMO_SHEET, IGX_DEMO_HEAD, [0, 1, 2, 3], rows);
  return { n: rows.length, miss: miss };
}

// 매일 기록 단계(igx): 스토리 + 계정 일별 + (월요일) 팔로워 분포. 스토리 2시간 트리거도 여기서 챙김
function igxStep_(ss, today, logs) {
  if (!igxChannels_().length) { logs.push([new Date(), '인스타 추가 수집', 0, '건너뜀: META_TOKEN 또는 IG_API 꺼짐']); return; }
  ensureStoryTrigger_();
  const parts = [], miss = [];
  try { const s = igxStories_(ss); parts.push('스토리 ' + s.n + '개(새 ' + s.added + ')'); miss.push.apply(miss, s.miss); } catch (e) { parts.push('스토리 오류: ' + e.message); }
  try { const a = igxAccountDay_(ss, today); parts.push('계정 일별 ' + a.n + '줄'); miss.push.apply(miss, a.miss); } catch (e) { parts.push('계정 일별 오류: ' + e.message); }
  try { const f = igxFollowTypeDays_(ss, today, 3); parts.push('팔로워 구분 ' + f.n + '줄'); miss.push.apply(miss, f.miss); } catch (e) { parts.push('팔로워 구분 오류: ' + e.message); }
  try { const a = igxDayMoreDays_(ss, today, 3); parts.push('계정 일별 추가 ' + a.n + '줄'); miss.push.apply(miss, a.miss); } catch (e) { parts.push('계정 일별 추가 오류: ' + e.message); }
  try { const r = igxReachedDemo_(ss, today); parts.push(r.skip ? '도달·반응 분포는 월요일' : '도달·반응 분포 ' + r.n + '줄'); miss.push.apply(miss, r.miss); } catch (e) { parts.push('도달·반응 분포 오류: ' + e.message); }
  try {
    const m = igxComments_(ss, today, shiftDate_(today, -30), Date.now() + 60 * 1000);
    parts.push(m.perm ? '댓글: 권한 없음(토큰에 instagram_manage_comments 필요)' : '댓글 ' + m.n + '개(게시물 ' + m.posts + '개)');
    const p = PropertiesService.getScriptProperties(), dn = JSON.parse(p.getProperty('BACKFILL_DONE') || '{}');
    if (!m.perm && dn.igCm2 === 'perm') { dn.igCm2 = 0; p.setProperty('BACKFILL_DONE', JSON.stringify(dn)); } // 권한이 생기면 과거 댓글 채우기를 다시 시작
  } catch (e) { parts.push('댓글 오류: ' + String(e.message).slice(0, 100)); }
  try { parts.push('태그된 게시물 ' + igxTags_(ss, today) + '개'); } catch (e) { parts.push(/code (10|200|3)\b/.test(e.message) ? '태그된 게시물: 권한 없음' : '태그된 게시물 오류: ' + String(e.message).slice(0, 100)); }
  try { const d = igxDemographics_(ss, today); parts.push(d.skip ? '분포는 월요일' : '분포 ' + d.n + '줄'); miss.push.apply(miss, d.miss); } catch (e) { parts.push('분포 오류: ' + e.message); }
  logs.push([new Date(), '인스타 추가 수집', 0, parts.join(' · ') + (miss.length ? ' · 받지 못한 지표: ' + Array.from(new Set(miss)).join(', ') : '')]);
}

// 2시간마다(트리거): 스토리만. 새 스토리가 있거나 오류일 때만 로그를 남김(로그 탭이 넘치지 않게)
function storySnapshot() {
  const runT0 = Date.now();
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  try { ensureTriggers_(); } catch (e) {}
  try { logMirror_(); } catch (e) {}
  try { ensureBackfill_(); } catch (e) {}
  try { ensureFbBackfill_(); } catch (e) {}
  // 타 대학 월별 게시 수: 탭이 없으면 한 번 받음(2026-10-26 원광대 작년·올해 게시 건수 보고용)
  try { if (!ss.getSheetByName(YC_SHEET)) { const n = yearCountStep_(ss); logRows_(ss, [[new Date(), YC_SHEET, n, '정상']]); } } catch (e) { logRows_(ss, [[new Date(), YC_SHEET, 0, '오류: ' + String(e.message).slice(0, 120)]]); }
  // 타 대학 유튜브: 탭이 아직 없으면(처음 배포 뒤) 아침 기록을 기다리지 않고 한 번 받음(2026-10-26)
  try { const yp = PropertiesService.getScriptProperties(); if (!ss.getSheetByName(YTB_CH_SHEET) || yp.getProperty('YTB_CH_N') !== String(YTB_CH.length)) { const L = []; ytbStep_(ss, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), L); logRows_(ss, L); yp.setProperty('YTB_CH_N', String(YTB_CH.length)); CacheService.getScriptCache().removeAll(['part:ytb:meta']); } } catch (e) { logRows_(ss, [[new Date(), '타대학 유튜브', 0, '오류: ' + String(e.message).slice(0, 120)]]); } // 채널을 더하면(2026-10-29 호남권) 아침을 기다리지 않고 한 번
  // 호남권 릴스: 탭이 없으면(처음 배포 뒤) 월요일을 기다리지 않고 한 번 받음(2026-10-29)
  try { if (hreelDue_(ss, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'))) { const L = []; hreelStep_(ss, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), L); logRows_(ss, L); } } catch (e) { logRows_(ss, [[new Date(), HREEL_SHEET, 0, '오류: ' + String(e.message).slice(0, 120)]]); }
  try {
    if (!igxChannels_().length) return;
    const s = igxStories_(ss);
    if (s.added || s.miss.length) logRows_(ss, [[new Date(), '인스타 스토리', s.n, '정상 — 새 스토리 ' + s.added + '개' + (s.miss.length ? ' · 받지 못한 지표: ' + s.miss.join(', ') : '')]]);
  } catch (e) {
    logRows_(ss, [[new Date(), '인스타 스토리', 0, '오류: ' + e.message]]);
  }
  try {
    if (PropertiesService.getScriptProperties().getProperty('YT_REFRESH')) {
      const before = JSON.stringify(ytPrivMap_());
      ytaPrivacy_(ss, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'));
      if (JSON.stringify(ytPrivMap_()) !== before) dropCache_();
    }
  } catch (e) {}
  try { collabStep_(ss); } catch (e) { logRows_(ss, [[new Date(), COLLAB_SHEET, 0, '오류: ' + String(e.message).slice(0, 150)]]); }
  try { collabOwnStep_(ss, 60); } catch (e) { logRows_(ss, [[new Date(), COLLAB_OWN_SHEET, 0, '오류: ' + String(e.message).slice(0, 150)]]); }
  try { postHourly_(ss); } catch (e) { logRows_(ss, [[new Date(), HOURLY_SHEET, 0, '오류: ' + String(e.message).slice(0, 150)]]); }
  // 릴스 길이(2026-11-11): 아직 탭에 없는 영상만 mp4 머리로 읽음, 남으면 다음 시간에
  try { const r = reelLenStep_(ss, runT0); if (r && (r.read || r.fail || r.left)) logRows_(ss, [[new Date(), RLEN_SHEET, r.read, '정상 — 읽음 ' + r.read + '개' + (r.fail ? ' · 못 읽음 ' + r.fail + '개' : '') + (r.left ? ' · 남은 ' + r.left + '개는 다음 시간에' : '')]]); } catch (e) { logRows_(ss, [[new Date(), RLEN_SHEET, 0, '오류: ' + String(e.message).slice(0, 150)]]); }
  // 학과 계정(2026-11-03): 하루 한 번, 오늘 아직 확인하지 않은 계정만 — 시간이 모자라면 다음 시간에 이어서
  try { const r = deptStep_(ss, runT0); if (r && r.skip) logRows_(ss, [[new Date(), DEPT_SHEET, 0, '건너뜀: ' + r.skip]]); else if (r) logRows_(ss, [[new Date(), DEPT_SHEET, r.posts, '정상 — 확인 ' + r.tried + '개 중 받아짐 ' + r.ok + '개' + (r.left ? ' · 남은 ' + r.left + '개는 다음 시간에' : '')]]); } catch (e) { logRows_(ss, [[new Date(), DEPT_SHEET, 0, '오류: ' + String(e.message).slice(0, 150)]]); }
}
function ensureStoryTrigger_() {
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'storySnapshot')) return;
  ScriptApp.newTrigger('storySnapshot').timeBased().everyHours(1).create();
}

// 편집기·메뉴에서 바로 한 번: 오늘 몫을 지금 받음(처음 켤 때)
function collectInstagramExtras() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const logs = [];
  igxStep_(ss, today, logs);
  logRows_(ss, logs);
  logs.forEach(l => Logger.log(l[3]));
}

// ───────── 유튜브 분석 추가 수집(yta): 브랜드 계정 토큰(YT_REFRESH)으로 ─────────
//  · 「유튜브 채널 일별」  : 날짜별 조회·시청 시간·구독 증감·좋아요·댓글·공유 (처음엔 2024-01부터, 이후 최근 7일 다시 씀 — 집계가 1~3일 늦음)
//  · 「유튜브 시청자」     : 최근 28일 + 지난달들의 연령·성별, 국가, 기기, 구독 여부, 유입 경로(채널 전체)
//  · 「유튜브 영상 분석」  : 영상별 구독 증감·공유·평균 시청률·시청 시간(2024-01~)
//  · 「유튜브 유입 경로」  : 최근 90일 영상별 유입 경로(검색·추천·쇼츠 피드·외부 …)
//  · 「유튜브 검색어」     : 최근 90일 영상별 + 채널 전체(최근 28일) 유튜브 검색어 상위
//  · 「유튜브 시청 지속률」: 최근 90일 영상의 구간별 시청 비율(월요일·처음에만)
//  · 「유튜브 댓글」       : 최근 90일 영상의 댓글 내용(작성자 이름은 저장하지 않음)
//  · 「유튜브 영상 정보」  : 영상별 태그·재생목록(월요일·처음에만)
const YTA_RECENT_DAYS = 90;
const YTA_HIST_START = '2017-01-01';          // 과거 채우기(채널 일별·시청자·영상별 유입) 시작일 — 채널 첫 영상 2017-02
const YTA_ALL_DAYS = 4000;                     // 「모든 영상」 목록을 받을 때 거슬러 갈 날 수
const YTA_MONTHS_PER_RUN = 8;                  // 지난달 시청자 분포 과거 채우기: 한 번에 최대 N달(실행 시간 보호)
const YTA_TRAFFIC = { YT_SEARCH: '유튜브 검색', RELATED_VIDEO: '추천 영상', SUBSCRIBER: '구독 피드·홈', BROWSE: '탐색(홈 등)', SHORTS: '쇼츠 피드',
  EXT_URL: '외부', NO_LINK_OTHER: '직접·알 수 없음', PLAYLIST: '재생목록', YT_CHANNEL: '채널 페이지', NOTIFICATION: '알림', END_SCREEN: '최종 화면',
  ANNOTATION: '카드·주석', YT_OTHER_PAGE: '기타 유튜브', ADVERTISING: '광고', HASHTAGS: '해시태그', SOUND_PAGE: '사운드 페이지', CAMPAIGN_CARD: '캠페인 카드',
  LIVE_REDIRECT: '라이브 이동', RELATED_SHORT: '관련 쇼츠', VIDEO_REMIXES: '리믹스', IMMERSIVE_LIVE: '라이브 피드', PRODUCT_PAGE: '상품 페이지' };

function ytaGet_(url) {
  const res = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ytBrandToken_() }, muteHttpExceptions: true });
  const j = JSON.parse(res.getContentText() || '{}');
  if (j.error) throw new Error('HTTP ' + res.getResponseCode() + ' ' + String(j.error.message || '').slice(0, 140));
  return j;
}
// 분석 보고서 → [{열이름: 값}]
function ytaReport_(prm) {
  const q = Object.assign({ ids: 'channel==MINE' }, prm);
  const j = ytaGet_('https://youtubeanalytics.googleapis.com/v2/reports?' + Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&'));
  const head = (j.columnHeaders || []).map(h => h.name);
  return (j.rows || []).map(r => { const o = {}; head.forEach((h, i) => { o[h] = r[i]; }); return o; });
}
// 최근 N일에 올린 영상 [{id, title, date}] (업로드 재생목록을 최신부터 넘기다 기간을 벗어나면 멈춤)
// ───────── 유튜브 공개 상태(2026-10-20 「일부 공개·비공개는 대시보드·메일에 넣지 말자」) ─────────
// 브랜드 계정 토큰으로 올린 영상 전체의 공개 상태를 「유튜브 공개 상태」 탭에 씀(매일 기록·1시간마다 스토리 실행). 보드·브리핑·오늘 칸은 public만
const YT_PRIV_SHEET = '유튜브 공개 상태';
const YT_PRIV_KO = { public: '공개', unlisted: '일부 공개', private: '비공개' };
function ytaPrivacy_(ss, today) {
  const ids = ytaRecent_(YTA_ALL_DAYS, today).map(v => v.id), now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const r = ytaGet_('https://www.googleapis.com/youtube/v3/videos?part=status&id=' + ids.slice(i, i + 50).join(','));
    (r.items || []).forEach(x => out.push([x.id, (x.status && x.status.privacyStatus) || '', now]));
  }
  if (!out.length) return 0;
  const sh = ss.getSheetByName(YT_PRIV_SHEET) || ss.insertSheet(YT_PRIV_SHEET);
  sh.getRange(1, 1, 1, 3).setValues([['영상 ID', '공개 상태', '확인 시각']]);
  putRows_(sh, out, 3); // 먼저 쓰고 남는 줄만 비움(2026-10-30)
  YT_PRIV_ = null;
  return out.filter(r => r[1] !== 'public').length;
}
let YT_PRIV_ = null;
function ytPrivMap_() {
  if (YT_PRIV_) return YT_PRIV_;
  YT_PRIV_ = {};
  try {
    const sh = SpreadsheetApp.openById(SS_ID).getSheetByName(YT_PRIV_SHEET);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { if (r[0]) YT_PRIV_[String(r[0])] = String(r[1]); });
  } catch (e) {}
  return YT_PRIV_;
}
// 보드 항목이 일부 공개·비공개 유튜브 영상이면 true(상태를 모르면 그대로 둠)
function ytHidden_(it) {
  if (!it || it.c !== '유튜브') return false;
  const m = String(it.u || '').match(/(?:v=|shorts\/|youtu\.be\/)([\w-]{11})/), st = m ? ytPrivMap_()[m[1]] : '';
  return !!st && st !== 'public';
}
// 한 실행 안에서는 업로드 목록을 한 번만 받음: 가장 긴 기간으로 받은 목록을 기억해 두고 짧은 기간은 거기서 거름
// (2026-10-29 중복 점검 C1: 공개 상태 4000일·최근 영상·영상별 시청자 30일이 같은 재생목록을 따로 처음부터 넘겼음)
let YTA_RECENT_ = null;
function ytaRecent_(days, today) {
  const cut = shiftDate_(today, -days);
  if (YTA_RECENT_ && YTA_RECENT_.today === today && YTA_RECENT_.cut <= cut) return YTA_RECENT_.list.filter(v => v.date >= cut);
  const list = ytaRecentFetch_(days, today);
  if (!YTA_RECENT_ || YTA_RECENT_.today !== today || cut < YTA_RECENT_.cut) YTA_RECENT_ = { today: today, cut: cut, list: list };
  return list;
}
function ytaRecentFetch_(days, today) {
  const ch = ytaGet_('https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true');
  const up = ch.items[0].contentDetails.relatedPlaylists.uploads;
  const cut = shiftDate_(today, -days), out = [];
  let tok = '';
  for (let page = 0; page < 40; page++) {
    const r = ytaGet_('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=' + up + (tok ? '&pageToken=' + tok : ''));
    let old = false;
    (r.items || []).forEach(x => {
      const d = Utilities.formatDate(new Date(x.contentDetails.videoPublishedAt || x.snippet.publishedAt), TZ, 'yyyy-MM-dd');
      if (d >= cut) out.push({ id: x.contentDetails.videoId, title: String(x.snippet.title || '').slice(0, 60), date: d, ts: String(x.contentDetails.videoPublishedAt || x.snippet.publishedAt || '') }); else old = true;
    });
    tok = r.nextPageToken || '';
    if (old || !tok) break;
  }
  return out;
}
let YTA_FAIL_ = {};
function ytaFail_(k) { YTA_FAIL_[k] = (YTA_FAIL_[k] || 0) + 1; }
function ytaFailText_() { const k = Object.keys(YTA_FAIL_); const t = k.length ? ' · 분석 API 실패(건너뜀): ' + k.map(x => x + ' ' + YTA_FAIL_[x] + '건').join(', ') : ''; YTA_FAIL_ = {}; return t; }
const ytaNum_ = v => (v === undefined || v === null || v === '') ? '' : Number(v);

function ytaChannelDaily_(ss, today) {
  const sh = ss.getSheetByName('유튜브 채널 일별');
  const from = (!sh || sh.getLastRow() < 2) ? YT_PERIOD_START : shiftDate_(today, -7);
  const rows = ytaReport_({ startDate: from, endDate: today, dimensions: 'day', sort: 'day',
    metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost,likes,comments,shares' });
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const out = rows.map(r => [r.day, r.views, r.estimatedMinutesWatched, r.averageViewDuration, r.subscribersGained, r.subscribersLost, r.likes, r.comments, r.shares, now]);
  igxUpsert_(ss, '유튜브 채널 일별', ['날짜', '조회', '시청 시간(분)', '평균 시청(초)', '구독 증가', '구독 감소', '좋아요', '댓글', '공유', '기록 시각'], [0], out);
  return out.length;
}

// 기간 하나의 시청자 분포 행들
const YTA_PLAY = { WATCH: '유튜브 시청 페이지', SHORTS: '쇼츠 피드', BROWSE: '홈·탐색 화면', CHANNEL: '채널 페이지', EMBEDDED: '다른 사이트에 삽입', EXTERNAL_APP: '외부 앱',
  SEARCH: '검색 결과 화면', MOBILE: '모바일(옛 기준)', YT_OTHER: '기타 유튜브' };
function ytaAudienceRows_(label, s, e, now, only) {
  const rows = [], base = only !== 'more', more = only !== 'base';
  // 질의 하나가 실패(분석 API가 가끔 HTTP 500)해도 나머지는 씀. 실패는 YTA_FAIL_에 셈
  const add = (kind, rs, key, val, name) => rs.forEach(r => rows.push([label, kind, name ? name(r[key]) : r[key], ytaNum_(r[val]), now]));
  const q0 = (kind, fn, key, val, name) => { try { add(kind, fn(), key, val, name); } catch (err) { ytaFail_(kind); } };
  const q = (kind, fn, key, val, name) => { if (base) q0(kind, fn, key, val, name); };
  if (more) {
    q0('도시(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'city', metrics: 'views', sort: '-views', maxResults: 25 }), 'city', 'views');
    q0('공유 서비스(공유)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'sharingService', metrics: 'shares', sort: '-shares', maxResults: 25 }), 'sharingService', 'shares');
    q0('재생 위치(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'insightPlaybackLocationType', metrics: 'views' }), 'insightPlaybackLocationType', 'views', x => YTA_PLAY[x] || x);
    q0('OS(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'operatingSystem', metrics: 'views', sort: '-views' }), 'operatingSystem', 'views');
    q0('콘텐츠 유형(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'creatorContentType', metrics: 'views' }), 'creatorContentType', 'views', x => YTA_CTYPE[x] || x);
  }
  q('연령·성별(%)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'ageGroup,gender', metrics: 'viewerPercentage' }).map(r => ({ k: r.ageGroup.replace('age', '') + ' ' + (r.gender === 'female' ? '여' : r.gender === 'male' ? '남' : r.gender), v: r.viewerPercentage })), 'k', 'v');
  q('국가(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'country', metrics: 'views', sort: '-views', maxResults: 15 }), 'country', 'views');
  q('기기(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'deviceType', metrics: 'views' }), 'deviceType', 'views');
  q('구독 여부(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'subscribedStatus', metrics: 'views' }), 'subscribedStatus', 'views', x => x === 'SUBSCRIBED' ? '구독자' : '비구독자');
  q('유입 경로(조회)', () => ytaReport_({ startDate: s, endDate: e, dimensions: 'insightTrafficSourceType', metrics: 'views' }), 'insightTrafficSourceType', 'views', x => YTA_TRAFFIC[x] || x);
  return rows;
}
function ytaAudience_(ss, today, maxMonths) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const head = ['기간', '구분', '항목', '값', '기록 시각'];
  let rows = ytaAudienceRows_('최근 28일', shiftDate_(today, -28), shiftDate_(today, -1), now);
  // 지난달들: 아직 없는 달만, 한 번에 YTA_MONTHS_PER_RUN달까지(최근 달부터)
  const sh = ss.getSheetByName('유튜브 시청자');
  const have = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(r => { have[r[0]] = 1; });
  const months = [];
  for (let d = today.slice(0, 7) + '-01'; ;) {
    d = shiftDate_(d, -1).slice(0, 7) + '-01';
    if (d < YTA_HIST_START) break;
    if (!have[d.slice(0, 7)]) months.push(d);
  }
  months.slice(0, maxMonths).forEach(m => {
    const end = shiftDate_(Utilities.formatDate(new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 1)), 'UTC', 'yyyy-MM-dd'), -1);
    rows = rows.concat(ytaAudienceRows_(m.slice(0, 7), m, end, now));
  });
  // 「최근 28일」은 매일 통째로 바꿈 → 새로 받은 구분(연령·국가 등)의 기존 최근 28일 줄만 지우고 씀(2026-10-30: 받기 실패한 구분은 어제 줄을 남김)
  const kinds = {};
  rows.forEach(r => { if (String(r[0]) === '최근 28일') kinds[String(r[1])] = 1; });
  if (sh && sh.getLastRow() > 1 && Object.keys(kinds).length) {
    const v = sh.getRange(2, 1, sh.getLastRow() - 1, head.length).getValues().filter(r => !(String(r[0]) === '최근 28일' && kinds[String(r[1])]));
    putRows_(sh, v, head.length);
  }
  igxUpsert_(ss, '유튜브 시청자', head, [0, 1, 2], rows);
  return { n: rows.length, months: Math.min(months.length, maxMonths), left: Math.max(0, months.length - maxMonths) };
}

// 영상별 구독 증감·공유·평균 시청률·시청 시간(2024-01~, 80개씩)
function ytaVideoStats_(ss, today) {
  const api = YT_API_ || null;
  let ids = api ? Object.keys(api.videos).filter(id => api.videos[id].date >= YT_PERIOD_START) : [];
  if (!ids.length) ids = ytaRecent_(1100, today).map(v => v.id);
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const out = [];
  for (let i = 0; i < ids.length; i += YT_BATCH) {
    ytaReport_({ startDate: YT_PERIOD_START, endDate: today, dimensions: 'video', filters: 'video==' + ids.slice(i, i + YT_BATCH).join(','), maxResults: 200,
      metrics: 'subscribersGained,subscribersLost,shares,averageViewPercentage,estimatedMinutesWatched' })
      .forEach(r => out.push([r.video, r.subscribersGained, r.subscribersLost, r.shares, r.averageViewPercentage, r.estimatedMinutesWatched, now]));
  }
  igxUpsert_(ss, '유튜브 영상 분석', ['영상 ID', '구독 증가', '구독 감소', '공유', '평균 시청률(%)', '시청 시간(분)', '기록일'], [0], out);
  return out.length;
}

// 영상 하나의 유입 경로·검색어·(선택) 시청 지속률·댓글 행
function ytaVideoRows_(v, yday, wantRet, now) {
  const o = { tr: [], kw: [], ret: [], cm: [] };
  try { ytaReport_({ startDate: v.date, endDate: yday, dimensions: 'insightTrafficSourceType', metrics: 'views,estimatedMinutesWatched', filters: 'video==' + v.id })
    .forEach(r => o.tr.push([v.id, v.title, v.date, YTA_TRAFFIC[r.insightTrafficSourceType] || r.insightTrafficSourceType, r.views, r.estimatedMinutesWatched, now])); } catch (e) { ytaFail_('유입 경로'); }
  try { ytaReport_({ startDate: v.date, endDate: yday, dimensions: 'insightTrafficSourceDetail', metrics: 'views', filters: 'video==' + v.id + ';insightTrafficSourceType==YT_SEARCH', sort: '-views', maxResults: 15 })
    .forEach(r => o.kw.push([v.id, v.title, r.insightTrafficSourceDetail, r.views, now])); } catch (e) { ytaFail_('검색어'); }
  if (wantRet) {
    try { ytaReport_({ startDate: v.date, endDate: yday, dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio,relativeRetentionPerformance', filters: 'video==' + v.id + ';audienceType==ORGANIC' })
      .forEach(r => o.ret.push([v.id, v.title, Math.round(r.elapsedVideoTimeRatio * 100), r.audienceWatchRatio, r.relativeRetentionPerformance, now])); } catch (e) { ytaFail_('시청 지속률'); }
  }
  o.cm = ytaComments_(v.id, now);
  return o;
}
// 영상 하나의 공개 댓글(최상위, 최대 100개). 공개 데이터라 스크립트 계정의 유튜브 서비스로 받음
// (브랜드 계정 토큰으로 부르면 오류 없이 빈 목록이 와서 0개로 쌓였음 — 2026-10-17)
// 댓글 API: 스크립트 속성 YT_API_KEY(공개 데이터용 API 키)가 있으면 키로, 없으면 스크립트 계정의 유튜브 서비스로
// (스크립트 계정으로는 「You do not have permission to call youtube.commentThreads.list」 — 2026-10-20 로그에서 확인, 그래서 키를 씀)
function ytCm_(kind, part, prm) {
  const key = PropertiesService.getScriptProperties().getProperty('YT_API_KEY');
  if (!key) return kind === 'comments' ? YouTube.Comments.list(part, prm) : YouTube.CommentThreads.list(part, prm);
  const q = Object.assign({ part: part, key: key }, prm);
  const res = UrlFetchApp.fetch('https://www.googleapis.com/youtube/v3/' + kind + '?' + Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&'), { muteHttpExceptions: true });
  const j = JSON.parse(res.getContentText() || '{}');
  if (j.error) throw new Error(String(j.error.message || ('HTTP ' + res.getResponseCode())).replace(/key=[^&\s]+/g, 'key=…').slice(0, 120));
  return j;
}
function ytaComments_(vid, now) {
  const out = [];
  try {
    // 최상위 댓글은 100개씩 10쪽(1,000개)까지, 답글은 「유튜브 답글」로(YTA_REPLIES_에 모았다가 ytaFlushReplies_가 씀) (2026-10-20)
    const me = ytaMyChannel_(), when = x => Utilities.formatDate(new Date(x), TZ, 'yyyy-MM-dd HH:mm');
    let tok = '';
    for (let p = 0; p < 10; p++) {
      const c = ytCm_('commentThreads', 'snippet,replies', Object.assign({ videoId: vid, maxResults: 100, textFormat: 'plainText' }, tok ? { pageToken: tok } : {}));
      (c.items || []).forEach(t => { const s = t.snippet.topLevelComment.snippet;
        out.push([t.id, vid, when(s.publishedAt), String(s.textDisplay || '').slice(0, 500), s.likeCount, t.snippet.totalReplyCount, now]);
        let rs = (t.replies && t.replies.comments) || [];
        if (t.snippet.totalReplyCount > rs.length) { try { rs = ytCm_('comments', 'snippet', { parentId: t.id, maxResults: 100, textFormat: 'plainText' }).items || rs; } catch (e) {} }
        rs.forEach(r => { const q = r.snippet;
          YTA_REPLIES_.push([r.id, t.id, vid, when(q.publishedAt), String(q.textDisplay || '').slice(0, 500), q.likeCount, me && q.authorChannelId && q.authorChannelId.value === me ? '예' : '', now]); });
      });
      tok = c.nextPageToken || ''; if (!tok) break;
    }
  } catch (e) { ytaFail_(/disabled/i.test(String(e.message)) ? '댓글 꺼진 영상' : '댓글(' + String(e.message).slice(0, 60) + ')'); } // 댓글을 끈 영상도 건수로 남김(원인 확인용)
  return out;
}
const YTA_TR_HEAD = ['영상 ID', '제목', '게시일', '유입 경로', '조회', '시청 시간(분)', '기록일'];
const YTA_KW_HEAD = ['영상 ID', '제목', '검색어', '조회', '기록일'];
const YTA_RET_HEAD = ['영상 ID', '제목', '구간(%)', '시청 비율', '비슷한 영상 대비', '기록일'];
const YTA_CM_HEAD = ['댓글 ID', '영상 ID', '작성 시각', '내용', '좋아요', '답글 수', '기록일'];
// 첫 열(영상 ID)이 ids에 있고 이번에 새 줄을 받은 영상만 바꾸고 나머지(과거 채우기로 받은 영상, 호출이 실패해 줄이 없는 영상)는 그대로 둠
// (2026-10-30: 예전엔 ids 전부를 지워서 영상 하나의 유입 경로·검색어 호출이 실패하면 그 영상 옛 줄이 사라졌고, 머리글이 바뀌면 탭을 비웠음)
function ytaReplaceSome_(ss, name, head, ids, rows) {
  let sh = ss.getSheetByName(name) || ss.insertSheet(name);
  const hd = sh.getLastRow() > 0 ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), head.length)).getDisplayValues()[0] : [];
  if (hd.length && hd.join('§').replace(/§+$/, '') !== head.join('§')) sh = headMove_(ss, sh, name, head, hd);
  const want = {}, set = {};
  ids.forEach(x => { want[x] = 1; });
  rows.forEach(r => { if (want[String(r[0])]) set[String(r[0])] = 1; });
  const keep = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, head.length).getValues().filter(r => !set[String(r[0])]) : [];
  const all = keep.concat(rows);
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1);
  if (all.length) sh.getRange(2, 1, all.length, 1).setNumberFormat('@');
  putRows_(sh, all.map(r => r.map(v => v == null ? '' : v)), head.length);
  return all.length;
}
// 최근 영상: 유입 경로·검색어·(주간) 시청 지속률·댓글. 최근 영상 줄만 새로 쓰고, 그 이전 영상 줄은 그대로 둠
function ytaRecentVideos_(ss, today, weekly) {
  const yday = shiftDate_(today, -1);
  const vids = ytaRecent_(YTA_RECENT_DAYS, today).filter(v => v.date <= yday);
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const tr = [], kw = [], ret = [], cm = [];
  vids.forEach(v => { const o = ytaVideoRows_(v, yday, weekly, now); tr.push.apply(tr, o.tr); kw.push.apply(kw, o.kw); ret.push.apply(ret, o.ret); cm.push.apply(cm, o.cm); });
  const CH = '(채널 전체 최근 28일)';
  try { ytaReport_({ startDate: shiftDate_(today, -28), endDate: yday, dimensions: 'insightTrafficSourceDetail', metrics: 'views', filters: 'insightTrafficSourceType==YT_SEARCH', sort: '-views', maxResults: 25 })
    .forEach(r => kw.push([CH, '', r.insightTrafficSourceDetail, r.views, now])); } catch (e) { ytaFail_('채널 검색어'); }
  const ids = vids.map(v => v.id);
  ytaReplaceSome_(ss, '유튜브 유입 경로', YTA_TR_HEAD, ids, tr);
  ytaReplaceSome_(ss, '유튜브 검색어', YTA_KW_HEAD, ids.concat([CH]), kw);
  if (weekly) ytaReplaceSome_(ss, '유튜브 시청 지속률', YTA_RET_HEAD, ids, ret);
  if (cm.length) igxUpsert_(ss, '유튜브 댓글', YTA_CM_HEAD, [0], cm); ytaFlushReplies_(ss);
  return { vids: vids.length, tr: tr.length, kw: kw.length, ret: ret.length, cm: cm.length };
}

// 영상별 태그·재생목록(월요일·처음)
function ytaVideoInfo_(ss, today) {
  const pl = {};
  let tok = '';
  for (let p = 0; p < 10; p++) {
    const r = ytaGet_('https://www.googleapis.com/youtube/v3/playlists?part=snippet&mine=true&maxResults=50' + (tok ? '&pageToken=' + tok : ''));
    (r.items || []).forEach(x => { pl[x.id] = x.snippet.title; });
    tok = r.nextPageToken || ''; if (!tok) break;
  }
  const inPl = {};
  Object.keys(pl).forEach(id => {
    let t = '';
    for (let p = 0; p < 20; p++) {
      const r = ytaGet_('https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=' + id + (t ? '&pageToken=' + t : ''));
      (r.items || []).forEach(x => { (inPl[x.contentDetails.videoId] = inPl[x.contentDetails.videoId] || []).push(pl[id]); });
      t = r.nextPageToken || ''; if (!t) break;
    }
  });
  const ids = ytaRecent_(YTA_ALL_DAYS, today).map(v => v.id), now = today, out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const r = ytaGet_('https://www.googleapis.com/youtube/v3/videos?part=snippet&id=' + ids.slice(i, i + 50).join(','));
    (r.items || []).forEach(x => out.push([x.id, (x.snippet.tags || []).join(', ').slice(0, 500), (inPl[x.id] || []).join(' / '), now]));
  }
  igxUpsert_(ss, '유튜브 영상 정보', ['영상 ID', '태그', '재생목록', '기록일'], [0], out);
  return out.length;
}

// 「유튜브_전체기간」 탭(Supermetrics)을 대신할 탭: 조회·좋아요·댓글 = 공개 수치, 공유 = 분석 API 전체 기간(2026-11-07). 같은 열 이름, 영상 ID 기준 합쳐 쓰기(지우지 않음)
const YT_LIFE_API = '유튜브_전체기간(API)';
function ytaLifetime_(ss, today) {
  const api = YT_API_ || (YT_API_ = fetchYouTube_(Object.keys(ytLifetime_()), today));
  const ids = Object.keys(api.videos), shares = {};
  for (let i = 0; i < ids.length; i += YT_BATCH) {
    ytaReport_({ startDate: '2012-01-01', endDate: today, dimensions: 'video', filters: 'video==' + ids.slice(i, i + YT_BATCH).join(','), maxResults: 200, metrics: 'shares' })
      .forEach(r => { shares[r.video] = r.shares; });
  }
  const rows = ids.map(id => { const v = api.videos[id]; return ['https://www.youtube.com/watch?v=' + id, v.views, v.likes, v.comments, shares[id] || 0, today]; });
  igxUpsert_(ss, YT_LIFE_API, ['Video URL', 'Video views', 'Likes', 'Comments', 'Shares', '기록일'], [0], rows);
  return rows.length;
}
// 매일 기록 단계(yta): 가벼운 것만 — 채널 일별·시청자(최근 28일 + 지난달 2개까지)·영상 분석·최근 영상 유입·검색어·댓글
function ytaStep_(ss, today, logs) {
  if (!PropertiesService.getScriptProperties().getProperty('YT_REFRESH')) { logs.push([new Date(), '유튜브 추가 수집', 0, '건너뜀: 브랜드 계정 승인(YT_REFRESH) 없음']); return; }
  ensureWeeklyTrigger_();
  // 하루 한 번만(2026-10-29 중복 점검 C2): 분석 API 값은 1~2일 늦게 바뀌는데 하루 4번 기록마다 같은 기간을 다시 받아 기록 1회가 6분을 넘겼음.
  // 그날 첫 기록이 끝까지 받으면 YTA_DAY = 오늘 → 12·16·20시 기록은 건너뜀. 공개 상태는 1시간마다 스토리 실행이 따로 갱신함
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('YTA_DAY') === today) { logs.push([new Date(), '유튜브 추가 수집', 0, '건너뜀: 오늘 이미 받음(분석 값은 1~2일 늦게 바뀜, 공개 상태는 1시간마다 갱신)']); return; }
  const parts = [];
  let bad = 0;
  const run = (name, fn) => { try { parts.push(name + ' ' + fn()); } catch (e) { bad++; parts.push(name + ' 오류: ' + String(e.message).slice(0, 120)); } };
  run('공개 상태', () => '일부 공개·비공개 ' + ytaPrivacy_(ss, today) + '개(보드·메일에서 뺌)');
  run('채널 일별', () => ytaChannelDaily_(ss, today) + '일');
  run('시청자', () => { const a = ytaAudience_(ss, today, 2); return a.n + '줄' + (a.left ? '(지난달 ' + a.left + '개는 주간 수집에서)' : ''); });
  run('영상 분석', () => ytaVideoStats_(ss, today) + '개');
  run('최근 영상', () => { const r = ytaRecentVideos_(ss, today, false); return r.vids + '개(유입 ' + r.tr + '·검색어 ' + r.kw + '·댓글 ' + r.cm + ')'; });
  run('영상별 시청자(최근 30일 영상)', () => { const yday = shiftDate_(today, -1); return ytaVideoAud_(ss, ytaRecent_(30, today).filter(v => v.date <= yday), yday) + '개'; });
  run('노출·최종 화면(보고서 API)', () => ytrStep_(ss, 60 * 1000).text);
  run('유형 일별', () => ytaTypeDaily_(ss, today) + '줄');
  run('영상 추가 지표', () => ytaVideoMore_(ss, today) + '개');
  // 전체 기간 탭은 실패해도 다른 단계를 다시 돌리지 않음(bad에 안 셈)
  try { parts.push('전체 기간 ' + ytaLifetime_(ss, today) + '개'); } catch (e) { parts.push('전체 기간 오류: ' + String(e.message).slice(0, 120)); }
  if (!bad) props.setProperty('YTA_DAY', today);   // 오류가 있으면 다음 기록이 다시 받음
  logs.push([new Date(), '유튜브 추가 수집', 0, parts.join(' · ') + ytaFailText_()]);
}

// ───────── 인스타 게시물 추가 지표·접속 시간대·타 대학(igm) ─────────
//  · 「인스타 게시물 추가」: 게시물별 팔로우 유입·프로필 방문·상호작용, 릴스 평균·총 시청 시간(최근 30일은 매일, 전체는 월요일·처음)
//  · 「인스타 접속 시간대」: 팔로워가 접속한 시간대(월요일·처음, 지원 안 되면 로그에 남김)
//  · 「타대학 일별」·「타대학 게시물」: 타 대학 공개 계정의 팔로워·게시물 수와 최근 게시물 좋아요·댓글(조회수는 API가 주지 않음)
const IGM_BENCH = ['jbnu1947', 'wonkwang_univ', 'woosukuni'];
// 2026-11-16: total_views·total_likes·total_comments(광고 포함, 문서상 views·likes는 오가닉만)·reposts를 뒤에 더함. 안 주면 그 유형은 그 실행에서 다시 묻지 않음(bad)
const IGM_TOTAL = ['total_views', 'total_likes', 'total_comments', 'reposts'];
const IGM_METRICS = {
  REELS: ['total_interactions', 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time', 'profile_activity'].concat(IGM_TOTAL),
  FEED: ['total_interactions', 'profile_activity', 'follows', 'profile_visits'].concat(IGM_TOTAL), // follows·profile_visits는 메타가 주지 않으면 빈칸
};

function igmMedia_(ss, today, all, deadline, skip) {
  const now = today, rows = [], miss = [], bad = { REELS: [], FEED: [] };
  let stopped = false, k = 0, next = skip || 0; // k = 두 채널을 이어 센 순번, skip 앞은 지난 실행에서 받음
  igxChannels_().forEach(c => {
    const cut = all ? IG_CH[c.ch].from : shiftDate_(today, -30);
    const list = igMedia_(c.conf, c.user, 'id,timestamp,permalink,media_type,media_product_type', 100, cut);
    list.forEach(m => {
      if (k++ < (skip || 0)) return;
      if (stopped || (deadline && Date.now() > deadline)) { stopped = true; return; }
      next = k;
      const kind = m.media_product_type === 'REELS' ? 'REELS' : 'FEED';
      const want = IGM_METRICS[kind].filter(x => bad[kind].indexOf(x) < 0), mm = [];
      const v = want.length ? igxInsights_(c.conf, m.id, want, null, mm) : {};
      mm.forEach(x => { if (bad[kind].indexOf(x) < 0) bad[kind].push(x); if (miss.indexOf(x) < 0) miss.push(x); }); // 한 번 안 되면 같은 유형은 다시 묻지 않음
      const sec = x => x === undefined || x === '' ? '' : Math.round(Number(x) / 100) / 10; // ms → 초
      rows.push([c.ch, String(m.id), Utilities.formatDate(new Date(m.timestamp), TZ, 'yyyy-MM-dd HH:mm'), kind === 'REELS' ? '릴스' : (m.media_type === 'CAROUSEL_ALBUM' ? '캐러셀' : m.media_type === 'VIDEO' ? '영상' : '이미지'),
        m.permalink || '', ytaNum_(v.follows), ytaNum_(v.profile_visits), ytaNum_(v.profile_activity), ytaNum_(v.total_interactions), sec(v.ig_reels_avg_watch_time), sec(v.ig_reels_video_view_total_time), now].concat(IGM_TOTAL.map(x => ytaNum_(v[x]))));
    });
  });
  if (rows.length) igxUpsert_(ss, '인스타 게시물 추가', ['채널', '게시물 ID', '게시 시각', '유형', '링크', '팔로우 유입', '프로필 방문', '프로필 활동', '상호작용', '릴스 평균 시청(초)', '릴스 총 시청(초)', '기록일', '조회(광고 포함)', '좋아요(광고 포함)', '댓글(광고 포함)', '리포스트'], [0, 1], rows);
  // 2026-11-07: J·K열이 날짜 서식이면 getValues가 Date를 줘 총 시청이 조 단위로 읽힘 → 숫자 서식으로 고정(값은 그대로)
  if (rows.length) { const igmS = ss.getSheetByName('인스타 게시물 추가'); igmS.getRange(2, 10, igmS.getLastRow() - 1, 2).setNumberFormat('0.0');
    // 2026-12-13: M~P열(광고 포함 조회·좋아요·댓글·리포스트)도 일부 줄이 날짜 서식으로 보였음 → 정수 서식으로 고정(값은 그대로)
    if (igmS.getLastColumn() >= 16) igmS.getRange(2, 13, igmS.getLastRow() - 1, 4).setNumberFormat('0'); }
  return { n: rows.length, miss: miss, stopped: stopped, next: next, total: k };
}

function igmOnline_(ss, today) {
  const rows = [];
  igxChannels_().forEach(c => {
    const d = igxGet_(c.conf, c.user + '/insights', { metric: 'online_followers', period: 'lifetime' }).data || [];
    const vals = (d[0] && d[0].values) || [];
    const last = vals[vals.length - 1];
    if (last && last.value) Object.keys(last.value).forEach(h => rows.push([today, c.ch, Number(h), last.value[h]]));
  });
  if (!rows.length) throw new Error('메타가 빈 값을 줌(지원 중단으로 보임)');
  igxUpsert_(ss, '인스타 접속 시간대', ['기록일', '채널', '시(0~23, 메타 기준)', '접속 팔로워'], [0, 1, 2], rows);
  return rows.length;
}

// 타 대학 공개 계정(business_discovery): 팔로워·게시물 수 + 게시물(최신순, since 이전 게시물이 나오거나 maxPage쪽까지)
// 같은 실행 안에서는 한 번만 받음(원본 읽기의 benchOverlay_와 igm 단계가 같이 씀)
const BENCH_API_ = {};
function benchFetch_(u, since, maxPage) {
  const ck = u + '|' + since;
  if (BENCH_API_[ck]) return BENCH_API_[ck];
  const c = igxChannels_().filter(x => x.ch === '인스타그램')[0] || igxChannels_()[0];
  if (!c) throw new Error('META_TOKEN 또는 IG_API 꺼짐');
  const mf = '{id,timestamp,media_type,media_product_type,permalink,caption,like_count,comments_count}';
  let b = null, after = '';
  const media = [];
  for (let page = 0; page < maxPage; page++) {
    const r = igxGet_(c.conf, c.user, { fields: 'business_discovery.username(' + u + '){followers_count,media_count,media' + (after ? '.after(' + after + ')' : '') + '.limit(50)' + mf + '}' }).business_discovery;
    if (!b) b = r;
    const d = (r.media && r.media.data) || [];
    let old = false;
    d.forEach(m => { const date = Utilities.formatDate(new Date(m.timestamp), TZ, 'yyyy-MM-dd'); if (date >= since) media.push({ m: m, date: date }); else old = true; });
    after = !old && d.length && r.media.paging && r.media.paging.cursors ? r.media.paging.cursors.after || '' : '';
    if (!after) break;
  }
  return (BENCH_API_[ck] = { followers: b.followers_count, count: b.media_count, media: media });
}
const benchType_ = m => m.media_product_type === 'REELS' ? '릴스' : (m.media_type === 'CAROUSEL_ALBUM' ? '캐러셀' : m.media_type === 'VIDEO' ? '영상' : '이미지');

// 원본 읽기 때 타 대학(공개 원본, Supermetrics 월요일 갱신) 게시물의 좋아요·댓글을 API 값으로 덮고, 원본에 없는 최근 게시물을 더한다 (2026-10-20)
//  · 그래야 화~일 임시 기록도 값이 바뀌어 「원본 미갱신」으로 빠지지 않음. 조회(릴스 재생)는 API가 주지 않아 원본 값 유지
//  · 게시물 연결은 igMatch_(캡션 앞 30자 + 날짜 ±1일). IG_API = on이고 META_TOKEN이 있을 때만, 실패하면 원본 값 그대로
const BENCH_API_LOG_ = { n: 0, msg: '' };
// 이번 실행에서 business_discovery로 좋아요·댓글을 받은 타 대학 계정 → 하루 사이 값이 그대로여도 「원본 미갱신」이 아님(2026-11-10 우석대 밤사이 12시간 0/96 거짓 알림)
const BENCH_API_OK_ = {};
function benchOverlay_(out, today, cutoff) {
  if (PropertiesService.getScriptProperties().getProperty('IG_API') !== 'on') return;
  const since = cutoff || shiftDate_(today, -BENCH_DAYS), recent = shiftDate_(today, -IG_NEW_DAYS);
  const parts = [];
  let total = 0;
  IGM_BENCH.forEach(u => {
    const chName = BENCH_PREFIX + u;
    const ch = out[chName];
    if (!ch) return; // 원본에 없는 학교는 건드리지 않음
    try {
      const api = benchFetch_(u, since, 6);
      const media = api.media.map(x => ({ id: String(x.m.id), date: x.date, caption: String(x.m.caption || ''), product: String(x.m.media_product_type || ''), m: x.m }));
      const mt = smOff_() ? igMatchKeyed_(ch, media, chName, today) : igMatch_(ch, media);
      let upd = 0, add = 0;
      media.forEach(x => {
        const k = mt.byId[x.id];
        if (k) {
          if (ch[k].baseOnly) { ch[k].full = x.caption; delete ch[k].baseOnly; }
          ch[k].likes = Number(x.m.like_count) || 0;
          ch[k].comments = Number(x.m.comments_count) || 0;
          if (x.m.permalink) ch[k].url = x.m.permalink;
          upd++;
        } else if (x.date >= recent) {
          const key = capKey_(x.date, x.caption);
          if (!key || ch[key]) return;
          ch[key] = { date: x.date, title: cut_(x.caption.replace(/\s+/g, ' ').trim(), 80), url: x.m.permalink || '', full: x.caption, desc: '',
            views: '', likes: Number(x.m.like_count) || 0, comments: Number(x.m.comments_count) || 0, shares: '', saves: '', reach: '', engaged: '', avgSec: '',
            lengthSec: '', type: typeLabel_(x.product, String(x.m.media_type || '')) };
          add++;
        }
      });
      total += upd + add;
      let rv = 0;
      if (smOff_()) {
        const hv = hreelViews_();
        Object.keys(ch).forEach(k => { const v = hv[igShort_(ch[k].url)]; if (v != null && v > (Number(ch[k].views) || 0)) { ch[k].views = v; rv++; } });
      }
      BENCH_API_OK_[u] = 1;
      parts.push(u + ' 갱신 ' + upd + '·새 ' + add + (mt.amb ? '·겹침 ' + mt.amb : '') + (rv ? '·릴스 조회 ' + rv : ''));
    } catch (e) { parts.push(u + ' 오류(' + srcKeep_() + '): ' + String(e.message).slice(0, 80)); }
  });
  BENCH_API_LOG_.n = total;
  BENCH_API_LOG_.msg = parts.join(' · ');
}

function igmBench_(ss, today) {
  const c = igxChannels_().filter(x => x.ch === '인스타그램')[0] || igxChannels_()[0];
  if (!c) return { acc: 0, posts: 0 };
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const acc = [], posts = [];
  IGM_BENCH.forEach(u => {
    try {
      // 원본 읽기(benchOverlay_)에서 받은 것이 있으면 그 앞 50개를 씀(예전과 같은 범위)
      const hit = Object.keys(BENCH_API_).filter(k => k.indexOf(u + '|') === 0)[0];
      const b = hit ? BENCH_API_[hit] : benchFetch_(u, '2000-01-01', 1);
      acc.push([today, u, b.followers, b.count, now]);
      b.media.slice(0, 50).forEach(x => posts.push([u, String(x.m.id), x.date, benchType_(x.m),
        x.m.permalink || '', String(x.m.caption || '').replace(/\s+/g, ' ').slice(0, 60), ytaNum_(x.m.like_count), ytaNum_(x.m.comments_count), today]));
    } catch (e) { acc.push([today, u, '', '', now + ' 오류: ' + String(e.message).slice(0, 80)]); }
  });
  igxUpsert_(ss, '타대학 일별', ['날짜', '계정', '팔로워', '게시물 수', '기록 시각'], [0, 1], acc);
  if (posts.length) igxUpsert_(ss, '타대학 게시물', ['계정', '게시물 ID', '게시일', '유형', '링크', '캡션 앞부분', '좋아요', '댓글', '기록일'], [0, 1], posts);
  return { acc: acc.length, posts: posts.length };
}

// 매일 기록 단계(igm): 최근 30일 게시물 추가 지표 + 타 대학
function igmStep_(ss, today, logs) {
  if (!igxChannels_().length) { logs.push([new Date(), '인스타 게시물 추가', 0, '건너뜀: META_TOKEN 또는 IG_API 꺼짐']); return; }
  const parts = [], miss = [];
  try { const m = igmMedia_(ss, today, false, Date.now() + 90 * 1000); parts.push('게시물 ' + m.n + '개(최근 30일)'); miss.push.apply(miss, m.miss); } catch (e) { parts.push('게시물 오류: ' + String(e.message).slice(0, 120)); }
  try { const x = igmMediaMore_(ss, today, false, Date.now() + 60 * 1000); parts.push('게시물 세부 ' + x.n + '줄'); miss.push.apply(miss, x.miss); } catch (e) { parts.push('게시물 세부 오류: ' + String(e.message).slice(0, 120)); }
  try { const b = igmBench_(ss, today); parts.push('타 대학 ' + b.acc + '곳·게시물 ' + b.posts + '개'); } catch (e) { parts.push('타 대학 오류: ' + String(e.message).slice(0, 120)); }
  logs.push([new Date(), '인스타 게시물 추가', 0, parts.join(' · ') + (miss.length ? ' · 받지 못한 지표: ' + Array.from(new Set(miss)).join(', ') : '')]);
}

// ───────── 유튜브 보고서 API(ytr): 노출 수·노출 클릭률·최종 화면 클릭 (2026-10-20) ─────────
//  분석 API에는 없는 값이라 보고서 API로 받는다. 처음 한 번 보고서 작업(job)을 등록하면 유튜브가 날짜마다 CSV를 하나씩 만들어 둠
//  (첫 파일은 하루이틀 뒤, 등록 전 30일 치도 만들어 줌. 파일은 60일(과거 치는 30일) 뒤 사라지므로 매일 받아 쌓는다)
//  · 「유튜브 노출」      : 날짜·영상별 썸네일 노출 수·노출 클릭률
//  · 「유튜브 노출 경로」 : 날짜·영상·유입 경로별 노출 수·노출 클릭률(세부 경로·기기·OS는 합침)
//  · 「유튜브 최종 화면」 : 날짜·영상·요소 종류별 최종 화면 노출·클릭
//  노출 클릭률은 유튜브가 준 값 그대로(합칠 때는 노출 가중 평균). 진행: YTR_JOBS(보고서 종류 → job ID), YTR_AFTER_<종류>(마지막으로 받은 파일 생성 시각)
const YTR_API = 'https://youtubereporting.googleapis.com/v1/';
const YTR_TYPES = [
  { re: /^channel_reach_basic_a\d+$/, sheet: '유튜브 노출', keys: ['video_id'], cols: ['video_thumbnail_impressions', 'video_thumbnail_impressions_ctr'],
    head: ['날짜', '영상 ID', '노출', '노출 클릭률', '기록일'] },
  { re: /^channel_reach_combined_a\d+$/, sheet: '유튜브 노출 경로', keys: ['video_id', 'traffic_source_type'], cols: ['video_thumbnail_impressions', 'video_thumbnail_impressions_ctr'],
    head: ['날짜', '영상 ID', '유입 경로', '노출', '노출 클릭률', '기록일'] },
  { re: /^channel_end_screens_a\d+$/, sheet: '유튜브 최종 화면', keys: ['video_id', 'end_screen_element_type'], cols: ['end_screen_element_impressions', 'end_screen_element_clicks'],
    head: ['날짜', '영상 ID', '요소 종류', '노출', '클릭', '기록일'] },
  // 2026-11-16 담당자 「순서대로 진행」: 분석 API 유입 세부를 대신하는 보고서. 원본은 영상·날짜·경로·세부·기기 등이 모두 나뉘어 하루 수천 줄이 될 수 있어
  // 세부가 의미 있는 경로(추천 영상·외부·재생목록·알림·기타 유튜브)만, 날짜·영상·경로마다 조회 상위 5개 세부만 남김. 검색어는 「유튜브 검색어」가 따로 받음
  { re: /^channel_traffic_source_ad+$/, sheet: '유튜브 유입 세부(보고서)', keys: ['video_id', 'traffic_source_type', 'traffic_source_detail'], cols: ['views', 'watch_time_minutes'],
    head: ['날짜', '영상 ID', '유입 경로', '세부', '조회', '시청 시간(분)', '기록일'], srcKeep: [7, 8, 9, 14, 17], top: 5 },
];
const YTR_TRAFFIC = { 0: '직접·알 수 없음', 1: '광고', 3: '탐색(홈 등)', 4: '채널 페이지', 5: '유튜브 검색', 7: '추천 영상', 8: '기타 유튜브', 9: '외부',
  11: '카드·주석', 14: '재생목록', 17: '알림', 18: '재생목록 페이지', 20: '최종 화면', 23: '스토리', 24: '쇼츠 피드', 25: '상품 페이지', 26: '해시태그',
  27: '사운드 페이지', 28: '라이브 이동', 29: '팟캐스트', 30: '리믹스', 31: '라이브 피드', 32: '관련 쇼츠' };
const YTR_END = { 501: '영상', 502: '재생목록', 503: '웹사이트', 504: '채널', 505: '구독', 506: '연결', 507: '크라우드펀딩', 508: '상품', 509: '최근 업로드', 510: '시청자 맞춤' };

function ytrFetch_(url, opt) {
  const res = UrlFetchApp.fetch(url, Object.assign({ headers: { Authorization: 'Bearer ' + ytBrandToken_() }, muteHttpExceptions: true }, opt || {}));
  const code = res.getResponseCode(), t = res.getContentText();
  if (code >= 300) { let m = t; try { m = JSON.parse(t).error.message; } catch (e) {} throw new Error('HTTP ' + code + ' ' + String(m).slice(0, 160)); }
  return t;
}
// 보고서 작업이 없으면 등록. 반환: [{type(설정), typeId, jobId}]
function ytrJobs_() {
  const p = PropertiesService.getScriptProperties();
  const types = (JSON.parse(ytrFetch_(YTR_API + 'reportTypes')).reportTypes || []).map(x => x.id);
  const have = {};
  (JSON.parse(ytrFetch_(YTR_API + 'jobs')).jobs || []).forEach(j => { have[j.reportTypeId] = j.id; });
  const out = [];
  YTR_TYPES.forEach(t => {
    const id = types.filter(x => t.re.test(x)).sort().pop(); // 같은 보고서의 새 판(a1 → a2)이 있으면 새 것
    if (!id) return;
    if (!have[id]) have[id] = JSON.parse(ytrFetch_(YTR_API + 'jobs', { method: 'post', contentType: 'application/json', payload: JSON.stringify({ reportTypeId: id, name: 'sns-board ' + id }) })).id;
    out.push({ type: t, typeId: id, jobId: have[id] });
  });
  p.setProperty('YTR_JOBS', JSON.stringify(out.map(x => [x.typeId, x.jobId])));
  return out;
}
// CSV → 날짜·키별로 합친 행([날짜, 키..., 값..., 기록일])
function ytrRows_(t, csv, now) {
  const a = Utilities.parseCsv(csv);
  if (a.length < 2) return [];
  const h = a[0], at = n => h.indexOf(n);
  const ki = t.keys.map(at), ci = t.cols.map(at), di = at('date');
  if (di < 0 || ki.some(i => i < 0) || ci.some(i => i < 0)) throw new Error(t.sheet + ' 열 구성이 다름: ' + h.join(','));
  const ctr = t.cols[1].indexOf('_ctr') >= 0, g = {};
  a.slice(1).forEach(r => {
    if (t.srcKeep && (t.srcKeep.indexOf(Number(r[ki[1]])) < 0 || !String(r[ki[2]] || '').trim())) return;
    const d = String(r[di]), day = d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8);
    const k = [day].concat(ki.map(i => r[i])).join('§');
    const o = g[k] || (g[k] = { day: day, keys: ki.map(i => r[i]), v0: 0, v1: 0 });
    const v0 = Number(r[ci[0]]) || 0, v1 = Number(r[ci[1]]) || 0;
    o.v0 += v0; o.v1 += ctr ? v0 * v1 : v1; // 클릭률은 노출 가중 합 → 마지막에 나눔
  });
  let ks = Object.keys(g);
  if (t.top) { // 날짜·앞 두 키(영상·경로)마다 첫 값(조회) 상위 t.top개만
    const grp = {};
    ks.forEach(k => { const o = g[k], gk = o.day + '§' + o.keys[0] + '§' + o.keys[1]; (grp[gk] = grp[gk] || []).push(k); });
    ks = [].concat.apply([], Object.keys(grp).map(gk => grp[gk].sort((x, y) => g[y].v0 - g[x].v0).slice(0, t.top)));
  }
  return ks.map(k => {
    const o = g[k];
    const keys = o.keys.map((x, i) => t.keys[i] === 'traffic_source_type' ? (YTR_TRAFFIC[x] || '코드 ' + x) : t.keys[i] === 'end_screen_element_type' ? (YTR_END[x] || '코드 ' + x) : x);
    return [o.day].concat(keys, [o.v0, ctr ? (o.v0 ? Math.round(o.v1 / o.v0 * 1e6) / 1e6 : '') : o.v1, now]);
  });
}
// 날짜 단위로 바꿔 씀: 같은 날짜 줄이 있으면 지우고(다시 만든 보고서) 끝에 덧붙임. 첫 열은 날짜
function ytrPut_(ss, name, head, rows) {
  if (!rows.length) return 0;
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  const days = {}; rows.forEach(r => { days[r[0]] = 1; });
  if (sh.getLastRow() > 1) {
    const col = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
    for (let i = col.length - 1; i >= 0;) { // 아래에서부터 이어진 묶음째 지움
      if (!days[col[i][0]]) { i--; continue; }
      let j = i; while (j > 0 && days[col[j - 1][0]]) j--;
      sh.deleteRows(j + 2, i - j + 1); i = j - 1;
    }
  }
  const at = sh.getLastRow() + 1;
  sh.getRange(at, 1, rows.length, 2).setNumberFormat('@');
  sh.getRange(at, 1, rows.length, head.length).setValues(rows);
  return rows.length;
}
// 새로 생긴 보고서 파일을 받아 쌓음. budget(ms) 안에서만, 남은 것은 다음 실행에서
function ytrStep_(ss, budget) {
  const p = PropertiesService.getScriptProperties(), end = Date.now() + budget, now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const jobs = ytrJobs_(), parts = [];
  let left = 0;
  jobs.forEach(j => {
    const kAfter = 'YTR_AFTER_' + j.typeId;
    let after = p.getProperty(kAfter) || '', list = [], tok = '';
    for (let i = 0; i < 20; i++) {
      const r = JSON.parse(ytrFetch_(YTR_API + 'jobs/' + j.jobId + '/reports?pageSize=100' + (after ? '&createdAfter=' + encodeURIComponent(after) : '') + (tok ? '&pageToken=' + tok : '')));
      list = list.concat(r.reports || []); tok = r.nextPageToken || ''; if (!tok) break;
    }
    list.sort((a, b) => (a.createTime < b.createTime ? -1 : 1)); // 오래된 파일부터(같은 날짜를 다시 만든 파일이 나중에 덮어쓰게)
    let n = 0, rows = 0;
    for (const r of list) {
      if (Date.now() > end) { left += list.length - n; break; }
      rows += ytrPut_(ss, j.type.sheet, j.type.head, ytrRows_(j.type, ytrFetch_(r.downloadUrl), now));
      p.setProperty(kAfter, r.createTime); n++;
    }
    parts.push(j.type.sheet.replace('유튜브 ', '') + ' 파일 ' + n + '개·' + rows + '줄');
  });
  if (!jobs.length) parts.push('보고서 종류를 찾지 못함');
  return { text: parts.join(', ') + (left ? '(남은 파일 ' + left + '개는 다음에)' : ''), left: left };
}

// ───────── 유튜브 영상별 시청자(구독 여부·연령·성별) (2026-10-20) ─────────
//  · 「유튜브 영상 구독 여부」: 영상별 구독자/비구독자 조회·시청 시간
//  · 「유튜브 영상 시청자」   : 영상별 연령·성별 비율(%) — 조회가 적으면 유튜브가 값을 주지 않음
const YTA_VSUB_HEAD = ['영상 ID', '제목', '게시일', '구분', '조회', '시청 시간(분)', '기록일'];
const YTA_VAGE_HEAD = ['영상 ID', '제목', '게시일', '연령', '성별', '비율(%)', '기록일'];
function ytaVideoAudRows_(v, yday, now) {
  const o = { sub: [], age: [] };
  try { ytaReport_({ startDate: v.date, endDate: yday, dimensions: 'subscribedStatus', metrics: 'views,estimatedMinutesWatched', filters: 'video==' + v.id })
    .forEach(r => o.sub.push([v.id, v.title, v.date, r.subscribedStatus === 'SUBSCRIBED' ? '구독자' : '비구독자', r.views, r.estimatedMinutesWatched, now])); } catch (e) { ytaFail_('영상 구독 여부'); }
  try { ytaReport_({ startDate: v.date, endDate: yday, dimensions: 'ageGroup,gender', metrics: 'viewerPercentage', filters: 'video==' + v.id })
    .forEach(r => o.age.push([v.id, v.title, v.date, String(r.ageGroup).replace('age', ''), r.gender === 'female' ? '여' : r.gender === 'male' ? '남' : r.gender, r.viewerPercentage, now])); } catch (e) { ytaFail_('영상 연령·성별'); }
  if (!o.sub.length) o.sub.push([v.id, v.title, v.date, '(조회 없음)', 0, 0, now]); // 받은 영상 표시(과거 채우기가 다시 묻지 않게)
  return o;
}
function ytaVideoAud_(ss, vids, yday, deadline) {
  const now = shiftDate_(yday, 1), sub = [], age = [], ids = [];
  for (let i = 0; i < vids.length && (!deadline || Date.now() < deadline); i++) {
    const o = ytaVideoAudRows_(vids[i], yday, now); ids.push(vids[i].id); sub.push.apply(sub, o.sub); age.push.apply(age, o.age);
  }
  if (ids.length) { ytaReplaceSome_(ss, '유튜브 영상 구독 여부', YTA_VSUB_HEAD, ids, sub); ytaReplaceSome_(ss, '유튜브 영상 시청자', YTA_VAGE_HEAD, ids, age); }
  return ids.length;
}

// ───────── 인스타 도달·조회의 팔로워/비팔로워 구분 (2026-10-20) ─────────
//  · 「인스타 팔로워 구분」: 채널·날짜별 팔로워/비팔로워 도달·조회(계정 단위. 게시물별 구분은 메타가 주지 않음)
const IGX_FT_SHEET = '인스타 팔로워 구분';
const IGX_FT_HEAD = ['채널', '날짜', '도달 팔로워', '도달 비팔로워', '도달 알 수 없음', '조회 팔로워', '조회 비팔로워', '조회 알 수 없음', '기록 시각'];
function igxFollowType_(c, d, miss) {
  const unix = x => Math.floor(new Date(x + 'T00:00:00+09:00').getTime() / 1000);
  const out = [];
  ['reach', 'views'].forEach(m => {
    const v = { FOLLOWER: '', NON_FOLLOWER: '', UNKNOWN: '' };
    try {
      const r = igxGet_(c.conf, c.user + '/insights', { metric: m, period: 'day', metric_type: 'total_value', breakdown: 'follow_type', since: unix(d), until: unix(shiftDate_(d, 1)) }).data || [];
      ((r[0] && r[0].total_value && r[0].total_value.breakdowns && r[0].total_value.breakdowns[0] && r[0].total_value.breakdowns[0].results) || [])
        .forEach(x => { const k = String((x.dimension_values || [])[0] || 'UNKNOWN').toUpperCase(); v[k in v ? k : 'UNKNOWN'] = (Number(v[k in v ? k : 'UNKNOWN']) || 0) + (Number(x.value) || 0); });
    } catch (e) { if (miss.indexOf(m + '/follow_type') < 0) miss.push(m + '/follow_type'); }
    out.push(v.FOLLOWER, v.NON_FOLLOWER, v.UNKNOWN);
  });
  return out;
}
// 최근 3일(메타가 1~2일 늦게 확정)
function igxFollowTypeDays_(ss, today, days) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), rows = [], miss = [];
  igxChannels_().forEach(c => { for (let i = 1; i <= days; i++) { const d = shiftDate_(today, -i); rows.push([c.ch, d].concat(igxFollowType_(c, d, miss), [now])); } });
  igxUpsert_(ss, IGX_FT_SHEET, IGX_FT_HEAD, [0, 1], rows.filter(r => r.slice(2, 8).some(x => x !== '')));
  return { n: rows.length, miss: miss };
}

// ───────── 인스타 계정 일별 추가·게시물 세부·도달/반응한 사람 분포·댓글·태그된 게시물 (2026-10-20) ─────────
//  · 「인스타 계정 일별 추가」 : 채널·날짜·지표·구분·값(세로로 길게). 좋아요·댓글·공유·저장·답장·상호작용 합계, 팔로우/언팔로우,
//                               조회·도달·상호작용의 콘텐츠 유형별(릴스·게시물·스토리…), 프로필 버튼 누름 종류
//  · 「인스타 게시물 세부」    : 게시물별 프로필 활동 종류(링크·전화·길찾기…), 릴스 건너뛰기 비율·다른 앱 교차 조회(메타가 주는 것만)
//  · 「인스타 도달·반응 분포」 : 이번 달 도달한 사람/반응한 사람의 연령·성별·도시·국가(월요일)
//  · 「인스타 댓글」          : 게시물 댓글·답글 내용(작성자 이름은 저장하지 않음, 우리 계정이 단 답글만 표시) — 토큰에 instagram_manage_comments 필요
//  · 「인스타 태그된 게시물」  : 다른 계정이 우리 계정을 태그한 게시물 — 같은 권한 필요. 권한이 없으면 로그에 남기고 건너뜀
const IG_ALL_FROM = '2010-01-01'; // 「전체」 과거 채우기는 계정 첫 게시물부터
const IGX_MORE_SHEET = '인스타 계정 일별 추가';
const IGX_MORE_HEAD = ['채널', '날짜', '지표', '구분', '값', '기록 시각'];
const IGX_MORE_SUM = ['likes', 'comments', 'shares', 'saves', 'replies', 'total_interactions', 'reposts']; // reposts 2026-11-16
const IGX_MORE_BRK = [['follows_and_unfollows', 'follow_type'], ['views', 'media_product_type'], ['reach', 'media_product_type'],
  ['total_interactions', 'media_product_type'], ['profile_links_taps', 'contact_button_type']];
const IGX_KO = { reposts: '리포스트', likes: '좋아요', comments: '댓글', shares: '공유', saves: '저장', replies: '답장', total_interactions: '상호작용', follows_and_unfollows: '팔로우·언팔로우',
  views: '조회', reach: '도달', profile_links_taps: '프로필 버튼', profile_activity: '프로필 활동', reels_skip_rate: '릴스 건너뛰기 비율', crossposted_views: '교차 게시 조회',
  facebook_views: '페이스북 조회', reached_audience_demographics: '도달한 사람', engaged_audience_demographics: '반응한 사람' };
// 일별 하루치 행. 메타가 안 주는 지표는 miss에(한 번 실패한 것은 bad에 넣어 같은 실행에서 다시 묻지 않음)
function igxDayMore_(c, d, miss, bad, now) {
  const unix = x => Math.floor(new Date(x + 'T00:00:00+09:00').getTime() / 1000);
  const base = { period: 'day', metric_type: 'total_value', since: unix(d), until: unix(shiftDate_(d, 1)) }, rows = [];
  const want = IGX_MORE_SUM.filter(m => bad.indexOf(m) < 0), mm = [];
  if (want.length) {
    const v = igxInsights_(c.conf, c.user, want, base, mm);
    want.forEach(m => { if (v[m] !== undefined && v[m] !== '') rows.push([c.ch, d, IGX_KO[m], '전체', v[m], now]); });
  }
  IGX_MORE_BRK.forEach(x => {
    const k = x.join('/');
    if (bad.indexOf(k) >= 0) return;
    try {
      const r = igxGet_(c.conf, c.user + '/insights', Object.assign({ metric: x[0], breakdown: x[1] }, base)).data || [];
      ((r[0] && r[0].total_value && r[0].total_value.breakdowns && r[0].total_value.breakdowns[0] && r[0].total_value.breakdowns[0].results) || [])
        .forEach(y => {
          let g = String((y.dimension_values || [])[0] || '알 수 없음');
          if (x[0] === 'follows_and_unfollows') g = g === 'FOLLOWER' ? '팔로우' : g === 'NON_FOLLOWER' ? '언팔로우' : g;
          rows.push([c.ch, d, IGX_KO[x[0]], g, Number(y.value) || 0, now]);
        });
    } catch (e) { mm.push(k); }
  });
  mm.forEach(m => { if (bad.indexOf(m) < 0) bad.push(m); if (miss.indexOf(m) < 0) miss.push(m); });
  return rows;
}
function igxDayMoreDays_(ss, today, days) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), rows = [], miss = [], bad = [];
  igxChannels_().forEach(c => { for (let i = 1; i <= days; i++) rows.push.apply(rows, igxDayMore_(c, shiftDate_(today, -i), miss, bad, now)); });
  if (rows.length) igxUpsert_(ss, IGX_MORE_SHEET, IGX_MORE_HEAD, [0, 1, 2, 3], rows);
  return { n: rows.length, miss: miss };
}
// 이번 달 도달한 사람·반응한 사람 분포(월요일 또는 탭이 비어 있을 때). 표본이 적으면(반응 100명 미만 등) 메타가 빈 값을 줌
function igxReachedDemo_(ss, today) {
  const name = '인스타 도달·반응 분포', head = ['기록일', '채널', '지표', '구분', '항목', '사람 수'];
  const sh = ss.getSheetByName(name);
  if (sh && sh.getLastRow() > 1 && !isMonday_(today)) return { n: 0, skip: true, miss: [] };
  const rows = [], miss = [], KO = { age: '연령', gender: '성별', city: '도시', country: '국가' };
  igxChannels_().forEach(c => ['reached_audience_demographics', 'engaged_audience_demographics'].forEach(m => ['age', 'gender', 'city', 'country'].forEach(b => {
    try {
      const d = igxGet_(c.conf, c.user + '/insights', { metric: m, period: 'lifetime', timeframe: 'this_month', metric_type: 'total_value', breakdown: b }).data || [];
      ((d[0] && d[0].total_value && d[0].total_value.breakdowns && d[0].total_value.breakdowns[0] && d[0].total_value.breakdowns[0].results) || [])
        .forEach(x => rows.push([today, c.ch, IGX_KO[m], KO[b], String(x.dimension_values[0]), x.value]));
    } catch (e) { if (miss.indexOf(m + '/' + b) < 0) miss.push(m + '/' + b); }
  })));
  if (rows.length) igxUpsert_(ss, name, head, [0, 1, 2, 3, 4], rows);
  return { n: rows.length, miss: miss };
}
// 게시물 세부: 프로필 활동 종류 + 릴스 추가 지표
const IGM_MORE_REELS = ['reels_skip_rate', 'crossposted_views', 'facebook_views'];
// start: 이어서 할 순번(과거 채우기용). 반환 next = 다음 순번, total = 전체 게시물 수
function igmMediaMore_(ss, today, all, deadline, start) {
  const rows = [], miss = [], bad = [], list = [];
  igxChannels_().forEach(c => igMedia_(c.conf, c.user, 'id,timestamp,media_product_type', 100, all ? IG_ALL_FROM : shiftDate_(today, -30)).forEach(m => list.push({ c: c, m: m })));
  let i = start || 0;
  for (; i < list.length; i++) {
    if (deadline && Date.now() > deadline) break;
    {
      const c = list[i].c, m = list[i].m, id = String(m.id);
      if (bad.indexOf('profile_activity/action_type') < 0) {
        try {
          const r = igxGet_(c.conf, id + '/insights', { metric: 'profile_activity', breakdown: 'action_type', metric_type: 'total_value' }).data || [];
          ((r[0] && r[0].total_value && r[0].total_value.breakdowns && r[0].total_value.breakdowns[0] && r[0].total_value.breakdowns[0].results) || [])
            .forEach(y => rows.push([c.ch, id, IGX_KO.profile_activity, String((y.dimension_values || [])[0] || ''), Number(y.value) || 0, today]));
        } catch (e) { bad.push('profile_activity/action_type'); miss.push('profile_activity/action_type'); }
      }
      if (m.media_product_type === 'REELS') {
        const want = IGM_MORE_REELS.filter(x => bad.indexOf(x) < 0), mm = [];
        const v = want.length ? igxInsights_(c.conf, id, want, null, mm) : {};
        want.forEach(x => { if (v[x] !== undefined && v[x] !== '') rows.push([c.ch, id, IGX_KO[x], '전체', v[x], today]); });
        mm.forEach(x => { if (bad.indexOf(x) < 0) bad.push(x); if (miss.indexOf(x) < 0) miss.push(x); });
      }
    }
  }
  if (rows.length) igxUpsert_(ss, '인스타 게시물 세부', ['채널', '게시물 ID', '지표', '구분', '값', '기록일'], [0, 1, 2, 3], rows);
  return { n: rows.length, miss: miss, stopped: i < list.length, next: i, total: list.length };
}
// 댓글·답글: 최근 N일 게시물(all이면 전체). 권한이 없으면 첫 실패에서 멈추고 'perm' 표시
const IGC_HEAD = ['채널', '댓글 ID', '상위 댓글 ID', '게시물 ID', '작성 시각', '내용', '좋아요', '답글 수', '우리 계정 답글', '기록일'];
// from: 이 날 이후 게시물(없으면 채널 시작일부터), start: 이어서 할 순번. 반환 next·total
const IGC_PAGES = 60;
function igxComments_(ss, today, from, deadline, start, minCount) {
  const rows = [], list = [];
  let perm = false, posts = 0;
  const ts = x => Utilities.formatDate(new Date(x), TZ, 'yyyy-MM-dd HH:mm');
  igxChannels_().forEach(c => igMedia_(c.conf, c.user, 'id,timestamp,comments_count', 100, from || IG_CH[c.ch].from).filter(m => Number(m.comments_count) > (minCount || 0)).forEach(m => list.push({ c: c, m: m })));
  let i = start || 0;
  for (; i < list.length; i++) {
    if (deadline && Date.now() > deadline) break;
    {
      const c = list[i].c, m = list[i].m;
      let after = '';
      try {
        for (let p = 0; p < IGC_PAGES; p++) { // 2026-11-16: 10쪽(원댓글 500개)에서 멈춰 이벤트 게시물 4건이 잘렸음 → 60쪽
          const j = igxGet_(c.conf, m.id + '/comments', Object.assign({ fields: 'id,text,timestamp,like_count,replies.limit(50){id,text,timestamp,like_count,from}', limit: 50 }, after ? { after: after } : {}));
          (j.data || []).forEach(x => {
            const rp = (x.replies && x.replies.data) || [];
            rows.push([c.ch, String(x.id), '', String(m.id), ts(x.timestamp), String(x.text || '').slice(0, 500), Number(x.like_count) || 0, rp.length, rp.some(y => y.from && String(y.from.id) === String(c.user)) ? '예' : '', today]);
            rp.forEach(y => rows.push([c.ch, String(y.id), String(x.id), String(m.id), ts(y.timestamp), String(y.text || '').slice(0, 500), Number(y.like_count) || 0, '', y.from && String(y.from.id) === String(c.user) ? '예' : '', today]));
          });
          after = j.paging && j.paging.next && j.paging.cursors ? j.paging.cursors.after : '';
          if (!after) break;
        }
        posts++;
      } catch (e) {
        if (/code (10|200|3|190)\b/.test(e.message)) { perm = true; break; }
      }
    }
  }
  if (rows.length) igxUpsert_(ss, '인스타 댓글', IGC_HEAD, [0, 1], rows);
  return { n: rows.length, posts: posts, perm: perm, stopped: !perm && i < list.length, next: i, total: list.length };
}
function igxTags_(ss, today) {
  const rows = [];
  igxChannels_().forEach(c => {
    let after = '';
    for (let p = 0; p < 100; p++) {
      const j = igxGet_(c.conf, c.user + '/tags', Object.assign({ fields: 'id,username,timestamp,media_type,media_product_type,permalink,caption,like_count,comments_count', limit: 50 }, after ? { after: after } : {}));
      (j.data || []).forEach(m => rows.push([c.ch, String(m.id), m.username || '', Utilities.formatDate(new Date(m.timestamp), TZ, 'yyyy-MM-dd HH:mm'),
        m.media_product_type === 'REELS' ? '릴스' : (m.media_type === 'CAROUSEL_ALBUM' ? '캐러셀' : m.media_type === 'VIDEO' ? '영상' : '이미지'),
        m.permalink || '', String(m.caption || '').replace(/\s+/g, ' ').slice(0, 300), ytaNum_(m.like_count), ytaNum_(m.comments_count), today]));
      after = j.paging && j.paging.next && j.paging.cursors ? j.paging.cursors.after : '';
      if (!after) break;
    }
  });
  if (rows.length) igxUpsert_(ss, '인스타 태그된 게시물', ['채널', '게시물 ID', '올린 계정', '게시 시각', '유형', '링크', '캡션 앞부분', '좋아요', '댓글', '기록일'], [0, 1], rows);
  return rows.length;
}

// ───────── 유튜브 추가: 콘텐츠 유형 일별·영상 추가 지표·재생목록·유입 세부·답글 (2026-10-20) ─────────
//  · 「유튜브 유형 일별」   : 날짜·콘텐츠 유형(쇼츠·일반 영상·라이브)별 조회·시청 시간·구독 증가·좋아요·공유
//  · 「유튜브 영상 추가 지표」: 영상별 재생목록 추가·제거, 싫어요, 카드 노출·클릭
//  · 「유튜브 재생목록」     : 재생목록별 조회·시작 수·시청 시간(시리즈 성과)
//  · 「유튜브 유입 세부」    : 최근 90일 영상별 어떤 외부 사이트·어떤 추천 영상·어떤 재생목록에서 왔나(상위 10개씩, 월요일)
//  · 「유튜브 답글」        : 댓글에 달린 답글(작성자 이름은 저장하지 않음, 우리 채널 답글만 표시) — 댓글 응답률 계산용
const YTA_CTYPE = { SHORTS: '쇼츠', VIDEO_ON_DEMAND: '일반 영상', LIVE_STREAM: '라이브', STORY: '스토리', UNSPECIFIED: '알 수 없음' };
function ytaTypeDaily_(ss, today) {
  const name = '유튜브 유형 일별', sh = ss.getSheetByName(name);
  const from = (!sh || sh.getLastRow() < 2) ? YTA_HIST_START : shiftDate_(today, -7);
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const rows = ytaReport_({ startDate: from, endDate: today, dimensions: 'day,creatorContentType', sort: 'day',
    metrics: 'views,estimatedMinutesWatched,subscribersGained,likes,shares' })
    .map(r => [r.day, YTA_CTYPE[r.creatorContentType] || r.creatorContentType, r.views, r.estimatedMinutesWatched, r.subscribersGained, r.likes, r.shares, now]);
  igxUpsert_(ss, name, ['날짜', '콘텐츠 유형', '조회', '시청 시간(분)', '구독 증가', '좋아요', '공유', '기록 시각'], [0, 1], rows);
  return rows.length;
}
function ytaVideoMore_(ss, today) {
  const api = YT_API_ || null;
  let ids = api ? Object.keys(api.videos).filter(id => api.videos[id].date >= YT_PERIOD_START) : [];
  if (!ids.length) ids = ytaRecent_(1100, today).map(v => v.id);
  const o = {};
  for (let i = 0; i < ids.length; i += YT_BATCH) {
    const f = { startDate: YT_PERIOD_START, endDate: today, dimensions: 'video', filters: 'video==' + ids.slice(i, i + YT_BATCH).join(','), maxResults: 200 };
    try { ytaReport_(Object.assign({ metrics: 'videosAddedToPlaylists,videosRemovedFromPlaylists,dislikes' }, f)).forEach(r => { o[r.video] = Object.assign(o[r.video] || {}, r); }); } catch (e) { ytaFail_('재생목록 추가·싫어요'); }
    try { ytaReport_(Object.assign({ metrics: 'cardImpressions,cardClicks' }, f)).forEach(r => { o[r.video] = Object.assign(o[r.video] || {}, r); }); } catch (e) { ytaFail_('카드'); }
  }
  const now = shiftDate_(today, 0);
  const rows = Object.keys(o).map(id => { const r = o[id]; return [id, ytaNum_(r.videosAddedToPlaylists), ytaNum_(r.videosRemovedFromPlaylists), ytaNum_(r.dislikes), ytaNum_(r.cardImpressions), ytaNum_(r.cardClicks), now]; });
  if (rows.length) igxUpsert_(ss, '유튜브 영상 추가 지표', ['영상 ID', '재생목록 추가', '재생목록 제거', '싫어요', '카드 노출', '카드 클릭', '기록일'], [0], rows);
  return rows.length;
}
// 2017~2023 영상: 「유튜브 영상 분석」·「유튜브 영상 추가 지표」에 같은 형식으로 덧붙임(기간은 2017-01부터)
function ytaVideoOld_(ss, today) {
  const ids = ytaRecent_(YTA_ALL_DAYS, today).filter(v => v.date < YT_PERIOD_START).map(v => v.id);
  const a = [], o = {};
  for (let i = 0; i < ids.length; i += YT_BATCH) {
    const f = { startDate: YTA_HIST_START, endDate: today, dimensions: 'video', filters: 'video==' + ids.slice(i, i + YT_BATCH).join(','), maxResults: 200 };
    try { ytaReport_(Object.assign({ metrics: 'subscribersGained,subscribersLost,shares,averageViewPercentage,estimatedMinutesWatched' }, f))
      .forEach(r => a.push([r.video, r.subscribersGained, r.subscribersLost, r.shares, r.averageViewPercentage, r.estimatedMinutesWatched, today])); } catch (e) { ytaFail_('과거 영상 분석'); }
    try { ytaReport_(Object.assign({ metrics: 'videosAddedToPlaylists,videosRemovedFromPlaylists,dislikes' }, f)).forEach(r => { o[r.video] = Object.assign(o[r.video] || {}, r); }); } catch (e) { ytaFail_('과거 재생목록 추가·싫어요'); }
    try { ytaReport_(Object.assign({ metrics: 'cardImpressions,cardClicks' }, f)).forEach(r => { o[r.video] = Object.assign(o[r.video] || {}, r); }); } catch (e) { ytaFail_('과거 카드'); }
  }
  if (a.length) igxUpsert_(ss, '유튜브 영상 분석', ['영상 ID', '구독 증가', '구독 감소', '공유', '평균 시청률(%)', '시청 시간(분)', '기록일'], [0], a);
  const b = Object.keys(o).map(id => { const r = o[id]; return [id, ytaNum_(r.videosAddedToPlaylists), ytaNum_(r.videosRemovedFromPlaylists), ytaNum_(r.dislikes), ytaNum_(r.cardImpressions), ytaNum_(r.cardClicks), today]; });
  if (b.length) igxUpsert_(ss, '유튜브 영상 추가 지표', ['영상 ID', '재생목록 추가', '재생목록 제거', '싫어요', '카드 노출', '카드 클릭', '기록일'], [0], b);
  return a.length;
}
function ytaPlaylists_(ss, today) {
  const pl = {};
  let tok = '';
  for (let p = 0; p < 10; p++) {
    const r = ytaGet_('https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50' + (tok ? '&pageToken=' + tok : ''));
    (r.items || []).forEach(x => { pl[x.id] = { t: x.snippet.title, n: x.contentDetails.itemCount, d: Utilities.formatDate(new Date(x.snippet.publishedAt), TZ, 'yyyy-MM-dd') }; });
    tok = r.nextPageToken || ''; if (!tok) break;
  }
  const f = { startDate: YTA_HIST_START, endDate: today, dimensions: 'playlist', filters: 'isCurated==1', maxResults: 200, sort: '-playlistViews' };
  let st = [];
  const tries = ['playlistViews,playlistStarts,playlistEstimatedMinutesWatched,playlistAverageViewDuration,viewsPerPlaylistStart,averageTimeInPlaylist', 'playlistViews,playlistStarts,playlistEstimatedMinutesWatched', 'views,estimatedMinutesWatched'];
  for (const m of tries) { try { st = ytaReport_(Object.assign({}, f, { metrics: m, sort: '-' + m.split(',')[0] })); break; } catch (e) { if (m === tries[tries.length - 1]) throw e; } }
  const rows = st.map(r => [String(r.playlist), (pl[r.playlist] || {}).t || '', (pl[r.playlist] || {}).d || '', ytaNum_((pl[r.playlist] || {}).n),
    ytaNum_(r.playlistViews != null ? r.playlistViews : r.views), ytaNum_(r.playlistStarts), ytaNum_(r.playlistEstimatedMinutesWatched != null ? r.playlistEstimatedMinutesWatched : r.estimatedMinutesWatched),
    ytaNum_(r.playlistAverageViewDuration), ytaNum_(r.viewsPerPlaylistStart), ytaNum_(r.averageTimeInPlaylist), today]);
  igxUpsert_(ss, '유튜브 재생목록', ['재생목록 ID', '이름', '만든 날', '영상 수', '조회', '시작 수', '시청 시간(분)', '평균 시청(초)', '시작당 조회', '목록 안 평균 시간(분)', '기록일'], [0], rows);
  return rows.length;
}
function ytaTrafficDetail_(ss, today) {
  const yday = shiftDate_(today, -1), now = today, rows = [];
  const vids = ytaRecent_(YTA_RECENT_DAYS, today).filter(v => v.date <= yday);
  vids.forEach(v => ['EXT_URL', 'RELATED_VIDEO', 'NOTIFICATION'].forEach(t => {
    try { ytaReport_({ startDate: v.date, endDate: yday, dimensions: 'insightTrafficSourceDetail', metrics: 'views', filters: 'video==' + v.id + ';insightTrafficSourceType==' + t, sort: '-views', maxResults: 10 })
      .forEach(r => rows.push([v.id, v.title, YTA_TRAFFIC[t] || t, r.insightTrafficSourceDetail, r.views, now])); } catch (e) { ytaFail_('유입 세부'); }
  }));
  ytaReplaceSome_(ss, '유튜브 유입 세부', ['영상 ID', '제목', '유입 경로', '세부', '조회', '기록일'], vids.map(v => v.id), rows);
  return rows.length;
}
// 답글: ytaComments_가 모아 둔 것을 씀
let YTA_REPLIES_ = [], YTA_MYCH_ = null;
function ytaMyChannel_() {
  if (YTA_MYCH_ == null) { try { YTA_MYCH_ = ytaGet_('https://www.googleapis.com/youtube/v3/channels?part=id&mine=true').items[0].id; } catch (e) { YTA_MYCH_ = ''; } }
  return YTA_MYCH_;
}
function ytaFlushReplies_(ss) {
  if (!YTA_REPLIES_.length) return 0;
  const n = YTA_REPLIES_.length;
  igxUpsert_(ss, '유튜브 답글', ['답글 ID', '상위 댓글 ID', '영상 ID', '작성 시각', '내용', '좋아요', '우리 채널 답글', '기록일'], [0], YTA_REPLIES_);
  YTA_REPLIES_ = [];
  return n;
}

// 주간 수집(월요일 10시 트리거, 메뉴로도 실행): 무거운 것 — 시청 지속률·태그·재생목록·지난달 시청자 분포·인스타 전체 게시물·접속 시간대
// 매일 기록과 따로 돌려 한 실행이 6분 한도를 넘지 않게 함. 시간이 모자라면 남은 것은 다음 주에(또는 다시 실행하면) 이어서
// 2026-11-16 담당자 「진행」: 앞 단계(시청 지속률·태그)가 5분을 거의 다 써서 뒤 단계가 매주 「다음에」로 밀려 한 번도 안 돌았음
// → 못 돈 단계를 스크립트 속성 WEEKLY_LEFT에 남기고 1분 뒤 weeklyExtrasMore가 그 단계부터 이어서(한 주에 최대 WEEKLY_MAX_RUNS번).
//   이어서 실행은 따로 함수 이름을 써서 월요일 트리거(weeklyExtras)를 지우지 않음. 인스타 전체 게시물은 IGM_ALL_I에 어디까지 받았는지 남김
const WEEKLY_MAX_RUNS = 8;
function weeklyExtras() { weeklyRun_(false); }
function weeklyExtrasMore() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'weeklyExtrasMore').forEach(t => ScriptApp.deleteTrigger(t));
  weeklyRun_(true);
}
function weeklyRun_(more) {
  const t0 = Date.now(), deadline = t0 + 5 * 60 * 1000;
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const pp = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const steps = {};
  if (pp.getProperty('YT_REFRESH')) {
    steps['시청 지속률'] = () => ytaRecentVideos_(ss, today, true).ret + '줄';
    steps['태그·재생목록'] = () => ytaVideoInfo_(ss, today) + '개';
    steps['재생목록 성과'] = () => ytaPlaylists_(ss, today) + '개';
    steps['유입 세부'] = () => ytaTrafficDetail_(ss, today) + '줄';
    steps['영상별 시청자(최근 90일 영상)'] = () => { const yday = shiftDate_(today, -1); return ytaVideoAud_(ss, ytaRecent_(YTA_RECENT_DAYS, today).filter(v => v.date <= yday), yday, deadline - 60 * 1000) + '개'; };
    steps['공유 앱(최근 90일 영상)'] = () => { const r = ytaShares_(ss, ytaRecent_(YTA_RECENT_DAYS, today).filter(v => v.date < today), Date.now(), 90 * 1000); return r.n + '줄' + (r.err ? '(오류 ' + r.err + ')' : r.next < r.total ? '(' + r.next + '/' + r.total + '개)' : ''); };
    steps['지난달 시청자'] = () => { const a = ytaAudience_(ss, today, YTA_MONTHS_PER_RUN); return a.months + '달' + (a.left ? '(남은 ' + a.left + '달)' : ''); };
  }
  if (igxChannels_().length) {
    steps['인스타 접속 시간대'] = () => igmOnline_(ss, today) + '줄';
    steps['인스타 전체 게시물'] = () => {
      const m = igmMedia_(ss, today, true, deadline, Number(pp.getProperty('IGM_ALL_I') || 0));
      if (m.stopped) { pp.setProperty('IGM_ALL_I', String(m.next)); throw { again: true, text: m.n + '개(' + m.next + '/' + m.total + '번째까지 — 이어서)' }; }
      pp.deleteProperty('IGM_ALL_I');
      return m.n + '개' + (m.miss.length ? '(받지 못한 지표: ' + m.miss.join(', ') + ')' : '');
    };
  }
  const all = Object.keys(steps);
  let order = all, runs = 1;
  if (more) {
    try { order = JSON.parse(pp.getProperty('WEEKLY_LEFT') || '[]').filter(k => steps[k]); } catch (e) { order = []; }
    runs = Number(pp.getProperty('WEEKLY_RUNS') || 1) + 1;
    if (!order.length) return;
  } else pp.deleteProperty('IGM_ALL_I');
  const parts = [], left = [];
  order.forEach(k => {
    if (Date.now() > deadline - 60 * 1000) { left.push(k); return; }
    try { parts.push(k + ' ' + steps[k]()); } catch (e) {
      if (e && e.again) { parts.push(k + ' ' + e.text); left.push(k); } else parts.push(k + ' 오류: ' + String(e && e.message || e).slice(0, 120));
    }
  });
  if (left.length && runs < WEEKLY_MAX_RUNS) {
    pp.setProperty('WEEKLY_LEFT', JSON.stringify(left)); pp.setProperty('WEEKLY_RUNS', String(runs));
    ScriptApp.newTrigger('weeklyExtrasMore').timeBased().after(60 * 1000).create();
    parts.push('남은 단계 ' + left.join('·') + ' — 1분 뒤 이어서(' + runs + '번째 실행)');
  } else {
    pp.deleteProperty('WEEKLY_LEFT'); pp.deleteProperty('WEEKLY_RUNS');
    if (left.length) parts.push('남은 단계 ' + left.join('·') + ' — ' + WEEKLY_MAX_RUNS + '번 실행으로 멈춤, 다음 주에');
  }
  logRows_(ss, [[new Date(), '주간 추가 수집', 0, (more ? '(이어서) ' : '') + parts.join(' · ') + ytaFailText_() + ' — ' + Math.round((Date.now() - t0) / 1000) + '초']]);
  Logger.log(parts.join(' · '));
}
function ensureWeeklyTrigger_() {
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'weeklyExtras')) return;
  ScriptApp.newTrigger('weeklyExtras').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(10).inTimezone(TZ).create();
}
// 새벽 5시(2026-11-17): 유튜브 분석 매일 몫만 미리. 끝까지 받으면 YTA_DAY = 오늘이라 8시 기록의 yta 단계는 건너뜀(실패하면 8시가 다시 받음)
function dawnExtras() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const logs = [], t0 = Date.now();
  try { ytaStep_(ss, today, logs); } catch (e) { logs.push([new Date(), '유튜브 추가 수집', 0, '오류: ' + e.message]); }
  logs.forEach(l => { l[3] = '(새벽 5시) ' + l[3] + ' — ' + Math.round((Date.now() - t0) / 1000) + '초'; });
  logRows_(ss, logs);
}
// 편집기·메뉴에서 바로 한 번: 매일 몫(유튜브·인스타 추가)
function collectMoreNow() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const logs = [];
  ytaStep_(ss, today, logs);
  igmStep_(ss, today, logs);
  logRows_(ss, logs);
  logs.forEach(l => Logger.log(l[3]));
}

// ───────── 과거 채우기(backfillExtras): 메뉴로 여러 번 실행, 한 번에 5분까지 하고 다음 실행에서 이어서 ─────────
//  ① 유튜브 시청자 분포: 아직 없는 지난달(2024-01~)
//  ② 유튜브 2024-01 이후 영상의 유입 경로·검색어·시청 지속률·댓글(최근 90일 영상은 매일·주간 수집이 맡음)
//  ③ 인스타 계정 일별 도달·조회·프로필 방문·링크 클릭·참여 계정(하루씩, API가 주는 데까지 — 보통 2년 안팎)
// 진행 상황은 스크립트 속성 BACKFILL_DONE(끝난 항목)·BACKFILL_IG_DAY(인스타 다음에 받을 날짜)에 둠
function backfillExtras() {
  try { ensureTriggers_(); } catch (e) {}
  try { logMirror_(); } catch (e) {}
  try { const pp = PropertiesService.getScriptProperties(); if (COLLAB_SEED.some(r => String(pp.getProperty('COLLAB_SEEDED') || '').indexOf(igShort_(r[0])) < 0)) { const s1 = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID); logRows_(s1, [[new Date(), COLLAB_SHEET, collabStep_(s1), '처음 채움(담당자가 알려 준 게시물)']]); } } catch (e) {}
  const t0 = Date.now(), deadline = t0 + 5 * 60 * 1000;
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const p = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), yday = shiftDate_(today, -1);
  const done = JSON.parse(p.getProperty('BACKFILL_DONE') || '{}');
  const parts = [];
  const left = () => deadline - Date.now();

  // ① 시청자 분포(달마다 5질의)
  if (!done.aud2 && p.getProperty('YT_REFRESH')) {
    let n = 0, rest = 0;
    while (left() > 90 * 1000) { const a = ytaAudience_(ss, today, 1); n += a.months; rest = a.left; if (!a.months || !rest) break; }
    if (!rest) done.aud2 = 1;
    parts.push('유튜브 시청자 ' + n + '달 추가' + (rest ? '(남은 ' + rest + '달)' : '(완료)'));
  }
  // ② 영상별 유입 경로·검색어·지속률·댓글
  if (!done.vid2 && p.getProperty('YT_REFRESH') && left() > 90 * 1000) {
    const sh = ss.getSheetByName('유튜브 유입 경로');
    const have = {};
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(r => { have[r[0]] = 1; });
    const cut = shiftDate_(today, -YTA_RECENT_DAYS);
    const todo = ytaRecent_(YTA_ALL_DAYS, today).filter(v => v.date >= YTA_HIST_START && v.date < cut && !have[v.id]);
    const now = today, tr = [], kw = [], ret = [], cm = [], ids = [];
    for (let i = 0; i < todo.length && left() > 60 * 1000; i++) {
      const o = ytaVideoRows_(todo[i], yday, true, now);
      ids.push(todo[i].id);
      tr.push.apply(tr, o.tr.length ? o.tr : [[todo[i].id, todo[i].title, todo[i].date, '(조회 없음)', 0, 0, now]]); // 조회가 없는 영상도 「받음」 표시
      kw.push.apply(kw, o.kw); ret.push.apply(ret, o.ret); cm.push.apply(cm, o.cm);
    }
    if (ids.length) {
      ytaReplaceSome_(ss, '유튜브 유입 경로', YTA_TR_HEAD, ids, tr);
      ytaReplaceSome_(ss, '유튜브 검색어', YTA_KW_HEAD, ids, kw);
      ytaReplaceSome_(ss, '유튜브 시청 지속률', YTA_RET_HEAD, ids, ret);
      if (cm.length) igxUpsert_(ss, '유튜브 댓글', YTA_CM_HEAD, [0], cm); ytaFlushReplies_(ss);
    }
    const rest = todo.length - ids.length;
    if (!rest) done.vid2 = 1;
    parts.push('유튜브 과거 영상 ' + ids.length + '개(유입 ' + tr.length + '·검색어 ' + kw.length + '·지속률 ' + ret.length + '·댓글 ' + cm.length + ')' + (rest ? '(남은 ' + rest + '개)' : '(완료)'));
  }
  // ③ 인스타 계정 일별(하루씩 거꾸로)
  if (!done.ig && left() > 60 * 1000) {
    const chans = igxChannels_();
    if (chans.length) {
      const unix = d => Math.floor(new Date(d + 'T00:00:00+09:00').getTime() / 1000);
      let d = p.getProperty('BACKFILL_IG_DAY') || shiftDate_(today, -2);
      const floor = shiftDate_(today, -760), rows = [], now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
      let n = 0, empty = 0, stop = false;
      while (!stop && d >= floor && left() > 30 * 1000) {
        let got = false;
        chans.forEach(c => {
          const v = igxInsights_(c.conf, c.user, IGX_DAY_M, { period: 'day', metric_type: 'total_value', since: unix(d), until: unix(shiftDate_(d, 1)) }, []);
          if (IGX_DAY_M.some(m => v[m] !== undefined && v[m] !== '')) { got = true; rows.push([c.ch, d, '', '', '', ''].concat(IGX_DAY_M.map(m => v[m] === undefined ? '' : v[m])).concat([now])); }
        });
        n++; empty = got ? 0 : empty + 1;
        if (empty >= 7) stop = true; // 7일 내리 빈 값이면 API 보관 기간 끝으로 봄
        d = shiftDate_(d, -1);
      }
      if (rows.length) igxAccountMerge_(ss, rows);
      p.setProperty('BACKFILL_IG_DAY', d);
      if (stop || d < floor) done.ig = 1;
      parts.push('인스타 계정 일별 ' + n + '일 거슬러 ' + rows.length + '줄' + (done.ig ? '(완료 — ' + shiftDate_(d, 1 + (stop ? 7 : 0)) + '까지 받음)' : '(다음은 ' + d + '부터)'));
    } else { done.ig = 1; parts.push('인스타 건너뜀(IG_API 꺼짐)'); }
  }
  // ④ 유튜브 댓글: 2024-01 이후 모든 영상을 처음부터 한 번 더(예전 방식은 0개로 쌓였음). 진행은 BACKFILL_CM_I(다음 순번)
  if (!done.cm2 && left() > 45 * 1000) {
    const vids = ytaRecent_(1100, today).filter(v => v.date >= YT_PERIOD_START);
    let i = Number(p.getProperty('BACKFILL_CM2_I') || 0); // 2차(원인 확인용으로 처음부터 다시)
    const cm = [];
    for (; i < vids.length && left() > 30 * 1000; i++) Array.prototype.push.apply(cm, ytaComments_(vids[i].id, today));
    if (cm.length) igxUpsert_(ss, '유튜브 댓글', YTA_CM_HEAD, [0], cm); ytaFlushReplies_(ss);
    p.setProperty('BACKFILL_CM2_I', String(i));
    if (i >= vids.length) done.cm2 = 1;
    parts.push('유튜브 댓글 ' + cm.length + '개' + (done.cm2 ? '(완료)' : '(영상 ' + (vids.length - i) + '개 남음)'));
  }
  // ⑤ 유튜브 채널 일별 2017~2023(매일 수집은 2024-01부터)
  if (!done.chOld && p.getProperty('YT_REFRESH') && left() > 45 * 1000) {
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    const rows = ytaReport_({ startDate: YTA_HIST_START, endDate: shiftDate_(YT_PERIOD_START, -1), dimensions: 'day', sort: 'day',
      metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost,likes,comments,shares' })
      .map(r => [r.day, r.views, r.estimatedMinutesWatched, r.averageViewDuration, r.subscribersGained, r.subscribersLost, r.likes, r.comments, r.shares, now]);
    igxUpsert_(ss, '유튜브 채널 일별', ['날짜', '조회', '시청 시간(분)', '평균 시청(초)', '구독 증가', '구독 감소', '좋아요', '댓글', '공유', '기록 시각'], [0], rows);
    done.chOld = 1;
    parts.push('유튜브 채널 일별 2017~2023 ' + rows.length + '일');
  }
  // ⑥ 인스타 2024-12-27 이전 게시물(원본 시트 자동 수집 전): 조회·도달·좋아요·댓글·저장·공유를 「인스타 과거 게시물(API)」 탭에
  if (!done.igHist && left() > 60 * 1000) {
    const c = igxChannels_().filter(x => x.ch === '인스타그램')[0];
    if (!c) { done.igHist = 1; parts.push('인스타 과거 게시물 건너뜀(IG_API 꺼짐)'); }
    else {
      const head = ['게시물 ID', '게시 시각', '유형', '링크', '캡션 앞부분', '조회', '도달', '좋아요', '댓글', '저장', '공유', '상호작용', '기록일'];
      const sh = ss.getSheetByName('인스타 과거 게시물(API)');
      const have = {};
      if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(r => { have[r[0]] = 1; });
      const list = igMedia_(c.conf, c.user, 'id,caption,timestamp,permalink,media_type,media_product_type,like_count,comments_count', 100, '2010-01-01')
        .filter(m => Utilities.formatDate(new Date(m.timestamp), TZ, 'yyyy-MM-dd') < IG_CH['인스타그램'].from && !have[String(m.id)]);
      const rows = [], miss = [];
      let i = 0;
      for (; i < list.length && left() > 40 * 1000; i++) {
        const m = list[i];
        const v = igxInsights_(c.conf, m.id, ['views', 'reach', 'saved', 'shares', 'total_interactions'], null, miss);
        rows.push([String(m.id), Utilities.formatDate(new Date(m.timestamp), TZ, 'yyyy-MM-dd HH:mm'),
          m.media_product_type === 'REELS' ? '릴스' : (m.media_type === 'CAROUSEL_ALBUM' ? '캐러셀' : m.media_type === 'VIDEO' ? '영상' : '이미지'),
          m.permalink || '', String(m.caption || '').replace(/\s+/g, ' ').slice(0, 60),
          ytaNum_(v.views), ytaNum_(v.reach), Number(m.like_count) || 0, Number(m.comments_count) || 0, ytaNum_(v.saved), ytaNum_(v.shares), ytaNum_(v.total_interactions), today]);
      }
      if (rows.length) igxUpsert_(ss, '인스타 과거 게시물(API)', head, [0], rows);
      if (i >= list.length) done.igHist = 1;
      parts.push('인스타 과거 게시물 ' + rows.length + '개' + (done.igHist ? '(완료)' : '(남은 ' + (list.length - i) + '개)') + (miss.length ? '(받지 못한 지표: ' + Array.from(new Set(miss)).join(', ') + ')' : ''));
    }
  }
  // ⑦ 유튜브 보고서 API 파일 중 매일 수집에서 시간이 모자라 남은 것
  if (!done.ytr && p.getProperty('YT_REFRESH') && left() > 60 * 1000) {
    try {
      const r = ytrStep_(ss, left() - 45 * 1000);
      if (!r.left) done.ytr = 1;
      parts.push('유튜브 노출 ' + r.text);
    } catch (e) { done.ytr = 1; parts.push('유튜브 노출 오류(매일 수집에서 다시 시도): ' + String(e.message).slice(0, 120)); }
  }
  // ⑧ 모든 영상(2017~)의 구독 여부·연령·성별(최근 90일 영상은 매일·주간 수집이 맡음)
  if (!done.vidAud2 && p.getProperty('YT_REFRESH') && left() > 60 * 1000) {
    const sh = ss.getSheetByName('유튜브 영상 구독 여부');
    const have = {};
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(r => { have[r[0]] = 1; });
    const todo = ytaRecent_(YTA_ALL_DAYS, today).filter(v => v.date >= YTA_HIST_START && v.date <= yday && !have[v.id]);
    const n = ytaVideoAud_(ss, todo, yday, deadline - 45 * 1000);
    if (n >= todo.length) done.vidAud2 = 1;
    parts.push('유튜브 영상별 시청자 ' + n + '개' + (done.vidAud2 ? '(완료)' : '(남은 ' + (todo.length - n) + '개)'));
  }
  // ⑨ 인스타 팔로워/비팔로워 도달·조회(하루씩 거꾸로, API가 주는 데까지)
  if (!done.igFt && left() > 60 * 1000) {
    const chans = igxChannels_();
    if (chans.length) {
      let d = p.getProperty('BACKFILL_IG_FT_DAY') || shiftDate_(today, -4);
      const floor = shiftDate_(today, -760), rows = [], miss = [], now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
      let n = 0, empty = 0, stop = false;
      while (!stop && d >= floor && left() > 30 * 1000) {
        let got = false;
        chans.forEach(c => { const v = igxFollowType_(c, d, miss); if (v.some(x => x !== '')) { got = true; rows.push([c.ch, d].concat(v, [now])); } });
        n++; empty = got ? 0 : empty + 1;
        if (empty >= 7) stop = true;
        d = shiftDate_(d, -1);
      }
      if (rows.length) igxUpsert_(ss, IGX_FT_SHEET, IGX_FT_HEAD, [0, 1], rows);
      p.setProperty('BACKFILL_IG_FT_DAY', d);
      if (stop || d < floor) done.igFt = 1;
      parts.push('인스타 팔로워 구분 ' + n + '일 거슬러 ' + rows.length + '줄' + (done.igFt ? '(완료)' : '(다음은 ' + d + '부터)') + (miss.length ? '(받지 못한 지표: ' + miss.join(', ') + ')' : ''));
    } else { done.igFt = 1; parts.push('인스타 팔로워 구분 건너뜀(IG_API 꺼짐)'); }
  }
  // ⑩ 유튜브 시청자 분포의 새 구분(도시·공유 서비스·재생 위치·OS·콘텐츠 유형) — 지난달부터 거꾸로
  if (!done.aud3 && p.getProperty('YT_REFRESH') && left() > 60 * 1000) {
    let m = p.getProperty('BACKFILL_AUD3_M') || shiftDate_(today.slice(0, 7) + '-01', -1).slice(0, 7) + '-01', n = 0, rows = [];
    const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    while (m >= YTA_HIST_START.slice(0, 7) + '-01' && left() > 45 * 1000) {
      const end = shiftDate_(Utilities.formatDate(new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 1)), 'UTC', 'yyyy-MM-dd'), -1);
      rows = rows.concat(ytaAudienceRows_(m.slice(0, 7), m, end, now, 'more')); n++;
      m = shiftDate_(m, -1).slice(0, 7) + '-01';
    }
    if (rows.length) igxUpsert_(ss, '유튜브 시청자', ['기간', '구분', '항목', '값', '기록 시각'], [0, 1, 2], rows);
    p.setProperty('BACKFILL_AUD3_M', m);
    if (m < YTA_HIST_START.slice(0, 7) + '-01') done.aud3 = 1;
    parts.push('유튜브 시청자 새 구분 ' + n + '달' + (done.aud3 ? '(완료)' : '(다음은 ' + m.slice(0, 7) + ')'));
  }
  // ⑪ 유튜브 답글·1,000개까지 댓글: 모든 영상(2017~, 진행 BACKFILL_REP_I)
  if (!done.rep2 && p.getProperty('YT_API_KEY') && left() > 45 * 1000) { // 키가 없으면 권한 오류로 0개만 쌓이므로 키를 넣을 때까지 기다림
    const vids = ytaRecent_(YTA_ALL_DAYS, today).filter(v => v.date >= YTA_HIST_START);
    let i = Number(p.getProperty('BACKFILL_REP_I') || 0);
    const cm = [];
    for (; i < vids.length && left() > 30 * 1000; i++) Array.prototype.push.apply(cm, ytaComments_(vids[i].id, today));
    if (cm.length) igxUpsert_(ss, '유튜브 댓글', YTA_CM_HEAD, [0], cm);
    const nr = ytaFlushReplies_(ss);
    p.setProperty('BACKFILL_REP_I', String(i));
    if (i >= vids.length) done.rep2 = 1;
    parts.push('유튜브 댓글·답글 ' + cm.length + '·' + nr + '개' + (done.rep2 ? '(완료)' : '(영상 ' + (vids.length - i) + '개 남음)'));
  }
  // ⑫ 인스타 계정 일별 추가(하루씩 거꾸로)
  if (!done.igMore && left() > 60 * 1000) {
    const chans = igxChannels_();
    if (chans.length) {
      let d = p.getProperty('BACKFILL_IG_MORE_DAY') || shiftDate_(today, -4);
      const floor = shiftDate_(today, -760), rows = [], miss = [], bad = [], now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
      let n = 0, empty = 0, stop = false;
      while (!stop && d >= floor && left() > 30 * 1000) {
        let got = false;
        chans.forEach(c => { const r = igxDayMore_(c, d, miss, bad, now); if (r.length) { got = true; rows.push.apply(rows, r); } });
        n++; empty = got ? 0 : empty + 1;
        if (empty >= 7) stop = true;
        d = shiftDate_(d, -1);
      }
      if (rows.length) igxUpsert_(ss, IGX_MORE_SHEET, IGX_MORE_HEAD, [0, 1, 2, 3], rows);
      p.setProperty('BACKFILL_IG_MORE_DAY', d);
      if (stop || d < floor) done.igMore = 1;
      parts.push('인스타 계정 일별 추가 ' + n + '일 거슬러 ' + rows.length + '줄' + (done.igMore ? '(완료)' : '(다음은 ' + d + '부터)') + (miss.length ? '(받지 못한 지표: ' + miss.join(', ') + ')' : ''));
    } else { done.igMore = 1; }
  }
  // ⑬ 인스타 전체 게시물 세부(진행 BACKFILL_IGPM_I)
  if (!done.igPm2 && left() > 60 * 1000) {
    if (igxChannels_().length) {
      const r = igmMediaMore_(ss, today, true, deadline - 40 * 1000, Number(p.getProperty('BACKFILL_IGPM2_I') || 0));
      p.setProperty('BACKFILL_IGPM2_I', String(r.next));
      if (!r.stopped) done.igPm2 = 1;
      parts.push('인스타 게시물 세부 ' + r.n + '줄' + (done.igPm2 ? '(완료)' : '(게시물 ' + (r.total - r.next) + '개 남음)') + (r.miss.length ? '(받지 못한 지표: ' + r.miss.join(', ') + ')' : ''));
    } else { done.igPm2 = 1; }
  }
  // ⑭ 인스타 전체 게시물 댓글(진행 BACKFILL_IGC_I). 권한이 없으면 'perm'으로 멈추고, 매일 수집에서 권한이 확인되면 다시 시작
  if (!done.igCm2 && left() > 60 * 1000) {
    if (igxChannels_().length) {
      const r = igxComments_(ss, today, IG_ALL_FROM, deadline - 40 * 1000, Number(p.getProperty('BACKFILL_IGC2_I') || 0));
      if (r.perm) { done.igCm2 = 'perm'; parts.push('인스타 댓글: 권한 없음(토큰에 instagram_manage_comments를 넣으면 자동으로 다시 시작)'); }
      else {
        p.setProperty('BACKFILL_IGC2_I', String(r.next));
        if (!r.stopped) done.igCm2 = 1;
        parts.push('인스타 댓글 ' + r.n + '개' + (done.igCm2 ? '(완료)' : '(게시물 ' + (r.total - r.next) + '개 남음)'));
      }
    } else { done.igCm2 = 1; }
  }
  // ⑮ 2017~2023 영상의 영상 분석·추가 지표(매일 수집은 2024-01 이후 영상만)
  if (!done.vidOld && p.getProperty('YT_REFRESH') && left() > 60 * 1000) {
    const n = ytaVideoOld_(ss, today);
    done.vidOld = 1;
    parts.push('유튜브 2017~2023 영상 분석 ' + n + '개');
  }
  // ⑯ 메타 연령·게재 위치 전체 캠페인(2026-12-06, 매일 수집은 최근 집행 캠페인만)
  if (!done.metaBrk && left() > 150 * 1000) {
    const conf = metaConf_();
    if (!conf) done.metaBrk = 1;
    else {
      try { const n = metaBrk_(ss, conf, null); if (!conf.warn.length) done.metaBrk = 1; parts.push('메타 연령·게재 위치 ' + n + '줄' + (conf.warn.length ? '(일부 실패: ' + conf.warn.join(' / ').slice(0, 200) + ')' : '(완료)')); }
      catch (e) { parts.push('메타 연령·게재 위치 실패: ' + e.message); }
    }
  }
  p.setProperty('BACKFILL_DONE', JSON.stringify(done));
  const all = done.aud2 && done.vid2 && done.ig && done.cm2 && done.chOld && done.igHist && done.ytr && done.vidAud2 && done.igFt && done.aud3 && done.rep2 && done.igMore && done.igPm2 && done.igCm2 && done.vidOld && done.metaBrk;
  const nextAt = backfillNext_();
  const tail = all ? ' · 전부 끝남' : nextAt ? ' · 오늘 밤 0시에 이어서(낮에는 쉼)' : ' · 1분 뒤 자동으로 이어서';
  logRows_(ss, [[new Date(), '과거 채우기', 0, parts.join(' · ') + ytaFailText_() + ' — ' + Math.round((Date.now() - t0) / 1000) + '초' + tail]]);
  Logger.log(parts.join(' · ') + tail);
  // 끝나지 않았으면 1분 뒤 자기 자신을 다시 예약(한 번만 실행하면 끝까지 감). 끝났으면 예약을 지움
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'backfillExtras').forEach(t => ScriptApp.deleteTrigger(t));
  // 같은 단계가 계속 실패해도 무한히 돌지 않게 하룻밤 80번에서 멈춤(날짜가 바뀌면 다시 셈)
  const rd = p.getProperty('BACKFILL_RUNS_DAY') === today ? Number(p.getProperty('BACKFILL_RUNS') || 0) : 0, runs = rd + 1;
  p.setProperty('BACKFILL_RUNS', String(all ? 0 : runs)); p.setProperty('BACKFILL_RUNS_DAY', today);
  if (!all && nextAt) ScriptApp.newTrigger('backfillExtras').timeBased().at(nextAt).create();
  else if (!all && runs < 80) ScriptApp.newTrigger('backfillExtras').timeBased().after(60 * 1000).create();
  else if (!all) logRows_(ss, [[new Date(), '과거 채우기', 0, '오늘 밤 자동 반복 80번에서 멈춤 — 실행 로그의 오류를 확인하세요(다음 날 밤 다시 시작)']]);
  if (!all && !nextAt && runs >= 80) { const d = shiftDate_(today, 1); ScriptApp.newTrigger('backfillExtras').timeBased().at(new Date(d + 'T00:05:00+09:00')).create(); }
}
// 과거 채우기에 아직 안 끝난 항목이 있는데 예약이 없으면 1분 뒤로 예약(새 항목을 추가해 배포했을 때 사람이 누르지 않아도 시작)
function ensureBackfill_() {
  const d = JSON.parse(PropertiesService.getScriptProperties().getProperty('BACKFILL_DONE') || '{}');
  if (d.aud2 && d.vid2 && d.ig && d.cm2 && d.chOld && d.igHist && d.ytr && d.vidAud2 && d.igFt && d.aud3 && d.rep2 && d.igMore && d.igPm2 && d.igCm2 && d.vidOld && d.metaBrk) return;
  if (ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'backfillExtras')) return;
  const at = backfillNext_();
  if (at) ScriptApp.newTrigger('backfillExtras').timeBased().at(at).create(); else ScriptApp.newTrigger('backfillExtras').timeBased().after(60 * 1000).create();
}
// 과거 채우기 다음 시각: 0~6시면 null(1분 뒤 바로), 7시 이후면 다음 날 0시 5분
function backfillNext_() {
  const now = new Date(), h = Number(Utilities.formatDate(now, TZ, 'H'));
  if (h < 7) return null;
  return new Date(shiftDate_(Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), 1) + 'T00:05:00+09:00');
}
// 「인스타 계정 일별」에 줄을 합쳐 씀(같은 채널·날짜면 빈칸이 아닌 값만 덮어씀)
function igxAccountMerge_(ss, rows) {
  const sh = ss.getSheetByName(IGX_DAY_SHEET);
  const old = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, IGX_DAY_HEAD.length).getValues().forEach(r => { old[r[0] + '§' + (r[1] instanceof Date ? fmtDate_(r[1]) : r[1])] = r; });
  const out = rows.map(r => {
    const base = old[r[0] + '§' + r[1]];
    return base ? r.map((v, i) => (v === '' || v == null) ? (base[i] instanceof Date ? fmtDate_(base[i]) : base[i]) : v) : r;
  });
  igxUpsert_(ss, IGX_DAY_SHEET, IGX_DAY_HEAD, [0, 1], out);
}

// ───────── 밤 10시 성과 브리핑 메일 (2026-10-19) ─────────
// 매일 22:00(KST) 오늘 올린 게시물(인스타·hong·유튜브)의 지금 값을 API로 받아 담당자 메일로 보냄. PC가 꺼져 있어도 동작
//  · 받는 주소: 스크립트 속성 BRIEF_TO(공개 저장소라 코드에 넣지 않음). 없으면 보내지 않고 실행 로그에만 남김
//  · 처음 한 번: 편집기에서 setupNightBrief 실행(메일 보내기 권한 승인 + 22시 트리거) → testNightBrief로 지금 한 통
//  · 비교: 「당일 22시 기록」 탭에 매일 값을 쌓아 「올린 날 밤 기준 평소」(같은 채널·형식 5개 이상)를 만들고,
//    그 전에는 보드 데이터의 「평소 최종 조회」(같은 채널·형식 최근 1년 중간값, 게시 14일 이상) 대비로 보여 줌
const BRIEF_SHEET = '당일 22시 기록';
const BRIEF_HEAD = ['기록일', '채널', '게시물 ID', '형식', '게시 시각', '경과(시간)', '조회', '좋아요', '댓글', '공유', '저장', '도달', '기록 시각'];
const BRIEF_MIN = 5;                           // 「올린 날 밤 기준 평소」를 쓰려면 같은 채널·형식 기록이 이만큼 있어야 함

function setupNightBrief() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'nightBrief').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('nightBrief').timeBased().everyDays(1).atHour(22).nearMinute(0).inTimezone(TZ).create();
  MailApp.getRemainingDailyQuota(); // 메일 권한을 이 실행에서 승인받게 함
  Logger.log('22시 트리거 등록. 받는 주소(BRIEF_TO): ' + (PropertiesService.getScriptProperties().getProperty('BRIEF_TO') ? '있음' : '없음 — 프로젝트 설정 → 스크립트 속성에 BRIEF_TO 추가'));
}
function testNightBrief() { nightBrief(true); }

function nightBrief(test) {
  test = test === true;
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  const now = new Date(), today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), stamp = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm');
  const LV = livePosts_(120), notes = LV.notes.slice();
  if (LV.err.ig) notes.push('인스타 확인 실패: ' + LV.err.ig);
  if (LV.err.yt) notes.push('유튜브 확인 실패: ' + LV.err.yt);
  let posts = LV.posts.filter(x => Utilities.formatDate(x.at, TZ, 'yyyy-MM-dd') === today); // 메일은 오늘 올린 것만
  posts.forEach(x => { x.hours = Math.max(0, (now - x.at) / 3600000); });
  posts.sort((a, b) => a.at - b.at);
  let stories = [];
  try { igxStories_(ss); stories = briefStories_(ss, today); } catch (e) { notes.push('스토리 확인 실패: ' + String(e.message).slice(0, 100)); }
  let D = null;
  try { const j = cacheGet_(); D = j ? JSON.parse(j) : null; } catch (e) { D = null; }
  // 캐시가 비어 있으면(6시간 지남·캐시 밀려남) 보드 데이터를 바로 만들어 평소 값을 계산 — 없으면 평소 칸이 모두 「기준 없음」 (2026-10-20)
  if (!D) { try { D = buildDashboardData_(); } catch (e) { notes.push('평소 값 계산 실패: ' + String(e.message).slice(0, 80)); } }
  // 시트 읽기·쓰기는 시트가 바쁘면(다른 기록 실행 중) 타임아웃이 날 수 있어 실패해도 메일은 보냄 — 쓰기는 메일 뒤에 한 번 더 시도
  let night = {};
  try { night = briefNightBase_(ss, today); } catch (e) { notes.push('올린 날 밤 기록 읽기 실패'); }
  let extra = {};
  try { extra = briefExtraBase_(ss, D, today); } catch (e) { notes.push('팔로우·시청 평소 읽기 실패'); }
  posts.forEach(x => { x.night = night[x.ch + '|' + x.type] || null; x.usual = briefUsual_(D, x.ch, x.type, today); x.ex = extra[x.ch + '|' + (x.ch === 'hong._.video' && /릴스/.test(x.type) ? '릴스' : x.type)] || null; });
  const recent = posts.length ? [] : briefRecent_(D, today), ideas = posts.length ? [] : briefIdeas_(D, today);
  let chans = [];
  try { chans = briefChannels_(ss, today); } catch (e) { notes.push('채널 전체 계산 실패: ' + String(e.message).slice(0, 80)); }
  let errs = null, cells = null;
  try { errs = briefErrors_(ss, today); } catch (e) { notes.push('실행 로그 읽기 실패: ' + String(e.message).slice(0, 80)); }
  if (isMonday_(today) || test) { try { cells = briefCells_(ss); } catch (e) { notes.push('시트 크기 계산 실패: ' + String(e.message).slice(0, 80)); } }
  // 밤 묶음(2026-11-10): JJ 스튜디오 확인할 것 + Claude 업무 브리핑을 같은 메일에
  let work = null, jj = null;
  try { work = nightWork_(today); } catch (e) { notes.push('업무 브리핑 읽기 실패: ' + String(e.message).slice(0, 80)); }
  try { jj = nightJj_(); } catch (e) { notes.push('JJ 확인할 것 읽기 실패: ' + String(e.message).slice(0, 80)); }
  const to = String(PropertiesService.getScriptProperties().getProperty('BRIEF_TO') || '').trim();
  const wdN = '일월화수목금토'[Number(Utilities.formatDate(new Date(today + 'T12:00:00+09:00'), TZ, 'u')) % 7];
  // 제목 날짜(YYYY-MM-DD)는 메일 답장 처리(편성판 prompt_sync.md)가 「다음 주 추천」 번호를 맞추는 기준 — 형식을 바꾸지 않는다
  const subject = (test ? '(테스트) ' : '') + '[밤 브리핑] ' + today + ' (' + wdN + ') · 오늘 올린 콘텐츠 ' + posts.length + '개'
    + (jj ? ' · JJ 확인할 것 ' + jj.cnt + '건' : '') + (errs && errs.stop.length ? ' · 수집 중단 경고' : '');
  let mailed = false;
  if (to) { MailApp.sendEmail({ to: to, subject: subject, htmlBody: briefHtml_(posts, stories, recent, notes, today, stamp, ideas, chans, errs, cells, nightExtra_(jj, work)), name: 'SNS 성과 보드' }); mailed = true; }
  if (mailed && jj && !test) { try { jj.sh.deleteRows(2, jj.n); } catch (e) { notes.push('JJ 대기 줄 지우기 실패(내일 다시 실림): ' + String(e.message).slice(0, 60)); } }
  let saved = '';
  if (posts.length) {
    const rows = posts.map(x => [today, x.ch, x.id, x.type, Utilities.formatDate(x.at, TZ, 'yyyy-MM-dd HH:mm'), Math.round(x.hours * 10) / 10,
      x.views, x.likes, x.comments, x.shares, x.saves, x.reach, stamp]);
    for (let i = 0; i < 2 && saved !== 'ok'; i++) {
      try { igxUpsert_(ss, BRIEF_SHEET, BRIEF_HEAD, [0, 2], rows); saved = 'ok'; } catch (e) { saved = String(e.message).slice(0, 80); if (!i) Utilities.sleep(20000); }
    }
  }
  const msg = (to ? '보냄' : '보내지 않음: 스크립트 속성 BRIEF_TO 없음') + ' · 게시물 ' + posts.length + ' · 스토리 ' + stories.length
    + ' · 업무 브리핑 ' + (work ? '포함' : '없음') + ' · JJ 확인할 것 ' + (jj ? jj.cnt + '건' : '없음')
    + (saved && saved !== 'ok' ? ' · 「' + BRIEF_SHEET + '」 기록 실패: ' + saved : '') + (notes.length ? ' · ' + notes.join(' · ') : '');
  try { logRows_(ss, [[new Date(), '밤 브리핑', posts.length, msg]]); } catch (e) { Logger.log(msg); }
}

// 인스타(jjuniv·hong): 최신 게시물 25개 중 오늘 올린 것 + 지표
// 어제·오늘 게시물 지금 값 한 곳에서(2026-10-28 「불러오는 데이터는 최대한 통일」): 보드 「오늘」(partToday_)·1시간마다 기록(postHourly_)·22시 메일(nightBrief)이
// 같은 인스타·유튜브 호출을 따로 하던 것을 묶음. 받은 값은 스크립트 캐시에 10분 두고, 부르는 쪽이 허용하는 나이(maxAge초)보다 젊으면 다시 받지 않음
function livePosts_(maxAge) {
  const now = new Date(), today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), key = 'live2|' + today, cache = CacheService.getScriptCache();
  if (maxAge > 0) {
    try { const j = JSON.parse(cache.get(key) || 'null'); if (j && now.getTime() - j.ts < maxAge * 1000) { j.p.forEach(x => { x.at = new Date(x.at); }); return { posts: j.p, notes: j.n, err: j.e, ts: j.ts, today: today }; } } catch (e) {}
  }
  const yday = shiftDate_(today, -1), notes = [], err = {};
  let posts = [];
  try { posts = posts.concat(briefInstagram_(today, notes, yday)); } catch (e) { err.ig = String(e.message).slice(0, 100); }
  try { posts = posts.concat(briefYouTube_(today, yday)); } catch (e) { err.yt = String(e.message).slice(0, 100); }
  const ts = now.getTime();
  try { cache.put(key, JSON.stringify({ ts: ts, p: posts.map(x => Object.assign({}, x, { at: x.at.getTime() })), n: notes, e: err }), 600); } catch (e) {}
  return { posts: posts, notes: notes, err: err, ts: ts, today: today };
}
// 이번 주 월요일~그제 올린 게시물(어제·오늘은 livePosts_가 받음). 월·화요일이면 없음
// 1시간 저장(2026-11-07 「응」): 10분 저장이 미리 만들기 간격과 같아 매번 새로 받았음(오늘 칸 15초 중 5.5초). 캡션이 길어도 되게 나눠 저장
function weekPosts_(today) {
  const dow = Number(Utilities.formatDate(new Date(today + 'T12:00:00+09:00'), TZ, 'u')), mon = shiftDate_(today, 1 - dow), to = shiftDate_(today, -2);
  if (mon > to) return [];
  const key = 'wk2|' + today;
  try { const j = JSON.parse(cacheGet_(key) || 'null'); if (j) return j.map(x => Object.assign(x, { at: new Date(x.at) })); } catch (e) {}
  let out = [], ok = true; // 한쪽이라도 실패하면 저장하지 않음(빈 값이 1시간 남지 않게)
  try { out = out.concat(briefInstagram_(to, [], mon)); } catch (e) { ok = false; }
  try { out = out.concat(briefYouTube_(to, mon)); } catch (e) { ok = false; }
  if (ok) try { cachePut_(JSON.stringify(out.map(x => Object.assign({}, x, { at: x.at.getTime() }))), key, 3600); } catch (e) {}
  return out;
}
function briefInstagram_(today, notes, from) {
  from = from || today;
  const out = [];
  igxChannels_().forEach(c => {
    const list = igxGet_(c.conf, c.user + '/media', { fields: 'id,caption,timestamp,permalink,media_type,media_product_type,like_count,comments_count,media_url,thumbnail_url', limit: 25 }).data || [];
    list.filter(x => { const d = Utilities.formatDate(new Date(x.timestamp), TZ, 'yyyy-MM-dd'); return d >= from && d <= today; }).forEach(x => {
      const miss = [];
      const reel = x.media_product_type === 'REELS';
      // profile_activity가 안 나오면 묶음 요청이 실패해 지표마다 다시 받느라 게시물 하나에 7번 요청함(2026-11-07 측정: 오늘 칸 34초 중 28초가 여기) → 한 번 실패하면 6시간 빼고 받음
      const paBad = CacheService.getScriptCache().get('igPaBad') === '1';
      if (paBad) miss.push('profile_activity');
      const v = igxInsights_(c.conf, x.id, ['views', 'reach', 'saved', 'shares'].concat(reel ? ['ig_reels_avg_watch_time'] : ['follows']).concat(paBad ? [] : ['profile_activity']), null, miss);
      if (!paBad && miss.indexOf('profile_activity') >= 0) { try { CacheService.getScriptCache().put('igPaBad', '1', 21600); } catch (e) {} }
      const msg = '일부 지표 없음: ' + miss.join(',');
      if (miss.length && notes.indexOf(msg) < 0) notes.push(msg);
      const g = k => v[k] === undefined ? '' : v[k];
      // img: 보드 「오늘」 목록 썸네일(2026-10-22) — 영상은 thumbnail_url, 사진·캐러셀은 media_url(메타 CDN 주소, 며칠 뒤 만료되지만 10분마다 새로 받음)
      out.push({ ch: c.ch, id: String(x.id), at: new Date(x.timestamp), type: typeLabel_(x.media_product_type, x.media_type), title: String(x.caption || ''), url: x.permalink || '', img: x.thumbnail_url || (x.media_type === 'VIDEO' ? '' : x.media_url) || '',
        views: g('views'), likes: Number(x.like_count) || 0, comments: Number(x.comments_count) || 0, shares: g('shares'), saves: g('saved'), reach: g('reach'),
        follows: g('follows'), pact: g('profile_activity'), avgw: v.ig_reels_avg_watch_time === undefined || v.ig_reels_avg_watch_time === '' ? '' : Math.round(Number(v.ig_reels_avg_watch_time) / 100) / 10 });
    });
  });
  return out;
}
// 유튜브: 업로드 목록에서 오늘 올린 영상 + 통계(브랜드 계정 토큰). 공유·저장·도달은 없음
function briefYouTube_(today, from) {
  from = from || today;
  const ids = ytaRecent_(Math.max(1, Math.round((new Date(today + 'T12:00:00+09:00') - new Date(from + 'T12:00:00+09:00')) / 864e5) + 1), today).filter(v => v.date >= from && v.date <= today).map(v => v.id);
  if (!ids.length) return [];
  const r = ytaGet_('https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails,status&id=' + ids.join(','));
  return (r.items || []).filter(x => x.status && x.status.privacyStatus === 'public').map(x => {
    const st = x.statistics || {}, sec = isoDur_(x.contentDetails && x.contentDetails.duration);
    return { ch: '유튜브', id: x.id, at: new Date(x.snippet.publishedAt), type: lengthBucket_(sec), title: String(x.snippet.title || ''), url: 'https://youtu.be/' + x.id,
      views: Number(st.viewCount) || 0, likes: Number(st.likeCount) || 0, comments: Number(st.commentCount) || 0, shares: '', saves: '', reach: '', follows: '', pact: '', avgw: '' };
  });
}
// 오늘 올린 스토리(「인스타 스토리」 탭, 방금 갱신한 값)
function briefStories_(ss, today) {
  const sh = ss.getSheetByName(IGX_STORY_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  const n = v => Number(String(v).replace(/,/g, '')) || 0;
  const V = sh.getRange(2, 1, sh.getLastRow() - 1, IGX_STORY_HEAD.length).getDisplayValues();
  const out = V.filter(r => String(r[2]).slice(0, 10) === today)
    .map(r => ({ ch: r[0], at: String(r[2]).slice(11, 16), u: r[4], views: n(r[5]), reach: n(r[6]), replies: n(r[7]), shares: n(r[8]), follows: n(r[10]), visits: n(r[11]), exits: n(r[14]) })) // u = 「게시 예정」 게시 완료 → 스토리 열기(2026-10-27)
    .sort((a, b) => a.at < b.at ? -1 : 1);
  // 평소 = 지난 30일 스토리 1개의 도달·나간 비율 중간값(5개 이상일 때, 2026-10-29)
  const P = V.filter(r => { const d = String(r[2]).slice(0, 10); return d < today && d >= shiftDate_(today, -30) && n(r[6]) > 0; });
  if (P.length >= 5) out.base = { n: P.length, reach: briefMed_(P.map(r => n(r[6]))), exit: briefMed_(P.map(r => n(r[14]) / n(r[6]))) };
  return out;
}
// 「당일 22시 기록」의 지난 기록 → 채널|형식별 조회 중간값(기록 BRIEF_MIN개 이상만)
function briefNightBase_(ss, today) {
  const sh = ss.getSheetByName(BRIEF_SHEET), by = {}, out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues().forEach(r => {
    if (r[0] >= today || r[6] === '') return;
    const k = r[1] + '|' + r[3]; (by[k] = by[k] || []).push(Number(String(r[6]).replace(/,/g, '')) || 0);
  });
  Object.keys(by).forEach(k => { if (by[k].length >= BRIEF_MIN) out[k] = { med: briefMed_(by[k]), n: by[k].length }; });
  return out;
}
// 「인스타 게시물 추가」 탭 → 채널|형식별 평소(최근 1년·게시 14일 이상): 도달 1천 명당 팔로우(fpk)·프로필 활동(apk), 릴스 평균 시청(avgw, 초)
function briefExtraBase_(ss, D, today) {
  const sh = ss.getSheetByName('인스타 게시물 추가'), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  const norm = u => String(u || '').split('?')[0].replace(/\/+$/, '');
  const reach = {};
  ((D && D.items) || []).forEach(it => { if (it.u && it.r > 0) reach[norm(it.u)] = it.r; });
  const from = shiftDate_(today, -365), to = shiftDate_(today, -14), by = {};
  const n = v => { const x = Number(String(v).replace(/,/g, '')); return v === '' || isNaN(x) ? null : x; };
  sh.getRange(2, 1, sh.getLastRow() - 1, 12).getDisplayValues().forEach(r => {
    const d = String(r[2]).slice(0, 10); if (d < from || d > to) return;
    const k = r[0] + '|' + r[3], b = by[k] = by[k] || { fpk: [], apk: [], avgw: [] }, rc = reach[norm(r[4])];
    if (rc && n(r[5]) != null) b.fpk.push(n(r[5]) / rc * 1000);
    if (rc && n(r[7]) != null) b.apk.push(n(r[7]) / rc * 1000);
    if (n(r[9]) != null && n(r[9]) > 0) b.avgw.push(n(r[9]));
  });
  Object.keys(by).forEach(k => { const o = out[k] = {}; ['fpk', 'apk', 'avgw'].forEach(m => { if (by[k][m].length >= BRIEF_MIN) o[m] = briefMed_(by[k][m]); }); });
  return out;
}
// 보드 데이터: 같은 채널·형식, 최근 1년·게시 14일 이상 게시물(광고 제외)의 최종 조회 중간값 + 저장률·공유율(인스타, 도달 대비)·좋아요율(조회 대비) 중간값
// hong은 예전 공개 원본의 「릴스/영상」과 API의 「릴스」를 같은 형식으로 봄
function briefUsual_(D, ch, type, today) {
  if (!D || !D.items) return null;
  const from = shiftDate_(today, -365), to = shiftDate_(today, -14);
  const same = t => t === type || (ch === 'hong._.video' && /릴스/.test(t) && /릴스/.test(type));
  const its = D.items.filter(it => it.c === ch && same(it.t) && !it.ad && it.d >= from && it.d <= to);
  const last = its.map(it => { const h = briefLastRow_(it); return h ? { it: it, h: h } : null; }).filter(Boolean);
  if (last.length < BRIEF_MIN) return null;
  const rate = (f, g) => { const v = last.map(x => { const a = f(x), b = g(x); return a != null && b > 0 ? a / b : null; }).filter(x => x != null); return v.length >= BRIEF_MIN ? briefMed_(v) : null; };
  return { med: briefMed_(last.map(x => x.h[0])), n: last.length,
    like: rate(x => x.h[1], x => x.h[0]), save: rate(x => x.h[4], x => x.it.r), share: rate(x => x.h[3], x => x.it.r),
    react: rate(x => briefReactOf_(ch, x.h[1], x.h[2], x.h[3], x.h[4], x.it.r, x.h[0]), () => 1) };
}
// 반응률(분석법 보고서 2026-10-17: 채널·형식을 넘는 비교는 조회가 아니라 비율로, 인스타는 도달 분모)
//  · 인스타 = (좋아요+댓글+공유+저장) ÷ 도달 · 유튜브·hong = (좋아요+댓글) ÷ 조회(유튜브는 공유·저장·도달이 없고, hong 예전 기록에도 없음)
//  · 비율이라 올린 지 몇 시간인지에 덜 흔들림 → 오늘 올린 게시물끼리 순위를 매기는 기준
function briefReactOf_(ch, l, c, sh, sv, reach, views) {
  const n = v => Number(v) || 0;
  if (ch === '인스타그램') return Number(reach) > 0 ? (n(l) + n(c) + n(sh) + n(sv)) / Number(reach) : null;
  return Number(views) > 0 ? (n(l) + n(c)) / Number(views) : null;
}
// 도달·조회가 이보다 적으면 판정하지 않고 「모으는 중」(보드 오늘 칸 TD_MIN과 같은 값) — 조회 52·좋아요 3으로 「대박」, 조회 20·좋아요 0으로 「낮음」이 나왔음(2026-10-21)
const BRIEF_RX_MIN = [300, 100]; // 인스타 도달 · 유튜브·hong 조회
function briefReactCmp_(x) {
  const v = briefReactOf_(x.ch, x.likes, x.comments, x.shares, x.saves, x.reach, x.views), b = x.usual && x.usual.react;
  if (v == null || !(b > 0)) return null;
  const den = Number(x.ch === '인스타그램' ? x.reach : x.views) || 0, min = BRIEF_RX_MIN[x.ch === '인스타그램' ? 0 : 1];
  return den < min ? { few: true, den: den, min: min, v: v, base: b } : { r: v / b, v: v, base: b };
}
const briefDen_ = ch => ch === '인스타그램' ? '도달 대비' : '조회 대비';
function briefLastRow_(it) { for (let i = (it.h || []).length - 1; i >= 0; i--) if (it.h[i] && it.h[i][0] != null) return it.h[i]; return null; }
function briefLast_(it) { const h = briefLastRow_(it); return h ? h[0] : null; }
// 오늘 올린 게 없을 때 「참고하면 좋을 것」(2026-10-23 「기간 상관없이 내가 참고하면 좋을 데이터 추천으로」, 보드 오늘 칸과 같은 네 가지)
//  평소 = 같은 채널·형식 최근 1년, 올린 지 14일 지난 게시물 조회 중간값(광고 빼고) · 배수 = 조회 ÷ 평소
function briefIdeas_(D, today) {
  if (!D || !D.items) return [];
  const own = ['인스타그램', '유튜브', 'hong._.video'], y1 = shiftDate_(today, -365), d14 = shiftDate_(today, -14);
  const L = D.items.filter(it => own.indexOf(it.c) >= 0 && it.t !== '스토리' && !it.ad && !it.hid && it.d >= shiftDate_(today, -400) && it.d <= d14).map(it => ({ it: it, v: briefLast_(it) })).filter(x => x.v > 0);
  const pool = {}; L.filter(x => x.it.d >= y1).forEach(x => { const k = x.it.c + '|' + x.it.t; (pool[k] = pool[k] || []).push(x.v); });
  const base = {}; Object.keys(pool).forEach(k => { if (pool[k].length >= 5) base[k] = briefMed_(pool[k]); });
  L.forEach(x => { const b = base[x.it.c + '|' + x.it.t]; x.r = b ? x.v / b : null; });
  const J = L.filter(x => x.r != null), out = [];
  const best = J.filter(x => x.it.d >= shiftDate_(today, -30)).sort((a, b) => b.r - a.r)[0];
  if (best) out.push(['최근 30일 가장 잘 된 게시물', best.it.c, briefTitle_(best.it.n, 26), best.r]);
  const ago = J.filter(x => x.it.d >= shiftDate_(today, -372) && x.it.d <= shiftDate_(today, -320) && x.r >= 1.5).sort((a, b) => b.r - a.r)[0];
  if (ago) out.push(['작년 이맘때 잘 된 게시물 · 올해 버전 후보', ago.it.c, briefTitle_(ago.it.n, 26), ago.r]);
  const G = {}; J.filter(x => x.it.d >= y1).forEach(x => { const k = x.it.c + '|' + (x.it.g || '기타') + '|' + x.it.t; (G[k] = G[k] || []).push(x); });
  const s60 = shiftDate_(today, -60), combos = Object.keys(G).filter(k => G[k].length >= 5).map(k => {
    const p = k.split('|'), a = G[k], rc = D.items.filter(it => it.c === p[0] && (it.g || '기타') === p[1] && it.t === p[2] && it.d >= s60).length;
    return { c: p[0], g: p[1], t: p[2], n: a.length, idx: briefMed_(a.map(x => x.r)), recent: rc, exp: a.length * 60 / 365 };
  });
  const more = combos.filter(r => r.idx >= 1.25 && r.recent <= Math.max(1, Math.floor(r.exp))).sort((a, b) => b.idx - a.idx)[0];
  if (more) out.push(['더 만들면 좋은 조합 · 최근 2달 ' + more.recent + '개', more.c, more.g + ' × ' + more.t, more.idx]);
  const less = combos.filter(r => r.idx <= 0.8 && r.recent >= Math.max(3, Math.ceil(r.exp * 1.2))).sort((a, b) => a.idx - b.idx)[0];
  if (less) out.push(['줄이거나 바꿀 조합 · 최근 2달 ' + less.recent + '개', less.c, less.g + ' × ' + less.t, less.idx]);
  return out;
}
// 오늘 올린 게 없을 때: 최근 3일 게시물(보드 데이터 = 오늘 아침 기록 값)
function briefRecent_(D, today) {
  if (!D || !D.items) return [];
  const from = shiftDate_(today, -3), own = ['인스타그램', '유튜브', 'hong._.video'];
  return D.items.filter(it => own.indexOf(it.c) >= 0 && it.t !== '스토리' && it.d >= from && it.d < today)
    .map(it => ({ ch: it.c, d: it.d, title: String(it.n || ''), views: briefLast_(it) }))
    .sort((a, b) => a.d < b.d ? 1 : -1);
}
function briefMed_(a) { const s = a.slice().sort((x, y) => x - y), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
function briefDay_(d) { const t = new Date(d + 'T12:00:00+09:00'); return Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)) + '(' + '일월화수목금토'[Number(Utilities.formatDate(t, TZ, 'u')) % 7] + ')'; }
function briefNum_(v) { if (v === '' || v == null) return '–'; v = Number(v); return v >= 10000 ? (Math.round(v / 1000) / 10) + '만' : Math.round(v).toLocaleString('ko-KR'); }
function briefPct_(v) { return v == null ? '–' : (Math.round(v * 1000) / 10) + '%'; }
// ───────── 아침 분석 메일(2026-11-03 담당자 「추천하는대로 진행」) ─────────
// 월요일 메일 이름(2026-11-16): 우리·타대학 모두 토·일 게시가 거의 없어 「주말 게시물」은 실제로 금요일 것 → 다 금요일이면 「금요일」, 토·일이 섞이면 「금~일」
function briefSpan_(A) { if (A.from === addDays_(A.at, -1)) return '어제'; return A.yest.length && A.yest.every(x => new Date(x.it.d + 'T00:00:00+09:00').getDay() === 5) ? '금요일' : '금~일'; }
// 매일 09:00 어제(월요일은 금~일) 올린 게시물과 오늘 14일째가 된 게시물을 숫자 규칙(Ana.gs = src/ana.js)으로 판정해 BRIEF_TO로 보냄. 토큰·PC 필요 없음
// 원인·다음 기획은 주간(월)·월간(1일) Claude 보고가 맡고, 그 요약은 드라이브 「성과 해석.json」 → 보드 전략 화면·이 메일 아래 칸
function testMorningBrief() { morningBrief(true); }
function morningBrief(test) {
  test = test === true;
  let D = null;
  try { const j = cacheGet_(); D = j ? JSON.parse(j) : null; } catch (e) { D = null; }
  if (!D) D = buildDashboardData_();
  const A = Ana.build(D);
  if (!test && !A.yest.length && !A.done.length) { Logger.log('아침 분석: 판정할 게시물 없음'); return; }
  const to = String(PropertiesService.getScriptProperties().getProperty('BRIEF_TO') || '').trim();
  const wd = '일월화수목금토'[new Date(A.at + 'T00:00:00+09:00').getDay()];
  const top = A.yest.filter(x => x.vr != null).sort((a, b) => b.vr - a.vr)[0];
  const subject = (test ? '(테스트) ' : '') + '[아침 분석] ' + A.at.slice(5).replace('-', '/') + '(' + wd + ') ' + (A.yest.length ? briefSpan_(A) + ' 게시물 ' + A.yest.length + '개' + (top ? ' · ' + top.shape : '') : '판정 확정 ' + A.done.length + '개');
  const html = morningHtml_(A, D.note);
  if (to) MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, name: 'SNS 성과 보드' });
  else Logger.log('BRIEF_TO 없음 — 보내지 않음');
}
function addDays_(s, n) { return Utilities.formatDate(new Date(new Date(s + 'T12:00:00+09:00').getTime() + n * 864e5), TZ, 'yyyy-MM-dd'); }
function morningHtml_(A, note) {
  const e = briefEsc_, CH = { '인스타그램': ['인스타', '#c2185b'], 'hong._.video': ['hong', '#2e7d5b'] };
  const chip = sh => { const good = /잘 퍼짐|공유형|저장형|고르게/.test(sh), bad = /약함|덜 퍼짐/.test(sh); return '<span style="display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:700;background:' + (good ? '#e3f2ea;color:#1e7a4c' : bad ? '#fdecea;color:#c0392b' : '#eef1f4;color:#4e5968') + '">' + e(sh) + '</span>'; };
  const row = x => { const c = CH[x.c] || [x.c, '#555']; return '<tr><td style="padding:10px 0;border-bottom:1px solid #eee"><div><b style="color:' + c[1] + '">' + c[0] + '</b> · ' + e(x.it.d.slice(5)) + ' · ' + e(x.t) + ' ' + chip(x.shape) + '</div><div style="font-weight:700;margin:2px 0">' + (x.u ? '<a href="' + e(x.u) + '" style="color:#191f28">' + e(x.title) + '</a>' : e(x.title)) + '</div><div style="color:#4e5968;font-size:13px">' + e(x.line) + '</div></td></tr>'; };
  const sec = (h, inner) => '<h3 style="font-size:15px;margin:22px 0 6px">' + h + '</h3>' + inner;
  const K = A.kpi, ok = (v, t) => v == null ? '' : v >= t ? ' <b style="color:#1e7a4c">목표 넘음</b>' : ' <b style="color:#c0392b">목표 아래</b>';
  let h = '<div style="font-family:Apple SD Gothic Neo,Malgun Gothic,sans-serif;color:#191f28;max-width:640px;font-size:14px;line-height:1.6">';
  h += '<p style="color:#4e5968;font-size:13px;margin:0">숫자 규칙으로만 판정했어요(사진·말투는 안 봄). 기준 = 같은 채널·형식 최근 1년 평소, 올린 지 14일 전이면 「아직 느는 중」</p>';
  if (A.yest.length) h += sec(briefSpan_(A) === '어제' ? '어제 올린 게시물' : briefSpan_(A) === '금요일' ? '지난 금요일 올린 게시물' : A.from.slice(5).replace('-', '/') + '부터 올린 게시물', '<table style="width:100%;border-collapse:collapse">' + A.yest.map(row).join('') + '</table>');
  // 조회 속도(2026-11-09): 판정한 게시물의 올린 지 1·3·6·24시간 조회 = 같은 채널·형식 평소 대비 · 기록된 것 중 순위
  const spd = A.yest.filter(x => x.sp && x.sp.all.some(s => s.vr != null));
  if (spd.length) {
    const sc = s => s ? '<td style="text-align:right;padding:6px 0 6px 8px;white-space:nowrap;font-weight:700;color:' + (s.vr == null ? '#8b95a1' : s.vr >= 1.15 ? '#1e7a4c' : s.vr < 0.85 ? '#c0392b' : '#4e5968') + '">' + (s.vr == null ? '–' : briefRatioText_(s.vr)) + '<div style="font-size:11px;font-weight:400;color:#8b95a1">' + s.rank + '위/' + s.n + '</div></td>' : '<td style="text-align:right;padding:6px 0 6px 8px;color:#8b95a1">–</td>';
    h += sec('조회 속도', '<table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="color:#8b95a1;font-size:12px"><td>올린 뒤 조회 · 같은 형식 평소 대비</td>' + A.SP_H.map(t => '<td style="text-align:right;padding-left:8px">' + t + '시간</td>').join('') + '</tr>'
      + spd.map(x => '<tr style="border-top:1px solid #eee"><td style="padding:6px 0">' + e(x.title.slice(0, 22)) + '<div style="font-size:11px;color:#8b95a1">' + e((CH[x.c] || [x.c])[0]) + ' · ' + e(x.t) + '</div></td>' + A.SP_H.map(t => sc(x.sp.all.filter(s => s.h === t)[0])).join('') + '</tr>').join('')
      + '</table><div style="color:#8b95a1;font-size:12px">「게시물 시간별」 기록(10/20~) 기준 · 순위 = 같은 채널·형식 중 조회 순위 · 캐러셀 조회는 장 넘김까지 세요</div>');
  }
  if (A.done.length) h += sec('오늘 판정 확정(올린 지 14일)', '<table style="width:100%;border-collapse:collapse">' + A.done.map(row).join('') + '</table>');
  h += sec('인스타 최근 90일 신호', '<div>공유 ÷ 도달 <b>' + A.pc2(K.share) + '</b>(목표 1.0%)' + ok(K.share, K.target.share) + ' · 캐러셀 저장 ÷ 도달 <b>' + A.pc2(K.save) + '</b>(목표 0.3%)' + ok(K.save, K.target.save) + '</div><div>공지·소식 비율 ' + A.pc(K.notice) + ' · 릴스 ' + K.reels + '개(작년 같은 90일 ' + K.reelsLy + '개) · 도달 중앙값 ' + (K.reach || 0).toLocaleString() + '명(작년 ' + (K.reachLy || 0).toLocaleString() + '명)</div>');
  const G = A.g, gr = g => '<tr><td style="padding:4px 8px 4px 0">' + e(g.k) + '</td><td style="text-align:right;padding:4px 8px">' + g.n + '</td><td style="text-align:right;padding:4px 8px">' + A.pc2(g.s) + '</td><td style="text-align:right;padding:4px 8px">' + A.pc2(g.sv) + '</td><td style="padding:4px 0 4px 8px">' + e(g.vd) + '</td></tr>';
  const th = '<tr style="color:#8b95a1;font-size:12px"><td>묶음</td><td style="text-align:right;padding:0 8px">개수</td><td style="text-align:right;padding:0 8px">공유</td><td style="text-align:right;padding:0 8px">저장</td><td style="padding-left:8px">판정</td></tr>';
  h += sec('유형별 남길 것·고칠 것', '<table style="border-collapse:collapse;font-size:13px">' + th + gr({ k: '전체(이벤트 빼고)', n: G.all.n, s: G.all.s, sv: G.all.sv, vd: '' }) + G.ty.map(gr).join('') + '</table><div style="color:#8b95a1;font-size:12px">게시 14~104일 된 인스타 게시물 · 5개 미만은 「표본 적음」</div>');
  h += sec('캡션 특징', G.feat.map(f => '<div><b>' + e(f.name) + '</b> 있음 ' + f.yes.n + '개 공유 ' + A.pc2(f.yes.s) + ' · 없음 ' + f.no.n + '개 ' + A.pc2(f.no.s) + (f.yes.n < 5 ? ' (표본 적음)' : '') + '<br><span style="color:#8b95a1;font-size:12px">' + e(f.why) + '</span></div>').join(''));
  if (note && note.title) h += sec('이번 주 해석(Claude, ' + e(note.at || '') + ')', '<div style="font-weight:700">' + e(note.title) + '</div>' + (note.points || []).slice(0, 5).map(p => '<div>· ' + e(p) + '</div>').join('') + (note.url ? '<div><a href="' + e(note.url) + '">전체 보고서</a></div>' : ''));
  h += '<p style="color:#8b95a1;font-size:12px;margin-top:22px">보드 전략 화면에도 같은 판정이 있어요 · <a href="https://kukhyoun-max.github.io/sns-board/">SNS 성과 보드</a></p></div>';
  return h;
}
// 주간·월간 Claude 보고의 요약(드라이브 「성과 해석.json」, PC의 G:\내 드라이브\05_데이터\성과 분석\에 씀) — 없거나 깨졌으면 null
function loadNote_() {
  try { const it = DriveApp.getFilesByName('성과 해석.json'); let best = null; while (it.hasNext()) { const f = it.next(); if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f; } return best ? JSON.parse(best.getBlob().getDataAsString('UTF-8')) : null; } catch (e) { return null; }
}
function briefEsc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
// 캡션 첫 줄(원문 그대로, 길면 말줄임)
function briefTitle_(s, n) { n = n || 60; const t = String(s || '').split('\n').map(x => x.trim()).filter(Boolean)[0] || '(캡션 없음)'; return t.length > n ? t.slice(0, n) + '…' : t; }
// 참고 게시물 제목: 「by …」 크레딧·끝의 구분 기호를 떼고 낱말 경계에서 자름(2026-10-29)
function briefTidy_(t) {
  t = String(t); const cut = /…$/.test(t); t = t.replace(/…$/, '').replace(/\s+by\s.*$/i, '').replace(/[\s\-–—|·:]+$/, '');
  if (cut && / /.test(t)) t = t.replace(/\s+\S*$/, '').replace(/[\s\-–—|·:]+$/, '') + '…';
  return t;
}
// 채널 칸 막대(2026-10-29 「그래프로 이해를 돕게」): 기록 사이 조회 증가 최근 7칸 — 지난 날은 회색(주말 묶음은 더 연하게), 오늘은 학교색(어제까지 게시물) + 연한 색(오늘 올린 게시물)
function briefBars_(o, today) {
  const H = o.hist, mx = Math.max.apply(null, H.map(x => x.v)) || 1, TOP = 56, px = v => Math.max(2, Math.round(v / mx * TOP));
  const blk = (h, c, top) => '<div style="height:' + h + 'px;background:' + c + ';' + (top ? 'border-radius:3px 3px 0 0;' : '') + 'font-size:0;line-height:0">&nbsp;</div>';
  const past = H.filter(x => x.d !== today && x.d0 === x.d).map(x => x.v), last = H[H.length - 1];
  let bars = '', labs = '';
  H.forEach(x => {
    const td = x.d === today, nv = td ? Math.min(o.nv || 0, x.v) : 0, col = td ? BR.up : x.d0 < x.d ? '#e5e8eb' : '#d1d6db';
    const body = nv > 0 && px(x.v) - px(nv) >= 1 ? blk(px(nv), '#8cc4df', 1) + blk(px(x.v) - px(nv), col, 0) : blk(px(x.v), col, 1);
    bars += '<td valign="bottom" style="padding:0 3px;height:' + (TOP + 18) + 'px">'
      + (td ? '<div style="font-size:11px;font-weight:800;color:' + BR.up + ';text-align:center;line-height:1.4;white-space:nowrap">' + briefNum_(x.v) + '</div>' : '') + body + '</td>';
    labs += '<td style="padding:4px 0 0;font-size:10px;text-align:center;white-space:nowrap;color:' + (td ? BR.fg : BR.mu) + ';font-weight:' + (td ? 700 : 400) + '">'
      + (td ? '오늘' : (x.d0 < x.d ? Number(x.d0.slice(8)) + '~' : '') + Number(x.d.slice(8)) + '일') + '</td>';
  });
  let cmp = '';
  if (last.d === today && past.length >= 3) {
    const m = briefMed_(past), r = m > 0 ? last.v / m : null;
    if (r != null) cmp = '<div style="font-size:12px;color:' + BR.sub + ';margin-top:6px">최근 평일 하루 중간값 ' + briefNum_(m) + '보다 <b style="color:' + (r >= 1.1 ? BR.up : r <= 0.9 ? BR.downTx : BR.fg) + '">' + (Math.abs(r - 1) < 0.1 ? '비슷해요' : briefRatioText_(r)) + '</b></div>';
  }
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;table-layout:fixed"><tr>' + bars + '</tr><tr>' + labs + '</tr></table>' + cmp;
}
// 스토리 칸(2026-10-29 「스토리 데이터도 참 멋없다」): 도달 합계 + 평소 대비 칩, 스토리마다 도달 막대와 「끝까지 봄 / 중간에 나감」 막대, 반응은 있는 것만
function briefStoryHtml_(stories) {
  const b = stories.base, sum = k => stories.reduce((a, s) => a + s[k], 0), rc = sum('reach');
  const avg = rc / stories.length, r = b && b.reach > 0 ? avg / b.reach : null, T = s => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse' + s;
  const bar = (f, c, bg) => { f = Math.max(0, Math.min(1, f)); const w = Math.round(f * 100);
    return T(';table-layout:fixed"><tr>') + (w > 0 ? '<td width="' + w + '%" style="height:8px;background:' + c + ';border-radius:' + (w < 100 ? '4px 0 0 4px' : '4px') + ';font-size:0;line-height:0">&nbsp;</td>' : '')
      + (w < 100 ? '<td style="height:8px;background:' + bg + ';border-radius:' + (w > 0 ? '0 4px 4px 0' : '4px') + ';font-size:0;line-height:0">&nbsp;</td>' : '') + '</tr></table>'; };
  const vs = r => '<b style="color:' + (r >= 1.1 ? BR.up : r <= 0.9 ? BR.downTx : BR.fg) + '">' + (Math.abs(r - 1) < 0.1 ? '비슷해요' : briefRatioText_(r)) + '</b>';
  let h = T('"><tr><td valign="bottom"><div style="font-size:12px;color:' + BR.mu + '">스토리 ' + stories.length + '개 · 도달 합계</div>'
    + '<div><span style="font-size:24px;font-weight:800">' + briefNum_(rc) + '</span><span style="font-size:13px;color:' + BR.mu + '">명 · 조회 ' + briefNum_(sum('views')) + '</span></div></td>'
    + '<td valign="bottom" style="text-align:right;white-space:nowrap;padding-bottom:6px">' + (r != null ? briefChipTier_(r) : '') + '</td></tr></table>');
  if (r != null) h += '<div style="font-size:12px;color:' + BR.sub + ';margin-top:2px">' + (stories.length > 1 ? '1개 평균 ' + briefNum_(avg) + '명 · ' : '') + '평소 ' + briefNum_(b.reach) + '명보다 ' + vs(r) + '</div>';
  const mx = Math.max.apply(null, stories.map(s => s.reach).concat([b ? b.reach : 0])) || 1;
  stories.forEach(s => {
    const er = s.reach > 0 ? Math.min(1, s.exits / s.reach) : null;
    const re = [['답장', s.replies], ['공유', s.shares], ['프로필 방문', s.visits], ['팔로우', s.follows]].filter(x => x[1] > 0).map(x => x[0] + ' ' + briefNum_(x[1])).join(' · ');
    h += '<div style="border-top:1px solid ' + BR.line + ';margin-top:14px;padding-top:12px">'
      + T('"><tr><td style="font-size:13px;font-weight:700">' + s.at + ' 올림' + (s.u ? ' <a href="' + briefEsc_(s.u) + '" style="color:' + BR.up + ';font-size:12px;text-decoration:none;margin-left:4px">열기 ›</a>' : '') + '</td>'
      + '<td style="text-align:right;font-size:13px;white-space:nowrap;color:' + BR.sub + '">도달 <b style="color:' + BR.fg + '">' + briefNum_(s.reach) + '</b>명</td></tr></table>')
      + '<div style="margin-top:6px">' + bar(s.reach / mx, BR.up, BR.soft) + '</div>'
      + (er != null ? T(';margin-top:12px"><tr><td style="font-size:12px;color:' + BR.sub + '">끝까지 봄 <b style="color:' + BR.navy + '">' + briefPct_(1 - er) + '</b></td><td style="font-size:12px;color:' + BR.sub + ';text-align:right;white-space:nowrap">중간에 나감 <b style="color:' + BR.downTx + '">' + briefPct_(er) + '</b>' + (b ? ' · 평소 ' + briefPct_(b.exit) : '') + '</td></tr></table>')
        + '<div style="margin-top:4px">' + bar(1 - er, BR.navy, '#fbd5c1') + '</div>' : '')
      + (re ? '<div style="font-size:12px;color:' + BR.sub + ';margin-top:8px">' + re + '</div>' : '') + '</div>';
  });
  return h;
}
function briefAgo_(h) { const m = Math.round(h * 60); return m < 60 ? m + '분 지남' : Math.floor(m / 60) + '시간 ' + (m % 60) + '분 지남'; }

// ─ 메일 디자인(2026-10-19 3차): 막대 대신 「판정 칩」 — 2배를 넘으면 막대가 꽉 차서 얼마나 좋은지 안 보였음
//  판정: 평소의 0.7배 미만 낮음 · 1.3배 미만 평소 수준 · 2배 미만 잘 됨 · 5배 미만 아주 잘 됨 · 그 이상 대박(분석법 보고서의 vidIQ식 배수 단계)
const BR = { fg: '#191f28', sub: '#4e5968', mu: '#8b95a1', line: '#e5e8eb', soft: '#f2f4f6', up: '#0078ad', upSoft: '#e6f2f8', down: '#f26b2a', downTx: '#c2410c', downSoft: '#fdeee6', navy: '#005494' };
const BR_CH = { '인스타그램': ['인스타', '#d6336c'], '유튜브': ['유튜브', '#1864ab'], 'hong._.video': ['hong', '#0ca678'] };
const BR_TIER = [[0.7, '평소보다 낮음', '#c2410c', '#fdeee6'], [1.3, '평소 수준', '#4e5968', '#f2f4f6'], [2, '잘 됨', '#0078ad', '#e6f2f8'], [5, '아주 잘 됨', '#ffffff', '#0078ad'], [Infinity, '대박', '#ffffff', '#005494']];
function briefTier_(r) { return BR_TIER.filter(t => r < t[0])[0]; }
// 배수는 늘 「배」(122%와 7.4배가 섞여 보이던 것을 통일, 2026-10-21) · 0.1배 미만은 「0.1배 미만」
// 평소 비교 표기(2026-10-22, 보드와 같음): 「+30%」·「−40%」, 평소의 10배부터 「12.3배」
function briefRatioText_(r) { if (r >= 10) return (Math.round(r * 10) / 10) + '배'; const p = Math.round((r - 1) * 100); return p === 0 ? '±0%' : (p > 0 ? '+' : '−') + Math.abs(p).toLocaleString('ko-KR') + '%'; }
function briefVs_(r) { return (r >= 10 ? '평소의 ' : '평소 대비 ') + briefRatioText_(r); }
function briefChipTier_(r, grow) {
  const t = grow ? [0, typeof grow === 'string' ? grow : '아직 느는 중', BR.sub, BR.soft] : briefTier_(r);
  return '<span style="display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:800;white-space:nowrap;background:' + t[3] + ';color:' + t[2] + '">' + t[1] + '</span>';
}
// 이 게시물 조회수가 평소의 몇 배인지. 올린 날 밤 기록이 쌓였으면 그것, 아니면 다 늘어난 평소 조회수(fin)
function briefRatio_(x) {
  if (x.views === '' || x.views == null) return null;
  if (x.night && x.night.med > 0) return { r: x.views / x.night.med, base: x.night.med, kind: 'night' };
  if (x.usual && x.usual.med > 0) return { r: x.views / x.usual.med, base: x.usual.med, kind: 'fin' };
  return null;
}
function briefKind_(x) { const t = String(x.type || ''); return x.ch === '유튜브' ? (t ? t + ' 영상' : '영상') : x.ch === 'hong._.video' ? 'hong 릴스' : t === '이미지' ? '사진' : (t || '게시물'); }
function briefChip_(ch, type) {
  const c = BR_CH[ch] || [ch, BR.sub];
  return '<span style="display:inline-block;width:8px;height:8px;border-radius:4px;background:' + c[1] + ';margin-right:6px"></span><span style="font-size:12px;font-weight:700;color:' + c[1] + '">' + briefEsc_(c[0]) + '</span>'
    + (type ? '<span style="font-size:12px;color:' + BR.mu + '"> · ' + briefEsc_(type) + '</span>' : '');
}
function briefTile_(label, value, sub) {
  return '<td width="50%" style="padding:6px" valign="top"><div style="background:#fff;border:1px solid ' + BR.line + ';border-radius:14px;padding:14px 16px">'
    + '<div style="font-size:12px;color:' + BR.mu + ';white-space:nowrap;overflow:hidden">' + label + '</div>'
    + '<div style="font-size:24px;font-weight:800;color:' + BR.fg + ';line-height:1.3">' + value + '</div>'
    + '<div style="font-size:12px;color:' + BR.mu + ';white-space:nowrap;overflow:hidden">' + (sub || '&nbsp;') + '</div></div></td>';
}
// 게시물 한 개의 비교 항목: [이름, 이 게시물 값, 평소 값, 표시 함수, 아직 느는 중 여부]
function briefMetrics_(x) {
  const u = x.usual || {}, e = x.ex || {}, rv = (a, b, k) => a !== '' && a != null && Number(b) > 0 ? Number(a) / Number(b) * (k || 1) : null;
  const per = v => v == null ? '–' : (Math.round(v * 10) / 10) + '명';
  const out = [];
  if (x.cmp) out.push(['조회수', Number(x.views), x.cmp.base, briefNum_, x.cmp.kind === 'fin' && x.cmp.r < 1]);
  out.push(['반응률', briefReactOf_(x.ch, x.likes, x.comments, x.shares, x.saves, x.reach, x.views), u.react, briefPct_]);
  if (x.ch !== '유튜브') {
    out.push(['공유율', rv(x.shares, x.reach), u.share, briefPct_]);
    out.push(['저장률', rv(x.saves, x.reach), u.save, briefPct_]);
  }
  out.push(['좋아요율', rv(x.likes, x.views), u.like, briefPct_]);
  if (x.ch !== '유튜브') {
    out.push(['도달 1천 명당 팔로우', rv(x.follows, x.reach, 1000), e.fpk, per]);
    out.push(['도달 1천 명당 프로필 활동', rv(x.pact, x.reach, 1000), e.apk, per]);
    if (x.avgw !== '' && x.avgw != null) out.push(['릴스 평균 시청', Number(x.avgw), e.avgw, v => v == null ? '–' : (Math.round(v * 10) / 10) + '초']);
  }
  return out.filter(m => m[1] != null && !isNaN(m[1])).map(m => ({ name: m[0], v: m[1], base: m[2], fmt: m[3], grow: !!m[4], r: m[2] > 0 ? m[1] / m[2] : null }));
}
// 오늘 채널 전체(2026-10-28 담당자 「오늘 올린 콘텐츠 제외하고도 오늘 채널별로 얻은 성과 브리핑」): 어제까지 올린 게시물이 오늘 더 받은 조회·좋아요 + 팔로워·구독자
//  · 조회·좋아요 = 「일별 합계」 오늘 줄(08·12·16·20시 기록이 같은 날 줄을 덮어씀 → 20시 기록) − 그 전 기록일 줄 − 오늘 올린 게시물 값(「게시물 시간별」 20시까지 마지막 기록)
//  · 누적이 줄었으면(원본 게시물 묶음이 바뀜) 그 채널은 비교 못 함. 오늘 줄이 없으면(원본이 안 바뀐 채널은 일별 합계를 쉼) 칸을 뺌
//  · 팔로워 = 지금 − 「인스타 계정 일별」 오늘 아침 기록 · 유튜브 구독자 = 지금 − 어젯밤 메일 때 값(스크립트 속성 NIGHT_ACCT)
// 오늘 수집 오류(2026-10-30): 「실행 로그」 오늘 줄 중 오류·경고·실패가 든 것을 단계별로 묶음(「건너뜀」은 뺌). stop = 데이터가 끊기기 시작하는 오류(ALERT_RE)
function briefErrors_(ss, today) {
  const log = ss.getSheetByName(LOG), out = { groups: [], n: 0, stop: [] };
  if (!log || log.getLastRow() < 2) return out;
  const n = Math.min(1500, log.getLastRow() - 1), by = {};
  log.getRange(log.getLastRow() - n + 1, 1, n, 4).getValues().forEach(r => {
    const d = r[0] instanceof Date ? Utilities.formatDate(r[0], TZ, 'yyyy-MM-dd') : String(r[0]).slice(0, 10), s = String(r[3] || '');
    if (d !== today || /^건너뜀/.test(s)) return;
    // 같은 단계가 뒤 기록에서 정상이면 앞의 경고는 풀린 것 → 뺌(2026-11-01 아침 8시 「원본 미갱신」이 12·16·20시 정상인데도 밤 메일에 남음)
    if (!/오류|경고|실패|시간 초과/.test(s)) { const g = by[String(r[1] || '')]; if (g && /^정상/.test(s)) { out.n -= g.n; out.groups.splice(out.groups.indexOf(g), 1); delete by[g.step]; } return; }
    if (String(r[1]) === '시간 초과' && /1분 뒤 이어서 실행/.test(s)) return; // 나눠 돌기(2026-10-30 「오류 체크」): 자동으로 이어 돌아 끝까지 감
    ALERT_RE.forEach(a => { if (a[0].test(s) && out.stop.indexOf(a[1]) < 0) out.stop.push(a[1]); });
    const step = String(r[1] || '');
    if (!by[step]) { by[step] = { step: step, n: 0, msg: '' }; out.groups.push(by[step]); }
    by[step].n++; by[step].msg = s.replace(/access_token=[^&\s"]+/g, 'access_token=…'); // 마지막 메시지
    out.n++;
  });
  return out;
}
// 시트 크기(2026-10-30, 월요일 밤 메일): 스프레드시트 한도 1,000만 칸까지 여유. 칸 = 탭마다 행 수 × 열 수(빈칸 포함 — 한도가 이렇게 셈)
const CELL_LIMIT = 10000000;
function briefCells_(ss) {
  const L = ss.getSheets().map(s => [s.getName(), s.getMaxRows() * s.getMaxColumns()]).sort((a, b) => b[1] - a[1]);
  return { tot: L.reduce((a, x) => a + x[1], 0), top: L.slice(0, 5), n: L.length };
}
function briefChannels_(ss, today) {
  const own = ['인스타그램', 'hong._.video', '유튜브'], out = [];
  const rows = loadDailyTotals_(ss).filter(r => own.indexOf(r[1]) >= 0 && r[0] <= today);
  const ymdhm = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm') : String(v || '');
  const tp = {}; // 오늘 올린 게시물의 20시까지 마지막 값 {채널: {id: [조회, 좋아요]}}
  const sh = ss.getSheetByName(HOURLY_SHEET);
  if (sh && sh.getLastRow() > 1) {
    const r0 = Math.max(2, sh.getLastRow() - 800);
    sh.getRange(r0, 1, sh.getLastRow() - r0 + 1, 8).getValues().forEach(r => {
      const st = ymdhm(r[0]);
      if (st.slice(0, 10) !== today || st.slice(11, 13) > '20' || ymdhm(r[4]).slice(0, 10) !== today) return;
      (tp[r[1]] = tp[r[1]] || {})[String(r[2])] = [Number(r[6]) || 0, Number(r[7]) || 0];
    });
  }
  const prevAcct = (() => { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NIGHT_ACCT') || '{}'); } catch (e) { return {}; } })();
  const fol = {}, now = {};
  try { igxChannels_().forEach(c => { const u = igxGet_(c.conf, c.user, { fields: 'followers_count' }); now[c.ch] = partN_(u.followers_count); }); } catch (e) {}
  try { partRows_(ss, IGX_DAY_SHEET, 3).forEach(r => { const c = String(r[0]).trim(), v = partN_(r[2]); if (partD_(r[1]) === today && v != null) fol[c] = v; }); } catch (e) {}
  try { now['유튜브'] = partN_(ytaGet_('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true').items[0].statistics.subscriberCount); } catch (e) {}
  own.forEach(ch => {
    const L = rows.filter(r => r[1] === ch), t = L.filter(r => r[0] === today)[0], p = L.filter(r => r[0] < today).pop();
    const o = { ch: ch, fol: now[ch] != null ? now[ch] : null, folD: null };
    if (o.fol != null) { const b = ch === '유튜브' ? (prevAcct.d === shiftDate_(today, -1) ? prevAcct[ch] : null) : fol[ch]; if (b != null) o.folD = o.fol - b; }
    // 막대 그래프(2026-10-29 「그래프로 이해를 돕게」): 기록 사이 조회 증가 최근 7칸(누적이 줄어든 구간은 뺌)
    const R = L.filter(r => r[3] != null).sort((a, b) => a[0] < b[0] ? -1 : 1), H = [];
    for (let i = 1; i < R.length; i++) if (R[i][3] >= R[i - 1][3]) H.push({ d0: shiftDate_(R[i - 1][0], 1), d: R[i][0], v: R[i][3] - R[i - 1][3] });
    o.hist = H.slice(-7);
    if (t && p && t[3] != null && p[3] != null) {
      const sub = Object.keys(tp[ch] || {}).reduce((a, id) => [a[0] + tp[ch][id][0], a[1] + tp[ch][id][1]], [0, 0]);
      const dv = t[3] - p[3], dl = (t[4] || 0) - (p[4] || 0);
      o.days = Math.round((new Date(today) - new Date(p[0])) / 864e5);
      if (dv < 0) o.bad = 1;
      else { o.v = Math.max(0, dv - sub[0]); o.l = Math.max(0, dl - sub[1]); o.nv = sub[0]; o.nn = Object.keys(tp[ch] || {}).length; }
    }
    if (o.v != null || o.bad || o.fol != null) out.push(o);
  });
  const keep = { d: today }; own.forEach(ch => { if (now[ch] != null) keep[ch] = now[ch]; });
  try { PropertiesService.getScriptProperties().setProperty('NIGHT_ACCT', JSON.stringify(keep)); } catch (e) {}
  return out;
}
function briefHtml_(posts, stories, recent, notes, today, stamp, ideas, chans, errs, cells, extra) {
  const wrap = s => '<div style="background:' + BR.soft + ';padding:20px 12px"><div style="font-family:\'Noto Sans KR\',\'Apple SD Gothic Neo\',sans-serif;max-width:560px;margin:0 auto;color:' + BR.fg + ';line-height:1.7">' + s + '</div></div>';
  const card = s => '<div style="background:#fff;border:1px solid ' + BR.line + ';border-radius:16px;padding:16px 18px;margin:0 0 12px">' + s + '</div>';
  const h2 = (t, sub) => '<div style="margin:18px 4px 8px"><div style="font-size:16px;font-weight:800">' + t + '</div>' + (sub ? '<div style="font-size:12px;color:' + BR.mu + '">' + sub + '</div>' : '') + '</div>';
  const tbl = s => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">' + s + '</table>';
  posts.forEach(x => {
    x.cmp = briefRatio_(x); x.rc = briefReactCmp_(x); x.ms = briefMetrics_(x);
    const judged = x.rc && x.rc.few ? [] : x.ms.filter(m => m.r != null && !m.grow && m.name !== '조회수' && m.name !== '반응률'); // 강점·약점은 반응률을 이루는 세부 지표에서(표본이 적으면 안 고름)
    x.best = judged.slice().sort((a, b) => b.r - a.r)[0] || null;
    x.worst = judged.slice().sort((a, b) => a.r - b.r)[0] || null;
  });
  const rk = x => x.rc ? (x.rc.few ? 1 : 2) : 0; // 판정된 것 → 모으는 중 → 비교 불가
  posts = posts.slice().sort((a, b) => rk(b) - rk(a) || (rk(a) === 2 && rk(b) === 2 ? b.rc.r - a.rc.r : 0) || (Number(b.views) || 0) - (Number(a.views) || 0));
  const withRc = posts.filter(x => x.rc), judgedRc = withRc.filter(x => !x.rc.few), goodRc = judgedRc.filter(x => x.rc.r >= 1.3).length;
  const sumV = posts.reduce((a, x) => a + (Number(x.views) || 0), 0), sumF = posts.reduce((a, x) => a + (Number(x.follows) || 0), 0), hasF = posts.some(x => x.follows !== '' && x.follows != null);
  const top = judgedRc[0];
  let h = '';
  // 머리: 오늘의 한 줄
  h += '<div style="background:' + BR.up + ';background:linear-gradient(135deg,' + BR.up + ',' + BR.navy + ');border-radius:18px;padding:20px 22px;color:#fff;margin-bottom:6px">'
    + '<div style="font-size:12px;opacity:.85">SNS 밤 브리핑 · ' + briefDay_(today) + ' ' + stamp.slice(11) + ' 기준</div>'
    + '<div style="font-size:22px;font-weight:800;line-height:1.4;word-break:keep-all">' + (posts.length ? '오늘 올린 콘텐츠 <span style="white-space:nowrap">' + posts.length + '개</span>' : '오늘은 올린 콘텐츠가 없어요') + '</div>'
    + (!posts.length && chans && chans.some(o => o.v != null) ? '<div style="font-size:14px;opacity:.95;line-height:1.6;margin-top:4px;word-break:keep-all">그래도 지난 게시물이 오늘 <b>조회 +' + briefNum_(chans.reduce((a, o) => a + (o.v || 0), 0)) + '</b>를 더 받았어요</div>' : '')
    + (top ? '<div style="font-size:14px;opacity:.95;line-height:1.6;margin-top:4px">반응 1등 「' + briefEsc_(briefTitle_(top.title, 18)) + '」' + (top.best && top.best.r >= 1.3 ? '<br>' + top.best.name + ' ' + briefVs_(top.best.r) : '') + '</div>' : '') + '</div>';
  // 오늘 수집 오류(2026-10-30): 실행 로그의 오류·경고를 단계별 한 줄로. 데이터가 끊기는 오류는 빨간 글자로 맨 위(빨강 = 경보만)
  if (errs && errs.groups.length) {
    let g = errs.stop.map(s => '<div style="font-size:13px;font-weight:800;color:#c92a2a;line-height:1.6;margin-bottom:4px">' + briefEsc_(s) + '</div>').join('');
    errs.groups.slice(0, 8).forEach((x, i) => {
      g += '<div style="' + (i || errs.stop.length ? 'border-top:1px solid ' + BR.line + ';' : '') + 'padding:8px 0">'
        + '<div style="font-size:13px;font-weight:700">' + briefEsc_(x.step) + (x.n > 1 ? ' <span style="font-weight:400;color:' + BR.mu + '">' + x.n + '번</span>' : '') + '</div>'
        + '<div style="font-size:12px;color:' + BR.sub + ';line-height:1.5;word-break:break-all">' + briefEsc_(x.msg.slice(0, 140)) + '</div></div>';
    });
    if (errs.groups.length > 8) g += '<div style="font-size:12px;color:' + BR.mu + ';padding-top:6px">그 밖 ' + (errs.groups.length - 8) + '개 단계 · 실행 로그에서 확인</div>';
    h += h2('오늘 수집 오류', '실행 로그 오류·경고 ' + errs.n + '줄 · 단계마다 마지막 메시지') + card(g);
  } else if (errs) h += '<div style="font-size:12px;color:' + BR.mu + ';margin:10px 4px 0">오늘 수집 오류 없음</div>';
  // 오늘의 반응 순위(맨 위): 줄마다 한 가지만 — 1줄 순위·채널·판정 칩, 2줄 제목(두 줄까지), 3줄 반응률·강점
  if (withRc.length) {
    let g = '';
    withRc.forEach((x, i) => {
      const bd = i ? 'border-top:1px solid ' + BR.line + ';' : '';
      const strong = x.best && x.best.r >= 1.3 ? ' · 강점 <b style="color:' + BR.up + '">' + x.best.name + '</b> ' + briefVs_(x.best.r) : '';
      g += '<tr><td style="' + bd + 'padding:12px 0 2px;line-height:1.5"><span style="font-size:15px;font-weight:800;margin-right:8px">' + (i + 1) + '</span>' + briefChip_(x.ch, x.type) + '</td>'
        + '<td style="' + bd + 'padding:12px 0 2px;text-align:right;line-height:1.5">' + (x.rc.few ? briefChipTier_(0, '모으는 중') : briefChipTier_(x.rc.r)) + '</td></tr>'
        + '<tr><td colspan="2" style="padding:4px 0 0;font-size:14px;font-weight:700;line-height:1.5">' + briefEsc_(briefTitle_(x.title, 40)) + '</td></tr>'
        // 반응이 좋아도 조회가 적을 수 있어 조회·경과 시간을 같은 줄에(2026-10-21)
        + '<tr><td colspan="2" style="padding:4px 0 12px;font-size:12px;color:' + BR.sub + ';line-height:1.5">'
        + (x.rc.few ? (x.ch === '인스타그램' ? '도달 ' : '조회 ') + briefNum_(x.rc.den) + ' · ' + x.rc.min + ' 넘으면 반응을 판정해요' : '반응률 ' + (x.rc.r >= 10 ? '평소의' : '평소 대비') + ' <b style="color:' + BR.fg + '">' + briefRatioText_(x.rc.r) + '</b>' + strong)
        + (x.rc.few && x.ch !== '인스타그램' ? '' : ' · 조회 ' + briefNum_(x.views)) + ' · ' + Math.floor(x.hours) + '시간째</td></tr>';
    });
    h += h2('오늘의 반응 순위', '반응률로 매긴 순위 · 올린 직후엔 높게 나오는 편이라 내일 다시 봐요');
    h += card(tbl(g) + '<div style="margin-top:4px;padding-top:12px;border-top:1px solid ' + BR.line + ';font-size:11px;color:' + BR.mu + ';line-height:2.4">'
      + BR_TIER.map((t, i) => '<span style="white-space:nowrap;margin-right:10px"><span style="display:inline-block;padding:0 8px;border-radius:999px;line-height:1.8;background:' + t[3] + ';color:' + t[2] + ';font-weight:700">' + t[1] + '</span> '
        + (i === 0 ? '−30% 미만' : i === 4 ? '+400% 이상' : briefRatioText_(BR_TIER[i - 1][0]) + '~' + briefRatioText_(t[0])) + '</span>').join(' ') + '</div>');
  }
  // 숫자 타일 — 오늘 올린 게시물이 없으면 0·「–」뿐이라 뺌(2026-10-23 「올린 게 없는데 이게 필요한 요소일까?」, 스토리는 아래 「스토리」 칸에 따로)
  const sv = stories.reduce((a, s) => a + s.views, 0);
  if (posts.length) h += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 -6px"><tr>'
    + briefTile_('오늘 게시물 조회수 합계', briefNum_(sumV), '게시물 ' + posts.length + '개')
    + briefTile_('반응률 잘 됨 이상', judgedRc.length ? goodRc + ' / ' + judgedRc.length : '–', '평소 대비 +30% 이상 · 판정된 것만') + '</tr><tr>'
    + briefTile_('오늘 게시물로 새 팔로우', hasF ? briefNum_(sumF) + '명' : '–', hasF ? '인스타·hong 피드 게시물' : '릴스는 메타가 주지 않음')
    + briefTile_('오늘 스토리 조회수', stories.length ? briefNum_(sv) : '–', '스토리 ' + stories.length + '개') + '</tr></table>';
  // 채널 전체 오늘(2026-10-28): 어제까지 올린 게시물이 오늘 더 받은 조회 + 팔로워 — briefChannels_
  if (chans && chans.length) {
    let g = '';
    chans.forEach((o, i) => {
      const bd = i ? 'border-top:1px solid ' + BR.line + ';' : '';
      const fd = o.folD == null ? '' : ' <span style="color:' + (o.folD > 0 ? BR.up : o.folD < 0 ? BR.downTx : BR.mu) + '">' + (o.folD > 0 ? '+' : o.folD < 0 ? '−' : '±') + Math.abs(o.folD).toLocaleString('ko-KR') + '</span>';
      const fl = o.fol != null ? (o.ch === '유튜브' ? '구독자 ' : '팔로워 ') + Number(o.fol).toLocaleString('ko-KR') + fd : '';
      const main = o.bad ? '<span style="font-size:13px;color:' + BR.mu + '">원본 게시물 묶음이 바뀌어 오늘은 비교하지 못해요</span>'
        : o.v != null ? '<span style="font-size:20px;font-weight:800">+' + briefNum_(o.v) + '</span><span style="font-size:12px;color:' + BR.mu + '"> 조회</span>'
        : '<span style="font-size:13px;color:' + BR.mu + '">오늘 기록이 없어요</span>';
      const subl = [o.v != null ? '좋아요 +' + briefNum_(o.l) : '', o.nn ? '오늘 올린 ' + o.nn + '개는 빼고 셈(+' + briefNum_(o.nv) + ')' : '', o.days > 1 ? o.days + '일치 · 지난 기록부터' : ''].filter(Boolean).join(' · ');
      g += '<tr><td style="' + bd + 'padding:12px 0 2px">' + briefChip_(o.ch) + '</td><td style="' + bd + 'padding:12px 0 2px;text-align:right;font-size:13px;font-weight:700;white-space:nowrap">' + fl + '</td></tr>'
        + '<tr><td colspan="2" style="padding:2px 0 ' + (subl ? '0' : '12px') + '">' + main + '</td></tr>'
        + (subl ? '<tr><td colspan="2" style="padding:2px 0 ' + (o.hist && o.hist.length > 1 && !o.bad ? '0' : '12px') + ';font-size:12px;color:' + BR.sub + ';line-height:1.5">' + subl + '</td></tr>' : '')
        + (o.hist && o.hist.length > 1 && !o.bad ? '<tr><td colspan="2" style="padding:10px 0 14px">' + briefBars_(o, today) + '</td></tr>' : '');
    });
    h += h2('채널 전체 오늘', '어제까지 올린 게시물이 오늘 더 받은 조회 · 20시 기록<br>팔로워는 인스타·hong 오늘 아침, 유튜브 어젯밤과 비교');
    const sw = (c, t) => '<span style="white-space:nowrap;margin-right:12px"><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + c + ';margin-right:4px"></span>' + t + '</span>';
    h += card(tbl(g) + '<div style="padding-top:10px;border-top:1px solid ' + BR.line + ';font-size:11px;color:' + BR.mu + ';line-height:1.8">막대 = 하루 동안 늘어난 조회 전체<br>' + sw(BR.up, '오늘 · 어제까지 올린 게시물') + sw('#8cc4df', '오늘 올린 게시물') + sw('#d1d6db', '지난 날') + '</div>');
  }
  // 게시물별 카드
  if (posts.length) h += h2('게시물별 자세히', '반응 좋은 순 · 지표마다 같은 형식의 평소와 견줘요');
  const stat = (k, v) => '<td width="20%" style="padding:3px" valign="top"><div style="background:' + BR.soft + ';border-radius:10px;padding:6px 8px;text-align:center"><div style="font-size:11px;color:' + BR.mu + '">' + k + '</div><div style="font-size:14px;font-weight:800">' + v + '</div></div></td>';
  posts.forEach(x => {
    const c = BR_CH[x.ch] || [x.ch, BR.sub];
    let s = '<div style="border-left:4px solid ' + c[1] + ';padding-left:12px;margin-left:-6px">' + briefChip_(x.ch, x.type)
      + '<div style="font-size:16px;font-weight:800;margin:2px 0 0;line-height:1.5">' + briefEsc_(briefTitle_(x.title)) + '</div>'
      + '<div style="font-size:12px;color:' + BR.mu + '">' + Utilities.formatDate(x.at, TZ, 'HH:mm') + ' 올림 · ' + briefAgo_(x.hours) + '</div></div>';
    // 한 줄 요약
    const hasBest = x.best && x.best.r >= 1.3, hasWorst = x.worst && x.worst !== x.best && x.worst.r < 0.7;
    if (hasBest || hasWorst) {
      const line = (lab, m, col) => '<tr><td style="font-size:12px;color:' + BR.mu + ';width:36px;padding:2px 0">' + lab + '</td><td style="font-size:13px;padding:2px 0"><b style="color:' + col + '">' + m.name + '</b> ' + briefVs_(m.r) + '</td><td style="text-align:right;padding:2px 0">' + briefChipTier_(m.r) + '</td></tr>';
      s += '<div style="background:' + BR.soft + ';border-radius:12px;padding:10px 12px;margin-top:10px">' + tbl((hasBest ? line('강점', x.best, BR.up) : '') + (hasWorst ? line('약점', x.worst, BR.downTx) : '')) + '</div>';
    }
    // 원래 숫자
    s += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:10px -3px 0"><tr>' + stat('조회수', briefNum_(x.views)) + stat('좋아요', briefNum_(x.likes)) + stat('댓글', briefNum_(x.comments))
      + (x.ch !== '유튜브' ? stat('공유', briefNum_(x.shares)) + stat('저장', briefNum_(x.saves)) : '<td></td><td></td>') + '</tr></table>';
    // 지표별 평소 비교 표
    let t = '<tr><td style="font-size:11px;color:' + BR.mu + ';padding:8px 0 4px">지표</td><td style="font-size:11px;color:' + BR.mu + ';text-align:right;padding:8px 6px 4px">이 게시물</td><td style="font-size:11px;color:' + BR.mu + ';text-align:right;padding:8px 6px 4px">평소</td><td style="font-size:11px;color:' + BR.mu + ';text-align:right;padding:8px 0 4px">판정</td></tr>';
    x.ms.forEach(m => {
      t += '<tr><td style="font-size:13px;padding:6px 0;border-top:1px solid ' + BR.line + '">' + m.name + '</td>'
        + '<td style="font-size:13px;font-weight:800;text-align:right;padding:6px;border-top:1px solid ' + BR.line + ';white-space:nowrap">' + m.fmt(m.v) + '</td>'
        + '<td style="font-size:13px;color:' + BR.mu + ';text-align:right;padding:6px;border-top:1px solid ' + BR.line + ';white-space:nowrap">' + (m.base > 0 ? m.fmt(m.base) : '–') + '</td>'
        + '<td style="text-align:right;padding:6px 0;border-top:1px solid ' + BR.line + '">' + (m.r != null ? briefChipTier_(m.r, m.grow) : '<span style="font-size:12px;color:' + BR.mu + '">기준 없음</span>') + '</td></tr>';
    });
    s += '<div style="margin-top:6px">' + tbl(t) + '</div>';
    if (x.cmp && x.cmp.kind === 'fin' && x.cmp.r < 1) s += '<div style="font-size:11px;color:' + BR.mu + '">조회수 평소 = 조회가 다 늘어난 게시물 값이라, 올린 지 ' + Math.max(1, Math.round(x.hours)) + '시간인 지금은 낮게 나와요</div>';
    if (x.url) s += '<div style="margin-top:10px"><a href="' + briefEsc_(x.url) + '" style="color:' + BR.up + ';font-size:13px;font-weight:700;text-decoration:none">게시물 열기 ›</a></div>';
    h += card(s);
  });
  if (!posts.length) {
    let s = '<div style="font-size:16px;font-weight:800">오늘 올린 콘텐츠 없음</div>';
    if (ideas && ideas.length) {
      s = '<div style="font-size:16px;font-weight:800">참고하면 좋을 것</div><div style="font-size:12px;color:' + BR.mu + ';margin:2px 0 6px">오늘 올린 게 없어서 대신 · 숫자는 같은 형식 평소 대비</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">';
      ideas.forEach(r => { const up = r[3] >= 1; s += '<tr><td style="padding:10px 0;border-top:1px solid ' + BR.line + '"><div style="font-size:12px;color:' + BR.sub + '">' + briefEsc_(r[0]) + '</div><div style="font-size:14px;font-weight:700;color:' + BR.fg + '"><span style="color:' + (BR_CH[r[1]] || ['', BR.sub])[1] + '">' + (BR_CH[r[1]] || [r[1]])[0] + '</span> ' + briefEsc_(briefTidy_(r[2])) + '</div></td><td style="padding:10px 0 10px 10px;border-top:1px solid ' + BR.line + ';text-align:right;white-space:nowrap;font-size:15px;font-weight:800;color:' + (up ? BR.up : BR.downTx) + '">' + briefRatioText_(r[3]) + '</td></tr>'; });
      s += '</table>';
    } else if (recent.length) {
      s += '<div style="font-size:12px;color:' + BR.mu + ';margin:4px 0 6px">최근 3일 게시물 · 오늘 아침 기록</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px">';
      recent.slice(0, 10).forEach(r => { s += '<tr><td style="padding:4px 0;border-top:1px solid ' + BR.line + '">' + Number(r.d.slice(5, 7)) + '/' + Number(r.d.slice(8)) + ' ' + briefChip_(r.ch, '') + ' ' + briefEsc_(briefTitle_(r.title, 22)) + '</td><td style="padding:4px 0;border-top:1px solid ' + BR.line + ';text-align:right;font-weight:700;white-space:nowrap">조회수 ' + briefNum_(r.views) + '</td></tr>'; });
      s += '</table>';
    } else s += '<div style="font-size:12px;color:' + BR.mu + '">최근 3일에도 올린 게시물이 없어요</div>';
    h += card(s);
  }
  if (stories.length) h += h2('스토리', '오늘 올린 스토리 · 평소 = 지난 30일 스토리 1개 중간값') + card(briefStoryHtml_(stories));
  // 시트 크기(월요일): 1,000만 칸 한도 대비 · 큰 탭 5개. 데이터를 지우는 정리는 하지 않고 여유만 봄
  if (cells) {
    const pc = cells.tot / CELL_LIMIT, wan = v => (Math.round(v / 1000) / 10).toLocaleString('ko-KR') + '만';
    let g = '<div style="font-size:20px;font-weight:800">' + wan(cells.tot) + ' <span style="font-size:12px;font-weight:400;color:' + BR.mu + '">칸 · 한도의 ' + Math.round(pc * 100) + '%</span></div>'
      + '<div style="background:' + BR.soft + ';border-radius:999px;height:8px;margin:8px 0 6px;overflow:hidden"><div style="width:' + Math.min(100, Math.round(pc * 100)) + '%;height:8px;background:' + (pc >= 0.8 ? '#c92a2a' : BR.up) + '"></div></div>';
    cells.top.forEach(t => {
      g += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="font-size:13px;padding:5px 0;border-top:1px solid ' + BR.line + '">' + briefEsc_(t[0]) + '</td>'
        + '<td style="font-size:13px;font-weight:700;text-align:right;padding:5px 0;border-top:1px solid ' + BR.line + ';white-space:nowrap">' + wan(t[1]) + ' 칸</td></tr></table>';
    });
    h += h2('시트 크기', '월요일마다 · 탭 ' + cells.n + '개 · 한도 1,000만 칸') + card(g);
  }
  if (posts.some(x => x.ch === '유튜브')) notes.push('유튜브 시청 시간·구독 증감·유입 경로는 분석 API가 1~2일 늦게 줘서 오늘 메일에는 없어요 · 보드 유튜브 탭에서 확인');
  if (notes.length) h += '<div style="font-size:12px;color:' + BR.mu + ';margin:4px 4px 12px">' + notes.map(briefEsc_).join('<br>') + '</div>';
  h += '<div style="text-align:center;margin:18px 0 6px"><a href="' + BOARD_URL + '" style="display:inline-block;background:' + BR.up + ';color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:800;font-size:14px">성과 보드에서 자세히 보기</a></div>';
  h += '<div style="font-size:11px;color:' + BR.mu + ';text-align:center;line-height:1.6">반응률 = 인스타는 좋아요·댓글·공유·저장 ÷ 도달, 유튜브·hong은 좋아요·댓글 ÷ 조회수<br>평소 = 최근 1년 같은 형식 게시물을 그 값 순으로 줄 세웠을 때 가운데 값 · 광고 제외</div>';
  return wrap(h + (extra || ''));
}

// ───────── 밤 묶음 메일(2026-11-10 담당자 「비슷한 시간대에 오는 건 하나로」 → 「밤 성과를 22시로 합쳐」) ─────────
// 22시 메일 하나에 ① 밤 성과(위) ② JJ 스튜디오 확인할 것 ③ Claude 업무 브리핑을 싣는다. 못 읽은 칸만 빠지고 메일은 나간다
// ② JJ 서버(History.gs hsDigest_)가 기획서 시트 「밤 메일 대기」 탭에 [시각, 보호 칸, 실행 실패, html]을 쌓고, 여기서 메일을 보낸 뒤 지운다
//    (시트 ID는 저장소 밖 gas/JjPlan.gs의 JJ_PLAN_ID — 공개 저장소라 넣지 않음)
// ③ PC(_도구/scripts/업무브리핑/run.ps1 -Evening, 21:30)가 드라이브 「업무 브리핑.json」 {day, at, html}에 쓴 것 중 오늘 것만
const NIGHT_JJ_TAB = '밤 메일 대기';
function nightWork_(today) {
  const it = DriveApp.getFilesByName('업무 브리핑.json'); let best = null;
  while (it.hasNext()) { const f = it.next(); if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f; }
  if (!best) return null;
  const j = JSON.parse(best.getBlob().getDataAsString('UTF-8'));
  return j && j.day === today && j.html ? j : null;
}
function nightJj_() {
  if (typeof JJ_PLAN_ID === 'undefined' || !JJ_PLAN_ID) return null;
  const sh = SpreadsheetApp.openById(JJ_PLAN_ID).getSheetByName(NIGHT_JJ_TAB);
  if (!sh || sh.getLastRow() < 2) return null;
  const n = sh.getLastRow() - 1, rows = sh.getRange(2, 1, n, 4).getValues().filter(r => String(r[3]).trim());
  if (!rows.length) return null;
  return { sh: sh, n: n, rows: rows, cnt: rows.reduce((a, r) => a + (Number(r[1]) || 0) + (Number(r[2]) || 0), 0) };
}
function nightExtra_(jj, work) {
  const h1 = (t, sub) => '<div style="margin:30px 4px 10px;padding-top:16px;border-top:2px solid ' + BR.line + '"><div style="font-size:19px;font-weight:800">' + t + '</div>' + (sub ? '<div style="font-size:12px;color:' + BR.mu + '">' + sub + '</div>' : '') + '</div>';
  const card = s => '<div style="background:#fff;border:1px solid ' + BR.line + ';border-radius:16px;padding:16px 18px;margin:0 0 12px">' + s + '</div>';
  let h = '';
  if (jj) h += h1('JJ 스튜디오 확인할 것', '기획서 보호 칸이 이력 없이 바뀐 것·자동매칭 실행 실패') + jj.rows.map(r => card(String(r[3]))).join('');
  if (work) h += h1('Claude 업무 브리핑', '오늘 Claude Code로 한 일 · 이번 주 편성 · 꼭 답할 결정') + work.html;
  return h;
}

// ───────── 보드 분석 데이터(part, 2026-10-20): API로 쌓은 탭을 보드가 필요할 때 따로 받음 ─────────
// doGet ?part=yt(유튜브 채널 일별·영상별 분석·유입 경로·시청자·채널 검색어) | ig(인스타 계정 일별·게시물 추가 지표·팔로워 분포·스토리)
//       | yv&v=<영상 ID>(그 영상의 시청 지속 곡선·검색어). 기본 응답(약 1MB)에 넣지 않아 첫 화면이 느려지지 않음
//  · JSONP 콜백은 __sbData 또는 __sbP + 숫자(동시에 여러 개 부를 수 있게). 캐시는 part마다 따로, 매일 기록 때 비움
const PART_CB = /^__sbP\d{1,6}$/;
const PART_TABS = { yt: 1, ig: 1, yv: 1, today: 1, ytb: 1, hreel: 1, yc: 1, ma: 1, sm: 1, pair: 1, blog: 1, mt: 1 };
function buildPart_(part, e) {
  const ss = SpreadsheetApp.openById(SS_ID);
  if (part === 'yt') return partYt_(ss);
  if (part === 'ig') return partIg_(ss);
  if (part === 'yv') return partYv_(ss, String((e && e.parameter && e.parameter.v) || '').replace(/[^\w-]/g, '').slice(0, 20));
  if (part === 'today') return partToday_(ss);
  if (part === 'ytb') return partYtb_(ss);
  if (part === 'hreel') return partHreel_(ss);
  if (part === 'ma') return partMetaAudit_();
  if (part === 'sm') return partSm_(ss);
  if (part === 'pair') return partPair_(ss);
  if (part === 'blog') return partBlog_();
  if (part === 'mt') return partMetaToday_();
  if (part === 'yc') { const lg = ss.getSheetByName(LOG), ln = lg ? Math.min(40, lg.getLastRow() - 1) : 0; return { rows: partRows_(ss, YC_SHEET, 6).map(r => [String(r[0]), String(r[1]), String(r[2]), String(r[3]), partN_(r[4]), String(r[5])]), log: ln > 0 ? lg.getRange(lg.getLastRow() - ln + 1, 1, ln, 4).getDisplayValues().reverse().map(r => r.map(x => String(x).slice(0, 300))) : [], ts: Date.now() }; } // log = 실행 로그 최근 40줄(확인용 시트가 2시간마다라 늦을 때)
  return { error: 'part' };
}
function partRows_(ss, name, cols) {
  const sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, cols).getValues();
}
const partN_ = v => v === '' || v == null || isNaN(Number(v)) ? null : Number(v);
// 숫자 칸이 날짜 서식이면 getValues가 Date를 줌 → 시트 일련번호(= 원래 숫자)로 되돌림
const partSer_ = v => v instanceof Date ? Math.round(((v.getTime() - Date.UTC(1899, 11, 30)) / 86400000 + 0.375) * 10) / 10 : partN_(v);
const partD_ = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10);
// 공식 블로그(2026-12-02): PC가 매일 08:45 네이버 블로그 통계를 받아 요약(_도구/scripts/블로그/보드요약.cjs)을 드라이브 「블로그 통계.json」에 씀 → 가장 최근 파일을 그대로
function partBlog_() {
  const it = DriveApp.getFilesByName('블로그 통계.json'); let best = null;
  while (it.hasNext()) { const f = it.next(); if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f; }
  if (!best) return { error: '블로그 통계 파일이 아직 없어요' };
  return JSON.parse(best.getBlob().getDataAsString('UTF-8'));
}
function partYt_(ss) {
  // 채널 일별 [날짜, 조회, 시청 시간(분), 평균 시청(초), 구독 증가, 구독 감소, 좋아요, 댓글, 공유]
  const day = partRows_(ss, '유튜브 채널 일별', 9).map(r => [partD_(r[0])].concat(r.slice(1, 9).map(partN_))).filter(r => /^\d{4}-\d{2}-\d{2}$/.test(r[0]))
    .sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  // 영상별 {영상 ID: [구독 증가, 구독 감소, 공유, 평균 시청률(%), 시청 시간(분)]}
  const vid = {};
  partRows_(ss, '유튜브 영상 분석', 6).forEach(r => { const id = String(r[0]).trim(); if (id) vid[id] = r.slice(1, 6).map(partN_); });
  // 영상별 유입 경로 {영상 ID: [[경로 번호, 조회, 시청 시간(분)], …]}, 경로 이름은 srcN
  const srcN = [], si = {}, src = {};
  partRows_(ss, '유튜브 유입 경로', 6).forEach(r => {
    const id = String(r[0]).trim(), s = String(r[3]).trim(), v = partN_(r[4]);
    if (!id || !s || !v) return;
    if (!(s in si)) { si[s] = srcN.length; srcN.push(s); }
    (src[id] = src[id] || []).push([si[s], v, partN_(r[5])]);
  });
  // 시청자: 최근 28일 + 최근 24달 [기간, 구분, 항목, 값]
  const cut = shiftDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), -740).slice(0, 7);
  const aud = partRows_(ss, '유튜브 시청자', 4).map(r => [r[0] instanceof Date ? Utilities.formatDate(r[0], TZ, 'yyyy-MM') : String(r[0]).trim(), String(r[1]).trim(), String(r[2]).trim(), partN_(r[3])])
    .filter(r => r[3] != null && (r[0] === '최근 28일' || r[0] >= cut));
  // 채널 전체 검색어(최근 28일)
  const kw = partRows_(ss, '유튜브 검색어', 4).filter(r => String(r[0]).indexOf('(채널 전체') === 0).map(r => [String(r[2]), partN_(r[3])]).filter(r => r[1]).sort((a, b) => b[1] - a[1]).slice(0, 30);
  // 노출·노출 클릭률(보고서 API): 날짜별 [날짜, 노출, 클릭률] · 영상별 {ID: [노출, 클릭률]}. 클릭률은 노출 가중, 값이 %로 오면 0~1로 바꿈
  const imD = {}, imV = {};
  let ctrMax = 0;
  partRows_(ss, '유튜브 노출', 4).forEach(r => {
    const d = partD_(r[0]), id = String(r[1]).trim(), n = partN_(r[2]), c = partN_(r[3]) || 0;
    if (!n || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    if (c > ctrMax) ctrMax = c;
    const a = imD[d] = imD[d] || [0, 0], b = imV[id] = imV[id] || [0, 0];
    a[0] += n; a[1] += n * c; b[0] += n; b[1] += n * c;
  });
  const cu = ctrMax > 1 ? 100 : 1;
  const imp = Object.keys(imD).sort().map(d => [d, imD[d][0], imD[d][1] / imD[d][0] / cu]);
  const vimp = {};
  Object.keys(imV).forEach(id => { vimp[id] = [imV[id][0], imV[id][1] / imV[id][0] / cu]; });
  // 형식별 일별 [날짜, 형식, 조회, 시청 시간(분), 구독 증가]
  const ctype = partRows_(ss, '유튜브 유형 일별', 5).map(r => [partD_(r[0]), String(r[1]).trim(), partN_(r[2]), partN_(r[3]), partN_(r[4])])
    .filter(r => r[1] && r[2] != null && /^\d{4}-\d{2}-\d{2}$/.test(r[0])).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  // 재생목록 조회 상위 [이름, 영상 수, 조회, 시청 시간(분), 평균 시청(초)]
  const pl = partRows_(ss, '유튜브 재생목록', 8).map(r => [String(r[1]), partN_(r[3]), partN_(r[4]), partN_(r[6]), partN_(r[7])]).filter(r => r[2]).sort((a, b) => b[2] - a[2]).slice(0, 12);
  // 영상 추가 지표 {ID: [재생목록 추가, 재생목록 제거, 싫어요, 카드 노출, 카드 클릭]}
  const vx = {};
  partRows_(ss, '유튜브 영상 추가 지표', 6).forEach(r => { const id = String(r[0]).trim(); if (id) vx[id] = r.slice(1, 6).map(partN_); });
  // 댓글 {ID: [받아 둔 댓글 수, 우리 채널이 답한 댓글 수]}
  const cm = {}, cmV = {};
  partRows_(ss, '유튜브 댓글', 2).forEach(r => { const id = String(r[1]).trim(); if (!id) return; cmV[String(r[0])] = id; (cm[id] = cm[id] || [0, 0])[0]++; });
  const ans = {};
  partRows_(ss, '유튜브 답글', 7).forEach(r => { if (String(r[6]).trim() && !ans[r[1]] && cmV[r[1]]) { ans[r[1]] = 1; cm[cmV[r[1]]][1]++; } });
  return { day: day, vid: vid, srcN: srcN, src: src, aud: aud, kw: kw, imp: imp, vimp: vimp, ctype: ctype, pl: pl, vx: vx, cm: cm };
}
function partIg_(ss) {
  // 계정 일별 [채널, 날짜, 팔로워, 새 팔로워, 도달, 조회, 프로필 방문, 링크 클릭, 참여 계정]
  const day = partRows_(ss, IGX_DAY_SHEET, IGX_DAY_HEAD.length).map(r => [String(r[0]).trim(), partD_(r[1]), partN_(r[2]), partN_(r[5]), partN_(r[6]), partN_(r[7]), partN_(r[8]), partN_(r[9]), partN_(r[10])])
    .filter(r => r[0] && /^\d{4}-\d{2}-\d{2}$/.test(r[1])).sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
  // 게시물 추가 지표 {게시물 주소: [팔로우 유입, 프로필 방문, 프로필 활동, 상호작용, 릴스 평균 시청(초), 릴스 총 시청(초), 조회(광고 포함), 좋아요(광고 포함), 댓글(광고 포함), 리포스트]}
  // 2026-12-13: 광고 포함 4칸(M~P) 뒤에 더함 — 보드 조회·좋아요는 오가닉만이라 광고 게시물 상세에 함께 보임
  const post = {};
  partRows_(ss, '인스타 게시물 추가', 16).forEach(r => { const u = String(r[4]).split('?')[0].replace(/\/+$/, ''); if (u) post[u] = r.slice(5, 11).concat(r.slice(12, 16)).map(partSer_); });
  // 팔로워 분포: 채널마다 가장 최근 기록일만 [채널, 구분, 항목, 팔로워 수]
  const dm = partRows_(ss, IGX_DEMO_SHEET, 5).map(r => [partD_(r[0]), String(r[1]).trim(), String(r[2]).trim(), String(r[3]).trim(), partN_(r[4])]);
  const lastD = {}; dm.forEach(r => { if (!lastD[r[1]] || r[0] > lastD[r[1]]) lastD[r[1]] = r[0]; });
  const demo = dm.filter(r => r[0] === lastD[r[1]] && r[4] != null).map(r => r.slice(1));
  // 스토리 [채널, 게시 시각, 유형, 조회, 도달, 답장, 공유, 상호작용, 팔로우, 프로필 방문, 탭 다음, 탭 이전, 나가기, 다음 스토리]
  const story = partRows_(ss, IGX_STORY_SHEET, 16).map(r => [String(r[0]).trim(), r[2] instanceof Date ? Utilities.formatDate(r[2], TZ, 'yyyy-MM-dd HH:mm') : String(r[2]), String(r[3])].concat(r.slice(5, 16).map(partN_)))
    .filter(r => r[0]).sort((a, b) => a[1] < b[1] ? 1 : -1);
  // 팔로워 구분 [채널, 날짜, 도달 팔로워, 도달 비팔로워, 도달 알 수 없음, 조회 팔로워, 조회 비팔로워, 조회 알 수 없음]
  const ft = partRows_(ss, '인스타 팔로워 구분', 8).map(r => [String(r[0]).trim(), partD_(r[1])].concat(r.slice(2, 8).map(partN_)))
    .filter(r => r[0] && /^\d{4}-\d{2}-\d{2}$/.test(r[1])).sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
  // 팔로우·언팔로우 일별 [채널, 날짜, 팔로우, 언팔로우]
  const fu = {};
  partRows_(ss, IGX_MORE_SHEET, 5).forEach(r => {
    if (String(r[2]).trim() !== '팔로우·언팔로우') return;
    const k = String(r[0]).trim() + '|' + partD_(r[1]), o = fu[k] = fu[k] || [String(r[0]).trim(), partD_(r[1]), null, null];
    if (String(r[3]).trim() === '팔로우') o[2] = partN_(r[4]); else if (String(r[3]).trim() === '언팔로우') o[3] = partN_(r[4]);
  });
  const fol = Object.keys(fu).map(k => fu[k]).sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
  // 도달·반응한 사람 분포: 채널마다 최근 기록일 [채널, 지표, 구분, 항목, 사람 수]
  const rdAll = partRows_(ss, '인스타 도달·반응 분포', 6).map(r => [partD_(r[0]), String(r[1]).trim(), String(r[2]).trim(), String(r[3]).trim(), String(r[4]).trim(), partN_(r[5])]);
  const rdD = {}; rdAll.forEach(r => { if (!rdD[r[1]] || r[0] > rdD[r[1]]) rdD[r[1]] = r[0]; });
  const reachDemo = rdAll.filter(r => r[0] === rdD[r[1]] && r[5] != null).map(r => r.slice(1));
  // 게시물 ID → 주소(「인스타 게시물 추가」·「인스타 과거 게시물(API)」)
  const url = {};
  partRows_(ss, '인스타 과거 게시물(API)', 4).forEach(r => { if (r[0] && r[3]) url[String(r[0])] = String(r[3]).split('?')[0].replace(/\/+$/, ''); });
  partRows_(ss, '인스타 게시물 추가', 5).forEach(r => { if (r[1] && r[4]) url[String(r[1])] = String(r[4]).split('?')[0].replace(/\/+$/, ''); });
  // 게시물 세부 {주소: [[지표, 구분, 값], …]}
  const pm = {};
  partRows_(ss, '인스타 게시물 세부', 5).forEach(r => { const u = url[String(r[1])]; const v = partN_(r[4]); if (u && v != null) (pm[u] = pm[u] || []).push([String(r[2]), String(r[3]), v]); });
  // 댓글 {주소: [댓글 수, 우리가 답한 댓글 수]} + 최근 30일 답하지 않은 댓글(내용·좋아요·주소만, 작성자 정보는 받지 않음)
  const cmt = {}, todo = [], cut30 = shiftDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), -30);
  partRows_(ss, '인스타 댓글', 9).forEach(r => {
    if (String(r[2]).trim()) return; // 답글 줄
    const u = url[String(r[3])] || '', key = u || String(r[3]), o = cmt[key] = cmt[key] || [0, 0], ok = !!String(r[8]).trim();
    o[0]++; if (ok) o[1]++;
    const at = r[4] instanceof Date ? Utilities.formatDate(r[4], TZ, 'yyyy-MM-dd HH:mm') : String(r[4]);
    if (!ok && at.slice(0, 10) >= cut30) todo.push([String(r[0]).trim(), at, String(r[5]).slice(0, 140), partN_(r[6]), u]);
  });
  todo.sort((a, b) => a[1] < b[1] ? 1 : -1);
  // 상대 계정이 올린 공동작업 [주소, 올린 계정, 조회(사람이 적음), 게시일, 캡션, 좋아요, 댓글]
  const collab = partRows_(ss, COLLAB_SHEET, COLLAB_HEAD.length).filter(r => r[0] && r[1]).map(r => [String(r[0]).trim(), String(r[1]).trim().replace(/^@/, ''), partN_(r[2]), partD_(r[4]), String(r[5] || ''), partN_(r[6]), partN_(r[7]), partN_(r[9]), partN_(r[10]), partN_(r[11])])
    .sort((a, b) => a[3] < b[3] ? 1 : -1);
  return { day: day, post: post, demo: demo, demoD: lastD, story: story, ft: ft, fol: fol, reachDemo: reachDemo, reachD: rdD, pm: pm, cmt: cmt, todo: todo.slice(0, 40), collab: collab };
}
// 영상 하나: 시청 지속 곡선 [[구간(%), 시청 비율, 비슷한 영상 대비]]·검색어 [[검색어, 조회]] — 줄이 많아 그 영상 줄만 찾아 읽음
function partYv_(ss, id) {
  if (!id) return { error: 'v' };
  // col: 영상 ID가 있는 열(1부터). 찾은 줄의 처음~끝만 읽고 그 영상 줄만 남김
  const pick = (name, cols, col) => {
    col = col || 1;
    const sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) return [];
    const hit = sh.getRange(2, col, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findAll().map(r => r.getRow());
    if (!hit.length) return [];
    const a = Math.min.apply(null, hit), b = Math.max.apply(null, hit);
    return sh.getRange(a, 1, b - a + 1, cols).getValues().filter(r => String(r[col - 1]) === id);
  };
  const ret = pick('유튜브 시청 지속률', 5).map(r => [partN_(r[2]), partN_(r[3]), partN_(r[4])]).filter(r => r[0] != null && r[1] != null).sort((x, y) => x[0] - y[0]);
  const kw = pick('유튜브 검색어', 4).map(r => [String(r[2]), partN_(r[3])]).filter(r => r[1]).sort((x, y) => y[1] - x[1]).slice(0, 15);
  const sub = pick('유튜브 영상 구독 여부', 6).map(r => [String(r[3]), partN_(r[4]), partN_(r[5])]).filter(r => r[1] != null);
  const age = pick('유튜브 영상 시청자', 6).map(r => [String(r[3]), String(r[4]), partN_(r[5])]).filter(r => r[2] != null);
  const im = pick('유튜브 노출', 4, 2).map(r => [partD_(r[0]), partN_(r[2]), partN_(r[3])]).filter(r => r[1]).sort((x, y) => x[0] < y[0] ? -1 : 1);
  const agg = (rows, ki, ai, bi) => { const o = {}; rows.forEach(r => { const k = String(r[ki]), x = o[k] = o[k] || [k, 0, 0]; x[1] += partN_(r[ai]) || 0; x[2] += partN_(r[bi]) || 0; }); return Object.keys(o).map(k => o[k]).sort((x, y) => y[1] - x[1]); };
  // 노출 경로: [경로, 노출, 노출×클릭률 합] → 클릭률은 화면에서 나눔
  const isrc = agg(pick('유튜브 노출 경로', 5, 2).map(r => [r[2], r[3], (partN_(r[3]) || 0) * (partN_(r[4]) || 0)]), 0, 1, 2);
  const end = agg(pick('유튜브 최종 화면', 5, 2), 2, 3, 4);
  const cm = pick('유튜브 댓글', 6, 2).map(r => [r[2] instanceof Date ? Utilities.formatDate(r[2], TZ, 'yyyy-MM-dd') : String(r[2]).slice(0, 10), String(r[3]).slice(0, 140), partN_(r[4]) || 0, partN_(r[5]) || 0])
    .sort((x, y) => y[2] - x[2]).slice(0, 5);
  return { v: id, ret: ret, kw: kw, sub: sub, age: age, im: im, isrc: isrc, end: end, cm: cm };
}
// ───────── 게시물 시간별(2026-10-20): 1시간마다 어제·오늘 올린 게시물의 지금 값을 쌓음 ─────────
// 보드 「오늘」의 올린 뒤 시간별 조회 곡선과 「평소 같은 시간」(같은 채널·형식 지난 게시물이 올린 지 같은 시간에 받은 조회 중간값) 비교에 씀
const HOURLY_SHEET = '게시물 시간별';
const HOURLY_HEAD = ['기록 시각', '채널', '게시물 ID', '형식', '게시 시각', '경과(시간)', '조회', '좋아요', '댓글', '공유', '저장', '도달'];
function postHourly_(ss) {
  const LV = livePosts_(300), now = new Date(LV.ts), posts = LV.posts; // 5분 안에 보드가 받은 값이 있으면 그대로 씀 · 기록 시각·경과는 값을 받은 때 기준
  if (!posts.length) return 0;
  const stamp = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm');
  const rows = posts.map(x => [stamp, x.ch, String(x.id), x.type, Utilities.formatDate(x.at, TZ, 'yyyy-MM-dd HH:mm'), Math.round((now - x.at) / 360000) / 10, x.views, x.likes, x.comments, x.shares, x.saves, x.reach]);
  let sh = ss.getSheetByName(HOURLY_SHEET);
  if (!sh) { sh = ss.insertSheet(HOURLY_SHEET); sh.getRange(1, 1, 1, HOURLY_HEAD.length).setValues([HOURLY_HEAD]); sh.setFrozenRows(1); }
  const at = sh.getLastRow() + 1;
  sh.getRange(at, 3, rows.length, 1).setNumberFormat('@'); // 인스타 게시물 ID는 17자리 넘어 숫자로 바뀌면 끝자리가 틀어짐
  sh.getRange(at, 1, rows.length, HOURLY_HEAD.length).setValues(rows);
  return rows.length;
}
// 조회 속도(2026-11-09 담당자 「조회수 속도에 대한 분석도 콘텐츠 분석에」): 「게시물 시간별」에서 올린 지 1·3·6·24시간에 가장 가까운 기록
// → 보드 응답 it.sp = [[경과(시간), 조회, 도달] | null × 4]. 게시물 ID(미디어 ID)는 「게시물 일별」의 미디어 ID → 주소로 게시물에 붙임(인스타·hong)
// 시간별 기록은 2026-10-20부터·올린 날과 다음 날만 쌓이므로 그 전 게시물은 sp가 없음. 판정은 src/ana.js(매일 분석·아침 메일)
const SPEED_H = [1, 3, 6, 24], SPEED_TOL = [0.5, 0.75, 1, 2];
function loadSpeed_(ss) {
  const out = {}, hs = ss.getSheetByName(HOURLY_SHEET), ps = ss.getSheetByName(PDAY_SHEET);
  if (!hs || hs.getLastRow() < 2 || !ps || ps.getLastRow() < 2) return out;
  const url = {};
  ps.getRange(2, 11, ps.getLastRow() - 1, 2).getDisplayValues().forEach(r => { if (r[0] && r[1]) url[String(r[0])] = r[1]; });
  const num = v => { const x = Number(String(v).replace(/,/g, '')); return v === '' || isNaN(x) ? null : x; };
  hs.getRange(2, 1, hs.getLastRow() - 1, HOURLY_HEAD.length).getDisplayValues().forEach(r => {
    const u = url[String(r[2])], h = num(r[5]), v = num(r[6]);
    if (!u || h == null || v == null || h < 0) return;
    const s = out[u] = out[u] || [null, null, null, null];
    SPEED_H.forEach((t, j) => { const d = Math.abs(h - t); if (d <= SPEED_TOL[j] && (!s[j] || d <= Math.abs(s[j][0] - t))) s[j] = [h, v, num(r[11])]; });
  });
  Object.keys(out).forEach(u => { if (!out[u].some(Boolean)) delete out[u]; });
  return out;
}
// 오늘 게시물의 시간별 [경과(시간), 조회] · 지난 게시물로 만든 평소 {채널|형식|경과 시간(반올림): 조회 중간값}(게시물 3개 이상)
// 같은 게시물이 한 시간 칸에 두 번 기록되면(이어서 실행 등) 마지막 값 하나만 셈(2026-10-27, 줄 수가 아니라 게시물 수로 3개)
function hourlyFor_(ss, ids, keep) { // keep = 그래프에도 그리고 평소 계산에도 넣는 게시물(이번 주 월요일~그제, 2026-11-04)
  keep = keep || {};
  const hist = {}, pool = {}, base = {};
  const sh = ss.getSheetByName(HOURLY_SHEET);
  if (!sh || sh.getLastRow() < 2) return { hist: hist, base: base };
  const num = v => { const x = Number(String(v).replace(/,/g, '')); return v === '' || isNaN(x) ? null : x; };
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getDisplayValues().forEach(r => {
    const id = String(r[2]), h = num(r[5]), v = num(r[6]);
    if (h == null || v == null || h < 0) return;
    if (ids[id]) (hist[id] = hist[id] || []).push([h, v]);
    if ((!ids[id] || keep[id]) && h <= 48) { const k = r[1] + '|' + r[3] + '|' + Math.round(h); (pool[k] = pool[k] || {})[id] = v; }
  });
  Object.keys(pool).forEach(k => { const vs = Object.keys(pool[k]).map(id => pool[k][id]); if (vs.length >= 3) base[k] = briefMed_(vs); });
  Object.keys(hist).forEach(id => hist[id].sort((a, b) => a[0] - b[0]));
  return { hist: hist, base: base };
}
// ───────── 메타 광고 오늘(2026-12-11 담당자 「어제 수정했던 광고 현황판 반영해줘」 = 12-10 시안 「1시간마다 오늘 숫자 + 참여 광고 반응 기준」): ?part=mt ─────────
// 매일 기록(meta 단계)은 어제까지만 받음 → 진행현황판이 1시간마다 이 조각을 받아 오늘 칸을 채움. 시트에는 쓰지 않음(캐시 20분, TODAY_TTL)
// 참여 목표 캠페인은 반응(좋아요·댓글·공유·저장)을 동영상 재생이 섞인 post_engagement 대신 종류별로, 인스타·페이스북·연령·게재 위치·날짜별로도
const MT_ENG = { like: 'post_reaction', comment: 'comment', share: 'post', save: 'onsite_conversion.post_save' };
function partMetaToday_() {
  let stage = '캠페인 목록';
  try { return partMetaTodayRun_(s => { stage = s; }); } catch (e) { throw new Error(stage + ' — ' + e.message); }
}
function partMetaTodayRun_(at_) {
  const conf = metaConf_();
  if (!conf) return { error: 'META_TOKEN·META_ACCOUNT 없음' };
  const now = new Date(), today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), at = Utilities.formatDate(now, TZ, 'HH:mm');
  const all = metaAll_(conf, '/campaigns', { fields: 'name,objective,effective_status', effective_status: '["ACTIVE"]', limit: 200 });
  // 「활동 중」으로 남은 옛 캠페인이 많아 ID를 다 넣으면 주소 길이 한도에 걸림 → 최근 3일 안에 돈이 나간 캠페인만(ID 필터 없이 계정 단위로 물음)
  at_('최근 3일'); const ran = {}; metaAll_(conf, '/insights', { level: 'campaign', time_range: JSON.stringify({ since: shiftDate_(today, -2), until: today }), fields: 'campaign_id,spend,impressions', limit: 500 }).forEach(r => { if (Number(r.spend) || Number(r.impressions)) ran[r.campaign_id] = 1; });
  const camps = all.filter(c => ran[c.id]);
  const out = { ts: now.getTime(), today: today, at: at, camps: [], warn: conf.warn };
  if (!camps.length) return out;
  const filt = ids => JSON.stringify([{ field: 'campaign.id', operator: 'IN', value: ids }]);
  const F = 'campaign_id,campaign_name,spend,impressions,inline_link_clicks,reach,actions';
  const eng = r => { const o = {}; Object.keys(MT_ENG).forEach(k => { o[k] = metaAct_(r, MT_ENG[k]); }); o.n = o.like + o.comment + o.share + o.save; return o; };
  const row = r => ({ spend: Math.round((Number(r.spend) || 0) * 100) / 100, imp: Number(r.impressions) || 0, clk: Number(r.inline_link_clicks) || 0, lpv: metaAct_(r, 'landing_page_view'), reach: Number(r.reach) || 0, eng: eng(r) });
  at_('오늘'); const td = {}; metaAll_(conf, '/insights', { level: 'campaign', date_preset: 'today', fields: F, limit: 500 }).forEach(r => { td[r.campaign_id] = row(r); });
  const engIds = camps.filter(c => /ENGAGEMENT|PAGE_LIKES/.test(c.objective || '')).map(c => c.id), ex = {};
  if (engIds.length) {
    const p = { level: 'campaign', filtering: filt(engIds), fields: F, limit: 500 };
    const put = (id, k, v) => { (ex[id] = ex[id] || { all: null, plat: [], age: [], place: [], days: [], acts: {} })[k] = v; };
    at_('전체 기간'); metaAll_(conf, '/insights', Object.assign({}, p, { date_preset: 'maximum' })).forEach(r => {
      put(r.campaign_id, 'all', row(r));
      const a = {}; (r.actions || []).forEach(x => { a[x.action_type] = Number(x.value) || 0; }); ex[r.campaign_id].acts = a; // 반응 종류 이름 확인용
    });
    [['plat', 'publisher_platform'], ['age', 'age'], ['place', 'publisher_platform,platform_position']].forEach(([k, b]) => {
      at_('나눠 보기 ' + k);
      metaAll_(conf, '/insights', Object.assign({}, p, { date_preset: 'maximum', breakdowns: b })).forEach(r => {
        const key = k === 'age' ? String(r.age || '') : k === 'plat' ? String(r.publisher_platform || '') : String(r.publisher_platform || '') + '::' + String(r.platform_position || '');
        const o = row(r); if (!ex[r.campaign_id]) put(r.campaign_id, 'all', null);
        ex[r.campaign_id][k].push([key, o.spend, o.imp, o.clk, o.eng.n]);
      });
    });
    at_('날짜별'); metaAll_(conf, '/insights', Object.assign({}, p, { time_increment: 1, time_range: JSON.stringify({ since: shiftDate_(today, -40), until: today }) })).forEach(r => {
      const o = row(r); if (!ex[r.campaign_id]) put(r.campaign_id, 'all', null);
      ex[r.campaign_id].days.push([r.date_start, o.spend, o.imp, o.clk, o.eng.n]);
    });
  }
  out.camps = camps.map(c => Object.assign({ id: String(c.id), n: c.name, obj: c.objective || '', today: td[c.id] || null }, ex[c.id] || {}));
  return out;
}
// ───────── 오늘 지금(2026-10-20): ?part=today ─────────
// 어제·오늘 올린 게시물(인스타·hong·유튜브)의 지금 값과 계정 숫자를 API로 바로 받음. 8~24시엔 10분마다 todayWarm이 미리 만들어 둠(캐시 20분, TODAY_TTL)
const TODAY_TTL = 1200;
// 오늘 칸 미리 만들기(2026-11-07 「새로고침하면 로딩 시간이 너무 길어」): 사람이 열 때 만들면 그 사람이 기다림. 8~24시 10분마다, 실패할 때만 로그
function todayWarm() {
  const t0 = Date.now();
  if (Number(Utilities.formatDate(new Date(), TZ, 'H')) < 8) return;
  try { cellTidy_(); } catch (e) {} // 시트 칸 정리(2026-11-16, 한 번만)
  try { ageFill_(); } catch (e) {}  // 게시 후 조회 과거 채우기(2026-11-16, 끝나면 멈춤)
  try { igcFull_(); } catch (e) {}
  try { shareFill_(); } catch (e) {} // 유튜브 공유 앱 과거 채우기(2026-11-16, 끝나면 멈춤)  // 댓글 500개에서 잘린 게시물 다시 받기(2026-11-16, 한 번만)
  const ss = SpreadsheetApp.openById(SS_ID);
  try { cachePut_(JSON.stringify(partToday_(ss)), 'part:today', TODAY_TTL); }
  catch (e) { logRows_(ss, [[new Date(), '오늘 칸 미리 만들기', 0, '오류: ' + String(e.message).slice(0, 120)]]); }
  try { warmRest_(ss, t0); } catch (e) { logRows_(ss, [[new Date(), '보드 캐시 미리 채우기', 0, '오류: ' + String(e.message).slice(0, 120)]]); }
}
// 보드 캐시 미리 채우기(2026-11-21 담당자 「느려서」 → 1안): 캐시가 비면 처음 연 사람이 12~15초 기다림(11-20 측정 기본 12.0초·part=yt 15.2초, 캐시 있으면 2~4초).
//  기록 때 part 캐시를 비우고 onEdit·비공개 판정도 비우므로, 10분마다 비었거나 5시간 넘은 것(6시간이면 지워짐)을 다시 만듦. 기록 중엔 안 함, todayWarm 시작부터 WARM_MAX_MS(4분)까지만 새로 시작(6분 한도)
const WARM_PARTS = ['', 'yt', 'ig', 'ytb', 'hreel', 'pair'], WARM_OLD_MS = 5 * 3600 * 1000, WARM_MAX_MS = 240000;
function warmRest_(ss, t0) {
  if (isRecording_()) return;
  t0 = t0 || Date.now();
  const c = CacheService.getScriptCache(), done = [];
  for (const p of WARM_PARTS) {
    if (Date.now() - t0 > WARM_MAX_MS) break;
    const pre = p ? 'part:' + p : CACHE_PREFIX;
    let meta = null; try { meta = JSON.parse(c.get(pre + ':meta') || 'null'); } catch (e) {}
    if (meta && meta.n && Date.now() - Number(meta.id) < WARM_OLD_MS && cacheGet_(pre)) continue;
    const json = JSON.stringify(p ? buildPart_(p, null) : buildDashboardData_());
    if (isRecording_()) return; // 만드는 사이 기록이 시작되면 넣지 않음(옛 값이 남지 않게)
    if (p === 'pair' && json.indexOf('"rows":[]') >= 0) continue;
    cachePut_(json, pre);
    done.push((p || '기본') + ' ' + Math.round((Date.now() - t0) / 1000) + '초');
  }
  if (done.length) logRows_(ss, [[new Date(), '보드 캐시 미리 채우기', done.length, '정상 (' + done.join(', ') + ')']]);
}
// 릴스 길이(2026-11-11 담당자 「진행해」): 인스타 API에는 영상 길이 필드가 없음(11-10 시험: video_duration = code 100).
//  → 우리 계정(jjuniv·hong) 영상의 media_url 앞 512KB(없으면 뒤 512KB)만 받아 mp4 머리(mvhd)의 길이를 읽어 「릴스 길이」 탭에 쌓음. 영상 전체는 받지 않음
//  · 11-10 시험 10개 모두 읽힘, Apify 값(소수점 버림)과 4/4 같음, 2026-03 영상도 읽힘
//  · 1시간마다 storySnapshot이 탭에 아직 없는 영상만 읽음(한 번에 RLEN_MAX_MS 안, 남으면 다음 시간에). 못 읽은 영상은 상태를 적고 RLEN_RETRY_DAYS일 뒤 다시
//  · 보드: buildDashboardData_ → rlMark_가 items `rl`(초). 유튜브 길이 `l`과 섞지 않음(끝까지 본 비율 등 계산에 안 들어가게)
const RLEN_SHEET = '릴스 길이';
const RLEN_HEAD = ['게시물 코드', '계정', '올린 날', '길이(초)', '받은 시각', '상태'];
const RLEN_MAX_MS = 90000, RLEN_RETRY_DAYS = 7;
function reelLenStep_(ss, runT0) {
  const chs = igxChannels_();
  if (!chs.length) return null;
  let sh = ss.getSheetByName(RLEN_SHEET);
  if (!sh) {
    sh = ss.insertSheet(RLEN_SHEET);
    sh.getRange('A:C').setNumberFormat('@'); sh.getRange('E:F').setNumberFormat('@');
    sh.getRange(1, 1, 1, RLEN_HEAD.length).setValues([RLEN_HEAD]); sh.setFrozenRows(1);
  }
  const have = {}, last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, RLEN_HEAD.length).getValues().forEach((r, i) => { have[String(r[0])] = { row: i + 2, ok: r[3] !== '' && r[3] != null, at: String(r[4]) }; });
  const retry = Utilities.formatDate(new Date(Date.now() - RLEN_RETRY_DAYS * 864e5), TZ, 'yyyy-MM-dd HH:mm');
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), t0 = Date.now(), add = [], upd = [];
  let read = 0, fail = 0, left = 0;
  chs.forEach(c => {
    const vids = [];
    let after = '';
    for (let pg = 0; pg < 30; pg++) {
      const prm = { fields: 'id,shortcode,media_type,media_url,timestamp', limit: 100 };
      if (after) prm.after = after;
      const j = igxGet_(c.conf, c.user + '/media', prm);
      (j.data || []).forEach(x => { if (x.media_type === 'VIDEO' && x.shortcode) vids.push(x); });
      after = j.paging && j.paging.next && j.paging.cursors && j.paging.cursors.after || '';
      if (!after) break;
    }
    vids.forEach(x => {
      const h = have[x.shortcode];
      if (h && (h.ok || h.at > retry)) return;
      if (Date.now() - t0 > RLEN_MAX_MS || (runT0 && Date.now() - runT0 > 300000)) { left++; return; }
      let sec = null, st;
      if (!x.media_url) st = '주소 없음';
      else { try { sec = mp4Sec_(x.media_url); st = sec == null ? '못 읽음' : '정상'; } catch (e) { st = '오류 ' + String(e.message).slice(0, 40); } }
      if (sec == null) fail++; else read++;
      const row = [x.shortcode, c.ch, String(x.timestamp || '').slice(0, 10), sec == null ? '' : sec, now, st];
      if (h) upd.push([h.row, row]); else add.push(row);
    });
  });
  upd.forEach(u => sh.getRange(u[0], 1, 1, RLEN_HEAD.length).setValues([u[1]]));
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, RLEN_HEAD.length).setValues(add);
  return { read: read, fail: fail, left: left };
}
// mp4 머리(moov/mvhd)의 길이(초, 소수 한 자리). 앞 512KB에 없으면 뒤 512KB, 둘 다 없으면 null
function mp4Sec_(url) {
  const u32 = (b, o) => (b[o] & 255) * 16777216 + ((b[o + 1] & 255) << 16) + ((b[o + 2] & 255) << 8) + (b[o + 3] & 255);
  const read = b => {
    for (let i = 0; i + 36 < b.length; i++) {
      if (b[i] !== 0x6d || b[i + 1] !== 0x76 || b[i + 2] !== 0x68 || b[i + 3] !== 0x64) continue;
      const v = b[i + 4], ts = v === 1 ? u32(b, i + 24) : u32(b, i + 16), du = v === 1 ? u32(b, i + 28) * 4294967296 + u32(b, i + 32) : u32(b, i + 20);
      if (ts > 0 && du > 0) return Math.round(du / ts * 10) / 10;
    }
    return null;
  };
  const get = rg => { const r = UrlFetchApp.fetch(url, { headers: { Range: rg }, muteHttpExceptions: true }); return r.getResponseCode() < 400 ? r.getContent() : null; };
  const a = get('bytes=0-524287');
  if (!a) throw new Error('파일 받기 실패');
  const s = read(a);
  if (s != null) return s;
  const z = get('bytes=-524288');
  return z ? read(z) : null;
}
// 보드 items `rl` = 「릴스 길이」 탭 길이(초), 인스타·hong만
function rlMark_(ss, list) {
  const sh = ss.getSheetByName(RLEN_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const map = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(r => { const s = Number(r[3]); if (r[0] && s > 0) map[String(r[0])] = s; });
  list.forEach(it => { if (it.c !== '유튜브' && it.u) { const s = map[igShort_(it.u)]; if (s) it.rl = s; } });
}
const THUMB_CACHE = 'part:thumbs', THUMB_TTL = 21600;
const PLAN_CAL = '공식 SNS 발행 일정';
function planFolder_(desc) {
  const t = String(desc || '').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, ' ');
  const u = t.match(/https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/[\w-]+/);
  if (u) return u[0];
  const n = t.match(/SNS 업로드용[\/\\]([^\n(]+)/); // 경로를 역슬래시로 적은 일정도(2026-11-05 「폴더 연결 안되는 애들」)
  if (n) { try { const it = DriveApp.getFoldersByName(n[1].trim()); return it.hasNext() ? it.next().getUrl() : ''; } catch (e) { return ''; } }
  return '';
}
// 업로드 폴더 미리보기(2026-11-08): 이름에 cover가 든 이미지 → 이름순 첫 이미지 → 영상. 파일 id·수정 시각으로 6시간 저장, 너무 크면 안 보냄
function planThumb_(url) {
  const m = String(url || '').match(/folders\/([\w-]+)/); if (!m) return '';
  try {
    const it = DriveApp.getFolderById(m[1]).getFiles(), F = [];
    while (it.hasNext() && F.length < 40) { const f = it.next(), t = f.getMimeType(); if (/^(image|video)\//.test(t)) F.push({ f, n: f.getName(), v: /^video\//.test(t) }); }
    if (!F.length) return '';
    // 「스토리_…」 이미지는 공유형 투명 틀이라 썸네일이 검게 나옴(2026-12-07 3D 캠퍼스 맵) → 영상보다도 뒤로
    F.forEach(x => { x.s = /^스토리_/.test(x.n) ? 1 : 0; });
    F.sort((a, b) => (a.s - b.s) || (a.v - b.v) || (/cover|커버/i.test(b.n) - /cover|커버/i.test(a.n)) || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0));
    const f = F[0].f, key = 'pth:' + f.getId() + ':' + f.getLastUpdated().getTime(), c = CacheService.getScriptCache(), hit = c.get(key);
    if (hit != null) return hit;
    // 드라이브 썸네일 주소에 =s160을 붙여 작게(1장 10~20KB). 안 되면 DriveApp 썸네일(220px)
    let bl = null, out = '';
    try {
      const H = { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
      const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + f.getId() + '?fields=thumbnailLink&supportsAllDrives=true', H);
      const lk = r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).thumbnailLink : '';
      if (lk) { const g = UrlFetchApp.fetch(lk.replace(/=s\d+$/, '') + '=s160', H); if (g.getResponseCode() === 200) bl = g.getBlob(); }
    } catch (e) { bl = null; }
    if (!bl) bl = f.getThumbnail();
    if (bl) { const b64 = Utilities.base64Encode(bl.getBytes()); if (b64.length < 90000) out = 'data:' + (bl.getContentType() || 'image/png') + ';base64,' + b64; }
    c.put(key, out, 21600);
    return out;
  } catch (e) { return ''; }
}
// 게시 확정 때 일정 설명에 적은 「예상: 조회 2.5만~5만」 줄(2026-11-07 「게시 확정되면 나오는 예상 값」). 그 줄의 값만 보드로 보냄
function planFc_(desc) {
  const t = String(desc || '').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, ' ');
  const m = t.match(/^\s*예상\s*:\s*(?:조회\s*)?([^\n]+)/m);
  return m ? m[1].trim().slice(0, 30) : '';
}
// 캘린더 설명 첫머리 줄이 「게시 완료」면 1(2026-12-08, 진행현황판과 같은 기준). 스토리는 캡션이 없어 시각만으로 짝지으면 다른 스토리가 붙음
function planDone_(desc) {
  const t = String(desc || '').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n').replace(/<[^>]+>/g, ' ');
  return /^\s*게시 완료/m.test(t) ? 1 : 0;
}
function partToday_(ss) {
  const tm = {}, t0 = Date.now(); let tt = t0; const tick = k => { const x = Date.now(); tm[k] = x - tt; tt = x; }; igxCalls_ = 0; igxUse_ = 0; // 단계별 시간(ms) — 어디가 느린지 보려고(2026-11-07)
  const LV = livePosts_(120), now = new Date(), today = LV.today, notes = LV.notes.slice(), posts = LV.posts; // 2분 안에 받은 값이면 다시 받지 않음(보드는 2분 넘은 값만 새로 요청)
  tick('live');
  if (LV.err.ig) notes.push('인스타 확인 실패');
  if (LV.err.yt) notes.push('유튜브 확인 실패');
  const n = v => v === '' || v == null || isNaN(Number(v)) ? null : Number(v);
  const p = posts.map(x => ({ c: x.ch, id: x.id, at: Utilities.formatDate(x.at, TZ, "yyyy-MM-dd'T'HH:mm"), t: x.type, n: briefTitle_(x.title, 80), u: x.url,
    v: n(x.views), l: n(x.likes), cm: n(x.comments), sh: n(x.shares), sv: n(x.saves), r: n(x.reach), f: n(x.follows), pa: n(x.pact), aw: n(x.avgw), img: x.img || '' }));
  // 계정: 인스타 팔로워 지금 vs 「인스타 계정 일별」 오늘 아침(없으면 그 전) 기록, 유튜브 구독자·전체 조회 지금
  const acct = [];
  tick('map');
  try { igxChannels_().forEach(c => { const u = igxGet_(c.conf, c.user, { fields: 'followers_count' }); acct.push({ c: c.ch, fol: n(u.followers_count) }); }); } catch (e) { notes.push('인스타 팔로워 확인 실패'); }
  tick('fol');
  try {
    const base = {};
    partRows_(ss, IGX_DAY_SHEET, 12).forEach(r => { const c = String(r[0]).trim(), d = partD_(r[1]), v = n(r[2]); if (v == null || d > today) return; if (!base[c] || d >= base[c].d) base[c] = { d: d, v: v, at: r[11] instanceof Date ? Utilities.formatDate(r[11], TZ, 'yyyy-MM-dd HH:mm') : String(r[11]) }; });
    acct.forEach(a => { const b = base[a.c]; if (b) { a.base = b.v; a.baseAt = b.at || b.d; } });
  } catch (e) {}
  try { const y = ytaGet_('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true').items[0].statistics; acct.push({ c: '유튜브', subs: n(y.subscriberCount), views: n(y.viewCount) }); } catch (e) { notes.push('유튜브 구독자 확인 실패'); }
  tick('sub');
  // 페이스북 팔로워(2026-10-27 총장 보고 채널 현황용): 「페이스북 일별」 마지막 값
  try { let fb = null; partRows_(ss, FB_DAY_SHEET, 2).forEach(r => { const d = partD_(r[0]), v = n(r[1]); if (d && v != null && (!fb || d >= fb.d)) fb = { d: d, v: v }; }); if (fb) acct.push({ c: '페이스북', fol: fb.v, at: fb.d }); } catch (e) {}
  // 유튜브 구독자 추이(2026-10-21): 「구독자 수」 기록이 수집 오류로 비어 있어서, 지금 구독자 수에서 「유튜브 채널 일별」 하루 증감(구독 증가 − 감소)을 거슬러 빼 날마다 값을 만듦(최근 400일)
  try {
    const ya = acct.filter(a => a.c === '유튜브')[0];
    if (ya && ya.subs != null) {
      const net = {};
      partRows_(ss, '유튜브 채널 일별', 6).forEach(r => { const d = partD_(r[0]); if (d) net[d] = (Number(r[4]) || 0) - (Number(r[5]) || 0); });
      const days = Object.keys(net).sort(), h = [];
      let v = ya.subs;
      for (let i = days.length - 1; i >= 0 && h.length < 400; i--) { h.push([days[i], v]); v -= net[days[i]]; }
      if (h.length) ya.hist = h.reverse();
    }
  } catch (e) {}
  // 이번 주(월요일~그제) 올린 게시물도 시간별 그래프에(2026-11-04 「이번주에 올린 콘텐츠는 그래프에 나오게」): 어제·오늘 것(posts) 말고 따로 받아 wk로. 캐시 10분
  tick('hist');
  let wk = [];
  try { wk = weekPosts_(today).map(x => ({ c: x.ch, id: x.id, at: Utilities.formatDate(x.at, TZ, "yyyy-MM-dd'T'HH:mm"), t: x.type, n: briefTitle_(x.title, 80), u: x.url, v: n(x.views) })); } catch (e) { notes.push('이번 주 게시물 확인 실패'); }
  tick('wk');
  let hr = { hist: {}, base: {} };
  try { const ids = {}, keep = {}; p.concat(wk).forEach(x => { ids[String(x.id)] = 1; }); wk.forEach(x => { keep[String(x.id)] = 1; }); hr = hourlyFor_(ss, ids, keep); } catch (e) {}
  tick('hour');
  // 게시 예정(2026-10-22): 「공식 SNS 발행 일정」 캘린더의 오늘~7일 뒤 [날짜, 제목, 업로드 폴더 주소, 예상 값]. 설명에서는 드라이브 폴더 주소와 「예상:」 줄만 꺼냄(제작자 이름 등 나머지는 보내지 않음)
  // 주소가 없고 「드라이브: ★ SNS 업로드용/<폴더 이름>」만 적혀 있으면 그 이름의 폴더를 찾음
  let plan = [];
  try {
    const cal = CalendarApp.getCalendarsByName(PLAN_CAL)[0];
    if (cal) plan = cal.getEvents(new Date(today + 'T00:00:00+09:00'), new Date(shiftDate_(today, 8) + 'T00:00:00+09:00'))
      .slice(0, 12).map(e => [Utilities.formatDate(e.getStartTime(), TZ, 'yyyy-MM-dd'), String(e.getTitle()).slice(0, 80), planFolder_(e.getDescription()), planFc_(e.getDescription()), '', e.isAllDayEvent() ? '' : Utilities.formatDate(e.getStartTime(), TZ, 'HH:mm'), planDone_(e.getDescription())]); // [5] 시각 = 스토리 짝짓기(2026-11-11) · [6] 설명 「게시 완료」 줄 = 1(2026-12-08)
    // 미리보기(2026-11-08 「여기도 미리보기 이미지」): 업로드 폴더의 cover → 첫 이미지 → 영상 썸네일을 작은 data URI로 [4]에. 드라이브 주소는 로그인 없이 안 보여서 서버에서 받음
    plan.forEach(x => { x[4] = planThumb_(x[2]); });
  } catch (e) { notes.push('게시 예정 확인 실패'); }
  tick('plan');
  // 최근 게시물 썸네일(2026-10-25 홈 「개요」 인기 콘텐츠·인스타 격자): 계정마다 최신 30개 [게시물 코드, 게시일, 캡션 앞 30자, 사진 주소, 채널].
  // 브라우저에서 instagram.com 사진 주소는 막혀서 메타 CDN 주소를 씀(며칠 뒤 만료되지만 10분마다 새로 받음). hong은 보드에 주소가 없어 게시일·캡션으로 맞춤
  // 사진 목록은 6시간 저장(2026-11-07 「사진은 매번 불러오는건 너무 비효율적」). 어제·오늘 새 게시물 사진은 위에서 받은 값으로 앞에 더해 바로 보임
  let thumbs = [];
  try { thumbs = JSON.parse(cacheGet_(THUMB_CACHE) || '[]'); } catch (e) { thumbs = []; }
  if (!thumbs.length) {
    try { igxChannels_().forEach(c => { (igxGet_(c.conf, c.user + '/media', { fields: 'permalink,timestamp,caption,media_url,thumbnail_url', limit: 30 }).data || []).forEach(x => { const m = String(x.permalink || '').match(/\/(?:p|reel|reels|tv)\/([^/?#]+)/), img = x.thumbnail_url || x.media_url || ''; if (m && img) thumbs.push([m[1], Utilities.formatDate(new Date(x.timestamp), TZ, 'yyyy-MM-dd'), String(x.caption || '').replace(/\s+/g, ' ').trim().slice(0, 30), img, c.ch]); }); }); if (thumbs.length) cachePut_(JSON.stringify(thumbs), THUMB_CACHE, THUMB_TTL); } catch (e) { thumbs = []; notes.push('썸네일 확인 실패'); }
  }
  posts.forEach(x => { const m = String(x.url || '').match(/\/(?:p|reel|reels|tv)\/([^/?#]+)/); if (x.ch !== '유튜브' && m && x.img && !thumbs.some(t => t[0] === m[1])) thumbs.unshift([m[1], Utilities.formatDate(x.at, TZ, 'yyyy-MM-dd'), String(x.title || '').replace(/\s+/g, ' ').trim().slice(0, 30), x.img, x.ch]); });
  tick('thumb');
  const story = briefStories_(ss, today);
  tick('story');
  tm.all = Date.now() - t0; tm.ig = igxCalls_; tm.use = igxUse_;
  return { ts: now.getTime(), at: Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm'), today: today, tm: tm, posts: p, acct: acct, story: story, hist: hr.hist, hbase: hr.base, wk: wk, plan: plan, thumbs: thumbs, notes: notes };
}

// ───────── 상대 계정이 올린 공동작업 게시물(2026-10-21) ─────────
// API는 올린 계정에만 인사이트를 줌(collabCheck: 우리 토큰으로 요청하면 code 100 Unsupported get request).
// 그래서 사람이 「공동작업(상대 게시)」 탭에 게시물 주소·올린 계정을 적으면, 1시간마다 business_discovery로 공개 숫자(좋아요·댓글)·게시일·캡션을 채움.
// 조회는 앱 인사이트에서 보고 사람이 적음. 보드는 인스타 화면에 따로 보여 주고 우리 게시물의 평소 계산에는 넣지 않음
const COLLAB_SHEET = '공동작업(상대 게시)';
const COLLAB_HEAD = ['게시물 주소', '올린 계정', '조회(앱에서 보고 적기)', '메모', '게시일', '캡션 앞부분', '좋아요', '댓글', '받은 시각', '도달(조회한 사람)', '공유', '저장', '인사이트 본 날'];
// 인사이트 캡처(2026-10-21): 담당자가 앱 인사이트 캡처를 보내면 Claude가 내 드라이브에 「공동작업 인사이트.csv」(게시물 주소,조회,도달,공유,저장,본 날)를 만들고,
// 1시간마다 collabStep_이 읽어 C·J~M열에 넣음. 읽은 파일 ID는 COLLAB_INBOX_DONE에 기억(읽기 권한 drive.readonly만 쓰려고 지우지 않음)
const COLLAB_INBOX = '공동작업 인사이트.csv';
function collabInbox_(sh) {
  const pp = PropertiesService.getScriptProperties();
  let seen = []; try { seen = JSON.parse(pp.getProperty('COLLAB_INBOX_DONE') || '[]'); } catch (e) { seen = []; }
  const files = [], it = DriveApp.getFilesByName(COLLAB_INBOX);
  while (it.hasNext()) { const f = it.next(); if (seen.indexOf(f.getId()) < 0) files.push(f); }
  if (!files.length) return 0;
  files.sort((a, b) => a.getLastUpdated() - b.getLastUpdated());
  const vals = {};
  files.forEach(f => Utilities.parseCsv(f.getBlob().getDataAsString('UTF-8').replace(/^﻿/, '')).slice(1).forEach(r => { const k = igShort_(r[0]); if (k) vals[k] = r; }));
  const W = COLLAB_HEAD.length, rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, W).getValues() : [], at = {};
  rows.forEach((r, i) => { at[igShort_(r[0])] = i; });
  const num = x => { const t = String(x == null ? '' : x).replace(/[,s]/g, ''); return t === '' || isNaN(Number(t)) ? '' : Number(t); };
  let n = 0;
  Object.keys(vals).forEach(k => {
    const v = vals[k];
    let i = at[k];
    if (i == null) { const r = new Array(W).fill(''); r[0] = 'https://www.instagram.com/p/' + k + '/'; r[3] = '인사이트 캡처로 추가'; rows.push(r); i = at[k] = rows.length - 1; }
    const r = rows[i];
    [[1, 2], [2, 9], [3, 10], [4, 11]].forEach(p => { const x = num(v[p[0]]); if (x !== '') r[p[1]] = x; });
    if (v[5]) r[12] = String(v[5]).trim();
    n++;
  });
  sh.getRange(2, 13, rows.length, 1).setNumberFormat('@');
  sh.getRange(2, 1, rows.length, W).setValues(rows);
  pp.setProperty('COLLAB_INBOX_DONE', JSON.stringify(seen.concat(files.map(f => f.getId())).slice(-200)));
  return n;
}
// 담당자가 대화로 알려 준 게시물(2026-10-21). 게시물마다 한 번만 넣고(COLLAB_SEEDED = 넣은 짧은 코드 목록), 그 뒤 수정·삭제는 탭에서
const COLLAB_SEED = [["https://www.instagram.com/p/Dd8bnHhk_cF/", "jeonbuk1994", 445600, "앱 인사이트 조회 2026-10-21 0시 기준"],
  ["https://www.instagram.com/p/DWVkHDCkc9T/", "jumfesta", "", "JUMF 공동작업(2026-10-21 담당자 알려 줌)"],
  ["https://www.instagram.com/p/DZoYIqHkaZ-/", "", "", "2026-10-21 담당자 알려 줌"],
  ["https://www.instagram.com/p/DaRk21FkWpB/", "", "", "2026-10-21 담당자 알려 줌"],
  ["https://www.instagram.com/p/DbNVeWiESYA/", "", "", "2026-10-21 담당자 알려 줌"],
  ["https://www.instagram.com/p/Dd0YicDTg8N/", "", "", "2026-10-21 담당자 알려 줌"],
  ["https://www.instagram.com/p/DebVN7sTRZd/", "", "", "2026-10-21 담당자 알려 줌"],
  ["https://www.instagram.com/p/DWfbRFlk0BC/", "jeonbuk1994", "", "2026-10-21 담당자 알려 줌"]];
const igShort_ = u => (String(u || '').match(/\/(?:p|reel|reels|tv)\/([^/?#]+)/) || [])[1] || '';
function collabStep_(ss) {
  let sh = ss.getSheetByName(COLLAB_SHEET);
  if (!sh) { sh = ss.insertSheet(COLLAB_SHEET); sh.getRange(1, 1, 1, COLLAB_HEAD.length).setValues([COLLAB_HEAD]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, 4).setBackground('#fff4d6'); }
  const pp = PropertiesService.getScriptProperties();
  let done = []; try { done = JSON.parse(pp.getProperty('COLLAB_SEEDED') || '[]'); } catch (e) { done = []; } if (!Array.isArray(done)) done = [igShort_(COLLAB_SEED[0][0])];
  const todoS = COLLAB_SEED.filter(r => done.indexOf(igShort_(r[0])) < 0);
  if (todoS.length) { const have = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => igShort_(r[0])) : []; const add = todoS.filter(r => have.indexOf(igShort_(r[0])) < 0); if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 4).setValues(add); pp.setProperty('COLLAB_SEEDED', JSON.stringify(done.concat(todoS.map(r => igShort_(r[0]))))); }
  if (sh.getRange(1, COLLAB_HEAD.length).getValue() !== COLLAB_HEAD[COLLAB_HEAD.length - 1]) { sh.getRange(1, 1, 1, COLLAB_HEAD.length).setValues([COLLAB_HEAD]); sh.getRange(1, 10, 1, 4).setBackground('#fff4d6'); }
  let got = 0; try { got = collabInbox_(sh); } catch (e) { logRows_(ss, [[new Date(), COLLAB_SHEET, 0, '인사이트 파일 읽기 오류: ' + String(e.message).slice(0, 120)]]); }
  if (got) logRows_(ss, [[new Date(), COLLAB_SHEET, got, '인사이트 캡처 값 ' + got + '개 넣음(조회·도달·공유·저장)']]);
  if (sh.getLastRow() < 2) return 0;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, COLLAB_HEAD.length).getValues();
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), byAcc = {};
  // 올린 계정이 빈 줄은 탭에 나온 모든 계정(없으면 COLLAB_ACCOUNTS)의 게시물에서 찾아 B열을 채움
  const accs = {}; rows.forEach(r => { const u = String(r[1]).trim().replace(/^@/, ''); if (u) accs[u] = 1; });
  String(pp.getProperty('COLLAB_ACCOUNTS') || '').split(',').map(x => x.trim()).filter(Boolean).forEach(u => { accs[u] = 1; });
  rows.forEach((r, i) => { const u = String(r[1]).trim().replace(/^@/, ''), k = igShort_(r[0]); if (!k) return; (u ? [u] : Object.keys(accs)).forEach(a => (byAcc[a] = byAcc[a] || []).push([i, k, !u])); });
  let n = 0;
  Object.keys(byAcc).forEach(u => {
    let media = [];
    try { media = benchFetch_(u, '2018-01-01', 20).media; } catch (e) { byAcc[u].forEach(x => { rows[x[0]][8] = '못 받음: ' + String(e.message).slice(0, 60); }); return; }
    const idx = {}; media.forEach(x => { idx[igShort_(x.m.permalink)] = x; });
    byAcc[u].forEach(x => {
      const m = idx[x[1]], r = rows[x[0]];
      if (!m) { if (!x[2] || !r[6]) r[8] = (x[2] ? '올린 계정을 B열에 적어 주세요(아는 계정에서 못 찾음)' : '최근 1000개 안에 없음') + ' · ' + now; return; }
      if (x[2]) r[1] = u;
      r[4] = m.date; r[5] = String(m.m.caption || '').split('\n')[0].slice(0, 80); r[6] = Number(m.m.like_count) || 0; r[7] = Number(m.m.comments_count) || 0; r[8] = now; n++;
    });
  });
  sh.getRange(2, 2, rows.length, 1).setValues(rows.map(r => [r[1]]));
  sh.getRange(2, 5, rows.length, 5).setValues(rows.map(r => r.slice(4, 9)));
  // 채운 결과를 실행 로그에 남김(확인용 시트로 바로 보이게). 계정·찾음 여부가 바뀌거나 날짜가 바뀔 때만
  const st = rows.map(r => igShort_(r[0]) + ' @' + (String(r[1]).trim() || '?') + ' ' + (r[6] !== '' && r[6] != null ? '좋아요 ' + r[6] + '·댓글 ' + r[7] : String(r[8]).split(' · ')[0]) + (r[2] !== '' ? '·조회 ' + r[2] : '') + (r[9] !== '' ? '·도달 ' + r[9] : ''));
  const key = now.slice(0, 10) + '|' + rows.map(r => igShort_(r[0]) + String(r[1]).trim() + (r[6] !== '' && r[6] != null ? 1 : 0) + (r[9] !== '' ? 'r' : '')).join(',');
  if (key !== pp.getProperty('COLLAB_LOGKEY')) { pp.setProperty('COLLAB_LOGKEY', key); logRows_(ss, [[new Date(), COLLAB_SHEET, n, st.join(' / ').slice(0, 480)]]); }
  return n;
}
// 편집기에서 바로 채우기: 탭을 채우고 결과를 실행 로그·확인용 시트에 바로 남김
function collabNow() {
  const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
  // 손으로 돌릴 때는 시작 목록 중 탭에 없는 줄을 다시 넣음(이미 있는 줄은 건드리지 않음)
  PropertiesService.getScriptProperties().deleteProperty('COLLAB_LOGKEY');
  PropertiesService.getScriptProperties().deleteProperty('COLLAB_SEEDED');
  const n = collabStep_(ss);
  const sh = ss.getSheetByName(COLLAB_SHEET);
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, COLLAB_HEAD.length).getValues().forEach(r => Logger.log([r[0], r[1], '좋아요 ' + r[6], '댓글 ' + r[7], r[8]].join(' · ')));
  Logger.log('채운 게시물 ' + n + '개');
  // 우리 계정이 올린 공동작업도 한 번에 많이 확인(평소엔 1시간에 60개씩)
  const o = collabOwnStep_(ss, 600), osh = ss.getSheetByName(COLLAB_OWN_SHEET);
  const co = osh && osh.getLastRow() > 1 ? osh.getRange(2, 1, osh.getLastRow() - 1, 3).getValues().filter(r => String(r[2]).trim()) : [];
  logRows_(ss, [[new Date(), COLLAB_OWN_SHEET, o, '이번에 확인 ' + o + '개 · 공동작업 ' + co.length + '개: ' + co.map(r => r[1] + ' ' + igShort_(r[0]) + '(' + r[2] + ')').join(' / ').slice(0, 400)]]);
  Logger.log('우리 게시물 확인 ' + o + '개 · 공동작업 ' + co.length + '개');
  logMirror_(true);
}
// ───────── 우리 계정이 올린 공동작업(2026-10-21, 「공동작업이라고 표기하자 대시보드 상에서도」) ─────────
// 게시물마다 /collaborators를 한 번씩 물어 「공동작업(우리 게시)」 탭에 씀. 확인 안 한 게시물 + 최근 14일 게시물(하루 한 번 다시)
// 1시간마다 스토리 실행이 max개씩. 보드는 it.co(함께한 계정)로 「공동작업」 표시
const COLLAB_OWN_SHEET = '공동작업(우리 게시)';
const COLLAB_OWN_HEAD = ['게시물 주소', '채널', '함께한 계정', '게시일', '확인 시각'];
function collabOwnStep_(ss, max) {
  const chs = igxChannels_();
  if (!chs.length) return 0;
  let sh = ss.getSheetByName(COLLAB_OWN_SHEET);
  if (!sh) { sh = ss.insertSheet(COLLAB_OWN_SHEET); sh.getRange(1, 1, 1, COLLAB_OWN_HEAD.length).setValues([COLLAB_OWN_HEAD]); sh.setFrozenRows(1); sh.getRange('D:E').setNumberFormat('@'); }
  const rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, COLLAB_OWN_HEAD.length).getDisplayValues() : [];
  const at = {}; rows.forEach((r, i) => { at[igShort_(r[0])] = i; });
  const pp = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), recent = shiftDate_(today, -14);
  let calls = 0;
  chs.forEach(c => {
    const doneKey = 'COLLAB_OWN_DONE_' + c.ch, done = pp.getProperty(doneKey) === '1';
    let after = '', page = 0, end = false;
    while (calls < max && page++ < 40) {
      const j = igxGet_(c.conf, c.user + '/media', Object.assign({ fields: 'id,permalink,timestamp', limit: 100 }, after ? { after: after } : {}));
      const d = j.data || [];
      for (let x = 0; x < d.length && calls < max; x++) {
        const m = d[x], k = igShort_(m.permalink), day = Utilities.formatDate(new Date(m.timestamp), TZ, 'yyyy-MM-dd'), i = at[k];
        if (i != null && !(day >= recent && String(rows[i][4]).slice(0, 10) !== today)) continue;
        calls++;
        let who;
        try { who = (igxGet_(c.conf, m.id + '/collaborators', {}).data || []).map(y => y.username).filter(Boolean).join(', '); } catch (e) { continue; }
        const row = [m.permalink, c.ch, who, day, now];
        if (i == null) { at[k] = rows.length; rows.push(row); } else rows[i] = row;
      }
      const last = d.length ? Utilities.formatDate(new Date(d[d.length - 1].timestamp), TZ, 'yyyy-MM-dd') : '';
      after = d.length && j.paging && j.paging.next && j.paging.cursors ? j.paging.cursors.after : '';
      if (!after) { end = true; break; }
      if (done && last < recent) break; // 한 번 끝까지 본 계정은 최근 것만
    }
    if (end && calls < max) pp.setProperty(doneKey, '1');
  });
  if (rows.length) { sh.getRange(2, 4, rows.length, 2).setNumberFormat('@'); sh.getRange(2, 1, rows.length, COLLAB_OWN_HEAD.length).setValues(rows); }
  return calls;
}
// 보드 게시물에 공동작업 표시: 우리가 올린 것(함께한 계정) · 상대가 올린 것은 따로 보여 주므로 여기선 우리 게시물만
// 클로드 작업 표시(2026-11-07 「홍보대사도 잡고, 클로드도 따로 잡아서」): 제작 주체(it.p)는 그대로 두고 it.ai = 제작 | 커버. 원본은 02_콘텐츠 제작/클로드 작업 기록.tsv, 편성 맞추기가 드라이브로 복사
function aiMark_(list) {
  const it = DriveApp.getFilesByName('클로드 작업 기록.tsv'); let best = null;
  while (it.hasNext()) { const f = it.next(); if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f; }
  if (!best) return;
  const key = u => { u = String(u || ''); return (u.match(/[?&]v=([\w-]+)/) || [])[1] || igShort_(u); }, map = {};
  Utilities.parseCsv(best.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/, ''), '\t').slice(1).forEach(r => { const k = key(r[3]), v = String(r[1] || '').trim(); if (k && v) map[k] = v; });
  list.forEach(x => { const k = key(x.u); if (k && map[k]) x.ai = map[k]; });
}
function coMark_(ss, list) {
  const sh = ss.getSheetByName(COLLAB_OWN_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const map = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(r => { if (String(r[2]).trim()) map[igShort_(r[0])] = String(r[2]).trim(); });
  list.forEach(it => { if (it.c !== '유튜브' && it.u) { const w = map[igShort_(it.u)]; if (w) it.co = w; } });
}
// ───────── 공동작업 게시물 확인(2026-10-21): 편집기에서 collabCheck 실행 → 실행 로그에 결과 ─────────
// ① 우리 게시물 중 공동작업(collaborators) ② 상대 계정이 올리고 우리를 초대한 게시물이 우리 목록에 있는지 ③ 그 게시물 인사이트를 우리 토큰으로 받을 수 있는지
// 상대 계정은 스크립트 속성 COLLAB_ACCOUNTS(쉼표로 여러 개, 없으면 jeonbuk1994)
function collabCheck() {
  const L = [], p = PropertiesService.getScriptProperties();
  const partners = String(p.getProperty('COLLAB_ACCOUNTS') || 'jeonbuk1994').split(',').map(x => x.trim()).filter(Boolean);
  igxChannels_().forEach(c => {
    const mine = igxGet_(c.conf, c.user + '/media', { fields: 'id,permalink,timestamp', limit: 50 }).data || [];
    const ids = {}; mine.forEach(x => { ids[String(x.id)] = 1; });
    let n = 0;
    mine.forEach(x => { try { const k = igxGet_(c.conf, x.id + '/collaborators', {}).data || []; if (k.length) { n++; if (n <= 5) L.push(c.ch + ' 우리가 올린 공동작업 ' + x.permalink + ' · 함께: ' + k.map(y => y.username).join(', ')); } } catch (e) { if (!n) L.push(c.ch + ' collaborators 실패: ' + e.message); n = -999; } });
    L.push(c.ch + ' 최근 50개 중 공동작업 ' + Math.max(0, n) + '개');
    partners.forEach(u => {
      try {
        const b = igxGet_(c.conf, c.user, { fields: 'business_discovery.username(' + u + '){media.limit(30){id,permalink,timestamp,like_count,comments_count}}' }).business_discovery;
        const ms = (b && b.media && b.media.data) || [];
        L.push(c.ch + ' ← ' + u + ' 최근 게시물 ' + ms.length + '개 · 우리 목록에도 있는 것 ' + ms.filter(m => ids[String(m.id)]).length + '개');
        ms.slice(0, 30).forEach(m => {
          let ins = '';
          try { const v = igxGet_(c.conf, m.id + '/insights', { metric: 'views,reach' }).data || []; ins = '인사이트 됨 ' + v.map(d => d.name + ' ' + (d.values ? d.values[0].value : d.total_value && d.total_value.value)).join(' · '); }
          catch (e) { ins = '인사이트 안 됨(' + String(e.message).slice(0, 60) + ')'; }
          if (ids[String(m.id)] || /됨 /.test(ins)) L.push('  ' + m.permalink + ' · 좋아요 ' + m.like_count + ' · ' + (ids[String(m.id)] ? '우리 목록에 있음 · ' : '') + ins);
        });
        const one = ms[0]; if (one && !L.some(x => x.indexOf(one.permalink) >= 0)) { try { igxGet_(c.conf, one.id + '/insights', { metric: 'views' }); } catch (e) { L.push('  (예시) ' + one.permalink + ' 인사이트: ' + String(e.message).slice(0, 80)); } }
      } catch (e) { L.push(c.ch + ' ← ' + u + ' 조회 실패: ' + e.message); }
    });
  });
  L.forEach(x => Logger.log(x));
  try { logRows_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID), [[new Date(), '공동작업 확인', L.length, L.join(' / ').slice(0, 45000)]]); } catch (e) {}
  try { logMirror_(true); } catch (e) {}
}

// ───────── 타 대학 유튜브(공개 데이터, 2026-10-26 담당자 「B안 · 일단 3개 대학만」) ─────────
// 유튜브 공식 API 키(스크립트 속성 YT_API_KEY, 댓글 수집과 같은 키)로 채널·영상의 공개 숫자만 받음. Supermetrics를 쓰지 않음
//  · 우리 채널도 같은 공개 숫자로 함께 받아 같은 기준으로 비교(보드의 우리 유튜브 값은 유튜브 분석 API라 기준이 다름)
//  · 「타대학 유튜브 채널」: 날짜마다 구독자·총 조회·영상 수(구독자는 유튜브가 앞 세 자리까지만 줌)
//  · 「타대학 유튜브 영상」: 최근 YTB_DAYS일 영상의 지금 값(매일 덮어씀)
//  · 「타대학 유튜브 기록」: 올린 지 YTB_YOUNG일 안 된 영상의 날짜별 조회(첫 주 속도 비교용)
//  · 하루 사용량: 채널 1 + 목록 50개당 1 + 영상 50개당 1 — 4개 채널이면 하루 30회 안팎(한도 10,000)
const YTB_CH = [
  { n: '전주대', id: 'UCWDlAgk4plR9RlEEycxC7jg', own: true },
  { n: '전북대', id: 'UCXUBJhaDkqPRqiKpzt_W_iA' },
  { n: '원광대', id: 'UCh5FgONuGDNnTXuxGz-mo5A' },
  { n: '우석대', id: 'UCLTxOuZgxgJOY0CJD5yH0_A' },
  // 호남권(2026-10-29 담당자 「호남지역 유튜브 데이터도」) — 홈페이지 링크·유튜브 공식 채널로 확인
  { n: '군산대', id: 'UCMa-iliD3RCPflvx2XAHwzQ' }, { n: '호원대', id: 'UC34r-ZJNBLw99F4XEckbniA' }, { n: '전남대', id: 'UC3NfRMkJ20K55g_sjCeegiA' },
  { n: '조선대', id: 'UCr0vMKw8iI5B1CYvX1ZsamQ' }, { n: '순천대', id: 'UCHapuxVzXNG7x9SEQ_z_33Q' }, { n: '목포대', id: 'UCxm4lw_qATcnrFNboXcjkiA' },
  { n: '호남대', id: 'UCPzjcfaoZVV0xQAABKhLbdw' }, { n: '광주대', id: 'UCPmhkwF-ROTBwgwvzKkhAsg' }, { n: '동신대', id: 'UCXdczA3YqZwGx1Cim8mwJYg' },
  { n: '광주여대', id: 'UCuiKP3QUUMr44yuJ4LZAh5A' },
];
const YTB_DAYS = 400, YTB_YOUNG = 30;
const YTB_CH_SHEET = '타대학 유튜브 채널', YTB_V_SHEET = '타대학 유튜브 영상', YTB_H_SHEET = '타대학 유튜브 기록';
const YTB_CH_HEAD = ['날짜', '채널', '채널 ID', '구독자', '총 조회', '영상 수'];
// 설명란·태그(2026-10-26 담당자 「타 대학도 모아야지」): 주제·유형 태깅용. 보드 응답(part=ytb)에는 싣지 않음
const YTB_V_HEAD = ['채널', '영상 ID', '올린 날', '제목', '길이(초)', '조회', '좋아요', '댓글', '받은 시각', '설명란', '태그'];
const YTB_H_HEAD = ['날짜', '영상 ID', '채널', '조회', '좋아요', '댓글'];
function ytbGet_(kind, prm) {
  const key = PropertiesService.getScriptProperties().getProperty('YT_API_KEY');
  if (!key) throw new Error('스크립트 속성 YT_API_KEY 없음');
  const q = Object.assign({ key: key }, prm);
  const res = UrlFetchApp.fetch('https://www.googleapis.com/youtube/v3/' + kind + '?' + Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&'), { muteHttpExceptions: true });
  const j = JSON.parse(res.getContentText() || '{}');
  if (j.error) throw new Error(String(j.error.message || ('HTTP ' + res.getResponseCode())).replace(/key=[^&\s]+/g, 'key=…').slice(0, 120));
  return j;
}
// ISO 8601 길이(PT1H2M3S) → 초
const ytbSec_ = d => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(d || '')); return m ? ((+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0)) : ''; };
// =·+·-·@로 시작하는 글은 시트가 수식으로 읽으므로 앞에 '(글자 표시, 값에는 안 남음)
const ytbTxt_ = s => /^[=+\-@]/.test(s) ? "'" + s : s;
function ytbStep_(ss, today, logs) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), since = shiftDate_(today, -YTB_DAYS), young = shiftDate_(today, -YTB_YOUNG);
  const C = ytbGet_('channels', { part: 'statistics,contentDetails', id: YTB_CH.map(c => c.id).join(','), maxResults: 50 }).items || [];
  const byId = {}; C.forEach(c => { byId[c.id] = c; });
  const chRows = [], vRows = [], hRows = [], parts = [];
  YTB_CH.forEach(cf => {
    const c = byId[cf.id];
    if (!c) { parts.push(cf.n + ' 채널 못 찾음'); return; }
    const st = c.statistics || {};
    chRows.push([today, cf.n, cf.id, st.hiddenSubscriberCount ? '' : Number(st.subscriberCount), Number(st.viewCount), Number(st.videoCount)]);
    // 올린 영상 목록(최신순)에서 since 이후만
    const up = c.contentDetails && c.contentDetails.relatedPlaylists && c.contentDetails.relatedPlaylists.uploads;
    const ids = []; let tok = '';
    for (let p = 0; p < 20 && up; p++) {
      const L = ytbGet_('playlistItems', Object.assign({ part: 'contentDetails', playlistId: up, maxResults: 50 }, tok ? { pageToken: tok } : {}));
      let old = false;
      (L.items || []).forEach(x => { const d = String(x.contentDetails.videoPublishedAt || '').slice(0, 10); if (d && d < since) old = true; else if (d) ids.push(x.contentDetails.videoId); });
      tok = L.nextPageToken || ''; if (!tok || old) break;
    }
    let n = 0;
    for (let i = 0; i < ids.length; i += 50) {
      // videos는 id와 maxResults를 같이 주면 빈 목록이 옴(2026-10-26 영상 탭이 비던 원인)
      (ytbGet_('videos', { part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + 50).join(',') }).items || []).forEach(v => {
        if (v.snippet.liveBroadcastContent && v.snippet.liveBroadcastContent !== 'none') return; // 예정·진행 중 라이브는 뺌
        const d = Utilities.formatDate(new Date(v.snippet.publishedAt), TZ, 'yyyy-MM-dd'), q = v.statistics || {};
        const num = x => x == null ? '' : Number(x);
        vRows.push([cf.n, v.id, d, cut_(String(v.snippet.title || ''), 120), ytbSec_(v.contentDetails.duration), num(q.viewCount), num(q.likeCount), num(q.commentCount), now,
          ytbTxt_(cut_(String(v.snippet.description || ''), 5000)), ytbTxt_((v.snippet.tags || []).join(', ').slice(0, 2000))]);
        if (d >= young) hRows.push([today, v.id, cf.n, num(q.viewCount), num(q.likeCount), num(q.commentCount)]);
        n++;
      });
    }
    parts.push(cf.n + ' 영상 ' + n);
  });
  igxUpsert_(ss, YTB_CH_SHEET, YTB_CH_HEAD, [0, 2], chRows);
  // 영상 탭은 지금 값으로 통째로 바꿈(기간을 넘긴 영상은 빠짐)
  const vs = ss.getSheetByName(YTB_V_SHEET) || ss.insertSheet(YTB_V_SHEET);
  vs.clear(); vs.getRange(1, 1, 1, YTB_V_HEAD.length).setValues([YTB_V_HEAD]).setFontWeight('bold'); vs.setFrozenRows(1);
  if (vRows.length) { vs.getRange(2, 2, vRows.length, 2).setNumberFormat('@'); vs.getRange(2, 1, vRows.length, YTB_V_HEAD.length).setValues(vRows); }
  if (hRows.length) igxUpsert_(ss, YTB_H_SHEET, YTB_H_HEAD, [0, 1], hRows);
  logs.push([new Date(), '타대학 유튜브', vRows.length, '정상 (' + parts.join(' · ') + ')']);
}
// 보드 ?part=ytb: { ch: [[이름, 채널 ID, 우리 채널 여부]], a: [[날짜, 이름, 구독자, 총 조회, 영상 수]], v: [[이름, 영상 ID, 올린 날, 제목, 길이(초), 조회, 좋아요, 댓글]], h: {영상 ID: [[날짜, 조회]]} }
function partYtb_(ss) {
  const a = partRows_(ss, YTB_CH_SHEET, 6).map(r => [partD_(r[0]), String(r[1]).trim(), partN_(r[3]), partN_(r[4]), partN_(r[5])]).filter(r => r[1] && /^\d{4}-\d{2}-\d{2}$/.test(r[0]))
    .sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0);
  const v = partRows_(ss, YTB_V_SHEET, 8).map(r => [String(r[0]).trim(), String(r[1]).trim(), partD_(r[2]), String(r[3]), partN_(r[4]), partN_(r[5]), partN_(r[6]), partN_(r[7])]).filter(r => r[0] && r[1]);
  const h = {};
  partRows_(ss, YTB_H_SHEET, 4).forEach(r => { const id = String(r[1]).trim(), d = partD_(r[0]), n = partN_(r[3]); if (id && n != null) (h[id] = h[id] || []).push([d, n]); });
  Object.keys(h).forEach(k => h[k].sort((x, y) => x[0] < y[0] ? -1 : 1));
  return { ch: YTB_CH.map(c => [c.n, c.id, c.own ? 1 : 0]), a: a, v: v, h: h, ts: Date.now() };
}
// 편집기에서 한 번: 시트에 쓰지 않고 채널·영상 수만 확인
function testYtbPublic() {
  const C = ytbGet_('channels', { part: 'snippet,statistics', id: YTB_CH.map(c => c.id).join(',') }).items || [];
  Logger.log(C.map(c => c.snippet.title + ' · 구독자 ' + c.statistics.subscriberCount + ' · 영상 ' + c.statistics.videoCount).join('\n'));
}

// ───────── 학과 계정(공개 데이터, 2026-11-03 담당자 「활동 중인 채널의 데이터 받는 법 → 1~3만」) ─────────
// 학과 SNS 조사(01_전략·기획/02_레퍼런스/학과 SNS/reports)에서 활동 중으로 확인한 학과·단과대학 채널 70개의 공개 숫자를 하루 한 번 받음
//  · 보드 화면·보드 응답(part)에는 아직 싣지 않음(담당자가 1~3단계만 승인). 학교 공식·타 대학 탭과 섞지 않음
//  · 인스타 = business_discovery(benchFetch_, 비즈니스·크리에이터 계정만 — 개인 계정은 「안 됨」으로 남김, 조회·도달은 API가 안 줌)
//  · 유튜브 = 공개 API 키(ytbGet_), 블로그 = 네이버 RSS(조회 없음)
//  · 「학과 계정」: 받을 목록. 사람이 고침 — 사용을 X로 두면 건너뜀, 줄을 더하면 다음 실행부터 받음. 탭이 없을 때만 DEPT_SEED로 채움
//  · 「학과 계정 기록」: 날짜마다 팔로워·구독자, 게시물 수 / 「학과 계정 게시물」: 최근 DEPT_DAYS일 게시물의 지금 값(키 = 플랫폼·계정·게시물 ID)
//  · 매시 실행(storySnapshot)에서 DEPT_HOUR시 이후, 오늘 아직 확인하지 않은 계정만 DEPT_BUDGET_MS 안에서 받고 나머지는 다음 시간에
const DEPT_SHEET = '학과 계정', DEPT_A_SHEET = '학과 계정 기록', DEPT_P_SHEET = '학과 계정 게시물';
const DEPT_HEAD = ['단과대학', '학과', '플랫폼', '계정', '운영 주체', '사용', '받기 결과', '마지막 확인'];
const DEPT_A_HEAD = ['날짜', '플랫폼', '계정', '팔로워·구독자', '게시물 수'];
const DEPT_P_HEAD = ['플랫폼', '계정', '게시물 ID', '게시일', '형식', '주소', '제목·캡션 앞부분', '조회', '좋아요', '댓글', '받은 시각'];
const DEPT_DAYS = 180, DEPT_HOUR = 5, DEPT_BUDGET_MS = 120 * 1000;
const DEPT_SEED = [
  ["인문콘텐츠대학","(단과대학)","인스타","jj_incorn","단과대학"],
  ["인문콘텐츠대학","일본언어문화학과","인스타","jj_japanese_culture","학생회"],
  ["인문콘텐츠대학","역사콘텐츠학과","인스타","jj_history_contents","학생회"],
  ["인문콘텐츠대학","역사콘텐츠학과","유튜브","@jj_historycontents","학과 공식"],
  ["인문콘텐츠대학","웹툰만화콘텐츠학과","인스타","jjuniv_webtoon","학과·동아리 겸용"],
  ["인문콘텐츠대학","한국어문학과(창작학부)","인스타","jjun_korean","학생회"],
  ["인문콘텐츠대학","(단과대학)","인스타","jj_us_2026","학생회"],
  ["사회과학대학","경찰학과","인스타","campol.official","불명"],
  ["사회과학대학","문헌정보학과","인스타","jj__lis","학생회"],
  ["사회과학대학","법학과","인스타","jj_law_official","학생회"],
  ["사회과학대학","상담심리학과","인스타","jj_sangsim","학생회"],
  ["사회과학대학","행정학과","인스타","jjuniv_pub","학생회"],
  ["사회과학대학","(단과대학)","인스타","jj.apple_chaeum_22","학생회"],
  ["경영대학","(단과대학)","인스타","biz.jj.ac.kr","단과대학"],
  ["경영대학","금융보험학과","인스타","jj_insurance_we","학생회"],
  ["경영대학","부동산국토정보학과","인스타","jjuniv_realestate","학과"],
  ["경영대학","회계세무학과","인스타","jj_accounting_tax","불명"],
  ["경영대학","IT금융학과","인스타","jju_it_finance_","학과"],
  ["경영대학","경영학과","인스타","jju__business","불명"],
  ["경영대학","(단과대학)","인스타","jjuniv_biz","학생회"],
  ["의과학대학","간호학과","인스타","jjuniv_nursing","불명"],
  ["의과학대학","작업치료학과","인스타","jjot.designyourlife","학생회"],
  ["의과학대학","작업치료학과","유튜브","UCHt_3GDdS6cz6pxfoxd97uQ","학과 공식"],
  ["의과학대학","식품영양학과","인스타","jj__food_nutrition","학생회"],
  ["의과학대학","재활학과","인스타","jj_rehab","학과 공식"],
  ["의과학대학","방사선학과","인스타","jj_radiology_2026","불명"],
  ["의과학대학","(단과대학)","인스타","jj_med_sci_2026","학생회"],
  ["공과대학","건축학과","유튜브","UCwpf_U4FhOPAV4DqF227G-g","학과 공식"],
  ["공과대학","소방안전공학과","인스타","jjuniv_fse_2026","불명"],
  ["공과대학","소방안전공학과","인스타","fire_investigation_safety_team","팀·동아리"],
  ["공과대학","(단과대학)","인스타","jj_eng22","학생회"],
  ["소프트웨어융합대학","인공지능학과","인스타","jju_ai","학과"],
  ["소프트웨어융합대학","(단과대학)","인스타","jju_software_convergen","학생회"],
  ["문화융합대학","게임콘텐츠학과","인스타","jjg_contents","학과 공식"],
  ["문화융합대학","체육학과(학과 홈 「생활체육학과」)","인스타","jju_physical_education","학과"],
  ["문화융합대학","시각디자인학과","유튜브","UCvU-j1ZRoSFifW3G2T_YA1g","학과 공식"],
  ["문화융합대학","예술심리치료학과","인스타","jjarttherapy","학과"],
  ["문화융합대학","축구학과","인스타","jju_dept.football","학과"],
  ["문화융합대학","축구학과","인스타","jj.football.official","팀"],
  ["문화융합대학","축구학과","인스타","jupa__chups","팀·동아리"],
  ["문화융합대학","태권도학과","인스타","jjutkd_studentcouncil_official","학생회"],
  ["문화융합대학","태권도학과","유튜브","@SSAULABI_TKD","팀"],
  ["문화융합대학","영화방송학과","인스타","jjfilm.zip","불명"],
  ["문화융합대학","영화방송학과","인스타","jjfilm.official","팀·동아리"],
  ["문화융합대학","공연예술학과","인스타","jju_music_","학과"],
  ["문화융합대학","(단과대학)","인스타","jjcu.core","학생회"],
  ["문화관광대학","외식산업조리학과","인스타","jj_foodservicemmt","학생회"],
  ["문화관광대학","패션산업학과","인스타","jj_fashionbusiness","학생회"],
  ["문화관광대학","한식조리학과","인스타","jj.hansikgram","학과 공식"],
  ["문화관광대학","(단과대학)","인스타","jj_culture_moment","학생회"],
  ["사범대학","(단과대학)","인스타","jju_edu_","단과대학"],
  ["사범대학","(단과대학)","유튜브","UCHyG0aaegXSixD0aC7zWjTQ","단과대학"],
  ["사범대학","국어교육과","인스타","jj_koedu_","학생회"],
  ["사범대학","영어교육과","인스타","jju_engedu","학과 공식"],
  ["사범대학","영어교육과","인스타","jju_engedu_stu_council","학생회"],
  ["사범대학","영어교육과","유튜브","@jju_engedu","학과 공식"],
  ["사범대학","중등특수교육과","인스타","jj_special_edu","학과 공식"],
  ["사범대학","가정교육과","인스타","jj_he_edu","학과 공식"],
  ["사범대학","과학교육과","인스타","science_edu_jj","학과 공식"],
  ["사범대학","수학교육과","인스타","jj_matheducation","학과 공식"],
  ["사범대학","(단과대학)","인스타","jjuniv_edu_onu_43","학생회"],
  ["미래융합대학","(단과대학)","유튜브","UCjeRKQQ5V7E4ZLyXch0jO8g","단과대학"],
  ["미래융합대학","AI융합비즈니스학과","블로그","2022startup","학과 공식"],
  ["미래융합대학","미네르바학부","인스타","jj_minerva","학과 공식"],
  ["미래융합대학","로컬벤처학부","인스타","localventure_jju_hub","학과 공식"],
  ["미래융합대학","농식품경영학과","인스타","jju_agrifood","학과 공식"],
  ["미래융합대학","친환경자동차학과","인스타","jj.greenmobility","학과"],
  ["미래융합대학","(단과대학)","인스타","jjuniv_future","단과대학"],
  ["수퍼스타칼리지","자유전공학부","인스타","jju_superstar","학생회"],
  ["국제학부·반려동물산업학부","반려동물산업학부","인스타","jjuniv_pet_dept","학부"],
];
// runT0 = 매시 실행이 시작한 시각. 앞 단계가 오래 걸린 시간에는 120초를 다 쓰지 않고 실행 전체가 5분 안에 끝나게 줄임(2026-11-03 첫날 실행이 끊겨 탭이 빈 채로 남음)
function deptStep_(ss, runT0) {
  const t0 = Date.now(), d0 = new Date(), today = Utilities.formatDate(d0, TZ, 'yyyy-MM-dd'), now = Utilities.formatDate(d0, TZ, 'yyyy-MM-dd HH:mm');
  if (Number(Utilities.formatDate(d0, TZ, 'H')) < DEPT_HOUR) return null;
  const budget = Math.min(DEPT_BUDGET_MS, 300 * 1000 - (t0 - (runT0 || t0)));
  if (budget < 30 * 1000) return { skip: '이번 시간은 앞 단계가 길어 다음 시간에' };
  let sh = ss.getSheetByName(DEPT_SHEET) || ss.insertSheet(DEPT_SHEET);
  if (sh.getLastRow() < 2) { // 새 탭이거나, 만든 뒤 목록을 쓰기 전에 실행이 끊겨 빈 탭이면 목록을 채움
    sh.clear();
    sh.getRange(1, 1, 1, DEPT_HEAD.length).setValues([DEPT_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1);
    sh.getRange(2, 4, DEPT_SEED.length, 1).setNumberFormat('@');
    sh.getRange(2, 1, DEPT_SEED.length, DEPT_HEAD.length).setValues(DEPT_SEED.map(r => r.concat(['O', '', ''])));
    SpreadsheetApp.flush();
  }
  const n = sh.getLastRow() - 1;
  if (n < 1) return null;
  const list = sh.getRange(2, 1, n, DEPT_HEAD.length).getValues();
  const since = shiftDate_(today, -DEPT_DAYS), aRows = [], pRows = [];
  let tried = 0, ok = 0, left = 0;
  const gh = list.map(r => [r[6], r[7]]);
  list.forEach((r, i) => {
    const pl = String(r[2]).trim();
    let acc = String(r[3]).trim();
    if (pl === '인스타') acc = acc.replace(/^@/, '');
    if (!pl || !acc || String(r[5]).trim().toUpperCase() === 'X') return;
    const last = r[7] instanceof Date ? Utilities.formatDate(r[7], TZ, 'yyyy-MM-dd') : String(r[7]).slice(0, 10);
    if (last === today) return;
    if (Date.now() - t0 > budget) { left++; return; }
    let msg;
    try {
      if (pl === '인스타') msg = deptIg_(acc, since, today, now, aRows, pRows);
      else if (pl === '유튜브') msg = deptYt_(acc, since, today, now, aRows, pRows);
      else if (pl === '블로그') msg = deptBlog_(acc, since, today, now, aRows, pRows);
      else throw new Error('모르는 플랫폼(인스타·유튜브·블로그만)');
      ok++;
    } catch (e) { msg = '안 됨: ' + deptWhy_(e.message); }
    gh[i] = [msg, now]; tried++;
  });
  if (aRows.length) igxUpsert_(ss, DEPT_A_SHEET, DEPT_A_HEAD, [0, 1, 2], aRows);
  if (pRows.length) igxUpsert_(ss, DEPT_P_SHEET, DEPT_P_HEAD, [0, 1, 2], pRows);
  if (tried) { sh.getRange(2, 7, n, 2).setValues(gh); SpreadsheetApp.flush(); }
  return tried ? { tried: tried, ok: ok, left: left, posts: pRows.length } : null;
}
// 메타 오류를 쉬운 말로(개인 계정·바뀐 아이디는 business_discovery가 「찾을 수 없음」으로 답함)
function deptWhy_(m) {
  m = String(m || '');
  if (/cannot be found|Invalid user id|code 110\b|2207013/i.test(m)) return '개인 계정이거나 아이디가 바뀜(비즈니스·크리에이터 계정만 받을 수 있음)';
  return m.slice(0, 120);
}
function deptIg_(u, since, today, now, aRows, pRows) {
  const b = benchFetch_(u, since, 4);
  const num = x => x == null ? '' : x;
  aRows.push([today, '인스타', u, num(b.followers), num(b.count)]);
  b.media.forEach(x => {
    const m = x.m;
    pRows.push(['인스타', u, String(m.id), x.date, benchType_(m), m.permalink || '', ytbTxt_(cut_(String(m.caption || '').replace(/\s+/g, ' ').trim(), 80)), '', num(m.like_count), num(m.comments_count), now]);
  });
  return '받아짐(최근 ' + DEPT_DAYS + '일 게시물 ' + b.media.length + '개)';
}
function deptYt_(acc, since, today, now, aRows, pRows) {
  const c = (ytbGet_('channels', Object.assign({ part: 'statistics,contentDetails' }, /^UC[\w-]{20,}$/.test(acc) ? { id: acc } : { forHandle: acc })).items || [])[0];
  if (!c) throw new Error('채널을 찾지 못함');
  const st = c.statistics || {};
  aRows.push([today, '유튜브', acc, st.hiddenSubscriberCount ? '' : Number(st.subscriberCount), Number(st.videoCount)]);
  const up = c.contentDetails && c.contentDetails.relatedPlaylists && c.contentDetails.relatedPlaylists.uploads;
  const ids = [];
  let tok = '';
  try {
    for (let p = 0; p < 4 && up; p++) {
      const L = ytbGet_('playlistItems', Object.assign({ part: 'contentDetails', playlistId: up, maxResults: 50 }, tok ? { pageToken: tok } : {}));
      let old = false;
      (L.items || []).forEach(x => { const d = String(x.contentDetails.videoPublishedAt || '').slice(0, 10); if (d && d < since) old = true; else if (d) ids.push(x.contentDetails.videoId); });
      tok = L.nextPageToken || ''; if (!tok || old) break;
    }
  } catch (e) { if (!/not be found|notFound|playlistNotFound/i.test(e.message)) throw e; } // 영상이 하나도 없으면 목록이 없음
  const num = x => x == null ? '' : Number(x);
  let k = 0;
  for (let i = 0; i < ids.length; i += 50) {
    (ytbGet_('videos', { part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + 50).join(',') }).items || []).forEach(v => {
      if (v.snippet.liveBroadcastContent && v.snippet.liveBroadcastContent !== 'none') return;
      const d = Utilities.formatDate(new Date(v.snippet.publishedAt), TZ, 'yyyy-MM-dd'), q = v.statistics || {}, sec = ytbSec_(v.contentDetails.duration);
      pRows.push(['유튜브', acc, v.id, d, sec !== '' && sec <= 180 ? '3분 이하' : '영상', 'https://www.youtube.com/watch?v=' + v.id, ytbTxt_(cut_(String(v.snippet.title || ''), 80)), num(q.viewCount), num(q.likeCount), num(q.commentCount), now]);
      k++;
    });
  }
  return '받아짐(최근 ' + DEPT_DAYS + '일 영상 ' + k + '개)';
}
function deptBlog_(id, since, today, now, aRows, pRows) {
  const res = UrlFetchApp.fetch('https://rss.blog.naver.com/' + encodeURIComponent(id) + '.xml', { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('RSS HTTP ' + res.getResponseCode());
  const ch = XmlService.parse(res.getContentText()).getRootElement().getChild('channel');
  const items = ch ? ch.getChildren('item') : [];
  let k = 0;
  items.forEach(it => {
    const d = Utilities.formatDate(new Date(it.getChildText('pubDate')), TZ, 'yyyy-MM-dd');
    if (d < since) return;
    const link = String(it.getChildText('link') || '').replace(/\?.*$/, '');
    pRows.push(['블로그', id, (link.match(/\/(\d+)$/) || [])[1] || link, d, '글', link, ytbTxt_(cut_(String(it.getChildText('title') || ''), 80)), '', '', '', now]);
    k++;
  });
  aRows.push([today, '블로그', id, '', '']); // RSS는 최근 글 일부만 줘서 전체 글 수는 비움
  return '받아짐(RSS, 최근 ' + DEPT_DAYS + '일 글 ' + k + '개)';
}
// 편집기에서 한 번: 시트에 쓰지 않고 목록 앞쪽 인스타 5개가 받아지는지만 확인
function testDept() {
  const since = shiftDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), -DEPT_DAYS);
  Logger.log(DEPT_SEED.filter(r => r[2] === '인스타').slice(0, 5).map(r => { try { const b = benchFetch_(r[3], since, 1); return r[3] + ' · 팔로워 ' + b.followers + ' · 게시물 ' + b.count; } catch (e) { return r[3] + ' · 안 됨: ' + deptWhy_(e.message); } }).join('\n'));
}

// ───────── 타 대학 월별 게시 수(한 번 받는 표, 2026-10-26 「원광대 작년·올해 채널별 게시 건수」) ─────────
// 인스타 = 비즈니스 계정 공개 조회(business_discovery, 스토리 없음), 유튜브 = 공개 영상(API 키, 비공개·일부 공개·예정 라이브 없음)
// 페이스북 페이지·네이버 블로그는 여기서 받지 않음(페이스북은 남의 페이지 게시물 권한 없음, 블로그는 PC에서 RSS·목록으로 셈)
// 다시 받으려면 「타대학 월별 게시 수」 탭을 지우면 다음 1시간 트리거가 다시 씀
const YC_SHEET = '타대학 월별 게시 수', YC_SINCE = '2025-01-01';
const YC_TARGET = [{ n: '원광대', ig: 'wonkwang_univ', yt: 'UCh5FgONuGDNnTXuxGz-mo5A' }];
function yearCountStep_(ss) {
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), cnt = {};
  const add = (n, ch, ym, t) => { const k = [n, ch, ym, t].join('§'); cnt[k] = (cnt[k] || 0) + 1; };
  YC_TARGET.forEach(cf => {
    if (cf.ig) benchFetch_(cf.ig, YC_SINCE, 60).media.forEach(x => add(cf.n, '인스타그램', x.date.slice(0, 7), typeLabel_(x.m.media_product_type, x.m.media_type)));
    if (cf.yt) {
      const c = (ytbGet_('channels', { part: 'contentDetails', id: cf.yt }).items || [])[0];
      const up = c && c.contentDetails.relatedPlaylists.uploads, ids = [];
      let tok = '';
      for (let p = 0; p < 40 && up; p++) {
        const L = ytbGet_('playlistItems', Object.assign({ part: 'contentDetails', playlistId: up, maxResults: 50 }, tok ? { pageToken: tok } : {}));
        let old = false;
        (L.items || []).forEach(x => { const d = String(x.contentDetails.videoPublishedAt || ''); if (!d) return; if (d.slice(0, 10) < YC_SINCE) old = true; else ids.push(x.contentDetails.videoId); });
        tok = L.nextPageToken || ''; if (!tok || old) break;
      }
      for (let i = 0; i < ids.length; i += 50) {
        (ytbGet_('videos', { part: 'snippet,contentDetails,status', id: ids.slice(i, i + 50).join(',') }).items || []).forEach(v => {
          if (v.status && v.status.privacyStatus !== 'public') return;
          if (v.snippet.liveBroadcastContent && v.snippet.liveBroadcastContent !== 'none') return;
          const d = Utilities.formatDate(new Date(v.snippet.publishedAt), TZ, 'yyyy-MM-dd'), sec = ytbSec_(v.contentDetails.duration);
          if (d >= YC_SINCE) add(cf.n, '유튜브', d.slice(0, 7), sec !== '' && sec <= 60 ? '1분 이하' : '1분 넘음');
        });
      }
    }
  });
  const head = ['대학', '채널', '연월', '형식', '게시 수', '받은 시각'];
  const rows = Object.keys(cnt).sort().map(k => k.split('§').concat([cnt[k], now]));
  const sh = ss.getSheetByName(YC_SHEET) || ss.insertSheet(YC_SHEET);
  sh.clear(); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1);
  if (rows.length) { sh.getRange(2, 3, rows.length, 1).setNumberFormat('@'); sh.getRange(2, 1, rows.length, head.length).setValues(rows); }
  return rows.length;
}

// ───────── 메타 광고 설정 점검(part=ma, 2026-10-28): 광고 설정 점검 목록 M2~M4용, 읽기만 ─────────
// 광고마다 실제 웹사이트 주소·URL 매개변수·Advantage+ 크리에이티브 개선 설정, 광고 세트의 최적화 목표·픽셀,
// 계정 픽셀의 마지막 이벤트 시각. 캐시하지 않음(부를 때마다 새로). 토큰·계정 ID는 응답에 넣지 않음(계정은 끝 4자리)
const MA_FROM = '2025-01-01';   // 이 날 이후 만든 광고 + 이름에 2026·2027이 든 광고. total·first·last = 계정에서 받은 전체 광고 수와 만든 날 범위
function partMetaAudit_() {
  const conf = metaConf_();
  if (!conf) return { error: 'META_TOKEN·META_ACCOUNT 없음' };
  const links = c => {
    const s = c.object_story_spec || {}, out = [];
    const ld = s.link_data || {}, vd = s.video_data || {};
    if (ld.link) out.push(ld.link);
    (ld.child_attachments || []).forEach(x => x.link && out.push(x.link));
    const cta = (ld.call_to_action || vd.call_to_action || {}).value || {};
    if (cta.link) out.push(cta.link);
    ((c.asset_feed_spec || {}).link_urls || []).forEach(x => x.website_url && out.push(x.website_url));
    if (c.link_url) out.push(c.link_url);
    if (c.object_url) out.push(c.object_url);
    return out.filter((x, i, a) => a.indexOf(x) === i);
  };
  const ads = [], pixels = [], warn = [], seen = [];
  const idx = {};
  // 시스템 사용자에게 할당된 광고 계정 전부(META_ACCOUNT에 없는 계정도 점검). 응답에는 이름·끝 4자리만
  let accts = [];
  try { accts = metaGet_(conf, 'me/adaccounts', { fields: 'name,account_id,account_status', limit: 50 }); } catch (e) { warn.push('계정 목록: ' + e.message); }
  accts.forEach(a => { const id = 'act_' + a.account_id; if (conf.acts.indexOf(id) < 0) conf.acts.push(id); });
  conf.acts.forEach(act => {
    try {
      metaGet_(conf, act + '/ads', {
        fields: 'name,effective_status,created_time,campaign{name,objective},adset{name,optimization_goal,destination_type,promoted_object},creative{object_story_spec,asset_feed_spec,degrees_of_freedom_spec,url_tags,link_url,object_url}',
        effective_status: '["ACTIVE","PAUSED","ARCHIVED","CAMPAIGN_PAUSED","ADSET_PAUSED","IN_PROCESS","WITH_ISSUES","DISAPPROVED","PENDING_REVIEW","PREAPPROVED","PENDING_BILLING_INFO"]', limit: 50
      }).forEach(a => {
        seen.push(String(a.created_time || '').slice(0, 10) + ' ' + (a.effective_status || ''));
        if (String(a.created_time || '').slice(0, 10) < MA_FROM && !/202[67]/.test(((a.campaign || {}).name || '') + (a.name || ''))) return;
        const c = a.creative || {}, st = a.adset || {}, po = st.promoted_object || {};
        const dof = ((c.degrees_of_freedom_spec || {}).creative_features_spec) || {};
        const feat = {};
        Object.keys(dof).forEach(k => { feat[k] = (dof[k] || {}).enroll_status || ''; });
        idx[a.id] = ads.length;
        ads.push({ act: act.slice(-4), camp: (a.campaign || {}).name || '', obj: (a.campaign || {}).objective || '', adset: st.name || '',
          goal: st.optimization_goal || '', dest: st.destination_type || '', pixel: po.pixel_id ? String(po.pixel_id).slice(-4) : '', event: po.custom_event_type || '',
          ad: a.name || '', status: a.effective_status || '', created: String(a.created_time || '').slice(0, 10),
          links: links(c), tags: c.url_tags || '', feat: feat });
      });
      // 기존 게시물 광고의 웹사이트 주소는 object_story_spec에 없어서 따로 받음. 필드가 안 맞으면 그 요청만 건너뜀
      ['creative{call_to_action_type,link_destination_display_url,template_url}', 'creative{call_to_action}'].forEach(f => {
        try {
          metaGet_(conf, act + '/ads', { fields: f, effective_status: META_STATUS, limit: 100 }).forEach(a => {
            const i = idx[a.id], c = a.creative || {};
            if (i == null) return;
            const cta = (c.call_to_action || {}).value || {};
            [cta.link, c.link_destination_display_url, c.template_url].forEach(u => { if (u && ads[i].links.indexOf(u) < 0) ads[i].links.push(u); });
            if (c.call_to_action_type) ads[i].cta = c.call_to_action_type;
          });
        } catch (e) { warn.push(act.slice(-4) + ' ' + f.slice(9, 30) + ': ' + e.message); }
      });
      metaGet_(conf, act + '/adspixels', { fields: 'name,last_fired_time,is_unavailable,creation_time', limit: 50 }).forEach(p => {
        pixels.push({ act: act.slice(-4), name: p.name || '', last: String(p.last_fired_time || ''), off: !!p.is_unavailable, made: String(p.creation_time || '').slice(0, 10) });
      });
    } catch (e) { warn.push(act.slice(-4) + ': ' + e.message); }
  });
  seen.sort();
  return { accts: accts.map(a => ({ act: String(a.account_id).slice(-4), name: a.name || '', status: a.account_status })), ads: ads, pixels: pixels, warn: warn, total: seen.length, first: seen[0] || '', last: seen[seen.length - 1] || '', ts: Date.now() };
}

// ───────── 호남권 대학 인스타 릴스 공개 재생수 (2026-10-29 담당자 「대시보드 타대학 보드에 반영」, 주 1회) ─────────
// 인스타 API(business_discovery)는 타 계정 릴스 재생수를 안 줘서 Apify 공식 액터 apify/instagram-reel-scraper로 받는다.
// 월요일(또는 탭이 없을 때) 한 번: 계정마다 최근 HREEL_N개(처음엔 30개) → 「호남권 릴스」 탭에 게시물 코드로 덮어씀.
// 키: 스크립트 속성 APIFY_KEY(없으면 저장소 밖 ApifyKey.gs의 APIFY_KEY_를 한 번 옮김). 무료 플랜 월 $5 안(주 13×12개 ≈ 월 $1.5)
const HREEL = [
  { u: 'jjuniv', n: '전주대', own: 1 }, { u: 'jbnu1947', n: '전북대' }, { u: 'wonkwang_univ', n: '원광대' }, { u: 'woosukuni', n: '우석대' },
  { u: 'kunsan.ac.kr', n: '군산대' }, { u: 'chonnam_univ', n: '전남대' }, { u: 'chosununiversity', n: '조선대' }, { u: 'scnu_official', n: '순천대' },
  { u: 'mnu__official', n: '목포대' }, { u: 'honam.univ', n: '호남대' }, { u: 'gwangjuuniv', n: '광주대' }, { u: 'ds.univ', n: '동신대' },
  { u: 'kwangju_w_univ', n: '광주여대' },
];
const HREEL_SHEET = '호남권 릴스', HREEL_N = 12;
const HREEL_HEAD = ['게시물 코드', '학교 계정', '올린 계정', '올린 날', '주소', '재생', '좋아요', '댓글', '길이(초)', '첫 문장', '받은 시각', '주제 코드', '유형 코드']; // 주제·유형 = 우리 게시물과 같은 규칙(tagCode_, 캡션 전체)
function apifyKey_() {
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty('APIFY_KEY');
  if (!k && typeof APIFY_KEY_ !== 'undefined' && APIFY_KEY_) { k = APIFY_KEY_; p.setProperty('APIFY_KEY', k); }
  return k || '';
}
function hreelDue_(ss, today) {
  const sh = ss.getSheetByName(HREEL_SHEET);
  if (!sh || sh.getLastColumn() < HREEL_HEAD.length) return true; // 탭이 없거나 태그 열이 없으면 바로
  const last = PropertiesService.getScriptProperties().getProperty('HREEL_AT') || '';
  return isMonday_(today) && last !== today;
}
function hreelStep_(ss, today, logs) {
  if (!hreelDue_(ss, today)) return;
  const key = apifyKey_();
  if (!key) { logs.push([new Date(), HREEL_SHEET, 0, '건너뜀: APIFY_KEY 없음']); return; }
  const first = !ss.getSheetByName(HREEL_SHEET), H = { Authorization: 'Bearer ' + key };
  const api = (path, opt) => {
    const r = UrlFetchApp.fetch('https://api.apify.com/v2/' + path, Object.assign({ headers: H, muteHttpExceptions: true }, opt || {}));
    if (r.getResponseCode() >= 300) throw new Error('Apify ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 100));
    return JSON.parse(r.getContentText());
  };
  let run = api('acts/apify~instagram-reel-scraper/runs?waitForFinish=50', { method: 'post', contentType: 'application/json',
    payload: JSON.stringify({ username: HREEL.map(a => a.u), resultsLimit: first ? 30 : HREEL_N }) }).data;
  for (let i = 0; i < 4 && /READY|RUNNING/.test(run.status); i++) run = api('actor-runs/' + run.id + '?waitForFinish=50').data;
  if (run.status !== 'SUCCEEDED') throw new Error('Apify 실행 ' + run.status);
  const items = api('datasets/' + run.defaultDatasetId + '/items?clean=true&fields=inputUrl,ownerUsername,shortCode,url,timestamp,videoPlayCount,likesCount,commentsCount,videoDuration,caption');
  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), known = {};
  HREEL.forEach(a => { known[a.u] = 1; });
  const rows = [];
  (items || []).forEach(x => {
    const home = String(x.inputUrl || '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/[/?#].*$/, '');
    if (!x.shortCode || !known[home]) return;
    const cap = String(x.caption || '').split('\n').map(s => s.trim()).filter(s => s && !/^[#⠀]/.test(s))[0] || '';
    const tg = tagCode_(String(x.caption || ''), '인스타그램', '릴스');
    rows.push([x.shortCode, home, x.ownerUsername || '', x.timestamp ? Utilities.formatDate(new Date(x.timestamp), TZ, 'yyyy-MM-dd') : '', x.url || '',
      x.videoPlayCount == null ? '' : x.videoPlayCount, x.likesCount == null || x.likesCount < 0 ? '' : x.likesCount, x.commentsCount == null ? '' : x.commentsCount,
      x.videoDuration == null ? '' : Math.round(x.videoDuration), ytbTxt_(cut_(cap, 80)), now, tg.ec || '', tg.tc || '']);
  });
  const res = igxUpsert_(ss, HREEL_SHEET, HREEL_HEAD, [0, 1, 2, 3], rows);
  PropertiesService.getScriptProperties().setProperty('HREEL_AT', today);
  CacheService.getScriptCache().removeAll(['part:hreel:meta']);
  logs.push([new Date(), HREEL_SHEET, rows.length, '정상 · 새 ' + res.added + '개 · 갱신 ' + res.updated + '개']);
}
// 보드 ?part=hreel: { acc: [[계정, 이름, 우리 여부]], v: [[코드, 학교 계정, 올린 날, 재생, 좋아요(빈칸=숨김), 댓글, 길이, 첫 문장, 주제 코드, 유형 코드]], E: {코드: [주제, 큰 분류]}, T: {코드: [유형, 큰 유형]}, at }
function partHreel_(ss) {
  const sh = ss.getSheetByName(HREEL_SHEET), nc = sh ? Math.min(sh.getLastColumn(), HREEL_HEAD.length) : 11;
  const v = partRows_(ss, HREEL_SHEET, nc).map(r => [String(r[0]).trim(), String(r[1]).trim(), partD_(r[3]), partN_(r[5]), partN_(r[6]), partN_(r[7]), partN_(r[8]), String(r[9] || ''), String(r[11] || ''), String(r[12] || '')])
    .filter(r => r[0] && r[1] && r[3] != null);
  const E = {}, T = {}; // 쓰인 코드의 이름만: E 코드 → [주제, 큰 분류], T 코드 → [유형, 큰 유형]
  v.forEach(r => { if (r[8] && CODE_TABLE[r[8]]) E[r[8]] = CODE_TABLE[r[8]]; if (r[9] && TYPE_TABLE[r[9]]) T[r[9]] = TYPE_TABLE[r[9]]; });
  return { acc: HREEL.map(a => [a.u, a.n, a.own ? 1 : 0]), v: v, E: E, T: T, at: PropertiesService.getScriptProperties().getProperty('HREEL_AT') || '', ts: Date.now() };
}

// ───────── API만으로 만든 게시물 목록 ↔ 지금 기록 비교 (2026-11-01 「Supermetrics는 더는 갱신 안 함」) ─────────
// 전환 전 1~2주, 하루 한 번(14시 트리거 shadowCompare): Supermetrics 원본 없이 API만으로 게시물·계정 지표를 만들어 오늘 스냅샷(원본 + API 덮어쓰기)과 비교만 한다.
//  · 스냅샷·계정 지표는 바꾸지 않음. 결과는 「API 단독 비교」 탭 [기록일, 채널, 항목, 지금 기록, API만, 비고] + 실행 로그 한 줄
//  · 「API 키 대응」 탭 [채널, API ID, 콘텐츠키, 기록일]: 지금 기록의 콘텐츠키와 API 게시물 ID 연결 — 전환 뒤에도 같은 키로 이어 쓰려고 지금부터 쌓음
//  · 유튜브 조회는 공개 수치(전체 기간) 하나로 볼 계획이라, 2024년 전 영상(지금 기록은 2024-01-01부터 기간 값)은 따로 셈
const SHADOW_SHEET = 'API 단독 비교', KEYMAP_SHEET = 'API 키 대응';
const SHADOW_HEAD = ['기록일', '채널', '항목', '지금 기록', 'API만', '비고'];
// Supermetrics 전환 점검용 읽기 전용 응답(?part=sm, 2026-11-07): 비교 탭 최근 기록 + 실행 로그의 비교 줄 + 원본·쿼리 탭 상태. 시트에 쓰지 않고 캐시도 안 함. 전환이 끝나면 비교 코드와 함께 지움
function partSm_(ss) {
  const out = { ts: Date.now(), shadow: [], log: [], sources: [], acct: [] };
  const sh = ss.getSheetByName(SHADOW_SHEET);
  if (sh && sh.getLastRow() > 1) {
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, SHADOW_HEAD.length).getDisplayValues();
    const days = Array.from(new Set(rows.map(r => r[0]))).sort().slice(-14);
    out.shadow = rows.filter(r => days.indexOf(r[0]) >= 0);
  }
  const log = ss.getSheetByName(LOG);
  if (log && log.getLastRow() > 1) {
    const n = Math.min(5000, log.getLastRow() - 1);
    out.log = log.getRange(log.getLastRow() - n + 1, 1, n, 4).getDisplayValues().filter(r => r[1] === SHADOW_SHEET).slice(-20);
  }
  SOURCES.forEach(src => {
    try { out.sources.push({ channel: src.channel, updated: Utilities.formatDate(DriveApp.getFileById(src.id).getLastUpdated(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm') }); }
    catch (err) { out.sources.push({ channel: src.channel, error: String(err && err.message || err).slice(0, 120) }); }
  });
  ACCOUNT_SOURCES.forEach(a => {
    const t = ss.getSheetByName(a.tab);
    out.acct.push(t ? { tab: a.tab, rows: t.getLastRow(), a1: String(t.getRange(1, 1).getDisplayValue()).slice(0, 80) } : { tab: a.tab, missing: 1 });
  });
  return out;
}
function shadowCompare() {
  return withLock_('API 단독 비교', () => {
    const ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(SS_ID);
    const logs = [];
    try { shadowCompare_(ss, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), logs); }
    catch (e) { logs.push([new Date(), 'API 단독 비교', 0, '오류: ' + String(e.message).slice(0, 200)]); }
    logRows_(ss, logs);
    try { logMirror_(true); } catch (e) {}
  });
}
function shadowCompare_(ss, today, logs) {
  const snap = ss.getSheetByName(SNAP), last = snap.getLastRow();
  const col = last >= 2 ? snap.getRange(2, 1, last - 1, 1).getDisplayValues().map(r => r[0]) : [];
  const t = scanTail_(col, today);
  if (t.todayFrom >= col.length) { logs.push([new Date(), 'API 단독 비교', 0, '건너뜀: 오늘 스냅샷 기록이 아직 없음']); return; }
  const cur = {};
  snap.getRange(t.todayFrom + 2, 1, col.length - t.todayFrom, SNAP_HEADER.length).getValues().forEach(r => {
    const ch = String(r[1]), k = String(r[2]);
    if (!ch || !k) return;
    (cur[ch] = cur[ch] || {})[k] = { date: fmtDate_(r[C.date]), title: String(r[C.title]), full: String(r[C.title]), views: r[C.views], likes: r[C.likes], comments: r[C.comments],
      shares: r[C.shares], saves: r[C.saves], reach: r[C.reach], engaged: r[C.engaged], avgSec: r[C.avgSec], lengthSec: r[C.lengthSec], type: String(r[C.type] || '') };
  });
  const map = {}, km = ss.getSheetByName(KEYMAP_SHEET);
  if (km && km.getLastRow() > 1) km.getRange(2, 1, km.getLastRow() - 1, 3).getValues().forEach(r => { (map[String(r[0])] = map[String(r[0])] || {})[String(r[1])] = String(r[2]); });
  const newMap = [], rows = [], sum = [];
  const numv = v => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);
  const differs = (a, b) => { a = numv(a); b = numv(b); return a != null && b != null && Math.abs(a - b) > Math.max(2, Math.abs(a) * 0.02); };
  const span = ks => { const d = ks.map(k => k.d).filter(Boolean).sort(); return d.length ? d[0] + '~' + d[d.length - 1] : ''; };
  const NM = { views: '조회', likes: '좋아요', comments: '댓글' };
  // media: [{id, date, caption, views, likes, comments}] → 지금 기록 키와 연결해 비교 줄을 씀
  const compare = (ch, label, media, metrics, linkFn) => {
    const c = cur[ch] || {};
    const got = linkFn(c, media);
    const usedK = {};
    Object.keys(got).forEach(id => { usedK[got[id]] = 1; if (ch !== '유튜브' && (map[ch] || {})[id] !== got[id]) newMap.push([ch, id, got[id], today]); });
    const onlyCur = Object.keys(c).filter(k => !usedK[k]).map(k => ({ k: k, d: c[k].date }));
    const onlyApi = media.filter(a => !got[a.id]);
    rows.push([today, label, '게시물 수', Object.keys(c).length, media.length, '']);
    rows.push([today, label, '연결됨', Object.keys(got).length, Object.keys(got).length, '']);
    rows.push([today, label, '지금 기록에만 있음', onlyCur.length, '', span(onlyCur) + (onlyCur.length ? ' · 예: ' + onlyCur.slice(0, 2).map(x => x.k.slice(0, 40)).join(' / ') : '')]);
    rows.push([today, label, 'API에만 있음', '', onlyApi.length, span(onlyApi.map(a => ({ d: a.date }))) + (onlyApi.length ? ' · 예: ' + onlyApi.slice(0, 2).map(a => a.date + ' ' + String(a.caption).replace(/\s+/g, ' ').slice(0, 30)).join(' / ') : '')]);
    const dif = {};
    metrics.forEach(m => { dif[m] = { n: 0, ex: [] }; });
    media.forEach(a => {
      const it = got[a.id] ? c[got[a.id]] : null;
      if (!it) return;
      metrics.forEach(m => { if (differs(it[m], a[m])) { dif[m].n++; if (dif[m].ex.length < 2) dif[m].ex.push(a.date + ' ' + it[m] + '→' + a[m]); } });
    });
    metrics.forEach(m => rows.push([today, label, NM[m] + ' 다름(2% 넘게)', dif[m].n, '', dif[m].ex.join(' / ')]));
    sum.push(label + ' 연결 ' + Object.keys(got).length + '/' + Object.keys(c).length + '·지금에만 ' + onlyCur.length + '·API에만 ' + onlyApi.length +
      metrics.map(m => '·' + NM[m] + ' 다름 ' + dif[m].n).join(''));
    return { c: c, got: got };
  };
  // 인스타·hong·타 대학: 저장된 연결 → 캡션·날짜(igMatch_) → 같은 캡션 키
  const igLink = ch => (c, media) => {
    const m = map[ch] || {}, got = {}, used = {};
    media.forEach(a => { const k = m[a.id]; if (k && c[k] && !used[k]) { got[a.id] = k; used[k] = 1; } });
    const rest = {};
    Object.keys(c).forEach(k => { if (!used[k]) rest[k] = c[k]; });
    const mt = igMatch_(rest, media.filter(a => !got[a.id]));
    Object.keys(mt.byId).forEach(id => { got[id] = mt.byId[id]; used[mt.byId[id]] = 1; });
    media.forEach(a => { if (got[a.id]) return; const k = capKey_(a.date, a.caption); if (c[k] && !used[k]) { got[a.id] = k; used[k] = 1; } });
    return got;
  };
  const p = PropertiesService.getScriptProperties();
  Object.keys(IG_CH).forEach(ch => {
    if (p.getProperty(IG_CH[ch].on) !== 'on') return;
    try {
      const api = IG_API_[ch] || (IG_API_[ch] = fetchInstagram_(ch));
      const media = api.media.filter(x => x.product !== 'STORY').map(x => ({ id: x.id, date: x.date, caption: x.caption, product: x.product, views: x.views, likes: x.likes, comments: x.comments }));
      compare(ch, ch, media, ['views', 'likes', 'comments'], igLink(ch));
    } catch (e) { sum.push(ch + ' 오류: ' + String(e.message).slice(0, 80)); }
  });
  try {
    const all = cur['유튜브'] || {};
    const ids = Object.keys(all).filter(k => k.indexOf('yt:') === 0).map(k => k.slice(3));
    const api = YT_API_ || (YT_API_ = fetchYouTube_(ids, today));
    const ytLink = (c, media) => { const got = {}; media.forEach(a => { if (c['yt:' + a.id]) got[a.id] = 'yt:' + a.id; }); return got; };
    // 지금 기록도 같은 기간으로 나눠 비교(2024년 전 영상은 지금 기록이 기간 값이라 다를 수밖에 없음)
    [false, true].forEach(old => {
      const part = {};
      Object.keys(all).forEach(k => { if ((all[k].date < YT_PERIOD_START) === old) part[k] = all[k]; });
      cur['유튜브'] = part;
      const media = Object.keys(api.videos).filter(id => (api.videos[id].date < YT_PERIOD_START) === old)
        .map(id => ({ id: id, date: api.videos[id].date, caption: api.videos[id].title, views: api.videos[id].views, likes: api.videos[id].likes, comments: api.videos[id].comments }));
      compare('유튜브', old ? '유튜브(2024년 전 영상)' : '유튜브', media, ['views', 'likes', 'comments'], ytLink);
    });
    cur['유튜브'] = all;
    // 「지금 기록에만」 영상의 공개 상태: 공개 업로드 목록에 안 나오는 일부 공개·비공개인지 확인
    const priv = ytPrivMap_(), st = { public: 0, unlisted: 0, private: 0, '모름': 0 };
    const only = Object.keys(all).filter(k => k.indexOf('yt:') === 0 && !api.videos[k.slice(3)]);
    only.forEach(k => { const s = priv[k.slice(3)] || '모름'; st[s] = (st[s] || 0) + 1; });
    rows.push([today, '유튜브', '지금 기록에만 · 공개 상태', only.length, '', '공개 ' + st.public + ' · 일부 공개 ' + st.unlisted + ' · 비공개 ' + st.private + ' · 모름 ' + st['모름']]);
  } catch (e) { sum.push('유튜브 오류: ' + String(e.message).slice(0, 80)); }
  // 타 대학: API는 릴스 재생 수를 주지 않음 → 지금 기록에 조회가 있는 게시물 수를 따로 셈(전환하면 잃는 값)
  IGM_BENCH.forEach(u => {
    const ch = BENCH_PREFIX + u;
    try {
      const api = benchFetch_(u, shiftDate_(today, -BENCH_DAYS), 6);
      const media = api.media.map(x => ({ id: String(x.m.id), date: x.date, caption: String(x.m.caption || ''), product: String(x.m.media_product_type || ''), likes: Number(x.m.like_count) || 0, comments: Number(x.m.comments_count) || 0 }));
      const r = compare(ch, ch, media, ['likes', 'comments'], igLink(ch));
      const withViews = Object.keys(r.c).filter(k => (numv(r.c[k].views) || 0) > 0).length;
      rows.push([today, ch, '조회가 있는 게시물(API로는 못 받음)', withViews, 0, '']);
    } catch (e) { sum.push(u + ' 오류: ' + String(e.message).slice(0, 80)); }
  });
  try { shadowAcct_(ss, today, rows); } catch (e) { sum.push('계정 지표 오류: ' + String(e.message).slice(0, 80)); }
  try { shadowBase_(today, cur, rows, sum); } catch (e) { SM_FORCE_ = null; sum.push('전환 시험 오류: ' + String(e.message).slice(0, 120)); }
  try { shadowLife_(ss, today, rows); } catch (e) { sum.push('전체 기간 비교 오류: ' + String(e.message).slice(0, 80)); }
  if (newMap.length) igxUpsert_(ss, KEYMAP_SHEET, ['채널', 'API ID', '콘텐츠키', '기록일'], [0, 1], newMap);
  igxUpsert_(ss, SHADOW_SHEET, SHADOW_HEAD, [0, 1, 2], rows); // 같은 날 다시 돌리면 그날 줄을 바꿈
  logs.push([new Date(), 'API 단독 비교', rows.length, sum.join(' / ') + (newMap.length ? ' · 키 연결 ' + newMap.length + '개 저장' : '')]);
}
// SM_OFF 경로 시험: 어제까지의 기록 + API로 오늘 값을 만들어 실제 오늘 기록과 모든 지표를 비교(시트의 기록은 바꾸지 않음)
function shadowBase_(today, cur, rows, sum) {
  const numv = v => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);
  const F = ['views', 'likes', 'comments', 'shares', 'saves', 'reach', 'engaged', 'avgSec', 'lengthSec', 'type', 'date'];
  const NM = { views: '조회', likes: '좋아요', comments: '댓글', shares: '공유', saves: '저장', reach: '도달', engaged: '참여 조회', avgSec: '평균 시청', lengthSec: '길이', type: '유형', date: '게시일' };
  SM_FORCE_ = true;
  try {
    SOURCES.forEach(src => {
      const byCh = readSource_(src, today);
      Object.keys(byCh).forEach(ch => {
        const sim = byCh[ch], c = cur[ch] || {}, label = '전환 시험·' + ch;
        const onlyC = Object.keys(c).filter(k => !sim[k]), onlyS = Object.keys(sim).filter(k => !c[k]);
        rows.push([today, label, '게시물 수', Object.keys(c).length, Object.keys(sim).length, '']);
        rows.push([today, label, '기록에만', onlyC.length, '', onlyC.slice(0, 3).map(k => k.slice(0, 40)).join(' / ')]);
        rows.push([today, label, '시험에만', '', onlyS.length, onlyS.slice(0, 3).map(k => k.slice(0, 40)).join(' / ')]);
        const dif = [];
        F.forEach(f => {
          let n = 0, ex = [];
          Object.keys(c).forEach(k => {
            if (!sim[k]) return;
            const a = c[k][f], b = sim[k][f], x = numv(a), y = numv(b);
            const d = (f === 'type' || f === 'date') ? String(a) !== String(b) : (x != null && y != null ? Math.abs(x - y) > Math.max(2, Math.abs(x) * 0.02) : (x == null) !== (y == null));
            if (d) { n++; if (ex.length < 2) ex.push(c[k].date + ' ' + a + '→' + b); }
          });
          if (n) { rows.push([today, label, NM[f] + ' 다름', n, '', ex.join(' / ')]); dif.push(NM[f] + ' ' + n); }
        });
        sum.push(label + ' 기록에만 ' + onlyC.length + '·시험에만 ' + onlyS.length + (dif.length ? '·다름 ' + dif.join(',') : '·다름 0'));
      });
    });
  } finally { SM_FORCE_ = null; }
}
// 전체 기간 값: 「유튜브_전체기간」(Supermetrics) ↔ 「유튜브_전체기간(API)」
function shadowLife_(ss, today, rows) {
  const load = name => {
    const sh = ss.getSheetByName(name), o = {};
    if (!sh || sh.getLastRow() < 2) return o;
    const v = sh.getDataRange().getValues(), h = v[0].map(x => String(x).trim()), iu = h.indexOf('Video URL');
    const col = ['Video views', 'Likes', 'Comments', 'Shares'].map(n => h.indexOf(n));
    v.slice(1).forEach(r => { const m = /(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/.exec(String(r[iu])); if (m) o[m[1]] = col.map(i => i >= 0 ? Number(r[i]) || 0 : null); });
    return o;
  };
  const a = load('유튜브_전체기간'), b = load(YT_LIFE_API), label = '전환 시험·전체 기간';
  if (!Object.keys(b).length) { rows.push([today, label, 'API 탭 아직 없음', '', '', '다음 기록의 yta 단계에서 채움']); return; }
  const both = Object.keys(a).filter(id => b[id]);
  rows.push([today, label, '영상 수', Object.keys(a).length, Object.keys(b).length, '둘 다 ' + both.length]);
  ['조회', '좋아요', '댓글', '공유'].forEach((n, i) => {
    let c = 0, ex = [];
    both.forEach(id => { const x = a[id][i], y = b[id][i]; if (x != null && y != null && Math.abs(x - y) > Math.max(2, x * 0.02)) { c++; if (ex.length < 2) ex.push(x + '→' + y); } });
    rows.push([today, label, n + ' 다름(2% 넘게)', c, '', ex.join(' / ')]);
  });
}
// 계정 지표: 오늘 「계정 지표」 줄(Supermetrics 탭) ↔ API 일별 탭 합(최근 7일·지난주 월~일). Supermetrics 쿼리 기간을 몰라 두 기간을 같이 적음
function shadowAcct_(ss, today, rows) {
  const acc = ss.getSheetByName(ACCOUNT);
  if (!acc || acc.getLastRow() < 2) return;
  const a = acc.getDataRange().getValues(), head = a[0].map(String);
  const latest = ch => a.slice(1).filter(r => String(r[1]) === ch).sort((x, y) => fmtDate_(x[0]) < fmtDate_(y[0]) ? -1 : 1).pop();
  const wd = weekday_(today), lastMon = shiftDate_(today, -(wd - 1) - 7), lastSun = shiftDate_(lastMon, 6);
  const W = [['최근 7일', shiftDate_(today, -7), shiftDate_(today, -1)], ['지난주 월~일', lastMon, lastSun]];
  const read = (name, dateCol) => { const sh = ss.getSheetByName(name); return sh && sh.getLastRow() > 1 ? sh.getDataRange().getValues().slice(1).map(r => { r[dateCol] = fmtDate_(r[dateCol]); return r; }) : []; };
  const sumOf = (R, dateCol, vCol, from, to) => { let s = 0, n = 0; R.forEach(r => { if (r[dateCol] >= from && r[dateCol] <= to && r[vCol] !== '' && !isNaN(Number(r[vCol]))) { s += Number(r[vCol]); n++; } }); return n ? s : ''; };
  const put = (ch, row, metric, calc, note) => {
    const j = head.indexOf(metric), mine = row && j >= 0 ? row[j] : '';
    W.forEach(w => rows.push([today, '계정·' + ch, metric + ' · ' + w[0], mine, calc(w[1], w[2]), (row ? '지금 기록 ' + fmtDate_(row[0]) + ' · ' : '') + w[1] + '~' + w[2] + (note ? ' · ' + note : '')]));
  };
  // 인스타: 「인스타 계정 일별」 [채널, 날짜, 팔로워, 팔로잉, 게시물 수, 새 팔로워, 도달, 조회, 프로필 방문, 링크 클릭, 참여 계정, 기록 시각]
  const IG = read(IGX_DAY_SHEET, 1).filter(r => String(r[0]) === '인스타그램'), ir = latest('인스타그램');
  const folAt = to => { const x = IG.filter(r => r[1] <= shiftDate_(to, 1) && r[2] !== '' && !isNaN(Number(r[2]))).sort((p, q) => p[1] < q[1] ? -1 : 1).pop(); return x ? Number(x[2]) : ''; };
  put('인스타그램', ir, 'Profile followers', (f, to) => folAt(to), '기간 끝 무렵 팔로워');
  put('인스타그램', ir, 'New followers', (f, to) => sumOf(IG, 1, 5, f, to));
  put('인스타그램', ir, 'Profile views', (f, to) => sumOf(IG, 1, 8, f, to));
  put('인스타그램', ir, 'Profile reach', (f, to) => sumOf(IG, 1, 6, f, to), 'API는 하루 도달의 합이라 겹친 사람을 여러 번 셈');
  // 「Profile views」가 프로필 방문이 아니라 계정 전체 조회인지 확인(91,646 vs 프로필 방문 2,989)
  rows.push([today, '계정·인스타그램', 'Profile views ↔ API 조회 합 · 지난주 월~일', ir ? ir[head.indexOf('Profile views')] : '', sumOf(IG, 1, 7, W[1][1], W[1][2]), W[1][1] + '~' + W[1][2]]);
  // 유튜브: 「유튜브 채널 일별」 [날짜, 조회, 시청 시간(분), 평균 시청(초), 구독 증가, 구독 감소, …]
  const YT = read('유튜브 채널 일별', 0), yr = latest('유튜브');
  put('유튜브', yr, 'Gained subscribers', (f, to) => sumOf(YT, 0, 4, f, to));
  put('유튜브', yr, 'Lost subscribers', (f, to) => sumOf(YT, 0, 5, f, to));
  put('유튜브', yr, 'Video views', (f, to) => sumOf(YT, 0, 1, f, to));
  put('유튜브', yr, 'Estimated minutes watched', (f, to) => sumOf(YT, 0, 2, f, to));
  let subs = '';
  try { subs = Number(ytaGet_('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true').items[0].statistics.subscriberCount); } catch (e) {}
  put('유튜브', yr, 'Channel total subscribers', () => subs, 'API는 지금 값');
}

// ───────── 릴스·쇼츠 짝(2026-11-07, 담당자 「응 넘겨」) ─────────
// 같은 콘텐츠의 인스타 릴스와 유튜브 쇼츠를 「릴스·쇼츠 짝」 탭에 고정한다. 탭이 원본이고 보드는 탭만 읽는다(part=pair).
// 자동 판정은 기록 cache 단계(pairSync_)가 아직 짝이 없는 게시물만 보고 탭 맨 아래에 붙인다. 이미 있는 줄은 고치지 않는다.
// 사람이 고치는 법: 주소를 바꾸거나, 새 줄을 더하거나(같은 게시물이 두 줄이면 아래 줄이 이김), C열에 「뺌」(두 주소 = 그 짝만 금지, 주소 하나 = 그 게시물은 자동으로 안 묶음).
const PAIR_SHEET = '릴스·쇼츠 짝';
const PAIR_HEAD = ['릴스 주소', '쇼츠 주소', '처리', '메모', '출처', '넣은 날'];
const PAIR_FROM = '2025-04-01'; // 인스타·쇼츠 조회 집계 기준이 바뀐 뒤
const PAIR_DAYS = 21, PAIR_SIM = 0.55;
const pairIg_ = u => igShort_(u);
const pairYt_ = u => (String(u || '').match(/(?:[?&]v=|shorts\/|youtu\.be\/)([\w-]{11})/) || [])[1] || '';
// 제목 정리: 인스타 캡션 첫 ⠀ 앞까지, 해시태그·「전주대(학교)」·기호·공백 제거, 소문자
function pairTitle_(s) {
  return String(s || '').split('⠀')[0].replace(/#\S+/g, ' ').replace(/전주대학교|전주대/g, ' ').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 80);
}
// 글자 유사도(겹치는 덩어리 글자 수 × 2 ÷ 두 길이 합, 분석 때 쓴 파이썬 difflib ratio와 같은 계산)
function pairSim_(a, b) {
  const hit = (a1, a2, b1, b2) => {
    let best = 0, bi = 0, bj = 0, row = {};
    for (let i = a1; i < a2; i++) {
      const nx = {};
      for (let j = b1; j < b2; j++) if (a[i] === b[j]) { const k = (row[j - 1] || 0) + 1; nx[j] = k; if (k > best) { best = k; bi = i - k + 1; bj = j - k + 1; } }
      row = nx;
    }
    return best ? best + hit(a1, bi, b1, bj) + hit(bi + best, a2, bj + best, b2) : 0;
  };
  return a.length + b.length ? 2 * hit(0, a.length, 0, b.length) / (a.length + b.length) : 0;
}
// 자동 후보: 날짜 차이 21일 이내 + (제목이 같음 | 4자 이상이고 한쪽이 다른 쪽에 포함 | 4자 이상이고 유사도 0.55 이상 | 짧은 제목이 맨 앞에 오고 7일 이내). 점수 높은 순으로 하나씩만 연결
// taken = 이미 짝이 있거나 빼 둔 게시물(코드 → 1), banned = 금지한 짝(릴스 코드|쇼츠 ID → 1)
function pairFind_(items, taken, banned) {
  const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
  const R = items.filter(x => x.c === '인스타그램' && x.t === '릴스' && x.d >= PAIR_FROM && pairIg_(x.u) && !taken[pairIg_(x.u)]).map(x => ({ x, k: pairIg_(x.u), t: pairTitle_(x.n) })).filter(o => o.t);
  const Y = items.filter(x => x.c === '유튜브' && x.t === '1분 이하' && x.d >= PAIR_FROM && pairYt_(x.u) && !taken[pairYt_(x.u)]).map(x => ({ x, k: pairYt_(x.u), t: pairTitle_(x.n) })).filter(o => o.t);
  const C = [];
  R.forEach(r => Y.forEach(y => {
    const gap = days(r.x.d, y.x.d);
    if (gap > PAIR_DAYS || banned[r.k + '|' + y.k]) return;
    const short = Math.min(r.t.length, y.t.length) < 4;
    // 짧은 제목은 같거나, 긴 제목의 맨 앞에 오고 7일 이내일 때만(「네이놈」 ↔ 「네이놈 2026 천원의 아침밥 안내」)
    const pre = r.t.indexOf(y.t) === 0 || y.t.indexOf(r.t) === 0;
    let s = r.t === y.t ? 3 : short ? (pre && gap <= 7 && Math.min(r.t.length, y.t.length) >= 2 ? 1.5 : 0) : r.t.indexOf(y.t) >= 0 || y.t.indexOf(r.t) >= 0 ? 2 : 0;
    if (!s && !short) { const q = pairSim_(r.t, y.t); if (q >= PAIR_SIM) s = q; }
    if (s) C.push({ r, y, s, gap });
  }));
  C.sort((a, b) => b.s - a.s || a.gap - b.gap);
  const out = [], ur = {}, uy = {};
  C.forEach(c => { if (ur[c.r.k] || uy[c.y.k]) return; ur[c.r.k] = uy[c.y.k] = 1; out.push([c.r.x.u, c.y.x.u]); });
  return out.sort((a, b) => a[0] < b[0] ? -1 : 1);
}
// 탭 줄 → 지금 쓰는 짝. 같은 게시물이 두 줄이면 아래 줄이 이김
function pairRead_(rows) {
  const use = [], taken = {}, banned = {};
  for (let i = rows.length - 1; i >= 0; i--) {
    const a = String(rows[i][0] || '').trim(), b = String(rows[i][1] || '').trim(), ka = pairIg_(a), kb = pairYt_(b);
    if (String(rows[i][2] || '').trim() === '뺌') {
      if (ka && kb) banned[ka + '|' + kb] = 1; else if (ka) taken[ka] = 1; else if (kb) taken[kb] = 1;
      continue;
    }
    if (!ka || !kb || taken[ka] || taken[kb]) continue;
    taken[ka] = taken[kb] = 1;
    use.unshift([a, b, String(rows[i][4] || '').trim()]);
  }
  return { use, taken, banned };
}
// 처음 값: 2026-11-07 분석의 38쌍 + 잘못 묶인다고 확인된 짝(뺌)
const PAIR_SEED = [
  ['https://www.instagram.com/reel/Dev0naNqZxf/', 'https://www.youtube.com/watch?v=WPRmki4Ww_U', '', '', '자동'],
  ['https://www.instagram.com/reel/Ded_06iTVjV/', 'https://www.youtube.com/watch?v=IMLUSm0l-l8', '', '', '자동'],
  ['https://www.instagram.com/reel/Dc2_1-GKbIH/', 'https://www.youtube.com/watch?v=P8Aswq_pcWE', '', '', '자동'],
  ['https://www.instagram.com/reel/DZZiK3rTuCe/', 'https://www.youtube.com/watch?v=be4rWybT5HU', '', '', '손으로'],
  ['https://www.instagram.com/reel/DZUHFbAT3a_/', 'https://www.youtube.com/watch?v=l0g5lG_3kmo', '', '', '손으로'],
  ['https://www.instagram.com/reel/DY6jksNzfOh/', 'https://www.youtube.com/watch?v=CvqY5y9fjY0', '', '', '자동'],
  ['https://www.instagram.com/reel/DYEjJr7zAGz/', 'https://www.youtube.com/watch?v=DYPEwaabu6c', '', '', '자동'],
  ['https://www.instagram.com/reel/DXbQ-cFk8j4/', 'https://www.youtube.com/watch?v=gLB5T_Y23I0', '', '', '자동'],
  ['https://www.instagram.com/reel/DWqseA5k_Zn/', 'https://www.youtube.com/watch?v=LkrICYgvdyM', '', '', '자동'],
  ['https://www.instagram.com/reel/DWgK3bIkxG7/', 'https://www.youtube.com/watch?v=v7WT0rv1CZ0', '', '', '자동'],
  ['https://www.instagram.com/reel/DVx024sE0zW/', 'https://www.youtube.com/watch?v=LalWVaepGcM', '', '', '손으로'],
  ['https://www.instagram.com/reel/DTfEy9sE9DN/', 'https://www.youtube.com/watch?v=Bvln-mBNc8s', '', '', '손으로'],
  ['https://www.instagram.com/reel/DSuE8wCE7CE/', 'https://www.youtube.com/watch?v=BlWXgfGWl08', '', '', '자동'],
  ['https://www.instagram.com/reel/DSE5xHUkwBn/', 'https://www.youtube.com/watch?v=YeMU_q7-KMw', '', '', '자동'],
  ['https://www.instagram.com/reel/DRy7dk_k0dm/', 'https://www.youtube.com/watch?v=oPMFq0p8kDE', '', '', '자동'],
  ['https://www.instagram.com/reel/DRmBtbpk6rV/', 'https://www.youtube.com/watch?v=HstqZ3ltnMk', '', '', '자동'],
  ['https://www.instagram.com/reel/DRB9Uf_E1sp/', 'https://www.youtube.com/watch?v=aDflEMc9iZw', '', '', '손으로'],
  ['https://www.instagram.com/reel/DQlpcf5E7J3/', 'https://www.youtube.com/watch?v=tzg86wy_B0Y', '', '', '손으로'],
  ['https://www.instagram.com/reel/DP0t16zE5Vg/', 'https://www.youtube.com/watch?v=YxZoutYWhVE', '', '', '자동'],
  ['https://www.instagram.com/reel/DOvOijgE8XD/', 'https://www.youtube.com/watch?v=Za5ECGKWoXY', '', '', '손으로'],
  ['https://www.instagram.com/reel/DOnemknE00B/', 'https://www.youtube.com/watch?v=ZQ_-TwL0wHw', '', '', '손으로'],
  ['https://www.instagram.com/reel/DOaiic_E99W/', 'https://www.youtube.com/watch?v=J3KNEpkbX9k', '', '', '손으로'],
  ['https://www.instagram.com/reel/DOYCkd3k5dl/', 'https://www.youtube.com/watch?v=R0yQ-UYHxpk', '', '', '손으로'],
  ['https://www.instagram.com/reel/DOOIx10Ezi8/', 'https://www.youtube.com/watch?v=p7HAEpki2Hg', '', '', '자동'],
  ['https://www.instagram.com/reel/DN5Jbzjk80u/', 'https://www.youtube.com/watch?v=VIhVtlZ9ZLw', '', '', '손으로'],
  ['https://www.instagram.com/reel/DN2jcidZksE/', 'https://www.youtube.com/watch?v=199GpIfLcyQ', '', '', '손으로'],
  ['https://www.instagram.com/reel/DNVGEzTvslY/', 'https://www.youtube.com/watch?v=damhGYk8J64', '', '', '자동'],
  ['https://www.instagram.com/reel/DNSf_Stv1Hk/', 'https://www.youtube.com/watch?v=-CUOzYNnf6g', '', '', '자동'],
  ['https://www.instagram.com/reel/DNP8p7qvN8v/', 'https://www.youtube.com/watch?v=5iI0-KIbDQ0', '', '', '손으로'],
  ['https://www.instagram.com/reel/DNC4-uBPOtT/', 'https://www.youtube.com/watch?v=hu5qvp9gkLM', '', '', '손으로'],
  ['https://www.instagram.com/reel/DM7ILqBvWB8/', 'https://www.youtube.com/watch?v=Nv2UZ5vZabs', '', '', '손으로'],
  ['https://www.instagram.com/reel/DLHQtYlKqlz/', 'https://www.youtube.com/watch?v=cXDc6-I820o', '', '', '자동'],
  ['https://www.instagram.com/reel/DLCLzOsvZAQ/', 'https://www.youtube.com/watch?v=BkSpG1_-fHU', '', '', '손으로'],
  ['https://www.instagram.com/reel/DK_obPsvYsR/', 'https://www.youtube.com/watch?v=_SnT07WJ6pk', '', '', '자동'],
  ['https://www.instagram.com/reel/DJ3k9zCK14g/', 'https://www.youtube.com/watch?v=RDbdhmpreb8', '', '', '자동'],
  ['https://www.instagram.com/reel/DJYCSPjPNd5/', 'https://www.youtube.com/watch?v=LOMmSqDcXPw', '', '', '손으로'],
  ['https://www.instagram.com/reel/DITPNXBv5u9/', 'https://www.youtube.com/watch?v=Kfnzb5O1SZ4', '', '', '자동'],
  ['https://www.instagram.com/reel/DIOAi_PqKa-/', 'https://www.youtube.com/watch?v=b4QYLlv6O7E', '', '', '자동'],
  ['https://www.instagram.com/reel/DJ_W76AvUKk/', 'https://www.youtube.com/watch?v=LSlOWVgZdrY', '뺌', '제목 유사도만 높음, 다른 콘텐츠', '손으로'],
];
function pairTab_(ss) {
  let sh = ss.getSheetByName(PAIR_SHEET);
  if (sh && sh.getLastRow() >= 2) return sh;
  if (!sh) sh = ss.insertSheet(PAIR_SHEET); // 탭만 생기고 처음 값을 못 넣은 채 끊겼으면(시간 초과) 다시 채움
  sh.getRange(1, 1, 1, PAIR_HEAD.length).setValues([PAIR_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1);
  sh.getRange(1, 3).setNote('비움 = 짝. 「뺌」 = 두 주소가 다 있으면 그 짝만 금지, 주소가 하나면 그 게시물을 자동으로 안 묶음');
  sh.getRange(1, 5).setNote('비움 = 사람 · 자동 = 제목·날짜로 자동 판정 · 손으로 = 2026-11-07 분석 때 제목·날짜를 보고 묶음. 어느 쪽도 영상 파일로 대조하지는 않음');
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  sh.getRange(2, 1, PAIR_SEED.length, PAIR_HEAD.length).setValues(PAIR_SEED.map(r => [r[0], r[1], r[2] || '', r[3] || '', r[4] || '', today]));
  return sh;
}
// 탭을 (없으면 처음 값으로) 만들고, 아직 짝이 없는 게시물을 자동으로 찾아 맨 아래에 붙임. 지우거나 고치지 않음
function pairSync_(ss, items) {
  const sh = pairTab_(ss), n = sh.getLastRow() - 1;
  const R = pairRead_(n > 0 ? sh.getRange(2, 1, n, PAIR_HEAD.length).getValues() : []);
  const add = pairFind_(items, R.taken, R.banned);
  if (add.length) { const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); sh.getRange(n + 2, 1, add.length, PAIR_HEAD.length).setValues(add.map(p => [p[0], p[1], '', '', '자동', today])); }
  return add.length;
}
// 편집기에서 바로 돌릴 때
function pairNow() { Logger.log('새 짝 ' + pairSync_(SpreadsheetApp.openById(SS_ID), buildDashboardData_().items) + '개'); dropCache_(); }
// 보드 응답: 짝 + 짝에 든 게시물의 분석 값만
function partPair_(ss) {
  const s0 = ss.getSheetByName(PAIR_SHEET);
  if (!s0 || s0.getLastRow() < 2) { // 배포 뒤 첫 호출에서 한 번만. 전체를 다시 계산하면 웹앱이 시간 초과로 끊겨서 캐시된 게시물을 먼저 씀
    let cur = null; try { const j = cacheGet_(); if (j) cur = JSON.parse(j).items; } catch (e) {}
    pairSync_(ss, cur || buildDashboardData_().items);
  }
  const sh = ss.getSheetByName(PAIR_SHEET), n = sh.getLastRow() - 1, tab = n > 0 ? sh.getRange(2, 1, n, PAIR_HEAD.length).getValues() : [];
  const R = pairRead_(tab), yt = {}, ig = {};
  R.use.forEach(p => { yt[pairYt_(p[1])] = 1; ig[pairIg_(p[0])] = 1; });
  // 영상별 [구독 증가, 구독 감소, 공유, 평균 시청률(%), 시청 시간(분)] · 유입 경로 [경로 번호, 조회] · 릴스 평균 시청(초)
  const vid = {}, srcN = [], si = {}, src = {}, reel = {};
  partRows_(ss, '유튜브 영상 분석', 6).forEach(r => { const id = String(r[0]).trim(); if (yt[id]) vid[id] = r.slice(1, 6).map(partN_); });
  partRows_(ss, '유튜브 유입 경로', 6).forEach(r => {
    const id = String(r[0]).trim(), s = String(r[3]).trim(), v = partN_(r[4]);
    if (!yt[id] || !s || !v) return;
    if (!(s in si)) { si[s] = srcN.length; srcN.push(s); }
    (src[id] = src[id] || []).push([si[s], v]);
  });
  partRows_(ss, '인스타 게시물 추가', 10).forEach(r => { const k = pairIg_(r[4]); if (k && ig[k]) reel[k] = partN_(r[9]); });
  return { rows: R.use, ban: tab.filter(r => String(r[2] || '').trim() === '뺌').length, vid: vid, src: src, srcN: srcN, reel: reel };
}

// ───────── 시트 칸 정리(2026-11-16 담당자 「1~3번 바로 진행」) ─────────
// 스냅샷 시트가 한도 1,000만 칸을 넘음(11-09 밤 메일 1,101.4만). 한도는 빈칸도 셈 — putRows_는 남는 줄을 비우기만 하고, 새 탭은 기본 26열이라
// 6~13열 탭도 빈 열이 줄마다 붙음. 값이 있는 칸은 지우지 않는다.
//  · 백업: 드라이브 사본 TIDY_BACKUP_ID(11-16 08:55) + D 드라이브 CSV(doGet ?dump=<탭>, 「분석 스크립트」 키에만, 「보드 접근」 탭은 안 줌)
//  · 1단계(todayWarm에서 한 번): 사본 대조 + 탭마다 칸·값 있는 범위 측정 + 줄·열 자동 확장 시험 → 새 파일 「보드 시트 정리 보고 2026-11-16」, 실행 로그 한 줄
//  · 2단계(TIDY_GO = true로 올린 뒤 한 번): 값이 있는 마지막 줄 뒤(빈 줄 1개 남김)·마지막 열 뒤의 빈 줄·빈 열만 지움
// ───────── 「게시 후 조회」 과거 채우기(2026-11-16 담당자 「진행해」) ─────────
// 스크립트 속성 AGE_FILL: '' → 「게시물 일별」(10-31~ 매일 값)로 빈 칸만 채움 → 'yt:N' 유튜브 영상을 N번째부터 분석 API 일별 조회로 → 'done'
//  · 유튜브: 영상마다 dimensions=day·filters=video==ID로 게시일~20일 뒤 일별 조회를 받아 누적. 분석 API 날짜는 태평양 시간(PT)이라
//    「그날 끝(PT 자정)까지 누적」의 경과 시간을 게시 시각에서 정확히 셈 → 1·3·7·14일에 가장 가까운 날 끝 값을 씀
//  · 이미 기록한 칸은 덮지 않음(fill). 채운 칸은 「출처」 열에 「분석 API 3·7·14일」처럼 남김(공개 조회수와 집계가 조금 다를 수 있어 구분)
//  · todayWarm(8~24시 10분마다)이 한 번에 AGEFILL_MS까지만. 실패하면 그 자리에서 멈추고 다음에 다시
const AGEFILL_MS = 180000, AGEFILL_BATCH = 20, AGEFILL_SRC = '분석 API', PT_TZ = 'America/Los_Angeles';
// 댓글 상한을 올린 뒤(2026-11-16) 예전에 500개에서 잘린 게시물만 한 번 다시 받음. 스크립트 속성 IGC_FULL: '' → 'i:N'(이어서) → 'done'
function igcFull_() {
  const p = PropertiesService.getScriptProperties(), st = p.getProperty('IGC_FULL') || '';
  if (st === 'done' || st === 'stop') return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  const ss = SpreadsheetApp.openById(SS_ID), today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  try {
    const r = igxComments_(ss, today, IG_ALL_FROM, Date.now() + 150 * 1000, Number(st.replace('i:', '') || 0), 450);
    if (r.perm) { p.setProperty('IGC_FULL', 'stop'); return; }
    p.setProperty('IGC_FULL', r.stopped ? 'i:' + r.next : 'done');
    logRows_(ss, [[new Date(), '인스타 댓글 다시 받기', r.n, '정상 — 댓글 450개 넘는 게시물 ' + r.next + '/' + r.total + '개 · 원댓글·답글 ' + r.n + '줄(상한 500 → 3,000)' + (r.stopped ? ' · 다음 실행에서 이어서' : ' · 끝')]]);
  } finally { lock.releaseLock(); }
}
function ageFill_() {
  const p = PropertiesService.getScriptProperties(), st = p.getProperty('AGE_FILL') || '';
  if (st === 'done' || st === 'stop') return;
  if (!p.getProperty('YT_REFRESH') && st.indexOf('yt:') === 0) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  const ss = SpreadsheetApp.openById(SS_ID), t0 = Date.now();
  try {
    if (!st) {
      const n = ageFillPday_(ss);
      p.setProperty('AGE_FILL', 'yt:0');
      logRows_(ss, [[new Date(), '게시 후 조회 과거 채우기', n, '정상 — 「게시물 일별」로 빈 칸 ' + n + '개 채움(기록한 칸은 그대로)']]);
      return;
    }
    const r = ageFillYt_(ss, Number(st.slice(3)) || 0, t0);
    p.setProperty('AGE_FILL', r.done ? 'done' : 'yt:' + r.next);
    logRows_(ss, [[new Date(), '게시 후 조회 과거 채우기', r.cells, (r.err ? '경고: ' + r.err + ' — 다음 실행에서 이어서 · ' : '정상 — ') +
      '유튜브 영상 ' + r.from + '~' + r.next + '/' + r.total + '번째 · 빈 칸 ' + r.cells + '개 채움' + (r.cmp ? ' · ' + r.cmp : '') + (r.done ? ' · 끝' : '')]]);
  } catch (e) { logRows_(ss, [[new Date(), '게시 후 조회 과거 채우기', 0, '오류: ' + String(e.message).slice(0, 150)]]); }
  finally { lock.releaseLock(); }
}
// 「게시물 일별」 [날짜, 채널, 게시물 키, 게시일, 조회 …] → 빈 칸만(주로 14일)
function ageFillPday_(ss) {
  const sh = ss.getSheetByName(PDAY_SHEET);
  if (!sh || sh.getLastRow() < 2) return 0;
  const ymd = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').slice(0, 10);
  const obs = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().filter(r => r[1] && r[2] && r[4] !== '')
    .map(r => [String(r[1]), String(r[2]), ymd(r[3]), r[4], ymd(r[0]), null]);
  return mergeAgeViews_(ss, obs, { fill: true });
}
function ptDay_(s, n) { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
// ───────── 유튜브 영상별 공유 앱(2026-11-16 담당자 「순서대로 진행」): 공유율을 카카오톡·링크 복사 등 어느 앱으로 퍼졌는지로 나눔 ─────────
// 「유튜브 공유 앱」 [영상 ID, 공유 앱(sharingService 코드), 공유, 기록일]. 게시일~어제 누적. 매주 최근 90일 영상, 과거는 shareFill_이 한 번
const YTS_SHEET = '유튜브 공유 앱', YTS_HEAD = ['영상 ID', '공유 앱', '공유', '기록일'];
function ytaShares_(ss, vids, t0, ms) {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), yday = shiftDate_(today, -1), tok = ytBrandToken_(), rows = [], ids = [];
  let i = 0, err = '', skip = 0;
  while (i < vids.length && Date.now() - t0 < ms) {
    const part = vids.slice(i, i + 20);
    const res = UrlFetchApp.fetchAll(part.map(v => {
      const q = { ids: 'channel==MINE', metrics: 'shares', dimensions: 'sharingService', filters: 'video==' + v.id, startDate: v.date < YTA_HIST_START ? YTA_HIST_START : v.date, endDate: yday, sort: '-shares', maxResults: 25 };
      return { url: 'https://youtubeanalytics.googleapis.com/v2/reports?' + Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&'), headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true };
    }));
    let bad = -1;
    res.forEach((x, j) => {
      if (bad >= 0) return;
      const code = x.getResponseCode();
      if (code === 400) { skip++; ids.push(part[j].id); return; }
      const js = JSON.parse(x.getContentText() || '{}');
      if (js.error || code !== 200) { bad = j; err = 'HTTP ' + code + ' ' + String((js.error && js.error.message) || '').slice(0, 80); return; }
      ids.push(part[j].id);
      (js.rows || []).forEach(r => { if (Number(r[1]) > 0) rows.push([part[j].id, String(r[0]), Number(r[1]), today]); });
    });
    if (bad >= 0) { i += bad; break; }
    i += part.length;
  }
  if (ids.length) ytaReplaceSome_(ss, YTS_SHEET, YTS_HEAD, ids, rows);
  return { next: i, total: vids.length, n: rows.length, err: err, skip: skip };
}
// 과거 영상 공유 앱 한 번(todayWarm에서). 스크립트 속성 SHARE_FILL: '' → 'i:N' → 'done'('stop'이면 안 함)
function shareFill_() {
  const p = PropertiesService.getScriptProperties(), st = p.getProperty('SHARE_FILL') || '';
  if (st === 'done' || st === 'stop' || !p.getProperty('YT_REFRESH')) return;
  if (!/^(done|stop)$/.test(p.getProperty('IGC_FULL') || '')) return; // 한 번의 todayWarm이 6분을 넘지 않게 댓글 다시 받기가 끝난 뒤에
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  const ss = SpreadsheetApp.openById(SS_ID), t0 = Date.now(), today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), from = Number(st.replace('i:', '') || 0);
  try {
    const vids = ytaRecent_(YTA_ALL_DAYS, today).filter(v => v.date < today).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1);
    const r = ytaShares_(ss, vids.slice(from), t0, 150 * 1000), at = from + r.next, done = !r.err && at >= vids.length;
    p.setProperty('SHARE_FILL', done ? 'done' : 'i:' + at);
    logRows_(ss, [[new Date(), '유튜브 공유 앱 과거 채우기', r.n, (r.err ? '오류 ' + r.err + ' — ' : '정상 — ') + '영상 ' + from + '~' + at + '/' + vids.length + '번째 · ' + r.n + '줄' + (r.skip ? ' · 분석 값 없는 영상 ' + r.skip + '개' : '') + (done ? ' · 끝' : ' · 다음 실행에서 이어서')]]);
  } finally { lock.releaseLock(); }
}
function ageFillYt_(ss, from, t0) {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), last = shiftDate_(today, -23); // 20일 + 분석 집계 지연 3일
  const vids = ytaRecent_(YTA_ALL_DAYS, today).filter(v => v.ts && v.date <= last)
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1);
  const tok = ytBrandToken_(), obs = [], had = loadAgeViews_(ss), cmp = [];
  let i = from, err = '', skip = 0;
  while (i < vids.length && Date.now() - t0 < AGEFILL_MS) {
    const part = vids.slice(i, i + AGEFILL_BATCH);
    const res = UrlFetchApp.fetchAll(part.map(v => {
      const s = Utilities.formatDate(new Date(v.ts), PT_TZ, 'yyyy-MM-dd');
      const q = { ids: 'channel==MINE', metrics: 'views', dimensions: 'day', filters: 'video==' + v.id, startDate: s, endDate: ptDay_(s, 20), sort: 'day' };
      return { url: 'https://youtubeanalytics.googleapis.com/v2/reports?' + Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&'),
        headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true };
    }));
    let bad = -1;
    res.forEach((x, j) => {
      if (bad >= 0) return;
      const js = JSON.parse(x.getContentText() || '{}');
      if (x.getResponseCode() === 400) { skip++; return; } // 이 영상만 분석 값을 못 받음(예: 분석 대상 아님) → 건너뛰고 다음 영상
      if (js.error || x.getResponseCode() !== 200) { bad = j; err = 'HTTP ' + x.getResponseCode() + ' ' + String((js.error && js.error.message) || '').slice(0, 80); return; }
      const v = part[j], P = new Date(v.ts).getTime(), s = Utilities.formatDate(new Date(v.ts), PT_TZ, 'yyyy-MM-dd'), day = {}, mine = [];
      (js.rows || []).forEach(r => { day[String(r[0])] = Number(r[1]) || 0; });
      let cum = 0;
      for (let k = 0; k <= 20; k++) {
        const d = ptDay_(s, k); cum += day[d] || 0;
        const end = Utilities.parseDate(ptDay_(s, k + 1), PT_TZ, 'yyyy-MM-dd').getTime(), hrs = (end - P) / 36e5;
        if (hrs < 24) continue;
        mine.push(['유튜브', 'yt:' + v.id, v.date, cum, Utilities.formatDate(new Date(end), TZ, 'yyyy-MM-dd'), hrs]);
      }
      Array.prototype.push.apply(obs, mine);
      // 이미 기록한 7일 값과 비교(같은 칸은 덮지 않으니 차이만 로그로): 분석 누적 ÷ 기록 값
      const g = had['유튜브§yt:' + v.id], rec = g && g[2];
      if (rec && rec[0] > 0 && mine.length) {
        const near = mine.slice().sort((a, b) => Math.abs(a[5] - rec[1] * 24) - Math.abs(b[5] - rec[1] * 24))[0];
        cmp.push(near[3] / rec[0]);
      }
    });
    if (bad >= 0) { i += bad; break; }
    i += part.length;
  }
  const cells = obs.length ? mergeAgeViews_(ss, obs, { fill: true, src: AGEFILL_SRC }) : 0;
  const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
  return { from: from, next: i, total: vids.length, done: !err && i >= vids.length, cells: cells, err: err,
    cmp: (skip ? '분석 값 없는 영상 ' + skip + '개 건너뜀 · ' : '') + (cmp.length ? '이미 기록한 7일 값과 비교(분석 ÷ 기록) 중앙값 ' + med(cmp).toFixed(2) + '배(' + cmp.length + '개)' : '') };
}

const TIDY_BACKUP_ID = '1mpk1SJrz-njLYMwhfFM0sAYyNJEIxPAANaBynkzShZQ';
const TIDY_GO = true; // 11-16 09:09 측정: 칸 11,638,392 · 값 범위 2,788,655 · 백업 대조 87개 같음 · 자동 확장 됨 → 담당자 승인 범위(빈 줄·열만)로 실행
// 건드리지 않는 탭: 사람이 직접 적는 탭(빈 입력 칸 유지) · Supermetrics가 쓰는 탭(애드온이 칸을 스스로 늘리는지 모름) — 합쳐도 약 40만 칸
const TIDY_SKIP = ['보드 접근', '광고 계획', '광고 매핑', '명단', '태그 수정', '전략 기록', '채널 목표', '릴스·쇼츠 짝', '공동작업(상대 게시)', '학과 계정', '광고 추가 입력', '아이디 매칭',
  'SupermetricsQueries', '계정_인스타원본', '계정_유튜브원본', '메타 광고', '메타 광고(광고별)'];
function cellTidy_() {
  const p = PropertiesService.getScriptProperties(), st = p.getProperty('CELL_TIDY') || '';
  if (st === 'done' || (st === 'measured' && !TIDY_GO)) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  const ss = SpreadsheetApp.openById(SS_ID);
  try {
    if (!st) { const t = tidyMeasure_(ss); p.setProperty('CELL_TIDY', 'measured'); logRows_(ss, [[new Date(), '시트 칸 정리', t.n, t.msg]]); }
    else if (st === 'measured' && TIDY_GO) { const t = tidyTrim_(ss); p.setProperty('CELL_TIDY', 'done'); logRows_(ss, [[new Date(), '시트 칸 정리', t.n, t.msg]]); }
  } catch (e) { p.setProperty('CELL_TIDY', st === 'measured' ? 'measured' : 'error'); logRows_(ss, [[new Date(), '시트 칸 정리', 0, '오류: ' + String(e.message).slice(0, 150)]]); }
  finally { lock.releaseLock(); }
}
function tidyMeasure_(ss) {
  const bk = {};
  SpreadsheetApp.openById(TIDY_BACKUP_ID).getSheets().forEach(s => { bk[s.getName()] = [s.getLastRow(), s.getLastColumn()]; });
  let tot = 0, real = 0, bad = 0;
  const rows = ss.getSheets().map(s => {
    const n = s.getName(), mr = s.getMaxRows(), mc = s.getMaxColumns(), lr = s.getLastRow(), lc = s.getLastColumn(), b = bk[n];
    const ok = b ? (b[1] === lc && b[0] <= lr && b[0] >= Math.floor(lr * 0.95)) : false;
    if (!ok && lr > 0) bad++;
    tot += mr * mc; real += lr * lc;
    return [n, mr, mc, mr * mc, lr, lc, lr * lc, mr * mc - (lr + 1) * Math.max(lc, 1), b ? b[0] : '', b ? b[1] : '', ok ? '같음' : (lr ? '다름' : '빈 탭'), s.getFrozenRows(), s.getFrozenColumns()];
  }).sort((a, b) => b[3] - a[3]);
  // 줄·열 자동 확장 시험: 2×2로 줄인 탭에 바깥 칸을 써 봄(지운 뒤 기록이 끊기지 않는지)
  const rep = SpreadsheetApp.create('보드 시트 정리 보고 2026-11-16'), t = rep.getSheets()[0];
  let expand = '';
  try { t.deleteRows(3, t.getMaxRows() - 2); t.deleteColumns(3, t.getMaxColumns() - 2); t.getRange(4, 4, 3, 3).setValues([[1, 2, 3], [4, 5, 6], [7, 8, 9]]); expand = '줄·열 자동 확장 됨(' + t.getMaxRows() + '×' + t.getMaxColumns() + ')'; }
  catch (e) { expand = '자동 확장 안 됨: ' + String(e.message).slice(0, 80); }
  try { t.appendRow([1, 2, 3, 4, 5, 6, 7, 8]); expand += ' · appendRow 됨'; } catch (e) { expand += ' · appendRow 안 됨'; }
  t.setName('확장 시험');
  const r = rep.insertSheet('탭별 칸');
  const head = ['탭', '최대 줄', '최대 열', '칸', '값 마지막 줄', '값 마지막 열', '값 범위 칸', '정리하면 줄어드는 칸', '백업 마지막 줄', '백업 마지막 열', '백업 대조', '고정 줄', '고정 열'];
  r.getRange(1, 1, 1, head.length).setValues([head]);
  r.getRange(2, 1, rows.length, head.length).setValues(rows);
  const saved = rows.reduce((a, x) => a + Math.max(0, x[7]), 0);
  const msg = '측정 — 탭 ' + rows.length + '개 · 칸 ' + tot + ' · 값 범위 ' + real + ' · 정리하면 약 ' + saved + '칸 줄어듦 · 백업 대조 다름 ' + bad + '개 · ' + expand + ' · 보고 파일 ' + rep.getId();
  return { n: rows.length, msg: msg };
}
function tidyTrim_(ss) {
  let before = 0, after = 0, n = 0;
  ss.getSheets().forEach(s => {
    const mr = s.getMaxRows(), mc = s.getMaxColumns(), lr = s.getLastRow(), lc = s.getLastColumn();
    before += mr * mc;
    if (TIDY_SKIP.indexOf(s.getName()) >= 0) { after += mr * mc; return; }
    const keepR = Math.max(lr, s.getFrozenRows()) + 1, keepC = Math.max(lc, s.getFrozenColumns() + 1, 1);
    let did = false;
    if (mr > keepR) { s.deleteRows(keepR + 1, mr - keepR); did = true; }
    if (mc > keepC) { s.deleteColumns(keepC + 1, mc - keepC); did = true; }
    if (did) n++;
    after += s.getMaxRows() * s.getMaxColumns();
  });
  return { n: n, msg: '정리 — 탭 ' + n + '개에서 빈 줄·열만 지움 · 칸 ' + before + ' → ' + after + '(한도의 ' + Math.round(after / CELL_LIMIT * 100) + '%)' };
}
// D 드라이브 백업용 CSV(읽기 전용, 「분석 스크립트」 키만)
function tidyDump_(name) {
  if (/보드 접근|키/.test(name)) return ContentService.createTextOutput('error: 이 탭은 받지 않아요');
  const s = SpreadsheetApp.openById(SS_ID).getSheetByName(name);
  if (!s) return ContentService.createTextOutput('error: 탭 없음');
  const lr = s.getLastRow(), lc = s.getLastColumn();
  if (!lr || !lc) return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.CSV);
  const q = v => { v = v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm:ss') : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const out = [];
  for (let i = 1; i <= lr; i += 20000) out.push(s.getRange(i, 1, Math.min(20000, lr - i + 1), lc).getValues().map(r => r.map(q).join(',')).join('\n'));
  return ContentService.createTextOutput(out.join('\n') + '\n').setMimeType(ContentService.MimeType.CSV);
}
