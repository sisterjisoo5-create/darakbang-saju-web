// 60갑자 일주 — 팩폭 + 공감 소개글 검증
// 2026-11-22 시연 님 지시: 무료 「12띠 × 일주 동물」 카드를 공유용 밈으로 보강.
// 실행: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ILJU_60, ILJU_KEYS, iljuEntry } from '../src/content/ilju-60.js';
import { STEMS, BRANCHES } from '../src/engine/constants.js';
import { computeChart } from '../src/engine/saju.js';
import { zodiacIljuReading } from '../src/content/zodiac-ilju.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');

/** 60갑자 순서 — 갑자, 을축, 병인 … 계해 */
const GANJI_60 = Array.from({ length: 60 }, (_, i) => `${STEMS[i % 10].ko}${BRANCHES[i % 12].ko}`);

test('60일주 — 60갑자 순서 그대로 60개가 모두 있다', () => {
  assert.equal(ILJU_KEYS.length, 60, `일주 ${ILJU_KEYS.length}개`);
  assert.deepEqual([...ILJU_KEYS].sort(), [...GANJI_60].sort(), '60갑자와 정확히 같은 목록');
  assert.equal(new Set(ILJU_KEYS).size, 60, '중복 키 없음');
});

test('60일주 — 별명·캐치프레이즈·찔리는 특징 4가지·겉과 속이 빈칸 없이 들어 있다', () => {
  for (const key of GANJI_60) {
    const e = ILJU_60[key];
    assert.ok(e, `${key} 일주가 없다`);
    assert.ok(e.nick.length >= 3 && e.nick.length <= 16, `${key} 별명 길이 ${e.nick}`);
    assert.ok(e.call.length >= 10, `${key} 캐치프레이즈 ${e.call}`);
    assert.equal(e.poke.length, 4, `${key} 특징 ${e.poke.length}가지`);
    for (const line of e.poke) {
      assert.ok(line.length >= 18, `${key} 특징이 너무 짧다: ${line}`);
      assert.ok(!/[<>]/.test(line), `${key} 태그 문자 금지: ${line}`);
    }
    assert.ok(e.seen.length >= 6, `${key} 남이 보는 나 ${e.seen}`);
    assert.ok(e.real.length >= 6, `${key} 진짜 나 ${e.real}`);
    assert.notEqual(e.seen, e.real, `${key} 겉과 속이 같다`);
  }
});

test('60일주 — 문장이 서로 겹치지 않는다 (같은 말 복붙 금지)', () => {
  const nick = new Set();
  const call = new Set();
  const poke = new Set();
  const seen = new Set();
  const real = new Set();
  for (const key of GANJI_60) {
    const e = ILJU_60[key];
    assert.ok(!nick.has(e.nick), `${key} 별명 중복: ${e.nick}`);
    assert.ok(!call.has(e.call), `${key} 캐치프레이즈 중복: ${e.call}`);
    nick.add(e.nick);
    call.add(e.call);
    for (const line of e.poke) {
      assert.ok(!poke.has(line), `${key} 특징 중복: ${line}`);
      poke.add(line);
    }
    assert.ok(!seen.has(e.seen), `${key} 남이 보는 나 중복: ${e.seen}`);
    assert.ok(!real.has(e.real), `${key} 진짜 나 중복: ${e.real}`);
    seen.add(e.seen);
    real.add(e.real);
  }
});

test('60일주 — 앱 정본 합쇼체 긴 풀이 톤이다 (2026-12-13 동기화)', () => {
  const text = GANJI_60.map((k) => [ILJU_60[k].call, ...ILJU_60[k].poke, ILJU_60[k].seen, ILJU_60[k].real].join(' ')).join(' ');
  // 합쇼체 어미 변주 + 생활 장면 일상어
  for (const word of ['입니다', '셈이죠', '니까요', '거든요', '카톡', '약속', '사람']) {
    assert.ok(text.includes(word), `구어 표현이 없다: ${word}`);
  }
  // 옛 카드의 점잖은 소개 문구가 그대로 남아 있지 않다
  assert.ok(!text.includes('이성이 \"이 사람과 있으면'), '옛 점잖은 문구가 일주 소개에 남아 있다');
});

test('60일주 — 실제 명식의 일주가 그 사람의 소개글로 연결된다', () => {
  const chart = computeChart({ calendar: 'solar', year: 1991, month: 5, day: 7, hour: 18, minute: 22, gender: 'female' });
  assert.equal(chart.pillars.day.ko, '정축');
  const r = zodiacIljuReading(chart);
  assert.ok(r.ilju, '일주 소개글이 붙지 않았다');
  assert.equal(r.ilju.ko, '정축');
  assert.equal(r.ilju.han, '丁丑');
  assert.equal(r.ilju.nick, '외양간의 촛불');
  assert.equal(r.ilju.poke.length, 4);
  assert.equal(ILJU_60['정축'].seen, r.ilju.seen);
});

test('60일주 — 60일을 돌면 60개 일주가 하나씩 다 나온다', () => {
  const seen = new Set();
  for (let d = 0; d < 60; d += 1) {
    const date = new Date(Date.UTC(2026, 0, 1 + d));
    const chart = computeChart({
      calendar: 'solar',
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: 12,
      minute: 0,
      gender: 'female',
    });
    const r = zodiacIljuReading(chart);
    assert.ok(r.ilju, `${chart.pillars.day.ko} 일주의 소개글이 없다`);
    seen.add(r.ilju.ko);
  }
  assert.equal(seen.size, 60, `60일 동안 나온 일주 ${seen.size}종`);
});

test('무료 카드 — 별명·캐치프레이즈 + poke 4불릿 + seen/real 2칸 박스, 공유 저장 버튼은 삭제 (2026-12-13 시연 님 긴급 수정)', () => {
  const start = mainJs.indexOf('function zodiacIljuHTML');
  const end = mainJs.indexOf('/** 자미두수 슬림 카드');
  assert.ok(start > 0 && end > start, 'zodiacIljuHTML 블록을 찾을 수 있다');
  const block = mainJs.slice(start, end);

  assert.ok(block.includes('id="zodiac-share"'), '공유 캡처 대상 카드');
  assert.ok(block.includes('zi-teaser__nick'), '별명 자리');
  assert.ok(block.includes('zi-ilju__call'), '캐치프레이즈 자리');
  // 앱 WonyoukCard 구조: call 아래 poke 4개 불릿 + 남이 보는 나/진짜 나 2칸 박스
  assert.ok(block.includes('class="zi-ilju__poke"'), 'poke 불릿 목록');
  assert.ok(block.includes('ij.poke.map'), 'poke 4줄을 그대로 출력');
  assert.ok(block.includes('class="zi-ilju__pair"'), 'seen/real 2칸 박스');
  assert.ok(block.includes('남이 보는 나') && block.includes('${esc(ij.seen)}'), '왼쪽 남이 보는 나 = seen');
  assert.ok(block.includes('진짜 나') && block.includes('${esc(ij.real)}'), '오른쪽 진짜 나 = real');
  // 유료 리포트 첫 배너 문단은 무료 카드에 넣지 않는다
  assert.ok(!block.includes("buildPaidReport('zodiac-ilju'"), '유료 빌더 longHTML 삭제');
  assert.ok(!block.includes('zi-long'), '긴 풀이 영역 삭제');
  // 공유용 이미지 저장 버튼·안내·반전 멘트 삭제, 전체 명판 보기
  assert.ok(!block.includes('data-action="save-zodiac"'), '공유용 이미지 저장 버튼 삭제');
  assert.ok(!block.includes('공유용 이미지 저장'), '버튼 문구 삭제');
  assert.ok(!block.includes('다락방 이름이 작게 들어가요'), '브랜딩 안내 삭제');
  assert.ok(!block.includes('zi-teaser__hook'), '반전 모습 멘트 삭제');
  assert.ok(block.includes('>전체 명판 보기</a>'), '전체 명판 보기 버튼');
  // 결제 버튼은 캡처 대상에서 제외 유지
  assert.match(block, /class="zi-teaser__cta" data-capture-skip/, '결제 버튼 줄은 캡처 제외');

  // 화면 스타일
  assert.match(css, /\.zi-teaser__nick\s*\{[^}]*font-family:\s*var\(--serif\)/);
  assert.match(css, /\.zi-ilju__poke li\s*\{[^}]*line-height:/);
  assert.match(css, /\.zi-ilju__pair\s*\{[^}]*grid-template-columns:\s*repeat\(2, 1fr\)/);
  assert.ok(!css.includes('.zi-long'), '삭제된 긴 풀이 CSS도 남지 않는다');
  assert.ok(!css.includes('.zi-card__actions'), '삭제된 버튼 줄 CSS도 남지 않는다');
});

test('12띠 × 일주 동물 — 캐릭터는 크림색 원형 배지 위에 얹힌다 (남색 배경에 묻히지 않게)', () => {
  const start = mainJs.indexOf('function zodiacIljuHTML');
  const end = mainJs.indexOf('/** 자미두수 슬림 카드');
  const block = mainJs.slice(start, end);

  // 마크업 — 두 캐릭터 모두 배지 감싸개 안에 들어간다
  assert.equal((block.match(/class="zi-teaser__badge"/g) || []).length, 2, '겉·속 캐릭터 둘 다 배지 안에');
  assert.equal((block.match(/zi-teaser__badge"><img /g) || []).length, 2, '배지 바로 안이 캐릭터 이미지');

  // 스타일 — 크림색 원형 + 금빛 테두리, 그림자를 그림에 직접 주지 않는다
  assert.match(css, /\.zi-teaser__badge\s*\{[^}]*border-radius:\s*50%/);
  assert.match(css, /\.zi-teaser__badge\s*\{[^}]*background:\s*radial-gradient/);
  assert.match(css, /\.zi-teaser__badge\s*\{[^}]*#f6ecd6/);
  assert.match(css, /\.zi-teaser__badge img\s*\{[^}]*object-fit:\s*contain/);
  assert.ok(!/\.zi-teaser__face img\s*\{[^}]*drop-shadow/.test(css), '크림 배지 위에서는 검은 그림자를 쓰지 않는다');
});

test('iljuEntry — 없는 간지는 null', () => {
  assert.equal(iljuEntry('없는주'), null);
  assert.equal(iljuEntry(''), null);
  assert.equal(iljuEntry(undefined), null);
});
