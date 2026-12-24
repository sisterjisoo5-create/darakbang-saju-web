// 오피스 잠금·복호화 로컬 검증 — jsdom 으로 docs/office 를 그대로 띄운다
//   OFFICE_PASSWORD=<오피스 비밀번호> node scripts/check-office-lock.mjs
// 검사: 첫 화면 잠금 → 틀린 비밀번호 차단 → 맞는 비밀번호로 복호화 → 10팀·방 13·봇 3·정산 136,143원 렌더 → 📚 서재 하위 탭(전체+shelf) 동적 필터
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

// 정산팀 상세 — 136,143원 표시
window.document.querySelector('[data-deptrow="settlement"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(60);
const detail = window.document.getElementById('detailBody').innerHTML;
ok(detail.includes('정산팀') || detail.includes('136,143'), '정산팀 상세 열림');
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
// ── 클레이 방(진짜 3D 소품) · 꾸미기 · 타임라인 ──
const clayView = window.document.getElementById('clayView');
const pixelView = window.document.getElementById('pixelView');
const zoneBar = window.document.getElementById('zoneBar');
ok(!clayView.classList.contains('hidden') && pixelView.classList.contains('hidden'), '기본 보기 = 🧱 클레이');
const zoneBadges = [...zoneBar.querySelectorAll('.zbtn')];
ok(zoneBadges.length === 4, '방 바로가기 배지 4개', zoneBadges.map((b) => b.textContent.replace(/\s+/g, ' ').trim()).join(' | '));
ok(zoneBadges.every((b) => !clayView.contains(b)), '방 배지는 디오라마(#clayView) 밖에 있음 — 캐릭터를 가리지 않음');
ok(window.document.querySelectorAll('#clayView .hot, #clayView .zbtn').length === 0, '디오라마 안에 떠 있는 배지 0개');
const zoneText = zoneBadges.map((b) => b.textContent).join(' ');
ok(/대표 지휘실/.test(zoneText) && /대회의실/.test(zoneText) && /부서 10팀/.test(zoneText) && /라운지/.test(zoneText) && /서재/.test(zoneText), '방 배지 라벨 4곳');
ok(/clay-room-empty\.webp/.test(window.document.getElementById('clayImg').getAttribute('src')), '클레이 방 바탕 = clay-room-empty.webp');
ok(!window.document.getElementById('hotAp').classList.contains('hidden') && window.document.getElementById('hotAp').textContent.trim() === '1', '대표실 결재 배지 수 표시', window.document.getElementById('hotAp').textContent);

// 기본 배치 (localStorage 비어 있으면 13개 소품)
const citems = () => [...window.document.querySelectorAll('#clayLayer .citem')];
const kinds = citems().map((el) => el.getAttribute('src').split('/').pop());
ok(citems().length === 13, '기본 배치 소품 13개', String(citems().length));
ok(['cat.webp', 'hamster.webp', 'bunny.webp', 'bear.webp', 'frog.webp', 'puppy.webp', 'tree.webp', 'sofa.webp', 'desk.webp', 'bookshelf.webp', 'table.webp', 'plant.webp'].every((f) => kinds.includes(f)), '기본 배치에 12종 클레이 모두 포함(책상 2개)', [...new Set(kinds)].join(','));
ok(window.localStorage.getItem('office_clay_room_v2') === null, '편집 전에는 기본 배치만 표시(localStorage 미저장)');
const hamsterEl = citems().find((el) => el.getAttribute('src').includes('hamster'));
const sofaEl = citems().find((el) => el.getAttribute('src').includes('sofa'));
ok(!!hamsterEl && !!sofaEl && Number(hamsterEl.style.zIndex) > Number(sofaEl.style.zIndex), '햄찌가 소파보다 앞(z-index) — 소파 위에 앉음');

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
ok(window.document.getElementById('detailTitle').textContent.includes('라운지') && window.document.getElementById('detailBody').innerHTML.includes('data-goto-meet="ideas"'), '방 배지 클릭 → 라운지(+서재 링크)');

// 꾸미기 모드
const decorToggle = window.document.getElementById('decorToggle');
const decorPanel = window.document.getElementById('decorPanel');
ok(decorToggle && !decorToggle.classList.contains('hidden'), '꾸미기 버튼 표시(클레이)');
ok(decorPanel.classList.contains('hidden'), '평소엔 소품 트레이 숨김');
decorToggle.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(30);
ok(!decorPanel.classList.contains('hidden') && decorToggle.textContent.includes('완료'), '꾸미기 켜면 트레이·완료 표시');
ok(clayView.classList.contains('decor-on'), '꾸미기 켜면 소품 선택·드래그 가능(decor-on)');
const trayBtns = [...window.document.querySelectorAll('#decorTray .claybtn')];
ok(trayBtns.length === 12, '진짜 클레이 소품 트레이 12종', String(trayBtns.length));
ok(trayBtns.every((b) => /^\.\/clay\/[a-z]+\.webp$/.test(b.querySelector('img').getAttribute('src'))), '트레이 버튼마다 실제 클레이 webp 이미지');
const trayLabels = trayBtns.map((b) => b.querySelector('.lb').textContent).join(',');
ok(trayLabels === '치즈냥,햄찌,토끼,곰돌이,개구리,강아지,트리,소파,책상,책장,테이블,화분', '트레이 한글 라벨 12종', trayLabels);
window.confirm = () => true;

// 기존 소품 탭 → 선택
const firstEl = citems()[0];
const firstId = firstEl.getAttribute('data-cid');
firstEl.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 0, clientY: 0 }));
window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: 0, clientY: 0 }));
await wait(20);
const selEl = window.document.querySelector('#clayLayer .citem.sel');
ok(!!selEl && selEl.getAttribute('data-cid') === firstId, '기존 소품 탭 → 선택(코랄 점선)');
ok(!window.document.querySelector('[data-clayact="bigger"]').disabled, '선택하면 크기·반전·순서·삭제 버튼 활성');

// 트레이 소품 탭 → 새 복사본 추가
const before = citems().length;
window.document.querySelector('#decorTray [data-clay="hamster"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(30);
ok(citems().length === before + 1, '트레이 소품 탭 → 새 복사본 추가');
const saved1 = JSON.parse(window.localStorage.getItem('office_clay_room_v2') || '[]');
ok(saved1.length === before + 1 && saved1[saved1.length - 1].k === 'hamster', 'localStorage office_clay_room_v2 자동 저장');
const newSel = window.document.querySelector('#clayLayer .citem.sel');
ok(!!newSel && newSel.getAttribute('src').includes('hamster') && Number(newSel.style.zIndex) === before + 1, '새 소품 선택·맨 앞(z-index)');
const selWidth = () => parseFloat(window.document.querySelector('#clayLayer .citem.sel').style.width);
const w0 = selWidth();
window.document.querySelector('[data-clayact="bigger"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(selWidth() > w0, '＋ 크게 버튼');
window.document.querySelector('[data-clayact="smaller"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
window.document.querySelector('[data-clayact="smaller"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(selWidth() < w0, '− 작게 버튼');
window.document.querySelector('[data-clayact="flip"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(/scaleX\(-1\)/.test(window.document.querySelector('#clayLayer .citem.sel').style.transform), '⇄ 좌우 반전');
window.document.querySelector('[data-clayact="flip"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(!/scaleX/.test(window.document.querySelector('#clayLayer .citem.sel').style.transform), '⇄ 다시 누르면 원래 방향');
const selId = window.document.querySelector('#clayLayer .citem.sel').getAttribute('data-cid');
const order = citems().map((el) => el.getAttribute('data-cid'));
window.document.querySelector('[data-clayact="backward"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(citems().map((el) => el.getAttribute('data-cid')).indexOf(selId) === order.indexOf(selId) - 1, '▼ 뒤로 보내기 (z 순서 한 칸 뒤)');
window.document.querySelector('[data-clayact="forward"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(citems().map((el) => el.getAttribute('data-cid')).indexOf(selId) === order.indexOf(selId), '▲ 앞으로 가져오기 (z 순서 복귀)');

// 드래그 — 포인터 이동으로 % 좌표 변경
clayView.getBoundingClientRect = () => ({ left: 0, top: 0, width: 360, height: 450, right: 360, bottom: 450 });
const beforeDrag = JSON.parse(window.localStorage.getItem('office_clay_room_v2')).find((it) => it.id === selId);
const ax = 360 * beforeDrag.x / 100, ay = 450 * beforeDrag.y / 100;
window.document.querySelector('#clayLayer .citem[data-cid="' + selId + '"]').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: ax, clientY: ay }));
window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: ax + 36, clientY: ay - 22.5 }));
window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: ax + 36, clientY: ay - 22.5 }));
await wait(20);
const afterDrag = JSON.parse(window.localStorage.getItem('office_clay_room_v2')).find((it) => it.id === selId);
ok(Math.abs(afterDrag.x - (beforeDrag.x + 10)) < 0.05 && Math.abs(afterDrag.y - (beforeDrag.y - 5)) < 0.05, '드래그 → 좌표(%) 이동·저장', beforeDrag.x.toFixed(2) + ',' + beforeDrag.y.toFixed(2) + ' → ' + afterDrag.x.toFixed(2) + ',' + afterDrag.y.toFixed(2));
ok(/left:/.test(window.document.querySelector('#clayLayer .citem[data-cid="' + selId + '"]').getAttribute('style')), '드래그 후 소품 위치 스타일 갱신');

// 삭제 · 방 비우기 · 기본 배치
window.document.querySelector('[data-clayact="remove"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(citems().length === before && !window.document.querySelector('#clayLayer .citem.sel'), '삭제 → 선택 소품 제거');
window.document.querySelector('[data-clayact="clear"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(citems().length === 0 && JSON.parse(window.localStorage.getItem('office_clay_room_v2')).length === 0 && window.document.getElementById('clayLayer').children.length === 0, '방 비우기 → 빈 다락방(소품 0)');
window.document.querySelector('[data-clayact="default"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(citems().length === 13 && JSON.parse(window.localStorage.getItem('office_clay_room_v2')).length === 13, '기본 배치 → 추천 배치 13개 복원');

decorToggle.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(decorPanel.classList.contains('hidden') && !clayView.classList.contains('decor-on') && citems().length === 13, '✅ 완료 → 트레이 숨김, 소품은 남음');
ok(window.document.querySelectorAll('#clayLayer .citem.sel').length === 0, '✅ 완료 → 선택 표시 없음(순수 디오라마)');

// 보기 전환 · localStorage 기억
window.document.querySelector('#viewSeg [data-view="pixel"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(clayView.classList.contains('hidden') && !pixelView.classList.contains('hidden') && decorToggle.classList.contains('hidden') && zoneBar.classList.contains('hidden'), '🕹️ 기본 전환 → 기존 맵 유지·꾸미기·방 배지 숨김');
ok(window.localStorage.getItem('office_clay_view_v1') === 'pixel', '보기 선택 localStorage 저장');
window.document.querySelector('#viewSeg [data-view="clay"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await wait(20);
ok(!clayView.classList.contains('hidden') && !decorToggle.classList.contains('hidden') && !zoneBar.classList.contains('hidden'), '🧱 클레이 전환 복귀');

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
ok(statsText.includes('136,143'), '부서현황 탭에 136,143원 표시');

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
  const keptClayEl = w2.document.querySelector('#clayLayer .citem');
  const keptClay = w2.document.querySelectorAll('#clayLayer .citem').length === 1 && !!keptClayEl && parseFloat(keptClayEl.style.left) === 70 && keptClayEl.getAttribute('src').includes('hamster');
  console.log((keptClay ? '✔' : '✖') + ' 새로고침 — 저장된 클레이 방 배치 복원');
  const hd = w2.document.getElementById('headline').textContent;
  console.log(((/X .*팔로워/.test(hd) && hd.includes('다락방 웹')) ? '✔' : '✖') + ' 새로고침 후 데이터 렌더');
  if (!reloaded) process.exitCode = 1;
}
process.exit((fails === 0 && !process.exitCode) ? 0 : 1);
