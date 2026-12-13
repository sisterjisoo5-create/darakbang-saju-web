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

test('유료 리포트 — 겉과 속·연애·강점·일·궁합 5장이 맛보기와 함께 만들어진다', async () => {
  const { buildReport } = await import('../src/content/report.js');
  const { zodiacIljuSections, partnerBranchesOf } = await import('../src/content/zodiac-ilju.js');
  const chart = computeChart({ calendar: 'solar', year: 1992, month: 10, day: 15, hour: 7, minute: 33, gender: 'female' });

  const r = buildReport('zodiac-ilju', chart, {});
  assert.ok(r, '리포트가 없다');
  assert.equal(r.title, '12띠 × 일주동물');
  assert.equal(r.subtitle, '두 기운이 빚어낸 진짜 나');
  assert.equal(r.summary, null, '앱과 같이 요약 없음');
  assert.equal(r.sections.length, 5);
  assert.deepEqual(r.sections.map((s) => s.id), ['zi-face', 'zi-love', 'zi-traits', 'zi-work', 'zi-match']);

  const [face] = r.sections;
  // 상단 배너 카드(겉·속 원형 + 「별명」 + 겉은 ○○, 속은 ○○.)가 첫 카드로
  // 들어가면서 옛 키커(✦ ○○띠 × ○○ 일주)와 '처음 보이는 모습은 …' 한 줄은
  // 뺐다 (2026-12-13 시연 님 지시). 첫 장은 제목·키커 없이 본문부터 연다.
  assert.equal(face.heading, '', '첫 장 제목 없음');
  assert.equal(face.kicker, '', '첫 장 키커 없음 — 배너 카드로 대체');
  assert.equal(face.freeBlocks, 0, '첫 장 맛보기 블록 없음 (첫 블록이 목록이라 멈춘다)');
  assert.deepEqual(face.blocks.map((b) => b.t), ['jami', 'p', 'p'], '첫 장 블록 구성');
  const allText = JSON.stringify(r.sections);
  assert.ok(!allText.includes('처음 보이는 모습은'), 'headline 한 줄이 남아 있다');
  assert.ok(!allText.includes('오래 보면 드러나는 결은'), 'headline 한 줄이 남아 있다');
  assert.ok(face.blocks.length > face.freeBlocks, '잠금 블록이 있어야 한다');
  const faceText = face.blocks.map((b) => (b.items ? b.items.map((it) => `${it.label} ${it.value} ${it.text}`).join(' ') : b.v)).flat().join(' ');
  assert.ok(faceText.includes('몰래 계산하는 승부사'), '반전 매력이 리포트에 없다');
  assert.ok(faceText.includes('재빠른 재치'), '겉모습 매력이 리포트에 없다');

  const jami = face.blocks.find((b) => b.t === 'jami');
  assert.ok(jami && jami.items.length === 2, '남이 보는 나 · 진짜 나 두 자리');
  assert.deepEqual(jami.items.map((it) => it.label), ['남이 보는 나', '진짜 나']);
  assert.deepEqual(jami.items.map((it) => it.value), ['원숭이띠 · 재빠른 재치', '쥐 · 몰래 계산하는 승부사']);

  // 매력 포인트는 강점 장의 목록 2줄로 들어간다
  const traits = r.sections.find((s) => s.id === 'zi-traits');
  const appeals = traits.blocks.find((b) => b.t === 'li').v;
  assert.equal(appeals.length, 2, '강점 2줄');
  assert.ok(appeals.every((a) => a.length > 15), '강점 줄이 너무 짧다');
  assert.ok(appeals[0].includes('원숭이띠의 기질') && appeals[1].includes('쥐의 기질'), '두 동물 기질 강점');

  // 미결제 상태에서는 첫 카드도 표·리스트를 통째로 내보내지 않는다 (2026-11-23 정책)
  const visible = r.sections.reduce((n, s) => n + Math.min(s.freeBlocks, s.blocks.length), 0);
  assert.ok(visible <= 2, `공개 블록 ${visible}`);
  for (const s of r.sections.slice(1)) assert.equal(s.freeBlocks, 0, `${s.id} 두 번째 카드 공개`);

  // 144조합 모두 웹 로컬 섹션이 만들어진다 (무료 맛보기·잠금 정책용)
  for (const rr of ALL) {
    const secs = zodiacIljuSections({ yearBranch: BRANCHES.findIndex((b) => b.ko === rr.year.branch), dayBranch: BRANCHES.findIndex((b) => b.ko === rr.day.branch) }, { freeBlocks: 2 });
    assert.equal(secs.length, 7, rr.title);
    for (const sec of secs) assert.ok(sec.blocks.length > 0 && sec.freeBlocks > 0, rr.title);
  }

  const pb = partnerBranchesOf('자');
  assert.equal(pb.yukhap.animal, '소');
  assert.deepEqual(pb.samhap.map((b) => b.animal).sort(), ['용', '원숭이'].sort());
});

test('유료 리포트 — 연애·강점·일·궁합 장이 앱 5장 구성으로 추가된다', async () => {
  const { buildReport } = await import('../src/content/report.js');
  const { zodiacIljuSections } = await import('../src/content/zodiac-ilju.js');
  const chart = computeChart({ calendar: 'solar', year: 1992, month: 10, day: 15, hour: 7, minute: 33, gender: 'female' });
  const r = buildReport('zodiac-ilju', chart, {});
  const byId = Object.fromEntries(r.sections.map((s) => [s.id, s]));

  assert.deepEqual(r.sections.map((s) => s.heading),
    ['', '연애와 인간관계', '타고난 강점과 조심할 점', '일하는 방식과 돈 습관', '잘 맞는 동물과 시너지 기운']);
  assert.ok(!r.sections.some((s) => ['zi-collabo', 'zi-rel', 'zi-charm'].includes(s.id)), '옛 장이 남았다');

  // 연애 장 — 첫인상·모르는 나·기질·서운한 지점·성별 매력 소제목
  assert.deepEqual(byId['zi-love'].blocks.filter((b) => b.t === 'sub').map((b) => b.v),
    ['처음 만났을 때, 타인이 보는 첫인상', '내가 모르는 나, 사람들 속에서 오래 보면 나오는 모습',
      '그래서 그랬구나, 태어난 날 동물의 기질', '서운해지는 지점', '성별에 따라 달라지는 매력(여)']);
  // 강점 장 — 빛나는 강점·성별 강점·과해질 때·충전법
  assert.deepEqual(byId['zi-traits'].blocks.filter((b) => b.t === 'sub').map((b) => b.v),
    ['빛나는 강점과 매력', '성별에 따라 달라지는 강점(여)', '과해질 때 조심할 점', '방전될 때 충전법']);
  // 일 장 — 일할 때·돈 쓸 때
  assert.deepEqual(byId['zi-work'].blocks.filter((b) => b.t === 'sub').map((b) => b.v),
    ['일할 때와 협업할 때', '돈 쓸 때와 큰 결정 앞에서']);

  // 궁합 장 — 잘 맞는 띠 kv + lead 2개(마음이 맞는 결·부딪히는 쪽) + 25%/75% 마무리
  const matchKv = byId['zi-match'].blocks.find((b) => b.t === 'kv');
  assert.ok(matchKv && matchKv.v[0][0] === '잘 맞는 띠' && matchKv.v[0][1].includes('뱀띠'), '잘 맞는 띠 없음');
  const leads = byId['zi-match'].blocks.filter((b) => b.t === 'lead');
  assert.equal(leads.length, 2, '궁합 lead 2개');
  assert.ok(leads[0].head.includes('마음이 맞는 결로는 소'), `lead 머리 — ${leads[0].head}`);
  assert.ok(leads[0].v.startsWith(leads[0].head), 'lead 본문은 머리 문장으로 시작');
  assert.ok(leads[1].head.includes('부딪히기 쉬운 쪽은 말'), `lead 머리 — ${leads[1].head}`);
  const closing = byId['zi-match'].blocks[byId['zi-match'].blocks.length - 1];
  assert.ok(closing.v.includes('25%') && closing.v.includes('75%'), '25%/75% 마무리 없음');

  // 144조합 전수 — 웹 로컬 섹션 문장이 깨지지 않는다
  for (const rr of ALL) {
    const secs = zodiacIljuSections({ yearBranch: BRANCHES.findIndex((b) => b.ko === rr.year.branch), dayBranch: BRANCHES.findIndex((b) => b.ko === rr.day.branch) }, { freeBlocks: 2 });
    for (const sec of secs.slice(3)) {
      assert.ok(sec.blocks.length > 0, `${rr.title}/${sec.id} 블록 없음`);
      const texts = sec.blocks.flatMap((b) => (typeof b.v === 'string' ? [b.v] : Array.isArray(b.v) ? b.v.flatMap((x) => (typeof x === 'string' ? [x] : Array.isArray(x) ? x : [])) : []));
      for (const text of texts) {
        assert.ok(!text.includes('undefined'), `${rr.title}/${sec.id}: ${text}`);
        assert.ok(!text.includes('{'), `${rr.title}/${sec.id}: ${text}`);
      }
    }
  }
});

test('리포트 상단 배너 카드 — 앱 ZodiacSummaryBox 구성(겉·속 원형·라벨·별명·부제·일주 메달만 연한 오행색 2px)', async () => {
  const { readFileSync } = await import('node:fs');
  const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');
  const banner = mainJs.slice(mainJs.indexOf('function zodiacBannerHTML'), mainJs.indexOf('function biasBirthLabel'));
  assert.ok(banner.includes('zi-banner'), '배너 카드 클래스');
  assert.ok(banner.includes('겉 · ${esc(zi.year.animal)}띠'), '겉 라벨');
  assert.ok(banner.includes('속 · ${esc(dayAnimal)} 일주'), '속 라벨');
  assert.ok(banner.includes('「${esc(zi.ilju.nick)}」'), '큰 제목 조합 별명');
  assert.ok(banner.includes('겉은 ${esc(zi.year.face)}, 속은 ${esc(zi.day.name)}.'), '부제 겉은 ○○, 속은 ○○.');
  // 메달 테두리는 앱 ZodiacSummaryBox 정본 그대로 — 띠 메달 없음, 일주 메달만 연한 오행색(ELEM_COLORS) 2px, 글로우 없음
  assert.ok(mainJs.includes("const ZODIAC_ELEM_SOFT = { 목: '#7BA88B', 화: '#D08063', 토: '#C2A05F', 금: '#AEB6C2', 수: '#6E8FC9' };"), '앱 연한 오행색 표 그대로');
  assert.ok(banner.includes('ZODIAC_ELEM_SOFT[chart.dayMaster && chart.dayMaster.ohaeng]'), '일주 메달은 일간 오행 연한 색');
  assert.ok(banner.includes("|| '#d9b96a'"), '앱과 같은 폴백 색');
  assert.ok(banner.includes('style="border:none;box-shadow:none"'), '띠 메달 테두리·그림자 없음');
  assert.ok(banner.includes('style="border:none;box-shadow:0 0 0 2px ${dayRing}"'), '일주 메달 2px 테두리만');
  assert.ok(!banner.includes('COMPAT_ELEM_RING'), '배너에 진한 오행색(VIVID) 없음');
  assert.ok(!banner.includes('0 0 30px'), '배너 메달 글로우 없음');
  assert.ok(!banner.includes('처음 보이는 모습은'), 'headline 한 줄 부재 유지');
  assert.ok(!banner.includes('sheet__stamp') && !banner.includes('sheet__kicker'), '배너에 키커·스탬프 없음');
  // 리포트 화면에서 12띠 상품일 때만 섹션 카드 앞에 배너가 들어간다
  assert.ok(mainJs.includes("product.id === 'zodiac-ilju' ? zodiacBannerHTML(state.chart) : ''"), '배너 삽입 위치');
  // 제목·키커가 빈 장은 헤더(키커·스탬프) 없이 본문부터
  assert.ok(mainJs.includes('sec.heading || sec.kicker'), '빈 제목 장 헤더 생략');
  assert.ok(css.includes('.zi-banner .zi-teaser__badge'), '배너 메달 크기 CSS');
  // 무료 사주팔자 화면 12띠 카드(poke 4불릿·seen/real·전체 명판 보기)는 그대로
  const free = mainJs.slice(mainJs.indexOf('function zodiacIljuHTML'), mainJs.indexOf('function BOKDEOK_STAR_LINE'));
  assert.ok(free.includes('zi-ilju__poke') && free.includes('남이 보는 나') && free.includes('진짜 나'), '무료 카드 poke·seen/real 유지');
  assert.ok(free.includes('전체 명판 보기'), '무료 카드 전체 명판 보기 유지');
});
