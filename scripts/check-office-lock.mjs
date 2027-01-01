// 오피스 잠금·복호화 로컬 검증 — jsdom 으로 docs/office 를 그대로 띄운다
//   OFFICE_PASSWORD=<오피스 비밀번호> node scripts/check-office-lock.mjs
// 검사: 첫 화면 잠금 → 틀린 비밀번호 차단 → 맞는 비밀번호로 복호화 → 10팀·방 13·봇 3·정산 -157,173원(지출 310,400) 렌더 → 📚 서재 하위 탭(전체+shelf) 동적 필터
//      → sessionStorage 키 보관(비밀번호 원문 미저장) → 새로고침 시 자동 해제
// 비밀번호는 코드에 두지 않고 환경변수로만 받는다.
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { JSDOM } from 'jsdom';

const PW = process.env.OFFICE_PASSWORD || '';
if (!PW) { console.error('OFFICE_PASSWORD 환경변수에 오피스 비밀번호를 넘겨 주세요.'); process.exit(1); }
const DIR = new URL('../docs/office/', import.meta.url);
const html = readFileSync(new URL('index.html', DIR), 'utf8');
const appjs = readFileSync(new URL('app.js', DIR), 'utf8');
const enc = readFileSync(new URL('data.enc.json', DIR), 'utf8');

const dom = new JSDOM(html, { url: 'https://example.test/office/', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;
Object.defineProperty(window, 'crypto', { value: webcrypto, configurable: true });
window.TextEncoder = TextEncoder;
window.TextDecoder = TextDecoder;
window.fetch = async (url) => {
  const u = String(url);
  if (u.includes('data.enc.json')) return { ok: true, status: 200, jsonasync: 1, json: async () => JSON.parse(enc) };
  if (u.includes('data.json')) return { ok: false, status: 404, json: async () => ({}) };
  throw new Error('unexpected fetch ' + u);
};

const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (cond, label, extra = '') => {
  console.log((cond ? '✔' : '✖') + ' ' + label + (extra ? ' — ' + extra : ''));
  if (!cond) fails++;
};

window.eval(appjs);
await wait(120);

const body = window.document.body;
const lock = window.document.getElementById('lockScreen');
ok(body.classList.contains('locked'), '첫 화면이 잠금 상태');
ok(!lock.classList.contains('hidden'), '잠금 화면 표시');
ok(window.document.getElementById('headline').textContent.trim() === '불러오는 중…', '잠금 전에는 데이터가 렌더되지 않음');

// 틀린 비밀번호
const form = window.document.getElementById('lockForm');
const pw = window.document.getElementById('lockPw');
pw.value = '000000';
form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
await wait(900);
ok(body.classList.contains('locked'), '틀린 비밀번호 → 잠금 유지');
ok(/맞지 않습니다/.test(window.document.getElementById('lockMsg').textContent), '틀린 비밀번호 안내 문구', window.document.getElementById('lockMsg').textContent);
ok(window.sessionStorage.getItem('darakbang.office.key') === null, '틀린 비밀번호로는 키가 저장되지 않음');

// 맞는 비밀번호
pw.value = PW;
form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
await wait(1600);
ok(!body.classList.contains('locked'), '맞는 비밀번호 입력 → 잠금 해제');
ok(lock.classList.contains('hidden'), '잠금 화면 숨김');
// ── 표시 제목 = 지수언니 오피스 ──
ok(window.document.title === '지수언니 오피스 — 실시간 현황판', '<title> = 지수언니 오피스 — 실시간 현황판', window.document.title);
ok(lock.querySelector('h1').textContent.trim() === '지수언니 오피스', '잠금 화면 제목 = 지수언니 오피스', lock.querySelector('h1').textContent.trim());
ok(window.document.querySelector('.brand b').textContent.trim() === '지수언니 오피스', '상단 헤더 제목 = 지수언니 오피스', window.document.querySelector('.brand b').textContent.trim());
ok(!/3층 다락방 AI 오피스/.test(html), '정적 HTML에 옛 오피스 제목 없음');
const headline = window.document.getElementById('headline').textContent;
ok(/X .*팔로워/.test(headline) && headline.includes('다락방 웹'), '헤드라인에 X·다락방 웹 실측 반영', headline.slice(0, 60));
const chips = [...window.document.querySelectorAll('#roomChips .chip')].map((c) => c.textContent);
const teams = chips.slice(4); // 첫 4개는 부서 전체·대표 지휘실·대회의실·라운지 칩
ok(teams.length === 10, '팀 10개 칩 렌더', String(teams.length));
ok(!chips.some((t) => /네이버|조예언니|팝콘언니/.test(t)), '삭제한 블로그 3팀 칩 없음', chips.join(' | '));
ok(teams.every((t) => t.trim().length > 2), '팀 칩 모두 이름 표시');
ok(window.document.getElementById('detailHint').textContent.includes('10팀'), '부서 상세 "전체 10팀"', window.document.getElementById('detailHint').textContent);
ok(window.document.getElementById('heroBadge').textContent === '봇 3명', '대표실 봇 3명 배지', window.document.getElementById('heroBadge').textContent);
ok(window.document.getElementById('mapStat').textContent === '방 13 · 봇 3', '맵 통계 방 13 · 봇 3', window.document.getElementById('mapStat').textContent);
const keys = Object.keys(window.sessionStorage);
ok(keys.includes('darakbang.office.key'), 'sessionStorage 에 키 보관', keys.join(','));
ok(!JSON.stringify(window.sessionStorage).includes(PW), 'sessionStorage 에 비밀번호 원문 없음');

// 정산팀 상세 — -157,173원(지출 310,400) 표시
window.document.querySelector('[data-deptrow="settlement"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
const detail = window.document.getElementById('detailBody').innerHTML;
ok(detail.includes('정산팀') || detail.includes('-157,173'), '정산팀 상세 열림');
window.document.querySelector('[data-roomchip="dept"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
const rows = [...window.document.querySelectorAll('[data-deptrow]')];
ok(rows.length === 10, '부서 상세 행 10개 렌더', String(rows.length));
for (const row of rows) {
  const id = row.getAttribute('data-deptrow');
  window.document.querySelector('[data-roomchip="dept"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(60);
  const again = window.document.querySelector('[data-deptrow="' + id + '"]');
  again.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(60);
  const html2 = window.document.getElementById('detailBody').innerHTML;
  // 신설 3팀의 이름은 공개 README·스크립트에 적지 않고 상세 카드(진행률·노트)가 열리는지만 확인한다
  ok(html2.includes('진행률'), id + ' 상세 열림');
}
// 앨범 팀 상세 — 진행률 55%·라이브 링크
window.document.querySelector('[data-roomchip="dept"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
window.document.querySelector('[data-deptrow="album"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
ok(window.document.getElementById('detailBody').innerHTML.includes('55%'), '앨범 팀 상세에 진행률 55%', '');
ok(window.document.getElementById('detailBody').innerHTML.includes('album-scanner'), '앨범 팀 상세에 라이브 링크', '');
// 회의실 탭 — 📚 서재 칩으로 room: ideas 내용 열기
window.document.querySelector('.tab[data-tab="meet"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
const shelfChip = window.document.querySelector('[data-mroom="ideas"]');
ok(!!shelfChip && shelfChip.textContent.includes('서재'), '회의실 탭에 📚 서재 칩', shelfChip ? shelfChip.textContent : '');
if (shelfChip) {
  shelfChip.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(60);
}
ok((window.document.getElementById('feed').textContent || '').includes('서재'), '📚 서재 내용 표시');
const shelfTabs = [...window.document.querySelectorAll('#shelfTabs .chip')].map((c) => c.textContent);
ok(shelfTabs.length >= 3 && shelfTabs[0] === '전체', '서재 하위 탭 동적 생성(전체+ shelfLabel)', shelfTabs.join(' | '));
const allCards = window.document.querySelectorAll('#feed .shelfmsg').length;
ok(allCards > 0, '서재 전자책형 카드 렌더', String(allCards));
if (shelfTabs.length > 1) {
  const shelfChips = [...window.document.querySelectorAll('#shelfTabs .chip')];
  shelfChips[1].dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(60);
  const filtered = window.document.querySelectorAll('#feed .shelfmsg').length;
  ok(filtered > 0 && filtered < allCards, '서재 하위 탭 필터 동작', filtered + '/' + allCards);
  window.document.querySelector('[data-mroom="hall"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(60);
  const shelfBox = window.document.getElementById('shelfTabs');
  ok(!shelfBox || shelfBox.style.display === 'none', '다른 방에서는 서재 하위 탭 숨김', shelfBox ? shelfBox.style.display : 'none');
  const shelfChip2 = window.document.querySelector('[data-mroom="ideas"]');
  if (shelfChip2) shelfChip2.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(60);
}
// ── 클레이 최종 디오라마 · 방 바로가기 ──
const clayView = window.document.getElementById('clayView');
const pixelView = window.document.getElementById('pixelView');
const zoneBar = window.document.getElementById('zoneBar');
const clayImg = window.document.getElementById('clayImg');
ok(!clayView.classList.contains('hidden') && pixelView.classList.contains('hidden'), '기본 보기 = 🧱 클레이');
ok(clayImg.getAttribute('src') === './clay-map-final.webp', '클레이 디오라마 = 최종 완성본 clay-map-final.webp', clayImg.getAttribute('src'));
ok(clayImg.getAttribute('width') === '895' && clayImg.getAttribute('height') === '1120', '디오라마 이미지 규격 895×1120');
const zoneBadges = [...zoneBar.querySelectorAll('.zbtn')];
ok(zoneBadges.length === 4, '방 바로가기 칩 4개', zoneBadges.map((b) => b.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
ok(clayView.contains(zoneBar), '방 칩 그룹(#zoneBar)이 디오라마(#clayView) 안에 얹힘');
ok(!/\.zonebar\{/.test(html), '상단 중복 방 바(.zonebar) 제거됨');
const zoneCss = (html.match(/\.zonepins\{[^}]*\}/) || [''])[0];
ok(zoneCss && /position\s*:\s*absolute/.test(zoneCss) && /inset\s*:\s*0/.test(zoneCss) && /pointer-events\s*:\s*none/.test(zoneCss), '.zonepins 는 디오라마 위 절대 배치 오버레이');
const zbtnCss = (html.match(/\.zbtn\{[^}]*\}/) || [''])[0];
ok(zbtnCss && /position\s*:\s*absolute/.test(zbtnCss) && /translate\(-50%\s*,\s*-50%\)/.test(zbtnCss), '.zbtn 는 절대 배치 + 중앙 정렬(translate -50%,-50%)');
const pinCss = {};
for (const k of ['ceo', 'meet', 'dept', 'lounge']) {
  const m = html.match(new RegExp('\\.zbtn\\.z-' + k + '\\{([^}]*)\\}'));
  const body = m ? m[1] : '';
  const l = /left\s*:\s*([\d.]+)%/.exec(body);
  const t = /top\s*:\s*([\d.]+)%/.exec(body);
  pinCss[k] = l && t ? [Number(l[1]), Number(t[1])] : null;
}
ok(Object.values(pinCss).every((p) => p && p[0] >= 0 && p[0] <= 100 && p[1] >= 0 && p[1] <= 100), '4개 칩 좌표(left%/top%) 가 디오라마 안(0~100%)', JSON.stringify(pinCss));
ok(zoneBadges.every((b, i) => b.classList.contains('z-' + ['ceo', 'meet', 'dept', 'lounge'][i])), '칩 순서 = 대표실·회의실·부서·라운지 + 위치 클래스');
ok(pinCss.ceo && pinCss.ceo[1] < 25 && pinCss.meet && pinCss.meet[0] < 40 && pinCss.meet[1] >= 35 && pinCss.meet[1] <= 50 && pinCss.dept && pinCss.dept[0] > 60 && pinCss.dept[1] >= 35 && pinCss.dept[1] <= 50 && pinCss.lounge && pinCss.lounge[1] >= 75, '각 칩이 맡은 방 바로 위·앞 여백에 배치(대표실 상단·회의실 좌측·부서 우측·라운지 하단)');
ok(window.document.querySelectorAll('#clayView .citem, #clayView .hot, #clayView .clay-layer').length === 0, '#clayView 안에 얹는 소품·오버레이 0개');
ok(window.document.querySelectorAll('#clayView img').length === 1 && window.document.querySelectorAll('#clayView .zbtn').length === 4 && clayView.children.length === 2, '#clayView 자식 = 완성본 이미지 1장 + 방 칩 그룹(set 4개) 뿐');
ok(!window.document.getElementById('clayLayer') && !window.document.getElementById('decorToggle') && !window.document.getElementById('decorPanel'), '소품 오버레이 레이어·꾸미기 버튼 제거');
ok(window.document.querySelectorAll('[data-clay],[data-clayact],[data-decor-toggle]').length === 0, '소품 트레이·꾸미기 조작 버튼 없음');
const zoneText = zoneBadges.map((b) => b.textContent).join(' ');
ok(/대표 지휘실/.test(zoneText) && /대회의실/.test(zoneText) && /부서 10팀/.test(zoneText) && /라운지/.test(zoneText) && /서재/.test(zoneText), '방 배지 라벨 4곳');
ok(!window.document.getElementById('hotAp').classList.contains('hidden') && window.document.getElementById('hotAp').textContent.trim() === '1', '대표실 결재 배지 수 표시', window.document.getElementById('hotAp').textContent);

const zoneBtn = (room) => zoneBadges.find((b) => b.getAttribute('data-room') === room);
zoneBtn('meet').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(40);
ok(window.document.getElementById('detailTitle').textContent.includes('대회의실'), '방 배지 클릭 → 대회의실 상세');
zoneBtn('ceo').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(40);
ok(window.document.getElementById('detailTitle').textContent.includes('대표 결재함'), '방 배지 클릭 → 대표 지휘실');
zoneBtn('dept').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(40);
ok(window.document.getElementById('detailHint').textContent === '전체 10팀', '방 배지 클릭 → 부서 10팀');
zoneBtn('lounge').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(40);
ok(window.document.getElementById('detailTitle').textContent.includes('라운지') && window.document.getElementById('detailBody').innerHTML.includes('data-goto-meet=\"ideas\"'), '방 배지 클릭 → 라운지(+서재 링크)');

// 보기 전환 · localStorage 기억
window.document.querySelector('#viewSeg [data-view="pixel"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(clayView.classList.contains('hidden') && !pixelView.classList.contains('hidden') && zoneBar.classList.contains('hidden'), '🕹️ 기본 전환 → 기존 맵 유지·방 배지 숨김');
ok(window.localStorage.getItem('office_clay_view_v1') === 'pixel', '보기 선택 localStorage 저장');
window.document.querySelector('#viewSeg [data-view="clay"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(!clayView.classList.contains('hidden') && !zoneBar.classList.contains('hidden') && window.document.querySelectorAll('#clayView .citem').length === 0, '🧱 클레이 전환 복귀 — 겹침 0');
ok(clayView.children.length === 2 && clayView.querySelectorAll('.zbtn').length === 4, '🧱 클레이 전환 복귀 — 방 칩 4개 그대로');

// 오늘의 처리 타임라인
const tlItems = [...window.document.querySelectorAll('#quickBody .tl-item')];
ok(tlItems.length > 0, '🗓️ 오늘의 처리 타임라인 렌더', String(tlItems.length));
const tlTimes = tlItems.map((li) => li.querySelector('time').textContent.trim());
ok(tlTimes.every((t, i) => i === 0 || tlTimes[i - 1].localeCompare(t) <= 0), '시간순 정렬', tlTimes.join(' → '));
ok(window.document.getElementById('quickCnt').textContent === tlItems.length + '건', '타임라인 건수 표시', window.document.getElementById('quickCnt').textContent);
const longCard = tlItems.find((li) => li.querySelector('.tl-more'));
if (longCard) {
  longCard.querySelector('.tl-card').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await wait(20);
  ok(longCard.classList.contains('open'), '타임라인 카드 펼치기');
}

const statsText = (() => {
  window.document.querySelector('.tab[data-tab="stats"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  return window.document.getElementById('revList').textContent + window.document.getElementById('chanGrid').textContent;
})();
ok(statsText.includes('-157,173') && statsText.includes('310,400'), '부서현황 탭에 -157,173원·310,400원 표시');

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);

// ── 새로고침(같은 탭) 시나리오: sessionStorage 키 재사용
{
  const storedKey = window.sessionStorage.getItem('darakbang.office.key');
  const dom2 = new JSDOM(html, { url: 'https://example.test/office/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w2 = dom2.window;
  Object.defineProperty(w2, 'crypto', { value: webcrypto, configurable: true });
  w2.TextEncoder = TextEncoder; w2.TextDecoder = TextDecoder;
  w2.fetch = async () => ({ ok: true, status: 200, json: async () => JSON.parse(enc) });
  w2.sessionStorage.setItem('darakbang.office.key', storedKey);
  w2.localStorage.setItem('office_clay_view_v1', 'pixel');
  w2.localStorage.setItem('office_clay_room_v2', JSON.stringify([{ id: 'r1', k: 'hamster', x: 70, y: 40, s: 1, f: 0 }]));
  w2.eval(appjs);
  await wait(1500);
  const reloaded = !w2.document.body.classList.contains('locked');
  console.log((reloaded ? '✔' : '✖') + ' 새로고침 — 저장된 키로 비밀번호 없이 자동 해제');
  const keptPixel = !w2.document.getElementById('pixelView').classList.contains('hidden') && w2.document.querySelector('#viewSeg [data-view="pixel"]').classList.contains('on');
  console.log((keptPixel ? '✔' : '✖') + ' 새로고침 — 저장된 보기(기본) 선택 유지');
  const finalClean = w2.document.querySelectorAll('#clayView .citem, #clayLayer').length === 0 && w2.document.getElementById('clayImg').getAttribute('src') === './clay-map-final.webp';
  console.log((finalClean ? '✔' : '✖') + ' 새로고침 — 옛 꾸미기 저장값이 있어도 최종 디오라마 위에 소품 0개');
  if (!finalClean) fails++;
  const hd = w2.document.getElementById('headline').textContent;
  console.log(((/X .*팔로워/.test(hd) && hd.includes('다락방 웹')) ? '✔' : '✖') + ' 새로고침 후 데이터 렌더');
  if (!reloaded) process.exitCode = 1;
}
process.exit((fails === 0 && !process.exitCode) ? 0 : 1);
