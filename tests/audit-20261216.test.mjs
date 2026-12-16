// 2026-12-16 웹사이트 점검 결정 회귀 테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { computeChart, isUnder14, UNDER_14_MESSAGE } from '../src/engine/saju.js';
import { addLot, spendLots, refundableAmount, migrateLots, lotsTotal } from '../src/lib/bead-lots.js';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
const policy = readFileSync(new URL('../public/choeaetalk-privacy.html', import.meta.url), 'utf8');

test('구슬 충전분 — 먼저 산 것부터 차감, 안 쓴 만큼만 환불', () => {
  let lots = addLot([], { id: 'a', at: '2026-01-01T00:00:00+09:00', beads: 10, amount: 9900 });
  lots = spendLots(lots, 2);
  assert.equal(lotsTotal(lots), 8);
  assert.equal(refundableAmount(lots, new Date('2026-06-01T00:00:00+09:00')), 7920);
  // 다시 충전하면 첫 충전분부터 쓴다
  lots = addLot(lots, { id: 'b', at: '2026-06-01T00:00:00+09:00', beads: 5, amount: 4900 });
  lots = spendLots(lots, 8);
  assert.equal(lots.find((l) => l.id === 'a').remaining, 0);
  assert.equal(lots.find((l) => l.id === 'b').remaining, 5);
  // 첫 충전분 1년 경과 뒤에도 두 번째 충전분은 그 결제일 기준 1년 이내 환불 가능
  assert.equal(refundableAmount(lots, new Date('2027-02-01T00:00:00+09:00')), 4900);
  // 부족하면 아무것도 차감하지 않는다
  assert.equal(spendLots(lots, 99), null);
  // 같은 주문 중복 추가 방지
  assert.equal(addLot(lots, { id: 'b', at: '2026-06-01T00:00:00+09:00', beads: 5, amount: 4900 }).length, 2);
});

test('구슬 기존 잔액 이관 — 가장 오래된 구슬 주문 날짜 기준', () => {
  const lots = migrateLots({
    beads: 3,
    orders: [
      { id: 'new', productId: 'beads', at: '2026-12-01T00:00:00+09:00' },
      { id: 'old', productId: 'beads', at: '2026-01-01T00:00:00+09:00' },
    ],
  });
  assert.equal(lots[0].at, '2026-01-01T00:00:00+09:00');
  assert.equal(lots[0].remaining, 3);
});

test('미래 날짜·만 14세 미만 차단 (앱 동일)', () => {
  const now = new Date('2026-12-16T03:00:00Z'); // 서울 12:00
  const future = computeChart(
    { calendar: 'solar', year: 2026, month: 12, day: 17, hour: 12, minute: 0, gender: 'female' },
    { now, ageGate: true },
  );
  assert.equal(future.ok, false);
  assert.match(future.errors[0], /아직 오지 않은 날짜/);
  const under = { calendar: 'solar', year: 2012, month: 12, day: 17, hour: 12, minute: 0, gender: 'female' };
  assert.equal(isUnder14(under, now), true);
  assert.equal(computeChart(under, { now, ageGate: true }).errors[0], UNDER_14_MESSAGE);
  // 만 14세 생일 당일은 허용, 상대 입력(ageGate 없음)은 막지 않는다
  const fourteen = { ...under, day: 16 };
  assert.equal(isUnder14(fourteen, now), false);
  assert.equal(computeChart(under, { now }).ok, true);
});

test('자미두수 기준 — 야자시(23시 이후 다음 날 음력)·윤달은 다음 달', () => {
  const night = computeChart({ calendar: 'solar', year: 1991, month: 5, day: 7, hour: 23, minute: 40, gender: 'female' });
  assert.equal(night.ok, true);
  assert.ok(night.jamiBasis.lunar);
  assert.equal(night.jamiBasis.hourIndex, 0);
  // 윤달 입력은 monthStep이 한 달 뒤로 넘어간다
  const leap = computeChart({ calendar: 'lunar', year: 2023, month: 2, day: 1, hour: 12, minute: 0, gender: 'female', leap: true });
  assert.equal(leap.ok, true);
  assert.equal(leap.jamiBasis.lunar.leap, true);
  assert.equal(leap.jamiBasis.monthStep, 2);
});

test('결제·화면 상태 — 중복 방지·저장 실패·동의·부족분·입력 유지가 코드에 있다', () => {
  for (const needle of [
    'state.payBusy',
    'closable: false',
    '결제 중에는 창을 닫을 수 없어요',
    'finishPayment(order, product.id)',
    '저장하지 못했어요',
    'mergeExternalData()',
    "addEventListener('storage'",
    'bead-agree',
    'charge-shortage',
    '구슬 ${product.beads - state.data.beads}개만 더 충전해서 열기',
    '입력 정보 확인',
    '이 브라우저에만 저장',
    'captureFormDrafts()',
    'restoreFormDrafts()',
    'scheduleMidnightRefresh()',
    "e.key === 'Escape'",
    '주문번호 ${esc(o.id)}',
    '환불 가능 금액',
    '이름은 10글자까지 넣을 수 있어요',
    '명궁은 태어난 시간으로 세워요',
    'aria-hidden="true" inert',
    'r.paymentId !== pending.paymentId',
    'pending.amount === product.price',
  ]) assert.ok(main.includes(needle), needle);
  assert.ok(index.includes('다시 시도'), '첫 로딩 실패 안내+다시 시도');
  assert.match(css, /font-size: 16px/, '모바일 입력 확대 방지');
});

test('공개 정책 페이지 — 앱 약관 제7조의2는 여기에만, 웹사이트 본문에는 초대 설명 없음', () => {
  assert.ok(policy.includes('제7조의2 (무료 체험과 친구 초대 혜택)'));
  assert.ok(policy.includes('100시간 무료 체험'));
  assert.ok(policy.includes('월 1,900원'));
  assert.equal(main.includes('초대 코드'), false, '웹사이트에 초대 설명을 넣지 않는다');
  assert.ok(policy.includes('출석으로 받은 구슬은 받은 날부터 30일'));
  assert.equal((policy.match(/최종 개정 2026년 12월 16일/g) || []).length, 3, '공개 정책 세 문서 개정일 통일');
});
