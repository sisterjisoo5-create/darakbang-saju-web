// 사주보는 3층 다락방 — 앱 엔트리
import './styles/base.css';
import './styles/components.css';
import './styles/playground.css';
import './styles/jp.css';

import { computeChart, formatBirthLabel, isUnder14, UNDER_14_MESSAGE } from './engine/saju.js';
import { addLot, spendLots, lotsTotal, migrateLots, refundableAmount } from './lib/bead-lots.js';
import { computeJami } from './engine/jami.js';
import { todayFortune, todayDateLabel } from './engine/today.js';
import { OHAENG, OHAENG_META, BRANCHES } from './engine/constants.js';
import { buildReport } from './content/report.js';
import { splitLockedSection, isSectionLocked } from './content/lock-policy.js';
import { renderJamiBoard } from './content/jami-board.js';
import { wonyoukCardHTML, wonyoukLineHTML } from './content/wonyouk-card.js';
import { withJosa } from './engine/compat.js';
import { PRODUCTS, productById, productsForCurrentMonth, BEAD_PACKS, BEAD_PRICE, BEAD_PURPOSE, BEAD_USABLE, BEAD_USABLE_LIST, BEAD_VALIDITY, won, isFreeProduct, freeOpenShort, freeOpenNote } from './config/products.js';
import { zodiacOf, zodiacByAnimal, zodiacByBranch, zodiacImage, zodiacLabel } from './config/zodiac.js';
import { zodiacIljuReading } from './content/zodiac-ilju.js';
import { buildPaidReport } from './content/paid-app.js';
import { REFUND_RULE, REFUND_NOTICE_PAY, REFUND_NOTICE_BEADS, REFUND_NOTICE_SHORT, REFUND_CONSENT_LINE } from './config/refund.js';
import { BUSINESS, BUSINESS_ROWS, businessRowText, pendingBusinessFields } from './config/business.js';
import { TERMS, PRIVACY, REFUND } from './content/legal.js';
import {
  requestPayment,
  newPaymentId,
  isTestMode,
  isTestMethod,
  TEST_PAY_NOTE,
  PAY_METHODS,
  PENDING_PAY_METHODS,
  TEST_PAY_METHODS,
  DEFAULT_PAY_METHOD,
  payMethodById,
  paymentReturnUrl,
  parsePayRedirect,
  savePendingPayment,
  loadPendingPayment,
  clearPendingPayment,
  verifyAndApprove,
} from './config/payment.js';
import { asset } from './config/asset.js';
import { KB_ESCROW } from './config/escrow.js';
import { PREVIEW_BADGE, PREVIEW_BADGE_NOTE, resolvePreview, resolveUnlocked, writePreviewFlag, previewInputHref, previewNextProduct } from './config/preview.js';
import { saveReportImages, shareFiles, downloadImages, imagesToFiles, SAVING_LABEL } from './lib/report-image.js';
import { REPLAY_LABEL, replayProductId } from './lib/order-replay.js';
import { renderPlayCard, playCardFile, downloadPlayCard, PLAY_KIND_META } from './lib/play-card-image.js';
import { charmReading, loveChart, readSignal, readScenery, moneyLeak } from './engine/playground.js';
import {
  SIGNAL_STYLE, HTP_ITEMS, HTP_BY_KEY, HTP_SIZE_LABEL,
  MONEY_RECEIPT_NOTE, MONEY_RECEIPT_KICKER, SIPSUNG_NATURE,
} from './content/playground.js';
import { pushChemistry, otakuType, heavyLoveType, charmJp, jpShareText, buildXIntent } from './engine/jp.js';
import { JP_COPY, OTAKU_QUESTIONS } from './content/jp.js';
import { drawOmikuji, spinGacha, drawTarot, jpStars, TAROT_PICK_COUNT } from './engine/jp-play.js';
import { JP_PLAY_COPY } from './content/jp-play.js';
import { renderJpCard, preloadZodiacArt } from './lib/jp-card-image.js';

/* ────────────────────────────────────────────
   저장소 (브라우저 localStorage 에만)
   ──────────────────────────────────────────── */
const STORE_KEY = 'darakbang.v2';
const DEFAULT_DATA = {
  profile: null,
  partner: null,
  partnerRelation: 'none',
  bias: null,
  beads: 0,
  beadLots: [],
  orders: [],
  unlocks: {},
  todayFree: '',
  createdAt: '',
};

function loadData() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...DEFAULT_DATA, beadLots: [] };
    const data = { ...DEFAULT_DATA, ...JSON.parse(raw) };
    data.beadLots = migrateLots(data);
    if (data.beadLots.length) data.beads = lotsTotal(data.beadLots);
    return data;
  } catch (e) {
    return { ...DEFAULT_DATA, beadLots: [] };
  }
}

/* 마지막으로 이 탭이 저장한 원본 — 다른 탭이 바꿨는지 알아채는 기준 */
let lastSavedRaw = null;
try { lastSavedRaw = localStorage.getItem(STORE_KEY); } catch (e) { /* 무시 */ }

/** 다른 탭의 결제·열람 기록을 덮어쓰지 않게 합친다 (주문·열람권·구슬 충전분 합집합). */
function mergeExternalData() {
  let raw = null;
  try { raw = localStorage.getItem(STORE_KEY); } catch (e) { return; }
  if (!raw || raw === lastSavedRaw) return;
  let ext;
  try { ext = { ...DEFAULT_DATA, ...JSON.parse(raw) }; } catch (e) { return; }
  const orderIds = new Set(state.data.orders.map((o) => o.id));
  for (const o of ext.orders || []) if (!orderIds.has(o.id)) state.data.orders.push(o);
  state.data.orders.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  state.data.unlocks = { ...(ext.unlocks || {}), ...state.data.unlocks };
  const lots = new Map();
  for (const lot of [...(ext.beadLots || []), ...(state.data.beadLots || [])]) {
    const prev = lots.get(lot.id);
    // 같은 충전분은 더 적게 남은 쪽(사용한 쪽)을 따른다 — 구슬이 되살아나지 않게
    if (!prev || (Number(lot.remaining) || 0) < (Number(prev.remaining) || 0)) lots.set(lot.id, lot);
  }
  state.data.beadLots = [...lots.values()];
  if (state.data.beadLots.length) state.data.beads = lotsTotal(state.data.beadLots);
  else state.data.beads = Math.max(state.data.beads || 0, ext.beads || 0);
}

const state = {
  data: loadData(),
  chart: null,
  jami: null,
  partnerChart: null,
  partnerJami: null,
  biasChart: null,
  /* 최애궁합 — 진입할 때마다 나 + 최애 입력/확인 화면부터 연다(input), 최애궁합 보기를 눌러야 결과(result) */
  biasStep: 'input',
  /* 1:1 사주 궁합 — 진입할 때마다 입력/확인 화면부터 연다(input), 궁합 보기를 눌러야 결과(result) */
  compatStep: 'input',
  /* 재회운 — 진입할 때마다 나 + 상대 입력/확인 화면부터 연다(input), 재회운 보기를 눌러야 결과(result) */
  reunionStep: 'input',
  lastRouteKey: null,
  payProduct: null,
  payMethod: DEFAULT_PAY_METHOD,
  agree: { terms: false, privacy: false, refund: false },
  payState: 'idle', // idle | processing | done | error
  payBusy: false,
  paySlow: false,
  beadAgree: false,
  payResult: null,
  justUnlocked: null,
  modal: null,
  faqOpen: 0,
  /* 무료 놀이터 — 저장하지 않는 화면 상태 (새로고침하면 처음으로 돌아간다) */
  play: {
    love: { situation: 'flirting', withPartner: false, birth: { year: '', month: '', day: '' }, result: null },
    signal: { done: false, input: null },
    htp: { items: {}, selected: null, done: false, result: null },
  },
  /* JP プレイグラウンド — 保存しない画面状態（새로고침하면 처음으로） */
  jp: {
    charm: { input: null, result: null },
    chem: { input: null, result: null },
    otaku: { input: null, result: null },
    love: { input: null, result: null },
    /* 無料アーケード 3種（生年月日なし・ボタンだけで遊ぶ） */
    play: {
      omikuji: { result: null, drawing: false },
      gacha: { result: null, drawing: false },
      tarot: { result: null, pick: null, drawing: false },
    },
  },
};

/** 저장하고 다시 읽어 확인한다. 실패하면 false — 결제 완료로 보여 주지 않기 위해서다. */
function save() {
  try {
    mergeExternalData();
    const raw = JSON.stringify(state.data);
    localStorage.setItem(STORE_KEY, raw);
    if (localStorage.getItem(STORE_KEY) !== raw) return false;
    lastSavedRaw = raw;
    return true;
  } catch (e) {
    return false;
  }
}

/** 결제·차감 결과를 저장한다. 실패하면 완료 화면 대신 주문번호와 함께 안내한다. */
function finishPayment(order, productId) {
  if (!save()) {
    state.payState = 'error';
    state.payError = `결제는 승인됐지만 이 브라우저에 저장하지 못했어요. 주문번호 ${order.id}를 캡처해서 카카오톡 채널로 알려주시면 확인해 드립니다. 이 화면을 닫으면 열람 기록이 사라질 수 있어요.`;
    renderModal();
    return false;
  }
  state.payResult = order;
  state.payState = 'done';
  state.justUnlocked = productId;
  renderModal();
  return true;
}

/** 결제 가능 여부 — 생년월일 등록 + 만 14세 + 자미두수 시간 확인 (앱과 동일) */
function paymentGate(product) {
  if (preview.active) return null;
  if (!state.data.profile) return '결제 전에 내 생년월일을 먼저 등록해 주세요.';
  if (isUnder14(state.data.profile)) return UNDER_14_MESSAGE;
  if (product && product.id === 'jami' && state.data.profile.timeUnknown) {
    return '자미두수 심층은 태어난 시간이 있어야 풀이할 수 있어요. 먼저 내 정보에서 태어난 시간을 입력해 주세요.';
  }
  return null;
}

/* ────────────────────────────────────────────
   유틸
   ──────────────────────────────────────────── */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

function toast(msg, ms = 2600) {
  const root = $('#toast-root');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .3s';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 320);
  }, ms);
}

/* ────────────────────────────────────────────
   검수용 비밀 미리보기 (?preview=3f990)
   · 주소 뒤에 코드를 붙여 들어온 탭에서만 켜지고, sessionStorage 로 화면 이동·새로고침 동안 유지된다
   · 일반 방문자에게는 아무 표시도 남지 않는다 — 결제창도 잠금도 기존 그대로
   ──────────────────────────────────────────── */
const previewStore = (() => {
  try {
    return window.sessionStorage || null;
  } catch (e) {
    return null; // 시크릿 모드 등 저장소를 못 쓰면 주소 파라미터가 있는 동안만 동작
  }
})();
const preview = { active: false };

function initPreview() {
  preview.active = resolvePreview({ search: location.search, hash: location.hash, storage: previewStore });
  if (preview.active) writePreviewFlag(previewStore);
}

/* 3층 다락방 대표 캐릭터 — 12간지 첫 번째 쥐, 소원을 읽어 주는 '자니' */
const CH_MOUSE = asset('images/mascot-mouse-cut.webp');
const CH_FACE = asset('images/mouse-face-cut.webp');
/* 브랜드 아바타 — 인스타 · X 프로필과 같은 시크 밤하늘 자니(원형 크롭).
   헤더 · 푸터 로고와 생년월일시 입력 화면 상단에 쓴다. */
const CH_AVATAR = asset('images/zanie-profile.webp');
/* 3층 다락방 별밤 아치 창가 — 히어로 자니 카드 */
const CH_ATTIC = asset('images/attic-hero-cut.webp');
/* 오락하는 자니 — 히어로 카드 오른쪽 위에서 두둥실 떠 있는 무료 놀이터 버튼 */
const CH_ARCADE = asset('images/zanie-arcade-float.webp');
/* 오늘의 운세 카드 01 구역 — 망토 자니 */
const CH_JANI = zodiacImage('jani');
const JANI = '다락방의 자니';
const TODAY_TITLE = '다락방 자니가 읽어주는 오늘의 운세';

/* KB에스크로 이체 인증마크 — KB국민은행 구매안전서비스에 등록된 판매자 확인 팝업 */
function openKBEscrowMark() {
  const popup = window.open(KB_ESCROW.url, KB_ESCROW.popupName, KB_ESCROW.popupFeatures);
  if (!popup) {
    toast('팝업이 차단되어 인증마크를 열지 못했어요. 브라우저의 팝업 차단을 해제한 뒤 다시 눌러 주세요.');
    return;
  }
  try {
    popup.opener = null;
  } catch (e) {
    /* 다른 출처 창이면 opener 접근만 막힌다 */
  }
}

/* ────────────────────────────────────────────
   계산 (프로필 → 명식 + 자미두수)
   ──────────────────────────────────────────── */
function buildFromProfile(profile) {
  if (!profile) return null;
  const chart = computeChart(profile);
  if (!chart.ok) return { chart, jami: null };
  const hourIndex = chart.pillars.hour ? Math.floor(((chart.corrected.h + 1) % 24) / 2) : null;
  // 자미두수 기준은 앱과 통일 — 야자시 다음 날 음력, 윤달은 다음 달 (chart.jamiBasis)
  const basis = chart.jamiBasis || {};
  const jami = computeJami({
    lunarYear: basis.lunarYear ?? (chart.lunar ? chart.lunar.y : chart.solar.y),
    lunarMonth: basis.lunar ? basis.lunar.m : (chart.lunar ? chart.lunar.m : 1),
    lunarDay: basis.lunar ? basis.lunar.d : (chart.lunar ? chart.lunar.d : 1),
    monthStep: basis.monthStep,
    hourIndex,
    gender: profile.gender,
    yearStem: chart.yearStem,
    yearBranch: chart.yearBranch,
  });
  return { chart, jami };
}

function syncCharts() {
  const mine = buildFromProfile(state.data.profile);
  state.chart = mine && mine.chart.ok ? mine.chart : null;
  state.jami = mine && mine.chart.ok ? mine.jami : null;
  state.partnerChart = null;
  state.partnerJami = null;
  if (state.data.partner) {
    const p = buildFromProfile(state.data.partner);
    if (p && p.chart.ok) {
      state.partnerChart = p.chart;
      state.partnerJami = p.jami;
    }
  }
  state.biasChart = null;
  if (state.data.bias && state.data.bias.profile) {
    const b = buildFromProfile(state.data.bias.profile);
    if (b && b.chart.ok) state.biasChart = b.chart;
  }
}

function isUnlocked(productId) {
  /* 무료 오픈 상품(1:1 사주 궁합 · 신년 운세, 2026-12-03 시연 님 지시)은
     결제 기록과 상관없이, 미리보기든 라이브든 전체가 열린다 */
  if (isFreeProduct(productId)) return true;
  /* 미리보기 중에는 결제 기록이 없어도 열린다 (일반 방문자는 unlocks 만 본다) */
  return resolveUnlocked({ previewActive: preview.active, unlocks: state.data.unlocks, productId }).unlocked;
}

/* 990원 상품으로 가는 주소.
   일반 방문자는 늘 `#/product/<id>` 그대로 — 화면·동선이 기존과 완전히 같다.
   미리보기에서 아직 생년월일이 없으면 입력 화면으로 곧장 보내고(#/input?next=<id>),
   입력을 마치면 그 상품 리포트가 바로 열린다. 생년월일이 이미 있으면 곧장 리포트다. */
function productHref(productId) {
  if (preview.active && !state.chart) return previewInputHref(productId);
  return `#/product/${productId}`;
}

/* 지금 해시가 가리키는 「입력하면 열 상품」 — 미리보기가 아니면 늘 null */
function nextProductFromHash() {
  if (!preview.active) return null;
  const id = previewNextProduct(location.hash);
  return id ? productById(id) : null;
}

/* ────────────────────────────────────────────
   헤더 · 푸터
   ──────────────────────────────────────────── */
/* 미리보기 중에만 붙는 얇은 배지 — 일반 방문자에게는 빈 문자열이라 화면이 완전히 같다 */
function previewStripHTML() {
  if (!preview.active) return '';
  return `
      <div class="preview-strip"><span class="preview-strip__dot"></span><b>${esc(PREVIEW_BADGE)}</b><span>${esc(PREVIEW_BADGE_NOTE)}</span></div>`;
}

function headerHTML() {
  if (isJpPath()) return jpHeaderHTML();
  const beads = state.data.beads;
  const hasProfile = !!state.data.profile;
  return `
    <div class="wrap site-header__inner">
      <a class="brand" href="#/">
        <span class="brand__mark"><img src="${CH_AVATAR}" alt="" /></span>
        <span class="brand__text">
          <span class="brand__name">사주보는 3층 다락방</span>
          <span class="brand__sub">DARAKBANG · SAJU</span>
        </span>
      </a>
      <nav class="nav">
        <a href="#/play">무료 놀이터</a>
        <a href="#/free">무료 맛보기</a>
        <a href="#/#products">990원 상품</a>
        <a href="#/#how">이용 안내</a>
        <a href="#/my">내 다락방</a>
      </nav>
      <div class="header-actions">
        <a class="jp-link" href="#/jp" lang="ja" aria-label="Japanese playground"><span aria-hidden="true">🇯🇵</span><span class="jp-link__text">JP</span></a>
        <button class="btn btn--quiet btn--sm" data-action="open-beads"><span class="bead-dot"></span>구슬 ${beads}</button>
        <a class="btn btn--primary btn--sm" href="${hasProfile ? '#/free' : '#/input'}">${hasProfile ? '내 사주 다시 보기' : '무료로 시작'}</a>
      </div>
    </div>${previewStripHTML()}`;
}

/* 고객센터 전화번호는 사업자 정보 표기용 — 전화 상담은 받지 않으므로 번호 바로 아래에 안내를 붙인다.
   문의 창구는 2026-12-01 시연 님이 개설한 카카오톡 채널(사주보는 3층 다락방) 하나다("메일도 말고 카카오톡만").
   전화·이메일은 사업자 정보의 법정 기고로만 남긴다. */
const KAKAO_CHANNEL_URL = 'https://pf.kakao.com/_tQhvX';
const KAKAO_CHANNEL_NAME = '카카오톡 채널';
const KAKAO_CHANNEL_NAME_JP = 'カカオトークチャンネル';
const CONTACT_NOTE = '전화 상담은 제공하지 않습니다.';
const CONTACT_NOTE_TAIL = '로 문의해 주세요.';
const CONTACT_NOTE_JP = 'お電話でのお問い合わせは受け付けておりません。';
const CONTACT_NOTE_JP_TAIL = 'よりお問い合わせください。';

/* 문의 링크 — 푸터·내 다락방이 같은 주소·같은 속성(새 창 + noopener noreferrer)을 쓴다 */
function kakaoChannelLink(label = KAKAO_CHANNEL_NAME) {
  return `<a class="contact-link" href="${KAKAO_CHANNEL_URL}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
}

/* 한국어 — 전화 상담 미제공 안내 + 카카오톡 채널 링크 */
function contactNoteHTML() {
  return `${esc(CONTACT_NOTE)} ${kakaoChannelLink()}${esc(CONTACT_NOTE_TAIL)}`;
}

/* 일본어 — 같은 안내 + カカオトークチャンネル 링크 */
function contactNoteJpHTML() {
  return `${esc(CONTACT_NOTE_JP)}${kakaoChannelLink(KAKAO_CHANNEL_NAME_JP)}${esc(CONTACT_NOTE_JP_TAIL)}`;
}

function footerHTML() {
  const pending = pendingBusinessFields();
  const rows = BUSINESS_ROWS.map((r) => {
    const v = String(BUSINESS[r.key] || '').trim();
    const text = v || BUSINESS.pendingText;
    const note = r.key === 'phone' ? `<span class="biz-note">${contactNoteHTML()}</span>` : '';
    return `<div><b>${esc(r.label)}</b><span class="${v ? '' : 'pending'}">${esc(text)}</span>${note}</div>`;
  }).join('');
  return `
    <div class="wrap">
      <div class="footer__top">
        <div class="footer__brand">
          <div class="brand">
            <span class="brand__mark"><img src="${CH_AVATAR}" alt="" /></span>
            <span class="brand__text">
              <span class="brand__name">사주보는 3층 다락방</span>
              <span class="brand__sub">DARAKBANG · SAJU</span>
            </span>
          </div>
          <p>다락방 작은 불빛 아래에서, 만세력과 자미두수로 여덟 글자를 읽어드립니다. 사주는 정해진 답이 아니라 나를 이해하는 지도입니다.</p>
        </div>
        <div class="footer__links">
          <button data-action="legal" data-doc="terms">이용약관</button>
          <button data-action="legal" data-doc="privacy" class="is-strong">개인정보처리방침</button>
          <button data-action="legal" data-doc="refund">환불규정</button>
          <button data-action="open-beads">구슬 충전</button>
          <button data-action="clear-all">기록 지우기</button>
        </div>
      </div>
      <div class="footer__escrow">
        <button type="button" class="footer__escrow-btn" data-action="kb-escrow" aria-label="${esc(KB_ESCROW.imageAlt)} — KB국민은행 판매자 확인정보 열기">
          <img src="${KB_ESCROW.image}" alt="${esc(KB_ESCROW.imageAlt)}" width="60" height="60" decoding="async" onerror="this.onerror=null;this.src='${KB_ESCROW.imageFallback}';" />
        </button>
        <p class="footer__escrow-text">
          <b>${esc(KB_ESCROW.title)}</b> ${esc(KB_ESCROW.caption)}
          <span>${esc(KB_ESCROW.description)}</span>
        </p>
      </div>
      <div class="biz-info">
        ${rows}
      </div>
      <div class="footer__notice">
        ${esc(BUSINESS.serviceName)}은(는) 통신판매중개자가 아닌 통신판매업자로서, 결제는 전자지급결제대행사(${esc(BUSINESS.pgCompany)})를 통해 처리됩니다.
        ${esc(REFUND_NOTICE_SHORT)}
        사주 풀이는 전통 명리학에 근거한 참고·오락용 콘텐츠이며, 의료·법률·투자 등 전문적 판단을 대체하지 않습니다.
        ${pending.length ? `<br />※ PG 심사 제출 전 <b>${pending.map((p) => p.label).join(' · ')}</b> 항목을 <code>src/config/business.js</code>에 입력해야 합니다.` : ''}
      </div>
      <div class="footer__copy">
        <span>© ${new Date().getFullYear()} ${esc(BUSINESS.serviceName)}. All rights reserved.</span>
        <span>가입 없음 · 입력값은 내 브라우저에만 저장</span>
      </div>
    </div>`;
}

/* ────────────────────────────────────────────
   JP 놀이터 전용 헤더 · 푸터
   · 일본어 화면에는 990원 상품·결제·구슬 링크를 두지 않는다 (비결제 원칙)
   · 사업자 정보는 한국 본진과 같은 값으로 그대로 밝힌다
   ──────────────────────────────────────────── */
function jpHeaderHTML() {
  return `
    <div class="wrap site-header__inner">
      <a class="brand" href="#/jp">
        <span class="brand__mark"><img src="${CH_AVATAR}" alt="" /></span>
        <span class="brand__text">
          <span class="brand__name">3階の屋根裏部屋</span>
          <span class="brand__sub">DARAKBANG · JP</span>
        </span>
      </a>
      <nav class="nav nav--jp">
        <a href="#/jp">JP PLAYGROUND</a>
        <a href="#/jp/charm">魅力星</a>
        <a href="#/jp/chemistry">相性診断</a>
        <a href="#/jp/otaku">推し活タイプ</a>
        <a href="#/jp/heavy-love">重め恋愛</a>
      </nav>
      <div class="header-actions">
        <a class="btn btn--ghost btn--sm btn--jp" href="https://x.com/3F_Zanie" target="_blank" rel="noopener">@3F_Zanie</a>
        <a class="jp-link" href="#/" lang="ja" aria-label="韓国語サイト">🇰🇷</a>
      </div>
    </div>${previewStripHTML()}`;
}

function jpFooterHTML() {
  // 신고번호는 '제 2026-서울영등포-2615 호'처럼 한글이 섞여 있어 숫자만으로 판별하지 않는다.
  const mailOrderRaw = String(BUSINESS.mailOrderNumber || '').trim();
  const mailOrder = mailOrderRaw && !/예정|입력\s*필요/.test(mailOrderRaw) ? mailOrderRaw : '届出準備中';
  const rows = [
    ['屋号', BUSINESS.companyName],
    ['代表', BUSINESS.representative],
    ['事業者登録番号', BUSINESS.businessNumber],
    ['通信販売業届出番号', mailOrder],
    ['所在地', BUSINESS.address],
    ['お問い合わせ', BUSINESS.email],
  ]
    .map(([k, v]) => {
      const note = k === 'お問い合わせ' ? `<span class="biz-note">${contactNoteJpHTML()}</span>` : '';
      return `<div><b>${esc(k)}</b><span>${esc(v || '—')}</span>${note}</div>`;
    })
    .join('');
  return `
    <div class="wrap" style="font-family: var(--jp-sans, var(--sans));">
      <div class="footer__top">
        <div class="footer__brand">
          <div class="brand">
            <span class="brand__mark"><img src="${CH_AVATAR}" alt="" /></span>
            <span class="brand__text">
              <span class="brand__name">3階の屋根裏部屋</span>
              <span class="brand__sub">DARAKBANG · JP</span>
            </span>
          </div>
          <p>推し活のための、無料の占いプレイグラウンド。生年月日で占う4種と、生年月日なしで遊べる無料アーケード。入力はブラウザの外に出ません。占いはエンタメです。</p>
        </div>
        <div class="footer__links">
          <a href="#/jp">JPプレイグラウンド</a>
          <a href="#/jp/charm">私の魅力星（モテ殺）診断</a>
          <a href="#/jp/chemistry">推しとの相性診断</a>
          <a href="#/jp/otaku">推し活タイプ診断</a>
          <a href="#/jp/heavy-love">重め恋愛アニマル診断</a>
          <a href="https://x.com/3F_Zanie" target="_blank" rel="noopener">X: @3F_Zanie</a>
          <a href="#/" lang="ko">韓国語サイト</a>
        </div>
      </div>
      <div class="biz-info">${rows}</div>
      <div class="footer__notice">
        当サイトは韓国の事業者が運営する占いコンテンツです。結果は娯楽としてお楽しみください。医療・法律・投資などの専門的な判断を代替するものではありません。
      </div>
      <div class="footer__copy">
        <span>© ${new Date().getFullYear()} ${esc(BUSINESS.serviceName)}. All rights reserved.</span>
        <span>無料 · 登録なし · 入力は保存しません</span>
      </div>
    </div>`;
}

/* ────────────────────────────────────────────
   홈
   ──────────────────────────────────────────── */
/* 생년월일시 입력 줄 — 입력 화면(폼)과 놀이터(상대 생일)가 같은 마크업을 쓴다 */
function birthRowsHTML(p, opts = {}) {
  /* prefix가 있으면 한 폼에 두 사람(나·상대)을 함께 넣을 수 있게 필드·seg 키를 가른다.
     prefix가 없으면 기존 입력 화면들과 완전히 같은 마크업이다. */
  const pre = opts.prefix || '';
  const nm = (base) => (pre ? pre + base[0].toUpperCase() + base.slice(1) : base);
  const segKey = (base) => nm(base);
  const timeLabel = opts.timeLabel || '태어난 시간을 몰라요';
  return `
      <div class="birth-card__row" style="margin-bottom:10px">
        <div class="seg" data-seg="${segKey('calendar')}">
          <button type="button" data-action="seg" data-seg-value="solar" class="${p.calendar === 'solar' ? 'is-on' : ''}">양력</button>
          <button type="button" data-action="seg" data-seg-value="lunar" class="${p.calendar === 'lunar' ? 'is-on' : ''}">음력</button>
        </div>
        <label class="toggle-line" data-leap-wrap style="${p.calendar === 'lunar' ? '' : 'display:none'}">
          <input type="checkbox" name="${nm('leap')}" ${p.leap ? 'checked' : ''} /> 윤달
        </label>
        <div class="seg" data-seg="${segKey('gender')}" style="margin-left:auto">
          <button type="button" data-action="seg" data-seg-value="female" class="${p.gender === 'female' ? 'is-on' : ''}">여성</button>
          <button type="button" data-action="seg" data-seg-value="male" class="${p.gender === 'male' ? 'is-on' : ''}">남성</button>
        </div>
      </div>
      <div class="birth-card__row">
        <div class="field">
          <label>태어난 해</label>
          <input type="number" name="${nm('year')}" min="1900" max="2049" value="${p.year}" placeholder="1992" inputmode="numeric" />
        </div>
        <div class="field">
          <label>월</label>
          <input type="number" name="${nm('month')}" min="1" max="12" value="${p.month === '' ? '' : pad2(p.month)}" placeholder="10" inputmode="numeric" />
        </div>
        <div class="field">
          <label>일</label>
          <input type="number" name="${nm('day')}" min="1" max="31" value="${p.day === '' ? '' : pad2(p.day)}" placeholder="15" inputmode="numeric" />
        </div>
      </div>
      <div class="birth-card__row row--time">
        <div class="field">
          <label>시</label>
          <input type="number" name="${nm('hour')}" min="0" max="23" value="${p.hour === '' ? '' : pad2(p.hour)}" placeholder="몰라도 돼요" inputmode="numeric" />
        </div>
        <div class="field">
          <label>분</label>
          <input type="number" name="${nm('minute')}" min="0" max="59" value="${p.minute === '' ? '' : pad2(p.minute)}" placeholder="00" inputmode="numeric" />
        </div>
        <label class="toggle-line" style="flex:2 1 180px;align-self:flex-end;padding-bottom:10px"><input type="checkbox" name="${nm('timeUnknown')}" ${p.timeUnknown ? 'checked' : ''} /> ${timeLabel}</label>
      </div>`;
}
/* 저장된 기록이 없으면 빈 칸으로 시작한다 — 오늘 날짜·가짜 날짜가 미리 채워져 있으면
   그대로 눌러도 만 14세 오류가 나거나 가짜 날짜로 계산·저장되고,
   고쳐 쓰다 최대값에 걸려 제출이 막힌다. 저장값이 있으면 그 값을 채운다(혼합 방식). */
function emptyBirthInput(gender = 'female', timeUnknown = false) {
  return { calendar: 'solar', gender, year: '', month: '', day: '', hour: '', minute: '', timeUnknown, leap: false };
}
function birthFormHTML(profile, opts = {}) {
  const p = profile || emptyBirthInput();
  const formName = opts.form || 'birth';
  const submitLabel = opts.submitLabel || '가입 없이 무료로 보기 <span style="opacity:.6">→</span>';
  const note = opts.note || '태어난 시간은 몰라도 돼요 · 입력값은 이 브라우저에만 저장됩니다';
  return `
    <form class="birth-card" novalidate data-form="${formName}"${formName === 'birth' ? ' id="birth"' : ''} data-calendar="${p.calendar}" data-gender="${p.gender}">
      ${birthRowsHTML(p)}
      <button class="btn btn--primary btn--block" type="submit" style="margin-top:14px">${submitLabel}</button>
      <div class="birth-card__note birth-card__note--single">
        <span>${note}</span>
      </div>
    </form>`;
}

function todayTeaserHTML() {
  const f = state.chart ? todayFortune(state.chart) : null;
  const dateLabel = f ? f.dateLabel : todayDateLabel();
  const chips = f
    ? `
            <span class="chip chip--accent"><span class="dot"></span>오늘의 일진 ${esc(f.ganji)} · ${f.score}점</span>
            <span class="chip">행운의 색 ${esc(f.lucky.color)}</span>
            <span class="chip">행운의 숫자 ${f.lucky.number}</span>
            <span class="chip">좋은 시간 ${esc(f.lucky.time)}</span>`
    : `
            <span class="chip">오늘의 일진 · 입력 후</span>
            <span class="chip">행운의 색 · 숫자</span>
            <span class="chip">좋은 시간</span>`;
  const text = f
    ? `
            <p class="today-card__line">${esc(f.line)}</p>
            <p class="today-card__note">${esc(f.notes[0])}</p>`
    : `
            <p class="today-card__line">생년월일을 넣으면 오늘 하루의 문장이 열립니다. 매일 1회 무료이고, 같은 날에는 같은 문장이 나와요.</p>
            <a class="btn btn--ghost btn--sm today-card__cta" href="#/input">생년월일 넣기 →</a>`;
  return `
    <div class="today-card">
      <div class="today-card__grid">
        <div class="today-card__media">
          <img src="${CH_JANI}" alt="오늘의 운세를 읽어 주는 다락방의 자니" loading="lazy" decoding="async" />
        </div>
        <div class="today-card__chips">${chips}
        </div>
        <div class="today-card__text">
          <div class="card__index">TODAY · ${esc(dateLabel)}</div>
          <h3>${TODAY_TITLE}</h3>${text}
        </div>
      </div>
    </div>`;
}

const BADGE_TONE = { '인기': 'rose', '추천': 'gold', 'NEW!': 'blue' };

function productCardHTML(p, seasonal = false) {
  const z = zodiacOf(p.char);
  const tone = p.badge ? BADGE_TONE[p.badge] || 'gold' : null;
  /* 무료 오픈 상품(1:1 사주 궁합 · 신년 운세) — 구슬·가격 대신 무료로 읽힌다 */
  const free = Boolean(p.free);
  return `
      <a class="pcard${seasonal ? ' pcard--season' : ''}${free ? ' pcard--free' : ''}" href="${productHref(p.id)}" aria-label="${esc(p.name)} ${free ? '무료' : `${p.beads}구슬 ${won(p.price)}`}">
        <div class="pcard__chips">
          ${free
            ? '<span class="pcard__badge pcard__badge--free">무료</span>'
            : p.badge
              ? `<span class="pcard__badge pcard__badge--${tone}">${esc(p.badge)}</span>`
              : '<span></span>'}
          ${free
            ? '<span class="pcard__beads pcard__beads--free">결제 없이</span>'
            : `<span class="pcard__beads">${p.beads}구슬</span>`}
        </div>
        <div class="pcard__medal">
          <img src="${zodiacImage(p.char)}" alt="${esc(zodiacLabel(z))} 캐릭터" data-char="${z.key}" />
        </div>
        <div class="pcard__name">${esc(p.name)}</div>
        <div class="pcard__hook">${p.hook.map((l) => esc(l)).join('<br />')}</div>
        <div class="pcard__foot">
          ${free ? '<span class="pcard__free">전체 열람</span>' : '<span></span>'}
          ${free
            ? `<span class="pcard__price pcard__price--free"><s>${won(p.price)}</s>무료</span>`
            : `<span class="pcard__price">${won(p.price)}</span>`}
        </div>
      </a>`;
}

function productsHTML() {
  /* 11~2월에는 신년 카드가 1번 — 그 카드만 별과 같은 리듬으로 은은하게 반짝인다 */
  const list = productsForCurrentMonth();
  return `<div class="product-grid">
    ${list.map((p, i) => productCardHTML(p, i === 0 && p.id === 'newyear')).join('')}
  </div>
  <p class="product-note">${esc(REFUND_NOTICE_SHORT)}</p>`;
}

/* 자니 일러스트(public/images/attic-hero-cut.webp, 1100×1100)에서 픽셀 실측한 별·달·촛불 자리.
   좌표는 그림과 같은 0~100 좌표계(%), 크기 계수, 애니메이션 시작 지연(초) 순서다.
   · 창문 밖 좌·우 별 4개, 창문 안쪽 별 6개, 좌우 여백 별 3개, 창문 안 초승달, 책상 위 촛불 불꽃 */
const JANI_STARS = [
  [22.5, 22.2, 1.0, 0],
  [15.3, 30.1, 1.0, 0.9],
  [78.3, 24.8, 1.0, 0.45],
  [84.9, 31.6, 0.7, 1.5],
  [44.8, 22.6, 0.9, 0.25],
  [36.4, 29.1, 0.85, 1.8],
  [43.3, 32.2, 0.7, 1.1],
  [55.2, 22.6, 0.62, 2.2],
  [31.4, 36.0, 0.6, 2.6],
  [69.1, 38.3, 0.8, 0.65],
  [7.0, 62.1, 0.8, 1.35],
  [92.8, 65.9, 0.85, 0.15],
  [82.6, 70.0, 0.65, 2.0],
];
const JANI_MOON = [61.3, 30.4]; /* 창문 안 초승달 */
const JANI_FLAME = [24.5, 69.4]; /* 책상 위 촛불 불꽃 */

/* 그림 안쪽 빛 — 그림 뒤에만 빛을 얹어 선화(자니 얼굴·윤곽)는 그대로 둔다.
   그림의 크림 여백과 별·불꽃 안쪽 여백으로 빛이 비쳐 올라온다. */
function janiGlowHTML() {
  const stars = (cls, base) => JANI_STARS.map(([x, y, s, d]) =>
    `<circle class="jani-glow__${cls}" cx="${x}" cy="${y}" r="${(base * s).toFixed(2)}" style="--d:${d}s" />`).join('');
  const [mx, my] = JANI_MOON;
  const [fx, fy] = JANI_FLAME;
  return `
            <svg class="jani-glow" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <defs>
                <radialGradient id="jgStarHalo">
                  <stop offset="0%" stop-color="#fff6dd" stop-opacity="0.85" />
                  <stop offset="42%" stop-color="#f4d093" stop-opacity="0.46" />
                  <stop offset="100%" stop-color="#e0a94f" stop-opacity="0" />
                </radialGradient>
                <radialGradient id="jgStarCore">
                  <stop offset="0%" stop-color="#fffdf4" stop-opacity="1" />
                  <stop offset="55%" stop-color="#f7dca8" stop-opacity="0.62" />
                  <stop offset="100%" stop-color="#edc178" stop-opacity="0" />
                </radialGradient>
                <radialGradient id="jgMoonHalo">
                  <stop offset="0%" stop-color="#fffaea" stop-opacity="0.7" />
                  <stop offset="46%" stop-color="#f0dcae" stop-opacity="0.36" />
                  <stop offset="100%" stop-color="#d9c088" stop-opacity="0" />
                </radialGradient>
                <radialGradient id="jgMoonCore">
                  <stop offset="0%" stop-color="#fffdf6" stop-opacity="0.85" />
                  <stop offset="60%" stop-color="#f3e2b4" stop-opacity="0.4" />
                  <stop offset="100%" stop-color="#d9c088" stop-opacity="0" />
                </radialGradient>
                <radialGradient id="jgFlameHalo">
                  <stop offset="0%" stop-color="#ffd396" stop-opacity="0.85" />
                  <stop offset="45%" stop-color="#f09a41" stop-opacity="0.5" />
                  <stop offset="100%" stop-color="#e07a2c" stop-opacity="0" />
                </radialGradient>
                <radialGradient id="jgFlameCore">
                  <stop offset="0%" stop-color="#fff6da" stop-opacity="1" />
                  <stop offset="55%" stop-color="#ffbd63" stop-opacity="0.8" />
                  <stop offset="100%" stop-color="#f79233" stop-opacity="0" />
                </radialGradient>
              </defs>
              <g fill="url(#jgStarHalo)">${stars('halo', 5.1)}</g>
              <g fill="url(#jgStarCore)">${stars('core', 2.5)}</g>
              <ellipse class="jani-glow__moon" cx="${mx}" cy="${my}" rx="8.4" ry="9.6" fill="url(#jgMoonHalo)" />
              <ellipse class="jani-glow__moon-core" cx="${mx + 0.4}" cy="${my - 0.3}" rx="5.2" ry="6.0" fill="url(#jgMoonCore)" />
              <ellipse class="jani-glow__flame" cx="${fx}" cy="${fy}" rx="4.8" ry="6.4" fill="url(#jgFlameHalo)" />
              <ellipse class="jani-glow__flame-core" cx="${fx}" cy="${fy + 0.4}" rx="2.2" ry="3.1" fill="url(#jgFlameCore)" />
            </svg>`;
}

/* 별 중심의 작은 반짝임 — 별 안쪽 여백만 살짝 밝히는 정도로만 얹는다 */
function janiGlintHTML() {
  return `
            <svg class="jani-glow jani-glow--glint" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <defs>
                <radialGradient id="jgStarSpark">
                  <stop offset="0%" stop-color="#fffef8" stop-opacity="0.95" />
                  <stop offset="55%" stop-color="#fbe7bb" stop-opacity="0.5" />
                  <stop offset="100%" stop-color="#f3d79c" stop-opacity="0" />
                </radialGradient>
              </defs>
              <g fill="url(#jgStarSpark)">${JANI_STARS.map(([x, y, s, d]) =>
                `<circle class="jani-glow__spark" cx="${x}" cy="${y}" r="${(1.5 * s).toFixed(2)}" style="--d:${d}s" />`).join('')}</g>
            </svg>`;
}

/* 첫 화면 자니 카드 — 카드를 누르면 생년월일시 입력 화면(#/input)이 열린다 */
function heroCardHTML() {
  return `
        <div class="hero__visual">
          <div class="jani-wrap">
          <a class="jani-card" href="#/input" aria-label="무료로 내 원국 보기 — 생년월일시 입력">
            <span class="jani-card__badge jani-card__badge--visitors"><span class="dot"></span>사주 · 자미두수 <strong>동시 풀이</strong></span>
            <span class="jani-card__badge jani-card__badge--verified">절기 기준 만세력 <strong>검증</strong></span>
            <figure class="jani-card__figure">
              ${janiGlowHTML()}
              <img src="${CH_ATTIC}" alt="별이 뜨는 다락방 창가에서 여덟 글자를 읽는 자니" />
              ${janiGlintHTML()}
            </figure>
            <span class="jani-card__bar">무료로 내 원국 보기 <b>→</b></span>
            <span class="jani-card__note">가입 없음 · 결제 없음 · 30초 · 입력값은 내 브라우저에만</span>
          </a>
          <a class="jani-arcade" href="#/play" aria-label="오락하는 자니 — 무료 놀이터 열기">
            <span class="jani-arcade__halo" aria-hidden="true"></span>
            <img src="${CH_ARCADE}" alt="" loading="eager" decoding="async" />
            <span class="jani-arcade__badge">무료 놀이터</span>
          </a>
          </div>
        </div>`;
}

/* 생년월일시 입력 화면 — 첫 화면의 자니 카드·노란 바에서 들어온다.
   미리보기에서 `#/input?next=<id>` 로 들어오면 입력을 마친 뒤 그 990원 상품이 바로 열린다. */
function inputView() {
  const next = nextProductFromHash();
  return `
    <section class="input-page">
      <div class="wrap-narrow">
        <div class="input-page__head">
          <span class="input-page__jani"><img src="${CH_AVATAR}" alt="다락방의 자니" /></span>
          <div class="input-page__copy">
            <div class="hero__eyebrow">
              <span class="chip chip--accent"><span class="dot"></span>가입·결제 없이 30초</span>
            </div>
            <h1>결제 없이 먼저 확인하세요.</h1>
          </div>
        </div>
        <p class="input-page__lead"><span class="input-page__lead-free">나의 원국 · 오행 온도 · 12띠 × 일주동물 · 자미두수 맛보기 카드가 무료로 열립니다.</span><br />전체 풀이는 990원(1구슬), 평생 종합 리포트는 10구슬입니다. <b style="color:var(--gold)">${esc(freeOpenShort())}</b></p>
        ${
          next
            ? `<p class="input-page__next" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0 0;padding:11px 14px;border-radius:12px;border:1px solid rgba(230,195,120,.38);background:rgba(230,195,120,.08);font-size:12.5px;color:var(--text-dim)">
                <b style="color:var(--ink)">${esc(next.name)}</b> 리포트로 이어집니다 · 생년월일시만 넣으면 결제창 없이 바로 열려요
              </p>`
            : ''
        }
        ${birthFormHTML(state.data.profile)}
      </div>
    </section>`;
}

function faqHTML() {
  const items = [
    ['구슬 안내 — 구슬이 뭔가요? 어떤 상품에 쓸 수 있나요?',
      [
        `${BEAD_PURPOSE} 아래 상품을 열 때만 구슬이 차감되며, 현금으로 교환되거나 다른 용도로 쓰이지 않습니다.`,
        `${BEAD_USABLE} 리포트를 열 때 해당 구슬이 차감되고, 결제한 구슬은 이 브라우저에 보관됩니다.`,
        `${BEAD_VALIDITY}`,
      ].join('\n')],
    ['정말 990원인가요?', `네. 리포트 1건이 1구슬(990원)입니다. 5구슬은 4,900원, 10구슬은 9,900원이고, 평생 종합 리포트는 10구슬입니다. 무료 맛보기(원국·오행·띠·자미두수 명궁·오늘 운세)는 결제 없이 볼 수 있어요. ${freeOpenNote()} ${BEAD_VALIDITY}`],
    ['가입해야 하나요? 회원가입이 없는데 결제 기록은 어떻게 남나요?', '가입이 없습니다. 생년월일시와 주문 기록은 이 브라우저에만 저장되고 서버로 전송되지 않아요. 그래서 브라우저 기록을 지우면 구슬 잔액과 주문 내역도 함께 사라집니다. 주문 내역은 「내 다락방」에서 확인할 수 있어요.'],
    ['사주가 정확한가요?', '만세력은 입춘과 24절기 시각을 기준으로 계산하고, 시주는 진태양시(-30분)를 보정합니다. 음력 변환은 한국천문연구원 음양력 데이터를 사용합니다.'],
    ['풀이가 마음에 안 들면 환불되나요?', `${REFUND_RULE} 결제가 끝나면 바로 열리는 디지털 콘텐츠라서 단순 변심이나 "사주가 안 맞는다"는 내용 불만족, 생년월일시 오기입은 환불 사유가 아니에요. 중복 결제·시스템 오류로 리포트가 열리지 않은 경우처럼 결제 오류가 확인되면 결제 금액 전액을 100% 환불해 드립니다. 자세한 내용은 환불규정을 확인해 주세요.`],
    ['배송은 어떻게 오나요? 배송비가 있나요?', '모든 상품은 실물 배송이 없는 디지털 콘텐츠입니다. 결제가 완료되면 웹사이트 화면에서 바로 열람되고(제공 기간: 결제 즉시), 배송비는 무료입니다. 구슬은 소멸하지 않으며, 우편·택배로 오는 물건은 없어요.'],
    ['묶음 구슬을 쓰다가 그만두면 남은 구슬도 환불되나요?', `네. 결제일로부터 1년 이내라면 사용하지 않은 구슬만큼 환불됩니다. 먼저 충전한 구슬부터 사용한 것으로 계산하니, 10구슬을 충전하고 2개만 썼다면 남은 8개가 환불 대상이에요. 결제일로부터 1년이 지난 구슬은 환불되지 않지만 소멸하지 않고 계속 쓸 수 있어요.`],
    ['상대방 생년월일시가 없으면 궁합은 못 보나요?', '궁합은 상대방의 생년월일시가 필요합니다. 시간을 모르면 정오 기준으로 계산하며, 그 경우 시주와 자미두수 일부는 정확도가 떨어질 수 있다고 안내해 드립니다.'],
    ['사주 결과가 사람마다 왜 다른가요?', '같은 입력에는 항상 같은 결과가 나옵니다. 사람마다 여덟 글자가 다르고, 그 글자들의 관계(합·충·오행 개수)가 다르기 때문에 해석이 달라집니다.'],
  ];
  return `<div class="faq">${items
    .map(
      ([q, a], i) => `
      <div class="faq__item ${state.faqOpen === i ? 'is-open' : ''}">
        <button class="faq__q" data-action="faq" data-i="${i}"><span>${esc(q)}</span><span>+</span></button>
        <div class="faq__a">${a.split('\n').map((line) => `<p>${esc(line)}</p>`).join('')}</div>
      </div>`,
    )
    .join('')}</div>`;
}

/* ────────────────────────────────────────────
   다락방 무료 놀이터
   01 찐심·밀당 판독기 · 02 연애 흑역사 진단서 · 03 풍경 심리테스트 · 04 돈 새는 구멍 영수증
   매력살(6종)은 놀이터 목록에서 빠졌지만 #/play/charm 화면과 #/free 원국 아래에 그대로 있다
   타고난 십성 성향은 놀이터에서 빠졌지만 #/free 원국 아래 배너로 그대로 있다 (2026-12-13 시연 님 지시)
   결제·서버 없음 — 계산은 engine/playground.js, 문장은 content/playground.js
   ──────────────────────────────────────────── */

const SAL_SHORT = { dohwa: '도화', hongyeom: '홍염', cheoneul: '천을', munchang: '문창', hwagae: '화개', yeokma: '역마' };
/* 결과 화면에 보이는 매력살 6종 전부 — 엔진이 계산하는 6가지를 화면에서도 덜어내지 않는다.
   무료에서는 이름과 한 줄까지만, '언제 연애·재물로 터지는지'는 990원 리포트로 넘긴다 (2026-12-07 시연 님 지시 — 4종 필터 해제). */
const SAL_CORE = ['dohwa', 'hongyeom', 'cheoneul', 'munchang', 'hwagae', 'yeokma'];

/** 살 카드 한 줄 — 찾았으면 짧은 결, 없으면 짧은 이유 */
function salOneLine(it) {
  return it.found ? it.short : it.noneShort;
}

const PLAY_CARDS = [
  {
    no: '01', href: '#/play/signal', char: 'monkey', tag: '사주 × 카톡',
    title: '일주 기반 찐심·밀당 판독기',
    desc: '카톡 스타일만 보는 판독은 남들도 해요. 그 사람 일주(일간·일지)까지 겹쳐 ‘원래 맘을 어떻게 표현하는지’로 읽어요.',
    more: '판독 시작',
  },
  {
    no: '02', href: '#/play/love', char: 'jani', tag: '썸·연애 팩폭 차트',
    title: '연애 흑역사 진단서',
    desc: '썸이든 연애든, 지금 내 연애 상태를 차트 한 장으로 정리해 봅니다. 아픈 데는 콕 짚고, 처방은 딱 하나만 드립니다.',
    more: '진단서 뽑기',
  },
  {
    no: '03', href: '#/play/scenery', char: 'rabbit', tag: '집 · 나무 · 사람',
    title: '자니의 다락방 풍경 심리테스트',
    desc: '밤하늘 다락방에 집·나무·사람 스티커를 놓아 나만의 풍경을 완성하면, 자니가 배치로 지금 마음을 읽어줘요.',
    more: '풍경 그리기',
  },
  {
    no: '04', href: '#/play/receipt', char: 'pig', tag: '돈 · 새는 구멍',
    title: "사주 '돈 새는 구멍' 영수증",
    desc: '내 팔자에서 돈이 어디로 제일 많이 새는지 영수증으로 뽑아 줘요. 호구비·충동비용·야식비 중 1등은 누구인지.',
    more: '영수증 뽑기',
  },
];

function playCardHTML(c) {
  return `
    <a class="play-card" href="${c.href}">
      <span class="play-card__no">${c.no}</span>
      <span class="play-card__medal"><img src="${zodiacImage(c.char)}" alt="" loading="lazy" decoding="async" /></span>
      <span class="play-card__tag">${esc(c.tag)}</span>
      <b class="play-card__title">${esc(c.title)}</b>
      <span class="play-card__desc">${esc(c.desc)}</span>
      <span class="play-card__more">${esc(c.more)} <i>→</i></span>
    </a>`;
}

function playHubView() {
  return `
    <section class="result-page play-page">
      <div class="wrap">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터</span><span class="chip">결제 없음 · 가입 없음</span></div>
            <h1>자니의 다락방 놀이터</h1>
            <p>다락방 문턱에서 3분. 만세력과 배치로만 가지고 노는 네 가지예요. 결과는 재미로 봐 주세요 — 사주는 정해진 답이 아니라 나를 이해하는 지도니까.</p>
          </div>
        </div>
        <div class="play-grid play-grid--hub">${PLAY_CARDS.map(playCardHTML).join('')}</div>
        <p class="play-hint">모두 결제 없이 노는 무료 콘텐츠예요. 생년월일과 그림은 이 브라우저 밖으로 나가지 않고, 결과를 저장하지도 않아요.</p>
      </div>
    </section>`;
}

/* ── 내 사주 매력살 뜯어보기 (놀이터 목록에서는 빠졌지만 #/play/charm · #/free에 그대로) ───────────── */

function charmFormView() {
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터</span><span class="chip">만세력 계산 · 결제 없음</span></div>
            <h1>나의 매력살 뜯어보기</h1>
            <p>도화·홍염·천을귀인·문창·화개·역마 — 6종이 내 원국 어디에 앉았는지 자니가 뜯어봐요. 계산은 진짜 만세력으로 해요.</p>
          </div>
        </div>
        <div class="sheet">
          <div class="sheet__head">
            <div><div class="sheet__kicker">MYEONG · 내 원국</div><div class="sheet__title">생년월일시를 알려줘</div></div>
            <div class="sheet__stamp">매력<br />판독</div>
          </div>
          ${birthFormHTML(null, {
            form: 'play-charm',
            submitLabel: '내 매력살 뜯어보기 <span style="opacity:.6">→</span>',
            note: '이 생년월일은 내 원국으로 저장돼요 · 시간을 몰라도 계산됩니다',
          })}
        </div>
        <p class="play-hint">이미 내 사주를 넣어 두었다면 곧바로 결과가 열려요. 다른 사람 생년월일을 넣으면 내 원국이 바뀌니, 내 것만 넣어 주세요.</p>
        <div class="play-back"><a href="#/play">← 놀이터로</a><span>도화·홍염은 만세력의 삼합과 일간으로 찾아요</span></div>
      </div>
    </section>`;
}

function charmResultHTML(r) {
  const salByPillar = {};
  for (const it of r.items) {
    for (const w of it.where) (salByPillar[w.key] = salByPillar[w.key] || []).push(SAL_SHORT[it.key]);
  }
  const pillars = r.pillars.map((p) => `
      <div class="play-ming__cell${p.key === 'day' ? ' play-ming__cell--day' : ''}">
        <span class="play-ming__label">${esc(p.label)}</span>
        <span class="play-ming__chars">${esc(p.stem)}<b>${esc(p.branch)}</b></span>
        <span class="play-ming__animal">${esc(p.animal)}</span>
        <span class="play-ming__sals">${(salByPillar[p.key] || []).map((n) => `<i>${esc(n)}</i>`).join('') || '<em>—</em>'}</span>
      </div>`).join('');

  const core = r.items.filter((it) => SAL_CORE.includes(it.key));
  const cards = core.map((it) => `
      <div class="sal-card${it.found ? ' is-on' : ''}">
        <div class="sal-card__top">
          <span class="sal-card__name">${esc(it.name)}${it.found ? `<em>${it.where.map((w) => esc(w.label)).join('·')}</em>` : ''}</span>
          <span class="sal-card__badge">${it.found ? '있음' : '없음'}</span>
        </div>
        <p class="${it.found ? '' : 'sal-card__none'}">${esc(salOneLine(it))}</p>
      </div>`).join('');

  /* 앱 CharmView와 동일 — 제목 + 4기둥 살 요약 스트립 + 매력살 6종 카드만 (2026-12-13 시연 님 지시) */
  return `
    <div class="sheet">
      <h2 class="charm-title">나의 매력살 뜯어보기</h2>
      <div class="play-ming">${pillars}</div>
      <div class="sal-grid sal-grid--core">${cards}</div>
    </div>`;
}

function charmView() {
  if (!state.chart) return charmFormView();
  const r = charmReading(state.chart);
  if (!r) return charmFormView();
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터</span><span class="chip">${esc(formatBirthLabel(state.chart))}</span></div>
            <h1>나의 매력살 뜯어보기</h1>
            <p>도화·홍염·천을귀인·문창·화개·역마 6종을 원국의 자리까지 뜯어봤어요. 자리마다 앉은 살을 그대로 보여 드려요.</p>
          </div>
        </div>
        ${charmResultHTML(r)}
        <div class="play-back">
          <a href="#/play">← 놀이터로</a>
          <a href="#/input">생년월일 바꾸기</a>
        </div>
      </div>
    </section>`;
}

/* ── 타고난 십성 성향 — #/free 사주팔자 배너 전용 (놀이터 메뉴·화면은 2026-12-13 삭제) ───────────── */

/* 힘이 센 자리 순서: 월지 → 월간 → 일지 → 시간 → 시지 → 년간 → 연지.
   중복 없이 최대 3개. 태어난 시간을 모르면 시주(시간·시지)는 null이라 자연히 빠진다. */
const SIPSUNG_SEATS = [
  ['monthBranch', '월지'], ['month', '월간'], ['dayBranch', '일지'],
  ['hour', '시간'], ['hourBranch', '시지'], ['year', '년간'], ['yearBranch', '연지'],
];
function sipsungNature(chart) {
  if (!chart || !chart.ok || !chart.sipsung) return null;
  const seen = new Set();
  const items = [];
  for (const [key, label] of SIPSUNG_SEATS) {
    const name = chart.sipsung[key];
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const meta = SIPSUNG_NATURE[name];
    if (!meta) continue;
    items.push({ name, seat: label, hanja: meta.hanja, title: meta.title, first: meta.first, points: meta.points });
    if (items.length >= 3) break;
  }
  if (!items.length) return null;
  return { items, dayStem: chart.dayMaster.ko, dayOhaeng: chart.dayMaster.ohaeng, timeUnknown: !chart.sipsung.hour && !chart.sipsung.hourBranch };
}

/** 사주팔자(무료 원국) 화면용 타고난 십성 성향 배너 — 앱 SipsungNatureCard와 동일 구성.
    12띠 × 일주동물 바로 아래, 매력살 위에 놓인다. 한자 원형 배지 + 최대 3개 카드. */
function sipsungNatureBannerHTML(chart) {
  const r = sipsungNature(chart);
  if (!r) return '';
  const badges = r.items.map((it) => `<span class="sip-banner__badge" aria-hidden>${esc((it.hanja || '').slice(0, 1))}</span>`).join('');
  const cards = r.items.map((it) => `
      <div class="sip-card">
        <div class="sip-card__top">
          <span class="sip-card__name">${esc(it.name)} <em class="sip-card__hanja">${esc(it.hanja || '')}</em></span>
        </div>
        <b class="sip-card__title">${esc(it.title)}</b>
        <p class="sip-card__first">“${esc(it.first)}”</p>
        <ul class="play-points sip-card__points">${it.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}</ul>
      </div>`).join('');
  return `
        <div class="sheet sip-banner" aria-label="타고난 십성 성향 ${esc(r.items.map((it) => it.name).join(', '))}">
          <div class="sip-banner__head">
            <h2 class="sip-banner__title">타고난 십성 성향</h2>
            <div class="sip-banner__badges">${badges}</div>
          </div>
          <div class="sip-grid">${cards}</div>
          ${r.timeUnknown ? '<p class="sip-banner__note">태어난 시간을 몰라 시주 자리의 성향은 빠졌는데, 시간을 알면 최대 세 가지가 달라질 수 있습니다.</p>' : ''}
        </div>`;
}

/* ── 02. 연애 흑역사 진단서 — 앱(choeaetalk) LoveChartView 그대로 ─────────────
   상황 칩 · 상대 생년월일 선택 입력 · 진단서 뽑기 · 다크 네이비/골드 결과 카드.
   저장·공유 버튼은 앱처럼 넣지 않는다. 계산은 engine/playground.js loveChart(앱 정본 이식). */

function loveResultHTML(r) {
  return `
    <div class="love-chart" id="love-result">
      <span class="love-chart__stamp" aria-hidden="true">팩폭<br />완료</span>
      <p class="love-chart__no">차트 No. ${esc(r.chartNo)}</p>
      <p class="love-chart__sub">연애 흑역사 진단서</p>
      <p class="love-chart__diagnosis">${esc(r.diagnosis)}</p>
      <ul class="love-chart__symptoms">
        ${r.symptoms.map((x) => `<li>· ${esc(x)}</li>`).join('')}
      </ul>
      <div class="love-chart__forbidden">
        <p class="love-chart__box-k love-chart__box-k--red">절대 금지</p>
        <p class="love-chart__forbidden-text">${esc(r.forbidden)}</p>
      </div>
      <div class="love-chart__prescription">
        <p class="love-chart__box-k">오늘의 처방</p>
        <p>${esc(r.prescription)}</p>
      </div>
      ${r.cheatKey ? `
      <div class="love-chart__cheat">
        <p class="love-chart__box-k">상대 맞춤 치트키</p>
        <p>${esc(r.cheatKey)}</p>
      </div>` : ''}
    </div>`;
}

function loveView() {
  const s = state.play.love;
  const chip = (value, label) => `<button type="button" data-action="play-seg" data-value="${value}" aria-pressed="${s.situation === value}" class="${s.situation === value ? 'is-on' : ''}">${label}</button>`;
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터 02</span><span class="chip">썸·연애 팩폭 차트 · 결제 없음</span></div>
            <h1>연애 흑역사 진단서</h1>
            <p>썸이든 연애든, 지금 내 연애 상태를 차트 한 장으로 정리해 봅니다. 아픈 데는 콕 짚고, 처방은 딱 하나만 드립니다.</p>
          </div>
        </div>
        <div class="sheet">
          <form data-form="play-love">
            <div class="play-q">
              <span class="play-q__label">지금 내 상황</span>
              <div class="seg love-seg" data-playseg="situation" role="group" aria-label="지금 내 상황">
                ${chip('flirting', '썸·밀당 중')}
                ${chip('fight', '연애 중·싸웠을 때')}
                <input type="hidden" name="situation" value="${esc(s.situation)}" />
              </div>
            </div>
            <label class="toggle-line love-partner-toggle">
              <input type="checkbox" name="useBirth" data-play-toggle="birth" ${s.withPartner ? 'checked' : ''} />
              <span>상대 생년월일도 넣기 (선택)</span>
            </label>
            <div class="play-birth" data-play-birth ${s.withPartner ? '' : 'hidden'}>
              <div class="birth-card__row">
                <div class="field">
                  <label>태어난 해</label>
                  <input type="number" name="partnerYear" min="1900" max="2049" value="${esc(s.birth.year)}" placeholder="2000" inputmode="numeric" aria-label="상대 태어난 해" />
                </div>
                <div class="field">
                  <label>월</label>
                  <input type="number" name="partnerMonth" min="1" max="12" value="${esc(s.birth.month)}" placeholder="1" inputmode="numeric" aria-label="상대 태어난 월" />
                </div>
                <div class="field">
                  <label>일</label>
                  <input type="number" name="partnerDay" min="1" max="31" value="${esc(s.birth.day)}" placeholder="1" inputmode="numeric" aria-label="상대 태어난 일" />
                </div>
              </div>
              <p class="play-hint">넣으면 상대 맞춤 화해·공략 치트키가 한 줄 더 붙어요. 안 넣으면 진단서만 나와요.</p>
            </div>
            <button class="btn btn--primary btn--block" type="submit" style="margin-top:14px">진단서 뽑기</button>
          </form>
          ${s.result ? loveResultHTML(s.result) : ''}
          <p class="play-hint">${state.chart ? '내 사주(네 기둥 전체)와 오늘 날짜·상황으로 뽑아요. 같은 날 같은 상황이면 같은 진단서가 나와요.' : '지금은 생년월일 없이 뽑아요. <a href="#/input">내 생년월일</a>을 넣어 두면 내 사주 기준으로 진단명이 달라져요.'}</p>
        </div>
        <div class="play-back"><a href="#/play">← 놀이터로</a><span>상대 정보는 저장하지 않고 이 화면에서만 써요</span></div>
      </div>
    </section>`;
}

/* ── 01. 일주 기반 찐심·밀당 판독기 ───────────── */

function signalFormHTML(input) {
  /* 혼합 방식 — 이전에 넣은 상대가 있으면 그 값, 없으면 빈 칸 (가짜 날짜 1997.1.1 미리 채움 없음) */
  const p = (input && input.partnerProfile) || emptyBirthInput('male', true);
  const st = (input && input.style) || { speed: 'mid', length: 'mid', emoji: 'some' };
  const useBirth = Boolean(input && input.partnerProfile);
  return `
    <form class="birth-card play-form" novalidate data-form="play-signal" data-calendar="${p.calendar}" data-gender="${p.gender}">
      <label class="toggle-line" style="font-size:12.5px;align-items:flex-start">
        <input type="checkbox" name="useBirth" data-play-toggle="birth" ${useBirth ? 'checked' : ''} style="margin-top:3px" />
        <span>상대 생년월일을 알아요 <span style="color:var(--text-mute)">— 넣으면 그 사람 일주 표현까지 읽어요 (선택)</span></span>
      </label>
      <div class="play-birth" data-play-birth ${useBirth ? '' : 'hidden'}>
        ${birthRowsHTML(p)}
      </div>
      ${Object.entries(SIGNAL_STYLE).map(([key, q]) => `
      <div class="play-q">
        <span class="play-q__label">${esc(q.label)}</span>
        <div class="seg" data-playseg="${key}">
          ${q.options.map((o) => `<button type="button" data-action="play-seg" data-value="${o.v}" class="${st[key] === o.v ? 'is-on' : ''}">${esc(o.label)}</button>`).join('')}
          <input type="hidden" name="${key}" value="${esc(st[key])}" />
        </div>
      </div>`).join('')}
      <textarea name="lastText" maxlength="300" placeholder="마지막으로 온 톡을 붙여 넣으면 더 정확해요 (선택)">${esc(input ? input.text : '')}</textarea>
      <button class="btn btn--primary btn--block" type="submit" style="margin-top:14px">찐심 판독하기 <span style="opacity:.6">→</span></button>
      <div class="birth-card__note">
        <span>${state.chart ? '내 원국과 겹쳐서 읽어요' : '내 생년월일을 넣으면 일간·일지 관계까지 겹쳐 봐요'}</span>
        <span>상대 정보는 이 화면에서만 쓰고 저장하지 않아요</span>
      </div>
    </form>`;
}

function currentSignal() {
  const s = state.play.signal;
  if (!s.input) return null;
  let partner = null;
  if (s.input.partnerProfile) {
    const c = computeChart(s.input.partnerProfile);
    if (c.ok) partner = c;
  }
  return readSignal({ partner, myChart: state.chart, style: s.input.style, text: s.input.text });
}

function signalResultHTML(res) {
  if (!res) return '';
  /* 점수 & 한 줄 판정 → 자니 처방 → 990원 CTA → 이미지 저장·카톡 공유 — 한 화면에 떨어지게.
     일주 상세 설명·판독 근거·상대 원국은 화면에서 덜어내고 유료 리포트로 넘긴다 (2026-11-24 시연 님 지시). */
  const miss = res.expression
    ? ''
    : `<p class="signal-miss">지금은 카톡 스타일만으로 읽었어요. <b>상대 생일</b>을 넣으면 이 사람이 원래 표현을 아끼는 일주인지까지 겹쳐 볼 수 있어요. <button class="link-quiet" data-action="play-signal-reset">생일 넣고 다시 읽기</button></p>`;

  return `
    <div id="signal-result">
      <div class="sheet">
        <div class="signal-head">
          <div class="score-ring" style="--p:${res.score}%"><span>${res.score}</span></div>
          <div class="signal-head__text">
            <div class="signal-head__label">상대의 마음 온도 · 찐심 판독</div>
            <div class="signal-head__verdict">${esc(res.verdict.label)}</div>
            <div class="signal-head__title">${esc(res.verdict.title)}</div>
            <p class="signal-head__body">${esc(res.verdict.body)}</p>
          </div>
        </div>
        ${miss}
        <div class="signal-tip"><b>자니 처방</b> · ${esc(res.verdict.tip)}</div>
        ${res.caution ? `<p class="signal-caution">${esc(res.caution)}</p>` : ''}
        <div class="play-cta">
          <a class="btn btn--primary btn--sm" href="${productHref('bias')}">최애궁합 990원</a>
          <a class="btn btn--ghost btn--sm" href="${productHref('reunion')}">재회운 990원</a>
          <a class="btn btn--quiet btn--sm" href="${productHref('love')}">연애운 990원</a>
        </div>
        ${playShareHTML('signal')}
        <p class="play-hint">사주는 ‘원래 이런 식으로 표현하는 편’까지만 말해요. 한두 번의 톡으로 사람을 단정하지 마세요.</p>
      </div>
    </div>`;
}

function signalView() {
  const s = state.play.signal;
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta">
              <span class="chip chip--accent">무료 놀이터 01</span>
              <span class="chip">사주 × 카톡 · 결제 없음</span>
              ${s.done && s.input && s.input.partnerProfile ? `<span class="chip">상대 ${esc(s.input.partnerLabel || '')}</span>` : ''}
            </div>
            <h1>일주 기반 찐심·밀당 판독기</h1>
            <p>카톡 스타일만 보면 누구나 하는 판독. 우리는 상대의 일주(일간·일지)까지 겹쳐서 ‘이 사람이 원래 맘을 어떻게 표현하는지’로 읽어요.</p>
          </div>
        </div>
        ${s.done ? signalResultHTML(currentSignal()) : `<div class="sheet">
          <div class="sheet__head">
            <div><div class="sheet__kicker">SIGNAL · 찐심 판독</div><div class="sheet__title">그 사람은 어떤 사람인가요?</div></div>
            <div class="sheet__stamp">일주<br />판독</div>
          </div>
          ${signalFormHTML(s.input)}
        </div>`}
        <div class="play-back"><a href="#/play">← 놀이터로</a><span>${s.done ? '<button class="link-quiet" data-action="play-signal-reset">조건 바꿔 다시</button>' : '상대 정보는 저장하지 않고 이 화면에서만 써요'}</span></div>
      </div>
    </section>`;
}

/* ── 03. 자니의 다락방 풍경 심리테스트 ───────────── */

const HTP_WIDTH = { big: 30, mid: 21, small: 13 };
const HTP_SPOT = {
  house: { x: 30, y: 68 }, tree: { x: 70, y: 64 }, person: { x: 50, y: 74 },
  jani: { x: 50, y: 44 }, fence: { x: 50, y: 86 }, sun: { x: 84, y: 14 },
  moon: { x: 16, y: 14 }, cloud: { x: 50, y: 12 }, flower: { x: 82, y: 80 },
};

function htpArt(key) {
  const stroke = '#f2e7d2';
  const gold = '#e6c378';
  switch (key) {
    case 'house':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d="M12 52 50 18l38 34" fill="none" stroke="${gold}" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M21 50v32h58V50" fill="rgba(230,195,120,.08)" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="42" y="62" width="16" height="20" rx="1.5" fill="none" stroke="${stroke}" stroke-width="1.8"/>
        <rect x="27" y="57" width="10" height="9" rx="1" fill="none" stroke="${gold}" stroke-width="1.6"/>
        <rect x="63" y="57" width="10" height="9" rx="1" fill="none" stroke="${gold}" stroke-width="1.6"/>
        <path d="M68 42V27h6v17" fill="none" stroke="${gold}" stroke-width="1.8"/>
        <path d="M50 62v20" stroke="${gold}" stroke-width="1.3"/>
      </svg>`;
    case 'tree':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d="M50 90V56" stroke="${gold}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M50 72c-7-2-11-6-13-11M50 78c7-2 11-6 13-11" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="50" cy="36" r="18" fill="rgba(123,168,139,.10)" stroke="${stroke}" stroke-width="2"/>
        <circle cx="35" cy="46" r="11" fill="rgba(123,168,139,.08)" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="65" cy="46" r="12" fill="rgba(123,168,139,.08)" stroke="${stroke}" stroke-width="1.8"/>
      </svg>`;
    case 'person':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle cx="50" cy="27" r="10" fill="none" stroke="${stroke}" stroke-width="2.2"/>
        <path d="M50 37v27" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M50 46 34 57M50 46l16 11" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M50 64 38 86M50 64l12 22" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M34 90h32" stroke="${gold}" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>
      </svg>`;
    case 'fence':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d="M8 80h84M10 62h80" stroke="${gold}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M18 48v40M34 44v44M50 42v46M66 44v44M82 48v40" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M18 48l4-9 4 9M34 44l4-9 4 9M50 42l4-9 4 9M66 44l4-9 4 9M82 48l4-9 4 9" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`;
    case 'sun':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle cx="50" cy="50" r="16" fill="rgba(230,195,120,.18)" stroke="${gold}" stroke-width="2.4"/>
        <g stroke="${gold}" stroke-width="2.2" stroke-linecap="round">
          <path d="M50 18v-9M50 82v9M18 50h-9M82 50h9M27 27l-6-6M73 73l6 6M73 27l6-6M27 73l-6 6"/>
        </g>
      </svg>`;
    case 'moon':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d="M64 18a32 32 0 1 0 0 64 27 27 0 0 1 0-64Z" fill="rgba(230,195,120,.14)" stroke="${gold}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M24 30l1.8 4.4L30 36l-4.2 1.8L24 42l-1.8-4.2L18 36l4.2-1.6Z" fill="${stroke}" opacity=".85"/>
        <circle cx="36" cy="22" r="1.3" fill="${stroke}" opacity=".7"/>
      </svg>`;
    case 'cloud':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d="M26 70c-9 0-16-6-16-14s7-14 16-14c2-10 11-16 21-16 11 0 20 8 21 18 9 1 16 8 16 16 0 9-8 16-17 16H26Z" fill="rgba(245,239,226,.07)" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>`;
    case 'flower':
      return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <path d="M50 90V58" stroke="#7BA88B" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M50 74c-8 0-13-4-14-10 8-1 13 3 14 10ZM50 66c7-1 12-5 13-11-8-1-12 3-13 11Z" fill="rgba(123,168,139,.16)" stroke="#7BA88B" stroke-width="1.6" stroke-linejoin="round"/>
        <g stroke="${gold}" stroke-width="2" fill="rgba(230,195,120,.14)">
          <circle cx="50" cy="34" r="7"/><circle cx="40" cy="41" r="7"/><circle cx="60" cy="41" r="7"/>
          <circle cx="44" cy="51" r="7"/><circle cx="56" cy="51" r="7"/>
        </g>
        <circle cx="50" cy="44" r="4.6" fill="${gold}"/>
      </svg>`;
    case 'jani':
    default:
      return `<span class="htp-jani"><img src="${zodiacImage('jani')}" alt="" /></span>`;
  }
}

function htpStageHTML(items, { readonly = false } = {}) {
  const keys = Object.keys(items);
  const tag = readonly ? 'div' : 'button';
  const type = readonly ? '' : ' type="button"';
  const stickers = keys.map((k) => {
    const it = items[k];
    const meta = HTP_BY_KEY[k];
    if (!meta) return '';
    const sel = !readonly && state.play.htp.selected === k;
    return `<${tag}${type} class="htp-sticker${sel ? ' is-sel' : ''}" data-htp-sticker data-key="${k}" style="left:${it.x}%;top:${it.y}%;width:${HTP_WIDTH[it.size] || HTP_WIDTH.mid}%" aria-label="${esc(meta.name)} 스티커"><span class="htp-sticker__art">${htpArt(k)}</span></${tag}>`;
  }).join('');
  return `<div class="htp-stage${readonly ? ' htp-stage--readonly' : ''}"${readonly ? '' : ' data-htp-stage id="htp-stage"'}>
    ${keys.length ? '' : '<span class="htp-stage__hint">아래 스티커를 눌러 밤하늘에 하나씩 놓아 보세요</span>'}
    ${stickers}
  </div>`;
}

function htpControlsHTML() {
  const h = state.play.htp;
  const key = h.selected;
  if (!key || !h.items[key] || !HTP_BY_KEY[key]) {
    return '<span class="htp-controls__hint">스티커를 눌러 고르면 크기와 위치를 바꿀 수 있어요</span>';
  }
  const it = h.items[key];
  const meta = HTP_BY_KEY[key];
  return `
    <span class="htp-controls__name">${esc(meta.name)}</span>
    <div class="seg htp-seg">
      ${['big', 'mid', 'small'].map((v) => `<button type="button" data-action="htp-size" data-size="${v}" class="${it.size === v ? 'is-on' : ''}">${HTP_SIZE_LABEL[v]}</button>`).join('')}
    </div>
    <div class="htp-move">
      <button type="button" data-action="htp-move" data-dir="left" aria-label="왼쪽">←</button>
      <button type="button" data-action="htp-move" data-dir="up" aria-label="위">↑</button>
      <button type="button" data-action="htp-move" data-dir="down" aria-label="아래">↓</button>
      <button type="button" data-action="htp-move" data-dir="right" aria-label="오른쪽">→</button>
    </div>
    <button class="btn btn--quiet btn--sm" data-action="htp-remove" style="margin-left:auto">빼기</button>`;
}

function syncHtpPlayground() {
  const bar = document.querySelector('[data-htp-controls]');
  if (bar) bar.innerHTML = htpControlsHTML();
  document.querySelectorAll('[data-htp-sticker]').forEach((el) => {
    el.classList.toggle('is-sel', el.dataset.key === state.play.htp.selected);
  });
  const analyze = document.querySelector('[data-action="htp-analyze"]');
  if (analyze) analyze.disabled = Object.keys(state.play.htp.items).length < 2;
}

function sceneryView() {
  const h = state.play.htp;
  if (h.done && h.result) return sceneryResultHTML(h.result);
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터 03</span><span class="chip">HTP 배치 · 결제 없음</span></div>
            <h1>자니의 다락방 풍경 심리테스트</h1>
            <p>밤하늘 다락방에 집·나무·사람·자니를 놓아 나만의 풍경을 만들어 보세요. 무엇을 어디에, 얼마나 크게 놓았는지로 자니가 지금 마음의 결을 읽어요.</p>
          </div>
        </div>
        <div class="sheet">
          <div class="sheet__head">
            <div><div class="sheet__kicker">SCENERY · 풍경</div><div class="sheet__title">밤하늘 다락방</div></div>
            <div class="sheet__stamp">자니의<br />풍경</div>
          </div>
          ${htpStageHTML(h.items)}
          <div class="htp-controls" data-htp-controls>${htpControlsHTML()}</div>
          <div class="htp-palette">
            ${HTP_ITEMS.map((it) => `<button type="button" class="htp-pick${h.items[it.key] ? ' is-on' : ''}" data-action="htp-add" data-key="${it.key}"><span class="htp-pick__art">${htpArt(it.key)}</span><span>${esc(it.name)}</span></button>`).join('')}
          </div>
          <div class="htp-actions">
            <button class="btn btn--primary" data-action="htp-analyze" ${Object.keys(h.items).length < 2 ? 'disabled' : ''}>자니에게 보여주기 <span style="opacity:.6">→</span></button>
            <button class="btn btn--quiet btn--sm" data-action="htp-reset">모두 지우기</button>
          </div>
          <p class="play-hint">스티커를 <b>끌어서 옮기고</b>, 고른 스티커는 아래에서 <b>크기와 방향</b>을 바꿀 수 있어요. 두 개 이상 놓으면 결과가 열려요. 그림은 저장되지 않아요.</p>
        </div>
        <div class="play-back"><a href="#/play">← 놀이터로</a><span>HTP(집·나무·사람) 배치 해석을 자니 식으로 풀어요</span></div>
      </div>
    </section>`;
}

function sceneryResultHTML(res) {
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터 03</span><span class="chip">자니의 풍경 판독</span></div>
            <h1>네 다락방 풍경을 읽었어</h1>
          </div>
          <button class="btn btn--quiet btn--sm" data-action="htp-back">다시 그리기</button>
        </div>
        <div class="sheet">
          <div class="sheet__head">
            <div><div class="sheet__kicker">SCENERY · 완성된 풍경</div><div class="sheet__title">${res.count}개의 스티커</div></div>
            <div class="sheet__stamp">자니의<br />판독</div>
          </div>
          <div class="htp-preview">${htpStageHTML(state.play.htp.items, { readonly: true })}</div>
          <div class="play-verdict" style="margin-top:16px">
            <span class="play-verdict__jani"><img src="${CH_AVATAR}" alt="" /></span>
            <div><span>JANI'S READING</span><b>${esc(res.headline)}</b></div>
          </div>
          <ul class="htp-list">
            ${res.readings.map((r) => `<li class="htp-list__row${r.isLargest ? ' is-big' : ''}">
              <span class="htp-list__name">${esc(r.name)}${r.isLargest ? '<em>가장 큼</em>' : ''}</span>
              <span class="htp-list__role">${esc(r.role)}</span>
              <p>${esc(r.short || r.line)}</p>
            </li>`).join('')}
          </ul>
          ${res.missing.length ? `<div class="htp-missing"><b>비워 둔 자리</b> ${res.missing.map((m) => esc(m)).join(' ')}</div>` : ''}
          <div class="play-cta">
            <a class="btn btn--primary btn--sm" href="${productHref('saju')}">정통 사주 990원</a>
            <a class="btn btn--ghost btn--sm" href="${productHref('love')}">연애운 990원</a>
            <a class="btn btn--ghost btn--sm" href="${productHref('jami')}">자미두수 990원</a>
          </div>
          ${playShareHTML('scenery')}
          <p class="play-hint">HTP는 원래 종이에 직접 그려서 보는 검사예요. 여기서는 배치와 크기로 마음의 결만 가볍게 읽는 놀이예요. 재미로 봐 주세요.</p>
        </div>
        <div class="play-back"><a href="#/play">← 놀이터로</a><span>그림은 저장되지 않아요</span></div>
      </div>
    </section>`;
}

/* ── 04. 사주 '돈 새는 구멍' 영수증 ───────────── */

/* 영수증 금액 표기 — 상품 가격의 won() 과 달리 ₩ 를 앞에 붙인다 */
const wonsign = (n) => `₩${Number(n).toLocaleString('ko-KR')}`;

function receiptFormView() {
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터 04</span><span class="chip">만세력 계산 · 결제 없음</span></div>
            <h1>사주 '돈 새는 구멍' 영수증</h1>
            <p>내 팔자에 새겨진 ‘돈 나가는 길’을 영수증으로 뽑아 줘요. 어디서 제일 많이 새는지, 자니가 뼈 때리는 한 줄까지.</p>
          </div>
        </div>
        <div class="sheet">
          <div class="sheet__head">
            <div><div class="sheet__kicker">RECEIPT · 돈 새는 구멍</div><div class="sheet__title">생년월일만 넣으면 영수증이 나와요</div></div>
            <div class="sheet__stamp">돈<br />영수증</div>
          </div>
          ${birthFormHTML(null, {
            form: 'play-receipt',
            submitLabel: '내 돈 영수증 뽑기 <span style="opacity:.6">→</span>',
            note: '이 생년월일은 내 원국으로 저장돼요 · 시간을 몰라도 계산됩니다',
          })}
        </div>
        <p class="play-hint">이미 내 사주를 넣어 두었다면 곧바로 영수증이 열려요. 내 생년월일만 넣어 주세요.</p>
        <div class="play-back"><a href="#/play">← 놀이터로</a><span>항목은 만세력의 오행·십성 분포로 계산해요</span></div>
      </div>
    </section>`;
}

function receiptPaperHTML(r) {
  const items = r.holes.map((h) => `
        <li class="money-receipt__item">
          <div class="money-receipt__line">
            <span class="money-receipt__no">${pad2(h.rank)}</span>
            <span class="money-receipt__name">${esc(h.name)}</span>
            <span class="money-receipt__lead" aria-hidden="true"></span>
            <b class="money-receipt__pct">${h.percent}%</b>
          </div>
          <div class="money-receipt__bar"><i style="width:${h.percent}%"></i></div>
          <div class="money-receipt__sub">
            <span class="money-receipt__desc">${esc(h.line)}</span>
            <span class="money-receipt__amt">${wonsign(h.amount)}</span>
          </div>
        </li>`).join('');

  return `
    <div class="money-receipt" data-receipt>
      <span class="money-receipt__tear receipt__tear--top" aria-hidden="true"></span>
      <div class="money-receipt__inner">
        <div class="money-receipt__brand">${esc(MONEY_RECEIPT_KICKER)}</div>
        <h2 class="money-receipt__title">사주 ‘돈 새는 구멍’ 영수증</h2>
        <div class="money-receipt__meta"><span>${esc(r.dateLabel)}</span><span>No. ${esc(r.no)}</span></div>
        <div class="money-receipt__meta"><span>${esc(r.ilju)}일주 · ${esc(r.animal)}띠</span><span>결제수단 · 내 통장</span></div>
        <div class="money-receipt__rule"></div>
        <ul class="money-receipt__items">${items}
        </ul>
        <div class="money-receipt__rule"></div>
        <div class="money-receipt__total"><span>합계</span><b>100%</b></div>
        <div class="money-receipt__meta receipt__meta--dim"><span>월 100만 원 지출 기준</span><span>${wonsign(r.base)}</span></div>
        <div class="money-receipt__index">
          <span>월 누수 지수</span>
          <b>${r.leak.index} · 탕진 경보 ${r.leak.step}단계 (${esc(r.leak.label)})</b>
        </div>
        <div class="money-receipt__cut" aria-hidden="true"><span>✂</span></div>
        <div class="money-receipt__jani">
          <span>자니 한마디</span>
          <p>“${esc(r.jani)}”</p>
        </div>
        <div class="money-receipt__fix"><b>돈 지키는 처방</b><p>${esc(r.fix)}</p></div>
        <div class="money-receipt__barcode" aria-hidden="true"></div>
        <div class="money-receipt__foot"><span>@3F_Zanie · 사주보는 3층 다락방</span><span>${esc(r.shortDate)}</span></div>
      </div>
      <span class="money-receipt__tear receipt__tear--bottom" aria-hidden="true"></span>
    </div>`;
}

function receiptShareHTML() {
  return `<div class="play-share">
      <button class="btn btn--primary btn--sm" type="button" data-action="play-save-image" data-kind="receipt">영수증 이미지 저장</button>
      <button class="btn btn--ghost btn--sm" type="button" data-action="play-share-x" data-kind="receipt">X에 자랑하기</button>
      <button class="btn btn--ghost btn--sm" type="button" data-action="play-kakao-share" data-kind="receipt">카카오톡으로 공유</button>
    </div>
    <p class="play-share__note">영수증 아래에 <b>@3F_Zanie</b> · 사주보는 3층 다락방이 함께 담겨요.</p>`;
}

function receiptView() {
  if (!state.chart) return receiptFormView();
  const r = moneyLeak(state.chart);
  if (!r) return receiptFormView();
  return `
    <section class="result-page play-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">무료 놀이터 04</span><span class="chip">${esc(formatBirthLabel(state.chart))}</span></div>
            <h1>내 돈은 어디로 새고 있나</h1>
          </div>
        </div>
        ${receiptPaperHTML(r)}
        <p class="play-hint">${esc(MONEY_RECEIPT_NOTE)} 자니 근거 · ${esc(r.why)}</p>
        <div class="play-cta">
          <a class="btn btn--primary btn--sm" href="${productHref('wealth')}">재물운 990원</a>
          <a class="btn btn--ghost btn--sm" href="${productHref('daewoon')}">10년 대운 990원</a>
          <a class="btn btn--quiet btn--sm" href="${productHref('newyear')}">${esc(productById('newyear').name)} 무료</a>
        </div>
        ${receiptShareHTML()}
        <p class="play-hint">이 영수증은 재미로 보는 거예요. 진짜 통장은 당신이 지켜야 합니다.</p>
        <div class="play-back">
          <a href="#/play">← 놀이터로</a>
          <a href="#/input">생년월일 바꾸기</a>
        </div>
      </div>
    </section>`;
}

/* ── 제출 · 복사 · 공유 ───────────── */

function handlePlayCharmSubmit(form) {
  const profile = readBirthForm(form);
  const test = computeChart(profile);
  if (!test.ok) {
    toast(test.errors[0] || '입력값을 확인해 주세요.');
    return;
  }
  state.data.profile = profile;
  state.data.createdAt = state.data.createdAt || new Date().toISOString();
  save();
  syncCharts();
  render();
  const r = charmReading(state.chart);
  setTimeout(() => toast(`${test.dayMaster.ko}일간 · 매력살 ${r ? r.count : 0}개를 찾았어요.`, 3200), 160);
}

function handlePlayReceiptSubmit(form) {
  const profile = readBirthForm(form);
  const test = computeChart(profile);
  if (!test.ok) {
    toast(test.errors[0] || '입력값을 확인해 주세요.');
    return;
  }
  state.data.profile = profile;
  state.data.createdAt = state.data.createdAt || new Date().toISOString();
  save();
  syncCharts();
  render();
  const r = moneyLeak(state.chart);
  setTimeout(() => toast(r ? `1위는 ${r.top.short} ${r.top.percent}% · 탕진 경보 ${r.leak.step}단계` : '영수증을 뽑지 못했어요.', 3400), 160);
}

function handlePlayLoveSubmit(form) {
  const fd = new FormData(form);
  const situation = String(fd.get('situation') || 'flirting') === 'fight' ? 'fight' : 'flirting';
  const withPartner = !!fd.get('useBirth');
  const birth = {
    year: String(fd.get('partnerYear') || '').trim(),
    month: String(fd.get('partnerMonth') || '').trim(),
    day: String(fd.get('partnerDay') || '').trim(),
  };
  let partnerChart = null;
  if (withPartner) {
    const y = Number(birth.year);
    const m = Number(birth.month);
    const d = Number(birth.day);
    const dt = new Date(y, m - 1, d);
    if (!birth.year || !birth.month || !birth.day || dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
      toast('상대 생년월일을 다시 확인해 주세요. 없는 날짜예요.');
      return;
    }
    /* 앱 정본과 같은 상대 명식 — 양력 · 시간 모름 · 여성 기준 (server/src/actions.ts playLoveChart) */
    partnerChart = computeChart({
      calendar: 'solar', year: y, month: m, day: d,
      hour: 12, minute: 0, timeUnknown: true, gender: 'female', leap: false,
    });
    if (!partnerChart.ok) {
      toast(partnerChart.errors[0] || '상대 생년월일을 다시 확인해 주세요. 없는 날짜예요.');
      return;
    }
  }
  state.play.love = {
    situation,
    withPartner,
    birth,
    result: loveChart({ situation, myChart: state.chart, partnerChart }),
  };
  render();
  setTimeout(() => {
    const el = document.getElementById('love-result');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 120);
}

function handlePlaySignalSubmit(form) {
  const fd = new FormData(form);
  const useBirth = !!fd.get('useBirth');
  let partnerProfile = null;
  let partnerLabel = '';
  if (useBirth) {
    if (focusEmptyBirthFields(form, [['', '상대방']])) return;
    partnerProfile = readBirthForm(form);
    const test = computeChart(partnerProfile);
    if (!test.ok) {
      toast(test.errors[0] || '상대 생년월일을 확인해 주세요.');
      return;
    }
    partnerLabel = formatBirthLabel(test);
  }
  state.play.signal.input = {
    partnerProfile,
    partnerLabel,
    style: {
      speed: String(fd.get('speed') || 'mid'),
      length: String(fd.get('length') || 'mid'),
      emoji: String(fd.get('emoji') || 'some'),
    },
    text: String(fd.get('lastText') || '').slice(0, 300),
  };
  state.play.signal.done = true;
  render();
  setTimeout(() => {
    const el = document.getElementById('signal-result');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 120);
}

async function copyText(text, okMsg) {
  if (!text) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      toast(okMsg);
      return;
    }
  } catch (e) {
    /* 아래 fallback 으로 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? okMsg : '복사가 막혔어요. 화면의 문구를 길게 눌러 복사해 주세요.');
  } catch (e) {
    toast('복사가 막혔어요. 화면의 문구를 길게 눌러 복사해 주세요.');
  }
}

function openXShare(text, link = '') {
  if (!text) return;
  const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}${link ? `&url=${encodeURIComponent(link)}` : ''}`;
  const w = window.open(url, '_blank');
  if (!w) {
    toast('팝업이 차단됐어요. 복사 버튼으로 문구를 복사해 X에 붙여넣어 주세요.', 3600);
    return;
  }
  try {
    w.opener = null;
  } catch (e) {
    /* 다른 출처 창이면 opener 접근만 막힌다 */
  }
}

function playCopyText(kind) {
  if (kind === 'signal') {
    const r = currentSignal();
    return r ? r.shareText : '';
  }
  if (kind === 'scenery') return (state.play.htp.result && state.play.htp.result.shareText) || '';
  if (kind === 'receipt') {
    const r = moneyLeak(state.chart);
    return r ? r.shareText : '';
  }
  if (kind === 'charm') {
    const r = charmReading(state.chart);
    if (!r) return '';
    const found = r.items.filter((i) => i.found && SAL_CORE.includes(i.key)).map((i) => i.name);
    return [
      '✨ 내 사주 매력살 뜯어보기',
      `매력 온도 ${r.score} · ${r.scoreLabel}`,
      found.length ? `매력살 — ${found.join(' · ')}` : '매력살 0개 — 대신 오래 봐야 아는 매력',
      '',
      '@3f.zanie #사주보는3층다락방 #매력살',
    ].join('\n');
  }
  return '';
}

/* ── 놀이터 결과 공유 — 이미지로 저장 · 카카오톡으로 공유 ─────────────
   · 이미지: 결과 값만으로 캔버스에 카드를 그려(@3f.zanie 워터마크) 공유 시트에 바로 넘긴다
   · 카톡: navigator.share 로 공유 시트를 열고, 미지원 브라우저는 링크·문구 복사 + 안내 토스트 */

const isIOSDevice = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
  (/Macintosh/.test(navigator.userAgent || '') && (navigator.maxTouchPoints || 0) > 1);

function playShareHTML(kind) {
  return `<div class="play-share">
      <button class="btn btn--primary btn--sm" type="button" data-action="play-save-image" data-kind="${kind}">이미지로 저장</button>
      <button class="btn btn--ghost btn--sm" type="button" data-action="play-kakao-share" data-kind="${kind}">카카오톡으로 공유</button>
    </div>
    <p class="play-share__note">이미지 아래에 <b>@3f.zanie</b> · 사주보는 3층 다락방이 함께 담겨요.</p>`;
}

function playShareUrl(kind) {
  return `${location.origin}${location.pathname}#/play${kind ? `/${kind}` : ''}`;
}

function playShareTitle(kind) {
  const meta = PLAY_KIND_META[kind];
  return `${meta ? meta.title : '자니의 다락방 놀이터'} — 사주보는 3층 다락방`;
}

function playShareText(kind) {
  return playCopyText(kind);
}

/** 화면에 보이는 결과 그대로 — 캔버스 카드에 넣을 값 */
function playCardData(kind) {
  if (kind === 'charm') {
    const r = charmReading(state.chart);
    if (!r) return null;
    return {
      score: r.score,
      scoreLabel: r.scoreLabel,
      appeal: r.appeal,
      headline: r.headline,
      sals: r.items
        .filter((i) => SAL_CORE.includes(i.key))
        .map((i) => ({ name: i.name, found: i.found, line: salOneLine(i) })),
    };
  }
  if (kind === 'signal') {
    const r = currentSignal();
    if (!r) return null;
    return {
      score: r.score,
      verdict: r.verdict,
      partnerLabel: r.expression ? r.partnerBirthLabel || '' : '',
    };
  }
  if (kind === 'scenery') {
    const res = state.play.htp.result;
    if (!res) return null;
    return {
      headline: res.headline,
      largest: res.largest,
      count: res.count,
      items: Object.entries(state.play.htp.items || {}).map(([key, it]) => ({ key, x: it.x, y: it.y, size: it.size })),
      readings: res.readings.map((x) => ({ name: x.name, role: x.role })),
    };
  }
  if (kind === 'receipt') {
    const r = moneyLeak(state.chart);
    if (!r) return null;
    return {
      shortDate: r.shortDate,
      dateLabel: r.dateLabel,
      no: r.no,
      ilju: r.ilju,
      animal: r.animal,
      holes: r.holes.map((h) => ({ name: h.name, percent: h.percent, amount: h.amount })),
      leak: r.leak,
      jani: r.jani,
      fix: r.fix,
      base: r.base,
    };
  }
  return null;
}

function savePlayImage(kind) {
  const data = playCardData(kind);
  if (!data) {
    toast('먼저 결과를 열어 주세요.', 2400);
    return;
  }
  let card;
  try {
    /* 그리기는 동기 — 이 클릭 안에서 공유 시트까지 열어야 iOS 사파리가 막지 않는다 */
    card = renderPlayCard(kind, data);
  } catch (err) {
    console.error('[play-image]', err);
    toast('이미지를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.', 3600);
    return;
  }
  const images = [{ url: card.url, name: card.name }];
  const file = playCardFile(card);
  let canShareFile = false;
  if (file && navigator.canShare && navigator.share) {
    try {
      canShareFile = navigator.canShare({ files: [file] });
    } catch (e) {
      canShareFile = false;
    }
  }
  if (canShareFile) {
    navigator
      .share({ files: [file], title: card.title, text: `${playShareText(kind)}\n${playShareUrl(kind)}` })
      .then(() => toast('공유 창을 열었어요. 「이미지 저장」이나 카카오톡을 골라 주세요.', 3400))
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        openImagePreviewModal(images, card.title);
      });
    return;
  }
  /* 아이폰은 <a download> 가 사진첩에 담기지 않는다 — 미리보기에서 길게 눌러 저장 */
  if (isIOSDevice()) {
    openImagePreviewModal(images, card.title);
    return;
  }
  downloadPlayCard(card);
  toast('이미지를 내려받았어요. 카톡·인스타에 그대로 올리면 돼요.', 3200);
}

function sharePlayToKakao(kind) {
  const data = playCardData(kind);
  if (!data) {
    toast('먼저 결과를 열어 주세요.', 2400);
    return;
  }
  const text = playShareText(kind);
  const url = playShareUrl(kind);
  const copyMsg = '공유 문구와 링크를 복사했어요. 카카오톡에 붙여 넣어 주세요.';
  if (navigator.share) {
    navigator
      .share({ title: playShareTitle(kind), text, url })
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        copyText(`${text}\n${url}`, copyMsg);
      });
    return;
  }
  copyText(`${text}\n${url}`, copyMsg);
}

/* ── 풍경 스티커 — 끌어서 옮기기 (마우스·터치 공통 포인터 이벤트) ───────────── */
let htpDrag = null;

/* 스티커가 무대 밖으로 잘리지 않는 범위 — 크기와 무대 비율(4:3·1:1)로 계산한다 */
function htpBounds(size) {
  const stage = document.querySelector('[data-htp-stage]');
  const rect = stage ? stage.getBoundingClientRect() : null;
  const ratio = rect && rect.width ? rect.height / rect.width : 0.75;
  const halfW = (HTP_WIDTH[size] || HTP_WIDTH.mid) / 2;
  const halfH = halfW * ratio;
  return {
    minX: Math.min(48, halfW + 1),
    maxX: Math.max(52, 100 - halfW - 1),
    minY: Math.min(48, halfH + 1),
    maxY: Math.max(52, 100 - halfH - 1),
  };
}

function htpMoveBy(key, dx, dy) {
  const it = state.play.htp.items[key];
  if (!it) return;
  const b = htpBounds(it.size);
  it.x = Math.max(b.minX, Math.min(b.maxX, it.x + dx));
  it.y = Math.max(b.minY, Math.min(b.maxY, it.y + dy));
  const el = document.querySelector(`[data-htp-sticker][data-key="${key}"]`);
  if (el) {
    el.style.left = `${it.x}%`;
    el.style.top = `${it.y}%`;
  }
}

document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-htp-sticker]');
  if (!el) {
    if (e.target.closest('[data-htp-stage]')) {
      state.play.htp.selected = null;
      syncHtpPlayground();
    }
    return;
  }
  /* 결과 화면의 완성 미리보기는 읽기 전용 — 끌지 않는다 */
  if (el.closest('.htp-stage--readonly')) return;
  const stage = el.closest('[data-htp-stage]');
  const item = state.play.htp.items[el.dataset.key];
  if (!stage || !item) return;
  e.preventDefault();
  state.play.htp.selected = el.dataset.key;
  syncHtpPlayground();
  const rect = stage.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * 100;
  const py = ((e.clientY - rect.top) / rect.height) * 100;
  htpDrag = { key: el.dataset.key, el, rect, offsetX: px - item.x, offsetY: py - item.y, moved: false, bounds: htpBounds(item.size) };
  el.classList.add('is-drag');
  try {
    el.setPointerCapture(e.pointerId);
  } catch (err) {
    /* pointer capture 를 못 해도 document 이동 이벤트로 동작한다 */
  }
});

document.addEventListener('pointermove', (e) => {
  if (!htpDrag) return;
  const { rect, bounds } = htpDrag;
  const px = ((e.clientX - rect.left) / rect.width) * 100;
  const py = ((e.clientY - rect.top) / rect.height) * 100;
  const x = Math.max(bounds.minX, Math.min(bounds.maxX, px - htpDrag.offsetX));
  const y = Math.max(bounds.minY, Math.min(bounds.maxY, py - htpDrag.offsetY));
  const item = state.play.htp.items[htpDrag.key];
  if (!item) return;
  item.x = x;
  item.y = y;
  htpDrag.moved = true;
  htpDrag.el.style.left = `${x}%`;
  htpDrag.el.style.top = `${y}%`;
});

function endHtpDrag() {
  if (!htpDrag) return;
  htpDrag.el.classList.remove('is-drag');
  htpDrag = null;
}

document.addEventListener('pointerup', endHtpDrag);
document.addEventListener('pointercancel', endHtpDrag);

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-htp-sticker]');
  if (!el || el.closest('.htp-stage--readonly')) return;
  state.play.htp.selected = el.dataset.key;
  syncHtpPlayground();
});

function homeView() {
  return `
    <section class="hero">
      <div class="wrap hero__grid">
        <div class="hero__form">
          ${heroCardHTML()}
        </div>
        <div class="hero__copy">
          <div class="hero__eyebrow">
            <span class="chip chip--accent"><span class="dot"></span>만세력 · 자미두수 계산</span>
            <span class="chip">990원부터</span>
          </div>
          <h1>다락방 작은 불빛 아래,<br /><em>당신의 여덟 글자</em>를<br />읽어드릴게요</h1>
        </div>
      </div>
    </section>

    <section class="section section--tight" id="products">
      <div class="wrap">
        <div class="section__head">
          <div>
            <div class="section__kicker">무료 2종 · 유료 10종</div>
            <h2>다락방의 운세 열두 가지</h2>
            <p class="section__desc">주제별로 골라 보세요. 모두 맛보기는 무료이고, 점수와 일부 풀이는 결제 없이 열립니다. 전체 풀이는 990원(1구슬), 평생 종합 리포트만 10구슬입니다.</p>
            <p class="section__free"><span aria-hidden="true">✦</span>${esc(freeOpenShort())} 결제 없이 전체 풀이가 열려요.</p>
          </div>
        </div>
        ${productsHTML()}
      </div>
    </section>

    <section class="section" id="how">
      <div class="wrap">
        <div class="section__head">
          <div>
            <div class="section__kicker">WHY DARAKBANG</div>
            <h2>다락방은 이렇게 다릅니다</h2>
          </div>
        </div>
        <div class="trust">
          <div class="trust__item"><div class="trust__icon">✦</div><div><b>가입도, 서버 저장도 없습니다</b><p>생년월일시는 이 브라우저에만 저장됩니다. 기록 지우기를 누르면 흔적 없이 사라져요.</p></div></div>
          <div class="trust__item"><div class="trust__icon">☾</div><div><b>절기 기준 만세력</b><p>입춘·24절기 시각과 진태양시 보정으로 년·월·시를 계산합니다. 음력은 한국천문연구원 데이터.</p></div></div>
          <div class="trust__item"><div class="trust__icon">❖</div><div><b>1초 만에 잠금 해제</b><p>맛보기로 읽다가 마음에 들면 990원. 결제가 끝나면 리포트가 바로 열립니다.</p></div></div>
        </div>
      </div>
    </section>

    <section class="section section--tight">
      <div class="wrap-narrow">
        <div class="section__head"><div><div class="section__kicker">FAQ</div><h2>자주 묻는 것들</h2></div></div>
        ${faqHTML()}
      </div>
    </section>
  `;
}

/* ────────────────────────────────────────────
   결과 블록 렌더러
   ──────────────────────────────────────────── */
function renderBlock(b) {
  switch (b.t) {
    case 'p':
      return `<p>${esc(b.v)}</p>`;
    case 'lead': {
      /* 문장 앞 핵심 구절(head)만 강조 — head는 본문 앞부분과 글자 단위로 같다 */
      const rest = b.head && b.v.startsWith(b.head) ? b.v.slice(b.head.length) : b.v;
      return `<p>${b.head ? `<b>${esc(b.head)}</b>` : ''}${esc(rest)}</p>`;
    }
    case 'q':
      return `<blockquote>${esc(b.v)}</blockquote>`;
    case 'sub':
      return `<h4>${esc(b.v)}</h4>`;
    case 'li':
      return `<ul>${b.v.map((x) => {
        // 월별 흐름(2026년 12월 꼴, 재물운 26년 12월 꼴)은 앱처럼 앞 날짜만 골드 semibold로 읽힌다
        const m = String(x).match(/^(\d{2,4}년 \d{1,2}월)( · .*)$/);
        return m
          ? `<li><b style="color:var(--gold);font-weight:600">${esc(m[1])}</b>${esc(m[2])}</li>`
          : `<li>${esc(x)}</li>`;
      }).join('')}</ul>`;
    case 'kv':
      return `<dl class="kv-grid">${b.v.map(([k, v, text]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}${text ? `<p style="margin:4px 0 0">${esc(text)}</p>` : ''}</dd></div>`).join('')}</dl>`;
    case 'bar':
      return `<div class="bars">${b.v
        .map((x) => {
          const pct = Math.max(4, Math.round((x.value / (x.max || 100)) * 100));
          const color = x.color || (OHAENG_META[x.label[0]] ? OHAENG_META[x.label[0]].hex : '#0e2f76');
          return `<div class="bar-row"><div class="bar-row__label">${esc(x.label)}</div>
            <div class="bar-row__track"><div class="bar-row__fill" style="width:${pct}%;background:${color}"></div></div>
            <div class="bar-row__val">${esc(x.value)}${x.max === 4 ? '개' : x.max === 6 ? '' : '점'}</div>
            ${x.note ? `<div class="bar-row__note">${esc(x.note)}</div>` : ''}</div>`;
        })
        .join('')}</div>`;
    case 'table':
      return `<table><thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    case 'score':
      // 재물운은 앱처럼 점수 숫자를 숨기고 그릇 이름과 설명만 보여 준다
      if (b.hideValue) {
        return `<div class="score-block"><div class="score-block__text"><b>${esc(b.label)}</b><p>${esc(b.note)}</p></div></div>`;
      }
      return `<div class="score-block"><div class="score-ring" style="--p:${b.value}%"><span>${b.value}</span></div>
        <div class="score-block__text"><b>${esc(b.label)}</b><p>${esc(b.note)}</p></div></div>`;
    case 'chips':
      return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">${b.v.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>`;
    /* 한 박스에 묶어 읽는 글 — 1장 '가까운 사람만 아는 다섯 줄', 3장 첫 만남 한 장면, 4장 설렘 요약
       rows 의 세 번째 값이 배열이면 dd 아래에 줄 목록으로 붙인다(설렘 요약의 멘트·데이트·커플룩) */
    case 'box': {
      const title = b.title ? `<div class="rp-box__title">${esc(b.title)}</div>` : '';
      const sub = b.sub ? `<div class="rp-box__sub">${esc(b.sub)}</div>` : '';
      const rowBody = ([k, v, list]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}${Array.isArray(list)
        ? `<ul class="rp-box__lines">${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
        : ''}</dd></div>`;
      const body = b.rows
        ? `<dl class="rp-box__rows">${b.rows.map(rowBody).join('')}</dl>`
        : b.list
          ? `<ul class="rp-box__list">${b.v.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
          : b.v.map((x) => `<p class="rp-box__p">${esc(x)}</p>`).join('');
      const items = Array.isArray(b.items) && b.items.length
        ? `<ul class="rp-box__list">${b.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
        : '';
      return `<div class="rp-box${b.tone ? ` rp-box--${b.tone}` : ''}">${title}${sub}${body}${items}</div>`;
    }
    case 'jami-board':
      return renderJamiBoard(b.jami);
    case 'jami': {
      // items 형태(자미두수 심층·평생·대운 나이대) — 세로 목록으로 렌더링
      if (Array.isArray(b.items)) {
        return `<div class="rp-box"><dl class="rp-box__rows">${b.items.map((it) => `<div><dt>${esc(it.label)}</dt><dd><b>${esc(it.value)}</b><p style="margin:4px 0 0">${esc(it.text)}</p>${it.extra ? `<p style="margin:4px 0 0">${esc(it.extra)}</p>` : ''}</dd></div>`).join('')}</dl>${b.note ? `<p class="rp-box__p">${esc(b.note)}</p>` : ''}</div>`;
      }
      return renderJamiBoard(b.jami || b);
    }
    case 'ming':
      return wonyoukCardHTML(b.chart);
    case 'oneline':
      return wonyoukLineHTML(b.v);
    default:
      return '';
  }
}

/* 신년 월별 흐름 세로 막대 그래프 — 앱 NewYearReportView와 같은 구성:
   12달을 가로 12칸으로 나란히, 막대 위 점수(85점 이상 골드 + ★),
   막대 높이 점수%(85점 이상 골드 / 기본 #2563eb), 막대 아래 월 라벨. */
function monthVBarHTML(bars) {
  const items = bars.map((b) => {
    const x = (b.v && b.v[0]) || {};
    const score = Number(x.value) || 0;
    const m = String(x.label || '').match(/(\d{1,2})월$/);
    return { score, month: m ? `${Number(m[1])}월` : String(x.label || ''), hot: score >= 85 };
  });
  return `<div class="vbar" role="img" aria-label="월별 흐름 점수 그래프">
    <div class="vbar__scores">${items.map((it) => `<span class="vbar__score${it.hot ? ' is-hot' : ''}">${it.hot ? `★${it.score}` : it.score}</span>`).join('')}</div>
    <div class="vbar__plot">${items.map((it) => `<span class="vbar__col"><span class="vbar__fill${it.hot ? ' is-hot' : ''}" style="height:${Math.min(Math.max(it.score, 8), 100)}%"></span></span>`).join('')}</div>
    <div class="vbar__months">${items.map((it) => `<span class="vbar__month">${esc(it.month)}</span>`).join('')}</div>
  </div>`;
}

/* 궁합 점수 세로 막대 그래프 — 앱 ChemBars와 같은 구성:
   네 축 + 총점(궁합 점수) 5칸 균등 배치, 막대 위 XX점, 골드 세로 막대,
   막대 아래 항목명. 막대 높이는 최소 8%로 클램프한다. */
function chemVBarHTML(scoreBlock, bars, ariaLabel = '궁합 점수 그래프') {
  const items = bars
    .map((b) => (b.v && b.v[0]) || null)
    .filter(Boolean)
    .map((x) => ({ label: x.label, value: Number(x.value) || 0 }));
  if (scoreBlock) items.push({ label: '궁합 점수', value: Number(scoreBlock.value) || 0 });
  const band = scoreBlock && scoreBlock.label && scoreBlock.label.includes(' · ')
    ? scoreBlock.label.split(' · ').slice(1).join(' · ')
    : '';
  return `<div class="chem-vbar" role="img" aria-label="${esc(ariaLabel)}">
    ${band ? `<p class="chem-vbar__band">${esc(band)}</p>` : ''}
    <div class="chem-vbar__scores">${items.map((it) => `<span class="chem-vbar__score">${it.value}점</span>`).join('')}</div>
    <div class="chem-vbar__plot">${items.map((it) => `<span class="chem-vbar__col"><span class="chem-vbar__fill" style="height:${Math.min(Math.max(it.value, 8), 100)}%"></span></span>`).join('')}</div>
    <div class="chem-vbar__labels">${items.map((it) => `<span class="chem-vbar__label">${esc(it.label)}</span>`).join('')}</div>
  </div>`;
}

/* 블록 목록 렌더 — 신년 월별 흐름의 가로 막대 12개를 세로 막대 그래프 하나로 묶고,
   궁합 점수 섹션의 원형 점수 + 가로 막대 4줄과 최애궁합 케미 막대 4줄을
   앱 ChemBars 세로 막대로 묶는다(최애궁합은 총점 없이 네 축만, 다른 리포트 무영향) */
/* 재회운 첫 카드(rj-temp '남아 있는 온도') 도넛 게이지 — 앱과 같은 구성:
   왼쪽 도넛형 원형 점수 + 바로 아래 '재회 온도' 라벨, 오른쪽은 밴드명
   중복 제목('재회 온도 · 미련이 오래 남는 사주') 없이 설명 본문만,
   하단 그리움·인연의 끈·이어질 시기 3개 온도 바. */
function reunionTempHTML(scoreBlock, bars) {
  const value = Math.min(100, Math.max(0, Number(scoreBlock && scoreBlock.value) || 0));
  const note = (scoreBlock && scoreBlock.note) || '';
  const barRows = bars
    .map((b) => (b.v && b.v[0]) || null)
    .filter(Boolean)
    .map((x) => {
      const pct = Math.max(4, Math.round((x.value / (x.max || 100)) * 100));
      return `<div class="bar-row"><div class="bar-row__label">${esc(x.label)}</div>
            <div class="bar-row__track"><div class="bar-row__fill" style="width:${pct}%;background:var(--gold)"></div></div>
            <div class="bar-row__val">${esc(x.value)}점</div></div>`;
    })
    .join('');
  return `<div class="score-block reunion-temp">
        <div class="reunion-temp__gauge">
          <div class="score-ring" style="--p:${value}%"><span>${value}</span></div>
          <p class="reunion-temp__label">재회 온도</p>
        </div>
        ${note ? `<div class="score-block__text"><p>${esc(note)}</p></div>` : ''}
      </div>
      <div class="bars">${barRows}</div>`;
}

function renderBlocks(sec, product, blocks) {
  if (sec && sec.id === 'cp-score' && product && product.id === 'compat') {
    const scoreBlock = blocks.find((b) => b.t === 'score') || null;
    let html = '';
    for (let i = 0; i < blocks.length; i += 1) {
      if (blocks[i].t === 'score') continue;
      if (blocks[i].t === 'bar') {
        const run = [];
        while (i < blocks.length && blocks[i].t === 'bar') { run.push(blocks[i]); i += 1; }
        i -= 1;
        html += chemVBarHTML(scoreBlock, run);
      } else {
        html += renderBlock(blocks[i]);
      }
    }
    return html;
  }
  if (sec && sec.id === 'bi-us' && product && product.id === 'bias') {
    let html = '';
    for (let i = 0; i < blocks.length; i += 1) {
      if (blocks[i].t === 'bar') {
        const run = [];
        while (i < blocks.length && blocks[i].t === 'bar') { run.push(blocks[i]); i += 1; }
        i -= 1;
        html += chemVBarHTML(null, run, '두 사람의 케미 그래프');
      } else {
        html += renderBlock(blocks[i]);
      }
    }
    return html;
  }
  if (sec && sec.id === 'rj-temp' && product && product.id === 'reunion') {
    const scoreBlock = blocks.find((b) => b.t === 'score') || null;
    let html = '';
    for (let i = 0; i < blocks.length; i += 1) {
      if (blocks[i].t === 'score') continue;
      if (blocks[i].t === 'bar') {
        const run = [];
        while (i < blocks.length && blocks[i].t === 'bar') { run.push(blocks[i]); i += 1; }
        i -= 1;
        html += reunionTempHTML(scoreBlock, run);
      } else {
        html += renderBlock(blocks[i]);
      }
    }
    return html;
  }
  /* 평생 종합 자미두수 Part 2 — 내면의 나(삶의 중심 자리)와 바깥의 나(바깥 활동 자리)를
     띠×일주 대비 카드처럼 나란히 놓고 비교한다. */
  if (sec && sec.id === 'lt-jami-part2' && product && product.id === 'lifetime') {
    return blocks.map((b) => {
      if (b.t === 'jami' && Array.isArray(b.items)) {
        return `<div class="rp-box"><dl class="rp-box__rows jami-compare">${b.items.map((it) => `<div><dt>${esc(it.label)}</dt><dd><b>${esc(it.value)}</b><p style="margin:4px 0 0">${esc(it.text)}</p></dd></div>`).join('')}</dl></div>`;
      }
      return renderBlock(b);
    }).join('');
  }
  if (!sec || sec.id !== 'ny-months' || !product || product.id !== 'newyear') {
    return blocks.map(renderBlock).join('');
  }
  let html = '';
  for (let i = 0; i < blocks.length; i += 1) {
    if (blocks[i].t === 'bar') {
      const run = [];
      while (i < blocks.length && blocks[i].t === 'bar') { run.push(blocks[i]); i += 1; }
      i -= 1;
      html += monthVBarHTML(run);
    } else {
      html += renderBlock(blocks[i]);
    }
  }
  return html;
}

function renderSection(sec, { unlocked, product, cta = true, index = 0 }) {
  /* 미결제 공개는 lock-policy.js가 정한다 — 첫 카드 맛보기 몇 블록, 나머지 카드는 0블록 */
  const { visible, hidden } = splitLockedSection(sec, index);
  const visibleHTML = renderBlocks(sec, product, visible);
  const lockNeeded = !unlocked && hidden.length > 0;
  if (!lockNeeded && !unlocked) {
    return visibleHTML;
  }
  if (unlocked) {
    return `<div class="${state.justUnlocked === product.id ? 'unlock-anim' : ''}">${renderBlocks(sec, product, sec.blocks)}</div>`;
  }
  if (!cta) {
    return `
      ${visibleHTML}
      <div class="lock-band">
        <span class="lock-band__text">이 장은 결제 후 이어집니다 · ${product.beads}구슬</span>
        <button class="btn btn--ghost btn--sm" data-action="open-pay" data-pid="${product.id}">잠금 해제</button>
      </div>`;
  }
  return `
    ${visibleHTML}
    <div class="lock-wrap">
      <div class="lock-blur" aria-hidden="true" inert>${renderBlocks(sec, product, hidden.slice(0, 4))}</div>
      <div class="lock-cta">
        <span class="lock-cta__badge">✦ 여기서부터 잠겨 있어요</span>
        <b>${esc(product.name)} 전체 풀이</b>
        <p>${product.beads}구슬 · ${won(product.price)} · 결제 후 1초 만에 열립니다</p>
        <button class="btn btn--primary btn--sm" data-action="open-pay" data-pid="${product.id}">${product.beads}구슬로 전체 열기 →</button>
        <p class="lock-cta__note">구슬은 유료 사주 리포트 열람 전용 이용권(1구슬 = 990원)이며, 소멸하지 않습니다. ${esc(REFUND_RULE)}</p>
      </div>
    </div>`;
}

/* ────────────────────────────────────────────
   무료 결과 화면
   ──────────────────────────────────────────── */
/* 무료 원국(#/free)과 유료 리포트가 함께 쓰는 4기둥+결 카드 — src/content/wonyouk-card.js */
const mingTableHTML = (chart) => wonyoukCardHTML(chart);

function ohaengBarsHTML(chart) {
  const max = Math.max(4, ...OHAENG.map((o) => chart.ohaeng.count[o] || 0));
  return `<div class="bars">${OHAENG.map((o) => {
    const v = chart.ohaeng.count[o] || 0;
    return `<div class="bar-row"><div class="bar-row__label">${o} ${OHAENG_META[o].han}</div>
      <div class="bar-row__track"><div class="bar-row__fill" style="width:${v === 0 ? 0 : Math.max(8, (v / max) * 100)}%;background:${OHAENG_META[o].hex}"></div></div>
      <div class="bar-row__val">${v}개</div></div>`;
  }).join('')}</div>`;
}

function tempScaleHTML(chart) {
  const pct = Math.min(96, Math.max(3, ((chart.ohaeng.temp - 6) / 32) * 100));
  return `<div class="temp-scale">
    <div class="temp-scale__bar"><div class="temp-scale__pin" style="left:${pct}%"></div></div>
    <div class="temp-scale__num">${chart.ohaeng.temp}°C<small>${chart.ohaeng.label}</small></div>
  </div>
  <div class="temp-legend"><span>6°C · 차분하고 서늘</span><span>25°C · 온화</span><span>38°C · 뜨겁고 직진</span></div>`;
}

/** 12띠 × 일주 동물 — 무료 카드. 앱 WonyoukCard와 같은 구조:
    겉·속 원형 캐릭터 + 별칭 + 겉/속 한 줄 → 일주 call 아래 poke 4개 불릿
    → 남이 보는 나(seen) / 진짜 나(real) 2칸 박스 → 전체 명판 보기.
    유료 리포트 첫 배너 문단은 이 카드에 넣지 않는다 (2026-12-13 시연 님 긴급 수정).
    나머지 배너(연애·강점·일과 돈·시너지)는 990원 상품에서 열린다 — 게이트 유지. */
function zodiacIljuHTML(chart) {
  const zi = zodiacIljuReading(chart);
  if (!zi) return '';
  const product = productById('zodiac-ilju');
  const dayAnimal = zi.day.animal;
  const ij = zi.ilju;
  return `
          <h3>12띠 × 일주 동물</h3>
          <div class="zi-teaser zi-card" id="zodiac-share" data-capture-card>
            <div class="zi-teaser__pair">
              <span class="zi-teaser__face">
                <span class="zi-teaser__badge"><img src="${zodiacImage(zodiacByAnimal(zi.year.animal).key)}" alt="${esc(zi.year.animal)} 캐릭터" /></span>
                <i>겉 · ${esc(zi.year.animal)}띠</i>
              </span>
              <span class="zi-teaser__x">×</span>
              <span class="zi-teaser__face zi-teaser__face--day">
                <span class="zi-teaser__badge"><img src="${zodiacImage(zodiacByAnimal(dayAnimal).key)}" alt="${esc(dayAnimal)} 캐릭터" /></span>
                <i>속 · ${esc(dayAnimal)} 일주</i>
              </span>
            </div>
            ${ij ? `<p class="zi-teaser__nick">「${esc(ij.nick)}」</p>` : ''}
            <p class="zi-teaser__line">겉은 ${esc(zi.year.face)}, 속은 ${esc(zi.day.name)}.</p>
            ${
              ij
                ? `<div class="zi-ilju">
              <p class="zi-ilju__ganji">${esc(ij.ko)}(${esc(ij.han)}) 일주 · ${esc(zi.title)}</p>
              <p class="zi-ilju__call">${esc(ij.call)}</p>
              <ul class="zi-ilju__poke">
                ${ij.poke.map((p) => `<li><span aria-hidden="true">•</span><span>${esc(p)}</span></li>`).join('')}
              </ul>
              <div class="zi-ilju__pair">
                <div class="zi-ilju__box">
                  <p class="zi-ilju__box-label">남이 보는 나</p>
                  <p class="zi-ilju__box-text">${esc(ij.seen)}</p>
                </div>
                <div class="zi-ilju__box">
                  <p class="zi-ilju__box-label">진짜 나</p>
                  <p class="zi-ilju__box-text">${esc(ij.real)}</p>
                </div>
              </div>
            </div>`
                : ''
            }
            <div class="zi-teaser__cta" data-capture-skip>
              ${
                preview.active
                  ? `<a class="btn btn--primary btn--sm" href="#/product/${product.id}">전체 명판 보기</a>`
                  : `<button class="btn btn--primary btn--sm" data-action="open-pay" data-pid="${product.id}">1구슬(990원)으로 전체 열기 →</button>`
              }
            </div>
            <p class="zi-teaser__note" data-capture-skip>${preview.active ? '검수용 미리보기 — 결제 없이 전체가 열려 있어요.' : '결제 후 1초 만에 열리고, 구슬은 소멸하지 않아요.'}</p>
          </div>`;
}

/** 자미두수 슬림 카드 — 무료는 명궁·복덕궁만 (신궁은 유료 심층 리포트에서)
    복덕궁 주성 풀이 — 14개 별 각각을 "마음이 편해지는 성향 + 일상에서 드러나는 모습 + 복이 잘 풀리는 법"이
    담긴 3~4문장의 구체적인 일상 풀이로 쓴다. 다락방 앱의 BOKDEOK_STAR_LINE과 동일하다. 합쇼체로 통일한다. */
function BOKDEOK_STAR_LINE(star) {
  const map = {
    자미: '내가 중심을 잡고 하루를 이끌었다고 느낄 때 마음이 편해집니다. 누군가의 지시에만 따라 움직인 날보다, 내 방식대로 정하고 선택한 날에 에너지가 살아나고 표정도 밝아집니다. 쉬는 시간에도 작은 결정 하나는 내가 원하는 대로 골라 보시면 주도권을 되찾는 기분이 듭니다. 내 선택으로 만든 하루가 쌓일수록 마음이 단단해지고 복도 함께 자랍니다.',
    천기: '머릿속으로 궁금했던 퍼즐이 맞춰질 때 마음이 편해집니다. 복잡한 문제를 풀어내거나 새로운 것을 배워 이해하게 되는 순간, 그 자체가 당신에게는 최고의 휴식이 됩니다. 쉴 때도 좋아하는 주제 하나를 천천히 파고드는 시간을 가지면 생각이 정리되고 마음이 채워집니다. 배움과 깨달음이 쌓이는 하루하루가 당신의 마음을 가장 풍요롭게 만들어 줍니다.',
    태양: '누군가에게 도움이 되었다고 느낄 때 마음이 편해집니다. 햇살이 드는 밝은 자리에서 사람들과 웃으며 시간을 나누는 것만으로도 기분이 환해지고 복이 자랍니다. 오늘 건넨 따뜻한 말 한마디가 상대뿐 아니라 내 마음까지 밝혀 주니, 베푸는 시간을 아까워하지 않으셔도 됩니다. 나누는 마음이 쌓일수록 힘들 때 돌아오는 도움도 커지니, 당신의 밝음은 이미 복이 되고 있습니다.',
    무곡: '쌓아 온 것이 눈에 보일 때 마음이 편해집니다. 통장의 숫자든 끝낸 일의 목록이든, 노력의 결과가 확인되는 순간 힘이 나고 불안이 가라앉습니다. 쉬는 날에도 오늘 해낸 작은 성취 하나를 짚어 보시면, 꾸준히 쌓아 온 시간이 주는 안정감을 느낄 수 있습니다. 그 작은 성취들이 흔들리지 않는 든든함이 되어, 앞으로의 하루도 차분하게 받쳐 줍니다.',
    천동: '아무것도 하지 않고 느긋하게 쉴 때 마음이 편해집니다. 맛있는 음식을 먹고 좋아하는 자리에 누워 쉬는 시간이 당신에게는 복을 부르는 가장 확실한 충전법입니다. 애써 무언가로 채우려 하지 않아도 괜찮으니, 쉬는 날만큼은 일정을 비워 두시는 것이 좋습니다. 그렇게 챙긴 여유가 다음 행운이 들어올 자리를 만들어 주니, 오늘의 쉼은 결코 헛된 시간이 아닙니다.',
    염정: '가슴이 뛰는 일에 푹 빠져 있을 때 마음이 편해집니다. 좋아하는 음악이나 공연, 오래 아껴 온 취미에 쓰는 시간은 당신에게 단순한 즐거움을 넘어 살아 있는 기분을 돌려줍니다. 설렘이 식지 않도록, 바쁜 날에도 좋아하는 것 하나와 만나는 시간을 꼭 남겨 두시는 것이 좋습니다. 그 뜨거운 몰입의 순간들이 쌓여 당신의 하루를 밝히고, 지친 마음도 다시 일으켜 세웁니다.',
    천부: '필요한 것이 든든하게 준비되어 있다고 느낄 때 마음이 편해집니다. 냉장고가 채워져 있거나 모아 둔 돈과 물건이 있을 때, 괜한 불안이 줄고 일상이 차분해지는 편입니다. 미리 준비해 두는 습관이 마음을 편하게 해 주니, 작은 정리와 저축도 당신에게는 쉼의 한 방식이 됩니다. 차곡차곡 쌓아 온 당신의 일상이 이미 복을 품고 있으니, 그 든든함을 믿고 오늘은 마음 놓고 쉬셔도 됩니다.',
    태음: '조용한 밤, 내 공간이 정돈되어 있을 때 마음이 편해집니다. 혼자만의 시간에 생각이 차분히 정리되고, 시끄러운 자리에서 소모된 에너지가 고요함 속에서 다시 채워집니다. 오늘 밤에는 좋아하는 향과 음악으로 나만의 시간을 만들어 보시면 회복이 한결 깊어집니다. 그렇게 채운 평온함이 내일의 당신을 부드럽게 받쳐 주니, 혼자 쉬는 시간을 소중히 여기셔도 됩니다.',
    탐랑: '새로운 재미와 설렘이 있을 때 마음이 편해집니다. 가 보고 싶던 곳, 만나고 싶던 사람, 도전해 보고 싶던 일이 떠오르는 것만으로도 눈빛이 살아나고 기분이 두근거립니다. 끌리는 것 하나를 골라 작게라도 시작해 보시면, 일상에 기분 좋은 변화가 따라옵니다. 설렘을 좇는 마음이 복을 끌어오는 힘이니, 당신의 호기심은 앞으로도 좋은 인연과 기회를 불러올 것입니다.',
    거문: '속에 담아 둔 말을 꺼낼 때 마음이 편해집니다. 믿는 사람과 깊은 대화를 나누거나 글로 마음을 정리하는 시간에 답답함이 풀리고 머릿속도 맑아집니다. 오늘은 미뤄 둔 이야기 하나를 솔직하게 꺼내 보시면, 생각보다 쉽게 마음이 가벼워집니다. 말과 글이 복이 되는 사람이니, 진심을 전하는 대화가 당신에게 좋은 인연과 기회까지 데려올 것입니다.',
    천상: '내가 챙긴 사람이 잘되는 모습을 볼 때 마음이 편해집니다. 누군가를 돕고 그 사람이 웃는 모습을 확인하는 순간, 당신 안의 행복도 함께 커지는 편입니다. 베푸는 자리가 곧 복이 되는 사람이니, 다정한 말 한마디와 작은 도움도 아끼지 않으셔도 됩니다. 그렇게 쌓인 다정함은 언젠가 가장 힘든 순간에 당신 곁으로 돌아와 큰 힘이 되어 줄 것입니다.',
    천량: '누군가에게 필요한 사람이라고 느낄 때 마음이 편해집니다. 책임감 있게 해낸 일을 인정받는 순간이나 기대에 부응한 하루를 보낸 뒤에 마음이 든든하게 채워집니다. 늘 다른 사람을 챙기느라 애쓴 자신을 오늘은 스스로도 알아봐 주시면, 그 뿌듯함이 오래 남습니다. 성실하게 살아온 시간이 이미 복을 만들고 있으니, 당신의 하루는 충분히 자랑스러워도 됩니다.',
    칠살: '방해 없이 혼자 깊이 파고들 때 마음이 편해집니다. 한 가지에 몰입해 시간 가는 줄 모르는 순간이나, 조용히 혼자 보내는 시간이 당신에게는 진정한 충전이 됩니다. 사람에 지친 날에는 혼자만의 공간에서 충분히 쉬고 나오시면 되니, 혼자 있고 싶은 마음을 탓하지 않으셔도 됩니다. 그렇게 회복한 집중력과 단단함이 다시 세상과 마주할 힘이 되어 당신을 받쳐 줍니다.',
    파군: '묵은 것을 정리하고 새 판을 짤 때 마음이 편해집니다. 방을 치우거나 오래 미뤄 둔 일을 끝내고 새로 시작하는 순간, 머릿속까지 개운해지는 기분이 듭니다. 오늘은 작게라도 하나를 정리해 보시면, 비워진 자리에 새로운 기운이 들어올 틈이 생깁니다. 변화가 복을 데려오는 사람이니, 새로운 시작 앞에서 망설이기보다 당신의 정리하는 힘을 믿으셔도 됩니다.',
  };
  return map[star] || '';
}

/* 복덕궁 두 번째 별이 더해질 때 붙는 핵심 포인트 한 줄 — 다락방 앱의 BOKDEOK_STAR_BLEND와 동일하다. */
function BOKDEOK_STAR_BLEND(star) {
  const map = {
    자미: '여기에 내 선택으로 하루를 만들 때 살아나는 힘까지 더해져서, 주도권을 쥔 날에 만족감이 한층 커집니다.',
    천기: '여기에 생각하는 재미를 즐기는 힘까지 더해져서, 배우고 궁리하는 시간도 휴식처럼 느껴집니다.',
    태양: '여기에 나누고 베풀 때 밝아지는 힘까지 더해져서, 사람들과 함께 웃는 자리에서 행복이 한층 커집니다.',
    무곡: '여기에 쌓이는 것을 보며 안심하는 힘까지 더해져서, 결과가 눈에 보일 때 마음이 한층 든든해집니다.',
    천동: '여기에 느긋하게 쉬는 힘까지 더해져서, 여유를 챙길수록 운도 함께 풀리는 모습이 드러납니다.',
    염정: '여기에 좋아하는 일에 뜨거워지는 힘까지 더해져서, 몰입하는 순간마다 에너지가 충전됩니다.',
    천부: '여기에 모아 두고 지키는 힘까지 더해져서, 준비된 것들이 있을 때 마음이 한결 놓입니다.',
    태음: '여기에 조용히 살피는 힘까지 더해져서, 혼자만의 고요한 시간에서 회복이 한층 깊어집니다.',
    탐랑: '여기에 설렘을 좇는 힘까지 더해져서, 새로운 재미가 있을 때 눈빛부터 살아나는 모습도 드러납니다.',
    거문: '여기에 말로 풀어내는 힘까지 더해져서, 대화로 마음을 나누는 시간이 한층 소중하게 느껴집니다.',
    천상: '여기에 챙기고 돕는 힘까지 더해져서, 누군가의 웃음을 볼 때 행복이 배가 됩니다.',
    천량: '여기에 기대에 부응하며 뿌듯해하는 힘까지 더해져서, 인정받는 순간 마음이 한층 단단해집니다.',
    칠살: '여기에 혼자 몰입하는 힘까지 더해져서, 방해 없는 시간에 깊이 파고들 때 진정한 충전이 이루어집니다.',
    파군: '여기에 정리하고 새로 시작하는 힘까지 더해져서, 묵은 것을 비워 낼 때 기분까지 새로워집니다.',
  };
  return map[star] || '';
}

function jamiSlimHTML(jami) {
  if (!jami) return '';
  if (jami.timeUnknown) {
    return `
          <div class="sheet__head">
            <div>
              <div class="sheet__kicker">ZIWEI · 자미두수</div>
              <div class="sheet__title">나의 핵심 자미두수<small>타고난 중심과 마음·행복의 자리</small></div>
            </div>
            <div class="sheet__stamp">두<br />자리</div>
          </div>
          <div class="jami3__locked">
            <div class="jami3__locked-head"><b>명궁은 태어난 시간으로 세워요</b></div>
            <p>태어난 시간을 모르면 명궁이 달라져서, 없는 풀이는 지어내지 않기로 했습니다. 내 정보에서 태어난 시간을 입력하면 명궁·복덕궁 풀이가 열립니다.</p>
            <a class="btn btn--primary btn--sm" href="#/input">태어난 시간 입력하기</a>
          </div>`;
  }
  const mp = jami.myeongPalace;
  const myeongStars = mp.main.length ? mp.main : mp.borrowed;
  const bk = jami.bokdeokPalace;
  const bkStars = bk.main.length ? bk.main : bk.borrowed;
  /* 첫 번째 별 풀이 + 두 번째 별 핵심 포인트(있을 때만) — 다락방 앱의 computeJamiTaste와 동일하다. */
  const starLine = (stars) => {
    if (!stars.length) return '주성이 비어 있어 곁의 기운을 받아 자기 색을 만드는 자리예요.';
    const base = MINGONG_STAR_LINE(stars[0]);
    const blend = stars[1] ? MINGONG_STAR_BLEND(stars[1]) : '';
    return blend ? `${base} ${blend}` : base;
  };
  const bokLine = (stars) => {
    if (!stars.length) return '주성이 비어 있어 대궁의 기운을 빌려 씁니다. 마음의 온도가 상황에 따라 크게 달라지는 편이에요.';
    const base = BOKDEOK_STAR_LINE(stars[0]);
    const blend = stars[1] ? BOKDEOK_STAR_BLEND(stars[1]) : '';
    return blend ? `${base} ${blend}` : base;
  };
  const borrowedNote = '<p class="jami3__borrowed">반대편 자리의 별 기운을 함께 읽어 풀이했어요.</p>';

  return `
          <div class="sheet__head">
            <div>
              <div class="sheet__kicker">ZIWEI · 자미두수</div>
              <div class="sheet__title">나의 핵심 자미두수<small>타고난 중심과 마음·행복의 자리</small></div>
            </div>
            <div class="sheet__stamp">두<br />자리</div>
          </div>
          <div class="jami3">
            <div class="jami3__item jami3__item--main">
              <div class="jami3__head"><b>명궁</b><span class="jami3__desc">(나의 핵심 자리)</span></div>
              <div class="jami3__stars">${esc(myeongStars.join(' · ') || '공궁')}</div>
              <p>${esc(starLine(myeongStars))}</p>
              ${mp.main.length ? '' : borrowedNote}
            </div>
            <div class="jami3__item jami3__item--main">
              <div class="jami3__head"><b>복덕궁</b><span class="jami3__desc">(마음·행복 자리)</span></div>
              <div class="jami3__stars">${esc(bkStars.join(' · ') || '공궁')}</div>
              <p>${esc(bokLine(bkStars))}</p>
              ${bk.main.length ? '' : borrowedNote}
            </div>
          </div>
          <div class="jami3__locked">
            <div class="jami3__locked-head">
              <b>배우자 자리 · 12가지 전체 자미두수</b>
              <span>무료에서는 핵심 두 자리만 먼저 열려요.</span>
            </div>
            <p>배우자가 들어오는 자리부터 재물·직업·건강까지 12가지 전체 풀이는 '자미두수 심층'에서 이어서 볼 수 있어요.</p>
            <a class="btn btn--primary btn--sm" href="#/product/jami">자미두수 심층 · 1구슬(990원)으로 열기 →</a>
          </div>`;
}

function resultView() {
  if (!state.chart) {
    return `<section class="result-page"><div class="wrap-narrow"><div class="sheet" style="text-align:center"><h2 class="sheet__title">아직 생년월일이 없어요</h2><p style="margin:12px 0 18px;color:var(--text-dim)">생년월일시를 넣으면 무료 맛보기가 바로 열립니다.</p><a class="btn btn--primary" href="#/input">생년월일 넣기</a></div></div></section>`;
  }
  const chart = state.chart;
  const jami = state.jami;
  const charm = charmReading(chart);
  /* 원형 배지 = 일주(일지) 동물 — 년지 띠가 아니라 내 일주의 동물 하나만 */
  const dayZ = zodiacByBranch(chart.pillars.day.branch);

  return `
    <section class="result-page">
      <div class="wrap">
        <div class="result-topbar">
          <span class="chip chip--accent">무료 맛보기</span>
          <span class="chip">${esc(formatBirthLabel(chart))}</span>
        </div>

        <div class="sheet">
          <div class="sheet__head sheet__head--myeong">
            <div class="sheet__kicker">MYEONG · 원국</div>
            <div class="jani-badge">
              <span class="jani-badge__disc" data-ohaeng="${esc(chart.dayMaster.ohaeng)}">
                <img class="jani-badge__img" src="${zodiacImage(dayZ.key)}" alt="${esc(dayZ.animal)} 일주 동물" decoding="async" />
              </span>
            </div>
            <p class="myeong-dii-line">${esc(chart.dii)}띠 × ${esc(chart.iljuAnimal)}</p>
            <p class="myeong-ilju-line">${esc(dayZ.iljuLine)}</p>
          </div>

          ${mingTableHTML(chart)}

          <h3>오행 온도</h3>
          <p class="temp-sub">내 사주의 따뜻한 기운(불·나무)과 서늘한 기운(물·쇠) 비율로 본 타고난 온도</p>
          ${tempScaleHTML(chart)}
          ${ohaengBarsHTML(chart)}
${zodiacIljuHTML(chart)}
        </div>

        <!-- 12띠 × 일주동물 아래 타고난 십성 성향, 그 아래 매력살 — 앱 사주팔자 화면 순서 (2026-12-13 시연 님 지시) -->
        ${sipsungNatureBannerHTML(chart)}
        ${charm ? charmResultHTML(charm) : ''}

        <!-- 오늘의 운세 카드는 무료 원국 화면에서 제거 — 최애궁합 화면에서 다시 쓴다 -->

        ${jami ? `<div class="sheet">${jamiSlimHTML(jami)}
        </div>` : ''}

        <div class="upsell">
          ${PRODUCTS.filter((p) => p.id !== 'lifetime')
            .slice(0, 6)
            .map((base) => {
              /* 신년 카드는 그 달의 시즌 이름·띠로 (11~2월 `2027 신년 운세`, 3~10월 `일년 운세`) */
              const p = productById(base.id);
              const z = zodiacOf(p.char);
              return `<a class="upsell__card" href="${productHref(p.id)}">
              <span class="upsell__medal"><img src="${zodiacImage(p.char)}" alt="" /></span>
              <div><b>${esc(p.name)}</b><p>${esc(p.hook.join(' '))}</p></div>
              <span class="btn btn--ghost btn--sm${p.free ? ' btn--free' : ''}">${p.free ? '무료' : `${p.beads}구슬`}</span>
            </a>`;
            })
            .join('')}
        </div>
        <div style="text-align:center;margin-top:26px">
          <a class="btn btn--primary" href="#/product/lifetime">평생 종합 리포트 · 10구슬(9,900원) 열기 →</a>
          <p style="font-size:12px;color:var(--text-mute);margin-top:10px">무료 결과는 여기까지예요. 유료 리포트는 맛보기 후 잠금 해제 방식입니다.</p>
          <p class="result-foot__again"><a href="#/input">생년월일시 다시 입력</a> · <a href="#/play">무료 놀이터</a> · <button type="button" data-action="clear-all">기록 지우기</button></p>
        </div>
      </div>
    </section>`;
}

/* 명궁 주성 풀이 — 14개 별 각각을 "타고난 성향 + 일·사람 관계에서 드러나는 모습 + 잘 풀리는 법"이
   담긴 3~4문장의 구체적인 일상 풀이로 쓴다. 다락방 앱의 MINGONG_STAR_LINE과 동일하다. 합쇼체로 통일한다. */
function MINGONG_STAR_LINE(star) {
  const map = {
    자미: '어떤 자리에서도 중심을 잡고 전체를 살피는 힘이 있습니다. 일에서는 어수선한 상황을 정리하고 방향을 정하는 역할을 맡을 때 신뢰가 붙고, 사람 관계에서도 기대는 사람이 자연스럽게 늘어납니다. 처음부터 모든 책임을 혼자 지려 하기보다 맡은 범위를 분명히 정하면 부담이 줄어듭니다. 차분히 중심을 지켜 낼수록 원하는 방향으로 일이 풀리고, 주변의 믿음도 단단해집니다.',
    천기: '상황을 빠르게 읽고 다음에 일어날 일을 미리 떠올리는 힘이 있습니다. 일에서는 복잡한 문제를 정리하고 좋은 방법을 찾아낼 때 돋보이고, 사람 관계에서도 눈치가 빨라 상대에게 필요한 것을 먼저 알아챕니다. 생각이 너무 많아지면 혼자 지치기 쉬우니, 떠오른 생각을 메모로 정리해 두면 마음이 한결 가벼워집니다. 그 빠른 판단력이 위기의 순간마다 길을 열어 주고, 결국 당신을 돋보이게 합니다.',
    태양: '앞에 나서서 밝게 이끌 때 힘이 살아나는 성향입니다. 일에서는 발표나 안내처럼 사람들 앞에 서는 자리에서 실력이 드러나고, 사람 관계에서도 먼저 챙기고 베푸는 모습으로 신뢰를 얻습니다. 숨어서 혼자 버티기보다 도움을 나누고 필요한 말은 분명히 꺼낼 때 운이 더 잘 풀립니다. 오늘 건넨 작은 친절 하나가 나중에 큰 도움으로 돌아오니, 밝은 에너지를 아끼지 않으셔도 됩니다.',
    무곡: '말보다 결과로 보여 줄 때 진가가 드러나는 단단한 성향입니다. 일에서는 꾸준히 쌓아 올린 실력과 성실함으로 믿음을 얻고, 돈과 약속을 대하는 태도에서도 꼼꼼하고 책임감 있는 모습을 보입니다. 속도가 느려 보여도 조급해하지 않고 정한 순서를 지켜 나갈 때 성과가 무너지지 않고 오래갑니다. 지금의 페이스를 믿고 차곡차곡 쌓아 가면, 어느 순간 누구보다 든든한 자리에 서 있게 됩니다.',
    천동: '몰아붙이지 않고 여유를 둘 때 일이 더 잘 풀리는 편안한 성향입니다. 일에서는 부드럽게 조율하는 역할에서 강점이 드러나고, 사람 관계에서도 함께 있으면 마음이 놓인다는 말을 자주 듣습니다. 바쁠수록 잠깐 쉬어 가는 시간을 먼저 챙기면 오히려 집중력이 돌아오고 실수가 줄어듭니다. 먹는 복과 사람의 복이 함께 따라오는 편이니, 나를 편하게 해 주는 시간을 아까워하지 않으셔도 됩니다.',
    염정: '한 번 마음이 꽂히면 끝까지 파고드는 뜨거운 열정을 지니고 있습니다. 일에서는 좋아하는 분야에서 추진력이 크게 발휘되고, 사람 관계에서도 솔직하고 분명한 표현으로 강한 인상을 남깁니다. 감정이 뜨거워질 때 한 박자 쉬고 말을 고르면, 그 열정이 다툼이 아니라 성과를 만드는 힘으로 바뀝니다. 방향이 분명해질수록 당신의 불꽃은 주변 사람까지 끌어당기는 큰 힘이 됩니다.',
    천부: '기반을 단단히 다지고 차곡차곡 모아 갈 때 실력이 제대로 나오는 성향입니다. 일에서는 준비와 마무리가 꼼꼼해 믿고 맡길 수 있는 사람으로 평가받고, 사람 관계에서도 약속을 지키는 모습으로 신뢰를 쌓습니다. 화려하게 벌리기보다 필요한 것을 미리 준비해 두는 습관을 지킬 때 결정적인 순간에 흔들리지 않습니다. 지금 쌓고 있는 작은 습관과 준비가 나중에는 가장 큰 자산이 되어 당신을 받쳐 줍니다.',
    태음: '조용히 살피고 섬세하게 챙기는 힘이 큰 성향입니다. 일에서는 남들이 놓친 부분을 발견하고 꼼꼼히 마무리할 때 돋보이고, 사람 관계에서도 말없이 상대의 기분을 먼저 알아채는 다정함이 드러납니다. 혼자만의 시간에 에너지를 충전하는 편이니, 북적이는 자리 뒤에는 익숙한 공간에서 쉬는 시간을 꼭 챙기시는 것이 좋습니다. 그 섬세함이 쌓일수록 주변의 믿음이 깊어지고, 당신의 진짜 매력이 더 또렷하게 드러납니다.',
    탐랑: '새로운 사람과 재미있는 일에 눈이 반짝이는, 호기심이 많은 성향입니다. 일에서는 다양한 분야를 빠르게 배우고 분위기를 살리는 자리에서 강점이 드러나고, 사람 관계에서도 자연스럽게 인연을 끌어당깁니다. 하고 싶은 것이 많아 산만해질 수 있으니, 끌리는 것 하나를 골라 끝까지 밀어붙이면 그 호기심이 확실한 성과로 바뀝니다. 좋아하는 것을 향한 마음이 당신을 성장시키는 힘이니, 설레는 방향을 믿고 한 걸음 내디뎌 보시기 바랍니다.',
    거문: '궁금한 것은 그냥 넘기지 않고, 따져 묻고 분명히 설명하는 힘이 있습니다. 일에서는 회의나 상담처럼 말로 정리하고 설득하는 자리에서 돋보이고, 사람 관계에서도 솔직한 대화로 오해를 풀어내는 역할을 자주 맡습니다. 말이 빠르거나 날카롭게 느껴질 때는 한 번 부드럽게 다듬어 건네는 습관이 큰 도움이 됩니다. 그 습관만 더해지면 당신의 말은 사람을 움직이는 가장 든든한 무기가 됩니다.',
    천상: '누군가를 돕고 챙기는 자리에서 존재감이 커지는 따뜻한 성향입니다. 일에서는 함께하는 사람의 부족한 부분을 채워 주는 오른팔 역할을 잘 해내고, 사람 관계에서도 다정한 배려로 깊은 신뢰를 얻습니다. 혼자 모든 것을 떠안으면 쉽게 지치니, 필요할 때는 도움을 청하는 연습도 함께 하시는 것이 좋습니다. 당신의 다정함은 분명 누군가에게 큰 힘이 되고 있으며, 그 마음은 결국 당신에게도 돌아옵니다.',
    천량: '어떤 상황에서도 흥분하지 않고 중심을 잡는 어른스러운 성향입니다. 일에서는 위기의 순간에 차분히 판단하는 사람으로 기대를 받고, 사람 관계에서도 고민을 털어놓고 싶은 상대가 되는 경우가 많습니다. 혼자 책임지려는 버릇이 강해지면 마음이 무거워지니, 가끔은 다른 사람에게 기대는 것도 필요합니다. 기대고 나누는 법까지 익히면, 당신의 단단함은 오래도록 주변을 지켜 주는 힘이 됩니다.',
    칠살: '압박이 클수록 오히려 집중력이 살아나는 강한 돌파력을 지니고 있습니다. 일에서는 어렵고 급한 판에서 진짜 실력이 드러나고, 사람 관계에서도 분명하고 시원시원한 태도로 신뢰를 얻습니다. 강하게 밀어붙이기 전에 방향을 한 번 확인하면, 그 힘이 헛힘으로 새지 않고 결과로 이어집니다. 방향만 잘 잡으면 남들이 포기한 자리에서도 끝까지 남아 원하는 결과를 만들어 낼 수 있습니다.',
    파군: '익숙한 방식이 답답해지면 과감히 정리하고 새로 시작하는 힘이 있습니다. 일에서는 막힌 흐름을 바꾸거나 새로운 방식을 제안할 때 돋보이고, 사람 관계에서도 솔직하고 거침없는 모습으로 분명한 인상을 남깁니다. 변화를 시작하기 전에 꼭 남길 것과 버릴 것을 나누어 두면, 새 출발이 훨씬 가볍고 단단해집니다. 끝이라고 느낀 자리에서도 다시 시작할 수 있는 사람이니, 새로운 판을 여는 용기를 믿으셔도 됩니다.',
  };
  return map[star] || '';
}

/* 명궁 두 번째 별이 더해질 때 붙는 핵심 포인트 한 줄 — 다락방 앱의 MINGONG_STAR_BLEND와 동일하다. */
function MINGONG_STAR_BLEND(star) {
  const map = {
    자미: '여기에 중심을 잡는 힘까지 더해져서, 맡은 일은 끝까지 책임지려는 단단함도 함께 드러납니다.',
    천기: '여기에 빠르게 읽고 준비하는 힘까지 더해져서, 남보다 한발 먼저 움직이는 눈치도 함께 드러납니다.',
    태양: '여기에 밝게 비추는 힘까지 더해져서, 사람들 앞에 서면 분위기를 환하게 만드는 모습도 함께 드러납니다.',
    무곡: '여기에 단단히 쌓아 가는 힘까지 더해져서, 말보다 결과로 증명하려는 꾸준함도 함께 느껴집니다.',
    천동: '여기에 여유를 아는 힘까지 더해져서, 바쁜 와중에도 느긋함을 잃지 않는 모습도 함께 드러납니다.',
    염정: '여기에 끝까지 파고드는 열정까지 더해져서, 좋아하는 일 앞에서는 추진력이 유난히 강해집니다.',
    천부: '여기에 차곡차곡 준비하는 힘까지 더해져서, 결정적인 순간에 흔들리지 않는 든든함도 함께 드러납니다.',
    태음: '여기에 섬세하게 살피는 힘까지 더해져서, 말없이 챙기는 다정함도 함께 드러납니다.',
    탐랑: '여기에 사람을 끌어당기는 매력까지 더해져서, 새로운 인연과 재미를 자연스럽게 불러들이는 모습도 함께 드러납니다.',
    거문: '여기에 말로 풀어내는 힘까지 더해져서, 설명하고 설득하는 자리에서 유난히 빛나는 모습도 함께 드러납니다.',
    천상: '여기에 돕고 챙기는 힘까지 더해져서, 곁에 있는 사람의 든든한 오른팔이 되는 모습도 함께 드러납니다.',
    천량: '여기에 중심을 잡는 어른스러움까지 더해져서, 흔들리는 순간에도 차분함을 잃지 않는 모습도 함께 드러납니다.',
    칠살: '여기에 혼자서도 돌파하는 힘까지 더해져서, 압박이 큰 상황일수록 집중력이 살아나는 모습도 함께 드러납니다.',
    파군: '여기에 판을 새로 짜는 힘까지 더해져서, 막힌 길에서는 과감히 방향을 바꾸는 모습도 함께 드러납니다.',
  };
  return map[star] || '';
}

/* ────────────────────────────────────────────
   상품(리포트) 화면
   ──────────────────────────────────────────── */
/* 1:1 사주 궁합 관계 선택 — 앱 COMPAT_RELATIONS와 같은 id·라벨 */
const COMPAT_RELATIONS = [
  { id: 'none', label: '선택 안 함' },
  { id: 'lover', label: '연인·썸' },
  { id: 'friend', label: '친구' },
  { id: 'family', label: '가족' },
  { id: 'work', label: '직장·동료' },
];

function partnerFormHTML(partner, relation = 'none', opts = {}) {
  const p = partner || emptyBirthInput('male');
  return `
    <form class="birth-card" novalidate data-form="partner" style="max-width:560px" data-calendar="${p.calendar}" data-gender="${p.gender}" data-relation="${relation}">
      <div class="birth-card__row" style="margin-bottom:10px">
        <div class="seg" data-seg="calendar">
          <button type="button" data-action="seg" data-seg-value="solar" class="${p.calendar === 'solar' ? 'is-on' : ''}">양력</button>
          <button type="button" data-action="seg" data-seg-value="lunar" class="${p.calendar === 'lunar' ? 'is-on' : ''}">음력</button>
        </div>
        <div class="seg" data-seg="gender" style="margin-left:auto">
          <button type="button" data-action="seg" data-seg-value="female" class="${p.gender === 'female' ? 'is-on' : ''}">여성</button>
          <button type="button" data-action="seg" data-seg-value="male" class="${p.gender === 'male' ? 'is-on' : ''}">남성</button>
        </div>
      </div>
      ${opts.hideRelation ? '' : `<div style="margin-bottom:10px">
        <div class="field" style="margin-bottom:6px"><label>어떤 사이인가요?</label></div>
        <div class="seg" data-seg="relation" style="flex-wrap:wrap">
          ${COMPAT_RELATIONS.map((r) => `<button type="button" data-action="seg" data-seg-value="${r.id}" class="${relation === r.id ? 'is-on' : ''}">${r.label}</button>`).join('')}
        </div>
      </div>`}
      <div class="birth-card__row">
        <div class="field"><label>태어난 해</label><input type="number" name="year" min="1900" max="2049" value="${p.year}" placeholder="1992" inputmode="numeric" /></div>
        <div class="field"><label>월</label><input type="number" name="month" min="1" max="12" value="${p.month === '' ? '' : pad2(p.month)}" placeholder="10" inputmode="numeric" /></div>
        <div class="field"><label>일</label><input type="number" name="day" min="1" max="31" value="${p.day === '' ? '' : pad2(p.day)}" placeholder="15" inputmode="numeric" /></div>
      </div>
      <div class="birth-card__row row--time">
        <div class="field"><label>시</label><input type="number" name="hour" min="0" max="23" value="${p.hour === '' ? '' : pad2(p.hour)}" placeholder="몰라도 돼요" inputmode="numeric" /></div>
        <div class="field"><label>분</label><input type="number" name="minute" min="0" max="59" value="${p.minute === '' ? '' : pad2(p.minute)}" placeholder="00" inputmode="numeric" /></div>
        <label class="toggle-line" style="flex:2 1 180px;align-self:flex-end;padding-bottom:10px"><input type="checkbox" name="timeUnknown" ${p.timeUnknown ? 'checked' : ''} /> 상대방 시간을 몰라요</label>
      </div>
      <button class="btn btn--primary btn--block" type="submit" style="margin-top:14px">${esc(opts.submitLabel || '궁합 맛보기 보기 →')}</button>
    </form>`;
}

/* 1:1 사주 궁합 입력/확인 화면 — 진입할 때마다 먼저 열린다(2026-12-13 시연 님 지시).
   저장된 내 생년월일·상대 생년월일이 있으면 불러와 표시하고, 그 자리에서 고칠 수 있다.
   내 생년월일이 아직 없으면 같은 화면에서 나 + 상대를 함께 입력해 바로 결과를 본다. */
function compatInputView(product) {
  const me = state.data.profile || emptyBirthInput();
  const partner = state.data.partner || emptyBirthInput('male');
  const relation = state.data.partnerRelation || 'none';
  return `
      <section class="result-page">
        <div class="wrap">
          <div class="result-head">
            <div>
              <div class="result-head__meta"><span class="chip chip--accent">1:1 사주 궁합</span><span class="chip">무료</span></div>
              <h1>두 사람의 생년월일을 확인해 주세요</h1>
              <p>궁합은 두 사람의 온도와 합·충을 겹쳐 읽습니다. 저장된 생년월일이 있으면 그대로 불러왔으니, 다른 사람과 보려면 상대 생년월일만 바꿔 주세요. 시간을 몰라도 괜찮아요.</p>
            </div>
          </div>
          <div class="sheet">
            <div class="sheet__head">
              <div><div class="sheet__kicker">COMPAT</div><div class="sheet__title">나와 상대방 생년월일시</div></div>
              <div class="sheet__stamp">1:1<br />궁합</div>
            </div>
            <form class="birth-card" novalidate data-form="compat" style="max-width:560px" data-me-calendar="${me.calendar}" data-me-gender="${me.gender}" data-partner-calendar="${partner.calendar}" data-partner-gender="${partner.gender}" data-relation="${relation}">
              <div data-birth-block="me">
                <div class="field" style="margin-bottom:8px"><label>내 생년월일시</label></div>
                ${birthRowsHTML(me, { prefix: 'me' })}
              </div>
              <div data-birth-block="partner" style="margin-top:18px">
                <div class="field" style="margin-bottom:8px"><label>상대방 생년월일시</label></div>
                ${birthRowsHTML(partner, { prefix: 'partner', timeLabel: '상대방 시간을 몰라요' })}
              </div>
              <div style="margin-top:16px">
                <div class="field" style="margin-bottom:6px"><label>어떤 사이인가요?</label></div>
                <div class="seg" data-seg="relation" style="flex-wrap:wrap">
                  ${COMPAT_RELATIONS.map((r) => `<button type="button" data-action="seg" data-seg-value="${r.id}" class="${relation === r.id ? 'is-on' : ''}">${r.label}</button>`).join('')}
                </div>
              </div>
              <button class="btn btn--primary btn--block" type="submit" style="margin-top:16px">궁합 보기 →</button>
              <div class="birth-card__note birth-card__note--single">
                <span>입력값은 이 브라우저에만 저장됩니다</span>
              </div>
            </form>
          </div>
        </div>
      </section>`;
}

/* 궁합 결과 상단 나 × 상대 2칸 비교 카드 — 앱 CompatCompareBox와 같은 구성:
   나/상대 라벨 · 일주동물 원형 이미지 · 양/음 · 남/여 · YYYY.MM.DD ·
   ○○띠 × 색 동물 · 일주 한 줄 헤드라인. */
/* 일주동물 원형 메달 테두리 — 앱(choeaetalk) ZodiacMedal ringColor와 같은
   일간 오행 진한 색(ELEM_COLORS_VIVID). 오행을 못 읽으면 앱과 같은 금빛. */
const COMPAT_ELEM_RING = { 목: '#4FA873', 화: '#E2603F', 토: '#D9A93B', 금: '#D7DEE8', 수: '#4E83D9' };

function compatCompareTileHTML(label, chart) {
  if (!chart) return '';
  const i = chart.input || {};
  const dayZ = zodiacByBranch(chart.pillars.day.branch);
  const ring = COMPAT_ELEM_RING[chart.dayMaster && chart.dayMaster.ohaeng] || '#E9CD8F';
  const calGender = `${i.calendar === 'lunar' ? '음' : '양'} · ${i.gender === 'male' ? '남' : '여'}`;
  const date = i.year == null ? '' : `${i.year}.${pad2(i.month)}.${pad2(i.day)}`;
  return `
          <div class="compat-tile">
            <p class="compat-tile__label">${esc(label)}</p>
            <span class="compat-tile__badge" data-ohaeng="${esc((chart.dayMaster && chart.dayMaster.ohaeng) || '')}" style="box-shadow: 0 0 0 5px ${ring}, 0 0 30px 4px ${ring}59, inset 0 0 14px rgba(120, 88, 30, 0.16)"><img src="${zodiacImage(dayZ.key)}" alt="${esc(dayZ.animal)} 일주 동물" decoding="async" /></span>
            <p class="compat-tile__meta">${esc(calGender)}</p>
            ${date ? `<p class="compat-tile__date">${esc(date)}</p>` : ''}
            <p class="compat-tile__animal">${esc(chart.dii)}띠 × ${esc(chart.iljuAnimal)}</p>
            <p class="compat-tile__line">${esc(dayZ.iljuLine)}</p>
          </div>`;
}

function compatCompareHTML() {
  if (!state.chart || !state.partnerChart) return '';
  return `
        <div class="compat-compare" data-capture-skip>
          ${compatCompareTileHTML('나', state.chart)}
          ${compatCompareTileHTML('상대', state.partnerChart)}
        </div>`;
}

/* 재회운 입력/확인 화면 — 진입할 때마다 먼저 열린다(2026-12-13 시연 님 지시).
   1:1 사주 궁합 입력 화면과 같은 구조로 내 생년월일시 + 상대 생년월일시를
   한 화면에서 받는다(관계 선택 없음). 저장된 내 생년월일·상대 정보가 있으면
   불러와 표시하고 그 자리에서 고칠 수 있다. 상대는 궁합과 같은 저장칸
   (data.partner)을 공유한다. 입력은 결제 전에 가능하고, 결제 게이트는
   결과 본문 잠금 범위를 그대로 지킨다. */
function reunionInputView(product) {
  const me = state.data.profile || emptyBirthInput();
  const partner = state.data.partner || emptyBirthInput('male');
  const canCancel = Boolean(state.chart && state.partnerChart);
  return `
      <section class="result-page">
        <div class="wrap">
          <div class="result-head">
            <div>
              <div class="result-head__meta"><span class="chip chip--accent">재회운</span></div>
              <h1>재회운을 볼 상대의 생년월일을 넣어 주세요</h1>
              <p>재회 온도는 두 사람의 사주를 겹쳐 읽습니다. 저장된 생년월일이 있으면 그대로 불러왔으니, 다른 사람과 보려면 상대 생년월일만 바꿔 주세요. 시간을 몰라도 괜찮아요.</p>
            </div>
          </div>
          <div class="sheet">
            <div class="sheet__head">
              <div><div class="sheet__kicker">REUNION</div><div class="sheet__title">나와 상대방 생년월일시</div></div>
              <div class="sheet__stamp">재회<br />온도</div>
            </div>
            <form class="birth-card" novalidate data-form="reunion" style="max-width:560px" data-me-calendar="${me.calendar}" data-me-gender="${me.gender}" data-partner-calendar="${partner.calendar}" data-partner-gender="${partner.gender}">
              <div data-birth-block="me">
                <div class="field" style="margin-bottom:8px"><label>내 생년월일시</label></div>
                ${birthRowsHTML(me, { prefix: 'me' })}
              </div>
              <div data-birth-block="partner" style="margin-top:18px">
                <div class="field" style="margin-bottom:8px"><label>상대방 생년월일시</label></div>
                ${birthRowsHTML(partner, { prefix: 'partner', timeLabel: '상대방 시간을 몰라요' })}
              </div>
              <button class="btn btn--primary btn--block" type="submit" style="margin-top:16px">재회운 보기 →</button>
              <div class="birth-card__note birth-card__note--single">
                <span>입력값은 이 브라우저에만 저장됩니다</span>
              </div>
            </form>
            ${canCancel ? '<div style="margin-top:10px"><button class="btn btn--quiet btn--sm" data-action="cancel-reunion-edit">그대로 둘게요</button></div>' : ''}
          </div>
        </div>
      </section>`;
}

/* 최애궁합 결과 상단 나 × 최애 2칸 비교 카드 — 앱 CompatCompareBox와 같은 구성.
   오른쪽 라벨은 최애 이름(없으면 '최애'). 앱의 최애 사주팔자 배너는 웹에서 생략한다. */
function biasCompareHTML() {
  if (!state.chart || !state.biasChart) return '';
  const name = (state.data.bias && state.data.bias.name) || '최애';
  return `
        <div class="compat-compare" data-capture-skip>
          ${compatCompareTileHTML('나', state.chart)}
          ${compatCompareTileHTML(name, state.biasChart)}
        </div>`;
}

/* 12띠 × 일주동물 리포트 상단 배너 카드 — 앱(choeaetalk) ZodiacSummaryBox와
   같은 구성: 가운데 정렬 겉·속 원형 캐릭터(× 사이) + 라벨(겉 · ○○띠 /
   속 · ○○ 일주) → 큰 제목 「조합 별명」 → 부제 겉은 ○○, 속은 ○○.
   메달 테두리도 앱 정본 그대로다(2026-12-13 시연 님 지시): 띠 메달은 테두리·
   그림자 없음, 일주 메달만 연한 오행색(ELEM_COLORS) 바깥 2px 테두리
   (box-shadow 0 0 0 2px, 빛 번짐 없음, 일간 오행 기준, 폴백 #d9b96a).
   궁합·최애궁합 2칸 카드의 진한 색 5px + 글로우와는 다른 규칙이다.
   옛 키커(✦ ○○띠 × ○○ 일주)·3층 다락방 스탬프는 이 카드로 대체한다.
   무료 사주팔자 화면의 12띠 카드(zodiacIljuHTML)는 그대로 둔다. */
const ZODIAC_ELEM_SOFT = { 목: '#7BA88B', 화: '#D08063', 토: '#C2A05F', 금: '#AEB6C2', 수: '#6E8FC9' };

function zodiacBannerHTML(chart) {
  const zi = zodiacIljuReading(chart);
  if (!zi) return '';
  const dayAnimal = zi.day.animal;
  const dayRing = ZODIAC_ELEM_SOFT[chart.dayMaster && chart.dayMaster.ohaeng] || '#d9b96a';
  return `
        <div class="sheet rp zi-banner" id="sec-zi-banner">
          <div class="zi-teaser__pair">
            <span class="zi-teaser__face">
              <span class="zi-teaser__badge" style="border:none;box-shadow:none"><img src="${zodiacImage(zodiacByAnimal(zi.year.animal).key)}" alt="${esc(zi.year.animal)} 캐릭터" /></span>
              <i>겉 · ${esc(zi.year.animal)}띠</i>
            </span>
            <span class="zi-teaser__x">×</span>
            <span class="zi-teaser__face zi-teaser__face--day">
              <span class="zi-teaser__badge" data-ohaeng="${esc((chart.dayMaster && chart.dayMaster.ohaeng) || '')}" style="border:none;box-shadow:0 0 0 2px ${dayRing}"><img src="${zodiacImage(zodiacByAnimal(dayAnimal).key)}" alt="${esc(dayAnimal)} 캐릭터" /></span>
              <i>속 · ${esc(dayAnimal)} 일주</i>
            </span>
          </div>
          ${zi.ilju ? `<p class="zi-teaser__nick">「${esc(zi.ilju.nick)}」</p>` : ''}
          <p class="zi-teaser__line">겉은 ${esc(zi.year.face)}, 속은 ${esc(zi.day.name)}.</p>
        </div>`;
}

/* ────────────────────────────────────────────
   최애궁합 — 최애 정보 입력 · 무료 맛보기
   ──────────────────────────────────────────── */
function biasBirthLabel(chart) {
  if (!chart) return '';
  const isLunar = chart.input.calendar === 'lunar' && chart.lunar;
  const d = isLunar ? chart.lunar : chart.solar;
  const t = chart.input.timeUnknown ? '시간 모름' : `${pad2(chart.input.hour)}:${pad2(chart.input.minute)}`;
  return `${isLunar ? '음력 ' : ''}${d.y}.${pad2(d.m)}.${pad2(d.d)}${isLunar && d.leap ? '(윤달)' : ''} ${t}`;
}

/* 최애궁합 입력/확인 화면 — 진입할 때마다 먼저 열린다(2026-12-13 시연 님 지시).
   1:1 사주 궁합 입력 화면과 같은 구조로 내 생년월일시 + 최애 이름·생년월일시를
   한 화면에서 받는다(관계 선택 없음). 저장된 내 생년월일·최애 정보가 있으면
   불러와 표시하고 그 자리에서 고칠 수 있다. 최애 정보는 궁합 상대(partner)와
   별도 저장칸(data.bias)에 있어 서로 덮어쓰지 않는다. */
function biasInputView(product) {
  const me = state.data.profile || emptyBirthInput();
  const saved = state.data.bias;
  const bias = (saved && saved.profile) || emptyBirthInput('male', true);
  const name = saved ? saved.name : '';
  const canCancel = Boolean(state.chart && state.biasChart);
  return `
      <section class="result-page">
        <div class="wrap">
          <div class="result-head">
            <div>
              <div class="result-head__meta"><span class="chip chip--accent">최애궁합</span></div>
              <h1>나와 최애의 생년월일을 확인해 주세요</h1>
              <p>최애의 여섯 글자로 최애 사용법부터 두 사람의 케미, 첫 만남의 기록까지 이어집니다. 저장된 생년월일이 있으면 그대로 불러왔으니, 다른 최애와 보려면 최애 이름과 생년월일만 바꿔 주세요. 태어난 시간을 몰라도 괜찮아요.</p>
            </div>
          </div>
          <div class="sheet">
            <div class="sheet__head">
              <div><div class="sheet__kicker">BIAS</div><div class="sheet__title">나와 최애 생년월일시</div></div>
              <div class="sheet__stamp">6글자<br />궁합</div>
            </div>
            <form class="birth-card" novalidate data-form="bias" style="max-width:560px" data-me-calendar="${me.calendar}" data-me-gender="${me.gender}" data-bias-calendar="${bias.calendar}" data-bias-gender="${bias.gender}">
              <div data-birth-block="me">
                <div class="field" style="margin-bottom:8px"><label>내 생년월일시</label></div>
                ${birthRowsHTML(me, { prefix: 'me' })}
              </div>
              <div data-birth-block="bias" style="margin-top:18px">
                <div class="field" style="margin-bottom:8px"><label>최애 이름 (호칭)</label></div>
                <div class="field" style="margin-bottom:10px">
                  <input type="text" name="biasName" value="${esc(name)}" placeholder="예: 차은우, 장원영" autocomplete="off" aria-label="최애 이름" />
                </div>
                <div class="field" style="margin-bottom:8px"><label>최애 생년월일시</label></div>
                ${birthRowsHTML(bias, { prefix: 'bias', timeLabel: '태어난 시간을 몰라요 (생년월일 삼주 기준)' })}
              </div>
              <button class="btn btn--primary btn--block" type="submit" style="margin-top:16px">최애궁합 보기 →</button>
              <div class="birth-card__note">
                <span>시간을 몰라도 연·월·일주 6글자로 계산</span>
                <span>입력값은 이 브라우저에만 저장됩니다</span>
              </div>
            </form>
            <p style="margin-top:14px;font-size:12.5px;color:var(--text-mute)">연예인은 생시가 공개되지 않은 경우가 대부분이라, ‘태어난 시간을 몰라요’가 기본 선택입니다. 알면 넣어 주세요 — 시주까지 반영해 조금 더 자세히 읽어 드립니다.</p>
            ${canCancel ? '<div style="margin-top:10px"><button class="btn btn--quiet btn--sm" data-action="cancel-bias-edit">그대로 둘게요</button></div>' : ''}
          </div>
        </div>
      </section>`;
}

/* ── 리포트 상세 상단 — 앱(choeaetalk) 정본 구조 (2026-12-13 시연 님 지시) ──
   헤더: 원형 띠 캐릭터 + 큰 제목 + 부제 한 줄. 부제는 앱과 같은 규칙 —
   정통 사주·신년·연애·직업·재물은 `(양) 여 · YYYY.MM.DD · HH:MM`,
   1:1 궁합은 선택한 관계명, 나머지는 리포트 부제 그대로. */
const pad2n = (n) => String(n).padStart(2, '0');

function profileSubtitle(chart) {
  const i = chart && chart.input;
  if (!i || i.year == null || i.month == null || i.day == null) return '';
  const cal = i.calendar === 'lunar' ? '음' : '양';
  const gender = i.gender === 'male' ? '남' : '여';
  const date = `${i.year}.${pad2n(i.month)}.${pad2n(i.day)}`;
  if (i.timeUnknown || i.hour == null) return `(${cal}) ${gender} · ${date}`;
  return `(${cal}) ${gender} · ${date} · ${pad2n(i.hour)}:${pad2n(i.minute ?? 0)}`;
}

function reportHeaderHTML(product, report, unlocked) {
  const unified = ['saju', 'newyear', 'compat', 'love', 'career', 'wealth'].includes(product.id);
  const title = product.id === 'saju' ? '정통 사주 해설' : product.id === 'compat' ? '1:1 사주 궁합' : report.title;
  let subtitle;
  if (product.id === 'daewoon') {
    // 앱 정본 요약 문장을 제목 아래 부제로 (2026-12-13 시연님 지시)
    subtitle = '인생의 사계절과 황금기를 짚어주는 10년 타이밍 지도';
  } else if (product.id === 'compat') {
    const rel = COMPAT_RELATIONS.find((r) => r.id === (state.data.partnerRelation || 'none'));
    subtitle = rel && rel.id !== 'none' ? rel.label : '';
  } else if (unified) {
    subtitle = profileSubtitle(state.chart);
  } else {
    subtitle = report.subtitle || '';
  }
  const actions = [
    !unlocked ? `<button class="btn btn--primary btn--sm" data-action="open-pay" data-pid="${product.id}">${product.beads}구슬로 전체 열기</button>` : '',
    product.requireBias ? '<button class="btn btn--quiet btn--sm" data-action="edit-bias">최애 정보 바꾸기</button>' : '',
    product.id === 'compat' ? '<button class="btn btn--quiet btn--sm" data-action="compat-change-partner">상대 변경</button>' : '',
    product.id === 'reunion' ? '<button class="btn btn--quiet btn--sm" data-action="reunion-change-partner">상대 변경</button>' : '',
  ].filter(Boolean).join('');
  return `
        <div class="rp-head${product.id === 'compat' || product.id === 'bias' || product.id === 'reunion' ? ' rp-head--compat' : ''}${product.id === 'bias' ? ' rp-head--bias' : ''}" data-capture-skip>
          <span class="rp-head__badge"><img src="${zodiacImage(product.char)}" alt="" /></span>
          <div class="rp-head__text">
            <h1>${esc(title)}</h1>
            ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
          </div>
          ${actions ? `<div class="rp-head__actions">${actions}</div>` : ''}
        </div>`;
}

/* 사주팔자 카드 — 앱 신년 첫 배너(NySection 내 사주팔자)와 같은 구성:
   제목 → 구분선 → 일주동물 원형 + ○○띠 × 색 동물 + 일주 헤드라인 → 4기둥 표.
   extraHTML은 평생 종합의 원국 설명 문단처럼 카드 안에 이어지는 본문. */
function sajupaljaCardHTML(chart, extraHTML = '', withOhaengTemp = false) {
  const dayZ = zodiacByBranch(chart.pillars.day.branch);
  return `
      <div class="sheet rp rp-saju" id="sec-sajupalja">
        <div class="rp-saju__title">내 사주팔자</div>
        <div class="rp-saju__rule" aria-hidden="true"></div>
        <div class="rp-saju__profile">
          <span class="jani-badge"><span class="jani-badge__disc rp-saju__disc" data-ohaeng="${esc(chart.dayMaster.ohaeng)}"><img class="jani-badge__img" src="${zodiacImage(dayZ.key)}" alt="${esc(dayZ.animal)} 일주 동물" decoding="async" /></span></span>
          <p class="myeong-dii-line">${esc(chart.dii)}띠 × ${esc(chart.iljuAnimal)}</p>
          <p class="myeong-ilju-line">${esc(dayZ.iljuLine)}</p>
        </div>
        ${mingTableHTML(chart)}
        ${withOhaengTemp ? `
          <h3>오행 온도</h3>
          <p class="temp-sub">내 사주의 따뜻한 기운(불·나무)과 서늘한 기운(물·쇠) 비율로 본 타고난 온도</p>
          ${tempScaleHTML(chart)}
          ${ohaengBarsHTML(chart)}` : ''}
        ${extraHTML}
      </div>`;
}

function productView(id) {
  const product = productById(id);
  if (!product) return `<section class="result-page"><div class="wrap-narrow"><div class="sheet">상품을 찾을 수 없습니다.</div></div></section>`;
  /* 1:1 사주 궁합은 저장된 상대가 있어도 진입 시 입력/확인 화면을 먼저 보여 주고,
     궁합 보기를 눌렀을 때만 결과가 열린다. 내 생년월일이 없어도 같은 화면에서 함께 입력한다. */
  if (product.id === 'compat' && (state.compatStep !== 'result' || !state.chart || !state.partnerChart)) {
    return compatInputView(product);
  }
  /* 최애궁합도 저장된 최애가 있어도 진입 시 나 + 최애 입력/확인 화면을 먼저 보여 주고,
     최애궁합 보기를 눌렀을 때만 결과가 열린다. 내 생년월일이 없어도 같은 화면에서 함께 입력한다.
     입력은 결제 전에 가능하고, 결제 게이트는 결과 본문 잠금 범위를 그대로 지킨다. */
  if (product.id === 'bias' && (state.biasStep !== 'result' || !state.chart || !state.biasChart)) {
    return biasInputView(product);
  }
  /* 재회운도 저장된 상대가 있어도 진입 시 나 + 상대 입력/확인 화면을 먼저 보여 주고,
     재회운 보기를 눌렀을 때만 결과가 열린다. 내 생년월일이 없어도 같은 화면에서 함께 입력한다.
     상대 필수 게이트·결제 게이트는 그대로다. */
  if (product.id === 'reunion' && (state.reunionStep !== 'result' || !state.chart || !state.partnerChart)) {
    return reunionInputView(product);
  }
  if (!state.chart) {
    /* 미리보기에서는 결제창 대신 「생년월일 넣고 바로 열기」 — 입력을 마치면 이 상품 리포트가 바로 열린다.
       일반 방문자는 예전 그대로 #/input 으로 가고, 입력을 마치면 무료 결과가 열린다. */
    return `<section class="result-page"><div class="wrap-narrow"><div class="sheet" style="text-align:center"><h2 class="sheet__title">먼저 내 생년월일시가 필요해요</h2><p style="margin:12px 0 18px;color:var(--text-dim)">30초면 끝납니다. ${esc(withJosa(product.name, '은', '는'))} 내 원국 위에 올려 읽습니다.</p><a class="btn btn--primary" href="${preview.active ? previewInputHref(product.id) : '#/input'}">${preview.active ? `${esc(product.name)} 바로 열기 →` : '생년월일 넣기'}</a>${preview.active ? '<p style="margin-top:10px;font-size:12px;color:var(--text-mute)">검수용 미리보기 — 생년월일시만 넣으면 결제창 없이 바로 열려요.</p>' : ''}</div></div></section>`;
  }
  if (product.requirePartner && !state.partnerChart) {
    /* 재회운도 상대 생년월일이 필수다(앱 v241) — 상대가 없으면 결과 화면을 보여 주지 않고
       입력 폼만 연다. 상단 '상대 변경' 배너는 앱과 같이 두지 않는다. */
    const reunion = product.id === 'reunion';
    return `
      <section class="result-page">
        <div class="wrap">
          <div class="result-head">
            <div>
              <div class="result-head__meta"><span class="chip chip--accent">${esc(product.name)}</span><span class="chip">${esc(formatBirthLabel(state.chart))}</span></div>
              <h1>${reunion ? '재회운을 볼 상대의 생년월일을 넣어 주세요' : '상대방의 여덟 글자를 알려주세요'}</h1>
              <p>${reunion ? '재회 온도는 두 사람의 사주를 겹쳐 읽습니다. 상대 생년월일을 넣어야 결과가 열립니다. 시간을 몰라도 괜찮아요.' : '궁합은 두 사람의 온도와 합·충을 겹쳐 읽습니다. 시간을 몰라도 괜찮아요.'}</p>
            </div>
          </div>
          <div class="sheet">
            <div class="sheet__head">
              <div><div class="sheet__kicker">PARTNER</div><div class="sheet__title">상대방 생년월일시</div></div>
              <div class="sheet__stamp">${reunion ? '재회<br />온도' : '1:1<br />궁합'}</div>
            </div>
            ${partnerFormHTML(state.data.partner, state.data.partnerRelation || 'none', reunion ? { hideRelation: true, submitLabel: '재회운 보기 →' } : {})}
            <p style="margin-top:14px;font-size:12.5px;color:var(--text-mute)">상대방의 생년월일시도 이 브라우저에만 저장됩니다. 저장을 원치 않으면 결과를 본 뒤 “기록 지우기”를 눌러 주세요.</p>
          </div>
        </div>
      </section>`;
  }

  const unlocked = isUnlocked(product.id);
  /* 무료 오픈 상품 — 무료 정책 자체는 그대로, 상단 무료 공개 배지·자니 박스만 없앴다 */
  const free = Boolean(product.free);
  const report = buildReport(product.id, state.chart, {
    jami: state.jami,
    partner: state.partnerChart,
    partnerJami: state.partnerJami,
    bias: state.biasChart,
    biasName: state.data.bias ? state.data.bias.name : '',
    relation: state.data.partnerRelation || 'none',
    now: new Date(),
  });
  if (!report || report.needPartner || report.needBias) return '';

  let ctaUsed = unlocked;
  const secHTML = report.sections
    .map((sec, index) => {
      const isLocked = !unlocked && isSectionLocked(sec, index);
      const cta = isLocked && !ctaUsed;
      if (cta) ctaUsed = true;
      /* 신년 원국(wonyouk)·평생 원국(wonguk) 장은 옛 원국 카드 헤더·스탬프 대신
         앱 사주팔자 카드로 연다. 평생의 설명 문단은 카드 안에 이어 붙이고
         잠금 맛보기 수(4기둥 포함 2블록)는 그대로 지킨다. */
      if (sec.id === 'wonyouk' || sec.id === 'wonguk') {
        const extra = sec.id === 'wonguk'
          ? renderSection(
              { ...sec, blocks: sec.blocks.filter((b) => b.t !== 'ming'), freeBlocks: Math.max(0, (sec.freeBlocks || 0) - 1) },
              { unlocked, product, cta, index },
            )
          : '';
        /* 평생 종합(wonguk)은 앱 원국 카드처럼 오행 온도 바 그래프까지 같은 구성으로
           보여 준다. 미결제 맛보기 경계는 그대로라 열람(unlocked) 상태에서만 노출한다. */
        return sajupaljaCardHTML(state.chart, extra, sec.id === 'wonguk' && unlocked);
      }
      /* 제목·키커가 모두 빈 장(12띠 첫 장 zi-face)은 앱처럼 제목 없이 본문부터
         보여 준다 — 옛 키커·3층 다락방 스탬프 헤더를 두지 않는다. */
      const headHTML = sec.heading || sec.kicker
        ? `
        <div class="sheet__head">
          <div>
            <div class="sheet__kicker">${esc(sec.kicker || '')}</div>
            <div class="sheet__title">${esc(sec.heading)}</div>
          </div>
          <div class="sheet__stamp">3층<br />다락방</div>
        </div>`
        : '';
      return `
      <div class="sheet rp" id="sec-${sec.id}">${headHTML}
        ${renderSection(sec, { unlocked, product, cta, index })}
      </div>`;
    })
    .join('');

  return `
    <section class="result-page">
      <div class="wrap" id="report-capture">
        ${reportHeaderHTML(product, report, unlocked)}

        ${product.id === 'saju' && unlocked ? sajupaljaCardHTML(state.chart) : ''}

        ${product.id === 'compat' ? compatCompareHTML() : ''}

        ${product.id === 'bias' ? biasCompareHTML() : ''}

        ${product.id === 'reunion' ? compatCompareHTML() : ''}

        ${product.id === 'zodiac-ilju' ? zodiacBannerHTML(state.chart) : ''}

        ${secHTML}

        ${product.id === 'newyear'
          ? `<p style="text-align:center;font-size:12px;line-height:1.7;color:var(--text-mute);margin:2px 0 0">입력한 생년월일과 오늘 날짜로 계산한 운세예요. 같은 입력이면 같은 결과가 나와요.</p>`
          : ''}

        <div class="report-actions" data-capture-skip>
          ${
            unlocked
              ? `<a class="btn btn--ghost" href="#/my">${free || preview.active ? '내 다락방 보기' : '내 다락방에서 영수증 보기'}</a>`
              : `<button class="btn btn--primary" data-action="open-pay" data-pid="${product.id}">${product.beads}구슬(${won(product.price)})로 전체 열기 →</button>`
          }
        </div>
      </div>
    </section>`;
}

/* ────────────────────────────────────────────
   내 다락방
   ──────────────────────────────────────────── */
function myView() {
  const d = state.data;
  const orders = d.orders;
  const profileText = state.chart ? formatBirthLabel(state.chart) : '아직 입력한 생년월일이 없습니다';
  return `
    <section class="result-page">
      <div class="wrap">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">내 다락방</span><span class="chip">가입 없음 · 이 브라우저에만</span></div>
            <h1>내 기록과 구슬</h1>
            <p>이 브라우저에만 저장되니, 기록을 지우면 주문 내역도 함께 사라져요.</p>
          </div>
        </div>
        <div class="my-grid">
          <div class="sheet">
            <div class="sheet__head"><div><div class="sheet__kicker">PROFILE</div><div class="sheet__title">내 사주 정보</div></div><div class="sheet__stamp">${d.beads}<br />구슬</div></div>
            <dl class="kv-grid">
              <div><dt>생년월일시</dt><dd>${esc(profileText)}</dd></div>
              <div><dt>원국</dt><dd>${state.chart ? esc(state.chart.summary) : '—'}</dd></div>
              <div><dt>띠 · 일주</dt><dd>${state.chart ? `${esc(state.chart.dii)}띠 · ${esc(state.chart.iljuAnimal)}` : '—'}</dd></div>
              <div><dt>보유 구슬</dt><dd>${d.beads}구슬 (${won(d.beads * BEAD_PRICE)})</dd></div>
              <div><dt>환불 가능 금액</dt><dd>${won(refundableAmount(d.beadLots || []))} (결제일로부터 1년 이내 안 쓴 구슬 기준)</dd></div>
            </dl>
          <p style="font-size:11.5px;color:var(--text-mute);margin-top:8px">구슬은 유료 사주 리포트 열람 전용 이용권이며 소멸하지 않습니다. 환불은 결제일로부터 1년 이내, 사용하지 않은 만큼만 가능합니다.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
              <a class="btn btn--ghost btn--sm" href="#/free">무료 결과 보기</a>
              <button class="btn btn--primary btn--sm" data-action="open-beads">구슬 충전</button>
              <button class="btn btn--quiet btn--sm" data-action="clear-all">기록 지우기</button>
            </div>
          </div>
          <div class="sheet">
            <div class="sheet__head"><div><div class="sheet__kicker">ORDERS</div><div class="sheet__title">주문 내역</div></div><div class="sheet__stamp">${orders.length}<br />건</div></div>
            ${
              orders.length
                ? orders
                    .map((o) => {
                      const replay = replayProductId(o);
                      return `<div class="order-row">
                        <div class="order-row__top">
                          <b>${esc(o.name)}</b>
                          <b class="order-row__amount">${won(o.amount)}</b>
                        </div>
                        <div class="order-row__bottom">
                          <span class="order-row__meta">주문번호 ${esc(o.id)} · ${new Date(o.at).toLocaleString('ko-KR')} · ${esc(o.method)} · 승인번호 ${esc(o.txId)}</span>
                          ${replay ? `<a class="btn btn--ghost order-row__replay" href="#/product/${replay}">${REPLAY_LABEL}</a>` : ''}
                        </div>
                      </div>`;
                    })
                    .join('')
                : '<div class="empty-note">아직 주문이 없어요. 무료 맛보기부터 시작해 보세요.</div>'
            }
          </div>
        </div>
        <div class="sheet" style="margin-top:16px">
          <div class="sheet__head"><div><div class="sheet__kicker">NOTICE</div><div class="sheet__title">환불 · 문의</div></div></div>
          <div class="refund-note">
            <b>${esc(REFUND_RULE)}</b>
            <span>${esc(REFUND_NOTICE_SHORT)}</span>
            <span>결제 오류로 환불을 요청하실 때는 주문번호·승인번호와 함께 ${kakaoChannelLink()}로 보내주세요. (전화·이메일 상담은 제공하지 않습니다)</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
            <a class="btn btn--quiet btn--sm" href="${KAKAO_CHANNEL_URL}" target="_blank" rel="noopener noreferrer">카카오톡 채널 문의</a>
            <button class="btn btn--quiet btn--sm" data-action="legal" data-doc="refund">환불규정 보기</button>
            <button class="btn btn--quiet btn--sm" data-action="legal" data-doc="terms">이용약관</button>
            <button class="btn btn--quiet btn--sm" data-action="legal" data-doc="privacy">개인정보처리방침</button>
          </div>
        </div>
      </div>
    </section>`;
}

/* ────────────────────────────────────────────
   모달
   ──────────────────────────────────────────── */
function legalBody(doc) {
  return doc.sections
    .map((s) => `<h3 style="font-family:var(--serif);font-size:15.5px;color:var(--ink);margin:18px 0 7px">${esc(s.heading)}</h3>${s.body.map((p) => `<p style="font-size:13px;color:var(--text-dim);line-height:1.85;margin-bottom:7px">${esc(p)}</p>`).join('')}`)
    .join('');
}

function fillTokens(text) {
  return String(text)
    .replaceAll('{상호}', BUSINESS.companyName || BUSINESS.serviceName)
    .replaceAll('{대표자}', BUSINESS.representative || BUSINESS.pendingText)
    .replaceAll('{이메일}', BUSINESS.email || BUSINESS.pendingText)
    .replaceAll('{전화}', BUSINESS.phone || BUSINESS.pendingText)
    .replaceAll('{운영시간}', BUSINESS.hours)
    .replaceAll('{PG사}', BUSINESS.pgCompany)
    // {문의채널} — 약관·방침·환불규정의 고객센터 문의처. 카카오톡 채널 링크 하나로 치환한다.
    .replaceAll('{문의채널}', kakaoChannelLink());
}

function modalShell({ title, subtitle = '', body, foot, wide = false, closable = true }) {
  return `
    <div class="modal-backdrop" data-backdrop="1">
      <div class="modal ${wide ? 'modal--wide' : ''}" role="dialog" aria-modal="true">
        <div class="modal__head">
          <div><div class="modal__title">${title}</div>${subtitle ? `<div class="modal__sub">${subtitle}</div>` : ''}</div>
          ${closable ? '<button class="modal__close" data-action="close-modal" aria-label="닫기">✕</button>' : ''}
        </div>
        <div class="modal__body">${body}</div>
        ${foot ? `<div class="modal__foot">${foot}</div>` : ''}
      </div>
    </div>`;
}

function renderModal() {
  const root = $('#modal-root');
  if (!state.modal) {
    root.innerHTML = '';
    return;
  }
  if (state.modal.type === 'legal') {
    const doc = state.modal.doc;
    root.innerHTML = modalShell({
      title: `<span style="font-family:var(--serif)">${esc(doc.title)}</span>`,
      subtitle: `시행일 ${esc(doc.updated)} · ${esc(BUSINESS.serviceName)}`,
      wide: true,
      body: `${doc.highlight ? `<div class="pay-test-note"><span>${esc(doc.highlight)}</span></div>` : ''}<div style="max-height:58vh;overflow:auto;padding-right:6px">${fillTokens(legalBody(doc))}</div>`,
      foot: `<button class="btn btn--ghost btn--block" data-action="close-modal">닫기</button>`,
    });
    return;
  }

  if (state.modal.type === 'beads') {
    root.innerHTML = modalShell({
      title: '구슬 충전',
      subtitle: '유료 사주 리포트 열람 전용 이용권 · 1구슬 = 990원',
      body: `
        <div class="bead-info">
          <p><b>구슬이란?</b> ${esc(BEAD_PURPOSE)}</p>
          <p><b>구슬로 결제 가능한 상품</b><br />${esc(BEAD_USABLE_LIST)} 등 사이트 내 모든 유료 사주 리포트.</p>
          <p><b>지금 무료인 상품</b><br />${esc(freeOpenNote())}</p>
          <p class="bead-info__valid">${esc(BEAD_VALIDITY)}</p>
          <p class="bead-info__valid">구슬과 열람 기록은 이 브라우저에만 저장됩니다. 브라우저 기록을 지우거나 다른 기기·브라우저에서는 이어지지 않으며, 최애톡 앱 결제와도 서로 이어지지 않습니다.</p>
        </div>
        <div class="pay-methods pay-methods--stack">
          ${BEAD_PACKS.map(
            (b) => `<button class="pay-method ${state.modal.pack === b.id ? 'is-on' : ''}" data-action="pick-pack" data-pack="${b.id}">
              <span class="pay-method__dot"></span>
              <span style="flex:1;text-align:left"><b style="color:var(--ink)">${esc(b.label)}</b> <span style="color:var(--text-mute);font-size:11px">· ${esc(b.note)}</span></span>
              <span style="color:var(--ink-2);font-weight:600">${won(b.price)}</span>
            </button>`,
          ).join('')}
        </div>
        <div class="pay-methods">
          ${PAY_METHODS.map(
            (m) => `<button class="pay-method ${state.payMethod === m.id ? 'is-on' : ''} ${m.ready ? '' : 'is-off'}" data-action="pay-method" data-method="${m.id}" ${m.ready ? '' : 'disabled aria-disabled="true"'}>
              <span class="pay-method__dot"></span><span>${esc(m.label)}</span>${m.note ? `<span class="pay-method__badge">${esc(m.note)}</span>` : ''}
            </button>`,
          ).join('')}
        </div>
        <div class="agree">
          <label><input type="checkbox" data-action="bead-agree" ${state.beadAgree ? 'checked' : ''} /> <span>[필수] 이용약관·개인정보 수집·이용·환불규정에 동의합니다 <button type="button" data-action="legal" data-doc="refund">환불규정 보기</button></span></label>
        </div>
        <div class="pay-test-note"><span><b>TIP</b> · 구슬은 여러 리포트를 열 때 씁니다. 한 건만 볼 거라면 리포트 화면에서 바로 결제해도 같은 금액이에요.</span></div>`,
      foot: `
        <div class="refund-note">
          <b>${esc(REFUND_RULE)}</b>
          <span>${esc(REFUND_NOTICE_BEADS)}</span>
          <span>${esc(REFUND_CONSENT_LINE)}</span>
        </div>
        <button class="btn btn--primary btn--block" data-action="buy-beads" ${state.beadAgree ? '' : 'disabled'}>${won((BEAD_PACKS.find((b) => b.id === state.modal.pack) || BEAD_PACKS[0]).price)} 결제하고 충전</button>
        <button class="btn btn--quiet btn--block" data-action="close-modal">다음에 할게요</button>`,
    });
    return;
  }

  if (state.modal.type === 'report-image') {
    const images = state.modal.images || [];
    root.innerHTML = modalShell({
      title: '이미지 저장',
      subtitle: images.length > 1 ? `리포트를 ${images.length}장의 이미지로 담았어요` : '리포트를 PNG 한 장으로 담았어요',
      wide: true,
      body: `<div class="img-preview">${images.map((i) => `<img src="${i.url}" alt="${esc(i.name)}" />`).join('')}</div>
        <p class="img-preview__note">아이폰에서는 이미지를 길게 눌러 「사진에 추가」를 고르면 사진첩에 저장됩니다. 아래 「공유 창 열기」로 한 번에 저장할 수도 있어요.</p>`,
      foot: `
        <button class="btn btn--primary btn--block" data-action="save-image-share">공유 창 열기 — 사진첩 저장</button>
        <button class="btn btn--quiet btn--block" data-action="save-image-download">PNG 파일로 내려받기</button>
        <button class="btn btn--quiet btn--block" data-action="close-modal">닫기</button>`,
    });
    return;
  }

  if (state.modal.type === 'confirm') {
    root.innerHTML = modalShell({
      title: state.modal.title,
      subtitle: state.modal.subtitle || '',
      body: `<p style="font-size:13.5px;color:var(--text-dim);line-height:1.8">${esc(state.modal.message)}</p>`,
      foot: `<button class="btn btn--primary btn--block" data-action="confirm-yes">${esc(state.modal.yes)}</button>
             <button class="btn btn--quiet btn--block" data-action="close-modal">취소</button>`,
    });
    return;
  }

  if (state.modal.type === 'pay') {
    const product = state.modal.product;
    const useBeads = state.data.beads >= product.beads;
    const agreed = state.agree.terms && state.agree.privacy && state.agree.refund;

    if (state.payState === 'processing') {
      root.innerHTML = modalShell({
        title: '결제 진행 중',
        subtitle: isTestMode() ? 'PG 테스트 결제 모드' : isTestMethod(state.payMethod) ? '테스트 결제' : '실결제',
        closable: false,
        body: `<div class="paying">
          <div class="paying__mouse"><img src="${CH_MOUSE}" alt="${JANI}" /></div>
          <p><b>${esc(product.name)}</b><br />${won(product.price)} 승인을 확인하고 있어요</p>
          <p style="font-size:12px;color:var(--text-mute);line-height:1.7">결제가 끝난 뒤에 리포트가 열립니다. 중복 결제를 막기 위해 결제 중에는 창을 닫을 수 없어요.${state.paySlow ? '<br />확인이 오래 걸리고 있어요. 창을 닫지 말고 조금만 기다려 주세요. 승인 문자를 받으셨다면 이 화면이 바뀔 때까지 기다려 주세요.' : ''}</p>
        </div>`,
      });
      return;
    }
    if (state.payState === 'done' && state.payResult) {
      const o = state.payResult;
      const isBeads = o.productId === 'beads';
      root.innerHTML = modalShell({
        title: isBeads ? '충전이 완료됐어요' : '결제가 완료됐어요',
        subtitle: isBeads ? `보유 ${state.data.beads}구슬` : '리포트 잠금이 해제됩니다',
        body: `
          <div class="done-view">
            <div class="done-view__mark"><img src="${CH_FACE}" alt="${JANI}" /><span>✓</span></div>
            <h3>${esc(product.name)}</h3>
            <p>${isBeads ? '이제 원하는 리포트를 구슬로 열 수 있어요.' : '1초 만에 전체 풀이가 열립니다.'}</p>
            <div class="money-receipt">
              <div><span>주문번호</span><b>${esc(o.id)}</b></div>
              <div><span>상품</span><b>${esc(o.name)}</b></div>
              <div><span>결제금액</span><b>${won(o.amount)}</b></div>
              <div><span>결제수단</span><b>${esc(o.method)}</b></div>
              <div><span>승인시각</span><b>${new Date(o.at).toLocaleString('ko-KR')}</b></div>
              <div><span>승인번호</span><b>${esc(o.txId)}</b></div>
            </div>
            <p style="font-size:11.5px;color:var(--text-mute)">${isTestMode() || isTestMethod(state.payMethod) ? '테스트 결제입니다. 실제 금액은 청구되지 않았습니다.' : '영수증은 내 다락방에서 다시 볼 수 있습니다.'}</p>
          </div>`,
        foot: `<button class="btn btn--primary btn--block" data-action="close-and-open">${isBeads ? '확인' : '리포트 열기 →'}</button>`,
      });
      return;
    }
    if (state.payState === 'error') {
      root.innerHTML = modalShell({
        title: '결제가 완료되지 않았어요',
        subtitle: '다시 시도해 주세요',
        body: `<p style="font-size:13px;color:var(--rose);line-height:1.8">${esc(state.payError || '결제가 취소되었습니다.')}</p>
          <p style="font-size:11.5px;color:var(--text-mute);line-height:1.75;margin-top:10px">결제가 승인된 뒤 이 화면이 보인다면 중복 결제·오류 결제에 해당할 수 있어요. 주문번호와 함께 ${kakaoChannelLink()}로 알려주시면 확인 후 전액 환불해 드립니다.</p>`,
        foot: `<button class="btn btn--primary btn--block" data-action="retry-pay">다시 결제하기</button>
               <button class="btn btn--quiet btn--block" data-action="close-modal">닫기</button>`,
      });
      return;
    }

    root.innerHTML = modalShell({
      title: esc(product.name),
      subtitle: `${product.beads}구슬 · ${won(product.price)}`,
      body: `
        <div class="pay-summary">
          <div class="pay-summary__row"><span>상품</span><b>${esc(product.name)}</b></div>
          <div class="pay-summary__row"><span>구슬</span><b>${product.beads}구슬</b></div>
          ${state.data.beads ? `<div class="pay-summary__row"><span>보유 구슬</span><b>${state.data.beads}구슬</b></div>` : ''}
          <div class="pay-summary__total"><span>결제 금액</span><b>${won(product.price)}</b></div>
        </div>
        ${state.chart ? `<div class="pay-test-note" style="border-color:var(--gold,#c9a227)"><span><b>입력 정보 확인</b> · ${esc(formatBirthLabel(state.chart))}<br />생년월일시·성별·양력/음력을 잘못 입력해 결제한 경우 환불이 불가하니, 결제 전 입력 정보를 꼭 확인해 주세요.</span></div>` : ''}
        ${product.id === 'lifetime' && state.data.profile && state.data.profile.timeUnknown ? '<div class="pay-test-note"><span>태어난 시간을 모르시면 평생 종합의 자미두수 부분은 풀이 대신 안내로 대체돼요.</span></div>' : ''}
        <div class="pay-test-note"><span>열람 기록과 구슬은 <b>이 브라우저에만 저장</b>됩니다. 브라우저 기록을 지우거나 다른 기기·브라우저에서는 이어지지 않으며, 최애톡 앱 결제와도 서로 이어지지 않습니다.</span></div>
        <div class="pay-test-note">
          <span>${isTestMode()
            ? '<b>TEST</b> · 지금은 <b>PG 테스트 결제 모드</b>입니다. 실제 금액은 청구되지 않고, 결제 → 승인 → 잠금 해제까지 실제와 동일하게 진행됩니다.'
            : isTestMethod(state.payMethod)
              ? `<b>TEST</b> · ${esc(TEST_PAY_NOTE)}`
              : `<b>실결제</b> · 결제 금액이 실제로 청구됩니다. 결제 정보는 결제대행사(${payMethodById(state.payMethod) && payMethodById(state.payMethod).id === 'card' ? '한국결제네트웍스(KPN)' : '토스페이'}) 결제창에서 입력하며, 다락방은 카드번호를 저장하지 않습니다.`}</span>
        </div>
        ${
          useBeads
            ? `<button class="btn btn--ghost btn--block" data-action="pay-beads" style="margin-bottom:10px">보유 구슬 ${product.beads}개로 열기 (결제 없음)</button>
               <div style="text-align:center;font-size:11.5px;color:var(--text-mute);margin-bottom:12px">또는 ${esc((payMethodById(DEFAULT_PAY_METHOD) || {}).label || '토스페이')}로 결제</div>`
            : state.data.beads > 0
              ? `<button class="btn btn--ghost btn--block" data-action="charge-shortage" style="margin-bottom:10px">구슬 ${product.beads - state.data.beads}개만 더 충전해서 열기 (보유 ${state.data.beads}개)</button>
                 <div style="text-align:center;font-size:11.5px;color:var(--text-mute);margin-bottom:12px">또는 현금으로 바로 결제</div>`
              : ''
        }
        <div class="pay-methods">
          ${PAY_METHODS.map(
            (m) => `<button class="pay-method ${state.payMethod === m.id ? 'is-on' : ''} ${m.ready ? '' : 'is-off'}" data-action="pay-method" data-method="${m.id}" ${m.ready ? '' : 'disabled aria-disabled="true"'}>
              <span class="pay-method__dot"></span><span>${esc(m.label)}</span>${m.note ? `<span class="pay-method__badge">${esc(m.note)}</span>` : ''}
            </button>`,
          ).join('')}
        </div>
        ${PENDING_PAY_METHODS.length ? `<p class="pay-method__note">${PENDING_PAY_METHODS.map((m) => esc(m.label)).join('·')}는 PG 심사 중이에요.${TEST_PAY_METHODS.length ? ` ${TEST_PAY_METHODS.map((m) => esc(m.label)).join('·')}는 KPN 테스트 결제(실제 청구 없음)로 열려 있어요.` : ''}</p>` : ''}
        <div class="agree">
          <label class="agree__all"><input type="checkbox" data-action="agree-all" ${agreed ? 'checked' : ''} /> 전체 동의</label>
          <label><input type="checkbox" data-action="agree" data-key="terms" ${state.agree.terms ? 'checked' : ''} /> <span>[필수] 이용약관 동의</span></label>
          <label><input type="checkbox" data-action="agree" data-key="privacy" ${state.agree.privacy ? 'checked' : ''} /> <span>[필수] 개인정보 수집·이용 동의</span></label>
          <label><input type="checkbox" data-action="agree" data-key="refund" ${state.agree.refund ? 'checked' : ''} /> <span>[필수] 리포트 환불은 결제 오류만 가능 — 디지털 콘텐츠 환불규정 확인 <button type="button" data-action="legal" data-doc="refund">보기</button></span></label>
        </div>
`,
      foot: `<div class="refund-note">
               <b>${esc(REFUND_RULE)}</b>
               <span>${esc(REFUND_NOTICE_PAY)}</span>
             </div>
             <button class="btn btn--primary btn--block" data-action="submit-pay" ${agreed ? '' : 'disabled'}>${won(product.price)} 결제하기</button>
             <button class="btn btn--quiet btn--block" data-action="close-modal">취소</button>`,
    });
  }
}

function openModal(obj) {
  /* 미리보기 중에는 결제·충전 창을 아예 띄우지 않는다 — 어느 동선으로 들어와도 결제창이 뜨지 않는 것의 마지막 잠금장치 */
  if (preview.active && obj && (obj.type === 'pay' || obj.type === 'beads')) {
    toast(`${PREVIEW_BADGE}에서는 결제창이 열리지 않아요. 상품 카드나 「바로 열기」로 들어가면 결제 없이 열립니다.`, 3600);
    return;
  }
  state.modal = obj;
  renderModal();
  document.body.style.overflow = 'hidden';
}
function closeModal() {
  if (state.payBusy || state.payState === 'processing') {
    toast('결제 진행 중이에요. 결제가 끝난 뒤에 닫을 수 있어요.');
    return;
  }
  state.modal = null;
  state.payState = 'idle';
  state.payResult = null;
  renderModal();
  document.body.style.overflow = '';
}

/* ────────────────────────────────────────────
   결제 실행
   ──────────────────────────────────────────── */
async function runPayment(product) {
  if (state.payBusy) return;
  const gate = paymentGate(product);
  if (gate) { toast(gate, 3600); return; }
  if (isUnlocked(product.id)) { toast('이미 열려 있는 리포트예요.'); return; }
  state.payBusy = true;
  state.paySlow = false;
  const slowTimer = setTimeout(() => { state.paySlow = true; if (state.payState === 'processing') renderModal(); }, 60000);
  state.payState = 'processing';
  state.payError = null;
  renderModal();
  const paymentId = newPaymentId('DRK');
  const picked = payMethodById(state.payMethod);
  const method = picked && picked.ready ? picked.id : DEFAULT_PAY_METHOD;
  // 모바일은 결제창에서 리디렉션으로 빠졌다가 돌아온다 → 무엇을 결제했는지 남긴다.
  savePendingPayment({
    paymentId,
    kind: 'product',
    productId: product.id,
    orderName: product.name,
    amount: product.price,
    method,
    at: new Date().toISOString(),
  });
  let res;
  try {
    res = await requestPayment({
      paymentId,
      orderName: product.name,
      amount: product.price,
      method,
      buyer: {},
      redirectUrl: paymentReturnUrl(),
    });
  } catch (e) {
    res = { ok: false, error: e && e.message ? e.message : '결제 중 오류가 발생했습니다.' };
  }
  clearTimeout(slowTimer);
  state.payBusy = false;
  clearPendingPayment();
  if (!res.ok) {
    state.payState = 'error';
    state.payError = res.error;
    renderModal();
    return;
  }
  const order = {
    id: res.paymentId,
    txId: res.txId,
    productId: product.id,
    name: product.name,
    amount: res.amount,
    method: res.methodLabel,
    mode: res.mode,
    at: res.approvedAt,
  };
  if (!state.data.orders.some((o) => o.id === order.id)) state.data.orders.unshift(order);
  state.data.unlocks[product.id] = order.id;
  finishPayment(order, product.id);
}

function payWithBeads(product) {
  if (state.payBusy) return;
  const gate = paymentGate(product);
  if (gate) { toast(gate, 3600); return; }
  if (isUnlocked(product.id)) { toast('이미 열려 있는 리포트예요.'); return; }
  if (state.data.beads < product.beads) return;
  const lots = spendLots(migrateLots(state.data), product.beads);
  if (!lots) return;
  state.data.beadLots = lots;
  state.data.beads = lotsTotal(lots);
  const order = {
    id: newPaymentId('BEAD'),
    txId: `BEAD-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    productId: product.id,
    name: product.name,
    amount: 0,
    method: `구슬 ${product.beads}개`,
    mode: 'bead',
    at: new Date().toISOString(),
  };
  state.data.orders.unshift(order);
  state.data.unlocks[product.id] = order.id;
  if (finishPayment(order, product.id)) toast('구슬로 열었어요. 리포트가 열립니다.');
}

/* ────────────────────────────────────────────
   모바일 리디렉션 복귀 — 결제창에서 돌아온 결제를 마무리한다
   ──────────────────────────────────────────── */
async function resumePaymentReturn() {
  const r = parsePayRedirect();
  if (!r) return;

  const pending = loadPendingPayment();
  clearPendingPayment();

  let product = null;
  if (pending && pending.kind === 'beads') {
    product = { id: 'beads', name: pending.orderName || '구슬 충전', price: pending.amount, beads: 0 };
  } else if (pending && pending.productId) {
    product = productById(pending.productId);
  }

  // 주소창의 결제 파라미터는 바로 지우고, 결제했던 화면으로 돌려놓는다.
  const target = product && product.id !== 'beads' ? `#/product/${product.id}` : '#/';
  try {
    if (history.replaceState) history.replaceState(null, '', `${location.pathname}${target}`);
  } catch (e) {
    /* 무시 */
  }
  render();

  if (!pending || !product) {
    if (r.code) toast(r.message || '결제가 취소되었어요. 다시 시도해 주세요.');
    return;
  }

  state.payMethod = pending.method || DEFAULT_PAY_METHOD;
  startModalAfterRedirect(product);

  // 복귀한 주문번호·금액이 결제 시작 때 남긴 기록과 다르면 지급하지 않는다
  const pack = pending.kind === 'beads' ? BEAD_PACKS.find((b) => b.id === pending.packId) : null;
  const amountOk = pending.kind === 'beads'
    ? !!pack && pending.amount === pack.price && Number(pending.beads) === pack.beads
    : pending.amount === product.price;
  if ((r.paymentId && pending.paymentId && r.paymentId !== pending.paymentId) || !amountOk) {
    state.payState = 'error';
    state.payError = '결제 정보가 결제 시작 때의 기록과 달라 확인이 필요해요. 승인 문자를 받으셨다면 주문번호를 캡처해서 카카오톡 채널로 알려 주세요. 중복 결제를 막기 위해 이 화면에서는 열람·충전을 진행하지 않았어요.';
    renderModal();
    return;
  }

  if (r.code) {
    state.payState = 'error';
    state.payError = r.message || r.pgMessage || '결제가 취소되었습니다.';
    renderModal();
    return;
  }

  state.payBusy = true;
  state.paySlow = false;
  const slowTimer = setTimeout(() => { state.paySlow = true; if (state.payState === 'processing') renderModal(); }, 60000);
  state.payState = 'processing';
  renderModal();
  const res = await verifyAndApprove({
    paymentId: r.paymentId || pending.paymentId,
    txId: r.txId,
    amount: pending.amount,
    method: pending.method,
    orderName: pending.orderName,
  });
  clearTimeout(slowTimer);
  state.payBusy = false;
  if (!res.ok) {
    state.payState = 'error';
    state.payError = res.error;
    renderModal();
    return;
  }

  const order = {
    id: res.paymentId,
    txId: res.txId,
    productId: product.id,
    name: product.name,
    amount: res.amount,
    method: res.methodLabel,
    mode: res.mode,
    at: res.approvedAt,
  };
  const already = state.data.orders.some((o) => o.id === order.id);
  if (!already) state.data.orders.unshift(order);
  if (product.id === 'beads') {
    if (!already) {
      state.data.beadLots = addLot(migrateLots(state.data), { id: order.id, at: order.at, beads: Number(pending.beads || 0), amount: order.amount });
      state.data.beads = lotsTotal(state.data.beadLots);
    }
  } else state.data.unlocks[product.id] = order.id;
  state.agree = { terms: true, privacy: true, refund: true };
  if (finishPayment(order, product.id)) {
    toast(product.id === 'beads' ? '구슬 충전이 완료됐어요.' : '결제가 완료됐어요. 리포트가 열립니다.');
  }
}

function startModalAfterRedirect(product) {
  /* 미리보기 중에는 결제 복귀 창도 띄우지 않는다 */
  if (preview.active) {
    state.modal = null;
    renderModal();
    document.body.style.overflow = '';
    return;
  }
  state.modal = { type: 'pay', product };
  renderModal();
  document.body.style.overflow = 'hidden';
}

/* ────────────────────────────────────────────
   이벤트
   ──────────────────────────────────────────── */
function readBirthForm(form) {
  const fd = new FormData(form);
  const calendar = form.dataset.calendar || 'solar';
  const gender = form.dataset.gender || 'female';
  /* 시간을 비워 두면 '몰라요'와 같게 본다 — 시간 때문에 제출이 막히지 않게 */
  const timeUnknown = !!fd.get('timeUnknown') || fd.get('hour') === '' || fd.get('hour') == null;
  const profile = {
    calendar,
    year: Number(fd.get('year')),
    month: Number(fd.get('month')),
    day: Number(fd.get('day')),
    hour: timeUnknown ? 12 : Number(fd.get('hour')),
    minute: timeUnknown || fd.get('minute') === '' || fd.get('minute') == null ? 0 : Number(fd.get('minute')),
    timeUnknown,
    gender,
    leap: !!fd.get('leap'),
  };
  return profile;
}

function handleBirthSubmit(form) {
  /* 빈 칸이면 어느 칸인지 짚어 주고 그 칸으로 데려간다 */
  for (const [name, label] of [['year', '태어난 해'], ['month', '태어난 월'], ['day', '태어난 일']]) {
    const input = form.querySelector(`input[name="${name}"]`);
    if (input && input.value.trim() === '') {
      toast(`${label}를 입력해 주세요.`);
      input.focus();
      return;
    }
  }
  const profile = readBirthForm(form);
  const test = computeChart(profile, { ageGate: true });
  if (!test.ok) {
    toast(test.errors[0] || '입력값을 확인해 주세요.');
    return;
  }
  state.data.profile = profile;
  state.data.createdAt = state.data.createdAt || new Date().toISOString();
  save();
  syncCharts();
  /* 미리보기에서 「990원 상품 → 생년월일 → 바로 보기」로 들어온 경우에는 그 상품 리포트로 이어진다 */
  const next = nextProductFromHash();
  location.hash = next ? `#/product/${next.id}` : '#/free';
  setTimeout(() => toast(`${test.dayMaster.ko}일간 · ${test.summary}`, 3200), 200);
}

/* 한 폼에 두 사람(나·상대)이 들어 있는 궁합 입력 폼에서 prefix별로 읽는다 */
function readPrefixedBirthForm(form, prefix) {
  const fd = new FormData(form);
  const get = (base) => fd.get(prefix + base[0].toUpperCase() + base.slice(1));
  /* 시간을 비워 두면 '몰라요'와 같게 본다 — 시간 때문에 제출이 막히지 않게 */
  const timeUnknown = !!get('timeUnknown') || get('hour') === '' || get('hour') == null;
  return {
    calendar: form.dataset[`${prefix}Calendar`] || 'solar',
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: timeUnknown ? 12 : Number(get('hour')),
    minute: timeUnknown || get('minute') === '' || get('minute') == null ? 0 : Number(get('minute')),
    timeUnknown,
    gender: form.dataset[`${prefix}Gender`] || 'female',
    leap: !!get('leap'),
  };
}

/* 빈 칸이면 어느 사람·어느 칸인지 짚어 주고 그 칸으로 데려간다 (메인 폼과 같은 방식) */
function focusEmptyBirthFields(form, people) {
  for (const [prefix, who] of people) {
    for (const [base, label] of [['Year', '태어난 해'], ['Month', '태어난 월'], ['Day', '태어난 일']]) {
      const name = prefix ? prefix + base : base.toLowerCase();
      const input = form.querySelector(`input[name="${name}"]`);
      if (input && input.value.trim() === '') {
        toast(`${who} ${label}를 입력해 주세요.`);
        input.focus();
        return true;
      }
    }
  }
  return false;
}

function handleCompatSubmit(form) {
  if (focusEmptyBirthFields(form, [['me', '내'], ['partner', '상대방']])) return;
  const me = readPrefixedBirthForm(form, 'me');
  const meTest = computeChart(me, { ageGate: true });
  if (!meTest.ok) {
    toast(meTest.errors[0] || '내 생년월일을 다시 확인해 주세요.');
    return;
  }
  const partner = readPrefixedBirthForm(form, 'partner');
  const partnerTest = computeChart(partner);
  if (!partnerTest.ok) {
    toast(partnerTest.errors[0] || '상대 생년월일을 다시 확인해 주세요. 없는 날짜예요.');
    return;
  }
  state.data.profile = me;
  state.data.createdAt = state.data.createdAt || new Date().toISOString();
  state.data.partner = partner;
  state.data.partnerRelation = form.dataset.relation || 'none';
  save();
  syncCharts();
  state.compatStep = 'result';
  render();
  scrollPageTop();
  toast('궁합 결과가 열렸어요.');
}

function handlePartnerSubmit(form) {
  if (focusEmptyBirthFields(form, [['', '상대방']])) return;
  const profile = readBirthForm(form);
  const test = computeChart(profile);
  if (!test.ok) {
    toast(test.errors[0] || '입력값을 확인해 주세요.');
    return;
  }
  state.data.partner = profile;
  state.data.partnerRelation = form.dataset.relation || 'none';
  save();
  syncCharts();
  render();
  toast(location.hash.includes('/product/reunion') ? '재회운이 열렸어요.' : '궁합 맛보기가 열렸어요.');
}

function handleBiasSubmit(form) {
  const fd = new FormData(form);
  const name = String(fd.get('biasName') || '').trim().replace(/\s+/g, ' ');
  if (name.length > 10) {
    toast('이름은 10글자까지 넣을 수 있어요. 줄여서 다시 넣어 주세요.');
    return;
  }
  if (!name) {
    toast('최애 이름을 적어 주세요.');
    return;
  }
  if (focusEmptyBirthFields(form, [['me', '내'], ['bias', '최애']])) return;
  const me = readPrefixedBirthForm(form, 'me');
  const meTest = computeChart(me, { ageGate: true });
  if (!meTest.ok) {
    toast(meTest.errors[0] || '내 생년월일을 다시 확인해 주세요.');
    return;
  }
  const profile = readPrefixedBirthForm(form, 'bias');
  const test = computeChart(profile);
  if (!test.ok) {
    toast(test.errors[0] || '최애 생년월일을 다시 확인해 주세요. 없는 날짜예요.');
    return;
  }
  state.data.profile = me;
  state.data.createdAt = state.data.createdAt || new Date().toISOString();
  /* 최애는 궁합 상대(data.partner)와 별도 저장칸이라 서로 덮어쓰지 않는다 */
  state.data.bias = { name, profile };
  save();
  syncCharts();
  state.biasStep = 'result';
  render();
  scrollPageTop();
  toast(`${name}의 여섯 글자로 궁합을 계산했어요.`, 3200);
}

function handleReunionSubmit(form) {
  if (focusEmptyBirthFields(form, [['me', '내'], ['partner', '상대방']])) return;
  const me = readPrefixedBirthForm(form, 'me');
  const meTest = computeChart(me, { ageGate: true });
  if (!meTest.ok) {
    toast(meTest.errors[0] || '내 생년월일을 다시 확인해 주세요.');
    return;
  }
  const partner = readPrefixedBirthForm(form, 'partner');
  const partnerTest = computeChart(partner);
  if (!partnerTest.ok) {
    toast(partnerTest.errors[0] || '상대 생년월일을 다시 확인해 주세요. 없는 날짜예요.');
    return;
  }
  state.data.profile = me;
  state.data.createdAt = state.data.createdAt || new Date().toISOString();
  /* 상대는 1:1 사주 궁합과 같은 저장칸(data.partner)을 공유한다 */
  state.data.partner = partner;
  save();
  syncCharts();
  state.reunionStep = 'result';
  render();
  scrollPageTop();
  toast('재회운이 열렸어요.');
}

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  if (form.dataset.form === 'birth') handleBirthSubmit(form);
  if (form.dataset.form === 'partner') handlePartnerSubmit(form);
  if (form.dataset.form === 'compat') handleCompatSubmit(form);
  if (form.dataset.form === 'reunion') handleReunionSubmit(form);
  if (form.dataset.form === 'bias') handleBiasSubmit(form);
  if (form.dataset.form === 'play-charm') handlePlayCharmSubmit(form);
  if (form.dataset.form === 'play-receipt') handlePlayReceiptSubmit(form);
  if (form.dataset.form === 'play-love') handlePlayLoveSubmit(form);
  if (form.dataset.form === 'play-signal') handlePlaySignalSubmit(form);
  if (form.dataset.form === 'jp-charm') handleJpCharmSubmit(form);
  if (form.dataset.form === 'jp-chemistry') handleJpChemistrySubmit(form);
  if (form.dataset.form === 'jp-otaku') handleJpOtakuSubmit(form);
  if (form.dataset.form === 'jp-heavy-love') handleJpHeavyLoveSubmit(form);
});

/* 생년월일 칸 자동 이동 — 해 4자리·월/일/시/분 2자리를 채우면 다음 칸으로 */
document.addEventListener('input', (e) => {
  const t = e.target;
  const form = t.closest && t.closest('form[data-form="birth"], form[data-form="partner"], form[data-form="compat"], form[data-form="reunion"], form[data-form="bias"], form[data-form="play-signal"]');
  if (!form) return;
  const m = /^(me|partner|bias)?(Year|Month|Day|Hour|Minute)$/.exec(t.name || '');
  const plain = ['year', 'month', 'day', 'hour', 'minute'].includes(t.name);
  if (!m && !plain) return;
  const prefix = m ? (m[1] || '') : '';
  const order = [['Year', 4], ['Month', 2], ['Day', 2], ['Hour', 2], ['Minute', 2]];
  const cur = m ? m[2] : t.name[0].toUpperCase() + t.name.slice(1);
  const idx = order.findIndex(([name]) => name === cur);
  if (idx < 0 || idx === order.length - 1) return;
  if (String(t.value).length >= order[idx][1]) {
    const nextName = prefix ? prefix + order[idx + 1][0] : order[idx + 1][0].toLowerCase();
    const next = form.querySelector(`input[name="${nextName}"]`);
    if (next && !next.disabled) next.focus();
  }
});

document.addEventListener('change', (e) => {
  const t = e.target;
  const form = t.closest('form[data-form]');
  if (form && t.name === 'timeUnknown') {
    const on = t.checked;
    $$('input[name="hour"], input[name="minute"]', form).forEach((i) => {
      i.disabled = on;
      i.style.opacity = on ? '0.45' : '1';
    });
  }
  if (form && t.name === 'meTimeUnknown') {
    const on = t.checked;
    $$('input[name="meHour"], input[name="meMinute"]', form).forEach((i) => {
      i.disabled = on;
      i.style.opacity = on ? '0.45' : '1';
    });
  }
  if (form && t.name === 'partnerTimeUnknown') {
    const on = t.checked;
    $$('input[name="partnerHour"], input[name="partnerMinute"]', form).forEach((i) => {
      i.disabled = on;
      i.style.opacity = on ? '0.45' : '1';
    });
  }
  if (form && t.name === 'biasTimeUnknown') {
    const on = t.checked;
    $$('input[name="biasHour"], input[name="biasMinute"]', form).forEach((i) => {
      i.disabled = on;
      i.style.opacity = on ? '0.45' : '1';
    });
  }
  if (t.dataset && t.dataset.playToggle === 'birth') {
    const wrap = form ? form.querySelector('[data-play-birth]') : null;
    if (wrap) wrap.hidden = !t.checked;
  }
  if (t.dataset && t.dataset.action === 'agree') {
    state.agree[t.dataset.key] = t.checked;
    renderModal();
  }
  if (t.dataset && t.dataset.action === 'bead-agree') {
    state.beadAgree = t.checked;
    renderModal();
  }
  if (t.dataset && t.dataset.action === 'agree-all') {
    const v = t.checked;
    state.agree = { terms: v, privacy: v, refund: v };
    renderModal();
  }
});

/* ────────────────────────────────────────────
   리포트 이미지 저장 — 핸드폰은 사진첩(공유 시트), PC 는 PNG 파일
   ──────────────────────────────────────────── */
const IMAGE_TOAST = {
  shared: '이미지를 만들었어요. 공유 창에서 「이미지 저장」을 고르면 사진첩에 담깁니다.',
  downloaded: '리포트를 PNG 이미지로 저장했어요.',
  canceled: '이미지 저장을 취소했어요.',
};

async function saveReportImageFlow(btn) {
  if (state.savingImage) return;
  const root = $('#report-capture');
  if (!root) return;
  const title = ((root.querySelector('.rp-head h1, .result-head h1') || {}).textContent || '다락방 사주 리포트').trim();
  const baseName = `다락방 ${title}`;
  const meta = state.chart ? formatBirthLabel(state.chart) : '';
  const label = btn.textContent;
  state.savingImage = true;
  btn.setAttribute('aria-busy', 'true');
  btn.textContent = SAVING_LABEL;
  setTimeout(() => {
    if (state.savingImage) toast('리포트를 이미지로 담고 있어요…', 1600);
  }, 260);
  try {
    const res = await saveReportImages({ reportRoot: root, baseName, title, meta });
    if (res.mode === 'shared') toast(IMAGE_TOAST.shared, 3800);
    else if (res.mode === 'downloaded') toast(IMAGE_TOAST.downloaded, 3000);
    else if (res.mode === 'canceled') toast(IMAGE_TOAST.canceled, 2200);
    else openImagePreviewModal(res.images, title);
  } catch (err) {
    console.error('[report-image]', err);
    toast('이미지를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.', 3800);
  } finally {
    state.savingImage = false;
    btn.removeAttribute('aria-busy');
    btn.textContent = label;
  }
}

/** 공유가 막힌 환경의 안전망 — 만든 이미지를 보여 주고, 누를 때 공유 시트를 다시 연다 */
function openImagePreviewModal(images, title) {
  const modal = { type: 'report-image', images, title, files: null };
  openModal(modal);
  imagesToFiles(images)
    .then((files) => {
      if (state.modal && state.modal.type === 'report-image') state.modal.files = files;
    })
    .catch(() => {});
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (!t) {
    if (e.target.matches('.modal-backdrop')) closeModal();
    return;
  }
  const a = t.dataset.action;

  if (a === 'seg') {
    const seg = t.closest('.seg');
    const form = t.closest('form');
    if (!seg || !form) return;
    const key = seg.dataset.seg;
    if (['calendar', 'gender', 'relation', 'meCalendar', 'meGender', 'partnerCalendar', 'partnerGender', 'biasCalendar', 'biasGender'].includes(key)) form.dataset[key] = t.dataset.segValue;
    $$('button', seg).forEach((b) => b.classList.toggle('is-on', b === t));
    if (key === 'calendar' || key === 'meCalendar' || key === 'partnerCalendar' || key === 'biasCalendar') {
      const block = t.closest('[data-birth-block]') || form;
      const leapWrap = $('[data-leap-wrap]', block);
      if (leapWrap) leapWrap.style.display = t.dataset.segValue === 'lunar' ? '' : 'none';
    }
    return;
  }

  /* ── 1:1 궁합 상대 변경 — 입력/확인 화면으로 돌아가 다른 사람으로 다시 본다 ── */
  if (a === 'compat-change-partner') {
    state.compatStep = 'input';
    render();
    scrollPageTop();
    return;
  }

  /* ── 재회운 상대 변경 — 입력/확인 화면으로 돌아가 다른 사람으로 다시 본다 ── */
  if (a === 'reunion-change-partner') {
    state.reunionStep = 'input';
    render();
    scrollPageTop();
    return;
  }

  if (a === 'cancel-reunion-edit') {
    state.reunionStep = 'result';
    render();
    scrollPageTop();
    return;
  }

  /* ── 무료 놀이터 ─────────────────────────── */
  if (a === 'play-seg') {
    const group = t.closest('[data-playseg]');
    if (!group) return;
    $$('button', group).forEach((b) => b.classList.toggle('is-on', b === t));
    const hidden = group.querySelector('input[type="hidden"]');
    if (hidden) hidden.value = t.dataset.value;
    return;
  }

  if (a === 'play-save-image') {
    savePlayImage(t.dataset.kind);
    return;
  }

  if (a === 'jp-x-share') {
    openJpXShare(t.dataset.kind);
    return;
  }

  if (a === 'jp-save-image') {
    saveJpCard(t.dataset.kind);
    return;
  }

  if (a === 'jp-copy') {
    const kind = t.dataset.kind;
    copyText(`${jpCopyText(kind)}\n${jpPageUrl(kind)}`, '文面をコピーしました。Xに貼り付けてください。');
    return;
  }

  if (a === 'jp-reset') {
    const kind = t.dataset.kind;
    if (JP_ARCADE_KINDS.includes(kind)) {
      state.jp.play[kind] = kind === 'tarot'
        ? { result: null, pick: null, drawing: false }
        : { result: null, drawing: false };
      render();
      scrollPageTop();
      return;
    }
    const jpKind = kind === 'charm' ? 'charm' : kind === 'otaku' ? 'otaku' : kind === 'love' ? 'love' : 'chem';
    state.jp[jpKind] = { input: null, result: null };
    render();
    scrollPageTop();
    return;
  }

  if (a === 'jp-omikuji-draw') {
    jpDrawOmikuji();
    return;
  }

  if (a === 'jp-gacha-spin') {
    jpSpinGacha();
    return;
  }

  if (a === 'jp-tarot-pick') {
    jpPickTarot(Number(t.dataset.index));
    return;
  }

  if (a === 'play-kakao-share') {
    sharePlayToKakao(t.dataset.kind);
    return;
  }

  if (a === 'play-copy') {
    const kind = t.dataset.kind;
    const msg = kind === 'scenery'
        ? '풍경 공유 문구를 복사했어요.'
        : '결과를 복사했어요. 붙여넣기만 하면 돼요.';
    copyText(playCopyText(kind), msg);
    return;
  }

  if (a === 'play-share-x') {
    const kind = t.dataset.kind;
    openXShare(playCopyText(kind), playShareUrl(kind));
    return;
  }

  if (a === 'play-signal-reset') {
    state.play.signal.done = false;
    render();
    scrollPageTop();
    return;
  }

  if (a === 'htp-add') {
    const key = t.dataset.key;
    if (!HTP_BY_KEY[key]) return;
    const h = state.play.htp;
    if (h.items[key]) {
      h.selected = key;
      syncHtpPlayground();
      return;
    }
    const base = HTP_SPOT[key] || { x: 50, y: 50 };
    let x = base.x;
    let y = base.y;
    let guard = 0;
    while (Object.values(h.items).some((it) => Math.abs(it.x - x) < 7 && Math.abs(it.y - y) < 7) && guard < 12) {
      x = Math.max(8, Math.min(92, x + 6));
      y = Math.max(8, Math.min(92, y + 5));
      guard += 1;
    }
    h.items[key] = { x, y, size: 'mid' };
    const b = htpBounds('mid');
    h.items[key].x = Math.max(b.minX, Math.min(b.maxX, x));
    h.items[key].y = Math.max(b.minY, Math.min(b.maxY, y));
    h.selected = key;
    render();
    return;
  }

  if (a === 'htp-size') {
    const h = state.play.htp;
    const key = h.selected;
    if (!key || !h.items[key] || !HTP_WIDTH[t.dataset.size]) return;
    h.items[key].size = t.dataset.size;
    const b = htpBounds(t.dataset.size);
    h.items[key].x = Math.max(b.minX, Math.min(b.maxX, h.items[key].x));
    h.items[key].y = Math.max(b.minY, Math.min(b.maxY, h.items[key].y));
    const el = document.querySelector(`[data-htp-sticker][data-key="${key}"]`);
    if (el) {
      el.style.width = `${HTP_WIDTH[t.dataset.size]}%`;
      el.style.left = `${h.items[key].x}%`;
      el.style.top = `${h.items[key].y}%`;
    }
    syncHtpPlayground();
    return;
  }

  if (a === 'htp-move') {
    const h = state.play.htp;
    if (!h.selected || !h.items[h.selected]) return;
    const step = 3;
    const dir = t.dataset.dir;
    htpMoveBy(h.selected, dir === 'left' ? -step : dir === 'right' ? step : 0, dir === 'up' ? -step : dir === 'down' ? step : 0);
    return;
  }

  if (a === 'htp-remove') {
    const h = state.play.htp;
    if (!h.selected) return;
    delete h.items[h.selected];
    h.selected = null;
    render();
    return;
  }

  if (a === 'htp-reset') {
    state.play.htp = { items: {}, selected: null, done: false, result: null };
    render();
    scrollPageTop();
    toast('풍경을 비웠어요. 처음부터 다시 그려 보세요.');
    return;
  }

  if (a === 'htp-analyze') {
    const h = state.play.htp;
    const placed = Object.entries(h.items).map(([key, v]) => ({ key, x: v.x, y: v.y, size: v.size }));
    if (placed.length < 2) {
      toast('스티커를 두 개 이상 놓아 주세요.');
      return;
    }
    h.result = readScenery(placed);
    h.done = true;
    h.selected = null;
    render();
    scrollPageTop();
    return;
  }

  if (a === 'htp-back') {
    state.play.htp.done = false;
    state.play.htp.selected = null;
    render();
    scrollPageTop();
    return;
  }

  if (a === 'faq') {
    const i = Number(t.dataset.i);
    state.faqOpen = state.faqOpen === i ? -1 : i;
    const item = t.closest('.faq__item');
    const open = state.faqOpen === i;
    item.classList.toggle('is-open', open);
    return;
  }

  if (a === 'legal') {
    e.preventDefault();
    e.stopPropagation();
    const doc = { terms: TERMS, privacy: PRIVACY, refund: REFUND }[t.dataset.doc];
    if (doc) openModal({ type: 'legal', doc });
    return;
  }

  if (a === 'kb-escrow') {
    e.preventDefault();
    openKBEscrowMark();
    return;
  }

  if (a === 'open-beads') {
    if (preview.active) {
      toast(`${PREVIEW_BADGE}에서는 구슬 충전 창이 열리지 않아요. 상품 카드에서 결제 없이 바로 보실 수 있습니다.`, 3600);
      return;
    }
    const gate = paymentGate(null);
    if (gate) { toast(gate, 3600); return; }
    state.beadAgree = false;
    openModal({ type: 'beads', pack: 'bead-1' });
    return;
  }

  if (a === 'charge-shortage') {
    if (state.payBusy) return;
    const product = state.modal && state.modal.product;
    if (!product) return;
    const shortage = product.beads - state.data.beads;
    const pack = BEAD_PACKS.find((b) => b.beads >= shortage) || BEAD_PACKS[BEAD_PACKS.length - 1];
    state.beadAgree = false;
    openModal({ type: 'beads', pack: pack.id, returnProduct: product });
    return;
  }

  if (a === 'pick-pack') {
    state.modal.pack = t.dataset.pack;
    renderModal();
    return;
  }

  if (a === 'buy-beads') {
    if (preview.active) {
      toast(`${PREVIEW_BADGE}에서는 결제가 열리지 않아요.`, 3200);
      return;
    }
    if (state.payBusy) return;
    if (!state.beadAgree) { toast('약관에 동의해 주세요.'); return; }
    const gate = paymentGate(null);
    if (gate) { toast(gate, 3600); return; }
    const pack = BEAD_PACKS.find((b) => b.id === state.modal.pack) || BEAD_PACKS[0];
    const returnProduct = state.modal.returnProduct || null;
    // 구슬 충전도 같은 PG 어댑터를 탄다
    (async () => {
      state.payBusy = true;
      state.paySlow = false;
      const slowTimer = setTimeout(() => { state.paySlow = true; if (state.payState === 'processing') renderModal(); }, 60000);
      state.payState = 'processing';
      const fakeProduct = { id: 'beads', name: `${pack.label} 충전`, price: pack.price, beads: 0 };
      state.modal = { type: 'pay', product: fakeProduct, returnProduct };
      const picked = payMethodById(state.payMethod);
      const method = picked && picked.ready ? picked.id : DEFAULT_PAY_METHOD;
      state.payMethod = method;
      renderModal();
      const paymentId = newPaymentId('BDS');
      savePendingPayment({
        paymentId,
        kind: 'beads',
        packId: pack.id,
        beads: pack.beads,
        orderName: `${pack.label} 충전`,
        amount: pack.price,
        method,
        at: new Date().toISOString(),
      });
      const res = await requestPayment({
        paymentId,
        orderName: `${pack.label} 충전`,
        amount: pack.price,
        method,
        redirectUrl: paymentReturnUrl(),
      }).catch((e) => ({ ok: false, error: (e && e.message) || '결제 중 오류가 발생했습니다.' }));
      clearTimeout(slowTimer);
      state.payBusy = false;
      clearPendingPayment();
      if (!res.ok) {
        state.payState = 'error';
        state.payError = res.error;
        renderModal();
        return;
      }
      const order = {
        id: res.paymentId, txId: res.txId, productId: 'beads', name: `${pack.label} 충전`,
        amount: res.amount, method: res.methodLabel, mode: res.mode, at: res.approvedAt,
      };
      if (!state.data.orders.some((o) => o.id === order.id)) {
        state.data.orders.unshift(order);
        state.data.beadLots = addLot(migrateLots(state.data), { id: order.id, at: order.at, beads: pack.beads, amount: order.amount });
        state.data.beads = lotsTotal(state.data.beadLots);
      }
      if (finishPayment(order, 'beads')) {
        render();
        toast(`${pack.label} 충전 완료 · 보유 ${state.data.beads}구슬`);
      }
    })();
    return;
  }

  if (a === 'open-pay') {
    const product = productById(t.dataset.pid);
    if (!product) return;
    /* 미리보기 — 결제 대신 그 상품을 바로 연다 (생년월일이 없으면 입력을 거쳐 바로 이어진다) */
    if (preview.active) {
      const href = productHref(product.id);
      if (location.hash === href) render();
      else location.hash = href;
      return;
    }
    if (isUnlocked(product.id)) {
      toast('이미 열려 있는 리포트예요.');
      return;
    }
    const gate = paymentGate(product);
    if (gate) {
      if (product.id === 'jami' && state.data.profile && state.data.profile.timeUnknown) {
        openModal({
          type: 'confirm',
          title: '태어난 시간이 있어야 풀이할 수 있어요',
          message: '자미두수 심층은 태어난 시간으로 명반을 세우는 운세예요. 시간을 모른 채 결제하면 풀이를 받을 수 없어서, 결제·구슬 사용을 막아 뒀어요. 내 정보에서 태어난 시간을 입력하면 바로 열 수 있어요.',
          yes: '태어난 시간 입력하기',
          goInput: true,
        });
      } else {
        toast(gate, 3600);
      }
      return;
    }
    state.agree = { terms: false, privacy: false, refund: false };
    state.payState = 'idle';
    openModal({ type: 'pay', product });
    return;
  }

  if (a === 'pay-method') {
    const m = payMethodById(t.dataset.method);
    if (!m) return;
    if (!m.ready) {
      toast(`${m.label}는 지금 PG 심사 중이에요. 토스페이나 신용·체크카드로 결제해 주세요.`);
      return;
    }
    state.payMethod = m.id;
    renderModal();
    return;
  }

  if (a === 'submit-pay') {
    if (preview.active) {
      toast(`${PREVIEW_BADGE}에서는 결제가 열리지 않아요.`, 3200);
      return;
    }
    if (!(state.agree.terms && state.agree.privacy && state.agree.refund)) {
      toast('약관에 모두 동의해 주세요.');
      return;
    }
    if (!state.modal || state.modal.type !== 'pay') return;
    runPayment(state.modal.product);
    return;
  }

  if (a === 'retry-pay') {
    state.payState = 'idle';
    renderModal();
    return;
  }

  if (a === 'pay-beads') {
    payWithBeads(state.modal.product);
    return;
  }

  if (a === 'close-and-open') {
    const pid = state.modal.product.id;
    const returnProduct = state.modal.returnProduct;
    closeModal();
    if (pid === 'beads') {
      render();
      toast('구슬이 충전됐어요.');
      if (returnProduct) {
        state.agree = { terms: false, privacy: false, refund: false };
        state.payState = 'idle';
        openModal({ type: 'pay', product: returnProduct });
      }
      return;
    }
    if (location.hash === `#/product/${pid}`) render();
    else location.hash = `#/product/${pid}`;
    setTimeout(() => {
      const el = document.getElementById('sec-personality') || document.querySelector('.sheet');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 260);
    return;
  }

  if (a === 'close-modal') {
    closeModal();
    return;
  }

  if (a === 'edit-bias') {
    state.biasStep = 'input';
    render();
    scrollPageTop();
    return;
  }

  if (a === 'cancel-bias-edit') {
    state.biasStep = 'result';
    render();
    scrollPageTop();
    return;
  }

  if (a === 'clear-all') {
    openModal({
      type: 'confirm',
      title: '기록을 지울까요?',
      subtitle: '이 브라우저에 저장된 모든 것',
      message: '생년월일시, 상대방 정보, 주문 내역, 보유 구슬이 모두 삭제됩니다. 삭제된 기록은 복구할 수 없습니다.',
      yes: '모두 지우기',
    });
    return;
  }

  if (a === 'confirm-yes') {
    if (state.modal && state.modal.goInput) {
      closeModal();
      location.hash = '#/input';
      return;
    }
    localStorage.removeItem(STORE_KEY);
    lastSavedRaw = null;
    state.data = { ...DEFAULT_DATA, orders: [], unlocks: {}, beadLots: [] };
    state.chart = null;
    state.jami = null;
    state.partnerChart = null;
    state.biasChart = null;
    state.biasStep = 'input';
    state.compatStep = 'input';
    state.reunionStep = 'input';
    closeModal();
    render();
    toast('기록을 모두 지웠어요.');
    return;
  }

  if (a === 'save-image') {
    saveReportImageFlow(t);
    return;
  }

  if (a === 'save-image-share') {
    const files = state.modal && state.modal.files;
    if (!files || !files.length) {
      toast('이미지를 준비하고 있어요. 잠시 뒤 다시 눌러 주세요.', 2400);
      return;
    }
    shareFiles(files, state.modal.title || '다락방 사주 리포트').then((r) => {
      if (r === 'shared') toast(IMAGE_TOAST.shared, 3600);
      else if (r === 'canceled') toast(IMAGE_TOAST.canceled, 2000);
      else toast('공유 창을 열 수 없어요. 위 이미지를 길게 눌러 사진에 저장해 주세요.', 3800);
    });
    return;
  }

  if (a === 'save-image-download') {
    downloadImages((state.modal && state.modal.images) || []);
    toast(IMAGE_TOAST.downloaded, 2600);
    return;
  }
});

/* ────────────────────────────────────────────
   JPプレイグラウンド (#/jp) — 推し活のための無料占い
     01 私の魅力星（モテ殺）診断 #/jp/charm
     02 推しとの相性診断    #/jp/chemistry
     03 推し活タイプ診断    #/jp/otaku
     04 重め恋愛アニマル診断 #/jp/heavy-love
   결제·서버 없음 — 계산은 engine/jp.js, 문장은 content/jp.js
   결과 카드는 값만으로 1080×1350 캔버스(jp-card-image.js)에 직접 그린다.
   이 블록 안에는 990원·결제·구슬·업셀 링크를 두지 않는다.
   ──────────────────────────────────────────── */

const JP_GAMES = [
  {
    no: '01',
    href: '#/jp/charm',
    art: 'snake',
    tag: 'モテ × 魅力星',
    title: '私の魅力星（モテ殺）診断',
    desc: '韓国で知らない人はいない定番占い。生年月日だけで、モテ星・沼らせ星が原局のどこに座っているかまで。',
    more: '魅力星を見る',
  },
  {
    no: '02',
    href: '#/jp/chemistry',
    art: 'jani',
    tag: '推し × わたし',
    title: '推しとの相性診断',
    desc: '生年月日だけで、推しとの相性温度とレア度を。推しが落ちるポイント、気をつける距離感まで。',
    more: '占ってみる',
  },
  {
    no: '03',
    href: '#/jp/otaku',
    art: 'monkey',
    tag: '推し活タイプ',
    title: '推し活タイプ診断',
    desc: '四柱推命と3つの質問で、あなたの推し活を16タイプに。財布の危険度つきの取扱説明書。',
    more: '診断する',
  },
  {
    no: '04',
    href: '#/jp/heavy-love',
    art: 'rabbit',
    tag: '重め恋愛 × 12動物',
    title: '重め恋愛アニマル診断',
    desc: '生年月日だけで、あなたの「愛の重さ」を12の動物タイプに。表と裏のギャップ、重めの癖まで。',
    more: '重さを診断する',
  },
];

function jpGameCardHTML(g) {
  return `
    <a class="jp-card" href="${g.href}">
      <span class="jp-card__no">PLAY ${g.no}</span>
      <span class="jp-card__art"><img src="${zodiacImage(g.art)}" alt="" loading="lazy" decoding="async" /></span>
      <span class="jp-card__tag">${esc(g.tag)}</span>
      <b class="jp-card__title">${esc(g.title)}</b>
      <span class="jp-card__desc">${esc(g.desc)}</span>
      <span class="jp-card__more">${esc(g.more)} <i>→</i></span>
    </a>`;
}

function jpFollowHTML() {
  return `<div class="jp-follow">
      <p><b>X: @3F_Zanie</b> — 新しい占いと、推し活のひとことを。<br />フォローすると、次の診断が届きます。</p>
      <a class="btn btn--ghost btn--sm" href="https://x.com/3F_Zanie" target="_blank" rel="noopener">@3F_Zanieをフォロー</a>
    </div>`;
}

/* JP 허브 히어로 오른쪽 위 — 한국 메인(.jani-wrap 위)과 같은 오락 자니.
   한국 메인(#/ → #/play)과 똑같이, 누르면 같은 페이지 스크롤이 아니라
   오락실 전용 화면(#/jp/play)으로 페이지가 바뀐다. 스크롤 핸들러는 두지 않는다. */
function jpArcadeHTML() {
  return `<a class="jani-arcade jani-arcade--jp" href="#/jp/play" aria-label="${esc(JP_COPY.hub.arcadeLabel)}">
            <span class="jani-arcade__halo" aria-hidden="true"></span>
            <img src="${CH_ARCADE}" alt="" loading="eager" decoding="async" />
            <span class="jani-arcade__badge">${esc(JP_COPY.hub.arcadeBadge)}</span>
          </a>`;
}

function jpHubView() {
  return `
    <section class="result-page play-page jp-page">
      <div class="wrap-narrow">
        <div class="jp-hero">
          ${jpArcadeHTML()}
          <span class="jp-hero__badge">${esc(JP_COPY.hub.kicker)}</span>
          <h1>${JP_COPY.hub.title.replace('、', '、<br class="jp-br" />')}</h1>
          <p>${esc(JP_COPY.hub.lead)}</p>
          <div class="jp-chips">${JP_COPY.hub.chips.map((c, i) => `<span class="chip${i === 0 ? ' chip--accent' : ''}">${esc(c)}</span>`).join('')}</div>
        </div>
        <div class="jp-grid jp-grid--four" id="jp-games">${JP_GAMES.map(jpGameCardHTML).join('')}</div>
        ${jpFollowHTML()}
        <p class="jp-note">${esc(JP_COPY.hub.note)}</p>
      </div>
    </section>`;
}

/* ── JP 무료 오락실 3종 (#/jp/play · #/jp/play/omikuji · #/jp/play/gacha · #/jp/play/tarot) ──
   #/jp 히어로 우상단의 오락 자니가 #/jp/play 로 넘어온다. 여기서부터는 사주 3종(#/jp)과
   완전히 분리된 아케이드 — 생년월일 없이 버튼·카드 선택만으로 노는 무료 놀이 3종. */
const JP_ARCADE_KINDS = ['omikuji', 'gacha', 'tarot'];

const JP_ARCADE = [
  {
    no: '01',
    path: '#/jp/play/omikuji',
    emoji: '⛩️',
    tag: 'OMIKUJI · TODAY',
    title: 'ジャニのおみくじ',
    desc: '箱をふって、今日の一枚。総合運・推し活運・恋愛運・金運と、ラッキーカラーとラッキーアイテムまで。',
    more: 'おみくじを引く',
  },
  {
    no: '02',
    path: '#/jp/play/gacha',
    emoji: '🎰',
    tag: 'GACHA · TODAY',
    title: '今日の推し活ガチャ',
    desc: 'SSRからRまでの運だめし。チケット運、グッズ運、供給運、そして今日やるといい推し活アクション。',
    more: 'ガチャを回す',
  },
  {
    no: '03',
    path: '#/jp/play/tarot',
    emoji: '🔮',
    tag: 'TAROT · 1 MIN',
    title: '今日の1分ジャニタロット',
    titleLines: ['今日の1分', 'ジャニタロット'],
    desc: '伏せた5枚から、直感で1枚。大アルカナ22枚が、今日の過ごし方と気をつけることを教えてくれます。',
    more: 'カードを選ぶ',
  },
];

function jpArcadeCardHTML(g) {
  const title = (g.titleLines || [g.title]).map((line) => esc(line)).join('<br />');
  return `
    <a class="jp-card jp-card--arcade" href="${g.path}">
      <span class="jp-card__no">PLAY ${g.no}</span>
      <span class="jp-card__art jp-card__art--emoji" aria-hidden="true">${g.emoji}</span>
      <span class="jp-card__tag">${esc(g.tag)}</span>
      <b class="jp-card__title">${title}</b>
      <span class="jp-card__desc">${esc(g.desc)}</span>
      <span class="jp-card__more">${esc(g.more)} <i>→</i></span>
    </a>`;
}

/* JP 오락실 전용 화면 (#/jp/play) — 무료 아케이드 3종 허브.
   위에 「← トップへ」(#/jp) · 가운데 屋根裏部屋の無料遊び場 타이틀 · 아래 3종 놀이 카드. */
function jpPlayHubView() {
  const c = JP_PLAY_COPY.hub;
  return `
    <section class="result-page play-page jp-page jp-arcade-page">
      <div class="wrap-narrow">
        <a class="jp-play-back" href="#/jp">${esc(c.backTop)}</a>
        <div class="jp-hero jp-hero--play">
          <span class="jp-hero__badge">${esc(c.badge)}</span>
          <h1>${esc(c.title)}</h1>
          <p>${esc(c.lead)}</p>
          <div class="jp-chips">${c.chips.map((x, i) => `<span class="chip${i === 0 ? ' chip--accent' : ''}">${esc(x)}</span>`).join('')}</div>
        </div>
        <div class="jp-grid jp-grid--arcade" id="jp-games">${JP_ARCADE.map(jpArcadeCardHTML).join('')}</div>
        ${jpFollowHTML()}
        <p class="jp-note">${esc(c.note)}</p>
        <div class="jp-back"><a href="#/jp">${esc(c.backTop)}</a><span>${esc(c.footNote)}</span></div>
      </div>
    </section>`;
}

/* ── 공통 무대 · 결과 껍데기 ── */
function jpArcadeHeadHTML(badge, title, lead) {
  return `<div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">${esc(badge)}</span><span class="chip">無料</span></div>
            <h1>${esc(title)}</h1>
            <p>${esc(lead)}</p>
          </div>
        </div>`;
}

function jpFortuneRowsHTML(fortunes) {
  return fortunes.map((f) => `
      <div class="jp-fortune">
        <div class="jp-fortune__head"><span>${esc(f.label)}</span><b class="jp-stars" aria-label="5つ中${f.stars}">${f.starsText}</b></div>
        <p>${esc(f.line)}</p>
      </div>`).join('');
}

/* ── 01 ジャニのおみくじ ── */
function jpOmikujiStageHTML() {
  const c = JP_PLAY_COPY.omikuji;
  return `<div class="jp-arcade-stage">
      <div class="jp-omikuji-box" id="jp-omikuji-box" aria-hidden="true">
        <span class="jp-omikuji-box__sticks"><i></i><i></i><i></i><i></i><i></i></span>
        <span class="jp-omikuji-box__body">
          <span class="jp-omikuji-box__label">${esc(c.boxLabel)}</span>
          <span class="jp-omikuji-box__sub">${esc(c.boxSub)}</span>
        </span>
      </div>
      <button class="btn btn--primary btn--block jp-submit" type="button" data-action="jp-omikuji-draw">${esc(c.draw)} <span style="opacity:.6">→</span></button>
      <p class="jp-form__note"><span>${esc(c.note)}</span></p>
    </div>`;
}

function jpOmikujiResultHTML(r) {
  const c = JP_PLAY_COPY.omikuji;
  return `
    <div class="sheet jp-result jp-omikuji-result" id="jp-result">
      <div class="jp-omikuji-head">
        <span class="jp-omikuji-date">${esc(r.dateLabel)} の運勢</span>
        <span class="jp-rank${r.rank.tier === 'high' ? ' is-top' : ''}"><b>${esc(r.rank.label)}</b><i>${esc(r.rank.read)}</i></span>
        <p class="jp-omikuji-line">${esc(r.rank.line)}</p>
      </div>
      <div class="jp-fortunes">${jpFortuneRowsHTML(r.fortunes)}</div>
      <div class="jp-lucky">
        <div class="jp-lucky__row">
          <span class="jp-lucky__k">${esc(c.luckyColor)}</span>
          <span class="jp-lucky__v"><i class="jp-swatch" style="background:${esc(r.lucky.color.hex)}"></i>${esc(r.lucky.color.name)}</span>
          <p>${esc(r.lucky.color.line)}</p>
        </div>
        <div class="jp-lucky__row">
          <span class="jp-lucky__k">${esc(c.luckyItem)}</span>
          <span class="jp-lucky__v">${esc(r.lucky.item.name)}</span>
          <p>${esc(r.lucky.item.line)}</p>
        </div>
      </div>
      <div class="jp-box jp-box--calm"><span class="jp-box__k">${esc(c.adviceK)}</span><p>${esc(r.advice)}</p></div>
      ${jpShareRow('omikuji')}
    </div>`;
}

function jpOmikujiView() {
  const c = JP_PLAY_COPY.omikuji;
  const s = state.jp.play.omikuji;
  return `
    <section class="result-page play-page jp-page jp-arcade-page">
      <div class="wrap-narrow">
        ${jpArcadeHeadHTML(c.badge, c.title, c.lead)}
        ${s.result ? jpOmikujiResultHTML(s.result) : jpOmikujiStageHTML()}
        ${jpBackHTML('omikuji', !!s.result)}
        <p class="jp-note">${esc(JP_PLAY_COPY.common.disclaimer)}</p>
      </div>
    </section>`;
}

/* ── 02 今日の推し活ガチャ ── */
function jpGachaStageHTML() {
  const c = JP_PLAY_COPY.gacha;
  return `<div class="jp-arcade-stage">
      <div class="jp-gacha-machine" id="jp-gacha-machine" aria-hidden="true">
        <span class="jp-gacha-dome">
          <i class="jp-gacha-ball jp-gacha-ball--ssr">SSR</i>
          <i class="jp-gacha-ball jp-gacha-ball--sr">SR</i>
          <i class="jp-gacha-ball">R</i>
          <i class="jp-gacha-ball">R</i>
          <i class="jp-gacha-ball">R</i>
        </span>
        <span class="jp-gacha-body">
          <i class="jp-gacha-knob"></i>
          <i class="jp-gacha-out"></i>
        </span>
      </div>
      <button class="btn btn--primary btn--block jp-submit" type="button" data-action="jp-gacha-spin">${esc(c.spin)} <span style="opacity:.6">→</span></button>
      <p class="jp-form__note"><span>${esc(c.rates)}</span></p>
    </div>`;
}

function jpGachaResultHTML(r) {
  const c = JP_PLAY_COPY.gacha;
  return `
    <div class="sheet jp-result jp-gacha-result" id="jp-result">
      <div class="jp-grade-head jp-grade-head--${esc(r.grade.key)}">
        <span class="jp-grade"><b>${esc(r.grade.label)}</b><i>${jpStars(r.grade.stars)}</i></span>
        <div class="jp-grade-head__text">
          <span class="jp-grade-head__kicker">${esc(r.dateLabel)} · ${esc(c.resultKicker)}</span>
          <div class="jp-grade-head__name">「${esc(r.grade.name)}」</div>
          <p class="jp-grade-head__line">${esc(r.grade.line)}</p>
        </div>
      </div>
      <div class="jp-prize"><span>${esc(c.prizeK)}</span><b>${esc(r.prize)}</b></div>
      <div class="jp-fortunes">${jpFortuneRowsHTML(r.fortunes)}</div>
      <div class="jp-box"><span class="jp-box__k">${esc(c.actionK)}</span><p>${esc(r.action)}</p></div>
      <p class="jp-share-note">${esc(c.rates)}</p>
      ${jpShareRow('gacha')}
    </div>`;
}

function jpGachaView() {
  const c = JP_PLAY_COPY.gacha;
  const s = state.jp.play.gacha;
  return `
    <section class="result-page play-page jp-page jp-arcade-page">
      <div class="wrap-narrow">
        ${jpArcadeHeadHTML(c.badge, c.title, c.lead)}
        ${s.result ? jpGachaResultHTML(s.result) : jpGachaStageHTML()}
        ${jpBackHTML('gacha', !!s.result)}
        <p class="jp-note">${esc(JP_PLAY_COPY.common.disclaimer)}</p>
      </div>
    </section>`;
}

/* ── 03 今日の1分ジャニタロット ── */
function jpTarotStageHTML() {
  const c = JP_PLAY_COPY.tarot;
  const cards = Array.from({ length: TAROT_PICK_COUNT }, (_, i) => `
        <button class="jp-tarot-card" type="button" data-action="jp-tarot-pick" data-index="${i}" aria-label="カード ${i + 1} を選ぶ">
          <span class="jp-tarot-card__inner">
            <span class="jp-tarot-card__back"><i>✦</i></span>
            <span class="jp-tarot-card__front"><i>✦</i></span>
          </span>
        </button>`).join('');
  return `<div class="jp-arcade-stage jp-tarot-stage">
      <p class="jp-tarot-pick">${esc(c.pick)}</p>
      <div class="jp-tarot-row" id="jp-tarot-row">${cards}</div>
      <p class="jp-form__note"><span>${esc(c.note)}</span></p>
    </div>`;
}

function jpTarotResultHTML(r) {
  const c = JP_PLAY_COPY.tarot;
  const readings = r.readings.map((x) => `
      <div class="jp-point">
        <span class="jp-point__k">${esc(x.label)}</span>
        <p>${esc(x.text)}</p>
      </div>`).join('');
  return `
    <div class="sheet jp-result jp-tarot-result" id="jp-result">
      <div class="jp-tarot-head">
        <div class="jp-tarot-face">
          <span class="jp-tarot-face__no">${esc(r.card.num)}</span>
          <b class="jp-tarot-face__name">${esc(r.card.name)}</b>
          <span class="jp-tarot-face__en">${esc(r.card.en)}</span>
          <span class="jp-tarot-face__kw">${esc(r.card.keyword)}</span>
        </div>
        <div class="jp-tarot-head__text">
          <span class="jp-tarot-head__kicker">${esc(r.dateLabel)} · ${esc(c.resultKicker)}</span>
          <div class="jp-tarot-head__title">${esc(r.card.name)}</div>
          <p class="jp-tarot-head__msg">${esc(r.message)}</p>
        </div>
      </div>
      <div class="jp-points">${readings}</div>
      <div class="jp-lucky">
        <div class="jp-lucky__row">
          <span class="jp-lucky__k">${esc(c.luckyColor)}</span>
          <span class="jp-lucky__v">${esc(r.lucky.color)}</span>
        </div>
        <div class="jp-lucky__row">
          <span class="jp-lucky__k">${esc(c.luckyItem)}</span>
          <span class="jp-lucky__v">${esc(r.lucky.item)}</span>
        </div>
        <div class="jp-lucky__row">
          <span class="jp-lucky__k">${esc(c.luckyPoint)}</span>
          <span class="jp-lucky__v">${esc(r.lucky.point)}</span>
        </div>
      </div>
      ${jpShareRow('tarot')}
    </div>`;
}

function jpTarotView() {
  const c = JP_PLAY_COPY.tarot;
  const s = state.jp.play.tarot;
  return `
    <section class="result-page play-page jp-page jp-arcade-page">
      <div class="wrap-narrow">
        ${jpArcadeHeadHTML(c.badge, c.title, c.lead)}
        ${s.result ? jpTarotResultHTML(s.result) : jpTarotStageHTML()}
        ${jpBackHTML('tarot', !!s.result)}
        <p class="jp-note">${esc(JP_PLAY_COPY.common.disclaimer)}</p>
      </div>
    </section>`;
}

/* JP 각 놀이 아래 — 사주 3종은 「← 推し活占いへ」(#/jp), 오락실 3종은 「← 遊び場へ」(#/jp/play).
   결과가 있으면 같은 자리에서 한 번 더. */
function jpBackHTML(kind, hasResult) {
  const arcade = JP_ARCADE_KINDS.includes(kind);
  const again = { omikuji: JP_PLAY_COPY.omikuji.again, gacha: JP_PLAY_COPY.gacha.again, tarot: JP_PLAY_COPY.tarot.again }[kind] || JP_COPY.common.again;
  const href = arcade ? '#/jp/play' : '#/jp';
  const label = arcade ? JP_PLAY_COPY.common.backPlay : JP_COPY.common.backSaju;
  return `<div class="jp-back">
          <a href="${href}">${esc(label)}</a>
          ${hasResult ? `<button class="link-quiet" type="button" data-action="jp-reset" data-kind="${kind}">${esc(again)}</button>` : `<a href="#/jp">${esc(JP_COPY.common.backTop)}</a>`}
        </div>`;
}

/* ── 입력 공통 ── */
function jpDateBlockHTML(prefix, label, { withName = false, sub = '三柱（生まれた時間なし）' } = {}) {
  return `
    <div class="jp-field-block">
      <div class="jp-block-title"><b>${esc(label)}</b><span>${esc(sub)}</span></div>
      ${withName ? `<div class="field jp-name-field">
        <label>${esc(JP_COPY.chem.oshiNameLabel)}</label>
        <input type="text" name="oshiName" maxlength="20" placeholder="${esc(JP_COPY.chem.oshiNamePlaceholder)}" autocomplete="off" />
      </div>` : ''}
      <div class="jp-date" style="margin-top:${withName ? '10px' : '0'}">
        <div class="field"><label>年</label><input type="number" name="${prefix}Year" min="1900" max="2049" placeholder="1995" inputmode="numeric" /></div>
        <div class="field"><label>月</label><input type="number" name="${prefix}Month" min="1" max="12" placeholder="1" inputmode="numeric" /></div>
        <div class="field"><label>日</label><input type="number" name="${prefix}Day" min="1" max="31" placeholder="1" inputmode="numeric" /></div>
      </div>
    </div>`;
}

function jpPersonHTML(p) {
  return `<div class="jp-person">
      <div class="jp-person__head">
        <span class="jp-person__name">${esc(p.label)}</span>
        <span class="jp-person__birth">${esc(p.birth)}</span>
      </div>
      <div class="jp-ming">
        ${p.pillars.map((x) => `<div class="jp-ming__cell${x.key === 'day' ? ' jp-ming__cell--day' : ''}">
          <span class="jp-ming__label">${esc(x.label)}</span>
          <span class="jp-ming__chars">${esc(x.ganji)}</span>
          <span class="jp-ming__animal">${esc(x.animal)}</span>
        </div>`).join('')}
      </div>
    </div>`;
}

function jpShareRow(kind) {
  return `<div class="jp-share">
      <button class="btn btn--ghost btn--sm" type="button" data-action="jp-x-share" data-kind="${kind}">Xでシェア</button>
      <button class="btn btn--primary btn--sm" type="button" data-action="jp-save-image" data-kind="${kind}">画像を保存</button>
      <button class="btn btn--quiet btn--sm" type="button" data-action="jp-copy" data-kind="${kind}">文面をコピー</button>
    </div>
    <a class="jp-follow-btn" href="https://x.com/3F_Zanie" target="_blank" rel="noopener">𝕏 <b>@3F_Zanie</b> をフォロー</a>
    <p class="jp-share-note">画像の下には <b>@3F_Zanie</b> と「3階の屋根裏部屋の占い」が入ります。</p>`;
}

/* ── 01 魅力星（モテ殺）診断 ── */
function jpCharmFormHTML() {
  const c = JP_COPY.charm;
  return `<div class="sheet jp-form">
      <div class="sheet__head">
        <div><div class="sheet__kicker">CHARM · 魅力星</div><div class="sheet__title">${esc(c.formTitle)}</div></div>
        <div class="sheet__stamp">モテ<br />判定</div>
      </div>
      <form data-form="jp-charm">
        ${jpDateBlockHTML('me', c.meLabel, { sub: '年・月・日' })}
        <div class="jp-field-block">
          <div class="jp-block-title"><b>${esc(c.timeLabel)}</b><span>わからなければ不明のまま</span></div>
          <div class="jp-date jp-date--time">
            <div class="field"><label>${esc(c.hour)}</label><input type="number" name="meHour" min="0" max="23" value="12" placeholder="0〜23" inputmode="numeric" /></div>
            <div class="field"><label>${esc(c.minute)}</label><input type="number" name="meMinute" min="0" max="59" value="0" inputmode="numeric" /></div>
          </div>
          <label class="toggle-line jp-time-unknown"><input type="checkbox" name="meTimeUnknown" checked /> ${esc(c.timeUnknown)}</label>
        </div>
        <button class="btn btn--primary btn--block jp-submit" type="submit">${esc(c.submit)} <span style="opacity:.6">→</span></button>
        <div class="jp-form__note"><span>${esc(c.formNote)}</span></div>
      </form>
    </div>`;
}

/* JP 魅力星の結果 — 韓国本陣 #/play/charm と同じ構図（原局4柱カード → 魅力温度リング →
   核心4星2×2カード → JANI'S READING）を、日本語の文だけ差し替えてそのまま使う。
   990円・決済の箱は置かず、共有・フォローだけを持つ。 */
function jpCharmResultHTML(r) {
  const c = JP_COPY.charm;
  const salByPillar = {};
  for (const it of r.core) {
    for (const w of it.where) (salByPillar[w.key] = salByPillar[w.key] || []).push(it.chip);
  }
  const pillars = r.pillars.map((p) => `
      <div class="play-ming__cell${p.key === 'day' ? ' play-ming__cell--day' : ''}">
        <span class="play-ming__label">${esc(p.cellLabel)}</span>
        <span class="play-ming__chars">${esc(p.stem)}<b>${esc(p.branch)}</b></span>
        <span class="play-ming__animal">${esc(p.read)}</span>
        <span class="play-ming__sals">${(salByPillar[p.key] || []).map((n) => `<i>${esc(n)}</i>`).join('') || '<em>—</em>'}</span>
      </div>`).join('');

  const cards = r.core.map((it) => `
      <div class="sal-card${it.found ? ' is-on' : ''}">
        <div class="sal-card__top">
          <span class="sal-card__name">${esc(it.name)}${it.found ? `<em>${esc(it.where.map((w) => w.short).join('·'))}</em>` : ''}</span>
          <span class="sal-card__badge">${it.found ? esc(c.found) : esc(c.none)}</span>
        </div>
        <p class="${it.found ? '' : 'sal-card__none'}">${esc(it.found ? it.short : it.noneShort)}</p>
      </div>`).join('');

  return `
    <div class="sheet" id="jp-result">
      <div class="sheet__head">
        <div>
          <div class="sheet__kicker">CHARM · 魅力星</div>
          <div class="sheet__title">${esc(r.dayStemHan)}日干の原局<small>${esc(r.pillars.map((p) => p.cellLabel).join(' · '))} · 日干 ${esc(r.dayOhaeng)}</small></div>
        </div>
        <div class="sheet__stamp">${r.count}個<br />魅力</div>
      </div>
      <div class="play-ming">${pillars}</div>
      <div class="play-score">
        <div class="score-ring" style="--p:${r.score}%"><span>${r.score}</span></div>
        <div class="play-score__text"><b>魅力温度 · ${esc(r.scoreLabel)}</b><p>${esc(r.appeal)}</p></div>
      </div>
      <div class="sal-grid sal-grid--core">${cards}</div>
      <div class="play-verdict">
        <span class="play-verdict__jani"><img src="${CH_AVATAR}" alt="" /></span>
        <div><span>JANI'S READING</span><b>${esc(r.headline)}</b></div>
      </div>
      ${jpShareRow('charm')}
    </div>`;
}

function jpCharmView() {
  const r = state.jp.charm.result;
  return `
    <section class="result-page play-page jp-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">JP PLAYGROUND · 01</span><span class="chip">${r ? esc(r.birth) : '無料'}</span></div>
            <h1>${esc(JP_COPY.charm.title)}</h1>
            <p>${esc(JP_COPY.charm.lead)}</p>
          </div>
        </div>
        ${r ? jpCharmResultHTML(r) : jpCharmFormHTML()}
        ${jpBackHTML('charm', !!r)}
        <p class="jp-note">${esc(JP_COPY.common.disclaimer)}</p>
      </div>
    </section>`;
}

/* ── 02 推しとの相性診断 ── */
function jpChemistryFormHTML() {
  return `<div class="sheet jp-form">
      <div class="sheet__head">
        <div><div class="sheet__kicker">CHEMISTRY · 相性診断</div><div class="sheet__title">${esc(JP_COPY.chem.formTitle)}</div></div>
        <div class="sheet__stamp">相性<br />占い</div>
      </div>
      <form data-form="jp-chemistry">
        ${jpDateBlockHTML('me', JP_COPY.chem.meLabel)}
        ${jpDateBlockHTML('oshi', JP_COPY.chem.oshiLabel, { withName: true })}
        <button class="btn btn--primary btn--block jp-submit" type="submit">${esc(JP_COPY.chem.submit)} <span style="opacity:.6">→</span></button>
        <div class="jp-form__note"><span>${esc(JP_COPY.chem.formNote)}</span></div>
      </form>
    </div>`;
}

function jpChemistryResultHTML(r) {
  const points = r.points.map((p) => `
      <div class="jp-point">
        <span class="jp-point__k">${esc(p.label)}</span>
        <p>${esc(p.value)}</p>
      </div>`).join('');
  return `
    <div class="sheet jp-result" id="jp-result">
      <div class="jp-score-head">
        <div class="score-ring" style="--p:${r.score}%"><span>${r.score}</span></div>
        <div class="jp-score-head__text">
          <div class="jp-score-head__kicker">${esc(JP_COPY.chem.resultKicker)} · 100点満点</div>
          <div class="jp-score-head__type">「${esc(r.type.name)}」</div>
          <div class="jp-score-head__name">${esc(r.oshiName)} × あなた</div>
          <span class="jp-rarity">✨ ${esc(r.rarity.label)}</span>
        </div>
      </div>
      <p class="jp-headline">${esc(r.headline)}</p>
      <div class="jp-ming-pair">${jpPersonHTML(r.me)}${jpPersonHTML(r.oshi)}</div>
      <div class="jp-band">
        <span class="jp-band__k">隠れ相性 · 日支${esc(r.relation.branchTag)}</span>
        <p>${esc(r.relation.branchLine)}</p>
      </div>
      <div class="jp-points">${points}</div>
      <div class="jp-box">
        <span class="jp-box__k">気をつける距離感</span>
        <p>${esc(r.caution)}</p>
      </div>
      <div class="jp-box jp-box--calm">
        <span class="jp-box__k">距離感のヒント</span>
        <p>${esc(r.advice)}</p>
      </div>
      ${jpShareRow('chemistry')}
    </div>`;
}

function jpChemistryView() {
  const r = state.jp.chem.result;
  return `
    <section class="result-page play-page jp-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">JP PLAYGROUND · 02</span><span class="chip">無料</span></div>
            <h1>${esc(JP_COPY.chem.title)}</h1>
            <p>${esc(JP_COPY.chem.lead)}</p>
          </div>
        </div>
        ${r ? jpChemistryResultHTML(r) : jpChemistryFormHTML()}
        ${jpBackHTML('chem', !!r)}
        <p class="jp-note">${esc(JP_COPY.common.disclaimer)}</p>
      </div>
    </section>`;
}

/* ── 03 推し活タイプ診断 ── */
function jpOtakuFormHTML() {
  const defaults = { q1: 'T', q2: 'K', q3: 'F' };
  return `<div class="sheet jp-form">
      <div class="sheet__head">
        <div><div class="sheet__kicker">OTAKU TYPE · 取扱説明書</div><div class="sheet__title">${esc(JP_COPY.otaku.formTitle)}</div></div>
        <div class="sheet__stamp">推し活<br />診断</div>
      </div>
      <form data-form="jp-otaku">
        ${jpDateBlockHTML('me', JP_COPY.otaku.meLabel)}
        <div class="jp-field-block">
          <div class="jp-block-title"><b>推し活の癖</b><span>3つだけ</span></div>
          <div class="jp-questions">
            ${OTAKU_QUESTIONS.map((q) => `<div class="jp-q">
              <span class="jp-q__label">${esc(q.label)}</span>
              <div class="jp-q__opts" data-playseg="${q.key}">
                ${q.options.map((o) => `<button type="button" class="jp-opt${defaults[q.key] === o.v ? ' is-on' : ''}" data-action="play-seg" data-value="${o.v}">${esc(o.title)}<small>${esc(o.sub)}</small></button>`).join('')}
                <input type="hidden" name="${q.key}" value="${defaults[q.key]}" />
              </div>
            </div>`).join('')}
          </div>
        </div>
        <button class="btn btn--primary btn--block jp-submit" type="submit">${esc(JP_COPY.otaku.submit)} <span style="opacity:.6">→</span></button>
        <div class="jp-form__note"><span>${esc(JP_COPY.otaku.formNote)}</span></div>
      </form>
    </div>`;
}

function jpOtakuResultHTML(r) {
  const elements = r.elements.map((e) => `${e.label}${e.count}`).join('  ');
  return `
    <div class="sheet jp-result" id="jp-result">
      <div class="result-head__meta" style="margin-bottom:10px"><span class="chip chip--accent">取扱説明書</span><span class="chip">${esc(r.birth)}</span></div>
      <div class="jp-code-head">
        <span class="jp-code">${esc(r.code)}</span>
        <div class="jp-code-head__text">
          <div class="jp-code-head__name">「${esc(r.name)}」</div>
          <p class="jp-code-head__catch">${esc(r.catch)}</p>
        </div>
      </div>
      <div class="jp-letters">${r.letters.map((l) => `<span><b>${esc(l.ch)}</b> ${esc(l.label)}</span>`).join('')}</div>
      <div class="jp-receipt" style="margin-top:16px">
        <div class="jp-receipt__row"><span class="jp-receipt__title">${esc(JP_COPY.otaku.receiptTitle)}</span><span class="jp-receipt__mute">レジ #0315</span></div>
        <div class="jp-receipt__dash"></div>
        <div class="jp-receipt__row"><span>${esc(JP_COPY.otaku.receiptItem)}</span><span>1点</span></div>
        <div class="jp-receipt__row"><span>日干 ${esc(r.dayStemHan)}（${esc(r.dayOhaeng)}）・日支 ${esc(r.dayBranch)}</span><span>¥0</span></div>
        <div class="jp-receipt__row"><span>成分</span><span>${esc(elements)}</span></div>
        <div class="jp-receipt__row"><span>推しへの熱量</span><span>∞（永久保存）</span></div>
        <div class="jp-receipt__row"><span>財布の危険度</span><span class="jp-receipt__danger">${r.wallet.value}%・${esc(r.wallet.label)}</span></div>
        <div class="jp-receipt__dash"></div>
        <div class="jp-receipt__row jp-receipt__row--big"><span>お会計</span><span>${esc(r.code)}「${esc(r.name)}」</span></div>
      </div>
      <div class="jp-wallet" style="margin-bottom:16px">
        <div class="jp-wallet__head"><span>財布の危険度</span><b>${r.wallet.value}%・${esc(r.wallet.label)}</b></div>
        <div class="jp-wallet__bar"><div class="jp-wallet__fill" style="width:${r.wallet.value}%"></div></div>
        <p class="jp-share-note">${esc(r.wallet.note)}</p>
      </div>
      <h3 class="jp-section-label">取扱説明書</h3>
      <ul class="jp-manual">${r.manual.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
      <div class="jp-box jp-box--calm">
        <span class="jp-box__k">あなたが沼った入口</span>
        <p>${esc(r.entry)}</p>
      </div>
      <div class="jp-box jp-box--calm">
        <span class="jp-box__k">相性のいいオタ友</span>
        <p>${esc(r.friend)}</p>
      </div>
      <div class="jp-box">
        <span class="jp-box__k">取扱注意</span>
        <p>${esc(r.caution)}</p>
      </div>
      ${jpShareRow('otaku')}
    </div>`;
}

function jpOtakuView() {
  const r = state.jp.otaku.result;
  return `
    <section class="result-page play-page jp-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">JP PLAYGROUND · 03</span><span class="chip">無料</span></div>
            <h1>${esc(JP_COPY.otaku.title)}</h1>
            <p>${esc(JP_COPY.otaku.lead)}</p>
          </div>
        </div>
        ${r ? jpOtakuResultHTML(r) : jpOtakuFormHTML()}
        ${jpBackHTML('otaku', !!r)}
        <p class="jp-note">${esc(JP_COPY.common.disclaimer)}</p>
      </div>
    </section>`;
}

/* ── 04 重め恋愛アニマル診断 ── */
function jpHeavyLoveFormHTML() {
  return `<div class="sheet jp-form">
      <div class="sheet__head">
        <div><div class="sheet__kicker">HEAVY LOVE · 12アニマル</div><div class="sheet__title">${esc(JP_COPY.heavy.formTitle)}</div></div>
        <div class="sheet__stamp">愛の<br />重さ</div>
      </div>
      <form data-form="jp-heavy-love">
        ${jpDateBlockHTML('me', JP_COPY.heavy.meLabel)}
        <button class="btn btn--primary btn--block jp-submit" type="submit">${esc(JP_COPY.heavy.submit)} <span style="opacity:.6">→</span></button>
        <div class="jp-form__note"><span>${esc(JP_COPY.heavy.formNote)}</span></div>
      </form>
    </div>`;
}

function jpHeavyLoveResultHTML(r) {
  const best = r.match.best.map((m) => `
      <div class="jp-match__row">
        <span class="jp-match__medal"><img src="${zodiacImage(m.img)}" alt="" loading="lazy" decoding="async" /></span>
        <div class="jp-match__text">
          <b>${esc(m.animal)}</b><span class="jp-match__kind">${esc(m.kind)}</span>
          <p>${esc(m.reason)}</p>
        </div>
      </div>`).join('');
  return `
    <div class="sheet jp-result" id="jp-result">
      <div class="result-head__meta"><span class="chip chip--accent">${esc(JP_COPY.heavy.kicker)}</span><span class="chip">${esc(r.birth)}</span><span class="chip">愛の重さ ${r.weight.value}%</span></div>

      <div class="jp-love-head">
        <div class="jp-love-head__art">
          <span class="jp-love-art">
            <span class="jp-love-art__tag">表 · ${esc(r.animal.yearJa)}</span>
            <img src="${zodiacImage(r.animal.img)}" alt="" loading="lazy" decoding="async" />
          </span>
          <span class="jp-love-art jp-love-art--inner">
            <span class="jp-love-art__tag">裏 · ${esc(r.innerAnimal.yearJa)}</span>
            <img src="${zodiacImage(r.innerAnimal.img)}" alt="" loading="lazy" decoding="async" />
          </span>
        </div>
        <div class="jp-love-head__text">
          <div class="jp-love-head__kicker">${esc(r.animal.yearJa)}のあなた</div>
          <div class="jp-love-head__name">「${esc(r.animal.name)}」</div>
          <p class="jp-love-head__catch">${esc(r.animal.catch)}</p>
        </div>
      </div>

      <p class="jp-headline">${esc(r.gap.short)}</p>

      <div class="jp-gap">
        <div class="jp-gap__row">
          <span class="jp-gap__badge">表</span>
          <div class="jp-gap__body">
            <b>${esc(r.animal.surfaceWord)}な${esc(r.animal.animal)}</b>
            <p>${esc(r.gap.surface)}</p>
          </div>
        </div>
        <div class="jp-gap__row">
          <span class="jp-gap__badge jp-gap__badge--inner">裏</span>
          <div class="jp-gap__body">
            <b>${esc(r.innerAnimal.innerWord)}${esc(r.innerAnimal.animal)}</b>
            <p>${esc(r.gap.inner)}</p>
          </div>
        </div>
        <p class="jp-gap__note">${esc(JP_COPY.heavy.surfaceNote)}</p>
      </div>

      <div class="jp-weight">
        <div class="jp-weight__head"><span>愛の重さ</span><b>${r.weight.value}%</b><span class="jp-weight__level">${esc(r.weight.level)}</span></div>
        <div class="jp-weight__bar"><div class="jp-weight__fill" style="width:${r.weight.value}%"></div></div>
        <p class="jp-weight__note">${esc(r.weight.note)}</p>
        <div class="jp-weight__driver">
          <span>重さの正体</span><b>${esc(r.driver.label)}</b>
          <p>${esc(r.driver.note)}</p>
        </div>
      </div>

      <h3 class="jp-section-label">重めの癖</h3>
      <ul class="jp-manual">${r.habits.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>

      <div class="jp-box jp-box--calm">
        <span class="jp-box__k">ここが沼る</span>
        <p>${esc(r.charm)}</p>
      </div>

      <div class="jp-match">
        <div class="jp-match__head">相性のいい動物</div>
        ${best}
        <div class="jp-match__watch">
          <span>重すぎ注意</span><b>${esc(r.match.watch.animal)}</b>
          <p>${esc(r.match.watch.reason)}</p>
        </div>
      </div>

      ${r.same ? `<div class="jp-box jp-box--calm"><span class="jp-box__k">表も裏も同じ動物</span><p>${esc(r.sameNote)}</p></div>` : ''}

      <div class="jp-box">
        <span class="jp-box__k">重さのトリセツ</span>
        <p>${esc(r.care)}</p>
      </div>

      <h3 class="jp-section-label">三柱</h3>
      <div class="jp-ming-pair jp-ming-pair--one">${jpPersonHTML({ label: 'あなた', birth: r.birth, pillars: r.pillars })}</div>

      ${jpShareRow('love')}
    </div>`;
}

function jpHeavyLoveView() {
  const r = state.jp.love.result;
  return `
    <section class="result-page play-page jp-page">
      <div class="wrap-narrow">
        <div class="result-head">
          <div>
            <div class="result-head__meta"><span class="chip chip--accent">JP PLAYGROUND · 04</span><span class="chip">無料</span></div>
            <h1>${esc(JP_COPY.heavy.title)}</h1>
            <p>${esc(JP_COPY.heavy.lead)}</p>
          </div>
        </div>
        ${r ? jpHeavyLoveResultHTML(r) : jpHeavyLoveFormHTML()}
        ${jpBackHTML('love', !!r)}
        <p class="jp-note">${esc(JP_COPY.common.disclaimer)}</p>
      </div>
    </section>`;
}

/* ── 입력 처리 · 공유 · 이미지 ── */
function jpDateFromForm(form, prefix) {
  const val = (n) => {
    const el = form.querySelector(`[name="${prefix}${n}"]`);
    return el ? Number(String(el.value).trim()) : NaN;
  };
  const y = val('Year');
  const m = val('Month');
  const d = val('Day');
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 1900 || y > 2049 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return { calendar: 'solar', year: y, month: m, day: d, hour: 12, minute: 0, timeUnknown: true, gender: 'female', leap: false };
}

/** 魅力星だけは生まれた時間（時・分）も受け取る — 韓国本陣と同じ四柱で読むため */
function jpCharmDateFromForm(form) {
  const base = jpDateFromForm(form, 'me');
  if (!base) return null;
  const box = form.querySelector('input[name="meTimeUnknown"]');
  const timeUnknown = box ? box.checked : true;
  const num = (n) => {
    const el = form.querySelector(`[name="me${n}"]`);
    if (!el) return NaN;
    const v = String(el.value).trim();
    return v === '' ? NaN : Number(v);
  };
  let hour = timeUnknown ? 12 : num('Hour');
  let minute = timeUnknown ? 0 : num('Minute');
  if (!timeUnknown) {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  } else {
    hour = 12;
    minute = 0;
  }
  return { ...base, hour, minute, timeUnknown };
}

function handleJpCharmSubmit(form) {
  const mine = jpCharmDateFromForm(form);
  if (!mine) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  const chart = computeChart(mine);
  if (!chart.ok) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  const result = charmJp({ chart });
  if (!result) {
    toast('魅力星を読めませんでした。生年月日を確認してください。', 3000);
    return;
  }
  state.jp.charm = { input: { mine }, result };
  render();
  scrollToJpResult();
}

function handleJpChemistrySubmit(form) {
  const mine = jpDateFromForm(form, 'me');
  const oshiDate = jpDateFromForm(form, 'oshi');
  const nameEl = form.querySelector('[name="oshiName"]');
  const name = nameEl ? String(nameEl.value).trim().slice(0, 20) : '';
  if (!mine || !oshiDate) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  if (!name) {
    toast('推しの名前を入れてください。', 2600);
    nameEl && nameEl.focus();
    return;
  }
  const meChart = computeChart(mine);
  const oshiChart = computeChart(oshiDate);
  if (!meChart.ok || !oshiChart.ok) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  const result = pushChemistry({ me: meChart, oshi: oshiChart, oshiName: name });
  if (!result) {
    toast('相性を計算できませんでした。生年月日を確認してください。', 3000);
    return;
  }
  state.jp.chem = { input: { mine, oshiDate, name }, result };
  render();
  scrollToJpResult();
}

function handleJpOtakuSubmit(form) {
  const mine = jpDateFromForm(form, 'me');
  if (!mine) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  const chart = computeChart(mine);
  if (!chart.ok) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  const answers = {
    q1: (form.querySelector('[name="q1"]') || {}).value,
    q2: (form.querySelector('[name="q2"]') || {}).value,
    q3: (form.querySelector('[name="q3"]') || {}).value,
  };
  const result = otakuType({ chart, answers });
  if (!result) {
    toast('診断できませんでした。生年月日を確認してください。', 3000);
    return;
  }
  state.jp.otaku = { input: { mine, answers }, result };
  render();
  scrollToJpResult();
}

function handleJpHeavyLoveSubmit(form) {
  const mine = jpDateFromForm(form, 'me');
  if (!mine) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  const chart = computeChart(mine);
  if (!chart.ok) {
    toast('生年月日を確認してください。', 2800);
    return;
  }
  const result = heavyLoveType({ chart });
  if (!result) {
    toast('診断できませんでした。生年月日を確認してください。', 3000);
    return;
  }
  /* カードPNG用に十二支の絵を先に読み込む（間に合わなければ漢字のメダルで描く） */
  preloadZodiacArt(result.animal.img);
  preloadZodiacArt(result.innerAnimal.img);
  state.jp.love = { input: { mine }, result };
  render();
  scrollToJpResult();
}

function scrollToJpResult() {
  setTimeout(() => {
    const el = document.getElementById('jp-result');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 120);
}

/* ── 무료 오락실 3종 — 뽑기·가챠·카드 선택 연출 ──
   연출 시간 동안만 DOM 클래스를 붙이고, 끝나면 결과 상태를 넣어 다시 그린다.
   도중에 화면을 떠나면 render를 건너뛴다 (다른 화면을 덮어쓰지 않도록). */
const JP_ARCADE_ANIM = { omikuji: 1050, gacha: 1200, tarot: 700 };

function jpArcadeSeed() {
  return Math.floor(Math.random() * 2147483000);
}

function jpDrawOmikuji() {
  const s = state.jp.play.omikuji;
  if (s.drawing) return;
  s.drawing = true;
  const box = $('#jp-omikuji-box');
  if (box) box.classList.add('is-shaking');
  const btn = $('[data-action="jp-omikuji-draw"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = JP_PLAY_COPY.omikuji.drawing;
  }
  setTimeout(() => {
    s.drawing = false;
    if (route().name !== 'jp-omikuji') return;
    s.result = drawOmikuji({ seed: jpArcadeSeed(), date: new Date() });
    render();
    scrollToJpResult();
  }, JP_ARCADE_ANIM.omikuji);
}

function jpSpinGacha() {
  const s = state.jp.play.gacha;
  if (s.drawing) return;
  s.drawing = true;
  const machine = $('#jp-gacha-machine');
  if (machine) machine.classList.add('is-spinning');
  const btn = $('[data-action="jp-gacha-spin"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = JP_PLAY_COPY.gacha.spinning;
  }
  setTimeout(() => {
    s.drawing = false;
    if (route().name !== 'jp-gacha') return;
    s.result = spinGacha({ seed: jpArcadeSeed(), date: new Date() });
    render();
    scrollToJpResult();
  }, JP_ARCADE_ANIM.gacha);
}

function jpPickTarot(index) {
  const s = state.jp.play.tarot;
  if (s.drawing) return;
  s.drawing = true;
  const row = $('#jp-tarot-row');
  if (row) {
    $$('.jp-tarot-card', row).forEach((el) => {
      const chosen = Number(el.dataset.index) === index;
      el.classList.toggle('is-picked', chosen);
      el.classList.toggle('is-out', !chosen);
      el.disabled = true;
    });
  }
  setTimeout(() => {
    s.drawing = false;
    if (route().name !== 'jp-tarot') return;
    s.pick = index;
    s.result = drawTarot({ seed: jpArcadeSeed(), pick: index, date: new Date() });
    render();
    scrollToJpResult();
  }, JP_ARCADE_ANIM.tarot);
}

function jpCopyText(kind) {
  const r = jpResultOf(kind);
  return r ? jpShareText(r.share.lines, r.share.tags) : '';
}

const JP_PATHS = { charm: 'charm', chemistry: 'chemistry', otaku: 'otaku', love: 'heavy-love', omikuji: 'play/omikuji', gacha: 'play/gacha', tarot: 'play/tarot' };

function jpPageUrl(kind) {
  return `${location.origin}${location.pathname}#/jp/${JP_PATHS[kind] || 'chemistry'}`;
}

/** kind → 결과 (화면 상태에서만) */
function jpResultOf(kind) {
  if (JP_ARCADE_KINDS.includes(kind)) return state.jp.play[kind].result;
  if (kind === 'charm') return state.jp.charm.result;
  if (kind === 'otaku') return state.jp.otaku.result;
  if (kind === 'love') return state.jp.love.result;
  return state.jp.chem.result;
}

function openJpXShare(kind) {
  const text = jpCopyText(kind);
  if (!text) {
    toast(JP_ARCADE_KINDS.includes(kind) ? '先に遊んでください。' : '先に診断してください。', 2400);
    return;
  }
  const w = window.open(buildXIntent(text, jpPageUrl(kind)), '_blank');
  if (!w) {
    toast('ポップアップが止められました。文面をコピーしてXに貼ってください。', 3600);
    return;
  }
  try {
    w.opener = null;
  } catch (e) {
    /* 別オリジンの窓なら opener だけ触れない */
  }
}

/** 画面と同じ値からカードを描くための最小データ */
function jpCardData(kind) {
  const r = jpResultOf(kind);
  if (!r) return null;
  if (kind === 'omikuji') {
    return {
      dateLabel: r.dateLabel,
      rank: r.rank.label,
      rankRead: r.rank.read,
      rankLine: r.rank.line,
      fortunes: r.fortunes,
      luckyColor: r.lucky.color,
      luckyItem: r.lucky.item,
      advice: r.advice,
      seed: r.rank.key,
    };
  }
  if (kind === 'gacha') {
    return {
      dateLabel: r.dateLabel,
      grade: { ...r.grade, starsText: jpStars(r.grade.stars) },
      prize: r.prize,
      fortunes: r.fortunes,
      action: r.action,
      seed: r.grade.key,
    };
  }
  if (kind === 'tarot') {
    return {
      dateLabel: r.dateLabel,
      card: r.card,
      message: r.message,
      readings: r.readings,
      lucky: r.lucky,
      seed: r.card.num,
    };
  }
  if (kind === 'charm') {
    return {
      score: r.score,
      scoreLabel: r.scoreLabel,
      count: r.count,
      typeName: r.top ? r.top.name : '星の名札なし',
      topTag: r.top ? r.top.tag : '長期型の魅力',
      topWhere: r.top ? r.top.whereText : '',
      birth: r.birth,
      dayStem: r.dayStemHan,
      timeNote: JP_COPY.charm[r.timeKnown ? 'fourPillarNote' : 'threePillarNote'],
      items: r.core.map((i) => ({ name: i.name, han: i.han, found: i.found, line: i.found ? i.short : i.noneShort })),
      headline: r.headline,
    };
  }
  if (kind === 'otaku') {
    return {
      code: r.code,
      typeName: r.name,
      catch: r.catch,
      dayStem: r.dayStemHan,
      dayOhaeng: r.dayOhaeng,
      dayBranch: r.dayBranch,
      elements: r.elements,
      walletValue: r.wallet.value,
      walletLabel: r.wallet.label,
      manual: r.manual,
      friend: r.friend,
    };
  }
  if (kind === 'love') {
    return {
      typeName: r.animal.name,
      yearJa: r.animal.yearJa,
      han: r.animal.han,
      img: r.animal.img,
      catch: r.animal.catch,
      surface: r.animal.surfaceWord,
      innerWord: r.innerAnimal.innerWord,
      innerAnimal: r.innerAnimal.animal,
      gapShort: r.gap.short,
      weight: r.weight.value,
      level: r.weight.level,
      habits: r.habits,
      matchBest: r.match.best.map((m) => `${m.animal}（${m.kind}）`).join('・'),
      matchWatch: `重すぎ注意：${r.match.watch.animal}`,
      charm: r.charm,
      care: r.care,
    };
  }
  return {
    score: r.score,
    rarity: r.rarity.label,
    typeName: r.type.name,
    oshiName: r.oshiName,
    branchTag: r.relation.branchTag,
    branchLine: r.relation.branchLine,
    points: r.points,
    caution: r.caution,
    advice: r.advice,
  };
}

function saveJpCard(kind) {
  const data = jpCardData(kind);
  if (!data) {
    toast('先に診断してください。', 2400);
    return;
  }
  let card;
  try {
    card = renderJpCard(kind === 'love' ? 'heavy-love' : kind, data);
  } catch (err) {
    console.error('[jp-image]', err);
    toast('画像をつくれませんでした。少しあとでもう一度お試しください。', 3600);
    return;
  }
  const images = [{ url: card.url, name: card.name }];
  const file = playCardFile(card);
  let canShareFile = false;
  if (file && navigator.canShare && navigator.share) {
    try {
      canShareFile = navigator.canShare({ files: [file] });
    } catch (e) {
      canShareFile = false;
    }
  }
  if (canShareFile) {
    navigator
      .share({ files: [file], title: card.title, text: `${jpCopyText(kind)}\n${jpPageUrl(kind)}` })
      .then(() => toast('共有画面を開きました。「画像を保存」かXを選んでください。', 3400))
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        openImagePreviewModal(images, card.title);
      });
    return;
  }
  if (isIOSDevice()) {
    openImagePreviewModal(images, card.title);
    return;
  }
  downloadPlayCard(card);
  toast('画像を保存しました。Xやインスタにそのまま貼れます。', 3200);
}

/** 現在のURLが #/jp 계열인지 — 헤더·푸터를 일본어판으로 바꾼다 */
function isJpPath() {
  const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
  return path === '/jp' || path.startsWith('/jp/');
}

/* ────────────────────────────────────────────
   라우터
   ──────────────────────────────────────────── */
function route() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const path = hash.split('?')[0];
  if (path.startsWith('/product/')) return { name: 'product', id: path.split('/')[2] };
  if (path === '/play') return { name: 'play' };
  if (path === '/play/charm') return { name: 'play-charm' };
  if (path === '/play/signal') return { name: 'play-signal' };
  if (path === '/play/love') return { name: 'play-love' };
  if (path === '/play/scenery') return { name: 'play-scenery' };
  if (path === '/play/receipt') return { name: 'play-receipt' };
  /* 삭제된 놀이터 주소로 직접 들어오면 놀이터 목록으로 돌린다 */
  if (path.startsWith('/play/')) return { name: 'play' };
  if (path === '/jp') return { name: 'jp' };
  if (path === '/jp/charm') return { name: 'jp-charm' };
  if (path === '/jp/play') return { name: 'jp-play' };
  if (path === '/jp/play/omikuji') return { name: 'jp-omikuji' };
  if (path === '/jp/play/gacha') return { name: 'jp-gacha' };
  if (path === '/jp/play/tarot') return { name: 'jp-tarot' };
  if (path === '/jp/chemistry') return { name: 'jp-chemistry' };
  if (path === '/jp/otaku') return { name: 'jp-otaku' };
  if (path === '/jp/heavy-love') return { name: 'jp-heavy-love' };
  if (path.startsWith('/jp/')) return { name: 'jp' };
  if (path === '/free') return { name: 'free' };
  if (path === '/input') return { name: 'input' };
  if (path === '/my') return { name: 'my' };
  return { name: 'home', anchor: path.replace('/', '') };
}

/**
 * 원국 카드 아래 한 줄 요약(.wy-line)을 화면 폭에 맞춘다.
 * 한 줄 고정(white-space: nowrap)이라 좁은 화면에서 넘칠 수 있으므로, 넘칠 때만 글자를 줄여
 * 375px 에서도 두 줄로 접히거나 잘리지 않게 한다 (최소 8.5px, 그래도 넘치면 말줄임).
 */
function fitOneLineBars() {
  $$('.wy-line').forEach((bar) => {
    const inner = bar.querySelector('.wy-line__inner');
    if (!inner) return;
    const style = getComputedStyle(bar);
    const start = parseFloat(style.fontSize) || 11;
    const room = bar.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
    if (!room) return;
    let size = start;
    inner.style.fontSize = `${size}px`;
    let guard = 0;
    while (inner.scrollWidth > room && size > 8.5 && guard < 14) {
      size = Math.max(8.5, size - 0.5);
      inner.style.fontSize = `${size}px`;
      guard += 1;
    }
  });
}


/* 입력 유지 — 화면을 오가거나 뒤로가도 쓰던 값을 잃지 않는다(메모리 보관, 저장소에는 넣지 않음) */
const formDrafts = new Map();
function captureFormDrafts() {
  $$('form[data-form]').forEach((form) => {
    const fields = {};
    $$('input, select, textarea', form).forEach((el) => {
      if (!el.name) return;
      fields[el.name] = el.type === 'checkbox' || el.type === 'radio' ? { checked: el.checked } : { value: el.value };
    });
    formDrafts.set(form.dataset.form, { fields, dataset: { ...form.dataset } });
  });
}
function restoreFormDrafts() {
  $$('form[data-form]').forEach((form) => {
    const draft = formDrafts.get(form.dataset.form);
    if (!draft) return;
    Object.assign(form.dataset, draft.dataset);
    $$('input, select, textarea', form).forEach((el) => {
      const saved = draft.fields[el.name];
      if (!saved) return;
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!saved.checked;
      else el.value = saved.value;
    });
    // 양력/음력·성별 토글 표시도 초안 기준으로 맞춘다
    $$('[data-action="set-calendar"], [data-action="set-gender"]', form).forEach((btn) => {
      const prefix = btn.dataset.prefix || '';
      const key = prefix ? `${prefix}${btn.dataset.action === 'set-calendar' ? 'Calendar' : 'Gender'}` : (btn.dataset.action === 'set-calendar' ? 'calendar' : 'gender');
      const current = form.dataset[key];
      if (current) btn.classList.toggle('is-on', btn.dataset.value === current);
    });
  });
}

function render() {
  captureFormDrafts();
  syncCharts();
  const r = route();
  /* 화면 진입이 바뀔 때만 궁합을 입력 단계로 되돌린다 — 결과 화면에서 관계만 바꿀 때는 결과가 유지된다 */
  const routeKey = r.id ? `${r.name}/${r.id}` : r.name;
  if (routeKey !== state.lastRouteKey) {
    if (routeKey === 'product/compat') state.compatStep = 'input';
    if (routeKey === 'product/bias') state.biasStep = 'input';
    if (routeKey === 'product/reunion') state.reunionStep = 'input';
    state.lastRouteKey = routeKey;
  }
  $('#site-header').innerHTML = headerHTML();
  $('#site-footer').innerHTML = isJpPath() ? jpFooterHTML() : footerHTML();
  const view = $('#view');
  if (r.name === 'product') view.innerHTML = productView(r.id);
  else if (r.name === 'play') view.innerHTML = playHubView();
  else if (r.name === 'play-charm') view.innerHTML = charmView();
  else if (r.name === 'play-signal') view.innerHTML = signalView();
  else if (r.name === 'play-love') view.innerHTML = loveView();
  else if (r.name === 'play-scenery') view.innerHTML = sceneryView();
  else if (r.name === 'play-receipt') view.innerHTML = receiptView();
  else if (r.name === 'jp') view.innerHTML = jpHubView();
  else if (r.name === 'jp-play') view.innerHTML = jpPlayHubView();
  else if (r.name === 'jp-omikuji') view.innerHTML = jpOmikujiView();
  else if (r.name === 'jp-gacha') view.innerHTML = jpGachaView();
  else if (r.name === 'jp-tarot') view.innerHTML = jpTarotView();
  else if (r.name === 'jp-chemistry') view.innerHTML = jpChemistryView();
  else if (r.name === 'jp-otaku') view.innerHTML = jpOtakuView();
  else if (r.name === 'jp-heavy-love') view.innerHTML = jpHeavyLoveView();
  else if (r.name === 'jp-charm') view.innerHTML = jpCharmView();
  else if (r.name === 'free') view.innerHTML = resultView();
  else if (r.name === 'input') view.innerHTML = inputView();
  else if (r.name === 'my') view.innerHTML = myView();
  else view.innerHTML = homeView();

  /* 日本語画面だけタイトルを差し替える（韓国画面のタイトルはそのまま） */
  document.body.classList.toggle('is-jp', isJpPath());
  const JP_TITLES = { jp: '推し活占い', 'jp-play': '屋根裏部屋の無料遊び場', 'jp-omikuji': 'ジャニのおみくじ', 'jp-gacha': '今日の推し活ガチャ', 'jp-tarot': '今日の1分ジャニタロット', 'jp-charm': '私の魅力星（モテ殺）診断', 'jp-chemistry': '推しとの相性診断', 'jp-otaku': '推し活タイプ診断', 'jp-heavy-love': '重め恋愛アニマル診断' };
  document.title = JP_TITLES[r.name]
    ? `${JP_TITLES[r.name]}｜3階の屋根裏部屋のZanie占い`
    : '사주보는 3층 다락방 — 990원 온라인 사주';

  // 시간 모름 체크 상태를 초기 반영
  $$('form[data-form]').forEach((form) => {
    const cb = form.querySelector('input[name="timeUnknown"]');
    if (cb && cb.checked) {
      $$('input[name="hour"], input[name="minute"]', form).forEach((i) => {
        i.disabled = true;
        i.style.opacity = '0.45';
      });
    }
    const jpCb = form.querySelector('input[name="meTimeUnknown"]');
    if (jpCb && jpCb.checked) {
      $$('input[name="meHour"], input[name="meMinute"]', form).forEach((i) => {
        i.disabled = true;
        i.style.opacity = '0.45';
      });
    }
    const partnerCb = form.querySelector('input[name="partnerTimeUnknown"]');
    if (partnerCb && partnerCb.checked) {
      $$('input[name="partnerHour"], input[name="partnerMinute"]', form).forEach((i) => {
        i.disabled = true;
        i.style.opacity = '0.45';
      });
    }
    const biasCb = form.querySelector('input[name="biasTimeUnknown"]');
    if (biasCb && biasCb.checked) {
      $$('input[name="biasHour"], input[name="biasMinute"]', form).forEach((i) => {
        i.disabled = true;
        i.style.opacity = '0.45';
      });
    }
  });

  restoreFormDrafts();
  fitOneLineBars();

  if (state.justUnlocked && r.name === 'product' && r.id === state.justUnlocked) {
    setTimeout(() => { state.justUnlocked = null; }, 1400);
  } else if (r.name !== 'product') {
    state.justUnlocked = null;
  }
}

/* ────────────────────────────────────────────
   애널리틱스(GA4) — 해시 라우팅 page_view
   ──────────────────────────────────────────── */
/**
 * 지금 보이는 화면을 GA4 page_view 로 보낸다 (화면 이동 때마다 1회).
 *
 * 이 앱은 `#/play/charm` 처럼 해시로 화면을 바꾸는 SPA 라서 두 가지를 맞춰야 한다.
 *  ① GA4 는 page_path/page_location 의 `#` 뒤를 잘라 버려 해시만으로는 화면이 구분되지 않는다
 *     → 해시 라우트를 진짜 경로처럼 바꿔 넣는다(`#/play/charm` → `/darakbang-saju-web/play/charm/`).
 *  ② GA4 는 페이지가 열릴 때 자동 page_view 를 이미 1건 보낸다(향상된 측정).
 *     그래서 첫 화면에서는 부르지 않고 hashchange 에서만 부른다 — 첫 진입은 자동 1건,
 *     이후 화면 이동은 이 함수 1건으로 집계되어 한 화면에 page_view 가 두 번 찍히지 않는다.
 *     (index.html 의 config 는 send_page_view:false — 설정 시점 자동 전송을 꺼서 그 1건을 하나로 유지한다)
 * 광고 차단·스크립트 로드 실패 시에는 gtag 가 없으므로 조용히 넘어간다.
 */
function trackPageView() {
  if (typeof window.gtag !== 'function') return;
  const base = location.pathname.replace(/index\.html$/, '').replace(/\/+$/, '');
  const route = location.hash.replace(/^#/, '').split('#')[0].split('?')[0];
  const routePath = route.startsWith('/') ? route.replace(/\/+$/, '') : '';
  const pagePath = `${base}${routePath}/`;
  window.gtag('event', 'page_view', {
    page_path: pagePath,
    page_location: `${location.origin}${pagePath}${location.search}`,
    page_title: document.title,
  });
}

window.addEventListener('resize', fitOneLineBars);

window.addEventListener('hashchange', () => {
  render();
  trackPageView();
  renderedDayKey = todayKey();
  /* 라우트 이동은 언제나 화면 맨 위에서 시작한다.
     location.hash 는 항상 '#'으로 시작하므로, 예전 `hash.includes('#')` 는 늘 참이라
     라우트 이동 때마다 앵커 분기로 빠져 scrollTo(0,0) 이 아예 실행되지 않았다.
     (새 화면이 짧으면 브라우저가 이전 스크롤을 페이지 끝으로 붙잡아 두어
      놀이터로 들어가면 에스크로 인증마크 부근에서 열렸다 — 2026-11-24 시연 님 지적) */
  const anchorAt = location.hash.indexOf('#', 1);
  if (anchorAt > 0) {
    const id = location.hash.slice(anchorAt + 1);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
      return;
    }
  }
  scrollPageTop();
});

/** 화면 최상단으로 — 즉시 한 번, 레이아웃이 잡힌 뒤(이미지·폰트) 한 번 더 */
function scrollPageTop() {
  window.scrollTo(0, 0);
  if (document.documentElement) document.documentElement.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => window.scrollTo(0, 0));
  setTimeout(() => window.scrollTo(0, 0), 80);
}

/* 브라우저가 이전 스크롤 위치를 되살리지 않게 — 라우트가 바뀌면 늘 위에서 시작한다 */
if ('scrollRestoration' in history) {
  try {
    history.scrollRestoration = 'manual';
  } catch (e) {
    /* 무시 */
  }
}


document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.modal) closeModal();
});

/* 다른 탭에서 결제·충전하면 이 탭도 최신 기록으로 맞춘다(결제 중에는 건드리지 않음) */
window.addEventListener('storage', (e) => {
  if (e.key !== STORE_KEY || state.payBusy) return;
  state.data = loadData();
  lastSavedRaw = e.newValue;
  syncCharts();
  render();
  if (state.modal && state.payState !== 'processing') renderModal();
});

/* 자정이 지나면 오늘 기준 화면을 새 날짜로 다시 그린다(입력·결제 중에는 미룬다) */
let renderedDayKey = todayKey();
function scheduleMidnightRefresh() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
  setTimeout(() => {
    const editing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (state.payBusy || state.modal || editing) {
      setTimeout(scheduleMidnightRefresh, 60000);
      return;
    }
    if (todayKey() !== renderedDayKey) {
      renderedDayKey = todayKey();
      render();
    }
    scheduleMidnightRefresh();
  }, Math.max(1000, next - now));
}
scheduleMidnightRefresh();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && todayKey() !== renderedDayKey && !state.payBusy && !state.modal) {
    renderedDayKey = todayKey();
    render();
  }
});

initPreview();
syncCharts();
render();
scrollPageTop();
resumePaymentReturn();
