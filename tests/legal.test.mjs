// 약관 · 환불규정 · 운영시간 · 구슬 문구 검증
// 실행: npm test
//
// 2026-11-19 시연 님이 직접 짚어 준 4가지 수정이 다시 되돌아가지 않도록 고정한다.
//   ① 오기입으로 인한 무료 재열람 불가 ② 고객센터 운영시간 10:00~15:00
//   ③ 결제수단에서 네이버페이 제외 ④ 제10조 — 궁합·최애궁합과 충돌하지 않는 문구
//
// 2026-11-19 토스페이 가맹점 심사 반려 사유 3건도 같은 방식으로 고정한다.
//   ⑤ (2026-12-16 개정) 구슬 소멸 없음·안 쓴 만큼 1년 이내 환불, 5년 표기 금지
//   ⑥ 구슬의 목적·용도와 구슬로 결제 가능한 상품 명시
//   ⑦ 청약철회 제한 고지 · 제공(배송) 방법·기간 · (2026-11-22) 환불은 결제 오류에 한함

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { TERMS, PRIVACY, REFUND } from '../src/content/legal.js';
import { BUSINESS } from '../src/config/business.js';
import { PAY_METHODS } from '../src/config/payment.js';
import { BEAD_PURPOSE, BEAD_USABLE, BEAD_USABLE_LIST, BEAD_USABLE_ITEMS, BEAD_PACKS, BEAD_PRICE } from '../src/config/products.js';

const body = (doc) => doc.sections.map((s) => s.body.join('\n')).join('\n');
const section = (doc, needle) => doc.sections.find((s) => s.heading.includes(needle));
const allText = [body(TERMS), body(PRIVACY), body(REFUND)].join('\n');

test('환불규정 — 오기입(단순 착오)은 환불·무료 재열람 불가로 명시', () => {
  const s = section(REFUND, '환불되지 않는');
  assert.ok(s, '환불규정 "환불되지 않는 경우" 항목이 있어야 한다');
  const text = s.body.join('\n');
  assert.match(text, /입력 정보 오기입\(단순 착오\)으로 인한 환불 및 무료 재열람은 불가/);
  assert.doesNotMatch(allText, /추가 결제 없이 다시 열람/, '무료 재열람 허용 문구가 남아 있으면 안 된다');
});

test('환불규정 — 하자·표시광고 불일치 시 전액 환불·재발급은 유지', () => {
  const text = section(REFUND, '법정 예외').body.join('\n');
  assert.match(text, /표시·광고한 것과 명백히 다르거나 계약 내용과 다르게 이행된 경우에는 열람 후에도 전액 환불 또는 재발급/);
});

test('고객센터 운영시간 — 평일 10:00~15:00 (주말·공휴일 미운영), 점심시간 안내 없음', () => {
  assert.equal(BUSINESS.hours, '평일 10:00 ~ 15:00 (주말·공휴일 미운영)');
  assert.equal(allText.includes('17:00'), false, '법적 고지문에 17:00 표기가 남아 있으면 안 된다');
  assert.equal(allText.includes('18:00'), false, '법적 고지문에 18:00 표기가 남아 있으면 안 된다');
  assert.ok(allText.includes('{운영시간}'), '개인정보처리방침·환불규정은 운영시간 토큰으로 표시한다');
});

/* 2026-12-01 시연 님 — 카카오톡 채널 1:1 채팅 설정 화면: 평일 10:00~15:00, 토·일·공휴일 미운영, 낮 휴게 안내 없음.
   웹 전체(약관·방침·환불규정·푸터)에서 점심시간 문구를 빼고 주말·공휴일 미운영만 남긴다. */
test('고객센터 운영시간 — 점심시간 안내가 웹 어디에도 남아 있지 않다', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const legalSrc = readFileSync(new URL('../src/content/legal.js', import.meta.url), 'utf8');
  const businessSrc = readFileSync(new URL('../src/config/business.js', import.meta.url), 'utf8');
  for (const [name, src] of [['legal.js', legalSrc], ['main.js', main], ['business.js', businessSrc]]) {
    assert.equal(src.includes('점심시간'), false, `${name} 에 점심시간 문구가 남아 있다`);
  }
  assert.equal(allText.includes('점심시간'), false, '법적 고지문에 점심시간 문구가 남아 있다');
  assert.ok(BUSINESS.hours.includes('주말·공휴일 미운영'), '주말·공휴일 미운영을 명시한다');
});

/* 2026-12-01 시연 님 — "카카오 톡 채널도 운영시간 똑같이 할거라 전화말고 톡 운영시간으로", "메일도 말고 카카오톡만".
   고객센터 문의 안내는 {문의채널}(카카오톡 채널) 하나 + 기존 운영시간만 적고, 전화·이메일은 빼다.
   단, 사업자 정보·개인정보 보호책임자 연락처 같은 법정 기고 자리의 이메일은 그대로 둔다. */
test('고객센터 문의 — 카카오톡 채널({문의채널}) 하나로만 안내', () => {
  const inquiry = [body(TERMS), body(REFUND)].join('\n');
  assert.ok(inquiry.includes('{문의채널}'), '이용약관·환불규정의 문의처는 {문의채널} 토큰을 써야 한다');
  assert.equal(inquiry.includes('{전화}'), false, '이용약관·환불규정 문의 안내에 전화 표기가 남아 있으면 안 된다');
  assert.doesNotMatch(inquiry, /고객센터\(\{이메일\}\)/, '문의 안내에서 이메일을 창구로 적지 않는다');
  assert.match(section(REFUND, '문의').body.join('\n'), /고객센터: \{문의채널\} · 운영 시간 \{운영시간\} · 전화·이메일 상담은 제공하지 않습니다/);
  assert.match(section(PRIVACY, '10').body.join('\n'), /연락처: \{이메일\}/, '개인정보 보호책임자 연락처(법정 기재)는 이메일로 남긴다');
  assert.match(section(PRIVACY, '10').body.join('\n'), /개인정보 문의: \{문의채널\} · 운영 시간 \{운영시간\}/, '개인정보 문의 창구는 카카오톡 채널로 안내한다');
});

test('이용약관 제7조 — 결제수단은 신용·체크카드, 카카오페이, 토스페이', () => {
  const text = section(TERMS, '결제').body.join('\n');
  assert.match(text, /결제 수단은 신용·체크카드, 카카오페이, 토스페이이며/);
  assert.equal(allText.includes('네이버페이'), false, '약관·방침에 네이버페이 표기가 남아 있으면 안 된다');
  assert.deepEqual(PAY_METHODS.map((m) => m.id), ['tosspay', 'card', 'kakaopay'], '실연동된 토스페이가 먼저, 카드·카카오페이가 뒤');
  assert.equal(PAY_METHODS[0].ready, true, '첫 결제 수단(토스페이)은 바로 선택 가능해야 한다');
  assert.deepEqual(PAY_METHODS.filter((m) => m.ready).map((m) => m.id), ['tosspay', 'card'], '토스페이·신용·체크카드 선택 가능, 카카오페이는 PG 심사 중');
  assert.equal(PAY_METHODS.some((m) => m.label.includes('네이버')), false);
});

test('이용약관 제10조 — 궁합·최애궁합 이용과 충돌하지 않는 문구', () => {
  const text = section(TERMS, '이용자의 의무').body.join('\n');
  assert.match(text, /1\. 이용자는 타인의 비공개 개인정보를 부정한 목적으로 도용·침해하거나, 서비스 결과를 상업적으로 무단 복제·배포·판매해서는 안 됩니다\./);
  assert.match(text, /3\. 이용자는 서비스 이용 과정에서 알게 된 타인의 비공개 정보를 부정한 목적으로 침해·악용해서는 안 됩니다\./);
  assert.doesNotMatch(text, /타인의 생년월일시 등 개인정보를 무단으로 입력/);
});

/* ── 토스페이 반려 사유 3건 (2026-11-19) ───────────────────────── */

test('① 구슬 — 소멸 없음, 환불은 결제일로부터 1년 이내 안 쓴 만큼만 (2026-12-16)', () => {
  assert.equal(allText.includes('5년간'), false, '법적 고지문에 5년간 표기가 남아 있으면 안 된다');
  // 상품 유효기간·열람기간에 5년 표기는 금지한다. (개인정보처리방침의 결제기록 5년 보관은 전자상거래법상 의무라 유지)
  assert.equal(body(TERMS).includes('5년'), false, '이용약관에 상품 유효기간 5년 표기가 남아 있으면 안 된다');
  assert.equal(body(REFUND).includes('5년'), false, '환불규정에 상품 유효기간 5년 표기가 남아 있으면 안 된다');
  assert.match(body(PRIVACY), /기록 5년/, '결제기록 5년 보관(전자상거래법)은 그대로 둔다');
  assert.match(section(TERMS, '제5조').body.join('\n'), /구슬은 소멸하지 않습니다/);
  assert.match(section(TERMS, '결제').body.join('\n'), /구슬은 소멸하지 않습니다\. 구슬 환불은 제8조에 따라 결제일로부터 1년 이내에 사용하지 않은 구슬에 한해, 먼저 충전한 구슬부터/);
  assert.match(section(REFUND, '기본 원칙').body.join('\n'), /구슬은 소멸하지 않으며, 열람 기록과 구슬은 이 브라우저에만 저장되어 최애톡 앱 결제와 이어지지 않습니다/);
  assert.match(section(REFUND, '처리 기간').body.join('\n'), /원래 충전분의 결제일을 기준으로 환불 기간을 계산합니다/);
  assert.doesNotMatch(allText, /구슬 유효기간은 결제일로부터 1년|미사용 구슬은 소멸|사용하지 않은 구슬의 잔액 환불/, '옛 구슬 소멸·미사용 환불 불가 문구');
});

test('② 구슬의 목적·용도 — 약관 제2조·제7조와 환불규정에 명시', () => {
  assert.equal(BEAD_PURPOSE, '구슬은 사주보는 3층 다락방의 유료 사주 리포트를 열람하기 위한 전용 이용권(1구슬 = 990원)입니다.');
  assert.ok(section(TERMS, '제2조').body.join('\n').includes(BEAD_PURPOSE));
  assert.ok(section(TERMS, '결제').body.join('\n').includes(BEAD_PURPOSE));
  assert.ok(section(REFUND, '구슬의 목적').body.join('\n').includes(BEAD_PURPOSE));
  assert.equal(BEAD_PRICE, 990);
});

test('② 구슬로 결제 가능한 상품 — 6종 리포트와 "모든 유료 리포트" 명시', () => {
  for (const item of ['정통 사주 해설(1구슬)', '최애궁합(1구슬)', '대운 풀이(1구슬)', '평생 종합 리포트(10구슬)']) {
    assert.ok(BEAD_USABLE_LIST.includes(item), `사용 가능 상품 목록에 ${item} 이 있어야 한다`);
  }
  assert.match(BEAD_USABLE, /^구슬로 결제 가능한 상품: /);
  assert.match(BEAD_USABLE, /등 사이트 내 모든 유료 사주 리포트 10종/);
  assert.match(BEAD_USABLE, /신년 운세와 1:1 사주 궁합은 무료라 구슬이 차감되지 않습니다/);
  assert.equal(BEAD_USABLE_LIST.includes('신년 운세'), false, '무료 신년은 구슬 목록에서 제외');
  assert.equal(BEAD_USABLE_LIST.includes('1:1 사주 궁합'), false, '무료 궁합은 구슬 목록에서 제외');
  assert.ok(section(TERMS, '결제').body.join('\n').includes(BEAD_USABLE_LIST));
  assert.ok(section(REFUND, '구슬의 목적').body.join('\n').includes(BEAD_USABLE_LIST));
});

test('② 묶음 상품(5구슬·10구슬) 설명에 사용 가능 리포트가 드러난다', () => {
  const five = BEAD_PACKS.find((b) => b.id === 'bead-5');
  const ten = BEAD_PACKS.find((b) => b.id === 'bead-10');
  assert.equal(five.price, 4900);
  assert.equal(ten.price, 9900);
  assert.match(five.note, /1구슬 리포트 5건/);
  assert.match(ten.note, /평생 종합 리포트 1건/);
  assert.match(ten.note, /1구슬 리포트 10건/);
});

test('② 화면 — 구슬 충전 모달 · FAQ에 같은 안내가 들어간다 (상품 위 큰 박스는 FAQ로 이동)', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /class="bead-info"/, '구슬 충전 모달에 구슬 안내 블록이 있어야 한다');
  assert.doesNotMatch(main, /class="bead-guide"/, '상품 목록 위 구슬 안내 박스는 없어야 한다(하단 FAQ로 이동)');
  assert.match(main, /구슬이 뭔가요\? 어떤 상품에 쓸 수 있나요\?/, 'FAQ에 구슬 목적·사용 상품 항목이 있어야 한다');
  assert.match(main, /BEAD_USABLE_LIST/, '모달·FAQ가 사용 가능 상품 목록을 그대로 써야 한다');
  // FAQ 첫 항목이 구슬의 목적·12종 상품·유효기간을 모두 담는다 (토스페이 심사 요건 유지)
  const faq = main.slice(main.indexOf('function faqHTML'), main.indexOf('function homeView'));
  assert.match(faq, /BEAD_PURPOSE/, 'FAQ에 구슬 목적이 없다');
  assert.match(faq, /BEAD_USABLE\b/, 'FAQ에 사용 가능 상품 안내가 없다');
  assert.match(faq, /BEAD_VALIDITY/, 'FAQ에 구슬 유효기간이 없다');
  assert.match(faq, /구슬 안내/, 'FAQ 항목 이름이 구슬 안내여야 한다');
});

test('② 구슬로 결제 가능한 상품 10종 — 직업 · 이직운 포함, 무료 2종 제외', () => {
  assert.equal(BEAD_USABLE_ITEMS.length, 10);
  assert.ok(BEAD_USABLE_ITEMS.some((i) => i.name === '직업 · 이직운' && i.beads === 1), '직업 · 이직운이 없다');
  assert.ok(BEAD_USABLE_LIST.includes('직업 · 이직운(1구슬)'));
  assert.match(BEAD_USABLE, /10종/);
});

test('이용약관 제4조·제7조·구슬 충전 모달 — 현행 12종과 무료 놀이터, 중복 괄호 없음 (2026-12-13·14)', () => {
  assert.equal(
    section(TERMS, '제4조').body[0],
    '1. 회사는 다음의 서비스를 제공합니다. ① 무료 사주 맛보기(원국·오행·12띠·태어난 시간을 입력한 경우의 자미두수 명궁 요약, 오늘의 운세, 무료 놀이터) ② 정통 사주 해설 ③ 1:1 사주 궁합 ④ 최애궁합 ⑤ 12띠 × 일주동물 ⑥ 신년 운세 ⑦ 10년 대운 풀이 ⑧ 연애운·사랑운 ⑨ 재회운 ⑩ 재물운 ⑪ 직업·이직운 ⑫ 자미두수 심층 ⑬ 평생 종합 리포트.',
  );
  const payment = section(TERMS, '결제').body.join('\n');
  assert.ok(payment.includes(`${BEAD_USABLE_LIST} 등 사이트 내 모든 유료 사주 리포트에 사용할 수 있습니다.`));
  assert.equal(payment.includes('(연애운·재회운·재물운·자미두수 심층 포함)'), false);
  // 구슬 충전 모달(main.js)도 같은 중복 괄호 없이 목록만 보여 준다 (2026-12-14)
  const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.equal(mainJs.includes('(연애운·재회운·재물운·자미두수 심층 포함)'), false, '구슬 충전 모달 중복 괄호');
  assert.ok(mainJs.includes('등 사이트 내 모든 유료 사주 리포트.</p>'), '구슬 충전 모달 상품 안내 문장');
});

test('④ 개인정보 처리의 위탁 — 결제 수탁자 주식회사 포트원(PortOne) 명시 (2026-11-30)', () => {
  const s = section(PRIVACY, '위탁');
  assert.ok(s, '개인정보처리방침에 "개인정보 처리의 위탁" 항목이 있어야 한다');
  const text = s.body.join('\n');
  assert.match(text, /수탁자: 주식회사 포트원\(PortOne\)/, '결제 수탁자로 주식회사 포트원(PortOne)을 명시한다');
  assert.match(text, /전자결제 연동/, '위탁 업무에 전자결제 연동을 포함한다');
  assert.match(text, /결제 요청, 승인, 취소 및 환불 처리/);
  assert.equal(/\{PG사\}/.test(text), false, '상호 직접 표기와 {PG사} 토큰을 겹쳐 쓰지 않는다(같은 이름이 두 번 찍힘)');
});

test('③ 청약철회 제한 · 결제 오류만 환불 · 제공(배송) 방법·기간', () => {
  const t8 = section(TERMS, '청약철회').body.join('\n');
  assert.match(t8, /결제가 완료되는 즉시 웹사이트 화면에서 사용할 수 있는 디지털 콘텐츠/);
  assert.match(t8, /청약철회가 제한됩니다/);
  assert.match(t8, /결제 오류에 한한 환불/);
  assert.match(t8, /중복 결제/);
  assert.match(t8, /단순 변심/);
  assert.match(t8, /표시·광고한 내용과 다르게 이행된 경우/);
  // 단순 변심·입력 오류로 열려 있던 환불 문구는 남기지 않는다
  assert.doesNotMatch(t8, /열람하기 전에는 결제일로부터 7일 이내에 청약철회/);
  assert.doesNotMatch(allText, /묶음 이용권\(5구슬·10구슬\)의 부분 환불/);

  const t5 = section(TERMS, '제5조').body.join('\n');
  assert.match(t5, /제공\(배송\) 방법/);
  assert.match(t5, /제공\(배송\) 기간/);
  assert.match(t5, /배송비: 무료\(0원\)/);

  const r2 = section(REFUND, '환불되는 경우').body.join('\n');
  assert.match(r2, /중복 결제/);
  assert.match(r2, /시스템 오류로 미제공/);
  assert.match(r2, /100% 환불/);
  assert.match(section(REFUND, '구슬의 목적').body.join('\n'), /10구슬을 충전하고 2개를 사용했다면 남은 8개가 환불 대상입니다/);
  assert.match(section(REFUND, '처리 기간').body.join('\n'), /원래 충전분의 결제일을 기준으로 환불 기간을 계산합니다/);
});
