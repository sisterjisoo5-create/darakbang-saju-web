// 무료 원국 결과 화면 문구 — 오행 온도 섹션(제목·짧은 설명) · 12띠 × 일주 동물 카드(멘트·버튼) 고정 검사
// 화면 렌더 결과는 scripts/check-free-v11.py 가 브라우저로 확인하고, 여기서는 원본 마크업이 새 사양인지 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/components.css', import.meta.url), 'utf8');

const TEMP_SUB = '내 사주의 따뜻한 기운(불·나무)과 서늘한 기운(물·쇠) 비율로 본 타고난 온도';
const ZI_HOOK_GONE = '이성에게 보이는 나의 반전 모습은? 어필 포인트 3가지, 연애할 때 내가 조심해야 할 포인트까지';

const ziBlock = () => {
  const start = mainJs.indexOf('function zodiacIljuHTML');
  const end = mainJs.indexOf('/** 자미두수 슬림 카드');
  assert.ok(start > 0 && end > start, 'zodiacIljuHTML 블록을 찾을 수 있다');
  return mainJs.slice(start, end);
};

test('오행 온도 — 제목은 숫자 없이 「오행 온도」만 남는다', () => {
  assert.match(mainJs, /<h3>오행 온도<\/h3>/);
  assert.ok(!mainJs.includes('오행 온도 ${chart.ohaeng.temp}°C'), '제목에 온도 수치가 붙지 않는다');
  // 오른쪽 수치(온도 게이지)는 그대로 남는다
  assert.ok(mainJs.includes("${chart.ohaeng.temp}°C<small>${chart.ohaeng.label}</small>"));
});

test('오행 온도 — 제목 아래 짧은 설명 한 줄이 들어간다', () => {
  assert.ok(mainJs.includes(`class="temp-sub">${TEMP_SUB}</p>`), '짧은 설명(2안) 문구가 그대로 들어간다');
  assert.match(css, /\.temp-sub\s*\{[^}]*font-size:\s*12\.5px/);
  // 제목 → 설명 → 게이지 순서
  const iTitle = mainJs.indexOf('<h3>오행 온도</h3>');
  const iSub = mainJs.indexOf('class="temp-sub"');
  const iScale = mainJs.indexOf('${tempScaleHTML(chart)}');
  assert.ok(iTitle < iSub && iSub < iScale, '제목 → 짧은 설명 → 온도 게이지 순서');
});

test('오행 온도 — 긴 설명 박스와 부족한/강한 기운 안내 박스를 지웠다', () => {
  assert.ok(!mainJs.includes('temp-note'), '긴 설명 박스 마크업과 클래스가 남지 않는다');
  assert.ok(!css.includes('.temp-note'), '긴 설명 박스 CSS 도 남지 않는다');
  for (const gone of [
    '이 온도는',
    '부족한 오행을 알려주는 숫자가',
    '6°C~38°C 기질 온도',
    '이 기운이 비어 있는 사주예요',
    '가장 강한 기운은',
    '다섯 기운이 모두 있는 사주예요',
  ]) {
    assert.ok(!mainJs.includes(gone), `삭제 문구가 남지 않는다: ${gone}`);
  }
  // 막대 그래프는 그대로 남는다
  assert.ok(mainJs.includes('${ohaengBarsHTML(chart)}'));
});

test('12띠 × 일주 동물 — 앱 WonyoukCard 구조 복구 + 하단 멘트·버튼 정리 (2026-12-13 시연 님 긴급 수정)', () => {
  const zi = ziBlock();
  // 앱 WonyoukCard 구조: call 아래 poke 4개 불릿 + 남이 보는 나/진짜 나 2칸 박스
  assert.ok(!zi.includes('찔리는 내 특징 셋'), '짧은 요약 라벨이 남지 않는다');
  assert.ok(zi.includes('class="zi-ilju__poke"'), 'poke 불릿 목록이 있다');
  assert.ok(zi.includes('ij.poke.map'), 'poke 4줄(4번째 항목 포함)을 그대로 출력한다');
  assert.ok(zi.includes('class="zi-ilju__pair"'), 'seen/real 2칸 박스가 있다');
  assert.ok(zi.includes('${esc(ij.seen)}') && zi.includes('${esc(ij.real)}'), 'seen·real을 그대로 보여 준다');
  // 유료 리포트 첫 배너 문단은 무료 카드에 넣지 않는다
  assert.ok(!zi.includes("buildPaidReport('zodiac-ilju'"), '유료 빌더 longHTML이 남지 않는다');
  assert.ok(!zi.includes('zi-long'), '긴 풀이 영역이 남지 않는다');
  // 삭제 3종: 공유용 이미지 저장 버튼·카톡 안내·반전 모습 멘트
  assert.ok(!zi.includes('공유용 이미지 저장'), '공유용 이미지 저장 버튼 삭제');
  assert.ok(!zi.includes('카톡·인스타에 올릴 한 장'), '카톡 안내 문구 삭제');
  assert.ok(!zi.includes(ZI_HOOK_GONE), '반전 모습 멘트 삭제');
  assert.ok(!mainJs.includes('save-zodiac'), '삭제된 버튼의 핸들러도 남지 않는다');
  // 전체 열람 보기 -> 전체 명판 보기 (앱과 동일)
  assert.ok(zi.includes('>전체 명판 보기</a>'), '미리보기 버튼 문구가 전체 명판 보기');
  assert.ok(!zi.includes('전체 열람 보기'), '옛 버튼 문구가 남지 않는다');
  // 겉·속 한 줄과 결제 안내는 유지
  assert.ok(zi.includes('class="zi-teaser__line"'));
  assert.ok(zi.includes('결제 후 1초 만에 열리고'));
});

test('12띠 × 일주 동물 — 카드 한 줄에서 「{띠} × {일주동물} 일주 —」 접두사를 지웠다', () => {
  const zi = ziBlock();
  const i = zi.indexOf('class="zi-teaser__line"');
  const line = zi.slice(i, zi.indexOf('</p>', i) + 4);
  assert.ok(line.length > 4, '한 줄 블록을 찾을 수 있다');
  assert.ok(!line.includes('${esc(zi.title)}'), 'title(띠 × 일주동물) 접두사를 쓰지 않는다');
  assert.ok(!/띠 × [^<]*일주 —/.test(line), `띠 × 일주동물 — 접두사가 남지 않는다: ${line}`);
  // 콤보 한 줄 요약만 깔끔히 노출 — 「겉은 …, 속은 ….」
  assert.equal(
    line,
    'class="zi-teaser__line">겉은 ${esc(zi.year.face)}, 속은 ${esc(zi.day.name)}.</p>',
    `겉·속 요약만 남는다: ${line}`,
  );
});

test('12띠 × 일주 동물 — 「맛보기 더 보기」 없이 990원 결제 버튼 하나만', () => {
  const zi = ziBlock();
  assert.ok(!zi.includes('맛보기 더 보기'), '맛보기 더 보기 버튼이 없다');
  assert.ok(!mainJs.includes('맛보기 더 보기'), '다른 곳에도 맛보기 더 보기 링크가 없다');
  assert.equal((zi.match(/data-action="open-pay"/g) || []).length, 1, '결제 버튼은 하나');
  assert.ok(zi.includes(`data-action="open-pay" data-pid="\${product.id}">1구슬(990원)으로 전체 열기 →</button>`));
  // 카드 안 버튼/링크는 결제 버튼 1개뿐 (남은 유령 링크·핸들러 없음)
  const cta = zi.slice(zi.indexOf('zi-teaser__cta'), zi.indexOf('zi-teaser__note'));
  // 일반 결제 버튼 + 검수용 미리보기일 때만 나오는 전체 명판 링크 (둘 중 하나만 렌더된다)
  assert.equal((cta.match(/<(button|a)\b/g) || []).length, 2, 'CTA 영역에 버튼 하나 + 미리보기 링크 하나');
  assert.equal((cta.match(/data-action="open-pay"/g) || []).length, 1, '결제 버튼은 하나');
  assert.match(cta, /preview\.active[\s\S]*href="#\/product\/\$\{product\.id\}"/, '미리보기일 때만 전체 명판 링크');
  assert.ok(!cta.includes('btn--ghost'), '유령 버튼 스타일이 남지 않는다');
  assert.ok(!css.includes('.zi-teaser__hook b'), '쓰지 않는 멘트 강조 CSS 를 지웠다');
});

/* ── 자미두수 무료 카드 — 명궁 + 복덕궁 (2026-11-22 시연 님 지시) ──
   신궁("나중의 나를 결정합니다")은 어린 친구들에게 부담이 될 수 있어 무료 카드에서 뺀다.
   유료 자미두수 심층 리포트(report-extra.js · jami-board.js)의 신궁은 그대로 둔다. */
test('자미두수 무료 카드 — 신궁 대신 복덕궁(마음·행복 포인트)', () => {
  const start = mainJs.indexOf('/** 자미두수 슬림 카드');
  const end = mainJs.indexOf('function resultView');
  assert.ok(start > 0 && end > start, 'jamiSlimHTML 블록을 찾을 수 있다');
  const slim = mainJs.slice(start, end);

  // 제목·부제 — 앱과 동일 (간지·오행국·배우자 운 표기 없음)
  assert.ok(slim.includes('나의 핵심 자미두수'), '제목이 나의 핵심 자미두수');
  assert.ok(!mainJs.includes('별자리'), '웹 화면에 별자리 표기가 남지 않는다');
  assert.ok(slim.includes('타고난 중심과 마음·행복의 자리'), '부제가 타고난 중심과 마음·행복의 자리');
  assert.ok(!slim.includes('명궁 ${'), '제목에 명궁 자리 표기가 남지 않는다');
  assert.ok(!slim.includes('배우자 운'), '부제에 배우자 운이 남지 않는다');
  assert.ok(slim.includes('무료에서는 핵심 두 자리만 먼저 열려요.'), '잠금 안내 작은 글씨가 핵심 두 자리 기준이다');
  assert.ok(!slim.replace(/^\/\*\*[^]*?\*\//, '').includes('신궁'), '무료 카드에 신궁 문구가 남지 않는다 (주석 제외)');
  assert.ok(!slim.includes('나이가 들수록 마음이 기우는 방향'), '옛 신궁 설명 문구가 남지 않는다');
  assert.ok(!slim.includes('jami.sinBranch'), '신궁 지지 데이터를 쓰지 않는다');

  // 두 박스 — 명궁(나의 핵심 자리) + 복덕궁(마음·행복 자리), 톤 통일 (둘 다 금색)
  assert.ok(slim.includes('<b>명궁</b><span class="jami3__desc">(나의 핵심 자리)</span>'), '명궁 박스 유지');
  assert.ok(slim.includes('<b>복덕궁</b><span class="jami3__desc">(마음·행복 자리)</span>'), '복덕궁 박스 신설');
  assert.ok(slim.includes('jami.bokdeokPalace'), '엔진의 복덕궁 데이터를 그대로 쓴다');
  assert.equal((slim.match(/jami3__item--main/g) || []).length, 2, '명궁·복덕궁 둘 다 같은 금색 톤');
  assert.ok(!slim.includes('빌려옴'), '빌려옴 표기가 남지 않는다');
  assert.ok(slim.includes('반대편 자리의 별 기운을 함께 읽어 풀이했어요.'), '공궁이면 반대편 자리 안내');
  assert.ok(!slim.includes('branchHan'), '별 이름 뒤 한자 표기가 남지 않는다');
  assert.ok(slim.includes('마음의 온도가 상황에 따라 크게 달라지는 편이에요.'), '빈 복덕궁 설명이 있다');

  // 잠금 박스 제목·이어지는 문구 정리
  assert.ok(slim.includes('배우자 자리 · 12가지 전체 자미두수'), '잠금 박스 제목이 자미두수로 통일');
  const lockedStart = slim.indexOf('배우자 자리 · 12가지 전체 자미두수');
  const lockedP = slim.slice(slim.lastIndexOf('jami3__locked"', lockedStart), slim.indexOf('</div>`;', lockedStart));
  assert.ok(!lockedP.includes('신궁'), '잠금 박스 문구에 신궁 언급이 없다');
  assert.ok(!lockedP.includes('재백궁') && !lockedP.includes('관록궁') && !lockedP.includes('질액궁'), '잠금 박스 문구에 어려운 궁 이름이 없다');
  assert.ok(!lockedP.includes('무료 시트') && !lockedP.includes('심층 리포트'), '잠금 박스 문구에 웹사이트 표현이 없다');
  assert.ok(lockedP.includes("배우자가 들어오는 자리부터 재물·직업·건강까지 12가지 전체 풀이는 '자미두수 심층'에서 이어서 볼 수 있어요."), '이어지는 문구 유지');
  assert.ok(!lockedP.includes('운세 탭'), '잠금 박스 문구에 운세 탭 언급이 없다(웹사이트에는 운세 탭이 없음)');
});

test('자미두수 무료 카드 — 14주성 풀이가 3~4문장 합쇼체로 준비되어 있다', () => {
  const stars = ['자미', '천기', '태양', '무곡', '천동', '염정', '천부', '태음', '탐랑', '거문', '천상', '천량', '칠살', '파군'];
  for (const [fn, label] of [
    ['MINGONG_STAR_LINE', '명궁'],
    ['MINGONG_STAR_BLEND', '명궁 두 번째 별'],
    ['BOKDEOK_STAR_LINE', '복덕궁'],
    ['BOKDEOK_STAR_BLEND', '복덕궁 두 번째 별'],
  ]) {
    const start = mainJs.indexOf(`function ${fn}`);
    assert.ok(start > 0, `${fn} 블록을 찾을 수 있다`);
    const end = mainJs.indexOf('\n}\n', start);
    const block = mainJs.slice(start, end);
    for (const star of stars) {
      assert.match(block, new RegExp(`${star}: `), `${label} 설명에 ${star} 이 없다`);
    }
  }
  // 명궁·복덕궁 본풀이는 3~4문장 합쇼체 (짧은 추상 문장이 아니다)
  for (const fn of ['MINGONG_STAR_LINE', 'BOKDEOK_STAR_LINE']) {
    const start = mainJs.indexOf(`function ${fn}`);
    const end = mainJs.indexOf('\n}\n', start);
    const block = mainJs.slice(start, end);
    for (const star of stars) {
      const m = block.match(new RegExp(`${star}: '([^']*)'`));
      assert.ok(m && m[1].length > 100, `${fn} ${star} 풀이가 3~4문장 분량이다`);
      assert.ok((m[1].match(/니다\./g) || []).length >= 2, `${fn} ${star} 풀이가 합쇼체이다`);
    }
  }
  // 별이 2개면 두 번째 별 핵심 포인트를 이어 붙인다
  assert.ok(mainJs.includes("stars[1] ? MINGONG_STAR_BLEND(stars[1]) : ''"), '명궁 두 번째 별 조합');
  assert.ok(mainJs.includes("stars[1] ? BOKDEOK_STAR_BLEND(stars[1]) : ''"), '복덕궁 두 번째 별 조합');
});

test('유료 자미두수 — 신궁은 심층 리포트와 명반판에 그대로 남는다', () => {
  const reportExtra = readFileSync(new URL('../src/content/report-extra.js', import.meta.url), 'utf8');
  const board = readFileSync(new URL('../src/content/jami-board.js', import.meta.url), 'utf8');
  // 신궁은 '마음·몸의 자리'라는 쉬운 말로 심층 리포트에 남는다 (신궁 자리 = sinBranch)
  assert.ok(reportExtra.includes('마음·몸의 자리') && reportExtra.includes('sinBranch'), '심층 리포트의 신궁 유지');
  assert.ok(board.includes('신궁'), '명반판의 신궁 유지');
});
