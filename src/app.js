(function () {
  // ───────── 기본값 ─────────
  const OWN = ['인스타그램', '유튜브', 'hong._.video'];
  const CH_VAR = { '인스타그램': '--ch-ig', '유튜브': '--ch-yt', 'hong._.video': '--ch-hong' };
  const CH_BADGE = { '인스타그램': '인스타', '유튜브': '유튜브', 'hong._.video': 'hong', 'jbnu1947': '전북대', 'wonkwang_univ': '원광대', 'woosukuni': '우석대' };
  const PROD_CLASS = { '홍보대사': 'p-amb', '광고': 'p-ad', '자체 제작': 'p-own', '학생 크리에이터': 'p-ugc', '학과·기관 협업': 'p-col', '근로장학생': 'p-ws' };
  const PRODS = ['자체 제작', '홍보대사', '근로장학생', '학생 크리에이터', '학과·기관 협업'];
  const RANGES = [['7', '1주'], ['30', '1달'], ['90', '3달'], ['365', '1년'], ['all', '전체']];
  const MN = ['조회', '좋아요', '댓글', '공유', '저장'];
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const KRW_PER_USD = 1400; // 메타 달러 집행분 환산 기본 환율 — 스크립트 속성 META_KRW_PER_USD가 있으면 그 값(D.ads.fx)
  const HIT = 1.5; // 히트 = 평소(같은 채널·같은 형식 최근 1년 중앙값, 형식 표본이 적으면 채널 중앙값)의 1.5배 이상
  const MIN_N = 5; // 표본 적음 기준 — 이보다 적은 그룹은 결론·순위에서 뺀다
  const VIEWS = [['brief', '홈'], ['strategy', '전략'], ['maker', '제작·사람'], ['season', '입시'], ['ads', '광고'], ['explore', '콘텐츠'], ['export', '추출']];
  const TABS = ['전체', '인스타그램', '유튜브', '블로그', 'hong._.video', '타 대학']; // 순서·「인스타」 표기 2026-12-03 담당자
  const ICONS = {
    brief: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
    strategy: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    maker: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.4.1 4 1.7 4.5 4.4"/>',
    season: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.5c1.5 1.6 3.4 2.5 5.5 2.5s4-.9 5.5-2.5V11"/><path d="M21.5 9v5"/>',
    ads: '<path d="M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1z"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5"/><path d="M18.5 7a7 7 0 0 1 0 10"/>',
    explore: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    hall: '<path d="M7.5 4.5h9v5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 6.5H5a2.5 2.5 0 0 0 2.6 3.4M16.5 6.5H19a2.5 2.5 0 0 1-2.6 3.4"/><path d="M12 14v3.5"/><path d="M8.5 20h7l-.8-2.5H9.3z"/>',
    export: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4.5 19.5h15"/>',
  };
  // 본문용 선 아이콘(아래 탭과 같은 굵기) — 이모지·기호 대신
  const svgI = p => '<svg class="lic" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const ICO = {
    check: svgI('<path d="M20 6 9 17l-5-5"/>'),
    spark: svgI('<path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"/>'),
    warn: svgI('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>'),
  };
  const STORE = 'jj-sns-board-v6';
  const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  const XLSX_SRI = 'sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw';
  let D = null, charts = {};
  // 보관 게시물 빼고 보기(2026-11-27 담당자 「평소에는 보관 처리된 콘텐츠는 빠진 데이터, 버튼을 누르면 실제 데이터」): 받은 원본(RAW)은 그대로 두고,
  // 평소엔 it.arc(서버 「보관 게시물」 탭에서 보관 중)인 게시물을 D.items에서 뺀 뒤 prep·계산. 「보관 포함」을 누르면 원본 전체로 다시 계산. 버튼 상태는 저장하지 않음(열 때마다 전체 화면 — 2026-11-27 같은 날 담당자 「버튼 남기고 기본은 포함」, 보관 뺀 값은 실장 공유용 요약 보드에서)
  let RAW = null;
  const arcCut = d => { d.arcN = (d.items || []).filter(it => it.arc).length; if (!S.arcAll) d.items = (d.items || []).filter(it => !it.arc); return d; };
  const S = { arcAll: true, ads: true, view: 'brief', ch: '전체', range: '365', trendCh: '인스타그램', g: null, rankBy: 'hot', sort: null, rankShown: 10, tblShown: 30, mx: null, person: null, roleF: '전체', season: null, psort: 'n' };

  const $ = id => document.getElementById(id);
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const fmt = n => (n == null || isNaN(n)) ? '–' : Math.round(n).toLocaleString('ko-KR');
  const fmtK = n => {
    if (n == null || isNaN(n)) return '–';
    const a = Math.abs(n);
    if (a >= 1e8) return (n / 1e8).toFixed(1).replace(/\.0$/, '') + '억';
    if (a >= 1e5) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만'; // 1,578만
    if (a >= 1e4) return (n / 1e4).toFixed(1).replace(/\.0$/, '') + '만';
    return Math.round(n).toLocaleString('ko-KR');
  };
  const pct = v => (v == null || isNaN(v)) ? '–' : (v * 100).toFixed(1) + '%';
  const pctA = v => (v == null || isNaN(v)) ? '–' : (v * 100).toFixed(Math.abs(v) < 0.01 ? 2 : 1) + '%';
  const pct0 = v => (v == null || isNaN(v)) ? '–' : Math.round(v * 100) + '%';
  // 0.1배 미만은 「0.00배」처럼 보이지 않게 「0.1배 미만」으로
  // 평소와 비교(2026-10-22 「평소 대비 -00% 이렇게 쓰면 이해하기 쉬울 것 같아」): 「평소 대비 −70%」·「+30%」, 평소보다 많이 높아도 「+200%」(같은 날 「평소보다 잘된 것도 % 표시」)
  const vsP = r => r == null || isNaN(r) ? '–' : r >= 10 ? xf(r) : Math.round((r - 1) * 100) === 0 ? '±0%' : (r > 1 ? '+' : '−') + fmt(Math.abs(Math.round((r - 1) * 100))) + '%';
  const vsTxt = r => r != null && r >= 10 ? '평소의 ' + xf(r) : '평소 대비 ' + vsP(r); // 10배부터 배(점검 1번)
  const xf = v => (v == null || isNaN(v)) ? '–' : v < 0.1 ? '0.1배 미만' : v.toFixed(1) + '배';
  // 평소 대비의 기준 지표: 우리 채널 = 조회, 타 대학 = 좋아요
  const mW = ch => MN[mainM(ch)], vW = () => S.ch === '타 대학' ? '좋아요' : '조회';
  const sgn = v => (v > 0 ? '+' : '');
  // 화면 문장용 조사: 받침이 있으면 a(은·이·을), 없으면 b(는·가·를). 한글이 아니면 b
  const jo = (w, a, b) => { const s = String(w).replace(/[\s)」』'"’”]+$/, ''), c = s.charCodeAt(s.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 && !(a === '으로' && c % 28 === 8) ? a : b); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
  const median = a => { const s = a.filter(v => v != null && !isNaN(v)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const sum = a => a.reduce((s, v) => s + (v == null || isNaN(v) ? 0 : v), 0);
  const mean = a => { const f = a.filter(v => v != null && !isNaN(v)); return f.length ? sum(f) / f.length : null; };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ view: S.view, ch: S.ch, range: S.range, trendCh: S.trendCh, ads: S.ads, adsV: 1, raceM: S.raceM })); } catch (e) {} };
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { return null; } };
  // 표 머리 정렬 상태를 화면 읽기 프로그램에도(2026-10-24 점검 7번)
  const ariaSort = dir => dir === 'asc' ? ' aria-sort="ascending"' : dir === 'desc' ? ' aria-sort="descending"' : '';
  const mdLabel = d => (+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일';
  const md2 = d => (+d.slice(5, 7)) + '/' + (+d.slice(8, 10));
  const dot = d => d.slice(2).replace(/-/g, '.');
  // 토스트: 화면 읽기 프로그램에도 알리고(role=status) 3.5초 보임, 위치는 아래 탭 위(2026-10-24 점검 18번)
  const toast = msg => { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3500); };
  // 움직임 줄이기 설정이면 부드러운 스크롤 대신 바로 이동(2026-10-24 점검 17번)
  const SM = () => (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

  // ───────── 값 ─────────
  // it.P: 「인스타_과거기록」 탭의 한 번짜리 기록값 (기록일 없음, it.x = 1)
  const last0 = it => { for (let i = it.h.length - 1; i >= 0; i--) if (it.h[i]) return it.h[i]; return it.P || null; };
  // 유튜브는 전체 기간 값(it.L: 조회·좋아요·댓글·공유)이 있으면 그걸 누적 수치로 사용
  const mx2 = (a, b) => a == null ? b : b == null ? a : Math.max(a, b);
  // it.T = 「오늘」 응답(어제·오늘 올린 게시물의 지금 값, 2026-10-27): 하루 4번 기록 사이에도 상세·목록이 밤 브리핑 메일과 같은 지금 값을 씀
  const last = it => { const b0 = last0(it), T = it.T, b = !T ? b0 : [0, 1, 2, 3, 4].map(k => mx2(T[k], b0 && b0[k])); if (!it.L) return b; return [mx2(it.L[0], b && b[0]), mx2(it.L[1], b && b[1]), mx2(it.L[2], b && b[2]), mx2(it.L[3], b && b[3]), b ? b[4] : null]; };
  const val = (it, m) => { const v = last(it); return v ? v[m] : null; };
  const weekly = () => D.dates.length > 1;
  const incBetween = (it, j, i, m) => {
    if (i <= 0 || j < 0 || !it.h[i]) return null;
    const cur = it.h[i][m]; if (cur == null) return null;
    const prev = it.h[j];
    // 직전 기록에 없던 게시물: 직전 기록일 이후(당일 포함)에 올린 게시물만 이번 값 전체가 증가분.
    // 그보다 먼저 올렸는데 이번에 처음 수집된 게시물(수집 지연)은 누적값 전체가 한 기간 증가로 잡히므로 셀 수 없음(null)
    if (!prev) return it.d >= D.dates[j] ? cur : null;
    return prev[m] == null ? null : cur - prev[m];
  };
  const incAt = (it, i, m) => incBetween(it, i - 1, i, m);
  const inc = (it, m) => incAt(it, D.dates.length - 1, m);
  const engagement = it => { const v = last(it); if (!v || !(it.r > 0)) return null; return ((v[1] || 0) + (v[2] || 0) + (v[3] || 0) + (v[4] || 0)) / it.r; };
  const completion = it => (it.a > 0 && it.l > 0) ? Math.min(it.a / it.l, 1) : null;
  const likeRate = it => { const v = last(it); return v && v[0] > 0 ? (v[1] || 0) / v[0] : null; };
  const quality = it => it.c === '인스타그램' ? engagement(it) : it.c === '유튜브' ? completion(it) : likeRate(it);
  const qName = ch => ch === '인스타그램' ? '반응률' : ch === '유튜브' ? '끝까지 본 비율' : '좋아요율';
  const mainM = ch => OWN.includes(ch) ? 0 : 1;
  const mainVal = it => val(it, mainM(it.c));
  const isBench = ch => !OWN.includes(ch);
  const chColor = ch => {
    if (CH_VAR[ch]) return css(CH_VAR[ch]);
    const b = benchNames();
    return css(['--ch-b1', '--ch-b2', '--ch-b3'][Math.max(0, b.indexOf(ch)) % 3]);
  };
  const benchNames = () => D.channels.filter(c => c.bench).map(c => c.name);
  const chName = ch => CH_BADGE[ch] || ch;
  // 글자용 채널색(2026-10-24 점검 2번): 회색 카드 위 4.5:1. 선·막대·배지는 chColor 그대로
  const CH_INK = { '인스타그램': '--cht-ig', 'hong._.video': '--cht-hong' };
  // 채널 로고(2026-12-06 담당자 「다른 탭에도 로고 쓰면」 → 시안 C안 「c」): 목록·카드의 「인스타」「유튜브」 글자 대신 로고, hong은 인스타 로고 + 「hong」.
  // 위 채널 탭(휴대폰 폭에서 넘침)·차트 범례·타 대학 이름은 글자 그대로. 세로 가운데는 CSS .lgo(로고 가운데 = 글자 가운데)
  const LOGO = { '인스타그램': '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#feda75"/><stop offset=".35" stop-color="#fa7e1e"/><stop offset=".6" stop-color="#d62976"/><stop offset=".85" stop-color="#962fbf"/><stop offset="1" stop-color="#4f5bd5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#igg)"/><rect x="6.2" y="6.2" width="11.6" height="11.6" rx="3.6" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="2.9" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="16.3" cy="7.7" r="1" fill="#fff"/></svg>',
    '유튜브': '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="5" width="21" height="14.5" rx="4.2" fill="#FF0000"/><path d="M10 9.2v6.1l5.3-3.05z" fill="#fff"/></svg>' };
  // hong은 실제 홍비디오 로고(2026-12-07 담당자 「홍비디오 실제 로고를 쓰는 게 구분되기 쉽겠다」): 04_홍보대사/05_JJ스튜디오/홍비디오 로고_장식 뺌_라벨용.png → 원 안 흰색 채움 64px(다크 모드에서도 보이게)
  LOGO['hong._.video'] = '<svg viewBox="0 0 24 24" aria-hidden="true"><image href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAWb0lEQVR42s1be3RV1Zn/7fO4z9xzzzn3EWMSHoFaILwSMyGTSrGiaDUtUsQ/wqCrFWdNcax0ddaqzlRBR7TY1mKX2lZkWqpF6VBtGzEiTlCEoIY8eMkjMiAJ5EHI6+YmN/ecs7/5o/ecuQkhIIKy17oLziN77+/97e/7HYZLNxgAAQAHQPZNXddziGgqgBmMsamMsYmMsSzGmJdzTgBARBaAnYyxv1qW1UxEn5qm2R+PxzsBmCOsJaXWsC7Fpi8V4c5mQqHQP3DOiwDcLAjCHEEQVM45EokEOOcwDAOmacLlcgEAZFmGLMsQRRGMMRBRnDE2wBjrAHCUc37EsqxtAPZ2d3c3pZg84tpfJAMYANGWUCAQCImiWMYY+xdBEEpEUYRlWejv78fAwAD5/X4+fvx4ZGRksDFjxrBp06ahuLgYW7ZsQUVFBeLxOHV3d8M0TQEALMsC5xwulwtutxsulwuMsSTn/AgR7bIsa0NPT8+7afsRL4YRF8sAW9WRlZXlSyQS/w5gqSiKmYwxxONx9Pf3m4FAgE2ePFkoKSlh8+fPR2lpKTwez1mTDQ4O4vTp02hvb0dXVxcYY9Te3o7a2lqqq6ujEydO0IkTJ4RkMil4vV74/X4wxmCa5v9wzp/r6el5PY0JQ0zwcjBAAmCmCF8M4N8kSbqGiBCLxSzLslh+fr5wxx13oKysDPn5+ZBlecgEnHNwzsEYA2MMgiCMumB3dzc+/PBD7Ny5k6qqqqiuro4nk0khGAwKgiDAsqwPGWOPdHZ2vj1cQLjETk4EgGAweK2qqvtCoRBFIhFyu92GKIp87ty5VFFRQfF4nNKHaZpkmiZxzmmkwTkny7LIsiznXdM0yTCMs/7Gsizavn07lZeXk6IoptvtNqPRKOm6Tqqqrk4JyNaGS0o8S3n1e1RV7YlEIqQoiiFJkjV79mx6/fXXh2zWMAyyLOucRH+WwTl3GJI+9uzZQ3PmzCEApqZpVjgcJlVVd2maNuZSMkFIES9rmvZfuq5TNBoll8tlZWZm0vPPP3+WtC8F0aMNW0OIiJLJJD322GOkKAr5fD4jGo2Spmn/GwqFJl0KJgipn0vTtIpQKEThcNhgjPHCwkLau3evo5b2hr7Ika5h77//PuXl5ZEkSUY0GiVVVVsVRZmYRsdFq72oadobNvGiKNJ3v/tdisVijqp/mYNzTslkkoiIjh49SqWlpSTLshmJREhV1cPRaDQzLV/4zA6PaZr2Z5t4ALRy5cohErhShi2Irq4uuvbaa8nj8RiRSIQ0TXsjRbx0oVHP8faapr0UCoUoFAolZVmmxx57zLHBK4n44Uw4ePAgaZpGwWAwGQ6HSdO0B9NC+AXFeWia9p+6rlMkEkmmS94m3jCML8XuL5QJGzZsIEEQeDgctlRV7QsGg+MuxBRsyf9zytsbAPjdd9/tTD7cw19uj/95mPC9732PBEEwU5HhjfNFBQEAU1V1rKqqsWg0agmCwO+8805KJBJD1P7IkSO0du1aqqiouCKZYEeHkydPUlZWFimKYoZCIdJ1fd65mGCrBtM0bVs4HCafz2d+9atfpba2NmdSm7M//OEPCQBJkkS7du1yTONK1IJ169YRY8xKRYVDANxpuc1Q1VdV9f5QKESqqprBYJDq6uqGEGdrQF1dHem6TrIs06JFi4YkQOlJypcdHu30+rrrriOPx2OmosL3h2sBA8ACgUBIVdVYJBKxGGP8hRdeGDHO20xYvHgxybJMiqJQTU3NFRkVbEG8++67JEmSFQ6HuaZpxwC40tN7KXXAeTwSiZDL5TLmzZvnSNO2b/t6cHCQOOe0bds28nq9JAgCbdq0iYiIWlpaqKqqij744IMrxjfYTFi8eDEJgmBrQXl6xGO6riuqqjaHQiHu8XisnTt3nteuGxsbKTMzk3w+Hy1YsIAWLlxIY8eOJb/fTwBo+/btV4RvsNfft28fBQIBU9d10nW92vZ7EgDinP+TLMvZXV1d5rx586TS0lLnvA4Ahw8fxtKlSzF16lRYloVjx46hra0NpmnC4/GgsrISiUQCAODxeDBp0iRomgYicub4soYoiiAi5Ofno6ioSKyurqZAIPCPwWCwsKenpxapuL8lHA5zWZbNN99886xsr6GhgdxuN6UqLc7P7/eToiiUkZFB06dPpxUrVtDWrVudesCVEh7t/OW5554jAEY0GqVgMLgcAFgoFAowxg7FYrGrS0tLqaqqiqVLjohARDh58iRaWlrQ0tKCeDyOAwcOYM+ePRg/fjymT5+Oe++9dwjnrwTpD99LS0sLSkpKeHd3tyCK4gddXV1fg6Zpt0SjUQLAH3nkkfOe8LZs2ULf+c53qLi4mHJzcyk7O5smTZpES5YsoY6OjouyeztkXazG2A56tEhkPysvL+eiKFI4HO7TNG0MNE17Rtd1CgQCZm1t7YinPHuD/f39NHHiRAJAHo+HRFEkxhiJokgAqLCwkKqrq533R9rk5cj6LiQ1H2YGVqqMthChUGiroig0btw4s6ura8RJ7EUOHDhAmqaRpmmUnZ1NmzZtok2bNtFNN91EGRkZJIoizZgxgxKJBHHOzytRe95Dhw7R9ddfT+nRxzAM58Bll9eGS9ue/9SpU/TRRx9RY2PjOZlg3ztx4gRlZWWZqqqSrutroev6Sa/XS8XFxdyW0PAJ7PuVlZXk8XhIkiR66KGHnOeJRIJKSkooEAiQLMu0bt26s8pjTU1NQ/ID0zSdQkZdXR0BoNtuu+0zq/727dspOzubMjIyyO12089+9rMRzdDeh2EYNG3aNNPv91MoFHpLEAQhNDg4iBkzZjC7mTHcednXiqJAlmVwzjF16lQYhoF4PA63243HH38clmVBEAS8+uqrzt9Z1t97Fb/85S9RUlKCLVu2gDEGURSdcrmmaQgEAjh16hQAIBaL4ZVXXsFPfvITLFu2DA8//DBqampAROjs7MT999+PNWvWgDGGhx56CC0tLc7efvWrX6Gjo8MJf+k0EBFEUUR2djYzTROMsXECY8zNOUdWVpbjMUfyogDQ09MD0zQhiiJ27twJWZbhdrthmia+8Y1v4JprroFhGE7zw677A8DAwAAYY6ipqcHp06fx7W9/Gxs2bAAAdHZ2wjRN9Pb2AgBWr16N8vJyrF69Gr/+9a/x+OOPo7i4GBUVFViyZAmeffZZNDY24vTp09i7dy8URcGpU6fg8XjQ1NSEzZs3w+4upQ9buDNmzBAGBwfBGBsjpPXzzl0iShExZcoUiKIIj8eDDRs2YOPGjZAkCZIk4a233sInn3wCt9uN/v5+h3F20+Pw4cMgIpimiR07dqCiogI///nPwTnH9u3bMTAwgPS9iKIIXdcxY8YMlJeXo7KyEi0tLaisrERmZiZWrFiB+vp69PX1QVEUPPHEE9A0zVnrfMlRangle5OZmZlDiB1SKBAEEBFyc3Nxzz334KWXXgLnHPfccw+ef/555OfnY+fOnZAkCX19fcjJyXE6QJIkwTAMxGIxZ75JkybB7Xbj+PHj6OjowN69ewEAs2bNAhHhL3/5CzweDzo6OvCHP/wBN998MwBgxYoVICLccsstiEaj2L17N4gIgUAAuq6jv78fsiyjs7NzVAZcddVVjnJLNoE+n2/0QiFj4JxjzZo18Pv9eOKJJ+D3+1FTU4P3338fPp8Pg4ODyMnJwQ9+8IMhiZBlWUgmkwCA3NxcRKNRxx6bm5uxf/9+AMC9996L1tZW7N69G4IgYPLkyRg7dixefvllXH/99U43efLkySAiNDc3AwDa2tqwbNkyBAIBGIaBtra2cwoTADo6OhyyBCKCLMuIRCLnbxL8vQ+HlStX4m9/+xtmzZoFWZYRjUahKAoWLlyI6upqFBYWOu/bmmCaJgRBwOHDh/HMM884zrShoQFNTU0Ih8MoKCjA6dOnIYoiXC4Xenp6sGDBAixZsgSbNm2CoiiO02SMYdy4cY6fCQQCCAaDmD9/PlauXDlqJmoLA0BCSifuvOXilPcGgG9961vYt28fqqqqMHPmTPzpT39yzIhz7phNugPyer347W9/i97eXgSDQViWhR07djiO0+fzoa2tDbFYDD6fD/F4HO3t7fB6vZg4cSIOHjw4xIZ/9KMfobOzE7/4xS/w9a9/HS+//LLjzEfSAEEQwDnHoUOHyOVyMSJqkxhjMAwD7e3tnym3tiwLZ86cAQB0dXVBVVVwzocsZKt5+nC5XJgyZQp6enrQ09ODjz76CKZpIhAIgDGGCRMm4Nlnn8W0adPg8XhgWRYURUF+fj4qKirOcmaNjY0wTRNlZWXIyspCMpmEJElnCdT2dbFYDA0NDeTxeBjnvEeyY7VtNyOFweGDcw5RFCGKIgRBwLFjx1BbW4tZs2Y5yI/0DQiC4PxkWXaeS5KElpYWmKYJt9sNIkJeXh7uu+++s9ZsampCVVUVAMAwDABAbW0t3n77bSiKgrlz5zoMH0mb7T3X19ejvb2dvF4vOOe7BZvo7u7uC5a+y+WCKIrIy8tzJlYUBaIowu12gzGGpqYm7NmzB4lEAh6PB4sWLUIsFkNbW5tj94ZhYOLEiY622PMbhuEgRGx7/eMf/4hPPvkE2dnZuOmmmwAAdXV16Ovrw7Rp05Cfnz88xI2Yy7z33nvo7+9nqfe22GAjZqvzhRwrjx07hv3792P37t3weDwQRRH33XcfcnNzMXbsWHz88ceora3FyZMn8corr+DOO+/Ej3/8Y0SjUcRiMWRnZ8OyLGRnZ6O9vR2LFy+GJEmO3UqS5GRuLpcLp06dwgsvvABBEPDNb34TEyZMAADs2bMHjDEnP7Es65wMsJ9v27YNbrdbsCyrX5bl3QiHw12p6i4f6RQ3/Dzw9NNPk9frJQDkdrspVW8nl8s1pFhiX7/xxhuj9hHXrVtHAKigoIASicRZeTvnnF566SUSRZF8Ph/V19cT55wGBgZo+vTpBICeeuqpUY/x9pmksrKSRFG0IpEI1zStCgAkIjridruLP/74YzIMg7lcrrNCiK3mbW1tePjhh+FyuTB16lQ0Nzejt7cXnHNkZGRAVVVkZGTA5/MhIyMDt956K+bMmePMZ5r/j3gzTdMJhQDQ19fnnCuGR57q6mpYloXy8nLMnDkTlmWhsrISjY2N8Pl8KC0thWmaTri1JZ5OA2MMr732GoiIM8YkxliFzYDjsiwXt7a2UnNzM/Ly8s5igP3/jIwMvPbaa5g4cSJycnLQ2tqKeDwOn8+HYDAIv9+PZDIJl8t1Fi4IgKPm6Wp54sQJpFBmTpxPfz+RSMDv92Pu3LlYvny541M2b96MgYEB3H777fja1742qtkKgoCOjg5UVlZSRkaGaJpmQhCEN2wG/FWSpDvPnDnDdu3a5Ti2dE9qM8Dv92PevHnO/TFjxiCRSOCdd95Be3s7Jk2ahNLSUue5YRgjMiI97zh8+DAYY7j99tshSRJSpzSIoohVq1bhxRdfhKIoME0TN954I8LhMGbOnIkDBw7A5/PBsiysX78ehmFAFEW0traisbERq1atQlZWlqNpzz33HJqbm61oNCoNDg7+d2dnZyMACbquTwmHw6YgCHTXXXedt6SVDl5qaGig3NzcIUXSRx99lB588EGnPHauoojtE2bPnk0A6NNPP3Xu28/sFhwAEgSBgsEgeTwe554kSWcVagFQTk4ONTY2OkWZWCxGEyZMoIyMDCsUCnFd12fZSih1dnY26rq+1+/3F+zatYv39vYKiqKcM5UURdGR0rZt29DU1ITMzExYloVVq1bhySefxPHjx7Fr1y5s3LjRSbHPVWO44YYbMH/+fIwZM2bI6ZGI8PTTT2P+/Pno6upCNBpFJBLB4OAgjh8/joMHD6Kmpgb9/f2IRCLIzs5GQUEB8vPzMWHCBMiyDNM0IUkS1q5di2PHjlnhcFhMJpOV3d3dHw4BVqqqujoajRJjzHj11VcvSAuIiNavX08ul4tcLhctW7aMiIjefPNNys7OJgD0wAMPXDCM5lKX0NMLrTNnziSv12ulwBK3poNAbFjq6ylYqvCb3/zmgkvaPp/PkZp9ACoqKnIaJrW1taMmJ3aEGakKlX6GsH82wNKyLJim6dyzr+1IQESOH3vxxRdx4MAB7vf7BcuyjnZ1db1jL233xoRYLLZbFMWDgUBgcnV1tbVjxw5x9uzZoyYWdomMcw5N03D//fejpaUFubm56OzshCiKToFiNIae7xA22vrn8/zxeBw//elPkcpJAOBhAEkb7ToEEhMMBu8Ih8Pk9XrNgoIC6unpOWet3nYunZ2d9JWvfIVkWaZoNEo+n48ikQhdffXVBICefPLJLwVJZpvoAw88QIIgWJFIhKuquj+9IzwiNCYYDL6XapKYS5cudYCIo9ns0aNHqaioyPHKjDECQKqq0qFDh2i07PJyEl9TU0Nut5t0XbcbojeOhA5h6ShrXdeLiahakiQ6ffq08Pvf/57dfffd54zntmr39vZi8+bNSCQSkCQJAwMDKCwsRFFR0RfaIrOP6clkEmVlZaiurrYURRENw9ja3d0973yQejGFBV4eCoVI07RkIBBwev/n0oTRpPtFN0dtU1u5ciUB4NFo1NQ0rTOFGL0gsKSNEns5HA6ToihJr9dLGzdudJhwLp9gd3Ls3xeNGLFVv76+nlIwHyP1792fBTPMUk5RVlV1ZyQSoWAwmPT7/bR+/foh8fVKg8Jwzqm1tZXy8vLI5/OZKeR45WcBSA6By0Uikas0TfswNZHhcrlo+fLlDvFfNkZ4uORN06SysjKSJMmKRCKWpmldwWBw/MXghNPR1R5N09aHw2EKhUImAH7LLbfQ8ePHz8rbv0woXHt7Oy1atIgEQeCRSMRMwWRv+LxweQdLp6rqavs7AVEUjbFjx9Lvfve7IVL4IhmRzvgjR45QQUEBAbAikQhPfTnyH5fqgwlHfYLB4O2apnVEo1EKBAImY8xasGCB0/G9nBiAdMLT51+zZg1FIhHyer02HNZQVfVfL8buLyg6BIPB8aqqbrS/FZIkyfT7/dZdd91F1dXVZ6nnpdCKkdAf9fX1VFZWRoIgWIqiGCk/1atp2m2Xg3gMVydd1xdqmlYXiURI13USRdH0+XzWzTffTFu3bh0SKu0QaXvqC8kN7Egz3NHW19fT0qVLKRgMckmSzEgkQqmc5X1N06ZeTuLT/YLNCEnTtKW6ru+zNyLLMne73cZ1111nPfroo3TgwIFRiyo2Y4Zfp494PE4VFRW0aNEiHggELEEQDE3TKIX93Z+K866LtXn2ObTBSosUCxhj3xcEYbZd4EwkEjwYDPKioiKhpKSElZaWssLCQkSj0fOeAC3LQnV1NTZv3ox33nmH19fXc0EQJEVR7G5zC2PsKbfb/UJLS0v/5/lWkF0Cs3Bya1VV5zDGFgmCcKsoiuNN00Q8Hsfg4CDcbjdpmkZ5eXk0fvx4ZvcQMjMzIQgCWltb0dTUhFOnTuHgwYPU0NCARCIh+v1++P1++9xfS0R/Nk1zbV9fX0eayluf5WvRy/7xdE5Ojre/v/86ADcKgnAdY2wKEammaWJwcBDJZHJIH9EujNjXLpfL+TyWc97AOa8UBOH1M2fO1AxjPr9Ywi8lA4ZrBBv+ybumablEVCCKYi5jrDj1+XwYAEsj3P6UvpuITnDOjwLY1dnZWTVMtT+XxIeP/wMhd1REYfYlXgAAAABJRU5ErkJggg==" width="24" height="24"/></svg>';
  const lg = ch => LOGO[ch] ? '<span class="lgo" role="img" aria-label="' + esc(chName(ch)) + '" title="' + esc(chName(ch)) + '">' + LOGO[ch] + '</span>' : '';
  const chInk = ch => CH_INK[ch] ? css(CH_INK[ch]) : isBench(ch) ? css('--sub') : chColor(ch);
  // 칸 색 위 글자: 흰 글자와 본문색 중 대비가 큰 쪽(바탕 = 칸 색을 페이지 바탕에 겹친 색)
  const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); if (!m) return [255, 255, 255]; const n = parseInt(m[1], 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const lumOf = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const crOf = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const inkOn = (rgb, al) => { const base = hexRgb(css('--bg')), c = rgb.map((v, i) => v * al + base[i] * (1 - al)); return crOf(c, [255, 255, 255]) >= crOf(c, hexRgb(css('--fg'))) ? '#fff' : 'var(--fg)'; };
  // 시안: 증감은 색 + 기호 + 숫자. ±3% 이내는 회색 "비슷해요"
  const FLAT = 0.03;
  const dNum = (d, unit) => d === 0 ? '<span class="flat">변동 없음</span>' : '<span class="' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '▲ ' : '▼ ') + fmt(Math.abs(d)) + (unit || '') + '</span>';
  const dCls = d => Math.abs(d) < FLAT ? 'flat' : d >= 0 ? 'up' : 'down';
  // 「평소의 N.N배」 옆 색: 화면에 보이는 반올림 값 기준(1.04배가 「1.0배」인데 파랑으로 보이지 않게)
  const xCls = v => v == null ? 'flat' : dCls(Math.round(v * 10) / 10 - 1);
  const dTxt = (d, sp, dig) => Math.abs(d) < FLAT ? '비슷해요' : d >= 1 ? '▲' + (sp ? ' ' : '') + (1 + d).toFixed(1) + '배' : (d >= 0 ? '▲' : '▼') + (sp ? ' ' : '') + Math.abs(dig ? Math.round(d * 1000) / 10 : Math.round(d * 100)) + '%';
  const fmtType = t => t === '1분 이하' ? '쇼츠(1분 이하)' : t;

  // 채널 기준값(최근 1년 중앙값, 광고·스토리 제외) — 성과 지수 = 콘텐츠 값 ÷ 기준값
  // 올린 지 AGE_MIN(14)일 안 된 게시물은 표본에서 뺌(2026-10-30, 밤 메일 「평소」와 같게 — 조회가 덜 쌓인 새 게시물이 평소를 끌어내리지 않게)
  const BASE = {};
  function baseOf(ch, m) {
    m = m == null ? mainM(ch) : m;
    const k = ch + '|' + m;
    if (BASE[k]) return BASE[k];
    const its = D.items.filter(it => it.c === ch && it.t !== '스토리' && !it.ad && !it.x && !it.hid && !(it.c === '인스타그램' && it.d < '2024-12-27') && it.d >= addDays(D.updated, -365) && daysBetween(it.d, D.updated) >= AGE_MIN);
    // 기준값이 0·없음이면(원광대 좋아요 0 수집 등) 1로 대체하지 않고 비교 불가로 둔다
    const bv = median(its.map(it => val(it, m)));
    BASE[k] = { v: bv > 0 ? bv : null, q: median(its.map(quality)) };
    return BASE[k];
  }
  // 과거 기록(it.x)은 기록 시점 값이라 지금 기준값과 비교하지 않음
  // 형식별 기준값: 같은 채널·같은 형식 최근 1년 게시물이 BASE_T_MIN개 이상이면 그 중앙값, 아니면 채널 기준값
  // (캐러셀 조회는 슬라이드 넘김 중복, 쇼츠는 반복 재생으로 조회가 크게 나와 채널 하나의 기준으로 비교하면 히트가 그쪽으로 쏠림)
  const BASE_T_MIN = 15;
  function baseFor(it, m) {
    m = m == null ? mainM(it.c) : m;
    const k = it.c + '|' + m + '|t:' + it.t;
    if (BASE[k]) return BASE[k];
    const its = D.items.filter(x => x.c === it.c && x.t === it.t && x.t !== '스토리' && !x.ad && !x.x && !x.hid && x.d >= addDays(D.updated, -365) && daysBetween(x.d, D.updated) >= AGE_MIN);
    const bv = its.length >= BASE_T_MIN ? median(its.map(x => val(x, m))) : null;
    BASE[k] = bv > 0 ? { v: bv, by: '형식', n: its.length, q: median(its.map(quality)) } : Object.assign({ by: '채널' }, baseOf(it.c, m));
    return BASE[k];
  }
  // 인스타 자동 수집 시작(2024-12-27) 전 게시물은 값이 26-01-01 기록에 고정돼 있어 지수 계산에서 뺀다
  const frozen = it => it.c === '인스타그램' && it.d < '2024-12-27';
  const ratio = it => { if (it.x || it.hid || frozen(it)) return null; const v = mainVal(it), b = baseFor(it).v; return v == null || !b ? null : v / b; };
  const likeRatio = it => { if (it.x || frozen(it)) return null; const v = val(it, 1), b = baseFor(it, 1).v; return v == null || !b ? null : v / b; };
  // 경과일 편향: 게시 AGE_MIN일 전 게시물은 조회가 덜 쌓여(첫 기록이 현재 값의 인스타 약 0.8, 유튜브 약 0.5) 히트·부진 판정과 히트율에서 뺀다
  const AGE_MIN = 14;
  const young = it => daysBetween(it.d, D.updated) < AGE_MIN;
  // 광고 게시물은 「광고 포함」 버튼과 상관없이 판정·히트율에서 뺌(2026-12-13 기본 켜짐으로 바꾸며, 광고 조회가 히트율을 부풀리지 않게)
  const judged = it => !it.ad && ratio(it) != null && !young(it);
  const isHit = it => { const r = ratio(it); return !it.ad && r != null && !young(it) && r >= HIT; };
  const hitRate = L => { const f = L.filter(judged); return f.length ? f.filter(isHit).length / f.length : null; };

  // ───────── 제목·배너 ─────────
  function title(s) {
    const lines = String(s || '').split(/[⠀ㅤᅟ]|\n+|\s{3,}| - - /).map(x => x.replace(/[|｜【】\[\]#]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}]+/u, '')).filter(Boolean);
    return lines[0] || '(캡션 없음)';
  }
  // named(2026-12-07 「로고 옆에 타이틀이 있어야지」): 카드·표 머리는 로고 + 이름. 게시물 줄(line)은 짧게 로고만(hong도 로고만, 2026-12-10 「hong은 빼자」)
  // named = 'chip'(2026-12-07 「이 부분에서는 로고가 빠져야겠다」·「전주대 라고 쓰자 타대학 비교에서는」): 타 대학 비교는 로고 없이 이름 칩만(타 대학 칩과 같은 모양), 인스타는 「전주대」
  function badge(ch, named) {
    if (LOGO[ch] && named !== 'chip') return '<span class="chl">' + lg(ch) + (named ? '<span class="chl-t" style="color:' + chInk(ch) + '">' + esc(chName(ch)) + '</span>' : '') + '</span>';
    return '<span class="chb" style="--c:' + (ch === 'hong._.video' ? css('--chb-hong') : isBench(ch) ? css('--chb-bench') : chColor(ch)) + '">' + esc(named === 'chip' && ch === '인스타그램' ? '전주대' : chName(ch)) + '</span>'; }
  // 콘텐츠 표기: [채널] 유형 · 제목
  const TYPE_SHORT = { '릴스/영상': '릴스', '1분 이하': '쇼츠', '1~3분': '1~3분', '3~10분': '3~10분', '10분 초과': '10분 초과', '캐러셀': '캐러셀', '이미지': '이미지', '릴스': '릴스', '스토리': '스토리' };
  const typeShort = t => TYPE_SHORT[t] || t || '';
  function line(it) { const ty = typeShort(it.t); return '<span class="ln">' + badge(it.c) + (ty ? '<span class="ty">' + esc(ty) + '</span>' : '') + '<span class="tx">' + (adNow(it) ? AD_TAG : '') + esc(title(it.n)) + '</span></span>'; }
  const ptag = p => '<span class="tag ' + (PROD_CLASS[p] || '') + '">' + esc(p) + '</span>';
  const histTag = it => it.x ? '<span class="tag" title="엑셀로 기록하던 시기의 값(기록 당시 수치)">과거 기록</span>' : '';
  const glab = it => it.g + (it.s && it.s !== it.g ? ' · ' + it.s : ''); // 큰 분류와 영역 이름이 같으면 한 번만(전주·지역, 2026-10-24)
  // 태그 출처(2026-10-24 「KPI·대시보드에 태깅 트리」): 사람 · 검토(Claude가 붙이고 담당자 확인) · Claude(확인 전) · 자동(낱말 규칙)
  // 성과 비교·순위는 사람·검토 값만(trustTy·trustEc). 자동 유형은 성과 차이를 거의 설명하지 못함(10-24 점검)
  const trustTy = it => !!it.tc && !it.tya && it.src !== 'c';
  const trustEc = it => !it.ega && it.src !== 'c';
  const srcTxt = (it, auto) => auto ? '자동 판정' : it.src === 'c' ? 'Claude 판정 · 확인 전' : it.src === 'r' ? '검토됨' : '사람이 정함';
  // 유형 칩(2026-10-24 분류표): 세부 유형, 마우스 올림에 큰 유형 · 출처
  // 자동·확인 전 값은 점선 칩 + 「자동」「확인 전」(휴대폰은 마우스 올림이 없어서 글자로, 2026-10-24 「태깅 오류」)
  const guessMark = (it, auto) => auto ? ' <small>자동</small>' : it.src === 'c' ? ' <small>확인 전</small>' : '';
  const tyTag = it => it.ty ? '<span class="tag' + (it.tya || it.src === 'c' ? ' p-guess' : '') + '" title="' + esc((it.tg && it.tg !== it.ty ? it.tg + ' · ' : '') + it.ty + ' · ' + srcTxt(it, it.tya)) + '">' + esc(it.ty) + guessMark(it, it.tya) + '</span>' : '';
  const gTag = it => '<span class="tag' + (it.ega || it.src === 'c' ? ' p-guess' : '') + '" title="' + esc(glab(it) + ' · ' + srcTxt(it, it.ega)) + '">' + esc(glab(it)) + guessMark(it, it.ega) + '</span>';
  // 비공개·중복 업로드로 보이는 유튜브 영상(it.hid): 평소 대비 대신 표시만
  const HID_TIP = '올린 지 ' + AGE_MIN + '일이 넘었는데 조회 20 이하 · 비공개·일부 공개나 중복 업로드로 보여 평소 계산에서 뺐어요';
  const hidTag = it => it.hid ? '<span class="tag p-guess" title="' + HID_TIP + '">비공개로 보임</span>' : '';
  // 광고 의심(it.sus): 광고 표시는 없지만 좋아요가 유난히 적고 조회가 멈춘 영상 — 표시만, 계산에는 그대로 넣음
  const susTag = it => it.sus ? '<span class="tag p-guess" title="' + esc(it.sus) + '">광고 의심</span>' : '';
  // 공동작업(it.co = 함께한 계정, 2026-10-21): 우리 계정이 올리고 다른 계정과 함께 게시한 것
  // 보관 권고(2026-10-23 「홍비디오는 1주에 1만 못 넘으면 보관 — 우리 인스타도 보관 권고 라벨」): 홍비디오 1만은 평소(1년 중간값 약 1.8만)의 절반 남짓이라,
  // 인스타는 올린 지 7일 지나 조회가 같은 형식 평소의 절반 아래(평소 대비 −50% 이하)면 권고. 광고·공동작업·정보 안내(입시·모집, 학사·생활 안내)는 남겨야 해서 뺌
  // 2026-10-24 분류표: 입시 게시물(it.adm)과 유형 「안내」(T26)를 남김
  // 2026-11-01 담당자 「1만이 못 넘는 콘텐츠는 무조건 보관」: 올린 지 14일 지나도 조회 1만 미만이면 이유와 상관없이 보관 후보(ARCH_CH 채널만, hong은 담당자 확인 뒤)
  // 2026-11-07 담당자 승인(「좋아요 100 미만 보관」 검토 뒤): 조회 1만·좋아요 수 같은 한 숫자로 보관하지 않음. 1년 100건 중 좋아요 100 미만 27건에 공유·저장이 좋은 게시물 8건이 섞여 있었음
  // 공유 0.5%·저장 0.15% 미만 + 도달 평소 아래 + 좋아요 100 이하를 모두 만족할 때만 후보 ①끝난 이벤트·공지 ②그 밖의 게시물 ③ 예비 신입생 소재(기숙사·장학·학과·입시)는 입시 기간(9/1~1/7)에 ②에서 뺌
  const ARCH_SHARE = 0.005, ARCH_SAVE = 0.0015, ARCH_LIKE = 100, ARCH_FRESH_EC = ['E02', 'E04', 'E08', 'E19'];
  const archFresh = it => { const md = String(D.updated).slice(5); return (md >= '09-01' || md <= '01-07') && (ARCH_FRESH_EC.includes(it.ec) || /기숙사|생활관|장학|등록금|학과|전공/.test(String(it.n || ''))); };
  function archRec(it) {
    if (it.c !== '인스타그램' || it.t === '스토리' || it.ad || it.co || it.hid || it.x || it.adm || it.arc || frozen(it)) return null;
    const age = daysBetween(it.d, D.updated); if (age < AGE_MIN) return null;
    // 최근 두 기록에 값이 없으면 계정 목록에 없는 게시물(보관·삭제)이라 후보가 아님. 「보관 게시물」 탭은 2026-10-20 뒤에 사라진 것만 잡아 그 전 것은 it.arc가 없음(2026-11-08)
    const nD = D.dates.length; if (!it.h[nD - 1] && !it.h[nD - 2]) return null;
    const r = ratio(it) || 0;
    const rr = reachRatio(it), sh = k7Rate(it, 3), sv = k7Rate(it, 4);
    // 네 조건을 모두 만족할 때만 후보(2026-11-08 담당자): KPI 목표의 절반(공유 0.5%·저장 0.15%) 미만 + 도달 평소 아래 + 좋아요 100 이하
    const likes = (last(it) || [])[1];
    if (rr == null || sh == null || sv == null || likes == null || !(rr < 1 && sh < ARCH_SHARE && sv < ARCH_SAVE && likes <= ARCH_LIKE)) return null;
    // 낱말은 이벤트·공지 유형에서만 봄: 릴스 캡션 끝의 「신청」 한 단어로 일반 콘텐츠(기숙사 릴스 등)가 걸리지 않게
    if (it.tc === 'T28' || it.tg === '이벤트' || ((it.tg === '공지·소식' || !it.tg) && /모집|신청|접수|마감|EVENT|이벤트|당첨|추첨|응모/i.test(String(it.n || '')))) return { r, age, k: 'end', rr, sh, sv, likes };
    return archFresh(it) ? null : { r, age, k: 'low', rr, sh, sv, likes };
  }
  // 보관함(2026-11-01): 서버 「보관 게시물」 탭 — API 목록에서 사라진 게시물(보관 또는 삭제). 값은 보관 전 마지막 값에서 멈추고 평소 계산에는 그대로 둠(살아남은 것만 남으면 평소가 부풀어서)
  // 보관 후보 칩·빨간 테두리는 2026-11-08 뺌(담당자 「보관 추천은 알림에만」 → 「응 빼」). 목록엔 이미 보관한 「보관함」 칩만
  const archTag = it => { if (it.arc) return '<span class="tag arch" title="' + esc(md2(it.arc) + '부터 인스타 목록에 안 보여요 · 숫자는 보관 전 마지막 값' + (it.arw ? ' · 이유: ' + it.arw : '')) + '">보관함</span>'; return ''; };
  const credTag = it => {
    if (!OWN.includes(it.c) || !it.w || !it.w.length || !['자체 제작', '근로장학생'].includes(it.p)) return '';
    const amb = it.w.filter(n => (D.roles || {})[n] === '홍보대사');
    return amb.length ? '<span class="tag chk" title="' + esc('크레딧에 홍보대사 ' + amb.join(', ') + '이(가) 있는데 제작 주체가 「' + it.p + '」예요 · 맞으면 스냅샷 시트 「태그 수정」에 제작=홍보대사로 적어 주세요') + '">제작 확인</span>' : '';
  };
  const aiTag = it => it.ai ? '<span class="tag p-ai" title="' + (it.ai === '제작' ? '클로드가 결과물을 만든 게시물' : '클로드가 커버 등 일부를 만든 게시물') + '">' + (it.ai === '제작' ? '클로드' : '클로드 커버') + '</span>' : '';
  const coTag = it => it.co ? '<span class="tag p-co" title="' + esc('함께 올린 계정: ' + it.co) + '">공동작업</span>' : '';
  const adtag = it => it.ad ? '<span class="tag ' + (it.ad.s === '확인' ? 'p-ad' : 'p-ad p-guess') + '" title="' + esc(it.ad.s === '패턴' ? '광고 보고서 기간 뒤 영상 · 조회 흐름으로 짐작' : it.ad.x && !it.ad.k.length && !it.ad.mk ? it.ad.x + ' (캠페인 정보 없음)' : it.ad.mk && !it.ad.k.length ? '메타 광고(게시물 홍보): ' + it.ad.mk.map(metaLabel).join(', ') : '구글애즈 캠페인 연결(' + it.ad.s + '): ' + it.ad.k.join(', ')) + '">광고' + (it.ad.s === '확인' ? '' : ' 추정') + '</span>' : '';

  // ───────── 필터 ─────────
  const since = () => S.range === 'all' ? '' : addDays(D.updated, -Number(S.range));
  function pool(o) {
    o = o || {};
    const f = o.since !== undefined ? o.since : since();
    const u = o.until || '9999';
    const chs = o.channels || OWN;
    return D.items.filter(it => chs.includes(it.c) && it.t !== '스토리' && (!f || it.d >= f) && it.d <= u && (o.ads || S.ads || !it.ad) && (!o.g || it.g === o.g) && (!o.gs || it.s === o.gs));
  }
  function groupBy(L, key) {
    const g = {};
    L.forEach(it => { const k = typeof key === 'function' ? key(it) : it[key]; (g[k] = g[k] || []).push(it); });
    return Object.entries(g).map(([k, arr]) => ({ k, n: arr.length, idx: median(arr.filter(it => !young(it)).map(ratio)), few: arr.length < MIN_N, v: median(arr.map(mainVal)), q: median(arr.map(quality)), hit: hitRate(arr), arr }));
  }

  // ───────── 공통 조각 ─────────
  const secOpen = (h, p, right) => '<div class="gap"></div><section class="sec"><div class="sh"><div><h2>' + h + '</h2>' + (p ? '<p>' + p + '</p>' : '') + '</div>' + (right || '') + '</div>';
  const secClose = '</section>';
  const mName = it => mainM(it.c) === 1 ? '좋아요' : '조회';
  // 올린 날: 오늘 · 어제 · N일 전(30일까지) · 그 뒤로는 날짜
  // 2026-11-08 담당자 「ㅇㅇ일 전 올림에서 올림은 빼도」: 오늘 · 어제 · N일 전 · 26.09.14
  const whenTxt = d => { const a = daysBetween(d, D.updated); return a <= 0 ? '오늘' : a === 1 ? '어제' : a <= 30 ? a + '일 전' : dot(d); };
  // 게시물 목록도 홈 시안 2 한 모양(hmRow): 윗줄 제목 + 평소 대비, 아랫줄 채널 · 형식 · 올린 날(+ 보관 후보 같은 알림) + 조회. 분류·제작 같은 칩은 마우스를 올리면(title) 보임
  const tagTxt = h => h.replace(/<[^>]+>/g, '').trim();
  // opt.rank: 높은 순으로 줄 세운 목록(잘 된 순·조회 많은 순 등)만 사진 위 순위 숫자(2026-11-08 「이번주 잘된 순, 역대 조회수 순 이런 유형에만」)
  function rankRows(L, opt) {
    opt = opt || {};
    return L.map((it, i) => {
      const r = it.ad ? null : ratio(it);
      const yg = !it.ad && r != null && young(it);
      // 기록이 없어 조회 0으로 고정된 예전 게시물(인스타 자동 수집 전·엑셀 기록)은 0 대신 「–」
      const mv = mainVal(it), mvTxt = (it.x || frozen(it)) && !mv ? '<span class="mu" title="조회 기록 없음">–</span>' : fmtK(mv);
      // 2026-11-01 「가독성」: 올린 지 얼마 안 된 게시물은 「모으는 중」 대신 같은 나이 게시물 대비(첫날·5일간 조회) — 비교 자료가 없을 때만 「모으는 중」
      const pc = yg ? paceOf(it) : null, pr = pc && !pc.base ? pc.r : null;
      const v = it.ad ? '광고' : it.hid ? '비공개로 보임' : r == null ? '' : yg ? (pr != null ? vsP(pr) : '모으는 중') : vsP(r);
      const vc = it.ad || it.hid || (yg && pr == null) ? 'mu' : xCls(yg ? pr : r);
      const warn = [archTag(it), susTag(it), hidTag(it)].map(tagTxt).filter(x => x && x !== v);
      const tip = [glab(it), it.p, ...[tyTag(it), adtag(it), coTag(it), aiTag(it), credTag(it), histTag(it), archTag(it), susTag(it)].map(tagTxt)].filter(Boolean).join(' · ') + (yg ? ' · 올린 지 ' + AGE_MIN + '일이 안 돼 조회가 아직 쌓이는 중' + (pr != null ? ' · 오른쪽 값 = ' + agName(pc.e) + ' 조회 ' + vsTxt(pr) + ', ' + paceTip(pc) : '') : '');
      const ty = typeShort(it.t);
      // 순위 탭(2026-10-24): opt.top이 있으면 오른쪽 위 = 그 탭이 줄 세운 값, 평소 대비는 오른쪽 아래(색만 유지)
      const vsLow = v ? '<b class="' + vc + '">' + (r != null && !yg && !it.ad && !it.hid ? vsTxt(r) : yg && pr != null ? agName(pc.e) + ' ' + vsP(pr) : v) + '</b>' : '';
      const top = opt.top ? opt.top(it, mvTxt) : null;
      return hmRow({ tag: 'li', cls: 'hm-rk', attr: 'tabindex="0" data-i="' + i + '"', tip, thumb: opt.thumb === 0 ? '' : ovImg(it, 'hm-th ov-th', opt.rank ? (opt.rankOf ? opt.rankOf(i) : i + 1) : 0), c: it.c, t: esc(title(it.n)), v: top != null ? top : v, vc: top != null ? '' : vc,
        // 경고(보관 후보 등)를 앞에 — 끝에 두면 휴대폰에서 「보…」로 잘림(2026-11-01)
        m: [...(opt.pre && opt.pre(it) ? [opt.pre(it)] : []), ...warn.map(w => '<span class="down">' + esc(w) + '</span>'), '<span title="' + esc(dot(it.d)) + '">' + whenTxt(it.d) + '</span>', ty ? esc(ty) : ''].filter(Boolean).join(' · '),
        r: opt.right ? opt.right(it) : top != null ? vsLow : mName(it) + ' <span class="num">' + mvTxt + '</span>' });
    }).join('') || '<li class="empty">조건에 맞는 콘텐츠가 없어요.</li>';
  }
  function wireRank(el, L) {
    if (!el) return;
    el.querySelectorAll('.rk, .hm-rk').forEach(li => {
      const go = () => openDetail(L[+li.dataset.i]);
      li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  }
  // 순위 정렬: 표본 적음·계산 불가 그룹은 맨 아래
  const rankIdx = r => (r.idx == null || r.few || (r.n != null && r.n < MIN_N)) ? -Infinity : r.idx;
  const byIdx = (a, b) => { const x = rankIdx(a), y = rankIdx(b); return x === y ? (b.n || 0) - (a.n || 0) : y - x; };
  const subN = r => r.n + '개' + (r.hit == null ? '' : ' · 히트율 ' + pct0(r.hit)); // 막대 아랫줄: 「5개 · 잘 된 60%」
  function bars(el, rows, fmtSub, onClick) {
    const box = $(el); if (!box) return;
    const mx = Math.min(4, Math.max(2, ...rows.map(r => r.idx || 0)));
    box.innerHTML = rows.map(r => {
      const na = r.idx == null, few = na || r.few || (r.n != null && r.n < MIN_N);
      // ±3% 이내는 회색(비슷해요), 막대 면은 글자용보다 밝은 주황(--down-bar)
      const d = na ? 0 : r.idx - 1, k = few ? 'mu' : xCls(r.idx), col = few ? css('--line') : k === 'up' ? css('--up') : k === 'down' ? css('--down-bar') : css('--muted') + '88';
      return '<button class="br' + (few ? ' few' : '') + '" type="button" data-k="' + esc(r.k) + '"><span class="l">' + esc(r.k) + '<small>' + fmtSub(r) + '</small></span>' +
        '<span class="tr"><i style="width:' + (na ? 0 : Math.min(100, r.idx / mx * 100)) + '%;background:' + col + '"></i><span class="mid" style="left:' + (1 / mx * 100) + '%"></span></span>' +
        '<span class="v num ' + k + '"' + (few && !na ? ' title="게시물 ' + MIN_N + '개 미만 · 참고용"' : '') + '>' + (na ? '–' : vsP(r.idx)) + (few && !na ? '<em>참고용</em>' : '') + '</span></button>';
    }).join('') || '<div class="empty">데이터가 없어요.</div>';
    if (onClick) box.querySelectorAll('.br').forEach(b => b.addEventListener('click', () => onClick(b.dataset.k)));
  }

  // ───────── 탭·컨트롤 ─────────
  const rangeLabel = () => (RANGES.find(r => r[0] === S.range) || [0, ({ '182': '6달', '1095': '3년' })[S.range] || S.range + '일'])[1];
  const periodPhrase = () => S.range === 'all' ? '전체 기간' : '최근 ' + rangeLabel();
  const rangeOn = () => S.ch !== '블로그' && ({ brief: false, strategy: true, maker: S.ch !== '타 대학', season: false, ads: false, explore: true, hall: false, export: false })[S.view];
  function buildChrome() {
    // 왼쪽 위 제목: 홈(전체)으로 돌아가며 새로고침(최신 데이터 다시 받기)
    if ($('brandHome') && !$('brandHome').__w) { $('brandHome').__w = 1; $('brandHome').addEventListener('click', e => { e.preventDefault(); S.view = 'brief'; S.ch = '전체'; save(); location.reload(); }); }
    // 위 탭 로고 + 이름(2026-12-07 「로고 타이틀」·캡처 지시, 앞서 배포한 로고만 E안을 바꿈): 인스타·유튜브·블로그·hong은 로고 + 이름, 타 대학은 학교 건물 아이콘 + 이름, 전체는 글자
    const UNI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5"/><path d="M5.5 10.5v7M10 10.5v7M14 10.5v7M18.5 10.5v7"/><path d="M3.5 20h17"/></svg>';
    const tl = t => { const svg = t === '블로그' ? BLOGO.nb : t === '타 대학' ? UNI : LOGO[t]; return svg ? '<span class="lgo tlg" aria-hidden="true">' + svg + '</span>' : ''; };
    $('tabs').innerHTML = TABS.map(t => { const nm = t === 'hong._.video' ? 'hong' : t === '인스타그램' ? '인스타' : t, lo = tl(t);
      return '<button class="tt' + (lo ? ' t-lg' : '') + '" role="tab" type="button" data-t="' + esc(t) + '">' + lo + esc(nm) + '</button>'; }).join('');
    $('tabs').querySelectorAll('.tt').forEach(b => b.addEventListener('click', () => {
      S.ch = b.dataset.t; S.g = null; S.mx = null; S.person = null; S.rankShown = 10; S.tblShown = 30; CS.sel = null;
      if (E && S.ch !== '블로그') { E.chs = S.ch === '전체' ? OWN.slice() : S.ch === '타 대학' ? benchNames() : [S.ch]; E.types = []; xsave(); }
      render(); window.scrollTo({ top: 0 });
    }));
    $('bnav').innerHTML = '<div class="in">' + VIEWS.map(([k, l]) => '<button type="button" data-v="' + k + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + '</svg><span>' + l + '</span></button>').join('') + '</div>';
    $('arcTg').addEventListener('click', () => {
      S.arcAll = !S.arcAll; CS.sel = null; D = arcCut(JSON.parse(RAW));
      [BASE, MSTART, AGB, RB, RXB, TD_RX].forEach(o => Object.keys(o).forEach(k => { delete o[k]; }));
      prep(); if (TD.d) tdLive(TD.d); const y = window.scrollY; render(); window.scrollTo(0, y);
      toast(S.arcAll ? '보관한 게시물 ' + D.arcN + '개까지 넣어 보여줘요' : '보관한 게시물 ' + D.arcN + '개를 빼고 보여줘요');
    });
    $('adTg').addEventListener('click', () => { S.ads = !S.ads; CS.sel = null; render(); toast(S.ads ? '광고 영상까지 포함해서 보여줘요' : '광고 영상을 빼고 보여줘요'); });
    $('bnav').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.view = b.dataset.v; if (S.ch === '블로그') S.ch = '전체'; S.g = null; S.mx = null; S.person = null; S.rankShown = 10; S.tblShown = 30; render(); window.scrollTo({ top: 0 }); }));
  }
  function syncChrome() {
    $('tabs').querySelectorAll('.tt').forEach(b => b.setAttribute('aria-selected', b.dataset.t === S.ch));
    $('bnav').querySelectorAll('button').forEach(b => { if (b.dataset.v === S.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('st1').textContent = md2(D.updated) + ' 기준'; $('st1').title = mdLabel(D.updated) + ' 기록 기준';
    $('st1').className = 'live';
    // 2026-12-13 홈 시안 ①: 언제 값인지 — 기록 시각(하루 4번). 오늘 칸 시각은 옆 ↻ 버튼에 있음
    const bt0 = /^\d{4}-\d\d-\d\d (\d\d?:\d\d)/.exec(String(D.built || ''));
    $('st2').textContent = bt0 ? '기록 ' + bt0[1] + ' · 하루 4번' : weekly() ? '지난 기록 ' + md2(D.dates[D.dates.length - 2]) : '매주 월요일 7시 기록'; $('st2').title = weekly() ? '증가는 ' + mdLabel(D.dates[D.dates.length - 2]) + ' → ' + mdLabel(D.updated) + ' 기록 사이 값이에요' : '';
    // 2026-12-06 광고 탭: 「지난 기록」은 게시물 주간 기록이라 광고와 무관 → 광고 숫자가 어디까지인지(매일 아침 전날까지)
    if (S.view === 'ads') { const y = addDays(new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }), -1); $('st2').textContent = '광고비는 ' + md2(y) + '(' + '일월화수목금토'[new Date(y + 'T00:00:00Z').getUTCDay()] + ')까지'; $('st2').title = '광고 숫자는 매일 아침 전날까지 들어와요'; }
    if (!TABS.includes(S.ch)) S.ch = '전체';
    $('rangeSeg').hidden = !rangeOn();
    $('rangeNote').hidden = !(rangeOn() && S.range === '7');
    const adOn = !['season', 'export', 'ads', 'hall'].includes(S.view) && S.ch !== '타 대학' && S.ch !== 'hong._.video' && (S.ch !== '인스타그램' || D.items.some(it => it.c === '인스타그램' && it.ad));
    $('adTg').hidden = !adOn || S.ch === '블로그';
    $('arcTg').hidden = S.ch === '블로그' || !(D.arcN > 0) || ['ads', 'export'].includes(S.view) || S.ch === '유튜브' || S.ch === '타 대학';
    $('arcTg').setAttribute('aria-pressed', S.arcAll);
    $('arcTg').title = (S.arcAll ? '보관한 게시물 ' + D.arcN + '개까지 넣은 실제 값' : '보관한 게시물 ' + D.arcN + '개는 빼고 보는 중') + ' · 게시물로 계산하는 값(목록·개수·판정·KPI)에 적용 · 계정 조회 합계(늘어난 조회)와 팔로워에는 적용 안 됨';
    $('adTg').setAttribute('aria-pressed', S.ads);
    $('adTg').textContent = '광고 포함'; $('adTg').title = (S.ads ? '광고 영상까지 포함해서 보는 중' : '광고 영상은 빼고 보는 중') + ' · 게시물 목록·개수에 적용 · 히트율·평소 대비·늘어난 조회(계정 합계)·홈 지난 7일 요약·KPI는 늘 광고 제외';
    $('rangeSeg').innerHTML = RANGES.map(([v, l]) => '<button type="button" data-v="' + v + '" aria-pressed="' + (S.range === v) + '">' + l + '</button>').join('');
    $('rangeSeg').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.range = b.dataset.v; S.rankShown = 10; S.mx = null; render(); }));
  }
  // 원본 수집 시작일 — 이전 게시물은 데이터가 없거나(인스타) 그 이후 수치만 있음(유튜브)
  const covFrom = ch => (D.coverage || {})[ch] || null;
  // 인스타 과거 기록(「인스타_과거기록」 탭) — 자동 수집 시작 전 게시물
  const IG_AUTO = '2024-12-27';
  const histOf = ch => (D.hist && D.hist[ch] && D.hist[ch].n) ? D.hist[ch] : null;
  const histNote = () => '인스타 ' + dot(IG_AUTO) + ' 이전은 엑셀 기록 · 2020~22년과 23년 7~12월은 조회 기록 없음';
  function covNote(chs, from) {
    const o = [];
    chs.forEach(ch => { const c = covFrom(ch); if (c && from < c) o.push(ch === '유튜브' ? '유튜브는 ' + dot(c) + ' 이후 조회만 셈' : ch === '인스타그램' ? '인스타는 ' + dot(c) + (histOf(ch) ? ' 이후 게시물만 있음' : ' 이후 게시물만 수집') : ''); });
    if (chs.includes('인스타그램') && histOf('인스타그램') && from < IG_AUTO) o.push(histNote());
    return o.filter(Boolean).join(' · ');
  }
  const adWord = () => S.ads ? '광고 포함' : '광고 제외';
  const viewChannels = () => S.ch === '전체' ? OWN : S.ch === '타 대학' ? benchNames() : [S.ch];
  const scopeLabel = () => S.ch === '전체' ? '우리 채널 전체' : S.ch === '타 대학' ? '타 대학' : chName(S.ch);
  const msgView = (h, p, btn) => { $('view').innerHTML = '<section class="sec"><div class="wait"><b>' + h + '</b><br>' + p + (btn ? '<div style="margin-top:12px"><button type="button" class="btn pri" id="msgBtn">' + btn[0] + '</button></div>' : '') + '</div></section>'; if (btn) $('msgBtn').addEventListener('click', btn[1]); };

  // ═════════ 1. 브리핑 ═════════
  function acctLatest(ch) {
    const a = (D.acct || []).filter(x => x.ch === ch).sort((x, y) => x.d < y.d ? -1 : 1);
    return { cur: a[a.length - 1], prev: a[a.length - 2] };
  }
  // ───────── 홈 「개요」(2026-10-24 스튜디오형: 유튜브 스튜디오 분석 + 인스타 인사이트 문법) ─────────
  // 한 문장 → 지표 탭(조회·팔로워·올린 게시물, 누르면 아래 막대가 그 지표로) → 채널 비중 → 인기 콘텐츠(썸네일) → 인스타 격자
  // 「전체」는 팔로워 대신 인스타 공유율(s, KPI), 채널 탭은 그 채널 팔로워(f) 그대로
  const OV_M = [['v', '조회수'], ['s', '인스타 공유율'], ['f', '팔로워'], ['n', '올린 게시물']];
  // 사진: 유튜브 = i.ytimg.com, 인스타·hong = 「오늘」 응답의 thumbs(메타 CDN, 브라우저에서 instagram.com 주소는 막힘). hong은 주소가 없어 게시일 ±1일 + 캡션 앞부분으로 맞춤
  // 2026-11-07 「유튜브 썸네일은 옆에 검정칸」: mqdefault는 16:9라 세로 영상 양옆이 채워짐. 쇼츠가 될 수 있는 3분 이하는 세로 원본 oardefault → oar2 → mqdefault 순서. 없는 주소는 404지만 120×90 회색 그림을 함께 줘서 onerror가 안 뜨므로 onload에서 가로 그림이면 다음 주소로
  const ytShortish = t => t === '1분 이하' || t === '1~3분';
  // 깜빡임(2026-11-08 담당자 「사진이 하나씩 깜빡이지?」): 회색 대체 그림 → 다음 주소로 바꾸는 사이 회색이 한 번씩 보였음.
  // 세로 썸네일 후보 주소(oardefault·oar2)만 맞는 그림이 뜰 때까지 숨겨 두고(CSS, 맞으면 class ok), 영상마다 찾은 주소를 기억해 다시 그릴 땐 바로 그 주소로(YT_OK)
  const YT_OK = {};
  const ytThumb = (id, shortish) => YT_OK[id] || 'https://i.ytimg.com/vi/' + id + (shortish ? '/oardefault.jpg' : '/mqdefault.jpg');
  window.__ytFb = (im, bad) => {
    const next = /\/oardefault\.jpg/.test(im.src) ? '/oar2.jpg' : /\/oar2\.jpg/.test(im.src) ? '/mqdefault.jpg' : '';
    if (next && (bad || im.naturalWidth > im.naturalHeight)) { im.classList.add('wt'); im.src = im.src.replace(/\/oar(default|2)\.jpg/, next); return; }
    if (bad) { im.remove(); return; }
    const m = /i\.ytimg\.com\/vi\/([\w-]{11})\//.exec(im.src); if (m) YT_OK[m[1]] = im.src;
    im.classList.remove('wt'); im.classList.add('ok');
  };
  const IMG_ERR = 'onload="__ytFb(this)" onerror="__ytFb(this,1)"';
  const ovKey = t => String(t || '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 10);
  // 저장해 둔 썸네일(2026-12-03 담당자 「역대 썸네일 다 보여줘」): th.json = [코드, 게시일, 캡션 글자키, 채널 0=인스타 1=hong], 사진은 th/<코드>.jpg(짧은 변 200px).
  // 메타 사진 주소는 최근 30개만·며칠 뒤 만료라, PC(_도구/scripts/썸네일/thumbs.py)가 모든 게시물 사진을 받아 저장소에 넣음. 있으면 이것 먼저, 없으면 「오늘」의 thumbs
  let TH = null, TH_BY = {};
  const TH_CH = ['인스타그램', 'hong._.video'];
  const thReady = fetch('th.json').then(r => r.ok ? r.json() : []).catch(() => []).then(a => { TH = Array.isArray(a) ? a : []; TH.forEach(x => { TH_BY[x[0]] = x; }); });
  const thFind = it => {
    if (!TH || !TH.length) return '';
    let r = it.u ? TH_BY[igCode(it.u)] : null;
    if (!r) { const k = ovKey(it.n); if (k.length >= 4) r = TH.find(x => TH_CH[x[3]] === it.c && Math.abs(daysBetween(x[1], it.d)) <= 1 && x[2].length >= 4 && x[2].slice(0, k.length) === k.slice(0, x[2].length)); }
    return r ? 'th/' + r[0] + '.jpg' : '';
  };
  const ovThumb = it => {
    if (it.c === '유튜브') return ytId(it.u) ? ytThumb(ytId(it.u), ytShortish(it.t)) : '';
    // 선명한 메타 원본(최근 게시물)이 먼저, 저장해 둔 작은 썸네일(th/, 짧은 변 200px)은 원본이 없는 옛 게시물에만(2026-12-03 담당자 「화질이 깨지네」)
    const T = (TD.d && TD.d.thumbs) || [];
    if (it.u) { const r = T.find(x => x[0] === igCode(it.u)); if (r) return r[3]; }
    const k = ovKey(it.n), r = k.length >= 4 && T.find(x => x[4] === it.c && Math.abs(daysBetween(x[1], it.d)) <= 1 && ovKey(x[2]).slice(0, k.length) === k.slice(0, ovKey(x[2]).length));
    return r ? r[3] : (TD.d && TD.d.thumbs) || Math.abs(daysBetween(it.d, D.updated)) > 90 ? thFind(it) : '';
  };
  const needThumbs = again => { if (TD.d && TD.d.thumbs) return; if (needThumbs.w) return; needThumbs.w = 1; loadToday(false).then(() => { needThumbs.w = 0; if (TD.d && TD.d.thumbs) again(); }, () => { needThumbs.w = 0; }); };
  const OV_WAIT = [];
  const ovFill = () => document.querySelectorAll('[data-ovw]').forEach(el => { const it = OV_WAIT[+el.dataset.ovw], u = it && ovThumb(it); if (!u && !(TH && TD.d && TD.d.thumbs)) return; el.removeAttribute('data-ovw'); if (u) el.insertAdjacentHTML('afterbegin', '<img loading="lazy" alt="" src="' + esc(u) + '" ' + IMG_ERR + '>'); });
  // 지금 광고 중(2026-12-13 담당자 「현재 광고가 붙은 콘텐츠는 썸네일, 타이틀 앞부분에 표시」): 광고 매핑(it.ad)의 캠페인 중 지금 켜진 것이 있으면.
  // 메타 = API 상태 active이고 종료일이 없거나 이틀 안 지남(광고 탭 「지금 집행 중」과 같은 기준), 구글 = 「구글애즈 캠페인」 켜짐·기간 안
  const adNowSet = () => { const A = D && D.ads; if (!A) return null; if (adNowSet.a === A) return adNowSet.s;
    const td = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }), d2 = addDays(td, -2), s = new Set();
    (A.meta || []).forEach(c => { const e = /^\d{4}-\d{2}-\d{2}$/.test(c.end || '') ? c.end : ''; if (c.st === 'active' && (!e || e >= d2)) s.add(c.n); });
    (A.live || []).forEach(c => { if (c.st === 'ENABLED' && c.sv !== 'ENDED' && c.from <= td && (!c.to || c.to >= '2037' || c.to >= td)) s.add(c.n); });
    adNowSet.a = A; adNowSet.s = s; return s; };
  const adNow = it => { if (!it || !it.ad) return false; const s = adNowSet(); return !!s && (it.ad.mk || []).concat(it.ad.k || []).some(n => s.has(n)); };
  const AD_TAG = '<i class="ad-tg" title="지금 광고 집행 중">광고</i>';
  const ovImg = (it, cls, rk) => { const u = ovThumb(it), wait = !u && it.c !== '유튜브' && !(TH && TD.d && TD.d.thumbs);
    if (wait && !TH) thReady.then(() => setTimeout(ovFill, 0));
    if (wait) needThumbs(() => setTimeout(ovFill, 0));
    return '<span class="' + cls + '" style="--c:' + chColor(it.c) + '" aria-hidden="true"' + (wait ? ' data-ovw="' + (OV_WAIT.push(it) - 1) + '"' : '') + '>' + (u ? '<img loading="lazy" alt="" src="' + esc(u) + '" ' + IMG_ERR + '>' : '') + '<b>' + esc(chName(it.c)) + '</b>' + (rk ? '<span class="ov-rk num' + (rk === 1 ? ' r1' : '') + '">' + rk + '</span>' : '') + (adNow(it) ? '<i class="ad-th">AD</i>' : '') + '</span>'; };
  const dayLab = d => (+d.slice(8, 10)) + '일';
  const fmtM = v => v == null ? '–' : Math.abs(v) >= 1e4 ? (Math.round(v / 1e3) / 10) + '만' : fmt(v);
  function ovModel(chs) {
    const end = D.updated, s7 = addDays(end, -7), s14 = addDays(end, -14);
    // 조회: 「일별 합계」 기록일 사이 늘어난 값(기록이 빈 날은 앞 기록일부터 묶음)
    const rows = (D.daily || []).filter(r => chs.includes(r[1])), by = {};
    rows.forEach(r => { (by[r[0]] = by[r[0]] || {})[r[1]] = r; });
    const okc = chs.filter(c => rows.some(r => r[1] === c)), ds = Object.keys(by).sort().filter(d => okc.every(c => by[d][c] && by[d][c][3] != null));
    const inc = [];
    for (let i = 1; i < ds.length; i++) { const a = ds[i - 1], b = ds[i], per = okc.map(c => Math.max(0, by[b][c][3] - by[a][c][3])); inc.push({ a, b, v: sum(per), per }); }
    const cur = inc.filter(x => x.b > s7), prev = inc.filter(x => x.b > s14 && x.b <= s7);
    const vCur = cur.length ? sum(cur.map(x => x.v)) : null, vPrev = prev.length ? sum(prev.map(x => x.v)) : null;
    const share = okc.map((c, j) => ({ c, v: sum(cur.map(x => x.per[j])) })).sort((a, b) => b.v - a.v);
    // 팔로워: 계정 기록이 있는 채널의 7일 변화. 여러 계정을 더하면 실제 팔로워와 달라 보여서 인스타가 있으면 인스타만(2026-10-30 「현재 팔로워랑 달라」)
    const fc0 = chs.filter(c => (D.fol || []).some(r => r[1] === c)), fc = fc0.includes('인스타그램') ? ['인스타그램'] : fc0, F = {};
    (D.fol || []).filter(r => fc.includes(r[1])).forEach(r => { (F[r[1]] = F[r[1]] || {})[r[0]] = r[2]; });
    const fAt = (c, d) => { const k = Object.keys(F[c] || {}).filter(x => x <= d).sort().pop(); return k ? F[c][k] : null; };
    const fFrom = (c, d) => { const v = fAt(c, d); if (v != null) return v; const k = Object.keys(F[c] || {}).filter(x => x > d).sort()[0]; return k ? F[c][k] : null; };
    const fNow = fc.length ? sum(fc.map(c => fAt(c, end))) : null, fWas = fc.length && fc.every(c => fFrom(c, s7) != null) ? sum(fc.map(c => fFrom(c, s7))) : null;
    const fDays = [];
    for (let k = 6; k >= 0; k--) { const d = addDays(end, -k), a = fc.map(c => [fAt(c, d), fAt(c, addDays(d, -1))]); fDays.push({ d, v: fc.length && a.every(x => x[0] != null && x[1] != null) ? sum(a.map(x => x[0] - x[1])) : null }); }
    // 올린 게시물: 7일 · 앞선 8주 주 평균
    const P = D.items.filter(it => chs.includes(it.c) && it.t !== '스토리' && !it.ad && !it.hid);
    const posts = P.filter(it => it.d > s7 && it.d <= end), avg8 = P.filter(it => it.d > addDays(s7, -56) && it.d <= s7).length / 8;
    const nDays = [];
    for (let k = 6; k >= 0; k--) { const d = addDays(end, -k); nDays.push({ d, v: posts.filter(it => it.d === d).length, cs: chOrder(posts.filter(it => it.d === d)) }); }
    // 인기 콘텐츠: 7일 전 기록 이후 늘어난 조회(그 뒤 올린 건 전부)
    const i0 = D.dates.map((d, i) => d <= s7 ? i : -1).filter(i => i >= 0).pop();
    const vAt = (it, i) => { if (i == null || i < 0) return 0; for (let k = i; k >= 0; k--) { const h = it.h[k]; if (h && h[mainM(it.c)] != null) return h[mainM(it.c)]; } return 0; };
    // 7일 전 기록이 없는 예전 게시물은 뺌(기록 전 값을 0으로 보면 누적 조회 전체가 「늘어난 조회」가 됨)
    const has0 = it => i0 != null && it.h[i0] && it.h[i0][mainM(it.c)] != null;
    const top = P.filter(it => it.h && (it.d > s7 || has0(it))).map(it => ({ it, g: vAt(it, D.dates.length - 1) - (it.d > s7 ? 0 : vAt(it, i0)) })).filter(x => x.g > 0).sort((a, b) => b.g - a.g);
    // 좋아요·댓글·공유·저장도 같은 방법으로 7일 늘어난 값(2026-11-09 「최근 게시물에 있는 기능 목록」을 여기로)
    const jAt = (it, i, j) => { if (i == null || i < 0) return 0; for (let k = i; k >= 0; k--) { const h = it.h[k]; if (h && h[j] != null) return h[j]; } return 0; };
    const gain = (it, j) => jAt(it, D.dates.length - 1, j) - (it.d > s7 ? 0 : jAt(it, i0, j));
    // 인스타 공유율(2026-11-08 「전체 메인에 팔로워가 맞나」 → 관찰 지표 대신 KPI): 전략 KPI와 같은 정의 = 게시물마다 공유 ÷ 도달(도달 300 이상, 이벤트 뺌)의 중간값, 목표 1.0%
    // 지난 7일 올린 게시물 vs 그 앞 7일 올린 게시물. 막 올린 게시물도 공유·도달이 함께 늘어 비율은 크게 안 흔들림
    const igS = chs.includes('인스타그램') ? P.filter(it => it.c === '인스타그램' && it.tg !== '이벤트') : [];
    const sRows = igS.filter(it => it.d > s7 && it.d <= end).map(it => ({ it, d: it.d, v: k7Rate(it, 3) })).filter(x => x.v != null).sort((a, b) => a.d < b.d ? -1 : 1);
    const sCur = median(sRows.map(x => x.v)), sPrev = median(igS.filter(it => it.d > s14 && it.d <= s7).map(it => k7Rate(it, 3)));
    return { okc, cur, vCur, vPrev, share, fNow, fWas, fDays, fc, posts, avg8, nDays, top, gain, P, sRows, sCur, sPrev, sOn: S.ch === '전체' && igS.length > 0 };
  }
  function ovHtml(chs) {
    if (!chs.some(c => OWN.includes(c))) return '';
    const M = ovModel(chs), m = OV_M.some(x => x[0] === S.ovM) && (S.ovM !== 'f' || (!M.sOn && M.fc.length)) && (S.ovM !== 's' || M.sOn) ? S.ovM : 'v', scope = S.ch === '전체' ? '공식 채널' : chName(S.ch);
    const vd = M.vCur == null || !M.vPrev ? null : M.vCur / M.vPrev - 1, fd = M.fNow != null && M.fWas != null ? M.fNow - M.fWas : null;
    const best = M.top[0];
    const lead = M.vCur == null ? '지난 7일 조회 기록이 아직 없어요' : '지난 7일 동안 ' + scope + ' 조회수가 ' + fmtM(M.vCur) + ' 회 늘었어요';
    const sub = [vd == null ? '' : '지난주 ' + fmtM(M.vPrev) + ' 회' + (Math.abs(vd) < 0.03 ? '와 비슷해요' : '보다 ' + Math.round(Math.abs(vd) * 100) + '% ' + (vd > 0 ? '많아요' : '적어요')),
      best ? '가장 많이 본 건 <em class="nm">' + esc(title(best.it.n)) + '</em>, ' + fmtK(best.g) + ' 회예요' : ''].filter(Boolean).join('. ');
    const tab = (k, lab, val, d) => '<button type="button" class="ov-t" data-m="' + k + '" aria-pressed="' + (k === m) + '"><small>' + lab + '</small><b class="num">' + val + '</b>' + d + '</button>';
    const vdT = vd == null ? '<i class="mu">비교 전</i>' : '<i class="' + (Math.abs(vd) < 0.03 ? 'mu' : vd > 0 ? 'up arr' : 'down arr dn') + '">' + Math.round(Math.abs(vd) * 100) + '%</i>';
    const fdT = fd == null ? '<i class="mu">비교 전</i>' : '<i class="' + (fd === 0 ? 'mu' : fd > 0 ? 'up arr' : 'down arr dn') + '">' + (fd === 0 ? '변화 없음' : fmt(Math.abs(fd)) + '명') + '</i>';
    const sd = M.sCur != null && M.sPrev != null ? M.sCur - M.sPrev : null;
    const sdT = M.sRows.length && M.sRows.length < 3 ? '<i class="mu">게시물 ' + M.sRows.length + '개뿐</i>' : sd == null ? '<i class="mu">' + (M.sCur == null ? '자료 없음' : '비교 전') + '</i>' : '<i class="' + (Math.abs(sd) < 0.0005 ? 'mu' : sd > 0 ? 'up arr' : 'down arr dn') + '">' + (Math.abs(sd) < 0.0005 ? '비슷해요' : (Math.round(Math.abs(sd) * 1000) / 10) + '%p') + '</i>';
    const tabs = '<div class="ov-ts" role="group" aria-label="지표 고르기">' + tab('v', '조회수', fmtM(M.vCur), vdT) +
      (M.sOn ? tab('s', '인스타 공유율', M.sCur == null ? '–' : pctA(M.sCur), sdT) : M.fc.length ? tab('f', M.fc.length > 1 ? '팔로워' : chName(M.fc[0]) + ' 팔로워', M.fNow == null ? '–' : fmt(M.fNow), fdT) : '') +
      tab('n', '올린 게시물', M.posts.length + '개', '<i class="mu">평소 주 ' + (Math.round(M.avg8 * 10) / 10) + '개</i>') + '</div>';
    // 막대: 고른 지표 하나, 한 가지 색. 기록이 며칠 묶인 막대는 연하게
    // 조회: 채널이 둘 이상이면 막대를 채널 색으로 쌓고, 「어디서 봤나」 범례를 막대 바로 아래에 붙임(2026-11-08 「이 두개는 합칠 수 있을 거 같지 않아?」)
    const tot = sum(M.share.map(x => x.v)), stk = m === 'v' && M.share.length > 1 && tot > 0;
    const B = m === 'v' ? M.cur.map(x => ({ lab: daysBetween(x.a, x.b) > 1 ? (+addDays(x.a, 1).slice(8, 10)) + '~' + dayLab(x.b) : dayLab(x.b), v: x.v, wide: daysBetween(x.a, x.b) > 1,
      seg: stk ? M.share.map(s => ({ c: s.c, v: x.per[M.okc.indexOf(s.c)] || 0 })).filter(s => s.v > 0) : null }))
      : (m === 's' ? M.sRows : m === 'f' ? M.fDays : M.nDays).map(x => ({ lab: dayLab(x.d), v: x.v, cs: x.cs }));
    const mx = Math.max(m === 's' ? KPI_D20.share : 1, ...B.map(x => Math.abs(x.v || 0))); // 공유율은 1 미만이라 바닥값 대신 목표(1.0%)
    const sign = v => m === 'f' && v > 0 ? '+' : v < 0 ? '−' : '';
    const bTxt = v => m === 's' ? pctA(v) : sign(v) + fmtK(Math.abs(v));
    const bars = B.length ? '<div class="ov-ch" role="img" aria-label="' + esc(OV_M.find(x => x[0] === m)[1] + ' 날짜별: ' + B.map(x => x.lab + ' ' + (x.v == null ? '기록 없음' : bTxt(x.v))).join(', ')) + '"><div class="ov-cols" style="--n:' + B.length + '">' +
      B.map(x => x.seg && x.seg.length ? '<span><b class="num">' + bTxt(x.v) + '</b><i class="cells ov-stk' + (x.wide ? ' wide' : '') + '" style="height:' + Math.max(2, x.v / mx * 100).toFixed(1) + '%">' +
        x.seg.map(s => '<u style="flex-grow:' + s.v + ';background:' + chColor(s.c) + '"></u>').join('') + '</i><small>' + x.lab + '</small></span>' :
        '<span><b class="num">' + (x.v == null ? '' : bTxt(x.v)) + '</b><i class="' + (x.wide ? 'wide' : x.v < 0 ? 'dn' : '') + (m === 'n' && x.v > 0 && chs.length > 1 && x.cs ? ' cells' : '') + '" style="height:' + (x.v == null ? 0 : Math.max(2, Math.abs(x.v) / mx * 100)).toFixed(1) + '%' + (m === 'n' && x.v > 0 && !(chs.length > 1 && x.cs) ? ';--c-u:var(--jj);' + unitBg(x.v, 'top') : '') + '">' + (m === 'n' && x.v > 0 && chs.length > 1 && x.cs ? x.cs.map(c => '<u style="background:' + (Array.isArray(c) ? 'linear-gradient(to right,' + chColor(c[0]) + ' 50%,' + chColor(c[1]) + ' 50%)' : chColor(c)) + '"></u>').join('') : '') + '</i><small>' + x.lab + '</small></span>').join('') + '</div></div>' +
      // 채널 비중 한 줄 막대(2026-11-08 「인스타 유튜브 비율 수치도 한줄짜리 그래프로」): 범례 위에 7일 조회 증가 비중을 채널 색으로 이어 붙임
      (stk ? '<div class="ov-sh ov-sh-in" role="img" aria-label="' + esc('지난 7일 조회 증가 채널별 비중: ' + M.share.map(x => chName(x.c) + ' ' + pct0(x.v / tot)).join(', ')) + '">' + M.share.filter(x => x.v > 0).map(x => '<i style="width:' + (x.v / tot * 100).toFixed(1) + '%;background:' + chColor(x.c) + '" title="' + esc(chName(x.c) + ' ' + pct0(x.v / tot)) + '"></i>').join('') + '</div>' : '') +
      (stk ? '<div class="ov-lg ov-lg-in">' + M.share.map(x => '<div><i style="background:' + chColor(x.c) + '"></i><span>' + esc(chName(x.c)) + '</span><b class="num">' + fmtM(x.v) + '</b><span class="mu">' + pct0(x.v / tot) + '</span></div>').join('') + '</div>' : '') +
      '<p class="note">' + (m === 'v' ? '하루에 늘어난 조회' + (stk ? ' · 색 = 채널' : '') + (B.some(x => x.wide) ? ' · 연한 막대는 그 사이 기록이 없어 며칠을 합친 값' : '') : m === 's' ? '목표 ' + pctA(KPI_D20.share) + ' 넘은 게시물 ' + B.filter(x => x.v >= KPI_D20.share).length + '/' + B.length + '개 · 게시물마다 공유 ÷ 도달, 도달 300 이상·이벤트 뺌' : m === 'f' ? '하루 팔로워 증감 · ' + esc(M.fc.map(chName).join('·')) : '날짜별 올린 게시물 수') + '</p>' : '<p class="note">이 기간 기록이 아직 없어요</p>';
    const TT = ovTopRows(M);
    window.__ovTop = TT.L.map(x => x.it);
    const top = M.top.length || M.posts.length ? '<div class="ov-sec"><div class="hm-h"><h2>지난 7일 인기 콘텐츠</h2>' + raceSel(TT.m) + '</div><p class="hm-note">' + md2(addDays(D.updated, -6)) + '~' + md2(D.updated) + ' · ' + TT.note.replace(/^지난 7일 /, '') + ' · 광고 제외</p><ol class="hm-list ov-top" id="ovTop">' +
      TT.L.map((x, i) => hmRow(Object.assign({ tag: 'li', cls: 'hm-rk', attr: 'tabindex="0" data-i="' + i + '"', thumb: ovImg(x.it, 'hm-th ov-th', i + 1), c: x.it.c, t: esc(title(x.it.n)), vc: '' }, x.row))).join('') + (TT.L.length ? '' : hmRow({ tag: 'li', t: '지난 7일 ' + (TT.m === 'reach' ? '도달 자료가 있는 게시물이' : TT.m === 'kpi' ? '올린 게시물이' : '늘어난 값이') + ' 없어요' })) + '</ol></div>' : '';
    // 프로필에 보이는 대로: 보관한 것은 빼고, hong이 올리고 우리와 공동작업한 것은 넣음(우리 /media 목록엔 없음, 합계엔 안 더함, 2026-11-05)
    // 2026-12-13 담당자 「현재 올라간 콘텐츠는 반영이 안되는데?」: M.P는 광고 게시물을 빼서 광고에 쓴 최신 릴스(12-09 도서관)가 격자에서 사라졌음 → 프로필 그대로 광고 게시물도 넣음
    const igs = chs.includes('인스타그램') ? D.items.filter(it => it.c === '인스타그램' && it.t !== '스토리' && !it.hid && it.u && !it.arc).concat(D.items.filter(it => it.c === 'hong._.video' && it.u && !it.arc && String(it.co || '').split(', ').includes('jjuniv'))).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 6) : [];
    window.__ovIg = igs;
    const grid = igs.length >= 3 ? '<div class="ov-sec"><div class="hm-h"><h2>인스타그램 콘텐츠</h2><span>최근 게시물 · 숫자 = 조회</span></div><div class="ov-grid" id="ovGrid">' +
      igs.map((it, i) => '<button type="button" class="hm-rk" data-i="' + i + '" aria-label="' + esc(title(it.n)) + ' 조회 ' + fmtK(mainVal(it)) + '">' + ovImg(it, 'ov-gi') + '<em class="num">' + fmtK(mainVal(it)) + '</em></button>').join('') + '</div></div>' : '';
    return '<section class="sec ov"><h2 class="ov-lead">' + lead + '</h2>' + (sub ? '<p class="ov-sub">' + sub + '</p>' : '') + tabs + bars + top + grid + '</section>';
  }
  // 「이 기간 인기 콘텐츠」 고르기(2026-11-09 담당자 「최근 게시물에 있는 기능 목록 누르고 선택한 데이터값이랑 순위」)
  // 조회·좋아요·댓글·공유·저장 = 지난 7일 늘어난 값 순(예전 게시물 포함). 도달·KPI = 누적·비율이라 예전 게시물이 위를 다 차지해서(25년 hong 릴스 도달 223만 등) 지난 7일 올린 게시물만
  function ovTopRows(M) {
    const m = S.raceM === 'kpi' || RACE_M.some(x => x[0] === S.raceM) ? S.raceM : 'v', C = M.top.map(x => x.it), R = M.posts.filter(it => OWN.includes(it.c)), N = 5;
    const typ = it => [esc(typeShort(it.t) || ''), whenTxt(it.d)].filter(Boolean).join(' · ');
    if (m === 'v') return { m, note: '지난 7일 늘어난 조회 순', L: M.top.slice(0, N).map(x => ({ it: x.it, row: { v: '+' + fmtK(x.g), m: typ(x.it), r: mName(x.it) + ' ' + fmtK(mainVal(x.it)) } })) };
    if (m === 'reach') return { m, note: '지난 7일 올린 게시물 도달 순',
      L: R.filter(it => it.r > 0).sort((a, b) => b.r - a.r).slice(0, N).map(it => ({ it, row: { v: '도달 ' + fmtK(it.r), m: typ(it), r: mName(it) + ' ' + fmtK(mainVal(it)) } })) };
    if (m === 'kpi') {
      const { y1: yr, own } = k7Ctx(), ytB = median(own.filter(it => it.c === '유튜브' && it.t !== '1분 이하' && it.d >= yr && !young(it)).map(mainVal));
      const K = new Map(R.map(it => [it, kpiOf(it, ytB)])), g = it => K.get(it).g == null ? -1 : K.get(it).g;
      return { m, note: '지난 7일 올린 게시물 · 인스타·hong 공유율 · 롱폼 평소 · 쇼츠 시청 비율 · 목표 대비 높은 순',
        L: R.slice().sort((a, b) => g(b) - g(a) || mainVal(b) - mainVal(a)).slice(0, N).map(it => { const k = K.get(it); return { it, row: { tip: k.tip, v: k.v || k.na, vc: k.v ? (k.ok ? 'up' : 'down') : 'mu', m: typ(it) + (k.sub ? ' · ' + k.sub : ''), r: k.v ? '<b class="' + (k.ok ? 'up' : 'mu') + '">' + k.goal + '</b>' : mName(it) + ' ' + fmtK(mainVal(it)) } }; }) };
    }
    // 좋아요·댓글·공유·저장: 이벤트는 참여 조건이라 맨 아래
    const e = RACE_M.find(x => x[0] === m), j = e[2], ev = it => raceEv(it) ? 1 : 0, cur = it => (last(it) || [])[j];
    const L = C.map(it => ({ it, g: M.gain(it, j) })).filter(x => x.g > 0).sort((a, b) => ev(a.it) - ev(b.it) || b.g - a.g).slice(0, N);
    return { m, note: '지난 7일 늘어난 ' + e[1] + ' 순' + (L.some(x => ev(x.it)) ? ' · 이벤트는 아래' : ''),
      L: L.map(x => ({ it: x.it, row: { v: '+' + fmtK(x.g), vc: ev(x.it) ? 'mu' : '', m: typ(x.it) + (ev(x.it) ? ' · 이벤트' : ''), r: e[1] + ' ' + fmtK(cur(x.it) || 0) } })) };
  }
  function wireOv(chs) {
    const ms = $('raceM');
    // 새 고르기에 focus를 주지 않음(아이폰은 focus만으로 선택 목록이 다시 열림)
    if (ms) ms.addEventListener('change', () => { S.raceM = ms.value; save(); const box = $('ov'); if (box) { box.innerHTML = ovHtml(chs); wireOv(chs); } });
    const box = $('ov'); if (!box) return;
    box.querySelectorAll('.ov-t').forEach(b => b.addEventListener('click', () => { S.ovM = b.dataset.m; save(); box.innerHTML = ovHtml(chs); wireOv(chs); }));
    wireRank($('ovTop'), window.__ovTop || []); wireRank($('ovGrid'), window.__ovIg || []);
    // 「오늘」 응답(썸네일)이 늦게 오면 빈 사진 칸만 채움 — 전에는 개요를 통째로 다시 그려 이미 뜬 사진까지 한 번씩 깜빡였음(2026-11-08)
    if (!(TD.d && TD.d.thumbs) && !box.dataset.wait) { box.dataset.wait = '1'; loadToday(false).then(() => { if (TD.d && TD.d.thumbs) ovFill(); }); }
  }
  function viewBrief() {
    if (S.ch === '타 대학') {
      viewBench();
      const yd = ydayHtml();
      $('view').insertAdjacentHTML('afterbegin', (yd ? yd + '<div class="gap"></div>' : '') + benchCmpHtml() + '<div class="gap"></div><section class="sec" id="hrSec"></section><div class="gap"></div><section class="sec" id="ytbSec"></section><div class="gap"></div>');
      $('view').insertAdjacentHTML('beforeend', advHtml());
      wireYday(); wireBenchCmp(); wireAdv(); paintHreel(); paintYtb(); return;
    }
    const chs = viewChannels();
    const cur = pool({ channels: chs, since: addDays(D.updated, -30) });
    const low = cur.filter(it => judged(it) && ratio(it) < 0.5).sort((a, b) => ratio(a) - ratio(b)).slice(0, 3);
    const ovB = '<div id="ov">' + ovHtml(chs) + '</div>', tdB = '<div id="today">' + todayShell(chs) + '</div>';
    let html = tdFirst(chs) ? tdB + ovB : ovB + tdB;
    // 홈 「보관할 콘텐츠」 칸은 2026-11-08 뺌(담당자 「보관 추천은 그냥 알림에만」 → 종 알림 「인스타 보관 후보」만)
    const topH = topHtml(chs); let chk = '';
    // 용어 뜻은 맨 아래 접은 칸으로, 조건 설명 줄은 제목에 마우스를 올리면
    chk += '<section class="sec"><div class="sh"><div><h2>점검할 것</h2><p>최근 3달 분류별 · 가운데 선 = 평소</p></div></div>' +
      briefText(chs) +
      '<h3 class="sub" title="최근 30일 · 올린 지 ' + AGE_MIN + '일 지남 · 조회 평소 대비 −50% 아래 · 다음 기획 때 제목·첫 장·썸네일 점검">평소보다 낮은 콘텐츠</h3><ol class="rank" id="bLow">' + (low.length ? rankRows(low) : '<li class="empty">' + ICO.check + ' 평소보다 낮은 콘텐츠가 없어요</li>') + '</ol>' +
      '<details class="fold"><summary>용어 뜻</summary>' + defsHtml() + '</details>' + secClose;
    if (S.ch !== '전체') chk += secOpen('최근 3달 분류별 성과', '분류별 조회 평소 대비 중간값 · 누르면 그 분류 콘텐츠') + '<div class="bars" id="bCat"></div>' + secClose;
    // 홈이 휴대폰에서 7,000px 넘게 길어서(점검 6번) 아래 구역은 접어 둠
    const more = [['이번 주', topH], ['점검할 것', chk], ['채널별 증가', weekHtml(chs)], ['채널 현황', trendHtml(chs) + (chs.length === 1 ? '<div id="deep"></div>' : '')], ['연도별', yearlyHtml(S.ch === '전체' ? OWN : chs)]]
      .concat(S.ch === '전체' && benchNames().length ? [['타 대학 비교', benchCmpHtml()]] : []).filter(x => x[1]);
    let mo = false; try { mo = localStorage.getItem('sb-home-more') === '1'; } catch (e) {}
    html += '<details class="home-more"' + (mo ? ' open' : '') + ' id="homeMore"><summary><span>' + more.map(x => x[0]).join(' · ') + '</span><b>더 보기</b></summary>' + more.map(x => '<div class="gap"></div>' + x[1]).join('') + '</details>';
    html += advHtml();
    $('view').innerHTML = html;
    wireWeek(); wireTrend(); wireBenchCmp(); wireAdv(); wireTop(chs);
    wireRank($('bLow'), low); wireIns();
    if (S.ch !== '전체') bars('bCat', groupBy(pool({ channels: chs, since: addDays(D.updated, -90) }), 'g').filter(r => r.n >= MIN_N).sort(byIdx), subN, k => { S.view = 'explore'; S.g = k; render(); window.scrollTo({ top: 0 }); });
    wireBrief(); wireDeep(chs); wireToday(chs); wireOv(chs);
    // 접힌 칸 안 그래프는 폭이 0으로 그려져서, 펼칠 때 크기를 다시 잼
    const hm = $('homeMore'); if (hm) hm.addEventListener('toggle', () => { try { localStorage.setItem('sb-home-more', hm.open ? '1' : '0'); } catch (e) {} if (hm.open) Object.keys(charts).forEach(k => { try { charts[k].resize(); } catch (e) {} }); });
  }
  // 연도별 추이 — 게시일 기준 연간 요약. 인스타 과거 기록(엑셀 기록 시기)까지 포함
  function yearlyHtml(chs) {
    const L = pool({ channels: chs, since: '' });
    if (!L.length) return '';
    const yrs = uniq(L.map(it => it.d.slice(0, 4))).sort().reverse();
    const cy = D.updated.slice(0, 4);
    // 조회 0은 '조회 기록 없음'(원본에서 빠져 0으로 고정된 게시물 등)이라 중앙값에서 뺀다
    const med = (arr, m) => median(arr.map(it => val(it, m)).filter(v => m !== 0 || v > 0));
    const share = (arr, f, n) => { const g = {}; arr.forEach(it => { const k = f(it) || '–'; g[k] = (g[k] || 0) + 1; }); return Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => esc(k) + ' <small>' + Math.round(c / arr.length * 100) + '%</small>').join(' · '); };
    const src = arr => { const x = arr.filter(it => it.x).length; return x === arr.length ? '과거 기록' : x ? '과거 기록 + 자동' : '자동 수집'; };
    const yl = y => y + (y === cy ? '<small class="pt yl">진행 중</small>' : '');
    // 유튜브는 전체 기간 값(L)이 없는 예전 영상이 많은 해는 수집 시작 뒤 조회만 있어 작게 보임 → 「일부」 표시
    const part = a => a.length && chs[0] === '유튜브' && a.filter(it => !it.L).length > a.length / 2 ? ' <small class="mu" title="전체 기간 값이 없는 영상이 많아 ' + dot(D.dates[0]) + ' 이후 조회만 들어 있어요">일부</small>' : '';
    const multi = chs.length > 1;
    let head, rows;
    if (multi) {
      head = '<th>연도</th>' + chs.map(c => '<th class="n">' + badge(c, 1) + ' 게시</th><th class="n">게시물당 좋아요</th>').join('');
      rows = yrs.map(y => '<tr><td>' + yl(y) + '</td>' + chs.map(c => { const a = L.filter(it => it.c === c && it.d.slice(0, 4) === y); return '<td class="n">' + (a.length || '<span class="mu">–</span>') + '</td><td class="n">' + (a.length ? fmtK(med(a, 1)) : '<span class="mu">–</span>') + '</td>'; }).join('') + '</tr>');
    } else {
      const ig = chs[0] === '인스타그램';
      head = '<th>연도</th><th class="n">게시</th><th class="n">게시물당 조회</th><th class="n">게시물당 좋아요</th>' + (ig ? '<th class="n">게시물당 도달</th>' : '') + '<th>많이 올린 형식</th><th>많이 올린 분류</th>' + (ig ? '<th>데이터</th>' : '');
      rows = yrs.map(y => {
        const a = L.filter(it => it.d.slice(0, 4) === y);
        return '<tr><td>' + yl(y) + '</td><td class="n">' + a.length + '</td><td class="n">' + fmtK(med(a, 0)) + part(a) + '</td><td class="n">' + fmtK(med(a, 1)) + '</td>' +
          (ig ? '<td class="n">' + fmtK(median(a.map(it => it.r))) + '</td>' : '') +
          '<td>' + share(a, it => typeShort(it.t), 2) + '</td><td>' + share(a, it => it.g, 2) + '</td>' + (ig ? '<td>' + src(a) + '</td>' : '') + '</tr>';
      });
    }
    // 기준·예외는 용어 칩으로(괄호 문장 대신)
    const Dy = [['게시물당 값', '중간값']];
    if (chs.includes('인스타그램') && histOf('인스타그램')) Dy.push(['인스타 ' + dot(IG_AUTO) + ' 이전', '엑셀 기록 · 기록 당시 수치'], ['조회 기록 없음', '2020~22년 · 23년 7~12월']);
    if (chs.includes('유튜브')) Dy.push(['유튜브 조회', '올린 뒤 전체']);
    // 큰 표라 접어 둔다 — 펼치면 기준 칩 + 표
    return secOpen('연도별 추이', '게시일 기준 · ' + adWord()) + '<details class="fold"><summary>' + yrs[yrs.length - 1] + '~' + yrs[0] + '년 표 보기</summary><dl class="defs">' + Dy.map(d => '<div><dt>' + d[0] + '</dt><dd>' + d[1] + '</dd></div>').join('') + '</dl><div class="tw"><table class="tbl"><thead><tr>' + head + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div></details>' + secClose;
  }
  function sparkData(ch) {
    const m = mainM(ch), out = [];
    for (let k = 7; k >= 0; k--) {
      const d = new Date(D.updated + 'T00:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - k);
      const key = d.toISOString().slice(0, 7);
      out.push({ key, v: median(D.items.filter(it => it.c === ch && it.t !== '스토리' && !it.ad && it.d.slice(0, 7) === key).map(it => val(it, m))) });
    }
    return out;
  }
  // 최근 3달 분류별 요약 — 채널마다 따로(유튜브처럼 기준값이 작은 채널이 합계를 끌고 가지 않게)
  // 용어 칩: 이름 + 한 줄 뜻(자세한 기준은 마우스를 올리면)
  function defsHtml() {
    const D4 = [['평소', '같은 채널·형식 최근 1년 조회 중간값', '그 형식 게시물이 ' + BASE_T_MIN + '개 미만이면 채널 전체 중간값 · 광고·스토리 제외'], ['히트', '조회가 평소의 1.5배 이상인 게시물', ''], ['조회 모이는 중', '올린 지 ' + AGE_MIN + '일 안 됨 · 판정 제외', ''], ['게시물 적음', MIN_N + '개 미만 묶음 · 참고용', '']];
    return '<dl class="defs">' + D4.map(d => '<div' + (d[2] ? ' title="' + esc(d[2]) + '"' : '') + '><dt>' + d[0] + '</dt><dd>' + d[1] + '</dd></div>').join('') + '</dl>';
  }
  // 최근 3달 분류별 요약을 채널마다 한 줄 덩어리로(가장 높은 분류 · 가장 약한 분류)
  const INS_L = [];
  function wireIns() { document.querySelectorAll('ol[data-ins]').forEach(el => { if (el.__w) return; el.__w = 1; wireRank(el, INS_L[+el.dataset.ins] || []); }); }
  function insightRows(chs) {
    INS_L.length = 0;
    const own = (chs || OWN).filter(c => OWN.includes(c)), R = [];
    own.forEach(ch => {
      const L = pool({ channels: [ch], since: addDays(D.updated, -90) }).filter(it => ratio(it) != null);
      if (!L.length) return;
      // 채널마다 카드 하나, 분류마다 한 줄(이름·막대·값), 높은 순(2026-11-05 「왜케 안예쁘고 눈에 안들어올까」 → 세 층 줄은 「더 안들어와」 → 타 대학 비교 카드 모양). 「주제 없음」은 태그가 안 붙은 묶음이라 뺌
      const g = groupBy(L, 'g').filter(r => r.n >= MIN_N && r.idx != null && r.k !== '주제 없음').sort(byIdx).slice(0, 5);
      // 누르면 그 분류 게시물 5개가 펼쳐짐(2026-10-27): 평소보다 높은 분류 = 높은 순, 낮은 분류 = 낮은 순
      const cell = r => { const up = r.idx >= 1, L5 = r.arr.slice().sort((a, b) => up ? (ratio(b) || 0) - (ratio(a) || 0) : (ratio(a) || 0) - (ratio(b) || 0)).slice(0, 5), k = INS_L.push(L5) - 1, vc = xCls(r.idx) === 'flat' ? 'mu' : xCls(r.idx), bw = Math.max(1, Math.min(Math.abs(r.idx - 1), 1) * 50);
        return '<details class="ins-d"><summary class="ins-r" title="조회 ' + esc(vsTxt(r.idx)) + ' · 히트율 ' + pct0(r.hit) + ' · 최근 3달 · 누르면 게시물 ' + L5.length + '개"><span class="ins-n"><b>' + esc(r.k) + '</b> <small class="num">' + r.n + '개</small></span><span class="ins-bar" aria-hidden="true"><i class="' + vc + '" style="width:' + bw.toFixed(1) + '%;' + (up ? 'left:50%' : 'right:50%') + '"></i></span><b class="num ins-v ' + vc + '">' + vsP(r.idx) + '</b></summary>' +
          '<ol class="hm-list hm-ins-l" data-ins="' + k + '">' + rankRows(L5) + '</ol></details>'; };
      let foot = '';
      if (ch === '인스타그램') {
        const ft = groupBy(L.filter(it => it.r > 0), 't').map(r => ({ k: r.k, n: r.n, rv: median(r.arr.map(it => it.r)) })).filter(r => r.n >= 5 && r.rv > 0).sort((a, b) => b.rv - a.rv);
        if (ft.length >= 2) foot = '<div class="wk-f" title="캐러셀은 슬라이드를 넘길 때마다 조회가 다시 세져서 조회 대신 도달로 견줘요">도달 중간값 ' + ft.map(r => esc(fmtType(r.k)) + ' <b class="num">' + fmtK(r.rv) + '명</b>').join(' · ') + '</div>';
      }
      R.push('<div class="bc-b ins-c"><div class="ins-h">' + badge(ch, 1) + '</div>' + (g.length ? g.map(cell).join('') : '<p class="mu">한 분류에 ' + MIN_N + '개 이상 모인 게 없어요</p>') + foot + '</div>');
    });
    return R.length ? R.join('') : '<p class="mu">최근 3달 게시물이 없어요.</p>';
  }
  function insights(chs) {
    const out = [];
    const own = (chs || OWN).filter(c => OWN.includes(c));
    own.forEach(ch => {
      const L = pool({ channels: [ch], since: addDays(D.updated, -90) }).filter(it => ratio(it) != null);
      if (!L.length) return;
      const g = groupBy(L, 'g').filter(r => r.n >= MIN_N && r.idx != null).sort(byIdx);
      if (!g.length) { out.push(chName(ch) + ': 최근 3달에 ' + L.length + '개를 올렸는데, 한 분류에 ' + MIN_N + '개 이상 모인 게 없어 분류끼리 비교하기는 일러요.'); return; }
      const t = g[0], cnt = '(' + t.n + '개 중 히트율 ' + pct0(t.hit) + ')';
      let s = chName(ch) + ': ' + (t.idx >= 1 ? '「' + t.k + '」 게시물이 조회 ' + vsTxt(t.idx) + '로 분류 중 가장 높았어요' + cnt + '.' : '조회가 평소를 넘은 분류는 없었어요. 그중 나은 건 「' + t.k + '」로 조회 ' + vsTxt(t.idx) + '예요' + cnt + '.');
      if (g.length > 1) { const w = g[g.length - 1]; s += ' 가장 약한 건 「' + w.k + '」로 ' + vsP(w.idx) + '예요 · ' + w.n + '개.'; }
      out.push(s);
    });
    const ig = pool({ channels: ['인스타그램'], since: addDays(D.updated, -90) }).filter(it => ratio(it) != null);
    // 인스타 형식 비교는 도달 기준 — 캐러셀 조회는 슬라이드 넘김이 중복 집계되어 조회로 비교하면 캐러셀이 부풀려진다
    const ft = own.includes('인스타그램') ? groupBy(ig.filter(it => it.r > 0), 't').map(r => ({ k: r.k, n: r.n, rv: median(r.arr.map(it => it.r)) })).filter(r => r.n >= 5 && r.rv > 0).sort((a, b) => b.rv - a.rv) : [];
    if (ft.length >= 2) out.push('인스타 형식: 게시물 하나가 닿은 사람 수(도달 중간값)로 보면 ' + jo(ft[0].k, '이', '가') + ' ' + ft[ft.length - 1].k + '의 ' + (ft[0].rv / ft[ft.length - 1].rv).toFixed(1) + '배예요(' + ft.map(r => r.k + ' ' + fmtK(r.rv) + '명·' + r.n + '개').join(', ') + '). 캐러셀은 슬라이드를 넘길 때마다 조회가 다시 세져서 조회 대신 도달로 비교해요.');
    if (!out.length) out.push('최근 3달 게시물이 없어요.');
    return out;
  }
  function briefText(chs) {
    const ins = insights(chs);
    return '<div class="hm-rx hm-stack">' + insightRows(chs) + '</div>';
  }
  function wireBrief() {
    const b = $('briefBtn'); if (!b) return;
    b.addEventListener('click', () => { const open = $('briefList').hidden; $('briefList').hidden = !open; b.setAttribute('aria-expanded', open); b.querySelector('.chev').style.transform = open ? 'rotate(90deg)' : ''; });
  }

  // ═════════ 홈 ① 이번 주 현황 — 기록과 기록 사이 실제로 늘어난 조회 (새 게시물 / 기존 게시물) ═════════
  const OKGAP = 10; // 비교 구간으로 쓸 최대 기록 간격(일) — 과거 월 단위 기록은 제외
  // j = 비교 시작 기록(기본은 바로 앞 기록), m = 지표(MN 순서, 기본 조회)
  // incl = 시작 기록일 당일 게시물도 새 게시물로(이번 기간 카드 전용, 2026-11-10 「월요일에 올렸는데 새 게시물 없음」). 이력 표는 두 기간에 겹쳐 세지 않게 끔
  function weekPart(chs, i, j, m, incl) {
    if (j == null) j = i - 1; m = m || 0;
    if (i <= 0 || j < 0 || j >= i) return null;
    const d0 = D.dates[j], d1 = D.dates[i];
    const ok = chs.filter(c => hasRec(c, i) && hasRec(c, j) && !staleAt(c, i));
    if (!ok.length) return null;
    // 스토리는 24시간 뒤 사라지고 조회가 따로 집계되지 않아 이번 주 증가·목록에서 뺀다
    const its = D.items.filter(it => ok.includes(it.c) && it.t !== '스토리' && (S.ads || !it.ad));
    // 새 게시물 = 직전 기록일 다음 날 이후 게시 + 직전 기록일 당일에 올렸는데 직전 기록에 없던 것(incl이면 당일 게시 전부)
    // 값(증가)은 그대로 시작 기록부터 센다 — 나누는 칸만 바뀜
    const isNew = it => it.d <= d1 && (it.d > d0 || (it.d === d0 && (incl || !it.h[j])));
    const nw = its.filter(isNew), old = its.filter(it => it.d <= d0 && !isNew(it));
    // 늦게 들어온 예전 게시물(직전 기록에 없고 그보다 먼저 올림): 증가 합계에서 빼고 콘텐츠로만 보여 줌
    const late = old.filter(it => it.h[i] && !it.h[j]);
    const inc0 = it => Math.max(0, incBetween(it, j, i, m) || 0);
    const vn = sum(nw.map(inc0)), vo = sum(old.map(inc0));
    return { d0, d1, days: Math.max(1, daysBetween(d0, d1)), ok, nw, old, late, vn, vo, v: vn + vo, inc0, m };
  }
  // 이번 주 월요일 기록부터(2026-10-20 「딱 이번 주 월요일부터」). 지금이 월요일 기록이면 지난주 월요일부터. 그 기록이 없으면 바로 앞 기록(14일 넘으면 직전 기록)
  const weekBase = i => { const d = D.dates[i], m = monOf(d), t = m < d ? m : addDays(m, -7); let b = -1; for (let j = i - 1; j >= 0; j--) if (D.dates[j] <= t) { b = j; break; } if (b < 0 || daysBetween(D.dates[b], d) > 14) b = i - 1; return b; };
  const wLab = p => p.d0 < p.d1 && p.d0 === monOf(p.d1) ? '이번 주' : p.days === 7 && wdOf(p.d1) === 1 ? '지난주' : '최근 ' + p.days + '일';
  // 이번 주 증가에서 고를 지표: 공유·저장은 인스타만 기록
  // 지표 m이 처음 기록된 기록 번호(없으면 -1). hong 공유·저장은 인스타 API를 켠 뒤(2026-10-18 기록)부터
  const MSTART = {};
  const metStart = (ch, m) => { const k = ch + '|' + m; if (!(k in MSTART)) { let st = -1; for (let i = 0; i < D.dates.length && st < 0; i++) if (D.items.some(it => it.c === ch && it.h[i] && it.h[i][m] != null)) st = i; MSTART[k] = st; } return MSTART[k]; };
  const wkMs = chs => [[0, '조회'], [1, '좋아요'], [2, '댓글'], [3, '공유'], [4, '저장']].filter(x => x[0] < 3 || chs.some(c => metStart(c, x[0]) >= 0));
  // 이번 기간 · 직전 기간. 하루 평균 비교(cmp)는 두 기간 모두 셀 수 있는 채널끼리만(한쪽이 원본 미갱신이면 그 채널은 비교에서 뺌)
  function weekModel(chs, m) {
    const n = D.dates.length;
    if (n < 2) return null;
    const i = n - 1, j = weekBase(i), jp = j > 0 ? weekBase(j) : -1;
    const cur = weekPart(chs, i, j, m, 1);
    let prev = jp >= 0 ? weekPart(chs, j, jp, m) : null;
    if (prev && prev.days > 14) prev = null;
    // 직전 기간에 원본이 멈춰 있던 채널(이번 기간은 셈)
    const pd = jp >= 0 ? [D.dates[jp], D.dates[j]] : null;
    const prevStale = pd && daysBetween(pd[0], pd[1]) <= 14 ? chs.filter(c => staleAt(c, j) && cur && cur.ok.includes(c)) : [];
    let cmp = null;
    if (cur && prev) {
      const both = cur.ok.filter(c => prev.ok.includes(c));
      if (both.length) {
        const a = both.length === cur.ok.length ? cur : weekPart(both, i, j, m, 1), b = both.length === prev.ok.length ? prev : weekPart(both, j, jp, m);
        if (a && b && b.v > 0) cmp = { d: (a.v / a.days) / (b.v / b.days) - 1, days: b.days, chs: both, partial: both.length < cur.ok.length };
      }
    }
    return { cur, prev, prevStale, cmp, pd };
  }
  // 비교 문구: 「직전 4일 대비 ▲ 52%」 · 직전 기간이 원본 미갱신이면 회색 안내(이유는 종 알림)
  const cmpTitle = w => '하루 평균 비교 · 직전 ' + w.cmp.days + '일 = ' + md2(w.prev.d0) + ' → ' + md2(w.prev.d1) + (w.cmp.partial ? ' · 직전 기간 자료가 멈춘 ' + w.cur.ok.filter(c => !w.cmp.chs.includes(c)).map(chName).join('·') + ' 제외' : '');
  function cmpLine(w, sp) {
    if (w && w.cmp) return '직전 ' + w.cmp.days + '일 대비 <b class="num ' + dCls(w.cmp.d) + '" title="' + esc(cmpTitle(w)) + '">' + dTxt(w.cmp.d, sp) + '</b>';
    if (w && w.prevStale && w.prevStale.length) return '<span class="flat" title="' + esc(w.prevStale.map(chName).join('·') + ' 원본이 ' + md2(w.pd[0]) + ' → ' + md2(w.pd[1]) + ' 사이 갱신되지 않아 비교할 수 없어요') + '">직전 기간 자료 멈춤 · 비교 못 함</span>';
    return '';
  }
  // 같은 시점 비교: it.ag = [[조회, 경과일] | null] × (게시 1·3·7일 뒤 기록, 실제 경과일은 1~10일로 들쭉날쭉).
  // 비교는 실제 경과일 e 기준: 같은 채널·같은 형식 게시물이 올린 지 e±1일에 받은 조회의 중간값(형식 표본 5개 미만이면 채널 전체 = 형식 섞인 비교)
  // 2026-10-24 「짠 중앙으로!」 +195%: 쇼츠가 롱폼 6개 + 자기 자신과 비교돼 3배로 나옴 → 자기 자신은 늘 빼고, 유튜브 쇼츠(1분 이하)는 롱폼과 섞지 않음
  const AGB = {}, AG_NOMIX = (ch, t) => ch === '유튜브' && t === '1분 이하';
  const agName = e => e <= 1 ? '첫날' : e === 7 ? '1주일' : e + '일간'; // 「첫날 조회 평소의 0.8배」 · 「5일간 조회 평소의 1.2배」
  function agAt(ch, t, e, self) {
    const k = ch + '|' + (t || '') + '|' + e, lo = Math.max(1, e - 1), hi = e + 1;
    if (!(k in AGB)) {
      const pick = f => { const out = []; D.items.forEach(it => { if (it.c !== ch || it.t === '스토리' || it.ad || it.hid || !it.ag || !f(it)) return; let bx = null; it.ag.forEach(x => { if (x && x[0] > 0 && x[1] >= lo && x[1] <= hi && (!bx || Math.abs(x[1] - e) < Math.abs(bx[1] - e))) bx = x; }); if (bx) out.push([bx[0], it]); }); return out; };
      AGB[k] = { same: t ? pick(it => it.t === t) : [], all: pick(() => true) };
    }
    const own = A => A.filter(x => x[1] !== self).map(x => x[0]);
    let a = own(AGB[k].same), mixed = false;
    if (a.length < MIN_N && !AG_NOMIX(ch, t)) { a = own(AGB[k].all); mixed = !!t; }
    return a.length >= MIN_N ? { m: median(a), n: a.length, mixed, lo, hi } : null;
  }
  // 비교 자료 설명(마우스 올림)
  const paceTip = p => p.base ? '올린 지 같은 날의 비교 자료가 적어 다 자란 평소 게시물 조회(중간값) ' + fmtK(p.v0) + '과 비교했어요 · 아직 덜 모여 낮게 보여요'
    : (p.b.mixed ? '같은 형식 게시물이 적어 다른 형식도 섞어 비교 · ' : '같은 형식 게시물이 ') + '올린 지 ' + p.b.lo + '~' + p.b.hi + '일에 받은 조회 중간값 ' + fmtK(p.b.m) + ' 대비 · ' + p.b.n + '개';
  function ageLine(it) {
    const p = paceOf(it);
    if (!p || p.base) return ''; // 비교할 자료가 없으면 빈 칸(줄에서 빠짐)
    return '<em class="' + xCls(p.r) + '" title="' + esc(paceTip(p)) + '">' + agName(p.e) + ' 조회 ' + vsTxt(p.r) + '</em>';
  }
  // ═════════ 홈 맨 위 — 핵심 숫자 한 줄 + 자동 요약 ═════════
  // 개편 1단계: KPI 카드 스파크라인(축·격자 없는 단색 선 + 옅은 면, Stripe·Apple 트렌드 방식)
  function spark(vals, lbl, minR) {
    // 값이 없는 칸은 빼고 남은 점으로 카드 폭 전체에 펼친다. minR: 세로 폭 최소값(팔로워 1명 차이가 크게 떨어진 것처럼 보이지 않게)
    const v = vals.filter(x => x != null && !isNaN(x)), ok = v;
    if (ok.length < 3) return '';
    let lo = Math.min(...ok), hi = Math.max(...ok);
    if (minR && hi - lo < minR) { const c = (hi + lo) / 2; lo = c - minR / 2; hi = c + minR / 2; }
    const W = 100, H = 28, n = v.length - 1;
    const pts = v.map((x, i) => x == null ? null : [(i / n) * W, H - 3 - (hi === lo ? 0.5 : (x - lo) / (hi - lo)) * (H - 6)]).filter(Boolean);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    return '<svg class="kspark" viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label="' + esc(lbl || '') + '"><path class="a" d="' + d + ' L' + pts[pts.length - 1][0].toFixed(1) + ' 28 L' + pts[0][0].toFixed(1) + ' 28 Z"/><path class="l" d="' + d + '"/></svg>';
  }
  // 기록 사이 하루 평균 조회 증가(최근 7개 구간, 월 단위 과거 기록 구간은 비움)
  function viewSeries(chs) { const out = []; for (let i = Math.max(1, D.dates.length - 7); i < D.dates.length; i++) { const p = weekPart(chs, i); out.push(p && p.days <= OKGAP ? p.v / p.days : null); } return out; }
  // 최근 6달 월별 값: 'n' 게시 수, 'hit' 히트율
  function monthly(chs, kind) {
    const out = [];
    for (let k = 5; k >= 0; k--) {
      const d = new Date(D.updated + 'T00:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - k);
      const key = d.toISOString().slice(0, 7), arr = D.items.filter(it => chs.includes(it.c) && it.t !== '스토리' && !it.ad && it.d.slice(0, 7) === key);
      out.push(kind === 'n' ? arr.length : hitRate(arr));
    }
    return out;
  }
  function kpiTile(label, value, sub, cls, sp, key) {
    return '<div class="kpi-t' + (key ? ' go" data-kpi="' + key + '" role="button" tabindex="0" aria-label="' + esc(String(label).replace(/<[^>]+>/g, '')) + ' 자세히 보기' : '') + '"><div class="kpi-l">' + label + (key ? '<span class="kgo" aria-hidden="true">›</span>' : '') + '</div><div class="kpi-v num' + (cls ? ' ' + cls : '') + '">' + value + '</div>' + (sub ? '<div class="kpi-s">' + sub + '</div>' : '') + (sp || '') + '</div>';
  }
  function acctTile(ch) {
    const a = acctLatest(ch), stale = D.acctStale && D.acctStale[ch];
    // 스파크라인: 인스타 팔로워는 일별(D.fol, 최근 30일)이 있으면 그것, 없으면 계정 지표 기록들. 유튜브는 기록마다 구독자 증감
    const A = (D.acct || []).filter(x => x.ch === ch).sort((x, y) => x.d < y.d ? -1 : 1);
    const F = (D.fol || []).filter(r => r[1] === ch && r[0] >= addDays(D.updated, -30));
    if (ch === '인스타그램') {
      const f = a.cur && a.cur.m['Profile followers']; if (f == null) return '';
      const p = a.prev && a.prev.m['Profile followers'];
      const wk = (D.fol || []).filter(r => r[1] === ch && r[0] <= addDays(D.updated, -7)).pop();
      const pv = wk ? wk[2] : p, lbl = wk ? '지난주 대비 ' : (a.prev ? daysBetween(a.prev.d, D.updated) + '일 전 대비 ' : '');
      return kpiTile('인스타 팔로워', fmt(f) + '<small>명</small>', stale ? '<span class="warn">팔로워 수 안 들어옴</span>' : pv != null ? lbl + dNum(f - pv, '명') : '', '', spark(F.length >= 3 ? F.map(r => r[2]) : A.map(x => x.m['Profile followers']), F.length >= 3 ? '최근 30일 팔로워 수' : '기록별 팔로워 수'), 'fol');
    }
    if (ch === '유튜브') {
      const g = a.cur && a.cur.m['Gained subscribers']; if (g == null) return '';
      const n = g - (a.cur.m['Lost subscribers'] || 0);
      return kpiTile('유튜브 구독자 증감', sgn(n) + fmt(n) + '<small>명</small>', stale ? '<span class="warn">구독자 수 안 들어옴</span>' : '새 구독 ' + fmt(g) + ' · 취소 ' + fmt(g - n), n >= 0 ? 'up' : 'down', spark(A.map(x => x.m['Gained subscribers'] == null ? null : x.m['Gained subscribers'] - (x.m['Lost subscribers'] || 0)), '기록마다 늘어난 구독자'), 'sub');
    }
    return '';
  }
  // 이 게시물 값 vs 평소(같은 형식 최근 1년 중간값) 막대 하나 — 채운 막대 = 이 게시물, 세로 눈금 = 평소
  function baseCmp(it, tile) {
    const v = mainVal(it), b = baseFor(it).v, w = mW(it.c);
    if (v == null || !b) return '';
    const mx = Math.max(v, b) || 1, up = v >= b, pc = x => Math.max(1.5, x / mx * 100).toFixed(1) + '%';
    return '<div class="cmp3' + (tile ? '' : ' s2-c') + (up ? '' : ' dn') + '"' + (tile ? ' title="평소 = 같은 형식 최근 1년 중간값"' : '') + '><div class="c3h">' + (tile ? w + ' · 같은 형식 평소와' : w + ' · 평소 = 같은 형식 ' + typeShort(it.t) + ' 최근 1년 중간값') + '</div><div class="c3k"><span>이 게시물 <b class="num">' + fmtK(v) + '</b></span><span class="c3mk">평소 <b class="num">' + fmtK(b) + '</b></span></div><div class="c3x"><i style="width:' + pc(v) + '"></i><s style="left:' + pc(b) + '"></s></div></div>';
  }
  function kpiHtml(chs) {
    const w = weekModel(chs), p = w && w.cur;
    const c30all = pool({ channels: chs, since: addDays(D.updated, -30) }), c30 = c30all.filter(judged), hits = c30.filter(isHit);
    const md = d => (+d.slice(5, 7)) + '/' + (+d.slice(8, 10));
    const t = [];
    if (p) {
      const chg = cmpLine(w, 1);
      t.push(kpiTile(wLab(p) + ' 늘어난 조회', '+' + fmtK(p.v), (chg || md(p.d0) + '–' + md(p.d1)), '', spark(viewSeries(chs), '최근 기록 기간별 하루 평균 조회 증가'), 'wk'));
    }
    t.push(kpiTile('최근 30일 히트율', c30.length ? pct0(hitRate(c30)) : '–', c30.length ? '<span title="올린 지 ' + AGE_MIN + '일이 지난 ' + c30.length + '개 중 ' + hits.length + '개가 평소의 1.5배 이상">' + c30.length + '개 중 ' + hits.length + '개 히트' + (c30.length < MIN_N ? ' · 게시물 적음' : '') + '</span>' : '판정할 게시물 없음', c30.length && c30.length < MIN_N ? 'flat' : '', spark(monthly(chs, 'hit'), '최근 6달 월별 히트율'), 'hit'));
    chs.filter(c => c === '인스타그램' || c === '유튜브').forEach(c => { const x = acctTile(c); if (x) t.push(x); });
    const by = chs.length > 1 ? chs.map(c => chName(c) + ' ' + c30all.filter(it => it.c === c).length).join(' · ') : '';
    // 그 전 30일(같은 길이)과 비교 — 달력 지난달은 이번 달이 덜 지나 공정하지 않음
    const p30 = pool({ channels: chs, since: addDays(D.updated, -60), until: addDays(D.updated, -31) }).length, dn = c30all.length - p30;
    const cmp = p30 ? '직전 30일 대비 ' + dNum(dn, '개') : '';
    // 홈 숫자는 4칸까지(2026-10-20 「글이 너무 많다」) — 이미 4칸이면 게시 수는 뺀다
    if (t.length < 4) t.push(kpiTile('최근 30일 올린 게시물', c30all.length + '개', cmp || by, '', spark(monthly(chs, 'n'), '최근 6달 월별 게시 수'), 'posts'));
    // 카드가 홀수면 한 칸이 혼자 길어지므로 「최근 30일 가장 잘 된 게시물」로 짝을 맞춘다
    const best = c30.slice().sort((a, b) => ratio(b) - ratio(a))[0];
    if (t.length % 2 && best) { window.__best = best; t.push('<div class="kpi-t best" role="button" tabindex="0" aria-label="최근 30일 가장 잘 된 게시물 상세 보기"><div class="kpi-l">30일 최고 게시물</div><div class="kpi-v num up"><small>' + mW(best.c) + ' 평소 대비 </small>' + vsP(ratio(best)) + '</div><div class="kpi-s"><span class="bt">' + badge(best.c) + esc(title(best.n)) + '</span></div>' + baseCmp(best, 1) + '</div>'); }
    return '<div class="kpi-row n' + t.length + '">' + t.join('') + '</div>';
  }
  // 홈 요약: 문장 대신 덩어리 2개(조회 흐름 / 최근 30일 1위·꼴찌). 숫자는 오른쪽에 모아 괄호 없이
  function homeSummary(chs) {
    const w = weekModel(chs), p = w && w.cur, B = [];
    window.__sum = [];
    const row = (lab, it, val, cls) => { const i = window.__sum.push(it) - 1; return '<button type="button" class="s2-r" data-si="' + i + '"><span class="s2-l">' + lab + '</span><span class="s2-t">' + badge(it.c) + esc(title(it.n)) + '</span><b class="num ' + (cls || '') + '">' + val + '</b></button>'; };
    if (p) {
      const old = p.old.filter(it => p.inc0(it) > 0).sort((a, b) => p.inc0(b) - p.inc0(a));
      const cl = cmpLine(w, 1);
      B.push('<div class="s2"><div class="s2-h"><span>' + wLab(p) + ' 늘어난 조회</span><b class="num">+' + fmtK(p.v) + '</b></div>' +
        '<div class="s2-f">' + (p.nw.length ? '<span>새 게시물 ' + p.nw.length + '개 <b class="num">+' + fmtK(p.vn) + '</b></span><span>예전 게시물 <b class="num">+' + fmtK(p.vo) + '</b></span>' : '<span>새 게시물 없이 예전 게시물에서만 늘었어요</span>') +
        (cl ? '<span>하루 평균 ' + cl + '</span>' : '') + '</div>' +
        (old[0] ? row('가장 많이 늘어난 게시물', old[0], '+' + fmtK(p.inc0(old[0])), 'up') : '') + '</div>');
    }
    const c30 = pool({ channels: chs, since: addDays(D.updated, -30) }).filter(judged).sort((a, b) => ratio(b) - ratio(a));
    if (c30.length) {
      const top = c30[0], low = c30[c30.length - 1];
      B.push('<div class="s2"><div class="s2-h"><span>최근 30일 게시물 ' + c30.length + '개 중</span></div>' +
        row('가장 잘 된', top, mW(top.c) + ' ' + vsTxt(ratio(top)), 'up') + baseCmp(top) + (c30.length > 1 ? row('가장 낮은', low, mW(low.c) + ' ' + vsTxt(ratio(low)), 'down') + baseCmp(low) : '') + '</div>');
    }
    return B.length ? '<div class="sum2">' + B.join('') + '</div>' : '';
  }
  function topHtml(chs) {
    const w = calWeek(chs), dn = daysBetween(w.mon, w.end) + 1;
    return '<section class="sec top-sec"><div class="sh"><div><h2>' + (S.ch === '전체' ? '이번 주 한눈에' : chName(S.ch) + ' 이번 주') + '</h2><p>' + md2(w.mon) + '~' + md2(w.end) + ' 기록 · 지난주 같은 요일과 비교</p></div>' +
      '<div class="top-act"><button type="button" class="btn sm" id="repCopy"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 7h9v9H7zM4 13V4h9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>주간 보고 복사</button><button type="button" class="btn sm" id="repPrint"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M6 8V3h8v5M6 14H4V8h12v6h-2M6 11h8v6H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>인쇄·PDF</button></div></div>' +
      calKpiHtml(chs, w) +
      // 2026-12-11 적용 범위: 조회는 계정 일별 합계(광고 늘 제외·보관 버튼 무관), 게시물 칸은 위 버튼 설정을 따름
      '<p class="note">늘어난 조회는 광고 뺀 계정 합계, 게시물 칸은 ' + adWord() + (D.arcN ? '·보관 ' + (S.arcAll ? '포함' : '제외') : '') + '</p></section>';
  }
  // ───── 달력 주 ─────
  const wdOf = d => new Date(d + 'T00:00:00Z').getUTCDay();
  const monOf = d => addDays(d, -((wdOf(d) + 6) % 7));
  const WK_D = ['월', '화', '수', '목', '금', '토', '일'];
  // 이번 주(월~지금)와 지난주 같은 요일까지. 조회 증가는 「일별 합계」(기록일마다 채널 누적 조회) 차이 — 하루 증가 = 그날 기록 − 전날 기록
  function calWeek(chs) {
    const end = D.updated, mon = monOf(end), pm = addDays(mon, -7), pe = addDays(end, -7);
    const rows = (D.daily || []).filter(r => chs.includes(r[1]));
    const by = {}; rows.forEach(r => { (by[r[0]] = by[r[0]] || {})[r[1]] = r; });
    const okc = chs.filter(c => rows.some(r => r[1] === c));
    // 채널마다 기록과 기록 사이 증가를 더함. 누적 조회가 줄어든 구간은 0(게시물 수는 유튜브 비공개 처리로 ±1씩 흔들려서 안 봄. 2026-10-28: hong 원본 갱신으로 게시물 141→131개, 누적 −10만 → 이번 주 전체가 +0으로 보임)
    const has = (d, c) => by[d] && by[d][c] && by[d][c][3] != null;
    const le = (d, c) => { for (let k = 0; k <= 3; k++) { const x = addDays(d, -k); if (has(x, c)) return x; } return null; };
    const recs = {}; okc.forEach(c => { recs[c] = Object.keys(by).filter(d => has(d, c)).sort(); });
    const chInc = (c, d0, d1) => { let s = 0, p = by[d0][c]; recs[c].filter(d => d > d0 && d <= d1).forEach(d => { const r = by[d][c]; if (r[3] >= p[3]) s += r[3] - p[3]; p = r; }); return s; };
    const span = (a, b, cs) => { let s = 0; for (const c of cs) { const x = has(b, c) ? b : (a === b ? null : le(b, c)), y = le(addDays(a, -1), c); if (!x || !y) return null; s += chInc(c, y, x); } return s; };
    const dayInc = (d, cs) => span(d, d, cs);
    // 2026-12-11 「기록 없음」과 「0」 구분: v = null이면 그날 기록이 없는 것(0으로 그리지 않음). mg = 그날 값에 앞의 기록 없는 날 증가가 합쳐져 있으면 합친 날수(2 이상)
    const merged = d => { let g = 1; for (const c of okc) { const y = le(addDays(d, -1), c); if (has(d, c) && y) g = Math.max(g, daysBetween(y, d)); } return g; };
    const days = WK_D.map((n, k) => { const d = addDays(mon, k), v = d <= end ? dayInc(d, okc) : undefined, pv = dayInc(addDays(d, -7), okc); return { d, n, v, pv, mg: v != null ? merged(d) : 1, pmg: pv != null ? merged(addDays(d, -7)) : 1 }; });
    const cur = span(mon, end, okc);
    // 지난주와 비교(2026-12-11 점검): 늘 「같은 날수 · 끝난 하루끼리」만 견줌
    // ① 오늘 값은 아침 기록(8·12·16시)이면 하루가 덜 찬 값인데 지난주 같은 요일은 20시 기록까지 다 찬 값 → 오늘은 빼고 어제까지끼리. 20시 기록 뒤면 오늘까지
    // ② 채널 하나라도 마지막 기록이 끝 날보다 앞이면(오늘 기록이 아직 없음 등) 그 날까지로 맞춤
    const bt = /^(\d{4}-\d\d-\d\d) (\d\d?):/.exec(String(D.built || '')), part = bt && bt[1] === end && +bt[2] < 20;
    let ce = part ? addDays(end, -1) : end;
    okc.forEach(c => { const x = has(ce, c) ? ce : le(ce, c); if (x && x < ce) ce = x; });
    const cmpCur = ce >= mon ? span(mon, ce, okc) : null, cmpPrev = ce >= mon ? span(pm, addDays(ce, -7), okc) : null;
    const cmp = { end: ce, part, cur: cmpCur, prev: cmpPrev, ok: cmpCur != null && cmpPrev != null };
    const prev = span(pm, pe, okc);
    const P = D.items.filter(it => chs.includes(it.c) && OWN.includes(it.c) && it.t !== '스토리' && (S.ads || !it.ad));
    const posts = P.filter(it => it.d >= mon && it.d <= end), pposts = P.filter(it => it.d >= pm && it.d <= pe);
    return { mon, end, pm, pe, days, cur, prev, cmp, posts, pposts, okc };
  }
  // 막대 7칸(월~일). 오늘 = 진하게, 지난 날 = 연하게, 남은 날 = 빈 칸. 같은 요일 지난주 값은 가는 회색 막대
  // 칸 색 목록. 공식 계정과 hong이 함께한 공동작업은 [인스타, hong] 한 칸(반반, 2026-11-07 「공동작업이 성과에 어떤 영향을」). 오늘 칸 게시물(at)은 보드 항목에서 함께한 계정을 찾음
  const chOrder = L => L.map(it => { const x = it.at ? (tdItem(it) || it) : it, co = String(x.co || '').split(', '); return (x.c === 'hong._.video' && co.includes('jjuniv')) || (x.c === '인스타그램' && co.includes('hong._.video')) ? ['인스타그램', 'hong._.video'] : x.c; }).sort((a, b) => { const k = c => Array.isArray(c) ? 0.5 : OWN.indexOf(c); return k(a) - k(b); }), dow0 = d => (new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7;
  function weekBars(vals, prevs, lbl, unit, noDays, chsBy, mg, pmg) {
    // 개수 그래프는 월~금만. 토·일은 올린 날이거나 오늘일 때만 칸을 둠(2026-11-06 「토일은 정말 특이한 날 아니곤 안올리니까 빼도」)
    const lastD = vals.reduce((a, v, i) => v !== undefined ? i : a, -1), keep = WK_D.map((n, i) => !unit || i < 5 || vals[i] > 0 || prevs[i] > 0 || i === lastD), NM = WK_D.filter((n, i) => keep[i]);
    vals = vals.filter((v, i) => keep[i]); prevs = prevs.filter((v, i) => keep[i]); const CB = chsBy && chsBy.filter((v, i) => keep[i]); // 칸마다 채널 색(여러 채널을 볼 때, 2026-11-07 「채널색에 맞게」)
    // mg = 이번 주 칸마다 합친 날수(2 이상이면 앞의 기록 없는 날 증가가 들어 있어 연하게), pmg = 지난주 칸이 합친 값인지(2026-12-11)
    const MG = mg ? mg.filter((v, i) => keep[i]) : [], PMG = pmg ? pmg.filter((v, i) => keep[i]) : [];
    const all = vals.concat(prevs).filter(v => v != null && v !== undefined), mx = Math.max(1, ...all), w = 100 / vals.length;
    // unit = 개수 그래프: 한 개에 한 칸씩 쌓음(2026-11-06 「한개에 한칸으로 해서 한칸씩 쌓이는 형태」). 칸 높이는 많은 날 기준, 최소 4칸 높이로 나눠 1개가 꽉 차 보이지 않게
    const N = Math.max(4, mx), cg = 0.9, ch = (28 - (N - 1) * cg) / N;
    const r = (x, i, cls, wd) => {
      // 기록 없는 날(null): 0 막대 대신 점선 빈 칸(조회 그래프만, 지난주 칸은 그리지 않음)
      if (x === null && !unit && cls !== 'pv') return '<rect class="na" x="' + (i * w + w * (1 - wd) / 2).toFixed(2) + '" y="16" width="' + (w * wd).toFixed(2) + '" height="12" rx="0.8"><title>' + NM[i] + '요일 기록 없음</title></rect>';
      if (x == null) return '';
      if (!unit && (cls === 'pv' ? PMG[i] : MG[i] > 1)) cls += ' mg'; if (unit && x > 0) { let o = ''; for (let k = 0; k < x; k++) { const c = CB && cls !== 'pv' && CB[i] ? CB[i][k] : null, cs = Array.isArray(c) ? c : [c], cw = w * wd / cs.length; cs.forEach((cc, m) => { o += '<rect class="' + cls + '"' + (cc ? ' style="fill:' + chColor(cc) + '"' : '') + ' x="' + (i * w + w * (1 - wd) / 2 + m * cw).toFixed(2) + '" y="' + (28 - ch - k * (ch + cg)).toFixed(2) + '" width="' + cw.toFixed(2) + '" height="' + ch.toFixed(2) + '" rx="' + (cs.length > 1 ? 0 : 0.6) + '"/>'; }); } return o; } const hh = x ? Math.max(2, x / mx * 26) : 1; return '<rect class="' + cls + '" x="' + (i * w + w * (1 - wd) / 2).toFixed(2) + '" y="' + (28 - hh).toFixed(2) + '" width="' + (w * wd).toFixed(2) + '" height="' + hh.toFixed(2) + '" rx="0.8"/>'; };
    const last = vals.reduce((a, v, i) => v !== undefined ? i : a, -1);
    return '<svg class="kbars wk" viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label="' + esc(lbl) + '"><title>' + esc(lbl) + '</title>' +
      prevs.map((x, i) => r(x, i, 'pv', 0.72)).join('') + vals.map((x, i) => x === undefined ? '' : r(x, i, i === last ? 'on' : '', 0.46)).join('') + '</svg>' +
      (noDays ? '' : '<div class="kb-l" style="grid-template-columns:repeat(' + vals.length + ',minmax(0,1fr))">' + NM.map((n, i) => '<span' + (i === last ? ' class="on"' : '') + '>' + n + '</span>').join('') + '</div>');
  }
  const wkCmp = (cur, prev, unit) => prev == null || cur == null ? '' : prev === 0 ? (cur ? '지난주 같은 때 0' + unit : '') : '지난주 같은 때보다 <b class="num ' + dCls(cur / prev - 1) + '">' + dTxt(cur / prev - 1, 1) + '</b>';
  function calKpiHtml(chs, w) {
    const t = [];
    // ① 이번 주 늘어난 조회 + 요일별 막대(회색 = 지난주 같은 요일)
    // 2026-12-11: 기록 없는 날은 0이 아니라 빈 칸(점선) · 비교는 끝난 하루끼리(calWeek cmp)
    const naN = w.days.filter(x => x.v === null).length, cw = w.cmp, cmpT = cw.ok ? wkCmp(cw.cur, cw.prev, '') : '';
    const cmpS = cmpT ? cmpT.replace('지난주 같은 때보다', '지난주보다') + (cw.end < w.end ? ' · ' + md2(cw.end) + '까지' : '') : w.cur == null ? '일별 기록이 아직 없어요' : cw.part && cw.end < w.mon ? '오늘 기록은 하루가 덜 차 내일부터 비교' : '지난주 기록이 없어 비교 전';
    t.push(kpiTile('이번 주 늘어난 조회', w.cur == null ? '–' : '+' + fmtK(w.cur), naN && !cmpT ? '기록 없는 날 ' + naN + '일' : cmpS, '',
      weekBars(w.days.map(x => x.v), w.days.map(x => x.pv), '요일별 늘어난 조회 · 회색 = 지난주 같은 요일 · 점선 = 기록 없는 날', 0, false, null, w.days.map(x => x.mg > 1 ? x.mg : 0), w.days.map(x => x.pmg > 1)), w.cur == null ? '' : 'cw'));
    // ② 이번 주 올린 게시물 + 요일별 게시 수
    const cnt = (L, d0) => WK_D.map((n, k) => L.filter(it => it.d === addDays(d0, k)).length);
    const pc = cnt(w.posts, w.mon), ppc = cnt(w.pposts, w.pm);
    t.push(kpiTile('이번 주 올린 게시물', w.posts.length + '<small>개</small>', w.pposts.length || w.posts.length ? '지난주 같은 때 ' + w.pposts.length + '개' : '아직 없어요', '',
      weekBars(pc.map((x, i) => addDays(w.mon, i) <= w.end ? x : undefined), ppc, '요일별 게시 수 · 회색 = 지난주 · 반반 칸 = 공식 계정과 hong 공동작업', 1, false, chs.length > 1 ? WK_D.map((n, k) => chOrder(w.posts.filter(it => it.d === addDays(w.mon, k)))) : null), 'posts'));
    // ③ 팔로워 이번 주 변화(인스타·hong 매일 기록, 일요일 기록 → 지금)
    // D.fol 날짜 값 = 그날 마지막 기록이라 기준은 전날(일요일) 값. 2026-12-08 수정: 월요일 값을 기준으로 잡아 월요일엔 늘 「0명 · 지난주 0」, 요일 막대도 하루씩 밀렸음
    chs.filter(c => c === '인스타그램' || c === 'hong._.video').forEach(c => {
      if (t.length >= 3 && chs.length > 1 && c !== '인스타그램') return;
      const F = {}; (D.fol || []).filter(r => r[1] === c).forEach(r => { F[r[0]] = r[2]; });
      const live = TD.d && (TD.d.acct || []).find(a => a.c === c);
      const now = live && live.fol != null ? live.fol : F[w.end];
      const base = F[addDays(w.mon, -1)], pbase = F[addDays(w.pm, -1)], pnow = F[w.pe];
      if (now == null || base == null) return;
      const chg = now - base, pchg = pbase != null && pnow != null ? pnow - pbase : null;
      const dv = WK_D.map((n, k) => { const d = addDays(w.mon, k); if (d > w.end) return undefined; const a = F[addDays(d, -1)], b = d === w.end ? now : F[d]; return a != null && b != null ? b - a : null; });
      const mxAbs = Math.max(1, ...dv.filter(v => v != null && v !== undefined).map(Math.abs));
      t.push(kpiTile(chName(c) + ' 팔로워 이번 주', '<span class="' + (chg > 0 ? 'up' : chg < 0 ? 'down' : 'flat') + '">' + sgn(chg) + fmt(chg) + '</span><small>명</small>', '지금 ' + fmt(now) + '명' + (pchg != null ? ' · 지난주 ' + sgn(pchg) + fmt(pchg) : ''), '',
        '<svg class="kbars wk pm" viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label="요일별 팔로워 증감"><line x1="0" y1="14" x2="100" y2="14" class="zl"/>' + dv.map((v, i) => { if (v == null) return ''; const hh = Math.max(1, Math.abs(v) / mxAbs * 13); return '<rect class="' + (v < 0 ? 'dn' : 'up') + '" x="' + (i * 100 / 7 + 100 / 7 * 0.27).toFixed(2) + '" y="' + (v < 0 ? 14 : 14 - hh).toFixed(2) + '" width="' + (100 / 7 * 0.46).toFixed(2) + '" height="' + hh.toFixed(2) + '" rx="0.8"/>'; }).join('') + '</svg><div class="kb-l">' + WK_D.map(n => '<span>' + n + '</span>').join('') + '</div>', 'fol'));
    });
    if (chs.includes('유튜브') && chs.length === 1 && t.length < 4) { const x = acctTile('유튜브'); if (x) t.push(x); }
    // ④ 이번 주 게시물 초기 반응(2026-12-11 「잘 됨」이 최종 평가처럼 읽혀서): 이번 주 게시물은 모두 올린 지 14일 전이라 히트 판정 전 → 같은 날수 평소보다 빠른지·느린지만. 누르면 기준 설명(early)
    if (t.length < 4) {
      const J = w.posts.map(it => { const p = paceOf(it); return p && !(p.base && young(it)) ? (young(it) ? earlyOf(p.r) : tierOf(p.r)) : null; }), good = J.filter(x => x && /^hi/.test(x[1])).length, low = J.filter(x => x && x[1] === 'lo').length;
      t.push(kpiTile('이번 주 초기 반응', w.posts.length ? good + '<small>개 평소보다 빠름</small>' : '–', w.posts.length ? w.posts.length + '개 중 · 느림 ' + low + '개 · 판정은 14일 뒤' : '아직 없어요', '',
        w.posts.length ? '<div class="tdots">' + J.map((x, i) => '<i class="tier ' + (x ? x[1] : 'na') + '" title="' + esc(title(w.posts[i].n) + ' · ' + (x ? x[0] : '비교 전')) + '"></i>').join('') + '</div>' : '', w.posts.length ? 'early' : ''));
    }
    if (w.cur == null && t.length) t[0] = t[0].replace('<div class="kpi-t', '<div class="kpi-t kpi-none');
    return '<div class="kpi-row n' + t.length + '">' + t.join('') + '</div>';
  }
  // 지금 볼 것: 갱신할 때마다 다시 계산하는 주의 목록(최대 4줄). 게시물 줄은 누르면 상세
  // 로고만 있는 채널 뒤에는 「·」 대신 빈칸(2026-12-07 담당자 「로고 사이에 왜 .이 들어가지?」). hong처럼 글자가 붙으면 「·」 그대로
  const chSep = c => LOGO[c] && c !== 'hong._.video' ? ' ' : ' · ';
  const chTxt = c => LOGO[c] ? '<span class="chl">' + lg(c) + '</span>' : '<span class="hm-ch" style="--c:' + chInk(c) + '">' + esc(chName(c)) + '</span>';
  function attnHtml(chs, w) {
    const A = [], n = D.dates.length - 1, mi = D.dates.indexOf(w.mon), j = mi >= 0 && mi < n ? mi : n - 1;
    window.__attn = [];
    // 2026-12-13 「지금 볼 것」 = 지금 반응할 일, 급한 순(담당자 「배포해」, 홈 시안): 손보기 → 밀어주기 → 답 안 한 댓글 → 광고 노출 멈춤.
    // 그 뒤에 이번 주 줄(빠른·느린·다시 뜨는·안 올린 채널), 4줄이 넘으면 나머지는 접음
    const NOW = [], td = TD.d, tNow = new Date((td && td.ts) || Date.now()), seenIt = new Set();
    const TP = td ? (td.posts || []).filter(p => chs.includes(p.c) && p.v != null).map(p => ({ p, V: tdVerdict(p, tNow) })) : [];
    const tRow = (x, lab) => { const it = tdItem(x.p); if (it) seenIt.add(it);
      NOW.push(hmRow({ tag: it ? 'button' : 'div', attr: it ? 'type="button" data-wa="' + (window.__attn.push(it) - 1) + '"' : '', tip: x.V.why, thumb: tdThumb(x.p, 0), c: x.p.c, t: esc(title(x.p.n)), m: lab, v: '조회 ' + fmtK(x.p.v), r: '<b class="' + x.V.cls + '">' + vsP(x.V.vr) + ' · ' + x.V.w + '</b>' })); };
    const fx = TP.filter(x => x.V.w === '손보기').sort((a, b) => a.V.vr - b.V.vr)[0], ps = TP.filter(x => x.V.w === '밀어주기').sort((a, b) => b.V.vr - a.V.vr)[0];
    if (fx) tRow(fx, fx.p.c === '유튜브' ? '썸네일·제목 확인' : '캡션 첫 줄 확인');
    if (ps) tRow(ps, '스토리 재공유 후보');
    // 답 안 한 댓글: part=ig(기록 단계 igx가 하루 4번 받음, 최근 30일·서버가 40개까지) — attnMore가 받아 오면 다시 그림
    const ig = PART.ig, cmT = ig && (ig.todo || []).filter(r => chs.includes(r[0]));
    if (cmT && cmT.length) {
      const day = (td && td.today) || D.updated, nT = cmT.filter(r => String(r[1]).slice(0, 10) === day).length, one = [...new Set(cmT.map(r => r[0]))];
      NOW.push(hmRow({ tag: cmT[0][4] ? 'button' : 'div', attr: cmT[0][4] ? 'type="button" data-gourl="' + esc(cmT[0][4]) + '"' : '', tip: '최근 30일 · 우리 계정이 답글을 달지 않은 원댓글 · 누르면 가장 최근 댓글의 게시물', c: one.length === 1 ? one[0] : '', t: '답하지 않은 댓글', m: (nT ? '오늘 ' + nT + '개 · ' : '') + '최근 30일', v: cmT.length + (cmT.length >= 40 ? '개 넘음' : '개'), vc: nT ? 'down' : '', r: /\d\d:\d\d/.test(String(D.built || '').slice(11, 16)) ? '기록 ' + esc(String(D.built).slice(11, 16)) + ' 기준' : '' }));
    }
    // 광고 노출 멈춤: part=mt(메타 오늘 숫자, 서버 20분 저장). 10시 이후인데 오늘 노출 0인 캠페인 — 시트에서 켜짐·종료 전인 것만(끝난 캠페인 오알림 막기)
    const mt = ATT.mt;
    if (mt && mt.camps && S.ch === '전체' && String(mt.at || '') >= '10:00') {
      const day = mt.today, MS = (D.ads && D.ads.meta) || [];
      const stop = mt.camps.filter(c => !(c.today && c.today.imp)).filter(c => MS.some(m => m.n === c.n && m.st === 'active' && !(/^\d{4}-\d\d-\d\d$/.test(m.end || '') && m.end < day)));
      if (stop.length) NOW.push(hmRow({ tag: 'button', attr: 'type="button" data-goview="ads"', tip: stop.map(c => c.n).join(' · ') + ' · 예산·검토 상태 확인', c: '', t: '광고 노출이 멈췄어요', m: '메타 · ' + esc(stop[0].n) + (stop.length > 1 ? ' 외 ' + (stop.length - 1) + '개' : ''), v: '오늘 노출 0', vc: 'down', r: esc(mt.at) + ' 기준' }));
    }
    // 게시물 줄은 왼쪽에 썸네일(2026-12-07 담당자 「썸네일이 들어가면 좋겠는데」) — 다른 목록과 같은 ovImg
    const row = (lv, lab, c, t, val, it, r) => A.push(hmRow({ tag: it ? 'button' : 'div', attr: it ? 'type="button" data-wa="' + (window.__attn.push(it) - 1) + '"' : '', thumb: it ? ovImg(it, 'hm-th ov-th') : '', c, t, m: lab, v: val, vc: lv, r }));
    // 게시물 줄(2026-10-24): 오른쪽 위 = 결과(조회 315만), 오른쪽 아래 = 평소 대비(색). 숫자만 있으면 무엇이 몇 %인지 몰라서
    // 2026-12-11: 오른쪽 아래 = 「첫날·3일간」처럼 몇 날 기준 비교인지 함께(이번 주 게시물은 모두 올린 지 14일 전이라 최종 판정이 아님)
    const pRow = (lv, lab, it, r, e) => row('', lab, it.c, esc(title(it.n)), mName(it) + ' ' + fmtK(mainVal(it)), it, '<b class="' + lv + '">' + (e ? agName(e) + ' ' + vsP(r) : vsTxt(r)) + '</b>');
    // 낮은 조회만으로 원인을 정하지 않고 다음에 볼 지표만 안내(2026-12-11) — 상세에서 그 값을 바로 볼 수 있음
    const chkOf = it => it.c === '유튜브' ? (it.t === '1분 이하' ? '시청 비율 확인' : '클릭률·시청 지속 확인') : '도달·공유율 확인';
    // 이번 주 게시물 중 초기 반응이 가장 빠른 것 · 느린 것(같은 형식 같은 날수 평소 대비)
    const J = w.posts.map(it => ({ it, p: paceOf(it) })).filter(x => x.p && !(x.p.base && young(x.it))).sort((a, b) => b.p.r - a.p.r);
    // 「이 기간 인기 콘텐츠」 1위와 같은 게시물이면 빼서 두 칸에 같은 줄이 나오지 않게(2026-11-08 담당자)
    const top1 = chs.some(c => OWN.includes(c)) && (ovModel(chs).top[0] || {}).it;
    if (J.length && J[0].p.r >= 1.3 && J[0].it !== top1 && !seenIt.has(J[0].it)) pRow('up', '초기 반응 가장 빠름', J[0].it, J[0].p.r, J[0].p.e);
    const lo = J.filter(x => x.p.r < 0.7).pop();
    // 보관 후보는 종 알림으로 옮김(2026-11-08 담당자, notices 「보관 후보」)
    if (lo && !seenIt.has(lo.it)) pRow('down', '느림 · ' + chkOf(lo.it), lo.it, lo.p.r, lo.p.e);
    // 예전 게시물이 이번 주 다시 크게 늘었나(이번 주 늘어난 조회의 20% 이상 또는 5천 이상)
    if (j >= 0 && j < n) {
      const p = weekPart(chs, n, j);
      if (p) { const old = p.old.filter(it => it.d < w.mon && p.inc0(it) > 0).sort((a, b) => p.inc0(b) - p.inc0(a))[0]; if (old && (p.inc0(old) >= 5000 || (p.v && p.inc0(old) / p.v >= 0.2))) row('up', '예전 게시물이 다시 늘어요', old.c, esc(title(old.n)), mName(old) + ' +' + fmtK(p.inc0(old)), old, '이번 주'); }
    }
    // 팔로워가 크게 준 날 줄은 2026-11-08 뺌(담당자 「응 빼」 — 팔로워는 전략 5절 관찰 지표라 할 일 목록에 올리지 않음)
    // 이번 주 아직 안 올린 채널(평소 주 1개 이상, 3일 이상 지남)
    if (daysBetween(w.mon, w.end) >= 2) chs.filter(c => OWN.includes(c)).forEach(c => {
      if (w.posts.some(it => it.c === c)) return;
      const per = D.items.filter(it => it.c === c && it.t !== '스토리' && !it.ad && it.d >= addDays(w.mon, -56) && it.d < w.mon).length / 8;
      // 2026-12-11 다음 행동 연결: 캘린더 「공식 SNS 발행 일정」에 이번 주 남은 예정이 있으면 날짜, 없으면 「예정 없음」. 누르면 아래 게시 예정 칸으로
      const pl = ((TD.d && TD.d.plan) || []).filter(x => x[0] >= TD.d.today && x[0] <= addDays(w.mon, 6) && !/[(\[]보류[)\]]\s*$/.test(String(x[1]))).find(x => { const m = String(x[1]).match(/^\(([^)]+)\)/); return m && m[1].split('/').some(k => (/유튜브|숏츠|쇼츠/.test(k) ? '유튜브' : /hong|홍/.test(k) ? 'hong._.video' : '인스타그램') === c); });
      const pb = !!(TD.d && TD.d.plan && S.ch === '전체');
      if (per >= 1) A.push(hmRow({ tag: pb ? 'button' : 'div', attr: pb ? 'type="button" data-goplan="1"' : '', c, t: '이번 주 아직 안 올렸어요', m: '평소 ' + (Math.round(per * 10) / 10) + '개/주', v: pl ? '예정 ' + md2(pl[0]) : TD.d && TD.d.plan ? '예정 없음' : '', vc: pl ? '' : 'down', r: TD.d && TD.d.plan ? '발행 일정 기준' : '' }));
    });
    // 관련 분석으로 바로(2026-12-11): 이번 주 게시물 초기 반응 전체 · 전략 화면 KPI
    const go = (w.posts.length ? '<button type="button" class="btn sm" data-hk="early">이번 주 초기 반응 전체</button>' : '') + (chs.some(c => OWN.includes(c)) ? '<button type="button" class="btn sm" data-goview="strategy">KPI 전체 · 전략</button>' : '');
    // 2026-12-13: 지금 줄(NOW) 먼저, 이번 주 줄은 그 뒤. 앞 4줄만 보이고 나머지는 「N개 더」로 접음
    const ALL = NOW.concat(A), top4 = ALL.slice(0, 4), rest = ALL.slice(4);
    if (!ALL.length && !go) return '';
    const nowLab = td && td.ts ? new Date(td.ts).toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }) : esc(String(D.built || D.updated).slice(11, 16));
    return hmSec2('지금 볼 것', '지금 · ' + nowLab + ' 기준', (ALL.length ? '<div class="hm-list">' + top4.join('') + '</div>' + (rest.length ? '<details class="hm-fold"><summary class="hm-btn">' + rest.length + '개 더</summary><div class="hm-list">' + rest.join('') + '</div></details>' : '') : '<p class="hm-note">지금 따로 반응할 일이 없어요</p>') + (go ? '<div class="hm-go">' + go + '</div>' : ''));
  }
  // 주간 보고: 카톡·메일에 붙일 글(맨 위 숫자 + 요약 + 많이 큰 콘텐츠 + 데이터 주의)
  function reportText(chs) {
    const w = weekModel(chs), p = w && w.cur, L = [];
    const plain = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    L.push('[전주대 SNS 주간 현황] ' + D.updated + ' 기록 기준 · ' + adWord());
    L.push('');
    if (p) L.push('■ 늘어난 조회 +' + fmtK(p.v) + ' (' + dot(p.d0) + ' → ' + dot(p.d1) + ', ' + p.days + '일' + (p.nw.length ? ', 새 게시물 ' + p.nw.length + '개' : '') + ')');
    const c30 = pool({ channels: chs, since: addDays(D.updated, -30) }), cj = c30.filter(judged);
    if (cj.length) L.push('■ 최근 30일 히트율 ' + pct0(hitRate(cj)) + ' (' + cj.length + '개 중 ' + cj.filter(isHit).length + '개가 평소의 1.5배 이상)');
    L.push('■ 최근 30일 올린 게시물 ' + c30.length + '개' + (chs.length > 1 ? ' (' + chs.map(c => chName(c) + ' ' + c30.filter(it => it.c === c).length).join(', ') + ')' : ''));
    chs.forEach(c => {
      if (D.acctStale && D.acctStale[c]) return;
      const a = acctLatest(c);
      if (c === '인스타그램' && a.cur && a.cur.m['Profile followers'] != null) L.push('■ 인스타 팔로워 ' + fmt(a.cur.m['Profile followers']) + '명');
      if (c === '유튜브' && a.cur && a.cur.m['Gained subscribers'] != null) { const n = a.cur.m['Gained subscribers'] - (a.cur.m['Lost subscribers'] || 0); L.push('■ 유튜브 구독자 ' + sgn(n) + fmt(n) + '명 (지난주 새 구독 − 취소)'); }
    });
    // 요약 줄(화면의 덩어리 카드와 같은 내용을 글로)
    const sm = [], wm = weekModel(chs), pc = wm && wm.cur;
    if (pc) { let x = '- ' + wLab(pc) + ' 조회 +' + fmtK(pc.v) + (pc.nw.length ? ' · 새 게시물 ' + pc.nw.length + '개 +' + fmtK(pc.vn) + ' · 예전 게시물 +' + fmtK(pc.vo) : ''); if (wm.cmp) x += ' · 하루 평균 직전 ' + wm.cmp.days + '일 대비 ' + plain(dTxt(wm.cmp.d, 1)) + (wm.cmp.partial ? '(' + pc.ok.filter(c => !wm.cmp.chs.includes(c)).map(chName).join('·') + ' 제외)' : ''); else if (wm.prevStale.length) x += ' · 직전 기간은 ' + wm.prevStale.map(chName).join('·') + ' 자료가 멈춰 비교 안 함'; sm.push(x); }
    if (pc && pc.late.length) sm.push('- 늦게 들어온 예전 게시물 ' + pc.late.length + '개는 지금까지 쌓인 조회가 한꺼번에 잡혀 늘어난 합계에서 뺐어요');
    const cs = pool({ channels: chs, since: addDays(D.updated, -30) }).filter(judged).sort((a, b) => ratio(b) - ratio(a));
    if (cs.length) { sm.push('- 최근 30일 가장 잘 된 게시물: [' + chName(cs[0].c) + '] ' + title(cs[0].n) + ' · ' + mW(cs[0].c) + ' ' + vsTxt(ratio(cs[0]))); if (cs.length > 1) { const lw = cs[cs.length - 1]; sm.push('- 가장 낮은 게시물: [' + chName(lw.c) + '] ' + title(lw.n) + ' · ' + mW(lw.c) + ' ' + vsTxt(ratio(lw))); } }
    if (sm.length) { L.push(''); sm.forEach(x => L.push(x)); }
    if (p) {
      const old = p.old.filter(it => p.inc0(it) > 0).sort((a, b) => p.inc0(b) - p.inc0(a)).slice(0, 5);
      if (old.length) { L.push(''); L.push('이번 주 많이 늘어난 콘텐츠'); old.forEach((it, i) => L.push((i + 1) + '. [' + chName(it.c) + '] ' + title(it.n) + ' +' + fmtK(p.inc0(it)))); }
    }
    const st = chs.concat(S.ch === '전체' ? benchNames() : []).filter(c => D.stale && D.stale[c]);
    const as = chs.filter(c => D.acctStale && D.acctStale[c]);
    if (st.length || as.length) { L.push(''); L.push('※ 원본 데이터가 새로 안 들어온 곳: ' + st.concat(as.map(c => chName(c) + ' 계정 지표')).map(c => c.indexOf(' ') > 0 ? c : chName(c)).join(', ') + ' — 이번 증가 합계에서 뺐어요'); }
    L.push('※ 평소 = 같은 채널·같은 형식으로 최근 1년 올린 게시물 조회의 중간값 · 히트 = 평소의 1.5배 이상 · 올린 지 ' + AGE_MIN + '일이 안 된 게시물은 판정에서 빼요');
    return L.join('\n');
  }
  function copyText(s) {
    const ok = () => toast('주간 보고를 복사했어요'), bad = () => { const t = document.createElement('textarea'); t.value = s; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('복사하지 못했어요'); } t.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok, bad); else bad();
  }
  // 최근 게시물이 평소보다 빠른가(YouTube Realtime 방식) — 지금 조회(올린 지 e일) 또는 기록된 1·3·7일 뒤 값 중 가장 늦은 것 ÷ 같은 형식의 같은 날수 중간값
  function paceOf(it) {
    const age = daysBetween(it.d, D.updated), v = mainVal(it), cand = [];
    // 유튜브: 평소(「게시 후 조회」)는 분석 API 값이라 1~2일 늦게 채워짐 → 지금 값도 같은 분석 값(기록 it.h)으로 견줌.
    // 공개 조회수(it.L, 실시간)로 견주면 「실시간 3일치 ÷ 늦은 1~2일치」가 돼 늘 크게 나옴(2026-10-22 「세자리수 퍼센트가 나오는 이유」)
    const vNow = it.c === '유튜브' ? ((last0(it) || [])[0] || null) : v;
    if (age >= 1 && vNow > 0) cand.push([vNow, age]);
    (it.ag || []).slice().reverse().forEach(x => { if (x && x[0] > 0 && x[1] >= 1 && x[1] !== age) cand.push(x); });
    for (const [x, e] of cand) { const b = agAt(it.c, it.t, e, it); if (b && b.m > 0) return { r: x / b.m, e, b }; }
    // 같은 날수 비교 자료가 없으면: 지금까지 조회 ÷ 같은 형식 평소 게시물의 최종 조회(「평소 최종 조회 대비」로 따로 표시)
    const b = baseFor(it);
    return b && b.v > 0 && v != null ? { r: v / b.v, base: 1, v0: b.v } : null;
  }
  // 조회 모이는 중 게시물의 평소 대비: 같은 날수 평소가 있을 때만 배수(다 자란 게시물의 최종 조회와 견주면 늘 0.1배처럼 낮게 보임, 2026-10-21)
  function youngTxt(it) { const p = paceOf(it); return p && !p.base ? agName(p.e) + ' 조회 ' + vsTxt(p.r) : ''; }
  const youngWait = it => daysBetween(it.d, D.updated) < 1 ? '하루 지나면 올린 지 같은 날의 평소와 비교해요' : '올린 지 같은 날의 평소 자료가 아직 적어요';
  // 이번 주 게시물 목록에서 볼 값 고르기(2026-10-22 「조회 있는 부분을 누르면 목록이 뜨고 도달·좋아요·공유 등으로 볼 수 있게」)
  // 조회 = 올린 지 같은 날 평소와(paceOf). 도달 = 조회 비교에 「조회 대비 도달」이 평소보다 많고 적은 만큼을 곱해 짐작.
  // 좋아요·댓글·공유·저장 = 도달(유튜브는 조회) 대비 비율을 같은 형식 평소 비율과 비교(비율이라 올린 지 며칠이어도 견줄 수 있음)
  const RACE_M = [['v', '조회'], ['reach', '도달'], ['l', '좋아요', 1], ['cm', '댓글', 2], ['sh', '공유', 3], ['sv', '저장', 4]];
  const raceEv = it => it.tg === '이벤트' || /이벤트|EVENT|추첨|당첨|응모/i.test(it.n || '');
  // 2026-11-08 담당자 「수치만 보여주고, KPI 모드를 누르면 KPI 데이터」: 게시물 하나의 KPI 값(전략 KPI 7개와 같은 정의)
  // 인스타 = 공유율(공유 ÷ 도달, 도달 300 이상·이벤트 뺌, 목표 1.0%) + 캐러셀은 저장률(목표 0.3%) · 유튜브 롱폼 = 조회 ÷ 채널 롱폼 1년 중간값(목표 평소) + 3~10분은 시청 비율(목표 25%) · hong = 공유율(1.3%) · 쇼츠 = 시청 비율(70%)(2026-11-08)
  function kpiOf(it, ytB) {
    if (it.c === '인스타그램') {
      if (it.tg === '이벤트') return { na: '이벤트', tip: '이벤트는 공유·저장 KPI에서 빠져요' };
      const sh = k7Rate(it, 3), sv = it.t === '캐러셀' ? k7Rate(it, 4) : null;
      if (sh == null) return { na: '도달 모으는 중', tip: '도달 300 이상부터 공유율을 봐요' };
      return { v: '공유율 ' + pctA(sh), g: sh / KPI_D20.share, ok: sh >= KPI_D20.share, goal: sh >= KPI_D20.share ? '목표 넘음' : (Math.round((KPI_D20.share - sh) * 1000) / 10) + '%p 남음',
        sub: sv != null ? '저장률 ' + pctA(sv) : '', tip: '공유 ÷ 도달 · 목표 ' + pctA(KPI_D20.share) + (sv != null ? ' · 저장률 목표 ' + (KPI_D20.save * 100) + '%' : '') };
    }
    if (it.c === '유튜브' && it.t !== '1분 이하') {
      const p = young(it) ? paceOf(it) : null, r = young(it) ? (p ? p.r : null) : ytB ? mainVal(it) / ytB : null;
      const cp = it.t === '3~10분' ? cpAdj(it) : null;
      if (r == null) return { na: '조회 모이는 중', tip: '같은 날수 평소가 아직 없어요' };
      return { v: '롱폼 ' + vsP(r), g: r / KPI_D20.ytLong, ok: r >= KPI_D20.ytLong, goal: r >= KPI_D20.ytLong ? '목표 넘음' : Math.round((1 - r) * 100) + '% 남음',
        sub: cp != null ? '시청 비율 ' + pct0(cp) : '', tip: (young(it) ? '올린 지 같은 날 평소와 비교 · ' : '') + '채널 롱폼 1년 중간값 대비 · 목표 평소' + (cp != null ? ' · 시청 비율 목표 25%' : '') };
    }
    // 2026-11-08 hong·쇼츠 KPI: 게시물 하나는 비율(hong 공유율·쇼츠 시청 비율)로 목표와 견주고, 양(도달·참여 조회)은 아랫줄에만(덜 쌓인 게시물이 많아서)
    if (it.c === 'hong._.video') {
      const g = K4.k7hsh, sh = g.val(it);
      if (sh == null) return { na: '도달 모으는 중', tip: '도달 300 이상부터 공유율을 봐요' };
      return { v: '공유율 ' + pctA(sh), g: sh / g.tgt, ok: sh >= g.tgt, goal: sh >= g.tgt ? '목표 넘음' : g.gap(g.tgt - sh) + ' 남음',
        sub: it.r ? '도달 ' + fmtK(it.r) : '', tip: '공유 ÷ 도달 · 목표 ' + pctA(g.tgt) + ' · 게시물 도달 목표 ' + fmtK(K4.k7hr.tgt) + '(6개월 중간값)' + (it.co ? ' · Collab은 KPI 계산에서 빠져요' : '') };
    }
    if (it.c === '유튜브' && it.t === '1분 이하') {
      const g = K4.k7svr, vr = g.val(it);
      if (vr == null) return { na: '시청 모으는 중', tip: '평균 시청 값이 아직 없어요' };
      return { v: '시청 비율 ' + pct0(vr), g: vr / g.tgt, ok: vr >= g.tgt, goal: vr >= g.tgt ? '목표 넘음' : g.gap(g.tgt - vr) + ' 남음',
        sub: it.e ? '참여 조회 ' + fmtK(it.e) : '', tip: '평균 시청 ÷ 길이 · 목표 ' + pct0(g.tgt) + ' · 참여 조회 목표 ' + fmtK(K4.k7sev.tgt) + '(6개월 중간값)과 함께 봐요' };
    }
    return { na: 'KPI 없음', tip: '이 형식은 KPI가 없어요' };
  }
  // 2026-11-09 담당자 「최근 게시물은 없애고」 → 고르기 목록은 홈 「이 기간 인기 콘텐츠」(ovTopRows)로 옮김
  const raceSel = m => '<label class="race-m"><select id="raceM" aria-label="볼 값 고르기">' + RACE_M.map(x => '<option value="' + x[0] + '"' + (x[0] === m ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '<option value="kpi"' + (m === 'kpi' ? ' selected' : '') + '>KPI</option></select></label>';
  // 판정 단계(밤 10시 브리핑 BR_TIER와 같은 기준): 평소의 0.7배 미만 낮음 · 1.3배 미만 평소 수준 · 2배 잘 됨 · 5배 아주 잘 됨 · 그 이상 대박
  const tierOf = r => r < 0.7 ? ['낮음', 'lo'] : r < 1.3 ? ['평소 수준', 'mid'] : r < 2 ? ['잘 됨', 'hi'] : r < 5 ? ['아주 잘 됨', 'hi2'] : ['대박', 'hi3'];
  // 올린 지 14일 전 게시물(2026-12-11): 같은 단계 기준이지만 최종 평가가 아니라 「같은 날수 평소보다 빠른가」로 이름만 바꿈. 히트(14일 뒤 평소의 1.5배 이상)와 다른 기준
  const earlyOf = r => r < 0.7 ? ['평소보다 느림', 'lo'] : r < 1.3 ? ['평소 속도', 'mid'] : r < 2 ? ['빠름', 'hi'] : r < 5 ? ['아주 빠름', 'hi2'] : ['매우 빠름', 'hi3'];
  const EARLY_DEF = '초기 반응 = 올린 지 같은 날수의 같은 형식 평소 조회와 비교 · 1.3배 이상 빠름, 0.7배 미만 느림';
  const HIT_DEF = '히트 = 올린 지 ' + 14 + '일이 지난 뒤 조회가 같은 형식 평소(1년 중간값)의 1.5배 이상';
  function wireTop(chs) {
    document.querySelectorAll('.wa-r[data-wa]').forEach(b => b.addEventListener('click', () => { const it = (window.__attn || [])[+b.dataset.wa]; if (it) openDetail(it); }));
    document.querySelectorAll('.s2-r[data-si]').forEach(b => b.addEventListener('click', () => { const it = (window.__sum || [])[+b.dataset.si]; if (it) openDetail(it); }));
    document.querySelectorAll('.kpi-t[data-kpi]').forEach(b => { const go = () => openKpi(b.dataset.kpi, chs); b.addEventListener('click', go); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
    const bt = document.querySelector('.kpi-t.best'); if (bt && window.__best) { const go = () => openDetail(window.__best); bt.addEventListener('click', go); bt.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); }
    const c = $('repCopy'), p = $('repPrint');
    if (c) c.addEventListener('click', () => copyText(reportText(chs)));
    if (p) p.addEventListener('click', () => window.print());
  }
  function dayChg(w) {
    if (!w.cur) return '';
    if (w.cmp) return '<span class="mu" title="' + esc(cmpTitle(w)) + '">직전 ' + w.cmp.days + '일 대비</span> <b class="' + dCls(w.cmp.d) + '">' + dTxt(w.cmp.d, 1) + '</b>';
    if (w.prev && w.prev.v === 0) return '<span class="mu">그 전 기간 0</span>';
    return cmpLine(w);
  }
  function wkBar(p, col) {
    if (!p || !p.v) return '<div class="wk-bar"></div>';
    return '<div class="wk-bar"><i style="width:' + (p.vn / p.v * 100) + '%;background:' + col + '"></i><i style="width:' + (p.vo / p.v * 100) + '%;background:' + col + '55"></i></div>';
  }
  function wkCard(label, chs, col, foot, wide) {
    const m = S.wkM || 0;
    const st = m >= 3 ? Math.max(...chs.map(c => metStart(c, m))) : 0, jb = weekBase(D.dates.length - 1);
    const none = msg => '<div class="wk-card' + (wide ? ' wide' : '') + '"><div class="wk-h">' + label + '</div><div class="wk-v mu">–</div><div class="wk-s mu">' + msg + '</div>' + (foot ? '<div class="wk-f">' + foot + '</div>' : '') + '</div>';
    if (st < 0) return none('이 채널은 ' + MN[m] + ' 기록 없음');
    // 시작 기록보다 늦게 받기 시작한 지표: 예전 게시물 증가를 셀 수 없음
    if (st > jb) return none(jo(MN[m], '은', '는') + ' ' + md2(D.dates[st]) + ' 기록부터 받아요 · 1주일 증가는 다음 주부터 나와요');
    const w = weekModel(chs, m);
    if (!w || !w.cur) return '<div class="wk-card' + (wide ? ' wide' : '') + '"><div class="wk-h">' + label + '</div><div class="wk-v mu">–</div><div class="wk-s mu">' + (chs.every(c => staleAt(c, D.dates.length - 1)) ? '자료가 안 들어와 이번 기간은 셀 수 없음' : '두 기록 모두 있는 데이터 없음') + '</div>' + (foot ? '<div class="wk-f">' + foot + '</div>' : '') + '</div>';
    const p = w.cur;
    return '<div class="wk-card' + (wide ? ' wide' : '') + '" style="--c:' + col + '"><div class="wk-h">' + label + '</div>' +
      '<div class="wk-v num">+' + fmtK(p.v) + '<small>' + MN[m] + '</small></div>' + ((x => x ? '<div class="wk-s">' + x + '</div>' : '')(dayChg(w))) +
      wkBar(p, col) + '<div class="wk-l"><span><i style="background:' + col + '"></i>' + (p.nw.length ? '새 게시물 ' + p.nw.length + '개 <b class="num">' + fmtK(p.vn) + '</b>' : '새 게시물 없음') + '</span><span><i style="background:' + col + '55"></i>기존 게시물 <b class="num">' + fmtK(p.vo) + '</b></span></div>' +
      (foot ? '<div class="wk-f">' + foot + '</div>' : '') + '</div>';
  }
  function chFoot(ch) {
    if (D.acctStale && D.acctStale[ch]) return '계정 지표 <span class="warn">안 들어옴</span>';
    if (ch === '인스타그램') { const a = acctLatest(ch); const f = a.cur && a.cur.m['Profile followers']; if (f == null) return ''; const p = a.prev && a.prev.m['Profile followers']; return '팔로워 <b>' + fmt(f) + '명</b>' + (p != null ? ' ' + dNum(f - p, '명') : ''); }
    if (ch === '유튜브') { const a = acctLatest(ch); const g = a.cur && a.cur.m['Gained subscribers']; if (g == null) return ''; const l = a.cur.m['Lost subscribers'] || 0; return '구독자 증감 <b class="' + (g - l >= 0 ? 'up' : 'down') + '">' + sgn(g - l) + fmt(g - l) + '명</b>'; }
    const c = pool({ channels: [ch], since: addDays(D.updated, -30) }); return '최근 30일 게시물 <b>' + c.length + '개</b>';
  }
  function weekHtml(chs) {
    const m = wkMs(chs).some(x => x[0] === (S.wkM || 0)) ? (S.wkM || 0) : 0;
    S.wkM = m; DY.m = m + 3; window.__wkChs = chs;
    const w = weekModel(chs, m);
    if (!w || !w.cur) return '<section class="sec"><div class="sh"><div><h2>이번 주 현황</h2><p>기록이 2번 이상 쌓이면 기록 사이에 늘어난 조회가 나와요.</p></div></div></section>';
    const p = w.cur;
    const c30 = pool({ channels: chs, since: addDays(D.updated, -30) }).filter(judged), hits = c30.filter(isHit);
    let h = '<section class="sec" id="wkSec"><div class="sh"><div><h2>' + (chs.length > 1 ? '채널별 증가' : '이번 주 증가') + '</h2><p>' + md2(p.d0) + ' → ' + md2(p.d1) + ' 늘어난 ' + MN[m] + ' · ' + adWord() + (chs.some(c => staleAt(c, D.dates.length - 1)) ? ' · 자료 멈춤 ' + chs.filter(c => staleAt(c, D.dates.length - 1)).map(chName).join('·') + ' 제외' : '') + '</p></div><div class="seg" id="wkBy" aria-label="볼 지표">' + wkMs(chs).map(x => '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>').join('') + '</div></div>';
    if (chs.length > 1) {
      // 우리 채널 합계는 맨 위 핵심 숫자에 있으니 채널 카드만
      h += '<div class="wk-grid"><div class="wk-row">' + chs.map(ch => wkCard(badge(ch, 1), [ch], chColor(ch), chFoot(ch))).join('') + '</div></div>';
    } else {
      h += '<div class="wk-grid one">' + wkCard(badge(chs[0], 1), chs, chColor(chs[0]), chFoot(chs[0]) + ' · <span title="최근 30일 · 올린 지 ' + AGE_MIN + '일 지난 게시물">히트 <b>' + hits.length + '</b>/' + c30.length + '개</span>', true) + '</div>';
    }
    h += dailyHtml(chs);
    const mv = it => (m ? val(it, m) : mainVal(it)) || 0, nw = p.nw.slice().sort((a, b) => mv(b) - mv(a));
    const old = p.old.filter(it => p.inc0(it) > 0).sort((a, b) => p.inc0(b) - p.inc0(a)).slice(0, 5);
    // 새로 올린 콘텐츠가 없으면 빈 칸을 두지 않고 '많이 늘어난 콘텐츠' 하나만 넓게
    const oldBox = '<div><h3>' + (nw.length ? '많이 늘어난 기존 콘텐츠' : '많이 늘어난 콘텐츠') + '</h3><ol class="rank' + (nw.length ? '' : ' wide') + '" id="wkOld">' +
      (old.length ? rankRows(old, { rank: 1, top: it => '<span class="up">+' + fmtK(p.inc0(it)) + '</span>', right: it => MN[m] + ' 누적 <span class="num">' + fmtK(mv(it)) + '</span>' }) : '<li class="empty">이번 기간에 늘어난 콘텐츠가 없어요</li>') + '</ol></div>';
    // 목록은 접어 둔다(홈 길이 줄이기) — 펼친 상태는 S.wkOpen으로 지표 버튼을 눌러도 유지
    const lists = nw.length ? '<div class="two wk-lists"><div><h3>이번 주 올린 콘텐츠 <small>' + nw.length + '개</small></h3><ol class="rank" id="wkNew">' +
      rankRows(nw.slice(0, 8), { rank: 1, right: it => MN[m] + ' <span class="num">' + fmtK(mv(it)) + '</span>' }) + '</ol></div>' + oldBox + '</div>' : '<div class="wk-lists">' + oldBox + '</div>';
    h += '<details class="fold" id="wkFold"' + (S.wkOpen ? ' open' : '') + '><summary>콘텐츠 목록 <small>' + (nw.length ? '새 게시물 ' + nw.length + '개 · ' : '') + '많이 늘어난 ' + old.length + '개</small></summary>' + lists + '</details>';
    w.lists = { nw: nw.slice(0, 8), old };
    window.__wk = w;
    return h + '</section>';
  }
  // 일별 증가 — 「일별 합계」 탭(채널별 합계를 매일 기록)에서 하루 사이 늘어난 값
  const DY = { m: 3 };
  const DY_M = [[3, '조회'], [4, '좋아요'], [5, '댓글'], [6, '공유'], [7, '저장']];
  function dailyModel(chs) {
    const rows = (D.daily || []).filter(r => chs.includes(r[1]));
    const by = {}; rows.forEach(r => { (by[r[1]] = by[r[1]] || {})[r[0]] = r; });
    const dates = uniq(rows.map(r => r[0])).sort();
    const pts = [];
    for (let i = 1; i < dates.length; i++) {
      const a = dates[i - 1], b = dates[i], gap = daysBetween(a, b);
      if (gap > 4) continue; // 예전 월 단위 기록 사이는 제외
      const v = {}; let any = false;
      chs.forEach(c => { const x = by[c] && by[c][a], y = by[c] && by[c][b]; if (x && y && x[DY.m] != null && y[DY.m] != null) { v[c] = Math.max(0, y[DY.m] - x[DY.m]); any = true; } else v[c] = null; });
      if (any) pts.push({ d: b, from: a, gap, v });
    }
    return pts.slice(-30);
  }
  function dailyHtml(chs) {
    const pts = dailyModel(chs);
    const head = '<div class="dy"><div class="dy-h"><h3>일별 증가</h3></div>';
    if (!pts.length) return ''; // 일별 기록이 이틀치 쌓이기 전에는 칸을 숨긴다
    window.__dy = { pts, chs };
    return head + '<div class="dy-chart"><canvas id="dyC"></canvas></div><p class="note" title="원본이 안 바뀐 날은 기록을 쉬어서 다음 날 막대에 함께 들어가요 · 광고·비공개·제외 게시물은 따로 기록한 날부터 빼요">새 글과 기존 글의 하루 ' + (DY_M.find(x => x[0] === DY.m) || DY_M[0])[1] + ' 증가 합계</p></div>';
  }
  function wireDaily() {
    const box = document.querySelector('.dy'); if (!box) return;
    box.querySelectorAll('[data-dym]').forEach(b => b.addEventListener('click', () => { DY.m = +b.dataset.dym; box.outerHTML = dailyHtml(window.__dy ? window.__dy.chs : viewChannels()); wireDaily(); }));
    const M = window.__dy; if (!M || !$('dyC')) return;
    draw('dyC', { type: 'bar', data: { labels: M.pts.map(p => p.gap > 1 ? md2(p.from) + '~' + (p.from.slice(5, 7) === p.d.slice(5, 7) ? +p.d.slice(8, 10) : md2(p.d)) : md2(p.d)), datasets: M.chs.map(c => ({ label: chName(c), data: M.pts.map(p => p.v[c]), backgroundColor: chColor(c), stack: 's', borderRadius: 3, maxBarThickness: 30 })) },
      options: chartOpts({ layout: { padding: { top: 8 } }, plugins: { legend: { display: M.chs.length > 1, position: 'bottom' }, tooltip: { displayColors: true, callbacks: { title: c => { const p = M.pts[c[0].dataIndex]; return dot(p.from) + ' → ' + dot(p.d) + (p.gap > 1 ? ' (' + p.gap + '일)' : ''); }, label: c => c.dataset.label + ' +' + fmtK(c.raw) } } },
        scales: { x: { stacked: true, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 10, font: { size: 14 }, color: css('--muted') } }, y: { stacked: true, display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 4, font: { size: 14 }, color: css('--muted'), callback: v => fmtK(v) } } } }) });
  }
  function wireWeek() {
    wireDaily();
    const fd = $('wkFold'); if (fd) fd.addEventListener('toggle', () => { S.wkOpen = fd.open; });
    document.querySelectorAll('#wkBy button').forEach(b => b.addEventListener('click', () => { S.wkM = +b.dataset.v; const el = $('wkSec'); if (el) { el.outerHTML = weekHtml(window.__wkChs || viewChannels()); wireWeek(); } }));
    const w = window.__wk; if (!w || !w.lists) return; wireRank($('wkNew'), w.lists.nw); wireRank($('wkOld'), w.lists.old); }

  // ═════════ 홈 ② 콘텐츠 성적 추이 — 채널별로 따로, 중앙값 ═════════
  const TR = { m: 'per', p: '1y', u: 'auto', more: false };
  const TR_CORE = 4; // 지표 버튼은 앞의 4개만 보이고 나머지는 '더보기'
  const TR_M = [['per', '게시물당 조회'], ['ratio', '조회 평소 대비'], ['hit', '히트율'], ['posts', '게시 수'], ['like', '게시물당 좋아요'], ['cmt', '게시물당 댓글'], ['share', '게시물당 공유'], ['save', '게시물당 저장'], ['reach', '게시물당 도달']];
  // 게시물 값 꺼내기: 조회·좋아요·댓글·공유·저장(누적 기록) · 도달(it.r, 인스타)
  const TR_GET = { per: it => mainVal(it), like: it => val(it, 1), cmt: it => val(it, 2), share: it => val(it, 3), save: it => val(it, 4), reach: it => it.r };
  const TR_SUM = ['like', 'cmt', 'share', 'save', 'reach']; // 「우리 채널 전체」 칸에서는 이 지표를 합계로
  const TR_P = [['1m', '1달', 30], ['3m', '3달', 91], ['6m', '6달', 182], ['1y', '1년', 365], ['3y', '3년', 1095], ['all', '전체', null]];
  const TR_U = [['day', '일'], ['week', '주'], ['month', '월'], ['quarter', '분기'], ['year', '연']];
  const TR_AUTO = { '1m': 'day', '3m': 'week', '6m': 'month', '1y': 'month', '3y': 'quarter', all: 'year' };
  const trUnit = () => TR.u === 'auto' ? TR_AUTO[TR.p] : TR.u;
  function trKey(d, u) { return u === 'day' ? d : u === 'week' ? isoWeek(d) : u === 'year' ? d.slice(0, 4) : u === 'quarter' ? d.slice(0, 4) + '-Q' + (((+d.slice(5, 7)) + 2) / 3 | 0) : d.slice(0, 7); }
  function trLabel(k, u) { return u === 'day' || u === 'week' ? (+k.slice(5, 7)) + '/' + (+k.slice(8, 10)) + (u === 'week' ? '주' : '') : u === 'year' ? k : u === 'quarter' ? k.slice(2, 4) + '년 ' + k.slice(6) + '분기' : k.slice(2, 4) + '.' + k.slice(5, 7); }
  const trStart = (k, u) => u === 'day' || u === 'week' ? k : u === 'year' ? k + '-01-01' : u === 'quarter' ? k.slice(0, 4) + '-' + String((+k.slice(6) - 1) * 3 + 1).padStart(2, '0') + '-01' : k + '-01';
  function trBuckets(from, to, u) {
    if (u === 'day' || u === 'week') { const out = []; let d = u === 'week' ? isoWeek(from) : from; while (d <= to) { out.push(d); d = addDays(d, u === 'week' ? 7 : 1); } return out; }
    const out = []; let d = from.slice(0, 7) + '-01';
    while (d <= to) { const k = trKey(d, u); if (!out.length || out[out.length - 1] !== k) out.push(k); d = monthStart(d, 1); }
    return out;
  }
  function trVal(arr) {
    if (TR.m === 'posts') return arr.length;
    if (!arr.length) return null;
    if (TR_GET[TR.m]) return median(arr.map(TR_GET[TR.m]));
    if (TR.m === 'ratio') return median(arr.map(ratio));
    return hitRate(arr);
  }
  const trFmt = v => v == null ? '–' : TR.m === 'ratio' ? vsP(v) : TR.m === 'hit' ? pct0(v) : TR.m === 'posts' ? fmt(v) + '개' : fmtK(v);
  // 그래프 칸: 전체 탭 = 우리 채널 전체 · 인스타 · 홍비디오 · 타 대학 (2×2), 채널 탭 = 그 채널 하나
  function trPanels(chs) {
    if (S.ch !== '전체') return chs.map(ch => ({ kind: 'own', ch, chs: [ch] }));
    const P = [{ kind: 'all', chs: OWN, label: '우리 채널 전체' }, { kind: 'own', ch: '인스타그램', chs: ['인스타그램'] }, { kind: 'own', ch: 'hong._.video', chs: ['hong._.video'] }];
    if (benchNames().length) P.push({ kind: 'bench', chs: ['인스타그램'].concat(benchNames()), label: '타 대학' });
    return P;
  }
  // 타 대학은 조회가 릴스만 공개돼 좋아요 기준 (우리 인스타도 같은 기준으로 같이 그림)
  const likeHidden = ch => { const a = D.items.filter(it => it.c === ch && it.t !== '스토리').map(it => val(it, 1)); return a.length >= 3 && median(a) === 0; };
  function trValP(p, arr, ch) {
    if (p.kind === 'own') return trVal(arr);
    if (p.kind === 'all') { if (TR.m === 'per') return arr.length ? median(arr.map(ratio)) : null; if (TR_SUM.includes(TR.m)) { const xs = arr.map(TR_GET[TR.m]).filter(v => v != null); return xs.length ? sum(xs) : null; } return trVal(arr); }
    if (TR.m === 'posts') return arr.length;
    if (['share', 'save', 'reach'].includes(TR.m)) return ch === '인스타그램' ? trVal(arr) : null; // 타 대학은 공유·저장·도달 비공개
    if (TR.m === 'cmt') return arr.length ? median(arr.map(it => val(it, 2))) : null;
    if (!arr.length || likeHidden(ch)) return null;
    if (TR.m === 'ratio') return median(arr.map(likeRatio));
    if (TR.m === 'hit') { const r = arr.map(likeRatio).filter(x => x != null); return r.length ? r.filter(x => x >= HIT).length / r.length : null; }
    return median(arr.map(it => val(it, 1)));
  }
  const trMetricP = p => p.kind === 'all' && TR.m === 'per' ? 'ratio' : p.kind === 'bench' && TR.m === 'per' ? 'like' : TR.m;
  const trFmtP = (p, v) => { const m = trMetricP(p); return v == null ? '–' : m === 'ratio' ? vsP(v) : m === 'hit' ? pct0(v) : m === 'posts' ? fmt(v) + '개' : fmtK(v); };
  function trModel(chs) {
    const per = TR_P.find(p => p[0] === TR.p), u = trUnit();
    const P = trPanels(chs);
    const allChs = uniq(P.flatMap(p => p.kind === 'bench' ? [] : p.chs));
    const first = D.items.filter(it => allChs.includes(it.c)).map(it => it.d).sort()[0] || D.updated;
    const from = per[2] ? addDays(D.updated, -per[2] + 1) : first;
    let keys = trBuckets(from < first ? first : from, D.updated, u);
    // 기간 시작이 구간 중간이면 그 구간은 빼서(잘린 구간) 끝까지 다 찬 구간만 그림
    if (per[2] && keys.length > 1 && trStart(keys[0], u) < from) keys = keys.slice(1);
    const since0 = trStart(keys[0], u);
    const curK = trKey(D.updated, u);
    return P.map(p => {
      const L = pool({ channels: p.chs, since: since0, until: D.updated });
      const grp = arr => { const g = {}; arr.forEach(it => { const k = trKey(it.d, u); (g[k] = g[k] || []).push(it); }); return g; };
      const series = (p.kind === 'bench' ? p.chs : [null]).map(ch => {
        const arr = ch ? L.filter(it => it.c === ch) : L, g = grp(arr);
        const f0 = D.items.filter(it => ch ? it.c === ch : p.chs.includes(it.c)).map(it => it.d).sort()[0];
        const k0 = f0 ? trKey(f0, u) : '9999'; // 데이터 시작 전 구간은 0이 아니라 빈칸
        return { ch, g, data: keys.map(k => k < k0 ? null : trValP(p, g[k] || [], ch)) };
      });
      const main = p.kind === 'bench' ? series[0] : series[0]; // 큰 숫자: 타 대학 칸은 우리 인스타 값
      const done = keys.map((k, i) => main.data[i]).filter((v, i) => keys[i] !== curK && v != null);
      const rf = p.kind === 'bench' ? likeRatio : ratio;
      const top = (p.kind === 'bench' ? L.filter(it => it.c !== '인스타그램' && !likeHidden(it.c)) : L).filter(it => rf(it) != null).sort((a, b) => rf(b) - rf(a)).slice(0, 2);
      return Object.assign({}, p, { keys, series, last: done[done.length - 1], prev: done[done.length - 2], top, rf, curK, n: L.length });
    });
  }
  function trendHtml(chs) {
    const M = trModel(chs); window.__tr = M; window.__trChs = chs;
    const u = trUnit(), mName = TR_M.find(m => m[0] === TR.m)[1];
    const medTip = TR_GET[TR.m] || TR.m === 'ratio' ? jo(mName, '은', '는') + ' 중간값이라 히트 한두 개에 흔들리지 않아요' : '';
    const notes = [adWord(), '흐린 막대 = 진행 중'];
    const per = TR_P.find(p => p[0] === TR.p);
    const ownChs = uniq(M.filter(p => p.kind !== 'bench').flatMap(p => p.chs));
    const cn = covNote(ownChs, per[2] ? addDays(D.updated, -per[2] + 1) : '0000');
    if (ownChs.includes('유튜브') && (TR.p === '3y' || TR.p === 'all') && ['per', 'like'].includes(TR.m)) notes.push('유튜브 긴 영상은 오래된 연도일수록 조회가 오래 쌓여 많아 보여요');
    let h = '<section class="sec" id="trSec"><div class="sh"><div><h2' + (medTip ? ' title="' + esc(medTip) + '"' : '') + '>채널 현황</h2><p>' + esc(notes.join(' · ')) + (cn ? '<br><span class="warn">' + ICO.warn + ' ' + esc(cn) + '</span>' : '') + '</p></div></div>' +
      '<div class="tr-ctl"><div class="chips">' + TR_M.filter((m, i) => i < TR_CORE || TR.more || m[0] === TR.m).map(m => '<button class="chip" type="button" data-trm="' + m[0] + '" aria-pressed="' + (TR.m === m[0]) + '">' + m[1] + '</button>').join('') +
        '<button class="chip more-chip" type="button" data-trmore="1" aria-expanded="' + TR.more + '">' + (TR.more ? '접기' : '더보기') + '</button></div>' +
      '<div class="tr-pu"><div class="seg">' + TR_P.map(p => '<button type="button" data-trp="' + p[0] + '" aria-pressed="' + (TR.p === p[0]) + '">' + p[1] + '</button>').join('') + '</div>' +
      // 단위(일·주·월…)는 기간에 맞춰 자동 — 「더보기」를 펼쳤을 때만 버튼
      (TR.more || TR.u !== 'auto' ? '<div class="seg">' + TR_U.map(x => '<button type="button" data-tru="' + x[0] + '" aria-pressed="' + (u === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' : '') + '</div></div>' +
      '<div class="tr-grid' + (M.length === 1 ? ' one' : M.length === 4 ? ' two' : '') + '">';
    const LASTW = { day: '어제', week: '지난주', month: '지난달', quarter: '지난 분기', year: '작년' }[u], PREVW = { day: '전날', week: '전주', month: '전달', quarter: '전 분기', year: '전년' }[u];
    M.forEach((s, i) => {
      const d = s.last != null && s.prev ? (s.last - s.prev) / Math.abs(s.prev) : null;
      const head = s.kind === 'own' ? badge(s.ch, 1) : '<b class="tr-l">' + esc(s.label) + '</b>';
      const empty = s.series.every(x => x.data.every(v => v == null));
      // 카드 설명은 한 줄: 「게시물당 조회 · 지난달 · 전달 대비」 — 긴 설명은 마우스 올림
      const cap = empty ? '이 채널은 ' + mName.replace('게시물당 ', '') + ' 데이터 없음' : s.kind === 'all' ? (trMetricP(s) === 'ratio' && TR.m !== 'ratio' ? '<span title="채널마다 조회 규모가 달라 평소 대비로 합쳐요">평소 대비로 바꿔 합침</span>' : TR_SUM.includes(TR.m) ? '세 채널 합계' : '세 채널 합쳐서') + ' · ' + LASTW
        : s.kind === 'bench' ? (['share', 'save', 'reach'].includes(TR.m) ? '<span title="공유·저장·도달은 타 대학이 비공개라 우리 인스타만 보여요">우리 인스타만</span>' : TR.m === 'cmt' || TR.m === 'posts' ? '큰 숫자는 우리 인스타' : '<span title="타 대학은 릴스만 조회가 공개돼 좋아요로 비교해요">게시물당 좋아요 · 큰 숫자는 우리 인스타</span>') : esc(mName) + ' · ' + LASTW + ' · ' + PREVW + ' 대비';
      h += '<div class="tr-card"><div class="tr-h">' + head + '<span class="tr-v num">' + trFmtP(s, s.last) + '</span>' +
        (d == null ? '' : '<span class="tr-d ' + dCls(d) + '">' + dTxt(d) + '</span>') + '</div>' +
        '<div class="tr-cap">' + cap + '</div>' +
        (s.kind === 'bench' ? '<div class="tr-lg">' + s.series.map(x => '<span><i style="background:' + chColor(x.ch) + '"></i>' + esc(x.ch === '인스타그램' ? '우리 인스타' : chName(x.ch)) + (likeHidden(x.ch) && TR.m !== 'posts' ? ' <small>비공개</small>' : '') + '</span>').join('') + '</div>' : '') +
        (empty ? '<div class="tr-chart tr-empty">데이터 없음</div>' : '<div class="tr-chart"><canvas id="trC' + i + '"></canvas></div>') +
        // 잘 된 게시물 목록은 「더보기」를 펼쳤을 때만(그래프 카드를 짧게)
        (TR.more && s.top.length ? '<div class="tr-top"><span>이 기간 히트 게시물</span>' + s.top.map((it, j) => '<button type="button" data-trt="' + i + ':' + j + '"><span class="tr-tt">' + (s.kind === 'own' ? '' : '<b class="hm-who">' + esc(chName(it.c)) + '</b> · ') + esc(title(it.n)) + '</span> <b>' + vsP(s.rf(it)) + '</b></button>').join('') + '</div>' : '') +
        '</div>';
    });
    return h + '</div></section>';
  }
  function wireTrend() {
    const sec = $('trSec'), M = window.__tr; if (!sec || !M) return;
    const re = () => { sec.outerHTML = trendHtml(window.__trChs); wireTrend(); };
    sec.querySelectorAll('[data-trm]').forEach(b => b.addEventListener('click', () => { TR.m = b.dataset.trm; re(); }));
    sec.querySelectorAll('[data-trmore]').forEach(b => b.addEventListener('click', () => { TR.more = !TR.more; re(); }));
    sec.querySelectorAll('[data-trp]').forEach(b => b.addEventListener('click', () => { TR.p = b.dataset.trp; TR.u = 'auto'; re(); }));
    sec.querySelectorAll('[data-tru]').forEach(b => b.addEventListener('click', () => { TR.u = b.dataset.tru; re(); }));
    sec.querySelectorAll('[data-trt]').forEach(b => b.addEventListener('click', () => { const [i, j] = b.dataset.trt.split(':').map(Number); openDetail(M[i].top[j]); }));
    const u = trUnit();
    M.forEach((s, i) => {
      const multi = s.series.length > 1;
      const ds = s.series.map(x => {
        const col = s.kind === 'all' ? css('--jj') : chColor(x.ch || s.ch);
        return { label: x.ch ? chName(x.ch) : s.label || chName(s.ch), data: x.data, backgroundColor: s.keys.map(k => k === s.curK ? col + '55' : col), borderRadius: 3, maxBarThickness: multi ? 12 : 34, minBarLength: 2, categoryPercentage: multi ? 0.8 : 0.8, barPercentage: multi ? 0.9 : 0.9 };
      });
      draw('trC' + i, { type: 'bar', data: { labels: s.keys.map(k => trLabel(k, u)), datasets: ds }, plugins: trMetricP(s) === 'posts' ? [unitCells] : [],
        options: chartOpts({ layout: { padding: { top: 8 } }, plugins: { tooltip: { displayColors: multi, callbacks: { title: c => trLabel(s.keys[c[0].dataIndex], u) + (s.keys[c[0].dataIndex] === s.curK ? ' (진행 중)' : ''), label: c => (multi ? c.dataset.label + ' ' : '') + trFmtP(s, c.raw) + ' · 게시 ' + ((s.series[c.datasetIndex].g[s.keys[c.dataIndex]] || []).length) + '개' } } },
          scales: { x: { ticks: { maxTicksLimit: 7, maxRotation: 0, autoSkip: true, font: { size: 14, weight: '500' }, color: css('--muted') } },
            y: { display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 4, font: { size: 14 }, color: css('--muted'), callback: v => { const m = trMetricP(s); return m === 'ratio' ? (+v === 1 ? '평소' : vsP(+v)) : m === 'hit' ? Math.round(v * 100) + '%' : fmtK(v); } } } } }) });
    });
  }

  // ═════════ 홈 ③ 타 대학 비교 ═════════
  const BC = { p: 182, ar: 'jb', ym: 'subs' }; // ym = 유튜브 비교 막대 지표(새로고침 전까지) // ar = 릴스·유튜브 비교 학교 범위(jb 전북 4곳 기본 · hn 호남권 전체, 2026-10-30 담당자 「전북 3개 대학만 보여주고 버튼으로 호남권」)
  // 타 대학 비교 기간(BC.p = 일수, 7 = 지난주 월~일, 2026-11-07 「지난주도 나오게」)
  const bcLW = () => BC.p === 7;
  const bcFrom = () => bcLW() ? addDays(monOf(D.updated), -7) : addDays(D.updated, -BC.p);
  const bcTo = () => bcLW() ? addDays(monOf(D.updated), -1) : D.updated;
  const bcLab = () => bcLW() ? md2(bcFrom()) + '~' + md2(bcTo()) : '최근 ' + ({ 30: 1, 91: 3, 182: 6, 365: 12 })[BC.p] + '개월';
  function benchRows(days) {
    const f = bcLW() ? bcFrom() : addDays(D.updated, -days + 1), t = bcTo();
    return ['인스타그램'].concat(benchNames()).map(ch => {
      const L = D.items.filter(it => it.c === ch && it.t !== '스토리' && it.d >= f && it.d <= t && !it.ad);
      const likes = L.map(it => val(it, 1)).filter(v => v != null);
      const hidden = L.length >= 3 && median(likes) === 0;
      const reels = L.filter(it => /릴스/.test(it.t)).map(it => val(it, 0)).filter(v => v > 0);
      // 주당 게시: 기간 시작이 그 채널 수집 시작보다 앞이면 수집 시작일부터 센다
      const first = D.items.filter(it => it.c === ch).map(it => it.d).sort()[0];
      const span = bcLW() ? 7 : Math.max(7, first && first > f ? daysBetween(first, D.updated) + 1 : days);
      return { ch, n: L.length, wk: L.length / (span / 7), like: hidden || !likes.length ? null : median(likes), hidden, reel: reels.length ? median(reels) : null, nr: reels.length };
    });
  }
  function benchCmpHtml() {
    const R = benchRows(BC.p);
    const firstB = D.items.filter(it => isBench(it.c)).map(it => it.d).sort()[0];
    const blk = (ttl, key, f, why) => {
      const mx = Math.max(...R.map(r => r[key] || 0)) || 1;
      return '<div class="bc-b"><h3>' + ttl + '</h3>' + R.map(r => '<div class="bc-r' + (r.ch === '인스타그램' ? ' ours' : '') + '"><span class="bc-n">' + badge(r.ch, 'chip') + '</span>' +
        '<span class="bc-t">' + (r[key] == null ? '' : '<i style="width:' + Math.max(2, r[key] / mx * 100) + '%;background:' + chColor(r.ch) + '"></i>') + '</span>' +
        '<span class="bc-v num">' + (r[key] == null ? '<span class="mu">' + why(r) + '</span>' : f(r)) + '</span></div>').join('') + '</div>';
    };
    return '<section class="sec" id="bcSec"><div class="sh"><div><h2>타 대학 비교</h2><p>인스타그램 · ' + bcLab() + ' 게시물 · 게시물당 값은 중간값' + (firstB ? ' · 타 대학 데이터는 ' + dot(firstB) + '부터' : '') + '</p></div>' +
      '<div class="seg">' + [[7, '지난주'], [30, '1개월'], [91, '3개월'], [182, '6개월'], [365, '12개월']].map(p => '<button type="button" data-bcp="' + p[0] + '" aria-pressed="' + (BC.p === p[0]) + '">' + p[1] + '</button>').join('') + '</div></div>' +
      '<div class="bc-grid">' + blk('게시물당 좋아요', 'like', r => fmtK(r.like), r => r.hidden ? '비공개' : '데이터 없음') +
      blk('릴스 조회', 'reel', r => fmtK(r.reel), () => '데이터 없음') +
      blk('주당 게시', 'wk', r => r.wk.toFixed(1) + '개/주', () => '–') + '</div>' +
      '<p class="note">타 대학은 릴스만 조회가 공개돼요' + (BC.p <= 30 ? ' · ' + (bcLW() ? '지난주' : '1개월') + '는 게시물이 적어 한두 개에 크게 흔들려요' : '') + (S.ch === '전체' ? ' · 자세한 비교는 위 「타 대학」 탭' : '') + '</p></section>';
  }

  // ───────── 타 대학 어제 올린 콘텐츠(2026-11-01 담당자 「평일에는 전날 어떤 콘텐츠 올렸는지 리스트로, 대학별로 하나씩」) ─────────
  // 평일 기록에만 보임(주말엔 숨김). 월요일은 지난주 월~일 전체(2026-11-16 담당자 「배포해」 — 세 대학·우리 모두 토·일 게시가 9주 0건이라 「금~일」은 금요일만 보여 매주 비었음). 인스타 = 보드 게시물(누르면 자세히), 유튜브 = ?part=ytb 공개 영상(불러오면 다시 그림)
  function ydayRange() {
    const wd = new Date(D.updated + 'T00:00:00').getDay();
    if (wd === 0 || wd === 6) return null;
    return wd === 1 ? [addDays(D.updated, -7), addDays(D.updated, -1), '지난주'] : [addDays(D.updated, -1), addDays(D.updated, -1), '어제'];
  }
  const YD = [];
  function ydayHtml() {
    const R = ydayRange(); if (!R) return '';
    const [f, t, lab] = R, Y = PART.ytb, wk = f !== t;
    const ytName = ch => Object.keys(YTB_IG).find(k => YTB_IG[k] === ch);
    const when = d => wk ? ['일', '월', '화', '수', '목', '금', '토'][new Date(d + 'T00:00:00').getDay()] + '요일' : '';
    YD.length = 0;
    const cards = benchNames().map(ch => {
      const L = D.items.filter(it => it.c === ch && it.t !== '스토리' && it.d >= f && it.d <= t).sort((a, b) => a.d < b.d ? 1 : -1);
      const V = Y && Y.v ? Y.v.filter(r => r[0] === ytName(ch) && r[2] >= f && r[2] <= t) : [];
      const hid = likeHidden(ch);
      // 게시물 주소가 있으면 인스타로 바로(@130~), 없으면 보드 상세
      const ig = L.map(it => hmRow(Object.assign(it.u ? { tag: 'a', attr: 'href="' + esc(it.u) + '" target="_blank" rel="noopener"' } : { tag: 'li', cls: 'hm-rk', attr: 'tabindex="0" data-yd="' + (YD.push(it) - 1) + '"' }, {
        thumb: '<span class="hm-th ov-th" style="--c:' + chColor(ch) + '" aria-hidden="true"><b>' + esc(typeShort(it.t)) + '</b></span>',
        t: esc(title(it.n)), m: ['인스타', when(it.d)].filter(Boolean).join(' · '),
        r: /릴스/.test(it.t) && val(it, 0) ? '조회 <span class="num">' + fmtK(val(it, 0)) + '</span>' : hid ? '<span class="mu">좋아요 비공개</span>' : '좋아요 <span class="num">' + fmtK(val(it, 1)) + '</span>' })));
      const yt = V.map(r => hmRow({ tag: 'a', attr: 'href="https://www.youtube.com/watch?v=' + esc(r[1]) + '" target="_blank" rel="noopener"',
        thumb: '<span class="hm-th ov-th" style="--c:' + chColor(ch) + '" aria-hidden="true"><img loading="lazy" alt="" src="' + ytThumb(esc(r[1]), r[4] != null && r[4] <= 180) + '" ' + IMG_ERR + '></span>',
        t: esc(r[3]), m: ['유튜브', r[4] != null && r[4] <= 60 ? '쇼츠' : '', when(r[2])].filter(Boolean).join(' · '), r: r[5] != null ? '조회 <span class="num">' + fmtK(r[5]) + '</span>' : '' }));
      const n = ig.length + yt.length;
      const igS = L.map(it => /릴스/.test(it.t) && val(it, 0) ? val(it, 0) : hid ? -1 : val(it, 1) || 0);
      const rows = ig.map((h, i) => [igS[i], h]).concat(yt.map((h, i) => [V[i][5] == null ? -1 : V[i][5], h])).sort((a, b) => b[0] - a[0]).map(x => x[1]).join('');
      return '<div class="yd-b"><div class="yd-h"><b><i class="hm-dot" style="background:' + chColor(ch) + '"></i>' + esc(chName(ch)) + '</b><span>' + (n ? n + '개' : '') + '</span></div>' +
        (n ? '<ol class="hm-list">' + rows + '</ol>' : '<p class="yd-e">' + lab + ' 올린 게시물이 없어요</p>') + '</div>';
    });
    return '<section class="sec" id="ydSec"><div class="sh"><div><h2>' + lab + ' 올린 콘텐츠</h2><p>' + (wk ? md2(f) + '~' + md2(t) : md2(f)) + '</p></div></div>' +
      '<div class="yd-grid">' + cards.join('') + '</div><p class="note">스토리 빼고 · 숫자는 지금까지 받은 값' + (Y ? '' : ' · 유튜브는 불러오는 중') + '</p></section>';
  }
  function wireYday() {
    const sec = $('ydSec'); if (!sec) return;
    sec.querySelectorAll('[data-yd]').forEach(li => {
      const go = () => openDetail(YD[+li.dataset.yd]);
      li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    });
  }
  function paintYday() { const sec = $('ydSec'); if (sec) { sec.outerHTML = ydayHtml(); wireYday(); } }

  // ───────── 타 대학 유튜브(공개 숫자, ?part=ytb · 2026-10-26~ 매일 기록) ─────────
  // 우리 채널도 같은 공개 숫자로 받아 같은 기준으로 비교. 조회 중간값은 올린 지 7일 지난 영상만(막 올린 영상이 낮게 끌지 않게)
  const AR_JB = { jjuniv: 1, jbnu1947: 1, wonkwang_univ: 1, woosukuni: 1, 전주대: 1, 전북대: 1, 원광대: 1, 우석대: 1 };
  const arSeg = () => '<div class="seg" role="group" aria-label="학교 범위">' + [['jb', '전북'], ['hn', '호남권 전체']].map(a => '<button type="button" data-bca="' + a[0] + '" aria-pressed="' + (BC.ar === a[0]) + '">' + a[1] + '</button>').join('') + '</div>';
  const arOk = k => BC.ar === 'hn' || !!AR_JB[k];
  function wireAr(b) { b.querySelectorAll('[data-bca]').forEach(x => x.addEventListener('click', () => { if (BC.ar === x.dataset.bca) return; BC.ar = x.dataset.bca; paintHreel(); paintYtb(); })); }
  const YTB_IG = { 전주대: '유튜브', 전북대: 'jbnu1947', 원광대: 'wonkwang_univ', 우석대: 'woosukuni' }; // 색·이름표는 인스타 비교와 같게
  function ytbHtml(Y) {
    const head = '<div class="sh"><div><h2>유튜브 비교</h2><p>유튜브 API 공개 숫자 기준 · ' + bcLab() + ' 영상 · 조회는 ' + (bcLW() ? '지금까지 받은 값' : '올린 지 7일 지난 영상') + '의 중간값 · 구독자는 유튜브가 앞 세 자리까지만 알려 줘요</p></div>' + arSeg() + '</div>';
    if (Y && Y.ch) Y = Object.assign({}, Y, { ch: Y.ch.filter(c => arOk(c[0])), v: (Y.v || []).filter(r => arOk(r[0])), a: (Y.a || []).filter(r => arOk(r[1])) });
    if (!Y || !Y.v || !Y.v.length) return head + '<div class="wait">' + (Y ? '아직 기록이 없어요. 다음 아침 기록부터 보여요.' : '유튜브 비교를 불러오지 못했어요.') + '</div>';
    const today = D.updated, from = bcFrom(), to = bcTo(), ripe = bcLW() ? to : addDays(today, -7); // 지난주는 올린 지 7일이 안 된 영상이 많아 지금까지 값으로
    const R = Y.ch.map(([n, , own]) => {
      const A = Y.a.filter(r => r[1] === n), a = A[A.length - 1], V = Y.v.filter(r => r[0] === n && r[2] >= from && r[2] <= to);
      const ok = V.filter(r => r[2] <= ripe && r[5] != null), sh = ok.filter(r => r[4] !== null && r[4] <= 60), lg = ok.filter(r => !(r[4] !== null && r[4] <= 60));
      return { n, own, ch: YTB_IG[n] || n, subs: a ? a[2] : null, dSubs: A.length > 1 && a[2] != null && A[0][2] != null ? a[2] - A[0][2] : null, since: A.length > 1 ? A[0][0] : null,
        up: bcLW() ? V.length : V.length / (BC.p / 30.4), lg: median(lg.map(r => r[5])), nl: lg.length, sh: median(sh.map(r => r[5])), ns: sh.length };
    });
    // 지표 버튼으로 막대 한 칸만(2026-11-08 담당자 「버튼을 만들어서 주제별로 선택하면 데이터 나타나게」 — 호남권 14곳 × 4칸이 휴대폰에서 너무 길어서). 값 큰 순
    const ss = R.filter(r => r.since);
    const YM = {
      subs: ['구독자', '구독자 수 · 작은 숫자 = ' + (ss.length ? dot(ss[0].since) + ' 기록 시작 뒤 변화' : '기록 시작 뒤 변화'), r => fmtK(r.subs) + (r.dSubs ? ' <small class="' + (r.dSubs > 0 ? 'up' : 'down') + '">' + sgn(r.dSubs) + fmtK(Math.abs(r.dSubs)) + '</small>' : '')],
      up: ['올린 수', bcLW() ? '지난주 올린 영상 수' : '한 달 평균 올린 영상 수', r => (Math.round(r.up * 10) / 10) + '개'],
      lg: ['긴 영상', '1분 넘는 영상 1개 조회 중간값 · 작은 숫자 = 영상 수', r => fmtK(r.lg) + ' <small class="mu">' + r.nl + '개</small>'],
      sh: ['짧은 영상', '쇼츠 등 1분 이하 영상 1개 조회 중간값 · 작은 숫자 = 영상 수', r => fmtK(r.sh) + ' <small class="mu">' + r.ns + '개</small>'] };
    const key = YM[BC.ym] ? BC.ym : 'subs', M = YM[key];
    const RS = R.slice().sort((a, b) => (b[key] == null ? -1 : b[key]) - (a[key] == null ? -1 : a[key]));
    const mx = Math.max(...RS.map(r => r[key] || 0)) || 1;
    const seg = '<div class="seg hr-seg" role="group" aria-label="막대 지표">' + Object.keys(YM).map(k => '<button type="button" data-ytm="' + k + '" aria-pressed="' + (k === key) + '">' + YM[k][0] + '</button>').join('') + '</div>';
    const bars = RS.map((r, i) => '<div class="bc-r' + (r.own ? ' ours' : '') + '"><span class="bc-n hr-n">' + (i + 1) + '. ' + esc(r.n) + '</span>' +
      '<span class="bc-t">' + (r[key] == null ? '' : '<i style="width:' + Math.max(2, r[key] / mx * 100) + '%;background:' + chColor(r.ch) + '"></i>') + '</span>' +
      '<span class="bc-v num">' + (r[key] == null ? '<span class="mu">없음</span>' : M[2](r)) + '</span></div>').join('');
    // 타 대학 최근 30일 영상 중 조회 많은 5개(우리 채널 빼고)
    const top = Y.v.filter(r => !Y.ch.some(c => c[0] === r[0] && c[2]) && r[2] >= addDays(today, -30) && r[5] != null).sort((x, y) => y[5] - x[5]).slice(0, 5);
    const len = x => x == null ? '' : x <= 60 ? '1분 이하' : x < 180 ? '1~3분' : x < 600 ? '3~10분' : '10분 넘음';
    const rows = top.map(r => hmRow({ tag: 'a', attr: 'href="https://www.youtube.com/watch?v=' + esc(r[1]) + '" target="_blank" rel="noopener"',
      thumb: '<span class="hm-th ov-th" style="--c:' + chColor(YTB_IG[r[0]] || r[0]) + '" aria-hidden="true"><img loading="lazy" alt="" src="' + ytThumb(esc(r[1]), r[4] != null && r[4] <= 180) + '" ' + IMG_ERR + '></span>',
      t: esc(r[3]), v: '조회 ' + fmtK(r[5]), m: esc(r[0]) + ' · ' + dot(r[2]) + (len(r[4]) ? ' · ' + len(r[4]) : ''), r: r[6] != null ? '좋아요 ' + fmtK(r[6]) : '' })).join('');
    return head + '<div class="bc-grid n1"><div class="bc-b">' + seg + '<h3>' + M[1] + '</h3>' + bars + '</div></div>' +
      (rows ? '<div class="hm-sec"><div class="hm-h"><h3>타 대학 최근 30일 조회 많은 영상</h3><span>누르면 유튜브로</span></div><div class="hm-list">' + rows + '</div></div>' : '');
  }
  function paintYtb() {
    const box = $('ytbSec'); if (!box) return;
    const put = (b, Y) => { b.innerHTML = ytbHtml(Y); wireAr(b); b.querySelectorAll('[data-ytm]').forEach(x => x.addEventListener('click', () => { BC.ym = x.dataset.ytm; put(b, Y); })); };
    if (PART.ytb) { put(box, PART.ytb); return; }
    box.innerHTML = '<div class="sh"><div><h2>유튜브 비교</h2></div></div><div class="wait">불러오는 중이에요</div>';
    loadPart('ytb').then(Y => { const b = $('ytbSec'); if (b) put(b, Y); paintYday(); });
  }
  // ───────── 호남권 대학 릴스(공개 재생수, ?part=hreel · Apify 주 1회 · 2026-10-29~) ─────────
  // 인스타 API가 타 계정 릴스 재생수를 안 줘서 따로 받음. 계정마다 최근 릴스만 쌓이므로 「주당 게시」는 내지 않음
  // 광고 의심(2026-10-29 담당자 「갑자기 높아지는 것, 특히 인기 없는 유형이 높은 건 광고로 의심」): 광고는 재생만 키우고 반응은 안 따라온다.
  // 반응률 = (좋아요 + 댓글) ÷ 재생(좋아요 숨긴 학교는 댓글만), 학교 중간값 대비. 재생 HR_AD_X배 이상이면서
  //  · 반응률 0.25배 이하 → 「광고 의심」  · 0.5배 이하 + (평소 낮은 유형이거나 입시·모집 문구) → 「광고 가능」
  // 둘 다 순위·잘 된 릴스·하지 말 것 계산에서 빼고 따로 보여 줌(우리 릴스도 같은 기준으로 표시 — 「광고 매핑」 점검용)
  const HR_AD_X = 3;
  // 막대 지표 [키, 버튼 이름, 막대 제목] — 고른 값은 BC.hm(새로고침 전까지)
  const HR_M = [['v', '재생', '릴스 1개 재생 중간값 · 작은 숫자 = 릴스 수'], ['l', '좋아요', '릴스 1개 좋아요 중간값'], ['c', '댓글', '릴스 1개 댓글 중간값'], ['e', '반응률', '좋아요·댓글 ÷ 재생 중간값']]; // 올린 수는 계정마다 최근 릴스만 쌓여 실제보다 적게 나와 뺌
  // 아랫줄 첫 낱말 = 누구 것인지(학교 이름 굵게 + 막대와 같은 색 점) — 「새 칸 기준」 3번
  const hrWho = (n, c) => (c ? '<i class="hm-dot" style="background:' + c + '"></i>' : '') + '<b class="hm-who">' + esc(n) + '</b>';
  function hrAd(H) {
    const by = {}; H.v.forEach(r => (by[r[1]] = by[r[1]] || []).push(r));
    const hid = {}, b0 = {}, e0 = {}, eng = r => ((hid[r[1]] ? 0 : r[4] || 0) + (r[5] || 0)) / Math.max(1, r[3]);
    for (const u in by) { hid[u] = by[u].length >= 3 && by[u].every(r => r[4] == null); b0[u] = median(by[u].map(r => r[3])); e0[u] = median(by[u].map(eng)); }
    const info = r => ({ x: b0[r[1]] ? r[3] / b0[r[1]] : 0, e: e0[r[1]] ? eng(r) / e0[r[1]] : 1 });
    const flag = {};
    H.v.forEach(r => { const o = info(r); if (o.x >= HR_AD_X && o.e <= 0.25) flag[r[0]] = { why: '광고 의심', x: o.x, e: o.e }; });
    // 평소 낮은 유형: 의심 뺀 타 대학 릴스로 유형별 배수 중간값 0.8 이하
    const tg = {}; H.v.forEach(r => { if (!flag[r[0]] && r[9] && b0[r[1]]) (tg[r[9]] = tg[r[9]] || []).push(r[3] / b0[r[1]]); });
    const lowT = t => tg[t] && tg[t].length >= MIN_N && median(tg[t]) <= 0.8;
    H.v.forEach(r => { if (flag[r[0]]) return; const o = info(r); if (o.x >= HR_AD_X && o.e <= 0.5 && (lowT(r[9]) || /수시|정시|모집|입학|입시|원서|신입생|새내기|혜택|장학|등록금/.test(r[7]))) flag[r[0]] = { why: '광고 가능', x: o.x, e: o.e }; });
    return { flag, hid };
  }
  // 하지 말 것(2026-10-29 담당자 「성과가 정말 낮은 태깅·유형·주제는 하면 안 된다고 안내」): 받은 타 대학 릴스 전체를 그 학교 중간값 대비 배수로 바꿔
  // 주제·유형별 중간값이 HR_BAD(0.7배) 이하인 것. 표본 MIN_N개 이상·3개 학교 이상만(한 학교 사정이 섞이지 않게). 0.7~0.8배는 「조금 낮음」 한 줄
  const HR_BAD = 0.7, HR_LOW = 0.8;
  function hrAvoid(H, V, base, own, from) {
    const rows = V.filter(r => !own[r[1]] && base[r[1]]);
    const mine = V.filter(r => own[r[1]] && r[2] >= from && r[2] <= bcTo());
    const grp = (i, names, kind) => {
      const g = {}; rows.forEach(r => { if (r[i]) (g[r[i]] = g[r[i]] || []).push(r); });
      return Object.keys(g).map(k => ({ k, kind, name: (names[k] || [k])[0], n: g[k].length, s: new Set(g[k].map(r => r[1])).size, x: median(g[k].map(r => r[3] / base[r[1]])), our: mine.filter(r => r[i] === k).length }))
        .filter(o => o.n >= MIN_N && o.s >= 3);
    };
    const all = grp(8, H.E || {}, '주제').concat(grp(9, H.T || {}, '유형')).sort((a, b) => a.x - b.x);
    const bad = all.filter(o => o.x <= HR_BAD), low = all.filter(o => o.x > HR_BAD && o.x <= HR_LOW);
    if (!all.length) return '';
    const list = bad.map(o => hmRow({ t: esc(o.name), v: '평소의 ' + (Math.round(o.x * 10) / 10) + '배', vc: 'down',
      m: '<b class="hr-k">' + o.kind + '</b> · 릴스 ' + o.n + '개 · ' + o.s + '개 학교', r: o.our ? '<b class="down">우리도 ' + o.our + '개</b>' : '' })).join('');
    return '<div class="hm-sec"><div class="hm-h"><h3>하지 말아야 할 주제·유형</h3><span>평소의 ' + HR_BAD + '배 이하</span></div>' +
      (list ? '<div class="hm-list">' + list + '</div>' : '<div class="wait">평소의 ' + HR_BAD + '배 아래로 떨어지는 주제·유형이 아직 없어요.</div>') +
      (low.length ? '<p class="note">조금 낮음 · 평소의 ' + HR_BAD + '~' + HR_LOW + '배: ' + low.map(o => esc(o.name) + (o.our ? ' 우리 ' + o.our + '개' : '')).join(', ') + '</p>' : '') +
      '<p class="note">주제·유형은 캡션 낱말로 자동 판정 · 우리 게시물과 같은 규칙 · 학교 범위와 상관없이 호남권 전체 릴스 기준 · 릴스 ' + MIN_N + '개·3개 학교 이상만 · 「우리도」 = ' + bcLab() + ' 우리 릴스 수</p></div>';
  }
  function hrAdList(H, flag, name, from, ok) {
    const L = H.v.filter(r => flag[r[0]] && ok(r[1]) && r[2] >= from && r[2] <= bcTo()).sort((a, b) => flag[b[0]].x - flag[a[0]].x);
    if (!L.length) return '';
    const rows = L.slice(0, 8).map(r => { const f = flag[r[0]]; return hmRow({ tag: 'a', attr: 'href="https://www.instagram.com/reel/' + esc(r[0]) + '/" target="_blank" rel="noopener"',
      t: esc(r[7] || '(첫 문장 없음)'), v: f.why, vc: 'mu', tip: '재생 평소의 ' + Math.round(f.x) + '배 · 반응률 평소의 ' + (Math.round(f.e * 100) / 100) + '배',
      m: hrWho(name[r[1]]) + ' · ' + dot(r[2]), r: '재생 ' + Math.round(f.x) + '배 · 반응 ' + (Math.round(f.e * 100) / 100) + '배' }); }).join('');
    return '<div class="hm-sec"><div class="hm-h"><h3>광고로 보여 뺀 릴스</h3><span>' + L.length + '개</span></div><div class="hm-list">' + rows + '</div>' +
      '<p class="note">재생이 평소의 ' + HR_AD_X + '배 이상인데 반응률(좋아요·댓글 ÷ 재생)이 그 학교 평소의 0.25배 이하면 「광고 의심」, 0.5배 이하이면서 평소 낮은 유형이거나 입시·모집 문구면 「광고 가능」. 확인된 광고가 아니라 추정이에요</p></div>';
  }
  function hrHtml(H) {
    const at = H && H.at ? ' · ' + dot(H.at) + ' 받음' : '';
    const head = '<div class="sh"><div><h2>' + (BC.ar === 'hn' ? '호남권' : '전북') + ' 대학 릴스</h2><p>공개 재생수 · ' + bcLab() + ' 릴스 · 재생은 중간값</p></div>' + arSeg() + '</div>';
    if (!H || !H.v || !H.v.length) return head + '<div class="wait">' + (H ? '아직 기록이 없어요. 첫 수집이 끝나면 보여요.' : '호남권 릴스를 불러오지 못했어요.') + '</div>';
    const from = bcFrom(), to = bcTo(), name = {}, own = {};
    H.acc.forEach(a => { name[a[0]] = a[1]; own[a[0]] = a[2]; });
    const col = u => own[u] ? css('--ch-ig') : benchNames().includes(u) ? chColor(u) : css('--ch-b3');
    const AD = hrAd(H), CV = H.v.filter(r => !AD.flag[r[0]]); // 광고로 보이는 릴스를 뺀 나머지로 계산
    const all = {}; CV.forEach(r => (all[r[1]] = all[r[1]] || []).push(r[3]));
    const base = {}; for (const u in all) base[u] = median(all[u]);
    const M = HR_M.find(m => m[0] === BC.hm) || HR_M[0];
    const R = H.acc.filter(a => arOk(a[0])).map(([u]) => { const V = CV.filter(r => r[1] === u && r[2] >= from && r[2] <= to), hd = AD.hid[u];
      const val = M[0] === 'n' ? V.length : !V.length || (M[0] === 'l' && hd) ? null : M[0] === 'e' ? median(V.map(r => ((hd ? 0 : r[4] || 0) + (r[5] || 0)) / Math.max(1, r[3]))) : median(V.map(r => r[M[0] === 'l' ? 4 : M[0] === 'c' ? 5 : 3] || 0));
      return { u, n: V.length, med: val, hid: hd }; })
      .sort((a, b) => (b.med == null ? -1 : b.med) - (a.med == null ? -1 : a.med));
    const mx = Math.max(...R.map(r => r.med || 0)) || 1, fv = v => M[0] === 'e' ? pct(v) : M[0] === 'n' ? fmt(v) + '개' : fmtK(v);
    const bars = R.map((r, i) => '<div class="bc-r' + (own[r.u] ? ' ours' : '') + '"><span class="bc-n hr-n">' + (i + 1) + '. ' + esc(name[r.u]) + '</span>' +
      '<span class="bc-t">' + (r.med == null ? '' : '<i style="width:' + Math.max(2, r.med / mx * 100) + '%;background:' + col(r.u) + '"></i>') + '</span>' +
      '<span class="bc-v num">' + (r.med == null ? '<span class="mu">' + (r.hid && M[0] === 'l' ? '숨김' : '없음') + '</span>' : fv(r.med) + (M[0] === 'n' ? '' : ' <small class="mu">' + r.n + '개</small>')) + '</span></div>').join('');
    const seg = '<div class="seg hr-seg" role="group" aria-label="막대 지표">' + HR_M.map(m => '<button type="button" data-hrm="' + m[0] + '" aria-pressed="' + (m === M) + '">' + m[1] + '</button>').join('') + '</div>';
    const top = CV.filter(r => !own[r[1]] && arOk(r[1]) && r[2] >= from && r[2] <= to && base[r[1]]).map(r => ({ r, x: r[3] / base[r[1]] })).sort((a, b) => b.x - a.x).filter((o, i, A) => A.findIndex(p => p.r[1] === o.r[1]) === i).slice(0, 6); // 학교마다 1개(수시 광고 몰림으로 한 학교가 다 차지하지 않게)
    const rows = top.map(({ r, x }) => hmRow({ tag: 'a', attr: 'href="https://www.instagram.com/reel/' + esc(r[0]) + '/" target="_blank" rel="noopener"',
      t: esc(r[7] || '(첫 문장 없음)'), v: '평소의 ' + (Math.round(x * 10) / 10) + '배', vc: 'up', m: hrWho(name[r[1]], col(r[1])) + ' · ' + dot(r[2]), r: '재생 ' + fmtK(r[3]) })).join('');
    const hid = R.filter(r => r.hid).map(r => name[r.u]);
    return head + '<div class="bc-grid n1"><div class="bc-b">' + seg + '<h3>' + M[2] + '</h3>' + bars + '</div></div>' +
      (rows ? '<div class="hm-sec"><div class="hm-h"><h3>평소보다 잘 된 릴스</h3><span>학교마다 1개</span></div><div class="hm-list">' + rows + '</div></div>' : '') +
      hrAvoid(H, CV, base, own, from) + hrAdList(H, AD.flag, name, from, arOk) +
      '<p class="note">매주 월요일 갱신' + at + '. 재생에는 반복 재생과 광고 재생이 들어가요. 순위·잘 된 릴스·하지 말 것은 광고로 보이는 릴스를 빼고 계산해요' + (hid.length ? ' · 좋아요를 숨긴 학교: ' + esc(hid.join(', ')) : '') + '</p>';
  }
  function paintHreel() {
    const box = $('hrSec'); if (!box) return;
    const put = (b, H) => { b.innerHTML = hrHtml(H); wireAr(b); b.querySelectorAll('[data-hrm]').forEach(x => x.addEventListener('click', () => { BC.hm = x.dataset.hrm; put(b, H); })); };
    if (PART.hreel) { put(box, PART.hreel); return; }
    box.innerHTML = '<div class="sh"><div><h2>' + (BC.ar === 'hn' ? '호남권' : '전북') + ' 대학 릴스</h2></div></div><div class="wait">불러오는 중이에요</div>';
    loadPart('hreel').then(H => { const b = $('hrSec'); if (b) put(b, H); });
  }
  function wireBenchCmp() {
    const sec = $('bcSec'); if (!sec) return;
    sec.querySelectorAll('[data-bcp]').forEach(b => b.addEventListener('click', () => { BC.p = +b.dataset.bcp; sec.outerHTML = benchCmpHtml(); wireBenchCmp(); paintHreel(); paintYtb(); }));
  }
  // 예전 「현황」 차트는 「직접 골라 보기」로 접어 둠
  const advHtml = () => '<div class="gap"></div><div class="adv' + (S.adv ? ' open' : '') + '" id="advBox"><button type="button" class="adv-h" aria-expanded="' + !!S.adv + '" aria-controls="advBody"><span><b>직접 골라 보기</b><small>지표 · 항목 · 기간 · 단위를 바꿔 가며 보는 차트와 표</small></span><span class="chev">›</span></button><div id="advBody"' + (S.adv ? '' : ' hidden') + '>' + chartHtml() + '</div></div>';
  function wireAdv() {
    const d = $('advBox'); if (!d) return;
    const h = d.querySelector('.adv-h'), body = $('advBody');
    const go = () => { if (S.adv && !d.dataset.w) { d.dataset.w = '1'; wireChart(); } };
    h.addEventListener('click', () => {
      S.adv = !S.adv; d.classList.toggle('open', S.adv); body.hidden = !S.adv; h.setAttribute('aria-expanded', S.adv); go();
      if (S.adv) setTimeout(() => h.scrollIntoView({ behavior: SM(), block: 'start' }), 50);
    });
    go();
  }

  // ═════════ 채널 현황 차트 (토스형) ═════════
  const CS = { metric: 'views', period: '1y', unit: 'auto', type: 'line', split: false, mode: 'post', sel: null, series: ['sum', '인스타그램', '유튜브', 'hong._.video', 'bench'] };
  // 전체 탭 그래프 계열: 합계(우리 채널) · 채널별 · 타 대학 묶음
  const serDefs = () => [
    { id: 'sum', label: '합계', chs: OWN, color: css('--fg') },
    { id: '인스타그램', label: '인스타그램', chs: ['인스타그램'], color: css('--ch-ig') },
    { id: '유튜브', label: '유튜브', chs: ['유튜브'], color: css('--ch-yt') },
    { id: 'hong._.video', label: 'hong', chs: ['hong._.video'], color: css('--ch-hong') },
    { id: 'bench', label: '타 대학', chs: benchNames(), color: css('--ch-b1') },
  ];
  const multiMode = () => S.ch === '전체' && !benchMode();
  const selSer = () => { const s = serDefs().filter(d => CS.series.includes(d.id)); return s.length ? s : serDefs().slice(0, 1); };
  const uniq = a => [...new Set(a)];
  const PERIODS = [['1m', '1달', 30], ['3m', '3달', 91], ['6m', '6달', 182], ['1y', '1년', 365], ['3y', '3년', 1095], ['all', '전체', null]];
  const AUTO_UNIT = { '1m': 'day', '3m': 'week', '6m': 'week', '1y': 'month', '3y': 'month', all: 'month' };
  const UNITS = [['day', '일'], ['week', '주'], ['month', '월']];
  const benchMode = () => S.ch === '타 대학';
  const chartScope = () => benchMode() ? ['인스타그램'].concat(benchNames()) : viewChannels();
  function metricDefs() {
    const chs = chartScope(), b = benchMode();
    const L = [];
    if (!b) L.push(['views', '조회', 'sum', 0]);
    L.push(['likes', '좋아요', 'sum', 1], ['comments', '댓글', 'sum', 2]);
    if (!b && chs.includes('인스타그램')) L.push(['shares', '공유', 'sum', 3], ['saves', '저장', 'sum', 4]);
    L.push(['posts', '게시 수', 'count'], ['per', b ? '게시물당 좋아요' : '게시물당 조회', 'med'], ['ratio', b ? '좋아요 평소 대비' : '조회 평소 대비', 'ratio'], ['hit', '히트율', 'hit']);
    if (b) { const i = L.findIndex(x => x[0] === 'per'); L.unshift(L.splice(i, 1)[0]); }
    return L;
  }
  function mval(def, arr) {
    const b = benchMode(), t = def[2];
    if (t === 'sum') { const xs = arr.map(it => val(it, def[3])); return !arr.length || xs.some(v => v != null) ? sum(xs) : null; }
    if (t === 'count') return arr.length;
    if (t === 'med') return median(arr.map(it => b ? val(it, 1) : val(it, 0)));
    const rs = arr.map(b ? likeRatio : ratio).filter(x => x != null);
    if (t === 'ratio') return median(rs);
    return rs.length ? rs.filter(x => x >= HIT).length / rs.length : null;
  }
  const mfmt = (def, v) => v == null ? '–' : def[2] === 'ratio' ? vsP(v) : def[2] === 'hit' ? pct0(v) : def[2] === 'count' ? fmt(v) + '개' : fmtK(v);
  function cbuckets(from, to, unit) {
    const out = [];
    if (unit === 'day') { let d = from; while (d <= to) { out.push({ k: d, from: d, to: d, label: (+d.slice(5, 7)) + '/' + (+d.slice(8, 10)) }); d = addDays(d, 1); } }
    else if (unit === 'week') { let d = isoWeek(from); while (d <= to) { out.push({ k: d, from: d, to: addDays(d, 6), label: (+d.slice(5, 7)) + '/' + (+d.slice(8, 10)) }); d = addDays(d, 7); } }
    else { let d = from.slice(0, 7) + '-01'; while (d <= to) { const nx = monthStart(d, 1); out.push({ k: d.slice(0, 7), from: d, to: addDays(nx, -1), label: d.slice(2, 4) + '.' + d.slice(5, 7) }); d = nx; } }
    return out;
  }
  function chartModel() {
    const defs = metricDefs();
    if (!defs.find(d => d[0] === CS.metric)) CS.metric = defs[0][0];
    const def = defs.find(d => d[0] === CS.metric);
    const multi = multiMode(), SD = multi ? selSer() : null;
    const chs = multi ? uniq(SD.flatMap(s => s.chs)) : chartScope();
    const hasSum = multi && SD.some(s => s.id === 'sum');
    const bigChs = multi ? (hasSum ? OWN : chs) : chs;
    const growth = CS.mode === 'growth' && weekly() && def[2] === 'sum';
    const split = benchMode() || (multi && SD.length > 1);
    const tag = s => ({ ch: null, id: s.id, label: s.label, color: s.color });
    if (growth) {
      const idx = D.dates.map((d, i) => i).slice(1);
      // 기록 간격이 4일~119일로 달라 막대는 '하루 평균 증가'로 그린다(합계는 그대로)
      const bk = idx.map(i => { const days = Math.max(1, daysBetween(D.dates[i - 1], D.dates[i])); return { k: D.dates[i], from: D.dates[i - 1], to: D.dates[i], days, label: mdLabel(D.dates[i]) + ' (' + days + '일)', i }; });
      const its = D.items.filter(it => chs.includes(it.c) && (S.ads || !it.ad));
      const ser = (cs) => bk.map(b => { const ok = cs.filter(c => hasRec(c, b.i) && hasRec(c, b.i - 1) && !staleAt(c, b.i)); return ok.length ? sum(its.filter(it => ok.includes(it.c)).map(it => Math.max(0, incAt(it, b.i, def[3]) || 0))) : null; });
      const perDay = cs => { const raw = ser(cs); return { raw, data: raw.map((v, j) => v == null ? null : v / bk[j].days) }; };
      const series = multi ? SD.map(s => Object.assign(tag(s), perDay(s.chs))) : split ? chs.map(c => Object.assign({ ch: c }, perDay([c]))) : [Object.assign({ ch: null }, perDay(chs))];
      // 늦게 기록을 시작한 채널(hong = 2026-10-08부터)은 값이 생긴 기간부터 그림
      let j0 = bk.findIndex((b, j) => series.some(s => s.data[j] != null)); if (j0 < 0) j0 = 0;
      const bk2 = bk.slice(j0); series.forEach(s => { s.data = s.data.slice(j0); s.raw = s.raw.slice(j0); });
      const tot = multi ? sum(ser(bigChs).slice(j0)) : sum(series.flatMap(s => s.raw).filter(v => v != null));
      return { def, defs, chs, growth, split, hasSum, bk: bk2, series, big: tot, prev: null, from: bk2.length ? bk2[0].from : D.dates[0], to: D.updated, items: [] };
    }
    const per = PERIODS.find(p => p[0] === CS.period) || PERIODS[3];
    const to = D.updated;
    const first = D.items.filter(it => chs.includes(it.c)).map(it => it.d).sort()[0] || to;
    const from = per[2] ? addDays(to, -per[2] + 1) : first;
    const unit = CS.unit !== 'auto' ? CS.unit : benchMode() && ['6m', '1y'].includes(per[0]) ? 'month' : AUTO_UNIT[per[0]];
    let bk = cbuckets(from < first && !per[2] ? first : from, to, unit);
    if (per[2] && bk.length > 1 && bk[0].from < from) bk = bk.slice(1); // 잘린 첫 구간은 빼기
    const items = pool({ channels: chs, since: from, until: to });
    const pos = {}; bk.forEach((b, i) => { pos[b.k] = i; });
    const keyOf = it => unit === 'day' ? it.d : unit === 'week' ? isoWeek(it.d) : it.d.slice(0, 7);
    const ser = cs => { const arrs = bk.map(() => []); items.forEach(it => { if (!cs.includes(it.c)) return; const i = pos[keyOf(it)]; if (i != null) arrs[i].push(it); }); return arrs; };
    const fill = a => a.map(x => x.length ? mval(def, x) : def[2] === 'count' ? 0 : null);
    const series = multi ? SD.map(s => { const a = ser(s.chs); return Object.assign(tag(s), { arrs: a, data: fill(a) }); })
      : split ? chs.map(c => { const a = ser([c]); return { ch: c, arrs: a, data: fill(a) }; })
      : [(() => { const a = ser(chs); return { ch: null, arrs: a, data: fill(a) }; })()];
    const big = split && benchMode() ? mval(def, items.filter(it => it.c === '인스타그램')) : mval(def, items.filter(it => bigChs.includes(it.c)));
    let prev = null;
    if (per[2]) { const pf = addDays(from, -per[2]), pt = addDays(from, -1); const pi = pool({ channels: split && benchMode() ? ['인스타그램'] : bigChs, since: pf, until: pt }); if (pi.length) prev = mval(def, pi); }
    return { def, defs, chs, growth, split, hasSum, bk, series, big, prev, from, to, unit, per, items, keyOf };
  }
  function chartHtml() {
    const M = chartModel(); window.__cm = M;
    const d = M.prev ? (M.big - M.prev) / Math.abs(M.prev) : null;
    const cls = d == null ? 'flat' : d >= 0 ? 'up' : 'down';
    const SD = multiMode() ? selSer() : null;
    const ttl = SD ? (M.hasSum ? '우리 채널 전체 현황' : SD.map(x => x.label).join(' · ') + (SD.length > 1 ? ' 합산' : ' 현황')) : (S.ch === '타 대학' ? '타 대학 비교' : chName(S.ch)) + ' 현황';
    const benchNote = SD && SD.some(x => x.id === 'bench') && !M.hasSum && ['views', 'per'].includes(M.def[0]) ? ' · 타 대학 조회는 릴스만 공개돼 릴스 기준' : SD && SD.some(x => x.id === 'bench') && ['views', 'per'].includes(M.def[0]) ? ' · 큰 숫자는 우리 채널 합계 · 타 대학 조회는 릴스 기준' : SD && M.hasSum && SD.length > 1 ? ' · 큰 숫자는 우리 채널 합계' : '';
    const pl = (PERIODS.find(p => p[0] === CS.period) || PERIODS[3]);
    const sub = M.growth ? '기록 사이에 늘어난 ' + M.def[1] + '(막대는 하루 평균 · 괄호는 기간 일수) · ' + adWord() : (pl[0] === 'all' ? '전체' : '최근 ' + pl[1]) + ' 게시물의 ' + (M.def[2] === 'sum' ? '지금까지 받은 ' : '') + M.def[1] + ' · ' + adWord() + (benchMode() ? ' · 큰 숫자는 우리 인스타 기준' : '') + (benchNote || '');
    const canGrowth = weekly() && M.def[2] === 'sum';
    let h = '<section class="sec" id="chartSec"><div class="cs-head"><div><div class="cs-t">' + esc(ttl) + '</div>' +
      '<div class="cs-big num">' + mfmt(M.def, M.big) + '</div>' +
      '<div class="cs-chg num ' + cls + '">' + (d == null ? '<span style="color:var(--muted);font-weight:600">' + (M.growth ? mdLabel(M.from) + ' 이후 합계' : '비교할 이전 기간 없음') + '</span>' : '<span class="' + dCls(d) + '">' + dTxt(d, 1, 1) + '</span> <span style="color:var(--muted);font-weight:600">이전 같은 기간 대비</span>') + '</div>' +
      '<div class="cs-sub">' + esc(sub) + (M.growth ? '' : ' · 점선은 아직 끝나지 않은 기간') + (M.growth ? '' : (n => n ? '<br><span class="warn">' + ICO.warn + ' ' + esc(n) + '</span>' : '')(covNote(M.chs, M.from))) + '</div></div>' +
      '<button type="button" class="btn sm" id="csXls"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 3v10M6 9l4 4 4-4M4 17h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>엑셀로 받기</button></div>' +
      '<div class="chips cs-m">' + M.defs.map(df => '<button class="chip" type="button" data-m="' + df[0] + '" aria-pressed="' + (CS.metric === df[0]) + '">' + df[1] + '</button>').join('') + '</div>' +
      (SD ? '<div class="cs-ser" role="group" aria-label="그래프에 표시할 계열">' + serDefs().map(x => '<button type="button" class="tg2 ser" data-ser="' + esc(x.id) + '" aria-pressed="' + CS.series.includes(x.id) + '" style="--c:' + x.color + '"><i></i>' + esc(x.label) + '</button>').join('') + '<span class="hint">눌러서 켜고 끄기</span></div>' : '') +
      '<div class="cs-chart"><canvas id="csCanvas"></canvas></div>' +
      '<div class="cs-per">' +
        (M.growth ? '<div class="pp"><span class="hint">기록 ' + (M.bk.length + 1) + '회' + (M.from > D.dates[0] ? ' · ' + mdLabel(M.from) + '부터 셀 수 있어요' : '') + ' · 과거 기록은 월 단위라 간격이 달라요</span></div>' : '<div class="pp">' + PERIODS.map(p => '<button type="button" data-p="' + p[0] + '" aria-pressed="' + (CS.period === p[0]) + '">' + p[1] + '</button>').join('') + '</div>') +
        '<div class="pp">' +
          (M.growth ? '' : UNITS.map(u => '<button type="button" data-u="' + u[0] + '" aria-pressed="' + (M.unit === u[0]) + '">' + u[1] + '</button>').join('') + '<span class="sep"></span>') +
          (CS.metric === 'posts' ? '' : '<button type="button" data-ty="line" aria-pressed="' + (CS.type === 'line' && !(M.growth && M.bk.length < 3)) + '">선</button><button type="button" data-ty="bar" aria-pressed="' + (CS.type === 'bar' || (M.growth && M.bk.length < 3)) + '">막대</button>') +
        '</div></div>' +
      '<div class="cs-mode"><button type="button" class="tg2" data-mo="post" aria-pressed="' + !M.growth + '">게시일 기준</button>' +
        '<button type="button" class="tg2" data-mo="growth" aria-pressed="' + M.growth + '"' + (canGrowth ? '' : ' disabled') + '>기록 사이 증가</button>' +
        '<span class="hint">' + (weekly() ? (M.def[2] === 'sum' ? '기록과 기록 사이에 실제로 늘어난 수치예요 · 막대에 마우스를 올리면 기간이 보여요' : '기록 사이 증가는 합계 지표(조회·좋아요 등)에서만 볼 수 있어요') : '기록 사이 증가는 기록이 2회 이상 쌓이면 열려요') + '</span></div>' +
      tblHtml(M) +
      '<div id="csPick">' + pickHtml(M) + '</div></section>';
    return h;
  }
  const TBL_MAX = 24;
  function tblHtml(M) {
    if (!M.bk.length || !M.series.length) return '';
    const st = Math.max(0, M.bk.length - TBL_MAX), idx = M.bk.map((b, i) => i).slice(st);
    const tot = M.def[2] === 'sum' || M.def[2] === 'count';
    const selI = CS.sel == null ? -1 : M.bk.findIndex(b => b.k === CS.sel);
    const rows = M.series.slice().sort((a, b) => (b.id === 'sum') - (a.id === 'sum'));
    const nm = s => s.id === 'sum' && M.series.some(x => x.id === 'bench') ? '우리 채널 합계' : s.label || (s.ch ? (benchMode() && s.ch === '인스타그램' ? '전주대' : chName(s.ch)) : M.def[1]);
    const col = s => s.color || (s.ch ? chColor(s.ch) : css('--up'));
    const rng = b => b.from === b.to ? dot(b.from) : dot(b.from) + ' ~ ' + dot(b.to > M.to ? M.to : b.to);
    const cnt = M.growth ? null : (s, i) => s.arrs && s.arrs[i] ? s.arrs[i].length : null;
    let h = '<div class="cs-tw tw" id="csTw"><table class="cs-tbl"><thead><tr><th>' + esc(M.def[1]) + '</th>' +
      idx.map(i => '<th class="num' + (i === selI ? ' on' : '') + (M.growth ? '' : ' ck') + '" data-bi="' + i + '" title="' + esc(rng(M.bk[i])) + '">' + esc(M.bk[i].label) + (!M.growth && i === M.bk.length - 1 ? '<sup class="pt">진행 중</sup>' : '') + '</th>').join('') +
      (tot ? '<th class="num tot">' + (st ? '전체 합계' : '합계') + '</th>' : '') + '</tr></thead><tbody>';
    rows.forEach(s => {
      h += '<tr' + (s.id === 'sum' ? ' class="sumr"' : '') + '><td><i class="dotc" style="background:' + col(s) + '"></i>' + esc(nm(s)) + '</td>' +
        idx.map(i => { const v = (M.growth && s.raw ? s.raw : s.data)[i], c = cnt && rows.length === 1 ? cnt(s, i) : null; return '<td class="num' + (i === selI ? ' on' : '') + '">' + (v == null ? '<span class="mu">–</span>' : mfmt(M.def, v)) + (c != null && M.def[2] !== 'count' ? '<small>' + c + '개</small>' : '') + '</td>'; }).join('') +
        (tot ? '<td class="num tot">' + mfmt(M.def, sum((M.growth && s.raw ? s.raw : s.data).filter(v => v != null))) + '</td>' : '') + '</tr>';
    });
    h += '</tbody></table></div>';
    const notes = [];
    if (st) notes.push('최근 ' + TBL_MAX + '개 기간만 보여요 · 전체는 「엑셀로 받기」');
    if (M.def[2] === 'sum' && !M.growth) notes.push('각 칸 = 그 기간에 올린 게시물이 지금까지 받은 값');
    if (M.growth) notes.push('표는 기간 전체 증가, 그래프는 하루 평균 증가');
    return h + (notes.length ? '<p class="note cs-tn">' + esc(notes.join(' · ')) + '</p>' : '');
  }
  function pickHtml(M) {
    if (M.growth) return '';
    const i = CS.sel == null ? -1 : M.bk.findIndex(b => b.k === CS.sel);
    if (i < 0) return '<p class="hint" style="margin:10px 2px 0">그래프나 표의 기간 이름을 누르면 그 기간에 올린 게시물이 아래에 나와요.</p>';
    const b = M.bk[i];
    const arr = uniq(M.series.flatMap(s => s.arrs[i])).sort((x, y) => (mainVal(y) || 0) - (mainVal(x) || 0));
    const rng = b.from === b.to ? dot(b.from) : dot(b.from) + ' ~ ' + dot(b.to > M.to ? M.to : b.to);
    return '<div class="cpick"><div><b>' + rng + '</b> · 게시 ' + arr.length + '개 · ' + M.def[1] + ' ' + mfmt(M.def, mval(M.def, arr)) + '</div><button type="button" class="btn" id="csPickX"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 3v10M6 9l4 4 4-4M4 17h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>이 기간 엑셀로</button></div>' +
      '<ol class="rank" id="csList">' + rankRows(arr.slice(0, 5), { rank: 1 }) + '</ol>' + (arr.length > 5 ? '<p class="note">상위 5개만 보여요 · 전체는 「이 기간 엑셀로」</p>' : '');
  }
  function rerenderChart() { const el = $('chartSec'); if (!el) return; el.outerHTML = chartHtml(); wireChart(); }
  function toExport(from, to, group, chs) {
    E = Object.assign(defaultE(), { from, to, q: '', chs: chs.slice(), group, sortK: group === 'content' ? 'views' : '', sortDir: group === 'content' ? 'desc' : 'asc' });
    xsave(); S.view = 'export'; render(); window.scrollTo({ top: 0 });
  }
  function wireChart() {
    const M = window.__cm, sec = $('chartSec'); if (!sec) return;
    sec.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { CS.metric = b.dataset.m; CS.sel = null; rerenderChart(); }));
    sec.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
      CS.period = b.dataset.p; CS.unit = 'auto'; CS.sel = null;
      if (benchMode()) { S.range = { '1m': '30', '3m': '90', '6m': '182', '1y': '365', '3y': '1095', all: 'all' }[CS.period]; render(); } else rerenderChart();
    }));
    sec.querySelectorAll('[data-u]').forEach(b => b.addEventListener('click', () => { CS.unit = b.dataset.u; CS.sel = null; rerenderChart(); }));
    sec.querySelectorAll('[data-ty]').forEach(b => b.addEventListener('click', () => { CS.type = b.dataset.ty; rerenderChart(); }));
    sec.querySelectorAll('[data-ser]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.ser; const n = CS.series.includes(id) ? CS.series.filter(x => x !== id) : CS.series.concat([id]); if (!n.length) { toast('하나 이상은 켜 두어야 해요'); return; } CS.series = serDefs().map(x => x.id).filter(x => n.includes(x)); CS.sel = null; rerenderChart(); }));
    sec.querySelectorAll('[data-mo]').forEach(b => b.addEventListener('click', () => { if (b.disabled) return; CS.mode = b.dataset.mo; CS.sel = null; rerenderChart(); }));
    $('csXls').addEventListener('click', () => toExport(M.from, M.to, M.growth ? 'channel' : M.unit === 'day' ? 'day' : M.unit, M.chs));
    if ($('csPickX')) { const b = M.bk.find(x => x.k === CS.sel); $('csPickX').addEventListener('click', () => toExport(b.from, b.to > M.to ? M.to : b.to, 'content', M.chs)); }
    if ($('csList')) { const i = M.bk.findIndex(b => b.k === CS.sel); wireRank($('csList'), uniq(M.series.flatMap(s => s.arrs[i])).sort((x, y) => (mainVal(y) || 0) - (mainVal(x) || 0)).slice(0, 5)); }
    const tw = $('csTw');
    if (tw) {
      tw.scrollLeft = tw.scrollWidth;
      const sc = () => tw.classList.toggle('scrolled', tw.scrollLeft > 2); sc(); tw.addEventListener('scroll', sc, { passive: true });
      if (!M.growth) tw.querySelectorAll('th[data-bi]').forEach(th => th.addEventListener('click', () => { const k = M.bk[+th.dataset.bi].k; CS.sel = CS.sel === k ? null : k; rerenderChart(); }));
    }
    // 그리기
    const d = M.prev ? (M.big - M.prev) / Math.abs(M.prev) : 0;
    const main = d >= 0 ? css('--up') : css('--down');
    const labels = M.bk.map(b => b.label);
    // 기간이 1~2개뿐이면(늦게 기록을 시작한 채널) 선 대신 막대
    const TY = (M.growth && M.bk.length < 3) || CS.metric === 'posts' ? 'bar' : CS.type;
    const selI = CS.sel == null ? -1 : M.bk.findIndex(b => b.k === CS.sel);
    const ds = M.series.map(s => {
      const col = s.color || (s.ch ? chColor(s.ch) : main);
      const bi = s.ch && isBench(s.ch) ? benchNames().indexOf(s.ch) : s.id === 'bench' ? 0 : -1, dash = bi < 0 ? undefined : [undefined, [6, 3], [2, 2]][bi % 3];
      const o = { label: s.label || (s.ch ? (benchMode() && s.ch === '인스타그램' ? '전주대' : chName(s.ch)) : M.def[1]), data: s.data, borderColor: col, borderDash: dash, spanGaps: true, order: s.id === 'sum' ? 0 : bi >= 0 ? 2 : 1 };
      if (TY === 'bar') Object.assign(o, { backgroundColor: M.split ? col : s.data.map((v, i) => i === selI ? css('--fg') : col), borderRadius: 3, maxBarThickness: 28, stack: M.split && !M.hasSum && M.def[2] !== 'ratio' && M.def[2] !== 'hit' && M.def[2] !== 'med' ? 's' : undefined });
      else Object.assign(o, { segment: { borderDash: c => !M.growth && c.p1DataIndex === labels.length - 1 ? [4, 4] : dash }, borderWidth: s.id === 'sum' ? 3 : bi >= 0 ? 1.5 : 2, cubicInterpolationMode: 'monotone', pointRadius: labels.length <= 14 ? 3 : 0, pointHoverRadius: 5, pointBackgroundColor: col,
        fill: !M.split, backgroundColor: ctx => { const ch = ctx.chart; if (!ch.chartArea) return 'transparent'; const g = ch.ctx.createLinearGradient(0, ch.chartArea.top, 0, ch.chartArea.bottom); g.addColorStop(0, col + '40'); g.addColorStop(1, col + '00'); return g; } });
      return o;
    });
    const allV = M.series.length === 1 ? M.series[0].data.filter(v => v != null) : [];
    const avg = allV.length ? mean(allV) : null;
    // 개편 1단계: 집계 기준이 바뀐 날 세로 점선(2025-03-31 쇼츠 조회 = 재생 시작, 2025-04 인스타 Views 전환)
    const BRK = M.growth ? [] : [['유튜브', '2025-03-31', '쇼츠 조회 세는 법 바뀜'], ['인스타그램', '2025-04-01', '인스타 조회(Views) 전환']]
      .filter(b => M.chs.includes(b[0])).map(b => ({ i: M.bk.findIndex(k => k.from <= b[1] && b[1] <= k.to), t: b[2] })).filter(b => b.i > 0);
    const breaks = { id: 'breaks', afterDatasetsDraw(c) {
      if (!BRK.length) return;
      const x = c.ctx, a = c.chartArea; x.save();
      BRK.forEach((b, k) => { const px = c.scales.x.getPixelForValue(b.i); if (px < a.left || px > a.right) return; x.setLineDash([4, 4]); x.strokeStyle = css('--muted'); x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, a.top); x.lineTo(px, a.bottom); x.stroke(); x.setLineDash([]); x.font = '600 14px ' + css('--font'); x.fillStyle = css('--muted'); const rt = px > (a.left + a.right) / 2; x.textAlign = rt ? 'right' : 'left'; x.fillText(b.t, px + (rt ? -4 : 4), a.top + 10 + k * 14); });
      x.restore(); } };
    draw('csCanvas', { type: TY === 'bar' ? 'bar' : 'line', data: { labels, datasets: ds },
      options: chartOpts({ layout: { padding: { top: 12, right: M.split && TY !== 'bar' ? 58 : 4 } }, interaction: { mode: 'index', intersect: false },
        onClick: (e, els, ch) => { const pts = ch.getElementsAtEventForMode(e, 'index', { intersect: false }, false); if (!pts.length || M.growth) return; const k = M.bk[pts[0].index].k; CS.sel = CS.sel === k ? null : k; $('csPick').innerHTML = pickHtml(M); if ($('csPickX')) { const b = M.bk.find(x => x.k === CS.sel); $('csPickX').addEventListener('click', () => toExport(b.from, b.to > M.to ? M.to : b.to, 'content', M.chs)); } if ($('csList')) wireRank($('csList'), uniq(M.series.flatMap(s => s.arrs[pts[0].index])).sort((x, y) => (mainVal(y) || 0) - (mainVal(x) || 0)).slice(0, 5)); if (TY === 'bar') rerenderChart(); },
        plugins: { legend: { display: M.split && !multiMode() && TY === 'bar', position: 'bottom' }, tooltip: { displayColors: M.split, callbacks: { title: it => { const b = M.bk[it[0].dataIndex]; return b.from === b.to ? b.from : b.from + ' ~ ' + b.to; }, label: c => (M.split ? c.dataset.label + ' ' : '') + mfmt(M.def, c.raw) + (M.growth ? '/일 · 기간 합계 ' + mfmt(M.def, (M.series[c.datasetIndex].raw || [])[c.dataIndex]) : '') + (!M.growth && M.series[c.datasetIndex].arrs ? ' · 게시 ' + M.series[c.datasetIndex].arrs[c.dataIndex].length + '개' : '') } } },
        scales: { x: { stacked: TY === 'bar' && !!ds[0].stack, ticks: { maxTicksLimit: 7, maxRotation: 0, autoSkip: true, font: { size: 14, weight: '500' }, color: css('--muted') } },
          y: { stacked: TY === 'bar' && !!ds[0].stack, display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 4, font: { size: 14 }, color: css('--muted'), callback: v => M.def[2] === 'ratio' ? (+v === 1 ? '평소' : vsP(+v)) : M.def[2] === 'hit' ? Math.round(v * 100) + '%' : fmtK(v) }, beginAtZero: true } } }),
      plugins: [breaks].concat(CS.metric === 'posts' ? [unitCells] : []).concat(M.split && TY !== 'bar' ? [endLabels] : []).concat(avg == null ? [] : [{ id: 'avg', afterDatasetsDraw(c) { const y = c.scales.y.getPixelForValue(avg), a = c.chartArea; if (y < a.top || y > a.bottom) return; const x = c.ctx; x.save(); x.setLineDash([4, 4]); x.strokeStyle = css('--muted'); x.lineWidth = 1; x.beginPath(); x.moveTo(a.left, y); x.lineTo(a.right, y); x.stroke(); x.setLineDash([]); x.font = '600 14px ' + css('--font'); x.fillStyle = css('--muted'); x.textAlign = 'left'; x.fillText('평균 ' + mfmt(M.def, avg), a.left + 4, y - 5); x.restore(); } }]) });
  }

  // ═════════ 2. 콘텐츠 전략 ═════════
  // ═════════ 전략: 처방 · 조건 · 편성 · 실행 기록 · 목표 · 롱테일 · 수명 ═════════
  const CH_ALIAS = { '인스타': '인스타그램', '인스타그램': '인스타그램', 'instagram': '인스타그램', '유튜브': '유튜브', 'youtube': '유튜브', 'hong': 'hong._.video', '홍비디오': 'hong._.video', 'hong._.video': 'hong._.video' };
  const chKey = s => CH_ALIAS[String(s || '').trim().toLowerCase()] || CH_ALIAS[String(s || '').trim()] || null;
  const ownIn = chs => chs.filter(c => OWN.includes(c));
  const dow = d => new Date(d + 'T00:00:00Z').getUTCDay();

  // 1) 처방 카드
  // 분기 경험 지도: 20개 영역 중(2026-10-24 18 → 20, 목표 14 → 16) 2건 이상 다룬 영역 수. 확정(ex)과 자동 제안(exs)을 함께 세고, 제안이 섞였으면 표시
  function expCover(from, to) {
    const P = D.items.filter(it => OWN.includes(it.c) && it.t !== '스토리' && !it.ad && it.d >= from && it.d <= to), cnt = {}, sug = {};
    P.forEach(it => { const v = expOf(it); if (!v) return; v.split(',').forEach(c => { cnt[c] = (cnt[c] || 0) + 1; if (!it.ex) sug[c] = 1; }); });
    const codes = Object.keys(EXP.names).sort(), hit = codes.filter(c => (cnt[c] || 0) >= 2);
    return { n: hit.length, all: codes.length, sug: hit.some(c => sug[c]), empty: codes.filter(c => !(cnt[c] >= 2)).map(c => EXP.names[c]), tagged: P.filter(it => expOf(it)).length, total: P.length, cnt, codes, P };
  }
  const KPI_D20 = { save: 0.003, share: 0.01, ytLong: 1, view310: 0.25, cover: 16, student: 0.6 }; // 결정 대기 D20(2026-10-23 승인) 목표값
  // 3~10분 시청 비율은 길이가 길수록 낮아짐(3~4분 24% → 7~10분 15%) → 길이대 평소로 21% 잣대에 맞춘 값을 씀(2026-11-03 「3~10분은 구간이 너무 넓은 거 아냐?」)
  // 평소 = KPI 정할 때와 같은 기간(2025-10-23~2026-10-22) 3~10분 중간값: 3~5분 26%(19개) · 5~10분 18%(27개) · 전체 21%(46개). 목표 25%는 그대로(3~5분 31% · 5~10분 21%에 해당)
  const V310B = { s: 0.26, l: 0.18, all: 0.21 };
  const cpAdj = it => { const c = completion(it); return c == null ? null : c * V310B.all / (it.l <= 300 ? V310B.s : V310B.l); };
  const k7Rate = (it, j) => { const v = last(it); return v && it.r >= 300 && v[j] != null ? v[j] / it.r : null; }; // 인스타 공유(3)·저장(4) ÷ 도달, 도달 300 이상
  // 2026-11-08 담당자 승인 hong·쇼츠 KPI 4개(전략 5절 H1·H2·S1·S2, 제안 https://claude.ai/artifact/7g2h7rJNsSLrwvvsmQaf7t)
  // 최근 6개월 이동 중간값 · 올린 지 14일 지남 · 광고 제외 · hong은 공식 계정 Collab(it.co) 뺌 · 15개 미만 = 게시물 적음
  // 쇼츠 S1은 조회가 아니라 참여 조회(it.e, 2025-03-31 쇼츠 조회 정의 변경) · S2 = 평균 시청 ÷ 길이(it.a ÷ it.l, 승인 기준값 58%와 같은 계산), S1과 함께 판정
  const K4_MIN = 15;
  const K4 = {
    k7hsh: { ch: 'hong._.video', nm: 'hong 공유율', s: v => pctA(v), def: '도달 대비 · 공식 계정 Collab 뺌 · 최근 6개월 중간값', tgt: 0.013, now: 0.0108, val: it => k7Rate(it, 3), f: v => pctA(v), gap: v => (Math.round(v * 10000) / 100) + '%p', unit: '공유 ÷ 도달' },
    k7hr: { ch: 'hong._.video', nm: 'hong 게시물 도달', s: v => fmtK(v), def: '게시물 하나의 도달 중간값 · 총량 아님 · Collab 뺌 · 최근 6개월', tgt: 9600, now: 8043, val: it => it.r || null, f: v => '도달 ' + fmtK(v), gap: v => fmtK(Math.round(v)), unit: '도달' },
    k7sev: { ch: '유튜브', nm: '쇼츠 참여 조회', s: v => fmtK(v), def: '조회가 아니라 참여 조회(2025-03-31 쇼츠 조회 정의 변경) · 최근 6개월 중간값', tgt: 1000, now: 619, val: it => it.e || null, f: v => '참여 조회 ' + fmtK(v), gap: v => fmtK(Math.round(v)), unit: '참여 조회' },
    k7svr: { ch: '유튜브', nm: '쇼츠 평균 시청 비율', s: v => pct0(v), def: '평균 시청 ÷ 길이 · 참여 조회와 함께 판정 · 최근 6개월 중간값', tgt: 0.7, now: 0.58, val: it => it.a && it.l ? it.a / it.l : null, f: v => pct0(v), gap: v => Math.round(v * 100) + '%p', unit: '평균 시청 ÷ 길이' }
  };
  function k4Pool(C, key, from) {
    const s = from || addDays(C.today, -182), hong = K4[key].ch === 'hong._.video';
    return C.own.filter(it => it.d >= s && daysBetween(it.d, C.today) >= AGE_MIN && (hong ? it.c === 'hong._.video' && !it.co : it.c === '유튜브' && it.t === '1분 이하'));
  }
  function k4Val(C, key) {
    const L = k4Pool(C, key).filter(it => K4[key].val(it) != null);
    return { L, v: median(L.map(K4[key].val)), n: L.length };
  }
  function k7Ctx() {
    const today = D.updated, q0 = today.slice(0, 5) + String(Math.floor((+today.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0') + '-01';
    return { today, q0, d90: addDays(today, -90), y1: addDays(today, -365), own: D.items.filter(it => OWN.includes(it.c) && it.t !== '스토리' && !it.ad && !it.hid) };
  }
  function kpi7Html(chs) {
    const one = chs.length === 1 ? chs[0] : null;
    const { today, q0, d90, y1, own } = k7Ctx();
    const rate = (L, j) => median(L.map(it => k7Rate(it, j)));
    const ig = own.filter(it => it.c === '인스타그램' && it.d >= d90 && daysBetween(it.d, today) >= 7 && it.tg !== '이벤트'); // 이벤트(참여형)는 저장·공유 KPI에서 뺌(2026-10-24, 목적이 참여라 같은 잣대가 아님)
    const car = ig.filter(it => it.t === '캐러셀'), carC = car.filter(it => it.cn && it.cn !== '없음');
    const yt = own.filter(it => it.c === '유튜브' && it.t !== '1분 이하'), ytB = median(yt.filter(it => it.d >= y1 && !young(it)).map(mainVal));
    const ytQ = yt.filter(it => it.d >= d90 && !young(it)), ytR = ytB ? median(ytQ.map(it => mainVal(it) / ytB)) : null;
    const v310 = median(own.filter(it => it.c === '유튜브' && it.t === '3~10분' && it.d >= d90).map(cpAdj));
    const cv = expCover(q0, today);
    const yr = own.filter(it => it.d >= y1), dep = new Set(); yr.forEach(it => (EXP.depts || []).forEach(n => { if (String(it.n || '').indexOf(n) >= 0) dep.add(n); }));
    const yi = yr.filter(it => it.c === '인스타그램'), stu = yi.length ? yi.filter(it => it.p === '홍보대사').length / yi.length : null; // 인스타만·홍보대사만(sns-ea 정의, 2026-10-23)
    // 줄을 누르면 상세(openKpi, key = k7…)
    // 2026-10-24 스튜디오형: 줄마다 목표 막대(불릿 — 채운 막대 = 지금, 검은 눈금 = 목표), 아래 줄 = 목표 · 남은 만큼. 설명(def)은 마우스를 올리면
    const bul = (cur, tgt, max) => { if (cur == null || !tgt) return ''; const m = max || Math.max(tgt, cur) / 0.75, w = Math.min(100, cur / m * 100), t = Math.min(100, tgt / m * 100);
      return '<span class="k7-b" aria-hidden="true"><i style="width:' + w.toFixed(1) + '%"></i><em style="left:' + t.toFixed(1) + '%"></em></span>'; };
    const row = (key, nm, def, v, tgt, ok, note, cur, tv, max, left) => '<div class="k7-r go" data-k7="' + key + '" role="button" tabindex="0" title="' + esc(def) + '" aria-label="' + nm + ' ' + (v == null ? '자료 없음' : v) + ', 목표 ' + tgt + ' · 자세히 보기">' +
      '<div class="k7-l"><b>' + nm + '</b><b class="num ' + (v == null ? 'mu' : ok === null ? 'flat' : ok ? 'up' : 'down') + '">' + (v == null ? '–' : v) + '</b></div>' + bul(cur, tv, max) +
      '<div class="k7-f"><small>목표 ' + tgt + (note ? ' · ' + note : '') + '</small><small class="' + (ok ? 'up' : '') + '">' + (v == null ? '' : ok ? '달성' : left || '') + '</small></div><span class="kgo" aria-hidden="true">›</span></div>';
    const sv = rate(carC.length >= 3 ? carC : car, 4), sh = rate(ig, 3);
    const pp = (t, c) => (Math.round((t - c) * 1000) / 10) + '%p 남음', ppA = (t, c) => (Math.round((t - c) * 10000) / 100) + '%p 남음';
    const kc = { today, own }, k4 = {}; Object.keys(K4).forEach(k => { k4[k] = k4Val(kc, k); });
    const k4ok = k => { const x = k4[k], g = K4[k]; if (x.v == null) return false; if (k !== 'k7svr') return x.v >= g.tgt; return x.v >= g.tgt ? (k4.k7sev.v >= K4.k7sev.tgt ? true : null) : false; }; // S2는 S1도 넘어야 달성, S2만 넘으면 회색
    const k4row = k => { const x = k4[k], g = K4[k], few = x.n < K4_MIN, ok = k4ok(k);
      return [g.ch, row(k, g.nm, g.def + ' · 지금 ' + x.n + '개', x.v == null ? null : g.s(x.v), g.s(g.tgt), ok, (few ? '게시물 적음 · ' : '') + '6개월 ' + x.n + '개', x.v, g.tgt, 0, x.v == null ? '' : ok === null ? '참여 조회도 넘어야 달성' : '목표까지 ' + g.gap(g.tgt - x.v))]; };
    const okN = [sv >= KPI_D20.save, sh >= KPI_D20.share, ytR >= KPI_D20.ytLong, v310 >= KPI_D20.view310, cv.n >= KPI_D20.cover, stu >= KPI_D20.student].concat(Object.keys(K4).map(k => k4ok(k) === true)).filter(Boolean).length;
    const near = [[sh, KPI_D20.share, '공유율'], [v310, KPI_D20.view310, '시청 비율'], [stu, KPI_D20.student, '학생 제작'], [sv, KPI_D20.save, '저장률']].filter(x => x[0] != null && x[0] < x[1] && x[0] >= x[1] * 0.9).map(x => x[2]);
    const okC = { '인스타그램': [sh >= KPI_D20.share, stu >= KPI_D20.student, sv >= KPI_D20.save], '유튜브': [v310 >= KPI_D20.view310, ytR >= KPI_D20.ytLong, k4ok('k7sev') === true, k4ok('k7svr') === true], 'hong._.video': [k4ok('k7hsh'), k4ok('k7hr')] }[one];
    const kAll = 6 + Object.keys(K4).length + 1; // 노출 학과 수는 목표 판정 없음 → 「N개 중」은 목표가 있는 10개 + 학과 1개 = 11개
    const lead = one ? '<p class="k7-lead">' + (okC ? chName(one) + ' KPI ' + okC.length + '개 중 ' + okC.filter(Boolean).length + '개는 목표를 넘었어요' : chName(one) + '만 보는 KPI는 없어요') + ' · 나머지는 전체 탭에서</p>' : '<p class="k7-lead">KPI ' + kAll + '개 중 ' + okN + '개는 목표를 넘었' + (near.length ? '고, ' + near.join('과 ') + '은 거의 다 왔어요' : '어요') + '</p>';
    // 줄마다 채널(2026-10-30 「유튜브 탭에 인스타 kpi?」): 채널 탭에서는 그 채널 줄 + 공통 줄(경험 지도·학과)만
    const R7 = [
      ['인스타그램', row('k7share', '인스타 공유율', '도달 대비 · 최근 90일 중간값', sh == null ? null : pctA(sh), pctA(KPI_D20.share), sh >= KPI_D20.share, '최근 90일', sh, KPI_D20.share, 0, sh == null ? '' : ppA(KPI_D20.share, sh))],
      ['유튜브', row('k7v310', '3~10분 평균 시청 비율', '길이 맞춤 · 3~5분 평소 26%, 5~10분 평소 18%를 같은 잣대(21%)로 · 최근 90일', v310 == null ? null : pct0(v310), pct0(KPI_D20.view310), v310 >= KPI_D20.view310, '최근 90일', v310, KPI_D20.view310, 0, v310 == null ? '' : pp(KPI_D20.view310, v310))],
      ['유튜브', row('k7yt', '유튜브 롱폼 평소 대비', '채널 롱폼 1년 중간값 대비 · 최근 90일', ytR == null ? null : vsP(ytR), '평소 이상', ytR >= KPI_D20.ytLong, '최근 90일', ytR, KPI_D20.ytLong, 0, ytR == null ? '' : '평소까지 ' + Math.round((1 - ytR) * 100) + '%')],
      ['인스타그램', row('k7stu', '학생 제작 비율', '인스타 최근 1년 · 제작 주체 홍보대사', stu == null ? null : pct0(stu), pct0(KPI_D20.student) + ' 이상', stu >= KPI_D20.student, '인스타 최근 1년', stu, KPI_D20.student, 0, stu == null ? '' : pp(KPI_D20.student, stu))],
      ['인스타그램', row('k7save', '인스타 저장률', '코너 캐러셀 · 도달 대비 · 최근 90일 중간값', sv == null ? null : pctA(sv), pctA(KPI_D20.save), sv >= KPI_D20.save, (carC.length >= 3 ? '' : '캐러셀 전체 · ') + '최근 90일', sv, KPI_D20.save, 0, sv == null ? '' : '목표의 ' + Math.round(sv / KPI_D20.save * 100) + '%')],
      k4row('k7hsh'), k4row('k7hr'), k4row('k7sev'), k4row('k7svr'),
      ['', row('k7cov', '경험 지도 커버리지', '이번 분기 · 20개 영역 중 2건 이상', cv.n + '/' + cv.all, KPI_D20.cover + '/' + cv.all, cv.n >= KPI_D20.cover, cv.sug ? '이번 분기 · 자동 제안 섞임' : '이번 분기', cv.n, KPI_D20.cover, cv.all, (KPI_D20.cover - cv.n) + '개 더')],
      ['', row('k7dept', '노출 학과 수', '최근 1년 제목·캡션 앞부분에 나온 학과(하한값)', dep.size + '곳', '2년 안에 ' + (EXP.depts || []).length + '곳', null, '최근 1년', dep.size, (EXP.depts || []).length, (EXP.depts || []).length, '달마다 ' + Math.max(1, Math.ceil(((EXP.depts || []).length - dep.size) / 24)) + '곳씩')]
    ].filter(r => !one || !r[0] || r[0] === one);
    const h = R7.map(r => r[1]).join('');
    // 2026-10-25 스튜디오형 3단계: 빈 영역 글 목록 대신 작은 빙고판(칸 = 영역, 파랑 = 2건 이상, 점선 = 1건). 누르면 커버리지 상세
    const emp = '<div class="k7-map go" data-k7="k7cov" role="button" tabindex="0" aria-label="경험 지도 ' + cv.n + '/' + cv.all + ' · 자세히 보기"><div class="hm-h"><h3>경험 지도</h3><span>이번 분기 · 파랑 = 2건 이상 · 점선 = 1건</span></div>' +
      '<div class="bingo mini" aria-hidden="true">' + cv.codes.map(c => { const n = cv.cnt[c] || 0; return '<span class="bg-c ' + (n >= 2 ? 'done' : n ? 'one' : 'zero') + '" title="' + esc(EXP.names[c] + ' · ' + n + '건') + '"><span>' + esc(EXP.names[c]).replace(/([^\s·・ㆍ‧]+[·・ㆍ‧])/g, '<i>$1</i><wbr>') + '</span><b class="num">' + (n ? n : '') + '</b></span>'; }).join('') + '</div>' +
      (cv.sug ? '<p class="note">확정 ' + own.filter(it => it.ex && it.d >= q0).length + '개, 나머지는 캡션 낱말로 고른 자동 제안</p>' : '') + '</div>';
    // 피드 점검(KPI 아님, 2026-10-24): 인스타 피드 중 공지·소식 비율 = 「공지판처럼 보이나」. 낮을수록 매거진답게. 비율을 세는 거라 자동 판정도 넣고 표시
    const feed = own.filter(it => it.c === '인스타그램' && it.t !== '스토리' && it.tg), fMon = lastMonths(3).map(k => { const a = feed.filter(it => it.d.slice(0, 7) === k); return a.length ? monLab(k) + ' ' + pct0(a.filter(it => it.tg === '공지·소식').length / a.length) : ''; }).filter(Boolean);
    const f90 = feed.filter(it => it.d >= d90), fN = f90.filter(it => it.tg === '공지·소식').length;
    // 이벤트(2026-10-24 따로): 비율 + 참여(댓글 ÷ 도달, 도달 300 이상 중간값) — 이벤트는 도달·저장이 아니라 참여로 봄
    const e90 = f90.filter(it => it.tg === '이벤트'), eRx = median(e90.map(it => k7Rate(it, 2)).filter(v => v != null));
    const fl = f90.length ? '<p class="note">피드 점검 · 인스타 피드 중 공지·소식 ' + pct0(fN / f90.length) + ' (최근 90일 ' + fN + '/' + f90.length + '개' + (fMon.length ? ' · ' + esc(fMon.join(' · ')) : '') + ') · 낮을수록 매거진답게' +
      (e90.length ? ' · 이벤트 ' + e90.length + '개, 댓글 ÷ 도달 ' + pctA(eRx) : '') + (f90.some(it => !trustTy(it)) ? ' · 자동 판정 포함' : '') + '</p>' : '';
    return secOpen(one ? chName(one) + ' KPI' : 'KPI ' + kAll + '개', (one ? '경험 지도·노출 학과는 공식 채널 전체 · ' : '') + '기간 버튼과 관계없이 줄마다 적힌 기간으로 계산 · 2026-10-23 승인(결정 대기 D20) · hong·쇼츠 4개 2026-11-08 승인 · 줄을 누르면 자세한 데이터와 목표까지 할 일') + lead + '<div class="k7">' + h + '</div>' + emp + (!one || one === '인스타그램' ? fl : '') + secClose;
  }
  function prescribe(chs) {
    const s365 = addDays(D.updated, -365), s60 = addDays(D.updated, -60);
    const L = pool({ channels: chs, since: s365 }).filter(it => ratio(it) != null);
    const hbCh = {}; chs.forEach(c => { hbCh[c] = hitRate(L.filter(it => it.c === c)) || 0; });
    // 「주제 없음」은 처방에서 뺌(2026-11-26): 분류가 안 붙은 묶음이라 「줄이기」를 권해도 무엇을 줄일지 알 수 없음
    const combos = groupBy(L, it => it.c + '|' + it.g + '|' + it.t).filter(r => r.n >= MIN_N && r.idx != null && r.arr[0].g !== '주제 없음');
    combos.forEach(r => { const p = r.k.split('|'); r.c = p[0]; r.g = p[1]; r.t = p[2]; r.recent = r.arr.filter(it => it.d >= s60).length; r.exp = r.n * 60 / 365; r.hb = hbCh[r.c]; });
    const more = combos.filter(r => r.idx >= 1.25 && (r.hit || 0) >= r.hb && r.recent <= Math.max(1, Math.floor(r.exp))).sort((a, b) => b.idx * (0.5 + (b.hit || 0)) - a.idx * (0.5 + (a.hit || 0))).slice(0, 3);
    const less = combos.filter(r => r.idx <= 0.8 && r.recent >= Math.max(3, Math.ceil(r.exp * 1.2))).sort((a, b) => a.idx - b.idx).slice(0, 2);
    less.forEach(r => { r.alt = combos.filter(x => x.c === r.c && x.g === r.g && x.t !== r.t && x.n >= MIN_N && x.idx > Math.max(1, r.idx * 1.3)).sort((a, b) => b.idx - a.idx)[0] || null; });
    const a0 = addDays(D.updated, -365 - 7), a1 = addDays(D.updated, -365 + 45);
    const again = D.items.filter(it => chs.includes(it.c) && it.t !== '스토리' && it.d >= a0 && it.d <= a1 && !it.ad && isHit(it)).sort((a, b) => ratio(b) - ratio(a)).slice(0, 3);
    return { more, less, again };
  }
  // 홈 시안 2와 같은 모양: 묶음 제목 + hmRow 줄(윗줄 조합·제목 + 평소 대비, 아랫줄 채널 · 근거 + 보조). 줄을 누르면 아래에 그 게시물 목록
  function rxHtml(P) {
    const go = (key, h) => 'type="button" data-rx="' + esc(key) + '" data-rxh="' + esc(h) + '"';
    const combo = r => esc(r.g) + ' × ' + esc(fmtType(r.t));
    const G = [];
    // 2026-10-25 스튜디오형: 왼쪽 큰 % + 조합 + 근거 한 줄
    const idea = (attr, v, vc, t, c, m, cls) => '<button ' + attr + ' class="idea-r' + (cls ? ' ' + cls : '') + '"><b class="num ' + vc + '">' + v + '</b><span class="idea-b"><strong>' + t + '</strong><small>' + chTxt(c) + chSep(c) + m + '</small></span></button>';
    if (P.more.length) G.push(hmSec('더 만들기', '왼쪽 = 최근 1년 조회 평소 대비', '<div class="idea">' + P.more.map(r => idea(go('c:' + r.k, '더 만들기 · ' + r.g + ' × ' + fmtType(r.t)), vsP(r.idx), 'up', combo(r), r.c, r.n + '개 · 히트율 ' + pct0(r.hit) + ' · 최근 2달 ' + r.recent + '개')).join('') + '</div>' + '<p class="hm-note">→ 잘 되는데 최근 2달 덜 올렸어요. 다음 기획에 하나 넣어 보세요.</p>'));
    if (P.less.length) G.push(hmSec('줄이거나 바꾸기', '', '<div class="idea">' + P.less.map(r => idea(go('c:' + r.k, '줄이거나 바꾸기 · ' + r.g + ' × ' + fmtType(r.t)), vsP(r.idx), 'down', combo(r), r.c, '최근 2달 ' + r.recent + '개' + (r.alt ? ' · ' + esc(fmtType(r.alt.t)) + '면 <b class="up">' + vsP(r.alt.idx) + '</b>' : ''), 'less')).join('') + '</div>' + '<p class="hm-note">→ 많이 올렸는데 약해요. ' + (P.less.some(r => r.alt) ? '오른쪽 아래 형식으로 바꾸거나 ' : '') + '횟수를 줄여 보세요.</p>'));
    if (P.again.length) G.push(hmSec('작년 이맘때 잘 된 것', '', P.again.map(it => hmRow({ tag: 'button', attr: go('a:again', '작년 이맘때 잘 된 것'), thumb: ovImg(it, 'hm-th ov-th'), c: it.c, t: esc(title(it.n)), v: vsP(ratio(it)), vc: 'up', m: dot(it.d), r: mName(it) + ' ' + fmtK(mainVal(it)) })).join('') + '<p class="hm-note">→ 곧 같은 시기가 와요. 올해 버전으로 다시 만들어 보세요.</p>'));
    if (!G.length) return '<div class="wait">지금은 따로 권할 만한 게 없어요. 같은 주제·형식 게시물이 ' + MIN_N + '개 이상 쌓이면 「더 만들기」·「줄이거나 바꾸기」를 알려 드려요.</div>';
    return '<div class="hm-rx">' + G.join('') + '</div><div id="rxList"></div>';
  }
  function rxItems(key, P, chs) {
    if (key === 'a:again') return P.again;
    const [c, g, t] = key.slice(2).split('|');
    return pool({ channels: chs, since: addDays(D.updated, -365) }).filter(it => it.c === c && it.g === g && it.t === t).sort((a, b) => (ratio(b) || 0) - (ratio(a) || 0)).slice(0, 15);
  }

  // 2) 잘 되는 조건
  // 4번째 값 = 적용 범위(그 범위 게시물끼리만 비교). 정의는 2026-10-17 유튜브 제목·인스타 캡션 분석과 그 검증 문서 기준
  const isLong = it => it.c === '유튜브' && it.t !== '1분 이하';
  const firstCut = it => String(it.n || '').split(/\s*[|｜]\s*/)[0]; // 제목 첫 마디(| 앞)
  // 연도·학번·학년·회차(EP·DAY_n)는 숫자로 치지 않음(TripLog DAY_n 착시)
  const numIn = s => /\d/.test(s.replace(/20\d{2}(학년도)?|\d{2}\s*학번|\d\s*학년|EP\.?\s*\d+|DAY[_\s]?\d+|\d+\s*화/gi, ''));
  const FEATS = [
    // 유튜브는 기간에 따라 방향이 엇갈려 판정 보류 → 인스타만
    ['질문형 제목', it => /[?？]/.test(title(it.n)), '제목에 ? 포함', it => it.c !== '유튜브'],
    ['제목에 숫자', it => numIn(title(it.n)), '연도·학번·회차 제외'],
    ['학교명 제목', it => /전주대|JJ/i.test(it.n || ''), '제목에 전주대·JJ', isLong],
    ['안내·모집형 첫 마디', it => /안내|모집|전형|공청회|선발|접수|개설|운행/.test(firstCut(it)), '첫 마디에 안내·모집·전형 등', isLong],
    ['검색되는 단어', it => /수강신청|사범대|기숙사|축제|브이로그|과잠|간호학과|국토대장정|아침밥|국가장학금|태권도|대동제|시범단/.test(it.n || ''), '수강신청·기숙사·과잠 같은 검색어', isLong],
    ['첫 줄에 학교명', it => /전주대/.test(title(it.n)), '캡션 첫 줄에 전주대', it => it.c === '인스타그램'],
    ['캡션에 이모지', it => /\p{Extended_Pictographic}/u.test(it.n || '')],
    ['이벤트 게시물', it => /이벤트|EVENT|𝗘𝗩𝗘𝗡𝗧|경품|추첨/i.test(it.n || '')],
    ['학생이 만든 콘텐츠', it => ['홍보대사', '근로장학생', '학생 크리에이터'].includes(it.p), '홍보대사·근로·학생'],
    ['홍보대사 제작', it => it.p === '홍보대사'],
    ['학과·기관 협업', it => it.p === '학과·기관 협업'],
    ['주말 게시', it => [0, 6].includes(dow(it.d)), '토·일'],
    // 효과는 인스타 릴스에서만 확인(캐러셀·유튜브는 차이 없음)
    ['짧은 제목', it => title(it.n).length <= 15, '릴스 첫 줄 15자 이하', it => it.c === '인스타그램' && it.t === '릴스'],
  ];
  function rulesFor(ch) {
    const L = pool({ channels: [ch], since: addDays(D.updated, -730) }).filter(it => ratio(it) != null);
    if (L.length < 30) return [];
    const out = [];
    const test = (label, f0, kind, sub, scope) => {
      const S0 = scope ? L.filter(scope) : L, f = scope ? it => scope(it) && f0(it) : f0;
      const a = S0.filter(f0), b = S0.filter(it => !f0(it));
      if (Math.min(a.length, b.length) < Math.max(8, S0.length * 0.08)) return;
      const ma = median(a.map(ratio)), mb = median(b.map(ratio));
      if (!ma || !mb) return;
      const eff = ma / mb;
      if (eff >= 1.25 || eff <= 0.8) out.push({ label, sub, kind, ma, mb, na: a.length, nb: b.length, eff, ha: hitRate(a), hb: hitRate(b), f });
    };
    const types = groupBy(L, 't').filter(r => r.n >= 6);
    types.forEach(r => test(fmtType(r.k), it => it.t === r.k, '형식'));
    FEATS.forEach(([l, f, sub, scope]) => test(l, f, '조건', sub, scope));
    const wd = [1, 2, 3, 4, 5, 6, 0].map(k => ({ k, arr: L.filter(it => dow(it.d) === k) })).filter(x => x.arr.length >= 6).map(x => ({ k: x.k, m: median(x.arr.map(ratio)) }));
    const bw = wd.sort((a, b) => b.m - a.m)[0];
    if (bw) test(WD[bw.k] + '요일 게시', it => dow(it.d) === bw.k, '요일');
    return out.sort((a, b) => Math.abs(Math.log(b.eff)) - Math.abs(Math.log(a.eff))).slice(0, 6);
  }
  // 홈 시안 2 모양: 채널별 묶음 + hmRow(윗줄 조건 + 나머지 대비 조회, 아랫줄 기준 · 개수 + 히트율 비교)
  function rulesHtml(chs) {
    const blocks = ownIn(chs).map(ch => {
      const R = rulesFor(ch);
      if (!R.length) return hmSec(chTxt(ch), '', '<p class="hm-note">최근 2년 게시물이 30개가 안 되거나, 조건에 따라 뚜렷한 차이가 나지 않았어요.</p>');
      // 2026-10-25 스튜디오형: 가운데 = 나머지와 같음, 오른쪽 파랑 = 더 잘 됨, 왼쪽 주황 = 덜 됨(2배·절반에서 끝까지)
      return hmSec(chTxt(ch), '가운데 = 나머지와 같음', '<div class="cond">' + R.map(r => { const up = r.eff >= 1, w = Math.min(50, Math.abs(Math.log(r.eff)) / Math.log(2) * 50);
        return '<div class="cd-r" title="' + esc('이 조건 ' + r.na + '개 평소 대비 ' + vsP(r.ma) + ' · 나머지 ' + r.nb + '개 ' + vsP(r.mb) + ' · 히트율 ' + pct0(r.ha) + ' vs ' + pct0(r.hb) + ' (최근 2년 조회 중간값)') + '"><span class="cd-l">' + esc(r.label) + '<small>' + (r.sub ? esc(r.sub) + ' · ' : '') + r.na + '개</small></span><span class="cd-b" aria-hidden="true"><i class="' + (up ? 'p' : 'n') + '" style="width:' + w.toFixed(1) + '%"></i></span><b class="num ' + (up ? 'up' : 'down') + '">' + vsP(r.eff) + '</b></div>';
      }).join('') + '</div>');
    });
    return '<div class="hm-rx">' + blocks.join('') + '</div><p class="hm-note">최근 2년 조회 중간값으로, 조건에 맞는 게시물과 나머지를 비교했어요. 「이런 게시물일 때 더 잘 됐다」는 뜻이지, 그게 이유라는 뜻은 아니에요. 다음 달 기획에서 한두 번 시도해 보고 스냅샷 시트 「전략 기록」 탭에 적으면 효과를 채점해 드려요.</p>';
  }

  // 3) 다음 달 편성 제안
  function nextPlan(chs) {
    const nm = monthStart(D.updated, 1), mm = nm.slice(5, 7), ny = nm.slice(0, 4);
    return ownIn(chs).map(ch => {
      const L6 = pool({ channels: [ch], since: addDays(D.updated, -182), ads: true });
      const L1 = pool({ channels: [ch], since: addDays(D.updated, -365) });
      const byT = groupBy(L1, 't');
      // 인스타는 형식 비교를 도달로 한다(캐러셀 조회는 슬라이드 넘김 중복 집계)
      const igR = ch === '인스타그램', rBase = igR ? median(L1.filter(it => it.r > 0).map(it => it.r)) : null;
      const types = [...new Set(L6.map(it => it.t))];
      const rows = types.map(t => {
        const per = L6.filter(it => it.t === t).length / 6;
        const r = byT.find(x => x.k === t);
        const rr = igR && r ? r.arr.filter(it => it.r > 0).map(it => it.r) : null;
        // 유튜브·hong은 같은 형식의 최근 6달 추세로 봄(2026-11-26): 전에는 같은 형식 1년 평소로 나눈 값의 1년 중간값(r.idx)이라 15개 넘는 형식은 늘 1배(「조회 ±0% · 유지」)였음.
        // 채널 전체 평소와 견주면 쇼츠가 롱폼보다 늘 높게 나와(반복 재생) 쓰지 않음 → 이 형식의 최근 6달 게시물이 같은 형식 1년 평소의 몇 배인지
        const rv = !igR ? L6.filter(it => it.t === t && !it.ad && !young(it)).map(ratio).filter(v => v != null) : null;
        const idx = igR ? (rr && rr.length >= 5 && rBase ? median(rr) / rBase : null) : (rv && rv.length >= 5 ? median(rv) : null);
        // 판정 · 근거를 짧게: 「늘리기 · 조회 평소의 1.3배」
        const basis = (igR ? '도달 ' : '최근 6달 조회 ') + vsP(idx), few = r && r.n < 5 ? ' · 참고용' : '';
        let rec = Math.round(per), vd = '유지', bs = idx != null && idx > 0.8 && idx < 1.2 ? basis : '최근 6달 하던 만큼';
        if (idx != null && idx >= 1.2) { rec = Math.max(rec + 1, Math.round(per * 1.3)); vd = '늘리기'; bs = basis; }
        else if (idx != null && idx <= 0.8 && rec > 0) { rec = Math.max(0, Math.min(rec - 1, Math.round(per * 0.7))); vd = '줄이기'; bs = basis; }
        // 형식이 하나뿐인 채널(hong)은 늘리기·줄이기를 권하지 않고 추세만 보임(형식을 바꿀 곳이 없음)
        if (types.length === 1 && vd !== '유지') { rec = Math.round(per); vd = '유지'; }
        return { t, per, rec, vd, bs: bs + few, why: vd + ' · ' + bs + few, idx };
      }).filter(r => r.per >= 0.3 || r.rec > 0).sort((a, b) => b.rec - a.rec);
      const past = D.items.filter(it => it.c === ch && it.t !== '스토리' && !it.ad && it.d.slice(5, 7) === mm && it.d.slice(0, 4) < ny && ratio(it) != null);
      const topics = groupBy(past, 'g').filter(r => r.n >= MIN_N && r.idx >= 1.1).sort(byIdx).slice(0, 4);
      const yrs = [...new Set(past.map(it => it.d.slice(0, 4)))].sort();
      const best = past.slice().sort((a, b) => ratio(b) - ratio(a)).slice(0, 3);
      return { ch, nm, rows, topics, yrs, best };
    });
  }
  // 홈 시안 2 모양: 채널 묶음 + 형식마다 hmRow(윗줄 형식 + 「월 4.8 → 5개」, 아랫줄 늘리기·줄이기 · 근거), 지난해 같은 달 잘 된 게시물은 rankRows
  function planHtml(P) {
    if (!P.length) return '';
    const m = +P[0].nm.slice(5, 7);
    return '<div class="hm-rx">' + P.map((p, pi) => hmSec(chTxt(p.ch), m + '월 권장 · 합계 ' + sum(p.rows.map(r => r.rec)) + '개 · % = 평소 대비',
      // 2026-10-25 스튜디오형: 형식 · 권장 개수 막대 · 개수 · 판정. 아랫줄 = 지금까지 월 평균 · 근거
      '<div class="pl">' + p.rows.map(r => { const vc = r.vd === '늘리기' ? 'up' : r.vd === '줄이기' ? 'down' : 'mu', mx = Math.max(1, ...p.rows.map(x => x.rec));
        return '<div class="pl-r" title="' + esc(r.why) + '"><span class="pl-t">' + esc(fmtType(r.t)) + '<small>지금 월 ' + r.per.toFixed(1) + '개 · ' + esc(r.bs) + '</small></span><span class="pl-b" aria-hidden="true"><i style="width:' + (r.rec / mx * 100).toFixed(1) + '%' + (r.rec > 0 ? ';--c-u:var(--jj);' + unitBg(r.rec, 'right') : '') + '"></i></span><b class="num">' + r.rec + '</b><em class="' + vc + '">' + r.vd + '</em></div>'; }).join('') + '</div>' +
      (p.topics.length ? '<p class="hm-note">지난 ' + m + '월에 잘 된 주제(' + yrSpan(p.yrs) + ', 조회 평소 대비): ' + p.topics.map(t => '<b>' + esc(t.k) + '</b> <span class="' + xCls(t.idx) + '">' + vsP(t.idx) + '</span>').join(' · ') + '</p>' : '<p class="hm-note">' + (p.yrs.length ? yrSpan(p.yrs) + ' ' + m + '월엔 뚜렷하게 잘 된 주제가 없었어요.' : '지난 ' + m + '월 데이터가 없어요.') + '</p>') +
      (p.best.length ? '<details class="fold"><summary>지난 ' + m + '월 가장 잘 된 게시물 ' + p.best.length + '개</summary><ol class="rank" id="plBest' + pi + '">' + rankRows(p.best, { rank: 1 }) + '</ol></details>' : ''))).join('') + '</div>' +
      '<div style="margin-top:16px"><button type="button" class="btn" id="planCopy" title="형식별 권장 개수 · 이유 · 잘 된 주제를 글로 복사"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 7h9v9H7zM4 13V4h9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>회의용으로 복사</button></div>';
  }
  const yrSpan = y => y.length > 1 ? y[0] + '~' + y[y.length - 1] + '년' : y[0] + '년';
  function planText(P) {
    const m = +P[0].nm.slice(5, 7);
    return P.map(p => '[' + chName(p.ch) + '] ' + m + '월 권장 ' + sum(p.rows.map(r => r.rec)) + '개\n' + p.rows.map(r => '- ' + fmtType(r.t) + ' ' + r.rec + '개 (' + r.why + ')').join('\n') +
      (p.topics.length ? '\n- 지난 ' + m + '월 잘 된 주제(올해도 후보): ' + p.topics.map(t => t.k + '(조회 ' + vsTxt(t.idx) + ')').join(', ') : '')).join('\n\n') + '\n\n※ 평소 = 같은 채널·같은 형식 최근 1년 게시물 조회의 중간값 · 평소 대비 +20% 이상인 형식은 늘리고 −20% 이하인 형식은 줄였어요(인스타는 도달로 비교)';
  }

  // 4) 실행 기록 (스냅샷 시트 「전략 기록」)
  function scoreStrat(s) {
    const c = chKey(s.ch);
    const chs = c ? [c] : OWN;
    const to = s.to && s.to >= s.from ? s.to : D.updated;
    const match = it => chs.includes(it.c) && it.t !== '스토리' && !it.ad && (!s.g || String(it.g).includes(s.g)) && (!s.t || typeShort(it.t) === s.t || it.t === s.t || fmtType(it.t) === s.t) && (!s.kw || String(it.n || '').toLowerCase().includes(String(s.kw).toLowerCase()));
    const L = D.items.filter(it => match(it) && it.d >= s.from && it.d <= to);
    const len = Math.max(14, daysBetween(s.from, to));
    const B = D.items.filter(it => match(it) && it.d >= addDays(s.from, -len) && it.d < s.from);
    const m = median(L.map(ratio)), mb = median(B.map(ratio));
    const running = to >= D.updated && (!s.to || s.to >= D.updated);
    let v = ['info', '게시물 기다리는 중'];
    if (L.length >= MIN_N && m != null) v = m >= 1.2 && (mb == null || m >= mb * 1.1) ? ['good', '효과 있었어요'] : m <= 0.9 ? ['bad', '효과 약했어요'] : ['info', '평소와 비슷해요'];
    else if (L.length) v = ['info', '게시 ' + L.length + '개 · ' + MIN_N + '개부터 판정'];
    return { L, B, m, mb, hit: hitRate(L), v, running, chs };
  }
  function stratHtml() {
    const ST = (D.strat || []).filter(s => s.from && s.what);
    if (!ST.length) return '<p class="note">채점할 기록이 아직 없어요 · 오른쪽 위 알림 참고</p>';
    const rows = ST.slice().sort((a, b) => a.from < b.from ? 1 : -1).map((s, i) => {
      const r = scoreStrat(s);
      return '<tr class="click" data-si="' + i + '"><td class="w"><b>' + esc(s.what) + '</b><br><small class="hint">' + [s.ch ? chName(chKey(s.ch) || s.ch) : '전체', s.g, s.t, s.kw ? '“' + s.kw + '”' : ''].filter(Boolean).map(esc).join(' · ') + '</small></td><td>' + dot(s.from) + ' ~ ' + (s.to ? dot(s.to) : '') + (r.running ? ' <span class="tag p-own">진행 중</span>' : '') + '</td><td class="n">' + r.L.length + '</td><td class="n"><b>' + vsP(r.m) + '</b></td><td class="n">' + vsP(r.mb) + '</td><td class="n">' + pct0(r.hit) + '</td><td><span class="tag ' + (r.v[0] === 'good' ? 'p-own' : r.v[0] === 'bad' ? 'st-bad' : '') + '">' + esc(r.v[1]) + '</span></td></tr>';
    });
    return '<div class="tw"><table class="tbl" id="stTbl"><thead><tr><th>시도</th><th>기간</th><th class="n">게시</th><th class="n">조회 평소 대비</th><th class="n">시작 전 같은 기간</th><th class="n">히트율</th><th>판정</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div><p class="note">조건(채널·분류·형식·키워드)에 맞는 게시물이 평소 대비 얼마였는지(중간값) 봐요 · 평소 대비 +20% 이상이고 시작 전 같은 기간보다 10% 넘게 높으면 「효과 있었어요」, 평소 대비 −10% 이하면 「효과 약했어요」 · 게시물이 3개 이상이면 판정해요 · 줄을 누르면 해당 게시물이 나와요</p><div id="stList"></div>';
  }

  // 5) 이번 달 목표: 2026-11-08 「1~5 다 교체」로 뺌. 게시 수·조회·히트율·팔로워에 목표를 거는 칸이라 전략 5절(목표는 KPI 7개만, 나머지는 관찰)과 어긋남. 목표는 위 「KPI 7개」 칸이 보여 줌

  // 6) 롱테일 — 오래된 게시물이 최근에 얼마나 컸나
  function longtail(ch) {
    const ri = D.dates.map((d, i) => i).filter(i => hasRec(ch, i));
    if (ri.length < 2) return null;
    const iL = ri[ri.length - 1];
    const i0 = ri.find(i => D.dates[i] >= addDays(D.updated, -200));
    if (i0 == null || i0 === iL) return null;
    const its = D.items.filter(it => it.c === ch && it.t !== '스토리' && (S.ads || !it.ad) && it.h[iL] && it.h[i0] && it.h[iL][0] != null && it.h[i0][0] != null);
    const g = new Map(its.map(it => [it, Math.max(0, it.h[iL][0] - it.h[i0][0])]));
    const tot = sum([...g.values()]);
    const old = its.filter(it => daysBetween(it.d, D.dates[i0]) > 365);
    const oldSum = sum(old.map(it => g.get(it)));
    const top = old.filter(it => g.get(it) > 0).sort((a, b) => g.get(b) - g.get(a)).slice(0, 10);
    return { ch, from: D.dates[i0], to: D.dates[iL], days: daysBetween(D.dates[i0], D.dates[iL]), tot, oldSum, n: old.length, top, g };
  }
  function longtailHtml(chs) {
    const R = ownIn(chs).map(longtail).filter(r => r && r.top.length);
    if (!R.length) return '<div class="wait">기록이 2회 이상 쌓인 채널이 없어요.</div>';
    // 홈 시안 2 모양: 채널 묶음 + 숫자 카드 2개 + rankRows
    return '<div class="hm-rx">' + R.map(r => hmSec(chTxt(r.ch), dot(r.from) + ' → ' + dot(r.to) + ' · ' + r.days + '일',
      hmCards([hmCard('이 기간 늘어난 조회', '+' + fmtK(r.tot), '게시물 전체'), hmCard('그중 1년 넘은 게시물', '+' + fmtK(r.oldSum), pct0(r.tot ? r.oldSum / r.tot : null) + ' · ' + r.n + '개')]) +
      '<ol class="rank" id="lt_' + OWN.indexOf(r.ch) + '">' + rankRows(r.top.slice(0, 5), { rank: 1, top: it => '<span class="up">+' + fmtK(r.g.get(it)) + '</span>' }) + '</ol>' +
      '<p class="hm-note">→ 위 게시물 ' + (r.ch === '유튜브' ? '설명란' : '캡션') + '·고정 댓글에 입학처·최근 영상 링크를 달고, 같은 주제로 새 버전을 만들어 보세요.</p>')).join('') + '</div>' +
      '<p class="hm-note">오래돼도 조회가 계속 늘면 검색·추천으로 꾸준히 보이고 있을 가능성이 커요.</p>';
  }

  // 7) 수명 곡선 — 게시 후 1달·3달·6달에 현재 누적의 몇 %까지 왔나
  const LIFE_AGES = [[30, '1달'], [90, '3달'], [180, '6달']];
  const lifeGroup = it => it.c === '유튜브' ? (it.t === '1분 이하' ? '쇼츠' : '긴 영상') : typeShort(it.t) === '릴스' ? '릴스' : typeShort(it.t) || '기타';
  // 한 선은 같은 게시물 묶음으로(가장 긴 나이 6달×1.3이 지난 게시물만) — 나이마다 묶음이 다르면 누적 비율이 거꾸로 내려가 보임
  const LIFE_MAX = LIFE_AGES[LIFE_AGES.length - 1][0] * 1.3;
  function lifeCurve(chs) {
    const G = {}, META = {};
    D.items.filter(it => chs.includes(it.c) && it.t !== '스토리' && !it.ad).forEach(it => {
      const pts = [[0, 0]];
      it.h.forEach((x, i) => { if (x && x[0] != null) { const a = daysBetween(it.d, D.dates[i]); if (a >= 0) pts.push([a, x[0]]); } });
      if (pts.length < 3) return;
      const fin = pts[pts.length - 1];
      if (!(fin[1] > 0) || fin[0] < LIFE_MAX) return;
      const key = (chs.length > 1 ? chName(it.c) + ' ' : '') + lifeGroup(it);
      META[key] = { ch: it.c, g: lifeGroup(it) };
      // 세 시점 값이 모두 있는 게시물만(같은 묶음) — 시점마다 묶음이 다르면 선이 거꾸로 내려가 보임
      const vs = LIFE_AGES.map(([A]) => {
        const near = pts.some(p => p[0] > 0 && p[0] >= A * 0.5 && p[0] <= A * 1.6);
        if (!near) return null;
        let k = pts.findIndex(p => p[0] >= A); if (k < 1) return null;
        const [a0, v0] = pts[k - 1], [a1, v1] = pts[k];
        const v = a1 === a0 ? v1 : v0 + (v1 - v0) * (A - a0) / (a1 - a0);
        return Math.min(1, Math.max(0, v / fin[1]));
      });
      if (vs.some(v => v != null)) (G[key] = G[key] || []).push(vs);
    });
    // 한 선 = 같은 게시물 묶음: 그 형식에서 값이 4개 이상 모인 시점들을 고르고, 그 시점 값이 모두 있는 게시물만 씀(빠진 시점은 빈칸)
    return Object.entries(G).map(([k, rows]) => {
      const okA = LIFE_AGES.map((a, j) => rows.filter(v => v[j] != null).length >= 4);
      const co = rows.filter(v => okA.every((o, j) => !o || v[j] != null));
      return { k, ch: META[k].ch, g: META[k].g, med: okA.map((o, j) => o && co.length >= 4 ? median(co.map(v => v[j])) : null), n: okA.map(o => o ? co.length : 0) };
    }).filter(r => r.med.some(x => x != null));
  }

  // 매일 분석(2026-11-03 담당자 「추천하는대로 진행」, src/ana.js — 아침 9시 메일과 같은 규칙): 최근 7일 게시물 모양 판정 · 인스타 90일 유형별 남길 것 · 캡션 특징 · 주간 Claude 해석(D.note)
  function anaHtml() {
    let A; try { A = Ana.build(D, { days: 7 }); } catch (e) { return ''; }
    const K = A.kpi, G = A.g, cls = sh => /잘 퍼짐|공유형|저장형|고르게/.test(sh) ? 'up' : /약함|덜 퍼짐/.test(sh) ? 'down' : 'flat';
    window.__ana = A.yest.slice().reverse();
    // 2026-11-08 「1~5 다 교체」: 공유·캐러셀 저장(올린 지 14~104일인데 「최근 7일」 아래에 있었음)·공지 비율 칸은 바로 위 KPI 7개·피드 점검과 겹쳐 뺌. 아침 메일은 KPI 칸이 없어 그대로
    let h = secOpen('매일 분석', '최근 7일 게시물 · % = 평소 대비');
    h += '<p class="hm-note">인스타 릴스 최근 90일 ' + K.reels + '개 · 작년 같은 90일 ' + K.reelsLy + '개</p>';
    // 2026-11-07 「가독성」: 문장 3줄 → 윗줄 제목 + 판정, 아랫줄 채널·날짜, 지표 4칸(조회·공유·저장·좋아요 평소 대비). 메일은 x.line 문장 그대로, 문장은 마우스 올림에
    const anV = r => r == null ? '–' : r >= 10 ? Math.round(r) + '배' : vsP(r), anC = r => r == null ? 'mu' : r >= 1.15 ? 'up' : r < 0.85 ? 'down' : 'mu';
    const anCell = (lab, val, c) => '<span class="an-cell"><small>' + lab + '</small><b class="num ' + c + '">' + val + '</b></span>';
    // 2026-11-09 「조회수 속도에 대한 분석도」: 첫 3시간(없으면 기록된 가장 늦은 시간) 조회 같은 형식 평소 대비 칸 · 같은 형식 3위 안이면 아랫줄 오른쪽에 순위
    const anSp = x => x.age < 14 && x.sp ? x.sp.main : null;
    const anBody = x => x.shape === '이벤트' ? '<span class="an-cells one">' + anCell('댓글 ÷ 도달', A.pc2(x.cr), 'mu') + '</span>' : x.sr === undefined ? '<span class="an-one">' + esc(x.line) + '</span>' :
      '<span class="an-cells' + (anSp(x) ? ' five' : '') + '">' + (anSp(x) ? anCell('첫 ' + anSp(x).h + '시간', anSp(x).vr == null ? '기록 적음' : anV(anSp(x).vr), anSp(x).vr == null ? 'mu' : anC(anSp(x).vr)) : '') + anCell('조회', x.age >= 14 || x.vk !== '다 자란 평소' ? anV(x.vr) : '모으는 중', x.age >= 14 || x.vk !== '다 자란 평소' ? anC(x.vr) : 'mu') + anCell('공유', anV(x.sr), anC(x.sr)) + anCell('저장', anV(x.svr), anC(x.svr)) + anCell('좋아요', anV(x.lr), anC(x.lr)) + '</span>';
    const anRk = x => { const s = anSp(x); return s && s.vr != null && s.rank <= 3 && s.n >= 4 ? '첫 ' + s.h + '시간 ' + s.n + '개 중 ' + s.rank + '위' : ''; };
    const anaRow = (x, i) => hmRow({ tag: 'li', cls: 'hm-rk an-r', attr: 'data-ai="' + i + '" tabindex="0" role="button" aria-label="' + esc(x.title) + ' 상세 보기"', tip: x.line, t: esc(x.title), v: esc(x.shape), vc: cls(x.shape) === 'flat' ? 'mu' : cls(x.shape), c: x.c, m: md2(x.it.d) + ' · ' + esc(fmtType(x.t)), r: x.shape === '덜 퍼짐' ? '첫 장 점검' : anRk(x) || (x.age < 14 ? '아직 느는 중' : '') }).replace(/<\/span><\/li>$/, anBody(x) + '</span></li>');
    h += window.__ana.length ? '<div id="anaList"><ol class="hm-list">' + window.__ana.slice(0, 4).map(anaRow).join('') + '</ol>' + (window.__ana.length > 4 ? '<details class="fold"><summary>나머지 ' + (window.__ana.length - 4) + '개</summary><ol class="hm-list">' + window.__ana.slice(4).map((x, i) => anaRow(x, i + 4)).join('') + '</ol></details>' : '') + '</div>' : '<p class="note">최근 7일 올린 게시물이 없어요</p>';
    const N = D.note;
    h += N && N.title ? '<div class="an-n"><h3 class="sub">주간 해석 <small>Claude · ' + esc(N.at || '') + '</small></h3><b>' + esc(N.title) + '</b><ul>' + (N.points || []).slice(0, 6).map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' + (N.url ? '<a href="' + esc(N.url) + '" target="_blank" rel="noopener">전체 보고서 열기</a>' : '') + '</div>' : '<p class="note">주간 해석은 월요일 아침 Claude 보고가 끝나면 여기에 떠요</p>';
    const vdC = v => /늘리기/.test(v) ? 'up' : /줄이기|고치기/.test(v) ? 'down' : 'mu';
    const gr = g => hmRow({ t: esc(g.k), v: esc(g.vd === '표본 적음' ? '게시물 적음' : g.vd || ''), vc: vdC(g.vd || ''), m: g.n + '개', r: '공유 ' + A.pc2(g.s) + ' · 저장 ' + A.pc2(g.sv) });
    h += '<details class="fold"><summary>유형별 남길 것 · 캡션 특징</summary><h3 class="sub">유형별 <small>인스타 · 올린 지 14~104일</small></h3><div class="hm-list">' + gr({ k: '전체(이벤트 빼고)', n: G.all.n, s: G.all.s, sv: G.all.sv, vd: '' }) + G.ty.map(gr).join('') + '</div>' +
      '<h3 class="sub">캡션 특징 <small>공유 ÷ 도달</small></h3><div class="hm-list">' + G.feat.map(f => hmRow({ tip: f.why, t: esc(f.name) + ' 있음', v: A.pc2(f.yes.s), vc: f.yes.n < Ana.MIN_N ? 'mu' : f.yes.s > f.no.s ? 'up' : f.yes.s < f.no.s ? 'down' : 'mu', m: f.yes.n + '개' + (f.yes.n < Ana.MIN_N ? ' · 게시물 적음' : ''), r: '없음 ' + f.no.n + '개 ' + A.pc2(f.no.s) })).join('') + '</div>' +
      (G.ev.n ? '<p class="an-f">이벤트 댓글 ÷ 도달: ' + G.ev.last.map(x => md2(x.d) + ' ' + A.pc2(x.c)).join(' → ') + '</p>' : '') + '</details>';
    return h + secClose;
  }
  // 공동작업 성과(2026-11-07 「공동작업이 성과에 어떤 영향을」 → 「지켜보자」): 공식 계정·hong이 함께한 게시물 vs 같은 계정 단독, 최근 1년·올린 지 14일 지남
  const CO_M = [['v', '조회'], ['r', '도달'], ['sh', '공유율'], ['sv', '저장률']], COS = { m: 'v', L: [] };
  const coHas = (it, u) => String(it.co || '').split(', ').includes(u);
  const coVal = (it, m) => m === 'v' ? val(it, 0) : m === 'r' ? (it.r || null) : it.r >= 300 ? val(it, m === 'sh' ? 3 : 4) / it.r : null;
  function coData(ch) {
    const isCo = it => coHas(it, ch === 'hong._.video' ? 'jjuniv' : 'hong._.video'), cut = addDays(D.updated, -365), ripe = addDays(D.updated, -AGE_MIN);
    const all = D.items.filter(it => it.c === ch && it.t !== '스토리' && !it.ad && !it.hid && !it.x && (ch === 'hong._.video' || it.t === '릴스') && val(it, 0) > 0);
    const old = all.filter(it => it.d <= ripe), solo = old.filter(it => !it.co), A = old.filter(it => it.d >= cut && isCo(it)), B = solo.filter(it => it.d >= cut);
    // 조회는 시기가 달라서 앞뒤 90일 단독 게시물과 견준 배수의 중간값
    const rel = median(A.map(it => { const p = solo.filter(x => Math.abs(daysBetween(x.d, it.d)) <= 90).map(x => val(x, 0)); return p.length >= MIN_N ? val(it, 0) / median(p) : null; }).filter(v => v != null));
    return { ch, A, B, rel, young: all.filter(it => it.d > ripe && isCo(it)) };
  }
  function coInner(chs) {
    const m = COS.m, Dt = ['hong._.video', '인스타그램'].filter(c => chs.includes(c)).map(coData), F = m === 'v' || m === 'r' ? fmtK : pctA;
    COS.L = Dt.reduce((a, x) => a.concat(x.A, x.young), []).sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0));
    const cards = Dt.map(x => { const med = X => median(X.map(it => coVal(it, m)).filter(v => v != null)), a = med(x.A), b = med(x.B), mx = Math.max(a || 0, b || 0) || 1, few = x.A.length < MIN_N, r = m === 'v' ? x.rel : a != null && b ? a / b : null;
      const row = (lab, n, v, col) => '<div class="ins-r co-r"><span class="ins-n"><b>' + lab + '</b> <small class="num">' + n + '개</small></span><span class="bc-t"><i style="width:' + (v == null ? 0 : Math.max(2, v / mx * 100)).toFixed(1) + '%;background:' + col + '"></i></span><b class="num ins-v">' + (v == null ? '–' : F(v)) + '</b></div>';
      return '<div class="bc-b ins-c"><div class="co-h">' + badge(x.ch, 1) + '<span>' + (x.ch === 'hong._.video' ? '홍비디오가 올림' : '공식 계정이 올림') + '</span>' + (few ? '<b class="mu">게시물 적음</b>' : r == null ? '' : '<b class="num ' + (r >= 1.15 ? 'up' : r <= 0.85 ? 'down' : 'mu') + '">단독의 ' + r.toFixed(1) + '배</b>') + '</div>' +
        row('공동작업', x.A.length, a, chColor(x.ch)) + row('단독', x.B.length, b, css('--muted')) + (x.young.length ? '<div class="wk-f">조회 모으는 중 ' + x.young.length + '개는 비교에서 뺐어요</div>' : '') + '</div>'; }).join('');
    return '<div class="seg" id="coBy" role="group" aria-label="볼 지표">' + CO_M.map(x => '<button type="button" data-m="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>').join('') + '</div><div class="hm-rx hm-stack co-st">' + cards + '</div>' +
      '<p class="note">조회의 배수는 앞뒤 90일 단독 게시물과 견준 값 · 잘 될 만한 영상을 골랐을 수 있고 조회는 두 계정 합산이라 공동작업만의 효과로 단정하지 않아요</p>' +
      (COS.L.length ? '<details class="fold"><summary>공동작업 게시물 ' + COS.L.length + '개</summary><ol class="rank" id="coList">' + rankRows(COS.L) + '</ol></details>' : '');
  }
  function coHtml(chs) { return chs.includes('hong._.video') || chs.includes('인스타그램') ? secOpen('공동작업 성과', '공식 계정과 hong이 함께한 게시물 · 최근 1년') + '<div id="coBox">' + coInner(chs) + '</div>' + secClose : ''; }
  function wireCo(chs) { const box = $('coBox'); if (!box) return; box.querySelectorAll('#coBy button').forEach(b => b.addEventListener('click', () => { COS.m = b.dataset.m; box.innerHTML = coInner(chs); wireCo(chs); })); if ($('coList')) wireRank($('coList'), COS.L); }
  // 릴스·쇼츠 짝 비교(2026-11-07 「응 넘겨」): 스냅샷 시트 「릴스·쇼츠 짝」 탭에 고정한 짝을 part=pair로 받음. 「더 보기」를 열 때 받음
  // 비교에서 뺌: 광고, 2025-04-01 이전(조회 집계 기준 변경), 올린 지 14일 안 됨, 비공개·일부 공개로 목록에 없는 게시물
  const PR_FROM = '2025-04-01', PR_M = [['v', '조회'], ['sh', '공유 ÷ 조회'], ['w', '평균 시청']], PRS = { m: 'v', P: null, L: [], Dv: [] };
  const prIg = u => (String(u || '').match(/\/(?:p|reel|reels|tv)\/([^/?#]+)/) || [])[1] || '';
  function prData(P) {
    const by = {}; D.items.forEach(it => { const k = it.c === '인스타그램' ? prIg(it.u) : it.c === '유튜브' ? ytId(it.u) : ''; if (k) by[k] = it; });
    const ripe = addDays(D.updated, -AGE_MIN), A = [], young = []; let out = 0;
    P.rows.forEach(r => {
      const a = by[prIg(r[0])], b = by[ytId(r[1])];
      if (!a || !b || a.ad || b.ad || a.hid || b.hid || a.d < PR_FROM || b.d < PR_FROM) { out++; return; }
      const va = val(a, 0), vb = val(b, 0), vd = P.vid[ytId(b.u)] || [];
      const p = { a, b, auto: r[2], va, vb, x: va && vb ? va / vb : null, sa: va ? (val(a, 3) || 0) / va : null, sb: vb ? (val(b, 3) || 0) / vb : null, wa: P.reel[prIg(a.u)], wb: vb && vd[4] != null ? vd[4] * 60 / vb : null, sub: vd[0], ra: ratio(a), rb: ratio(b) };
      (a.d > ripe || b.d > ripe ? young : A).push(p);
    });
    return { A, young, out };
  }
  // 두 채널이 다르게 움직임: 평소 대비로 한쪽은 잘 되고(1.3배 이상) 다른 쪽은 낮음(0.85배 미만)
  const prDiff = p => p.ra == null || p.rb == null ? null : p.ra >= 1.3 && p.rb < 0.85 ? '릴스만 잘 됨' : p.rb >= 1.3 && p.ra < 0.85 ? '쇼츠만 잘 됨' : null;
  const prGap = p => Math.max(p.ra / Math.max(p.rb, 0.01), p.rb / Math.max(p.ra, 0.01));
  function prInner(P) {
    const { A, young, out } = prData(P), m = PRS.m, med = k => medOf(A.map(p => p[k]));
    if (!A.length) return '<p class="note">비교할 짝이 아직 없어요</p>';
    const F = m === 'v' ? fmtK : m === 'sh' ? pctA : v => v == null ? '–' : v.toFixed(1) + '초';
    const a = med(m === 'v' ? 'va' : m === 'sh' ? 'sa' : 'wa'), b = med(m === 'v' ? 'vb' : m === 'sh' ? 'sb' : 'wb'), mx = Math.max(a || 0, b || 0) || 1;
    const r = m === 'v' ? med('x') : a != null && b ? a / b : null;
    const jd = r == null ? '' : r >= 1.15 ? '<b class="num up">릴스가 ' + r.toFixed(1) + '배</b>' : r <= 0.85 ? '<b class="num up">쇼츠가 ' + (1 / r).toFixed(1) + '배</b>' : '<b class="mu">비슷해요</b>';
    const row = (lab, v, col) => '<div class="ins-r co-r"><span class="ins-n"><b>' + lab + '</b></span><span class="bc-t"><i style="width:' + (v == null ? 0 : Math.max(2, v / mx * 100)).toFixed(1) + '%;background:' + col + '"></i></span><b class="num ins-v">' + (v == null ? '–' : F(v)) + '</b></div>';
    const rest = [young.length ? '조회 모으는 중 ' + young.length + '쌍' : '', out ? '광고·비공개·집계 기준 변경 전 ' + out + '쌍' : ''].filter(Boolean).join(' · ');
    let h = '<div class="seg" id="prBy" role="group" aria-label="볼 지표">' + PR_M.map(x => '<button type="button" data-m="' + x[0] + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' +
      '<div class="hm-rx hm-stack co-st"><div class="bc-b ins-c"><div class="co-h"><span>' + A.length + '쌍 중간값</span>' + jd + '</div>' + row('릴스', a, chColor('인스타그램')) + row('쇼츠', b, chColor('유튜브')) + (rest ? '<div class="wk-f">비교에서 뺌: ' + rest + '</div>' : '') + '</div></div><p class="note">계정 크기와 조회 기준이 달라 플랫폼 효과로 단정하지 않아요 · 배수는 짝마다 잰 릴스 ÷ 쇼츠의 중간값</p>';
    // 쇼츠 유입 경로: 짝이 있는 쇼츠의 경로별 조회 합계
    const tot = {}; A.forEach(p => (P.src[ytId(p.b.u)] || []).forEach(s => { tot[s[0]] = (tot[s[0]] || 0) + s[1]; }));
    const sum = Object.values(tot).reduce((x, y) => x + y, 0), sr = Object.keys(tot).map(k => [P.srcN[k], tot[k]]).sort((x, y) => y[1] - x[1]);
    if (sum) { const top = sr.slice(0, 4), etc = sr.slice(4).reduce((x, y) => x + y[1], 0); if (etc) top.push(['그 밖', etc]); h += '<h3 class="sub">쇼츠는 어디서 왔나 <small>경로별 조회 합계</small></h3>' + pbars(top.map(x => [x[0], 0, x[1] / sum, '조회 ' + fmtK(x[1])])); }
    // 쇼츠 구독: 값이 쇼츠에만 있어 릴스와 견주지 않음
    const SB = A.filter(p => p.sub != null);
    if (SB.length) { const n = SB.reduce((x, p) => x + p.sub, 0), v = SB.reduce((x, p) => x + (p.vb || 0), 0); h += '<h3 class="sub">쇼츠로 늘어난 구독</h3><div class="hm-list">' + hmRow({ t: SB.length + '편 합계', v: fmt(n) + '명', vc: 'mu', m: '구독 0명 ' + SB.filter(p => !p.sub).length + '편', r: v ? '조회 1만당 ' + (n / v * 1e4).toFixed(1) + '명' : '' }) + '</div><p class="note">수가 적어 전환을 판단하기엔 일러요 · 릴스는 팔로우 값이 없어 견주지 못해요</p>'; }
    // 다르게 움직인 게시물
    PRS.Dv = A.filter(prDiff).sort((x, y) => prGap(y) - prGap(x));
    const drow = (p, i) => hmRow({ tag: 'li', cls: 'hm-rk', attr: 'tabindex="0" data-i="' + i + '"', thumb: ovImg(p.a, 'hm-th ov-th'), t: esc(title(p.a.n)), v: prDiff(p), vc: 'up', m: '릴스 ' + vsP(p.ra) + ' · 쇼츠 ' + vsP(p.rb), r: md2(p.a.d) });
    h += '<h3 class="sub">두 채널이 다르게 움직인 게시물 <small>조회 평소 대비</small></h3>' + (PRS.Dv.length ? '<ol class="hm-list" id="prDiffL">' + PRS.Dv.map(drow).join('') + '</ol>' : '<p class="note">한쪽만 잘 된 게시물이 없어요</p>');
    // 짝 전체: 조회 배수 큰 순, 모으는 중은 맨 아래
    const LS = A.slice().sort((x, y) => (y.x || 0) - (x.x || 0)).concat(young); PRS.L = LS;
    const lrow = (p, i) => hmRow({ tag: 'li', cls: 'hm-rk', attr: 'tabindex="0" data-i="' + i + '"', thumb: ovImg(p.a, 'hm-th ov-th'), t: esc(title(p.a.n)), v: A.includes(p) && p.x != null ? p.x.toFixed(1) + '배' : '모으는 중', vc: 'mu', m: '릴스 ' + fmtK(p.va) + ' · 쇼츠 ' + fmtK(p.vb), r: p.auto === '자동' ? '자동으로 묶음' : '' });
    h += '<details class="fold"><summary>짝 ' + LS.length + '쌍 전체</summary><ol class="hm-list" id="prAll">' + LS.map(lrow).join('') + '</ol><p class="note">잘못 묶였으면 스냅샷 시트 「릴스·쇼츠 짝」 탭에서 고쳐요 · 영상 파일로 대조한 짝은 아니에요</p></details>';
    return h;
  }
  function prHtml(chs) { return chs.includes('인스타그램') || chs.includes('유튜브') ? secOpen('릴스·쇼츠 짝 비교', '같은 콘텐츠 비교') + '<div id="prBox"><p class="note">불러오는 중이에요</p></div>' + secClose : ''; }
  function prWire(box) {
    box.querySelectorAll('#prBy button').forEach(b => b.addEventListener('click', () => { PRS.m = b.dataset.m; box.innerHTML = prInner(PRS.P); prWire(box); }));
    if ($('prDiffL')) wireRank($('prDiffL'), PRS.Dv.map(p => p.a));
    if ($('prAll')) wireRank($('prAll'), PRS.L.map(p => p.a));
  }
  function wirePr() {
    if (!$('prBox')) return;
    const go = () => loadPart('pair').then(P => { const b = $('prBox'); if (!b) return; PRS.P = P; if (!P || !P.rows) { b.innerHTML = '<p class="note">짝 자료를 받지 못했어요</p>'; return; } b.innerHTML = prInner(P); prWire(b); });
    const sm = $('stratMore');
    if (sm && !sm.open) { const t = () => { if (sm.open) { sm.removeEventListener('toggle', t); go(); } }; sm.addEventListener('toggle', t); } else go();
  }
  // 영상 길이와 평균 시청(2026-11-11 담당자 「영상 분량과 평균 시청 시간의 상관 관계」 → 「전략 부분에 넣어」): 길이 구간별 평균 시청 중간값 + 길이 2배일 때 평균 시청 배수(로그 기울기)
  // 인스타·hong = 길이 it.rl(「릴스 길이」 탭) → 없으면 「호남권 릴스」, 평균 시청 = part=ig post[4](다시 본 시간 포함). 유튜브 = it.l · it.a, 쇼츠는 2025-03-31 이후, 롱폼은 최근 2년
  // 광고·비공개·올린 지 14일 안 된 게시물은 뺌. 상관이지 원인이 아님(콘텐츠 종류가 길이와 함께 움직임)
  const LW_G = [['ig', '인스타 릴스', '인스타그램', [[0, 15, '~15초'], [15, 30, '15~30초'], [30, 60, '30~60초'], [60, 1e9, '60초~']]],
    ['hong', 'hong', 'hong._.video', [[0, 15, '~15초'], [15, 30, '15~30초'], [30, 60, '30~60초'], [60, 1e9, '60초~']]],
    ['sh', '쇼츠', '유튜브', [[0, 20, '~20초'], [20, 30, '20~30초'], [30, 45, '30~45초'], [45, 61, '45~60초']]],
    ['lg', '롱폼', '유튜브', [[61, 180, '1~3분'], [180, 300, '3~5분'], [300, 600, '5~10분'], [600, 1200, '10~20분'], [1200, 1e9, '20분~']]]];
  const LWS = { g: null, IG: null, HR: null };
  function lwRows(g) {
    const ripe = addDays(D.updated, -AGE_MIN), ok = it => !it.ad && !it.hid && it.d <= ripe;
    if (g === 'sh' || g === 'lg') return D.items.filter(it => it.c === '유튜브' && ok(it) && it.a > 0 && it.l > 0 && (g === 'sh' ? it.l <= 60 && it.d >= '2025-03-31' : it.l > 60 && it.d >= addDays(D.updated, -730))).map(it => [it.l, it.a]);
    const ch = g === 'ig' ? '인스타그램' : 'hong._.video', post = LWS.IG && LWS.IG.post || {}, hr = {};
    ((LWS.HR && LWS.HR.v) || []).forEach(r => { if (+r[6] > 0) hr[r[0]] = +r[6]; });
    return D.items.filter(it => it.c === ch && ok(it) && it.u).map(it => { const q = post[igKey(it.u)], l = it.rl || hr[igCode(it.u)]; return q && q[4] > 0 && l > 0 ? [l, q[4]] : null; }).filter(Boolean);
  }
  const lwSec = s => s >= 60 ? Math.floor(s / 60) + '분 ' + Math.round(s % 60) + '초' : (s < 10 ? s.toFixed(1) : Math.round(s)) + '초';
  function lwInner(chs) {
    const G = LW_G.filter(x => chs.includes(x[2]));
    if (!G.find(x => x[0] === LWS.g)) LWS.g = G[0][0];
    const g = G.find(x => x[0] === LWS.g), R = lwRows(g[0]);
    let h = '<div class="seg" id="lwBy" role="group" aria-label="볼 영상">' + G.map(x => '<button type="button" data-g="' + x[0] + '" aria-pressed="' + (x[0] === g[0]) + '">' + x[1] + '</button>').join('') + '</div>';
    if (R.length < MIN_N) return h + '<p class="note">' + (g[2] === '유튜브' ? '' : '길이를 읽은 릴스가 ') + '아직 ' + R.length + '개라 비교하지 않아요' + (g[2] === '유튜브' ? '' : ' · 1시간마다 길이를 채워요') + '</p>';
    // 길이 2배일 때 평균 시청 배수 = 2^(log 길이에 대한 log 평균 시청 기울기)
    const x = R.map(r => Math.log(r[0])), y = R.map(r => Math.log(r[1])), mx = x.reduce((a, b) => a + b) / x.length, my = y.reduce((a, b) => a + b) / y.length;
    let sxy = 0, sxx = 0; x.forEach((v, i) => { sxy += (v - mx) * (y[i] - my); sxx += (v - mx) ** 2; });
    const k = sxx ? Math.pow(2, sxy / sxx) : null;
    const B = g[3].map(b => { const s = R.filter(r => r[0] >= b[0] && r[0] < b[1]); return { lab: b[2], n: s.length, w: median(s.map(r => r[1])), p: median(s.map(r => r[1] / r[0])) }; }).filter(b => b.n);
    const top = Math.max(...B.map(b => b.w || 0)) || 1;
    h += '<div class="hm-rx hm-stack co-st"><div class="bc-b ins-c"><div class="co-h"><span>' + R.length + '개 · 길이 2배면 평균 시청</span><b class="num mu">' + (k == null ? '–' : k.toFixed(1) + '배') + '</b></div>' +
      B.map(b => '<div class="ins-r co-r" title="' + esc(b.lab + ' · ' + b.n + '개 · 끝까지 본 비율 중간값 ' + pct0(b.p)) + '"><span class="ins-n"><b>' + b.lab + '</b> <small class="num">' + b.n + '개</small></span><span class="bc-t"><i style="width:' + Math.max(2, b.w / top * 100).toFixed(1) + '%;background:' + chColor(g[2]) + '"></i></span><b class="num ins-v' + (b.n < MIN_N ? ' mu' : '') + '">' + lwSec(b.w) + '</b></div>').join('') +
      '<div class="wk-f">끝까지 본 비율 ' + B.map(b => b.lab + ' ' + pct0(b.p)).join(' · ') + '</div></div></div>' +
      '<p class="note">막대 = 길이 구간별 평균 시청 중간값 · 2배보다 작으면 길어진 만큼은 안 봐요 · ' + (g[2] === '유튜브' ? '' : '평균 시청에 다시 본 시간이 들어가 짧은 릴스는 비율이 높게 나와요 · ') + '콘텐츠 종류가 길이와 함께 달라 원인으로 단정하지 않아요 · ' + MIN_N + '개 미만 구간은 회색</p>';
    return h;
  }
  function lwHtml(chs) { return LW_G.some(x => chs.includes(x[2])) ? secOpen('영상 길이와 평균 시청', '길이 구간별 비교') + '<div id="lwBox"><p class="note">불러오는 중이에요</p></div>' + secClose : ''; }
  function wireLw(chs) {
    if (!$('lwBox')) return;
    const paint = () => { const b = $('lwBox'); if (!b) return; b.innerHTML = lwInner(chs); b.querySelectorAll('#lwBy button').forEach(x => x.addEventListener('click', () => { LWS.g = x.dataset.g; paint(); })); };
    const go = () => Promise.all([chs.some(c => c !== '유튜브') ? loadPart('ig') : null, chs.includes('인스타그램') ? loadPart('hreel') : null]).then(([I, H]) => { LWS.IG = I; LWS.HR = H; paint(); });
    const sm = $('stratMore');
    if (sm && !sm.open) { const t = () => { if (sm.open) { sm.removeEventListener('toggle', t); go(); } }; sm.addEventListener('toggle', t); } else go();
  }
  // 클로드 작업 성과(2026-11-07 「나중에 비율이나 분석 데이터로」): 기록이 시작된 날부터, 채널마다 비율과 평소 대비(같은 채널·같은 형식 기준이라 형식 차이는 빠짐). 14일 지난 게시물만 비교
  const AIS = { L: [] };
  function aiHtml(chs) {
    const A = D.items.filter(it => it.ai && chs.includes(it.c) && it.t !== '스토리'); if (!A.length) return '';
    const from = A.map(it => it.d).sort()[0], ripe = addDays(D.updated, -AGE_MIN); AIS.L = A.slice().sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0));
    const cards = chs.filter(c => OWN.includes(c) && A.some(it => it.c === c)).map(c => {
      const all = D.items.filter(it => it.c === c && it.t !== '스토리' && !it.ad && !it.hid && it.d >= from), ai = all.filter(it => it.ai), R = all.filter(it => it.d <= ripe && ratio(it) != null), from0 = addDays(from, -90), O = D.items.filter(it => it.c === c && it.t !== '스토리' && !it.ad && !it.hid && !it.ai && it.d >= from0 && it.d <= ripe && ratio(it) != null);
      const grp = [['클로드 제작', R.filter(it => it.ai === '제작'), chColor(c)], ['클로드 커버', R.filter(it => it.ai === '커버'), chColor(c) + '99'], ['그 밖', O, css('--muted')]].filter(x => x[1].length).map(x => x.concat(median(x[1].map(ratio))));
      const mx = Math.max(1, ...grp.map(x => x[3])), young = ai.filter(it => it.d > ripe).length, amb = ai.filter(it => it.p === '홍보대사').length;
      return '<div class="bc-b ins-c"><div class="co-h">' + badge(c, 1) + '<span>' + all.length + '개 중 ' + ai.length + '개</span><b class="num mu">' + pct0(all.length ? ai.length / all.length : null) + '</b></div>' +
        grp.map(x => '<div class="ins-r co-r"><span class="ins-n"><b>' + x[0] + '</b> <small class="num">' + x[1].length + '개</small></span><span class="bc-t"><i style="width:' + Math.max(2, x[3] / mx * 100).toFixed(1) + '%;background:' + x[2] + '"></i></span><b class="num ins-v' + (x[1].length < MIN_N ? ' mu' : '') + '">' + vsP(x[3]) + '</b></div>').join('') +
        '<div class="wk-f">' + [amb ? '제작 주체가 홍보대사인 게시물 ' + amb + '개' : '', young ? '조회 모으는 중 ' + young + '개는 비교에서 뺐어요' : '', grp.some(x => x[1].length < MIN_N) ? MIN_N + '개 미만은 참고용이에요' : ''].filter(Boolean).join(' · ') + '</div></div>';
    }).join('');
    return secOpen('클로드 작업', md2(from) + '부터 · 조회 평소 대비', '') + '<div class="hm-rx hm-stack co-st">' + cards + '</div><p class="note">같은 채널·같은 형식의 평소와 견준 값이에요. 그 밖은 기록 시작 전 3달을 포함해요. 소재와 시기가 달라 클로드 작업의 효과로 단정할 수는 없어요</p>' +
      '<details class="fold"><summary>클로드 작업 게시물 ' + A.length + '개</summary><ol class="rank" id="aiList">' + rankRows(AIS.L) + '</ol></details>' + secClose;
  }
  function viewStrategy() {
    const chs = viewChannels(), ch = chs.length === 1 ? chs[0] : null, L = pool({ channels: chs });
    const types = Object.entries(L.reduce((o, it) => { o[it.t] = (o[it.t] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const order = ['릴스', '캐러셀', '이미지', '1분 이하', '1~3분', '3~10분', '10분 초과', '릴스/영상'];
    types.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const MXB = S.mxBy === 'p' ? 'p' : 'g'; // 개편 1단계: 형식 × 분류 / 형식 × 제작
    const cats = groupBy(L, MXB).filter(r => r.k !== '주제 없음').sort((a, b) => b.n - a.n);
    const hb = hitRate(L);
    // 히트율이 없으면(올린 지 얼마 안 돼 판정 전인 게시물만) 「–」 대신 「모이는 중」
    const hrTxt = hr => hr == null ? '<b class="mu">모이는 중</b>' : '<b>' + pct0(hr) + '</b>';
    const cell = arr => {
      if (!arr.length) return { cls: 'none', html: '·' };
      const hr = hitRate(arr);
      if (arr.length < MIN_N) return { cls: 'few', html: hrTxt(hr) + '<small>' + arr.length + '개</small>' };
      const a = Math.min(1, (hr || 0) / 0.6);
      // 글자 대비 4.5:1(2026-10-24 점검 5번): 옅은~중간 칸(진하기 0.08~0.8)은 본문색, 맨 위 단계(히트율 60% 이상)만 진한 남색 + 흰 글자
      const al = a >= 1 ? 1 : 0.08 + a * 0.72, rgb = a >= 1 ? [0, 84, 148] : [0, 120, 173];
      const bg = 'rgba(' + rgb.join(',') + ',' + al.toFixed(2) + ')';
      return { cls: '', style: 'background:' + bg + ';color:' + inkOn(rgb, al), html: hrTxt(hr) + '<small>' + arr.length + '개</small>' };
    };
    // 형식이 하나뿐이면(hong) 「전체」 열은 첫 열과 같은 값이라 생략
    const one = types.length === 1;
    let mx = '<div class="tw"><table class="mx"><thead><tr><th class="r">' + (MXB === 'p' ? '제작' : '분류') + '</th>' + types.map(t => '<th>' + esc(fmtType(t)) + '</th>').join('') + (one ? '' : '<th>전체</th>') + '</tr></thead><tbody>';
    // 게시물이 적은 분류(5개 미만)는 접어 두고 버튼으로 펼침(빈 줄이 길게 이어지지 않게)
    const many = cats.filter(r => r.n >= MIN_N), few = cats.filter(r => r.n < MIN_N);
    const mxRow = r => {
      mx += '<tr><th class="r">' + esc(r.k) + '</th>' + types.map(t => { const arr = r.arr.filter(it => it.t === t); const c = cell(arr); const key = r.k + '|' + t; return '<td class="' + c.cls + (S.mx === key ? ' sel' : '') + '" data-k="' + esc(key) + '" style="' + (c.style || '') + '">' + c.html + '</td>'; }).join('') +
        (one ? '' : '<td class="tot">' + hrTxt(r.hit) + '<small>' + r.n + '개</small></td>') + '</tr>';
    };
    (many.length ? many : cats).forEach(mxRow);
    if (many.length && few.length) { mx += '</tbody><tbody id="mxFew"' + (S.mxFew ? '' : ' hidden') + '>'; few.forEach(mxRow); mx += '</tbody><tbody>'; }
    mx += '<tr><th class="r">전체</th>' + types.map(t => { const arr = L.filter(it => it.t === t); return '<td class="tot">' + hrTxt(hitRate(arr)) + '<small>' + arr.length + '개</small></td>'; }).join('') + (one ? '' : '<td class="tot">' + hrTxt(hb) + '<small>' + L.length + '개</small></td>') + '</tr></tbody></table></div>' +
      (many.length && few.length ? '<button type="button" class="more" id="mxFewBtn" aria-expanded="' + !!S.mxFew + '">' + (S.mxFew ? '게시물 ' + MIN_N + '개 미만 분류 접기' : '게시물 ' + MIN_N + '개 미만 분류 ' + few.length + '개 더 보기 ›') + '</button>' : '') +
      '<div class="mxleg"><span><i style="background:rgba(0,120,173,.9)"></i>히트율 높음</span><span><i style="background:rgba(0,120,173,.15)"></i>낮음</span><span><i style="background:var(--tile)"></i>' + MIN_N + '개 미만 · 참고용</span><span>칸을 누르면 해당 콘텐츠가 아래에 나와요</span></div>';
    let sel = '';
    if (S.mx) {
      const [g, t] = S.mx.split('|');
      const arr = L.filter(it => it[MXB] === g && it.t === t).sort((a, b) => (ratio(b) || 0) - (ratio(a) || 0));
      sel = '<div style="margin-top:16px"><h3 class="sub">' + esc(g) + ' × ' + esc(fmtType(t)) + ' — ' + arr.length + '개</h3><ol class="rank" id="mxList">' + rankRows(arr.slice(0, 20)) + '</ol></div>';
    }
    const own = ownIn(chs).length > 0;
    const RX = own ? prescribe(ownIn(chs)) : null, PLAN = own ? nextPlan(chs) : null;
    // 접는 칸(2026-10-27 「너가 판단해서 접어」): 위에는 이번 주·이번 달 결정에 바로 쓰는 것(KPI·목표·처방·편성 제안·무엇을 만들면), 나머지 분석은 「더 보기」
    let top = '', fold = '';
    const FN = [];
    if (own) {
      // 빈 설정 안내는 종 알림으로 옮기고 화면에는 한 줄만(원칙 9)
      top += kpi7Html(chs);
      top += anaHtml();
      // 「보관한 게시물」 칸은 2026-11-08 뺌(담당자 「전략에서 보관 처리를 보여줄 필요 없어」 → 홈 전체 탭 「보관할 콘텐츠」에 지금 후보만)
      top += secOpen('이번 주 처방', (ch ? '' : esc(scopeLabel()) + ' · ') + '잘 되는데 최근 2달 덜 올린 것 · 많이 올렸는데 약한 것') + rxHtml(RX) + secClose;
      { const co = coHtml(chs), pr = prHtml(chs), lw = lwHtml(chs), ai = aiHtml(chs); if (co) FN.push('공동작업'); if (pr) FN.push('릴스·쇼츠 짝'); if (lw) FN.push('영상 길이'); if (ai) FN.push('클로드 작업'); fold += co + pr + lw + ai; }
      fold += secOpen('시도한 전략 채점', '「전략 기록」 탭에 적은 시도가 평소보다 잘 됐는지 채점해요') + stratHtml() + secClose; FN.push('전략 채점');
      FN.push('잘 되는 조건'); fold += secOpen('잘 되는 조건', '해당 게시물과 나머지가 25% 넘게 차이 나는 조건만 골랐어요') + rulesHtml(chs) + secClose;
      top += secOpen((+monthStart(D.updated, 1).slice(5, 7)) + '월 편성 제안', '최근 6달 올린 양에서 잘 되는 형식은 늘리고 약한 건 줄였어요 · 작년 같은 달 인기 주제도 함께') + planHtml(PLAN) + secClose;
    }
    let html = top + secOpen('무엇을 만들면 잘 되나', (ch ? '' : esc(scopeLabel()) + ' · ') + periodPhrase() + ' 게시물 · 칸의 숫자 = 히트율(조회가 평소의 1.5배 이상인 비율) · 진할수록 잘 돼요', '<div class="seg" id="mxBy" aria-label="행 기준">' + [['g', '형식 × 분류'], ['p', '형식 × 제작']].map(o => '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (MXB === o[0]) + '">' + o[1] + '</button>').join('') + '</div>') + mx + sel + secClose;

    // 반응의 종류
    if (ch && OWN.includes(ch) || S.ch === '전체') FN.push('콘텐츠 역할');
    if (ch && OWN.includes(ch)) fold += secOpen('콘텐츠 역할 — 반응의 종류', reactNote(ch)) + reactTable(ch, cats) + secClose;
    else if (S.ch === '전체') fold += secOpen('콘텐츠 역할 — 반응의 종류', '채널을 고르면 분류별 반응을 볼 수 있어요') + '<div class="chips go-ch">' + [['인스타그램', '저장 · 공유 · 댓글'], ['유튜브', '끝까지 본 비율'], ['hong._.video', '좋아요 · 댓글']].map(c => '<button class="chip" type="button" data-goch="' + c[0] + '">' + badge(c[0]) + '<small>' + c[1] + '</small></button>').join('') + '</div>' + secClose;

    // 저장·공유(타 대학은 좋아요)가 많은 형식·분류
    const RXS = rxSec(chs, L);
    if (RXS) { fold += RXS.html; FN.push('저장·공유 많은'); }

    // 분류별 + 요일별
    FN.push('분류별·요일별'); fold += secOpen('분류별 · 요일별 성과', '조회 평소 대비 중간값 · 세로선(평소)보다 길면 평소보다 잘 됨') +
      '<div class="two"><div><h3>분류별</h3><div class="bars" id="byCat"></div></div><div><h3>게시 요일별</h3><div class="chart" id="wdBox"><canvas id="wdChart"></canvas></div><p class="note" id="wdNote"></p></div></div>' + secClose;

    // 수명
    if (own) {
      FN.push('오래돼도 크는 콘텐츠', '콘텐츠 수명');
      fold += secOpen('오래돼도 계속 크는 콘텐츠', '올린 지 1년 넘었는데 최근 기록 사이 조회가 늘어난 게시물') + longtailHtml(chs) + secClose;
      fold += secOpen('콘텐츠 수명 — 조회가 언제까지 붙나', '올린 지 1·3·6달째 지금 조회의 몇 %가 쌓였는지 · 중간값 · 낮을수록 오래 커요') + '<div class="chart tall"><canvas id="lifeChart2"></canvas></div><p class="note" id="lifeNote2"></p>' + secClose;
    }
    let so = false; try { so = localStorage.getItem('sb-strat-more') === '1'; } catch (e) {}
    html += '<details class="home-more"' + (so ? ' open' : '') + ' id="stratMore"><summary><span>' + esc(FN.join(' · ')) + '</span><b>더 보기</b></summary>' + fold + '</details>';
    $('view').innerHTML = html.replace(/^<div class="gap"><\/div>/, '');
    const smo = $('stratMore'); if (smo) smo.addEventListener('toggle', () => { try { localStorage.setItem('sb-strat-more', smo.open ? '1' : '0'); } catch (e) {} if (smo.open) Object.keys(charts).forEach(k => { try { charts[k].resize(); } catch (e) {} }); });
    $('view').querySelectorAll('[data-goch]').forEach(b => b.addEventListener('click', () => { S.ch = b.dataset.goch; render(); window.scrollTo({ top: 0 }); }));
    document.querySelectorAll('[data-k7]').forEach(b => { const go = () => openKpi(b.dataset.k7, chs); b.addEventListener('click', go); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
    if ($('mxBy')) $('mxBy').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.mxBy = b.dataset.v; S.mx = null; viewStrategy(); }));
    if ($('mxFewBtn')) $('mxFewBtn').addEventListener('click', e => { S.mxFew = !S.mxFew; $('mxFew').hidden = !S.mxFew; e.currentTarget.setAttribute('aria-expanded', S.mxFew); e.currentTarget.textContent = S.mxFew ? '게시물 ' + MIN_N + '개 미만 분류 접기' : '게시물 ' + MIN_N + '개 미만 분류 ' + $('mxFew').rows.length + '개 더 보기 ›'; });
    $('view').querySelectorAll('.mx td[data-k]').forEach(td => { if (td.classList.contains('none')) return; td.addEventListener('click', () => { S.mx = S.mx === td.dataset.k ? null : td.dataset.k; viewStrategy(); if (S.mx) setTimeout(() => { const el = $('mxList'); if (el) el.scrollIntoView({ behavior: SM(), block: 'nearest' }); }, 30); }); });
    wireCo(chs);
    wirePr();
    wireLw(chs);
    if ($('aiList')) wireRank($('aiList'), AIS.L);
    document.querySelectorAll('#anaList [data-ai]').forEach(li => { const go = () => { const x = (window.__ana || [])[+li.dataset.ai]; if (x) openDetail(x.it); }; li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
    if (S.mx) { const [g, t] = S.mx.split('|'); wireRank($('mxList'), L.filter(it => it[MXB] === g && it.t === t).sort((a, b) => (ratio(b) || 0) - (ratio(a) || 0)).slice(0, 20)); }
    bars('byCat', cats.filter(r => r.n >= MIN_N).sort(byIdx), subN, k => { S.view = 'explore'; S.g = k; render(); window.scrollTo({ top: 0 }); });
    if (RXS) {
      if ($('rxBy')) $('rxBy').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.rxK = b.dataset.v; viewStrategy(); }));
      bars('rxT', RXS.T, RXS.sub);
      // 분류 막대를 누르면 탐색 화면에서 그 분류를 같은 기준 순위로
      bars('rxG', RXS.G, RXS.subG, RXS.bench ? null : g => { S.view = 'explore'; S.g = g; S.gs = null; S.rankBy = RXS.k === 'save' || RXS.k === 'share' ? RXS.k : 'hot'; S.rankShown = 10; render(); window.scrollTo({ top: 0 }); });
    }
    // 요일
    const wd = [1, 2, 3, 4, 5, 6, 0].map(k => { const arr = L.filter(it => new Date(it.d + 'T00:00:00Z').getUTCDay() === k); return { d: k, k: WD[k], n: arr.length, idx: median(arr.map(ratio)) }; }).filter(x => x.n || (x.d >= 1 && x.d <= 5)); // 토·일은 올린 게 있을 때만(2026-11-16)
    const wdOk = wd.filter(x => x.n >= MIN_N && x.idx != null).sort((a, b) => b.idx - a.idx), best = wdOk[0], worst = wdOk.length > 1 ? wdOk[wdOk.length - 1] : null;
    $('wdNote').textContent = best ? '가장 좋은 요일 ' + best.k + ' · 조회 ' + vsTxt(best.idx) + ' · ' + best.n + '개' + (worst ? ' / 가장 낮은 요일 ' + worst.k + ' · ' + vsP(worst.idx) + ' · ' + worst.n + '개' : '') + ' · 막대 위 = 조회 평소 대비, 아래 = 게시 수 · 회색 = ' + MIN_N + '개 미만' : '게시물이 적어 요일 비교가 어려워요.';
    // 게시물 MIN_N 미만 요일은 회색, ±3%는 회색. 막대 위는 배수, x축 아래 줄은 게시 수
    const wdCol = x => x.idx == null || x.n < MIN_N ? css('--line') : ({ up: css('--up'), down: css('--down-bar'), flat: css('--muted') + '88' })[xCls(x.idx)];
    draw('wdChart', { type: 'bar', data: { labels: wd.map(x => [x.k, x.n + '개']), datasets: [{ data: wd.map(x => x.idx), backgroundColor: wd.map(wdCol), borderRadius: 3, maxBarThickness: 36 }] },
      options: chartOpts({ scales: { y: { display: false, beginAtZero: true } }, plugins: { tooltip: { callbacks: { title: c => wd[c[0].dataIndex].k + '요일', label: c => '조회 ' + vsTxt(c.raw) + ' · ' + wd[c.dataIndex].n + '개' + (wd[c.dataIndex].n < MIN_N ? ' · 게시물 적음' : '') } } } }),
      plugins: [{ id: 'lb', afterDatasetsDraw(c) { const x = c.ctx; x.save(); x.font = '600 14px ' + css('--font'); x.fillStyle = css('--muted'); x.textAlign = 'center'; c.getDatasetMeta(0).data.forEach((b, i) => { if (wd[i].idx != null) x.fillText(wd[i].n < MIN_N ? '적음' : vsP(wd[i].idx), b.x, b.y - 6); }); x.restore(); } }] });
    if (own) wireStrat(chs, RX, PLAN);
  }
  function wireStrat(chs, RX, PLAN) {
    $('view').querySelectorAll('[data-rx]').forEach(b => b.addEventListener('click', () => {
      const L = rxItems(b.dataset.rx, RX, ownIn(chs));
      $('rxList').innerHTML = '<h3 class="sub" style="margin-top:16px">' + esc(b.dataset.rxh) + ' — ' + L.length + '개</h3><ol class="rank" id="rxRank">' + rankRows(L) + '</ol>';
      wireRank($('rxRank'), L); $('rxList').scrollIntoView({ behavior: SM(), block: 'nearest' });
    }));
    const ST = (D.strat || []).filter(s => s.from && s.what).sort((a, b) => a.from < b.from ? 1 : -1);
    $('view').querySelectorAll('#stTbl tr[data-si]').forEach(tr => tr.addEventListener('click', () => {
      const r = scoreStrat(ST[+tr.dataset.si]); const L = r.L.slice().sort((a, b) => (ratio(b) || 0) - (ratio(a) || 0));
      $('stList').innerHTML = L.length ? '<ol class="rank" id="stRank">' + rankRows(L.slice(0, 20)) + '</ol>' : '<p class="note">조건에 맞는 게시물이 아직 없어요.</p>';
      wireRank($('stRank'), L.slice(0, 20));
    }));
    PLAN.forEach((p, pi) => wireRank($('plBest' + pi), p.best));
    if ($('planCopy')) $('planCopy').addEventListener('click', () => { const t = planText(PLAN); try { navigator.clipboard.writeText(t).then(() => toast('편성 제안을 복사했어요'), () => toast('복사하지 못했어요')); } catch (e) { toast('복사하지 못했어요'); } });
    // 채널마다 10개씩 세 묶음이면 휴대폰에서 2,500px라 처음엔 5개만(2026-10-27 전략 화면 길이 점검)
    ownIn(chs).forEach(ch => { const el = $('lt_' + OWN.indexOf(ch)); const r = longtail(ch); if (!el || !r) return; wireRank(el, r.top);
      const rest = [...el.children].slice(5); if (!rest.length) return;
      rest.forEach(li => { li.hidden = true; });
      el.insertAdjacentHTML('afterend', '<button type="button" class="more">더 보기 › ' + rest.length + '개</button>');
      el.nextElementSibling.addEventListener('click', e => { rest.forEach(li => { li.hidden = false; }); e.currentTarget.remove(); }); });
    const LC = lifeCurve(ownIn(chs));
    if (!LC.length) { $('lifeNote2').textContent = '기록이 쌓인 기간이 아직 짧아서, 게시물이 언제까지 조회를 모으는지 그리기 어려워요.'; return; }
    // 색 = 채널색, 형식 = 선 모양(릴스·쇼츠 실선, 캐러셀·긴 영상 [6,3], 그 밖 [2,2]) · 범례 대신 선 끝 라벨
    const dashOf = g => /릴스|쇼츠/.test(g) ? undefined : /캐러셀|긴 영상/.test(g) ? [6, 3] : [2, 2];
    const allV = LC.flatMap(r => r.med.filter(v => v != null).map(v => v * 100)), ymin = Math.max(0, Math.floor((Math.min(...allV) - 5) / 25) * 25);
    draw('lifeChart2', { type: 'line', data: { labels: LIFE_AGES.map(a => '게시 후 ' + a[1]), datasets: LC.map(r => ({ label: r.k, data: r.med.map(v => v == null ? null : Math.round(v * 100)), borderColor: chColor(r.ch), backgroundColor: chColor(r.ch), borderDash: dashOf(r.g), borderWidth: 2, pointRadius: 3, cubicInterpolationMode: 'monotone', spanGaps: true })) },
      options: chartOpts({ layout: { padding: { top: 12, right: 104 } }, plugins: { legend: { display: false }, endLabels: { max: 9 }, tooltip: { displayColors: true, callbacks: { label: c => c.dataset.label + ' ' + c.raw + '% · 게시물 ' + LC[c.datasetIndex].n[c.dataIndex] + '개' } } }, scales: { y: { display: true, min: ymin, max: 100, grid: { color: css('--line') }, ticks: { stepSize: 25, callback: v => v + '%' } } } }),
      plugins: [endLabels] });
    const at30 = LC.filter(r => r.med[0] != null).sort((a, b) => b.med[0] - a.med[0]);
    const fin = '→ 빨리 끝나는 형식은 올린 첫 주에 스토리·공유로 밀어 주고, 오래 가는 형식은 검색에 걸리는 제목·설명에 힘을 주세요.';
    $('lifeNote2').textContent = at30.length >= 2 ? jo(at30[0].k, '은', '는') + ' 올린 지 1달 만에 지금 조회의 ' + pct0(at30[0].med[0]) + '가 쌓여 가장 빨리 끝나요 · 게시물 ' + at30[0].n[0] + '개. ' + jo(at30[at30.length - 1].k, '은', '는') + ' 1달째에 ' + pct0(at30[at30.length - 1].med[0]) + '라 가장 오래 커요 · 게시물 ' + at30[at30.length - 1].n[0] + '개. ' + fin
      : at30.length === 1 ? jo(at30[0].k, '은', '는') + ' 올린 지 1달 만에 지금 조회의 ' + pct0(at30[0].med[0]) + '가 쌓여요 · 게시물 ' + at30[0].n[0] + '개' : '올린 지 1달째 기록이 있는 게시물이 적어 값이 모인 시점만 그렸어요 · 한 선은 같은 게시물 묶음';
  }
  function reactNote(ch) {
    if (ch === '인스타그램') return '분류마다 어떤 반응이 많은지 봐요 · 비율은 도달한 사람 대비, 채널 평소보다 높으면 파란색 · 「역할」은 평소보다 20% 넘게 앞선 반응 중 가장 큰 것';
    if (ch === '유튜브') return '분류마다 조회·끝까지 본 비율·좋아요율·공유율을 봐요 · 채널 평소보다 높으면 파란색 · 「역할」은 평소보다 20% 넘게 앞선 것 중 가장 큰 것';
    return '분류마다 조회·좋아요율·댓글률을 봐요 · 채널 평소보다 높으면 파란색 · 「역할」은 평소보다 20% 넘게 앞선 것 중 가장 큰 것';
  }
  // 인스타 도달 배수: 도달 ÷ 같은 형식 최근 1년 도달 중간값(형식 게시물 15개 미만이면 채널 전체) — 이 표의 「도달」 열에만 씀
  const RB = {};
  function reachRatio(it) {
    if (!(it.r > 0) || it.x || it.ad || frozen(it)) return null;
    const k = it.c + '|' + it.t;
    if (!(k in RB)) {
      const pk = f => D.items.filter(x => x.c === it.c && x.t !== '스토리' && !x.ad && !x.x && !frozen(x) && x.r > 0 && x.d >= addDays(D.updated, -365) && f(x)).map(x => x.r);
      let a = pk(x => x.t === it.t); if (a.length < BASE_T_MIN) a = pk(() => true);
      RB[k] = median(a) || null;
    }
    return RB[k] ? it.r / RB[k] : null;
  }
  // 반응 비율: 인스타 = 저장·공유 ÷ 도달, 유튜브·hong = 공유·좋아요 ÷ 조회. 평소 = 같은 채널·같은 형식 최근 1년 중간값(형식 15개 미만이면 채널 전체, 광고·과거 기록 제외)
  // 형식별 막대만 채널 전체 중간값 대비(형식끼리 견주려고) — 도달·타 대학 좋아요도 형식별 막대는 도달·좋아요 값 ÷ 채널 전체 중간값
  // 도달 300·조회 500 미만은 공유 한두 개로 비율이 크게 튀어 뺌. 유튜브 공유는 전체 기간 값(L)에만 있어 L 조회가 지금 조회의 80% 이상일 때만(게시 직후 값에 멈춘 L 제외)
  // 댓글은 대부분 0이라(중간값 0) 비율 비교에서 뺌. 타 대학은 조회·도달·저장·공유가 공개되지 않아 좋아요(각 학교 자기 평소 대비)만
  const RXM = {
    reach: ['도달', '도달 평소 대비', '같은 형식 최근 1년 도달 중간값 대비', '팔로워 밖까지 넓게 닿았어요.'],
    save: ['저장', '저장률', '저장 ÷ 도달', '나중에 다시 보려고 저장한 사람이 많아요.'],
    share: ['공유', '공유율', '공유 ÷ 도달', '친구에게 보내거나 퍼 간 사람이 많아요.'],
    like: ['좋아요', '좋아요율', '좋아요 ÷ 조회', '본 사람 중 좋아요를 누른 비율이 높아요.'],
    blike: ['좋아요', '좋아요 평소 대비', '학교마다 자기 평소 좋아요 대비', ''],
  };
  const rxKeysOf = ch => ch === '인스타그램' ? ['save', 'share', 'reach'] : ch === '유튜브' ? ['share', 'like'] : ch === 'hong._.video' ? ['save', 'share', 'reach', 'like'] : ['blike'];
  const rxDef = (k, ch) => k === 'share' && ch === '유튜브' ? '공유 ÷ 조회' : RXM[k][2];
  function rxRate(it, k) {
    if (it.x || frozen(it) || it.t === '스토리' || !rxKeysOf(it.c).includes(k) || k === 'reach' || k === 'blike') return null;
    const v = last(it); if (!v) return null;
    if (it.c === '인스타그램' || (it.c === 'hong._.video' && k !== 'like')) { if (!(it.r >= 300)) return null; const c = v[k === 'save' ? 4 : 3]; return c == null ? null : c / it.r; }
    if (!(v[0] >= 500)) return null;
    if (k === 'share') return it.L && it.L[3] != null && it.L[0] > 0 && it.L[0] >= v[0] * 0.8 ? it.L[3] / it.L[0] : null;
    return v[1] == null ? null : v[1] / v[0];
  }
  const RXB = {};
  const rxRaw = (it, k) => { if (k === 'reach') return it.r > 0 && !it.x && !frozen(it) && !young(it) ? it.r : null; if (k === 'blike') { const v = last(it); return young(it) || it.ad || !v ? null : v[1]; } return rxRate(it, k); };
  const rxBase = (ch, k, t) => {
    const key = ch + '|' + k + '|' + (t || '');
    if (!(key in RXB)) {
      const pk = f => D.items.filter(x => x.c === ch && !x.ad && x.t !== '스토리' && x.d >= addDays(D.updated, -365) && f(x)).map(x => rxRaw(x, k)).filter(v => v != null);
      let a = t ? pk(x => x.t === t) : pk(() => true); if (t && a.length < BASE_T_MIN) a = pk(() => true);
      RXB[key] = median(a) || null;
    }
    return RXB[key];
  };
  const rxTypeVal = (it, k) => { const v = rxRaw(it, k), b = v == null ? null : rxBase(it.c, k); return b ? v / b : null; };
  // 평소 대비(배). 도달·타 대학 좋아요는 조회처럼 쌓이는 값이라 판정 전(14일 미만) 게시물은 뺌
  const rxVal = (it, k) => {
    if (k === 'reach') return young(it) ? null : reachRatio(it);
    if (k === 'blike') return young(it) || it.ad ? null : ratio(it);
    const v = rxRate(it, k), b = v == null ? null : rxBase(it.c, k, it.t);
    return b ? v / b : null;
  };
  // 전략 화면 「저장·공유가 많은 콘텐츠」: 형식별·분류별(타 대학은 학교 × 형식) 평소 대비 중간값 막대
  function rxSec(chs, L) {
    const bench = !ownIn(chs).length, ch = chs.length === 1 ? chs[0] : null;
    if (!bench && !ch) return null;
    const keys = rxKeysOf(bench ? null : ch);
    if (!keys.includes(S.rxK)) S.rxK = keys[0];
    const k = S.rxK, M = RXM[k];
    const rowsBy = (key, fv) => {
      const g = {};
      L.forEach(it => { if (fv(it, k) == null) return; const gk = key(it); if (gk) (g[gk] = g[gk] || []).push(it); });
      return Object.entries(g).map(([gk, arr]) => ({ k: gk, n: arr.length, idx: median(arr.map(it => fv(it, k))), raw: median(arr.map(it => rxRate(it, k))), few: false })).filter(r => r.n >= MIN_N).sort(byIdx);
    };
    // 형식별 = 채널 전체 대비, 분류별 = 같은 형식 대비. 타 대학은 학교 × 분류(같은 형식 대비)
    const T = rowsBy(it => fmtType(it.t), rxTypeVal), G = bench ? rowsBy(it => it.g ? chName(it.c) + ' · ' + it.g : null, rxVal) : rowsBy(it => it.g, rxVal);
    // 형식별 아랫줄에만 실제 비율(분류별 막대는 같은 형식 대비라 비율을 함께 쓰면 헷갈림)
    const sub = r => r.n + '개' + (r.raw != null ? ' · ' + M[1] + ' ' + pctA(r.raw) : ''), subG = r => r.n + '개';
    const nm = bench ? '학교 × 분류' : '분류', mn = M[1].replace(/ 평소 대비$/, '');
    const best = G[0], worst = G.length > 1 ? G[G.length - 1] : null;
    const head = bench ? '좋아요가 많은 형식·분류' : ch === '인스타그램' || ch === 'hong._.video' ? '저장·공유가 많은 콘텐츠' : ch === '유튜브' ? '공유·좋아요가 많은 콘텐츠' : '좋아요가 많은 콘텐츠';
    const seg = keys.length > 1 ? '<div class="seg" id="rxBy" aria-label="반응 기준">' + keys.map(x => '<button type="button" data-v="' + x + '" aria-pressed="' + (k === x) + '">' + (x === 'reach' ? '도달' : RXM[x][1]) + '</button>').join('') + '</div>' : '';
    const base = bench || k === 'reach' ? null : rxBase(ch, k);
    const html = secOpen(head, periodPhrase() + ' 게시물 · ' + mn + ' 평소 대비 중간값 · 세로선(평소)보다 길면 평소보다 많아요', seg) +
      '<dl class="defs"><div><dt>' + M[1] + '</dt><dd>' + rxDef(k, ch) + '</dd></div><div><dt>분류별 막대</dt><dd>' + (bench ? '학교마다 ' : '') + '같은 형식 최근 1년 중간값 대비</dd></div><div><dt>형식별 막대</dt><dd>' + (bench ? '학교마다 ' : '') + '채널 전체 최근 1년 중간값 대비' + (base ? ' · ' + pctA(base) : '') + '</dd></div>' + (bench ? '<div><dt>공개 범위</dt><dd>타 대학은 조회·도달·저장·공유가 공개되지 않아요</dd></div>' : '') + '</dl>' +
      (best ? '<p class="note">' + mn + ' 가장 높은 ' + nm + ' ' + esc(best.k) + ' · ' + vsTxt(best.idx) + ' · ' + best.n + '개' + (worst ? ' / 가장 낮은 ' + nm + ' ' + esc(worst.k) + ' · ' + vsP(worst.idx) + ' · ' + worst.n + '개' : '') + '</p>' : '') +
      '<div class="two">' + (T.length > 1 ? '<div><h3>형식별</h3><div class="bars" id="rxT"></div></div>' : '') + '<div><h3>' + nm + '별</h3><div class="bars" id="rxG"></div></div></div>' + secClose;
    return { html, T, G, sub, subG, bench, k };
  }
  function reactTable(ch, cats) {
    const all = pool({ channels: [ch], since: addDays(D.updated, -365) });
    // [이름, 값, 표기, 역할 키, 역할 이름, 짧은 머리글]. 인스타 첫 열은 이름 그대로 도달 배수(같은 형식 1년 도달 중간값 대비, 팀 규칙 「캐러셀은 도달로 비교」)
    let cols;
    if (ch === '인스타그램') cols = [
      ['도달 평소 대비', reachRatio, xf, 'reach', '도달형', '도달'],
      ['저장률', it => it.r > 0 ? ((last(it) || [])[4] || 0) / it.r : null, pctA, 'save', '정보형', '저장'],
      ['공유율', it => it.r > 0 ? ((last(it) || [])[3] || 0) / it.r : null, pctA, 'share', '확산형', '공유'],
      ['댓글률', it => it.r > 0 ? ((last(it) || [])[2] || 0) / it.r : null, pctA, 'talk', '대화형', '댓글'],
    ];
    else if (ch === '유튜브') cols = [
      ['조회 평소 대비', it => ratio(it), xf, 'reach', '도달형', '조회'],
      ['시청 완료율', completion, pct, 'save', '몰입형', '끝까지'],
      ['좋아요율', likeRate, pctA, 'share', '호감형', '좋아요'],
      ['공유율', it => rxRate(it, 'share'), pctA, 'talk', '확산형', '공유'],
    ];
    else cols = [
      ['조회 평소 대비', it => ratio(it), xf, 'reach', '도달형', '조회'],
      ['좋아요율', likeRate, pctA, 'share', '호감형', '좋아요'],
      ['댓글률', it => { const v = last(it); return v && v[0] > 0 ? (v[2] || 0) / v[0] : null; }, pctA, 'talk', '대화형', '댓글'],
    ];
    const baseCol = cols.map(c => median(all.map(c[1])) || null);
    const rows = cats.filter(r => r.n >= MIN_N).map(r => {
      const vals = cols.map(c => median(r.arr.map(c[1])));
      const rel = vals.map((v, i) => v != null && baseCol[i] ? v / baseCol[i] : null);
      let bi = -1, bv = 1.2; rel.forEach((x, i) => { if (x != null && x > bv) { bv = x; bi = i; } });
      return { k: r.k, n: r.n, vals, rel, role: bi < 0 ? ['avg', '고른 편'] : [cols[bi][3], cols[bi][4]] };
    });
    if (!rows.length) return '<div class="empty">분류별 게시물이 ' + MIN_N + '개 이상인 분류가 없어요.</div>';
    // 게시 수는 분류 아래 작은 글씨로 합치고 머리글은 짧게(400px에서 잘리지 않게), 긴 이름은 마우스 올림
    return '<div class="tw"><table class="tbl compact rt"><thead><tr><th>분류</th>' + cols.map(c => '<th class="n" title="' + c[0] + '">' + c[5] + '</th>').join('') + '<th>역할</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + esc(r.k) + '<small class="mu" style="display:block">' + r.n + '개</small></td>' + r.vals.map((v, i) => '<td class="n ' + (r.rel[i] != null && r.rel[i] >= 1 ? 'hi' : 'lo') + '">' + cols[i][2](v) + '</td>').join('') + '<td><span class="role ' + r.role[0] + '">' + r.role[1] + '</span></td></tr>').join('') +
      '<tr><td style="color:var(--muted)">채널 평소</td>' + baseCol.map((v, i) => '<td class="n" style="color:var(--muted)">' + cols[i][2](i === 0 ? 1 : v) + '</td>').join('') + '<td></td></tr>' +
      '</tbody></table></div>';
  }

  // ═════════ 3. 제작·홍보대사 ═════════
  const SCORE = v => v == null ? 0 : v >= 1e6 ? 10 : v >= 5e5 ? 5 : v >= 1e5 ? 1 : v >= 1e4 ? 0.1 : -0.1;
  function peopleStats(L) {
    const m = {};
    L.forEach(it => (it.w || []).forEach(n => { (m[n] = m[n] || []).push(it); }));
    return Object.entries(m).map(([n, arr]) => {
      const best = arr.slice().sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0))[0];
      return { n, role: (D.roles || {})[n] || '근로장학생', left: (D.left || []).includes(n), k: arr.length, views: sum(arr.map(it => val(it, 0))), idx: median(arr.filter(it => !young(it)).map(ratio)), hits: arr.filter(isHit).length, score: Math.round(sum(arr.map(it => SCORE(val(it, 0)))) * 10) / 10, best, arr };
    });
  }
  function viewMaker() {
    if (S.ch === '타 대학') return msgView('타 대학은 제작 주체 정보가 없어요.', '타 대학 비교는 홈에서 볼 수 있어요.', ['타 대학 비교 보기', () => { S.view = 'brief'; render(); }]);
    const chs = viewChannels();
    const L = pool({ channels: chs, ads: true });
    const noAd = L.filter(it => !it.ad), ads = L.filter(it => !!it.ad);
    const prod = groupBy(noAd, 'p').sort(byIdx);
    const own = prod.find(r => r.k === '자체 제작'), amb = prod.find(r => r.k === '홍보대사'), ws = prod.find(r => r.k === '근로장학생');
    let call = '';
    // 한 줄 결론(높은 쪽 먼저) · 게시물 5개 미만 묶음은 결론에서 뺌 · 비교 막대는 위에 이미 있음
    const wsOk = ws && ws.n >= MIN_N && ws.idx != null;
    if (own && amb && own.idx != null && amb.idx != null) { const hi = amb.idx >= own.idx ? ['홍보대사', amb, '자체 제작', own] : ['자체 제작', own, '홍보대사', amb];
      call = periodPhrase() + ' 게시물당 조회 <b>' + hi[0] + ' ' + vsP(hi[1].idx) + '</b> · ' + hi[2] + ' ' + vsP(hi[3].idx) + (wsOk ? ' · 근로장학생 ' + vsP(ws.idx) : '') + '<small>평소 = 같은 형식 게시물 조회의 중간값</small>'; }
    const DEF = { '자체 제작': '캡션에 제작자 이름이 없는 홍보실 제작물', '근로장학생': '크레딧 이름 중 홍보대사 명단에 없는 사람', '광고 영상': '광고를 집행한 게시물 · 유튜브는 구글애즈, 인스타는 메타 · 비교에서 빼고 따로 표시' };
    const shown = prod.map(r => r.k).concat(ads.length ? ['광고 영상'] : []);
    let html = secOpen('제작 주체별 효율', '누가 만든 게시물의 조회가 평소 대비 얼마였는지 · 중간값 · 광고 영상은 따로') +
      '<div class="two"><div><div class="bars" id="byProd"></div>' + (call ? '<div class="callout">' + call + '</div>' : '') + '</div><div>' +
      '<div class="tw"><table class="tbl compact"><thead><tr><th>제작</th><th class="n">게시</th><th class="n">히트율</th><th class="n">조회<br>합계</th><th class="n">게시물당<br>조회</th></tr></thead><tbody>' +
      prod.concat(ads.length ? [{ k: '광고 영상', n: ads.length, hit: null, arr: ads, v: median(ads.map(mainVal)) }] : []).map(r => '<tr><td>' + ptag(r.k) + '</td><td class="n">' + r.n + '</td><td class="n">' + pct0(r.hit) + '</td><td class="n">' + fmtK(sum(r.arr.map(mainVal))) + '</td><td class="n">' + fmtK(r.v) + '</td></tr>').join('') +
      '</tbody></table></div><dl class="defs">' + Object.keys(DEF).filter(k => shown.includes(k)).map(k => '<div><dt>' + k + '</dt><dd>' + DEF[k] + '</dd></div>').join('') + '</dl></div></div>' + secClose;
    // 사람별
    let ps = peopleStats(L); // 사람별은 광고 집행 게시물도 셈(2026-11-11 담당자 「제작 사람 부분에서는 광고도 포함」, JJ 「내 성과」와 맞춤)
    const pMob = window.matchMedia && matchMedia('(max-width:560px)').matches;
    if (S.roleF !== '전체') ps = ps.filter(p => p.role === S.roleF);
    const sk = { n: p => p.k, views: p => p.views, idx: p => p.idx || 0, hits: p => p.hits, score: p => p.score }[S.psort] || (p => p.k);
    ps.sort((a, b) => sk(b) - sk(a));
    const roleChips = ['전체', '홍보대사', '근로장학생', '서포터즈'].map(r => '<button class="chip" type="button" data-r="' + r + '" aria-pressed="' + (S.roleF === r) + '">' + r + '</button>').join('');
    const th = (k, l) => '<th class="n"' + ariaSort(S.psort === k && 'desc') + '><button type="button" data-s="' + k + '"' + (S.psort === k ? ' data-dir="desc"' : '') + '>' + l + '</button></th>';
    html += secOpen('사람별 성과', '캡션 크레딧에 적힌 이름 기준 · 팀 콘텐츠는 참여자 모두에게 똑같이 세요<span class="tiers"><b>등급 점수 · 게시물 조회별</b><span>100만↑ +10점</span><span>50만↑ +5점</span><span>10만↑ +1점</span><span>1만↑ +0.1점</span><span>1만 미만 −0.1점</span></span>',
      '<button class="btn" type="button" id="pXls"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 3v10M6 9l4 4 4-4M4 17h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>엑셀로 받기</button>') +
      '<div class="chips">' + roleChips + '</div>' +
      // 휴대폰은 표 대신 홈 시안 2 목록(hmRow): 윗줄 이름 + 조회 평소 대비, 아랫줄 역할 · 참여 · 히트 + 조회 합. 15명씩, 정렬은 칩
      (pMob ? '<div class="chips" id="pSort">' + [['n', '참여'], ['views', '조회 합'], ['idx', '평소 대비'], ['hits', '히트'], ['score', '등급 점수']].map(x => '<button class="chip" type="button" data-s="' + x[0] + '" aria-pressed="' + (S.psort === x[0] || (!S.psort && x[0] === 'n')) + '">' + x[1] + '</button>').join('') + '</div>' +
        '<ol class="hm-list" id="pTbl">' + (ps.length ? ps.slice(0, S.pAll ? ps.length : 15).map(p => hmRow({ tag: 'li', attr: 'data-n="' + esc(p.n) + '" tabindex="0" role="button"', cls: S.person === p.n ? 'on' : '', tip: '등급 점수 ' + fmt(p.score) + (p.best ? ' · 최고 ' + title(p.best.n) : ''), t: esc(p.n), v: vsP(p.idx), vc: p.idx == null || p.k < MIN_N ? 'mu' : xCls(p.idx), m: esc(p.role) + (p.left ? ' <span class="mu">활동 끝</span>' : '') + ' · 참여 ' + p.k + ' · 히트 ' + p.hits, r: '조회 ' + fmtK(p.views) }) +
          (S.person === p.n ? '<li class="hm-open"><ol class="rank" id="pList">' + rankRows(p.arr.slice().sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0)).slice(0, 10), { rank: 1 }) + '</ol></li>' : '')).join('') : '<li class="empty">' + periodPhrase() + ' 동안 크레딧에 이름이 있는 콘텐츠가 없어요.</li>') + '</ol>' +
        (!S.pAll && ps.length > 15 ? '<button type="button" class="more" id="pAll">' + (ps.length - 15) + '명 더 보기 ›</button>' : '') :
      '<div class="tw"><table class="tbl" id="pTbl"><thead><tr><th>이름</th><th>역할</th>' + th('n', '참여') + th('views', '조회 합') + th('idx', '조회 평소 대비') + th('hits', '히트') + th('score', '등급 점수') + '<th>최고 콘텐츠</th></tr></thead><tbody>' +
      ps.map(p => '<tr class="click' + (S.person === p.n ? ' on' : '') + '" data-n="' + esc(p.n) + '"><td><b>' + esc(p.n) + '</b></td><td>' + ptag(p.role) + (p.left ? ' <small class="mu">활동 끝</small>' : '') + '</td><td class="n">' + p.k + '</td><td class="n">' + fmtK(p.views) + '</td><td class="n ' + (p.idx == null || p.k < MIN_N ? 'mu' : xCls(p.idx)) + '">' + vsP(p.idx) + '</td><td class="n">' + p.hits + '</td><td class="n ' + (p.score >= 0 ? 'up' : 'down') + '">' + (p.score > 0 ? '+' : '') + p.score + '</td><td><div class="ellip">' + line(p.best) + '</div></td></tr>' +
        (S.person === p.n ? '<tr><td colspan="8" style="padding:0 0 10px;white-space:normal"><ol class="rank" id="pList">' + rankRows(p.arr.slice().sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0)).slice(0, 10), { rank: 1 }) + '</ol>' + (p.arr.length > 10 ? '<p class="note">조회 높은 10개만 보여요. 전체 목록은 「엑셀로 받기」나 「데이터 추출 → 사람」에서 받을 수 있어요.</p>' : '') + '</td></tr>' : '')).join('') +
      (ps.length ? '' : '<tr><td colspan="8" class="empty">' + periodPhrase() + ' 동안 크레딧에 이름이 있는 콘텐츠가 없어요.</td></tr>') +
      '</tbody></table></div>') +
      '<p class="note">이름을 누르면 그 사람이 참여한 콘텐츠가 펼쳐져요. 역할이 틀렸다면 스냅샷 시트 「명단」 탭에서 고칠 수 있어요.</p>' + secClose;
    $('view').innerHTML = html.replace(/^<div class="gap"><\/div>/, '');
    bars('byProd', prod, subN);
    $('view').querySelectorAll('.chips [data-r]').forEach(b => b.addEventListener('click', () => { S.roleF = b.dataset.r; S.person = null; viewMaker(); }));
    $('view').querySelectorAll('#pTbl th button, #pSort [data-s]').forEach(b => b.addEventListener('click', () => { S.psort = b.dataset.s; viewMaker(); }));
    if ($('pAll')) $('pAll').addEventListener('click', () => { S.pAll = true; viewMaker(); });
    $('view').querySelectorAll('#pTbl tr[data-n], #pTbl li[data-n]').forEach(tr => tr.addEventListener('click', () => { S.person = S.person === tr.dataset.n ? null : tr.dataset.n; viewMaker(); }));
    if (S.person) { const p = ps.find(x => x.n === S.person); if (p) wireRank($('pList'), p.arr.slice().sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0)).slice(0, 10)); }
    $('pXls').addEventListener('click', () => {
      const head = ['이름', '역할', '참여 콘텐츠', '조회 합', '조회 평소 대비(중간값, 배)', '히트 수', '등급 점수', '최고 콘텐츠', '최고 콘텐츠 조회'];
      const rows = ps.map(p => [p.n, p.role + (p.left ? '(활동 끝)' : ''), p.k, p.views, p.idx == null ? null : +p.idx.toFixed(2), p.hits, p.score, title(p.best.n), val(p.best, 0)]);
      const detail = [['이름', '역할', '게시일', '채널', '형식', '분류', '제목', '조회', '좋아요', '댓글', '조회 평소 대비(배)', '등급 점수']];
      ps.forEach(p => p.arr.forEach(it => { const v = last(it) || []; detail.push([p.n, p.role, it.d, chName(it.c), fmtType(it.t), it.g, title(it.n), v[0], v[1], v[2], ratio(it) == null ? null : +ratio(it).toFixed(2), SCORE(v[0])]); }));
      writeXlsx('사람별성과_' + rangeLabel() + '_' + D.updated, [['사람별 성과', [head].concat(rows)], ['참여 콘텐츠', detail], ['조건', [['채널', chs.join(', ')], ['기간', rangeLabel() + ' (게시일 기준)'], ['역할', S.roleF], ['기준 데이터', D.updated], ['등급 점수', '상벌점표 조회 기준: 100만 +10, 50만 +5, 10만 +1, 1만 +0.1, 1만 미만 -0.1']]]]);
    });
  }

  // ═════════ 4. 입시 시즌 ═════════
  function seasons() {
    const ds = D.items.map(it => it.d).sort();
    const y0 = +ds[0].slice(0, 4), y1 = +D.updated.slice(0, 4);
    const out = [];
    for (let y = Math.max(y0, 2019); y <= y1; y++) {
      out.push({ id: y + '수시', name: (y + 1) + '학년도 수시', per: (y % 100) + '.8~9월', label: (y + 1) + '학년도 수시 · ' + y + '.8~9월', from: y + '-08-01', to: y + '-09-30' });
      out.push({ id: y + '정시', name: (y + 1) + '학년도 정시', per: (y % 100) + '.12~' + ((y + 1) % 100) + '.1월', label: (y + 1) + '학년도 정시 · ' + y + '.12~' + (y + 1) + '.1월', from: y + '-12-01', to: (y + 1) + '-01-31' });
    }
    return out.filter(s => s.from <= D.updated && s.to >= ds[0]).reverse();
  }
  function seasonStats(s) {
    const L = pool({ channels: viewChannels(), since: s.from, until: s.to, ads: true });
    const org = L.filter(it => !it.ad), ad = L.filter(it => !!it.ad);
    const adm = org.filter(it => it.adm); // 입시 게시물 표시(서버, 2026-10-24 분류표에서 주제와 분리)
    const rws = (D.ads && D.ads.rows) || [];
    const daily = (D.ads && D.ads.daily) || [];
    const cost = rws.length ? sum(rws.filter(x => x[1] >= s.from && x[1] <= s.to).map(x => x[2])) : sum(daily.filter(x => x[0] >= s.from && x[0] <= s.to).map(x => x[1]));
    const covered = D.ads && D.ads.end >= s.from;
    const camps = ((D.ads && D.ads.camps) || []).filter(c => c.from <= s.to && c.to >= s.from);
    return { L, org, ad, adm, cost, covered, camps, orgV: sum(org.map(it => val(it, 0))), adV: sum(ad.map(it => val(it, 0))), idx: median(org.map(ratio)), hit: hitRate(org), admIdx: median(adm.map(ratio)) };
  }
  function viewSeason() {
    if (S.ch === '타 대학') return msgView('입시 시즌 리포트는 우리 채널 기준이에요.', '타 대학 게시물은 콘텐츠 탭에서 주제·유형별로 볼 수 있어요.', ['콘텐츠 탭에서 보기', () => { S.view = 'explore'; S.g = null; render(); }]);
    const ss = seasons();
    if (!S.season || !ss.find(s => s.id === S.season)) S.season = ss[0] && ss[0].id;
    const s = ss.find(x => x.id === S.season);
    if (!s) { $('view').innerHTML = '<section class="sec"><div class="empty">입시 시즌 데이터가 없어요.</div></section>'; return; }
    const st = seasonStats(s);
    // 칸마다 시즌 안 주별 추이(2026-10-25)
    const W = []; for (let d = s.from; d <= s.to && d <= D.updated; d = addDays(d, 7)) W.push(d);
    const wk = (L, df, vf) => W.map(w0 => sum(L.filter(x => { const d = df(x); return d >= w0 && d < addDays(w0, 7); }).map(vf)));
    const rws = (D.ads && D.ads.rows) || [], adC = rws.length ? wk(rws, x => x[1], x => x[2] || 0) : wk((D.ads && D.ads.daily) || [], x => x[0], x => x[1] || 0);
    const selHtml = '<select class="selbox" id="seasonSel">' + ss.map(x => '<option value="' + x.id + '"' + (x.id === s.id ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select>';
    let html = '<section class="sec"><div class="sh"><div><h2>입시 시즌 리포트</h2><p>수시 8~9월 · 정시 12~1월 · ' + esc(scopeLabel()) + ' · 수치는 ' + mdLabel(D.updated) + '까지 받은 값</p></div>' + selHtml + '</div>' +
      // 홈과 같은 정사각형 KPI 4장(짝수) · 이름·설명은 한 줄, 정의는 마우스 올림
      '<div class="kpi-row n4">' +
        kpiTile('시즌 게시물', st.org.length + '<small>개</small>', '입시·모집 ' + st.adm.length + '개' + (st.admIdx == null ? '' : ' · 평소 ' + vsP(st.admIdx)), '', spark(wk(st.org, it => it.d, () => 1), '주별 게시 수')) +
        kpiTile('<span title="광고 영상 조회 제외">광고 뺀 조회</span>', fmtK(st.orgV), '평소 ' + vsP(st.idx) + ' · 히트율 ' + pct0(st.hit), '', spark(wk(st.org, it => it.d, it => val(it, 0) || 0), '올린 주별 조회')) +
        kpiTile('<span title="구글애즈 계정 전체 · 동영상·디스플레이 · 위 채널 탭과 관계없음">구글애즈 광고비</span>', st.covered ? fmtK(st.cost) + '<small>원</small>' : '–', st.covered ? (st.adV ? '조회 1회당 ' + fmt(st.cost / st.adV) + '원' : '연결된 광고 영상 없음') : (D.ads && D.ads.end ? '광고 보고서 ' + dot(D.ads.end) + '까지' : '광고 보고서 없음'), '', st.covered ? spark(adC, '주별 광고비') : '') +
        kpiTile('광고 영상', st.ad.length + '<small>개</small>', '조회 ' + fmtK(st.adV) + (st.covered ? ' · 캠페인 ' + st.camps.length + '개' : ''), '', spark(wk(st.ad, it => it.d, it => val(it, 0) || 0), '올린 주별 광고 영상 조회')) +
      '</div></section>';
    const SEA_M = [['idx', '조회 평소 대비', '게시물당 조회 평소 대비'], ['orgV', '광고 뺀 조회', '광고 뺀 조회'], ['n', '게시 수', '게시 수'], ['hit', '히트율', '히트율']];
    if (!SEA_M.some(m => m[0] === S.seaM)) S.seaM = 'idx';
    html += secOpen('해마다 비교', '수시·정시를 연도순으로 놓았어요 · 막대를 누르면 그 시즌을 봐요', '<div class="seg" id="seaM" aria-label="비교할 숫자">' + SEA_M.map(m => '<button type="button" data-m="' + m[0] + '" aria-pressed="' + (S.seaM === m[0]) + '">' + m[1] + '</button>').join('') + '</div>') +
      '<div class="chart"><canvas id="yoyChart"></canvas></div><p class="note">' + (S.seaM === 'orgV' ? '광고 뺀 조회는 오래된 시즌일수록 조회가 쌓인 기간이 길어 많아 보여요. 해마다 견주려면 「게시물당 조회 평소 대비」를 보세요.' : S.seaM === 'idx' ? '±0% = 그 채널·형식의 평소 수준. 시즌 게시물이 평소보다 잘 됐는지를 해마다 같은 잣대로 봐요.' : S.seaM === 'hit' ? '시즌 게시물 중 평소의 1.5배 이상 나온 비율이에요.' : '시즌 동안 올린 게시물 수 · 광고 제외') + '</p><p class="note"><span class="lg"><i style="background:var(--jj)"></i>수시</span><span class="lg"><i style="background:var(--ai)"></i>정시</span><span class="mu">* 일부 기간만 모인 시즌</span></p>' + secClose;
    // 주별 차트: 광고 조회가 자연 조회의 5배를 넘으면 한 축에 쌓으면 자연 조회가 안 보이므로 x축을 같이 쓰는 차트 두 개로 위아래로 나눔(이중 축은 쓰지 않음)
    const weeks = []; for (let w = s.from; w <= s.to; w = addDays(w, 7)) weeks.push(w);
    const wkOf = d => weeks.filter(x => x <= d).pop();
    const orgW = weeks.map(x => sum(st.org.filter(it => wkOf(it.d) === x).map(it => val(it, 0)))), adW = weeks.map(x => sum(st.ad.filter(it => wkOf(it.d) === x).map(it => val(it, 0))));
    const seaSplit = sum(adW) > sum(orgW) * 5 && sum(orgW) > 0;
    html += secOpen('주별 게시 콘텐츠 조회', '주마다 올린 콘텐츠가 지금까지 받은 조회 · ' + (seaSplit ? '위는 광고 뺀 조회, 아래는 광고 조회 · 같은 주끼리 위아래로 맞춰 봐요' : '광고 영상과 나머지를 나눠 보여줘요')) +
      (seaSplit ? '<div class="chart" style="height:170px"><canvas id="seaChart"></canvas></div><div class="chart" style="height:150px;margin-top:8px"><canvas id="seaChart2"></canvas></div>' : '<div class="chart tall"><canvas id="seaChart"></canvas></div>') + secClose;
    const admSorted = st.adm.slice().sort((a, b) => (ratio(b) || 0) - (ratio(a) || 0));
    const topSorted = st.org.slice().sort((a, b) => (ratio(b) || 0) - (ratio(a) || 0)).slice(0, 8);
    // 입시·모집 콘텐츠가 없으면 빈 칸 대신 가장 잘 된 목록만 한 열로(KPI에 0개가 이미 나옴)
    html += secOpen('시즌 콘텐츠', '') + (st.adm.length ? '<div class="two"><div><h3>입시·모집 콘텐츠</h3><p class="d">평소보다 잘 된 순</p><ol class="rank" id="sAdm">' + rankRows(admSorted, { rank: 1 }) + '</ol></div>' +
      '<div><h3>시즌 중 가장 잘 된 콘텐츠</h3><p class="d">분류와 관계없이 · 광고 제외</p><ol class="rank" id="sTop">' + rankRows(topSorted, { rank: 1 }) + '</ol></div></div>'
      : '<h3 class="sub">시즌 중 가장 잘 된 콘텐츠</h3><p class="d">분류와 관계없이 · 광고 제외 · 이 시즌엔 입시·모집 분류 콘텐츠가 없어요</p><ol class="rank wide" id="sTop">' + rankRows(topSorted, { rank: 1 }) + '</ol>') + secClose;
    // 시즌 비교 — 게시물도 광고도 없는 시즌 줄(hong 시작 전 등)은 숨김(계산 데이터는 그대로)
    const ssRows = ss.map(x => ({ x, t: seasonStats(x) })), ssShow = ssRows.filter(r => r.t.org.length || r.t.ad.length || r.x.id === s.id), ssHid = ssRows.length - ssShow.length;
    html += secOpen('시즌별 비교', '최근 시즌은 조회가 쌓인 기간이 짧아 적게 보일 수 있어요') +
      '<div class="tw"><table class="tbl"><thead><tr><th>시즌</th><th class="n">게시</th><th class="n">입시<br>콘텐츠</th><th class="n">광고 뺀<br>조회</th><th class="n">광고<br>조회</th><th class="n">광고비</th><th class="n" title="게시물당 조회 평소 대비 중간값">평소<br>대비</th><th class="n">히트율</th></tr></thead><tbody>' +
      ssShow.map(({ x, t }) => { const cn = covNote(viewChannels(), x.from); return '<tr class="click' + (x.id === s.id ? ' on' : '') + '" data-s="' + x.id + '"><td class="sn"><b>' + esc(x.name) + '</b>' + (cn ? ' <span class="tag p-guess" title="' + esc(cn) + '">일부</span>' : '') + '<small>' + esc(x.per) + '</small></td><td class="n">' + t.org.length + '</td><td class="n">' + t.adm.length + '</td><td class="n">' + fmtK(t.orgV) + '</td><td class="n">' + (t.ad.length ? fmtK(t.adV) : '<span class="mu" title="연결된 광고 영상 없음">–</span>') + '</td><td class="n">' + (t.covered ? fmtK(t.cost) + '원' : '–') + '</td><td class="n">' + vsP(t.idx) + '</td><td class="n">' + pct0(t.hit) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + (ssHid ? '<p class="note">게시물이 없는 시즌 ' + ssHid + '개는 뺐어요</p>' : '') +
      '<dl class="defs"><div><dt>일부</dt><dd>자료를 모으기 전 기간이 섞여 있어요 · 유튜브 ' + dot(covFrom('유튜브') || '') + '부터 · 인스타 ' + dot(covFrom('인스타그램') || '') + '부터</dd></div><div><dt>광고비</dt><dd>구글애즈 동영상·디스플레이 · ' + dot(D.ads ? D.ads.end : '') + '까지</dd></div><div><dt>광고 조회</dt><dd>캠페인에 연결된 유튜브 영상 조회</dd></div></dl>' + secClose;
    $('view').innerHTML = html;
    $('seasonSel').addEventListener('change', e => { S.season = e.target.value; viewSeason(); });
    $('seaM').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.seaM = b.dataset.m; viewSeason(); }));
    // 해마다 비교 그래프: 수시 = 블루, 정시 = 보라, 고른 시즌만 진하게
    const chron = ss.slice().reverse(); let ys = chron.map(x => { const t = seasonStats(x); return { x, cn: covNote(viewChannels(), x.from), v: S.seaM === 'idx' ? t.idx : S.seaM === 'orgV' ? t.orgV : S.seaM === 'n' ? t.org.length : (t.hit == null ? null : t.hit * 100) }; });
    while (ys.length > 1 && (ys[0].v == null || ys[0].v === 0) && ys[0].x.id !== s.id) ys.shift(); // 값이 없는 앞쪽 시즌(수집 범위 밖)은 그리지 않음
    const ycol = y => { const c = css(/정시$/.test(y.x.id) ? '--ai' : '--jj'); return y.x.id === s.id ? c : c + '59'; };
    const yfmt = v => v == null ? '–' : S.seaM === 'idx' ? vsP(v) : S.seaM === 'hit' ? Math.round(v) + '%' : S.seaM === 'n' ? v + '개' : fmtK(v);
    draw('yoyChart', { type: 'bar', plugins: S.seaM === 'n' ? [unitCells] : [], data: { labels: ys.map(y => /수시$/.test(y.x.id) ? "'" + y.x.id.slice(2, 4) + (y.cn ? '*' : '') : ''), datasets: [{ data: ys.map(y => y.v), backgroundColor: ys.map(ycol), borderRadius: 3, maxBarThickness: 36 }] },
      options: chartOpts({ onClick: (e, els) => { if (!els.length) return; S.season = ys[els[0].index].x.id; viewSeason(); }, layout: { padding: { top: 20 } },
        plugins: { tooltip: { callbacks: { title: it => ys[it[0].dataIndex].x.label, label: c => SEA_M.find(m => m[0] === S.seaM)[2] + ' ' + yfmt(c.raw) } } },
        scales: { x: { ticks: { autoSkip: false, maxRotation: 0, font: { size: 14 } } }, y: { display: true, grid: { color: css('--line') }, ticks: { maxTicksLimit: 4, callback: v => S.seaM === 'idx' ? (+v === 1 ? '평소' : vsP(+v)) : yfmt(v) } } } }),
      plugins: S.seaM !== 'idx' ? [] : [{ id: 'one', afterDatasetsDraw(c) { const y = c.scales.y.getPixelForValue(1), a = c.chartArea; if (y < a.top || y > a.bottom) return; const x = c.ctx; x.save(); x.setLineDash([4, 4]); x.strokeStyle = css('--muted'); x.lineWidth = 1; x.beginPath(); x.moveTo(a.left, y); x.lineTo(a.right, y); x.stroke(); x.setLineDash([]); x.font = '600 14px ' + css('--font'); x.fillStyle = css('--muted'); x.fillText('평소', a.left + 4, y - 5); x.restore(); } }] });
    $('view').querySelectorAll('tr[data-s]').forEach(tr => tr.addEventListener('click', () => { S.season = tr.dataset.s; viewSeason(); window.scrollTo({ top: 0 }); }));
    wireRank($('sAdm'), admSorted); wireRank($('sTop'), topSorted);
    // 주별 차트
    const cnt = weeks.map(x => st.org.filter(it => wkOf(it.d) === x).length), wl = weeks.map(md2);
    const orgDs = { label: '광고 뺀 조회', data: orgW, backgroundColor: css('--jj'), borderRadius: 3, stack: 's' }, adDs = { label: '광고 조회', data: adW, backgroundColor: css('--ad'), borderColor: css('--jj'), borderWidth: 1, borderRadius: 3, stack: 's' };
    const tip = { displayColors: true, callbacks: { label: c => c.dataset.label + ' ' + fmt(c.raw), afterBody: it => '게시 ' + cnt[it[0].dataIndex] + '개' } };
    const yAx = { display: true, grid: { color: css('--line') }, ticks: { maxTicksLimit: 4, callback: v => fmtK(v) }, afterFit: a => { a.width = 52; } };
    if (seaSplit) {
      draw('seaChart', { type: 'bar', data: { labels: wl, datasets: [orgDs] }, options: chartOpts({ layout: { padding: { top: 22 } }, plugins: { title: { display: true, text: '광고 뺀 조회', align: 'start', color: css('--sub'), font: { size: 14, weight: '700' }, padding: { bottom: 12 } }, tooltip: tip }, scales: { x: { ticks: { display: false } }, y: yAx } }) });
      draw('seaChart2', { type: 'bar', data: { labels: wl, datasets: [adDs] }, options: chartOpts({ layout: { padding: { top: 22 } }, plugins: { title: { display: true, text: '광고 조회', align: 'start', color: css('--sub'), font: { size: 14, weight: '700' }, padding: { bottom: 12 } }, tooltip: tip }, scales: { x: { ticks: { font: { size: 14 } } }, y: yAx } }) });
    } else draw('seaChart', { type: 'bar', data: { labels: wl, datasets: [orgDs, adDs] },
      options: chartOpts({ plugins: { legend: { display: true, position: 'bottom' }, tooltip: tip }, scales: { x: { stacked: true, ticks: { font: { size: 14 } } }, y: Object.assign({ stacked: true }, yAx) } }) });
  }

  // ═════════ 광고 (구글애즈) ═════════
  // D.ads: { end, camps:[{n,from,to,imp,cost,clk,videos,conf}], rows:[[캠페인번호, 날짜, 비용, 노출, 클릭]], plans:[{n,from,to,budget,goal,videos,memo}] }
  const vidOf = u => { const m = /(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/.exec(u || ''); return m ? m[1] : ''; };
  function adRows() {
    const A = D.ads || {};
    if (A.rows && A.rows.length) return A.rows;
    return [];
  }
  function adVideosOf(c) {
    // 캠페인에 연결된 영상(대시보드 콘텐츠)
    return D.items.filter(it => it.ad && it.ad.k && it.ad.k.includes(c.n)).sort((a, b) => (val(b, 0) || 0) - (val(a, 0) || 0));
  }
  function adStats(camps, from, to) {
    const A = D.ads || {}, rows = adRows();
    const idx = {}; (A.camps || []).forEach((c, i) => { idx[c.n] = i; });
    const set = new Set(camps.map(c => idx[c.n]));
    let cost = 0, imp = 0, clk = 0;
    if (rows.length) rows.forEach(r => { if (set.has(r[0]) && r[1] >= from && r[1] <= to) { cost += r[2]; imp += r[3]; clk += r[4]; } });
    else camps.forEach(c => { cost += c.cost; imp += c.imp; clk += c.clk; });
    return { cost, imp, clk, ctr: imp ? clk / imp : null, cpm: imp ? cost / imp * 1000 : null, cpc: clk ? cost / clk : null };
  }
  const won = v => v == null || isNaN(v) ? '–' : fmtK(v) + '원';
  const wonF = v => v == null || isNaN(v) ? '–' : fmt(v) + '원';
  const wonL = v => { if (v == null || isNaN(v)) return '–'; const e = Math.floor(v / 1e8), m = Math.round((v % 1e8) / 1e4); return e ? e + '억' + (m ? ' ' + fmt(m) + '만' : '') + '원' : fmt(m) + '만원'; };
  function viewAds() {
    const A = D.ads || {};
    const hasG = !!(A.camps && A.camps.length), hasM = !!(A.meta && A.meta.length);
    if (!hasG && !hasM) return msgView('광고 데이터가 아직 없어요.', '구글애즈 리포트 시트나 「메타 광고」 탭이 연결되면 여기서 광고비·노출·클릭과 광고 콘텐츠 성과를 볼 수 있어요.');
    // 매체는 위 채널 탭으로 정함: 인스타그램 = 메타, 유튜브 = 구글애즈(전체·hong·타 대학도 구글애즈, 한쪽만 있으면 그쪽)
    const pf = !hasG ? 'meta' : !hasM ? 'google' : S.ch === '인스타그램' ? 'meta' : 'google';
    if (S.adPf !== pf) { S.adPf = pf; S.adYear = 'all'; S.adOpen = null; }
    const seg = adLiveHtml(); // 맨 위 「지금 집행 중」(매체 탭과 상관없이 구글·메타 둘 다) · 매체 안내는 「계정」 칩에
    // 2026-11-07 「19년 누르면 다시 전체탭으로」: 다시 그리면 연도 줄 가로 스크롤이 0으로 돌아가 고른 연도가 밀려남 → 스크롤을 잇고 고른 연도가 보이게
    const yStrip = () => { const c = $('view').querySelector('[data-y]'); return c && c.parentNode; };
    const y0 = yStrip(), yLeft = y0 ? y0.scrollLeft : 0;
    if (pf === 'meta') viewMeta(seg); else viewGoogle(seg);
    drawLive();
    const y1 = yStrip(), yOn = y1 && y1.querySelector('[aria-pressed="true"]');
    if (yOn) {
      y1.scrollLeft = yLeft;
      const a = yOn.getBoundingClientRect(), b = y1.getBoundingClientRect();
      if (a.left < b.left) y1.scrollLeft += a.left - b.left; else if (a.right > b.right - 28) y1.scrollLeft += a.right - b.right + 28; // 28 = 오른쪽 흐림 폭
    }
  }
  // 지금 집행 중인 광고(2026-12-03 담당자 「현재 진행 중인 광고 데이터가 나와야 하지 않을까」): 광고 탭 맨 위.
  // 2026-12-06 「그래프를 쓰던 표를 만들던 보기 편하게해」 → 표 두 장(e8bbcdc).
  // 2026-12-06 「정보 더, 분석도」 → 「그래프는 한 장도 없나?」 → 「퍼포먼스 마케터 관점으로 맞는 대시보드야?」 → 시안 4 「나머지는 반영해」:
  //  ① 테스트 결론: 질문 · 지금 답 · 근거 · 본 광고에 할 일(규칙으로 만듦, 표본이 적으면 판정 안 함)
  //  ② 직전 광고와 비교: 가운데 = 직전, 오른쪽 = 좋아짐(비용은 쌀수록 오른쪽), 2배 넘으면 끝까지 + ≫
  //  ③ 날짜별 쓴 돈: 광고마다 작은 막대, 같은 눈금, 점선 = 하루 예산, 1.5배 넘게 쓴 날 주황
  //  ④ 소재별 조회당 비용(점선 = 입찰 목표 또는 직전) ⑤ 연령별 ⑥ 클릭 많은 게재 위치 ⑦ 광고별 숫자 표
  // 구글 = 「구글애즈 캠페인」 탭(D.ads.live)에서 켜짐·기간 안. 조회는 「구글애즈 동영상」(camps[].v·gv), 연령·게재 위치·입찰 목표는 「구글애즈 분해」(gx).
  // 메타 = API 캠페인 중 상태 active(종료일이 지나도 active로 오는 일이 있어 「끝남」, 이틀 지나면 뺌). 연령·게재 위치는 「메타 분해」(c.bx).
  // 비교 기준: 같은 매체·유형의 직전 시즌(마지막 종료일부터 45일 안) 합. 동영상은 범퍼·인피드를 따로 봄(나가는 자리·조회 기준이 달라서).
  function adLiveHtml() {
    const A = D.ads || {}, td = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }), yd = addDays(td, -1);
    const wd = d => md2(d) + '(' + '일월화수목금토'[new Date(d + 'T00:00:00Z').getUTCDay()] + ')';
    const noEnd = d => !d || d >= '2037';
    const idx = {}; (A.camps || []).forEach((c, i) => { idx[c.n] = i; });
    const kind = (n, t) => { t = String(t || ''); return /범퍼/.test(n) ? '범퍼' : /인피드/.test(n) ? '인피드' : /VIDEO/.test(t) || /동영상|쇼츠/.test(n) ? '동영상' : /DISPLAY/.test(t) || /디스플레이|배너/.test(n) ? '디스플레이' : /SEARCH/.test(t) || /검색/.test(n) ? '검색' : ''; };
    // 구글 일별 rows = [캠페인 번호, 날짜, 비용, 노출, 클릭] → 날짜 → [비용, 노출, 클릭]
    const gDay = (n, from) => { const i = idx[n], o = {}; if (i == null) return o; (A.rows || []).forEach(r => { if (r[0] === i && r[1] >= from) o[r[1]] = [r[2], r[3], r[4]]; }); return o; };
    const gSum = (n, from) => { const i = idx[n], o = { cost: 0, imp: 0, clk: 0 }; if (i == null) return o; (A.rows || []).forEach(r => { if (r[0] !== i || r[1] < from) return; o.cost += r[2]; o.imp += r[3]; o.clk += r[4]; }); return o; };
    const gObj = (n, from, to, bud, k) => { const c = (A.camps || [])[idx[n]] || {}, s = gSum(n, from), gx = (A.gx || {})[n] || {};
      if (c.v && c.v[0]) { s.vw = c.v[0]; s.vimp = c.v[1]; s.vcost = c.v[2]; }
      return { pf: '구글', n, from, to, bud, k, s, dy: gDay(n, from), cpvT: gx.cpv || null, age: gx.age || [], place: gx.place || [], vids: (A.gv || []).filter(r => r[0] === n) }; };
    let G;
    if (A.live && A.live.length) G = A.live.filter(c => c.st === 'ENABLED' && c.sv !== 'ENDED' && c.from <= td && (noEnd(c.to) || c.to >= td)).map(c => gObj(c.n, c.from, noEnd(c.to) ? '' : c.to, c.bud, kind(c.n, c.ty)));
    else G = (A.camps || []).filter(c => !c.manual && c.to >= addDays(td, -2)).map(c => gObj(c.n, c.from, '', null, kind(c.n)));
    // 메타 dy = [날짜, 지출(원), 노출, 링크 클릭] · bx = { age|place: [[구분, 지출(원), 노출, 링크 클릭, 랜딩 조회]] }
    const mEnd = c => /^\d{4}-\d{2}-\d{2}$/.test(c.end || '') ? c.end : '';
    const M = (A.meta || []).filter(c => c.api && c.st === 'active' && (!mEnd(c) || mEnd(c) >= addDays(td, -2))).map(c => { const dy = {}; (c.dy || []).forEach(r => { dy[r[0]] = [r[1], r[2], r[3]]; });
      const lp = c.rt === 'landing_page_view' || c.lpv > 0;
      return { pf: '메타', n: metaLabel(c.n), rt: c.rt, from: c.from, to: mEnd(c), bud: null, k: META_RT[c.rt] === '랜딩 페이지 조회' || c.rt === 'link_click' ? '트래픽' : (META_RT[c.rt] || ''),
        s: { cost: c.spend || 0, imp: c.imp || 0, clk: c.clk || 0, lpv: lp ? c.lpv || 0 : null, reach: c.reach || null }, dy, age: (c.bx && c.bx.age) || [], place: (c.bx && c.bx.place) || [], vids: [] }; });
    const L = G.concat(M).sort((a, b) => (a.pf === b.pf ? 0 : a.pf === '구글' ? -1 : 1) || b.s.cost - a.s.cost);
    if (!L.length) {
      const lastG = (A.camps || []).map(c => c.to).sort().pop() || '', lastM = (A.meta || []).filter(c => /^\d{4}/.test(c.end)).map(c => c.end).sort().pop() || '', last = lastG > lastM ? lastG : lastM;
      return '<section class="sec"><div class="sh"><div><h2>지금 집행 중</h2></div></div><p class="note">지금 켜진 광고가 없어요' + (last ? ' · 마지막 집행 ' + wd(last) : '') + '</p></section><div class="gap"></div>';
    }
    // 열 이름: 위 = 매체, 아래 = 유형(같은 이름이 둘 이상이거나 유형을 모르면 캠페인 이름)
    const lab = x => x.k || x.n, dup = {}; L.forEach(x => { dup[lab(x)] = (dup[lab(x)] || 0) + 1; });
    L.forEach(x => { x.col = dup[lab(x)] > 1 || !x.k ? x.n : x.k; });
    // ── 지표: 비용은 낮을수록, 비율은 높을수록 좋음
    const LOW = { cpm: 1, cpc: 1, cpv: 1, cpl: 1 };
    const MIN = { ctr: ['clk', 100], cpc: ['clk', 100], vr: ['vw', 100], cpv: ['vw', 100], arr: ['clk', 100], cpl: ['lpv', 30], cpm: ['imp', 1000] };
    const calc = t => ({ cpm: t.imp ? t.cost / t.imp * 1000 : null, cpc: t.clk ? t.cost / t.clk : null, ctr: t.imp ? t.clk / t.imp : null,
      vr: t.vw && t.vimp ? t.vw / t.vimp : null, cpv: t.vw ? (t.vcost != null ? t.vcost : t.cost) / t.vw : null,
      arr: t.lpv != null && t.clk ? t.lpv / t.clk : null, cpl: t.lpv ? t.cost / t.lpv : null, freq: t.reach && t.imp ? t.imp / t.reach : null });
    const liveN = new Set(L.map(x => x.n));
    const base = x => {
      let P;
      if (x.pf === '구글') { if (!x.k) return null; P = (A.camps || []).filter(c => !liveN.has(c.n) && !c.manual && c.to < x.from && kind(c.n) === x.k).map(c => ({ e: c.to, cost: c.cost, imp: c.imp, clk: c.clk, vw: c.v ? c.v[0] : 0, vimp: c.v ? c.v[1] : 0, vcost: c.v ? c.v[2] : 0 })); }
      else P = (A.meta || []).filter(c => c.rt === x.rt && mEnd(c) && mEnd(c) < x.from && c.imp).map(c => ({ e: mEnd(c), cost: c.spend, imp: c.imp, clk: c.clk, lpv: c.lpv || 0, reach: c.reach || 0 }));
      if (!P.length) return null;
      const e = P.map(c => c.e).sort().pop(), Q = P.filter(c => c.e >= addDays(e, -45)), S = k => sum(Q.map(c => c[k] || 0));
      const t = { cost: S('cost'), imp: S('imp'), clk: S('clk'), vw: S('vw'), vimp: S('vimp'), vcost: S('vcost'), lpv: x.pf === '메타' ? S('lpv') : null, reach: S('reach') };
      return Object.assign(calc(t), { e });
    };
    L.forEach(x => { x.B = base(x); x.now = calc(x.s); x.fresh = !x.s.cost && !x.s.imp; });
    const enough = (x, m) => { const r = MIN[m]; return !r || (x.s[r[0]] || 0) >= r[1]; };
    // 판단: [글자, 색 클래스, 좋은 쪽 % (그래프용)] · ±3%는 비슷 · 2배 넘으면 배수 · 클릭률 3배 이상은 「확인」(실수 클릭 의심)
    const judge = (x, m) => {
      const b = x.B && x.B[m], v = x.now[m]; if (b == null || v == null || !b) return null;
      if (!enough(x, m)) return ['표본 적음', 'mu', null];
      const q = v / b, d = q - 1, good = LOW[m] ? -d : d;
      if (m === 'ctr' && q >= 3) return [q.toFixed(1) + '배 · 확인', 'lv-chk', 999];
      if (Math.abs(d) <= 0.03) return ['비슷', 'mu', 0];
      const big = q >= 2 ? q.toFixed(1) + '배 ' : Math.round(Math.abs(d) * 100) + '% ';
      return [big + (LOW[m] ? (d > 0 ? '비쌈' : '쌈') : (d > 0 ? '높음' : '낮음')), good > 0 ? 'up' : 'down', LOW[m] ? (b / v - 1) * 100 : d * 100];
    };
    const fv = (m, v) => v == null || !isFinite(v) ? '–' : m === 'ctr' || m === 'vr' || m === 'arr' ? (v * 100).toFixed(m === 'ctr' ? 2 : 1) + '%' : m === 'freq' ? v.toFixed(2) + '회' : (v < 100 ? (Math.round(v * 10) / 10).toLocaleString('ko-KR') : fmt(Math.round(v))) + '원';
    const MN = { cpm: '1천 회 노출당', cpc: '클릭당 비용', ctr: '클릭률', vr: '조회율', cpv: '조회당 비용', arr: '도착률', cpl: '도착당 비용' };
    const ICO = { up: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>', chk: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16.5v.01"/>', down: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16.5v.01"/>', wait: '<circle cx="12" cy="12" r="9"/><path d="M9 12h6"/>', ref: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.5v.01"/>', need: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M12 9v6M9 12h6"/>' };
    // 칩 이름(2026-12-06 담당자 「답 나옴이 뭐냐」 → 「바꿔」): 좋은 결론 = 좋음, 좋고 나쁨이 아닌 결과(연령별 싼 곳) = 참고(회색)
    const CHIP = { up: '좋음', ref: '참고', chk: '확인 필요', down: '고칠 것', wait: '판단 보류', need: '수집 전' };
    const pctOf = (v, t) => v / t >= 2 ? (v / t).toFixed(1) + '배' : Math.round(v / t * 100) + '%';
    // ── 연령·게재 위치 정리
    const AGE = { AGE_RANGE_18_24: '18~24', AGE_RANGE_25_34: '25~34', AGE_RANGE_35_44: '35~44', AGE_RANGE_45_54: '45~54', AGE_RANGE_55_64: '55~64', AGE_RANGE_65_UP: '65+', AGE_RANGE_UNDETERMINED: '모름' };
    // 연령 줄 → [이름, 노출, 클릭, 비용, 결과 수] · 결과 = 동영상은 조회, 메타 트래픽은 사이트 도착, 나머지는 클릭
    const ageRows = x => {
      const res = x.pf === '메타' ? (x.s.lpv != null ? 'lpv' : 'clk') : x.k === '동영상' && x.s.vw ? 'vw' : 'clk';
      const by = {};
      x.age.forEach(r => { const k = x.pf === '메타' ? String(r[0]).replace('-', '~') : (AGE[r[0]] || r[0]); if (k === '모름' || k === 'Unknown' || k === 'unknown') return;
        const o = by[k] = by[k] || [k, 0, 0, 0, 0];
        if (x.pf === '메타') { o[1] += r[2]; o[2] += r[3]; o[3] += r[1]; o[4] += res === 'lpv' ? r[4] : r[3]; } else { o[1] += r[1]; o[2] += r[2]; o[3] += r[3]; o[4] += res === 'vw' ? r[4] : r[2]; } });
      return { res, rows: Object.values(by).sort((a, b) => a[0] < b[0] ? -1 : 1) };
    };
    const RESN = { vw: '조회', lpv: '도착', clk: '클릭' };
    const BRAND = { 구글: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0124 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 01-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>',
      메타: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#0866FF" d="M6.9 4C5 4 3.3 5.3 2 7.1.7 9.2 0 11.9 0 14.4c0 .7.1 1.4.2 2 .1.3.1.6.3.9.1.3.2.5.4.8.7 1.2 1.8 1.9 3.6 1.9 1.5 0 2.6-.7 4-2.4.8-1 1.1-1.6 2.7-4.3l.8-1.3.2-.3.2.3 2.2 3.6c.7 1.2 1.7 2.6 2.5 3.3 1 1 2 1.2 3.1 1.2 1.1 0 1.9-.4 2.5-.8.3-.3.6-.6.8-1 .5-.9.9-2.1.9-3.7 0-2.7-.7-5.4-2.1-7.5C21 5 19.3 4 17.6 4c-1.1 0-2.1.5-3.1 1.3-.7.6-1.3 1.3-1.8 2-.7-.9-1.3-1.5-2-2C9.5 4.3 8.4 4 7.2 4zm10.2 2.1c1.1 0 2.2.8 3 2 1.1 1.7 1.6 4.2 1.6 6.4 0 1.5-.4 2.9-1.8 2.9-.6 0-1-.2-1.7-1-.5-.6-1.3-1.9-2.8-4.4l-.6-1c-.4-.7-.8-1.4-1.3-2l.2-.3C14.8 7 15.8 6.1 17.1 6.1zM6.9 6.6c1.3 0 2.1.8 2.7 1.4.3.3.7.9 1.2 1.6l-1 1.6c-.8 1.2-1.9 3-2.8 4.3-1.2 1.6-1.8 1.8-2.5 1.8-.5 0-1-.2-1.4-.8-.3-.4-.5-1.1-.5-2 0-2.2.6-4.5 1.7-6.1.5-.7 1-1.2 1.5-1.5.4-.2.7-.3 1.1-.3z"/></svg>' };
    const pfI = x => '<span class="lv-pf" role="img" aria-label="' + x.pf + '" title="' + x.pf + '">' + BRAND[x.pf] + '</span>';
    const PT = { MOBILE_APPLICATION: '앱', WEBSITE: '사이트', YOUTUBE_VIDEO: '유튜브 영상', YOUTUBE_CHANNEL: '유튜브 채널', GOOGLE_PRODUCTS: '구글', MOBILE_APP_CATEGORY: '앱' };
    const MP = { facebook: '페이스북', instagram: '인스타', audience_network: '오디언스 네트워크', messenger: '메신저', threads: '스레드' };
    const MPOS = { feed: '피드', instagram_reels: '릴스', facebook_reels: '릴스', story: '스토리', instagram_stories: '스토리', facebook_stories: '스토리', instagram_explore: '탐색', instagram_explore_grid_home: '탐색', marketplace: '마켓', video_feeds: '동영상 피드', search: '검색', an_classic: '앱', rewarded_video: '보상형 영상', instream_video: '인스트림', profile_feed: '프로필' };
    const placeRows = x => x.place.map(r => { const p = String(r[0]).split('::'), app = x.pf === '구글' ? /APP/.test(p[0]) : p[0] === 'audience_network';
      const name = x.pf === '구글' ? (PT[p[0]] ? PT[p[0]] + ' · ' : '') + (p.slice(1).join('::').replace(/^Mobile App:\s*/, '').replace(/\s*\((Google Play|iTunes App Store)\).*$/, '') || '이름 없음') : (MP[p[0]] || p[0]) + ' ' + (MPOS[p[1]] || p[1] || '');
      return x.pf === '구글' ? { name, imp: r[1], clk: r[2], cost: r[3], app } : { name, imp: r[2], clk: r[3], cost: r[1], app }; }).filter(r => r.clk > 0 || r.imp > 0);
    // ── ① 테스트 결론
    const Q = [];
    L.filter(x => !x.fresh).forEach(x => {
      if (x.k === '동영상' && x.now.cpv != null) {
        if (x.cpvT && enough(x, 'cpv')) { const ok = x.now.cpv <= x.cpvT;
          Q.push([ok ? 'up' : 'down', pfI(x) + esc(x.col) + ' 조회 단가, 목표 안인가', ok ? '목표의 ' + pctOf(x.now.cpv, x.cpvT) + ' · 목표 안' : '목표의 ' + pctOf(x.now.cpv, x.cpvT) + ' · 목표 넘음',
            '조회당 ' + fv('cpv', x.now.cpv) + ' · 목표 ' + fv('cpv', x.cpvT) + ' · 조회율 ' + fv('vr', x.now.vr), ok ? '지금 소재 유지' : '타깃·소재 점검']);
        } else { const j = judge(x, 'cpv'); if (j) Q.push([j[1] === 'up' ? 'up' : j[1] === 'down' ? 'down' : 'wait', pfI(x) + esc(x.col) + ' 조회 단가, 직전보다 나은가', j[0] === '비슷' ? '직전과 비슷' : j[0] === '표본 적음' ? '조회가 아직 적어요' : '직전보다 ' + j[0],
          '조회당 ' + fv('cpv', x.now.cpv) + ' · 직전 ' + fv('cpv', x.B.cpv), j[1] === 'down' ? '타깃·소재 점검' : '지금 소재 유지']); }
      }
      const jc = judge(x, 'ctr');
      if (jc && jc[1] === 'lv-chk') {
        const P = placeRows(x), tc = sum(P.map(r => r.clk)), ac = sum(P.filter(r => r.app).map(r => r.clk));
        const ev = '클릭률 ' + fv('ctr', x.now.ctr) + ' · 직전의 ' + (x.now.ctr / x.B.ctr).toFixed(1) + '배';
        if (tc) Q.push([ac / tc >= 0.5 ? 'down' : 'chk', pfI(x) + esc(x.col) + ' 클릭, 진짜 방문인가', '클릭 ' + pct0(ac / tc) + '가 앱에서', ev + ' · 게재 위치 ' + P.length + '곳', ac / tc >= 0.5 ? '앱 게재 위치 빼기' : '사이트 도착은 GA4로 확인']);
        else Q.push(['chk', pfI(x) + esc(x.col) + ' 클릭, 진짜 방문인가', '실수 클릭일 수 있어요', ev, '게재 위치 보고서 확인']);
      }
      if (x.pf === '메타' && x.now.cpl != null) { const j = judge(x, 'cpl');
        Q.push([!j || j[1] === 'mu' ? 'wait' : j[1] === 'up' ? 'up' : 'down', pfI(x) + esc(x.col) + ' 사이트 도착 단가는', !j ? '직전 기록 없음' : j[0] === '비슷' ? '직전과 비슷' : j[0] === '표본 적음' ? '도착이 아직 적어요' : '직전보다 ' + j[0],
          '도착 ' + fmt(x.s.lpv) + '명 · 도착당 ' + fv('cpl', x.now.cpl) + (x.now.arr != null ? ' · 도착률 ' + fv('arr', x.now.arr) : ''), j && j[1] === 'down' ? '타깃·소재 점검' : '지금 설정 유지']); }
      const ag = ageRows(x), jc2 = judge(x, 'ctr');
      // 클릭률이 직전의 3배 넘는 광고는 클릭이 실수일 수 있어 클릭 기준 연령 판단을 하지 않음
      if (ag.rows.length >= 2 && ag.res === 'clk' && jc2 && jc2[1] === 'lv-chk') Q.push(['wait', pfI(x) + esc(x.col) + ' 연령별로 어디가 싼가', '클릭이 의심돼 보류', '클릭 기준이라 실수 클릭이 섞임', '게재 위치 정리 뒤 다시 보기']);
      else if (ag.rows.length >= 2) {
        const ok = ag.rows.filter(r => r[4] >= 20 && r[3] > 0).map(r => [r[0], r[3] / r[4]]).sort((a, b) => a[1] - b[1]);
        if (ok.length >= 2) Q.push(['ref', pfI(x) + esc(x.col) + ' 연령별로 어디가 싼가', ok[0][0] + '세가 가장 쌈', RESN[ag.res] + '당 ' + ok.slice(0, 3).concat(ok.slice(3).filter(r => r[0] === '18~24')).map(r => r[0] + ' ' + fv('cpc', r[1])).join(' · '), '목표 연령 단가와 함께 판단']);
        else Q.push(['wait', pfI(x) + esc(x.col) + ' 연령별로 어디가 싼가', '연령마다 ' + RESN[ag.res] + '가 아직 적어요', RESN[ag.res] + ' 20건 넘는 연령이 2곳 미만', '며칠 더 보고 판단']);
      }
    });
    if (!L.some(x => x.age.length)) Q.push(['need', '연령별 성과', '연령 숫자가 아직 없어요', '구글애즈 스크립트·메타 수집이 다음 기록 때 채움', '—']);
    if (G.length && M.length) { const m = M.find(x => x.now.cpl != null);
      Q.push(['wait', '<span class="lv-pf" role="img" aria-label="구글">' + BRAND.구글 + '</span>구글 · <span class="lv-pf" role="img" aria-label="메타">' + BRAND.메타 + '</span>메타 중 사이트로 더 싸게', 'GA4 연결 전엔 알 수 없어요', (m ? '메타 도착당 ' + fv('cpl', m.now.cpl) + ' · ' : '') + '구글은 도착 수를 못 받음', 'GA4 광고별 방문 연결 뒤 판단']); }
    const conc = '<div class="lv-b"><h3 class="lv-t">테스트 결론</h3><div class="lv-q">' + Q.map(q => '<div class="lv-qi"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="lv-i s-' + q[0] + '">' + ICO[q[0]] + '</svg><div>' +
      '<span class="lv-qq">' + q[1] + '</span><span class="lv-qa"><b class="s-' + q[0] + '">' + q[2] + '</b><em>' + CHIP[q[0]] + '</em></span><span class="lv-qe">' + q[3] + '</span>' +
      (q[4] !== '—' ? '<span class="lv-qd"><b>본 광고에 →</b> ' + q[4] + '</span>' : '') + '</div></div>').join('') + '</div><p class="note">판정은 클릭 100건 · 조회 100건 이상부터</p></div>';
    // ── ② 직전 광고와 비교(발산 막대)
    const VS_M = x => x.pf === '메타' ? ['cpl', 'arr', 'cpc', 'ctr', 'cpm'] : x.k === '동영상' ? ['vr', 'cpv', 'ctr', 'cpc', 'cpm'] : ['cpc', 'ctr', 'cpm'];
    const vsRows = L.filter(x => x.B && !x.fresh).map(x => [x, VS_M(x).map(m => [m, judge(x, m)]).filter(r => r[1])]).filter(r => r[1].length);
    const vs = vsRows.length ? '<div class="lv-b"><h3 class="lv-t">직전 광고와 비교</h3><div class="lv-vs"><div class="lv-vh"><span></span><span><i>← 나빠짐</i><i>좋아짐 →</i></span><span></span></div>' +
      vsRows.map(([x, R]) => '<div class="lv-vg">' + pfI(x) + esc(x.col) + '</div>' + R.map(([m, j]) => {
        const g = j[2], w = g == null ? 0 : Math.max(Math.min(100, Math.abs(g)) / 2, 0.8), cls = j[1] === 'lv-chk' ? 'chk' : j[1] === 'up' ? 'up' : j[1] === 'down' ? 'down' : 'mu';
        return '<div class="lv-vr" title="' + MN[m] + ' ' + fv(m, x.now[m]) + ' · 직전 ' + fv(m, x.B[m]) + '"><span class="lv-vl">' + MN[m] + '</span><span class="lv-tr"><i class="' + cls + (g != null && g < 0 ? ' neg' : '') + '" style="width:' + (g == null ? 0 : w) + '%"></i>' + (g != null && Math.abs(g) > 100 ? '<em>≫</em>' : '') + '</span><b class="' + cls + '">' + j[0] + '</b></div>';
      }).join('')).join('') + '</div><p class="note">가운데 줄 = 직전 · 오른쪽일수록 좋아짐</p></div>' : '';
    // ── ③ 날짜별 쓴 돈(작은 막대 여러 개, 같은 눈금)
    const from = L.map(x => x.from).sort()[0], days = []; for (let d = from < addDays(yd, -6) ? addDays(yd, -6) : from; d <= yd; d = addDays(d, 1)) days.push(d);
    const mx = Math.max(1, ...L.flatMap(x => days.map(d => x.dy[d] ? x.dy[d][0] : 0)), ...L.map(x => x.bud || 0)) * 1.12;
    // 한 줄로(2026-12-06 담당자 「한줄로」): 광고 수만큼 칸을 나눠 한 줄에 둠. 칸 폭은 화면 폭으로 정하고, 좁으면 값은 가장 큰 날·주황 날만, 날짜는 건너뛰며
    const vw = ($('view') && $('view').clientWidth) || 400, wide = window.matchMedia && matchMedia('(min-width: 960px)').matches;
    const colW = Math.max(80, ((wide ? (Math.min(vw, 1240) - 48) / 2 : vw) - 32 - 12 * (L.length - 1)) / L.length);
    const spark = x => { const slot = colW / days.length, dense = slot < 30, vDense = slot < 36, bw = Math.min(24, slot * 0.62), step = Math.ceil(36 / slot), W = slot * days.length, H = 150, top = 22, bot = H - 26, y = v => bot - (bot - top) * v / mx, T = [];
      let s = '<svg class="lv-sp" width="' + Math.round(W) + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(x.col) + ' 날짜별 쓴 돈"><line x1="0" x2="' + W + '" y1="' + bot + '" y2="' + bot + '" class="ax"/>';
      days.forEach((d, i) => { const cx = slot * i + slot / 2, r = x.dy[d], v = r ? r[0] : 0;
        if (v > 0) { const hi = x.bud && v > x.bud * 1.5, h = Math.max(bot - y(v), 2);
          s += '<rect x="' + (cx - bw / 2) + '" y="' + (bot - h) + '" width="' + bw + '" height="' + h + '" rx="3" class="' + (hi ? 'hi' : 'b') + '"><title>' + wd(d) + ' · 쓴 돈 ' + fmt(v) + '원' + (r && r[1] ? ' · 클릭 ' + fmt(r[2]) + ' · 클릭률 ' + (r[2] / r[1] * 100).toFixed(2) + '%' : '') + '</title></rect>';
          if (!vDense || hi || v === Math.max(...days.map(dd => x.dy[dd] ? x.dy[dd][0] : 0))) T.push('<text x="' + Math.min(Math.max(cx, 19), W - 19) + '" y="' + (bot - h - 6) + '" class="v">' + (v >= 1e4 ? (v / 1e4).toFixed(1) + '만' : fmt(v)) + '</text>'); }
        else s += '<text x="' + cx + '" y="' + (bot - 6) + '" class="z">–</text>';
        if (!dense || (days.length - 1 - i) % step === 0) s += '<text x="' + cx + '" y="' + (H - 6) + '" class="d">' + md2(d) + '</text>'; });
      if (x.bud) s += '<line x1="0" x2="' + W + '" y1="' + y(x.bud) + '" y2="' + y(x.bud) + '" class="bud"/>';
      return '<div class="lv-spc"><span>' + pfI(x) + esc(x.col) + '</span>' + s + T.join('') + '</svg></div>'; };
    const spend = days.length ? '<div class="lv-b"><h3 class="lv-t">날짜별 쓴 돈</h3><div class="lv-sps" style="grid-template-columns:repeat(' + L.length + ',minmax(0,1fr))">' + L.map(spark).join('') + '</div><p class="note">점선 = 하루 예산 · 주황 = 예산의 1.5배 넘음</p></div>' : '';
    // ④ 소재별 조회당 비용(영상 2개 이상인 동영상 광고) — 점선 = 입찰 목표, 없으면 직전
    const vidBlk = L.filter(x => x.vids.length >= 2).map(x => {
      const ttl = {}; x.vids.forEach(r => { ttl[r[2]] = (ttl[r[2]] || 0) + 1; });
      const R = x.vids.map(r => { const it = D.items.find(i => i.c === '유튜브' && (i.u || '').indexOf(r[1]) >= 0);
        return { id: r[1], name: ttl[r[2]] > 1 && it ? (it.l > 0 ? Math.round(it.l) + '초 · ' : '') + md2(it.d) + ' 올림' : (r[2] || r[1]), imp: r[3], vw: r[4], cost: r[5], cpv: r[4] ? r[5] / r[4] : null }; }).filter(r => r.cpv != null).sort((a, b) => a.cpv - b.cpv);
      const ref = x.cpvT || (x.B && x.B.cpv) || null, top = Math.max(ref || 0, ...R.map(r => r.cpv)) * 1.1;
      return '<div class="lv-hb"><span class="lv-hs">' + pfI(x) + esc(x.col) + '</span>' + R.map(r => '<div class="lv-h"><div class="lv-hl"><span>' + esc(r.name) + ' <a href="https://www.youtube.com/watch?v=' + esc(r.id) + '" target="_blank" rel="noopener">영상 보기</a></span><b>' + fv('cpv', r.cpv) + '</b></div>' +
        '<span class="lv-tr lv-tl"><i class="mu" style="width:' + (r.cpv / top * 100) + '%"></i>' + (ref ? '<u style="left:' + (ref / top * 100) + '%"></u>' : '') + '</span><span class="lv-hn">노출 ' + fmt(r.imp) + ' · 조회 ' + fmt(r.vw) + ' · 조회율 ' + (r.imp ? (r.vw / r.imp * 100).toFixed(1) + '%' : '–') + '</span></div>').join('') +
        '<p class="note">점선 = ' + (x.cpvT ? '입찰 목표 ' + fv('cpv', x.cpvT) : '직전 ' + fv('cpv', ref)) + ' · 우열은 참고만</p></div>';
    }).join('');
    const vids = vidBlk ? '<div class="lv-b"><h3 class="lv-t">소재별 조회당 비용</h3>' + vidBlk + '</div>' : '';
    // ⑤ 연령별 결과당 비용(가장 싼 연령 파랑, 결과 20건 미만은 「적음」)
    const ageBlk = L.filter(x => x.age.length).map(x => { const ag = ageRows(x); if (!ag.rows.length) return '';
      const R = ag.rows.map(r => ({ k: r[0], imp: r[1], n: r[4], cost: r[3], u: r[4] >= 20 ? r[3] / r[4] : null })), ok = R.filter(r => r.u != null), mn = ok.length ? Math.min(...ok.map(r => r.u)) : null, top = Math.max(1, ...ok.map(r => r.u)) * 1.1;
      return '<div class="lv-hb"><span class="lv-hs">' + pfI(x) + esc(x.col) + ' · ' + RESN[ag.res] + '당 비용</span>' + R.map(r => '<div class="lv-vr lv-ar" title="' + r.k + ' · 노출 ' + fmt(r.imp) + ' · ' + RESN[ag.res] + ' ' + fmt(r.n) + ' · 쓴 돈 ' + fmt(Math.round(r.cost)) + '원"><span class="lv-vl">' + r.k + '</span><span class="lv-tr lv-tl"><i class="' + (r.u === mn && ok.length > 1 ? 'up' : 'mu') + '" style="width:' + (r.u == null ? 0 : r.u / top * 100) + '%"></i></span><b class="' + (r.u == null ? 'mu' : r.u === mn && ok.length > 1 ? 'up' : '') + '">' + (r.u == null ? '적음' : fv('cpc', r.u)) + '</b></div>').join('') + '</div>';
    }).join('');
    const ages = ageBlk ? '<div class="lv-b"><h3 class="lv-t">연령별</h3>' + ageBlk + '<p class="note">파랑 = 가장 쌈 · 20건 미만은 적음</p></div>' : '';
    // ⑥ 클릭 많은 게재 위치 5곳(클릭 몫 막대)
    const plBlk = L.filter(x => x.place.length).map(x => { const P = placeRows(x).sort((a, b) => b.clk - a.clk || b.imp - a.imp), tc = sum(P.map(r => r.clk)); if (tc < 100) return ''; // 클릭 100건 미만은 몫이 흔들려 안 보임
      const ac = sum(P.filter(r => r.app).map(r => r.clk));
      return '<div class="lv-hb"><span class="lv-hs">' + pfI(x) + esc(x.col) + ' · 앱 클릭 ' + pct0(ac / tc) + '</span>' + P.slice(0, 5).map(r => '<div class="lv-vr lv-pr" title="' + esc(r.name) + ' · 노출 ' + fmt(r.imp) + ' · 클릭 ' + fmt(r.clk) + ' · 쓴 돈 ' + fmt(Math.round(r.cost)) + '원"><span class="lv-vl">' + esc(r.name) + '</span><span class="lv-tr lv-tl"><i class="' + (r.app ? 'down' : 'mu') + '" style="width:' + (r.clk / tc * 100) + '%"></i></span><b>' + pct0(r.clk / tc) + '</b></div>').join('') + '</div>';
    }).join('');
    const places = plBlk ? '<div class="lv-b"><h3 class="lv-t">클릭 많은 게재 위치</h3>' + plBlk + '<p class="note">막대 = 클릭 몫 · 주황 = 앱</p></div>' : '';
    // ⑦ 광고별 숫자 표(값이 하나도 없는 줄은 뺌)
    const cell = (v, s, sc) => '<td class="n"><b>' + v + '</b>' + (s ? '<span class="lv-s' + (sc && sc !== 'mu' ? ' ' + sc : '') + '">' + s + '</span>' : '') + '</td>';
    const dash = '<td class="n mu">–</td>';
    const mrow = m => L.map(x => { if (x.fresh || x.now[m] == null) return dash; const j = judge(x, m);
      if (m === 'cpv' && x.cpvT) return cell(fv(m, x.now[m]), '목표의 ' + pctOf(x.now[m], x.cpvT), x.now[m] <= x.cpvT ? 'up' : 'down');
      return cell(fv(m, x.now[m]), j ? j[0] : '', j ? j[1] : ''); });
    const num = (f) => L.map(x => { const v = x.fresh ? null : f(x); return v == null ? dash : '<td class="n">' + v + '</td>'; });
    const R = [];
    R.push(['g', '돈']);
    R.push(['기간', L.map(x => { const n = x.to ? daysBetween(x.from, x.to) + 1 : null, k = daysBetween(x.from, td) + 1;
      return x.to && x.to < td ? cell('끝남', wd(x.to) + ' 끝') : cell(n ? Math.min(k, n) + '/' + n + '일째' : k + '일째', x.to ? wd(x.to) + ' 끝' : x.pf === '구글' ? '종료일 없음' : ''); })]);
    R.push(['쓴 돈', L.map(x => { if (x.fresh) return cell('집행 전', x.from === td ? '숫자는 내일 아침' : '집행 기록 없음');
      const last = x.to && x.to < yd ? x.to : yd, dd = Math.max(daysBetween(x.from, last) + 1, 1);
      return cell(wonF(x.s.cost), x.bud ? '예산의 ' + pct0(x.s.cost / (x.bud * dd)) : '예산 없음'); })]);
    R.push(['끝날 때', L.map(x => { if (x.to && x.to <= yd) return cell(wonF(x.s.cost), '확정'); if (!x.bud || !x.to) return dash;
      return cell('약 ' + wonL(x.s.cost + x.bud * Math.max(daysBetween(yd, x.to), 0)), '하루 예산대로'); })]);
    R.push(['g', '보인 정도']);
    R.push(['노출', num(x => fmt(x.s.imp))]);
    R.push(['본 사람', num(x => x.s.reach ? fmt(x.s.reach) + '명' : null)]);
    R.push(['1인당 노출', L.map(x => x.fresh || x.now.freq == null ? dash : cell(fv('freq', x.now.freq), x.B && x.B.freq ? '직전 ' + fv('freq', x.B.freq) : ''))]);
    R.push([MN.cpm, mrow('cpm')]);
    R.push(['g', '영상 조회']);
    R.push(['조회', num(x => x.s.vw ? fmt(x.s.vw) : null)]); R.push([MN.vr, mrow('vr')]); R.push([MN.cpv, mrow('cpv')]);
    R.push(['g', '클릭']);
    R.push(['클릭', num(x => fmt(x.s.clk))]); R.push([MN.ctr, mrow('ctr')]); R.push([MN.cpc, mrow('cpc')]);
    R.push(['g', '사이트 도착']);
    R.push(['도착', num(x => x.s.lpv != null ? fmt(x.s.lpv) + '명' : null)]); R.push([MN.arr, mrow('arr')]); R.push([MN.cpl, mrow('cpl')]);
    // 값이 하나도 없는 줄 · 줄이 없는 묶음 빼기
    const R2 = R.filter(r => r[0] === 'g' || r[1].some(c => c !== dash)).filter((r, i, a) => r[0] !== 'g' || (a[i + 1] && a[i + 1][0] !== 'g'));
    const tbl = '<div class="lv-b lv-full"><h3 class="lv-t">광고별 숫자</h3><div class="lv-w"><table class="lvt" style="min-width:' + (88 + L.length * 104) + 'px"><thead><tr><th></th>' + L.map(x => '<th class="n" title="' + esc(x.n) + '">' + pfI(x) + esc(x.col) + '</th>').join('') + '</tr></thead><tbody>' +
      R2.map(r => r[0] === 'g' ? '<tr class="lv-g"><th colspan="' + (L.length + 1) + '">' + r[1] + '</th></tr>' : '<tr><th>' + r[0] + '</th>' + r[1].join('') + '</tr>').join('') + '</tbody></table></div>' +
      '<p class="note">비교 = 직전 광고' + (M.length ? ' · 메타 1달러 = ' + fmt((A && A.fx) || KRW_PER_USD) + '원' : '') + '</p></div>';
    LIVE_CH = null;
    // ⓪ 맨 위 요약(2026-12-06 담당자 「이것도 시각화해」): 쓴 돈을 광고별로 쌓은 막대 + 끝날 때까지 남은 예상 몫 + 기간 칸
    const spent = sum(L.map(x => x.s.cost));
    const fcOf = x => x.to && x.to <= yd ? x.s.cost : x.bud && x.to ? x.s.cost + x.bud * Math.max(daysBetween(yd, x.to), 0) : x.s.cost;
    const hasFc = L.some(x => x.bud && x.to && x.to > yd), fc = sum(L.map(fcOf)), scale = Math.max(fc, spent, 1);
    const SH = [1, .72, .5, .36, .26], wonM = v => v < 1e5 ? (Math.round(v / 1e3) / 10) + '만원' : wonL(v);
    const segs = L.filter(x => x.s.cost > 0).map((x, i) => '<i style="width:' + (x.s.cost / scale * 100) + '%;opacity:' + SH[Math.min(i, SH.length - 1)] + '" title="' + x.pf + ' ' + esc(x.col) + ' ' + fmt(Math.round(x.s.cost)) + '원"></i>').join('') +
      (hasFc && fc > spent ? '<i class="rest" style="width:' + ((fc - spent) / scale * 100) + '%" title="끝날 때까지 더 쓸 예상 ' + wonL(fc - spent) + '"></i>' : '');
    const legend = L.filter(x => x.s.cost > 0).map((x, i) => '<span><i style="opacity:' + SH[Math.min(i, SH.length - 1)] + '"></i>' + pfI(x) + esc(x.col) + ' <b>' + wonM(x.s.cost) + '</b>' + (x.to && x.to < td ? ' <em>끝남</em>' : '') + '</span>').join('') +
      (hasFc && fc > spent ? '<span><i class="rest"></i>더 쓸 예상 <b>' + wonM(fc - spent) + '</b></span>' : '');
    const tF = L.map(x => x.from).sort()[0], tT = L.map(x => x.to).filter(Boolean).sort().pop() || '';
    let dayRow = '';
    if (tT && tF) { const n = daysBetween(tF, tT) + 1, k = Math.min(daysBetween(tF, td) + 1, n);
      if (n <= 45) { let cells = ''; for (let i = 0; i < n; i++) { const d = addDays(tF, i); cells += '<i class="' + (d <= yd ? 'on' : d === td ? 'now' : '') + '" title="' + wd(d) + '"></i>'; }
        dayRow = '<div class="lv-days"><span>' + k + '/' + n + '일째</span><span class="lv-dc">' + cells + '</span><span>' + wd(tT) + ' 끝</span></div>'; } }
    const head = spent ? '<div class="lv-sum"><div class="lv-sn"><div><b>' + wonL(spent) + '</b><span>어제까지 쓴 돈</span></div>' + (hasFc ? '<div class="r"><b>약 ' + wonL(fc) + '</b><span>끝날 때 예상</span></div>' : '') + '</div>' +
      '<div class="lv-sb" role="img" aria-label="광고별 쓴 돈">' + segs + '</div><div class="lv-lg">' + legend + '</div>' + dayRow + '</div>' : '';
    return '<section class="sec"><div class="sh"><div><h2>지금 집행 중</h2><p>광고 ' + L.length + '개</p></div></div>' + head + '<div class="lv-grid">' + conc + vs + spend + vids + ages + places + tbl + '</div></section><div class="gap"></div>';
  }
  let LIVE_CH = null;
  function drawLive() {
    const C = LIVE_CH; if (!C) return;
    $('view').querySelectorAll('[data-lm]').forEach(b => b.addEventListener('click', () => { S.liveM = b.dataset.lm; viewAds(); }));
    const m = C.m, val = (r, k) => { if (!r) return null; const cost = r[2], imp = r[3], clk = r[4]; return k === 'cost' ? cost : k === 'cpm' ? (imp ? cost / imp * 1000 : null) : k === 'cpc' ? (clk ? cost / clk : null) : (imp ? clk / imp : null); };
    C.cards.forEach(c => {
      if (!$(c.id)) return;
      const col = c.x.pf === '메타' ? css('--ch-ig') : css('--jj');
      const data = c.days.map(d => d > C.yd ? null : m === 'cost' ? (val(c.v[d], 'cost') || 0) : val(c.v[d], m));
      const ref = m === 'cost' ? c.x.bud : c.B ? c.B[m] : null;
      const ds = [m === 'cost'
        ? { type: 'bar', label: '쓴 돈', data, backgroundColor: col, borderRadius: 4, borderSkipped: 'bottom', barPercentage: 0.9, categoryPercentage: 0.8, maxBarThickness: 28 }
        : { type: 'line', label: '그날', data, borderColor: col, backgroundColor: col, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, spanGaps: false, tension: 0 }];
      if (ref) ds.push({ type: 'line', label: m === 'cost' ? '하루 예산' : '직전', data: c.days.map(() => ref), borderColor: css('--sub'), borderWidth: 2, borderDash: [5, 4], pointRadius: 0, pointHoverRadius: 0 });
      const top = Math.max(ref || 0, ...data.filter(v => v != null)) * 1.15 || 1;
      draw(c.id, { type: 'bar', data: { labels: c.days.map(C.wd), datasets: ds },
        options: chartOpts({ interaction: { mode: 'index', intersect: false }, layout: { padding: { top: 8 } },
          plugins: { tooltip: { filter: t => t.raw != null, callbacks: { label: t => t.dataset.label + ' ' + C.fv(m, t.raw) } } },
          scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 4, font: { size: 13 } } }, y: { display: true, min: 0, suggestedMax: top, grid: { color: css('--line') }, ticks: { maxTicksLimit: 3, font: { size: 13 }, callback: v => m === 'ctr' ? (v * 100).toFixed(1) + '%' : axK(v) } } } }) });
    });
  }
  const usd = v => v == null || isNaN(v) ? '–' : '$' + (Math.abs(v) >= 100 ? fmt(Math.round(v)) : (+v).toFixed(2));
  const fxNote = () => D.ads.meta.some(c => c.usd != null) ? ' · 달러 집행분은 1달러 = ' + fmt((D.ads && D.ads.fx) || KRW_PER_USD) + '원으로 환산' : '';
  // 월별 집행: 이중 축 대신 x축을 같이 쓰는 막대 차트 두 개(위 광고비 · 아래 노출). 36달이 넘으면 분기로 묶음
  const adPairHtml = (a, b) => '<div class="chart" style="height:180px"><canvas id="' + a + '"></canvas></div><div class="chart" style="height:150px;margin-top:8px"><canvas id="' + b + '"></canvas></div>';
  function adBuckets(months, cost, imp) {
    if (months.length <= 36) return { labs: months.map(k => k.slice(2, 4) + '.' + k.slice(5, 7)), c: months.map(k => cost[k] || 0), i: months.map(k => imp[k] || 0), unit: '월' };
    const q = k => k.slice(0, 4) + '-Q' + Math.ceil(+k.slice(5, 7) / 3), ks = uniq(months.map(q));
    const agg = o => ks.map(x => sum(months.filter(k => q(k) === x).map(k => o[k] || 0)));
    return { labs: ks.map(x => x.slice(2, 4) + '년 ' + x.slice(6) + '분기'), c: agg(cost), i: agg(imp), unit: '분기' };
  }
  // 축 눈금용 짧은 숫자(쉼표 없이): 6000만 · 1.2억
  const axK = v => Math.abs(v) >= 1e8 ? (v / 1e8).toFixed(1).replace(/\.0$/, '') + '억' : Math.abs(v) >= 1e4 ? Math.round(v / 1e4) + '만' : fmt(v);
  function drawAdPair(a, b, B, costF) {
    const xOpt = show => ({ ticks: { display: show, maxTicksLimit: 8, maxRotation: 0, autoSkip: true, font: { size: 14 } }, grid: { display: false } });
    const yOpt = (f, n) => ({ display: true, position: 'left', grid: { color: css('--line') }, ticks: { callback: f, maxTicksLimit: n, font: { size: 14 } }, afterFit: s => { s.width = 64; } });
    const ttl = t => ({ display: true, text: t, align: 'start', color: css('--sub'), font: { size: 14, weight: '700' }, padding: { bottom: 12 } });
    const hov = { interaction: { mode: 'index', intersect: false } };
    draw(a, { type: 'bar', data: { labels: B.labs, datasets: [{ label: '광고비', data: B.c, backgroundColor: css('--ad'), borderColor: css('--jj'), borderWidth: 1, borderRadius: 3, barPercentage: 1, categoryPercentage: 0.9 }] },
      options: chartOpts(Object.assign({}, hov, { layout: { padding: { top: 22 } }, plugins: { title: ttl(B.unit + '별 광고비'), tooltip: { callbacks: { label: c => '광고비 ' + (B.money ? B.money(c.raw) : costF(c.raw)) } } }, scales: { x: xOpt(false), y: yOpt(costF, 4) } })) });
    draw(b, { type: 'bar', data: { labels: B.labs, datasets: [{ label: '노출', data: B.i, backgroundColor: css('--jj'), borderRadius: 3, barPercentage: 1, categoryPercentage: 0.9 }] },
      options: chartOpts(Object.assign({}, hov, { layout: { padding: { top: 22 } }, plugins: { title: ttl(B.unit + '별 노출'), tooltip: { callbacks: { label: c => '노출 ' + fmtK(c.raw) + '회' } } }, scales: { x: xOpt(true), y: yOpt(axK, 3) } })) });
  }
  const META_RT = { post_engagement: '게시물 참여', link_click: '링크 클릭', visit_instagram_profile: '프로필 방문', video_view: '영상 조회', landing_page_view: '랜딩 페이지 조회', reach: '도달' };
  function viewMeta(seg) {
    const M = D.ads.meta;
    const yr = c => /^\d{4}/.test(c.end) ? c.end.slice(0, 4) : D.updated.slice(0, 4);
    const years = [...new Set(M.map(yr))].sort().reverse();
    if (!S.adYear || (S.adYear !== 'all' && !years.includes(S.adYear))) S.adYear = 'all';
    const camps = M.filter(c => S.adYear === 'all' || yr(c) === S.adYear);
    const T = { spend: sum(camps.map(c => c.spend)), imp: sum(camps.map(c => c.imp)), reach: sum(camps.map(c => c.reach)), clk: sum(camps.map(c => c.clk)) };
    const paid = camps.filter(c => c.spend > 0);
    const posts = [...new Set(camps.flatMap(c => c.posts || []))];
    const ends = M.map(c => c.end).filter(e => /^\d{4}/.test(e)).sort();
    const yChips = '<div class="chips">' + ['all'].concat(years).map(y => '<button class="chip" type="button" data-y="' + y + '" aria-pressed="' + (S.adYear === y) + '">' + (y === 'all' ? '전체' : y + '년') + '</button>').join('') + '</div>';
    const mk = c => /^\d{4}-\d{2}/.test(c.end) ? c.end.slice(0, 7) : D.updated.slice(0, 7);
    // API 캠페인은 mo(월별 [YYYY-MM, 지출, 노출])로 실제 집행한 달에, 수동 보고서 캠페인은 종료월에
    const ks = camps.flatMap(c => c.mo && c.mo.length ? c.mo.map(x => x[0]) : [mk(c)]).sort();
    const months = []; if (ks.length) { let m = ks[0] + '-01'; while (m.slice(0, 7) <= ks[ks.length - 1]) { months.push(m.slice(0, 7)); m = monthStart(m, 1); } }
    const ms = {}, mi = {}; camps.forEach(c => (c.mo && c.mo.length ? c.mo : [[mk(c), c.spend, c.imp]]).forEach(([k, s, i]) => { ms[k] = (ms[k] || 0) + (s || 0); mi[k] = (mi[k] || 0) + (i || 0); }));
    const MB = Object.assign(adBuckets(months, ms, mi), { money: wonF });
    // 도달·클릭은 달별 값이 없어 캠페인 합을 마지막 집행 달에(2026-10-25 「다른 데도 그래프」)
    const mr = {}, mcl = {}; camps.forEach(c => { const k = c.mo && c.mo.length ? c.mo.map(x => x[0]).sort().pop() : mk(c); mr[k] = (mr[k] || 0) + (c.reach || 0); mcl[k] = (mcl[k] || 0) + (c.clk || 0); });
    const MR = adBuckets(months, mr, mcl);
    let html = seg + '<section class="sec"><div class="sh"><div><h2>광고 성과</h2><p>메타 광고 관리자 · 캠페인 종료일 ' + dot(ends[0]) + ' ~ ' + dot(ends[ends.length - 1]) + (M.some(c => !/^\d{4}/.test(c.end)) ? ' · 진행 중 포함' : '') + ' · 원화 기준' + fxNote() + '</p></div></div>' +
      (M.some(c => c.api)
        ? '<div class="callout">메타 광고 API로 <b>매일 자동</b>으로 받아요(어제까지). 월별 추이는 <b>실제로 집행한 달</b>에 나눠 넣었어요' + (M.some(c => !c.api) ? ' · API 이전 캠페인은 종료월 기준이에요' : '') + '.<small>도달은 캠페인 전체 기간 값이에요. 날짜별 도달은 같은 사람이 겹쳐서 더할 수 없어요.</small></div>'
        : '<div class="callout">보고서는 캠페인별 <b>전체 기간 합계</b>라서 월별 추이는 <b>종료월</b> 기준으로 묶었어요.<small>새 보고서는 광고 관리자에서 같은 형식으로 내보내 스냅샷 시트 「메타 광고」 탭에 붙여넣으면 다음 갱신 때 반영돼요.</small></div>') +
      yChips +
      // 정사각형 KPI 4장 + 바닥 스파크라인(월별) · 설명은 한 줄, 나머지 단가는 아래 칩
      '<div class="kpi-row n4">' +
        kpiTile('광고비', wonL(T.spend), '집행 캠페인 ' + paid.length + '개', '', spark(MB.c, MB.unit + '별 광고비')) +
        kpiTile('노출', fmtK(T.imp), '1천 회당 ' + wonF(T.imp ? T.spend / T.imp * 1000 : null), '', spark(MB.i, MB.unit + '별 노출')) +
        kpiTile('<span title="캠페인끼리 겹치는 사람도 따로 셌어요">도달 · 캠페인 합</span>', fmtK(T.reach), '캠페인별 도달의 합', '', spark(MR.c, MR.unit + '별 도달 · 캠페인 마지막 달 기준')) +
        kpiTile('링크 클릭', fmtK(T.clk), '클릭률 ' + pct(T.imp ? T.clk / T.imp : null), '', spark(MR.i, MR.unit + '별 링크 클릭 · 캠페인 마지막 달 기준')) +
      '</div><div class="chips ad-chips"><span class="chip" aria-pressed="true">클릭당 ' + wonF(T.clk ? T.spend / T.clk : null) + '</span></div></section>';
    html += secOpen('월별 집행', (M.some(c => c.api) ? '집행한 달 기준' : '종료월 기준') + ' · 위는 광고비, 아래는 노출 · 같은 ' + (MB.unit === '월' ? '달' : '분기') + '끼리 위아래로 맞춰 봐요') + adPairHtml('mChart', 'mChart2') + secClose;
    const sk = S.mSort || 'spend';
    const rows = camps.map(c => ({ c, ctr: c.imp ? (c.clk || 0) / c.imp : null, cpc: c.clk ? c.spend / c.clk : null, views: sum((c.posts || []).map(it => val(it, 0))) }));
    const key = { spend: r => r.c.spend || 0, imp: r => r.c.imp || 0, reach: r => r.c.reach || 0, clk: r => r.c.clk || 0, ctr: r => r.ctr || 0, cpc: r => -(r.cpc || 1e12), end: r => r.c.end }[sk];
    rows.sort((a, b) => { const x = key(a), y = key(b); return x < y ? 1 : x > y ? -1 : 0; });
    const th = (k, l) => '<th class="n"' + ariaSort(sk === k && 'desc') + '><button type="button" data-ms="' + k + '"' + (sk === k ? ' data-dir="desc"' : '') + '>' + l + '</button></th>';
    const st = c => ({ completed: '완료', inactive: '중지', archived: '보관', active: '진행 중' })[c.st] || c.st || '';
    // 휴대폰은 표 대신 카드 목록(구글애즈와 같은 모양) — 표에서는 상태 칩이 옆 칸 날짜를 덮었음(2026-10-20)
    const mob = window.matchMedia && matchMedia('(max-width:760px)').matches;
    const mTag = r => { const n = (r.c.posts || []).length; return manTag(r.c) + (n ? '<span class="tag p-own">게시물 ' + n + '개 연결</span>' : /^Instagram 게시물/.test(r.c.n) ? '<span class="tag">게시물 데이터 없음</span>' : '<span class="tag">별도 광고</span>') + ' <span class="tag">' + esc(st(r.c)) + '</span>'; };
    const mOpen = r => (r.c.posts || []).length ? '<ol class="rank" id="mPosts">' + rankRows(r.c.posts, { right: it => '조회 <span class="num">' + fmtK(val(it, 0)) + '</span>' }) + '</ol>' : '<p class="note">' + (/^Instagram 게시물/.test(r.c.n) ? '이 게시물은 대시보드 수집 기간(2024년~) 밖이거나 캡션이 바뀌어 찾지 못했어요.' : '게시물 홍보가 아닌 별도 광고예요.') + '</p>';
    // 2026-10-25 「가독성 있고 깔끔하게」: 윗줄 = 캠페인 이름 + 광고비, 아랫줄 = 끝난 날 · 연결(줄마다 표시 하나) + 오른쪽 도달·클릭률(없는 값은 뺌). 「완료」는 기본값이라 안 씀, 진행 중만 표시
    const mLine = r => { const n = (r.c.posts || []).length, live = r.c.st === 'active';
      const m = [(/^\d{4}/.test(r.c.end) ? (live ? '진행 중' : dot(r.c.end) + ' 끝') : esc(r.c.end)), n ? '<b class="up">게시물 ' + n + '</b>' : /^Instagram 게시물/.test(r.c.n) ? '게시물 못 찾음' : '별도 광고', r.c.manual ? '합계 입력' : ''].filter(Boolean).join(' · ');
      const x = r.c.reach ? '도달 ' + fmtK(r.c.reach) : '', tip = [r.ctr != null && r.c.clk ? '클릭률 ' + pct(r.ctr) : '', r.c.usd != null ? usd(r.c.usd) + ' 환산' : ''].filter(Boolean).join(' · ');
      return hmRow({ tag: 'li', cls: 'hm-rk' + (S.adOpen === r.c.n ? ' on' : ''), attr: 'tabindex="0" data-mi="' + rows.indexOf(r) + '"', t: esc(metaLabel(r.c.n)), v: won(r.c.spend), m, r: x, tip }); };
    if (mob) html += secOpen('캠페인별 성과', '광고비 많은 순 · 누르면 홍보한 게시물') + '<ol class="hm-list adl" id="mTblM">' + rows.map(r => mLine(r) + (S.adOpen === r.c.n ? '<li class="adc-open">' + mOpen(r) + '</li>' : '')).join('') + '</ol>' + secClose;
    else html += secOpen('캠페인별 성과', '이름을 누르면 홍보한 인스타 게시물이 펼쳐져요') +
      '<div class="tw"><table class="tbl" id="mTbl"><thead><tr><th>캠페인</th><th>종료</th>' + th('spend', '광고비') + th('imp', '노출') + th('reach', '도달') + th('clk', '링크 클릭') + th('ctr', '클릭률') + th('cpc', '클릭당') + '<th>목표 결과</th></tr></thead><tbody>' +
      rows.map((r, i) => { const n = (r.c.posts || []).length; return '<tr class="click' + (S.adOpen === r.c.n ? ' on' : '') + '" data-mi="' + i + '"><td><div class="ellip" style="max-width:300px"><b>' + esc(metaLabel(r.c.n)) + '</b></div>' + manTag(r.c) + (n ? '<span class="tag p-own">게시물 ' + n + '개 연결</span>' : /^Instagram 게시물/.test(r.c.n) ? '<span class="tag">게시물 데이터 없음</span>' : '<span class="tag">별도 광고</span>') + ' <span class="tag">' + esc(st(r.c)) + '</span></td><td>' + (/^\d{4}/.test(r.c.end) ? dot(r.c.end) : esc(r.c.end)) + '</td><td class="n"' + (r.c.usd != null ? ' title="' + usd(r.c.usd) + ' 환산"' : '') + '>' + won(r.c.spend) + '</td><td class="n">' + fmtK(r.c.imp) + '</td><td class="n">' + fmtK(r.c.reach) + '</td><td class="n">' + fmtK(r.c.clk) + '</td><td class="n">' + pct(r.ctr) + '</td><td class="n">' + wonF(r.cpc) + '</td><td>' + (r.c.res != null ? fmt(r.c.res) + ' ' + esc(META_RT[r.c.rt] || r.c.rt || '') : '–') + '</td></tr>' +
        (S.adOpen === r.c.n ? '<tr><td colspan="9" style="padding:0 0 10px;white-space:normal">' + (n ? '<ol class="rank" id="mPosts">' + rankRows(r.c.posts, { right: it => '조회 <span class="num">' + fmtK(val(it, 0)) + '</span>' }) + '</ol>' : '<p class="note">' + (/^Instagram 게시물/.test(r.c.n) ? '이 게시물은 대시보드 수집 기간(2024년~) 밖이거나 캡션이 바뀌어 찾지 못했어요.' : '게시물 홍보가 아닌 별도 광고예요.') + '</p>') + '</td></tr>' : ''); }).join('') +
      '</tbody></table></div><p class="note">캠페인 이름(게시물 캡션 앞부분)으로 인스타 게시물을 찾아 연결했어요. 연결된 게시물은 「광고」 표시가 붙고 평소 계산에서 빠져요 · 상단 버튼이 「광고 제외」일 때는 목록·합계에서도 빠져요.</p>' + secClose;
    if (posts.length) {
      const top = posts.slice().sort((a, b) => (val(b, 0) || 0) - (val(a, 0) || 0)).slice(0, 15);
      html += secOpen('광고한 인스타 게시물', '메타 광고로 홍보한 게시물 · 조회 많은 순') + '<ol class="rank" id="mTop">' + rankRows(top, { rank: 1, top: it => '조회 ' + fmtK(val(it, 0)), right: it => '좋아요 ' + fmt(val(it, 1)) }) + '</ol>' + secClose;
      $('view').innerHTML = html; wireRank($('mTop'), top);
    } else $('view').innerHTML = html;
    $('view').querySelectorAll('[data-y]').forEach(b => b.addEventListener('click', () => { S.adYear = b.dataset.y; S.adOpen = null; viewAds(); }));
    $('view').querySelectorAll('[data-ms]').forEach(b => b.addEventListener('click', () => { S.mSort = b.dataset.ms; viewAds(); }));
    $('view').querySelectorAll('#mTbl tr[data-mi], #mTblM li[data-mi]').forEach(tr => tr.addEventListener('click', () => { const n = rows[+tr.dataset.mi].c.n; S.adOpen = S.adOpen === n ? null : n; viewAds(); }));
    if (S.adOpen && $('mPosts')) { const r = rows.find(x => x.c.n === S.adOpen); if (r) wireRank($('mPosts'), r.c.posts); }
    drawAdPair('mChart', 'mChart2', MB, axK);
  }
  function viewGoogle(seg) {
    const A = D.ads;
    const years = [...new Set(A.camps.flatMap(c => [c.from.slice(0, 4), c.to.slice(0, 4)]))].sort().reverse();
    if (!S.adYear || (S.adYear !== 'all' && !years.includes(S.adYear))) S.adYear = 'all';
    const from = S.adYear === 'all' ? '2000-01-01' : S.adYear + '-01-01', to = S.adYear === 'all' ? '2999-12-31' : S.adYear + '-12-31';
    const camps = A.camps.filter(c => c.from <= to && c.to >= from);
    const tot = adStats(camps, from, to);
    const vids = D.items.filter(it => it.ad && it.ad.k && it.ad.k.length && camps.some(c => it.ad.k.includes(c.n)));
    const vv = sum(vids.map(it => val(it, 0)));
    const YTc = covFrom('유튜브') || '2000-01-01';
    const lcamps = camps.filter(c => c.videos && c.videos.length && c.from >= YTc);
    const linkedCost = adStats(lcamps, from, to).cost;
    const lv = sum(D.items.filter(it => it.ad && it.ad.k && lcamps.some(c => it.ad.k.includes(c.n))).map(it => val(it, 0)));
    const stale = A.end && daysBetween(A.end, D.updated) > 14;
    const daily = (A.camps || []).filter(c => !c.manual).map(c => c.to).sort().pop() || '';
    const manual = (A.camps || []).filter(c => c.manual);
    const yChips = '<div class="chips">' + ['all'].concat(years).map(y => '<button class="chip" type="button" data-y="' + y + '" aria-pressed="' + (S.adYear === y) + '">' + (y === 'all' ? '전체' : y + '년') + '</button>').join('') + '</div>';
    // 월별 값(KPI 스파크라인 · 월별 집행 차트에 같이 씀)
    const months = [], rr = adRows();
    const first = S.adYear === 'all' ? A.camps[0].from.slice(0, 7) : S.adYear + '-01';
    const last = S.adYear === 'all' ? A.end.slice(0, 7) : (S.adYear + '-12' > A.end.slice(0, 7) ? A.end.slice(0, 7) : S.adYear + '-12');
    for (let m = first + '-01'; m.slice(0, 7) <= last; m = monthStart(m, 1)) months.push(m.slice(0, 7));
    const mc = {}, mi = {}, mk2 = {};
    rr.forEach(r => { const k = r[1].slice(0, 7); mc[k] = (mc[k] || 0) + r[2]; mi[k] = (mi[k] || 0) + r[3]; mk2[k] = (mk2[k] || 0) + (r[4] || 0); });
    if (!rr.length) (A.daily || []).forEach(x => { const k = x[0].slice(0, 7); mc[k] = (mc[k] || 0) + x[1]; mi[k] = (mi[k] || 0) + x[2]; });
    const GB = Object.assign(adBuckets(months, mc, mi), { money: wonF }), GK = adBuckets(months, mk2, mi);
    let html = seg + '<section class="sec"><div class="sh"><div><h2>광고 성과</h2><p>구글애즈 계정 전체 · ' + dot(A.camps[0].from) + ' ~ ' + dot(A.end) + '</p></div></div>' +
      '<dl class="defs"><div><dt>범위</dt><dd>동영상 · 디스플레이 광고</dd></div><div><dt>계정</dt><dd>구글애즈 계정 전체 · 메타는 인스타그램 탭</dd></div></dl>' +
      (manual.length ? '<div class="callout">일별 리포트는 <b>' + dot(daily) + '</b>까지예요. 그 뒤 광고 ' + manual.length + '개는 결과 보고 수치를 <b>캠페인 합계</b>로 넣었어요(「광고 추가 입력」 탭).<small>합계 입력분은 월별 그래프에서 종료월에 모여 보여요. 스냅샷 시트 「구글애즈 리포트」 탭에 일별 보고서를 붙여 넣으면 같은 캠페인은 자동으로 일별 값으로 바뀌어요.</small></div>' : '') +
      
      yChips +
      // 정사각형 KPI 4장 + 바닥 스파크라인 · 설명은 한 줄 비교 하나, 나머지 단가는 아래 칩
      '<div class="kpi-row n4">' +
        kpiTile('광고비', wonL(tot.cost), '캠페인 ' + camps.length + '개', '', spark(GB.c, GB.unit + '별 광고비')) +
        kpiTile('노출', fmtK(tot.imp), '1천 회당 ' + wonF(tot.cpm), '', spark(GB.i, GB.unit + '별 노출')) +
        kpiTile('클릭', fmtK(tot.clk), '클릭률 ' + pct(tot.ctr), '', rr.length ? spark(GK.c, GK.unit + '별 클릭') : '') +
        kpiTile('유튜브 광고 영상 조회', fmtK(vv), '1회당 ' + (lv ? wonF(linkedCost / lv) : '–'), '', (() => { const mv = {}; vids.forEach(it => { const k = it.d.slice(0, 7); mv[k] = (mv[k] || 0) + (val(it, 0) || 0); }); const B = adBuckets(months, mv, mv); return spark(B.c, '영상 올린 ' + B.unit + '별 광고 영상 조회'); })()) +
      '</div><div class="chips ad-chips"><span class="chip" aria-pressed="true">클릭당 ' + wonF(tot.cpc) + '</span><span class="chip" aria-pressed="true">광고 영상 ' + vids.length + '개</span></div></section>';
    html += secOpen('월별 집행', '위는 광고비, 아래는 노출 · 같은 ' + (GB.unit === '월' ? '달' : '분기') + '끼리 위아래로 맞춰 봐요') + adPairHtml('adChart', 'adChart2') + secClose;
    // 계획
    const plans = (A.plans || []).filter(p => p.n);
    if (plans.length) {
      html += secOpen('집행 계획 대비', '스냅샷 시트 「광고 계획」 탭 기준 · 캠페인 이름에 계획 이름이 들어간 캠페인을 합산해요') +
        '<div class="tw"><table class="tbl"><thead><tr><th>계획</th><th>기간</th><th class="n">예산</th><th class="n">쓴 돈</th><th>쓴 비율</th><th class="n">기간 경과</th><th class="n">클릭률</th><th>목표</th><th>메모</th></tr></thead><tbody>' +
        plans.map(p => {
          const cs = A.camps.filter(c => c.n.includes(p.n));
          const st = adStats(cs, p.from || '2000-01-01', p.to || '2999-12-31');
          const used = p.budget ? st.cost / p.budget : null;
          const total = p.from && p.to ? daysBetween(p.from, p.to) + 1 : null;
          const el = total ? Math.min(1, Math.max(0, (daysBetween(p.from, D.updated) + 1) / total)) : null;
          return '<tr><td><b>' + esc(p.n) + '</b>' + (cs.length ? '' : ' <span class="tag p-guess">캠페인 없음</span>') + '</td><td>' + (p.from ? dot(p.from) : '') + ' ~ ' + (p.to ? dot(p.to) : '') + '</td><td class="n">' + won(p.budget) + '</td><td class="n">' + won(st.cost) + '</td>' +
            '<td><div class="pbar"><i style="width:' + Math.min(100, (used || 0) * 100) + '%"></i></div><small>' + pct0(used) + '</small></td><td class="n">' + pct0(el) + '</td><td class="n">' + pct(st.ctr) + '</td><td>' + esc(p.goal || '') + '</td><td class="w">' + esc(p.memo || '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' + secClose;
    } else {
      // 계획이 없으면 안내 상자 대신 한 줄(적는 법은 종 알림)
      html += secOpen('집행 계획', '') + '<p class="note">시트 「광고 계획」 탭에 적으면 여기 예산을 얼마나 썼는지 보여요 · 적는 법은 오른쪽 위 알림</p>' + secClose;
    }
    // 캠페인 표
    const sk = S.adSort || 'cost';
    const YT0 = covFrom('유튜브') || '2000-01-01';
    const rows = camps.map(c => {
      const st = adStats([c], from, to);
      const vs = adVideosOf(c), views = sum(vs.map(it => val(it, 0)));
      const part = c.from < YT0;
      return { c, st, vs, views, part, cpv: views && !part ? st.cost / views : null };
    });
    const key = { cost: r => r.st.cost, imp: r => r.st.imp, clk: r => r.st.clk, ctr: r => r.st.ctr || 0, cpc: r => -(r.st.cpc || 1e12), views: r => r.views, cpv: r => -(r.cpv || 1e12), from: r => r.c.from }[sk];
    rows.sort((a, b) => key(b) - key(a) || (key(b) > key(a) ? 1 : -1));
    const th = (k, l) => '<th class="n"' + ariaSort(sk === k && 'desc') + '><button type="button" data-as="' + k + '"' + (sk === k ? ' data-dir="desc"' : '') + '>' + l + '</button></th>';
    const unlinked = rows.filter(r => !r.vs.length).length;
    // 좁은 화면은 표 대신 한 줄 카드 목록, 넓은 화면은 표 · 둘 다 처음 20개만 보이고 「더 보기」(행은 빼지 않고 접기만)
    const mob = window.matchMedia && matchMedia('(max-width:760px)').matches, shownN = S.adShown || 20;
    const vtag = r => r.vs.length ? '<span class="tag ' + (r.c.conf === '확인' ? 'p-own' : 'p-guess') + '">영상 ' + r.vs.length + '개 · ' + esc(r.c.conf === '추정' || !r.c.conf ? '짐작' : r.c.conf) + '</span>' : '<span class="tag">영상 연결 없음</span>';
    const openRow = r => r.vs.length ? '<ol class="rank" id="adVids">' + rankRows(r.vs, { right: it => '조회 <span class="num">' + fmtK(val(it, 0)) + '</span>' }) + '</ol>' : '<p class="note">연결된 영상이 없어요. 디스플레이·이미지 광고이거나 연결할 영상을 못 찾은 캠페인이에요. 스냅샷 시트 「광고 매핑」 탭에 유튜브 영상 ID를 넣으면 연결돼요.</p>';
    html += secOpen('캠페인별 성과', '이름을 누르면 연결된 영상이 펼쳐져요') + (mob
      ? '<ol class="hm-list adl" id="adTblM">' + rows.slice(0, shownN).map((r, i) => hmRow({ tag: 'li', cls: 'hm-rk' + (S.adOpen === r.c.n ? ' on' : ''), attr: 'tabindex="0" data-ci="' + i + '"', t: esc(r.c.n), v: won(r.st.cost), tip: r.st.clk ? '클릭률 ' + pct(r.st.ctr) : '',
          m: [dot(r.c.from) + '~' + dot(r.c.to), r.vs.length ? '<b class="' + (r.c.conf === '확인' ? 'up' : 'mu') + '">영상 ' + r.vs.length + '개' + (r.c.conf === '확인' ? '' : ' · 짐작') + '</b>' : '영상 없음', r.c.manual ? '합계 입력' : ''].filter(Boolean).join(' · '),
          r: r.st.imp ? '노출 ' + fmtK(r.st.imp) : '' }) + (S.adOpen === r.c.n ? '<li class="adc-open">' + openRow(r) + '</li>' : '')).join('') + '</ol>'
      : '<div class="tw"><table class="tbl" id="adTbl"><thead><tr><th>캠페인</th><th>기간</th>' + th('cost', '광고비') + th('imp', '노출') + th('clk', '클릭') + th('ctr', '클릭률') + th('cpc', '클릭당') + th('views', '영상 조회') + th('cpv', '<span title="조회 1회당 비용 · 연결된 영상의 현재 조회 기준">조회당</span>') + '</tr></thead><tbody>' +
      rows.slice(0, shownN).map((r, i) => '<tr class="click' + (S.adOpen === r.c.n ? ' on' : '') + '" data-ci="' + i + '"><td><div class="ellip"><b>' + esc(r.c.n) + '</b></div>' + manTag(r.c) + vtag(r) + '</td><td>' + dot(r.c.from) + ' ~ ' + dot(r.c.to) + '</td><td class="n">' + won(r.st.cost) + '</td><td class="n">' + fmtK(r.st.imp) + '</td><td class="n">' + fmtK(r.st.clk) + '</td><td class="n">' + pct(r.st.ctr) + '</td><td class="n">' + wonF(r.st.cpc) + '</td><td class="n">' + (r.vs.length ? fmtK(r.views) + (r.part ? '<sup class="pt">일부</sup>' : '') : '–') + '</td><td class="n">' + (r.cpv ? wonF(r.cpv) : '–') + '</td></tr>' +
        (S.adOpen === r.c.n ? '<tr><td colspan="9" style="padding:0 0 10px;white-space:normal">' + openRow(r) + '</td></tr>' : '')).join('') +
      '</tbody></table></div>') + (rows.length > shownN ? '<button class="more" id="adMore" type="button">더 보기 › ' + (rows.length - shownN) + '개</button>' : '') +
      // 각주 대신 용어 칩
      '<dl class="defs"><div><dt>확인</dt><dd>제목·게시일이 맞는 연결</dd></div><div><dt>짐작</dt><dd>시기·조회 흐름으로 짐작한 연결</dd></div>' + (unlinked ? '<div><dt>영상 연결 없음 ' + unlinked + '개</dt><dd>디스플레이·이미지 광고 등</dd></div>' : '') + (rows.some(r => r.part && r.vs.length) ? '<div><dt>일부</dt><dd>' + dot(YT0) + ' 전에 시작한 캠페인 · 조회당 비용은 계산하지 않아요</dd></div>' : '') + '<div><dt>고치기</dt><dd>시트 「광고 매핑」 탭</dd></div></dl>' + secClose;
    // 광고 영상
    const top = vids.slice().sort((a, b) => (val(b, 0) || 0) - (val(a, 0) || 0)).slice(0, 15);
    html += secOpen('광고 영상', '캠페인과 연결된 유튜브 영상 · 조회 많은 순') + '<ol class="rank" id="adTop">' + rankRows(top, { rank: 1, top: it => '조회 ' + fmtK(val(it, 0)), right: it => '<span title="광고 조회에는 좋아요가 거의 붙지 않아요">좋아요 ' + fmt(val(it, 1)) + '</span>' }) + '</ol>' + secClose;
    $('view').innerHTML = html;
    $('view').querySelectorAll('[data-y]').forEach(b => b.addEventListener('click', () => { S.adYear = b.dataset.y; S.adOpen = null; viewAds(); }));
    $('view').querySelectorAll('[data-as]').forEach(b => b.addEventListener('click', () => { S.adSort = b.dataset.as; viewAds(); }));
    $('view').querySelectorAll('#adTbl tr[data-ci], #adTblM li[data-ci]').forEach(tr => { const go = () => { const n = rows[+tr.dataset.ci].c.n; S.adOpen = S.adOpen === n ? null : n; viewAds(); }; tr.addEventListener('click', go); if (tr.tagName === 'LI') tr.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
    if ($('adMore')) $('adMore').addEventListener('click', () => { S.adShown = shownN + 30; viewAds(); });
    if (S.adOpen) { const r = rows.find(x => x.c.n === S.adOpen); if (r && r.vs.length) wireRank($('adVids'), r.vs); }
    wireRank($('adTop'), top);
    drawAdPair('adChart', 'adChart2', GB, axK);
  }

  // ═════════ 5. 타 대학 ═════════
  // 팔로워(D.fol = [[날짜, 계정, 팔로워]]): 그 날짜 또는 바로 전 기록, 없으면 7일 안의 다음 기록
  function folAt(ch, d) {
    const L = (D.fol || []).filter(r => r[1] === ch);
    let b = null; for (const r of L) { if (r[0] <= d) b = r; else { if (!b && daysBetween(d, r[0]) <= 7) b = r; break; } }
    return b ? b[2] : null;
  }
  function folGrowth(ch) {
    const L = (D.fol || []).filter(r => r[1] === ch); if (L.length < 2) return null;
    const z = L[L.length - 1], from = addDays(z[0], -30), a = L.find(r => r[0] >= from) || L[0], days = daysBetween(a[0], z[0]);
    return days >= 7 && a[2] > 0 ? { r: (z[2] - a[2]) / a[2], d: z[2] - a[2], days, now: z[2] } : null;
  }
  function viewBench() {
    const schools = ['인스타그램'].concat(benchNames());
    const f = since();
    const data = schools.map(ch => {
      const all = D.items.filter(it => it.c === ch && it.t !== '스토리');
      const L = all.filter(it => !f || it.d >= f);
      const latest = all.map(it => it.d).sort().pop();
      // 기간 시작이 수집 시작보다 앞이면 수집 시작일부터 센다(타 대학은 2026-04부터 수집)
      const first = all.map(it => it.d).sort()[0];
      const span = Math.max(7, daysBetween(!f || (first && first > f) ? first : f, D.updated));
      const likes = L.map(it => val(it, 1));
      const reels = L.filter(it => /릴스/.test(it.t)).length;
      const cr = median(L.map(it => { const v = last(it); return v && v[1] > 0 ? (v[2] || 0) / v[1] : null; }));
      const cats = groupBy(L, 'g').map(r => ({ k: r.k, n: r.n, idx: median(r.arr.map(likeRatio)) })).sort((a, b) => b.n - a.n);
      const hidden = L.length >= 5 && median(likes) === 0;
      const reelV = median(L.filter(it => /릴스/.test(it.t)).map(it => val(it, 0)).filter(v => v > 0));
      // 팔로워당 반응 = (좋아요 + 댓글) ÷ 게시일 팔로워, 게시물별 값의 중간값(규모가 달라도 견줄 수 있게)
      const erF = hidden ? null : median(L.map(it => { const v = last(it), fo = folAt(ch, it.d); return v && fo > 0 ? ((v[1] || 0) + (v[2] || 0)) / fo : null; }));
      const eng = hidden ? null : sum(L.map(it => { const v = last(it); return v ? (v[1] || 0) + (v[2] || 0) : 0; }));
      return { ch, L, latest, hidden, reelV, n: L.length, perWeek: L.length / (span / 7), like: median(likes), cr, reels: L.length ? reels / L.length : null, cats, erF, eng, gr: folGrowth(ch), fol: folAt(ch, D.updated) };
    });
    let html = secOpen('한눈에 비교', periodPhrase() + ' 게시물 · 타 대학은 릴스만 조회가 공개돼 <b>좋아요</b>로 비교해요 · 규모보다 운영 방식을 보는 용도예요') +
      '<div class="tw"><table class="tbl"><thead><tr><th>계정</th><th>최근 게시</th><th class="n">게시</th><th class="n">주당 게시</th><th class="n">게시물당 좋아요</th><th class="n">릴스 조회 중간값</th><th class="n">댓글/좋아요</th><th class="n">릴스 비중</th></tr></thead><tbody>' +
      data.map(d => '<tr><td>' + badge(d.ch, 'chip') + ' <span style="color:var(--muted);font-size:var(--fs-xs)">' + esc(d.ch === '인스타그램' ? 'jjuniv' : d.ch) + '</span></td><td>' + (d.latest ? (x => x <= 0 ? '오늘' : x <= 30 ? x + '일 전' : dot(d.latest))(daysBetween(d.latest, D.updated)) + (daysBetween(d.latest, D.updated) > 14 ? ' <span class="tag st-warn">수집 지연</span>' : '') + (D.stale && D.stale[d.ch] ? ' <span class="tag st-warn" title="최근 두 기록의 값이 모두 같아요">자료 멈춤</span>' : '') : '–') + '</td><td class="n">' + d.n + '</td><td class="n">' + (d.perWeek ? d.perWeek.toFixed(1) + '개/주' : '–') + '</td><td class="n">' + (d.hidden ? '<span style="color:var(--muted)">비공개</span>' : fmtK(d.like)) + '</td><td class="n">' + fmtK(d.reelV) + '</td><td class="n">' + (d.hidden ? '–' : pct(d.cr)) + '</td><td class="n">' + pct0(d.reels) + '</td></tr>').join('') +
      '</tbody></table></div>' + secClose;
    // 팔로워로 보정한 비교
    const hasFol = data.some(d => d.fol);
    // 팔로워 자료가 없으면 섹션을 숨기고(자료가 들어오면 그대로 나옴) 준비 안내는 종 알림으로
    if (hasFol) html += secOpen('팔로워 규모를 감안하면', '팔로워 수가 달라도 견줄 수 있게 팔로워 한 명당으로 나눴어요') + (hasFol ?
      '<div class="tw"><table class="tbl"><thead><tr><th>계정</th><th class="n">팔로워</th><th class="n" title="(좋아요+댓글) ÷ 게시일 팔로워, 게시물별 중간값">팔로워당 반응</th><th class="n">최근 30일 팔로워</th></tr></thead><tbody>' +
      data.map(d => '<tr' + (d.ch === '인스타그램' ? ' class="on"' : '') + '><td>' + badge(d.ch, 'chip') + '</td><td class="n">' + (d.fol ? fmt(d.fol) + '명' : '–') + '</td><td class="n">' + (d.hidden ? '<span class="mu">좋아요 비공개</span>' : pct(d.erF)) + '</td><td class="n">' + (d.gr ? '<span class="' + (d.gr.d > 0 ? 'up' : d.gr.d < 0 ? 'down' : 'flat') + '">' + sgn(d.gr.d) + fmt(d.gr.d) + '명 (' + sgn(d.gr.r) + (Math.abs(d.gr.r) * 100).toFixed(1) + '%)</span>' + (d.gr.days < 28 ? ' <span class="mu">' + d.gr.days + '일치</span>' : '') : '–') + '</td></tr>').join('') +
      '</tbody></table></div><p class="note">팔로워당 반응 = 게시물 하나의 (좋아요 + 댓글) ÷ 그날 팔로워 수, 게시물별 중간값 · 팔로워가 많은 계정일수록 이 값이 낮게 나오는 게 보통이에요</p>' :
      '<div class="wait">타 대학 팔로워 수는 매일 스냅샷 시트 「타대학 일별」 탭에 쌓이고 있어요. 보드로 가져오는 업데이트를 배포하면 팔로워당 반응과 팔로워 증가가 여기에 나와요.</div>') + secClose;
    // 반응 점유율 vs 게시 점유율
    const vis = data.filter(d => !d.hidden && d.n), tn = sum(vis.map(d => d.n)), te = sum(vis.map(d => d.eng || 0));
    if (vis.length > 1 && tn && te) {
      const o = vis.find(d => d.ch === '인스타그램'), ps = o ? o.n / tn : 0, es = o ? (o.eng || 0) / te : 0;
      html += secOpen('올린 양 vs 받은 반응', periodPhrase() + ' · ' + vis.length + '곳 합계에서 각 계정이 차지한 비율' + (data.some(d => d.hidden) ? ' · 좋아요 비공개 계정은 뺐어요' : '')) +
        '<p class="lead-s">우리는 ' + vis.length + '곳 게시물의 <b>' + pct0(ps) + '</b>를 올리고, 좋아요·댓글의 <b>' + pct0(es) + '</b>를 받았어요. ' + (es > ps * 1.1 ? '올린 양보다 반응을 <b class="up">더 많이</b> 받고 있어요.' : es < ps * 0.9 ? '올린 양에 비해 반응이 <b class="down">적은 편</b>이에요.' : '올린 만큼 반응을 받고 있어요.') + '</p>' +
        '<div class="chart" style="height:150px"><canvas id="shareChart"></canvas></div>' + secClose;
      window.__share = vis;
    } else window.__share = null;
    // 분류 구성
    const catsAll = [...new Set(data.flatMap(d => d.cats.map(c => c.k)))];
    const share = data.map(d => { const o = {}; d.cats.forEach(c => { o[c.k] = d.n ? c.n / d.n : 0; }); return o; });
    const topCats = catsAll.map(k => ({ k, s: sum(share.map(o => o[k] || 0)) })).sort((a, b) => b.s - a.s).slice(0, 9).map(x => x.k);
    html += secOpen('무엇을 올리나 — 분류 구성', '계정별 게시물이 어떤 분류로 채워져 있는지') + '<div class="chart tall"><canvas id="mixChart"></canvas></div>' + secClose;
    // 잘 되는 분류 / 기회
    const ours = data[0];
    const opp = [];
    data.slice(1).filter(d => !d.hidden).forEach((d, i) => d.cats.filter(c => c.n >= MIN_N && c.idx >= 1.3).forEach(c => {
      const o = ours.cats.find(x => x.k === c.k);
      const ourShare = o ? o.n / Math.max(1, ours.n) : 0, theirShare = c.n / Math.max(1, d.n);
      if (!o || ourShare < theirShare || (o && o.idx < 1)) opp.push({ ch: d.ch, k: c.k, idx: c.idx, ourShare, theirShare, ourIdx: o ? o.idx : null });
    }));
    opp.sort((a, b) => b.idx - a.idx);
    html += secOpen('타 대학에서 잘 되는 분류', '계정별 평소 좋아요 대비 중간값 · 게시물 3개 이상인 분류만') +
      '<div class="tw"><table class="tbl bcat"><thead><tr><th>계정</th><th>1위</th><th>2위</th><th>3위</th></tr></thead><tbody>' +
      data.map(d => { if (d.hidden) return '<tr><td>' + badge(d.ch, 'chip') + '</td><td colspan="3" style="color:var(--muted)">좋아요 비공개 · 비교 제외</td></tr>'; const t = d.cats.filter(c => c.n >= MIN_N && c.idx != null).sort((a, b) => b.idx - a.idx).slice(0, 3); return '<tr><td>' + badge(d.ch, 'chip') + '</td>' + [0, 1, 2].map(i => '<td>' + (t[i] ? esc(t[i].k) + ' <b class="' + xCls(t[i].idx) + '">' + vsP(t[i].idx) + '</b> <span style="color:var(--muted)">' + t[i].n + '개</span>' : '–') + '</td>').join('') + '</tr>'; }).join('') +
      '</tbody></table></div>' +
      // 따라 해 볼 분류: 기회 하나에 한 줄 + 게시 비중 막대 2개(그 계정 · 우리)
      (opp.length ? '<div class="callout"><b>따라 해 볼 분류</b><small>우리는 이 분류를 덜 올리거나 성과가 평소 이하예요</small>' + opp.slice(0, 3).map(o => '<div class="op-r"><span>' + chName(o.ch) + ' · ' + esc(o.k) + '</span><b class="num up">' + vsTxt(o.idx) + '</b></div>' +
        '<div class="op-s"><span>게시 비중</span><i><em style="width:' + pct0(o.theirShare) + '"></em></i><small>' + chName(o.ch) + ' ' + pct0(o.theirShare) + '</small><i><em class="o" style="width:' + pct0(o.ourShare) + '"></em></i><small>우리 ' + pct0(o.ourShare) + '</small></div>').join('') + '</div>' : '') + secClose;
    // 벤치마킹 후보
    const cand = data.slice(1).filter(d => !d.hidden).flatMap(d => d.L).filter(it => likeRatio(it) != null).sort((a, b) => likeRatio(b) - likeRatio(a)).slice(0, 10);
    html += secOpen('따라 해 볼 만한 콘텐츠', '각 계정에서 평소보다 좋아요가 많이 나온 게시물') + '<ol class="rank" id="bCand">' + rankRows(cand, { rank: 1, top: it => '<span class="' + xCls(likeRatio(it)) + '">' + vsP(likeRatio(it)) + '</span>', right: it => '좋아요 <span class="num">' + fmtK(val(it, 1)) + '</span>' }) + '</ol>' + secClose;
    $('view').innerHTML = html.replace(/^<div class="gap"><\/div>/, '');
    wireRank($('bCand'), cand);
    if (window.__share) {
      const V = window.__share, tn2 = sum(V.map(d => d.n)), te2 = sum(V.map(d => d.eng || 0));
      draw('shareChart', { type: 'bar', data: { labels: ['게시 수', '좋아요·댓글'], datasets: V.map(d => ({ label: d.ch === '인스타그램' ? '우리 인스타' : chName(d.ch), data: [d.n / tn2, (d.eng || 0) / te2], backgroundColor: chColor(d.ch), borderColor: css('--bg'), borderWidth: { left: 0, right: 2, top: 0, bottom: 0 }, borderSkipped: false, stack: 's', barPercentage: 0.7 })) },
        options: chartOpts({ indexAxis: 'y', layout: { padding: { top: 4 } }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { displayColors: true, callbacks: { label: c => c.dataset.label + ' ' + pct0(c.raw) } } }, scales: { x: { stacked: true, display: false, max: 1 }, y: { stacked: true, display: true, grid: { display: false }, border: { display: false }, ticks: { color: css('--sub'), font: { size: 14, weight: '700' } } } } }) });
    }
    // 분류 전용 팔레트(상태색·채널색과 겹치지 않음, 갈색·주황 없음)
    const pal = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => css('--cat-' + k));
    draw('mixChart', { type: 'bar', data: { labels: data.map(d => d.ch === '인스타그램' ? '우리 인스타' : chName(d.ch)), datasets: topCats.map((k, i) => ({ label: k, data: share.map(o => o[k] || 0), backgroundColor: pal[i % pal.length], stack: 's' })).concat([{ label: '그 외', data: share.map(o => Math.max(0, 1 - sum(topCats.map(k => o[k] || 0)))), backgroundColor: css('--line'), stack: 's' }]) },
      options: chartOpts({ indexAxis: 'y', layout: { padding: { top: 4 } }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { displayColors: true, callbacks: { label: c => c.dataset.label + ' ' + pct0(c.raw) } } }, scales: { x: { stacked: true, display: false, max: 1 }, y: { stacked: true, display: true, grid: { display: false }, border: { display: false }, ticks: { color: css('--sub'), font: { size: 14, weight: '700' } } } } }) });
  }

  // ═════════ 6. 콘텐츠 탐색 ═════════

  // ───────── 역대(명예의 전당) ─────────
  // 2026-11-09 담당자 「명예의 전당처럼 역대 항목별 랭킹」 「순수 수치로만」 「광고 빼고」: 평소 대비 같은 보정 없이 누적 숫자 그대로,
  // 기록이 있는 모든 기간, 광고 집행·스토리·비공개로 보임 제외(광고 의심 칩만 붙은 게시물은 남김), 채널끼리 섞지 않음
  const HALL_N = { '전체': 3 };
  const hallPool = ch => D.items.filter(it => it.c === ch && it.t !== '스토리' && !it.ad && !it.hid);
  const hallSorted = (ch, m) => hallPool(ch).map(it => [it, val(it, m)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || (b[0].d > a[0].d ? 1 : b[0].d < a[0].d ? -1 : 0));
  // 같은 숫자는 같은 순위(1, 2, 2, 4)
  const hallRanks = S2 => { const r = []; S2.forEach((x, i) => r.push(i && x[1] === S2[i - 1][1] ? r[i - 1] : i + 1)); return r; };
  const hallMs = chs => [0, 1, 2, 3, 4].filter(m => chs.some(ch => hallPool(ch).some(it => val(it, m) > 0)));
  function hallList(ch, m, n) {
    const S2 = hallSorted(ch, m), rk = hallRanks(S2), shown = S2.slice(0, n).map(x => x[0]);
    return { all: S2.length, shown, html: rankRows(shown, { rank: 1, rankOf: i => rk[i], top: it => MN[m] + ' <span class="num">' + fmt(val(it, m)) + '</span>', right: () => '' }) };
  }
  function viewHall() {
    // 2026-12-03 담당자 「하나로 합쳐도 되겠다」: 아래 메뉴 「역대」를 빼고 콘텐츠 화면의 #hallBox 안에 그림
    const box = $('hallBox'); if (!box) return;
    if (S.ch === '타 대학') { box.innerHTML = ''; return; }
    const chs = S.ch === '전체' ? OWN : [S.ch], ms = hallMs(chs);
    if (!ms.includes(S.hm)) S.hm = 0;
    const m = S.hm, chips = '<div class="chips" id="hallM">' + ms.map(k => '<button class="chip" type="button" data-m="' + k + '" aria-pressed="' + (k === m) + '">' + MN[k] + '</button>').join('') + '</div>';
    const note = '<p class="hm-note hall-note">광고 집행·스토리·비공개로 보이는 영상은 빼요 · 유튜브는 전체 기간 값 · 인스타 2024-12-27 이전 게시물은 2026-01-01 기록 값' + (D.updated ? ' · ' + mdLabel(D.updated) + ' 기록 기준' : '') + '</p>';
    let html = '<section class="sec"><div class="sh"><div><h2>명예의 전당</h2><p>' + (S.ch === '전체' ? '채널마다 ' : chName(S.ch) + ' ') + MN[m] + ' 많은 순 · 누적 숫자 그대로</p></div></div>' + chips + '</section>';
    const L = {};
    if (S.ch === '전체') {
      chs.forEach(ch => {
        const r = hallList(ch, m, HALL_N['전체']); L[ch] = r.shown;
        html += secOpen(esc(chName(ch)), r.all ? '' : MN[m] + ' 기록이 없어요', r.all > HALL_N['전체'] ? '<button type="button" class="btn" data-hch="' + esc(ch) + '">' + esc(chName(ch)) + ' 순위 더 보기</button>' : '') + (r.all ? '<ol class="rank" data-hl="' + esc(ch) + '">' + r.html + '</ol>' : '') + secClose;
      });
    } else {
      const r = hallList(S.ch, m, S.hallShown || 10); L[S.ch] = r.shown;
      html += '<section class="sec hall-one"><ol class="rank" data-hl="' + esc(S.ch) + '">' + r.html + '</ol>' + (r.all > (S.hallShown || 10) ? '<button class="more" id="hallMore" type="button">더 보기 ›</button>' : '') + secClose;
    }
    box.innerHTML = '<div class="gap"></div>' + html + '<section class="sec">' + note + '</section>';
    $('hallM').querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => { S.hm = +b.dataset.m; S.hallShown = 10; viewHall(); }));
    document.querySelectorAll('#view ol[data-hl]').forEach(ol => wireRank(ol, L[ol.dataset.hl]));
    document.querySelectorAll('#view [data-hch]').forEach(b => b.addEventListener('click', () => { S.ch = b.dataset.hch; S.hallShown = 10; save(); render(); $('hallBox') && $('hallBox').scrollIntoView(); }));
    if ($('hallMore')) $('hallMore').addEventListener('click', () => { S.hallShown = (S.hallShown || 10) + 10; viewHall(); });
  }
  function viewExplore() {
    // 전체 게시물 표를 맨 위로(2026-12-03 A안) — 기간은 표 안 버튼으로 따로(기본 역대 전체)
    const html = '<section class="sec"><div class="sh"><div><h2>전체 게시물</h2><p>표 제목을 누르면 큰 순 ↔ 작은 순</p></div><span class="tbl-n" id="tblN"></span></div>' +
      '<div class="tbl-bar"><div class="seg" id="tblAll" aria-label="표 기간"></div><label class="race-m"><select id="tblSort" aria-label="정렬 순서"></select></label></div>' +
      '<div class="tw"><table><thead><tr id="thead"></tr></thead><tbody id="tbody"></tbody></table></div><button class="more" id="tblMore" type="button">더 보기 ›</button>' + secClose + '<div id="hallBox"></div>' +
      '<div class="gap"></div><section class="sec"><div class="sh"><div><h2>콘텐츠 동향</h2><p id="trendSub"></p></div><div class="seg" id="trendCh" hidden></div></div>' +
      '<div class="tm-by" id="tmBy"></div><div class="chips fade" id="gchips" hidden></div><ol class="hm-list" id="tlist"></ol><div id="tlMoreBox"></div></section>' +
      secOpen('콘텐츠 순위', '<span id="rankSub"></span>') + '<div class="chips" id="rankTabs"></div><ol class="rank" id="rank"></ol><button class="more" id="rankMore" type="button">더 보기 ›</button>' + secClose;
    $('view').innerHTML = html;
    $('rankMore').addEventListener('click', () => { S.rankShown += 20; renderRank(); });
    $('tblMore').addEventListener('click', () => { S.tblShown += 50; renderTable(); });
    renderTrend(); renderRank(); renderTable(); viewHall();
  }
  const exploreList = (o) => pool(Object.assign({ channels: viewChannels() }, o || {}));
  function renderTrend() {
    const isAll = S.ch === '전체';
    $('trendCh').hidden = !isAll;
    if (isAll) {
      $('trendCh').innerHTML = OWN.map(c => '<button type="button" data-c="' + esc(c) + '" aria-pressed="' + (S.trendCh === c) + '">' + esc(c === 'hong._.video' ? 'hong' : c) + '</button>').join('');
      $('trendCh').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.trendCh = b.dataset.c; S.g = null; renderTrend(); save(); }));
    }
    const chs = isAll ? [S.trendCh] : viewChannels();
    const L = pool({ channels: chs });
    // 묶는 기준별 목록(2026-10-24 트리맵 → 정렬 목록): 한 줄 = 묶음 하나, 오른쪽 위 = 평소 대비(가운데 값), 가운데 = 게시물 점 분포, 아랫줄 = 개수 · 조회 비중, 오른쪽 아래 = 히트율
    // 줄을 누르면 그 안 콘텐츠(주제 = S.g, 그 밖 = S.tmSel), 「‹ 전체」로 돌아감
    const TB = [['g', '주제'], ['tg', '유형'], ['ty', '세부 유형'], ['t', '형식'], ['p', '제작']], by = S.g ? 'g' : (S.tmBy || 'g'), byN = TB.find(x => x[0] === by)[1];
    if (S.g || by === 'g') S.tmSel = null;
    const keyOf = it => by === 't' ? typeShort(it.t) : by === 'p' ? (it.p || '–') : by === 'tg' ? (it.tg || '유형 없음') : by === 'ty' ? (it.ty || '유형 없음') : it.g;
    // 유형 묶음(2026-10-24): 성과 비교는 사람·검토 유형만, 「자동 판정 포함」을 누르면 자동 값도(참고용). 인스타만 볼 때 오른쪽 아래는 저장률(저장률은 유형이 가장 크게 가름)
    const tyBy = by === 'tg' || by === 'ty', LL = tyBy && !S.tmAuto ? L.filter(trustTy) : L, igOnly = chs.length === 1 && chs[0] === '인스타그램';
    const sel = S.g || S.tmSel, box = $('tlist'), more = $('tlMoreBox');
    $('trendSub').textContent = sel ? vW() + ' 많은 순 · 누르면 상세' : vW() + ' 평소 대비 높은 순 · 누르면 그 안 게시물'; // 30자 이하라 「기준」 접기 없이 그대로 보임
    // 세부 칩: 주제 하나 → 주제 이름(s), 유형 하나 → 세부 유형(ty)
    const subs = S.g ? groupBy(L.filter(it => it.g === S.g && it.s), 's').sort((a, b) => b.n - a.n)
      : S.tmSel && by === 'tg' ? groupBy(LL.filter(it => it.tg === S.tmSel && it.ty && it.ty !== it.tg), 'ty').sort((a, b) => b.n - a.n) : [];
    if (!subs.length) { S.gs = null; S.tys = null; }
    const sk = S.g ? 'gs' : 'tys', sv = S.g ? S.gs : S.tys;
    $('tmBy').innerHTML = (sel ? '<button type="button" class="chip" data-tmback="1">‹ ' + byN + ' 전체</button><b class="tm-sel">' + esc(sel) + '</b>' : '<span class="mu">묶는 기준</span>' + segBtns('tmBySeg', TB, by)) +
      (tyBy ? '<button type="button" class="chip" data-tmauto="1" aria-pressed="' + !!S.tmAuto + '" title="성과 비교는 사람·검토 유형만 써요. 자동 판정은 참고로만 보세요">자동 판정 포함</button>' : '');
    $('gchips').hidden = !subs.length;
    $('gchips').innerHTML = subs.length ? '<button class="chip" type="button" data-' + sk + '="" aria-pressed="' + (!sv) + '">전체</button>' + subs.map(r => '<button class="chip" type="button" data-' + sk + '="' + esc(r.k) + '" aria-pressed="' + (sv === r.k) + '">' + esc(r.k) + ' <small>' + r.n + '</small></button>').join('') : '';
    $('tmBy').querySelectorAll('#tmBySeg button').forEach(b => b.addEventListener('click', () => { S.tmBy = b.dataset.v; S.tmSel = null; S.tys = null; S.tlFew = false; renderTrend(); }));
    $('tmBy').querySelectorAll('[data-tmauto]').forEach(b => b.addEventListener('click', () => { S.tmAuto = !S.tmAuto; renderTrend(); }));
    $('tmBy').querySelectorAll('[data-tmback]').forEach(b => b.addEventListener('click', () => { const g = S.g; S.g = null; S.gs = null; S.tmSel = null; S.tys = null; renderTrend(); if (g) renderRank(); }));
    $('gchips').querySelectorAll('.chip[data-gs]').forEach(b => b.addEventListener('click', () => { S.gs = b.dataset.gs || null; S.tlShown = 10; renderTrend(); renderRank(); }));
    $('gchips').querySelectorAll('.chip[data-tys]').forEach(b => b.addEventListener('click', () => { S.tys = b.dataset.tys || null; S.tlShown = 10; renderTrend(); }));
    more.innerHTML = '';
    if (!sel) {
      const G = groupBy(LL, keyOf), wOf = r => sum(r.arr.map(it => mainVal(it) || 0)), tot = sum(G.map(wOf)) || 0;
      if (!G.length) { box.innerHTML = '<li class="empty">' + (tyBy && !S.tmAuto ? '사람·검토 유형이 아직 없어요. 「자동 판정 포함」을 누르면 볼 수 있어요(성과 비교엔 쓰지 않아요).' : '조건에 맞는 콘텐츠가 없어요.') + '</li>'; return; }
      const ok = r => r.n >= MIN_N && r.idx != null;
      const many = G.filter(ok).sort((a, b) => b.idx - a.idx), few = G.filter(r => !ok(r)).sort((a, b) => b.n - a.n);
      // 점 분포(2026-10-24): 게시물 하나 = 점 하나, 가로 = 평소 대비(로그 눈금 −75% ~ 8배, 20%마다 한 칸), 세로 막대 = 가운데 값. 평소보다 잘 됨 파랑 · 덜 됨 주황
      const dX = v => (Math.log(Math.min(8, Math.max(0.25, v)) / 0.25) / Math.log(32) * 100).toFixed(1);
      const dvBar = r => { const rs = r.arr.filter(it => !young(it)).map(ratio).filter(v => v != null); if (!rs.length) return '';
        return '<span class="tl-dt' + (ok(r) ? '' : ' few') + '" aria-hidden="true">' + rs.map((v, j) => '<i class="' + dCls(v - 1) + '" style="left:' + dX(v) + '%;top:' + (50 + ((j * 37) % 7 - 3) * 9) + '%"></i>').join('') +
          (ok(r) ? '<b style="left:' + dX(r.idx) + '%"></b>' : '') + '</span>'; };
      const axis = '<li class="tl-ax" aria-hidden="true"><span>' + [['−75%', 0], ['−50%', 20], ['평소', 40], ['2배', 60], ['4배', 80], ['8배+', 100]].map(([t, x]) => '<i style="left:' + x + '%">' + t + '</i>').join('') + '</span></li>';
      const row = r => { const w = wOf(r), fw = !ok(r);
        return hmRow({ tag: 'li', cls: 'hm-rk tl-r', attr: 'tabindex="0" data-k="' + esc(r.k) + '"', tip: r.k + ' · 게시물 ' + r.n + '개 · ' + vW() + ' 합 ' + fmt(w) + (r.idx == null ? '' : ' · ' + vW() + ' ' + vsTxt(r.idx)),
          t: esc(r.k), v: fw ? (r.n < MIN_N ? '표본 적음' : '비교 전') : vsP(r.idx), vc: fw ? 'mu' : xCls(r.idx),
          m: r.n + '개 · ' + vW() + ' 비중 <span class="num">' + pct0(tot ? w / tot : null) + '</span>',
          r: fw ? '' : tyBy && igOnly ? '저장률 ' + pctA(median(r.arr.map(it => k7Rate(it, 4)).filter(v => v != null))) : r.hit == null ? '' : '히트율 ' + pct0(r.hit) }).replace('<span class="hm-r2">', dvBar(r) + '<span class="hm-r2">'); };
      box.innerHTML = axis + many.map(row).join('') + (few.length ? '<li class="hm-open" id="tlFew"' + (S.tlFew ? '' : ' hidden') + '><ol class="hm-list">' + few.map(row).join('') + '</ol></li>' : '');
      if (few.length) { more.innerHTML = '<button class="more" id="tlFewBtn" type="button">' + (S.tlFew ? '접기' : '게시물 ' + MIN_N + '개 미만 ' + few.length + '개 더 보기 ›') + '</button>'; $('tlFewBtn').addEventListener('click', () => { S.tlFew = !S.tlFew; renderTrend(); }); }
      box.querySelectorAll('li[data-k]').forEach(li => { const go = () => { S.tlShown = 10; if (by === 'g') { S.g = li.dataset.k; S.gs = null; renderTrend(); renderRank(); } else { S.tmSel = li.dataset.k; renderTrend(); } };
        li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
      return;
    }
    const items = (S.tmSel ? LL.filter(it => keyOf(it) === S.tmSel && (by !== 'tg' || !S.tys || it.ty === S.tys)) : L.filter(it => it.g === S.g && (!S.gs || it.s === S.gs))).sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0));
    if (!items.length) { box.innerHTML = '<li class="empty">조건에 맞는 콘텐츠가 없어요.</li>'; return; }
    const shown = items.slice(0, S.tlShown || 10);
    box.innerHTML = rankRows(shown, { rank: 1 }); wireRank(box, shown);
    if (items.length > shown.length) { more.innerHTML = '<button class="more" id="tlMore" type="button">' + (items.length - shown.length) + '개 더 보기 ›</button>'; $('tlMore').addEventListener('click', () => { S.tlShown = (S.tlShown || 10) + 20; renderTrend(); }); }
  }

  function renderRank() {
    const tabs = [['views', '많이 본'], ['hot', '평소보다 잘 된'], ['quality', '반응 좋은', '인스타 = 반응률 · 유튜브 = 끝까지 본 비율 · hong = 좋아요율']];
    if (weekly()) tabs.splice(1, 0, ['week', '급상승', '지난 기록보다 많이 늘어난 순']);
    const vc = viewChannels();
    if (vc.includes('인스타그램') || vc.includes('hong._.video')) tabs.push(['save', '저장 많은', '저장 ÷ 도달 · 인스타·hong']);
    if (vc.includes('인스타그램') || vc.includes('유튜브') || vc.includes('hong._.video')) tabs.push(['share', '공유 많은', '인스타·hong = 공유 ÷ 도달 · 유튜브 = 공유 ÷ 조회']);
    if (S.ch === '타 대학') tabs.push(['talk', '댓글 많은', '댓글 수 많은 순']);
    if (!tabs.some(t => t[0] === S.rankBy)) S.rankBy = 'views';
    $('rankTabs').innerHTML = tabs.map(([k, l, tip]) => '<button class="chip" type="button" data-k="' + k + '" aria-pressed="' + (S.rankBy === k) + '"' + (tip ? ' title="' + tip + '"' : '') + '>' + l + '</button>').join('');
    $('rankTabs').querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => { S.rankBy = b.dataset.k; S.rankShown = 10; renderRank(); }));
    const L = exploreList({ g: S.g || undefined, gs: S.gs || undefined });
    const score = { views: mainVal, hot: ratio, quality, week: it => inc(it, mainM(it.c)), save: it => rxVal(it, 'save'), share: it => rxVal(it, 'share'), talk: it => val(it, 2) || null }[S.rankBy] || mainVal;
    $('rankSub').textContent = { views: (S.ch === '타 대학' ? '좋아요' : '조회') + ' 많은 순', hot: vW() + ' 평소 대비가 높은 순 · 채널 규모와 상관없이 비교해요', quality: '반응 좋은 순 · 인스타 반응률 · 유튜브 끝까지 본 비율 · hong 좋아요율', week: '지난 기록보다 많이 늘어난 순', save: '저장률 평소 대비 높은 순 · 같은 형식 대비 · 도달 300 이상', share: '공유율 평소 대비 높은 순 · 같은 형식 대비 · 도달 300·조회 500 이상', talk: '댓글 많은 순' }[S.rankBy] + (S.g ? ' · ' + S.g : '');
    const sorted = L.filter(it => score(it) != null).sort((a, b) => score(b) - score(a));
    const shown = sorted.slice(0, S.rankShown);
    const rxSame = k => it => '<b class="' + xCls(rxVal(it, k)) + '">' + vsTxt(rxVal(it, k)) + '</b>'; // 같은 형식 평소 대비(부제에 「같은 형식 대비」)
    const OPT = {
      views: { top: (it, mv) => mName(it) + ' ' + mv },
      quality: { top: it => qName(it.c) + ' ' + pct(quality(it)) },
      week: { top: it => '+' + fmtK(inc(it, mainM(it.c))) },
      save: { top: it => RXM.save[1] + ' ' + pctA(rxRate(it, 'save')), right: rxSame('save') },
      share: { top: it => RXM.share[1] + ' ' + pctA(rxRate(it, 'share')), right: rxSame('share') },
      talk: { top: it => '댓글 ' + fmt(val(it, 2)), right: it => val(it, 1) > 0 ? '좋아요 <span class="num">' + fmtK(val(it, 1)) + '</span>' : '' },
    }[S.rankBy] || null;
    $('rank').innerHTML = rankRows(shown, Object.assign({ rank: 1 }, OPT));
    wireRank($('rank'), shown);
    $('rankMore').hidden = S.rankShown >= sorted.length;
  }
  function tcols() {
    const own = S.ch !== '타 대학';
    const c = [
      { k: 'n', l: '콘텐츠', v: it => title(it.n) },
      { k: 'd', l: '게시일', v: it => it.d, f: v => whenTxt(v).replace(' 올림', '') },
      { k: 't', l: '형식', v: it => fmtType(it.t) },
      { k: 'g', l: '분류', v: glab },
      { k: 'p', l: '제작', v: it => it.p },
      // 타 대학은 릴스만 조회가 공개돼 이미지·캐러셀 조회 0은 숫자로 쓰지 않음(좋아요 열은 그대로)
      { k: 'm', l: own ? '조회' : '좋아요', v: mainVal, n: 1, f: (v, it) => (it.x || frozen(it)) && !v ? '<span class="mu" title="조회 기록 없음">–</span>' : fmt(v) },
      { k: 'r', l: vW() + ' 평소 대비', v: it => !!it.ad ? null : ratio(it), n: 1, f: (v, it) => it.hid ? '<span class="mu" title="' + HID_TIP + '">비공개로 보임</span>' : v != null && young(it) ? '조회 모이는 중' : vsP(v) },
      { k: 'q', l: S.ch === '인스타그램' ? '도달 대비 반응' : '반응', tip: S.ch === '인스타그램' ? '(좋아요+댓글+공유+저장) ÷ 도달' : '인스타 반응률 · 유튜브 끝까지 본 비율 · hong 좋아요율', v: quality, n: 1, f: pct },
    ];
    // 전체 게시물 표(2026-12-03 담당자 「역대 모든 게시물 · 표 제목 누르면 정렬」 → A안): 좋아요·댓글·공유·저장 개수 열. 값이 하나도 없는 열은 renderTable에서 숨김
    const cnt = (k, l) => ({ k, l, cnt: 1, v: it => { const x = val(it, k === 'lk' ? 1 : k === 'cm' ? 2 : k === 'shn' ? 3 : 4); return x == null ? null : x; }, n: 1, f: v => v == null ? '<span class="mu">–</span>' : fmt(v) });
    c.splice(7, 0, ...(own ? [cnt('lk', '좋아요')] : []), cnt('cm', '댓글'), cnt('shn', '공유'), cnt('svn', '저장'));
    if (S.ch === '인스타그램') {
      // 개편 1단계: 형식을 넘나드는 비교는 도달 분모(캐러셀 조회는 장마다 세서 부풀려짐)
      const fl = ((acctLatest('인스타그램').cur || {}).m || {})['Profile followers'];
      const per = k => it => { const x = last(it); return x && it.r > 0 ? (x[k] || 0) / it.r : null; };
      c.push({ k: 'sv', l: '저장률', tip: '저장 ÷ 도달', v: per(4), n: 1, f: pct },
        { k: 'sh', l: '공유율', tip: '공유 ÷ 도달', v: per(3), n: 1, f: pct },
        { k: 'rf', l: '팔로워 대비 도달', tip: '도달 ÷ 현재 팔로워' + (fl ? '(' + fmt(fl) + '명)' : ''), v: it => fl > 0 && it.r > 0 ? it.r / fl : null, n: 1, f: pct0 });
    }
    if (weekly()) c.push({ k: 'w', l: '주간 증가', v: it => inc(it, mainM(it.c)), n: 1, f: v => v == null ? '–' : sgn(v) + fmt(v) });
    // 좁은 화면: 숫자를 오른쪽 원칙에 맞춰 콘텐츠 바로 뒤에 조회·평소 대비(나머지 열은 옆으로 밀면 보임)
    if (window.matchMedia && matchMedia('(max-width:760px)').matches) c.splice(1, 0, ...c.splice(5, 2));
    return c;
  }
  // 정렬 목록(고르면 그 순서로) — 표 제목을 눌러 바꾼 순서와 같은 S.sort를 씀
  const TSORT = [['d:desc', '최신순'], ['d:asc', '오래된 순'], ['m:desc', '조회 많은 순'], ['lk:desc', '좋아요 많은 순'], ['cm:desc', '댓글 많은 순'], ['shn:desc', '공유 많은 순'], ['svn:desc', '저장 많은 순'], ['r:desc', '평소 대비 높은 순']];
  function renderTable() {
    const C0 = tcols(), sort = S.sort || { k: 'd', dir: 'desc' };
    const dir = sort.dir === 'asc' ? 1 : -1;
    const base = pool({ channels: viewChannels(), ads: true, g: S.g || undefined, since: S.tblAll === false ? undefined : '' });
    const C = C0.filter(c => !c.cnt || base.some(it => c.v(it) > 0)), col = C.find(c => c.k === sort.k) || C.find(c => c.k === 'd');
    if ($('tblAll')) {
      $('tblAll').innerHTML = [['all', '역대 전체'], ['range', '위 기간 · ' + rangeLabel()]].map(([v, l]) => '<button type="button" data-v="' + v + '" aria-pressed="' + ((S.tblAll !== false) === (v === 'all')) + '">' + esc(l) + '</button>').join('');
      $('tblAll').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.tblAll = b.dataset.v === 'all'; S.tblShown = 30; renderTable(); }));
      const opts = TSORT.filter(o => C.some(c => c.k === o[0].split(':')[0])), cur = col.k + ':' + sort.dir;
      $('tblSort').innerHTML = (opts.some(o => o[0] === cur) ? '' : '<option value="" selected>' + esc(col.l) + (sort.dir === 'asc' ? ' 작은 순' : ' 큰 순') + '</option>') + opts.map(o => '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>').join('');
      $('tblSort').onchange = e => { if (!e.target.value) return; const [k, d] = e.target.value.split(':'); S.sort = { k, dir: d }; S.tblShown = 30; renderTable(); };
      // 2026-12-11 적용 범위 표시: 이 표는 광고 버튼과 관계없이 광고 게시물도 늘 넣음(열로 구분), 보관은 위 버튼 따름
      $('tblN').textContent = '게시물 ' + fmt(base.length) + '개 · ' + (S.tblAll !== false ? '역대 전체' : rangeLabel()) + ' · 광고 포함' + (D.arcN ? ' · 보관 ' + (S.arcAll ? '포함' : '제외') : '');
      $('tblN').title = '이 표는 「광고 포함」 버튼과 관계없이 광고 게시물도 늘 넣어요 · 보관 게시물은 「보관 포함」 버튼을 따라요';
    }
    $('thead').innerHTML = C.map(c => '<th class="' + (c.n ? 'n' : '') + '"' + ariaSort(c.k === sort.k && sort.dir) + '><button type="button" data-k="' + c.k + '"' + (c.tip ? ' title="' + esc(c.tip) + '"' : '') + (c.k === sort.k ? ' data-dir="' + sort.dir + '"' : '') + '>' + esc(c.l) + '</button></th>').join('');
    $('thead').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { S.sort = { k: b.dataset.k, dir: sort.k === b.dataset.k && sort.dir === 'desc' ? 'asc' : 'desc' }; renderTable(); }));
    const L = base.sort((a, b) => { const x = col.v(a), y = col.v(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * dir; });
    $('tbody').innerHTML = L.slice(0, S.tblShown).map((it, i) => '<tr data-i="' + i + '">' + C.map(c => {
      const v = c.v(it);
      if (c.k === 'p') return '<td>' + ptag(v) + adtag(it) + coTag(it) + aiTag(it) + archTag(it) + credTag(it) + susTag(it) + hidTag(it) + '</td>';
      if (c.k === 'n') { const ty = typeShort(it.t); return '<td class="tt2"><span class="ct">' + ovImg(it, 'hm-th ov-th') + '<span class="ct-b"><b>' + (adNow(it) ? AD_TAG : '') + esc(title(it.n)) + '</b><small>' + chTxt(it.c) + (ty ? chSep(it.c) + esc(ty) + ' · ' : chSep(it.c)) + whenTxt(it.d) + '</small></span></span></td>'; }
      if (c.n) return '<td class="n">' + (c.f ? c.f(v, it) : fmt(v)) + '</td>';
      if (c.f) return '<td title="' + esc(dot(v)) + '">' + c.f(v, it) + '</td>';
      return '<td>' + esc(v) + '</td>';
    }).join('') + '</tr>').join('') || '<tr><td colspan="' + C.length + '" class="empty">조건에 맞는 콘텐츠가 없어요.</td></tr>';
    $('tbody').querySelectorAll('tr[data-i]').forEach(tr => tr.addEventListener('click', () => openDetail(L[+tr.dataset.i])));
    $('tblMore').hidden = S.tblShown >= L.length;
  }

  // ═════════ 7. 데이터 추출 ═════════
  const XSTORE = 'jj-sns-export-v1';
  const today = () => D.updated;
  const monthStart = (d, k) => { const x = new Date(d.slice(0, 7) + '-01T00:00:00Z'); x.setUTCMonth(x.getUTCMonth() + k); return x.toISOString().slice(0, 10); };
  function quickRanges() {
    const t = today(), y = +t.slice(0, 4), m = +t.slice(5, 7);
    const sem2y = m >= 3 ? y : y - 1;
    return [
      ['지난달', monthStart(t, -1), addDays(monthStart(t, 0), -1)],
      ['이번 달', monthStart(t, 0), t],
      ['최근 4주', addDays(t, -27), t],
      ['최근 3개월', addDays(t, -90), t],
      ['올해', y + '-01-01', t],
      ['작년', (y - 1) + '-01-01', (y - 1) + '-12-31'],
      ['1학기', (m >= 3 ? y : y - 1) + '-03-01', (m >= 3 ? y : y - 1) + '-08-31', '3~8월'],
      ['2학기', (m >= 9 ? y : y - 1) + '-09-01', addDays(((m >= 9 ? y : y - 1) + 1) + '-03-01', -1), '9~2월'],
      ['수시', (m >= 8 ? y : y - 1) + '-08-01', (m >= 8 ? y : y - 1) + '-09-30', '8~9월'],
      ['정시', (m === 12 ? y : y - 1) + '-12-01', (m === 12 ? y + 1 : y) + '-01-31', '12~1월'],
      ['전체', '2000-01-01', t],
    ].map(r => [r[0], r[1], r[2] > t ? t : r[2], r[3] || '']);
  }
  const GROUPS = [['content', '콘텐츠별'], ['day', '일별'], ['week', '주별'], ['month', '월별'], ['channel', '채널별'], ['category', '분류별'], ['subcat', '세부 분류별'], ['producer', '제작별'], ['person', '사람별'], ['format', '형식별'], ['weekday', '요일별']];
  // 콘텐츠별 열
  const CCOLS = [
    ['title', '제목', it => title(it.n), 's'], ['d', '게시일', it => it.d, 's'], ['c', '채널', it => chName(it.c), 's'], ['t', '형식', it => fmtType(it.t), 's'], ['g', '분류', it => it.g, 's'], ['gs', '세부 분류', it => it.s || '', 's'], ['ec', '주제 코드', it => it.ec || '', 's'], ['tg', '유형', it => it.tg || '', 's'], ['ty', '세부 유형', it => it.ty ? it.ty + (it.tya ? ' (자동)' : '') : '', 's'], ['p', '제작', it => it.p, 's'],
    ['w', '참여자', it => (it.w || []).join(', '), 's'], ['ai', '클로드 작업', it => it.ai || '', 's'],
    ['views', '조회', it => xv(it, 0), 'n'], ['likes', '좋아요', it => xv(it, 1), 'n'], ['comments', '댓글', it => xv(it, 2), 'n'], ['shares', '공유', it => xv(it, 3), 'n'], ['saves', '저장', it => xv(it, 4), 'n'],
    ['reach', '도달', it => it.r, 'n'], ['eng', '반응률', engagement, 'p'], ['comp', '끝까지 본 비율', completion, 'p'], ['ratio', '조회 평소 대비(배)', it => !!it.ad ? null : ratio(it), 'x'],
    ['hit', '잘 된 게시물', it => isHit(it) && !it.ad ? 'O' : '', 's'], ['ad', '광고', it => it.ad ? (it.ad.s === '패턴' ? '짐작(조회 흐름)' : it.ad.s) : '', 's'], ['camp', '광고 캠페인', it => it.ad ? it.ad.k.concat((it.ad.mk || []).map(n => '메타: ' + metaLabel(n))).join(' / ') : '', 's'], ['url', '링크', it => it.u || '', 's'],
  ];
  const GCOLS = [
    ['n', '게시물 수', a => a.length, 'n'], ['vSum', '조회 합', a => sum(a.map(it => xv(it, 0))), 'n'], ['vAvg', '조회 평균', a => mean(a.map(it => xv(it, 0)).filter(v => E.mode === 'inc' || v > 0)), 'n'], ['vMed', '조회 중간값', a => median(a.map(it => xv(it, 0)).filter(v => E.mode === 'inc' || v > 0)), 'n'],
    ['lSum', '좋아요 합', a => sum(a.map(it => xv(it, 1))), 'n'], ['cSum', '댓글 합', a => sum(a.map(it => xv(it, 2))), 'n'], ['sSum', '공유 합', a => sum(a.map(it => xv(it, 3))), 'n'], ['svSum', '저장 합', a => sum(a.map(it => xv(it, 4))), 'n'],
    ['rSum', '도달 합', a => sum(a.map(it => it.r)), 'n'], ['eng', '평균 반응률', a => mean(a.map(engagement)), 'p'], ['comp', '끝까지 본 비율 평균', a => mean(a.map(completion)), 'p'],
    ['rMed', '조회 평소 대비 중간값', a => median(a.filter(it => !it.ad).map(ratio)), 'x'], ['hits', '히트 수', a => a.filter(it => !it.ad && isHit(it)).length, 'n'], ['hitRate', '히트율', a => hitRate(a.filter(it => !it.ad)), 'p'],
    ['top', '최고 콘텐츠', a => { const b = a.slice().sort((x, y) => (xv(y, mainM(y.c)) || 0) - (xv(x, mainM(x.c)) || 0))[0]; return b ? title(b.n) : ''; }, 's'],
  ];
  const CDEF = ['title', 'd', 'c', 't', 'g', 'p', 'w', 'views', 'likes', 'comments', 'shares', 'saves', 'ratio'];
  const GDEF = ['n', 'vSum', 'vMed', 'lSum', 'rMed', 'hits', 'hitRate', 'top'];
  let E = null;
  function defaultE() {
    const q = quickRanges()[0];
    return { from: q[1], to: q[2], q: '지난달', chs: S.ch === '전체' ? OWN.slice() : S.ch === '타 대학' ? benchNames() : [S.ch], types: [], cats: [], prods: [], person: '', roleF: '전체', text: '', ads: false, mode: 'cum', group: 'channel', ccols: CDEF.slice(), gcols: GDEF.slice(), sortK: '', sortDir: 'desc', limit: 0 };
  }
  const xload = () => { try { return JSON.parse(localStorage.getItem(XSTORE) || 'null'); } catch (e) { return null; } };
  const xsave = () => { try { const o = xload() || {}; o.last = E; localStorage.setItem(XSTORE, JSON.stringify(o)); } catch (e) {} };
  const xpresets = () => (xload() || {}).presets || [];
  const xsavePresets = ps => { try { const o = xload() || {}; o.presets = ps; localStorage.setItem(XSTORE, JSON.stringify(o)); } catch (e) {} };
  const BUILTIN = () => {
    const qr = Object.fromEntries(quickRanges().map(r => [r[0], r]));
    const mk = (name, q, o) => ({ name, e: Object.assign(defaultE(), { from: qr[q][1], to: qr[q][2], q }, o) });
    return [
      mk('지난달 채널별 실적', '지난달', { group: 'channel' }),
      mk('지난달 콘텐츠 목록', '지난달', { group: 'content', sortK: 'd', sortDir: 'asc' }),
      mk('이번 학기 홍보대사 개인별', '2학기', { group: 'person', roleF: '홍보대사', chs: ['인스타그램', '유튜브'], gcols: ['n', 'vSum', 'vMed', 'rMed', 'hits', 'top'], sortK: 'vSum' }),
      mk('최근 3개월 분류별 성과', '최근 3개월', { group: 'category', sortK: 'rMed' }),
      mk('올해 월별 추이', '올해', { group: 'month', sortK: '', sortDir: 'asc' }),
      mk('수시 시즌 콘텐츠', '수시', { group: 'content', ads: true, sortK: 'views' }),
      mk('1년 조회 상위 20', '전체', { from: addDays(today(), -365), group: 'content', sortK: 'views', limit: 20, q: '' }),
    ];
  };
  // 기간 중 증가(스냅샷) 모드
  function snapIdx() {
    const ds = D.dates;
    let i0 = -1, i1 = -1;
    ds.forEach((d, i) => { if (d <= E.from) i0 = i; if (d <= E.to) i1 = i; });
    if (i0 < 0) i0 = 0;
    // 기간 양 끝에서 7일 넘게 떨어진 기록으로 계산하면 기간 밖 증가까지 섞인다(예: 최근 4주인데 6/11 기록부터) → 계산 불가
    const far = i1 > i0 && (daysBetween(D.dates[i0], E.from) > 7 || daysBetween(D.dates[i1], E.to) > 7);
    const why = i1 <= i0 ? '이 기간 안에 기록이 2회 미만이라 늘어난 수치를 계산할 수 없어요' : far ? '기간 앞뒤 가까이(7일 안)에 기록이 없어 계산할 수 없어요 · 가장 가까운 기록 ' + mdLabel(D.dates[i0]) + ', ' + mdLabel(D.dates[i1]) : '';
    return { i0, i1, ok: i1 > i0 && !far, why };
  }
  function xv(it, m) {
    if (E && E.mode === 'inc') {
      const s = snapIdx(); if (!s.ok) return null;
      const b = it.h[s.i1]; if (!b || b[m] == null) return null;
      const a = it.h[s.i0];
      if (!a) return it.d >= D.dates[s.i0] ? b[m] : null;
      return a[m] == null ? null : b[m] - a[m];
    }
    return val(it, m);
  }
  function xfilter() {
    return D.items.filter(it => {
      if (!E.chs.includes(it.c) || it.t === '스토리') return false;
      if (E.mode === 'inc') { if (it.d > E.to) return false; }
      else if (it.d < E.from || it.d > E.to) return false;
      if (!E.ads && it.ad) return false;
      if (E.ads === 'only' && !it.ad) return false;
      if (E.types.length && !E.types.includes(fmtType(it.t))) return false;
      if (E.cats.length && !E.cats.includes(it.g)) return false;
      if (E.prods.length && !E.prods.includes(it.p)) return false;
      if (E.person && !(it.w || []).includes(E.person)) return false;
      if (E.text && !String(it.n || '').toLowerCase().includes(E.text.toLowerCase())) return false;
      return true;
    }).filter(it => E.mode !== 'inc' || xv(it, 0) != null || xv(it, 1) != null);
  }
  const isoWeek = d => { const x = new Date(d + 'T00:00:00Z'); const k = (x.getUTCDay() + 6) % 7; x.setUTCDate(x.getUTCDate() - k); return x.toISOString().slice(0, 10); };
  function xcompute() {
    const L = xfilter();
    if (E.group === 'content') {
      const cols = CCOLS.filter(c => E.ccols.includes(c[0]));
      let rows = L.map(it => ({ it, cells: cols.map(c => c[2](it)) }));
      const si = cols.findIndex(c => c[0] === E.sortK);
      if (si >= 0) rows.sort((a, b) => cmpDir(a.cells[si], b.cells[si], E.sortDir === 'asc' ? 1 : -1));
      else rows.sort((a, b) => cmpDir(a.it.d, b.it.d, E.sortDir === 'asc' ? 1 : -1));
      if (E.limit) rows = rows.slice(0, E.limit);
      return { L, cols, rows, items: rows.map(r => r.it) };
    }
    const keyFn = { day: it => it.d, month: it => it.d.slice(0, 7), week: it => isoWeek(it.d), channel: it => chName(it.c), category: it => it.g, subcat: glab, producer: it => it.p, format: it => fmtType(it.t), weekday: it => WD[new Date(it.d + 'T00:00:00Z').getUTCDay()] }[E.group];
    const g = {};
    if (E.group === 'person') L.forEach(it => (it.w || []).forEach(n => { if (E.roleF !== '전체' && ((D.roles || {})[n] || '근로장학생') !== E.roleF) return; (g[n] = g[n] || []).push(it); }));
    else L.forEach(it => { const k = keyFn(it); (g[k] = g[k] || []).push(it); });
    const label = { day: '날짜', month: '월', week: '주(월요일 시작)', channel: '채널', category: '분류', subcat: '분류(세부)', producer: '제작', format: '형식', weekday: '요일', person: '이름' }[E.group];
    const cols = [['key', label, null, 's']].concat(E.group === 'person' ? [['role', '역할', null, 's']] : []).concat(GCOLS.filter(c => E.gcols.includes(c[0])));
    let rows = Object.entries(g).map(([k, arr]) => ({ k, arr, cells: cols.map(c => c[0] === 'key' ? k : c[0] === 'role' ? ((D.roles || {})[k] || '근로장학생') : c[2](arr)) }));
    const si = cols.findIndex(c => c[0] === E.sortK);
    if (si >= 0) rows.sort((a, b) => cmpDir(a.cells[si], b.cells[si], E.sortDir === 'asc' ? 1 : -1));
    else rows.sort((a, b) => ['day', 'month', 'week', 'weekday'].includes(E.group) ? (E.group === 'weekday' ? (wdOrder(a.k) - wdOrder(b.k)) : cmp(a.k, b.k)) : b.arr.length - a.arr.length);
    if (E.limit) rows = rows.slice(0, E.limit);
    const total = cols.map(c => c[0] === 'key' ? (E.group === 'person' ? '전체(중복 제외)' : '합계') : c[0] === 'role' ? '' : c[3] === 'n' && /Sum|^n$|hits/.test(c[0]) ? c[2](L) : c[2] ? c[2](L) : '');
    return { L, cols, rows, total, items: L };
  }
  const wdOrder = k => ['월', '화', '수', '목', '금', '토', '일'].indexOf(k);
  const cmp = (a, b) => { if (a == null || a === '') return 1; if (b == null || b === '') return -1; return a > b ? 1 : a < b ? -1 : 0; };
  // 정렬 방향과 상관없이 빈 값은 맨 아래
  const cmpDir = (a, b, dir) => { const ea = a == null || a === '', eb = b == null || b === ''; if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1; return cmp(a, b) * dir; };
  const cellFmt = (v, t) => v == null || v === '' ? (t === 's' ? esc(v || '') : '–') : t === 'n' ? fmt(v) : t === 'p' ? pct(v) : t === 'x' ? vsP(v) : esc(v);
  function viewExport() {
    if (!E) E = Object.assign(defaultE(), (xload() || {}).last || {});
    const qr = quickRanges();
    const allChs = OWN.concat(benchNames());
    const avail = D.items.filter(it => E.chs.includes(it.c));
    // 형식 칩은 정해진 순서로(릴스 · 캐러셀 · 이미지 · 쇼츠 · 1~3분 · 3~10분 · 10분 초과 · 릴스/영상)
    const TORD = ['릴스', '캐러셀', '이미지', '1분 이하', '1~3분', '3~10분', '10분 초과', '릴스/영상'];
    const rawT = {}; avail.forEach(it => { rawT[fmtType(it.t)] = it.t; });
    const types = [...new Set(avail.map(it => fmtType(it.t)).filter(t => t !== '스토리'))].sort((a, b) => (TORD.indexOf(rawT[a]) + 1 || 99) - (TORD.indexOf(rawT[b]) + 1 || 99));
    const cats = [...new Set(D.items.map(it => it.g))].sort();
    const people = Object.entries(D.items.reduce((o, it) => { (it.w || []).forEach(n => { o[n] = (o[n] || 0) + 1; }); return o; }, {})).sort((a, b) => b[1] - a[1]);
    // 칩에는 이름만, 범위·뜻은 작은 둘째 줄이나 마우스 올림으로
    const tg = (attr, v, on, label, sub, tip) => '<button type="button" class="tg2" data-' + attr + '="' + esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + esc(label || v) + (sub ? '<small class="cs">' + esc(sub) + '</small>' : '') + '</button>';
    const typeChip = t => t === '쇼츠(1분 이하)' ? ['쇼츠', '1분 이하'] : t === '릴스/영상' ? [t, 'hong 형식'] : t === '영상' ? [t, '타 대학 형식'] : [t, ''];
    const s = snapIdx();
    const isC = E.group === 'content';
    const colDefs = isC ? CCOLS : GCOLS;
    const colSel = isC ? E.ccols : E.gcols;
    const sortOpts = (isC ? CCOLS.filter(c => E.ccols.includes(c[0])) : [['key', '묶음 이름']].concat(GCOLS.filter(c => E.gcols.includes(c[0]))));
    const presets = xpresets();
    let html = '<section class="sec"><div class="sh"><div><h2>데이터 추출</h2><p>요청받은 기간과 조건을 골라 엑셀로 받아요 · 고른 조건은 이 브라우저에 저장돼요</p></div></div>' +
      '<div class="fx">' +
      '<div class="k">자주 쓰는 요청</div><div class="v preset">' + BUILTIN().map((p, i) => '<button type="button" class="tg2 ghost" data-bi="' + i + '">' + esc(p.name) + '</button>').join('') +
        presets.map((p, i) => '<button type="button" class="tg2" data-pi="' + i + '">★ ' + esc(p.name) + '<span class="x" data-del="' + i + '" title="삭제">✕</span></button>').join('') + '</div>' +
      '<div class="k">기간</div><div class="v"><input class="inp" type="date" id="xFrom" value="' + E.from + '"> ~ <input class="inp" type="date" id="xTo" value="' + E.to + '"></div>' +
      '<div class="k"></div><div class="v">' + qr.map(r => tg('q', r[0], E.q === r[0], r[0], r[3])).join('') + '</div>' +
      '<div class="k">채널</div><div class="v">' + allChs.map(c => tg('ch', c, E.chs.includes(c), chName(c))).join('') + '</div>' +
      '<div class="k">형식</div><div class="v">' + tg('type', '', !E.types.length, '전체') + types.map(t => tg('type', t, E.types.includes(t), typeChip(t)[0], '', typeChip(t)[1])).join('') + '</div>' +
      '<div class="k">분류</div><div class="v">' + tg('cat', '', !E.cats.length, '전체') + cats.map(c => tg('cat', c, E.cats.includes(c))).join('') + '</div>' +
      '<div class="k">제작</div><div class="v">' + tg('prod', '', !E.prods.length, '전체') + PRODS.concat(['타 대학']).map(p => tg('prod', p, E.prods.includes(p))).join('') + '</div>' +
      '<div class="k">사람</div><div class="v"><select class="inp" id="xPerson"><option value="">전체</option>' + people.map(([n, k]) => '<option value="' + esc(n) + '"' + (E.person === n ? ' selected' : '') + '>' + esc(n) + ' (' + ((D.roles || {})[n] || '근로장학생') + ' · ' + k + ')</option>').join('') + '</select>' +
        (E.group === 'person' ? '<span class="hint" style="margin-left:6px">역할</span>' + ['전체', '홍보대사', '근로장학생', '서포터즈'].map(r => tg('role', r, E.roleF === r)).join('') : '') + '</div>' +
      '<div class="k">검색어</div><div class="v"><input class="inp wide" id="xText" placeholder="제목·캡션에 포함된 단어 (예: 축제, 수시)" value="' + esc(E.text) + '"></div>' +
      '<div class="k">광고</div><div class="v">' + tg('ad', 'no', !E.ads, '광고 제외') + tg('ad', 'yes', E.ads === true, '광고 포함') + tg('ad', 'only', E.ads === 'only', '광고만') + '<span class="hint">구글애즈 캠페인에 연결된 유튜브 영상 · 메타 광고로 홍보한 인스타 게시물 기준</span></div>' +
      '<div class="k">수치 기준</div><div class="v">' + tg('mode', 'cum', E.mode === 'cum', '기간 중 올린 게시물이 지금까지 받은 값') + '<button type="button" class="tg2" data-mode="inc" aria-pressed="' + (E.mode === 'inc') + '"' + (D.dates.length < 2 ? ' disabled title="주간 기록이 2회 이상 쌓이면 쓸 수 있어요"' : '') + '>기간 동안 늘어난 수치</button>' +
        '<span class="hint">' + (E.mode === 'inc' ? (s.ok ? mdLabel(D.dates[s.i0]) + ' → ' + mdLabel(D.dates[s.i1]) + ' 기록 사이에 늘어난 수치예요 (게시일 무관)' : s.why) : '그 기간에 올린 게시물의 ' + mdLabel(D.updated) + ' 기준 · 지금까지 받은 값') + '</span></div>' +
      '<div class="k">묶음</div><div class="v">' + GROUPS.map(g => tg('group', g[0], E.group === g[0], g[1])).join('') + '</div>' +
      '<div class="k">표시 항목</div><div class="v">' + colDefs.map(c => tg('col', c[0], colSel.includes(c[0]), c[1])).join('') + '</div>' +
      '<div class="k">정렬</div><div class="v"><select class="inp" id="xSort"><option value="">정렬 안 함 · 묶음 순서</option>' + sortOpts.map(c => '<option value="' + c[0] + '"' + (E.sortK === c[0] ? ' selected' : '') + '>' + esc(c[1]) + '</option>').join('') + '</select>' +
        tg('dir', 'desc', E.sortDir === 'desc', '큰 순') + tg('dir', 'asc', E.sortDir === 'asc', '작은 순') +
        '<span class="hint">보여 줄 행</span><select class="inp" id="xLimit">' + [[0, '행 전부'], [10, '상위 10행'], [20, '상위 20행'], [50, '상위 50행'], [100, '상위 100행']].map(o => '<option value="' + o[0] + '"' + (E.limit === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
      '</div></section>';
    const R = xcompute();
    const views = sum(R.L.map(it => xv(it, 0))), likes = sum(R.L.map(it => xv(it, 1)));
    html += '<div class="gap"></div><section class="sec"><div class="xsum">' + esc(E.from) + ' ~ ' + esc(E.to) + ' · ' + E.chs.map(chName).join(', ') + ' · 게시물 <b>' + R.L.length + '개</b> · 조회 ' + (E.mode === 'inc' ? '증가 ' : '') + '<b>' + fmtK(views) + '</b> · 좋아요 <b>' + fmtK(likes) + '</b>' +
      '<small>' + xcondText().join(' · ') + '</small></div>' +
      '<div class="xbar"><button type="button" class="btn pri" id="xDown">엑셀 다운로드</button><button type="button" class="btn" id="xCopy"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 7h9v9H7zM4 13V4h9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>표 복사</button><button type="button" class="btn" id="xSave"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 3h8l3 3v11H5zM8 3v4h5M8 17v-5h5v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>이 조건 저장</button><span class="sp"></span><button type="button" class="btn" id="xReset"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10a6 6 0 1 0 2-4.5M4 3v3h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>초기화</button></div>' +
      '<div class="tw"><table class="tbl"><thead><tr>' + R.cols.map(c => '<th class="' + (c[3] !== 's' ? 'n' : '') + '">' + esc(c[1]) + '</th>').join('') + '</tr></thead><tbody>' +
      R.rows.slice(0, 200).map((r, i) => '<tr' + (isC ? ' class="click" data-i="' + i + '"' : '') + '>' + r.cells.map((v, j) => '<td class="' + (R.cols[j][3] !== 's' ? 'n' : (R.cols[j][0] === 'title' || R.cols[j][0] === 'top' ? 'w' : '')) + '">' + cellFmt(v, R.cols[j][3]) + '</td>').join('') + '</tr>').join('') +
      (R.total ? '<tr style="font-weight:700">' + R.total.map((v, j) => '<td class="' + (R.cols[j][3] !== 's' ? 'n' : '') + '">' + cellFmt(v, R.cols[j][3]) + '</td>').join('') + '</tr>' : '') +
      (R.rows.length ? '' : '<tr><td colspan="' + R.cols.length + '" class="empty">' + (E.mode === 'inc' && !s.ok ? esc(s.why) : '조건에 맞는 데이터가 없어요.') + '</td></tr>') +
      '</tbody></table></div>' + (R.rows.length > 200 ? '<p class="note">화면에는 200행까지만 보여요. 엑셀에는 ' + R.rows.length + '행 전부 들어가요.</p>' : '') +
      (E.chs.some(isBench) ? '<dl class="defs"><div><dt>타 대학</dt><dd>릴스만 조회 공개 · 조회 0은 중간값·평균에서 뺌</dd></div></dl>' : '') +
      '<dl class="defs"><div><dt>엑셀 「결과」</dt><dd>이 표</dd></div><div><dt>「포함 콘텐츠」</dt><dd>묶음에 들어간 게시물</dd></div><div><dt>「조건·정의」</dt><dd>고른 조건과 지표 뜻</dd></div></dl></section>';
    $('view').innerHTML = html;
    wireExport(R);
  }
  function xcondText() {
    const o = [];
    if (E.types.length) o.push('형식: ' + E.types.join(', '));
    if (E.cats.length) o.push('분류: ' + E.cats.join(', '));
    if (E.prods.length) o.push('제작: ' + E.prods.join(', '));
    if (E.person) o.push('사람: ' + E.person);
    if (E.text) o.push('검색어: ' + E.text);
    o.push(E.ads === 'only' ? '광고만' : E.ads ? '광고 포함' : '광고 제외');
    o.push(E.mode === 'inc' ? '기간 중 증가' : '게시일 기준 · 지금까지 받은 값');
    o.push('묶음: ' + GROUPS.find(g => g[0] === E.group)[1]);
    return o;
  }
  function wireExport(R) {
    const V = $('view');
    const re = () => { xsave(); viewExport(); };
    const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : arr.concat([v]);
    V.querySelectorAll('[data-bi]').forEach(b => b.addEventListener('click', () => { E = BUILTIN()[+b.dataset.bi].e; re(); toast('「' + b.textContent + '」 조건을 불러왔어요'); }));
    V.querySelectorAll('[data-pi]').forEach(b => b.addEventListener('click', e => {
      const ps = xpresets();
      if (e.target.dataset.del != null) { ps.splice(+e.target.dataset.del, 1); xsavePresets(ps); viewExport(); return; }
      const p = ps[+b.dataset.pi]; if (!p) return;
      E = Object.assign(defaultE(), p.e);
      if (p.e.q) { const r = quickRanges().find(x => x[0] === p.e.q); if (r) { E.from = r[1]; E.to = r[2]; } }
      re();
    }));
    $('xFrom').addEventListener('change', e => { E.from = e.target.value || E.from; E.q = ''; re(); });
    $('xTo').addEventListener('change', e => { E.to = e.target.value || E.to; E.q = ''; re(); });
    V.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { const r = quickRanges().find(x => x[0] === b.dataset.q); E.q = r[0]; E.from = r[1]; E.to = r[2]; re(); }));
    V.querySelectorAll('[data-ch]').forEach(b => b.addEventListener('click', () => { const n = toggle(E.chs, b.dataset.ch); if (n.length) E.chs = n; E.types = []; re(); }));
    V.querySelectorAll('[data-type]').forEach(b => b.addEventListener('click', () => { E.types = b.dataset.type ? toggle(E.types, b.dataset.type) : []; re(); }));
    V.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { E.cats = b.dataset.cat ? toggle(E.cats, b.dataset.cat) : []; re(); }));
    V.querySelectorAll('[data-prod]').forEach(b => b.addEventListener('click', () => { E.prods = b.dataset.prod ? toggle(E.prods, b.dataset.prod) : []; re(); }));
    V.querySelectorAll('[data-role]').forEach(b => b.addEventListener('click', () => { E.roleF = b.dataset.role; re(); }));
    V.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { if (b.disabled) return; E.mode = b.dataset.mode; re(); }));
    V.querySelectorAll('[data-group]').forEach(b => b.addEventListener('click', () => { E.group = b.dataset.group; E.sortK = ''; re(); }));
    V.querySelectorAll('[data-col]').forEach(b => b.addEventListener('click', () => { if (E.group === 'content') E.ccols = toggle(E.ccols, b.dataset.col); else E.gcols = toggle(E.gcols, b.dataset.col); re(); }));
    V.querySelectorAll('[data-dir]').forEach(b => b.addEventListener('click', () => { E.sortDir = b.dataset.dir; re(); }));
    $('xPerson').addEventListener('change', e => { E.person = e.target.value; re(); });
    $('xSort').addEventListener('change', e => { E.sortK = e.target.value; re(); });
    $('xLimit').addEventListener('change', e => { E.limit = +e.target.value; re(); });
    let tt; $('xText').addEventListener('input', e => { clearTimeout(tt); const v = e.target.value; tt = setTimeout(() => { E.text = v; xsave(); viewExport(); const el = $('xText'); el.focus(); el.setSelectionRange(v.length, v.length); }, 400); });
    V.querySelectorAll('[data-ad]').forEach(b => b.addEventListener('click', () => { E.ads = { no: false, yes: true, only: 'only' }[b.dataset.ad]; re(); }));
    $('xReset').addEventListener('click', () => { E = defaultE(); re(); });
    $('xSave').addEventListener('click', () => {
      const name = xcondName();
      const ps = xpresets(); ps.push({ name, e: JSON.parse(JSON.stringify(E)) }); xsavePresets(ps); viewExport(); toast('「' + name + '」로 저장했어요');
    });
    if (E.group === 'content') V.querySelectorAll('tbody tr[data-i]').forEach(tr => tr.addEventListener('click', () => openDetail(R.rows[+tr.dataset.i].it)));
    $('xCopy').addEventListener('click', () => {
      const tsv = [R.cols.map(c => c[1])].concat(R.rows.map(r => r.cells.map((v, j) => rawCell(v, R.cols[j][3])))).map(r => r.join('\t')).join('\n');
      const done = () => toast('표를 복사했어요. 엑셀·시트에 붙여넣기 하세요');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tsv).then(done, () => fallbackCopy(tsv, done)); else fallbackCopy(tsv, done);
    });
    $('xDown').addEventListener('click', () => {
      const head = R.cols.map(c => c[1]);
      const body = R.rows.map(r => r.cells.map((v, j) => rawCell(v, R.cols[j][3], true)));
      if (R.total) body.push(R.total.map((v, j) => rawCell(v, R.cols[j][3], true)));
      const fmts = R.cols.map(c => c[3]);
      const inc = R.items.map(it => { const v = [0, 1, 2, 3, 4].map(m => xv(it, m)); return [it.d, chName(it.c), fmtType(it.t), it.g, it.p, (it.w || []).join(', '), title(it.n), v[0], v[1], v[2], v[3], v[4], it.r == null ? null : it.r, ratio(it) == null || !!it.ad ? null : +ratio(it).toFixed(2), it.ad ? (it.ad.s === '패턴' ? '짐작(조회 흐름)' : it.ad.s) : '', it.ad ? it.ad.k.concat((it.ad.mk || []).map(n => '메타: ' + metaLabel(n))).join(' / ') : '', it.u || '']; });
      const cond = [['항목', '값'], ['기간', E.from + ' ~ ' + E.to + (E.q ? ' (' + E.q + ')' : '')], ['채널', E.chs.map(chName).join(', ')]].concat(xcondText().map(t => { const i = t.indexOf(': '); return i > 0 ? [t.slice(0, i), t.slice(i + 2)] : ['옵션', t]; })).concat([
        ['기준 데이터', D.updated + ' 기록'], ['만든 날', new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)], [],
        ['정의', ''], ['조회 평소 대비', '같은 채널·같은 형식 최근 1년 게시물 조회 중간값 대비 배수(형식 게시물이 ' + BASE_T_MIN + '개 미만이면 채널 중간값, 광고·스토리 제외). 1.0 = 평소 · 게시 ' + AGE_MIN + '일 전은 조회 모이는 중'], ['히트', '조회가 평소의 1.5배 이상인 게시물'], ['반응률', '(좋아요+댓글+공유+저장) ÷ 도달'], ['끝까지 본 비율', '평균 시청 시간 ÷ 영상 길이'],
        ['자체 제작', '캡션에 제작자 이름이 없는 홍보실 제작물'], ['근로장학생', '크레딧 이름이 근로장학생이거나 「명단」에 없는 이름(서포터즈로 적힌 크레딧은 학과·기관 협업)'], ['광고', '구글애즈 캠페인에 연결된 유튜브 영상(확인 = 제목·게시일 일치, 짐작 = 시기·조회 흐름). 광고 리포트 이후 영상은 조회 10만 이상 & 1만 조회당 좋아요 3개 미만이면 짐작'], ['타 대학', '릴스 외에는 조회가 공개되지 않아 좋아요 기준']]);
      const fname = '전주대SNS_' + E.from.replace(/-/g, '') + '-' + E.to.replace(/-/g, '') + '_' + GROUPS.find(g => g[0] === E.group)[1];
      writeXlsx(fname, [['결과', [head].concat(body), fmts], ['포함 콘텐츠', [['게시일', '채널', '형식', '분류', '제작', '참여자', '제목', '조회', '좋아요', '댓글', '공유', '저장', '도달', '조회 평소 대비(배)', '광고', '광고 캠페인', '링크']].concat(inc)], ['조건·정의', cond]]);
    });
  }
  const xcondName = () => (E.q || (E.from + '~' + E.to)) + ' ' + GROUPS.find(g => g[0] === E.group)[1] + (E.cats.length ? ' · ' + E.cats.join('/') : '') + (E.person ? ' · ' + E.person : '');
  function rawCell(v, t, num) {
    if (v == null || v === '') return num ? null : '';
    if (t === 'p') return num ? +v.toFixed(4) : (v * 100).toFixed(1) + '%';
    if (t === 'x') return num ? +v.toFixed(2) : v.toFixed(2);
    if (t === 'n') return Math.round(v * 100) / 100;
    return v;
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('복사하지 못했어요. 엑셀 다운로드를 써 주세요'); }
    ta.remove();
  }
  // claude.ai 아티팩트 안에서는 downloads 기능으로 저장, 그 외(GitHub Pages)는 브라우저 다운로드
  let dlP = null;
  function dlCap() {
    if (!(window.claude && typeof window.claude.use === 'function')) return Promise.resolve(null);
    if (!dlP) dlP = window.claude.use('downloads').catch(() => null);
    return dlP;
  }
  let xlsxP = null;
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!xlsxP) xlsxP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = window.XLSX_URL || XLSX_URL; if (!window.XLSX_URL) { s.integrity = XLSX_SRI; s.crossOrigin = 'anonymous'; } s.onload = () => res(window.XLSX); s.onerror = () => { xlsxP = null; rej(new Error('xlsx')); }; document.head.appendChild(s); });
    return xlsxP;
  }
  // sheets: [[name, aoa, fmts?]]
  function writeXlsx(name, sheets) {
    toast('엑셀 파일을 만드는 중…');
    loadXlsx().then(X => {
      const wb = X.utils.book_new();
      sheets.forEach(([sn, aoa, fmts]) => {
        const ws = X.utils.aoa_to_sheet(aoa);
        const cols = (aoa[0] || []).map((h, j) => { let w = String(h || '').length * 2 + 2; aoa.slice(1, 200).forEach(r => { const v = r[j]; const l = v == null ? 0 : String(v).length * (/[가-힣]/.test(String(v)) ? 2 : 1.1); if (l > w) w = l; }); return { wch: Math.min(60, Math.max(8, Math.round(w))) }; });
        ws['!cols'] = cols;
        if (fmts) {
          const rng = X.utils.decode_range(ws['!ref']);
          for (let r = 1; r <= rng.e.r; r++) fmts.forEach((t, c) => { const cell = ws[X.utils.encode_cell({ r, c })]; if (!cell || cell.t !== 'n') return; cell.z = t === 'p' ? '0.0%' : t === 'x' ? '0.00' : '#,##0'; });
        } else {
          const rng = X.utils.decode_range(ws['!ref']);
          for (let r = 1; r <= rng.e.r; r++) for (let c = 0; c <= rng.e.c; c++) { const cell = ws[X.utils.encode_cell({ r, c })]; if (cell && cell.t === 'n' && Math.abs(cell.v) >= 1000) cell.z = '#,##0'; }
        }
        X.utils.book_append_sheet(wb, ws, sn.slice(0, 31));
      });
      const fname = name + '.xlsx';
      dlCap().then(dl => {
        if (!dl) { X.writeFile(wb, fname); return; }
        const blob = new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })]);
        dl.save({ filename: fname, data: blob }).then(() => toast('저장했어요'), e => { if (e && e.code !== 'declined') toast('저장하지 못했어요 (' + (e.code || '오류') + ')'); });
      });
    }).catch(() => toast('엑셀 도구를 불러오지 못했어요. 「표 복사」를 써 주세요'));
  }

  // ───────── API 분석 데이터(2026-10-20): 유튜브 분석 · 인스타 계정 일별 · 게시물 추가 지표 ─────────
  // 기본 데이터와 따로 받음(?part=yt | ig | yv&v=영상 ID) — 첫 화면이 느려지지 않게. 미리보기는 part_*.json
  const PART = {}, PART_P = {};
  const ATT = { mt: null, at: 0 }; // 홈 「지금 볼 것」 광고 줄용 메타 오늘 숫자(20분마다 다시 받음, 2026-12-13)
  let partSeq = 0;
  function loadPart(name, v) {
    const k = name + (v ? ':' + v : '');
    if (PART[k]) return Promise.resolve(PART[k]);
    if (PART_P[k]) return PART_P[k];
    PART_P[k] = new Promise(res => {
      const done = d => { delete PART_P[k]; const ok = d && !d.error; if (ok) PART[k] = d; res(ok ? d : null); };
      if (!window.SNS_API_URL) { fetch('part_' + name + '.json').then(r => r.ok ? r.json() : null).then(done, () => done(null)); return; }
      const cb = '__sbP' + (++partSeq), sc = document.createElement('script');
      const t = setTimeout(() => { window[cb] = () => {}; done(null); }, 45000);
      window[cb] = d => { clearTimeout(t); delete window[cb]; sc.remove(); done(d); };
      sc.onerror = () => { clearTimeout(t); done(null); };
      sc.src = window.SNS_API_URL + '?part=' + name + (v ? '&v=' + encodeURIComponent(v) : '') + '&callback=' + cb + (KEY ? '&key=' + encodeURIComponent(KEY) : '') + '&t=' + Date.now();
      document.body.appendChild(sc);
    });
    return PART_P[k];
  }
  const DP = { ytM: 'views', ytR: '90', ytS: 'all', ytI: 'imp', igM: 'reach', igR: '90' }; // 계정 흐름 기본 = 도달(2026-11-08, 팔로워는 관찰 지표)
  const ytId = u => { const m = String(u || '').match(/(?:v=|shorts\/|youtu\.be\/)([\w-]{11})/); return m ? m[1] : ''; };
  const igKey = u => String(u || '').split('?')[0].replace(/\/+$/, '');
  const medOf = a => { const s = a.filter(v => v != null && !isNaN(v)).sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
  const segBtns = (id, opts, cur) => '<div class="seg" id="' + id + '">' + opts.map(o => '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '">' + o[1] + '</button>').join('') + '</div>';
  // 가로 비율 막대 목록: [이름, 값, 몫(0~1), 오른쪽 작은 글자]
  // 블로그 로고(2026-12-06 C안): 들어오는 길 이름이 이 셋이면 로고를 붙임
  const BLOGO = { 'Google': '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0124 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 01-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>', '네이버 검색': '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4.5" fill="#03C75A"/><path d="M13.9 6.5v5.6L10 6.5H6.5v11h3.6v-5.6l3.9 5.6h3.5v-11z" fill="#fff"/></svg>', '네이버 블로그·그 밖 네이버': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 3h13A3.5 3.5 0 0122 6.5v8a3.5 3.5 0 01-3.5 3.5h-4.3L12 21l-2.2-3H5.5A3.5 3.5 0 012 14.5v-8A3.5 3.5 0 015.5 3z" fill="#03C75A"/><path d="M7.3 6.8h1.6v2.4a2.6 2.6 0 011.6-.5c1.6 0 2.7 1.2 2.7 2.9s-1.1 2.9-2.8 2.9c-.8 0-1.4-.3-1.6-.6v.5H7.3zm3 3.4c-.8 0-1.4.6-1.4 1.4s.6 1.4 1.4 1.4 1.3-.6 1.3-1.4-.5-1.4-1.3-1.4zM14 6.8h1.6v7.4H14z" fill="#fff"/></svg>' }; BLOGO.nb = BLOGO['네이버 블로그·그 밖 네이버'];
  const blg = (name, svg, cls) => '<span class="lgo' + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + esc(name) + '" title="' + esc(name) + '">' + svg + '</span>';
  const pbars = rows => '<div class="pbl">' + rows.map(r => '<div class="pb"><div class="pb-h"><span>' + (r[4] || '') + esc(r[0]) + '</span><span><b class="num">' + pct0(r[2]) + '</b>' + (r[3] ? '<small>' + r[3] + '</small>' : '') + '</span></div><div class="pb-t"><i style="width:' + Math.max(1.5, Math.min(100, r[2] * 100)).toFixed(1) + '%"></i></div></div>').join('') + '</div>';
  const shareRows = (pairs, top) => { const tot = sum(pairs.map(p => p[1])); if (!tot) return []; const s = pairs.slice().sort((a, b) => b[1] - a[1]); const head = s.slice(0, top || 6), rest = sum(s.slice(top || 6).map(p => p[1])); if (rest > 0) head.push(['그 밖', rest]); return head.map(p => [p[0], p[1], p[1] / tot, fmtK(p[1])]); };
  // 100% 막대 한 줄: 이름 · 상위 4개 + 그 밖. 한 항목이 95% 이상이면 막대 없이 한 줄(예: 국가 KR 100%)
  const AUD_KO = { MOBILE: '휴대폰', DESKTOP: 'PC', TABLET: '태블릿', TV: 'TV', GAME_CONSOLE: '게임기', UNKNOWN_PLATFORM: '기타', KR: '한국', US: '미국', JP: '일본', SUBSCRIBED: '구독자', UNSUBSCRIBED: '비구독자', male: '남', female: '여', MALE: '남', FEMALE: '여' };
  // 성별 한 글자(인스타 M·F·U)와 도시(「Jeonju, Jeollabuk-do」 → 전주)도 한국어로
  const AUD_1 = { M: '남', F: '여', U: '미표기' };
  const CITY_KO = { Jeonju: '전주', Seoul: '서울', Iksan: '익산', Gunsan: '군산', Busan: '부산', Incheon: '인천', Daegu: '대구', Daejeon: '대전', Gwangju: '광주', Ulsan: '울산', Suwon: '수원', Seongnam: '성남', Goyang: '고양', Yongin: '용인', Bucheon: '부천', Cheongju: '청주', Cheonan: '천안', Jeongeup: '정읍', Gimje: '김제', Wanju: '완주', Namwon: '남원', Changwon: '창원', Hwaseong: '화성', Ansan: '안산', Anyang: '안양', Sejong: '세종', Pohang: '포항', Gimhae: '김해', Jeju: '제주', Yeosu: '여수', Suncheon: '순천', Mokpo: '목포' };
  // API가 주는 영어 이름 사전(2026-10-31 「영어다 · 전체적으로 조사」): 대소문자·밑줄을 무시하고 찾음(YT_SEARCH = ytSearch = yt_search)
  const EN_KO = { ...AUD_KO,
    // 유튜브 공유 서비스
    COPY_PASTE: '링크 복사', KAKAO: '카카오톡', KAKAO_STORY: '카카오스토리', NAVER: '네이버', BAND: '밴드', LINE: '라인', FACEBOOK: '페이스북', FACEBOOK_MESSENGER: '페이스북 메신저', INSTAGRAM: '인스타그램', TWITTER: 'X·트위터', THREADS: '스레드', WHATS_APP: '왓츠앱', TELEGRAM: '텔레그램', DISCORD: '디스코드', REDDIT: '레딧', PINTEREST: '핀터레스트', TUMBLR: '텀블러',
    GMAIL: '지메일', MAIL: '메일', TEXT_MESSAGE: '문자', SMS: '문자', ANDROID_MESSENGER: '안드로이드 메시지', GOOGLE_MESSENGER: '구글 메시지', IMESSAGE: '아이메시지', SAMSUNG_NOTES: '삼성 노트', GOOGLE_KEEP: '구글 킵', EVERNOTE: '에버노트', SKYPE: '스카이프', SNAPCHAT: '스냅챗', TIKTOK: '틱톡', WECHAT: '위챗', OTHER: '기타', UNKNOWN: '알 수 없음', YOUTUBE: '유튜브', YOUTUBE_MUSIC: '유튜브 뮤직', YOUTUBE_KIDS: '유튜브 키즈',
    // 유튜브 OS
    ANDROID: '안드로이드', IOS: 'iOS', WINDOWS: '윈도우', MACINTOSH: '맥', LINUX: '리눅스', CHROMECAST: '크롬캐스트', CHROME: '크롬 OS', SMART_TV: '스마트 TV', PLAYSTATION: '플레이스테이션', XBOX: '엑스박스', TIZEN: '삼성 TV', WEBOS: 'LG TV', ROKU: '로쿠', FIREOS: '파이어 TV', KAIOS: '카이OS', NINTENDO: '닌텐도', DOCOMO: '도코모', BADA: '바다', BLACKBERRY: '블랙베리', SYMBIAN: '심비안', WII: '닌텐도 위', HIPTOP: '힙탑', NOKIA: '노키아', WINDOWS_MOBILE: '윈도우 모바일', REALMEDIA: '리얼미디어',
    // 유튜브 유입·재생 위치
    SHORTS_FEED: '쇼츠 피드', SHORTS: '쇼츠', YT_SEARCH: '유튜브 검색', RELATED_VIDEO: '추천 영상', SUBSCRIBER: '구독 피드·홈', BROWSE: '홈·탐색', YT_CHANNEL: '채널 페이지', CHANNEL: '채널 페이지', YT_OTHER_PAGE: '유튜브 다른 화면', YT_OTHER: '기타 유튜브', EXT_URL: '외부 사이트·앱', EXTERNAL_APP: '외부 앱', EXTERNAL: '외부', NO_LINK_OTHER: '직접 입력·알 수 없음', NOTIFICATION: '알림', PLAYLIST: '재생목록', YT_PLAYLIST_PAGE: '재생목록 페이지', END_SCREEN: '최종 화면', ANNOTATION: '카드·특수효과', CAMPAIGN_CARD: '캠페인 카드', HASHTAGS: '해시태그', SOUND_PAGE: '사운드 페이지', VIDEO_REMIXES: '리믹스', LIVE_REDIRECT: '라이브 이동', PRODUCT_PAGE: '제품 페이지', ADVERTISING: '광고', PROMOTED: '홍보', IMMERSIVE_LIVE: '라이브 피드', SHORTS_CONTENT_LINKS: '쇼츠 링크', WATCH: '유튜브 시청 페이지', EMBEDDED: '다른 사이트에 삽입', SEARCH: '검색 결과 화면', NO_LINK_EMBEDDED: '삽입 영상',
    // 유튜브 형식
    VIDEO_ON_DEMAND: '일반 영상', LIVE_STREAM: '라이브', STORY: '스토리', CREATOR_CONTENT_TYPE_UNSPECIFIED: '채널 페이지 등', UNSPECIFIED: '알 수 없음',
    // 인스타 프로필 활동
    BIO_LINK_CLICKED: '프로필 링크', CALL: '전화', DIRECTION: '길찾기', EMAIL: '이메일', TEXT: '문자', BOOK_NOW: '예약', CALL_TO_ACTION: '행동 버튼' };
  const EN_KEY = {}; Object.keys(EN_KO).forEach(k => { EN_KEY[k.replace(/[^A-Za-z0-9]/g, '').toUpperCase()] = EN_KO[k]; });
  const enKo = t => EN_KEY[String(t).replace(/[^A-Za-z0-9]/g, '').toUpperCase()];
  // 도시: 「Jeonju, Jeollabuk-do」·「Jeonju-si」·「Seoul」 → 전주·서울
  const cityKo = t => { const c = String(t).split(',')[0].trim().replace(/-(si|gun|gu|do)$/i, ''); return CITY_KO[c]; };
  const audKo = x => { const t = String(x).trim(); if (AUD_1[t]) return AUD_1[t]; const e = enKo(t); if (e) return e; const c = cityKo(t); if (c) return c; if (/^[A-Za-z-]+,/.test(t)) return t.split(',')[0]; return t.replace(/[A-Za-z_]+/g, w => AUD_KO[w] || enKo(w) || w); };
  function stackRow(kind, pairs, col) {
    const tot = sum(pairs.map(p => p[1] || 0)); if (!tot) return '';
    const s = pairs.filter(p => p[1] > 0).sort((a, b) => b[1] - a[1]), top = s.slice(0, 4), rest = sum(s.slice(4).map(p => p[1]));
    if (rest > 0) top.push(['그 밖', rest]);
    const name = esc(String(kind).replace(/\s*\(.*\)\s*$/, ''));
    if (top[0][1] / tot >= 0.95) return '<div class="stk one"><span class="stk-n">' + name + '</span><span>' + esc(audKo(top[0][0])) + ' <b class="num">' + pct0(top[0][1] / tot) + '</b></span></div>';
    const op = [1, .72, .5, .34, .2];
    return '<div class="stk"><span class="stk-n">' + name + '</span><div class="stk-b">' + top.map((p, i) => '<i style="width:' + (p[1] / tot * 100).toFixed(1) + '%;background:' + col + ';opacity:' + op[i] + '" title="' + esc(audKo(p[0]) + ' ' + pct0(p[1] / tot)) + '"></i>').join('') + '</div>' +
      '<div class="stk-l">' + top.map((p, i) => '<span><em style="background:' + col + ';opacity:' + op[i] + '"></em>' + esc(audKo(p[0])) + ' <b class="num">' + pct0(p[1] / tot) + '</b></span>').join('') + '</div></div>';
  }
  const deepWait = h => '<div class="gap"></div><section class="sec"><div class="sh"><div><h2>' + h + '</h2><p>분석 데이터를 불러오는 중이에요</p></div></div><div class="wait sm">잠시만요</div>' + secClose;
  const deepFail = h => '<div class="gap"></div><section class="sec"><div class="sh"><div><h2>' + h + '</h2><p>분석 데이터를 받지 못했어요 · 새로고침하면 다시 받아요</p></div></div>' + secClose;
  // 기간 합계 vs 바로 앞 같은 길이 기간: 「직전 90일 대비 ▲ 12%」
  function periodCmp(rows, di, vf, days) {
    if (!rows.length || days === 'all') return '';
    const end = rows[rows.length - 1][di], n = Number(days), a = addDays(end, -n + 1), b = addDays(end, -2 * n + 1);
    const cur = sum(rows.filter(r => r[di] >= a).map(vf)), prev = sum(rows.filter(r => r[di] >= b && r[di] < a).map(vf));
    if (!prev || rows[0][di] > b) return '';
    const d = cur / prev - 1;
    return '<span class="' + dCls(d) + '">직전 ' + n + '일 대비 ' + dTxt(d, 1) + '</span>';
  }
  function deepChart(id, rows, di, vf, range, opt) {
    const u = range === 'all' ? 'month' : Number(range) > 120 ? 'week' : 'day';
    const from = range === 'all' ? '' : addDays(rows[rows.length - 1][di], -Number(range) + 1);
    const B = new Map();
    rows.filter(r => r[di] >= from).forEach(r => { const k = trKey(r[di], u), v = vf(r); if (v == null) return; const o = B.get(k) || { s: 0, last: null }; o.s += v; o.last = v; B.set(k, o); });
    const keys = [...B.keys()].sort(), col = opt.col;
    draw(id, { type: opt.line ? 'line' : 'bar', data: { labels: keys.map(k => trLabel(k, u)), datasets: [{ label: opt.name, data: keys.map(k => opt.line ? B.get(k).last : B.get(k).s), backgroundColor: col, borderColor: col, borderWidth: 2, pointRadius: 0, borderRadius: 3, maxBarThickness: 24, cubicInterpolationMode: 'monotone' }] },
      options: chartOpts({ scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: { display: true, beginAtZero: !opt.line, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 4, font: { size: 14 }, color: css('--muted'), callback: v => opt.tf ? opt.tf(v) : opt.line ? fmt(v) : fmtK(v) } } },
        plugins: { tooltip: { callbacks: { label: c => opt.name + ' ' + (opt.f ? opt.f(c.raw) : fmt(c.raw)) } } } }) });
  }
  // ── 홈 · 유튜브
  const YT_M = { views: ['조회수', r => r[1]], watch: ['시청 시간', r => r[2] == null ? null : r[2] / 60, v => fmt(v) + '시간'], net: ['구독자 증감', r => r[4] == null ? null : r[4] - (r[5] || 0)], shares: ['공유', r => r[8]] };
  function ytDeepHtml(d) {
    const rows = d.day || [];
    if (!rows.length) return '';
    const m = YT_M[DP.ytM], R = DP.ytR, end = rows[rows.length - 1][0], from = R === 'all' ? rows[0][0] : addDays(end, -Number(R) + 1);
    const tot = sum(rows.filter(r => r[0] >= from).map(m[1]));
    let h = secOpen('채널 흐름', '유튜브 분석 · 채널 전체 하루 단위 값 · ' + dot(rows[0][0]) + '부터', segBtns('dpYtM', [['views', '조회수'], ['watch', '시청 시간'], ['net', '구독자 증감'], ['shares', '공유']], DP.ytM));
    h += '<div class="dp-top"><div><small>' + (R === 'all' ? '전체 기간' : '최근 ' + R + '일') + ' ' + m[0] + '</small><b class="num">' + (m[2] ? m[2](tot) : fmtK(tot)) + '</b>' + periodCmp(rows, 0, m[1], R) + '</div>' + segBtns('dpYtR', [['90', '90일'], ['365', '1년'], ['all', '전체']], R) + '</div>';
    h += '<div class="chart" style="height:220px"><canvas id="dpYtC"></canvas></div><p class="note">' + (R === 'all' ? '달마다 합계' : R === '365' ? '주마다 합계' : '하루마다') + ' · 마지막 1~2일은 유튜브가 늦게 채워 낮게 보일 수 있어요</p>' + secClose;
    // 어디서 보러 왔나: 최근 1년에 올린 영상의 유입 경로(영상 전체 기간 값)
    const vids = D.items.filter(it => it.c === '유튜브' && it.d >= addDays(D.updated, -365) && !it.ad && ytId(it.u) && d.src[ytId(it.u)]);
    const pick = vids.filter(it => DP.ytS === 'all' || (DP.ytS === 'short' ? it.t === '1분 이하' : it.t !== '1분 이하'));
    const agg = {};
    pick.forEach(it => d.src[ytId(it.u)].forEach(p => { agg[p[0]] = (agg[p[0]] || 0) + p[1]; }));
    const sr = shareRows(Object.keys(agg).map(i => [audKo(d.srcN[i]), agg[i]]));
    h += secOpen('어디서 보러 왔나', '최근 1년에 올린 영상 ' + pick.length + '개 · 들어온 경로별 조회 비율 · 광고 영상 제외', segBtns('dpYtS', [['all', '전체'], ['short', '쇼츠'], ['long', '롱폼']], DP.ytS)) + (sr.length ? pbars(sr) : '<p class="d">이 조건의 유입 경로 자료가 없어요</p>') + secClose;
    // 누가 보나: 최근 28일
    const aud = (d.aud || []).filter(r => r[0] === '최근 28일'), kinds = [...new Set(aud.map(r => r[1]))];
    if (kinds.length) {
      h += secOpen('누가 보나', '최근 28일 시청자 · 유튜브 분석');
      // 구분마다 100% 막대 한 줄 + 상위 항목 칩(2026-10-20 「글이 많다」 — 긴 막대 목록 대신). 유입 경로는 위 칸에 있어 뺌
      kinds.filter(k => !/유입/.test(k)).forEach(k => { h += stackRow(k, aud.filter(r => r[1] === k).map(r => [r[2], r[3]]), chColor('유튜브')); });
      h += '<p class="note" title="13~17세는 유튜브가 일부만 세어 실제보다 낮게 나와요">조회 비율</p>' + secClose;
    }
    if ((d.kw || []).length) {
      const mx = d.kw[0][1];
      h += secOpen('어떤 검색어로 왔나', '최근 28일 · 채널 전체 유튜브 검색 유입 상위 10개') + pbars(d.kw.slice(0, 10).map(k => [k[0], k[1], k[1] / mx, '조회수 ' + fmtK(k[1])])).replace(/<b class="num">\d+%<\/b>/g, '') + secClose;
    }
    // 썸네일 노출과 노출 클릭률(유튜브 보고서 API, 2026-10-20~). 기간은 위 「채널 흐름」 버튼을 따름
    const im = d.imp || [];
    if (im.length) {
      const R2 = DP.ytR, e2 = im[im.length - 1][0], f2 = R2 === 'all' ? im[0][0] : addDays(e2, -Number(R2) + 1), sel = im.filter(r => r[0] >= f2);
      const n = sum(sel.map(r => r[1])), c = n ? sum(sel.map(r => r[1] * (r[2] || 0))) / n : null;
      h += secOpen('썸네일이 얼마나 눌렸나', '유튜브 보고서 · 썸네일이 보인 횟수와 누른 비율 · ' + dot(im[0][0]) + '부터', segBtns('dpYtI', [['imp', '노출'], ['ctr', '노출 클릭률']], DP.ytI));
      h += '<div class="dp-top"><div><small>' + (R2 === 'all' ? '전체 기간' : '최근 ' + R2 + '일') + ' 노출</small><b class="num">' + fmtK(n) + '</b><span>노출 클릭률 ' + pctA(c) + '</span></div></div>';
      h += '<div class="chart" style="height:200px"><canvas id="dpYtIC"></canvas></div><p class="note">노출 = 썸네일이 화면에 보인 횟수 · 유튜브가 보고서를 하루 이틀 늦게 만들어요</p>' + secClose;
    }
    // 형식별 몫(쇼츠·일반 영상·라이브)
    const ct = d.ctype || [];
    if (ct.length) {
      const R3 = DP.ytR, e3 = ct[ct.length - 1][0], f3 = R3 === 'all' ? ct[0][0] : addDays(e3, -Number(R3) + 1), sel = ct.filter(r => r[0] >= f3);
      const by = k => { const o = {}; sel.forEach(r => { const n = audKo(r[1]); o[n] = (o[n] || 0) + (r[k] || 0); }); return Object.keys(o).map(x => [x, o[x]]); };
      h += secOpen('형식별로 보면', (R3 === 'all' ? '전체 기간' : '최근 ' + R3 + '일') + ' · 쇼츠·일반 영상·라이브 비율 · 유튜브 분석') + stackRow('조회', by(2), chColor('유튜브')) + stackRow('시청 시간', by(3), chColor('유튜브')) + stackRow('새 구독', by(4), chColor('유튜브')) + secClose;
    }
    if ((d.pl || []).length) {
      const mx = d.pl[0][2];
      h += secOpen('재생목록', '전체 기간 · 재생목록에서 본 조회 상위 8개') + pbars(d.pl.slice(0, 8).map(p => [p[0], p[2], p[2] / mx, '영상 ' + fmt(p[1]) + '개 · 조회 ' + fmtK(p[2])])).replace(/<b class="num">\d+%<\/b>/g, '') + secClose;
    }
    return h;
  }
  // ── 홈 · 인스타그램 / hong
  const IG_M = { fol: ['팔로워', r => r[2], true], newF: ['새 팔로워', r => r[3]], reach: ['도달', r => r[4]], views: ['조회', r => r[5]], pv: ['프로필 방문', r => r[6]], link: ['링크 클릭', r => r[7]] };
  function igDeepHtml(d, ch) {
    const rows = (d.day || []).filter(r => r[0] === ch);
    let h = '';
    if (rows.length) {
      const m = IG_M[DP.igM], R = DP.igR, end = rows[rows.length - 1][1], from = R === 'all' ? rows[0][1] : addDays(end, -Number(R) + 1);
      const sel = rows.filter(r => r[1] >= from), first = sel.find(r => r[2] != null), lastR = sel.slice().reverse().find(r => r[2] != null);
      const big = m[2] ? (lastR ? fmt(lastR[2]) + '명' : '–') : fmtK(sum(sel.map(m[1])));
      const sub = m[2] ? (first && lastR && first !== lastR ? '<span class="' + dCls((lastR[2] - first[2]) / first[2]) + '">' + dot(first[1]) + '부터 ' + (lastR[2] >= first[2] ? '+' : '') + fmt(lastR[2] - first[2]) + '명</span>' : '') : periodCmp(rows, 1, m[1], R);
      h += secOpen('계정 흐름', chName(ch) + ' 계정 하루 단위 값 · ' + dot(rows[0][1]) + '부터', segBtns('dpIgM', [['fol', '팔로워'], ['newF', '새 팔로워'], ['reach', '도달'], ['pv', '프로필 방문'], ['link', '링크 클릭']], DP.igM));
      h += '<div class="dp-top"><div><small>' + (m[2] ? '지금 ' : (R === 'all' ? '전체 기간 ' : '최근 ' + R + '일 ')) + m[0] + '</small><b class="num">' + big + '</b>' + sub + '</div>' + segBtns('dpIgR', [['30', '30일'], ['90', '90일'], ['all', '전체']], R) + '</div>';
      h += '<div class="chart" style="height:220px"><canvas id="dpIgC"></canvas></div><p class="note">' + (R === 'all' ? '달마다 ' + (m[2] ? '마지막 값' : '합계') : '하루마다') + ' · 새 팔로워는 메타가 30일 전까지만 줘서 그 앞은 비어 있어요</p>' + secClose;
    }
    const dm = (d.demo || []).filter(r => r[0] === ch);
    if (dm.length) {
      const kinds = [...new Set(dm.map(r => r[1]))];
      h += secOpen('팔로워는 누구인가', (d.demoD && d.demoD[ch] ? dot(d.demoD[ch]) + ' 기록' : '최근 기록') + ' · 팔로워 분포');
      kinds.forEach(k => { h += stackRow(k, dm.filter(r => r[1] === k).map(r => [r[2], r[3]]), chColor(ch)); });
      h += secClose;
    }
    const st = (d.story || []).filter(r => r[0] === ch).slice(0, 10).sort((a, b) => (b[3] || 0) - (a[3] || 0));
    if (st.length) {
      // 표 대신 막대 + 판정 칩(2026-10-20 「표로 보여줄 거면 대시보드가 왜 필요하냐」). 평소 = 받아 둔 스토리 전체 조회 중간값
      const all = (d.story || []).filter(r => r[0] === ch && r[3] > 0), base = medOf(all.map(r => r[3])), mx = Math.max(...st.map(r => r[3] || 0)) || 1;
      h += secOpen('최근 스토리', '조회 · 스토리 ' + all.length + '개 평소 대비');
      h += '<div class="dp-top"><div><small>스토리 평소 조회</small><b class="num">' + fmt(Math.round(base || 0)) + '</b></div></div>';
      h += '<div class="stl">' + st.map(r => { const t = base && r[3] ? tierOf(r[3] / base) : null, ex = r[3] ? (r[12] || 0) / r[3] : null;
        return '<div class="stl-r" title="' + esc('도달 ' + fmt(r[4]) + (ex != null ? ' · 나간 비율 ' + pct0(ex) : '') + ' · 2시간마다 받아 둔 마지막 값') + '"><span class="stl-d">' + esc(md2(r[1].slice(0, 10)) + ' ' + r[1].slice(11, 16)) + '</span>' +
          '<span class="stl-b"><i style="width:' + ((r[3] || 0) / mx * 100).toFixed(1) + '%;background:' + chColor(ch) + '"></i></span><b class="num">' + fmtK(r[3]) + '</b>' + (t ? '<span class="tier ' + t[1] + '">' + t[0] + '</span>' : '') + '</div>'; }).join('') + '</div>';
      h += secClose;
    }
    const R = DP.igR, rng = R === 'all' ? '전체 기간' : '최근 ' + R + '일', fromOf = (rows, di) => R === 'all' ? rows[0][di] : addDays(rows[rows.length - 1][di], -Number(R) + 1);
    const ft = (d.ft || []).filter(r => r[0] === ch);
    if (ft.length) {
      const shr = rows => { const a = sum(rows.map(r => r[3])), t = sum(rows.map(r => (r[2] || 0) + (r[3] || 0) + (r[4] || 0))); return t ? a / t : null; };
      const f = fromOf(ft, 1), cur = shr(ft.filter(r => r[1] >= f)), prev = R === 'all' ? null : shr(ft.filter(r => r[1] < f && r[1] >= addDays(f, -Number(R))));
      h += secOpen('팔로워 밖으로 얼마나 퍼졌나', '도달한 사람 중 팔로워가 아닌 사람 비율 · 인스타 · ' + dot(ft[0][1]) + '부터');
      h += '<div class="dp-top"><div><small>' + rng + ' 비팔로워 도달</small><b class="num">' + pct0(cur) + '</b>' + (prev && cur != null ? '<span class="' + dCls(cur / prev - 1) + '">직전 ' + R + '일 ' + pct0(prev) + '</span>' : '') + '</div></div>';
      h += '<div class="chart" style="height:200px"><canvas id="dpIgFC"></canvas></div><p class="note">높을수록 팔로워가 아닌 새 사람에게 닿았어요</p>' + secClose;
    }
    const fo = (d.fol || []).filter(r => r[0] === ch && (r[2] != null || r[3] != null));
    if (fo.length) {
      const f = fromOf(fo, 1), sel = fo.filter(r => r[1] >= f), a = sum(sel.map(r => r[2])), b = sum(sel.map(r => r[3]));
      h += secOpen('팔로우와 언팔로우', '하루 단위 · 인스타 · ' + dot(fo[0][1]) + '부터');
      h += '<div class="dp-top"><div><small>' + rng + ' 늘어난 수</small><b class="num ' + (a - b >= 0 ? 'up' : 'down') + '">' + sgn(a - b) + fmt(a - b) + '명</b><span>팔로우 ' + fmt(a) + ' · 언팔로우 ' + fmt(b) + '</span></div></div>';
      h += '<div class="chart" style="height:180px"><canvas id="dpIgOC"></canvas></div>' + secClose;
    }
    const cm = d.cmt || {}, todo = (d.todo || []).filter(r => r[0] === ch);
    const ps = D.items.filter(it => it.c === ch && it.d >= addDays(D.updated, -90) && cm[igKey(it.u)]);
    const cn = sum(ps.map(it => cm[igKey(it.u)][0])), ok = sum(ps.map(it => cm[igKey(it.u)][1]));
    if (cn || todo.length) {
      h += secOpen('답하지 않은 댓글', '최근 30일 · 우리 계정이 답글을 달지 않은 댓글 · 누르면 게시물');
      h += '<div class="dp-top"><div><small>답 안 한 댓글</small><b class="num">' + fmt(todo.length) + '개</b>' + (cn ? '<span>최근 3달 댓글 ' + fmt(cn) + '개 중 답한 댓글 ' + pct0(ok / cn) + '</span>' : '') + '</div></div>';
      if (todo.length) h += '<ul class="cml">' + todo.slice(0, 8).map(r => '<li><a href="' + esc(r[4] || '#') + '" target="_blank" rel="noopener"><span class="cml-t">' + esc(r[2]) + '</span><small>' + esc(md2(r[1].slice(0, 10)) + ' ' + r[1].slice(11, 16)) + (r[3] ? ' · 좋아요 ' + fmt(r[3]) : '') + '</small></a></li>').join('') + '</ul>';
      h += secClose;
    }
    const rd = (d.reachDemo || []).filter(r => r[0] === ch);
    if (rd.length) {
      h += secOpen('이번 달 닿은 사람', (d.reachD && d.reachD[ch] ? dot(d.reachD[ch]) + ' 기록' : '최근 기록') + ' · 도달·반응한 사람 분포 · 매주 월요일');
      [...new Set(rd.map(r => r[1]))].forEach(m => [...new Set(rd.filter(r => r[1] === m).map(r => r[2]))].forEach(k => { h += stackRow(m.replace('한 사람', '') + ' · ' + k, rd.filter(r => r[1] === m && r[2] === k).map(r => [r[3], r[4]]), chColor(ch)); }));
      h += secClose;
    }
    // 상대 계정이 올린 공동작업(2026-10-21): API는 좋아요·댓글만, 조회는 「공동작업(상대 게시)」 탭에 사람이 적은 값. 평소 계산에는 넣지 않음
    const co = ch === '인스타그램' ? (d.collab || []) : [];
    if (co.length) {
      const lk = medOf(D.items.filter(it => it.c === ch && !it.ad && it.t !== '스토리' && it.d >= addDays(D.updated, -365) && it.d <= addDays(D.updated, -AGE_MIN)).map(it => { const v = last(it); return v ? v[1] : null; }));
      // 도달이 있으면(앱 인사이트 캡처) 우리 인스타 도달 평소와 견줌 — 우리 게시물 평가도 도달 기준
      const rk = medOf(D.items.filter(it => it.c === ch && !it.ad && it.t !== '스토리' && it.r && it.d >= addDays(D.updated, -365) && it.d <= addDays(D.updated, -AGE_MIN)).map(it => it.r));
      // 2026-11-01 「가독성 있게」: 숫자 7개를 한 줄에 잇던 것 → 오른쪽 큰 값 = 우리 평소 대비(판단), 아랫줄 = 올린 계정 · 날짜, 오른쪽 보조 = 조회. 나머지 숫자는 마우스 올림
      const coX = x => x >= 10 ? xf(x) : vsP(x);
      h += secOpen('상대 계정이 올린 공동작업', '오른쪽 = 우리 평소 대비 · 좋아요·댓글은 매시간 · 조회·도달·공유·저장은 앱 인사이트에서 본 값 · 우리 평소 계산에는 넣지 않아요');
      const coS = r => r[7] != null && rk ? r[7] / rk : r[5] != null && lk ? r[5] / lk : -1;
      h += '<div class="hm-list">' + co.slice().sort((a, b) => coS(b) - coS(a)).slice(0, 10).map(r => { const x = r[7] != null && rk ? ['도달', r[7] / rk] : r[5] != null && lk ? ['좋아요', r[5] / lk] : null;
        return hmRow({ tag: 'a', attr: 'href="' + esc(r[0]) + '" target="_blank" rel="noopener"', t: esc(r[4] || r[0]),
          v: x ? x[0] + ' ' + coX(x[1]) : '', vc: x ? (xCls(x[1]) === 'flat' ? 'mu' : xCls(x[1])) : '',
          m: '<b class="hm-who">@' + esc(r[1]) + '</b>' + (r[3] ? ' · ' + esc(dot(r[3])) : ''), r: r[2] != null ? '조회 ' + fmtK(r[2]) : r[5] != null ? '좋아요 ' + fmtK(r[5]) : '',
          tip: [['조회', r[2]], ['좋아요', r[5]], ['댓글', r[6]], ['도달', r[7]], ['공유', r[8]], ['저장', r[9]]].filter(y => y[1] != null).map(y => y[0] + ' ' + fmt(y[1])).join(' · ') }); }).join('') + '</div>' + secClose;
    }
    return h;
  }
  function wireDeep(chs) {
    const box = $('deep'); if (!box || chs.length !== 1) return;
    const ch = chs[0], isYt = ch === '유튜브', name = isYt ? 'yt' : 'ig', title = isYt ? '채널 흐름' : '계정 흐름';
    box.innerHTML = deepWait(title);
    loadPart(name).then(d => {
      if (!$('deep') || S.ch !== ch || S.view !== 'brief') return;
      if (!d) { $('deep').innerHTML = deepFail(title); return; }
      const paint = () => {
        $('deep').innerHTML = isYt ? ytDeepHtml(d) : igDeepHtml(d, ch);
        if (isYt && (d.day || []).length) { const m = YT_M[DP.ytM]; deepChart('dpYtC', d.day, 0, m[1], DP.ytR, { name: m[0], col: chColor(ch), f: m[2] }); }
        if (!isYt) { const rows = (d.day || []).filter(r => r[0] === ch); if (rows.length) { const m = IG_M[DP.igM]; deepChart('dpIgC', rows, 1, m[1], DP.igR, { name: m[0], col: chColor(ch), line: m[2] }); } }
        if (isYt && $('dpYtIC')) deepChart('dpYtIC', d.imp, 0, DP.ytI === 'ctr' ? r => r[2] : r => r[1], DP.ytR, DP.ytI === 'ctr' ? { name: '노출 클릭률', col: chColor(ch), line: true, f: pctA, tf: pctA } : { name: '노출', col: chColor(ch) });
        if (!isYt && $('dpIgFC')) { const ft = d.ft.filter(r => r[0] === ch); deepChart('dpIgFC', ft, 1, r => { const t = (r[2] || 0) + (r[3] || 0) + (r[4] || 0); return t ? r[3] / t : null; }, DP.igR, { name: '비팔로워 몫', col: chColor(ch), line: true, f: pct0, tf: pct0 }); }
        if (!isYt && $('dpIgOC')) deepChart('dpIgOC', d.fol.filter(r => r[0] === ch && (r[2] != null || r[3] != null)), 1, r => (r[2] || 0) - (r[3] || 0), DP.igR, { name: '늘어난 수', col: chColor(ch), f: v => sgn(v) + fmt(v) + '명' });
        [['dpYtM', 'ytM'], ['dpYtR', 'ytR'], ['dpYtS', 'ytS'], ['dpYtI', 'ytI'], ['dpIgM', 'igM'], ['dpIgR', 'igR']].forEach(p => { const el = $(p[0]); if (el) el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { DP[p[1]] = b.dataset.v; paint(); })); });
        wireScroll();
      };
      paint();
    });
  }
  // ── 상세 패널: 유튜브 영상 「시청 분석」 · 인스타 게시물 「게시물 인사이트」
  function deepDetailHtml(it) {
    if (it.c === '유튜브' && ytId(it.u)) return '<div class="gap"></div><section class="dsec" id="dDeep"><h3 class="dh3">시청 분석</h3><div class="h" id="dDeepB">분석 데이터를 불러오는 중이에요</div></section>';
    if ((it.c === '인스타그램' || it.c === 'hong._.video') && it.u) return '<div class="gap"></div><section class="dsec" id="dDeep"><h3 class="dh3">게시물 인사이트</h3><div class="h" id="dDeepB">분석 데이터를 불러오는 중이에요</div></section>';
    return '';
  }
  // 같은 채널·형식, 최근 1년·올린 지 14일 지난 게시물(광고 제외)의 중간값
  const peerOf = (it, f) => medOf(D.items.filter(x => x !== it && x.c === it.c && x.t === it.t && !x.ad && x.d >= addDays(D.updated, -365) && x.d <= addDays(D.updated, -AGE_MIN)).map(f));
  // 상세 칸(2026-11-10 「깔끔하게 디자인화」): 회색 칸 = 이름 · 큰 값 · (평소 값 · 평소 대비, 높을수록 좋은 지표만 색)
  // g = 올린 지 14일 전: 다 자란 게시물과 견준 값이라 색 없이 회색(2026-11-10 「각 데이터마다 평균 대비 %」)
  const tileP = (k, v, p, r, g, inv) => '<div class="kt"><span>' + esc(k) + '</span><b>' + v + '</b>' + (p ? '<small class="' + (g ? (!inv && r > 0 && xCls(r) === 'up' ? 'up' : 'flat') /* 모이는 중: 이미 평소를 넘긴 ▲만 파랑(쌓이는 값이라 내려가지 않음), ▼는 아직 자라는 중이라 회색 — 2026-12-02 */ : r > 0 ? xCls(inv ? 1 / r : r) : 'flat') + '"' + (g ? ' title="올린 지 14일 전이라 아직 모이는 중 · 평소는 다 자란 게시물 값"' : '') + '>평소 ' + p + (r > 0 ? ' · ' + (g ? '지금 ' : '') + (r >= 2 ? '▲ ' + fmt(Math.round(r)) + '배' : dTxt(r - 1, 1)) : '') + '</small>' : '') + '</div>';
  // 개수 칸: 같은 채널·형식 1년 중간값(peerOf)과 견줌, 광고는 비교 안 함
  const tileC = (it, k, val, f, fm, g, inv) => { fm = fm || fmt; const p = val == null || it.ad ? null : peerOf(it, f); return tileP(k, val == null ? '–' : fm(val), p == null ? '' : fm(p), val != null && p > 0 ? val / p : null, g == null ? young(it) : g, inv); };
  // 인스타 광고 게시물: part=ig post[6]·[7] = 조회·좋아요(광고 포함, total_views·total_likes). 보드 기본 값(it.v)은 오가닉
  function adTop(it, a, v) {
    const tv = a[6], tl = a[7], ov = v[0], ol = v[1];
    if (tv == null || ov == null || tv < ov) return;
    const big = document.querySelector('#dChart .dbig');
    if (big && big.firstChild && big.firstChild.nodeType === 3) { big.firstChild.nodeValue = fmt(tv); const sm = big.querySelector('small'); if (sm) sm.textContent = '광고 포함 · 오가닉 ' + fmt(ov) + ' + 광고로 ' + fmt(tv - ov); sm.title = '광고 영상이라 평소 대비는 계산하지 않아요'; }
    const cn = document.querySelector('#dChart p.note'); if (cn && !/오가닉/.test(cn.textContent)) cn.insertAdjacentHTML('beforeend', ' · 그래프는 오가닉만');
    const hb = document.querySelector('#detail .dh .ctr b'); if (hb) hb.textContent = '조회 ' + fmtK(tv) + ' · 광고 포함';
    document.querySelectorAll('#dMet .ktg:not(.r2) .kt').forEach(kt => {
      const sp = kt.querySelector('span'), b = kt.querySelector('b'); if (!sp || !b) return;
      const set = (lab, val, o) => { sp.textContent = lab; b.textContent = fmt(val); let sm = kt.querySelector('small'); if (!sm) { sm = document.createElement('small'); kt.appendChild(sm); } sm.className = 'flat'; sm.removeAttribute('title'); sm.textContent = '오가닉 ' + fmt(o) + ' · 광고로 +' + fmt(val - o); };
      if (sp.textContent === '조회') set('조회(광고 포함)', tv, ov);
      else if (sp.textContent === '좋아요' && tl != null && ol != null && tl >= ol) set('좋아요(광고 포함)', tl, ol);
    });
  }
  function wireDeepDetail(it) {
    const box = $('dDeepB'); if (!box) return;
    const same = () => $('dDeepB') === box && !$('detail').hidden;
    if (it.c === '유튜브') {
      const id = ytId(it.u);
      loadPart('yt').then(d => {
        if (!same()) return;
        const a = d && d.vid[id], s = d && d.src[id];
        if (!a && !s) { box.innerHTML = '이 영상은 분석 자료가 아직 없어요 · 2024년 이후 영상만 받아요'; return; }
        let h = '';
        const yq = i => x => { const q = d.vid[ytId(x.u)]; return q ? q[i] : null; }, ys = (o, i) => x => { const q = d[o] && d[o][ytId(x.u)]; return q ? q[i] : null; };
        if (a) {
          const per = (x, v) => x && x[0] > 0 && v != null ? v / x[0] * 1000 : null;
          const net = a[0] == null ? null : a[0] - (a[1] || 0), pNet = peerOf(it, x => { const q = d.vid[ytId(x.u)]; const v = last(x); return q && v && v[0] > 0 ? (q[0] - (q[1] || 0)) / v[0] * 1000 : null; });
          const pAvp = peerOf(it, x => { const q = d.vid[ytId(x.u)]; return q ? q[3] : null; });
          h += '<div class="ktg">' + tileC(it, '구독 증가', a[0], yq(0)) + tileC(it, '구독 감소', a[1], yq(1), null, null, true) + tileP('조회 1천 회당 늘어난 구독자', per(last(it), net) == null ? '–' : per(last(it), net).toFixed(1) + '명', pNet == null ? '' : pNet.toFixed(1) + '명', per(last(it), net) != null && pNet > 0 ? per(last(it), net) / pNet : null)
            + tileC(it, '공유', a[2], yq(2)) + tileP('평균 시청률', a[3] == null ? '–' : a[3].toFixed(1) + '%', pAvp == null ? '' : pAvp.toFixed(1) + '%', a[3] != null && pAvp > 0 ? a[3] / pAvp : null) + tileC(it, '시청 시간', a[4], yq(4), m => fmt(m / 60) + '시간') + '</div>';
        }
        const vi = d.vimp && d.vimp[id], vx = d.vx && d.vx[id], vc = d.cm && d.cm[id];
        if (vi || vx || vc) {
          const pc = peerOf(it, x => { const q = d.vimp && d.vimp[ytId(x.u)]; return q && q[0] >= 100 ? q[1] : null; });
          h += '<div class="ktg">';
          if (vi) h += tileC(it, '노출', vi[0], ys('vimp', 0), fmtK) + tileP('노출 클릭률', pctA(vi[1]), pc == null ? '' : pctA(pc), pc > 0 && vi[1] != null ? vi[1] / pc : null);
          if (vx && vx[0] != null) h += tileC(it, '재생목록에 담음', vx[0], ys('vx', 0));
          if (vx && vx[3] > 0 && vx[4] > 0) h += tileC(it, '카드 클릭률', (vx[4] || 0) / vx[3], x => { const q = d.vx && d.vx[ytId(x.u)]; return q && q[3] > 0 ? (q[4] || 0) / q[3] : null; }, pctA, false);
          if (vc) h += tileC(it, '댓글', vc[0], ys('cm', 0), c => fmt(c) + '개') + tileC(it, '우리가 답한 댓글', vc[1], ys('cm', 1), c => fmt(c) + '개');
          h += '</div>';
        }
        if (s && s.length) h += '<h3 class="sub">어디서 보러 왔나</h3>' + pbars(shareRows(s.map(p => [audKo(d.srcN[p[0]]), p[1]])));
        h += '<div id="dYv2"></div>';
        h += '<h3 class="sub">어디까지 봤나</h3><div id="dRet"><p class="d">불러오는 중이에요</p></div><h3 class="sub">어떤 검색어로 왔나</h3><div id="dKw"><p class="d">불러오는 중이에요</p></div>';
        box.innerHTML = h; box.classList.remove('h');
        loadPart('yv', id).then(v => {
          if (!same() || !$('dRet')) return;
          const ret = v && v.ret || [], kw = v && v.kw || [];
          if (ret.length) {
            $('dRet').innerHTML = '<div class="chart" style="height:200px"><canvas id="aCanvas"></canvas></div><p class="note">가로 = 영상 진행(%) · 세로 = 그 지점을 보고 있던 비율 · 점선 = 비슷한 길이 영상과 비교(0.5면 보통)</p>';
            draw('aCanvas', { type: 'line', data: { labels: ret.map(r => Math.round(r[0] * 100) + '%'), datasets: [
              { label: '시청 비율', data: ret.map(r => r[1]), borderColor: chColor('유튜브'), borderWidth: 2, pointRadius: 0, cubicInterpolationMode: 'monotone' },
              { label: '비슷한 영상 대비', data: ret.map(r => r[2]), borderColor: css('--muted'), borderDash: [6, 3], borderWidth: 1.5, pointRadius: 0, yAxisID: 'y2' }] },
              options: chartOpts({ scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: { display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 4, callback: v => pct0(v) } }, y2: { display: false, min: 0, max: 1 } },
                plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ' ' + (c.datasetIndex ? c.raw.toFixed(2) : pct0(c.raw)) } } } }) });
          } else $('dRet').innerHTML = '<p class="d">어디까지 봤는지 자료가 없어요 · 최근 90일 영상만 매주 받아요</p>';
          if ($('dYv2')) $('dYv2').innerHTML = ytVidMore(v);
          $('dKw').innerHTML = kw.length ? pbars(kw.slice(0, 8).map(k => [k[0], k[1], k[1] / kw[0][1], '조회수 ' + fmtK(k[1])])).replace(/<b class="num">\d+%<\/b>/g, '') : '<p class="d">유튜브 검색으로 들어온 기록이 없어요</p>';
        });
      });
      return;
    }
    loadPart('ig').then(d => {
      if (!same()) return;
      const a = d && d.post[igKey(it.u)];
      if (!a) { box.innerHTML = '이 게시물은 추가 지표가 아직 없어요'; return; }
      const more = igPostMore(d, it);
      const v = last(it) || [], reach = it.r;
      const k1 = (n, b) => n == null || !(b > 0) ? null : n / b * 1000;
      const pk = i => peerOf(it, x => { const q = d.post[igKey(x.u)]; return q && q[i] != null && x.r > 0 ? q[i] / x.r * 1000 : null; });
      const pw = peerOf(it, x => { const q = d.post[igKey(x.u)]; return q ? q[4] : null; });
      const f1 = x => x == null ? '' : x.toFixed(1) + '명';
      const iq = i => x => { const q = d.post[igKey(x.u)]; return q ? q[i] : null; }, nm = c => fmt(c) + '명';
      let h = '<div class="ktg">';
      // 광고 포함 조회(2026-12-13): 「인스타 게시물 추가」 M~P열(total_views 등). 보드의 조회·좋아요는 메타 문서상 오가닉만이라 광고 게시물은 둘을 함께
      // 2026-12-13 담당자 「콘텐츠 누르면 광고로 얻은 데이터는 안 잡히는데?」: 맨 아래 칸이라 안 보였음 → 큰 숫자·지표 칸의 조회·좋아요를 광고 포함으로 바꾸고 오가닉은 작은 글씨로
      if (it.ad) adTop(it, a, v);
      if (a[0] != null) h += tileC(it, '팔로우 유입', a[0], iq(0), nm) + tileP('도달 1천 명당 팔로우', f1(k1(a[0], reach)) || '–', f1(pk(0)), k1(a[0], reach) != null && pk(0) > 0 ? k1(a[0], reach) / pk(0) : null);
      if (a[1] != null) h += tileC(it, '프로필 방문', a[1], iq(1));
      if (a[2] != null) h += tileC(it, '프로필 활동', a[2], iq(2)) + tileP('도달 1천 명당 프로필 활동', f1(k1(a[2], reach)) || '–', f1(pk(2)), k1(a[2], reach) != null && pk(2) > 0 ? k1(a[2], reach) / pk(2) : null);
      if (a[3] != null) h += tileC(it, '상호작용', a[3], iq(3));
      if (a[4] != null) h += tileP('릴스 평균 시청', a[4].toFixed(1) + '초', pw == null ? '' : pw.toFixed(1) + '초', pw > 0 ? a[4] / pw : null);
      if (a[5] != null) h += tileC(it, '릴스 총 시청', a[5], iq(5), s => fmt(s / 3600) + '시간');
      h += more[0] + '</div>' + more[1] + '<p class="note">평소 = 같은 채널·형식 최근 1년 게시물 중간값 · 팔로우 유입은 피드 게시물만, 릴스 시청은 릴스만 메타가 줘요</p>';
      box.innerHTML = h; box.classList.remove('h');
    });
  }
  // 영상 하나 더 보기(2026-10-20 수집 추가분): 구독 여부·연령·성별, 노출 경로, 최종 화면, 공감 많은 댓글
  function ytVidMore(v) {
    if (!v) return '';
    let h = '';
    const col = chColor('유튜브');
    const sub = v.sub || [], age = v.age || [];
    if (sub.length || age.length) {
      const ag = {}, gd = {};
      age.forEach(r => { ag[r[0]] = (ag[r[0]] || 0) + r[2]; gd[r[1]] = (gd[r[1]] || 0) + r[2]; });
      h += '<h3 class="sub">누가 봤나</h3>' + stackRow('구독 여부', sub.map(r => [r[0], r[1]]), col) + stackRow('연령', Object.keys(ag).map(k => [k.replace(/^age/, '').replace('-', '~') + '세', ag[k]]), col) + stackRow('성별', Object.keys(gd).map(k => [k, gd[k]]), col);
    }
    const is = (v.isrc || []).filter(r => r[1] > 0);
    if (is.length) {
      const tot = sum(is.map(r => r[1]));
      h += '<h3 class="sub">썸네일이 어디서 보였나</h3>' + pbars(is.slice(0, 6).map(r => [YTR_SRC[r[0]] || r[0], r[1], r[1] / tot, '노출 ' + fmtK(r[1]) + ' · 클릭률 ' + pctA(r[2] / r[1])]));
    }
    const en = (v.end || []).filter(r => r[1] > 0);
    if (en.length) h += '<h3 class="sub">최종 화면</h3><div class="ktg">' + en.slice(0, 4).map(r => tileP(r[0], '클릭 ' + fmt(r[2]) + ' <small class="mu">· 노출 ' + fmtK(r[1]) + '</small>')).join('') + '</div>';
    const cm = v.cm || [];
    if (cm.length) h += '<h3 class="sub">공감을 많이 받은 댓글</h3><ul class="cml">' + cm.map(r => '<li><span class="cml-t">' + esc(r[1]) + '</span><small>' + esc(r[0] ? md2(r[0]) : '') + ' · 좋아요 ' + fmt(r[2]) + (r[3] ? ' · 답글 ' + fmt(r[3]) : '') + '</small></li>').join('') + '</ul>';
    return h;
  }
  const YTR_SRC = {};
  // 인스타 게시물 더 보기: 프로필에서 누른 것, 릴스 건너뛰기, 댓글 답한 비율
  function igPostMore(d, it) {
    const k = igKey(it.u), pm = (d.pm && d.pm[k]) || [], cm = d.cmt && d.cmt[k];
    let t = '';
    const one = n => pm.find(x => x[0] === n && x[1] === '전체');
    const sk = one('릴스 건너뛰기 비율');
    if (sk) t += tileP('릴스 건너뛰기', sk[2] > 1 ? sk[2].toFixed(1) + '%' : pct0(sk[2]));
    const xp = one('함께 올린 곳(페이스북 등) 조회'), fb = one('페이스북 조회');
    if (xp && xp[2] > 0) t += tileP('다른 앱에서 본 조회', fmt(xp[2]));
    if (fb && fb[2] > 0) t += tileP('페이스북 조회', fmt(fb[2]));
    if (cm) { const cq = i => x => { const q = d.cmt && d.cmt[igKey(x.u)]; return q ? q[i] : null; }; t += tileC(it, '댓글', cm[0], cq(0), c => fmt(c) + '개') + tileC(it, '우리가 답한 댓글', cm[1], cq(1), c => fmt(c) + '개'); }
    const act = pm.filter(x => x[0] === '프로필 활동' && x[1] && x[1] !== '전체' && x[2] > 0).map(x => [audKo(x[1]), x[2]]);
    return [t, (act.length ? '<h3 class="sub">프로필에서 누른 것</h3>' + pbars(shareRows(act)) : '')];
  }

  // ───────── 오늘(2026-10-20 「수시로 들어가는데 매번 같은 내용이면 새로 알 게 없다」): ?part=today ─────────
  // 어제·오늘 올린 게시물의 지금 값과 계정 숫자를 API로 바로 받음(서버 캐시 10분). 화면을 연 동안 10분마다, 다른 탭에 갔다 오면 다시 받음
  // 「지난번에 본 뒤」: 이 기기에서 마지막으로 본 값(localStorage)과 비교. 다른 탭으로 나갈 때 지금 값을 저장
  const TD = { d: null, at: 0, p: null, chs: null, seen: null, timer: null };
  const TD_SEEN = 'sb-today-seen';
  try { TD.seen = JSON.parse(localStorage.getItem(TD_SEEN) || 'null'); } catch (e) { TD.seen = null; }
  function tdLive(d) {
    if (!d || typeof D === 'undefined' || !D || !D.items) return;
    (d.posts || []).forEach(p => { const it = tdItem(p); if (!it) return; it.T = [p.v, p.l, p.cm, p.sh, p.sv]; if (p.r != null) it.r = mx2(p.r, it.r); });
  }
  function loadToday(force) {
    if (TD.p) return TD.p;
    if (!force && TD.d && Date.now() - TD.at < 9 * 60 * 1000) return Promise.resolve(TD.d);
    TD.p = new Promise(res => {
      const done = d => { TD.p = null; if (d && !d.error && d.posts) { TD.d = d; TD.at = Date.now(); tdLive(d); if (window.SNS_API_URL) cacheTodayPut(d); } res(TD.d); };
      if (!window.SNS_API_URL) { fetch('part_today.json').then(r => r.ok ? r.json() : null).then(done, () => done(null)); return; }
      const cb = '__sbP' + (++partSeq), sc = document.createElement('script');
      const t = setTimeout(() => { window[cb] = () => {}; done(null); }, 45000);
      window[cb] = d => { clearTimeout(t); delete window[cb]; sc.remove(); done(d); };
      sc.onerror = () => { clearTimeout(t); done(null); };
      sc.src = window.SNS_API_URL + '?part=today' + (force ? '&fresh=1' : '') + '&callback=' + cb + (KEY ? '&key=' + encodeURIComponent(KEY) : '') + '&t=' + Date.now();
      document.body.appendChild(sc);
    });
    return TD.p;
  }
  // 반응률 = 인스타 (좋아요+댓글+공유+저장) ÷ 도달, 유튜브·hong (좋아요+댓글) ÷ 조회 — 밤 브리핑과 같은 기준. 비율이라 올린 지 몇 시간이어도 견줄 수 있음
  const tdReact = (c, l, cm, sh, sv, r, v) => c === '인스타그램' ? (r > 0 ? ((l || 0) + (cm || 0) + (sh || 0) + (sv || 0)) / r : null) : (v > 0 ? ((l || 0) + (cm || 0)) / v : null);
  const TD_RX = {};
  const TD_MIN = [300, 100]; // 반응 판정 최소: 인스타 도달 · 유튜브·hong 조회
  function tdUsual(c, t) {
    const k = c + '|' + t; if (k in TD_RX) return TD_RX[k];
    const same = x => x === t || (c === 'hong._.video' && /릴스/.test(x) && /릴스/.test(t));
    const a = D.items.filter(x => x.c === c && same(x.t) && !x.ad && !x.hid && x.d >= addDays(D.updated, -365) && x.d <= addDays(D.updated, -AGE_MIN))
      .map(x => { const h = last(x); return h ? tdReact(c, h[1], h[2], h[3], h[4], x.r, h[0]) : null; }).filter(v => v != null);
    return (TD_RX[k] = a.length >= MIN_N ? median(a) : null);
  }
  // 도달 대비 공유율(j=3)·반응률(j=0, 좋아요+댓글+공유+저장) 평소: 같은 채널·형식 최근 1년(다 자란 게시물) 중간값
  function tdRate(c, t, j) {
    const k = c + '|' + t + '|' + j; if (k in TD_RX) return TD_RX[k];
    const a = D.items.filter(x => x.c === c && x.t === t && !x.ad && !x.hid && x.r > 0 && x.d >= addDays(D.updated, -365) && x.d <= addDays(D.updated, -AGE_MIN))
      .map(x => { const h = last(x); return !h ? null : j === 0 ? ((h[1] || 0) + (h[2] || 0) + (h[3] || 0) + (h[4] || 0)) / x.r : h[j] != null ? h[j] / x.r : null; }).filter(v => v != null);
    return (TD_RX[k] = a.length >= MIN_N ? median(a) : null);
  }
  const tdAgo = (at, now) => { const m = Math.max(0, Math.round((now - new Date(at + ':00+09:00')) / 60000)); return m < 60 ? m + '분 전' : m < 24 * 60 ? Math.floor(m / 60) + '시간 전' : '어제 ' + at.slice(11, 16); }; // 목록 아랫줄이 한 줄에 들어가게 시간 단위까지만(2026-10-23)
  // 인스타 주소는 /p/·/reel/이 섞여 있어 짧은 코드로 맞춤
  const igCode = u => (String(u || '').match(/\/(?:p|reel|reels|tv)\/([^/?#]+)/) || [])[1] || igKey(u);
  // 업로드 전 예상(2026-10-27 「링크를 줘서 업로드를 알린 콘텐츠는 예상치가 보이면」): fc.json(예상 기록.tsv에서 게시 주소 있는 줄, 빌드 때 넣음) → 게시물 키로 찾음
  const FC = (window.SNS_FC && window.SNS_FC.s) || {};
  const fcOf = (c, u, id) => { const a = FC[c === '유튜브' ? (id || ytId(u)) : igCode(u)]; return a ? { lo: a[0], hi: a[1], rate: a[2], rev: a[3], fmt: a[4], act: a[6], inR: a[7] } : null; };
  const fcRange = f => fmtK(f.lo) + '~' + fmtK(f.hi);
  // 지금 조회가 예상 범위 어디쯤인지(판정은 게시 14일 뒤 예상 기록에 채워진 값이 먼저)
  const fcState = (f, v) => {
    const j = { '안': ['범위 안', 'up'], '높음': ['예상보다 높음', 'up'], '낮음': ['예상보다 낮음', 'down'] }[f.inR];
    if (j) return j;
    if (v == null) return ['', ''];
    return v > f.hi ? ['벌써 상한 넘음', 'up'] : v >= f.lo ? ['지금 범위 안', ''] : ['하한까지 ' + Math.round(v / f.lo * 100) + '%', 'mu'];
  };
  const tdItem = p => D.items.find(it => it.c === p.c && (p.c === '유튜브' ? ytId(it.u) === p.id : igCode(it.u) === igCode(p.u)));
  function todayShell(chs) {
    TD.chs = chs;
    return TD.d ? todayInner(chs) : '<section class="sec hm"><div class="hm-hero"><span class="hm-lab">오늘</span><span class="hm-note">지금 값을 받는 중이에요</span></div>' + secClose;
  }
  // 오늘 칸(2026-10-22 홈 위계 시안 반영 「바꾸자」): 큰 숫자 하나(어제·오늘 게시물 조회와 평소 비교) → 카드 없는 지표 한 줄 → 게시물 목록 줄 → 게시 예정 → 팔로워 한 줄. 그래프·팔로워 추이는 접어 둠
  // 목록 썸네일(2026-10-22, 토스·Stripe 목록처럼 왼쪽 작은 그림): 인스타·hong = 서버가 받은 img, 유튜브 = 영상 번호로 만든 주소
  // 지금 반응 판정(2026-12-13 담당자 「배포해」, 홈 시안 「지금 반응할 일」): 같은 시간 평소 대비(vr)와 반응 평소 대비(r)로 한 단어
  // 밀어주기 = 올린 지 2시간 이상 · 조회 평소 1.3배 이상 · 반응 평소 이상 / 손보기 = 6시간 이상 · 조회 평소 0.7배 아래 / 지켜보기 = 6시간 전 / 그대로 = 나머지
  // 기준값은 첫 값(근거 없음) — 지난 게시물에 대 보고 TV만 고침
  // 2026-12-18 지난 게시물 33건에 대 봄(담당자 「배포해」, 보고서 「24시간 값으로 14일 결과 맞히기 검증」 3-1절): 1.3배·0.7배 유지, 광고 후보는 2배 이상(ad)일 때만
  const TV = { push: 1.3, fix: 0.7, h: 6, h0: 2, ad: 2 };
  // 최종 예상 도달(2026-12-18): 24시간 도달 × 같은 채널·형식 지난 글의 「최종 ÷ 24시간」 10~90% 범위. 14일 지난·광고 아닌 글이 MIN_N개 이상일 때만(인스타 릴스는 아직 적어 안 나옴)
  function tdFinal(it) {
    const R = x => x.sp && x.sp[3] && x.sp[3][2] > 0 ? x.sp[3][2] : null, r24 = it && !it.ad ? R(it) : null;
    if (r24 == null) return '';
    const a = D.items.filter(x => x !== it && x.c === it.c && x.t === it.t && !x.ad && !x.x && !x.hid && x.r > 0 && R(x) && daysBetween(x.d, D.updated) >= 14).map(x => x.r / R(x)).sort((p, q) => p - q);
    if (a.length < MIN_N) return '';
    const q = p => { const i = (a.length - 1) * p, f = Math.floor(i); return a[f] + (a[Math.min(f + 1, a.length - 1)] - a[f]) * (i - f); };
    return ' · 최종 예상 도달 ' + fmtK(Math.round(r24 * q(0.1))) + '~' + fmtK(Math.round(r24 * q(0.9)));
  }
  function tdVerdict(p, now) {
    const den = p.c === '인스타그램' ? p.r : p.v, few = den != null && den < TD_MIN[p.c === '인스타그램' ? 0 : 1];
    const rx = tdReact(p.c, p.l, p.cm, p.sh, p.sv, p.r, p.v), u = tdUsual(p.c, p.t), r = rx != null && u && !few ? rx / u : null;
    const vb = p.v == null ? null : tdBase(p, now), yt6 = p.c === '유튜브' && vb && vb.h < 6;
    const vr = vb && (vb.k === 'h' || vb.h >= 20) && !yt6 ? p.v / vb.v : null;
    const h = (now - new Date(p.at + ':00+09:00')) / 3600000;
    let w = '', cls = 'mu', why = '';
    if (vr != null) {
      if (h >= TV.h0 && vr >= TV.push && r != null && r >= 1) { w = '밀어주기'; cls = 'up'; why = '조회·반응 모두 평소보다 빨라요 · 스토리 재공유' + (vr >= TV.ad ? '·광고 후보' : ''); }
      else if (h >= TV.h && vr < TV.fix) { w = '손보기'; cls = 'down'; why = '평소보다 느려요 · ' + (p.c === '유튜브' ? '썸네일·제목 확인' : '캡션 첫 줄·고정 댓글 확인'); }
      else if (h < TV.h) { w = '지켜보기'; why = '올린 지 6시간 전이라 아직 판정하지 않아요'; }
      else { w = '그대로'; why = vr >= TV.push ? '조회는 빠르지만 반응이 평소 아래예요' : '따로 할 일 없어요'; }
    } else if (yt6) { w = '지켜보기'; why = '유튜브는 6시간 뒤부터 비교해요'; }
    if (w && p.c !== '유튜브') why += tdFinal(tdItem(p));
    return { few, rx, u, r, vb, yt6, vr, h, w, cls, why };
  }
  const tdThumb = (p, rk) => { const src = p.img || (p.c === '유튜브' && /^[\w-]{11}$/.test(p.id) ? ytThumb(p.id, ytShortish(p.t)) : ''); return '<span class="hm-th" style="--c:' + chColor(p.c) + '" aria-hidden="true">' + (src ? '<img src="' + esc(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer" ' + IMG_ERR + '>' : '') + (rk ? '<span class="ov-rk num' + (rk === 1 ? ' r1' : '') + '">' + rk + '</span>' : '') + '</span>'; };
  // 홈 시안 2(2026-10-23 「이대로」, 캔버스 「디자인 기준」): 글자 40·20·16·14, 굵기 400·700, 카드 둥글기 16 · 버튼 알약, 간격 8·12·16·24.
  // 목록은 모두 hmRow 한 모양 — 윗줄 = 제목 + 오른쪽 값, 아랫줄 = 채널 색 글자 · 이름표 + 오른쪽 보조
  function hmRow(o) {
    const tag = o.tag || 'div';
    return '<' + tag + ' class="hm-row' + (o.cls ? ' ' + o.cls : '') + '"' + (o.attr ? ' ' + o.attr : '') + (o.tip ? ' title="' + esc(o.tip) + '"' : '') + '>' + (o.thumb || '') +
      '<span class="hm-rb"><span class="hm-r1"><span class="hm-t">' + (o.thumb && o.thumb.indexOf('class="ad-th"') >= 0 ? AD_TAG : '') + o.t + '</span>' + (o.v ? '<b class="num ' + (o.vc || '') + '">' + o.v + '</b>' : '') + '</span>' +
      '<span class="hm-r2"><span class="hm-m">' + (o.c ? chTxt(o.c) + (o.m ? chSep(o.c) : '') : '') + (o.m || '') + '</span>' + (o.r ? '<span class="hm-x">' + o.r + '</span>' : '') + '</span></span></' + tag + '>';
  }
  // lv = 제목 단계(홈 구역은 2, 전략 화면 안 묶음은 3 — 2026-10-24 점검 6번). 오른쪽 부제는 잘릴 수 있어 title로 전문
  const hmSec = (h, right, body, lv) => '<div class="hm-sec"><div class="hm-h"><h' + (lv || 3) + '>' + h + '</h' + (lv || 3) + '>' + (right ? '<span title="' + esc(String(right).replace(/<[^>]*>/g, '')) + '">' + right + '</span>' : '') + '</div>' + body + '</div>';
  const hmSec2 = (h, right, body) => hmSec(h, right, body, 2);
  const hmCard = (lab, val, sub, cls, tip, sp) => '<div class="hm-card"' + (tip ? ' title="' + esc(tip) + '"' : '') + '><span class="hm-cl">' + lab + '</span><b class="num">' + val + '</b><span class="hm-cs' + (cls ? ' ' + cls : '') + '">' + sub + '</span>' + (sp || '') + '</div>';
  // 카드를 누르면 전략 KPI 상세(openKpi k7…)로(2026-12-11 「홈과 핵심 KPI 연결」). 카드 모양은 그대로, 오른쪽 위 › 만 더함
  const hmGo = (card, key) => card.replace('<div class="hm-card"', '<div class="hm-card go" data-hk="' + key + '" role="button" tabindex="0"').replace('</span><b class="num">', '<span class="kgo" aria-hidden="true">›</span></span><b class="num">');
  const hmCards = A => A.length ? '<div class="hm-cards n' + A.length + '">' + A.join('') + '</div>' : '';
  const sgnN = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v));
  // 채널별 팔로워·구독자: 업로드 없는 날 = 1년 증감(mode 'year'), 올린 날 = 오늘 아침 대비(mode 'day'). 유튜브는 늘 1년(구독자 하루 값이 없음)
  function hmFol(chs, d, today, mode) {
    const ac = c => (d.acct || []).find(a => a.c === c), G = [];
    ['인스타그램', 'hong._.video'].filter(c => chs.includes(c)).forEach(c => {
      const a = ac(c); if (!a || a.fol == null) return;
      if (mode === 'day') { G.push({ c, now: a.fol, d: a.base != null ? a.fol - a.base : null, lab: '오늘 ' }); return; }
      const F = (D.fol || []).filter(r => r[1] === c), old = F.filter(r => r[0] <= addDays(today, -365)).pop() || F[0];
      G.push({ c, now: a.fol, d: old ? a.fol - old[2] : null, since: old ? old[0] : null });
    });
    const y = ac('유튜브');
    if (chs.includes('유튜브') && y && y.subs != null) { const H = (y.hist || []).filter(x => x[0] >= addDays(today, -365)); G.push({ c: '유튜브', now: y.subs, d: H.length ? y.subs - H[0][1] : null, since: H.length ? H[0][0] : null }); }
    G.forEach(g => { if (g.lab == null) g.lab = !g.since ? '' : g.since <= addDays(today, -350) ? '1년 ' : md2(g.since) + '부터 '; });
    return G;
  }
  const folSpark = g => { const t = D.updated; if (g.c === '유튜브') { const y = ((TD.d && TD.d.acct) || []).find(a => a.c === '유튜브'); const H = ((y && y.hist) || []).filter(x => x[0] >= addDays(t, -365)); return spark(H.map(x => x[1]).concat([g.now]), '최근 1년 구독자 수', g.now * 0.01); }
    return spark((D.fol || []).filter(r => r[1] === g.c && r[0] >= addDays(t, -30)).map(r => r[2]).concat([g.now]), '최근 30일 팔로워 수', g.now * 0.01); };
  const folCard = (g, sp) => hmCard(chName(g.c), fmt(g.now), g.d == null ? '지난 기록 없음' : g.lab + sgnN(g.d), g.d ? (g.d > 0 ? 'up' : 'down') : '', (g.c === '유튜브' ? '구독자' : '팔로워') + (g.since ? ' · ' + md2(g.since) + ' 대비' : ''), sp ? folSpark(g) : '');
  // 채널 탭에서 카드가 하나뿐이면(2026-10-28 「구독자 칸 진짜 멋없다」): 넓은 칸 하나에 숫자 + 증감 두 개(최근 30일·1년) + 오른쪽 큰 추이선
  function folWide(g) {
    // 유튜브 구독자 추이는 「오늘」 응답(acct.hist)에만 있음. 인스타 팔로워 기록은 2026-10-17부터라 기간은 실제 기록 길이로 적음
    const t = D.updated, yt = g.c === '유튜브', y = ((TD.d && TD.d.acct) || []).find(a => a.c === '유튜브');
    const S0 = (yt ? ((y && y.hist) || []).map(x => [x[0], x[1]]) : (D.fol || []).filter(r => r[1] === g.c).map(r => [r[0], r[2]])).filter(x => x[0] >= addDays(t, yt ? -365 : -180));
    const at = d0 => { const a = S0.filter(x => x[0] <= d0).pop(); return a ? a[1] : null; };
    const m1 = at(addDays(t, -30)), d30 = m1 != null ? g.now - m1 : S0.length ? g.now - S0[0][1] : null, l30 = m1 != null ? '30일' : S0.length ? md2(S0[0][0]) + '부터' : '';
    const span = S0.length ? daysBetween(S0[0][0], t) : 0, cap = span >= 350 ? '1년' : span >= 28 ? Math.round(span / 30) + '달' : span + '일';
    const chip = (lab, v) => v == null ? '' : '<span class="fw-d ' + (v > 0 ? 'up' : v < 0 ? 'down' : 'mu') + '"><small>' + lab + '</small> ' + sgnN(v) + '</span>';
    const sp = spark(S0.map(x => x[1]).concat([g.now]), (yt ? '구독자 수' : '팔로워 수') + ' · 최근 ' + cap, g.now * 0.01);
    return '<div class="hm-card fw"><div class="fw-l"><span class="hm-cl">' + esc(chName(g.c)) + ' ' + (yt ? '구독자' : '팔로워') + '</span><b class="num">' + fmt(g.now) + '<small>명</small></b>' +
      '<span class="fw-ds">' + chip(l30, d30) + (g.lab && g.lab.trim() !== l30 ? chip(g.lab.trim(), g.d) : '') + '</span></div>' + (sp ? '<div class="fw-r">' + sp + '<span class="fw-cap">' + cap + '</span></div>' : '') + '</div>';
  }
  // 업로드 없는 날 맨 위(2026-10-23 「우리 채널 성장 데이터를 보여 주면 동기부여·사기 진작」): 팔로워·구독자 합계와 1년 전보다 늘어난 수, 채널별 카드, 올해 히트 수
  // KPI 지금 값(전략 kpi7Html과 같은 계산): 인스타 공유율(최근 90일·올린 지 7일 지남·이벤트 뺌 중간값) · 유튜브 롱폼 평소 대비
  function kpiNow(chs) {
    const { today, d90, y1, own } = k7Ctx();
    const ig = own.filter(it => it.c === '인스타그램' && it.d >= d90 && daysBetween(it.d, today) >= 7 && it.tg !== '이벤트');
    const sh = chs.includes('인스타그램') ? median(ig.map(it => k7Rate(it, 3))) : null;
    // 저장률(2026-11-08 「하나 더 보여줄 수 있는 칸 같은데 3개로」): 코너 캐러셀(3개 미만이면 캐러셀 전체), kpi7Html과 같은 계산
    const car = ig.filter(it => it.t === '캐러셀'), carC = car.filter(it => it.cn && it.cn !== '없음'), sv = chs.includes('인스타그램') ? median((carC.length >= 3 ? carC : car).map(it => k7Rate(it, 4))) : null;
    let ytR = null;
    if (chs.includes('유튜브')) { const yt = own.filter(it => it.c === '유튜브' && it.t !== '1분 이하'), ytB = median(yt.filter(it => it.d >= y1 && !young(it)).map(mainVal)); ytR = ytB ? median(yt.filter(it => it.d >= d90 && !young(it)).map(it => mainVal(it) / ytB)) : null; }
    return { sh, sv, ytR, svAll: carC.length < 3 };
  }
  function tdGrow(chs, d, today) {
    const G = hmFol(chs, d, today, 'year');
    if (!G.length) return '<div class="hm-hero"><span class="hm-lab">어제·오늘 올린 게시물이 없어요</span></div>';
    const tot = sum(G.map(g => g.now)), dd = G.filter(g => g.d != null), gd = sum(dd.map(g => g.d));
    const hits = D.items.filter(it => OWN.includes(it.c) && chs.includes(it.c) && it.d >= today.slice(0, 4) + '-01-01' && isHit(it)).length;
    // 2026-10-25 스튜디오형 4단계: 맨 위 「개요」가 7일 흐름을 보여 주므로, 업로드 없는 날 이 칸은 큰 합계 대신 채널별 카드만(개요와 겹치지 않게)
    // 2026-11-08 「1~5 다 교체」: 맨 위는 KPI(인스타 공유율·유튜브 롱폼 평소 대비, 최근 90일 = 전략 KPI와 같은 계산), 팔로워(관찰 지표)는 접어서 아래로
    const KN = kpiNow(chs), KC = [];
    if (KN.sh != null) KC.push(hmGo(hmCard('인스타 공유율', pctA(KN.sh), '목표 ' + pctA(KPI_D20.share) + (KN.sh >= KPI_D20.share ? ' 넘음' : ' 아래'), KN.sh >= KPI_D20.share ? 'up' : 'down', '최근 90일 · 게시물마다 공유 ÷ 도달의 중간값 · 이벤트 빼고 · 전략 KPI와 같은 값'), 'k7share'));
    if (KN.sv != null) KC.push(hmGo(hmCard('인스타 저장률', pctA(KN.sv), '목표 ' + (KPI_D20.save * 100) + '%' + (KN.sv >= KPI_D20.save ? ' 넘음' : ' 아래'), KN.sv >= KPI_D20.save ? 'up' : 'down', '최근 90일 · ' + (KN.svAll ? '캐러셀 전체' : '코너 캐러셀') + ' · 게시물마다 저장 ÷ 도달의 중간값 · 전략 KPI와 같은 값'), 'k7save'));
    if (KN.ytR != null) KC.push(hmGo(hmCard('유튜브 롱폼', vsP(KN.ytR), KN.ytR >= KPI_D20.ytLong ? '목표 넘음' : '평소까지 ' + Math.round((1 - KN.ytR) * 100) + '%', KN.ytR >= KPI_D20.ytLong ? 'up' : 'down', '최근 90일 롱폼 조회 ÷ 채널 롱폼 1년 중간값의 중간값 · 전략 KPI와 같은 값'), 'k7yt'));
    if (S.view === 'brief' && KC.length) return hmSec2('핵심 지표', '최근 90일 · 목표 대비', hmCards(KC) + '<p class="hm-note">어제·오늘은 올린 게시물이 없어요</p>' +
      // 팔로워 접은 칸은 핵심 지표 구역 안에(2026-11-08 담당자 「위아래가 구분이 안 되지 않아?」 — 구역 밖에 있으면 「지금 볼 것」 위 띠가 빠져 팔로워가 그 첫 줄처럼 보임)
      '<details class="fold hm-folf"><summary>채널별 팔로워' + (dd.length ? ' · ' + (dd.every(g => g.since <= addDays(today, -350)) ? '1년 전보다 ' : '기록 시작 뒤 ') + sgnN(gd) + '명' : '') + '</summary>' + hmCards(G.map(g => folCard(g, 1))) + '</details>');
    if (S.view === 'brief') return hmSec2('채널별 팔로워', (dd.length ? (dd.every(g => g.since <= addDays(today, -350)) ? '1년 전보다 ' : '기록 시작 뒤 ') + sgnN(gd) + '명 · ' : '') + (hits ? '올해 히트 ' + hits + '개' : ''), hmCards(G.map(g => folCard(g, 1))) + '<p class="hm-note">어제·오늘은 올린 게시물이 없어요</p>');
    return '<div class="hm-hero"><span class="hm-lab">우리 채널을 구독·팔로우하는 사람</span><b class="hm-big num">' + fmt(tot) + '명</b>' +
      (dd.length ? '<span class="hm-vs ' + (gd > 0 ? 'up' : gd < 0 ? 'down' : 'flat') + '">' + (dd.every(g => g.since <= addDays(today, -350)) ? '1년 전보다 ' : '기록을 시작한 뒤로 ') + sgnN(gd) + '명</span>' : '') +
      '<span class="hm-note">' + (hits ? '올해 히트 ' + hits + '개 · ' : '') + '어제·오늘은 올린 게시물이 없어요</span></div>' + hmCards(G.map(g => folCard(g, 1)));
  }
  // 어제·오늘 올린 게 없을 때(2026-10-23 「기간 상관없이 유의미한 데이터, 내가 참고하면 좋을 데이터 추천으로」):
  // 최근 30일 가장 잘 된 게시물 · 작년 이맘때 잘 된 게시물 · 더 만들면 좋은 조합 · 줄이면 좋은 조합(전략 화면 「이번 주 처방」과 같은 계산)
  function tdIdeas(chs) {
    const own = chs.filter(c => OWN.includes(c)); if (!own.length) return '';
    const R = [], I = window.__tdIdea = [];
    const row = (lab, c, t, v, vc, it, r) => R.push(hmRow({ tag: it ? 'button' : 'div', attr: it ? 'type="button" data-ti="' + (I.push(it) - 1) + '"' : '', c, t, m: lab, v, vc, r }));
    // 게시물 줄 = 위 결과(조회) · 아래 평소 대비(색), 조합 줄 = 「평소 대비 +N%」처럼 무엇의 몇 %인지 함께(2026-10-24)
    const pRow = (lab, it, vc) => row(lab, it.c, esc(title(it.n)), mName(it) + ' ' + fmtK(mainVal(it)), '', it, '<b class="' + vc + '">' + vsTxt(ratio(it)) + '</b>');
    const best = pool({ channels: own, since: addDays(D.updated, -30) }).filter(judged).sort((a, b) => ratio(b) - ratio(a))[0];
    if (best) pRow('최근 30일 가장 잘 된 게시물', best, xCls(ratio(best)));
    const P = prescribe(own);
    if (P.again[0]) pRow('작년 이맘때 잘 된 게시물', P.again[0], 'up');
    // 조합 줄은 누르면 그 조합 게시물(최근 1년, 판정 기준과 같은 묶음)이 펼쳐짐(2026-11-08 「관련 영상들 목록으로 펼쳐지면」): 더 만들기 = 높은 순, 줄이기 = 낮은 순, 5개
    const L2 = window.__tdCombo = [];
    const cRow = (lab, r, vc) => { const up = vc === 'up', L5 = r.arr.slice().sort((a, b) => up ? (ratio(b) || 0) - (ratio(a) || 0) : (ratio(a) || 0) - (ratio(b) || 0)).slice(0, 5), k = L2.push(L5) - 1;
      R.push('<details class="hm-cb">' + hmRow({ tag: 'summary', tip: '누르면 이 조합 게시물 ' + L5.length + '개(최근 1년 ' + r.n + '개 중 ' + (up ? '잘 된' : '덜 된') + ' 순)', c: r.c, t: esc(r.g) + ' × ' + esc(fmtType(r.t)), m: lab, v: vsTxt(r.idx), vc }) +
        '<ol class="hm-list hm-ins-l" data-tdc="' + k + '">' + rankRows(L5) + '</ol></details>'); };
    if (P.more[0]) cRow('더 만들면 좋은 조합 · 최근 2달 ' + P.more[0].recent + '개', P.more[0], 'up');
    if (P.less[0]) cRow('줄이거나 바꿀 조합 · 최근 2달 ' + P.less[0].recent + '개', P.less[0], 'down');
    return R.length ? hmSec2('참고하면 좋을 것', '지난 기록 · 다음 기획용', '<div class="hm-list">' + R.join('') + '</div>') : '';
  }
  function todayInner(chs) {
    const d = TD.d, now = new Date(d.ts || Date.now()), today = d.today;
    const P = (d.posts || []).filter(p => chs.includes(p.c)).sort((a, b) => a.at < b.at ? 1 : -1), tp = P.filter(p => p.at.slice(0, 10) === today);
    const sn = TD.seen && TD.seen.ts && d.ts - TD.seen.ts > 5 * 60 * 1000 && d.ts - TD.seen.ts < 36 * 3600 * 1000 ? TD.seen : null;
    const acct = c => (d.acct || []).find(a => a.c === c);
    // 게시 수: 최근 14일(오늘 = 지금까지) · 이번 주 = 월요일~오늘
    const own = chs.filter(c => OWN.includes(c)), days = [];
    for (let i = 13; i >= 0; i--) days.push(addDays(today, -i));
    const cntL = days.map(x => x === today ? tp : D.items.filter(it => own.includes(it.c) && it.t !== '스토리' && it.d === x)), cnt = cntL.map(L => L.length), chW = own.length > 1 ? WK_D.map((n, k) => k <= dow0(today) ? chOrder(cntL[13 - dow0(today) + k]) : null) : null;
    const avg = sum(cnt.slice(0, 13)) / 13, dow = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7, wk = sum(cnt.slice(13 - dow)), lastW = sum(cnt.slice(6 - dow, 7));
    const attn = attnHtml(chs, calWeek(chs));
    if (!P.length) {
      // 업로드 없는 날: 성장 → 지금 볼 것 → 참고하면 좋을 것 → 이번 주(요일 막대) → 게시 예정
      // 마지막 게시 줄은 뺌(2026-11-08 담당자 「응 다 빼」)
      const bars = weekBars(WK_D.map((n, k) => k <= dow ? cnt[13 - dow + k] : undefined), WK_D.map((n, k) => cnt[6 - dow + k]), '요일별 게시 수 · 회색 = 지난주 · 반반 칸 = 공식 계정과 hong 공동작업', 1, false, chW);
      // 개요에 게시 수가 있으면 「이번 주」 칸은 뺌(2026-11-08 담당자 「마지막 게시는 없애도」 — 개요·오늘 칸에 이미 보임)
      const wkS = S.view === 'brief' ? '' : hmSec2('이번 주', '', '<div class="hm-list"><div class="hm-card hm-wk"><div class="hm-wh"><b class="num">' + wk + '개 올림</b><span>지난주 같은 때 ' + lastW + '개</span></div>' + bars + '</div></div>');
      return '<section class="sec hm">' + tdGrow(chs, d, today) + attn + tdIdeas(chs) + wkS + tdPlan(d) + secClose;
    }
    // ① 큰 숫자: 어제·오늘 게시물 조회 합 · 평소 같은 시간(없으면 첫날 평소)과 비교
    const vs = sum(P.map(p => p.v)), was = sn ? sum(P.map(p => sn.p && sn.p[p.id] ? p.v - sn.p[p.id][0] : 0)) : null;
    // 하루치 평소는 올린 지 20시간 뒤부터만 견줌(5시간 된 영상을 3일째 평소와 견주던 것, 목록 줄과 같은 기준, 2026-11-05 「첫 날 평균 기준이 뭐야?」)
    const bs = P.map(p => [p, tdBase(p, now)]).filter(x => x[1] && x[0].v != null && (x[1].k === 'h' || x[1].h >= 20)), bv = sum(bs.map(x => x[0].v)), bb = sum(bs.map(x => x[1].v));
    const nH = bs.filter(x => x[1].k === 'h').length, kind = !bs.length ? '' : nH === bs.length ? '같은 시간' : nH ? '섞임' : '첫날', hr = bb > 0 ? bv / bb : null;
    const who = tp.length === P.length ? '오늘' : tp.length ? '어제·오늘' : '어제';
    const nt = [bs.length && bs.length < P.length ? P.length + '개 중 ' + bs.length + '개 비교' : '', kind === '섞임' && hr != null ? '같은 시간 ' + nH + '개 · 첫날 ' + (bs.length - nH) + '개 기준' : kind === '첫날' && hr != null ? '첫날 평소 기준' : '', was > 0 ? '지난번 본 뒤 <span class="up">+' + fmtK(was) + '</span>' : ''].filter(Boolean).join(' · ');
    const hero = '<div class="hm-hero"><span class="hm-lab">' + who + ' 올린 게시물 ' + P.length + '개 조회</span><b class="hm-big num">' + fmtK(vs) + '</b>' +
      (hr != null ? '<span class="hm-vs ' + xCls(hr) + '">' + (kind === '같은 시간' ? '같은 시간 평소' : kind === '첫날' ? '첫날 평소' : '평소') + ' 대비 ' + vsP(hr) + '</span>' : '<span class="hm-vs flat">평소 자료 모으는 중</span>') +
      (nt ? '<span class="hm-note">' + nt + '</span>' : '') + '</div>';
    // ② 카드 3칸: 인스타 공유율 · 반응률 · 이번 주 게시 수
    // 공유율은 2026-11-08 「1~5 다 교체」로 KPI와 같은 정의(인스타만, 게시물마다 공유 ÷ 도달의 중간값, 목표 1.0%). 전에는 인스타+hong 합 ÷ 도달 합이라 개요·전략 KPI와 값이 달랐음
    // 반응률은 인스타·hong 합 ÷ 도달 합, 평소 = 게시물마다 같은 형식 평소를 도달로 가중(그대로)
    const M = [], RP = P.filter(p => p.c !== '유튜브' && p.r >= TD_MIN[0]), IP = RP.filter(p => p.c === '인스타그램' && p.sh != null);
    const RS = j => D.items.filter(it => it.c === '인스타그램' && it.t !== '스토리' && !it.ad && it.r >= 300 && last(it)).sort((a, b) => a.d < b.d ? -1 : 1).slice(-12).map(it => { const x = last(it); return j === 0 ? ((x[1] || 0) + (x[2] || 0) + (x[3] || 0) + (x[4] || 0)) / it.r : x[3] == null ? null : x[3] / it.r; });
    if (IP.length) {
      const v = median(IP.map(p => p.sh / p.r)), goal = KPI_D20.share;
      // 게시물 3개 미만이거나 모두 올린 지 24시간 안이면 목표 판정을 하지 않음(2026-11-26: 4시간 된 캐러셀 1개로 「0.00% · 목표 아래」가 떠 전략 KPI 1.3% 달성과 어긋나 보였음)
      const few = IP.length < 3 || IP.every(p => Date.now() - new Date(p.at).getTime() < 864e5);
      M.push(hmGo(hmCard('인스타 공유율', pctA(v), few ? '게시물 ' + IP.length + '개 · 모이는 중' : '목표 ' + pctA(goal) + (v >= goal ? ' 넘음' : ' 아래'), few ? '' : v >= goal ? 'up' : 'down', (few ? 'KPI 판정(최근 90일)은 전략 화면 · ' : '') +'어제·오늘 인스타 게시물 ' + IP.length + '개 · 게시물마다 공유 ÷ 도달의 중간값(KPI와 같은 방식) · 선 = 최근 인스타 게시물 12개', spark(RS(3), '최근 인스타 게시물 12개 공유율')), 'k7share'));
    }
    if (RP.length) {
      const R = sum(RP.map(p => p.r)), n = sum(RP.map(p => (p.l || 0) + (p.cm || 0) + (p.sh || 0) + (p.sv || 0))), v = n / R, us = RP.map(p => [p, tdRate(p.c, p.t, 0)]).filter(x => x[1] != null);
      const u = us.length ? sum(us.map(x => x[1] * x[0].r)) / sum(us.map(x => x[0].r)) : null;
      M.push(hmCard('반응률', pctA(v), u ? '평소 대비 ' + vsP(v / u) : '평소 자료 적음', u ? xCls(v / u) : '', '도달 ' + fmt(R) + ' · 반응 ' + fmt(n) + (u ? ' · 같은 형식 평소 ' + pctA(u) : '') + ' · 선 = 최근 인스타 게시물 12개', spark(RS(0), '최근 인스타 게시물 12개 반응률')));
    }
    M.push(hmCard('이번 주', wk + '개', (Math.round(avg * 10) / 10) + '개/일', '', '월요일부터 오늘까지 올린 게시물(스토리 빼고) · 지난주 같은 때 ' + lastW + '개 · 최근 2주 하루 평균', weekBars(WK_D.map((n, k) => k <= dow ? cnt[13 - dow + k] : undefined), WK_D.map((n, k) => cnt[6 - dow + k]), '요일별 게시 수 · 회색 = 지난주 · 반반 칸 = 공식 계정과 hong 공동작업', 1, S.ch === '전체', chW)));
    const st = (d.story || []).filter(x => chs.includes(x.ch));
    if (M.length < 3 && st.length) M.push(hmCard('오늘 스토리', fmtK(sum(st.map(x => x.views))), st.length + '개', '', '1시간마다 받아요'));
    // ③ 게시물 목록: 오른쪽 위 = 조회, 오른쪽 아래 = 조회 평소 대비(하루치 평소와 견줄 땐 20시간 뒤부터, 유튜브는 6시간 뒤부터), 아랫줄 = 채널·시간·반응 + 오른쪽 조회
    // 조회 높은 순 + 사진 위 순위 숫자(2026-11-10 담당자 「순위 메기기 하기로 하지 않았음?」 — 11-08 순위 숫자 적용 때 이 목록이 빠졌음)
    const PV = P.slice().sort((a, b) => (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v));
    window.__td = PV;
    const L = PV.slice(0, 6).map((p, i) => {
      const V = tdVerdict(p, now), { few, rx, u, r, vb, yt6, vr } = V;
      const wait = yt6 ? '6시간 뒤부터 비교' : vb ? '첫날 평소까지 ' + Math.round(p.v / vb.v * 100) + '%' : '평소 자료 모으는 중';
      const was = sn && sn.p && sn.p[p.id] ? p.v - sn.p[p.id][0] : null;
      const fc = fcOf(p.c, p.u, p.id);
      const tip = (vb ? '조회 ' + fmt(p.v) + ' · 평소 ' + (vb.k === 'h' ? '올린 지 ' + Math.round(vb.h) + '시간' : '첫날') + ' 조회 ' + fmt(vb.v) : '') + (rx != null ? ' · 반응률 ' + pctA(rx) + (u ? '(평소 ' + pctA(u) + ')' : '') : '') + (vr == null ? ' · ' + wait : '') + (V.why ? ' · ' + V.why : '') +
        (fc ? ' · 업로드 전 예상(2주 조회) ' + fmt(fc.lo) + '~' + fmt(fc.hi) + (fc.rate ? ', ' + fc.rate : '') : '');
      return hmRow({ tag: 'li', attr: 'data-td="' + i + '" tabindex="0" role="button" aria-label="' + esc(title(p.n)) + ' 열기"', tip, thumb: tdThumb(p, p.v == null ? 0 : i + 1), t: esc(title(p.n)),
        // 2026-10-24 위 = 결과(조회), 아래 = 평소 대비(색). 퍼센트만 위에 있으면 무엇이 몇 %인지 몰라서
        v: '조회 ' + fmtK(p.v) + (was > 0 ? ' <small class="up">+' + fmtK(was) + '</small>' : ''), vc: '', c: p.c,
        m: tdAgo(p.at, now) + (r == null || few ? '' : ' · <span class="' + xCls(r) + '">반응 ' + vsP(r) + '</span>') + ((tdItem(p) || {}).co ? ' · 공동작업' : '') + (fc ? ' · 예상 ' + fcRange(fc) : ''),
        // 2026-12-13 오른쪽 아래 = 같은 시간 평소 대비 + 판정 한 단어(이유는 마우스 올림)
        r: vr != null ? '<b class="' + xCls(vr) + '">' + vsP(vr) + (V.w ? ' · ' + V.w : '') + '</b>' : '<span class="mu">' + (V.w || '모으는 중') + '</span>' });
    }).join('');
    const C = tdCurves(P.concat((d.wk || []).filter(p => chs.includes(p.c))).sort((a, b) => a.at < b.at ? 1 : -1));
    let mo = false; try { mo = localStorage.getItem('sb-td-ch') === '1'; } catch (e) {}
    const list = hmSec2(tp.length ? who + ' 올린 게시물' : '어제 올린 게시물', '같은 시간 평소 대비', '<ol class="hm-list">' + L + '</ol>' +
      (C.length ? '<details class="hm-fold" id="tdChF"' + (mo ? ' open' : '') + '><summary class="hm-btn"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 16h14M5 13l4-4 3 3 4-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>시간별 조회 그래프</summary>' + tdPanel(C) + '<p class="note">이번 주 올린 게시물 · 1시간마다 받아 둔 값(이틀 넘으면 지금 값까지 이음) · 회색 점선 = 같은 형식 평소 조회 · 시간별 자료가 모이기 전엔 올린 지 하루 된 평소(없으면 다 자란 평소)</p></details>' : ''));
    // ⑤ 팔로워 카드(오늘 아침 대비) · 누르면 추이(팔로워 30일 · 유튜브 구독자 1년)
    const FT = [];
    ['인스타그램', 'hong._.video'].filter(c => chs.includes(c)).forEach(c => {
      const a = acct(c); if (!a || a.fol == null) return;
      const F = (D.fol || []).filter(r => r[1] === c && r[0] >= addDays(today, -30) && r[0] < today).map(r => r[2]).concat([a.fol]), w7 = (D.fol || []).filter(r => r[1] === c && r[0] <= addDays(today, -7)).pop();
      FT.push(kpiTile(chName(c) + ' 팔로워', fmt(a.fol) + '<small>명</small>', w7 ? '1주 전보다 ' + dNum(a.fol - w7[2], '명') : '최근 30일', '', spark(F, '최근 30일 팔로워 수')));
    });
    const y = acct('유튜브');
    if (chs.includes('유튜브') && y && y.subs != null) {
      const H = (y.hist || []).filter(x => x[0] >= addDays(today, -365)), yr = H[0], hv = H.map(x => x[1]).concat([y.subs]), hi = H.length ? Math.max.apply(null, hv) : null;
      if (H.length > 1) FT.push(kpiTile('유튜브 구독자', fmt(y.subs) + '<small>명</small>', yr ? '1년 전보다 ' + dNum(y.subs - yr[1], '명') : '', '', spark(hv, '최근 1년 구독자 수 · 날마다 늘고 준 수로 거꾸로 계산(유튜브 분석은 1~2일 늦음)') + '<div class="td-foot">' + (y.subs >= hi ? '1년 중 가장 많아요' : '1년 최고 ' + fmt(hi) + '명') + '</div>'));
    }
    const FG = hmFol(chs, d, today, 'day');
    // 팔로워는 따로 구역 제목(2026-11-10 담당자 「게시 예정탭이랑 팔로우탭에 구분이 없어서 헷갈린다」 — 제목 없이 게시 예정 바로 아래 붙어 한 덩어리로 보였음)
    const fol = FG.length ? hmSec2('팔로워', '누르면 추이', '<details class="hm-fold hm-fol"><summary title="누르면 추이">' + (FG.length === 1 ? '<div class="hm-cards n1">' + folWide(FG[0]) + '</div>' : hmCards(FG.map(g => folCard(g)))) + '</summary>' + (FT.length ? '<div class="kpi-row td-k n' + FT.length + '">' + FT.join('') + '</div>' : '') + '</details>') : '';
    return '<section class="sec hm">' + hero + hmCards(M) + list + attn + tdPlan(d) + fol + secClose;
  }
  // 게시 예정(「공식 SNS 발행 일정」 오늘~7일). 오늘 예정이 실제로 올라갔으면 「게시 완료」, 누르면 업로드 폴더(게시 완료면 올린 게시물, 2026-10-27)
  function tdPlan(d) {
    if (!d.plan || S.ch !== '전체') return ''; // 2026-11-08 담당자 「게시 예정은 전체에서만」
    const pl = d.plan.filter(x => x[0] >= d.today);
    // 캘린더 제목 「(인스타) 제목」·「(유튜브/인스타) 제목」 → 채널 색 글자 + 제목 한 줄
    const pch = k => /유튜브|숏츠|쇼츠/.test(k) ? '유튜브' : /hong|홍/.test(k) ? 'hong._.video' : '인스타그램';
    const wd = x => '일월화수목금토'[new Date(x + 'T00:00:00Z').getUTCDay()];
    // 보류 일정(2026-12-07 「뭔가 잘못됐지?」): 제목 끝 「(보류)」는 올릴 게 아니라서 짝 맞추기에서 빼고 오른쪽 값은 「보류」. 같은 날 인스타 보류 일정이 끼어 3D 캠퍼스 맵 캐러셀이 「게시 완료」가 안 됐음
    const PL = pl.slice(0, 6).map(x => { const m = String(x[1]).match(/^\(([^)]+)\)\s*(.*)$/); return { x, m, ks: m ? m[1].split('/').map(k => k.trim()) : [], ok: [], lk: [], nm: [], hold: /[(\[]보류[)\]]\s*$/.test(String(x[1])) }; });
    // 오늘 예정이 실제로 올라갔는지(2026-10-22): 오늘 올린 게시물·스토리와 채널로 맞춤. 제목 낱말이 캡션에 겹치는 게시물을 먼저, 없으면 같은 채널 아무거나(게시물 하나는 한 예정에만)
    const pool = (d.posts || []).filter(p => p.at.slice(0, 10) === d.today), words = t => (String(t).match(/[가-힣A-Za-z0-9]{2,}/g) || []);
    // 스토리(2026-11-11 「밑에꺼가 올라갔고 위에꺼는 아직」): 스토리는 캡션이 없어 일정 순서대로 채우면 09:10 일정이 09:40 일정 대신 「게시 완료」가 됨
    // → 일정 시각([5] HH:mm)과 올린 시각이 가까운 것끼리 짝(시각 없는 일정은 맨 뒤, 그다음 일정 순서). 스토리 시각은 「9:43」처럼 앞 0이 없음
    // 2026-12-08 「안올렸는데?」: 09:10 스토리 일정 둘에 11:05·18:02 다른 스토리가 붙어 둘 다 「게시 완료」 → ① 캘린더 설명 「게시 완료」 줄([6], 진행현황판과 같은 기준)이 있으면 그걸로 완료
    // ② 짝은 같은 계정(일정 「hong」이면 hong._.video, 아니면 공식)·일정 시각 1시간 전~3시간 뒤 스토리만(시각 없는 일정은 그대로)
    const ST = d.story || [], mn = s => { const r = /^(\d{1,2}):(\d\d)/.exec(String(s || '').trim()); return r ? +r[1] * 60 + +r[2] : null; }, SL = [], PR = [];
    // 설명으로 완료된 일정도 짝 맞추기에 넣고 먼저 고름(그 스토리를 다른 일정이 가져가지 않게)
    PL.forEach(q => { if (q.x[6] === 1) { q.pre = 1; q.ks.forEach((k, j) => { q.ok[j] = 1; }); } });
    PL.forEach((q, qi) => { if (q.x[0] === d.today && !q.hold) q.ks.forEach((k, j) => { if (/스토리/.test(k)) SL.push({ q, j, t: mn(q.x[5]), o: qi, c: /hong|홍/.test(k) ? 'hong._.video' : '인스타그램' }); }); });
    SL.forEach((s, si) => ST.forEach((st, ti) => {
      const a = mn(st.at); if (st.ch && st.ch !== s.c) return;
      if (s.t != null && a != null && (a < s.t - 60 || a > s.t + 180)) return;
      PR.push([s.t == null || a == null ? 1e4 + s.o : Math.abs(a - s.t), si, ti, s.q.pre ? 0 : 1]);
    }));
    const usedS = {}, usedT = {};
    PR.sort((a, b) => a[3] - b[3] || a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).forEach(([, si, ti]) => {
      if (usedS[si] || usedT[ti]) return; usedS[si] = usedT[ti] = 1; SL[si].q.lk[SL[si].j] = ST[ti].u; SL[si].q.ok[SL[si].j] = 1;
    });
    [true, false].forEach(strict => PL.forEach(q => {
      if (q.x[0] !== d.today || q.hold) return;
      q.ks.forEach((k, j) => {
        if (q.ok[j]) return;
        if (/스토리/.test(k)) return;
        const one = PL.filter(o => o.x[0] === d.today && !o.hold && o.ks.some(kk => !/스토리/.test(kk) && pch(kk) === pch(k))).length === 1;
        if (!strict && !one) return;
        const W = words(q.m ? q.m[2] : q.x[1]), i = pool.findIndex(p => p.c === pch(k) && (!strict || W.some(w => String(p.n).includes(w))));
        if (i >= 0) { q.lk[j] = pool[i].u; q.nm[j] = pool[i].n; pool.splice(i, 1); q.ok[j] = 1; }
      });
    }));
    // 날짜보다 먼저 올린 것(2026-10-28 「캠퍼스 투어 2화」 10/29 일정이 28일에 올라감): 오늘 남은 게시물 중 제목 낱말이 2개 이상 겹치면 그 예정도 올라간 것으로
    PL.forEach(q => {
      if (q.x[0] <= d.today || q.hold) return;
      const W = words(q.m ? q.m[2] : q.x[1]);
      q.ks.forEach((k, j) => {
        if (/스토리/.test(k)) return;
        const i = pool.findIndex(p => p.c === pch(k) && W.filter(w => String(p.n).includes(w)).length >= 2);
        if (i >= 0) { q.lk[j] = pool[i].u; q.nm[j] = pool[i].n; pool.splice(i, 1); q.ok[j] = 1; q.early = 1; }
      });
    });
    // 예상 값 줄이기(2026-11-10 「유튜브 게시 예정 이상해」): 설명 「예상: 롱폼 조회 800~1,500 / 쇼츠 조회 1,000~2,500」처럼 길면 제목 자리를 다 밀어냄 → 첫 범위만 「800~1.5천」, 전문은 마우스 올림
    const fcShort = s => {
      const r = String(s || '').match(/([\d.,]+)\s*(만|천)?\s*~\s*([\d.,]+)\s*(만|천)?/);
      // 범위가 없을 때(2026-12-07): 12자에서 자르면 「계산 안 함(/prec」처럼 괄호 중간에서 끊김 → 괄호 설명은 빼고(전문은 마우스 올림), 숫자가 없는 말(「계산 안 함」·「근거 없음」)은 값으로 안 보임
      if (!r) { const t = String(s || '').replace(/\s*[(（].*$/, '').trim(); return /\d/.test(t) ? t.slice(0, 12) : ''; }
      const n = (v, u) => Number(v.replace(/,/g, '')) * (u === '만' ? 1e4 : u === '천' ? 1e3 : 1);
      return fmtK(n(r[1], r[2] || (Number(r[1].replace(/,/g, '')) < 100 ? r[4] : ''))) + '~' + fmtK(n(r[3], r[4]));
    };
    const anyTh = PL.some(q => /^data:image/.test(q.x[4] || ''));
    const rows = pl.length ? PL.map(({ x, m, ks, ok, lk, nm, hold }) => {
      const done = ks.length && ks.every((k, j) => ok[j]), some = ok.some(Boolean), now = x[0] === d.today;
      // 게시 완료면 올린 게시물로(채널이 여럿이면 피드 게시물 먼저), 주소를 못 받았으면 폴더 그대로
      const pu = done && (ks.map((k, j) => /스토리/.test(k) ? '' : lk[j]).find(Boolean) || lk.find(Boolean)), href = pu || x[2];
      // 올라간 게시물은 실제 올린 제목으로(2026-11-11 「실제 업로드된 제목으로」): 피드 게시물 첫 줄(서버 briefTitle_), 스토리는 제목이 없어 일정 제목 그대로. 일정 제목은 마우스 올림
      const real = nm.find(s => s && s !== '(캡션 없음)'), calT = m ? m[2] : x[1];
      const meta = '<span class="' + (now ? 'hm-now' : '') + '">' + (now ? '오늘' : md2(x[0]) + ' ' + wd(x[0])) + '</span> · ' + ks.map((k, j) => '<span class="hm-ch' + (ok[j] ? ' ok' : '') + '" style="--c:' + chInk(pch(k)) + '"' + (ok[j] ? ' title="올라간 것 확인"' : '') + '>' + esc(k) + '</span>').join(' ');
      // 미리보기(2026-11-08 「여기도 미리보기 이미지」): 서버가 업로드 폴더 cover·첫 이미지를 data URI로 [4]에. 한 줄이라도 있으면 모든 줄에 칸(없으면 채널 색 옅은 칸)
      const im = /^data:image/.test(x[4] || '') ? x[4] : '', thumb = anyTh ? '<span class="hm-th" style="--c:' + chColor(pch(ks[0] || '')) + '" aria-hidden="true">' + (im ? '<img src="' + esc(im) + '" alt="" loading="lazy">' : '') + '</span>' : '';
      return hmRow({ tag: href ? 'a' : 'div', attr: href ? 'href="' + esc(href) + '" target="_blank" rel="noopener" title="' + (pu ? '올린 게시물 열기' : '업로드 폴더 열기') + (x[3] ? ' · 예상 ' + esc(x[3]) : '') + '"' : '', cls: done ? 'done' : '', thumb,
        tip: !href && x[3] ? '예상 ' + x[3] : '',
        t: real ? '<span title="일정: ' + esc(calT) + '">' + esc(real) + '</span>' : esc(calT), m: meta, v: done ? '게시 완료' : some ? '일부 올림' : hold ? '보류' : fcShort(x[3]) ? '예상 ' + esc(fcShort(x[3])) : '', vc: done || some ? 'up' : '', r: pu ? '게시물 ›' : x[2] ? '폴더 ›' : '' });
    }).join('') : hmRow({ t: '7일 안에 잡힌 일정이 없어요', m: '공식 SNS 발행 일정 캘린더 기준' });
    return hmSec2('게시 예정', pl.length ? '공식 SNS 발행 일정 · 7일' : '', '<div class="hm-list">' + rows + '</div>');
  }
  // 평소 조회: 서버의 「게시물 시간별」로 만든 같은 채널·형식·같은 경과 시간 중간값(k='h') → 없고 올린 지 20시간 넘었으면 평소 첫날 조회(k='d')
  function tdBase(p, now) {
    const h = Math.max(0, (now - new Date(p.at + ':00+09:00')) / 3600000), hb = TD.d && TD.d.hbase || {};
    const b = hb[p.c + '|' + p.t + '|' + Math.round(h)];
    if (b > 0) return { v: b, k: 'h', h: h };
    // 같은 시간 평소가 아직 없으면(시간별 기록은 2026-10-20부터라 같은 형식 3개가 덜 쌓임) 첫날 평소와 견줌
    // 유튜브 첫날 평소는 분석 값이라 늦게 채워져 낮음 → 오늘 칸(공개 조회수)과 견줄 땐 3일째 기록을 첫날 대신 씀(늦은 1~2일 보정)
    const a = agAt(p.c, p.t, p.c === '유튜브' ? 3 : 1); if (a && a.m > 0) return { v: a.m, k: 'd', h: h };
    return null;
  }
  // 작은 막대 묶음(마지막 = 오늘 진하게) · 칸 폭 전체
  function tdBars(v, lbl) {
    if (!v.length) return '';
    const mx = Math.max(1, ...v), w = 100 / v.length;
    return '<svg class="kbars" viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label="' + esc(lbl) + '"><title>' + esc(lbl) + '</title>' + v.map((x, i) => { const hh = x ? Math.max(2, x / mx * 26) : 1; return '<rect x="' + (i * w + w * 0.15).toFixed(2) + '" y="' + (28 - hh).toFixed(2) + '" width="' + (w * 0.7).toFixed(2) + '" height="' + hh.toFixed(2) + '" rx="0.8"' + (i === v.length - 1 ? ' class="on"' : '') + '/>'; }).join('') + '</svg><div class="td-foot">' + esc(lbl.split(' · ').slice(1).join(' · ')) + '</div>';
  }
  // 지금 vs 평소 막대(30일 최고 칸과 같은 모양)
  function tdCmp(head, v, b, note, fm) {
    const mx = Math.max(v, b) || 1, pc = x => Math.max(1.5, x / mx * 100).toFixed(1) + '%', F = fm || fmtK;
    return '<div class="cmp3' + (v >= b ? '' : ' dn') + '"><div class="c3h">' + head + (note ? ' · ' + note : '') + '</div><div class="c3k"><span>지금 <b class="num">' + F(v) + '</b></span><span class="c3mk">평소 <b class="num">' + F(b) + '</b></span></div><div class="c3x"><i style="width:' + pc(v) + '"></i><s style="left:' + pc(b) + '"></s></div></div>';
  }
  // 목록 한 줄의 조회 막대: 평소 같은 시간(없으면 첫날) 대비
  function tdRowBar(p, now) {
    const b = tdBase(p, now); if (p.v == null) return '';
    if (p.c === '유튜브' && b && b.h < 6) return '<div class="td-bar"><span class="td-bt"></span><b class="num mu" title="유튜브는 올린 직후 공개 조회수가 늦게 올라가요">6시간 뒤부터 조회 비교</b></div>';
    if (!b) return '<div class="td-bar"><span class="td-bt"></span><b class="num mu" title="같은 형식 게시물의 첫날 조회 기록이 5개 넘게 쌓이면 보여요">평소 조회 자료 모으는 중</b></div>';
    const r = p.v / b.v, w = Math.min(100, r / 3 * 100);
    // 올린 지 20시간 전인데 첫날(하루) 평소와 견줄 때는 아직 덜 모인 게 당연해서, 낮음 대신 「첫날 평소까지 N%」 진행률로
    if (b.k === 'd' && b.h < 20 && r < 1) return '<div class="td-bar" title="' + esc('조회 ' + fmt(p.v) + ' · 같은 형식 첫날 평소 ' + fmt(b.v) + ' · 올린 지 ' + Math.round(b.h) + '시간') + '"><span class="td-bt"><i class="pg" style="width:' + (r * 100).toFixed(1) + '%"></i></span><b class="num mu">첫날 평소까지 ' + Math.round(r * 100) + '%</b></div>';
    return '<div class="td-bar" title="' + esc('조회 ' + fmt(p.v) + ' · 평소 ' + (b.k === 'h' ? '올린 지 ' + Math.round(b.h) + '시간' : '첫날') + ' 조회 ' + fmt(b.v)) + '"><span class="td-bt"><i class="' + (r >= 1 ? 'up' : 'down') + '" style="width:' + w.toFixed(1) + '%"></i><s style="left:33.3%"></s></span><b class="num ' + xCls(r) + '">' + (b.k === 'h' ? '같은 시간까지 조회 ' : '첫날 조회 ') + vsTxt(r) + '</b></div>';
  }
  // 시간별 곡선: 게시물마다 [경과(시간), 조회] + 지금 값. 점이 2개 이상인 것만
  function tdCurves(P) {
    const H = (TD.d && TD.d.hist) || {}, now = new Date(TD.d.ts);
    return P.map(p => { const a = (H[p.id] || []).slice(); if (p.v != null) a.push([Math.round((now - new Date(p.at + ':00+09:00')) / 360000) / 10, p.v]); return { p, a }; }).filter(x => x.a.length >= 2).filter((x, i, A) => A.slice(0, i).filter(y => y.p.c === x.p.c && (y.p.t === '1분 이하') === (x.p.t === '1분 이하')).length < 6); // 채널마다(유튜브는 롱폼·쇼츠마다) 최근 6개
  }
  // 채널별로 그래프를 나눔(2026-10-22 「유튜브 그래프도 잘 보이게」): 인스타 수천과 유튜브 수십을 한 세로축에 그리면 유튜브가 바닥에 붙음
  // 유튜브는 롱폼·쇼츠를 따로(2026-11-17 담당자 「유튜브 롱폼과 숏츠는 따로 보여주는게 맞을 듯」): 쇼츠 첫날 수백~수천과 롱폼을 한 축·한 평소선에 그리면 서로 가려짐. k = 탭 키
  function tdGroups(C) {
    const sh = x => x.p.t === '1분 이하';
    return [{ k: '인스타그램', c: '인스타그램', f: x => x.p.c === '인스타그램' }, { k: 'hong._.video', c: 'hong._.video', f: x => x.p.c === 'hong._.video' },
      { k: '유튜브', c: '유튜브', lab: '롱폼', f: x => x.p.c === '유튜브' && !sh(x) }, { k: '유튜브|쇼츠', c: '유튜브', lab: '쇼츠', f: x => x.p.c === '유튜브' && sh(x) }]
      .map(g => ({ k: g.k, c: g.c, lab: g.lab || chName(g.c), C: C.filter(g.f) })).filter(g => g.C.length);
  }
  // 그래프는 하나만, 위 채널 탭으로 바꿔 봄(2026-11-09 담당자 「그래프 하나만 나오고 위에 채널 탭」). 고른 채널은 기기에 기억
  function tdSel(G) { let s = TD.cht; if (!s) try { s = localStorage.getItem('sb-td-cht'); } catch (e) {} return G.some(g => g.k === s) ? s : G[0].k; }
  function tdPanel(C) {
    const G = tdGroups(C), sel = tdSel(G);
    return '<div class="td-g">' + (G.length > 1 ? '<div class="seg td-seg" id="tdChT" role="group" aria-label="그래프 채널">' + G.map(g => '<button type="button" data-v="' + esc(g.k) + '" title="' + esc(g.c === '유튜브' ? '유튜브 ' + g.lab : chName(g.c)) + '" aria-pressed="' + (g.k === sel) + '">' + esc(g.lab) + '</button>').join('') + '</div>' : '<div class="td-chh">' + badge(G[0].c) + (G[0].k !== G[0].c ? ' <span class="mu">' + (G[0].k === '유튜브|쇼츠' ? '쇼츠' : '롱폼') + '</span>' : '') + '</div>') + '<div class="chart" style="height:160px"><canvas id="tdC0"></canvas></div></div>';
  }
  function tdDraw() {
    const fd = $('tdChF'); if (!$('tdC0') || !TD.d || (fd && !fd.open)) return;
    // 이번 주(월요일~그제) 게시물(wk)도 함께(2026-11-04 「이번주에 올린 콘텐츠는 그래프에 나오게」)
    const P = (TD.d.posts || []).concat(TD.d.wk || []).filter(p => TD.chs.includes(p.c)).sort((a, b) => a.at < b.at ? 1 : -1), G0 = tdGroups(tdCurves(P)), G = G0.length ? G0.filter(g => g.k === tdSel(G0)) : G0, hb = TD.d.hbase || {};
    // 가로축은 모든 그래프가 같게(위아래로 시간을 맞춰 보게). 끝은 눈금 간격의 배수로(「25시간」처럼 앞 눈금과 겹치지 않게)
    const XM = Math.max(...G.map(g => Math.max(...g.C.map(c => Math.ceil(c.a[c.a.length - 1][0])))));
    const x1 = Math.max(6, XM), xSt = x1 <= 6 ? 2 : x1 <= 12 ? 3 : x1 <= 30 ? 6 : x1 <= 48 ? 12 : 24, xMax = Math.ceil(x1 / xSt) * xSt, byDay = xMax > 48;
    G.forEach((g, k) => {
      const col = chColor(g.c), ds = [];
      // 같은 채널 안 게시물은 실선 · 두 번째부터 옅게(점선은 평소 표시에만)
      g.C.forEach((c, i) => ds.push({ label: Array.from(title(c.p.n)).slice(0, 7).join(""), data: c.a.map(x => ({ x: x[0], y: x[1] })), borderColor: i ? col + '80' : col, backgroundColor: col, borderWidth: i ? 2 : 2.5, pointRadius: 0, tension: 0.3 }));
      const c = g.C[0], mx = Math.ceil(c.a[c.a.length - 1][0]), bl = [];
      for (let h = 0; h <= Math.min(xMax, 48); h++) { const v = hb[c.p.c + '|' + c.p.t + '|' + h]; if (v != null) bl.push({ x: h, y: v }); }
      // 누적 조회라 평소도 줄면 안 됨: 시간마다 게시물이 달라 튀는 값(앞이 뒤보다 큼)은 뒤 값 이하로 깎음
      for (let i = bl.length - 2; i >= 0; i--) bl[i].y = Math.min(bl[i].y, bl[i + 1].y);
      // 이틀 넘게 보는 그래프(이번 주 게시물)는 평소도 날짜별(올린 지 1·2·3…일 평소)로
      const dl = []; if (byDay) for (let e = 1; e * 24 <= xMax; e++) { const a = agAt(c.p.c, c.p.t, e); if (a) dl.push({ x: e * 24, y: a.m }); }
      for (let i = dl.length - 2; i >= 0; i--) dl[i].y = Math.min(dl[i].y, dl[i + 1].y);
      if (dl.length >= 2) ds.push({ label: '평소', tip: '같은 형식 올린 지 N일 평소', data: [{ x: 0, y: 0 }].concat(dl), borderColor: css('--muted'), borderWidth: 1.5, borderDash: [4, 4], pointRadius: 0, tension: 0.3 });
      else if (bl.length >= 2 && bl[0].x <= mx) ds.push({ label: '평소', data: bl, borderColor: css('--muted'), borderWidth: 1.5, borderDash: [4, 4], pointRadius: 0, tension: 0.3 });
      // 시간별 평소가 아직 없으면(「게시물 시간별」 탭이 10/20부터라 형식별 3개가 안 됨) 하루 지난 평소 조회를 회색 가로선으로(2026-11-02 「평균도 그레이선으로 보여주면 어느 정도인지 알기 쉽게」)
      // hong은 하루째 기록이 적어(나이별 기록이 10/2부터) 없으면 다 자란 평소(같은 형식 최근 1년 중간값)로
      else {
        const e0 = c.p.c === '유튜브' ? 3 : 1, a = agAt(c.p.c, c.p.t, e0), f = a ? null : baseFor({ c: c.p.c, t: c.p.t });
        const v = a ? a.m : f && f.v, tip = a ? '올린 지 ' + (e0 === 3 ? '사흘' : '하루') + ' 됐을 때 평소' : '다 자란 평소(최근 1년 중간값)';
        if (v > 0) ds.push({ label: '평소 ' + fmtK(v), tip, data: [{ x: 0, y: v }, { x: xMax, y: v }], borderColor: css('--muted'), borderWidth: 1.5, borderDash: [4, 4], pointRadius: 0 });
      }
      tdChart('tdC' + k, ds, xMax, xSt);
    });
  }
  function tdChart(id, ds, xMax, xSt) {
    draw(id, { type: 'line', data: { datasets: ds }, plugins: [endLabels],
      options: chartOpts({ layout: { padding: { top: 12, right: 4 } }, plugins: { endLabels: { max: 9, inside: css('--hm-card') }, tooltip: { callbacks: { title: it => { const h = it[0].raw.x; return '올린 지 ' + (h >= 48 ? Math.floor(h / 24) + '일 ' + Math.round(h % 24) + '시간' : h + '시간'); }, label: c => (c.dataset.tip || c.dataset.label) + ' 조회 ' + fmt(c.raw.y) } } },
        scales: { x: { type: 'linear', min: 0, max: xMax, ticks: { stepSize: xSt, maxRotation: 0, autoSkip: false, callback: v => xSt === 24 ? (v ? v / 24 + (v === xMax ? '일' : '') : 0) : v === xMax ? v + '시간' : v } }, y: { display: true, position: 'right', afterFit: sc => { sc.width = 52; }, grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 3, font: { size: 14 }, color: css('--muted'), callback: v => Math.abs(v) >= 1e3 && Math.abs(v) < 1e4 ? +(v / 1e3).toFixed(1) + '천' : fmtK(v) } } } }) });
  }
  function tdSaveSeen() {
    const d = TD.d; if (!d) return;
    const o = { ts: d.ts, at: d.at, p: {}, a: {} };
    (d.posts || []).forEach(p => { o.p[p.id] = [p.v, p.l]; });
    (d.acct || []).forEach(a => { if (a.fol != null) o.a[a.c] = a.fol; });
    try { localStorage.setItem(TD_SEEN, JSON.stringify(o)); } catch (e) {}
  }
  // 전체 탭은 어제·오늘 올린 게시물·스토리가 있으면 「오늘」 칸을 맨 위로(2026-10-27). 자정이 지나도 어제 올린 게 있으면 그대로(2026-10-28 「왜 처음 켜면 이 화면」)
  // 아직 「오늘」 응답 전이면 「오늘」 칸을 먼저 깔아 둠(거의 매일 올려서) → 받아 보니 이틀 동안 올린 게 없으면 7일 요약을 위로
  function tdFirst(chs) {
    const d = TD.d;
    if (S.ch !== '전체') return false;
    return !d || (d.posts || []).some(p => chs.includes(p.c)) || (d.story || []).length > 0;
  }
  function paintToday() {
    const box = $('today'); if (!box || !TD.chs || S.view !== 'brief') return;
    if (!TD.d) { const ov0 = $('ov'); if (ov0 && !(box.compareDocumentPosition(ov0) & Node.DOCUMENT_POSITION_PRECEDING)) box.before(ov0); // 못 받았으면 7일 요약을 위로
      box.innerHTML = '<section class="sec hm"><div class="hm-hero"><span class="hm-lab">오늘</span><span class="hm-note">지금 값을 받지 못했어요 · 10분 뒤 다시 받아요</span></div>' + attnHtml(TD.chs, calWeek(TD.chs)) + secClose; box.querySelectorAll('[data-wa]').forEach(b => b.addEventListener('click', () => { const it = (window.__attn || [])[+b.dataset.wa]; if (it) openDetail(it); })); return; }
    box.innerHTML = todayInner(TD.chs);
    const ov = $('ov'), first = tdFirst(TD.chs); if (ov) { const ovUp = box.compareDocumentPosition(ov) & Node.DOCUMENT_POSITION_PRECEDING; if (first && ovUp) ov.before(box); else if (!first && !ovUp) box.before(ov); }
    tdDraw(); attnMore();
    box.querySelectorAll('[data-wa]').forEach(b => b.addEventListener('click', () => { const it = (window.__attn || [])[+b.dataset.wa]; if (it) openDetail(it); }));
    box.querySelectorAll('[data-ti]').forEach(b => b.addEventListener('click', () => { const it = (window.__tdIdea || [])[+b.dataset.ti]; if (it) openDetail(it); }));
    box.querySelectorAll('ol[data-tdc]').forEach(el => wireRank(el, (window.__tdCombo || [])[+el.dataset.tdc] || []));
    box.querySelectorAll('#tdChT button').forEach(b => b.addEventListener('click', () => { TD.cht = b.dataset.v; try { localStorage.setItem('sb-td-cht', TD.cht); } catch (e) {} box.querySelectorAll('#tdChT button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); tdDraw(); }));
    const fd = $('tdChF'); if (fd) fd.addEventListener('toggle', () => { try { localStorage.setItem('sb-td-ch', fd.open ? '1' : '0'); } catch (e) {} if (fd.open) tdDraw(); });
    const L = window.__td || [];
    box.querySelectorAll('li[data-td]').forEach(li => { const go = () => { const p = L[+li.dataset.td], it = p && tdItem(p); if (it) openDetail(it); else if (p && p.u) window.open(p.u, '_blank', 'noopener'); }; li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
    const ctl = document.querySelector('.status .ctl');
    let b = $('tdRe'); if (!b && ctl) { b = document.createElement('button'); b.type = 'button'; b.id = 'tdRe'; b.className = 'adtg td-re2'; ctl.prepend(b); }
    if (b) { const sn = TD.seen; b.disabled = false; b.innerHTML = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3.2h-3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' + TD.d.at.slice(11, 16); b.setAttribute('aria-label', '오늘 값 새로 받기 · ' + TD.d.at.slice(11, 16) + ' 기준'); b.title = '오늘 값을 지금 다시 받아요' + (sn && sn.at ? ' · 지난번 확인 ' + sn.at.slice(11, 16) : ''); b.onclick = () => { b.disabled = true; b.textContent = '받는 중'; loadToday(true).then(paintToday); }; }
  }
  // 「지금 볼 것」 댓글·광고 줄(2026-12-13): part=ig는 한 번, part=mt는 20분마다 받아서 새 값이 오면 오늘 칸을 다시 그림
  function attnMore() {
    if (S.view !== 'brief') return;
    const P = [];
    if ((TD.chs || []).some(c => c === '인스타그램' || c === 'hong._.video') && !PART.ig && !PART_P.ig) P.push(loadPart('ig'));
    if (S.ch === '전체' && Date.now() - ATT.at >= 20 * 60 * 1000) { ATT.at = Date.now(); delete PART.mt; P.push(loadPart('mt').then(d => { if (d) ATT.mt = d; return d; })); }
    if (P.length) Promise.all(P).then(r => { if (r.some(Boolean) && S.view === 'brief') paintToday(); });
  }
  // 오늘 19시까지 올린 게 없으면 그날은 오늘 칸을 저절로 새로 받지 않음(2026-10-23 「7시까지 올린 게 없으면 그만 새로고침」). 「↻」 버튼은 그대로 됨
  function tdQuiet() {
    const d = TD.d; if (!d || !d.today) return false;
    const kst = new Date(Date.now() + 9 * 3600000), day = kst.toISOString().slice(0, 10);
    return day === d.today && kst.getUTCHours() >= 19 && !(d.posts || []).some(p => String(p.at).slice(0, 10) === d.today);
  }
  // 받는 간격(2026-11-07 「새로고침하면 로딩 시간이 너무 길어」): 8~24시엔 서버가 10분마다 미리 만들어 둠(todayWarm). 그 값을 그리고, 11분 넘었으면(미리 만들기 전·실패) 새로 만들어 달라고 요청. 시각 버튼은 언제나 새로 받음
  // 화면을 연 동안: 올린 지 6시간 안 된 게시물이 있으면 5분마다 새로(첫 3시간 릴스는 시간당 수천 회씩 늘어남), 아니면 10분마다 미리 만든 값을 받음
  const TD_FRESH = 11 * 60 * 1000;
  const tdGap = () => { const d = TD.d, now = Date.now(); return d && (d.posts || []).some(p => now - new Date(p.at + ':00+09:00') < 6 * 3600000) ? 5 * 60 * 1000 : 10 * 60 * 1000; };
  function tdRefresh() {
    const pr = loadToday(false); if (TD.d && TD.p) paintToday(); // 저장해 둔 값을 받은 시각과 함께 먼저 보임
    return pr.then(d => { paintToday(); if (d && Date.now() - (d.ts || 0) > TD_FRESH) return loadToday(true).then(paintToday); });
  }
  function wireToday(chs) {
    TD.chs = chs;
    tdRefresh();
    if (!TD.timer) TD.timer = setInterval(() => { if (document.visibilityState !== 'visible') return; if (!tdQuiet() && !TD.p && Date.now() - ((TD.d && TD.d.ts) || 0) >= tdGap()) loadToday(tdGap() < 10 * 60 * 1000).then(paintToday); refreshMain(); }, 60 * 1000);
  }
  // 다른 탭으로 나갈 때 지금 값을 「지난번」으로 저장, 돌아오면 새로 받음(기본 기록도 30분 넘었으면 새로)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { tdSaveSeen(); return; }
    try { TD.seen = JSON.parse(localStorage.getItem(TD_SEEN) || 'null'); } catch (e) {}
    if (D && S.view === 'brief' && !tdQuiet()) tdRefresh();
    refreshMain();
  });
  window.addEventListener('pagehide', tdSaveSeen);
  // 홈 → 관련 분석 바로 가기(2026-12-11): data-hk = KPI·초기 반응 상세, data-goview = 다른 화면(전략이면 KPI 구역으로), data-goplan = 게시 예정 칸으로. 다시 그려도 한 번만 걸리게 문서에 위임
  function homeGo(e) {
    const el = e.target.closest && e.target.closest('[data-hk],[data-goview],[data-goplan],[data-gourl]'); if (!el || !$('view').contains(el)) return;
    if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; if (el.tagName === 'BUTTON') return; e.preventDefault(); }
    if (el.dataset.gourl) { if (/^https:\/\/(www\.)?instagram\.com\//.test(el.dataset.gourl)) window.open(el.dataset.gourl, '_blank', 'noopener'); return; } // 답 안 한 댓글 → 그 게시물(2026-12-13)
    if (el.dataset.hk) return openKpi(el.dataset.hk, viewChannels());
    if (el.dataset.goview) { S.view = el.dataset.goview; S.g = null; S.mx = null; S.person = null; render(); const k = document.querySelector('#view .k7'); const s = k && k.closest('section'); if (s) s.scrollIntoView({ block: 'start' }); else window.scrollTo({ top: 0 }); return; }
    if (el.dataset.goplan) { const h = [...document.querySelectorAll('#view .hm-sec h2')].find(x => x.textContent.trim() === '게시 예정'); if (h) h.closest('.hm-sec').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  document.addEventListener('click', homeGo); document.addEventListener('keydown', homeGo);
  // 기본 기록 다시 받기: 서버가 하루 4번(8·12·16·20시) 기록하므로 연 지 30분이 지나면 조용히 새로 받아 바꿈(상세를 보고 있으면 닫을 때까지 기다림)
  let mainAt = Date.now(), mainNext = null;
  // 새 버전 확인(2026-10-23 「휴대폰이 예전 화면을 보여 줌」): version.txt가 지금 화면의 SNS_BUILD와 다르면 새로고침. 상세를 보는 중이면 다음에
  let verAt = 0;
  function checkVersion() {
    if (!window.SNS_BUILD || Date.now() - verAt < 60 * 1000) return;
    verAt = Date.now();
    fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(t => {
      t = (t || '').trim(); const det = $('detail');
      if (t && t !== window.SNS_BUILD && !(det && !det.hidden)) location.reload();
    }).catch(() => {});
  }
  function refreshMain() {
    checkVersion();
    if (!window.SNS_API_URL || !D || Date.now() - mainAt < 30 * 60 * 1000) return;
    mainAt = Date.now();
    const cb = '__sbP' + (++partSeq), sc = document.createElement('script');
    window[cb] = d => { delete window[cb]; sc.remove(); if (d && !d.error && d.items && d.built && d.built !== D.built) { mainNext = d; swapMain(); } };
    sc.onerror = () => { delete window[cb]; };
    sc.src = window.SNS_API_URL + '?callback=' + cb + (KEY ? '&key=' + encodeURIComponent(KEY) : '') + '&t=' + Date.now();
    document.body.appendChild(sc);
  }
  function swapMain() {
    if (!mainNext) return;
    const det = $('detail'); if (det && !det.hidden) { setTimeout(swapMain, 20000); return; }
    RAW = JSON.stringify(mainNext); D = arcCut(mainNext); mainNext = null;
    [BASE, MSTART, AGB, RB, RXB, TD_RX].forEach(o => Object.keys(o).forEach(k => { delete o[k]; }));
    prep();
    const y = window.scrollY; render(); window.scrollTo(0, y);
    toast('새 기록(' + String(D.built).slice(11, 16) + ')으로 바꿨어요');
  }

  // ───────── 상세 ─────────
  let lastFocus = null;
  // 성과 진단: 이 콘텐츠의 특징(주제·시기·제작·시리즈·제목 조건·첫날 속도)마다 같은 특징의 과거 게시물이 보통 평소의 몇 배였는지 견줘
  // 1.2배 이상 = 잘 되는 특징, 0.85배 이하 = 약한 특징. 함께 나타난 특징이지 원인 단정은 아님.
  // 타 대학 조사값: context/타채널 벤치마크 분석.md(2026-10-15, 대학·입시 채널 15곳 유튜브 롱폼 · 이런 제목 / 아닌 제목 지수)
  const EXT_TITLE = [
    ['학번·대상을 부른 제목', /새내기|헌내기|학번|고3|고등학생|수험생|신입생|예비\s*대학생|전주대\s*오면|스무\s*살|20살|대학생|\d학년/, 2.73, 0.97, '우리 롱폼도 같은 방향이지만 대부분 2월·3월이라 시기 효과와 섞여 있어요'],
    ['브이로그', /브이로그|vlog/i, 2.42, 1.00],
    ['물음표 제목', /[?？]/, 1.51, 0.97, '우리 채널은 기간마다 결과가 달라 아직 판단하지 않아요'],
    ['따옴표 대사 제목', /["“”]/, 0.49, 1.03],
    ['순위·꿀팁형 제목', /TOP\s?\d|순위|꿀팁/i, 0.64, 1.00],
  ];
  // 같은 조사에서 잘 된 영상이 모인 소재
  const EXT_TOPIC = [['혜택·돈', /장학|등록금|무료|지원금|혜택|\d+\s?만\s?원/], ['입시 시즌 정보', /수시|정시|입시|전형|면접|실기|원서/], ['재학생의 솔직한 이야기', /재학생|솔직|브이로그|vlog/i], ['축제 연예인 무대', /(축제|대동제).*(연예인|가수|아이돌|공연|무대|라인업|직캠)|(연예인|가수|아이돌|공연|무대|라인업|직캠).*(축제|대동제)/]];
  const gStat = L => { const a = L.filter(judged); return a.length >= MIN_N ? { m: median(a.map(ratio)), n: a.length, hit: hitRate(a) } : null; };
  const lvl = m => m >= 1.2 ? 'good' : m <= 0.85 ? 'bad' : 'info';
  const jong = w => { const c = String(w).replace(/[」』"'\s]+$/, '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; };
  const eun = w => w + (jong(w) ? '은' : '는'), ieyo = w => w + (jong(w) ? '이에요' : '예요');
  const doy = d => daysBetween(d.slice(0, 4) + '-01-01', d);
  // 막대: 이 콘텐츠 / 우리 같은 주제 / 타 대학 같은 주제
  const cmpBars = R => { R = R.filter(x => x && x[1] != null); if (R.length < 2) return ''; const mx = Math.max(1.5, ...R.map(x => x[1])); return '<div class="cmps">' + R.map((x, i) => '<div class="cmpb"><span class="cl">' + x[0] + '</span><span class="ct"><i class="' + (i ? '' : x[1] >= 1 ? 'up' : 'down') + '" style="width:' + Math.min(100, x[1] / mx * 100).toFixed(1) + '%"></i></span><span class="cv num">' + vsP(x[1]) + '</span></div>').join('') + '</div>'; };
  // 핵심 진단(2026-11-26 담당자 「데이터 조합해서 만드는 분석 문구 말고 현실적인 분석」): 특징 이름을 이어 붙이던 「요약」(「잘 된 이유는 빠른 첫 반응, 예년에도 잘 된 시기」) 대신
  // 얼마나 퍼졌나(도달) → 반응 건수 → 직전 게시물 흐름 순서로, 평소와 가장 다른 곳을 실제 숫자로 말함. 도달이 있는 인스타·hong만(유튜브는 예전 요약)
  // 비율은 도달이 작으면 부풀어서(도달 429명에 공유 25건 = 「공유율 +449%」) 건수를 함께 보고, 도달이 평소 절반 아래면 비율로 칭찬하지 않음
  function coreDx(it) {
    if (!(it.c === '인스타그램' || it.c === 'hong._.video') || it.x || frozen(it) || it.ad || it.hid || it.t === '스토리' || it.tg === '이벤트') return null;
    const v = last(it); if (!v || !(it.r > 0)) return null;
    const peers = D.items.filter(x => x !== it && x.c === it.c && x.t === it.t && !x.ad && !x.x && !x.hid && !frozen(x) && x.r > 0 && last(x) && !young(x));
    const ripe = peers.filter(x => x.d >= addDays(D.updated, -365));
    if (ripe.length < MIN_N) return null;
    const md = f => median(ripe.map(f).filter(x => x != null && isFinite(x)));
    const bR = md(x => x.r), bS = md(x => last(x)[3]), bV = md(x => last(x)[4]), bL = md(x => last(x)[1]);
    const yg = young(it), ty = typeShort(it.t);
    // 퍼진 정도: 다 자란 게시물은 도달 ÷ 평소 도달, 올린 지 14일 전은 같은 날수 조회와 견줌(다 자란 도달과 견주면 늘 낮게 나옴)
    let S = null, sTxt = '';
    if (!yg) { if (bR) { S = it.r / bR; sTxt = '도달 ' + fmt(it.r) + '명 · 평소 ' + fmt(bR) + '명'; } }
    else { const f = (it.ag || []).filter(x => x && x[0] > 0).slice(-1)[0], b = f && agAt(it.c, it.t, f[1], it); if (b && b.m > 0) { S = f[0] / b.m; sTxt = '올린 지 ' + f[1] + '일 조회 ' + fmt(f[0]) + ' · 같은 날수 평소 ' + fmt(b.m); } }
    if (S == null) return null;
    const n = j => v[j] == null ? null : v[j];
    const cnt = [['공유', n(3), bS], ['저장', n(4), bV], ['좋아요', n(1), bL]].filter(x => x[1] != null);
    const cntTxt = cnt.map(x => x[0] + ' ' + fmt(x[1]) + '건' + (!yg && x[2] != null ? '(평소 ' + fmt(x[2]) + ')' : '')).join(' · ');
    const xr = (a, b) => a != null && b > 0 ? a / b : null, cS = xr(n(3), bS), cV = xr(n(4), bV), cL = xr(n(1), bL);
    const xT = r => r >= 10 ? Math.round(r) + '배' : (Math.round(r * 10) / 10) + '배';
    let cls, h, sub;
    if (S < 0.5) {
      cls = 'bad';
      h = yg ? '퍼지는 속도가 평소의 ' + pct0(S) + '예요. 반응보다 노출에서 막힌 모습이에요.' : '도달이 평소의 ' + pct0(S) + '에 그쳤어요. 반응보다 노출에서 막힌 게시물이에요.';
      sub = sTxt + ' · ' + cntTxt + ' · 본 사람이 적으면 비율은 높게 나와서 건수로 봐요 · 볼 곳: ' + (it.t === '캐러셀' ? '첫 장' : '첫 3초·커버') + ', 올린 시각';
    } else if (S >= 1.5 && !yg) {
      cls = 'good';
      const F = folAt(it.c, D.updated), fx = F > 0 ? it.r / F : null;
      const out = fx != null && fx >= 1.2 ? '팔로워(' + fmt(F) + '명)의 ' + xT(fx) + '가 봤어요. 팔로워 밖으로 퍼진 게시물이에요.' : '도달이 평소의 ' + xT(S) + '예요.';
      const top = [['저장', cV, n(4), bV, '다시 보려고 남길 정보가 있던 게시물이에요.'], ['공유', cS, n(3), bS, '친구에게 보낼 이유가 있던 게시물이에요.']].filter(x => x[1] != null).sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] >= S * 1.3) h = out + ' ' + top[0] + '이 ' + fmt(top[2]) + '건으로 평소(' + fmt(top[3]) + '건)의 ' + xT(top[1]) + ' — 도달이 늘어난 것(' + xT(S) + ')보다 더 크게 늘었어요. ' + top[4];
      else h = out + ' 반응은 도달이 늘어난 만큼(' + xT(S) + ') 늘었어요. 반응이 유난했다기보다 넓게 노출된 게시물이에요.';
      sub = sTxt + ' · ' + cntTxt;
    } else if (S >= 1.5) {
      cls = 'good'; h = '퍼지는 속도가 평소의 ' + xT(S) + '예요. 판정은 14일 뒤지만 지금까지는 빠르게 늘고 있어요.'; sub = sTxt + ' · ' + cntTxt;
    } else {
      const hi = [['저장', cV, n(4), bV], ['공유', cS, n(3), bS]].filter(x => x[1] != null && x[1] >= 1.5 && x[2] >= 5).sort((a, b) => b[1] - a[1])[0];
      const lowAll = !yg && [cS, cV, cL].filter(x => x != null).length >= 2 && [cS, cV, cL].filter(x => x != null).every(x => x <= 0.6);
      const sp = yg ? '퍼지는 속도는 평소 수준(' + vsP(S) + ')' : '도달은 평소 수준(' + vsP(S) + ')';
      if (hi && !yg) { cls = 'good'; h = sp + '인데 ' + hi[0] + '이 ' + fmt(hi[2]) + '건으로 평소(' + fmt(hi[3]) + '건)의 ' + xT(hi[1]) + '예요. 본 사람의 반응이 좋았던 게시물이에요.'; }
      else if (lowAll) { cls = 'bad'; h = sp + '인데 반응이 적어요. 보긴 했지만 누르거나 보낼 이유가 약했던 게시물이에요.'; }
      else { cls = 'info'; h = sp + '이고 반응도 평소 범위예요.'; }
      sub = sTxt + ' · ' + cntTxt;
    }
    // 캐러셀: 도달 1명당 조회(넘겨 본 깊이)
    if (it.t === '캐러셀' && v[0] > 0 && !yg) { const d = v[0] / it.r, bd = md(x => last(x)[0] / x.r); if (bd) sub += ' · 한 사람당 ' + (Math.round(d * 10) / 10) + '장 봄(평소 ' + (Math.round(bd * 10) / 10) + '장)'; }
    // 흐름: 직전 같은 형식 5개(다 자란 것)의 도달 — 이 게시물만의 일인지, 채널 흐름인지
    let trend = null;
    const prev = peers.filter(x => x.d < it.d).sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 5);
    if (prev.length >= 4 && bR) {
      const low = prev.filter(x => x.r < bR * 0.8).length, list = '직전 ' + ty + ' ' + prev.length + '개 도달 ' + prev.map(x => fmtK(x.r)).join(' · ') + ' · 평소 ' + fmtK(bR);
      if (low >= prev.length - 1) trend = ['bad', '흐름', '직전 ' + ty + ' ' + prev.length + '개 중 ' + low + '개가 평소 도달에 못 미쳤어요. ' + (S < 0.8 ? '이 게시물만의 일이 아니라 채널 도달이 내려온 흐름이에요.' : '그 흐름에서 이 게시물은 선방했어요.'), list];
      else if (S < 0.5 && low <= 1) trend = ['info', '흐름', '직전 ' + ty + ' ' + prev.length + '개는 대체로 평소 도달이었어요. 이 게시물에서만 떨어졌어요.', list];
      else if (S >= 1.5 && low <= 1) trend = ['info', '흐름', '직전 ' + ty + ' ' + prev.length + '개는 평소 수준이었고 이 게시물이 튀었어요.', list];
    }
    return { main: [cls, '핵심', h, sub], trend, small: S < 0.5, cnt: { save: n(4), share: n(3), like: n(1) } };
  }
  // 퍼짐(2026-12-13 담당자 「배포해」, 시안 「성과 진단 퍼짐 줄 시안」): 시간별 기록(sp, 2026-10-20 이후 게시물)의 도달로
  // 첫 1시간 출발(÷ 같은 채널·형식 평소)과 6→24시간 늘어난 폭(÷ 평소 늘어난 폭)을 봄. 24시간 기록이 붙은 인스타·hong만, 평소는 나 빼고 3개 이상일 때
  function spreadDx(it) {
    if (!(it.c === '인스타그램' || it.c === 'hong._.video') || !it.sp || it.ad || it.x || it.hid || it.t === '스토리') return null;
    const R = (x, j) => x.sp && x.sp[j] && x.sp[j][2] > 0 ? x.sp[j][2] : null;
    const r1 = R(it, 0), r6 = R(it, 2), r24 = R(it, 3);
    if (r6 == null || r24 == null) return null;
    const peers = D.items.filter(x => x !== it && x.c === it.c && x.t === it.t && x.sp && !x.ad && !x.x && !x.hid);
    const gs = peers.map(x => { const a = R(x, 2), b = R(x, 3); return a && b ? b / a : null; }).filter(v => v != null);
    if (gs.length < 3) return null;
    const o1 = peers.map(x => R(x, 0)).filter(v => v != null), b1 = o1.length >= 3 ? median(o1) : null;
    const gi = r24 / r6, gb = median(gs), s1 = r1 != null && b1 ? r1 / b1 : null, big = gi / gb >= 2, fast = s1 != null && s1 >= 1.5, slow = s1 != null && s1 <= 0.67;
    const x1 = r => (Math.round(r * 10) / 10) + '배', ty = typeShort(it.t);
    const grow = big ? '크게 퍼졌어요' : gi / gb <= 0.67 ? '늘어난 폭은 평소보다 작았어요' : '늘어난 폭은 평소와 같았어요';
    let cls = big || fast ? 'good' : slow ? 'bad' : 'info', h;
    if (fast) h = '올리자마자 평소의 ' + x1(s1) + '로 출발했고, ' + (big ? '그 뒤에도 크게 퍼졌어요.' : '하루 동안 ' + grow + '.');
    else if (slow) h = '첫 1시간 도달이 평소의 ' + pct0(s1) + '로 느리게 출발했' + (big ? '는데 6~24시간 사이에 크게 퍼졌어요.' : '고, 하루 동안 ' + grow + '.');
    else if (big) h = (s1 != null ? '출발은 평소 수준이었는데 ' : '') + '6~24시간 사이에 ' + (s1 != null ? '' : '평소보다 ') + '크게 퍼졌어요.';
    else if (s1 != null && grow === '늘어난 폭은 평소와 같았어요') h = '출발도, 하루 동안 늘어난 폭도 평소 ' + ty + (jong(ty) ? '과' : '와') + ' 같았어요.';
    else h = (s1 != null ? '출발은 평소 수준이었고, ' : '') + '하루 동안 ' + grow + '.';
    const sub = (r1 != null ? '첫 1시간 도달 ' + fmt(r1) + '명' + (b1 ? '(평소 ' + fmt(b1) + '명)' : '') + ' · ' : '') + '6→24시간 도달 ' + fmt(r6) + '명 → ' + fmt(r24) + '명(' + x1(gi) + ', 평소 ' + x1(gb) + ') · 평소 = 같은 채널 ' + ty + ' 시간별 기록 ' + gs.length + '개 중간값';
    // 막대 색: 기준을 넘었을 때만 파랑·주황, 평소 수준은 회색
    const mx = Math.max(2, gi, s1 || 0), bar = (l, v, c) => '<div class="cmpb"><span class="cl">' + l + '</span><span class="ct"><i class="' + c + '" style="width:' + Math.min(100, v / mx * 100).toFixed(1) + '%"></i></span><span class="cv num">' + x1(v) + '</span></div>';
    const bars = '<div class="cmps">' + (s1 != null ? bar('첫 1시간', s1, fast ? 'up' : slow ? 'down' : '') : '') + bar('6→24시간', gi, big ? 'up' : gi / gb <= 0.67 ? 'down' : '') + '</div>';
    return [cls, '퍼짐', h, sub, bars];
  }
  function diag(it) {
    const out = [], F = [], r = ratio(it), base = baseFor(it), own = OWN.includes(it.c), we = own ? '우리' : chName(it.c), age = daysBetween(it.d, D.updated);
    const P = D.items.filter(x => x !== it && x.c === it.c && x.t !== '스토리' && !x.ad && !x.x && x.d >= addDays(D.updated, -730));
    const baseTxt = base.by === '형식' ? '평소 = 같은 형식 ' + typeShort(it.t) + ' 최근 1년 중간값 ' + fmtK(base.v) : '평소 = 채널 전체 중간값 ' + fmtK(base.v);
    const cd = own ? coreDx(it) : null;
    const sd = own ? spreadDx(it) : null; // 있으면 아래 「속도」(첫날 조회) 줄은 뺌 — 같은 말 두 번
    // 주제: 우리 같은 분류 · 타 대학 인스타 같은 분류(각 학교 자기 평소 대비 좋아요)
    const tg = it.g ? gStat(P.filter(x => x.g === it.g)) : null;
    const bg = own && it.g ? gStat(D.items.filter(x => benchNames().includes(x.c) && x.g === it.g && x.t !== '스토리' && x.d >= addDays(D.updated, -730))) : null;
    if (tg) {
      const q = '「' + it.g + '」';
      const h = eun(q) + (tg.m >= 1.2 ? (bg && bg.m >= 1.2 ? ' 우리도 타 대학도 잘 되는 주제예요.' : bg && bg.m < 1 ? ' 타 대학보다 우리 채널에서 특히 잘 되는 주제예요.' : ' ' + we + ' 채널에서 잘 되는 주제예요.')
        : tg.m <= 0.85 ? (r != null && r >= HIT && !young(it) ? ' 보통 약한 주제인데 이 콘텐츠는 잘 됐어요.' : ' ' + we + ' 채널에서 보통 약한 주제예요.') : ' ' + we + ' 채널에서 보통 수준의 주제예요.');
      F.push({ k: '주제', m: tg.m, nm: q + ' 주제', h, s: we + ' 최근 2년 ' + tg.n + '개 중간값' + (tg.hit != null ? ' · 히트율 ' + pct0(tg.hit) : '') + (bg ? ' · 타 대학 인스타 3곳 ' + bg.n + '개' : ''), bars: cmpBars([['이 콘텐츠', r], [we + ' 같은 주제', tg.m], bg ? ['타 대학 같은 주제', bg.m] : null]) });
    }
    // 시기: 예년 같은 때(앞뒤 3주) 같은 주제, 없으면 채널 전체
    const S0 = D.items.filter(x => x !== it && x.c === it.c && x.t !== '스토리' && !x.ad && !x.x && x.d < addDays(it.d, -300) && (dd => Math.min(dd, 365 - dd) <= 21)(Math.abs(doy(x.d) - doy(it.d))));
    const sg = it.g ? gStat(S0.filter(x => x.g === it.g)) : null, sa = sg ? null : gStat(S0);
    if (sg) F.push({ k: '시기', m: sg.m, nm: sg.m >= 1 ? '예년에도 잘 된 주제·시기' : '예년에 약했던 주제·시기', h: '예년 이맘때 「' + it.g + '」 게시물은 ' + mW(it.c) + '가 ' + vsTxt(sg.m) + '였어요.', s: '지난해까지 같은 때 앞뒤 3주 · ' + sg.n + '개' });
    else if (sa) F.push({ k: '시기', m: sa.m, nm: sa.m >= 1 ? '예년에도 잘 된 시기' : '예년에 약했던 시기', h: '예년 이맘때 ' + we + ' 게시물은 ' + mW(it.c) + '가 ' + vsTxt(sa.m) + '였어요.', s: '지난해까지 같은 때 앞뒤 3주 · ' + sa.n + '개' });
    // 제작 주체·시리즈
    if (it.p && own) { const pg = gStat(P.filter(x => x.p === it.p)); if (pg) F.push({ k: '제작', m: pg.m, nm: it.p + (/제작$/.test(it.p) ? '' : ' 제작'), h: '「' + it.p + '」 콘텐츠는 보통 조회가 ' + vsTxt(pg.m) + '예요.', s: we + ' 최근 2년 ' + pg.n + '개' + (pg.hit != null ? ' · 히트율 ' + pct0(pg.hit) : '') }); }
    if (it.s) { const ss = gStat(P.filter(x => x.s === it.s)); if (ss) F.push({ k: '시리즈', m: ss.m, nm: '「' + it.s + '」 시리즈', h: '「' + it.s + '」 시리즈는 보통 ' + mW(it.c) + '가 ' + vsTxt(ss.m) + '예요.', s: '같은 시리즈 ' + ss.n + '개' }); }
    // 잘 되는 조건(전략 화면과 같은 계산) 중 이 콘텐츠에 해당하는 것
    const RL = own ? rulesFor(it.c).filter(x => x.kind !== '형식' && !/제작|만든|협업/.test(x.label) && x.f(it)).slice(0, 3) : [];
    RL.forEach(x => F.push({ k: /제목/.test(x.label) ? '제목' : '조건', m: x.eff, nm: x.label, h: eun('「' + x.label + '」') + ' ' + we + ' 채널에서 나머지보다 조회가 ' + vsP(x.eff) + (x.eff >= 1 ? ' 잘 됐어요.' : '로 덜 됐어요.'), s: '이 조건 ' + vsTxt(x.ma) + ' · 나머지 ' + vsP(x.mb) + ' · 최근 2년 ' + x.na + '개' }));
    // 타 대학 조사(유튜브): 제목 특징은 롱폼만(쇼츠는 제목에 따른 차이가 거의 없었음)
    if (it.c === '유튜브') {
      const tt = title(it.n);
      if (it.t !== '1분 이하') EXT_TITLE.filter(e => e[1].test(tt)).forEach(e => { const mine = e[0] === '물음표 제목' ? RL.find(x => x.label === '질문형 제목') : null, opp = mine && (mine.eff >= 1) !== (e[2] >= e[3]); F.push({ k: '제목', m: e[2] / e[3], nm: e[0], ext: !!mine || !!e[4], h: '타 대학 조사에서 ' + eun('「' + e[0] + '」') + ' ' + (e[2] >= e[3] ? '잘 되는' : '약한') + ' 제목이었어요.', s: '대학·입시 채널 15곳 롱폼 · 이런 제목 ' + vsTxt(e[2]) + ' · 아닌 제목 ' + vsP(e[3]) + (opp ? ' · 우리 채널에서는 반대로 나왔어요' : e[4] ? ' · ' + e[4] : '') }); });
      const tp = EXT_TOPIC.find(e => e[1].test(it.n || ''));
      if (tp) F.push({ k: '소재', m: 1, ext: true, nm: '「' + tp[0] + '」 소재', h: '타 대학에서 잘 된 영상이 모인 소재 ' + ieyo('「' + tp[0] + '」') + '.', s: '대학·입시 채널 15곳 유튜브 조사 · 2026년 10월' });
    }
    // 첫날 속도 vs 최종: 처음엔 느렸는데 잘 됐으면 추천·검색으로 늦게 퍼진 흐름
    const f0 = (it.ag || []).find(x => x && x[0] > 0 && x[1] >= 1 && x[1] <= 2), b0 = f0 && agAt(it.c, it.t, f0[1], it);
    if (b0 && b0.m > 0 && !sd) {
      const pr = f0[0] / b0.m, late = r != null && !young(it) && pr < 1 && r >= HIT;
      F.push({ k: '속도', m: late ? 1.2 : pr >= 1.5 || pr <= 0.67 ? pr : 1, nm: pr >= 1.5 ? '빠른 첫 반응' : late ? '뒤늦은 확산' : pr <= 0.67 ? '느린 첫 반응' : '평소 같은 첫 반응', h: pr >= 1.5 ? '올리자마자 반응이 빨랐어요.' : late ? '처음엔 느렸다가 뒤늦게 늘었어요.' : pr <= 0.67 ? '첫날 반응이 평소보다 느렸어요.' : '첫날 반응은 평소와 비슷했어요.', s: agName(f0[1]) + ' 조회 ' + vsTxt(pr) + (late ? ' · 추천·검색으로 늦게 퍼진 흐름으로 보여요' : '') });
    }
    // 반응: 저장·공유·좋아요가 도달·조회 대비 평소보다 많았는지 · 우리 같은 주제·같은 형식과 막대 비교
    if (own) rxKeysOf(it.c).forEach(k => {
      const m = rxVal(it, k); if (m == null) return;
      const M = RXM[k], raw = rxRate(it, k), bv = rxBase(it.c, k, it.t);
      const md = arr => { const a = arr.map(x => rxVal(x, k)).filter(v => v != null); return a.length >= MIN_N ? median(a) : null; };
      const lead = raw != null ? M[1] + ' ' + pctA(raw) + '로 ' : M[0] + '이 ';
      if (cd && cd.small && k !== 'reach' && m >= 1.2 && raw != null && cd.cnt[k] != null) { F.push({ k: '반응', m: 1, ext: true, nm: M[1], h: M[1] + '은 ' + pctA(raw) + '로 평소(' + pctA(bv) + ')보다 높지만 ' + M[0] + ' 건수는 ' + fmt(cd.cnt[k]) + '건이에요. 본 사람이 적어 비율이 높게 나온 거예요.', s: rxDef(k, it.c) }); return; }
      F.push({ k: '반응', m, ext: true, nm: M[1], h: lead + '' + vsTxt(m) + (m >= 1.2 ? '예요. ' + M[3] : m <= 0.85 ? '에 그쳤어요.' : '로 비슷해요.'),
        s: (k === 'reach' ? '평소 = 같은 형식 ' + typeShort(it.t) + ' 최근 1년 도달 중간값' : '평소 = 같은 형식 ' + typeShort(it.t) + ' 최근 1년 중간값 ' + pctA(bv) + ' · ' + rxDef(k, it.c)),
        bars: cmpBars([['이 콘텐츠', m], it.g ? [we + ' 같은 주제', md(P.filter(x => x.g === it.g))] : null]) });
    });
    // 결과 + 요약
    if (r != null) {
      if (young(it)) out.push(['info', '결과', (age <= 0 ? '오늘 올려서' : '올린 지 ' + age + '일째라') + ' 아직 판정 전이에요.', (youngTxt(it) || youngWait(it)) + ' · ' + AGE_MIN + '일이 지나면 판정해요']);
      else out.push([r >= HIT ? 'good' : r < 0.5 ? 'bad' : 'info', '결과', MN[mainM(it.c)] + '가 ' + vsTxt(r) + (r >= HIT ? '로 히트 게시물이에요.' : r < 0.5 ? '로 절반에 못 미쳤어요.' : r >= 1 ? '로 평소보다 조금 높아요.' : '로 평소보다 조금 낮아요.'), baseTxt]);
      const use = F.filter(x => !x.ext && x.k !== '속도' && x.k !== '조건'), pos = use.filter(x => x.m >= 1.2).sort((a, b) => b.m - a.m), neg = use.filter(x => x.m <= 0.85).sort((a, b) => a.m - b.m);
      const names = L => L.slice(0, 3).map(x => x.nm).join(', '); // 이름 안에 「·」가 있어 쉼표로 나눔
      const over = tg && tg.m > 0 && r / tg.m >= 1.5 ? '같은 주제 평소보다도 ' + vsP(r / tg.m) + ' 높아요' : '';
      if (cd) { out.push(cd.main); if (sd) out.push(sd); if (cd.trend) out.push(cd.trend); }
      else if (young(it)) out.push(['info', '요약', '아직 진단할 만큼 자료가 모이지 않았어요.', '하루 지나면 같은 날수 평소와 견주고, ' + AGE_MIN + '일 뒤에 판정해요']);
      else if (r >= 1) out.push(['good', '요약', pos.length ? '잘 된 이유로 보이는 것은 ' + ieyo(names(pos)) + '.' : '주제·시기·제작만 보면 평범한 조합이에요. 장면·편집 같은 콘텐츠 자체의 힘으로 보여요.', [over, neg.length ? '약한 특징 ' + names(neg) : ''].filter(Boolean).join(' · ')]);
      else out.push(['bad', '요약', neg.length ? '아쉬운 이유로 보이는 것은 ' + ieyo(names(neg)) + '.' : pos.length ? names(pos) + '처럼 잘 되는 조합인데 낮았어요. 제목·첫 장면을 살펴볼 만해요.' : '주제·시기·제작은 평범한 조합이에요. 제목·첫 장면을 살펴볼 만해요.', '']);
      if (sd && !cd) out.push(sd);
    }
    // 같은 색끼리는 차이가 큰 것부터(잘 되는 특징은 높은 배수, 약한 특징은 낮은 배수 먼저)
    F.map(x => [x.k === '소재' ? 'good' : lvl(x.m), x]).sort((a, b) => a[0] !== b[0] ? (a[0] > b[0] ? 1 : -1) : a[0] === 'bad' ? a[1].m - b[1].m : b[1].m - a[1].m)
      .forEach(([c, x]) => out.push([c, x.k, x.h, x.s, x.bars || '']));
    return out;
  }
  // 성과 진단 문장의 이름(주제·시리즈·제작): 「」 대신 진하게(2026-10-28 담당자 「칸을 치는 게 띄어쓰기도 어색하고 공간도 차지」)
  const nmz = t => esc(t).replace(/「([^」]*)」/g, '<em class="nm">$1</em>');
  const SIG_OWN = ['반응', '속도', '순위', '시청', '광고', '참고'];
  function signals(it) {
    const out = [];
    const r = ratio(it), base = baseFor(it), v = last(it) || [];
    // 과거 기록은 과거 기록끼리, 자동 수집 게시물은 자동 수집끼리 비교
    const peers = D.items.filter(x => x.c === it.c && x.t !== '스토리' && !x.ad && !x.x === !it.x);
    const rankPct = fn => { const vals = peers.map(fn).filter(x => x != null).sort((a, b) => b - a); const me = fn(it); if (me == null || !vals.length) return null; return (vals.findIndex(x => x <= me) + 1) / vals.length; };
    diag(it).forEach(x => out.push(x));
    const pr = rankPct(mainVal);
    if (pr != null && pr <= 0.1) out.push(['good', '순위', '이 채널 게시물 전체에서 상위 ' + Math.max(1, Math.round(pr * 100)) + '%예요.', peers.length + '개 중 ' + Math.max(1, Math.round(pr * peers.length)) + '위']);
    if (it.c === '인스타그램' && it.r > 0) {
      const e = engagement(it);
      if (e != null && base.q && !it.x && e < base.q * 0.6) out.push(['bad', '반응', '도달 대비 반응이 평소의 60%도 안 돼요.', '도달한 사람 중 좋아요·댓글·공유·저장한 비율 ' + pct(e) + ' · 평소 ' + pct(base.q)]);
      if ((v[2] || 0) > 200) out.push(['info', '반응', '댓글이 ' + fmt(v[2]) + '개 달렸어요. 이벤트·참여형 게시물에서 자주 보이는 모습이에요.', '']);
    }
    if (it.c === '유튜브') {
      const c = completion(it);
      if (c != null) out.push(c >= 0.6 ? ['good', '시청', '시청자의 ' + Math.round(c * 100) + '%가 끝까지 봤어요.', '평균 시청 ' + fmt(it.a) + '초 / 영상 ' + fmt(it.l) + '초'] : c < 0.2 ? ['bad', '시청', '평균적으로 영상의 ' + Math.round(c * 100) + '%만 보고 나갔어요.', '평균 시청 ' + fmt(it.a) + '초 / 영상 ' + fmt(it.l) + '초'] : ['info', '시청', '평균적으로 영상의 ' + Math.round(c * 100) + '%까지 봤어요.', '평균 시청 ' + fmt(it.a) + '초 / 영상 ' + fmt(it.l) + '초']);
      if (it.ad) out.push(['info', '광고', it.ad.s === '패턴' ? '광고로 늘어난 조회로 보여요.' : it.ad.x && !it.ad.k.length && !it.ad.mk ? '과거 엑셀 기록에 광고 집행으로 적힌 게시물이에요.' : it.ad.mk && !it.ad.k.length ? '메타 광고로 홍보한 게시물이에요. 조회·도달에 광고분이 섞여 있어요.' : '구글애즈 광고를 집행한 영상이에요' + (it.ad.s === '추정' ? ' (제목·시기로 짐작한 연결).' : '.'), it.ad.k.length ? it.ad.k.join(' · ') : it.ad.mk ? it.ad.mk.map(metaLabel).join(' · ') : it.ad.x ? '캠페인 정보 없음' : '조회 1만당 좋아요 ' + ((v[1] || 0) / Math.max(1, v[0]) * 1e4).toFixed(1) + '개']);
      if (it.e != null && v[0]) { const er = it.e / v[0]; if (er < 0.3) out.push(['bad', '광고', '실제 시청 조회는 전체의 ' + Math.round(er * 100) + '%뿐이에요.', '광고 노출이 많았을 수 있어요']); }
      if (it.sus) out.push(['info', '참고', '광고 표시는 없지만 광고 조회로 보여요.', it.sus]);
      if (it.hid) out.push(['info', '참고', '비공개·중복 업로드로 보여요.', HID_TIP]);
    }
    if (it.c === '유튜브' && covFrom('유튜브') && it.d < covFrom('유튜브')) out.push(['info', '참고', dot(covFrom('유튜브')) + ' 이후 조회만 센 영상이에요.', '그 전 누적 조회는 원본 수집 범위 밖']);
    // 결과·요약 다음은 잘 되는 특징(+)부터(2026-10-31 담당자 「+인 성과 분석을 먼저」) — 평소보다 낮게 끝난 게시물은 약한 특징부터
    // 2026-11-10 담당자 「B로 하되 색상이 생긴 거를 우선 순위로, 결과·요약 다음으로」: 「이 게시물」(이 게시물 값) · 「이런 조합은 보통」(같은 특징 과거 게시물) 두 묶음, 묶음 안에서 색 있는 줄 먼저·회색은 끝
    const low = r != null && !young(it) && r < 1, ord = low ? { bad: 0, good: 1, info: 2 } : { good: 0, bad: 1, info: 2 };
    const head = out.filter(x => x[1] === '결과' || x[1] === '요약' || x[1] === '핵심' || x[1] === '퍼짐' || x[1] === '흐름'), rest = out.filter(x => !head.includes(x));
    const srt = L => L.map((x, i) => [x, i]).sort((a, b) => (ord[a[0][0]] - ord[b[0][0]]) || (a[1] - b[1])).map(x => x[0]);
    const mine = srt(rest.filter(x => SIG_OWN.includes(x[1]))), past = srt(rest.filter(x => !SIG_OWN.includes(x[1])));
    return head.concat(mine.length ? [['hdr', '이 게시물']].concat(mine) : [], past.length ? [['hdr', '이런 조합은 보통', '같은 특징을 가진 과거 게시물의 평소 대비']].concat(past) : []);
  }
  function whyText(it) {
    if (it.ad) {
      const v = last(it) || [], cs = D.ads ? D.ads.camps.filter(c => it.ad.k.includes(c.n)) : [];
      if (!cs.length && it.ad.mk) return '메타 광고(게시물 홍보)로 노출한 게시물이에요 (' + it.ad.mk.map(metaLabel).join(', ') + '). 조회·도달에 광고분이 섞여 있어 채널 평소와 비교하지 않아요.';
      if (!cs.length && it.ad.x) return '과거 엑셀 기록에 광고 집행으로 적힌 게시물이에요. 캠페인·광고비 정보는 남아 있지 않아요. 조회·도달에 광고분이 섞여 있어 평소와 비교하지 않아요.';
      if (!cs.length) return '광고 리포트 이후 영상이라 캠페인 연결은 없지만, 조회 ' + fmtK(v[0]) + '에 비해 좋아요가 ' + fmt(v[1]) + '개뿐이라 광고 노출로 늘어난 조회로 보여요.';
      const cost = sum(cs.map(c => c.cost)), imp = sum(cs.map(c => c.imp));
      return '구글애즈 캠페인 ' + cs.length + '개(' + cs.map(c => c.n).join(', ') + ')로 노출 ' + fmtK(imp) + '회, 광고비 ' + fmtK(cost) + '원이 집행된 영상이에요. 조회 ' + fmtK(v[0]) + ' 중 상당 부분이 광고 노출이라 채널 평소와 비교하지 않아요.';
    }
    if (it.x) {
      const yr = it.d.slice(0, 4), same = D.items.filter(x => x.x && x.c === it.c && x.t !== '스토리' && x.d.slice(0, 4) === yr);
      const ml = median(same.map(x => val(x, 1))), v = last(it) || [];
      return '엑셀로 기록하던 시기(' + dot(IG_AUTO) + ' 이전)의 게시물이라 기록 당시 수치예요. 지금 게시물과 평소 대비로 비교하지 않아요.' +
        (ml ? ' 같은 해(' + yr + '년) 게시물의 좋아요 중간값은 ' + fmtK(ml) + '개인데, 이 게시물은 ' + fmt(v[1]) + '개예요.' : '') +
        (it.r > 0 ? ' 도달 ' + fmtK(it.r) + '.' : '');
    }
    // 2026-11-10 담당자 「성과 요약 잘 읽히지 않는데, 내용별로 구분」: 한 문단 → [항목, 내용] 줄
    const r = ratio(it), g = groupBy(D.items.filter(x => x.c === it.c && !x.ad && !x.x && x.t !== '스토리'), 'g').find(x => x.k === it.g);
    const rows = [], M = MN[mainM(it.c)];
    const bs = baseFor(it);
    if (r != null && young(it)) {
      const yt = youngTxt(it), pp = paceOf(it);
      rows.push(['지금', M + ' ' + fmtK(mainVal(it)) + (yt ? ' · ' + yt : ' · 아직 다 자란 게시물과 견주기엔 일러요')]);
      if (pp && !pp.base) rows.push(['비교 기준', (pp.b.mixed ? '채널 전체' : '같은 형식') + ' ' + pp.b.n + '개 · 올린 지 ' + pp.b.lo + '~' + pp.b.hi + '일 ' + M + ' 중간값 ' + fmtK(Math.round(pp.b.m)) + (it.c === '유튜브' ? ' · 둘 다 유튜브 분석 값' : '')]);
    } else if (r != null) {
      rows.push(['지금', M + ' ' + fmtK(mainVal(it)) + ' · ' + vsTxt(r)]);
      rows.push(['판정', r >= HIT ? '히트 기준 평소의 1.5배를 넘었어요' : r >= 1 ? '평소보다 조금 잘 됐어요' : r >= 0.5 ? '평소보다 조금 낮아요' : '평소의 절반에 못 미쳤어요']);
      rows.push(['비교 기준', (bs.by === '형식' ? '같은 형식 최근 1년 중간값' : '채널 중간값') + ' ' + fmtK(bs.v)]);
    } else if (it.hid) rows.push(['평소 계산', '조회 ' + fmt(mainVal(it)) + '로 비공개·일부 공개나 중복 업로드로 보여 뺐어요']);
    if (g && g.idx != null && !young(it)) rows.push(['같은 분류', '「' + it.g + '」 보통 ' + vsTxt(g.idx) + ' · 이 게시물이 ' + (r != null && r > g.idx ? '더 높아요' : '더 낮아요')]);
    if (it.c === '인스타그램' && it.r > 0) rows.push(['반응', '도달 ' + fmtK(it.r) + '명 중 ' + pct(engagement(it)) + '가 좋아요·댓글·공유·저장']);
    if (it.w && it.w.length) rows.push(['만든 사람', it.w.join(', ') + ' · ' + it.p]);
    return rows;
  }

  function openDetail(it) {
    if (!it) return;
    if (TD.d) tdLive(TD.d); // 기본 데이터보다 「오늘」 응답이 먼저 왔을 때도 지금 값으로
    // 어제·오늘 게시물인데 받은 지 2분 넘었으면 지금 값을 새로 받아, 그 상세가 아직 열려 있으면 다시 그림
    if (it.T && TD.d && Date.now() - (TD.d.ts || 0) > TD_FRESH && !TD.p) loadToday(true).then(() => { const el = $('detail'); if (el && !el.hidden && openDetail.cur === it) { const y = el.scrollTop; openDetail(it); el.scrollTop = y; } });
    openDetail.cur = it;
    if ($('detail').hidden) lastFocus = document.activeElement;
    const v = last(it) || [], m = mainM(it.c), r = it.ad ? null : ratio(it), d = r == null ? null : r - 1;
    // 아직 판정 전(조회 모이는 중)은 하락색이 아니라 회색
    const cls = d == null || young(it) ? 'flat' : dCls(d);
    const wk = weekly() ? inc(it, m) : null;
    // 지표(2026-11-10 「그래프 아래에 · 깔끔하게 디자인화」): 숫자 칸(KN) · 비율 칸(KR, 평소 = 같은 채널·형식 1년 중간값) · 정보 줄(metrics)
    const vi = i => x => (last(x) || [])[i], pc = young(it) ? paceOf(it) : null;
    // 조회: 14일 전이면 같은 날수 평소(paceOf)와 견줌 → 색 그대로, 그 밖 개수는 다 자란 평소와 견줘 회색
    const KN = [pc && !pc.base && !it.ad ? tileP('조회', fmt(v[0]), fmtK(pc.b.m), pc.r, false) : (bf => !it.ad && bf && bf.v > 0 && !young(it) && ratio(it) != null ? tileP('조회', fmt(mainVal(it)), fmt(bf.v), ratio(it)) : tileC(it, '조회', v[0], vi(0), null, young(it)))(baseFor(it)), tileC(it, '좋아요', v[1], vi(1)), tileC(it, '댓글', v[2], vi(2))], KR = [], metrics = [];
    const rt = (k, val, f, fm) => { fm = fm || pct; const p = val == null || it.ad || isBench(it.c) ? null : peerOf(it, f); return [k, val == null ? '–' : fm(val), p == null ? '' : fm(p), val != null && p > 0 ? val / p : null]; };
    if (it.c === '인스타그램' || (it.c === 'hong._.video' && v[3] != null)) {
      KN.push(tileC(it, '공유', v[3], vi(3)), tileC(it, '저장', v[4], vi(4)), tileC(it, '도달', it.r, x => x.r));
      KR.push(rt('도달 대비 반응', it.r >= 300 ? engagement(it) : null, x => x.r >= 300 ? engagement(x) : null), rt('도달 대비 저장', it.r >= 300 ? (v[4] || 0) / it.r : null, x => x.r >= 300 ? ((last(x) || [])[4] || 0) / x.r : null));
    }
    // 유튜브 시청 지표가 셋 다 비면 「–」 칸 대신 정보 한 줄
    if (it.c === '유튜브') {
      metrics.push(['영상 길이', it.l ? Math.floor(it.l / 60) + '분 ' + (it.l % 60) + '초' : '–']);
      if (it.a || completion(it) != null || it.e != null) { KN.push(tileC(it, '실제 시청 조회', it.e, x => x.e)); KR.push(rt('평균 시청', it.a || null, x => x.a || null, s => fmt(s) + '초'), rt('끝까지 본 비율', completion(it), completion)); } else metrics.push(['시청 자료', '게시 2~3일 뒤 들어와요']);
    }
    // 릴스 분량(2026-11-10 담당자 「게시물 정보에 해당 릴스 분량」): 서버 「릴스 길이」 탭(it.rl, 영상 파일 머리에서 읽음, 2026-11-11~ 인스타·hong)이 먼저,
    // 아직 없으면 인스타는 「호남권 릴스」(Apify, part=hreel) 길이(r[6])를 게시물 코드로 맞춤. 둘 다 없으면 「–」
    const lenTxt = s => (s >= 60 ? Math.floor(s / 60) + '분 ' : '') + (s % 60) + '초';
    const isReel = !it.rl && it.c === '인스타그램' && /릴스/.test(it.t) && igCode(it.u);
    if (it.rl) metrics.push(['릴스 분량', lenTxt(Math.round(it.rl))]);
    else if (isReel) metrics.push(['릴스 분량', '불러오는 중', 'dLen']);
    if (isBench(it.c) || it.c === 'hong._.video') KR.push(rt('좋아요율', likeRate(it), likeRate));
    if (it.x && it.im != null) KN.push(tileC(it, '노출', it.im, x => x.im));
    metrics.push(['게시일', whenTxt(it.d) === dot(it.d) ? dot(it.d) : dot(it.d) + ' · ' + whenTxt(it.d)], ['형식', fmtType(it.t)]);
    // 유형(2026-10-30 「여기에 유형도」): 큰 유형 · 세부 유형, 사람이 정한 값이 아니면 출처를 붙임
    if (it.t !== '스토리' && !isBench(it.c)) metrics.push(['유형', it.ty ? (it.tg && it.tg !== it.ty ? it.tg + ' · ' : '') + it.ty + (it.tya || it.src === 'c' ? ' · ' + srcTxt(it, it.tya) : '') : '아직 없음']);
    if (it.x) metrics.push(['데이터', '엑셀 과거 기록(기록 당시 수치)']);
    // 예상은 조회 기준이라 지금 조회와 견줌(유튜브는 전체 기간 값이 있으면 그쪽, mainVal)
    const fc = fcOf(it.c, it.u), fs = fc ? fcState(fc, MN[m] === '조회' ? mainVal(it) : v[0]) : null;
    if (fc) metrics.push(['업로드 전 예상', fmt(fc.lo) + '~' + fmt(fc.hi) + '회'], ['예상 반응률', fc.rate || '–']);
    if (it.w && it.w.length) metrics.push(['참여자', it.w.join(', ')]);
    if (it.ad && it.ad.mk && D.ads && D.ads.meta) { const ms = D.ads.meta.filter(c => it.ad.mk.includes(c.n)); if (ms.length) metrics.push(['메타 광고비', wonF(sum(ms.map(c => c.spend)))], ['메타 광고 노출', fmt(sum(ms.map(c => c.imp)))], ['메타 링크 클릭', fmt(sum(ms.map(c => c.clk)))]); }
    if (it.ad && it.ad.k.length && D.ads) { const cs = D.ads.camps.filter(c => it.ad.k.includes(c.n)); if (cs.length) metrics.push(['광고 캠페인', cs.length + '개 · ' + dot(cs.map(c => c.from).sort()[0]) + '~' + dot(cs.map(c => c.to).sort().pop())], ['캠페인 광고비', fmt(sum(cs.map(c => c.cost))) + '원' + (cs.some(c => c.videos.length > 1) ? ' (여러 영상 공동)' : '')], ['캠페인 노출', fmt(sum(cs.map(c => c.imp)))]); }
    // 2026-11-08 담당자 「정림 분석판인데 같은 분류 맞나요?」: 큰 분류(g)만 맞춰 강연 옆에 운동부 우승이 나옴 → 같은 주제(s) 먼저, 5개가 안 되면 같은 큰 분류로 채우고 그 줄에 「다른 주제」 표시
    const simPool = D.items.filter(x => x !== it && x.c === it.c && x.t !== '스토리'), byMv = (a, b) => (mainVal(b) || 0) - (mainVal(a) || 0);
    const simS = it.s ? simPool.filter(x => x.s === it.s).sort(byMv).slice(0, 5) : [];
    const simG = simPool.filter(x => x.g === it.g && simS.indexOf(x) < 0).sort(byMv).slice(0, 5 - simS.length);
    const sim = simS.concat(simG);
    const simNote = it.s && simG.length ? '<p class="mu" style="margin:0 0 6px">' + esc(it.s) + ' ' + simS.length + '개 · 나머지는 ' + esc(it.g) + ' 다른 주제</p>' : '';
    const el = $('detail');
    el.innerHTML = '<div class="dwrap">' +
      '<div class="dh"><button type="button" id="dClose" aria-label="뒤로">‹</button><div class="ctr"><small>' + esc(chName(it.c)) + ' · ' + esc(glab(it)) + '</small><b class="num ' + cls + '">' + MN[m] + ' ' + fmtK(mainVal(it)) + (d == null ? (it.hid ? ' · 비공개로 보임' : '') : young(it) ? ' · 모이는 중' : ' · ' + vsTxt(d + 1)) + '</b></div><span></span></div>' +
      '<div class="dtabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-s="dChart">성과</button><button type="button" role="tab" aria-selected="false" data-s="dMet">지표</button><button type="button" role="tab" aria-selected="false" data-s="dSig">성과 진단</button><button type="button" role="tab" aria-selected="false" data-s="dSim">비슷한 콘텐츠</button></div>' +
      '<section class="dsec" id="dChart"><h1 class="dtitle">' + line(it) + '</h1>' +
        '<div class="dbig num">' + fmt(mainVal(it)) + '<small class="' + cls + '">' + (it.ad ? '광고 영상이라 평소 대비는 계산하지 않아요' : it.hid ? '비공개로 보임 · 평소 계산에서 뺌' : d == null ? '' : (young(it) ? (youngTxt(it) ? youngTxt(it) + ' · 조회 모이는 중' : '조회 모이는 중 · ' + youngWait(it)) : MN[m] + ' ' + vsTxt(d + 1))) + '</small></div>' +
        (wk != null ? '<div class="num ' + (wk >= 0 ? 'up' : 'down') + '" style="font-weight:700;margin-top:2px">이번 주 ' + MN[m] + ' ' + sgn(wk) + fmt(wk) + '</div>' : '') +
        (fc ? '<p class="fc-line" title="' + esc(fc.rev + ' 업로드 전 검토 · ' + fc.fmt + ' · 같은 시리즈·같은 형식 과거 게시물 분포로 낸 범위' + (fc.rate ? ' · 예상 반응률 ' + fc.rate : '')) + '">업로드 전 예상 <b class="num">조회 ' + fcRange(fc) + '</b>' + (fs[0] ? ' · <span class="' + fs[1] + '">' + fs[0] + '</span>' : '') + (fc.inR ? '' : ' · 판정은 게시 14일 뒤(' + md2(addDays(it.d, 14)) + ')') + '</p>' : '') +
        '<div class="dtags">' + gTag(it) + tyTag(it) + ptag(it.p) + adtag(it) + coTag(it) + aiTag(it) + archTag(it) + credTag(it) + susTag(it) + hidTag(it) + histTag(it) + '<span class="tag">' + esc(fmtType(it.t)) + '</span>' + (it.w || []).map(n => '<span class="tag">' + esc(n) + '</span>').join('') + '</div>' +
        '<div class="cmp"><canvas id="dCanvas"></canvas></div>' +
        // 누를 수 없는 토글 대신 실제로 그린 차트 이름 한 줄
        '<p class="note" style="text-align:center">' + (hourOf(it) ? '올린 시각부터 1시간마다 쌓인 ' + MN[m] + (hoGuide(hourOf(it), hourOf(it).oh + 30) ? ' · 점선 = 같은 형식 평소' : '') : detailLine(it) ? '올린 날부터 하루 한 번 기록한 ' + MN[m] : '이 콘텐츠 · 같은 분류 · 같은 형식 중간값' + (young(it) ? ' · 중간값은 다 자란 게시물의 최종 조회' : '')) + '</p></section>' +
      '<div class="gap"></div><section class="dsec" id="dMet"><h3 class="dh3">지표</h3><div class="ktg">' + KN.join('') + '</div>' +
        (KR.length ? '<div class="ktg r2">' + KR.map(t => tileP(t[0], esc(t[1]), t[2], t[3])).join('') + '</div>' : '') +
        (it.ad ? '' : '<p class="note">평소 = 같은 채널·형식 최근 1년 게시물 중간값' + (young(it) ? ' · 올린 지 14일 전이라 개수는 회색, 조회는 같은 날수 평소와 견줘요' : '') + '</p>') + '</section>' +
      deepDetailHtml(it) +
      '<div class="gap"></div><section class="dsec" id="dInfo"><h3 class="dh3">게시물 정보</h3><div class="kinfo">' + metrics.map(m2 => '<div><span>' + esc(m2[0]) + '</span><b' + (m2[2] ? ' id="' + m2[2] + '"' : '') + '>' + esc(m2[1]) + '</b></div>').join('') + '</div></section>' +
      '<div class="gap"></div><section class="dsec why"><div class="lb"><span>' + ICO.spark + ' ' + (it.ad ? '광고 집행 정보' : d == null || young(it) ? '성과 요약' : d >= 0 ? '왜 잘 됐을까?' : '왜 아쉬웠을까?') + '</span><small>' + mdLabel(D.updated) + ' 기준</small></div>' + (wy => typeof wy === 'string' ? '<p>' + esc(wy) + '</p>' : '<dl class="wy">' + wy.map(w => '<div><dt>' + esc(w[0]) + '</dt><dd>' + esc(w[1]) + '</dd></div>').join('') + '</dl>')(whyText(it)) + '</section>' +
      '<div class="gap"></div><section class="dsec sig" id="dSig"><h3>성과 진단</h3><div class="h">' + (OWN.includes(it.c) ? '우리 과거 게시물·타 대학 게시물과 견준 결과' : '이 학교 과거 게시물과 견준 결과') + '</div><div class="sg-lg"><span><i class="up"></i>평소 1.2배 이상</span><span><i class="down"></i>0.85배 이하</span><span><i></i>그 사이</span></div>' +
        signals(it).map(s => s[0] === 'hdr' ? '<div class="sg-hd"><b>' + s[1] + '</b>' + (s[2] ? '<small>' + s[2] + '</small>' : '') + '</div>' : '<div class="sg"><span class="k ' + s[0] + '">' + s[1] + '</span><div><b>' + nmz(s[2]) + '</b>' + (s[3] ? '<span>' + nmz(s[3]) + '</span>' : '') + (s[4] || '') + '</div></div>').join('') +
        '<p class="note">우리 자료는 최근 2년 게시물 중간값이에요 · 타 대학 제목·소재는 2026년 10월 대학·입시 채널 15곳 유튜브 조사 · 함께 나타난 특징이라 원인이라고 단정하진 않아요 · 평균 차이일 뿐 게시물 하나를 맞히는 힘은 약해요(2026-10-23 시간 순서 검증, 인스타 저장률만 형식·분류로 오차 13~20% 줄어요)</p></section>' +
      (String(it.n || '').trim() ? '<div class="gap"></div><section class="dsec"><h3 class="dh3">캡션</h3><p class="caption">' + esc(String(it.n || '').trim()) + '</p></section>' : '') +
      '<div class="gap"></div><section class="dsec" id="dSim"><h3 class="dh3">같은 주제의 다른 콘텐츠</h3>' + simNote + '<ol class="rank" id="dSimList">' + rankRows(sim, { pre: x => it.s && x.s !== it.s ? '<span class="mu" title="' + esc('주제 ' + (x.s || '없음')) + '">다른 주제</span>' : '' }) + '</ol></section>' +
      '</div><div class="cta">' + (it.u ? '<a href="' + esc(it.u) + '" target="_blank" rel="noopener">원본 보기</a>' : '<span>원본 링크는 인스타그램 앱에서 확인해 주세요</span>') + '</div>';
    el.hidden = false; el.scrollTop = 0; document.body.style.overflow = 'hidden'; detPush();
    $('dClose').focus();
    $('dClose').addEventListener('click', closeDetail);
    if (isReel) loadPart('hreel').then(H => {
      const b = $('dLen'); if (!b) return;
      const r = H && H.v && H.v.find(x => x[0] === igCode(it.u)), s = r && Math.round(+r[6]);
      b.textContent = s > 0 ? lenTxt(s) : '–';
      if (!(s > 0)) b.title = '아직 길이를 읽지 못한 게시물이에요(1시간마다 채워요)';
    });
    el.querySelectorAll('.dtabs button').forEach(b => b.addEventListener('click', () => {
      el.querySelectorAll('.dtabs button').forEach(x => x.setAttribute('aria-selected', x === b));
      el.scrollTo({ top: $(b.dataset.s).offsetTop - 120, behavior: SM() });
    }));
    wireRank($('dSimList'), sim);
    drawDetailChart(it); wireDeepDetail(it);
  }
  // ═════════ 핵심 숫자 상세 — 홈 칸을 누르면 그래프 · 분석 · 데이터 표 ═════════
  const lastMonths = n => { const out = []; for (let k = n - 1; k >= 0; k--) { const d = new Date(D.updated + 'T00:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - k); out.push(d.toISOString().slice(0, 7)); } return out; };
  const monLab = k => (+k.slice(5, 7)) + '월';
  const yAx = cb => ({ display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 4, font: { size: 14 }, color: css('--muted'), callback: cb } });
  const kTbl = (head, rows) => '<div class="tw"><table class="tbl ktbl"><thead><tr>' + head.map((h, i) => '<th' + (i ? ' class="n"' : '') + '>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map((c, i) => '<td' + (i ? ' class="n"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  const kRow = (cls, k, b, s) => '<div class="sg"><span class="k ' + cls + '">' + k + '</span><div><b>' + b + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div></div>';
  const upDn = d => d == null ? 'info' : d > 0.03 ? 'good' : d < -0.03 ? 'bad' : 'info';
  function kpiPage(key, chs) {
    const scope = chs.length > 1 ? '우리 채널 ' + chs.map(chName).join('·') : chName(chs[0]);
    const one = chs.length === 1, col = one ? chColor(chs[0]) : '#0078ad', A = [];
    if (/^k7/.test(key)) return kpi7Page(key);
    if (key === 'wk') {
      const w = weekModel(chs, 0), p = w && w.cur; if (!p) return null;
      const P = []; for (let i = 1; i < D.dates.length; i++) { const x = weekPart(chs, i); if (x && x.days <= OKGAP && x.d1 >= addDays(D.updated, -120)) P.push(x); } // 최근 4달 기록만
      const S12 = P.slice(-12), day = p.v / p.days;
      if (w.cmp) A.push(kRow(upDn(w.cmp.d), '비교', '하루 평균 <span class="num">+' + fmtK(day) + '</span> · 직전 ' + w.cmp.days + '일 대비 <span class="num">' + dTxt(w.cmp.d, 1) + '</span>', '직전 기간 ' + md2(w.prev.d0) + ' → ' + md2(w.prev.d1)));
      if (p.v) A.push(kRow('info', '구성', '새 게시물 ' + p.nw.length + '개가 ' + pct0(p.vn / p.v) + ' · 예전 게시물이 ' + pct0(p.vo / p.v), p.vn >= p.vo ? '이번 기간 증가는 새로 올린 게시물이 끌었어요' : '예전 게시물이 계속 보이며 증가를 받쳤어요'));
      const avgs = P.map(x => x.v / x.days).sort((a, b) => b - a), rk = avgs.filter(v => v > day).length + 1;
      if (avgs.length >= 3) A.push(kRow(rk <= Math.ceil(avgs.length / 3) ? 'good' : rk > avgs.length * 2 / 3 ? 'bad' : 'info', '순위', '하루 평균이 기록된 ' + avgs.length + '개 기간 중 ' + rk + '번째예요', '최근 4달 · 기간 = 기록과 기록 사이'));
      if (!one) { const by = chs.map(c => [c, sum(p.nw.concat(p.old).filter(it => it.c === c).map(p.inc0))]).sort((a, b) => b[1] - a[1]); A.push(kRow('info', '채널', by.map(x => chName(x[0]) + ' +' + fmtK(x[1])).join(' · '), p.v ? chName(by[0][0]) + ' 몫 ' + pct0(by[0][1] / p.v) : '')); }
      const top = p.nw.concat(p.old).filter(it => p.inc0(it) > 0).sort((a, b) => p.inc0(b) - p.inc0(a)).slice(0, 8);
      if (top[0] && p.v) A.push(kRow('info', '1위', '<em class="nm">' + esc((t => t.length > 18 ? t.slice(0, 18) + '…' : t)(title(top[0].n))) + '</em> 하나가 ' + pct0(p.inc0(top[0]) / p.v), '+' + fmtK(p.inc0(top[0])) + ' 조회'));
      return { scope, title: wLab(p) + ' 늘어난 조회', big: '+' + fmt(p.v), sub: md2(p.d0) + ' → ' + md2(p.d1) + ' · ' + p.days + '일 · 광고 제외', A,
        note: '기록 사이 하루 평균 늘어난 조회 · 진한 색 = 새 게시물, 연한 색 = 예전 게시물',
        chart: { type: 'bar', data: { labels: S12.map(x => md2(x.d1)), datasets: [{ label: '새 게시물', data: S12.map(x => x.vn / x.days), backgroundColor: col, stack: 's', borderRadius: 3, maxBarThickness: 30 }, { label: '예전 게시물', data: S12.map(x => x.vo / x.days), backgroundColor: col + '55', stack: 's', borderRadius: 3, maxBarThickness: 30 }] },
          options: chartOpts({ layout: { padding: { top: 8 } }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { title: c => { const x = S12[c[0].dataIndex]; return dot(x.d0) + ' → ' + dot(x.d1) + ' · ' + x.days + '일'; }, label: c => c.dataset.label + ' 하루 +' + fmtK(c.raw) } } }, scales: { x: { stacked: true, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: Object.assign(yAx(v => fmtK(v)), { stacked: true }) } }) },
        list: { t: '이 기간 많이 늘어난 게시물', L: top, o: { right: it => '조회 <em class="up">+' + fmtK(p.inc0(it)) + '</em>' } },
        table: kTbl(['기간', '일수', '늘어난 조회', '하루 평균', '새 게시물'], S12.slice().reverse().map(x => [md2(x.d0) + ' → ' + md2(x.d1), x.days + '일', '+' + fmt(x.v), '+' + fmt(Math.round(x.v / x.days)), x.nw.length + '개 · +' + fmtK(x.vn)])) };
    }
    // 이번 주 늘어난 조회(홈 칸과 같은 숫자 = calWeek, 2026-11-05 「상세창이 없어?」). 게시물 목록·구성만 기록 사이 값
    if (key === 'cw') {
      const w = calWeek(chs); if (w.cur == null) return null;
      const dn = w.days.filter(x => x.v !== undefined), best = dn.filter(x => x.v != null).sort((a, b) => b.v - a.v)[0];
      const cw = w.cmp;
      if (cw.ok && cw.prev) A.push(kRow(upDn(cw.cur / cw.prev - 1), '비교', md2(w.mon) + '~' + md2(cw.end) + ' <span class="num">+' + fmtK(cw.cur) + '</span> · 지난주 같은 날 <span class="num">+' + fmtK(cw.prev) + '</span> · <span class="num">' + dTxt(cw.cur / cw.prev - 1, 1) + '</span>',
        (cw.end < w.end ? (cw.part ? '오늘은 하루가 덜 찬 기록이라 빼고 ' : '마지막 기록이 ' + md2(cw.end) + '라 ') + '끝난 하루끼리 비교 · ' : '') + '지난주 ' + md2(w.pm) + '~' + md2(addDays(cw.end, -7))));
      else if (cw.part && cw.end < w.mon) A.push(kRow('info', '비교', '오늘 기록은 하루가 덜 차서 내일부터 지난주와 비교해요', '지난주 같은 요일은 20시 기록까지 다 찬 값이에요'));
      const na = w.days.filter(x => x.v === null), mgd = w.days.filter(x => x.mg > 1);
      if (na.length || mgd.length) A.push(kRow('info', '기록', (na.length ? na.map(x => x.n + '요일').join('·') + '은 기록이 없어 0이 아니라 빈 칸' : '') + (na.length && mgd.length ? ' · ' : '') + (mgd.length ? mgd.map(x => x.n + '요일 값은 ' + x.mg + '일치').join(' · ') : ''), '기록이 빠진 날 늘어난 조회는 다음 기록 날에 합쳐져요'));
      if (best && best.v) A.push(kRow('info', '요일', best.n + '요일에 가장 많이 늘었어요 · <span class="num">+' + fmtK(best.v) + '</span>', w.cur ? '이번 주 증가의 ' + pct0(best.v / w.cur) : ''));
      if (!one) { const by = w.okc.map(c => [c, calWeek([c]).cur]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]); if (by.length) A.push(kRow('info', '채널', by.map(x => chName(x[0]) + ' +' + fmtK(x[1])).join(' · '), w.cur ? chName(by[0][0]) + ' 비율 ' + pct0(by[0][1] / w.cur) : '')); }
      const m = weekModel(chs, 0), p = m && m.cur, top = p ? p.nw.concat(p.old).filter(it => p.inc0(it) > 0).sort((a, b) => p.inc0(b) - p.inc0(a)).slice(0, 8) : [];
      if (p && p.v) A.push(kRow('info', '구성', '새 게시물 ' + p.nw.length + '개가 ' + pct0(p.vn / p.v) + ' · 예전 게시물이 ' + pct0(p.vo / p.v), md2(p.d0) + ' → ' + md2(p.d1) + ' 기록 기준'));
      return { scope, title: '이번 주 늘어난 조회', big: '+' + fmt(w.cur), sub: md2(w.mon) + '~' + md2(w.end) + ' · 광고 제외', A,
        note: '요일별 늘어난 조회 · 회색 = 지난주 같은 요일',
        chart: { type: 'bar', data: { labels: WK_D, datasets: [{ label: '지난주', data: w.days.map(x => x.pv), backgroundColor: css('--line'), borderRadius: 3, maxBarThickness: 30 }, { label: '이번 주', data: w.days.map(x => x.v === undefined ? null : x.v), backgroundColor: col, borderRadius: 3, maxBarThickness: 30 }] },
          options: chartOpts({ layout: { padding: { top: 8 } }, plugins: { legend: { display: true, position: 'bottom' }, tooltip: { callbacks: { label: c => c.dataset.label + ' +' + fmtK(c.raw) } } }, scales: { x: { ticks: { maxRotation: 0, autoSkip: false } }, y: yAx(v => fmtK(v)) } }) },
        list: top.length ? { t: '이번 주 많이 늘어난 게시물', L: top, o: { right: it => '조회 <em class="up">+' + fmtK(p.inc0(it)) + '</em>' } } : null,
        table: kTbl(['요일', '이번 주', '지난주'], w.days.map(x => [x.n + ' ' + md2(x.d), x.v === undefined ? '' : x.v === null ? '기록 없음' : '+' + fmt(x.v) + (x.mg > 1 ? ' · ' + x.mg + '일치' : ''), x.pv == null ? '기록 없음' : '+' + fmt(x.pv) + (x.pmg > 1 ? ' · 합친 값' : '')]).concat([['합계', '+' + fmt(w.cur), w.prev == null ? '–' : '+' + fmt(w.prev)]])) };
    }
    // 이번 주 초기 반응(2026-12-11): 홈 칸과 같은 게시물(calWeek posts). 최종 판정(히트)과 기준이 다르다는 걸 맨 위에 적음
    if (key === 'early') {
      const w = calWeek(chs), R = w.posts.map(it => { const p = paceOf(it); return { it, p: p && !(p.base && young(it)) ? p : null }; });
      const J = R.filter(x => x.p).sort((a, b) => b.p.r - a.p.r), fast = J.filter(x => x.p.r >= 1.3).length, slow = J.filter(x => x.p.r < 0.7).length;
      A.push(kRow('info', '기준', EARLY_DEF, '같은 채널·형식 게시물이 올린 지 같은 날수에 받은 조회의 중간값과 견줘요'));
      A.push(kRow('info', '최종', HIT_DEF, '초기 반응이 빨라도 14일 뒤 히트가 아닐 수 있어요 · 최근 30일 히트율 칸'));
      if (R.length > J.length) A.push(kRow('info', '대기', (R.length - J.length) + '개는 비교 전', '올린 지 하루가 안 됐거나 같은 날수 평소 자료가 적어요'));
      if (slow) A.push(kRow('bad', '확인', '느린 게시물 ' + slow + '개 · 조회만으로 원인을 정하지 않아요', '인스타·hong은 도달 → 반응률(공유·저장), 유튜브는 노출 클릭률 → 시청 지속을 먼저 봐요'));
      return { scope, title: '이번 주 초기 반응', big: fast + '<small>개 평소보다 빠름</small>', sub: w.posts.length + '개 중 · 느림 ' + slow + '개 · ' + md2(w.mon) + '~' + md2(w.end), A,
        list: J.length ? { t: '이번 주 게시물 · 같은 날수 평소 대비', L: J.map(x => x.it) } : null,
        table: kTbl(['게시물', '올린 지', '같은 날수 평소 대비', '초기 반응'], R.map(x => [esc(title(x.it.n)), daysBetween(x.it.d, D.updated) + '일', x.p ? vsP(x.p.r) : '비교 전', x.p ? earlyOf(x.p.r)[0] : '–'])) };
    }
    if (key === 'hit') {
      const M = lastMonths(12).map(k => { const j = D.items.filter(it => chs.includes(it.c) && it.t !== '스토리' && !it.ad && it.d.slice(0, 7) === k).filter(judged), h = j.filter(isHit).length; return { k, n: j.length, h, r: j.length ? h / j.length : null }; });
      const yr = pool({ channels: chs, since: addDays(D.updated, -365) }).filter(it => !it.ad), yrR = hitRate(yr);
      const c30a = pool({ channels: chs, since: addDays(D.updated, -30) }).filter(it => !it.ad), c30 = c30a.filter(judged), r30 = hitRate(c30);
      if (r30 != null && yrR != null) A.push(kRow(upDn(r30 - yrR), '1년', '최근 30일 ' + pct0(r30) + ' · 최근 1년 ' + pct0(yrR), c30.length < MIN_N ? '최근 30일 판정 게시물이 ' + c30.length + '개라 참고만 해요' : ''));
      const yet = c30a.length - c30.length; if (yet > 0) A.push(kRow('info', '판정', yet + '개는 아직 판정 전이에요', '올린 지 ' + AGE_MIN + '일이 지나면 히트인지 판정해요 · 그 전은 홈 「이번 주 초기 반응」'));
      A.push(kRow('info', '기준', HIT_DEF, '초기 반응의 「빠름」(같은 날수 평소의 1.3배)과 다른 기준이에요'));
      const q = pool({ channels: chs, since: addDays(D.updated, -90) }).filter(it => !it.ad && judged(it));
      const ft = groupBy(q, it => fmtType(it.t)).filter(r => r.n >= MIN_N && r.hit != null).sort((a, b) => b.hit - a.hit);
      if (ft.length >= 2) A.push(kRow('info', '형식', ft.map(r => r.k + ' ' + pct0(r.hit)).join(' · '), '최근 3달 · 형식마다 ' + MIN_N + '개 이상'));
      const gt = groupBy(q, 'g').filter(r => r.k && r.k !== 'undefined' && r.n >= MIN_N && r.hit != null).sort((a, b) => b.hit - a.hit);
      if (gt.length >= 2) A.push(kRow('good', '분류', gt[0].k + ' ' + pct0(gt[0].hit) + ' · ' + gt[0].n + '개', '가장 낮은 분류 ' + gt[gt.length - 1].k + ' ' + pct0(gt[gt.length - 1].hit) + ' · 최근 3달'));
      return { scope, title: '최근 30일 히트율', big: pct0(r30), sub: c30.length + '개 중 ' + c30.filter(isHit).length + '개 히트', A,
        note: '월별 히트율 · 파란 막대 = 최근 1년 비율 이상 · 히트 = 조회가 평소의 1.5배 이상',
        chart: { type: 'bar', data: { labels: M.map(r => monLab(r.k)), datasets: [{ data: M.map(r => r.r == null ? null : r.r * 100), backgroundColor: M.map(r => r.r != null && yrR != null && r.r >= yrR ? css('--up') : css('--muted') + '88'), borderRadius: 3, maxBarThickness: 30 }] },
          options: chartOpts({ plugins: { tooltip: { callbacks: { title: c => M[c[0].dataIndex].k.replace('-', '년 ') + '월', label: c => { const r = M[c.dataIndex]; return Math.round(c.raw) + '% · ' + r.n + '개 중 ' + r.h + '개'; } } } }, scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: yAx(v => v + '%') } }) },
        list: { t: '최근 30일 판정된 게시물', L: c30.slice().sort((a, b) => ratio(b) - ratio(a)) },
        table: kTbl(['월', '판정 게시물', '히트', '비율'], M.slice().reverse().map(r => [r.k.replace('-', '.'), r.n + '개', r.h + '개', pct0(r.r)])) };
    }
    if (key === 'posts') {
      const ms = lastMonths(12), cnt = (c, k) => D.items.filter(it => it.c === c && it.t !== '스토리' && (S.ads || !it.ad) && it.d.slice(0, 7) === k).length;
      const c30 = pool({ channels: chs, since: addDays(D.updated, -30) }), p30 = pool({ channels: chs, since: addDays(D.updated, -60), until: addDays(D.updated, -31) });
      const mAvg = median(ms.slice(0, -1).map(k => sum(chs.map(c => cnt(c, k)))));
      A.push(kRow(upDn(p30.length ? c30.length / p30.length - 1 : null), '직전', c30.length + '개 · 직전 30일 ' + p30.length + '개', mAvg != null ? '지난 11달 월 중간값 ' + Math.round(mAvg) + '개' : ''));
      const ft = groupBy(c30, it => fmtType(it.t)).sort((a, b) => b.n - a.n);
      if (ft.length) A.push(kRow('info', '형식', ft.map(r => r.k + ' ' + r.n + '개').join(' · '), '최근 30일'));
      const gt = groupBy(c30, 'g').filter(r => r.k && r.k !== 'undefined').sort((a, b) => b.n - a.n).slice(0, 3);
      if (gt.length) A.push(kRow('info', '분류', gt.map(r => r.k + ' ' + r.n + '개').join(' · '), '최근 30일'));
      const q = pool({ channels: chs, since: addDays(D.updated, -90) }), wd = [1, 2, 3, 4, 5, 6, 0].map(k => [WD[k], q.filter(it => new Date(it.d + 'T00:00:00Z').getUTCDay() === k).length, k]).filter(x => x[1] || (x[2] >= 1 && x[2] <= 5)).sort((a, b) => b[1] - a[1]);
      if (q.length >= MIN_N) A.push(kRow('info', '요일', '많이 올린 요일 ' + wd.slice(0, 2).map(x => x[0] + ' ' + x[1] + '개').join(' · '), '최근 3달 ' + q.length + '개 · 가장 적은 요일 ' + wd[wd.length - 1][0] + ' ' + wd[wd.length - 1][1] + '개'));
      return { scope, title: '최근 30일 올린 게시물', big: c30.length + '<small>개</small>', sub: p30.length ? '직전 30일 대비 ' + sgn(c30.length - p30.length) + (c30.length - p30.length) + '개' : '', A,
        note: '월별 올린 게시물 · 스토리 제외 · 이번 달은 ' + (+D.updated.slice(8, 10)) + '일까지',
        chart: { type: 'bar', data: { labels: ms.map(monLab), datasets: chs.map(c => ({ label: chName(c), data: ms.map(k => cnt(c, k)), backgroundColor: chColor(c), stack: 's', borderRadius: 3, maxBarThickness: 30 })) },
          options: chartOpts({ plugins: { legend: { display: !one, position: 'bottom' }, tooltip: { callbacks: { label: c => c.dataset.label + ' ' + c.raw + '개' } } }, scales: { x: { stacked: true, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: Object.assign(yAx(v => v + '개'), { stacked: true }) } }), plugins: [unitCells] },
        list: { t: '최근 30일 올린 게시물', L: c30.slice().sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0)).slice(0, 15) },
        table: kTbl(['월'].concat(one ? [] : chs.map(chName)).concat(['합계']), ms.slice().reverse().map(k => [k.replace('-', '.')].concat(one ? [] : chs.map(c => cnt(c, k) + '개')).concat([sum(chs.map(c => cnt(c, k))) + '개']))) };
    }
    if (key === 'fol') {
      const F = (D.fol || []).filter(r => r[1] === '인스타그램').map(r => ({ d: r[0], v: r[2] }));
      const R = F.length >= 2 ? F : (D.acct || []).filter(x => x.ch === '인스타그램' && x.m['Profile followers'] != null).sort((a, b) => a.d < b.d ? -1 : 1).map(x => ({ d: x.d, v: x.m['Profile followers'], nf: x.m['New followers'] }));
      if (!R.length) return null;
      const cur = R[R.length - 1], prv = R[R.length - 2], fst = R[0];
      if (prv) A.push(kRow(cur.v > prv.v ? 'good' : cur.v < prv.v ? 'bad' : 'info', '직전', md2(prv.d) + ' → ' + md2(cur.d) + ' ' + sgn(cur.v - prv.v) + fmt(cur.v - prv.v) + '명', daysBetween(prv.d, cur.d) + '일 사이'));
      if (fst !== cur && fst !== prv) A.push(kRow(cur.v > fst.v ? 'good' : cur.v < fst.v ? 'bad' : 'info', '전체', dot(fst.d) + ' 이후 ' + sgn(cur.v - fst.v) + fmt(cur.v - fst.v) + '명', '하루 평균 ' + sgn(cur.v - fst.v) + (Math.round((cur.v - fst.v) / Math.max(1, daysBetween(fst.d, cur.d)) * 10) / 10) + '명'));
      const iv = R.slice(1).map((x, i) => ({ a: R[i], b: x, d: x.v - R[i].v })).filter(x => x.d !== 0).sort((a, b) => a.d - b.d);
      if (iv.length) { const lo = iv[0], hi = iv[iv.length - 1]; if (lo.d < 0) A.push(kRow('bad', '감소', md2(lo.a.d) + ' → ' + md2(lo.b.d) + ' ' + fmt(lo.d) + '명', '')); if (hi.d > 0) A.push(kRow('good', '증가', md2(hi.a.d) + ' → ' + md2(hi.b.d) + ' +' + fmt(hi.d) + '명', '')); }
      if (cur.nf != null) A.push(kRow('info', '신규', '마지막 기록 새 팔로워 ' + fmt(cur.nf) + '명', '인스타가 따로 센 값이라 실제 늘어난 수와 다를 수 있어요'));
      const L = prv ? D.items.filter(it => it.c === '인스타그램' && it.t !== '스토리' && it.d > prv.d && it.d <= cur.d).sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0)) : [];
      const hasNf = R.some(x => x.nf != null);
      return { scope: '인스타그램', title: '인스타 팔로워', big: fmt(cur.v) + '<small>명</small>', sub: prv ? md2(prv.d) + ' 대비 ' + sgn(cur.v - prv.v) + fmt(cur.v - prv.v) + '명' : '', A,
        note: '기록별 팔로워 수',
        chart: { type: 'line', data: { labels: R.map(x => md2(x.d)), datasets: [{ data: R.map(x => x.v), borderColor: chColor('인스타그램'), borderWidth: 2, pointRadius: R.length <= 12 ? 3 : 0, pointBackgroundColor: chColor('인스타그램'), cubicInterpolationMode: 'monotone' }] },
          options: chartOpts({ plugins: { tooltip: { callbacks: { title: c => dot(R[c[0].dataIndex].d), label: c => fmt(c.raw) + '명' } } }, scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: Object.assign(yAx(v => fmt(v)), { beginAtZero: false }) } }) },
        list: L.length ? { t: '이 기간 올린 게시물', L } : null,
        table: kTbl(['날짜', '팔로워', '증감'].concat(hasNf ? ['새 팔로워'] : []), R.slice().reverse().map((x, i, a) => [dot(x.d), fmt(x.v) + '명', a[i + 1] ? sgn(x.v - a[i + 1].v) + fmt(x.v - a[i + 1].v) : '–'].concat(hasNf ? [x.nf == null ? '–' : fmt(x.nf)] : []))) };
    }
    if (key === 'sub') {
      const R = (D.acct || []).filter(x => x.ch === '유튜브' && x.m['Gained subscribers'] != null).sort((a, b) => a.d < b.d ? -1 : 1).map(x => ({ d: x.d, g: x.m['Gained subscribers'], l: x.m['Lost subscribers'] || 0, vv: x.m['Video views'] })).map(x => Object.assign(x, { n: x.g - x.l }));
      if (!R.length) return null;
      const cur = R[R.length - 1], md0 = median(R.map(x => x.n)), best = R.slice().sort((a, b) => b.n - a.n)[0];
      A.push(kRow(cur.n > 0 ? 'good' : cur.n < 0 ? 'bad' : 'info', '최근', '새 구독 ' + fmt(cur.g) + ' · 취소 ' + fmt(cur.l) + ' · 늘어난 수 ' + sgn(cur.n) + fmt(cur.n) + '명', dot(cur.d) + ' 기록'));
      if (R.length >= 3) A.push(kRow('info', '보통', '늘어난 수 중간값 ' + sgn(md0) + fmt(Math.round(md0)) + '명 · 가장 많은 기록 ' + md2(best.d) + ' ' + sgn(best.n) + fmt(best.n) + '명', R.length + '번 기록'));
      if (cur.g) A.push(kRow(cur.l / cur.g > 0.7 ? 'bad' : 'info', '취소', '새 구독 대비 취소 ' + pct0(cur.l / cur.g), '취소가 많으면 기대와 다른 영상이 노출됐는지 살펴봐요'));
      const L = pool({ channels: ['유튜브'], since: addDays(D.updated, -30) }).sort((a, b) => (mainVal(b) || 0) - (mainVal(a) || 0)).slice(0, 8);
      return { scope: '유튜브', title: '유튜브 구독자 증감', big: sgn(cur.n) + fmt(cur.n) + '<small>명</small>', sub: '새 구독 ' + fmt(cur.g) + ' · 취소 ' + fmt(cur.l), A,
        note: '기록마다 늘어난 구독자(새 구독 − 취소) · 유튜브 분석 값',
        chart: { type: 'bar', data: { labels: R.map(x => md2(x.d)), datasets: [{ data: R.map(x => x.n), backgroundColor: R.map(x => x.n >= 0 ? css('--up') : css('--down-bar')), borderRadius: 3, maxBarThickness: 30 }] },
          options: chartOpts({ plugins: { tooltip: { callbacks: { title: c => dot(R[c[0].dataIndex].d), label: c => { const x = R[c.dataIndex]; return '늘어난 수 ' + sgn(x.n) + fmt(x.n) + ' · 새 ' + fmt(x.g) + ' · 취소 ' + fmt(x.l); } } } }, scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: Object.assign(yAx(v => fmt(v)), { beginAtZero: true }) } }) },
        list: L.length ? { t: '최근 30일 유튜브 영상', L } : null,
        table: kTbl(['기록일', '새 구독', '취소', '늘어난 수', '영상 조회'], R.slice().reverse().map(x => [dot(x.d), fmt(x.g), fmt(x.l), sgn(x.n) + fmt(x.n), x.vv == null ? '–' : fmt(x.vv)])) };
    }
    return null;
  }
  // ═════════ KPI 7개 상세(2026-10-24 「항목 누르면 디테일한 데이터 정보와 달성을 위한 전략 및 조언」) ═════════
  // 그래프(목표선) · 분석 · 목표까지 이렇게(데이터로 고른 것 + 00_현재 전략 기준) · 목록 · 표. 숫자는 전략 화면 KPI 줄과 같은 계산
  const tgtLine = (v, t) => ({ id: 'tgt', afterDatasetsDraw(c) { const s = c.scales.y, a = c.chartArea; if (!s) return; const y = s.getPixelForValue(v); if (y < a.top || y > a.bottom) return; const x = c.ctx; x.save(); x.setLineDash([4, 4]); x.strokeStyle = css('--fg'); x.lineWidth = 1; x.beginPath(); x.moveTo(a.left, y); x.lineTo(a.right, y); x.stroke(); x.setLineDash([]); x.font = '600 14px ' + css('--font'); x.fillStyle = css('--fg'); x.textAlign = 'left'; x.fillText(t, a.left + 4, y - 5); x.restore(); } });
  const k7Mon = (L, f) => lastMonths(12).map(k => { const a = L.filter(it => it.d.slice(0, 7) === k); return { k, n: a.length, v: a.length ? f(a) : null }; });
  const k7Bar = (M, f, tgt, tl) => ({ type: 'bar', data: { labels: M.map(r => monLab(r.k)), datasets: [{ data: M.map(r => r.v), backgroundColor: M.map(r => r.v != null && r.v >= tgt ? css('--up') : css('--muted') + '88'), borderRadius: 3, maxBarThickness: 30 }] },
    options: chartOpts({ plugins: { tooltip: { callbacks: { title: c => M[c[0].dataIndex].k.replace('-', '년 ') + '월', label: c => f(c.raw) + ' · 게시물 ' + M[c.dataIndex].n + '개' } } }, scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: Object.assign(yAx(v => f(+v)), { beginAtZero: true, suggestedMax: tgt * 1.25 }) } }),
    plugins: [tgtLine(tgt, tl)] });
  // 묶음별 값(게시물 MIN_N개 이상만), 높은 순
  const k7Grp = (L, key, f) => groupBy(L, key).map(r => ({ k: r.k, n: r.n, v: f(r.arr) })).filter(r => r.k && r.k !== 'undefined' && r.k !== 'null' && r.n >= MIN_N && r.v != null).sort((a, b) => b.v - a.v);
  const k7Gap = (v, tgt, f) => v == null ? '' : v >= tgt ? '목표 넘음' : '목표까지 ' + f(tgt - v);
  const pp = v => v == null ? '–' : (Math.round(v * 10000) / 100) + '%p';
  const YOUNG_EXP = ['E01', 'E02', 'E04', 'E07', 'E08', 'E12', 'E15', 'E19']; // 예비 신입생·학부모가 볼 이유(00_현재 전략 체크리스트: 기숙사·수강신청·학과 수업·진로·장학·통학 + 입시)
  // 주제 비교: 사람·검토 값으로 묶음 2개를 못 만들면 자동 판정까지 넣음(자동 주제도 우연보다 설명력 있음, 10-24 점검). 유형은 자동을 넣지 않음
  const grpEc = (L, f) => { const G = k7Grp(L.filter(trustEc), 'g', f); return G.length >= 2 ? { G, auto: false } : { G: k7Grp(L, 'g', f), auto: true }; };
  // 주제 영역마다 어울리는 유형(2026-10-24 「SNS 콘텐츠 분류표 재설계」) — 빈 영역 추천에 씀
  const EXP_TYPE_HINT = { E01: '수업 소개·체험', E02: '학과 소개·즉석 질문', E03: '브이로그·무대', E04: '룸투어', E05: '먹방·TOP N', E06: '공감 밈·상황극', E07: '꿀팁 정리', E08: '꿀팁 정리·장학생 인터뷰',
    E09: '행사 스케치·무대', E10: '다큐·하이라이트', E11: '브이로그·인터뷰', E12: '선배 인터뷰', E13: '인터뷰·팝업 스케치', E14: '브이로그·다큐', E15: '공간 투어·TOP N', E16: '상황극·게임', E17: '인터뷰·토크',
    E18: '풍경·계절', E19: '꿀팁 정리·즉석 질문', E20: '행사 스케치' };
  function kpi7Page(key) {
    const C = k7Ctx(), A = [], T = [], tip = (w, b, s) => T.push(kRow('good', w, b, s));
    const ig1 = C.own.filter(it => it.c === '인스타그램' && it.d >= C.y1 && daysBetween(it.d, C.today) >= 7 && it.tg !== '이벤트'), ig90 = ig1.filter(it => it.d >= C.d90);
    const best = (G, f, w, auto) => { if (G.length < 2) return; const a = G[0], z = G[G.length - 1]; A.push(kRow('good', w, a.k + ' ' + f(a.v) + ' · ' + a.n + '개', '가장 낮은 ' + z.k + ' ' + f(z.v) + ' · 최근 1년 · ' + MIN_N + '개 이상 묶음만' + (auto ? ' · 자동 판정 포함' : ''))); };
    const tyNone = (L, why) => A.push(kRow('info', '유형', '사람·검토 유형이 쌓이면 비교해요', '지금 ' + L.filter(trustTy).length + '개 · ' + why));
    if (key === 'k7save' || key === 'k7share') {
      const sv = key === 'k7save', j = sv ? 4 : 3, tgt = sv ? KPI_D20.save : KPI_D20.share, nm = sv ? '저장률' : '공유율', f = a => median(a.map(it => k7Rate(it, j)));
      const B1 = sv ? ig1.filter(it => it.t === '캐러셀') : ig1, B90 = B1.filter(it => it.d >= C.d90), corner = B90.filter(it => it.cn && it.cn !== '없음');
      const cur = f(sv && corner.length >= 3 ? corner : B90), cnt = B90.filter(it => k7Rate(it, j) != null), okN = cnt.filter(it => k7Rate(it, j) >= tgt).length;
      const ft = k7Grp(ig90, 't', f);
      if (ft.length) A.push(kRow('info', '형식', ft.map(r => r.k + ' ' + pctA(r.v)).join(' · '), '최근 90일 · 도달 300 이상 게시물'));
      if (cnt.length) A.push(kRow(okN / cnt.length >= 0.5 ? 'good' : 'bad', '목표', cnt.length + '개 중 ' + okN + '개가 ' + pctA(tgt) + ' 넘음', '최근 90일 ' + (sv ? '캐러셀' : '인스타 게시물')));
      const { G, auto: gAuto } = grpEc(B1, f), TG = k7Grp(B1.filter(trustTy), 'tg', f);
      // 저장률: 유형이 가장 큰 설명 변수(10-24 점검 18%, 캐러셀 꿀팁·소개 0.39% vs 공지·소식 0.14%) → 유형 순위를 먼저
      best(TG, pctA, '유형'); best(G, pctA, '주제', gAuto);
      if (TG.length < 2) tyNone(B1, sv ? '저장률은 유형이 가장 크게 가름(10-24 점검) · 자동 판정 유형은 빼요' : '자동 판정 유형은 빼요');
      if (sv) { // 앞서 보는 지표: 최근 90일 캐러셀 중 꿀팁·소개 비중
        const lab = B90.filter(trustTy), base = lab.length >= MIN_N ? lab : B90.filter(it => it.tg), kk = base.filter(it => it.tg === '꿀팁·소개').length;
        if (base.length) A.push(kRow(kk * 4 >= base.length ? 'good' : 'bad', '구성', '캐러셀 ' + base.length + '개 중 꿀팁·소개 ' + kk + '개 (' + pct0(kk / base.length) + ')', '최근 90일 · ' + (base === lab ? '사람·검토 유형' : '자동 판정 포함 · 사람·검토 ' + lab.length + '개') + ' · 저장률이 가장 높은 유형'));
      } else A.push(kRow('info', '참고', '공유율은 주제·유형 차이가 작아요', '10-24 점검: 주제 3% · 유형 3% 설명 · 소재·만듦새 영향이 더 커 보임'));
      if (sv) A.push(corner.length ? kRow('info', '코너', '코너 캐러셀 ' + corner.length + '개 ' + pctA(f(corner)) + ' · 코너 없는 캐러셀 ' + pctA(f(B90.filter(it => !(it.cn && it.cn !== '없음')))), '최근 90일') : kRow('info', '코너', '코너 표시된 캐러셀이 아직 없어요', '「태그 수정」 F열에 코너를 적으면 코너 캐러셀만 따로 세요'));
      if (TG[0]) tip('유형', '「' + TG[0].k + '」 유형으로 만들기', nm + ' ' + pctA(TG[0].v) + ' · 최근 1년 ' + TG[0].n + '개');
      else if (sv) tip('유형', '꿀팁·소개 캐러셀 늘리기', '10-24 분석: 캐러셀 저장률 꿀팁·소개 0.39% · 공지·소식 0.14% · 행사 스케치 0.08%');
      if (G[0]) tip('주제', '「' + G[0].k + '」 주제를 ' + (sv ? '코너 캐러셀로 ' : '') + '더 자주', nm + ' ' + pctA(G[0].v) + ' · 최근 1년 ' + G[0].n + '개' + (gAuto ? ' · 자동 판정 포함' : ''));
      if (sv) { tip('정보', '나중에 다시 볼 정보 한 장', '체크리스트 · 지도 · 일정표 · 꿀팁 정리 = 「가이드」 코너'); tip('공지', '단순 공지는 스토리로', '공지·소식 캐러셀이 저장률 평균을 내려요 · 00_현재 전략 체크리스트'); }
      else { tip('소재', '친구에게 보낼 이유 넣기', '같이 갈 곳 · 우리 과 이야기 · 공감 상황'); tip('형식', '릴스·캐러셀 둘 다 1.0% 근처', '형식보다 소재가 공유를 가름 · 위 주제·유형 순위를 먼저 봐요'); }
      const M = k7Mon(B1, f), top = cnt.concat(B1.filter(it => it.d < C.d90 && k7Rate(it, j) != null)).sort((a, b) => k7Rate(b, j) - k7Rate(a, j)).slice(0, 8);
      return { scope: '인스타그램', title: '인스타 ' + nm, big: pctA(cur), sub: '목표 ' + pctA(tgt) + ' · ' + k7Gap(cur, tgt, pp), A, T,
        note: '월별 ' + nm + ' 중간값' + (sv ? ' · 캐러셀' : '') + ' · 파란 막대 = 목표 넘음 · 점선 = 목표',
        chart: k7Bar(M, pctA, tgt, '목표 ' + pctA(tgt)),
        list: { t: '최근 1년 ' + nm + ' 높은 게시물', L: top, o: { right: it => nm + ' <span class="num">' + pctA(k7Rate(it, j)) + '</span>' } },
        table: kTbl(['월', '게시물', nm + ' 중간값'], M.slice().reverse().map(r => [r.k.replace('-', '.'), r.n + '개', pctA(r.v)])) };
    }
    if (key === 'k7yt' || key === 'k7v310') {
      const yt = C.own.filter(it => it.c === '유튜브' && it.t !== '1분 이하');
      if (key === 'k7yt') {
        const base = median(yt.filter(it => it.d >= C.y1 && !young(it)).map(mainVal)); if (!base) return null;
        const r = it => mainVal(it) / base, f = a => median(a.filter(it => !young(it)).map(r)), Y1 = yt.filter(it => it.d >= C.y1), Q = Y1.filter(it => it.d >= C.d90 && !young(it)), cur = f(Q);
        const lt = k7Grp(Y1, 't', f); if (lt.length) A.push(kRow('info', '길이', lt.map(x => x.k + ' ' + vsP(x.v)).join(' · '), '최근 1년 · 평소 = 롱폼 1년 조회 중간값 ' + fmtK(base)));
        const yg = Q.filter(it => String(expOf(it)).split(',').some(c => YOUNG_EXP.includes(c)));
        if (Q.length) A.push(kRow(yg.length * 2 > Q.length ? 'good' : 'bad', '대상', '예비 신입생 주제 ' + yg.length + '/' + Q.length + '개', '목표 = 롱폼의 과반 · 기숙사·수강신청·학과·진로·장학·통학·입시'));
        const Yg = Y1.filter(it => String(expOf(it)).split(',').some(c => YOUNG_EXP.includes(c))), Yo = Y1.filter(it => !Yg.includes(it));
        if (Yg.length >= MIN_N && Yo.length >= MIN_N) A.push(kRow(f(Yg) >= f(Yo) ? 'good' : 'info', '비교', '예비 신입생 주제 ' + vsP(f(Yg)) + ' · 그 밖 ' + vsP(f(Yo)), '최근 1년 ' + Yg.length + '개 · ' + Yo.length + '개'));
        const { G, auto: gAuto } = grpEc(Y1, f); best(G, vsP, '주제', gAuto);
        // 유튜브 조회는 주제 × 유형을 함께 볼 때 설명력이 커짐(10-24 점검 8% → 17%) → 사람·검토 유형 칸만, 칸마다 MIN_N개 이상
        const TY = Y1.filter(trustTy), TG = k7Grp(TY, 'tg', f);
        const CB = groupBy(TY, it => it.g + ' × ' + it.tg).map(x => ({ k: x.k, n: x.n, v: f(x.arr) })).filter(x => x.n >= MIN_N && x.v != null).sort((a, b) => b.v - a.v);
        best(TG, vsP, '유형'); if (CB.length >= 2) best(CB, vsP, '조합'); else tyNone(Y1, '유튜브 조회는 주제 × 유형으로 볼 때 설명이 두 배(10-24 점검) · 칸마다 ' + MIN_N + '개 이상');
        if (CB[0]) tip('조합', '「' + CB[0].k + '」 더 만들기', '평소 대비 ' + vsP(CB[0].v) + ' · 최근 1년 ' + CB[0].n + '개');
        else if (G[0]) tip('주제', '「' + G[0].k + '」 롱폼 늘리기', '평소 대비 ' + vsP(G[0].v) + ' · 최근 1년 ' + G[0].n + '개' + (gAuto ? ' · 자동 판정 포함' : ''));
        if (Q.length && yg.length * 2 <= Q.length) tip('대상', '예비 신입생이 볼 주제를 과반으로', '지금 ' + yg.length + '/' + Q.length + '개 · 기숙사·수강신청·학과 수업·진로·장학·통학');
        tip('제목', '제목 앞에 검색어', '학교 이름 · 학과 · 기숙사처럼 찾아볼 말 · 선행 지표 「제목 검색어 포함 100%」');
        tip('쇼츠', '롱폼마다 쇼츠 1개', '쇼츠에서 본편으로 데려오기 · 선행 지표 주 1건(2026-11-08)');
        const M = k7Mon(Y1.filter(it => !young(it)), f);
        return { scope: '유튜브', title: '유튜브 롱폼 평소 대비', big: vsP(cur), sub: '목표 ±0% 이상 · ' + (cur == null ? '' : cur >= 1 ? '목표 넘음' : '평소까지 ' + Math.round((1 - cur) * 100) + '%'), A, T,
          note: '월별 롱폼 조회 평소 대비 중간값 · 1분 넘는 영상 · 점선 = 평소',
          chart: k7Bar(M, v => +v === 1 ? '평소' : vsP(+v), 1, '평소'),
          list: { t: '최근 90일 롱폼', L: Q.slice().sort((a, b) => r(b) - r(a)), o: { right: it => '롱폼 평소 대비 <span class="num">' + vsP(r(it)) + '</span>' } },
          table: kTbl(['월', '영상', '평소 대비'], M.slice().reverse().map(x => [x.k.replace('-', '.'), x.n + '개', vsP(x.v)])) };
      }
      const V = yt.filter(it => it.t === '3~10분' && it.d >= C.y1 && completion(it) != null), f = a => median(a.map(cpAdj)), raw = a => median(a.map(completion)), tgt = KPI_D20.view310;
      const V90 = V.filter(it => it.d >= C.d90), cur = f(V90), okN = V90.filter(it => cpAdj(it) >= tgt).length;
      const s5 = V.filter(it => it.l <= 300), l5 = V.filter(it => it.l > 300);
      if (s5.length && l5.length) A.push(kRow('info', '길이', '3~5분 ' + pct0(raw(s5)) + '(' + s5.length + '개) · 5~10분 ' + pct0(raw(l5)) + '(' + l5.length + '개)', '최근 1년 · 맞추기 전 값 · 목표 3~5분 31%, 5~10분 21%'));
      if (V90.length) A.push(kRow(okN * 2 >= V90.length ? 'good' : 'bad', '목표', V90.length + '개 중 ' + okN + '개가 목표 넘음', '최근 90일 · 길이 맞춘 값 ' + pct0(tgt) + ' 이상'));
      const { G, auto: gAuto } = grpEc(V, f); best(G, pct0, '주제', gAuto);
      const P = k7Grp(V, 'p', f); if (P.length >= 2) A.push(kRow('info', '제작', P.map(x => x.k + ' ' + pct0(x.v)).join(' · '), '최근 1년'));
      if (s5.length >= MIN_N && l5.length >= MIN_N && f(s5) > f(l5)) tip('길이', '5분 안쪽으로 다듬기', '길이 맞춰도 5분 이하가 높아요 · ' + pct0(f(s5)) + ' 대 ' + pct0(f(l5)));
      if (G[0]) tip('주제', '「' + G[0].k + '」처럼 끝까지 보는 주제', '평균 시청 ' + pct0(G[0].v) + ' · ' + G[0].n + '개');
      tip('도입', '첫 15초에 끝까지 볼 이유', '무엇을 보여 줄지 먼저 말하기 · 긴 인트로·로고 줄이기');
      tip('편집', '겹치는 컷 덜어 내기', '같은 장면 반복이 평균 시청을 깎아요 · 영상 상세 「시청 지속」 곡선으로 빠지는 곳 확인');
      const M = k7Mon(V, f);
      return { scope: '유튜브', title: '3~10분 평균 시청 비율(길이 맞춤)', big: pct0(cur), sub: '목표 ' + pct0(tgt) + ' · ' + k7Gap(cur, tgt, v => Math.round(v * 100) + '%p'), A, T,
        note: '월별 길이 맞춘 시청 비율 중간값: 평균 시청 ÷ 길이에 3~5분은 21/26, 5~10분은 21/18을 곱함 · 끝까지 본 비율과 달라요 · 점선 = 목표',
        chart: k7Bar(M, pct0, tgt, '목표 ' + pct0(tgt)),
        list: { t: '최근 1년 길이 대비 끝까지 많이 본 3~10분 영상', L: V.slice().sort((a, b) => cpAdj(b) - cpAdj(a)).slice(0, 8), o: { right: it => '평균 시청 <span class="num">' + pct0(completion(it)) + '</span> · 맞춤 <span class="num">' + pct0(cpAdj(it)) + '</span>' } },
        table: kTbl(['월', '영상', '길이 맞춘 비율'], M.slice().reverse().map(x => [x.k.replace('-', '.'), x.n + '개', pct0(x.v)])) };
    }
    if (key === 'k7cov') {
      const cv = expCover(C.q0, C.today), p = new Date(C.q0 + 'T00:00:00Z'); p.setUTCMonth(p.getUTCMonth() - 3);
      const pv = expCover(p.toISOString().slice(0, 10), addDays(C.q0, -1)), qe = new Date(C.q0 + 'T00:00:00Z'); qe.setUTCMonth(qe.getUTCMonth() + 3);
      const left = daysBetween(C.today, qe.toISOString().slice(0, 10)), need = Math.max(0, KPI_D20.cover - cv.n), nm = c => EXP.names[c];
      const one = cv.codes.filter(c => cv.cnt[c] === 1), zero = cv.codes.filter(c => !cv.cnt[c]);
      A.push(kRow(need ? 'bad' : 'good', '진행', cv.n + '/' + cv.all + ' 영역' + (need ? ' · ' + need + '개 더' : ' · 목표 넘음'), '분기 끝까지 ' + left + '일 · 지난 분기 ' + pv.n + '/' + pv.all));
      if (one.length) A.push(kRow('info', '1건', one.length + '개 영역 · 한 건만 더 올리면 다룸', one.map(nm).join(' · ')));
      if (zero.length) A.push(kRow('bad', '0건', zero.length + '개 영역 · 이번 분기 아직 없음', zero.map(nm).join(' · ')));
      A.push(kRow('info', '태그', '게시물 ' + cv.total + '개 중 ' + cv.tagged + '개에 영역', cv.sug ? '사람이 정한 값 + 캡션 낱말 자동 판정 섞임' : '사람이 정한 값'));
      if (one.length) tip('영역', '1건 영역에 한 건씩', one.slice(0, 6).map(nm).join(' · ') + (one.length > 6 ? ' 외 ' + (one.length - 6) + '개' : '') + ' → 최대 +' + one.length);
      if (zero.length) tip('편성', '빈 영역은 편성표에 미리', zero.slice(0, 4).map(c => nm(c) + '(' + (EXP_TYPE_HINT[c] || '') + ')').join(' · ') + ' · 괄호 = 어울리는 유형');
      if (need && left > 0) tip('속도', '남은 ' + Math.ceil(left / 7) + '주 동안 영역 ' + need + '개', '주에 ' + Math.ceil(need * 2 / Math.max(1, Math.ceil(left / 7)) * 10) / 10 + '건꼴 · 한 영역에 2건씩');
      tip('기록', '기획서·「태그 수정」에 주제 확정', 'JJ 스튜디오 기획서 「주제」 칸 · 자동 판정보다 정확해요');
      const rows = cv.codes.map(c => ({ c, n: cv.cnt[c] || 0, pn: pv.cnt[c] || 0 }));
      return { scope: '우리 채널', title: '경험 지도 커버리지', big: cv.n + '/' + cv.all, sub: '목표 ' + KPI_D20.cover + '/' + cv.all + ' · 이번 분기 · 2건 이상 = 다룸', A, T,
        // 빙고판(2026-10-24 가로 막대 → 4×5 칸): 칸 하나 = 영역 하나, 2건 이상 = 파랗게 채움, 1건 = 연하게 + 점선, 0건 = 빈칸
        note: '파란 칸 = 2건 이상(다룸) · 점선 칸 = 1건 · 빈칸 = 아직 없음',
        board: '<div class="bingo" role="list">' + rows.map(x => '<div role="listitem" class="bg-c ' + (x.n >= 2 ? 'done' : x.n ? 'one' : 'zero') + '" title="' + esc(x.c + ' ' + nm(x.c) + ' · 이번 분기 ' + x.n + '건 · 지난 분기 ' + x.pn + '건') + '"><span>' + esc(nm(x.c)).replace(/([^\s·・ㆍ‧]+[·・ㆍ‧])/g, '<i>$1</i><wbr>') + '</span><b class="num">' + x.n + '건</b></div>').join('') + '</div>',
        list: null,
        table: kTbl(['영역', '이번 분기', '지난 분기'], rows.map(x => [x.c + ' ' + esc(nm(x.c)), x.n + '건', x.pn + '건'])) };
    }
    if (key === 'k7dept') {
      const DP = EXP.depts || [], yr = C.own.filter(it => it.d >= C.y1), hit = {};
      yr.forEach(it => DP.forEach(n => { if (String(it.n || '').indexOf(n) >= 0) (hit[n] = hit[n] || []).push(it); }));
      const got = Object.keys(hit).sort((a, b) => hit[b].length - hit[a].length), miss = DP.filter(n => !hit[n]), only = got.filter(n => hit[n].length === 1);
      A.push(kRow('info', '진행', DP.length + '곳 중 ' + got.length + '곳', '남은 ' + miss.length + '곳 · 달마다 3곳씩이면 2년'));
      if (got.length) A.push(kRow('good', '자주', got.slice(0, 3).map(n => n + ' ' + hit[n].length + '개').join(' · '), '최근 1년'));
      if (only.length) A.push(kRow('info', '1번', only.slice(0, 6).join(' · ') + (only.length > 6 ? ' 외 ' + (only.length - 6) + '곳' : ''), '한 번만 나온 학과'));
      if (miss.length) tip('학과', '이번 달 새 학과 3곳', miss.slice(0, 6).join(' · ') + (miss.length > 6 ? ' 외 ' + (miss.length - 6) + '곳' : ''));
      tip('제목', '제목·캡션 첫머리에 학과 정식 이름', '앞부분만 세요 · 조직도 표기 그대로');
      tip('코너', '「클래스」 코너로 한 달 한 학과 수업', '수업 장면 = 다른 대학이 잘 안 보여 주는 경험');
      const M = lastMonths(12).map(k => { const s = new Set(); yr.filter(it => it.d.slice(0, 7) <= k).forEach(it => DP.forEach(n => { if (String(it.n || '').indexOf(n) >= 0) s.add(n); })); return { k, v: s.size }; });
      const half = Math.ceil(DP.length / 2);
      return { scope: '우리 채널', title: '노출 학과 수', big: got.length + '곳', sub: '목표 2년 안에 ' + DP.length + '곳 · 제목·캡션 앞부분 기준 하한값', A, T,
        note: '최근 1년 동안 달마다 쌓인 학과 수 · 점선 = 1년이면 와 있어야 할 곳',
        chart: { type: 'line', data: { labels: M.map(x => monLab(x.k)), datasets: [{ data: M.map(x => x.v), borderColor: css('--up'), borderWidth: 2, pointRadius: 3, pointBackgroundColor: css('--up'), cubicInterpolationMode: 'monotone' }] },
          options: chartOpts({ plugins: { tooltip: { callbacks: { label: c => c.raw + '곳' } } }, scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } }, y: Object.assign(yAx(v => v + '곳'), { beginAtZero: true, suggestedMax: half + 2 }) } }),
          plugins: [tgtLine(half, '1년 ' + half + '곳')] },
        list: null,
        table: kTbl(['학과', '게시물', '마지막'], got.map(n => [esc(n), hit[n].length + '개', dot(hit[n].map(it => it.d).sort().pop())]).concat(miss.map(n => [esc(n), '<span class="mu">0개</span>', '–']))) };
    }
    if (key === 'k7stu') {
      const yi = C.own.filter(it => it.c === '인스타그램' && it.d >= C.y1), f = a => a.length ? a.filter(it => it.p === '홍보대사').length / a.length : null, tgt = KPI_D20.student, cur = f(yi);
      const P = groupBy(yi, 'p').filter(r => r.k && r.k !== 'undefined').sort((a, b) => b.n - a.n);
      if (P.length) A.push(kRow('info', '제작', P.map(r => r.k + ' ' + r.n + '개').join(' · '), '인스타 최근 1년 ' + yi.length + '개'));
      const am = P.find(r => r.k === '홍보대사'), me = P.find(r => r.k === '자체 제작');
      if (am && me && am.idx != null && me.idx != null) A.push(kRow(am.idx >= me.idx ? 'good' : 'info', '성과', '홍보대사 조회 평소 대비 ' + vsP(am.idx) + ' · 자체 제작 ' + vsP(me.idx), '게시물 중간값'));
      const cr = yi.filter(it => credTag(it));
      A.push(kRow(cr.length ? 'bad' : 'good', '크레딧', cr.length ? cr.length + '개 제작 주체 확인 필요' : '크레딧과 제작 주체가 맞아요', '크레딧에 홍보대사가 있는데 자체 제작·근로장학생으로 적힌 것'));
      tip(cur != null && cur >= tgt ? '지금 비율 유지' : '홍보대사 기획을 주마다 한 건 더', '지금 ' + pct0(cur) + ' · 목표 ' + pct0(tgt) + ' 이상');
      if (cr.length) tip('기록', '「태그 수정」에서 제작 주체 고치기', '「제작 확인」 칩이 붙은 ' + cr.length + '개 · 크레딧 100% 목표');
      tip('속도', '제출 뒤 3일 안에 업로드', '시의성 콘텐츠 기준 · 지금 제출→업로드 중간값 8.5일');
      tip('회의', '월요일 회의에서 다음 주 촬영 확정', '편성표 「확정」 건만 요청 · 긴급 건만 단톡');
      const M = k7Mon(yi, f), L = yi.filter(it => it.p === '홍보대사' && !young(it) && ratio(it) != null).sort((a, b) => ratio(b) - ratio(a)).slice(0, 8);
      return { scope: '인스타그램', title: '학생 제작 비율', big: pct0(cur), sub: '목표 ' + pct0(tgt) + ' 이상 · ' + k7Gap(cur, tgt, v => Math.round(v * 100) + '%p'), A, T,
        note: '월별 인스타 게시물 중 홍보대사 제작 비율 · 광고·스토리 제외 · 점선 = 목표',
        chart: k7Bar(M, pct0, tgt, '목표 ' + pct0(tgt)),
        list: L.length ? { t: '최근 1년 잘 된 홍보대사 게시물', L } : null,
        table: kTbl(['월', '인스타 게시물', '홍보대사', '비율'], M.slice().reverse().map(x => [x.k.replace('-', '.'), x.n + '개', yi.filter(it => it.d.slice(0, 7) === x.k && it.p === '홍보대사').length + '개', pct0(x.v)])) };
    }
    if (K4[key]) { // hong·쇼츠 KPI 4개(2026-11-08)
      const g = K4[key], x = k4Val(C, key), vf = a => median(a.map(g.val).filter(v => v != null)), hong = g.ch === 'hong._.video';
      const Y = k4Pool(C, key, C.y1).filter(it => g.val(it) != null), M = k7Mon(Y, vf), okN = x.L.filter(it => g.val(it) >= g.tgt).length;
      A.push(kRow(x.n < K4_MIN ? 'info' : x.v >= g.tgt ? 'good' : 'bad', '지금', g.f(x.v) + ' · 최근 6개월 ' + x.n + '개', '승인 때(11-07) ' + g.f(g.now) + ' · 목표 ' + g.f(g.tgt) + (x.n < K4_MIN ? ' · 게시물 ' + K4_MIN + '개 미만이라 방향만 봐요' : '')));
      if (x.n) A.push(kRow(okN * 2 >= x.n ? 'good' : 'info', '목표', x.n + '개 중 ' + okN + '개가 목표 넘음', g.unit + ' · 게시물마다'));
      if (hong) {
        const coL = C.own.filter(it => it.c === 'hong._.video' && it.co && it.d >= C.y1 && daysBetween(it.d, C.today) >= AGE_MIN && g.val(it) != null);
        if (coL.length) A.push(kRow('info', 'Collab', '공식 계정과 함께한 ' + coL.length + '개 ' + g.f(vf(coL)) + ' · 계산에서 뺌', '최근 1년 · 고른 게시물을 Collab해서 원인으로 보지 않아요'));
        if (key === 'k7hr') A.push(kRow('bad', '원인', '팔로워 밖 추천이 줄었어요', '팔로워 조회는 월 2~3만 그대로 · 비팔로워 조회 2025-12 241만 → 2026-10 11만 · 홈 hong 「팔로워 밖으로 얼마나 퍼졌나」'));
        tip('소재', '친구에게 보낼 장면을 첫 3초에', '공유가 저장의 약 20배인 계정 · 공감 상황·우리 과 이야기');
        tip('편성', '평일 5일 모두 발행', '담당자 목표(2026-11-08) · 지금 주 1.8건 · 같은 주 여러 건도 도달 차이 없음');
        tip('Collab', '반응 상위작만 공식 계정과 Collab', '채널 전략 1절 · KPI 계산에서는 뺌');
      } else {
        const ev = k4Val(C, 'k7sev').v;
        if (key === 'k7svr') A.push(kRow(ev != null && ev >= K4.k7sev.tgt ? 'good' : 'bad', '함께', '참여 조회 ' + fmtK(ev) + ' · 목표 ' + fmtK(K4.k7sev.tgt), '짧게 잘라 시청 비율만 오르는 것을 막으려고 둘 다 넘어야 달성'));
        tip('첫 화면', '현장 장면으로 시작', '제목 카드로 시작한 쇼츠는 같은 해 쇼츠의 0.15~0.57배 · 현장 첫 화면 1.13배(2026-10-30 가이드)');
        tip('편성', '롱폼마다 쇼츠 1개 · 주 1건', '선행 지표 · 최근 6개월 주 0.53건');
        tip('기준', '조회 말고 참여 조회로 보기', '2025-03-31부터 쇼츠 조회는 재생할 때마다 셈 · 앞뒤 조회를 그대로 비교하지 않아요');
      }
      const top = x.L.slice().sort((a, b) => g.val(b) - g.val(a)).slice(0, 8);
      return { scope: hong ? chName('hong._.video') : '유튜브 쇼츠', title: g.nm, big: x.v == null ? '–' : g.f(x.v), sub: '목표 ' + g.f(g.tgt) + ' · ' + k7Gap(x.v, g.tgt, g.gap), A, T,
        note: '월별 ' + g.unit + ' 중간값 · 최근 1년 · 올린 지 14일 지난 것' + (hong ? ' · Collab 뺌' : '') + ' · 파란 막대 = 목표 넘음 · 점선 = 목표',
        chart: k7Bar(M, g.f, g.tgt, '목표 ' + g.f(g.tgt)),
        list: { t: '최근 6개월 ' + g.unit + ' 높은 게시물', L: top, o: { right: it => '<span class="num">' + g.f(g.val(it)) + '</span>' } },
        table: kTbl(['월', '게시물', g.unit + ' 중간값'], M.slice().reverse().map(r => [r.k.replace('-', '.'), r.n + '개', r.v == null ? '–' : g.f(r.v)])) };
    }
    return null;
  }
  function openKpi(key, chs) {
    const K = kpiPage(key, chs); if (!K) return;
    lastFocus = document.activeElement;
    const el = $('detail'), h3 = t => '<h3 class="dh3">' + t + '</h3>';
    el.innerHTML = '<div class="dwrap">' +
      '<div class="dh"><button type="button" id="dClose" aria-label="뒤로">‹</button><div class="ctr"><small>' + esc(K.scope) + '</small><b>' + K.title + '</b></div><span></span></div>' +
      '<section class="dsec"><h1 class="dtitle">' + K.title + '</h1><div class="dbig num">' + K.big + (K.sub ? '<small>' + K.sub + '</small>' : '') + '</div>' +
        (K.board || '') + (K.chart ? '<div class="cmp' + (K.tall ? ' k7tall' : '') + '"><canvas id="kCanvas"></canvas></div>' : '') + (K.note ? '<p class="note" style="text-align:center">' + K.note + '</p>' : '') + '</section>' +
      (K.A.length ? '<div class="gap"></div><section class="dsec sig"><h3>분석</h3><div class="h">' + mdLabel(D.updated) + ' 기준 · 광고·스토리 제외</div>' + K.A.join('') + '</section>' : '') +
      (K.T && K.T.length ? '<div class="gap"></div><section class="dsec sig"><h3>목표까지 이렇게</h3><div class="h">위 데이터에서 고른 것 + 현재 전략 기준 · 원인이 아니라 함께 나타난 특징이에요</div>' + K.T.join('') + '</section>' : '') +
      (K.list ? '<div class="gap"></div><section class="dsec">' + h3(K.list.t) + '<ol class="rank" id="kList">' + rankRows(K.list.L, K.list.o) + '</ol></section>' : '') +
      '<div class="gap"></div><section class="dsec">' + h3('데이터') + K.table + '</section></div>';
    el.hidden = false; el.scrollTop = 0; document.body.style.overflow = 'hidden'; detPush();
    $('dClose').focus(); $('dClose').addEventListener('click', closeDetail);
    if (K.list) wireRank($('kList'), K.list.L);
    if (K.chart) draw('kCanvas', K.chart);
  }
  // 상세 선 차트: 이 게시물 기록이 2개 이상일 때만, 첫 기록부터. 점이 적으면 점을 찍고 날짜 글자는 기울이지 않음
  // 2026-11-12 담당자 「시간대별 데이터는 체감이 안 돼」: 일별 기록(하루 한 점)만 이으면 직선이라, 이번 주 게시물은 「오늘」 응답의 1시간마다 기록(hist)으로 그림
  const hourOf = it => {
    if (!TD.d || !TD.d.hist || mainM(it.c) !== 0) return null;
    const tp = (TD.d.posts || []).concat(TD.d.wk || []).find(p => tdItem(p) === it), H = tp && TD.d.hist[tp.id];
    const mt = tp && /(\d{4}-\d\d-\d\d)[T ](\d{1,2}):(\d\d)/.exec(tp.at); if (!mt || !H || !H.length) return null;
    const oh = +mt[2] + mt[3] / 60, T0 = Date.parse(mt[1] + 'T00:00:00+09:00') + oh * 36e5, nowH = (TD.d.ts ? new Date(TD.d.ts) - T0 : Date.now() - T0) / 36e5;
    const hm = h => { const t = new Date(T0 + h * 36e5 + 9 * 36e5); return md2(t.toISOString().slice(0, 10)) + ' ' + t.getUTCHours() + '시'; };
    const pts = [{ x: oh / 24, y: 0, lab: hm(0) + ' 올림' }].concat(H.filter(a => a[1] != null).map(a => ({ x: (oh + a[0]) / 24, y: a[1], lab: hm(a[0]) })));
    if (tp.v != null && nowH > H[H.length - 1][0]) pts.push({ x: (oh + nowH) / 24, y: tp.v, lab: hm(nowH) + ' 지금', now: 1 });
    return { day: mt[1], pts, oh, c: tp.c, t: tp.t };
  };
  // 2026-11-16 담당자 「1일차 평균도 있으면 가이드선(회색 점선)」: 오늘 칸 그래프와 같은 평소(같은 채널·형식 중간값)
  // 시간별 평소(hbase, 올린 지 N시간)가 2개 이상이면 그 곡선, 없으면 첫날 평소(유튜브는 사흘째) 가로선. x = 올린 날 0시부터 시간
  const hoGuide = (HO, hEnd) => {
    const hb = TD.d.hbase || {}, bl = [];
    for (let h = 0; h <= Math.min(Math.ceil(hEnd - HO.oh) + 1, 48); h++) { const v = hb[HO.c + '|' + HO.t + '|' + h]; if (v != null) bl.push({ x: HO.oh + h, y: v }); }
    for (let i = bl.length - 2; i >= 0; i--) bl[i].y = Math.min(bl[i].y, bl[i + 1].y); // 누적이라 줄지 않게
    if (bl.length >= 2) return { pts: bl[0].x > HO.oh ? [{ x: HO.oh, y: 0 }].concat(bl) : bl, tip: '같은 형식 올린 지 같은 시간 평소' };
    const e0 = HO.c === '유튜브' ? 3 : 1, a = agAt(HO.c, HO.t, e0);
    return a && a.m > 0 ? { pts: [{ x: HO.oh, y: a.m }, { x: hEnd, y: a.m }], tip: '올린 지 ' + (e0 === 3 ? '사흘' : '하루') + ' 됐을 때 평소' } : null;
  };
  const guideDs = (G, pts) => ({ label: '평소', data: pts, parsing: false, borderColor: css('--muted'), borderWidth: 1.5, borderDash: [4, 4], pointRadius: 0, pointHoverRadius: 3, pointHitRadius: 6, cubicInterpolationMode: 'monotone', gTip: G.tip });
  const detailLine = it => { const m = mainM(it.c); return !!hourOf(it) || D.dates.filter((d, i) => it.h[i] && it.h[i][m] != null).length >= 2; };
  function drawDetailChart(it) {
    const m = mainM(it.c), col = chColor(it.c), HO = hourOf(it);
    if (HO) {
      // 1시간마다 기록: x = 올린 날 0시부터 지난 날수(소수). 날짜 글자는 그날 칸 가운데, 오늘 칸 = 오늘 0~24시
      const P = HO.pts, p0 = HO.day, tX = daysBetween(p0, new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10));
      // 2026-11-16 담당자 「그래프 이상해」: 올린 지 2시간 기록이 하루 폭(0~24시) 끝에 몰려 수직 기둥처럼 보임 → 30시간 전까지는 가로축 = 올린 시각~지금(시 단위)
      if ((P[P.length - 1].x - P[0].x) * 24 < 30) {
        const Q = P.map(p => Object.assign({}, p, { x: p.x * 24 })), h0 = Math.floor(Q[0].x), h1 = Math.max(Math.ceil(Q[Q.length - 1].x + 0.3), h0 + 3);
        const hs = Math.max(1, Math.ceil((h1 - h0) / 5)), htk = [];
        for (let v = h0; v <= h1; v += hs) htk.push(v);
        const hLab = v => { if (v % 24) return (v % 24) + '시'; const t = new Date(p0 + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + v / 24); return md2(t.toISOString().slice(0, 10)); };
        // 평소 선은 가로축 끝(h1)에서 자름: 끝 너머 값이 세로축을 키우지 않게
        const G = hoGuide(HO, h1), gp = []; if (G) for (let i = 0; i < G.pts.length; i++) { const a = G.pts[i]; if (a.x <= h1) { gp.push(a); continue; } const b = G.pts[i - 1]; if (b) gp.push({ x: h1, y: b.y + (a.y - b.y) * (h1 - b.x) / (a.x - b.x) }); break; }
        draw('dCanvas', { type: 'line', data: { datasets: [{ label: MN[m], data: Q, parsing: false, borderColor: col, borderWidth: 2, pointRadius: c => c.dataIndex === Q.length - 1 ? 3 : 0, pointBackgroundColor: col, pointHoverRadius: 4, cubicInterpolationMode: 'monotone' }].concat(gp.length >= 2 ? [guideDs(G, gp)] : []) },
          options: chartOpts({ layout: { padding: { top: 12 } }, scales: { x: { type: 'linear', min: h0, max: h1, grid: { display: false }, afterBuildTicks: s => { s.ticks = htk.map(v => ({ value: v })); }, ticks: { maxRotation: 0, autoSkip: false, callback: hLab } }, y: { beginAtZero: true, display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 3, font: { size: 14 }, color: css('--muted'), callback: v => fmt(v) } } }, plugins: { tooltip: { callbacks: { title: c => c[0].dataset.gTip ? '올린 지 ' + Math.round((c[0].raw.x - HO.oh) * 10) / 10 + '시간' : Q[c[0].dataIndex].lab, label: c => c.dataset.gTip ? '평소 조회 ' + fmt(c.raw.y) + ' · ' + c.dataset.gTip : MN[m] + ' ' + fmt(Q[c.dataIndex].y) } } } }) });
        return;
      }
      const xEnd = Math.max(Math.ceil(P[P.length - 1].x), tX + 1, 1), st = Math.max(1, Math.ceil(xEnd / 4)), tks = [];
      for (let i = xEnd - 1; i >= 0; i -= st) tks.unshift(i + 0.5);
      const dOf = x => { const t = new Date(p0 + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + Math.floor(x)); return t.toISOString().slice(0, 10); };
      const dayBox = { id: 'dayBox', beforeDatasetsDraw(ch) { const x = ch.ctx, a = ch.chartArea, s = ch.scales.x; x.save();
        // 날짜 경계 세로선(옅게) + 오늘 칸
        x.strokeStyle = css('--line'); x.lineWidth = 1; for (let i = 1; i < xEnd; i++) { const px = Math.round(s.getPixelForValue(i)) + 0.5; x.beginPath(); x.moveTo(px, a.top); x.lineTo(px, a.bottom); x.stroke(); }
        if (tX >= 0 && tX < xEnd) { const l = s.getPixelForValue(tX), r = Math.min(s.getPixelForValue(tX + 1), a.right); x.fillStyle = css('--hm-card'); x.beginPath(); x.roundRect ? x.roundRect(l, a.top, r - l, a.bottom - a.top, 6) : x.rect(l, a.top, r - l, a.bottom - a.top); x.fill(); }
        x.restore(); } };
      // 평소: 올린 지 1·2·3…일 평소(같은 형식 중간값, 오늘 칸 이번 주 그래프와 같게)
      const gd = [{ x: HO.oh / 24, y: 0 }]; for (let e = 1; HO.oh / 24 + e <= xEnd; e++) { const a = agAt(HO.c, HO.t, e); if (a) gd.push({ x: HO.oh / 24 + e, y: a.m }); }
      for (let i = gd.length - 2; i >= 1; i--) gd[i].y = Math.min(gd[i].y, gd[i + 1].y);
      draw('dCanvas', { type: 'line', plugins: [dayBox], data: { datasets: [{ label: MN[m], data: P, parsing: false, borderColor: col, borderWidth: 2, pointRadius: c => c.dataIndex === P.length - 1 ? 3 : 0, pointBackgroundColor: col, pointHoverRadius: 4, cubicInterpolationMode: 'monotone' }].concat(gd.length >= 3 ? [guideDs({ tip: '같은 형식 올린 지 같은 날수 평소' }, gd)] : []) },
        options: chartOpts({ layout: { padding: { top: 12 } }, scales: { x: { type: 'linear', min: 0, max: xEnd, grid: { display: false }, afterBuildTicks: s => { s.ticks = tks.map(v => ({ value: v })); }, ticks: { maxRotation: 0, autoSkip: false, callback: v => Math.floor(v) === tX ? '오늘' : md2(dOf(v)) } }, y: { beginAtZero: true, display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 3, font: { size: 14 }, color: css('--muted'), callback: v => fmt(v) } } }, plugins: { tooltip: { callbacks: { title: c => c[0].dataset.gTip ? '올린 지 ' + Math.round(c[0].raw.x - HO.oh / 24) + '일' : P[c[0].dataIndex].lab, label: c => c.dataset.gTip ? '평소 조회 ' + fmt(c.raw.y) + ' · ' + c.dataset.gTip : MN[m] + ' ' + fmt(P[c.dataIndex].y) } } } }) });
      return;
    }
    if (detailLine(it)) {
      // 2026-11-10 담당자 「그래프 시작은 올린 날짜 기준」: x = 올린 날부터 지난 날수, 첫 점 = 올린 날 0. 올린 날~첫 기록은 기록이 없어 점선
      const idx = D.dates.map((d, i) => i).filter(i => it.h[i] && it.h[i][m] != null);
      const p0 = it.d && it.d.length >= 10 ? it.d.slice(0, 10) : D.dates[idx[0]];
      const P = idx.map(i => ({ x: daysBetween(p0, D.dates[i]), y: it.h[i][m], d: D.dates[i] })).filter(p => p.x >= 0);
      if (!P.length || P[0].x > 0) P.unshift({ x: 0, y: 0, d: p0, s: 1 });
      const dOf0 = (b, x) => { const t = new Date(b + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + Math.round(x)); return t.toISOString().slice(0, 10); };
      const span = P[P.length - 1].x, dOf = x => { const t = new Date(p0 + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + Math.round(x)); return t.toISOString().slice(0, 10); };
      const gap = P[0].s ? 1 : -1; // 점선으로 그릴 구간(올린 날 → 첫 기록)
      // 2026-11-10 담당자 「오늘 부분은 네모칸, 연한 그레이」: 오늘 점을 가운데 둔 연회색 칸(하루 폭, 기간이 길어 좁으면 40px), 아래에 「오늘」
      const tX = daysBetween(p0, new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)), tOn = tX >= 0 && tX <= span + 1;
      // 2026-11-12 담당자 「그래프가 안 맞고」: 마지막 기록(전날 20시)에서 선이 끝나 큰 숫자(지금 값)·오늘 칸과 어긋남 → 지금 값이 더 크면 오늘 칸 가운데에 지금 점을 더함
      const nowV = mainVal(it), lastP = P[P.length - 1];
      if (tOn && nowV != null && lastP.x < tX && nowV > lastP.y) P.push({ x: tX, y: nowV, d: dOf0(p0, tX), now: 1 });
      const BOX = 40, xEnd = tOn ? Math.max(P[P.length - 1].x, tX) : Math.max(P[P.length - 1].x, 1);
      // 날짜 눈금: 끝(오늘)에서 거꾸로 같은 간격, 맨 앞은 올린 날. 너무 붙는 눈금은 뺌(11/11·11/12 겹침)
      const tStep = Math.max(1, Math.ceil(xEnd / 4)), tks = [];
      for (let v = xEnd; v > 0; v -= tStep) tks.unshift(v);
      if (tks.length && tks[0] < tStep * 0.6) tks[0] = 0; else tks.unshift(0);
      const xLim = s => { if (!tOn) return; const w = Math.max(s.chart.width - 90, 100); s.max = xEnd + Math.max(0.5, (BOX / 2 + 2) * xEnd / w); }; // 칸 오른쪽 반이 잘리지 않게 끝을 늘림
      const todayBox = { id: 'todayBox', beforeDatasetsDraw(ch) { if (!tOn) return; const x = ch.ctx, a = ch.chartArea, s = ch.scales.x, cx = s.getPixelForValue(tX), hw = Math.max((s.getPixelForValue(tX + 0.5) - s.getPixelForValue(tX - 0.5)) / 2, BOX / 2), l = Math.max(cx - hw, a.left), r = Math.min(cx + hw, a.right);
        x.save(); x.fillStyle = css('--hm-card'); const R = 6; x.beginPath(); x.roundRect ? x.roundRect(l, a.top, r - l, a.bottom - a.top, R) : x.rect(l, a.top, r - l, a.bottom - a.top); x.fill();
        x.font = '700 13px ' + css('--font'); x.fillStyle = css('--muted'); x.textAlign = 'center'; x.textBaseline = 'bottom'; x.fillText('오늘', (l + r) / 2, a.bottom - 6); x.restore(); } };
      draw('dCanvas', { type: 'line', plugins: [todayBox], data: { datasets: [{ label: MN[m], data: P, parsing: false, borderColor: col, borderWidth: 2, pointRadius: P.length <= 5 ? 3 : 0, pointBackgroundColor: col, pointHoverRadius: 4, cubicInterpolationMode: 'monotone', spanGaps: true, segment: { borderDash: c => c.p1DataIndex === gap ? [4, 4] : undefined } }] },
        options: chartOpts({ layout: { padding: { top: 12 } }, scales: { x: { type: 'linear', min: 0, max: xEnd, afterDataLimits: xLim, afterBuildTicks: s => { s.ticks = tks.map(v => ({ value: v })); }, ticks: { maxRotation: 0, autoSkip: false, precision: 0, callback: v => (span > 300 ? dot : md2)(dOf(v)) } }, y: { beginAtZero: true, display: true, position: 'right', grid: { color: css('--line') }, border: { display: false }, ticks: { maxTicksLimit: 3, font: { size: 14 }, color: css('--muted'), callback: v => fmt(v) } } }, plugins: { tooltip: { callbacks: { title: c => dot(P[c[0].dataIndex].d) + (P[c[0].dataIndex].s ? ' 올린 날' : P[c[0].dataIndex].now ? ' 지금' : ''), label: c => MN[m] + ' ' + fmt(P[c.dataIndex].y) } } } }) });
      return;
    }
    const base = baseFor(it);
    const g = groupBy(D.items.filter(x => x.c === it.c && !x.ad && x.t !== '스토리'), 'g').find(x => x.k === it.g);
    // 축 글자는 기울이지 않고 두 줄로
    const rows = [[['이 콘텐츠'], mainVal(it), col], [['「' + it.g + '」', '중간값'], g ? g.v : null, css('--muted')], [base.by === '형식' ? [typeShort(it.t), '중간값'] : ['채널', '중간값'], base.v, css('--line')]];
    draw('dCanvas', {
      type: 'bar', data: { labels: rows.map(r => r[0]), datasets: [{ data: rows.map(r => r[1]), backgroundColor: rows.map(r => r[2]), borderRadius: 3, maxBarThickness: 64 }] },
      options: chartOpts({ scales: { x: { ticks: { maxRotation: 0, autoSkip: false } } }, plugins: { tooltip: { callbacks: { title: c => rows[c[0].dataIndex][0].join(' '), label: c => fmt(c.raw) } } } }),
      plugins: [{ id: 'vl', afterDatasetsDraw(ch) { const x = ch.ctx; x.save(); x.font = '700 14px ' + css('--font'); x.fillStyle = css('--fg'); x.textAlign = 'center'; ch.getDatasetMeta(0).data.forEach((b, i) => x.fillText(fmtK(rows[i][1]), b.x, b.y - 8)); x.restore(); } }],
    });
  }
  // 휴대폰 뒤로 가기 = 상세 닫기(2026-10-24 점검 20번): 열 때 기록 한 칸(주소는 그대로), 뒤로 가기(popstate)면 닫기만,
  // 닫기 버튼·Esc로 닫으면 그 칸을 history.back()으로 지워 다음 뒤로 가기가 보드를 떠나게. 상세 안에서 다른 게시물을 열 땐 칸을 더 쌓지 않음
  let detHist = false;
  function detPush() { if (detHist) return; try { history.pushState({ sbDetail: 1 }, ''); detHist = true; } catch (e) {} }
  window.addEventListener('popstate', () => { if (!detHist) return; detHist = false; if (!$('detail').hidden) closeDetail(true); });
  function closeDetail(fromPop) {
    $('detail').hidden = true; document.body.style.overflow = '';
    if (fromPop !== true && detHist) { detHist = false; try { history.back(); } catch (e) {} }
    ['dCanvas', 'kCanvas', 'aCanvas'].forEach(id => { if (charts[id]) { charts[id].destroy(); delete charts[id]; } });
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('detail').hidden) closeDetail(); });

  // ───────── 차트 공통 ─────────
  function chartOpts(extra) {
    Chart.defaults.font.family = css('--font'); Chart.defaults.color = css('--muted'); Chart.defaults.font.size = 14;
    const o = { responsive: true, maintainAspectRatio: false, animation: false, layout: { padding: { top: 24 } },
      plugins: { legend: { display: false, labels: { boxWidth: 12, boxHeight: 12, color: css('--sub') } }, tooltip: { backgroundColor: css('--fg'), titleColor: css('--bg'), bodyColor: css('--bg'), padding: 12, cornerRadius: 10, caretSize: 0, titleFont: { weight: '700' }, boxPadding: 4, usePointStyle: true, displayColors: false } },
      elements: { line: { borderCapStyle: 'round', borderJoinStyle: 'round' }, point: { hoverBorderWidth: 2, hoverBorderColor: css('--bg') } },
      scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: css('--sub'), font: { size: 14, weight: '600' } } }, y: { display: false, beginAtZero: true, border: { display: false } } } };
    return merge(o, extra || {});
  }
  // 시안: 범례 대신 선 끝에 계열 이름(Datawrapper·Carbon). 겹치면 14px 간격으로 밀어낸다
  const endLabels = { id: 'endLabels', afterDatasetsDraw(c, args, po) {
    const LMAX = (po && po.max) || 5;
    const x = c.ctx, a = c.chartArea, X = (c.scales.y && c.scales.y.position === 'right' ? c.scales.y.right : a.right) + 6, L = [];
    c.data.datasets.forEach((d, i) => { const m = c.getDatasetMeta(i); if (m.hidden) return; let j = d.data.length - 1; while (j >= 0 && d.data[j] == null) j--; if (j < 0 || !m.data[j]) return; L.push({ x: m.data[j].x, y: m.data[j].y, t: d.label, col: d.borderColor }); });
    // inside(2026-11-17 담당자 「그래프 안에 넣어 우측은 빼고, 그만큼 그래프 늘리고」): 오른쪽 여백 대신 선 끝 점 바로 위에 오른쪽 맞춤, 값 = 글자 테두리(바탕) 색
    const IN = po && po.inside;
    if (IN) { // 글자가 가로로도 겹칠 때만 위 글자를 더 위로(아래로 밀면 선을 덮음)
      x.save(); x.font = '700 14px ' + css('--font'); L.forEach(l => { l.y -= 14; const t = Array.from(l.t).slice(0, LMAX).join(""); l.r = Math.min(l.x, a.right) - 2; l.w = x.measureText(t).width; }); x.restore();
      L.sort((p, q) => q.y - p.y); for (let i = 1; i < L.length; i++) for (let j = 0; j < i; j++) { const p = L[j], q = L[i]; if (q.r > p.r - p.w && p.r > q.r - q.w && p.y - q.y < 18) q.y = p.y - 18; }
      L.forEach(l => { l.y = Math.max(l.y, a.top + 6); });
    }
    L.forEach(l => { l.y = Math.min(Math.max(l.y, a.top + 6), a.bottom - 6); });
    const GAP = 18; // 14px 글자라 18px 띄워야 줄끼리 안 겹침(2026-10-27 콘텐츠 수명 라벨 겹침)
    if (!IN) L.sort((p, q) => p.y - q.y); if (!IN) for (let i = 1; i < L.length; i++) if (L[i].y - L[i - 1].y < GAP) L[i].y = L[i - 1].y + GAP;
    // 아래로 밀려 칸 밖으로 나가면 아래에서부터 위로 다시 쌓아 겹치지 않게
    if (!IN) for (let i = L.length - 1; i >= 0; i--) { const lim = i === L.length - 1 ? a.bottom - 6 : L[i + 1].y - GAP; if (L[i].y > lim) L[i].y = lim; }
    x.save(); x.textAlign = IN ? 'right' : 'left'; x.textBaseline = 'middle';
    L.forEach(l => { const t = Array.from(l.t).slice(0, LMAX).join(""), px = IN ? Math.min(l.x, a.right) - 2 : X, py = Math.min(Math.max(l.y, a.top + 6), a.bottom); x.font = '700 14px ' + css('--font');
      if (IN) { x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = IN; x.strokeText(t, px, py); }
      x.fillStyle = typeof l.col === 'string' ? l.col : css('--sub'); x.fillText(t, px, py); });
    x.restore(); } };
  function merge(a, b) { Object.keys(b).forEach(k => { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && typeof b[k] !== 'function' && a[k] && typeof a[k] === 'object') merge(a[k], b[k]); else a[k] = b[k]; }); return a; }
  // 차트 대체 텍스트: 화면 낭독기용으로 계열·마지막 값 요약을 붙인다
  function chartLabel(cfg) {
    try {
      const d = cfg.data || {}, L = d.labels || [], ds = (d.datasets || []).slice(0, 4);
      return '차트: ' + ds.map(s => (s.label || '값') + ' ' + (L.length ? L[0] + '~' + L[L.length - 1] + ', 마지막 ' : '') + (s.data && s.data.length ? (typeof s.data[s.data.length - 1] === 'number' ? fmtK(s.data[s.data.length - 1]) : '–') : '–')).join(' · ');
    } catch (e) { return '차트'; }
  }
  // 개수 막대를 한 개에 한 칸으로 나눔(2026-11-06 「갯수 그래프는 다 저 형태로」): 값이 크면 5·10개씩 묶음(「월단위는 너무 조밀하니까」, 크기는 draw에서 정함). 정수 값만, 칸이 2px보다 얇으면 그대로 둠
  const unitCells = { id: 'unitCells', afterDatasetsDraw(ch, args, opts) {
    const x = ch.ctx, hz = ch.options.indexAxis === 'y', sz = opts.size || 1; x.save(); x.globalCompositeOperation = 'destination-out';
    ch.data.datasets.forEach((d, i) => { const meta = ch.getDatasetMeta(i); if (meta.hidden || meta.type !== 'bar') return; meta.data.forEach((b, j) => { const n = d.data[j]; if (!Number.isInteger(n) || n <= sz) return; const a = b.getProps(['x', 'y', 'base', 'width', 'height'], true), len = hz ? a.x - a.base : a.base - a.y, u = len / n * sz; if (Math.abs(u) < 2) return; const g = Math.abs(u) < 6 ? 1 : 2;
      for (let k = 1; k * sz < n; k++) { if (hz) x.fillRect(a.base + u * k - g / 2, a.y - a.height / 2, g, a.height); else x.fillRect(a.x - a.width / 2, a.base - u * k - g / 2, a.width, g); } }); });
    x.restore(); } };
  // 가장 큰 막대(쌓인 막대는 합) 기준: 12개까지 1칸 = 1개, 60개까지 5개, 그 위 10개. 묶으면 그래프 위에 표시
  function unitCfg(cfg) {
    const o = cfg.options = cfg.options || {}, P = o.plugins = o.plugins || {}, D = cfg.data.datasets, st = o.scales && o.scales.x && o.scales.x.stacked;
    const mx = Math.max(0, ...cfg.data.labels.map((l, i) => { const v = D.map(d => +d.data[i] || 0); return st ? sum(v) : Math.max(0, ...v); })), size = mx <= 12 ? 1 : mx <= 60 ? 5 : 10;
    P.unitCells = { size };
    if (size > 1) P.subtitle = { display: true, text: '한 칸 = ' + size + '개', align: 'start', color: css('--muted'), font: { size: 13 }, padding: { bottom: 6 } };
  }
  const unitBg = (n, dir) => 'background:repeating-linear-gradient(to ' + dir + ',var(--c-u) 0,var(--c-u) calc(100% / ' + n + ' - 2px),transparent calc(100% / ' + n + ' - 2px),transparent calc(100% / ' + n + '))';
  // 그래프 애니메이션(2026-12-04 담당자 「블로그 그래프처럼 다른 탭에서도」 → 「배포해」): 탭을 열고 처음 그릴 때만 0.5초.
  // 같은 탭에서 필터·기간·창 크기·새 데이터로 다시 그리면 바로 그림(누를 때마다 0부터 올라오지 않게). 상세 창 그래프·움직임 줄이기 설정은 안 움직임
  let animTab = '', animSeen = new Set();
  const noMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function animFor(id) {
    if (noMotion || ['dCanvas', 'kCanvas', 'aCanvas'].includes(id)) return false;
    if (animSeen.has(id)) return false; animSeen.add(id); return { duration: 500, easing: 'easeOutQuart' };
  }
  function draw(id, cfg) { if ((cfg.plugins || []).includes(unitCells)) unitCfg(cfg); if (charts[id]) charts[id].destroy(); const el = $(id); if (!el) return; el.setAttribute('role', 'img'); el.setAttribute('aria-label', chartLabel(cfg)); (cfg.options = cfg.options || {}).animation = animFor(id); charts[id] = new Chart(el, cfg); }

  // ───────── 렌더 ─────────
  function wireScroll() { document.querySelectorAll('.tw').forEach(w => { if (w.__sc) return; w.__sc = 1; const f = () => { w.classList.toggle('scrolled', w.scrollLeft > 2); w.classList.toggle('end', w.scrollLeft + w.clientWidth >= w.scrollWidth - 2); }; w.addEventListener('scroll', f, { passive: true }); f(); }); }
  // 키보드 접근: 클릭으로 여는 표 행·매트릭스 칸·표 머리 칸을 Tab으로 갈 수 있게 하고 Enter·Space로 연다
  const KB_SEL = 'tr.click, tr[data-i], tr[data-s], th[data-bi], .mx td[data-k]:not(.none)';
  function wireKeys() { document.querySelectorAll(KB_SEL).forEach(el => { if (el.hasAttribute('tabindex')) return; el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); }); }
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches(KB_SEL)) { e.preventDefault(); e.target.click(); } });
  function tidySubs() {
    document.querySelectorAll('.sh p:not([data-tidy]), .race-d:not([data-tidy]), p.note:not([data-tidy])').forEach(p => {
      p.dataset.tidy = '1';
      const t = p.textContent.trim(); if (t.length <= 30 || p.querySelector('a,button,select')) return;
      // 가운뎃점이 있으면 첫 마디만 보이고 나머지는 「기준」 뒤로. 가운뎃점 없이 긴 설명(부제 24자·주석 40자 넘음)은 통째로 「설명」 뒤로(2026-10-22 회색 글 줄이기)
      const i = p.innerHTML.indexOf(' · '), isNote = p.classList.contains('note');
      if (i < 0) {
        if (t.length <= (isNote ? 40 : 24) || p.closest('.lt, .pl')) return;
        p.innerHTML = '<button type="button" class="howto" aria-expanded="false">설명</button><span class="howto-t" hidden> ' + p.innerHTML + '</span>';
        p.classList.add('howto-only');
      } else {
        const head = p.innerHTML.slice(0, i), rest = p.innerHTML.slice(i + 3);
        p.innerHTML = head + ' <button type="button" class="howto" aria-expanded="false">기준</button><span class="howto-t" hidden> · ' + rest + '</span>';
      }
      const b = p.querySelector('.howto'), x = p.querySelector('.howto-t');
      b.addEventListener('click', e => { e.stopPropagation(); x.hidden = !x.hidden; b.setAttribute('aria-expanded', String(!x.hidden)); b.textContent = x.hidden ? (p.classList.contains('howto-only') ? '설명' : '기준') : '접기'; });
    });
  }
  new MutationObserver(() => { wireScroll(); wireKeys(); tidySubs(); }).observe(document.body, { childList: true, subtree: true });
  function render() {
    renderBell();
    if (S.view !== 'brief' && $('tdRe')) $('tdRe').remove();
    Object.keys(charts).forEach(k => { if (k !== 'dCanvas') { charts[k].destroy(); delete charts[k]; } });
    { const t = S.view + '|' + S.ch; if (t !== animTab) { animTab = t; animSeen = new Set(); } } // 탭이 바뀌면 그 탭 그래프를 다시 한 번 움직임(animFor)
    save(); syncChrome();
    if (S.ch === '블로그') { if ($('tdRe')) $('tdRe').remove(); viewBlog(); return; }
    ({ brief: viewBrief, strategy: viewStrategy, maker: viewMaker, season: viewSeason, ads: viewAds, explore: viewExplore, hall: viewHall, export: viewExport }[S.view] || viewBrief)();
  }

  // ═════════ 공식 블로그(2026-12-02 담당자 「블로그도 다시 시작하니까 대시보드에」 → 추천안 「진행해」) ═════════
  // 목적: 수험생·학부모가 학교 이름을 검색할 때 우리 글이 먼저 보이는지. 새 글 → 들어오는 길 → 월별 흐름 → 아직 읽히는 옛 글 순서
  // 데이터: part=blog(PC가 매일 08:45 네이버 블로그 통계를 받아 요약, _도구/scripts/블로그/보드요약.cjs). 블로그 통계엔 글별 유입 검색어가 없어 「목표 검색어가 든 검색」 조회로 봄
  const wdDay = d => (+d.slice(5, 7)) + '/' + (+d.slice(8, 10)) + '(' + WD[new Date(d + 'T00:00:00').getDay()] + ')';
  const cmpTxt = (a, b, lab) => b ? lab + ' 대비 ' + (a >= b ? '▲ ' : '▼ ') + Math.abs(Math.round((a / b - 1) * 100)) + '%' : '';
  // 2026-12-03 담당자 「블로그는 열 때마다 로딩이 있는데」: 메모리에만 두면 보드를 열 때마다 서버(2초+)를 기다림 → 마지막 응답을 이 기기(IndexedDB 'blog')에 두고 먼저 그린 뒤, 새 응답의 수집 시각(at)이 다를 때만 다시 그림
  const cacheBlogGet = () => IDB('readonly', st => st.get('blog')).catch(() => null);
  const cacheBlogPut = d => IDB('readwrite', st => st.put({ k: KEY, d }, 'blog')).catch(() => {});
  function viewBlog() {
    if (PART.blog) { drawBlog(PART.blog); return; }
    $('view').innerHTML = '<section class="sec hm"><div class="hm-hero"><span class="hm-lab">블로그</span><span class="hm-note">블로그 통계를 받는 중이에요</span></div>' + secClose;
    let shown = null, net = false;
    cacheBlogGet().then(c => { if (net || S.ch !== '블로그' || !c || c.k !== KEY || !c.d || !c.d.posts) return; shown = c.d.at; drawBlog(c.d); });
    loadPart('blog').then(B => {
      net = true;
      if (B && B.posts) cacheBlogPut(B);
      if (S.ch !== '블로그') return;
      if (!B || !B.posts) { if (!shown) msgView('블로그 통계를 받지 못했어요', 'PC의 블로그 통계 수집(매일 8시 45분)이 돌았는지 확인해 주세요.'); return; }
      if (shown && shown === B.at) return;
      drawBlog(B);
    });
  }
  const BLS = { k: 'v', open: false }; // 블로그 새 글 정렬(기기에 저장 안 함, 탭을 다시 열면 그대로)
  function drawBlog(B) {
    {
      const up = (a, b) => a >= b ? 'up' : 'down';
      const n28 = B.src28.reduce((a, r) => a + r[1], 0), nv = (B.src28.find(r => r[0] === '네이버 검색') || [0, 0])[1];
      const lastM = B.srcM[B.srcM.length - 1], prevM = B.srcM[B.srcM.length - 2];
      const cards = hmCards([
        hmCard('최근 28일 조회', fmtM(B.v28), cmpTxt(B.v28, B.v28p, '직전 28일'), up(B.v28, B.v28p), '', spark(B.day.slice(-28).map(r => r[1]), '최근 28일 하루 조회')),
        hmCard('최근 7일 조회', fmtM(B.v7), cmpTxt(B.v7, B.v7p, '직전 7일'), up(B.v7, B.v7p), '', spark(B.day.slice(-7).map(r => r[1]), '최근 7일 하루 조회')),
        hmCard(blg('네이버', BLOGO['네이버 검색']) + '검색 유입', pct0(n28 ? nv / n28 : null), prevM ? '지난달 ' + pct0(lastM[1] / lastM[3]) + ' · 전달 ' + pct0(prevM[1] / prevM[3]) : '', '', '최근 28일 조회 중 네이버 검색으로 들어온 몫'),
      ]);
      $('st1').textContent = md2(B.end) + ' 기준'; $('st1').title = '네이버 블로그 통계 ' + mdLabel(B.end) + '까지'; $('st2').textContent = '매일 8시 45분 수집'; $('st2').title = '';
      const rk = p => { const m = /(\d+)/.exec(p.rk || ''); return m ? +m[1] : null; };
      // 썸네일(2026-12-10 「블로그에는 썸네일을 추가 못시켜?」): 요약 JSON의 img(공식 RSS 대표 사진), 없으면 빈 칸
      const bth = p => '<span class="hm-th" style="--c:#03C75A" aria-hidden="true">' + (p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" ' + IMG_ERR + '>' : '') + '</span>';
      // 새 글 정렬 탭(2026-12-10 「누르면 여러 탭이 있고, 그 탭에 맞게 정렬」): 오른쪽 「○○ 순」을 누르면 탭이 펼쳐짐. 오른쪽 굵은 값 = 고른 기준의 값, 값 없는 글은 맨 아래
      const BS = [['v', '조회 큰 순', p => p.v, p => '조회 ' + fmt(p.v)], ['v7', '최근 7일 큰 순', p => p.v7, p => '7일 ' + fmt(p.v7)], ['kv', '검색 유입 큰 순', p => p.kv, p => p.kv == null ? '–' : '검색어로 ' + fmt(p.kv)], ['rk', '노출 순위 순', p => rk(p), p => rk(p) ? rk(p) + '위' : '–'], ['d', '최신 순', p => p.d, p => '조회 ' + fmt(p.v)]];
      const bsCur = () => BS.find(x => x[0] === BLS.k) || BS[0];
      const postsHtml = () => { const c = bsCur(), asc = c[0] === 'rk', val = c[2];
        return B.posts.slice().sort((a, b) => { const x = val(a), y = val(b); if (x == null || x === '') return y == null || y === '' ? 0 : 1; if (y == null || y === '') return -1; return asc ? x - y : x < y ? 1 : x > y ? -1 : 0; }).map(p => {
        const r = rk(p), when = whenTxt(p.d);
        const m = (p.own ? '' : '<b class="hm-who">홍보단 글</b> · ') + wdDay(p.d) + (p.kw ? ' · 「' + esc(p.kw) + '」 ' + (c[0] === 'rk' ? '' : r ? '<b class="num ' + (r <= 3 ? 'up' : r <= 10 ? '' : 'down') + '">' + r + '위</b>' : '순위 확인 전') : '');
        const rr = c[0] === 'v' ? (p.kv != null ? '목표 검색어로 ' + fmt(p.kv) : '최근 7일 ' + fmt(p.v7)) : '조회 ' + fmt(p.v);
        return hmRow({ tag: 'a', attr: 'href="' + esc(p.u) + '" target="_blank" rel="noopener"', thumb: bth(p), t: esc(p.t), v: c[3](p), vc: c[0] === 'rk' && r ? (r <= 3 ? 'up' : r <= 10 ? '' : 'down') : '', m, r: rr, tip: '게시 ' + when + ' · 조회 ' + fmt(p.v) + ' · 최근 7일 ' + fmt(p.v7) + (p.kv != null ? ' · 목표 검색어로 ' + fmt(p.kv) : '') + (p.rd ? ' · 순위 확인 ' + p.rd : '') });
      }).join(''); };
      const bsTabs = () => '<div class="bl-sort"' + (BLS.open ? '' : ' hidden') + '>' + segBtns('blSort', BS.map(x => [x[0], x[1].replace(/ (큰 )?순$/, '')]), bsCur()[0]) + '</div>';
      const bsBtn = () => '<button type="button" class="bl-sb" id="blSb" aria-expanded="' + BLS.open + '">' + bsCur()[1] + ' <span aria-hidden="true">' + (BLS.open ? '▴' : '▾') + '</span></button>';
      const posts = '';
      const src = pbars(B.src28.map(r => [r[0], r[1], n28 ? r[1] / n28 : 0, '조회 ' + fmt(r[1]), BLOGO[r[0]] ? blg(r[0], BLOGO[r[0]]) : '']));
      const kws = pbars(B.kwTop.map(r => [r[0], r[1], B.kwTop[0][1] ? r[1] / B.kwTop[0][1] : 0, '조회 ' + fmt(r[1])])).replace(/<b class="num">[^<]*<\/b>/g, '');
      const old = B.old.map(o => hmRow({ tag: 'a', attr: 'href="' + esc(o.u) + '" target="_blank" rel="noopener"', t: esc(o.t), v: '조회 ' + fmt(o.v), m: dot(o.w) + ' 글', r: '최근 28일' })).join('');
      $('view').innerHTML = '<section class="sec hm">' +
        hmSec2(blg('네이버 블로그', BLOGO.nb, 'lgo-h') + '공식 블로그', mdLabel(B.end) + '까지', cards) +
        hmSec2('새 글', bsBtn(), bsTabs() + '<div class="hm-list" id="blList">' + postsHtml() + '</div><p class="note">조회는 올린 뒤 누적 · 「목표 검색어로」는 그 검색어가 든 검색으로 블로그에 들어온 조회 · 순위는 월요일 확인</p>') +
        hmSec2('들어오는 길', '최근 28일', src) +
        hmSec2('월별 조회', B.mon.length + '달', '<div class="chart"><canvas id="blogMon"></canvas></div>') +
        hmSec2('많이 들어온 검색어', '최근 28일', kws) +
        hmSec2('아직 읽히는 옛 글', '최근 28일', '<div class="hm-list">' + old + '</div><p class="note">새로 고쳐 쓸 소재 후보</p>') + secClose;
      const bsWire = () => {
        $('blSb').onclick = () => { BLS.open = !BLS.open; $('blSb').outerHTML = bsBtn(); $('view').querySelector('.bl-sort').hidden = !BLS.open; bsWire(); };
        $('blSort').querySelectorAll('button').forEach(b => b.onclick = () => { BLS.k = b.dataset.v; $('blList').innerHTML = postsHtml(); $('blSb').outerHTML = bsBtn(); $('view').querySelector('.bl-sort').innerHTML = segBtns('blSort', BS.map(x => [x[0], x[1].replace(/ (큰 )?순$/, '')]), BLS.k); bsWire(); });
      };
      bsWire();
      draw('blogMon', { type: 'line', data: { labels: B.mon.map(r => r[0].slice(2).replace('-', '.')), datasets: [
        { label: '조회', data: B.mon.map(r => r[1]), borderColor: css('--up'), backgroundColor: css('--up'), borderWidth: 2, pointRadius: 2, tension: 0.3 },
        { label: '네이버 검색', data: B.mon.map(r => { const s = B.srcM.find(x => x[0] === r[0]); return s ? s[1] : null; }), borderColor: css('--muted'), backgroundColor: css('--muted'), borderWidth: 2, pointRadius: 2, borderDash: [4, 3], tension: 0.3, spanGaps: true }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'line' } }, tooltip: { callbacks: { label: c => c.dataset.label + ' ' + fmt(c.parsed.y) } } }, scales: { y: { beginAtZero: true, ticks: { callback: v => fmtM(v) } } } } });
    }
  }
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (S.view === 'explore') renderTrend(); }, 150); });

  // 채널별 기록 여부 · 메타 광고(인스타 게시물 홍보) 연결
  const hasRec = (c, i) => !!(D.rec && D.rec[c] && D.rec[c][i]);
  // 광고 캠페인이 일별 리포트가 아니라 「광고 추가 입력」의 합계에서 온 것이면 표시
  const manTag = c => c && c.manual ? ' <span class="tag p-col" title="' + esc(c.manual) + '">합계 입력</span>' : '';
  // 원본 미갱신 기간이면 그 기간 증가분은 0이 아니라 '셀 수 없음'. 마지막 기간은 D.stale(서버 fresh 정보 우선), 그 전 기간은 D.staleIdx
  const staleAt = (c, i) => i === D.dates.length - 1 ? !!(D.stale && D.stale[c]) : !!(D.staleIdx && D.staleIdx[c] && D.staleIdx[c].includes(i));
  // 알림 목록: 데이터가 멈췄거나 새로 안 들어온 것. id에 날짜를 넣어 상황이 바뀌면 다시 새 알림으로 뜬다
  function notices() {
    const out = [], s = Object.keys(D.stale || {}), a = Object.keys(D.acctStale || {}).filter(c => !s.includes(c));
    if (s.length || a.length) {
      const d = (D.stale || {})[s[0]] || (D.acctStale || {})[a[0]];
      out.push({ id: 'stale:' + s.concat(a).join(',') + ':' + d.d1, t: s.concat(a).map(chName).join(' · ') + (s.length ? ' 데이터가 새로 안 들어왔어요' : ' 계정 지표가 멈춰 있어요'),
        b: !s.length ? a.map(chName).join(' · ') + ' 계정 지표가 ' + mdLabel(d.d0) + '부터 ' + mdLabel(d.d1) + '까지 그대로예요. 월요일마다 갱신되는 Supermetrics 탭이 안 돌았을 수 있어요. 게시물 조회는 따로 받아서 영향이 없어요.' : (s.length ? s.map(chName).join(' · ') + ' 게시물 값' : '') + (s.length && a.length ? ', ' : '') + (a.length ? a.map(chName).join(' · ') + ' 계정 지표' : '') + '가 ' + mdLabel(d.d0) + '과 ' + mdLabel(d.d1) + ' 기록에서 똑같아요. 그래서 이 기간에 늘어난 조회는 0으로 치지 않고 합계에서 뺐어요. ' + (s.concat(a).every(isBench) ? '타 대학은 좋아요·댓글을 인스타 API로 매일, 릴스 조회를 Supermetrics 공개 원본으로 월요일에 받아요. 계정이 비공개로 바뀌었거나 API가 막혔는지 확인할게요.' : '스냅샷 시트의 Supermetrics 예약 갱신이 돌았는지 확인해 주세요.') });
    }
    const A = D.ads || {};
    // 스크립트가 잘 돌면 끊긴 날짜는 집행이 없었던 것(노출 있는 날만 받음): 알리지 않음. 예전 응답(ran 없음)은 그대로
    if (A.end && daysBetween(A.end, D.updated) > 14 && !(A.ran && A.ran.ok && daysBetween(A.ran.d, D.updated) <= 2)) {
      const daily = (A.camps || []).filter(c => !c.manual).map(c => c.to).sort().pop() || '';
      out.push({ id: 'gads:' + A.end, t: '구글애즈 스크립트가 ' + (A.ran ? (A.ran.ok ? dot(A.ran.d) + ' 뒤로 안 돌았어요' : dot(A.ran.d) + '에 오류가 났어요') : '돌았는지 확인이 안 돼요'),
        b: '광고 데이터는 ' + dot(daily || A.end) + '까지 있어요. 구글애즈 → 도구 → 스크립트 기록에서 인증 오류를 확인해 주세요.' });
    }
    // 직전 기간 원본 미갱신: 「직전 N일 대비」 비교에서 그 채널을 뺌
    const n = D.dates.length;
    if (n >= 3 && daysBetween(D.dates[n - 3], D.dates[n - 2]) <= OKGAP) {
      const ps = OWN.filter(c => staleAt(c, n - 2));
      if (ps.length) out.push({ id: 'pstale:' + ps.join(',') + ':' + D.dates[n - 2], t: ps.map(chName).join(' · ') + ' 직전 기간 데이터가 멈춰 있었어요',
        b: mdLabel(D.dates[n - 3]) + '과 ' + mdLabel(D.dates[n - 2]) + ' 기록의 ' + ps.map(chName).join(' · ') + ' 값이 모두 같아요. 그래서 「직전 N일 대비」 비교에서 이 채널을 뺐어요. 이번 기간 증가는 그대로 셌어요.' });
    }
    // 늦게 들어온 예전 게시물: 처음 잡힌 누적값이 한 기간 증가로 들어가지 않게 뺌
    const wl = weekPart(OWN, n - 1), late = wl ? wl.late : [];
    if (late.length) out.push({ id: 'late:' + D.updated + ':' + late.length, t: '늦게 들어온 예전 게시물 ' + late.length + '개는 증가 합계에서 뺐어요',
      b: late.slice(0, 3).map(it => chName(it.c) + ' 「' + title(it.n).slice(0, 18) + '」 ' + dot(it.d)).join(' · ') + (late.length > 3 ? ' 외' : '') + ' — 이번 기록에 처음 들어와 지금까지 쌓인 조회가 한꺼번에 잡혀요. 콘텐츠 목록에는 그대로 나와요.' });
    // 보관 후보(2026-11-08 담당자 「알림 버튼에 뜨게」): 최근 1년, 최신순. id는 가장 최근 후보 날짜라 새 후보가 생기면 다시 새 알림으로 뜸
    const AR = D.items.filter(it => it.c === '인스타그램' && it.d >= addDays(D.updated, -365) && archRec(it)).sort((x, y) => x.d < y.d ? 1 : -1);
    window.__archN = AR;
    if (AR.length) {
      const nEnd = AR.filter(it => archRec(it).k === 'end').length, nLow = AR.length - nEnd;
      const rowOf = (it, i) => { const a = archRec(it); return '<div class="ntf-row"><button type="button" class="ntf-arch" data-arch="' + i + '"><span>' + esc(title(it.n)) + '</span><small>' + dot(it.d) + ' · ' + (a.k === 'end' ? '기간 끝남 · ' : '') + '공유 ' + (a.sh * 100).toFixed(2) + '% · 저장 ' + (a.sv * 100).toFixed(2) + '% · 좋아요 ' + a.likes + '</small></button>' + (String(it.u || '').startsWith('https://www.instagram.com/') ? '<a class="ntf-go" href="' + esc(it.u) + '" target="_blank" rel="noopener">인스타 열기</a>' : '') + '</div>'; };
      out.push({ id: 'arch:' + AR[0].d, cls: 'ntf-archn', t: '인스타 보관 후보 ' + AR.length + '개',
        b: [nEnd ? '기간이 끝났을 이벤트·공지 ' + nEnd + '개' : '', nLow ? '도달·공유·저장·좋아요가 모두 낮은 게시물 ' + nLow + '개' : ''].filter(Boolean).join(', ') + '예요. 「인스타 열기」로 게시물을 열어 ··· 메뉴에서 보관하면, 다음 기록 때 이 목록에서 빠지고 보관함으로 옮겨져요.',
        h: '<button type="button" class="ntf-more" data-archmore aria-expanded="false"><span>게시물 ' + AR.length + '개 보기</span><i aria-hidden="true">▾</i></button><div class="ntf-list" hidden>' + AR.map(rowOf).join('') + '</div>' });
    }
    // 화면에서 뺀 설정 안내(원칙 9): 빈 「채널 목표」·「전략 기록」·「광고 계획」 탭, 타 대학 팔로워 자료
    // 「월 목표가 아직 없어요」 알림은 2026-11-08 뺌(목표는 KPI 7개만)
    if (!(D.strat || []).some(s => s.from && s.what)) out.push({ id: 'setup:strat', t: '채점할 전략 기록이 없어요', b: '「전략 기록」 탭에 시작일 · 종료일 · 채널 · 분류 · 형식 · 제목 키워드 · 시도 내용을 한 줄씩 적으면, 그 기간 게시물이 평소보다 나아졌는지 채점해요. 예) 2026-10-14 · 2026-11-30 · 인스타 · 학과 소개 · 릴스 · 비움 · 학과 소개를 릴스로 주 1회' });
    if (A.camps && A.camps.length && !(A.plans || []).some(p => p.n)) out.push({ id: 'setup:plan', t: '광고 계획 탭이 비어 있어요', b: '스냅샷 시트 「광고 계획」 탭에 캠페인 이름 · 시작일 · 종료일 · 예산 · 목표 · 메모를 적으면 광고 화면에 예산을 얼마나 썼는지 · 기간이 얼마나 지났는지 · 클릭률이 나와요. 캠페인 이름은 구글애즈 이름의 일부만 적어도 돼요.' });
    if (benchNames().length && !['인스타그램'].concat(benchNames()).some(ch => folAt(ch, D.updated))) out.push({ id: 'setup:benchfol', t: '타 대학 팔로워 비교는 준비 중이에요', b: '타 대학 팔로워 수는 「타대학 일별」 탭에 쌓이고 있어요. 보드 업데이트를 배포하면 팔로워당 반응 · 팔로워 증가가 타 대학 탭에 나와요.' });
    // 메타 광고 중 연결된 게시물이 없는 지출 캠페인(캡션 매칭 실패일 수 있음)
    const um = (A.meta || []).filter(c => c.spend > 0 && !(c.posts || []).length && /^(?:Instagram (?:게시물|post)|게시물):/i.test(c.n || ''));
    if (um.length) out.push({ id: 'meta-unl:' + um.length, t: '게시물 연결 안 된 메타 광고 ' + um.length + '건', b: um.slice(0, 3).map(c => '「' + metaLabel(c.n).slice(0, 20) + '」 ' + won(c.spend)).join(' · ') + ' — 캡션이 바뀌었거나 수집 기간 밖이라 게시물을 못 찾았어요. 그 게시물은 광고 표시 없이 평소 계산에 들어가 있을 수 있어요. 「광고 매핑」 탭에 연결을 적으면 고쳐져요.' });
    return out;
  }
  const seenGet = () => { try { return JSON.parse(localStorage.getItem('sb-seen') || '[]'); } catch (e) { return []; } };
  function renderBell() {
    const btn = $('bell'), p = $('ntf'); if (!btn || !p) return;
    const N = notices(), seen = seenGet(), k = N.filter(x => !seen.includes(x.id)).length;
    $('bellN').textContent = k; $('bellN').hidden = !k;
    btn.setAttribute('aria-label', '알림 ' + N.length + '개' + (k ? ', 새 알림 ' + k + '개' : ''));
    p.innerHTML = '<div class="ntf-h">알림</div>' + (N.length ? '<ul>' + N.map(x => '<li' + ((seen.includes(x.id) ? '' : 'new') || x.cls ? ' class="' + [seen.includes(x.id) ? '' : 'new', x.cls || ''].filter(Boolean).join(' ') + '"' : '') + '><b>' + esc(x.t) + '</b><p>' + esc(x.b) + '</p>' + (x.h || '') + '</li>').join('') + '</ul>' : '<p class="ntf-e">지금은 확인할 게 없어요. 데이터가 모두 제때 들어오고 있어요.</p>');
    if (btn.__w) return; btn.__w = 1;
    const close = () => { if (p.hidden) return; p.hidden = true; btn.setAttribute('aria-expanded', 'false'); renderBell(); };
    btn.addEventListener('click', e => { e.stopPropagation(); if (!p.hidden) { close(); return; } p.hidden = false; btn.setAttribute('aria-expanded', 'true'); try { localStorage.setItem('sb-seen', JSON.stringify(notices().map(x => x.id))); } catch (er) {} $('bellN').hidden = true; });
    p.addEventListener('click', e => { const mb = e.target.closest('[data-archmore]'); if (mb) { const open = mb.getAttribute('aria-expanded') !== 'true'; mb.setAttribute('aria-expanded', open); mb.nextElementSibling.hidden = !open; mb.querySelector('span').textContent = '게시물 ' + (window.__archN || []).length + '개 ' + (open ? '접기' : '보기'); return; } const b = e.target.closest('[data-arch]'); if (!b) return; const it = (window.__archN || [])[+b.dataset.arch]; close(); if (it) openDetail(it); });
    document.addEventListener('click', e => { if (!p.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !p.hidden) { close(); btn.focus(); } });
  }
  function staleHtml(chs) {
    const s = chs.filter(c => D.stale && D.stale[c]), a = chs.filter(c => D.acctStale && D.acctStale[c]);
    if (!s.length && !a.length) return '';
    const d = (D.stale[s[0]] || D.acctStale[a[0]]);
    return '<div class="callout warn">원본 데이터가 갱신되지 않은 채널이 있어요: ' +
      (s.length ? '<b>' + s.map(chName).join(' · ') + '</b> 게시물 값' : '') + (s.length && a.length ? ', ' : '') + (a.length ? '<b>' + a.map(chName).join(' · ') + '</b> 계정 지표' : '') +
      '<small>' + mdLabel(d.d0) + ' → ' + mdLabel(d.d1) + ' 두 기록의 값이 모두 같아요. 이 기간 증가는 0이 아니라 셀 수 없어서 합계에서 뺐어요. Supermetrics 예약 갱신을 확인해 주세요.</small></div>';
  }
  const nz = x => String(x || '').replace(/(\.\.\.|…)\s*$/, '').replace(/[\s⠀.]+/g, '');
  // 웹사이트 홍보 캠페인 「[2024-12-17] https://iphak.jj.ac.kr/… 홍보」는 주소 대신 사이트 이름 + 시작일로(2026-10-25, 이름은 짧게)
  const SITE_NM = { 'iphak.jj.ac.kr': '입학처 홈페이지', 'www.jj.ac.kr': '학교 홈페이지', 'jj.ac.kr': '학교 홈페이지' };
  const metaLabel = n => { const w = /^\[(\d{4}-\d{2}-\d{2})\]\s*https?:\/\/([^\/\s]+)\S*\s*(.*)$/.exec(n || ''); if (w) return (SITE_NM[w[2]] || w[2]) + ' ' + (w[3] || '홍보') + ' · ' + w[1].slice(2).replace(/-/g, '.') + ' 시작';
    const m = /^(?:Instagram (?:게시물|post)|게시물):\s*"?([\s\S]*?)"?$/i.exec(n || ''); return (m ? m[1] : n || '').split('\n')[0].replace(/(\.\.\.|…)$/, '').trim() || n; };
  const EXP = window.SNS_EXP || { names: {}, s: {}, depts: [] };
  const expOf = it => it.ex || it.ec || it.exs || ''; // 「E04,E05」 확정 > 분류표 자동 코드(서버 it.ec, 2026-10-24) > 낱말 제안
  function prep() {
    // hong 형식 이름 통일(2026-11-26): 10/12까지는 옛 공개 원본의 「릴스/영상」, 10/13부터는 API의 「릴스」로 들어와 평소·히트율 표·편성 제안이 둘로 갈렸음. 서버 메일(briefUsual_)·매일 분석(ana.js typ)과 같게 한 형식으로 봄
    D.items.forEach(it => { if (it.c === 'hong._.video' && it.t === '릴스/영상') it.t = '릴스'; });
    D.items.forEach(it => { if (it.ex || !(EXP.s)) return; const k = it.c === '유튜브' ? 'yt:' + ytId(it.u) : 'ig:' + igCode(it.u); if (EXP.s[k]) it.exs = EXP.s[k]; });
    if (D.items.some(it => it.L)) { D.coverage = D.coverage || {}; D.coverage['유튜브'] = '2012-01-01'; }
    const igMin = D.items.filter(it => it.c === '인스타그램').map(it => it.d).sort()[0];
    if (igMin && D.coverage && D.coverage['인스타그램'] && igMin < D.coverage['인스타그램']) D.coverage['인스타그램'] = igMin.slice(0, 7) + '-01';
    // 제목을 잘라 저장하면서 반쪽 난 이모지(짝 없는 서로게이트)와 대체 문자 정리
    D.items.forEach(it => { if (typeof it.n === 'string') it.n = it.n.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]|\uFFFD/g, ''); });
    // hong 크레딧은 「🎬by. 인스타아이디」로 적혀 명단(한글 이름) 매칭이 안 됨 → 아이디를 참여자로, 명단에 없으면 역할은 홍보대사
    D.roles = D.roles || {};
    D.items.forEach(it => {
      if (it.c !== 'hong._.video' || (it.w && it.w.length)) return;
      const m = /\bby\.?\s*:?\s*((?:@?[A-Za-z0-9._]{2,30}(?:\s*[,&\/·]\s*|\s+(?=@)))*@?[A-Za-z0-9._]{2,30})/i.exec(it.n || '');
      if (!m) return;
      it.w = [...new Set(m[1].split(/[\s,&\/·]+/).map(x => x.replace(/^@/, '').replace(/\.+$/, '')).filter(x => x.length >= 2))].map(x => '@' + x);
      it.w.forEach(x => { if (!D.roles[x]) D.roles[x] = '홍보대사'; });
    });
    // 「일별 합계」 광고 등 뺀 값(2026-10-30, 서버 I~N열 → r[8..13]): 광고 집행·유튜브 일부 공개·비공개·「태그 수정」 제외 게시물을 뺀 합계.
    // 채널마다 그 값이 처음 있는 날부터 r[2..7]을 「뺀 값 + 첫날 (전체 − 뺀 값)」으로 바꿔 이어 붙임 → 첫날까지의 증가는 전체 기준, 그 뒤 증가는 뺀 값 기준(한 증가에 두 기준이 섞이지 않음).
    // 첫날 뒤에 뺀 값이 빠진 날은 null(셀 수 없음)로 둠 — 전체 값과 섞지 않게
    (() => {
      const by = {};
      (D.daily || []).forEach(r => (by[r[1]] = by[r[1]] || []).push(r));
      Object.values(by).forEach(rs => {
        rs.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
        let off = null;
        rs.forEach(r => {
          const has = r.length >= 14 && r[9] != null;
          if (!off && !has) return;
          if (!off) off = [2, 3, 4, 5, 6, 7].map(j => r[j] != null && r[j + 6] != null ? r[j] - r[j + 6] : null);
          for (let j = 2; j <= 7; j++) { const o = off[j - 2]; r[j] = has && o != null && r[j + 6] != null ? r[j + 6] + o : null; }
        });
      });
    })();
    D.rec = {};
    D.items.forEach(it => { const r = D.rec[it.c] = D.rec[it.c] || D.dates.map(() => false); it.h.forEach((x, i) => { if (x) r[i] = true; }); });
    // 원본 미갱신 감지: 두 기록에 모두 있는 게시물(5개 이상)의 조회·좋아요가 하나도 안 바뀌었으면 원본이 갱신되지 않은 것.
    // 기간마다 따로 본다(직전 기간이 멈춰 있으면 「직전 N일 대비」 비교가 가짜가 됨)
    D.stale = {}; D.staleIdx = {};
    const ni = D.dates.length - 1;
    const moved = (it, i) => it.h[i][0] !== it.h[i - 1][0] || it.h[i][1] !== it.h[i - 1][1] || it.h[i][2] !== it.h[i - 1][2];
    const fresh = (c, i) => D.items.some(it => it.c === c && it.h[i] && !it.h[i - 1] && it.d > D.dates[i - 1]); // 그 기록에 새 게시물이 들어옴
    for (let i = 1; i <= ni; i++) Object.keys(D.rec).forEach(c => {
      if (isBench(c)) return; // 타 대학은 서버가 매일 API로 좋아요·댓글을 받아 값이 그대로면 실제로 안 바뀐 것(2026-11-10 우석대 거짓 알림) — API 실패만 서버 fresh로 판정
      if (!hasRec(c, i) || !hasRec(c, i - 1)) return;
      const both = D.items.filter(it => it.c === c && it.h[i] && it.h[i - 1]);
      if (both.length >= 5 && !both.some(it => moved(it, i)) && !fresh(c, i)) (D.staleIdx[c] = D.staleIdx[c] || []).push(i);
    });
    if (ni >= 1) Object.keys(D.rec).forEach(c => {
      if (isBench(c)) return;
      if (!hasRec(c, ni) || !hasRec(c, ni - 1)) return;
      const both = D.items.filter(it => it.c === c && it.h[ni] && it.h[ni - 1]);
      const changed = both.filter(it => moved(it, ni)).length;
      if (both.length >= 5 && !changed && !fresh(c, ni)) D.stale[c] = { n: both.length, d0: D.dates[ni - 1], d1: D.dates[ni] };
    });
    // 서버가 기록 때 계산한 원본 갱신 정보(fresh: {채널: {changed, total, latest, prev, d}})가 있으면 그것을 우선
    if (D.fresh && typeof D.fresh === 'object') Object.entries(D.fresh).forEach(([c, f]) => {
      if (!f || f.total == null) return;
      if (f.prev && D.dates.indexOf(f.prev) < 0) return; // 비교 상대가 지워진 임시 기록(화~일)이면 남아 있는 직전 기록과 직접 비교한 결과를 씀
      if (f.total >= 5 && !f.changed && !f.hidden && !f.api) D.stale[c] = { n: f.total, d0: f.prev || D.dates[ni - 1], d1: f.d || D.dates[ni] };
      else delete D.stale[c];
    });
    D.acctStale = {};
    const byCh = {};
    (D.acct || []).forEach(x => (byCh[x.ch] = byCh[x.ch] || []).push(x));
    Object.entries(byCh).forEach(([c, a]) => { a.sort((x, y) => x.d < y.d ? -1 : 1); const q = a[a.length - 1]; let i = a.length - 1; while (i > 0 && JSON.stringify(a[i - 1].m) === JSON.stringify(q.m)) i--; if (daysBetween(a[i].d, q.d) >= 8) D.acctStale[c] = { d0: a[i].d, d1: q.d }; }); // 원본 탭은 월요일에 갱신돼 주중엔 같은 게 정상: 8일 넘게 같을 때만 멈춤
    const M = (D.ads && D.ads.meta) || [];
    // 메타 광고비는 원화로 통일: 달러 계정(수동 탭·광고 추가 입력·달러 광고 계정)은 고정 환율로 환산하고 원래 달러는 c.usd에 남김
    const FX = (D.ads && D.ads.fx) || KRW_PER_USD;
    M.forEach(c => {
      if (c.cur === 'KRW' || c.usd !== undefined) return;
      if (c.api && c.imp > 0 && c.spend / c.imp * 1000 > 100) { c.cur = 'KRW'; return; } // 통화 표시만 USD인 원화 값(1천 회당 100달러 넘는 캠페인은 없음, 2026-10-25)
      const w = v => v == null ? v : Math.round(v * FX);
      c.usd = c.spend; c.spend = w(c.spend); c.budget = w(c.budget);
      if (c.mo) c.mo = c.mo.map(([k, s, i]) => [k, w(s || 0), i]);
      if (c.dy) c.dy = c.dy.map(([k, s, i, l]) => [k, w(s || 0), i, l]);
      if (c.bx) ['age', 'place'].forEach(k => { c.bx[k] = (c.bx[k] || []).map(([g, s, i, l, p]) => [g, w(s || 0), i, l, p]); }); // 연령·게재 위치 지출도 원으로(2026-12-06)
    });
    const ig = D.items.filter(it => it.c === '인스타그램').map(it => [it, nz(it.n)]);
    M.forEach(c => {
      c.posts = [];
      // 메타 내보내기 이름: 「Instagram 게시물: 캡션…」 · 「Instagram post: 캡션…」 · 「게시물: "캡션"」
      const m = /^(?:Instagram (?:게시물|post)|게시물):\s*"?([\s\S]*?)"?$/i.exec(c.n || ''); if (!m) return;
      const key = nz(m[1]).slice(0, 30); if (key.length < 8) return;
      const end = /^\d{4}-\d{2}-\d{2}$/.test(c.end) ? c.end : '9999-12-31';
      const hits = ig.filter(([it, n]) => n.length >= 8 && it.d <= end && n.startsWith(key.slice(0, Math.min(key.length, n.length)))).map(x => x[0]);
      // 캡션 앞부분이 같은 시리즈 게시물이면 캠페인 종료일 직전에 올린 게시물 하나만
      const pick = hits.length > 1 ? [hits.sort((a, b) => a.d < b.d ? 1 : -1)[0]] : hits;
      pick.forEach(it => {
        c.posts.push(it);
        it.ad = it.ad || { s: '확인', k: [] };
        it.ad.mk = it.ad.mk || [];
        if (!it.ad.mk.includes(c.n)) it.ad.mk.push(c.n);
      });
    });
    // 서버가 「광고 매핑」 탭으로 붙인 메타 캠페인(트래픽 광고 등)도 캠페인별 게시물에 넣음
    D.items.forEach(it => { if (it.ad && it.ad.mk) it.ad.mk.forEach(n => M.filter(c => c.n === n).forEach(c => { if (!c.posts.includes(it)) c.posts.push(it); })); });
    M.forEach(c => c.posts.sort((a, b) => (val(b, 0) || 0) - (val(a, 0) || 0)));
    // 비공개·중복 업로드로 보이는 유튜브 영상: 올린 지 14일이 넘었는데 조회 20 이하 → 평소 계산·판정에서 빼고 「비공개로 보임」 표시
    // 전체 기간 값(L)이 없는 예전 영상은 수집 시작 뒤 조회만 있어 원래 작으므로 제외
    D.items.forEach(it => { if (it.c === '유튜브' && (it.L || it.d >= D.dates[0]) && daysBetween(it.d, D.updated) > AGE_MIN) { const v = val(it, 0); if (v != null && v <= 20) it.hid = 1; } });
    // 광고 의심: 광고 표시가 없는 유튜브 영상 중 평소의 3배 이상인데 좋아요율이 같은 형식 중간값의 1/4 미만이고 최근 기록 사이 조회가 거의 그대로(1% 미만)
    // 표시만 붙이고 계산에서는 빼지 않는다(광고 매핑 탭에서 확인되면 그때 광고로 빠짐)
    const LR = {};
    const lrMed = it => { if (!(it.t in LR)) { const a = D.items.filter(x => x.c === '유튜브' && x.t === it.t && !x.ad && !x.hid && x.d >= addDays(D.updated, -365)).map(likeRate).filter(v => v != null); LR[it.t] = a.length >= BASE_T_MIN ? median(a) : null; } return LR[it.t]; };
    D.items.forEach(it => {
      if (it.c !== '유튜브' || it.ad || it.hid || young(it)) return;
      const r = ratio(it), lr = likeRate(it), md = lrMed(it);
      if (r == null || r < 3 || lr == null || !md || lr >= md / 4) return;
      const ix = it.h.map((x, i) => x && x[0] != null ? i : -1).filter(i => i >= 0);
      if (ix.length < 2) return;
      const a = it.h[ix[ix.length - 2]][0], b = it.h[ix[ix.length - 1]][0];
      if (!(b > 0) || (b - a) / b >= 0.01) return;
      it.sus = '광고 표시는 없지만 광고 조회로 보여요 · 좋아요율 ' + pctA(lr) + '(같은 형식 중간값 ' + pctA(md) + '의 1/' + Math.round(md / Math.max(lr, 1e-9)) + ') · ' + md2(D.dates[ix[ix.length - 2]]) + ' → ' + md2(D.dates[ix[ix.length - 1]]) + ' 조회 +' + fmt(b - a) + ' · 계산에는 그대로 넣었어요';
    });
  }
  function boot(data) {
    RAW = JSON.stringify(data); D = arcCut(data);
    prep();
    if (TD.d) tdLive(TD.d);
    const sv = load(); if (sv) Object.assign(S, sv);
    // 2026-12-13 담당자 「응」(광고 포함 기본 켜짐): 예전 기기 저장본의 ads:false는 한 번 켜짐으로 바꿈(adsV 없는 저장본만, 그 뒤 끄면 그대로 기억)
    if (!sv || sv.adsV !== 1) S.ads = true;
    if (S.view === 'hall') S.view = 'explore'; // 역대는 콘텐츠로 합침(2026-12-03)
    if (!VIEWS.some(v => v[0] === S.view)) S.view = 'brief';
    buildChrome(); render();
    // 2026-12-04 담당자 「블로그는 아직도 누르면 로딩이 되네」: 기기 저장본(viewBlog)은 그 기기에서 두 번째로 열 때부터만 먹음 → 보드를 열고 3초 뒤 블로그 데이터를 미리 받아 둠(처음 쓰는 기기·저장이 안 남는 앱 안 브라우저도 누르면 바로)
    setTimeout(() => { if (!PART.blog) loadPart('blog').then(B => { if (B && B.posts) cacheBlogPut(B); }); }, 3000);
    const rer = () => { render(); };
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rer); } catch (e) {}
    new MutationObserver(rer).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  // 로딩: 기다리는 동안 안내, 30초 넘으면 다시 시도 버튼(늦게 도착하면 그대로 그림). 차트 라이브러리 실패와 데이터 실패를 구분
  let booted = false, slowT = null;
  const retry = () => { location.reload(); };
  const fail = (why) => {
    if (booted) return;
    $('st1').textContent = why === 'chart' ? '차트 도구를 불러오지 못했어요' : '데이터를 불러오지 못했어요';
    msgView(why === 'chart' ? '차트 도구(Chart.js)를 불러오지 못했어요' : '데이터를 불러오지 못했어요',
      why === 'chart' ? '학교 네트워크에서 외부 스크립트(cdn.jsdelivr.net)가 막혔을 수 있어요. 다른 네트워크에서 열거나 잠시 후 다시 시도해 주세요.' : why === 'slow' ? '데이터 응답이 30초 넘게 오지 않아요. 보통 15초 안팎 걸려요. 계속 기다리거나 다시 시도해 주세요.' : 'Apps Script 웹앱 응답에 문제가 있어요. 잠시 후 다시 시도해 주세요.',
      ['다시 시도', retry]);
  };
  // 접속 키(2026-10-18): 사람별 링크 …/#k=<키>로 한 번 열면 이 기기에 저장. 키가 없거나 막히면 데이터를 받지 않고 키 입력 화면
  const KEY_STORE = 'sb-key';
  const keyOf = t => { const m = /(?:^|[#?&])k=([A-Za-z0-9]{16,64})/.exec(t || ''); return m ? m[1] : /^[A-Za-z0-9]{16,64}$/.test(String(t || '').trim()) ? String(t).trim() : ''; };
  let KEY = keyOf(location.hash) || keyOf(location.search);
  if (KEY) { try { localStorage.setItem(KEY_STORE, KEY); } catch (e) {} try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  else { try { KEY = localStorage.getItem(KEY_STORE) || ''; } catch (e) {} }
  const gate = msg => {
    clearTimeout(slowT); $('st1').textContent = '접속 키가 필요해요';
    $('view').innerHTML = '<section class="sec"><div class="wait gate"><b>' + esc(msg) + '</b><br>담당자에게 받은 접속 링크로 열거나, 링크·키를 아래에 붙여 넣어 주세요.<form id="keyF" class="gate-f"><input class="inp" id="keyIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="접속 링크 또는 키" aria-label="접속 링크 또는 키"><button type="submit" class="btn pri">열기</button></form><small id="keyE" class="mu"></small></div></section>';
    $('keyF').addEventListener('submit', ev => {
      ev.preventDefault(); const k = keyOf($('keyIn').value);
      if (!k) { $('keyE').textContent = '링크나 키 모양이 아니에요. 받은 그대로 붙여 넣어 주세요.'; return; }
      try { localStorage.setItem(KEY_STORE, k); } catch (e) {}
      location.replace(location.pathname + '#k=' + k); location.reload();
    });
  };
  const start = d => {
    if (booted) return; clearTimeout(slowT);
    if (d && d.error === 'auth') { try { localStorage.removeItem(KEY_STORE); } catch (e) {} gate(KEY ? '이 접속 키는 막혔거나 맞지 않아요' : '접속 키가 필요해요'); return; }
    if (!window.Chart) { fail('chart'); return; } try { booted = true; boot(d); } catch (e) { booted = false; console.error(e); fail(); }
  };
  // 2026-10-26 「로딩 속도 개선」: 마지막으로 받은 전체 기록을 이 기기(IndexedDB)에 두고 먼저 그린 뒤, 서버 응답이 새 기록이면 바꿈(swapMain)
  // 저장은 prep()이 고치기 전 원본(JSON 문자열)으로. 키가 바뀌었거나 7일 넘은 저장본은 안 씀, 키가 막히면 지움
  const IDB = (mode, fn) => new Promise((res, rej) => { try { const o = indexedDB.open('sb-cache', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv');
    o.onsuccess = () => { const db = o.result, tx = db.transaction('kv', mode), r = fn(tx.objectStore('kv')); tx.oncomplete = () => { db.close(); res(r && r.result); }; tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); }; }; o.onerror = () => rej(o.error); } catch (e) { rej(e); } });
  const cacheGet = () => IDB('readonly', st => st.get('main')).catch(() => null);
  const cachePut = txt => IDB('readwrite', st => st.put({ k: KEY, at: Date.now(), d: txt }, 'main')).catch(() => {});
  const cacheDel = () => IDB('readwrite', st => st.delete('main')).catch(() => {});
  // 오늘 칸도 저장(2026-11-07 「새로고침하면 로딩 시간이 너무 길어」): 서버 캐시가 10분 지나면 part=today가 22초쯤 걸림 → 오늘 받은 값을 먼저 그리고 새 값으로 바꿈. 시각 버튼에 받은 시각이 보임
  const cacheTodayPut = d => IDB('readwrite', st => st.put({ k: KEY, d }, 'today')).catch(() => {});
  const cacheTodayGet = () => IDB('readonly', st => st.get('today')).catch(() => null);
  let fromCache = false;
  const startNet = d => {
    if (d && d.error === 'auth') { cacheDel(); if (fromCache) { try { localStorage.removeItem(KEY_STORE); } catch (e) {} location.reload(); return; } }
    if (d && !d.error && d.items) cachePut(JSON.stringify(d));
    if (booted && fromCache) { mainAt = Date.now(); if (d && !d.error && d.items && d.built && d.built !== D.built) { mainNext = d; swapMain(); } return; }
    start(d);
  };
  msgView('데이터를 불러오는 중이에요', '처음 한 번은 몇 초 걸려요. 다음부터는 이 기기에 저장해 둔 기록을 먼저 보여 주고 새 기록으로 바꿔요.');
  slowT = setTimeout(() => fail('slow'), 30000);
  const kstToday = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  if (window.SNS_API_URL) cacheTodayGet().then(t => { if (!TD.d && t && t.k === KEY && t.d && t.d.today === kstToday) TD.d = t.d; if (booted && TD.d) { tdLive(TD.d); paintToday(); } return cacheGet(); }).then(v => {
    if (booted || !v || v.k !== KEY || !v.d || Date.now() - v.at > 7 * 864e5) return;
    let d = null; try { d = JSON.parse(v.d); } catch (e) { return; }
    fromCache = true; start(d); if (!booted) fromCache = false;
  });
  // 키가 없어도 한 번은 요청(서버가 키를 요구할 때만 입력 화면)
  if (window.SNS_API_URL) {
    window.__sbData = startNet;
    const sc = document.createElement('script'); sc.src = window.SNS_API_URL + '?callback=__sbData' + (KEY ? '&key=' + encodeURIComponent(KEY) : '') + '&t=' + Date.now(); sc.onerror = () => { clearTimeout(slowT); fail(); }; document.body.appendChild(sc);
    if (KEY) loadToday(false);
  } else {
    fetch('./data.json', { cache: 'no-store' }).then(r => r.json()).then(start).catch(e => { console.error(e); clearTimeout(slowT); fail(); });
  }
})();
