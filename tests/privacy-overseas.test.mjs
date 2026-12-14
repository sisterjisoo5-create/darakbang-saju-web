// 공개 개인정보처리방침(choeaetalk-privacy.html) 국외 이전 고지 검증
// 실행: npm test
//
// 2026-12-14 Turso DB 도쿄(일본) 연결로 개인정보 국외 이전 고지가 필요해져
// 개인정보 보호법 제28조의8 항목(이전받는 자·국가·일시와 방법·항목·목적·
// 보유 기간·거부 방법과 효과)을 방침 제7항에 넣었다. 다시 빠지지 않도록 고정한다.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pub = readFileSync(new URL('../public/choeaetalk-privacy.html', import.meta.url), 'utf8');
const docs = readFileSync(new URL('../docs/choeaetalk-privacy.html', import.meta.url), 'utf8');

test('공개 방침 — 국외 이전 고지(제28조의8) 항목이 모두 있다', () => {
  assert.match(pub, /<h3>7\. 개인정보의 국외 이전<\/h3>/);
  assert.match(pub, /개인정보 보호법」 제28조의8/);
  assert.match(pub, /이전받는 자<\/span> — Turso Inc\./);
  assert.match(pub, /이전되는 국가<\/span> — 일본\(도쿄\)/);
  assert.match(pub, /이전 일시와 방법/);
  assert.match(pub, /이전되는 항목/);
  assert.match(pub, /기기 식별자·복구코드/);
  assert.match(pub, /최애 이름·애칭·사진/);
  assert.match(pub, /구글 플레이 인앱결제 내역/);
  assert.match(pub, /보유 및 이용 기간/);
  assert.match(pub, /거부 방법과 효과/);
});

test('공개 방침 — docs 배포본이 public 원본과 같다', () => {
  assert.equal(docs, pub, 'docs/choeaetalk-privacy.html은 빌드로 public 원본과 같아야 한다');
});
