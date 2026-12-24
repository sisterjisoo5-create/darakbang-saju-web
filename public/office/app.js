/* 3층 다락방 AI 오피스 — 현황판 렌더러 (비밀번호 잠금 + data.enc.json 암호화 데이터) */
(function () {
  'use strict';

  var DATA = null;
  var RAW_KEY = null;                 /* 복호화 키 — 잠금 해제 후 메모리 + 같은 탭 sessionStorage */
  var DATA_URL = './data.enc.json';
  var KEY_STORE = 'darakbang.office.key';
  var VIEW_KEY = 'office_clay_view_v1';
  var ROOM_KEY = 'office_clay_room_v2';
  /* 진짜 3D 클레이 소품 12종 — w = 기본 가로 폭(방 이미지 대비 %), n = 이름 */
  var CLAY_ITEMS = {
    cat:       { n: '치즈냥', w: 9 },
    hamster:   { n: '햄찌', w: 8.5 },
    bunny:     { n: '토끼', w: 9 },
    bear:      { n: '곰돌이', w: 9.5 },
    frog:      { n: '개구리', w: 9.5 },
    puppy:     { n: '강아지', w: 10 },
    tree:      { n: '트리', w: 11 },
    sofa:      { n: '소파', w: 27 },
    desk:      { n: '책상', w: 17 },
    bookshelf: { n: '책장', w: 12 },
    table:     { n: '테이블', w: 16 },
    plant:     { n: '화분', w: 10 }
  };
  var CLAY_ORDER = ['cat', 'hamster', 'bunny', 'bear', 'frog', 'puppy', 'tree', 'sofa', 'desk', 'bookshelf', 'table', 'plant'];
  /* 기본 배치 — (x%, y%)는 소품이 바닥에 닿는 아래-가운데 지점, 배열 순서가 앞뒤(z) 순서 */
  var DEFAULT_ROOM = [
    { k: 'cat',       x: 41,   y: 40.8, s: 1 },
    { k: 'desk',      x: 48.5, y: 42.5, s: 1 },
    { k: 'bookshelf', x: 32.6, y: 78.2, s: 1 },
    { k: 'sofa',      x: 43,   y: 81,   s: 1 },
    { k: 'hamster',   x: 42,   y: 76.5, s: 1 },
    { k: 'plant',     x: 55.5, y: 80.2, s: 1 },
    { k: 'tree',      x: 61,   y: 81.2, s: 1 },
    { k: 'bunny',     x: 18.5, y: 62.5, s: 1 },
    { k: 'table',     x: 26.5, y: 64.5, s: 1 },
    { k: 'bear',      x: 35.5, y: 63.5, s: 1 },
    { k: 'frog',      x: 61,   y: 64.5, s: 1 },
    { k: 'desk',      x: 73.5, y: 66,   s: 0.94 },
    { k: 'puppy',     x: 83.5, y: 67,   s: 1, f: 1 }
  ];
  var S_MIN = 0.45, S_MAX = 2.4;
  var busy = false;
  var state = { tab: 'map', room: 'dept', view: 'clay', wt: 'todo', mroom: 'all', shelf: 'all', team: 'all', dept: null };
  var decor = { on: false, list: [], sel: null, uid: 0, drag: null };

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  var stLabel = { run: '가동', ok: '완료', wait: '결재·대기' };
  var stClass = { run: 'run', ok: 'ok', wait: 'wait' };

  function fmt(n) {
    if (typeof n !== 'number') return n;
    return n.toLocaleString('ko-KR');
  }
  function clampNum(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------------- 잠금 · 복호화 (Web Crypto API) ---------------- */
  var subtle = (window.crypto && window.crypto.subtle) || null;

  function b64ToBytes(s) {
    var bin = atob(String(s || '').replace(/\s+/g, '')), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function bytesToB64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }

  /* PBKDF2-SHA-256 → AES-256-GCM (scripts/office-encrypt.mjs 와 같은 규격) */
  function deriveKey(pw, salt, iterations) {
    return subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return subtle.deriveKey(
          { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']
        );
      });
  }
  function importStoredKey(b64) {
    return subtle.importKey('raw', b64ToBytes(b64), { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
  }
  function decryptEnv(key, env) {
    return subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(env.iv) }, key, b64ToBytes(env.ct))
      .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
  }
  function fetchEnvelope() {
    return fetch(DATA_URL + '?ts=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (env) {
      if (!env || !env.ct || !env.iv || !env.kdf || !env.kdf.salt) throw new Error('암호화 데이터 형식이 아닙니다.');
      return env;
    });
  }

  function lockMsg(text, kind) {
    var m = $('lockMsg');
    if (!m) return;
    m.textContent = text || '';
    m.className = 'lock-msg' + (kind === 'info' ? ' info' : '');
  }
  function lockBusy(on, text) {
    var btn = $('lockBtn'), inp = $('lockPw');
    if (btn) { btn.disabled = !!on; btn.textContent = on ? '확인 중…' : '잠금 해제'; }
    if (inp) inp.disabled = !!on;
    if (text) lockMsg(text, 'info');
  }
  function showLock(text, kind) {
    document.body.classList.add('locked');
    var c = $('lockScreen'); if (c) c.classList.remove('hidden');
    lockMsg(text || '', kind);
    var inp = $('lockPw');
    if (inp && !text) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 80);
  }
  function hideLock() {
    document.body.classList.remove('locked');
    var c = $('lockScreen'); if (c) c.classList.add('hidden');
    var inp = $('lockPw'); if (inp) inp.value = '';
    lockMsg('');
  }

  /* 열린 뒤 바로 탭 해시로 이동 */
  function applyHash() {
    var hash = (location.hash || '').replace('#', '');
    if (['map', 'meet', 'work', 'stats', 'memo'].indexOf(hash) >= 0) {
      setTimeout(function () { showTab(hash); }, 0);
    }
  }

  /* 복호화 성공 → 키 보관(선택) → 잠금 해제 → 렌더 */
  async function openWithKey(key, env, remember) {
    var d = await decryptEnv(key, env);
    DATA = d;
    RAW_KEY = key;
    $('errBox').innerHTML = '';
    if (remember) {
      try { sessionStorage.setItem(KEY_STORE, bytesToB64(await subtle.exportKey('raw', key))); } catch (e) {}
    }
    hideLock();
    renderAll();
    applyHash();
  }

  async function unlock(pw) {
    if (busy) return;
    if (!pw) { lockMsg('비밀번호를 입력해 주세요.'); return; }
    busy = true;
    lockBusy(true, '확인 중…');
    try {
      var env = await fetchEnvelope();
      var key = await deriveKey(pw, b64ToBytes(env.kdf.salt), Number(env.kdf.iterations) || 250000);
      await openWithKey(key, env, true);
    } catch (err) {
      if (err && err.name === 'OperationError') lockMsg('비밀번호가 맞지 않습니다. 다시 확인해 주세요.');
      else lockMsg('열지 못했습니다 — ' + ((err && err.message) || '알 수 없는 오류'));
      var inp = $('lockPw');
      if (inp) { try { inp.select(); } catch (e) {} }
    } finally {
      busy = false;
      lockBusy(false);
    }
  }

  /* 5분마다 재조회 — 암호만 새로워졌으면 다시 복호화, 네트워크 실패는 화면 유지 */
  async function refresh() {
    if (!RAW_KEY) return;
    var env;
    try {
      env = await fetchEnvelope();
    } catch (e) {
      $('errBox').innerHTML = '<div class="err">암호화 데이터를 다시 불러오지 못했습니다 (' + esc(e.message) + '). 잠시 후 자동으로 다시 시도합니다.</div>';
      return;
    }
    try {
      DATA = await decryptEnv(RAW_KEY, env);
      $('errBox').innerHTML = '';
      renderAll();
    } catch (e) {
      RAW_KEY = null;
      try { sessionStorage.removeItem(KEY_STORE); } catch (e2) {}
      showLock('데이터가 새로 암호화되었습니다. 비밀번호를 다시 입력해 주세요.');
    }
  }

  async function boot() {
    tick(); setInterval(tick, 1000);
    var form = $('lockForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); unlock(($('lockPw').value || '').trim()); });

    /* 맵 보기 · 클레이 방 꾸미기 초기화 (localStorage) */
    loadRoom();
    renderClayTray();
    state.view = (lsGet(VIEW_KEY) === 'pixel') ? 'pixel' : 'clay';
    applyView();
    bindClayDrag();
    setDecor(false);

    if (!subtle) {           /* https·localhost 가 아니면 Web Crypto 를 쓸 수 없다 */
      showLock('이 화면은 https(또는 localhost) 주소에서만 열 수 있습니다.');
      lockBusy(true);
      return;
    }

    var stored = null;
    try { stored = sessionStorage.getItem(KEY_STORE); } catch (e) {}
    if (stored) {
      busy = true;
      showLock('잠금 해제 중…', 'info');
      lockBusy(true, '잠금 해제 중…');
      try {
        await openWithKey(await importStoredKey(stored), await fetchEnvelope(), false);
        busy = false;
        lockBusy(false);
        return;
      } catch (e) {
        try { sessionStorage.removeItem(KEY_STORE); } catch (e2) {}
        busy = false;
        lockBusy(false);
        showLock('');
        return;
      }
    }
    showLock('');
  }

  function mention(t) {
    return esc(t).replace(/@([가-힣A-Za-z0-9_]+)/g, '<span class="mention">@$1</span>');
  }

  /* ---------------- 시계 ---------------- */
  function tick() {
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    $('clock').textContent = hh + ':' + mm + ':' + ss;
  }

  /* ---------------- 공통 ---------------- */
  function deptById(id) {
    var list = (DATA && DATA.departments) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function statusTag(s) {
    var k = stClass[s] || 'run';
    return '<span class="st ' + k + '">' + (stLabel[s] || s) + '</span>';
  }

  /* ---------------- 탭 ---------------- */
  function showTab(name) {
    state.tab = name;
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-tab') === name;
      tabs[i].classList.toggle('on', on);
    }
    var panes = document.querySelectorAll('.pane');
    for (var j = 0; j < panes.length; j++) {
      panes[j].classList.toggle('on', panes[j].id === 'pane-' + name);
    }
    if (history.replaceState) history.replaceState(null, '', '#' + name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- 오피스 맵 ---------------- */
  function renderMap() {
    var d = DATA;
    var st = d.stats || {};
    $('headline').textContent = d.headline || '';
    $('heroTitle').textContent = '대표 지휘실 · ' + ((d.ceo && d.ceo.name) || '');
    $('heroNote').textContent = (d.ceo && d.ceo.note) || '';
    $('heroBadge').textContent = '봇 ' + (st.bots || 0) + '명';
    $('mapStat').textContent = '방 ' + (st.rooms || 0) + ' · 봇 ' + (st.bots || 0);
    var apCount = Number(st.approvals) || 0;
    var apEl = $('hotAp');
    if (apEl) {
      apEl.textContent = apCount > 0 ? String(apCount) : '';
      apEl.classList.toggle('hidden', apCount <= 0);
    }
    $('hotMeet').textContent = String(((d.meeting || []).filter(function (m) { return m.room === 'hall'; })).length);

    var deptCnt = $('deptCount');
    if (deptCnt) deptCnt.textContent = '부서 ' + (d.departments || []).length + '팀';
    document.querySelectorAll('.zbtn').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-room') === state.room);
    });

    renderChips();
    renderPlan();
    renderQuick();
    renderDetail();
  }

  /* ---------------- 오피스 맵 — 보기 전환 · 클레이 방 꾸미기 ---------------- */
  function applyView() {
    var clay = state.view !== 'pixel';
    document.querySelectorAll('#viewSeg button').forEach(function (b) {
      var on = b.getAttribute('data-view') === (clay ? 'clay' : 'pixel');
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $('clayView').classList.toggle('hidden', !clay);
    var zb = $('zoneBar');
    if (zb) zb.classList.toggle('hidden', !clay);
    $('pixelView').classList.toggle('hidden', clay);
    var dt = $('decorToggle');
    if (dt) dt.classList.toggle('hidden', !clay);
    if (!clay && decor.on) setDecor(false);
  }

  function setView(v) {
    state.view = (v === 'pixel') ? 'pixel' : 'clay';
    lsSet(VIEW_KEY, state.view);
    applyView();
  }

  function defaultRoomList() {
    return DEFAULT_ROOM.map(function (it, i) {
      return { id: 'd' + i, k: it.k, x: it.x, y: it.y, s: it.s || 1, f: it.f ? 1 : 0 };
    });
  }

  function loadRoom() {
    decor.list = [];
    var raw = lsGet(ROOM_KEY);
    if (raw == null) { decor.list = defaultRoomList(); return; }
    try {
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      decor.list = arr.filter(function (it) {
        return it && typeof it.k === 'string' && CLAY_ITEMS[it.k];
      }).map(function (it, i) {
        return {
          id: (typeof it.id === 'string' && it.id) ? it.id : ('c' + i),
          k: it.k,
          x: clampNum(Number(it.x) || 50, 2, 98),
          y: clampNum(Number(it.y) || 50, 2, 98),
          s: clampNum(Number(it.s) || 1, S_MIN, S_MAX),
          f: it.f ? 1 : 0
        };
      });
    } catch (e) { decor.list = []; }
  }

  function saveRoom() { lsSet(ROOM_KEY, JSON.stringify(decor.list)); }
  function clayById(id) {
    for (var i = 0; i < decor.list.length; i++) if (decor.list[i].id === id) return decor.list[i];
    return null;
  }

  function renderRoom() {
    var layer = $('clayLayer');
    if (!layer) return;
    layer.innerHTML = decor.list.map(function (it, i) {
      var def = CLAY_ITEMS[it.k];
      if (!def) return '';
      return '<img class="citem' + (decor.sel === it.id ? ' sel' : '') + '" data-cid="' + esc(it.id) + '"' +
        ' src="./clay/' + esc(it.k) + '.webp" alt="" draggable="false" decoding="async"' +
        ' style="left:' + it.x.toFixed(2) + '%;top:' + it.y.toFixed(2) + '%;width:' + (def.w * it.s).toFixed(2) +
        '%;z-index:' + (i + 1) + ';transform:translate(-50%,-100%)' + (it.f ? ' scaleX(-1)' : '') + '">';
    }).join('');
    var sel = decor.sel ? clayById(decor.sel) : null;
    var idx = sel ? decor.list.indexOf(sel) : -1;
    var label = $('decorSel');
    if (label) label.textContent = sel ? ('선택: ' + CLAY_ITEMS[sel.k].n) : '소품을 눌러 선택하세요';
    document.querySelectorAll('[data-clayact]').forEach(function (b) {
      var a = b.getAttribute('data-clayact');
      if (a === 'default' || a === 'clear') return;
      b.disabled = !sel;
      if (a === 'forward' && idx === decor.list.length - 1) b.disabled = true;
      if (a === 'backward' && idx === 0) b.disabled = true;
    });
  }

  function renderClayTray() {
    var tray = $('decorTray');
    if (!tray) return;
    tray.innerHTML = CLAY_ORDER.map(function (k) {
      var def = CLAY_ITEMS[k];
      return '<button type="button" class="claybtn" data-clay="' + k + '" title="' + esc(def.n) + ' 추가">' +
        '<img src="./clay/' + k + '.webp" alt="" draggable="false"><span class="lb">' + esc(def.n) + '</span></button>';
    }).join('');
  }

  function setDecor(on) {
    var clay = state.view !== 'pixel';
    decor.on = !!(on && clay);
    var btn = $('decorToggle');
    if (btn) {
      btn.classList.toggle('on', decor.on);
      btn.setAttribute('aria-pressed', decor.on ? 'true' : 'false');
      btn.textContent = decor.on ? '✅ 완료' : '🪑 꾸미기';
    }
    var panel = $('decorPanel');
    if (panel) panel.classList.toggle('hidden', !decor.on);
    var view = $('clayView');
    if (view) view.classList.toggle('decor-on', decor.on);
    if (!decor.on) decor.sel = null;
    decor.drag = null;
    renderRoom();
  }

  function spawnClay(k) {
    var def = CLAY_ITEMS[k];
    if (!def || state.view === 'pixel') return;
    if (!decor.on) setDecor(true);
    var n = decor.list.length;
    var ox = n ? ((n % 5) - 2) * 6 : 0, oy = n ? (((Math.floor(n / 5)) % 4) - 1.5) * 4 : 0;
    var it = {
      id: 'c' + Date.now().toString(36) + (++decor.uid),
      k: k,
      x: clampNum(51 + ox, 8, 92),
      y: clampNum(74 + oy, 10, 92),
      s: 1,
      f: 0
    };
    decor.list.push(it);
    decor.sel = it.id;
    saveRoom();
    renderRoom();
  }

  function clayAction(act) {
    if (act === 'default' || act === 'clear') {
      if (act === 'default') {
        if (!window.confirm('기본 배치로 되돌릴까요? 지금 꾸민 배치는 사라집니다.')) return;
        decor.list = defaultRoomList();
      } else {
        if (!decor.list.length) return;
        if (!window.confirm('방을 비울까요? 모든 소품을 치워 빈 다락방이 됩니다.')) return;
        decor.list = [];
      }
      decor.sel = null;
      saveRoom();
      renderRoom();
      return;
    }
    var sel = decor.sel ? clayById(decor.sel) : null;
    if (!sel) return;
    var def = CLAY_ITEMS[sel.k];
    var idx = decor.list.indexOf(sel);
    if (act === 'smaller') sel.s = clampNum(sel.s / 1.15, Math.max(S_MIN, 3.2 / def.w), S_MAX);
    else if (act === 'bigger') sel.s = clampNum(sel.s * 1.15, S_MIN, Math.min(S_MAX, 48 / def.w));
    else if (act === 'flip') sel.f = sel.f ? 0 : 1;
    else if (act === 'forward') { if (idx < decor.list.length - 1) { decor.list.splice(idx, 1); decor.list.splice(idx + 1, 0, sel); } }
    else if (act === 'backward') { if (idx > 0) { decor.list.splice(idx, 1); decor.list.splice(idx - 1, 0, sel); } }
    else if (act === 'remove') { decor.list.splice(idx, 1); decor.sel = null; }
    else return;
    saveRoom();
    renderRoom();
  }

  function bindClayDrag() {
    var layer = $('clayLayer');
    var view = $('clayView');
    if (!layer || !view) return;
    layer.addEventListener('pointerdown', function (e) {
      if (!decor.on) return;
      var el = e.target.closest ? e.target.closest('.citem') : null;
      if (!el) return;
      var id = el.getAttribute('data-cid');
      var it = clayById(id);
      if (!it) return;
      if (e.preventDefault) e.preventDefault();
      var rect = view.getBoundingClientRect();
      decor.sel = id;
      decor.drag = {
        id: id, pid: e.pointerId, rect: rect, moved: false,
        dx: e.clientX - (rect.left + rect.width * it.x / 100),
        dy: e.clientY - (rect.top + rect.height * it.y / 100)
      };
      if (el.setPointerCapture && e.pointerId != null) { try { el.setPointerCapture(e.pointerId); } catch (er) {} }
      renderRoom();
      var selEl = layer.querySelector('.citem[data-cid="' + id + '"]');
      if (selEl) selEl.classList.add('dragging');
    });
    function moveHandler(e) {
      if (!decor.on || !decor.drag) return;
      if (decor.drag.pid != null && e.pointerId != null && e.pointerId !== decor.drag.pid) return;
      var it = clayById(decor.drag.id);
      if (!it) return;
      var rect = decor.drag.rect;
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      it.x = clampNum(((e.clientX - decor.drag.dx - rect.left) / rect.width) * 100, 2, 98);
      it.y = clampNum(((e.clientY - decor.drag.dy - rect.top) / rect.height) * 100, 2, 98);
      decor.drag.moved = true;
      var el = layer.querySelector('.citem[data-cid="' + it.id + '"]');
      if (el) { el.style.left = it.x.toFixed(2) + '%'; el.style.top = it.y.toFixed(2) + '%'; }
    }
    function endHandler(e) {
      if (!decor.drag) return;
      if (decor.drag.pid != null && e.pointerId != null && e.pointerId !== decor.drag.pid) return;
      var id = decor.drag.id, moved = decor.drag.moved;
      decor.drag = null;
      var el = layer.querySelector('.citem[data-cid="' + id + '"]');
      if (el) el.classList.remove('dragging');
      if (moved) saveRoom();
    }
    window.addEventListener('pointermove', moveHandler, { passive: false });
    window.addEventListener('pointerup', endHandler);
    window.addEventListener('pointercancel', endHandler);
    view.addEventListener('click', function (e) {
      if (!decor.on) return;
      if (e.target.closest && e.target.closest('.citem')) return;
      if (decor.sel) { decor.sel = null; renderRoom(); }
    });
  }

  function renderChips() {
    var rooms = [
      { id: 'dept', icon: '💼', name: '부서 전체' },
      { id: 'ceo', icon: '👑', name: '대표 지휘실' },
      { id: 'meet', icon: '🏛️', name: '대회의실' },
      { id: 'lounge', icon: '☕', name: '라운지' }
    ];
    var html = rooms.map(function (r) {
      return '<button class="chip' + (state.room === r.id ? ' on' : '') + '" type="button" data-roomchip="' + r.id + '">' + r.icon + ' ' + esc(r.name) + '</button>';
    }).join('');
    (DATA.departments || []).forEach(function (dp) {
      html += '<button class="chip' + (state.room === dp.id ? ' on' : '') + '" type="button" data-roomchip="' + dp.id + '"><i class="' + (stClass[dp.status] || 'run') + '"></i>' + esc(dp.icon + ' ' + (dp.short || dp.name)) + '</button>';
    });
    $('roomChips').innerHTML = html;
  }

  function renderPlan() {
    var html = '';
    html += '<button class="zone ceo" type="button" data-roomchip="ceo"><span class="zn">👑 대표 지휘실</span><span class="zp">' +
      esc(DATA.ceo && DATA.ceo.note ? DATA.ceo.note : '결재 대기') + '</span></button>';
    html += '<button class="zone meet" type="button" data-roomchip="meet"><span class="zn">🏛️ 대회의실</span><span class="zp">회의·논의 ' +
      ((DATA.meeting || []).filter(function (m) { return m.room === 'hall'; }).length) + '건</span></button>';
    var depts = DATA.departments || [];
    depts.forEach(function (dp, i) {
      var wide = (depts.length % 2 === 1 && i === depts.length - 1) ? ' wide' : '';
      html += '<button class="zone' + wide + (state.room === dp.id ? ' on' : '') + '" type="button" data-roomchip="' + dp.id + '">' +
        '<span class="zn">' + esc(dp.icon + ' ' + dp.name) + '</span>' +
        '<span class="zp">' + esc(dp.bubble || '') + '</span>' +
        '<span class="zbar"><i style="width:' + (dp.progress || 0) + '%"></i></span></button>';
    });
    var loungeMsg = ((DATA.meeting || []).filter(function (m) { return m.room === 'lounge'; }).pop() || {}).text || '팀 소식·공지';
    html += '<button class="zone lounge" type="button" data-roomchip="lounge"><span class="zn">☕ 라운지</span><span class="zp">' +
      esc(loungeMsg.slice(0, 42)) + '</span></button>';
    $('plan').innerHTML = html;
  }

  function timeSortKey(t) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
    return m ? (Number(m[1]) * 60 + Number(m[2])) : 9999;
  }

  /* 🗓️ 오늘의 처리 — 암호화 데이터(logs)를 시간순 타임라인으로 */
  function renderQuick() {
    var logs = (DATA.logs || []).map(function (l, i) { return { t: l.t || '', text: l.text || '', i: i }; });
    logs.sort(function (a, b) { return (timeSortKey(a.t) - timeSortKey(b.t)) || (a.i - b.i); });
    if (!logs.length) {
      var fallback = [];
      (DATA.completed || []).forEach(function (g) {
        (g.items || []).forEach(function (it) { fallback.push({ t: g.team || '', text: String(it), i: fallback.length }); });
      });
      logs = fallback;
    }
    $('quickCnt').textContent = logs.length + '건';
    if (!logs.length) { $('quickBody').innerHTML = '<div class="empty">오늘의 처리 기록이 없습니다.</div>'; return; }
    var html = '<ol class="tl">';
    logs.forEach(function (l, idx) {
      var text = String(l.text || '');
      var cut = text.indexOf(' — ');
      var head = cut > 0 ? text.slice(0, cut) : '';
      var body = cut > 0 ? text.slice(cut + 3) : text;
      var expandable = body.length > 80;
      html += '<li class="tl-item" data-tlidx="' + idx + '"><time>' + esc(l.t) + '</time><span class="dot" aria-hidden="true"></span>' +
        '<button type="button" class="tl-card" data-tl="' + idx + '">' +
        (head ? '<b class="tl-h">' + esc(head) + '</b>' : '') +
        '<span class="tl-b">' + esc(body) + '</span>' +
        (expandable ? '<span class="tl-more"></span>' : '') + '</button></li>';
    });
    html += '</ol>';
    $('quickBody').innerHTML = html;
  }

  function deptDetail(dp) {
    var html = '<div class="dt-hd"><span class="nm">' + esc(dp.icon + ' ' + dp.name) + '</span>' + statusTag(dp.status) +
      '<span class="dt-time">' + esc(dp.updated || '') + '</span></div>';
    html += '<div class="chips">' + (dp.channels || []).map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>';
    html += '<div class="bar ' + (stClass[dp.status] || '') + '"><i style="width:' + (dp.progress || 0) + '%"></i></div>';
    html += '<div class="pct"><span>진행률</span><span>' + (dp.progress || 0) + '%</span></div>';
    if ((dp.tasks || []).length) {
      html += '<ul class="tasks">' + dp.tasks.map(function (t) {
        return '<li class="' + (t.state || 'run') + '"><i></i><span>' + esc(t.text) + '</span></li>';
      }).join('') + '</ul>';
    }
    if ((dp.queue || []).length) {
      html += '<div class="note" style="border-top:1px dashed var(--line);margin-top:12px"><b style="color:var(--wood)">예약 큐</b><br>' +
        dp.queue.map(function (q) { return '<b style="font-variant-numeric:tabular-nums">' + esc(q.t) + '</b> ' + esc(q.text); }).join('<br>') + '</div>';
    }
    if ((dp.links || []).length) {
      html += '<div class="links">' + dp.links.map(function (l) { return '<a href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.text) + '</a>'; }).join('') + '</div>';
    }
    if (dp.note) html += '<p class="note">' + esc(dp.note) + '</p>';
    return html;
  }

  /* 모바일에서 팀을 열면 상세 카드가 고정 탭바에 가리지 않도록 그 아래로 스크롤한다 */
  function scrollToDetail() {
    var p = $('detailPanel');
    if (!p) return;
    var tabs = document.querySelector('.tabs');
    var gap = (tabs ? tabs.getBoundingClientRect().height : 0) + 10;
    var top = p.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - gap;
    window.scrollTo({ top: top > 0 ? top : 0, behavior: 'smooth' });
  }

  function renderDetail() {
    var body = $('detailBody');
    var r = state.room;

    if (r === 'dept' || !r) {
      $('detailTitle').textContent = '📋 부서 상세';
      $('detailHint').textContent = '전체 ' + (DATA.departments || []).length + '팀';
      var html = '<div class="dt-hd"><span class="nm">오피스 전체</span>' + statusTag('run') + '</div>' +
        '<div class="chips"><span>' + (DATA.stats.teams || 0) + '팀</span><span>봇 ' + (DATA.stats.bots || 0) + '명</span><span>결재 ' + (DATA.stats.approvals || 0) + '건</span></div>';
      html += (DATA.departments || []).map(function (dp) {
        return '<button class="dept-row" type="button" data-deptrow="' + dp.id + '">' +
          '<span class="ic">' + esc(dp.icon) + '</span>' +
          '<span><span class="nm">' + esc(dp.name) + '</span><span class="bb">' + esc(dp.bubble || '') + '</span></span>' +
          '<span class="pc">' + (dp.progress || 0) + '%</span></button>';
      }).join('');
      html += '<p class="note">팀을 누르면 상세가 열립니다.</p>';
      body.innerHTML = html;
      return;
    }

    if (r === 'ceo') {
      $('detailTitle').textContent = '👑 대표 결재함';
      $('detailHint').textContent = '결재 ' + ((DATA.approvals || []).length) + '건';
      var ap = DATA.approvals || [];
      body.innerHTML = '<div class="dt-hd"><span class="nm">' + esc(DATA.ceo.name) + ' 대표</span>' + statusTag(ap.length ? 'wait' : 'ok') + '</div>' +
        '<p class="note" style="margin-top:8px;border:0;padding:0">' + esc(DATA.ceo.bubble || '') + '</p>' +
        (ap.length ? ap.map(function (a) {
          return '<div class="ap' + (a.urgent ? ' urgent' : '') + '" style="margin-top:9px"><span class="ico">' + esc(a.icon) + '</span>' +
            '<div><h3>' + esc(a.title) + (a.urgent ? '<span class="dday">급함</span>' : '') + '</h3>' +
            '<p class="sub">' + esc(a.team + ' · ' + a.meta) + '</p>' +
            '<div class="opts">' + (a.options || []).map(function (o, i) { return '<span' + (i === 0 ? '' : ' class="q"') + '>' + esc(o) + '</span>'; }).join('') + '</div></div></div>';
        }).join('') : '<div class="empty">대기 중인 결재가 없습니다.</div>') +
        '<div class="links"><a href="#" data-goto="work">작업실에서 전체 보기</a></div>';
      return;
    }

    if (r === 'meet') {
      $('detailTitle').textContent = '🏛️ 대회의실';
      var hall = (DATA.meeting || []).filter(function (m) { return m.room === 'hall'; });
      $('detailHint').textContent = hall.length + '건';
      body.innerHTML = '<div class="dt-hd"><span class="nm">오늘의 대회의실</span>' + statusTag('run') + '</div>' +
        (hall.length ? '<ul class="tasks">' + hall.map(function (m) {
          return '<li class="run"><i></i><span><b style="color:var(--wood);font-variant-numeric:tabular-nums">' + esc(m.t) + '</b> ' + esc(m.name || m.team) + ' — ' + esc(m.text) + '</span></li>';
        }).join('') + '</ul>' : '<div class="empty">오늘 회의 기록이 없습니다.</div>') +
        '<div class="links"><a href="#" data-goto="meet">회의실 전체 보기</a></div>';
      return;
    }

    if (r === 'lounge') {
      $('detailTitle').textContent = '☕ 라운지';
      var lounge = (DATA.meeting || []).filter(function (m) { return m.room === 'lounge'; });
      $('detailHint').textContent = lounge.length + '건';
      body.innerHTML = '<div class="dt-hd"><span class="nm">가벼운 이야기·공지</span>' + statusTag('ok') + '</div>' +
        (lounge.length ? '<ul class="tasks">' + lounge.map(function (m) {
          return '<li class="done"><i></i><span><b style="color:var(--wood);font-variant-numeric:tabular-nums">' + esc(m.t) + '</b> ' + esc(m.name || m.team) + ' — ' + esc(m.text) + '</span></li>';
        }).join('') + '</ul>' : '<div class="empty">라운지 소식이 없습니다.</div>') +
        '<div class="links"><a href="#" data-goto-meet="ideas">📚 서재 열기</a></div>';
      return;
    }

    var dp = deptById(r);
    if (!dp) { body.innerHTML = '<div class="empty">부서를 찾을 수 없습니다.</div>'; return; }
    $('detailTitle').textContent = '📋 ' + (dp.short || dp.name);
    $('detailHint').textContent = (dp.progress || 0) + '%';
    body.innerHTML = deptDetail(dp);
  }

  /* ---------------- 회의실 ---------------- */
  /* 서재(shelf) 전자책형 카드 스타일 — 데이터와 무관한 일반 구조 스타일만 */
  function ensureShelfStyle() {
    if ($('shelfStyle')) return;
    var s = document.createElement('style');
    s.id = 'shelfStyle';
    s.textContent =
      '.shelftabs{padding-top:9px;margin-top:8px;border-top:1px dashed var(--line)}' +
      '.shelfmsg .shelf-card{background:var(--card);border:1px solid var(--line);border-left:3px solid #DBB985;border-radius:4px 15px 15px 15px;padding:11px 13px 12px;box-shadow:0 4px 12px -12px rgba(93,60,24,.6);min-width:0}' +
      '.shelfmsg .shelf-title{font-size:15px;font-weight:900;letter-spacing:-.5px;color:var(--ink);line-height:1.4;margin-top:1px}' +
      '.shelfmsg .shelf-sub{font-size:10.5px;color:var(--muted);line-height:1.5;margin-top:3px;letter-spacing:-.2px}' +
      '.shelfmsg .shelf-body{margin-top:9px;padding:9px 0 0;border:0;border-top:1px dashed var(--line);border-radius:0;background:transparent;box-shadow:none;white-space:pre-wrap;font-size:12px;line-height:1.75}';
    document.head.appendChild(s);
  }

  function shelfList() {
    var out = [], seen = {};
    (DATA.meeting || []).forEach(function (m) {
      if (m.room !== 'ideas' || !m.shelf || seen[m.shelf]) return;
      seen[m.shelf] = 1;
      out.push({ id: m.shelf, label: m.shelfLabel || m.shelf });
    });
    return out;
  }

  function renderShelfTabs() {
    var rt = $('roomTabs');
    if (!rt) return;
    var box = $('shelfTabs');
    if (state.mroom !== 'ideas') { if (box) box.style.display = 'none'; return; }
    ensureShelfStyle();
    if (!box) {
      box = document.createElement('div');
      box.id = 'shelfTabs';
      box.className = 'roomtabs shelftabs';
      rt.parentNode.insertBefore(box, rt.nextSibling);
    }
    box.style.display = '';
    var shelves = shelfList();
    var html = '<button class="chip' + (state.shelf === 'all' ? ' on' : '') + '" type="button" data-shelf="all">전체</button>';
    html += shelves.map(function (s) {
      return '<button class="chip' + (state.shelf === s.id ? ' on' : '') + '" type="button" data-shelf="' + esc(s.id) + '">' + esc(s.label) + '</button>';
    }).join('');
    box.innerHTML = html;
  }

  function renderMeet() {
    var all = DATA.meeting || [];
    $('meetCnt').textContent = all.length + '건';

    var roomChips = [
      { id: 'all', label: '전체' }, { id: 'hall', label: '🏛️ 대회의실' }, { id: 'ceo', label: '👑 지휘실' },
      { id: 'lounge', label: '☕ 라운지' }, { id: 'ideas', label: '📚 서재' }, { id: 'team', label: '💼 부서별' }
    ];
    $('roomTabs').innerHTML = roomChips.map(function (c) {
      return '<button class="chip' + (state.mroom === c.id ? ' on' : '') + '" type="button" data-mroom="' + c.id + '">' + esc(c.label) + '</button>';
    }).join('');
    renderShelfTabs();

    var teams = [{ id: 'all', label: '@all' }];
    (DATA.departments || []).forEach(function (dp) { teams.push({ id: dp.id, label: '@' + (dp.handle || dp.short || dp.name) }); });
    $('mentionChips').innerHTML = teams.map(function (t) {
      return '<button class="mchip' + (state.team === t.id ? ' on' : '') + '" type="button" data-team="' + t.id + '">' + esc(t.label) + '</button>';
    }).join('');

    var list = all.filter(function (m) {
      if (state.mroom === 'team') { if (m.room === 'hall' || m.room === 'ceo' || m.room === 'lounge' || m.room === 'ideas') return false; }
      else if (state.mroom !== 'all' && m.room !== state.mroom) return false;
      if (state.mroom === 'ideas' && state.shelf !== 'all' && m.shelf !== state.shelf) return false;
      if (state.team !== 'all' && m.dept !== state.team && !(m.teamAll)) return false;
      return true;
    });

    if (!list.length) { $('feed').innerHTML = '<div class="empty">이 방에는 아직 보고가 없습니다.</div>'; return; }
    $('feed').innerHTML = list.map(function (m) {
      if (m.room === 'ideas' && (m.shelf || m.title)) {
        return '<div class="msg shelfmsg">' +
          '<span class="av">' + esc(m.icon || '📚') + '</span>' +
          '<div class="shelf-card"><div class="mhead"><b>' + esc(m.name || '') + '</b>' +
          (m.roomLabel ? '<span class="role">' + esc(m.roomLabel) + '</span>' : '') +
          (m.status ? '<span class="st ' + esc(m.tone || 'run') + '">' + esc(m.status) + '</span>' : '') +
          (m.t ? '<time>' + esc(m.t) + '</time>' : '') + '</div>' +
          (m.title ? '<div class="shelf-title">' + esc(m.title) + '</div>' : '') +
          (m.subtitle ? '<div class="shelf-sub">' + esc(m.subtitle) + '</div>' : '') +
          '<div class="bubble shelf-body">' + mention(m.text || '') + '</div></div></div>';
      }
      var sec = m.room === 'hall' || m.room === 'ceo';
      return '<div class="msg' + (sec ? ' sec' : '') + '">' +
        '<span class="av">' + esc(m.icon || '💬') + '</span>' +
        '<div><div class="mhead"><b>' + esc(m.name || '') + '</b>' +
        (m.role ? '<span class="role">' + esc(m.role) + '</span>' : '') +
        (m.dept ? '<span class="role">' + esc(m.roomLabel || '') + '</span>' : '') +
        '<time>' + esc(m.t) + '</time></div>' +
        '<div class="bubble">' + mention(m.text) + '</div></div></div>';
    }).join('');
  }

  /* ---------------- 작업실 ---------------- */
  function renderWork() {
    var ap = DATA.approvals || [];
    var done = DATA.completed || [];
    $('apCnt').textContent = ap.length + '건';
    $('apN').textContent = String(ap.length);
    $('doneN').textContent = String(done.reduce(function (n, g) { return n + (g.items || []).length; }, 0));

    var html = '';
    if (state.wt === 'todo') {
      html = ap.length ? ap.map(function (a) {
        return '<div class="ap' + (a.urgent ? ' urgent' : '') + '"><span class="ico">' + esc(a.icon) + '</span>' +
          '<div><h3>' + esc(a.title) + (a.urgent ? '<span class="dday">급함</span>' : '') + '</h3>' +
          '<p class="sub">' + esc(a.team) + ' · ' + esc(a.meta) + '</p>' +
          '<div class="opts">' + (a.options || []).map(function (o, i) { return '<span' + (i === 0 ? '' : ' class="q"') + '>' + esc(o) + '</span>'; }).join('') + '</div>' +
          (a.note ? '<p class="sub" style="margin-top:6px">' + esc(a.note) + '</p>' : '') + '</div></div>';
      }).join('') : '<div class="empty">대기 중인 결재가 없습니다.</div>';
    } else {
      html = done.length ? done.map(function (g) {
        return '<div class="team"><h3>' + esc(g.icon + ' ' + g.team) + '<span class="ok">' + (g.items || []).length + '건</span></h3><ul>' +
          (g.items || []).map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + '</ul></div>';
      }).join('') : '<div class="empty">처리 기록이 없습니다.</div>';
    }
    $('workList').innerHTML = html;

    var depts = DATA.departments || [];
    $('deptN').textContent = depts.length + '팀';
    $('board').innerHTML = depts.map(function (dp, di) {      var tasks = dp.tasks || [], queue = dp.queue || [];
      var run = tasks.filter(function (t) { return t.state === 'run'; });
      var wait = tasks.filter(function (t) { return t.state === 'wait'; });
      var d = tasks.filter(function (t) { return t.state === 'done'; });
      function grp(title, cls, arr, timed) {
        if (!arr.length) return '';
        return '<div class="grp"><h4><span class="k ' + cls + '">' + title + '</span></h4><ul>' +
          arr.map(function (t) {
            return '<li>' + (timed ? '<span class="t">' + esc(t.t) + '</span>' : '') + '<span>' + esc(t.text) + '</span></li>';
          }).join('') + '</ul></div>';
      }
      return '<details class="deptcard"' + (di === 0 ? ' open' : '') + '><summary>' +
        '<span class="ic">' + esc(dp.icon) + '</span>' +
        '<span><span class="nm">' + esc(dp.name) + '</span><span class="sub">' + esc(dp.bubble || '') + '</span></span>' +
        '<span class="arrow"></span></summary><div class="body">' +
        grp('진행 중', 'run', run) + grp('대기·확인', 'queue', wait) + grp('완료', 'done', d) +
        (queue.length ? '<div class="grp"><h4><span class="k queue">예약 큐</span></h4><ul>' +
          queue.map(function (q) { return '<li><span class="t">' + esc(q.t) + '</span><span>' + esc(q.text) + '</span></li>'; }).join('') + '</ul></div>' : '') +
        '</div></details>';
    }).join('');
  }

  /* ---------------- 부서현황 ---------------- */
  function renderStats() {
    var chans = DATA.channels || [];
    $('statsAt').textContent = (DATA.stats_at || DATA.updated || '').replace('T', ' ').slice(5, 16);
    var max = 1;
    chans.forEach(function (c) { if (typeof c.last === 'number' && c.last > max) max = c.last; });

    $('chanGrid').innerHTML = chans.map(function (c) {
      var delta = '';
      if (typeof c.last === 'number' && typeof c.prev === 'number') {
        if (c.prev === 0 && c.last > 0) delta = '<span class="delta up">신규 ' + fmt(c.last) + '</span>';
        else if (c.prev === 0) delta = '<span class="delta flat">변동 없음</span>';
        else {
          var p = ((c.last - c.prev) / c.prev) * 100;
          var cls = p > 0.5 ? 'up' : (p < -0.5 ? 'dn' : 'flat');
          delta = '<span class="delta ' + cls + '">' + (p > 0 ? '+' : '') + p.toFixed(1) + '%</span>';
        }
      }
      var w = typeof c.last === 'number' ? Math.max(4, Math.round(Math.sqrt(c.last / max) * 100)) : 4;
      return '<div class="chan"><div class="top"><span>' + esc(c.icon || '📊') + '</span><span class="nm">' + esc(c.name) + '</span>' +
        (c.tag ? '<span class="tg">' + esc(c.tag) + '</span>' : '') + '<span class="st">' + statusTag(c.status) + '</span></div>' +
        '<div class="nums"><span class="big">' + (typeof c.last === 'number' ? fmt(c.last) : esc(c.last)) +
        '<small>' + esc(c.unit || '') + '</small></span>' + delta + '</div>' +
        '<div class="track"><i style="width:' + w + '%"></i></div>' +
        '<div class="cap"><span>' + esc(c.at || '') + '</span><span>' + esc(c.prevLabel || (typeof c.prev === 'number' ? '직전 ' + fmt(c.prev) : '')) + '</span></div>' +
        '<p class="note" style="margin-top:8px;padding-top:7px">' + esc(c.note || '') + '</p></div>';
    }).join('');

    var rev = DATA.revenue || [];
    $('revCnt').textContent = rev.length + '개';
    $('revList').innerHTML = rev.map(function (r) {
      return '<div class="revrow"><span class="ic">' + esc(r.icon) + '</span>' +
        '<span><span class="nm">' + esc(r.name) + '</span><span class="note2">' + esc(r.note) + '</span></span>' +
        '<span class="v">' + esc(r.value) + '</span></div>';
    }).join('');
  }

  /* ---------------- 메모 ---------------- */
  function renderMemo() {
    var m = DATA.memo || {};
    $('memoPrinciples').innerHTML = (m.principles || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    $('memoBounds').innerHTML = (m.boundaries || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    $('changelog').innerHTML = (m.changelog || []).map(function (c) {
      return '<div class="row"><time>' + esc(c.t) + '</time><span><span class="v">' + esc(c.v) + '</span>' + esc(c.text) + '</span></div>';
    }).join('');
    $('logList').innerHTML = (DATA.logs || []).map(function (l) {
      return '<div><time>' + esc(l.t) + '</time><span>' + esc(l.text) + '</span></div>';
    }).join('');
  }

  /* ---------------- 이벤트 ---------------- */
  function renderAll() {
    if (!DATA) return;
    renderMap(); renderMeet(); renderWork(); renderStats(); renderMemo();
    $('stamp').textContent = '기준 ' + String(DATA.updated || '').replace('T', ' ').slice(0, 16);
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tab],[data-view],[data-decor-toggle],[data-clayact],[data-clay],[data-tl],[data-room],[data-roomchip],[data-deptrow],[data-wtab],[data-mroom],[data-shelf],[data-team],[data-goto],[data-goto-meet]') : null;
    if (!t) return;

    if (t.hasAttribute('data-tab')) { showTab(t.getAttribute('data-tab')); return; }

    if (t.hasAttribute('data-view')) { setView(t.getAttribute('data-view')); return; }

    if (t.hasAttribute('data-decor-toggle')) { setDecor(!decor.on); return; }

    if (t.hasAttribute('data-clayact')) { clayAction(t.getAttribute('data-clayact')); return; }

    if (t.hasAttribute('data-clay')) {
      spawnClay(t.getAttribute('data-clay'));
      return;
    }

    if (t.hasAttribute('data-tl')) {
      var li = t.closest('.tl-item');
      if (li && li.querySelector('.tl-more')) li.classList.toggle('open');
      return;
    }

    if (t.hasAttribute('data-goto-meet')) {
      e.preventDefault();
      state.mroom = t.getAttribute('data-goto-meet') || 'all';
      state.shelf = 'all';
      renderMeet();
      showTab('meet');
      return;
    }

    if (t.hasAttribute('data-room') || t.hasAttribute('data-roomchip')) {
      state.room = t.getAttribute('data-room') || t.getAttribute('data-roomchip');
      document.querySelectorAll('.zbtn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-room') === state.room); });
      renderChips(); renderPlan(); renderDetail();
      if (window.innerWidth < 940) scrollToDetail();
      return;
    }

    if (t.hasAttribute('data-deptrow')) {
      state.room = t.getAttribute('data-deptrow');
      renderChips(); renderPlan(); renderDetail();
      if (window.innerWidth < 940) scrollToDetail();
      return;
    }

    if (t.hasAttribute('data-wtab')) {
      state.wt = t.getAttribute('data-wtab');
      document.querySelectorAll('#workSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-wtab') === state.wt); });
      renderWork();
      return;
    }

    if (t.hasAttribute('data-mroom')) { state.mroom = t.getAttribute('data-mroom'); renderMeet(); return; }
    if (t.hasAttribute('data-shelf')) { state.shelf = t.getAttribute('data-shelf'); renderMeet(); return; }
    if (t.hasAttribute('data-team')) { state.team = t.getAttribute('data-team'); renderMeet(); return; }
    if (t.hasAttribute('data-goto')) { e.preventDefault(); showTab(t.getAttribute('data-goto')); return; }
  });

  /* ---------------- 시작 ---------------- */
  boot();
  setInterval(refresh, 5 * 60 * 1000);
})();
