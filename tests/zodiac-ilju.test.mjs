// 12띠 × 일주 동물 — 144 조합 풀이 검증
// 실행: npm test
import test from 'node:test';
import assert from 'node:assert/strict';

import { computeChart } from '../src/engine/saju.js';
import { BRANCHES } from '../src/engine/constants.js';
import {
  zodiacIljuReading,
  allZodiacIljuReadings,
  relationKeyOf,
  elementKeyOf,
  YEAR_FACE,
  DAY_HEART,
  PAIR_RELATION,
} from '../src/content/zodiac-ilju.js';

const ALL = allZodiacIljuReadings();
const REL_KEYS = new Set(Object.keys(PAIR_RELATION));

test('12띠 × 12일주 = 144 조합이 모두 만들어진다', () => {
  assert.equal(ALL.length, 144);
  assert.equal(ALL.filter((r) => r).length, 144);
});

test('모든 조합에 제목·헤드라인·문단·매력 포인트가 빈칸 없이 들어 있다', () => {
  for (const r of ALL) {
    assert.ok(r.title.includes('띠 × '), r.title);
    assert.ok(r.headline.startsWith('겉은 '), r.headline);
    assert.ok(r.paragraphs.first.length > 40, r.title);
    assert.ok(r.paragraphs.reversal.length > 40, r.title);
    assert.ok(r.paragraphs.together.length > 40, r.title);
    assert.ok(r.oneLine.length > 30, r.title);
    assert.equal(r.appeals.length, 3);
    for (const a of r.appeals) assert.ok(a.length > 15, `${r.title} · ${a}`);
    assert.ok(r.tip.length > 15, r.title);
    assert.ok(r.relation.line.length > 30, r.title);
    assert.ok(r.element.line.length > 20, r.title);
  }
});

test('144 조합의 헤드라인·한 줄 요약·관계 문단이 서로 겹치지 않는다', () => {
  assert.equal(new Set(ALL.map((r) => r.headline)).size, 144);
  assert.equal(new Set(ALL.map((r) => r.oneLine)).size, 144);
  assert.equal(new Set(ALL.map((r) => r.paragraphs.together)).size, 144);
});

test('년지 겉모습 12종 · 일지 반전 매력 12종이 각각 12번씩 나온다', () => {
  assert.equal(Object.keys(YEAR_FACE).length, 12);
  assert.equal(Object.keys(DAY_HEART).length, 12);
  const first = new Map();
  for (const r of ALL) first.set(r.paragraphs.first, (first.get(r.paragraphs.first) || 0) + 1);
  assert.equal(first.size, 12);
  for (const n of first.values()) assert.equal(n, 12);
});

test('지지 관계 — 같은 동물·육합·삼합·충·원진을 명리 표대로 잡는다', () => {
  assert.equal(relationKeyOf('자', '자'), 'same');
  assert.equal(relationKeyOf('축', '축'), 'same');
  assert.equal(relationKeyOf('자', '축'), '육합');
  assert.equal(relationKeyOf('오', '미'), '육합');
  assert.equal(relationKeyOf('신', '자'), '삼합');
  assert.equal(relationKeyOf('인', '오'), '삼합');
  assert.equal(relationKeyOf('자', '오'), '충');
  assert.equal(relationKeyOf('묘', '유'), '충');
  assert.equal(relationKeyOf('자', '묘'), '형');
  assert.equal(relationKeyOf('자', '미'), '원진');
  assert.equal(relationKeyOf('자', '유'), '파');
  assert.equal(relationKeyOf('진', '술'), '충');
  assert.equal(relationKeyOf(0, 1), '육합'); // 인덱스로도 같은 결과
});

test('오행 관계 — 상생·상극·같은 기운을 지지 오행으로 가른다', () => {
  assert.equal(elementKeyOf('신', '자'), '상생'); // 금 → 수
  assert.equal(elementKeyOf('자', '인'), '상생'); // 수 → 목
  assert.equal(elementKeyOf('인', '오'), '상생'); // 목 → 화
  assert.equal(elementKeyOf('자', '자'), '같음');
  assert.equal(elementKeyOf('진', '술'), '같음'); // 토 · 토
  assert.equal(elementKeyOf('자', '오'), '상극'); // 수 ↔ 화
  assert.equal(elementKeyOf('묘', '유'), '상극'); // 목 ↔ 금
});

test('관계 키는 정해진 8종 안에서만 나오고, 모든 종류가 실제로 쓰인다', () => {
  const used = new Set(ALL.map((r) => r.relation.key));
  for (const k of used) assert.ok(REL_KEYS.has(k), k);
  assert.deepEqual([...used].sort(), [...REL_KEYS].sort());
});

test('조사와 문장부호가 깨지지 않는다 — 자리표시자·undefined·중복 조사 없음', () => {
  const texts = ALL.flatMap((r) => [
    r.title, r.headline, r.oneLine, r.tip, r.relation.line, r.element.line,
    r.paragraphs.first, r.paragraphs.reversal, r.paragraphs.together,
    ...r.appeals,
  ]);
  for (const t of texts) {
    assert.ok(!t.includes('undefined'), t);
    assert.ok(!t.includes('{'), t);
    assert.ok(!t.includes('=>'), t);
    assert.ok(!/이이에요|예예요|가가 |를를 |을을 /.test(t), t);
    const quotes = (t.match(/'/g) || []).length;
    assert.equal(quotes % 2, 0, t);
  }
  // 받침에 따른 서술격 조사
  assert.match(ALL[0].paragraphs.together, /쥐입니다/);
  assert.match(ALL[13].paragraphs.together, /소입니다/);
  assert.match(ALL[26].paragraphs.together, /호랑이입니다/);
  assert.match(ALL[91].oneLine, /'[^']+'으로 기억하지만|'[^']+'로 기억하지만/);
});

test('실제 원국 — 1992-10-15 07:33 여(임신년 갑자일)는 원숭이띠 × 쥐 일주', () => {
  const chart = computeChart({ calendar: 'solar', year: 1992, month: 10, day: 15, hour: 7, minute: 33, gender: 'female' });
  assert.equal(chart.ok, true);
  const r = zodiacIljuReading(chart);
  assert.equal(r.title, '원숭이띠 × 쥐 일주');
  assert.equal(r.year.animal, '원숭이');
  assert.equal(r.day.animal, '쥐');
  assert.equal(r.relation.key, '삼합'); // 신 · 자
  assert.equal(r.element.key, '상생'); // 금 → 수
  assert.match(r.headline, /겉은 재빠른 재치, 속은 몰래 계산하는 승부사/);
});

test('같은 입력이면 언제나 같은 문장 — 결정론적', () => {
  const a = zodiacIljuReading({ yearBranch: 8, dayBranch: 0 });
  const b = zodiacIljuReading({ yearBranch: 8, dayBranch: 0 });
  assert.deepEqual(a, b);
});

test('입력이 없거나 지지가 이상하면 null', () => {
  assert.equal(zodiacIljuReading(null), null);
  assert.equal(zodiacIljuReading({}), null);
  assert.equal(relationKeyOf('없음', '자'), null);
  assert.equal(elementKeyOf(99, 0), null);
});

test('12띠·12일주 동물 이름이 지지 표와 일치한다', () => {
  for (const b of BRANCHES) {
    assert.equal(YEAR_FACE[b.ko].animal, b.animal);
    assert.equal(DAY_HEART[b.ko].animal, b.animal);
  }
});

/* ── 유료 상품(990원 · 1구슬) 연결 ───────────────── */
test('12띠 × 일주동물은 990원 1구슬 상품으로 등록되어 있다', async () => {
  const { PRODUCTS, productById, BEAD_PRICE, BEAD_USABLE_ITEMS } = await import('../src/config/products.js');
  const p = productById('zodiac-ilju');
  assert.ok(p, '상품이 없다');
  assert.equal(p.name, '12띠 × 일주동물');
  assert.equal(p.beads, 1);
  assert.equal(p.price, 990);
  assert.equal(p.beads * BEAD_PRICE, p.price);
  assert.equal(p.requirePartner, false);
  assert.equal(p.char, 'monkey', '카드 이미지는 원숭이 캐릭터여야 한다');
  assert.deepEqual(p.hook, ['내 띠와 나의 일주동물을 통해 보는', '겉과 속의 반전 매력']);
  assert.equal(p.desc, undefined, '카드 문구는 hook 두 줄로만 — desc 없이');
  assert.ok(PRODUCTS.some((x) => x.id === 'zodiac-ilju'));
  assert.ok(BEAD_USABLE_ITEMS.some((i) => i.name === '12띠 × 일주동물' && i.beads === 1), '구슬 사용 상품 목록에 없다');
});

test('유료 리포트 — 두 얼굴·관계·매력 포인트 3장이 맛보기와 함께 만들어진다', async () => {
  const { buildReport } = await import('../src/content/report.js');
  const { zodiacIljuSections, partnerBranchesOf } = await import('../src/content/zodiac-ilju.js');
  const chart = computeChart({ calendar: 'solar', year: 1992, month: 10, day: 15, hour: 7, minute: 33, gender: 'female' });

  const r = buildReport('zodiac-ilju', chart, {});
  assert.ok(r, '리포트가 없다');
  assert.equal(r.title, '12띠 × 일주동물');
  assert.equal(r.subtitle, '원숭이띠 × 쥐 일주');
  assert.equal(r.summary, null, '앱과 같이 요약 없음');
  assert.equal(r.sections.length, 6);
  assert.deepEqual(r.sections.map((s) => s.id), ['zi-face', 'zi-collabo', 'zi-rel', 'zi-traits', 'zi-match', 'zi-charm']);

  const [face, collabo, rel] = r.sections;
  assert.equal(face.heading, '겉모습 × 속마음', '앱 1장 제목');
  assert.equal(face.freeBlocks, 2, '첫 장 맛보기는 한 줄 요약 + 첫 문단');
  assert.ok(face.blocks.length > face.freeBlocks, '잠금 블록이 있어야 한다');
  const reverse = face.blocks.map((b) => b.v).join(' ');
  assert.ok(reverse.includes('몰래 계산하는 승부사'), '반전 매력이 리포트에 없다');

  const jami = rel.blocks.find((b) => b.t === 'jami');
  assert.ok(jami && jami.items.length === 2, '남이 보는 나 · 진짜 나 두 자리');
  assert.deepEqual(jami.items.map((it) => it.label), ['남이 보는 나', '진짜 나']);

  const charm = r.sections.find((s) => s.id === 'zi-charm');
  const appeals = charm.blocks.find((b) => b.t === 'li').v;
  assert.equal(appeals.length, 3);
  assert.ok(appeals.every((a) => a.length > 15), '매력 포인트 3줄');

  // 미결제 상태에서는 첫 카드도 표·리스트를 통째로 내보내지 않는다 (2026-11-23 정책)
  const visible = r.sections.reduce((n, s) => n + Math.min(s.freeBlocks, s.blocks.length), 0);
  assert.ok(visible <= 2, `공개 블록 ${visible}`);
  for (const s of r.sections.slice(1)) assert.equal(s.freeBlocks, 0, `${s.id} 두 번째 카드 공개`);

  // 144조합 모두 리포트 섹션이 만들어진다
  for (const rr of ALL) {
    const secs = zodiacIljuSections({ yearBranch: BRANCHES.findIndex((b) => b.ko === rr.year.branch), dayBranch: BRANCHES.findIndex((b) => b.ko === rr.day.branch) }, { freeBlocks: 2 });
    assert.equal(secs.length, 7, rr.title);
    for (const sec of secs) assert.ok(sec.blocks.length > 0 && sec.freeBlocks > 0, rr.title);
  }

  const pb = partnerBranchesOf('자');
  assert.equal(pb.yukhap.animal, '소');
  assert.deepEqual(pb.samhap.map((b) => b.animal).sort(), ['용', '원숭이'].sort());
});

test('유료 리포트 — 콜라보·겉과 속·장단점·성격 궁합 4장이 추가된다', async () => {
  const { buildReport } = await import('../src/content/report.js');
  const { zodiacIljuSections } = await import('../src/content/zodiac-ilju.js');
  const chart = computeChart({ calendar: 'solar', year: 1992, month: 10, day: 15, hour: 7, minute: 33, gender: 'female' });
  const r = buildReport('zodiac-ilju', chart, {});
  const byId = Object.fromEntries(r.sections.map((s) => [s.id, s]));

  // 2장 콜라보 · 3장 겉과 속 · 4장 장단점 · 5장 성격 궁합 (앱 6장 구성)
  assert.equal(byId['zi-rel'].heading, '남이 보는 나와 진짜 나, 그 사이');
  assert.ok(!r.sections.some((s) => s.heading.includes('관계-겉과 속이 만나는 방식')), '옛 제목이 남았다');
  assert.ok(byId['zi-rel'].blocks.some((b) => b.t === 'jami' && b.items.length === 2), '남이 보는 나 · 진짜 나 목록 없음');

  // 2장 콜라보 · 4장 장단점 · 5장 성격 궁합
  assert.ok(byId['zi-collabo'].heading.includes('두 동물이 만난'), byId['zi-collabo'].heading);
  assert.deepEqual(byId['zi-traits'].blocks.filter((b) => b.t === 'sub').map((b) => b.v),
    ['나의 장점', '조심하면 좋은 단점', '스트레스 받을 때 · 지칠 때']);
  assert.ok(byId['zi-traits'].blocks.some((b) => b.t === 'p' && b.v.includes('지치는 순간의 내 반응')), '지칠 때 마무리 문단 없음');
  const matchKv = byId['zi-match'].blocks.find((b) => b.t === 'kv');
  assert.ok(matchKv && matchKv.v[0][0] === '잘 맞는 띠' && matchKv.v[0][1].includes('뱀띠'), '잘 맞는 띠 없음');
  assert.ok(byId['zi-match'].blocks.some((b) => b.t === 'p' && b.v.includes('부딪히기 쉬운 쪽은 말 일주')), '부딪히는 일주 없음');

  // 144조합 전수 — 새 4장 모두 블록이 있고, 문장이 깨지지 않는다
  for (const rr of ALL) {
    const secs = zodiacIljuSections({ yearBranch: BRANCHES.findIndex((b) => b.ko === rr.year.branch), dayBranch: BRANCHES.findIndex((b) => b.ko === rr.day.branch) }, { freeBlocks: 2 });
    for (const sec of secs.slice(3)) {
      assert.ok(sec.blocks.length > 0, `${rr.title}/${sec.id} 블록 없음`);
      const texts = sec.blocks.flatMap((b) => (typeof b.v === 'string' ? [b.v] : Array.isArray(b.v) ? b.v.flatMap((x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x : [])) : []));
      for (const t of texts) {
        assert.ok(!t.includes('undefined'), `${rr.title}/${sec.id}: ${t}`);
        assert.ok(!t.includes('{'), `${rr.title}/${sec.id}: ${t}`);
      }
    }
  }
});
