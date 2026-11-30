#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""3층 다락방 AI 오피스 — 부서 5팀 → 7팀 개편.

2026-11-30 시연 님 지시: '3층 다락방' 한 팀을
  🌐 3층 다락방 웹 · 📱 3층 다락방 앱 · 📣 3층 다락방 마케팅  세 팀으로 분리한다.
기존 네이버·조예언니·팝콘언니·정산팀과 실측치(11-30 14:42)는 그대로 두고,
'3층 다락방'의 업무·회의·완료 기록만 세 팀으로 나눠 담는다.

public/office/data.json (평문·git 제외) 을 다시 쓴다. 암호화는 scripts/office-encrypt.sh 가 한다.
"""
import json

P = 'public/office/data.json'
d = json.load(open(P, encoding='utf-8'))

# ---------- 1. 기존 3층 다락방 팀 뽑아내기 ----------
depts = d['departments']
old = next(x for x in depts if x['id'] == 'darakbang')
depts = [x for x in depts if x['id'] != 'darakbang']

# ---------- 2. 새 세 팀 ----------
web = {
    'id': 'web',
    'name': '3층 다락방 웹',
    'short': '3층 다락방 웹',
    'handle': '3층다락방웹',
    'icon': '🌐',
    'room': 'web',
    'channels': ['990원 웹', 'GA4 G-4JBS150V27', '포트원 PG 심사', '무료 놀이터·일본어 #/jp', 'AI 오피스 /office/'],
    'bubble': '정식 오픈 대기(preview 해제만) · PG 심사 중 · GA4 4명 21뷰',
    'status': 'run',
    'progress': 88,
    'updated': '14:42',
    'tasks': [
        {'text': '정식 오픈 대기 — ?preview=3f990 해제만 남음(신고증·푸터·카카오 채널 완료)', 'state': 'wait'},
        {'text': 'KPN 카드 PG 심사·실연동 대기 — 테스트 채널로 990원 결제창까지 확인, 통과 후 실계약 키 교체', 'state': 'wait'},
        {'text': '카카오페이 재신청(11-27 16:29) 심사 대기 — 포트원 접수 완료', 'state': 'wait'},
        {'text': '개인정보처리방침 제6조 수탁자에 주식회사 포트원(PortOne) 명시 — 개정일 2026-11-30 반영', 'state': 'done'},
        {'text': 'GA4(G-4JBS150V27) 연결·배포 완료 — 11/29 활성 4명(+2) · 조회 21뷰(메인 18·일문 3) · 세션 8 · Direct 6 · t.co 2 · form_start 2', 'state': 'done'},
        {'text': '무료 놀이터 5종(매력살·비밀 쪽지·찐심밀당·풍경·돈 새는 구멍 영수증) + 일본어 #/jp 4종·오미쿠지 라이브', 'state': 'done'},
        {'text': 'AI 오피스(/office/) 5팀 → 7팀 개편 — 3층 다락방을 웹·앱·마케팅으로 분리(11-30)', 'state': 'done'},
    ],
    'queue': [
        {'t': '오픈', 'text': '정식 오픈 — preview 해제 → 놀이터·990원 홍보 시작 → 저장소 Private+Cloudflare Pages 전환'},
        {'t': 'PG', 'text': 'KPN·카카오페이 심사 통과 시 실계약 채널키 교체·테스트 표시 제거'},
        {'t': '법무', 'text': '결제창 19세 미만·법정대리인 동의 체크박스, 상표권 45류 출원 결정'},
        {'t': '확인', 'text': 'GA4 보고서 > 획득 > 트래픽 획득(소스/매체)으로 유입경로 매일 수집'},
    ],
    'links': [
        {'text': '다락방 열기', 'href': 'https://sisterjisoo5-create.github.io/darakbang-saju-web/'},
        {'text': '일본어 놀이터 #/jp', 'href': 'https://sisterjisoo5-create.github.io/darakbang-saju-web/#/jp'},
        {'text': 'AI 오피스 /office/', 'href': 'https://sisterjisoo5-create.github.io/darakbang-saju-web/office/'},
    ],
    'note': '사주 본체(src·루트 index.html)는 오피스 개편과 무관하게 건드리지 않는다. 정식 오픈 전까지는 ?preview=3f990으로만 열리고, 카드 실결제는 KPN·카카오페이 심사 통과 후 실키로 교체하며 테스트 표시를 뺀다.',
}

app = {
    'id': 'app',
    'name': '3층 다락방 앱',
    'short': '3층 다락방 앱',
    'handle': '3층다락방앱',
    'icon': '📱',
    'room': 'app',
    'channels': ['최애 선톡 위젯', 'my-bias-talk-proto(비공개)', '반려동물 기억 앱'],
    'bubble': 'PWA v4 다크골드 프로토타입 라이브 · 네이티브 착수 대기',
    'status': 'run',
    'progress': 45,
    'updated': '14:50',
    'tasks': [
        {'text': '네이티브 앱 착수 대기 — 사이트 유입이 안정되면 착수(11-24 확정), 애플 개발자 계정·구글 플레이 사업자 계정 준비', 'state': 'wait'},
        {'text': '수익 모델 — 100% 디지털 인앱결제 전용(웹 PG·KB에스크로 미사용), 구독 가격은 미확정', 'state': 'wait'},
        {'text': '반려동물 기억 앱 기획 확정 — 생전 기록(병원·약·산책·하루 사진) → 사후 기억 톡 전환, 납골당 UI 배제', 'state': 'done'},
        {'text': "'최애 선톡' PWA v0.1 — 어미 3종·성격 태그 12종(최대 3개 믹스)·자니 폰트·실제 사주 엔진 번들·홈/잠금 위젯 미리보기·공유 카드(1080×1350)·레시피 코드", 'state': 'done'},
        {'text': 'mbts-v4-darkgold — 다크골드 리디자인 · 최애 사진 원형 크롭(드래그+1.0~3.5x) · 잠금화면 위젯형/알림 배너형 토글 · 설정창 입력칸 넘침 0건', 'state': 'done'},
        {'text': '말투 믹스·바이럴 기능 확정(11-29) — 공유 이미지 조합 레시피 배지·원클릭 레시피 코드·오늘 사주×말투 시너지 한 줄', 'state': 'done'},
    ],
    'queue': [
        {'t': 'UI', 'text': '말투 선택 옵션은 설정 화면에만 노출 — 위젯·공유 카드에는 내보내지 않는다'},
        {'t': '착수', 'text': '사이트 유입 안정 신호 후 네이티브(iOS 위젯+잠금화면 알림) 전환 착수'},
        {'t': '가격', 'text': '구독 가격(기본 월 1,900원·무제한 3,900원 안)과 앱 이름·아이콘 확정'},
        {'t': '대외비', 'text': '앱 구상·프로토타입은 대외비 — 대외 공유·SNS 게시 금지'},
    ],
    'links': [],
    'note': '최애 선톡 위젯과 반려동물 기억 앱 모두 대외비다. 프로토타입은 비공개 저장소(PRIVATE)·비밀 링크로만 확인하고, 오피스 밖으로 주소를 내보내지 않는다. 앱은 인앱결제라 웹처럼 PG 심사·KB에스크로·통신판매업 추가 신고가 필요 없다.',
}

marketing = {
    'id': 'marketing',
    'name': '3층 다락방 마케팅',
    'short': '3층 다락방 마케팅',
    'handle': '3층다락방마케팅',
    'icon': '📣',
    'room': 'marketing',
    'channels': ['X @3F_Zanie', '인스타 @3f.zanie', '새벽 5시 세트', '도쿄 일본어 전시(2027-01~)'],
    'bubble': 'X 84(+17)·52건 15,626뷰 · 인스타 10(+3)·19건',
    'status': 'run',
    'progress': 86,
    'updated': '14:42',
    'tasks': [
        {'text': 'X 11/29 52건 15,626뷰(+15.7%) · 하트 42(+26) — 천을귀인 답글 5,155뷰·인용 4,712뷰', 'state': 'done'},
        {'text': 'X 팔로워 84(+17) · 팔로잉 256(+48) · 게시물 254(+36)', 'state': 'done'},
        {'text': '인스타 14:42 실측 — 팔로워 10(+3)·팔로잉 35·게시물 19 · 30일 조회 55(조회한 사람 6)·반응 2(참여 1)·프로필 15(방문 12·외부 링크 3)', 'state': 'done'},
        {'text': '인스타 주간 편성 확정 — 월요일 격주 띠별/일간별 베스트 TOP 3(1 연애·2 재물·3 건강), 화~일 띠별/일간별 4대 테마 로테이션', 'state': 'done'},
        {'text': 'X 1월 도쿄 일본어 전시×사주 추천 예약 — 2027-01-01부터 매일 05:00 도쿄 아트 비트 인기 전시로 자동', 'state': 'done'},
        {'text': 'Plus Minus Us 협업 보류 — 적기 신호 대기(사이트 유입·앱 착수와 함께 재검토)', 'state': 'wait'},
    ],
    'queue': [
        {'t': '05:00', 'text': '하루치 5타임 멘트·정보 인포그래픽 세트'},
        {'t': '08:00', 'text': '인스타 매일 4장 캐러셀 — 1~3장 자니 사주, 4장 990원 광고(주 2회 셀럽)'},
        {'t': '10:30', 'text': 'X 소통 1회차(팔로우·하트, 답글은 시연 님)'},
        {'t': '15:30', 'text': 'X 소통 2회차'},
        {'t': '20:30', 'text': 'X 소통 3회차'},
        {'t': '관찰', 'text': '답글·인용이 원글보다 6배 터짐 — 인용 소재 비중 상향 검토'},
        {'t': '관찰', 'text': '인스타 30일 조회 55 대비 반응 2 — 노출은 잡히는데 반응이 얕음, 첫 장 후킹·저장·DM 공유 유도 점검'},
    ],
    'links': [
        {'text': 'X @3F_Zanie', 'href': 'https://x.com/3F_Zanie'},
        {'text': '인스타 @3f.zanie', 'href': 'https://www.instagram.com/3f.zanie/'},
    ],
    'note': '이미지·글귀는 AI 소스 뺀 형태로 전달하고 업로드는 시연 님이 직접 한다. 자니 단독 사진은 X에 올리지 않고, X 답글은 시연 님이 직접 달며 자동화는 팔로우·하트만 돈다. 콘텐츠는 전부 우리 엔진의 실제 프롬프트(로직·용어·점수) 기반이고, 매출·수수료·순이익은 정산팀이 집계한다.',
}

# 순서: 블로그 3팀 → 다락방 웹·앱 → 마케팅 → 정산
out = []
for x in depts:
    out.append(x)
    if x['id'] == 'popcorn':
        out.extend([web, app, marketing])
d['departments'] = out

# ---------- 3. 통계 ----------
d['stats']['teams'] = len(d['departments'])
d['stats']['rooms'] = 3 + len(d['departments'])
d['stats']['bots'] = 16

# ---------- 4. 헤드라인 — 아이콘만 새 팀에 맞춤(수치는 그대로) ----------
d['headline'] = d['headline'].replace('🔮 다락방 웹', '🌐 다락방 웹')

# ---------- 5. 완료 기록 — 3층 다락방 그룹을 세 팀으로 ----------
comp = []
for g in d['completed']:
    if g.get('team') != '3층 다락방':
        comp.append(g)
        continue
    comp.append({'team': '3층 다락방 웹', 'icon': '🌐', 'items': [
        '11/30 개인정보처리방침 제6조 수탁자에 주식회사 포트원(PortOne) 명시·개정일 반영',
        '11/30 AI 오피스 부서 5팀 → 7팀 — 3층 다락방을 웹·앱·마케팅으로 분리',
        '다락방 웹(GA4) 11/29 활성 4명(+2) · 조회 21뷰(메인 18+일문 3) · 세션 8 · Direct 6 · t.co 2 · form_start 2',
        'GA4 G-4JBS150V27 연결·실시간 수신 확인(11-27) — 방문자·유입경로 집계 시작',
        '통신판매업 신고증 푸터 반영·카카오 채널 서류 완료 — 정식 오픈은 preview 해제만 남음',
        '무료 놀이터 5종·일본어 #/jp 4종+오미쿠지 라이브 / AI 오피스 구축',
    ]})
    comp.append({'team': '3층 다락방 앱', 'icon': '📱', 'items': [
        "최애 선톡 PWA v0.1 — 어미 3종·성격 태그 12종(최대 3개)·자니 폰트·실제 사주 엔진·위젯 미리보기·공유 카드·레시피 코드",
        '비공개 저장소 my-bias-talk-proto(PRIVATE) 업로드 · Cloudflare Pages 비밀 링크 라이브',
        'mbts-v4-darkgold — 다크골드 리디자인·최애 사진 원형 크롭·잠금화면 위젯형/알림 배너형 토글·설정창 넘침 0건',
        '11-29 말투 믹스·바이럴 기능 확정 — 조합 레시피 배지·원클릭 코드·사주×말투 시너지 한 줄',
    ]})
    comp.append({'team': '3층 다락방 마케팅', 'icon': '📣', 'items': [
        'X(@3F_Zanie): 팔로워 84(+17) · 팔로잉 256(+48) · 게시물 254(+36)',
        '11/29 X 52건 확인 합계 15,626뷰(+15.7%) · 하트 42(+26) — 천을귀인 답글 5,155뷰 · 인용 4,712뷰',
        '인스타(@3f.zanie) 11/30 14:42: 팔로워 10(+3) · 팔로잉 35 · 게시물 19 · 30일 조회 55(조회한 사람 6) · 반응 2(참여 1) · 프로필 15(방문 12·외부 링크 3)',
        '인스타 주간 편성 확정 — 월요일 격주 베스트 TOP 3, 화~일 띠별/일간별 4대 테마 로테이션',
        'X 1월 도쿄 일본어 전시×사주 추천 예약 — 2027-01-01부터 매일 05:00 자동',
    ]})
d['completed'] = comp

# ---------- 6. 회의록 — 다락방 발언을 세 팀으로 배분 ----------
for m in d['meeting']:
    if m.get('dept') != 'darakbang':
        continue
    txt = m.get('text', '')
    if '웹' in txt and 'X' not in txt and '팔로워' not in txt:
        m.update({'dept': 'web', 'icon': '🌐',
                  'name': '3층 다락방 웹팀장' if m.get('role') == '팀장' else '3층 다락방 웹팀'})
        if m['room'] == 'darakbang':
            m['room'] = 'web'
            m['roomLabel'] = '3층 다락방 웹'
    elif '티스토리' in txt:
        # 대표실에 올라온 티스토리 예약 글 건 — 두 티스토리 팀의 안건이라 조예팀으로 되돌린다
        m.update({'dept': 'joye', 'roomLabel': '대표실', 'icon': '🎭', 'name': '조예팀장'})
    else:
        m.update({'dept': 'marketing', 'icon': '🐦',
                  'name': '3층 다락방 마케팅팀장' if m.get('role') == '팀장' else m.get('name', '3층 다락방 마케팅팀')})
        if m['room'] == 'darakbang':
            m['room'] = 'marketing'
            m['roomLabel'] = '3층 다락방 마케팅'
        if m.get('name') in ('3층 다락방팀', '3층 다락방'):
            m['name'] = '3층 다락방 마케팅팀'

# 앱팀 보고 한 줄 (방이 비어 있지 않도록, 사실만)
d['meeting'].append({
    'room': 'app', 'dept': 'app', 'roomLabel': '3층 다락방 앱', 'icon': '📱',
    'name': '3층 다락방 앱팀', 'role': '팀', 't': '09:33',
    'text': "최애 선톡 프로토타입은 v4 다크골드로 라이브입니다 — 사진 원형 크롭·잠금화면 알림 배너형까지 들어갔고 네이티브는 사이트 유입이 붙으면 착수합니다. 반려동물 기억 앱은 기획이 확정이라 다음은 화면 설계입니다.",
})

# ---------- 7. 로그 — 오늘 항목의 팀 이름만 새 이름으로 ----------
for l in d['logs']:
    t = l.get('text', '')
    if t.startswith('3층 다락방 · '):
        rest = t[len('3층 다락방 · '):]
        if rest.startswith('GA4') or rest.startswith('다락방 웹'):
            l['text'] = '3층 다락방 웹 · ' + rest
        elif rest.startswith('인스타') or rest.startswith('X'):
            l['text'] = '3층 다락방 마케팅 · ' + rest
d['logs'].insert(0, {'t': '14:50', 'text': '오피스 · 부서 5팀 → 7팀 — 3층 다락방을 🌐 3층 다락방 웹 · 📱 3층 다락방 앱 · 📣 3층 다락방 마케팅으로 분리 · 8방 → 10방'})


# ---------- 8. 변경 로그 ----------
d['memo']['changelog'].insert(0, {
    't': '11-30', 'v': '오피스',
    'text': '부서 5팀 → 7팀 — 3층 다락방을 웹(990원 사이트·PG·GA4) · 앱(최애 선톡·반려동물) · 마케팅(X·인스타)으로 분리',
})

# ---------- 9. 채널 카드 — 이미 데이터에 있는 11/29 확정치로 맞춤 ----------
for c in d['channels']:
    if c.get('name') == 'X @3F_Zanie':
        c['last'] = 15626
        c['prev'] = 13507
        c['at'] = '11/29 52건 합계'
        c['prevLabel'] = '11/28 65건 13,507뷰'
        c['note'] = ('팔로워 84(+17) · 팔로잉 256(+48) · 게시물 254(+36) · 하트 42(+26) · '
                     '11/29 52건 15,626뷰(+15.7%) — 천을귀인 답글 5,155뷰·인용 4,712뷰 · '
                     '인스타 11/30 14:42 팔로워 10(+3)·팔로잉 35·게시물 19 · 30일 조회 55(6명)·반응 2(참여 1)·프로필 활동 15(방문 12·외부 링크 3)')
    if c.get('name') == '3층 다락방 웹':
        c['last'] = 4
        c['prev'] = 2
        c['at'] = '11/29 확정'
        c['prevLabel'] = '조회 21뷰 · 세션 8'
        c['note'] = ('활성 4명(+2) · 조회 21뷰(메인 18+일문 3) · 세션 8 · Direct 6 · t.co 2 · form_start 2 · '
                     'GA4 G-4JBS150V27 · 정식 오픈 전 ?preview=3f990')

# ---------- 10. 대표실 문구 — 결재 1건 그대로 ----------
json.dump(d, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
open(P, 'a', encoding='utf-8').write('\n')

print('teams', len(d['departments']), 'rooms', d['stats']['rooms'], 'bots', d['stats']['bots'])
print('depts', [(x['id'], x['icon'], x['name']) for x in d['departments']])
print('completed groups', [g['team'] for g in d['completed']])
print('meeting depts', sorted(set(m.get('dept') for m in d['meeting'])))
