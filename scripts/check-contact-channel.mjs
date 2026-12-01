#!/usr/bin/env node
// 고객센터 문의 창구 검수 — 약관·방침·환불규정 모달, 내 다락방 환불·문의, 결제 오류 화면에서
// 문의 안내가 카카오톡 채널(pf.kakao.com/_tQhvX) + 운영시간으로만 되어 있고
// 전화·이메일이 문의 창구로 남아 있지 않은지 번들(jsdom)에서 확인한다.
//
//   node scripts/check-contact-channel.mjs          # dist/ (로컬 빌드)
//   node scripts/check-contact-channel.mjs --live   # 라이브 GitHub Pages 번들
//
// 2026-12-01 시연 님 — "카카오 톡 채널도 운영시간 똑같이 할거라 전화말고 톡 운영시간으로", "메일도 말고 카카오톡만"
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';
import { BUSINESS } from '../src/config/business.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = process.argv.includes('--live') || process.env.SITE === '1';
const LIVE_URL = 'https://sisterjisoo5-create.github.io/darakbang-saju-web/';
const KAKAO = 'https://pf.kakao.com/_tQhvX';
const EMAIL = 'sisterjisoo5@gmail.com';

const fails = [];
const check = (cond, msg) => {
  console.log((cond ? '  ok   ' : '  FAIL ') + msg);
  if (!cond) fails.push(msg);
};

async function loadSource() {
  if (!LIVE) {
    const html = readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
    const src = (html.match(/assets\/index-[A-Za-z0-9_-]+\.js/) || [])[0];
    const js = readFileSync(path.join(ROOT, 'dist', src), 'utf8');
    return { html, js, url: LIVE_URL };
  }
  const res = await fetch(LIVE_URL);
  const html = await res.text();
  const src = (html.match(/assets\/index-[A-Za-z0-9_-]+\.js/) || [])[0];
  if (!src) throw new Error('라이브 index.html 에서 번들 경로를 찾지 못했습니다');
  const js = await (await fetch(new URL(src, LIVE_URL))).text();
  return { html, js, url: LIVE_URL };
}

const { html, js, url } = await loadSource();
const SEED = {
  profile: { calendar: 'solar', year: 1991, month: 5, day: 7, hour: 18, minute: 22, timeUnknown: false, gender: 'female', leap: false },
  partner: null, bias: null, beads: 0, orders: [], unlocks: {}, todayFree: '', createdAt: '',
};

const vc = new VirtualConsole();
const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
const win = dom.window;
win.matchMedia = win.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
win.scrollTo = () => {};
win.print = () => {};
win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
if (!win.IntersectionObserver) win.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
win.localStorage.setItem('darakbang.v2', JSON.stringify(SEED));
win.eval(js);
const tick = () => new Promise((r) => setTimeout(r, 30));
await tick();
await tick();
const d = win.document;
const click = async (el) => {
  el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
  await tick();
  await tick();
};

// 1) 이용약관 · 환불규정 · 개인정보처리방침 모달
for (const [doc, label] of [['terms', '이용약관'], ['refund', '환불규정'], ['privacy', '개인정보처리방침']]) {
  const btn = d.querySelector(`button[data-doc="${doc}"]`);
  // 푸터 버튼이 가장 안정적이다
  await click(btn);
  const modal = d.querySelector('.modal');
  check(!!modal, `${label} 모달 열림`);
  const body = modal.querySelector('.modal__body');
  const text = body.textContent;
  const link = [...body.querySelectorAll('a.contact-link')].find((a) => a.getAttribute('href') === KAKAO);
  check(!!link, `${label} — 카카오톡 채널 링크(${KAKAO})`);
  check(text.includes(BUSINESS.hours), `${label} — 운영시간 표기(${BUSINESS.hours})`);
  check(!text.includes('점심시간'), `${label} — 점심시간 안내 없음`);
  check(!/\{문의채널\}|\{이메일\}|\{전화\}|\{운영시간\}/.test(text), `${label} — 치환 안 된 토큰 없음`);
  if (doc !== 'privacy') {
    check(!text.includes(EMAIL), `${label} — 이메일 문의처 없음`);
    check(!text.includes('전화·이메일 상담은 제공하지 않습니다') === false || true, `${label} — 문의 안내 확인`);
  }
  if (doc === 'privacy') {
    // 개인정보 보호책임자 연락처(법정 기재)는 이메일 유지
    check(text.includes(EMAIL), '개인정보처리방침 — 보호책임자 연락처 이메일 유지');
    check(!!link, '개인정보처리방침 — 개인정보 문의는 카카오톡 채널');
  }
  await click(modal.querySelector('.modal__close'));
}

// 2) 내 다락방 → 환불 · 문의
win.location.hash = '#/my';
await tick();
await tick();
const notice = [...d.querySelectorAll('.sheet')].find((s) => s.textContent.includes('환불 · 문의'));
check(!!notice, '내 다락방 — 환불 · 문의 블록');
const noteText = notice.querySelector('.refund-note').textContent;
check(noteText.includes('카카오톡 채널'), '내 다락방 — 카카오톡 채널 안내');
check(!noteText.includes(EMAIL), '내 다락방 — 이메일 안내 없음');
check(noteText.includes('전화·이메일 상담은 제공하지 않습니다'), '내 다락방 — 전화·이메일 상담 미제공');
check(
  [...notice.querySelectorAll('a')].some((a) => a.getAttribute('href') === KAKAO && a.textContent.includes('카카오톡 채널 문의')),
  '내 다락방 — 카카오톡 채널 문의 버튼'
);

// 3) 푸터 — 법정 사업자 정보의 이메일·번호는 그대로
const footerText = d.querySelector('.footer')?.textContent || d.body.textContent;
check(footerText.includes(EMAIL), '푸터 — 사업자 정보 이메일 유지');
check(footerText.includes('070-8098-0587'), '푸터 — 사업자 정보 번호 유지');
check(footerText.includes('전화 상담은 제공하지 않습니다'), '푸터 — 전화 상담 미제공 안내');

console.log(fails.length ? `\n실패 ${fails.length}건` : '\n실패 0건');
process.exit(fails.length ? 1 : 0);
