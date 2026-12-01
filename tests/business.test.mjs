// 사업자 정보 — 통신판매업 신고번호 반영 검증
// 실행: npm test
//
// 2026-11-26 시연 님이 영등포구청에서 받은 통신판매업 신고증(제 2026-서울영등포-2615 호)을
// 푸터 사업자 정보에 반영했다. 다시 '신고 진행 예정' 같은 placeholder 로 돌아가지 않도록 고정한다.
//   ① 신고번호는 신고증 원문 그대로 (연도-지역-일련번호)
//   ② 필수 사업자 정보에 미입력 항목이 없다 (푸터에 '입력 필요'가 뜨지 않는다)
//   ③ 일본어 푸터도 같은 번호를 보여 준다 — 한글이 섞인 번호를 숫자만으로 판별하지 않는다

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { BUSINESS, pendingBusinessFields, BUSINESS_ROWS, businessRowText } from '../src/config/business.js';

const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const jpFooter = mainSource.slice(mainSource.indexOf('function jpFooterHTML'), mainSource.indexOf('/* ────────────────────────────────────────────\n   홈'));

test('통신판매업 신고번호 — 신고증 원문 그대로 반영', () => {
  assert.equal(BUSINESS.mailOrderNumber, '제 2026-서울영등포-2615 호');
  assert.match(BUSINESS.mailOrderNumber, /^제 \d{4}-[가-힣]+-\d+ 호$/, '연도-지역-일련번호 형식이어야 한다');
  assert.doesNotMatch(BUSINESS.mailOrderNumber, /예정|입력 필요|미정/);
});

test('사업자 정보 — 필수 항목이 모두 채워져 푸터에 "입력 필요"가 없다', () => {
  assert.deepEqual(pendingBusinessFields(), []);
  const row = BUSINESS_ROWS.find((r) => r.key === 'mailOrderNumber');
  assert.equal(businessRowText(row), '제 2026-서울영등포-2615 호');
  assert.ok(!mainSource.includes('신고 진행 예정'));
});

test('일본어 푸터 — 한글 포함 신고번호도 "届出準備中"으로 떨어지지 않는다', () => {
  assert.ok(jpFooter.includes('通信販売業届出番号'), 'JP 푸터에 신고번호 행이 있어야 한다');
  assert.ok(!/\^\[\\d-\]\+\$/.test(jpFooter), '숫자만 통과시키는 판별로 되돌리면 한글 번호가 届出準備中 이 된다');
  assert.ok(jpFooter.includes('BUSINESS.mailOrderNumber'), 'JP 푸터는 BUSINESS.mailOrderNumber 를 그대로 읽어야 한다');
});

/* 2026-12-01 시연 님 지시 — 고객센터 번호 아래에 "전화 상담은 제공하지 않습니다" 안내 + 카카오톡 채널 문의 링크.
   사업자 정보의 전화번호는 전자상거래법상 계속 표기하되, 전화로 상담을 받는다고 오해하지 않도록
   번호 바로 아래(같은 행)에 안내를 붙이고, 실제 문의 창구인 카카오톡 채널(https://pf.kakao.com/_tQhvX)을 링크한다. */
const KAKAO_CHANNEL = 'https://pf.kakao.com/_tQhvX';

test('카카오톡 채널 링크 — https 주소에 새 창 + noopener noreferrer', () => {
  assert.equal((mainSource.match(/const KAKAO_CHANNEL_URL = '([^']+)'/) || [])[1], KAKAO_CHANNEL, '문의 링크는 https 카카오톡 채널 주소여야 한다');
  assert.match(
    mainSource,
    /<a class="contact-link" href="\$\{KAKAO_CHANNEL_URL\}" target="_blank" rel="noopener noreferrer">/,
    '문의 링크는 새 창 + noopener noreferrer 로 연다'
  );
  assert.ok(!mainSource.includes('http://pf.kakao.com'), 'http 주소가 남아 있으면 안 된다');
});

test('한국어 푸터 — 고객센터 번호 바로 아래에 전화 상담 미제공 안내 + 카카오톡 채널 링크', () => {
  const note = mainSource.match(/const CONTACT_NOTE = '([^']+)'/);
  assert.ok(note, '전화 상담 미제공 안내 문구가 상수로 있어야 한다');
  assert.equal(note[1], '전화 상담은 제공하지 않습니다.');
  assert.equal((mainSource.match(/const CONTACT_NOTE_TAIL = '([^']+)'/) || [])[1], '로 문의해 주세요.');
  assert.equal((mainSource.match(/const KAKAO_CHANNEL_NAME = '([^']+)'/) || [])[1], '카카오톡 채널');
  assert.ok(!mainSource.includes('이메일로 문의해 주세요'), '문의 창구는 이메일에서 카카오톡 채널로 바뀐다');

  const koFooter = mainSource.slice(mainSource.indexOf('function footerHTML'), mainSource.indexOf('function jpHeaderHTML'));
  assert.match(
    koFooter,
    /r\.key === 'phone' \? `<span class="biz-note">\$\{contactNoteHTML\(\)\}<\/span>` : ''/,
    '고객센터(phone) 행에만 안내가 붙어야 한다'
  );
  assert.match(koFooter, /<b>\$\{esc\(r\.label\)\}<\/b>[\s\S]*?\$\{note\}<\/div>/, '안내는 번호와 같은 행(사업자 정보 그리드) 안에 들어간다');

  const noteHtml = mainSource.slice(mainSource.indexOf('function contactNoteHTML'), mainSource.indexOf('function contactNoteJpHTML'));
  assert.match(noteHtml, /\$\{kakaoChannelLink\(\)\}/, '한국어 안내문에 카카오톡 채널 링크가 들어간다');
});

test('일본어 푸터 — お問い合わせ 행 아래에 전화 미제공 안내 + カカオトークチャンネル 링크', () => {
  const note = mainSource.match(/const CONTACT_NOTE_JP = '([^']+)'/);
  assert.ok(note, 'JP 안내 문구가 상수로 있어야 한다');
  assert.equal(note[1], 'お電話でのお問い合わせは受け付けておりません。');
  assert.equal((mainSource.match(/const CONTACT_NOTE_JP_TAIL = '([^']+)'/) || [])[1], 'よりお問い合わせください。');
  assert.equal((mainSource.match(/const KAKAO_CHANNEL_NAME_JP = '([^']+)'/) || [])[1], 'カカオトークチャンネル');
  assert.match(jpFooter, /k === 'お問い合わせ' \? `<span class="biz-note">/, 'JP お問い合わせ 행에 안내가 붙어야 한다');
  assert.match(jpFooter, /\$\{contactNoteJpHTML\(\)\}/, 'JP 안내문은 카카오톡 채널 링크를 포함한 빌더를 쓴다');

  const noteHtml = mainSource.slice(mainSource.indexOf('function contactNoteJpHTML'));
  assert.match(
    noteHtml,
    /\$\{kakaoChannelLink\(KAKAO_CHANNEL_NAME_JP\)\}/,
    'JP 안내문의 カカオトークチャンネル 에 같은 링크가 걸려야 한다'
  );
});

/* 내 다락방 → 환불 · 문의 — 문의 창구는 카카오톡 채널 하나.
   2026-12-01 시연 님 "메일도 말고 카카오톡만" — 이메일 문의 안내는 빠지고 전화·이메일은 사업자 정보의 법정 표기로만 남는다. */
test('내 다락방 「환불 · 문의」 — 카카오톡 채널로만 안내', () => {
  const sheet = mainSource.slice(mainSource.indexOf('<div class="sheet__title">환불 · 문의</div>'), mainSource.indexOf('data-action="legal" data-doc="terms"', mainSource.indexOf('<div class="sheet__title">환불 · 문의</div>')));
  assert.match(sheet, /\$\{kakaoChannelLink\(\)\}/, '환불·문의 안내에 카카오톡 채널 링크가 있어야 한다');
  assert.ok(!sheet.includes('고객센터 이메일'), '이메일 문의 창구 안내는 빠진다');
  assert.ok(!sheet.includes('BUSINESS.email'), '이메일 주소를 문의 창구로 노출하지 않는다');
  assert.match(sheet, /전화·이메일 상담은 제공하지 않습니다/, '전화·이메일 상담 미제공은 그대로 남는다');
  assert.match(
    sheet,
    /<a class="btn btn--quiet btn--sm" href="\$\{KAKAO_CHANNEL_URL\}" target="_blank" rel="noopener noreferrer">카카오톡 채널 문의<\/a>/,
    '문의 버튼도 카카오톡 채널로 연결한다'
  );
});

/* 결제 오류 화면과 약관·방침·환불규정의 {문의채널} 토큰도 같은 카카오톡 채널로 간다. */
test('결제 오류 화면 — 이메일 대신 카카오톡 채널로 안내', () => {
  const err = mainSource.slice(mainSource.indexOf("state.payState === 'error'"), mainSource.indexOf("title: '결제가 완료되지 않았어요'") + 400);
  assert.match(err, /\$\{kakaoChannelLink\(\)\}/, '결제 오류 화면은 카카오톡 채널을 링크한다');
  assert.ok(!err.includes('BUSINESS.email'), '결제 오류 화면에 이메일 창구가 남아 있으면 안 된다');
});

test('약관·방침·환불규정 {문의채널} 토큰 — 카카오톡 채널 링크로 치환', () => {
  assert.match(
    mainSource,
    /\.replaceAll\('\{문의채널\}', kakaoChannelLink\(\)\)/,
    'fillTokens 가 {문의채널} 을 카카오톡 채널 링크로 바꾼다'
  );
});
