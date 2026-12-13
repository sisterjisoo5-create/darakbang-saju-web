// 무료 놀이터 결과 공유 — 이미지 카드 · 카카오톡 · 스크롤 최상단 고정 검사
// 실제 그림·공유 시트는 scripts/check-playground.py 가 브라우저로 확인하고,
// 여기서는 문구·계약·구조가 다시 무너지지 않는지 지킨다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { renderPlayCard, PLAY_KIND_META, PLAY_IMAGE } from '../src/lib/play-card-image.js';

const mainJs = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const cardJs = readFileSync(new URL('../src/lib/play-card-image.js', import.meta.url), 'utf8');
const contentJs = readFileSync(new URL('../src/content/playground.js', import.meta.url), 'utf8');
const engineJs = readFileSync(new URL('../src/engine/playground.js', import.meta.url), 'utf8');

test('놀이터 결과 — 이미지로 저장 · 카카오톡으로 공유 버튼 (매력살·진단서는 제외)', () => {
  assert.equal(mainJs.split('playShareHTML(').length - 1, 3, '공유 버튼 묶음은 2종 + 함수 정의 1곳');
  assert.ok(!mainJs.includes("playShareHTML('charm')"), '매력살 결과에 공유 버튼 없음');
  assert.ok(!mainJs.includes("playShareHTML('love')"), '연애 흑역사 진단서는 앱처럼 저장·공유 없음');
  for (const kind of ['signal', 'scenery']) {
    assert.ok(mainJs.includes(`playShareHTML('${kind}')`), `${kind} 결과에 공유 버튼`);
  }
  assert.ok(mainJs.includes("data-action=\"play-save-image\""));
  assert.ok(mainJs.includes("data-action=\"play-kakao-share\""));
  assert.ok(mainJs.includes('이미지로 저장'), '이미지로 저장 문구');
  assert.ok(mainJs.includes('카카오톡으로 공유'), '카카오톡 공유 문구');
});

test('이미지 카드 — 캔버스로 1080×1350 다락방 카드를 그리고 워터마크를 넣는다', () => {
  assert.equal(typeof renderPlayCard, 'function');
  assert.equal(PLAY_IMAGE.width, 1080);
  assert.equal(PLAY_IMAGE.height, 1350);
  assert.equal(cardJs.split('createElement(\'canvas\')').length - 1, 1, '캔버스로 직접 그린다');
  assert.ok(cardJs.includes('@3f.zanie · 사주보는 3층 다락방'), '이미지 하단 워터마크');
  assert.ok(cardJs.includes('#0a1020') || cardJs.includes('NAVY_DEEP'), '다크 네이비 바탕');
  assert.ok(cardJs.includes("'#fdf7ea'") || cardJs.includes('CREAM'), '크림 카드');
  for (const kind of ['charm', 'signal', 'scenery', 'receipt']) {
    assert.ok(PLAY_KIND_META[kind], `${kind} 카드 메타`);
  }
  assert.ok(cardJs.includes("'@3F_Zanie'"), '영수증 카드에 @3F_Zanie 표기');
  assert.ok(cardJs.includes('사주보는 3층 다락방'), '영수증 카드에 브랜드 표기');
});

test("04 돈 새는 구멍 영수증 — 허브 카드·라우트·이미지·X 공유·990원 CTA", () => {
  /* 허브 04 카드와 전용 라우트 */
  assert.ok(mainJs.includes("no: '04', href: '#/play/receipt'"));
  assert.ok(mainJs.includes("path === '/play/receipt'") && mainJs.includes("name: 'play-receipt'"));
  assert.ok(mainJs.includes("r.name === 'play-receipt'") && mainJs.includes('receiptView()'));
  assert.ok(mainJs.includes("form: 'play-receipt'") && mainJs.includes("form.dataset.form === 'play-receipt'"));
  /* 이미지 · X · 카톡 */
  assert.ok(mainJs.includes("data-action=\"play-save-image\" data-kind=\"receipt\""));
  assert.ok(mainJs.includes("data-action=\"play-share-x\" data-kind=\"receipt\""));
  assert.ok(mainJs.includes("data-action=\"play-kakao-share\" data-kind=\"receipt\""));
  assert.ok(mainJs.includes("if (kind === 'receipt')"), '복사·카드 데이터 분기');
  /* 990원 전환 — 재물운·대운 */
  assert.ok(mainJs.includes("productHref('wealth')"), '재물운 990원 CTA');
  assert.ok(mainJs.includes("productHref('daewoon')"), '대운 990원 CTA');
  /* 공유 버튼 묶음은 기존 놀이와 분리된 함수 */
  assert.ok(!mainJs.includes("playShareHTML('receipt')"));
  /* 영수증 블록은 결제 영수증(.receipt)과 겹치지 않는 이름을 쓴다 */
  assert.ok(!/<div class="receipt"/.test(mainJs), '결제 영수증 클래스와 분리');
  assert.ok(/class="money-receipt"/.test(mainJs));
});

test('04 돈 새는 구멍 영수증 — 문구·모바일 줄바꿈 (시발비용 삭제·자니 한마디)', () => {
  const css = readFileSync(new URL('../src/styles/playground.css', import.meta.url), 'utf8');
  /* 문구 — 시발비용 삭제, 태그 끝맺음, 자니 한마디 */
  assert.ok(!contentJs.includes('시발비용'), '시발비용이 남지 않는다');
  assert.ok(!mainJs.includes('시발비용'), '허브 설명에도 시발비용이 남지 않는다');
  assert.ok(contentJs.includes("name: '욱해서 지른 충동비용'"), 'stress 이름');
  assert.ok(contentJs.includes("short: '충동비용'"), 'stress 짧은 이름');
  assert.ok(contentJs.includes('낮에 열받은 일이 있으면 밤에 쇼핑몰을 엽니다. 산 물건보다 결제 알림이 더 짜릿해서 그렇습니다.'), 'stress line');
  assert.ok(contentJs.includes('친구가 힘들다 하면 먼저 밥부터 삽니다. 정산은 "됐어"로 끝냅니다. 기억은 안 하는데 카드값은 기억합니다.'), 'hukung line');
  for (const tag of ['내가 먼저 카드 꺼내는 습관', '낮에 당한 걸 밤에 내 돈으로 푸는 습관', '밤 11시에 배달 앱부터 켜는 습관', '사진 각 나오면 일단 지르는 습관', '카톡방 정보로 들어갔다가 물리는 패턴', '결제만 하고 안 보는 구독 습관']) {
    assert.ok(contentJs.includes(tag), `태그 끝맺음: ${tag}`);
  }
  assert.ok(engineJs.includes('자니 한마디: “${top.roast}”'), '영수증 인스타 문구는 자니 한마디');
  assert.ok(mainJs.includes('<span>자니 한마디</span>'), '영수증 화면 자니 라벨');
  assert.ok(cardJs.includes("text(ctx, '자니 한마디'"), '공유 이미지 자니 라벨');
  /* 모바일 줄바꿈 — 금액 nowrap, 항목명 keep-all, 브랜드 한 줄, 지수 줄 양끝 정렬 */
  assert.match(css, /\.money-receipt__pct\s*\{[^}]*white-space:\s*nowrap/, '퍼센트 줄바꿈 없음');
  assert.match(css, /\.money-receipt__amt\s*\{[^}]*white-space:\s*nowrap/, '금액 줄바꿈 없음');
  assert.match(css, /\.money-receipt__name\s*\{[^}]*word-break:\s*keep-all/, '항목명 한 글자 떨어짐 방지');
  assert.match(css, /\.money-receipt__brand\s*\{[^}]*white-space:\s*nowrap/, '브랜드 한 줄');
  assert.match(css, /\.money-receipt__index\s*\{[^}]*display:\s*flex[^}]*justify-content:\s*space-between/, '지수 줄 양끝 정렬');
  assert.ok(mainJs.includes('<b>${r.leak.index} · 탕진 경보 ${r.leak.step}단계 (${esc(r.leak.label)})</b>'), '지수 줄 한 줄 구조');
});

test('이미지 저장 — iOS 공유 시트(파일) → 다운로드/미리보기 순서', () => {
  assert.ok(mainJs.includes('navigator.canShare({ files: [file] })'), '파일 공유 지원 확인');
  assert.ok(mainJs.includes('navigator\n      .share({ files: [file]'), '파일을 공유 시트로 넘긴다');
  assert.ok(mainJs.includes('openImagePreviewModal(images, card.title)'), '아이폰은 미리보기(길게 눌러 저장)');
  assert.ok(mainJs.includes('downloadPlayCard(card)'), '데스크톱은 다운로드');
});

test('놀이터 허브 — 네 가지(01~04) 구성, 삭제 2종은 메뉴·라우트·화면이 없다', () => {
  assert.ok(mainJs.includes('네 가지예요'), '상단 안내 네 가지');
  assert.ok(!mainJs.includes('다섯 가지예요'), '다섯 가지 문구 삭제');
  for (const card of ["no: '01', href: '#/play/signal'", "no: '02', href: '#/play/love'", "no: '03', href: '#/play/scenery'", "no: '04', href: '#/play/receipt'"]) {
    assert.ok(mainJs.includes(card), card);
  }
  /* 타고난 십성 성향 · 비밀 쪽지 — 놀이터 카드·라우트·화면 삭제 */
  for (const gone of ["#/play/sipsung", "#/play/note", "name: 'play-sipsung'", "name: 'play-note'",
    'sipsungView()', 'noteView()', 'secretNote', '자니의 다락방 비밀 쪽지']) {
    assert.ok(!mainJs.includes(gone), `삭제: ${gone}`);
  }
  assert.ok(!PLAY_KIND_META.sipsung && !PLAY_KIND_META.note, '공유 카드 메타에서도 삭제');
  /* 삭제된 주소로 직접 들어오면 놀이터 목록으로 돌린다 */
  assert.ok(mainJs.includes("if (path.startsWith('/play/')) return { name: 'play' };"), '삭제 라우트 폴백');
  /* 매력살 라우트는 목록 밖이지만 유지 */
  assert.ok(mainJs.includes("path === '/play/charm'"), '매력살 라우트 유지');
});

test('02 연애 흑역사 진단서 — 앱 정본 구성(상황 칩·상대 선택 입력·팩폭 도장·치트키)', () => {
  assert.ok(mainJs.includes("path === '/play/love'") && mainJs.includes("name: 'play-love'"));
  assert.ok(mainJs.includes("r.name === 'play-love'") && mainJs.includes('loveView()'));
  assert.ok(mainJs.includes('data-form="play-love"') && mainJs.includes("form.dataset.form === 'play-love'"));
  for (const copy of ['지금 내 상황', '썸·밀당 중', '연애 중·싸웠을 때', '상대 생년월일도 넣기 (선택)',
    '넣으면 상대 맞춤 화해·공략 치트키가 한 줄 더 붙어요. 안 넣으면 진단서만 나와요.',
    '진단서 뽑기', '차트 No.', '팩폭', '절대 금지', '오늘의 처방', '상대 맞춤 치트키',
    '상대 생년월일을 다시 확인해 주세요. 없는 날짜예요.']) {
    assert.ok(mainJs.includes(copy), copy);
  }
  /* 저장·공유 버튼 없음 (앱 그대로) */
  const loveBlock = mainJs.slice(mainJs.indexOf('function loveResultHTML'), mainJs.indexOf('/* ── 01. 일주 기반'));
  assert.ok(!loveBlock.includes('playShareHTML') && !loveBlock.includes('이미지로 저장'), '진단서 저장·공유 없음');
  /* 진단 로직·문구 풀은 앱 정본 이식 출처를 남긴다 */
  assert.ok(engineJs.includes('choeaetalk') && engineJs.includes('computeLoveChart'), '엔진 출처 주석');
  assert.ok(contentJs.includes('LOVE_CHART_VARIANTS') && contentJs.includes('choeaetalk'), '문구 풀 출처 주석');
});

test('매력살 — 화면에는 6종 전부, 나머지는 990원으로 넘긴다', () => {
  assert.match(mainJs, /const SAL_CORE = \['dohwa', 'hongyeom', 'cheoneul', 'munchang', 'hwagae', 'yeokma'\]/);
  assert.ok(mainJs.includes('r.items.filter((it) => SAL_CORE.includes(it.key))'));
  assert.ok(!mainJs.includes('자니가 콕 집은 포인트'), '긴 포인트 목록은 뺀다');
  assert.ok(!mainJs.includes('핵심 4종'), '핵심 4종 문구 없음');
  for (const key of ['dohwa', 'hongyeom', 'cheoneul', 'munchang', 'hwagae', 'yeokma']) {
    assert.ok(contentJs.includes(`${key}: {`), `${key} 판독 데이터 유지`);
  }
  assert.ok(mainJs.includes('언제 연애·재물로 터지는지'), '990원 잠금 안내');
});

test('타고난 십성 성향 — 놀이터에서는 삭제, #/free 배너(힘이 센 자리 최대 3개)는 유지', () => {
  /* 놀이터 카드·라우트·폼은 없다 */
  assert.ok(!mainJs.includes("href: '#/play/sipsung'"), '허브 카드 삭제');
  assert.ok(!mainJs.includes("form: 'play-sipsung'"), '놀이터 입력 폼 삭제');
  /* 선택 기준: 월지 → 월간 → 일지 → 시간 → 시지 → 년간 → 연지, 최대 3개 */
  assert.ok(mainJs.includes("['monthBranch', '월지'], ['month', '월간'], ['dayBranch', '일지']"));
  assert.ok(mainJs.includes("['hour', '시간'], ['hourBranch', '시지'], ['year', '년간'], ['yearBranch', '연지']"));
  assert.ok(mainJs.includes('if (items.length >= 3) break'));
  /* 문구표 10종 유지 (배너가 쓴다) */
  for (const name of ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인']) {
    assert.ok(contentJs.includes(`${name}: {`), `${name} 성향 문구`);
  }
  assert.ok(!PLAY_KIND_META.sipsung, '십성 공유 카드 메타 삭제');
  /* 무료 맛보기 — 원국 아래 매력살 */
  const free = mainJs.slice(mainJs.indexOf('function resultView'));
  assert.ok(free.includes('charmResultHTML(charm)'), '무료 맛보기에 매력살 시트');
  assert.ok(free.indexOf('charmResultHTML(charm)') < free.indexOf('jamiSlimHTML'), '원국 → 매력살 → 자미두수 순서');
  assert.ok(free.indexOf('sipsungNatureBannerHTML(chart)') > 0 && free.indexOf('sipsungNatureBannerHTML(chart)') < free.indexOf('charmResultHTML(charm)'), '12띠 아래 십성 배너 → 매력살 순서');
  const charmBlock = mainJs.slice(mainJs.indexOf('function charmResultHTML'), mainJs.indexOf('function charmView'));
  for (const gone of ['CHARM · 매력살', '매력 온도', "JANI'S READING", '여기서부터는 990원', 'playShareHTML', '놀이터 결과는 재미로']) {
    assert.ok(!charmBlock.includes(gone), `매력살 블록에서 삭제: ${gone}`);
  }
  assert.ok(charmBlock.includes('나의 매력살 뜯어보기'), '매력살 제목');
  assert.ok(charmBlock.includes('play-ming') && charmBlock.includes('sal-grid'), '4기둥 스트립 + 6종 카드만');
});

test('찐심 판독 — 일주 상세·판독 근거 없이 점수 → 처방 → CTA → 공유 순서', () => {
  assert.ok(!mainJs.includes('signal-grid'), '일주·근거 2단 박스 제거');
  assert.ok(!mainJs.includes('signal-evidence'), '판독 근거 리스트 제거');
  assert.ok(!mainJs.includes('signal-ilju'), '일주 상세 제거');
  const result = mainJs.slice(mainJs.indexOf('function signalResultHTML'), mainJs.indexOf('function signalView'));
  const order = ['signal-head', 'signal-tip', 'play-cta', "playShareHTML('signal')"].map((k) => result.indexOf(k));
  assert.ok(order.every((v) => v > 0), `네 블록이 모두 있다: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b), '점수 → 처방 → CTA → 공유 순서');
});

test('풍경 — 휴식·대인 점수와 함께 놓인 것들 박스를 빼고 통합 목록 하나로', () => {
  assert.ok(!mainJs.includes('htp-scores'), '휴식·대인 블록 삭제');
  assert.ok(!mainJs.includes('자니가 본 풍경'), '자니가 본 풍경 블록 삭제');
  assert.ok(!mainJs.includes('함께 놓인 것들'), '별도 함께 놓인 것들 삭제');
  assert.ok(mainJs.includes('class="htp-list"'), '통합 스티커 목록');
  assert.match(mainJs, /res\.readings\.map\(/);
  assert.ok(mainJs.includes("productHref('jami')"), '자미두수 990원 CTA');
  assert.ok(!mainJs.includes('.slice(0, 5)'), '목록은 놓은 스티커를 모두 담는다');
});

test('라우트 이동은 언제나 화면 맨 위 — 해시 앵커 판정을 두 번째 # 으로', () => {
  const fn = mainJs.slice(mainJs.indexOf("window.addEventListener('hashchange'"));
  assert.ok(fn.includes("location.hash.indexOf('#', 1)"), '앵커는 두 번째 # 뒤에서만 찾는다');
  assert.ok(fn.includes('scrollPageTop()'), '라우트 이동은 scrollPageTop');
  assert.ok(mainJs.includes("history.scrollRestoration = 'manual'"), '브라우저 스크롤 복원을 끈다');
});

test('매력살 6종 카드 문구 — 앱 정본(play.ts) 12개, 접두사 없음', () => {
  /* 카드 본문은 short / noneShort만 쓴다. 배지에 있음/없음이 이미 있으니
     본문 앞의 '없음 —'·'~살 —' 표시는 전부 빼고 시연 님 문장 그대로 넣는다. */
  const lines = {
    dohwa: [
      "먼저 다가가지 않아도 시선이 모이는데, 말투와 눈빛에서 자연스레 호감이 묻어나는 편입니다. 애써 꾸미지 않아도 분위기가 먼저 말을 거는 셈이죠.",
      "단번에 시선을 끄는 쪽보다 오래 볼수록 진가가 드러나는데, 곁에 둘수록 빠져드는 매력이 큽니다. 첫인상보다 두 번째, 세 번째 만남이 이 사람의 무대니까요.",
    ],
    hongyeom: [
      "겉모습보다 분위기에서 은은하게 끌리는데, 상대에게 무심코 건넨 말과 표정이 상대의 기억에 오래 남습니다. 의도한 게 아닌데도 여운이 남는 거거든요. 그래서 이 사람의 무심함이 오히려 설렘이 되는 셈이죠.",
      "애매하게 여운을 남기기보다 감정 표현이 솔직하고 분명한 편이라, 오해 없이 깔끔하게 다가가는 쪽이 매력입니다. 돌려 말하지 않으니까요. 그 솔직함이 이 사람의 가장 큰 무기인 셈이죠.",
    ],
    cheoneul: [
      "어려울 때 먼저 손을 내미는 사람이 꼭 나타나는데, 타고난 사람 복과 신뢰감이 그대로 당신의 매력으로 보입니다. 혼자 버티는 힘이 아니라, 곁에 사람이 모이는 힘이 이 사람의 복이니까요.",
      "누군가에게 기대기보다 스스로 길을 열어 가는 단단함이 있어서, 그 주체적인 모습에 오히려 사람이 따릅니다. 도와달라고 말하지 않아도, 길 만드는 뒷모습에 사람이 붙는 셈이죠.",
    ],
    munchang: [
      "말과 글에 사람을 끌어당기는 힘이 있어서, 톡 한 줄이나 대화 몇 마디로 상대의 마음을 움직이게 할 줄 아는 매력입니다. 긴 말이 필요 없거든요. 한 줄이면 충분한 사람이니까요.",
      "화려한 말재주보다 묵묵한 행동으로 마음을 보여 주는 편이라, 말을 아끼는 만큼 한마디 한마디에 무게가 실립니다. 말이 적으니까요. 그래서 꺼낸 말이 더 오래 남는 셈이죠.",
    ],
    hwagae: [
      "혼자만의 시간 속에서 깊이와 취향이 쌓이는데, 쉽게 읽히지 않는 그 여백이 오히려 신비로운 매력이 됩니다. 다 보여 주지 않으니까요. 그래서 더 궁금해지는 셈이죠.",
      "혼자 겉돌기보다 사람들과 어울릴 때 에너지가 살아나는데, 함께 있을수록 밝고 편안한 공기를 만듭니다. 사람 사이에서 충전되는 사람이라, 곁에 있으면 공기가 먼저 부드러워지는 편이에요.",
    ],
    yeokma: [
      "가만히 있어도 새로운 판과 인연이 계속 찾아오는데, 움직이고 도전할수록 생기와 매력이 살아납니다. 멈춰 있는 게 오히려 어색한 사람이라, 바람 부는 쪽으로 가면 길이 열리는 셈이죠.",
      "이리저리 휩쓸리지 않고 한 자리를 지키는 안정감이 있어서, 변치 않는 든든함으로 사람을 부르는 타입입니다. 흔들리지 않으니까요. 그래서 오래 곁에 두고 싶은 사람이 되는 셈이죠.",
    ],
  };
  for (const [key, [found, none]] of Object.entries(lines)) {
    assert.ok(contentJs.includes(`short: ${JSON.stringify(found)}`), `${key} 있음 문구 원문`);
    assert.ok(contentJs.includes(`noneShort: ${JSON.stringify(none)}`), `${key} 없음 문구 원문`);
  }
  const salBlock = contentJs.slice(contentJs.indexOf('export const SAL = {'), contentJs.indexOf('export const SIPSUNG_NATURE'));
  const shorts = [...salBlock.matchAll(/^\s+(?:short|noneShort): "([^"]*)",?$/gm)].map((m) => m[1]);
  assert.equal(shorts.length, 12, '매력살 한 줄 문구 12개');
  assert.ok(shorts.every((s) => !s.startsWith('없음 —') && !/살 —/.test(s)), '본문 앞 접두사 없음');
  /* 공유 이미지도 같은 문구를 쓰므로 두 문장이 잘리지 않게 2줄까지 허용한다 */
  assert.match(cardJs, /text\(ctx, sal\.line, x, y \+ 34, \{ size: 19,[\s\S]*?maxLines: 2 \}\)/);
});
