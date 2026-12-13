// 무료 오픈 회귀 테스트 — 2026-12-03 시연 님 지시
// 실행: npm test
//
// 지키려는 것
//  ① 1:1 사주 궁합과 신년 운세 두 상품만 free: true — 나머지 10종은 그대로 유료(990원·구슬)
//  ② 화면 잠금 판정은 이 표시 하나를 본다 — 유료 10종의 잠금 정책은 건드리지 않는다
//  ③ 정가(990원·1구슬)는 남아 있다 — 표시만 지우면 곧바로 유료 판매로 돌아온다
//  ④ 무료 안내 문장은 그 달의 신년 이름(12월 `2027 신년 운세`)을 그대로 쓴다

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  PRODUCTS,
  productById,
  isFreeProduct,
  freeProductIds,
  freeOpenShort,
  freeOpenNote,
  BEAD_PRICE,
  newYearName,
  kstYear,
  kstMonth,
} from '../src/config/products.js';

const DEC = new Date('2026-12-03T15:00:00+09:00');

test('무료 오픈 상품 — 1:1 사주 궁합 · 신년 운세 두 개만', () => {
  assert.deepEqual(freeProductIds(), ['newyear', 'compat']);
  assert.equal(isFreeProduct('newyear'), true);
  assert.equal(isFreeProduct('compat'), true);
  for (const id of ['saju', 'bias', 'love', 'reunion', 'jami', 'career', 'wealth', 'daewoon', 'lifetime', 'zodiac-ilju']) {
    assert.equal(isFreeProduct(id), false, `${id} 는 유료여야 한다`);
  }
  assert.equal(isFreeProduct('없는상품'), false);
});

test('무료 상품도 정가는 그대로 — 표시만 지우면 유료로 돌아온다', () => {
  for (const id of ['newyear', 'compat']) {
    const p = productById(id, DEC);
    assert.equal(p.price, 990, `${id} 정가`);
    assert.equal(p.beads, 1, `${id} 구슬`);
    assert.equal(p.beads * BEAD_PRICE, p.price, `${id} 구슬·금액`);
  }
  // 무료가 아닌 상품의 가격·구슬은 이번 변경 전과 같다
  assert.equal(productById('lifetime').price, 9900);
  assert.equal(productById('saju').price, 990);
  assert.equal(PRODUCTS.length, 12);
});

test('무료 안내 문장 — 그 달의 신년 이름을 그대로 쓰고, 결제·구슬 차감이 없다고 말한다', () => {
  const short = freeOpenShort(DEC);
  const note = freeOpenNote(DEC);
  const nyName = newYearName(kstYear(DEC), kstMonth(DEC));
  assert.equal(nyName, '2027 신년 운세');
  for (const line of [short, note]) {
    assert.match(line, /1:1 사주 궁합/);
    assert.ok(line.includes(nyName), `${line} — 신년 이름`);
    assert.match(line, /무료/);
  }
  assert.match(note, /구슬 차감도 없어요/);
  // 3~10월 비시즌에는 「일년 운세」로 불린다
  assert.ok(freeOpenShort(new Date('2027-05-15T12:00:00+09:00')).includes('일년 운세'));
});

test('main.js — 잠금 판정이 무료 표시를 먼저 보고, 유료 10종은 기존 resolveUnlocked 를 그대로 쓴다', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(
    src,
    /function isUnlocked\(productId\) \{\s*\/\*[\s\S]*?\*\/\s*if \(isFreeProduct\(productId\)\) return true;\s*\/\*[\s\S]*?\*\/\s*return resolveUnlocked\(\{ previewActive: preview\.active, unlocks: state\.data\.unlocks, productId \}\)\.unlocked;/,
    '무료 판정이 resolveUnlocked 앞에 있어야 한다',
  );
  // 카드·상품 화면이 p.free 를 직접 본다 (가격·구슬 대신 무료)
  assert.match(src, /const free = Boolean\(p\.free\);/, '상품 카드가 p.free 를 읽는다');
  assert.match(src, /pcard__badge--free">무료</, '무료 배지');
  assert.match(src, /pcard__price--free"><s>\$\{won\(p\.price\)\}<\/s>무료/, '가격 자리 — 정가 취소선 + 무료');
  assert.match(src, /const free = Boolean\(product\.free\);/, '상품 화면이 product.free 를 읽는다');
  assert.ok(!src.includes('✓ 무료 공개'), '상품 화면 머리 무료 공개 칩 삭제 (2026-12-13)');
});

test('main.js — 유료 상품의 잠금·결제 문구는 그대로 남아 있다', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('맛보기 공개 ·'), '미결제 알약 칩 삭제 (2026-12-13)');
  assert.match(src, /data-action="open-pay" data-pid="\$\{product\.id\}">\$\{product\.beads\}구슬\(\$\{won\(product\.price\)\}\)로 전체 열기/, '잠금 해제 버튼');
  assert.match(src, /const \{ visible, hidden \} = splitLockedSection\(sec, index\);/, '잠금 정책 그대로');
});
