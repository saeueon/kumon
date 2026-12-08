/* 구몬학습 태블릿 프로토타입 — 전시 체험용
   - 1133×744 고정 캔버스를 화면에 맞춰 통째로 확대·축소 (레이아웃이 깨지지 않음)
   - 화면 디자인은 Figma에서 2배 해상도로 내보낸 이미지, 움직이는 부분만 코드 */
(() => {
  'use strict';

  const W = 1133, H = 744;
  const IDLE_MS = 150 * 1000;          // 아무도 만지지 않으면 처음 화면으로
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const stage = $('#stage');

  /* ---------- 1. 스케일링 ---------- */
  let scale = 1;
  const viewportEl = $('#viewport');

  /* 남는 영역 채우기: 화면 이미지의 맨 가장자리 한 줄을 읽어 바깥으로 이어 붙임
     (이미지를 늘리거나 자르지 않으므로 글자·캐릭터 비율은 그대로) */
  const bands = { L: $('#bandL'), R: $('#bandR'), T: $('#bandT'), B: $('#bandB') };
  const edgeCache = {};
  let edgeSrc = '';
  function runsToBg(data, n, step, dir) {
    const runs = [];
    for (let i = 0; i < n; i++) {
      const o = i * step, c = `rgb(${data[o]},${data[o + 1]},${data[o + 2]})`;
      const last = runs[runs.length - 1];
      if (last && last.c === c) last.e = i + 1; else runs.push({ c, s: i, e: i + 1 });
    }
    if (runs.length === 1) return runs[0].c;
    if (runs.length > 16) { const m = runs.reduce((a, b) => (b.e - b.s > a.e - a.s ? b : a)); return m.c; }
    return `linear-gradient(${dir}, ${runs.map(r => `${r.c} ${(r.s / n * 100).toFixed(3)}% ${(r.e / n * 100).toFixed(3)}%`).join(', ')})`;
  }
  function sampleEdges(src) {
    if (edgeCache[src]) return Promise.resolve(edgeCache[src]);
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        try {
          const w = im.naturalWidth, h = im.naturalHeight;
          const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
          edgeCache[src] = {
            L: runsToBg(cx.getImageData(0, 0, 1, h).data, h, 4, 'to bottom'),
            R: runsToBg(cx.getImageData(w - 1, 0, 1, h).data, h, 4, 'to bottom'),
            T: runsToBg(cx.getImageData(0, 0, w, 1).data, w, 4, 'to right'),
            B: runsToBg(cx.getImageData(0, h - 1, w, 1).data, w, 4, 'to right'),
          };
        } catch (_) { edgeCache[src] = null; }
        res(edgeCache[src]);
      };
      im.onerror = () => res(null);
      im.src = src;
    });
  }
  function paintBands(src) {
    edgeSrc = src;
    sampleEdges(src).then(e => {
      if (edgeSrc !== src) return;
      for (const k in bands) bands[k].style.background = e ? e[k] : '';
    });
  }
  function placeBands(vw, vh, x, y, sw, sh) {
    const o = 2; // 반올림 틈이 안 보이도록 무대 뒤로 살짝 겹침
    const set = (el, l, t, w, h) => Object.assign(el.style, { left: l + 'px', top: t + 'px', width: Math.max(0, w) + 'px', height: Math.max(0, h) + 'px' });
    set(bands.L, 0, y, x + o, sh);
    set(bands.R, x + sw - o, y, vw - x - sw + o, sh);
    set(bands.T, x, 0, sw, y + o);
    set(bands.B, x, y + sh - o, sw, vh - y - sh + o);
  }
  Object.values(bands).forEach(b => b.addEventListener('click', () => { if (!$('#dim').hidden) closeModal(); }));
  // iOS(사파리·크롬) innerWidth/Height는 회전·툴바 변화 직후 예전 값을 줄 때가 있어
  // 실제 화면을 덮는 #viewport 박스 크기를 기준으로 계산
  // 홈 화면 앱(standalone)에서 iPadOS가 화면 높이를 상태 표시줄만큼 짧게 알려줘 아래에 빈 띠가 생기는 문제 보정:
  // 실제 화면(screen) 높이로 문서 높이를 맞춰 홈바 아래까지 꽉 채움
  const standaloneNow = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  function fixAppHeight() {
    const root = document.documentElement;
    if (!standaloneNow()) { root.classList.remove('app-mode'); root.style.removeProperty('--app-h'); return; }
    root.classList.add('app-mode');
    const w = window.innerWidth, h = window.innerHeight;
    const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height);
    const full = w > h ? a : b;                           // 가로면 짧은 변, 세로면 긴 변
    const ok = full >= h && full - h <= 120 && Math.abs((w > h ? b : a) - w) <= 2;  // 전체 화면 앱일 때만(분할 화면 제외)
    // 키보드가 올라와 있으면 iPad가 높이를 키보드만큼 줄여 알려줌 → 이때는 높이를 바꾸지 않음(빈 공간 방지)
    if (editing() && root.style.getPropertyValue('--app-h')) return;
    root.style.setProperty('--app-h', (ok ? full : h) + 'px');
  }
  function editing() {
    const a = document.activeElement;
    return !!a && (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT');
  }
  function viewSize() {
    fixAppHeight();
    const r = viewportEl.getBoundingClientRect();
    return { vw: r.width || window.innerWidth, vh: r.height || window.innerHeight };
  }
  function fit() {
    const { vw, vh } = viewSize();
    scale = Math.min(vw / W, vh / H);
    const x = Math.round((vw - W * scale) / 2), y = Math.round((vh - H * scale) / 2);
    stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    placeBands(vw, vh, x, y, W * scale, H * scale);
    $('#rotate').hidden = !(vh > vw * 1.05 && Math.min(vw, vh) < 1100);
    resizeInk();
    layoutHome();
  }
  /* 키보드: iPad가 화면 전체를 키보드 높이만큼 끌어올리는 것을 되돌려 앱은 제자리에 두고,
     입력칸이 키보드에 가려질 때만 가려지는 만큼만 올림(네이티브 앱처럼) */
  let kbRaf = 0;
  function syncKeyboard() {
    const vv = window.visualViewport; if (!vv) return;
    const shift = vv.offsetTop;
    let lift = 0;
    const a = document.activeElement;
    if (editing() && a && viewportEl.contains(a)) {
      const cur = parseFloat(viewportEl.dataset.ty || '0');
      const r = a.getBoundingClientRect();
      const bottom = r.bottom - cur;                       // 이동 전 위치 기준
      lift = Math.max(0, bottom + 16 - vv.height);
    }
    const ty = Math.round(shift - lift);
    viewportEl.dataset.ty = ty;
    viewportEl.style.transform = ty ? `translateY(${ty}px)` : '';
  }
  const kb = () => { cancelAnimationFrame(kbRaf); kbRaf = requestAnimationFrame(syncKeyboard); };
  if (window.visualViewport) { visualViewport.addEventListener('resize', kb); visualViewport.addEventListener('scroll', kb); }
  document.addEventListener('focusin', () => { kb(); setTimeout(kb, 300); });
  document.addEventListener('focusout', () => setTimeout(kb, 60));
  let fitRaf = 0;
  const refit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fit); };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', () => { refit(); setTimeout(fit, 250); setTimeout(fit, 700); });
  window.addEventListener('pageshow', refit);
  if (window.visualViewport) visualViewport.addEventListener('resize', refit);
  if (window.ResizeObserver) new ResizeObserver(refit).observe(viewportEl);
  // 핀치·더블탭 확대, 길게 누르기 메뉴 방지
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

  /* ---------- 2. 정적 화면 정의 (좌표는 Figma 1x 기준) ---------- */
  const LNB = { main: 104, schedule: 164, books: 224, my: 284 };
  const lnb = cur => Object.entries(LNB).filter(([k]) => k !== cur)
    .map(([k, y]) => ({ x: 16, y, w: 191, h: 52, r: 12, go: k }));
  const profileCard = { x: 20, y: 658, w: 176, h: 56, r: 12, go: 'my' };

  // 교재: 우상단 탭(전체·국어·수학·영어)으로 과목별 교재 화면 전환
  const BOOK_TABS = [['books', 871], ['books_ko', 926], ['books_ma', 981], ['books_en', 1036]];
  // 수업 교재(완전국어 CII, 전체·국어 탭의 첫 카드)를 뺀 나머지 교재 카드(2열, 257×140, 간격 16)를 누르면 '준비 중' 모달
  const BOOK_COUNT = { books: 6, books_ko: 3, books_ma: 2, books_en: 1 };
  const CLASS_BOOK = { books: 0, books_ko: 0 };
  const booksHot = cur => [...lnb('books'), profileCard,
    { x: 829, y: 650, w: 239, h: 48, r: 12, go: 'loading' },
    ...BOOK_TABS.filter(([k]) => k !== cur).map(([k, x]) => ({ x, y: 48, w: 53, h: 32, r: 8, go: k })),
    ...Array.from({ length: BOOK_COUNT[cur] }, (_, i) => i).filter(i => i !== CLASS_BOOK[cur])
      .map(i => ({ x: 264 + (i % 2) * 273, y: 112 + Math.floor(i / 2) * 156, w: 257, h: 140, r: 20, modal: 'soon' }))];
  const abs = p => new URL(p, location.href).href;
  const HOVER = {"main": {"hover": [1, 1, 1, 0, 1, 0, 1, 0], "pressed": [1, 1, 1, 0, 1, 0, 1, 0]}, "schedule": {"hover": [1, 1, 1, 0, 1, 1, 1, 1], "pressed": [1, 1, 1, 0, 1, 1, 1, 1]}, "schedule_w1": {"hover": [1, 1, 1, 0, 1, 1, 1], "pressed": [1, 1, 1, 0, 1, 1, 1]}, "schedule_w3": {"hover": [1, 1, 1, 0, 1, 1, 1], "pressed": [1, 1, 1, 0, 1, 1, 1]}, "books": {"hover": [1, 1, 1, 0, 1], "pressed": [1, 1, 1, 0, 1]}, "my": {"hover": [1, 1, 1, 0, 0, 0, 0, 1], "pressed": [1, 1, 1, 0, 0, 0, 0, 1]}, "profile": {"hover": [1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1], "pressed": [1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1]}};

  const SCREENS = {
    app:      { img: 'img/app.jpg', hot: [{ x: 899, y: 322, w: 76, h: 104, r: 18, go: 'splash', nofb: true }] },
    splash:   { img: 'img/splash.png', bar: true, next: 'main', charVideo: true },
    loading:  { img: 'img/loading.png', bar: true, next: 'video', charVideo: true },
    main:     { img: 'img/main.png', hot: [...lnb('main'), profileCard,
                { x: 797, y: 644, w: 272, h: 52, r: 12, go: 'loading' },
                { x: 668, y: 322, w: 74, h: 30, r: 8, go: 'schedule' },
                { x: 289, y: 359, w: 216, h: 52, r: 12, go: 'books' },
                { x: 517, y: 359, w: 216, h: 52, r: 12, go: 'books' }] },
    schedule: { img: 'img/schedule.png', hot: [...lnb('schedule'), profileCard,
                { x: 905, y: 50, w: 28, h: 28, r: 14, go: 'schedule_w1' },
                { x: 1002, y: 50, w: 28, h: 28, r: 14, go: 'schedule_w3' },
                { x: 1044, y: 44, w: 49, h: 40, r: 10 },
                { x: 648, y: 502, w: 51, h: 32, r: 8, go: 'loading' }] },
    schedule_w1: { img: 'img/schedule_w1.png', hot: [...lnb('schedule'), profileCard,
                { x: 1002, y: 50, w: 28, h: 28, r: 14, go: 'schedule' },
                { x: 1044, y: 44, w: 49, h: 40, r: 10, go: 'schedule' },
                { x: 648, y: 502, w: 51, h: 32, r: 8, go: 'loading' }] },
    schedule_w3: { img: 'img/schedule_w3.png', hot: [...lnb('schedule'), profileCard,
                { x: 905, y: 50, w: 28, h: 28, r: 14, go: 'schedule' },
                { x: 1044, y: 44, w: 49, h: 40, r: 10, go: 'schedule' },
                { x: 648, y: 502, w: 51, h: 32, r: 8, go: 'loading' }] },
    books:    { img: 'img/books.png', hot: booksHot('books') },
    books_ko: { img: 'img/books_ko.png', hot: booksHot('books_ko'), hv: 'books' },
    books_ma: { img: 'img/books_ma.png', hot: booksHot('books_ma'), hv: 'books' },
    books_en: { img: 'img/books_en.png', hot: booksHot('books_en'), hv: 'books' },
    my:       { img: 'img/my.png', hot: [...lnb('my'),
                { x: 646, y: 128, w: 92, h: 32, r: 8, go: 'profile' },
                { x: 280, y: 556, w: 380, h: 44, r: 10, modal: 'soon' },   // 학부모 리포트
                { x: 280, y: 611, w: 380, h: 44, r: 10, modal: 'soon' },   // 학습 기기 관리
                { x: 690, y: 611, w: 380, h: 44, r: 10, modal: 'soon' },   // 고객센터
                { x: 284, y: 670, w: 68, h: 36, r: 8, toast: '프로토타입에서는 로그아웃할 수 없어요' }],
                toggle: { x: 1021, y: 565 } },
    profile:  { img: 'img/profile.png', hot: [...lnb('my').map(h => ({ ...h, modal: 'leave', go: undefined, then: h.go })),
                { x: 264, y: 38, w: 40, h: 40, r: 12, modal: 'leave' },
                { x: 889, y: 656, w: 70, h: 44, r: 12, modal: 'leave' },
                { x: 969, y: 656, w: 96, h: 44, r: 12, save: true, dark: true }],
                options: true },
  };

  const screensEl = $('#screens');
  const built = {};
  function buildScreen(name) {
    const def = SCREENS[name];
    const sec = document.createElement('section');
    sec.className = 'screen'; sec.dataset.screen = name; sec.hidden = true;
    const bg = new Image(); bg.className = 'bg'; bg.src = def.img; bg.alt = ''; bg.draggable = false; bg.decoding = 'async';
    sec.appendChild(bg);
    if (def.charVideo) {
      sec.insertAdjacentHTML('beforeend', '<video class="char-video" src="media/loading.mp4" poster="media/loading.jpg" muted loop playsinline webkit-playsinline preload="auto" disablepictureinpicture></video>');
    }
    if (def.bar) { const b = document.createElement('div'); b.className = 'bar'; b.innerHTML = '<i></i>'; sec.appendChild(b); }
    (def.hot || []).forEach(h => {
      const b = document.createElement('button');
      b.className = 'hit' + (h.dark ? ' dark' : '') + (h.nofb ? ' nofb' : '');
      Object.assign(b.style, { left: h.x + 'px', top: h.y + 'px', width: h.w + 'px', height: h.h + 'px', borderRadius: (h.r ?? 10) + 'px' });
      b.addEventListener('click', () => {
        if (h.save) {
          if (document.activeElement) document.activeElement.blur();
          if (!sec._validate()) { toast('빨간색으로 표시된 칸을 확인해 주세요'); return; }
          sec._save(); toast('내 정보를 저장했어요'); go('my'); return;
        }
        if (h.toast) toast(h.toast);
        if (h.modal) { pendingNav = h.then || null; openModal(h.modal); return; }
        if (h.go) go(h.go);
      });
      sec.appendChild(b);
    });
    // LNB 상단 로고 → 홈 (호버 이미지 순서가 어긋나지 않도록 맨 뒤에 추가)
    if (name !== 'main' && def.hot && def.hot.some(h => h.x === 16 && h.w === 191)) {
      const lg = document.createElement('button');
      lg.className = 'hit nofb logo-hit'; lg.setAttribute('aria-label', '홈으로');
      Object.assign(lg.style, { left: '24px', top: '32px', width: '170px', height: '48px', borderRadius: '10px' });
      lg.addEventListener('click', () => {
        if (name === 'profile') { pendingNav = 'main'; openModal('leave'); return; }
        go('main');
      });
      sec.appendChild(lg);
    }
    if (def.toggle) {
      const t = document.createElement('button');
      t.className = 'toggle'; t.setAttribute('aria-label', '학습 알림 받기');
      Object.assign(t.style, { left: def.toggle.x + 'px', top: def.toggle.y + 'px' });
      t.addEventListener('click', () => {
        const off = t.classList.toggle('off');
        toast(off ? '학습 알림을 껐어요' : '학습 알림을 켰어요');
      });
      sec.appendChild(t);
    }
    if (def.options) buildCharOptions(sec);
    const hvName = def.hv || name, hv = HOVER[hvName];
    if (hv) $$(':scope > .hit', sec).forEach((b, i) => {
      if (!hv.hover[i]) return;
      b.classList.add('hv');
      b.style.setProperty('--hov', `url(${abs(`img/h/${hvName}_hover.jpg`)})`);
      b.style.setProperty('--prs', `url(${abs(`img/h/${hvName}_pressed.jpg`)})`);
      b.style.setProperty('--bs', '1133px 744px');
      b.style.setProperty('--bp', `${-parseFloat(b.style.left)}px ${-parseFloat(b.style.top)}px`);
    });
    screensEl.appendChild(sec);
    built[name] = sec;
    return sec;
  }

  // 내 정보 수정: 캐릭터를 고르면 큰 프로필 이미지가 바뀌고, 입력칸은 상태별(기본·포커스·오류) 디자인
  const PROFILE_FIELDS = [
    { k: 'name', x: 608, y: 167, w: 220.5, v: '박명지', check: v => v.trim() ? '' : '이름을 입력해 주세요' },
    { k: 'grade', x: 844.5, y: 167, w: 220.5, v: '초등 2학년', select: ['초등 1학년', '초등 2학년', '초등 3학년', '초등 4학년', '초등 5학년', '초등 6학년'] },
    { k: 'birth', x: 608, y: 247, w: 220.5, v: '2019.03.14', date: true, check: v => {
        const m = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(v);
        if (!m) return '생년월일을 끝까지 입력해 주세요';
        const y = +m[1], mo = +m[2], d = +m[3], now = new Date();
        if (y < 1900 || y > now.getFullYear() || mo < 1 || mo > 12 || d < 1 || d > new Date(y, mo, 0).getDate()) return '생년월일을 확인해 주세요';
        return '';
      } },
    { k: 'guardian', x: 608, y: 366, w: 220.5, v: '김지은', check: v => v.trim() ? '' : '보호자 이름을 입력해 주세요' },
    { k: 'phone', x: 844.5, y: 366, w: 220.5, v: '010-2345-6789', mode: 'tel', check: v => v.replace(/\D/g, '').length >= 10 ? '' : '연락처를 끝까지 입력해 주세요' },
    { k: 'email', x: 608, y: 446, w: 457, v: 'myungji.mom@example.com', mode: 'email', check: v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? '' : '이메일 주소를 확인해 주세요' },
    { k: 'addr', x: 608, y: 526, w: 257.25, v: '서울시 서대문구 거북골로 34', check: v => v.trim() ? '' : '배송지를 입력해 주세요' },
    { k: 'addr2', x: 881.5, y: 526, w: 183.75, v: '101동 1203호' },
  ];
  let profileState = null;
  /* 생년월일: 하나의 입력칸처럼 보이지만 년·월·일을 각각 눌러 고르고 숫자 키패드로 입력
     - 누르면 그 칸 전체가 선택돼 바로 덮어쓰기, 다 채우면 다음 칸으로 자동 이동
     - 월 첫 자리가 2~9, 일 첫 자리가 4~9면 한 자리로 끝난 것으로 보고 0을 붙여 넘김
     - 빈 칸에서 지우기를 누르면 앞 칸으로 */
  function buildDateInput(wrap) {
    const box = document.createElement('div');
    box.className = 'pf-input pf-date'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', '생년월일');
    const SEG = [['y', 4, '년'], ['m', 2, '월'], ['d', 2, '일']];
    const segs = SEG.map(([k, len, label], i) => {
      const inp = document.createElement('input');
      inp.className = 'pf-seg pf-seg-' + k; inp.type = 'text';
      inp.inputMode = 'numeric'; inp.pattern = '[0-9]*'; inp._len = len;
      inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('aria-label', label);
      inp.placeholder = k === 'y' ? 'YYYY' : k === 'm' ? 'MM' : 'DD';
      box.appendChild(inp);
      if (i < 2) { const dot = document.createElement('span'); dot.className = 'pf-dot'; dot.textContent = '.'; box.appendChild(dot); }
      return inp;
    });
    const [Y, M, D] = segs;
    const selectAll = inp => setTimeout(() => { try { inp.setSelectionRange(0, inp.value.length); } catch (e) {} }, 0);
    const pad = inp => { if (inp !== Y && inp.value.length === 1 && inp.value !== '0') inp.value = '0' + inp.value; };
    const next = i => { if (segs[i + 1]) { segs[i + 1].focus(); selectAll(segs[i + 1]); } else segs[i].blur(); };
    // 칸을 새로 고르면 첫 입력이 그 칸 전체를 덮어씀(선택 표시 타이밍과 상관없이 빠르게 쳐도 동작)
    segs.forEach((inp, i) => {
      inp.addEventListener('focus', () => { inp._fresh = true; selectAll(inp); });
      inp.addEventListener('pointerup', e => { e.preventDefault(); inp._fresh = true; selectAll(inp); });
      inp.addEventListener('blur', () => { inp._fresh = false; pad(inp); });
      inp.addEventListener('beforeinput', e => {
        if (e.inputType && e.inputType.startsWith('insert')) {
          e.preventDefault();
          const dg = (e.data || '').replace(/\D/g, ''); if (!dg) return;
          inp.value = ((inp._fresh ? '' : inp.value) + dg).slice(0, inp._len); inp._fresh = false;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (e.inputType === 'deleteContentBackward') {
          e.preventDefault();
          if (!inp.value && i > 0) { segs[i - 1].focus(); return; }
          inp.value = inp._fresh ? '' : inp.value.slice(0, -1); inp._fresh = false;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
      inp.addEventListener('input', () => {
        inp.value = inp.value.replace(/\D/g, '').slice(0, inp._len);
        const v = inp.value;
        const done = v.length === inp._len || (inp === M && v.length === 1 && +v > 1) || (inp === D && v.length === 1 && +v > 3);
        if (done) { pad(inp); next(i); }
      });
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
        else if (e.key === 'ArrowRight' && inp.selectionStart === inp.value.length && i < 2) { e.preventDefault(); next(i); }
        else if (e.key === 'ArrowLeft' && inp.selectionStart === 0 && i > 0) { e.preventDefault(); segs[i - 1].focus(); selectAll(segs[i - 1]); }
      });
    });
    // 숫자 칸 바깥(빈 곳)을 누르면 비어 있는 첫 칸, 다 차 있으면 년
    box.addEventListener('pointerdown', e => {
      if (e.target.classList.contains('pf-seg')) return;
      e.preventDefault();
      const t = segs.find(x => !x.value) || Y; t.focus(); selectAll(t);
    });
    Object.defineProperty(box, 'value', {
      get: () => segs.map(x => x.value).join('.'),
      set: v => { const p = String(v).split('.'); segs.forEach((x, i) => { x.value = p[i] || ''; }); },
    });
    box._pad = () => segs.forEach(pad);
    box.blur = () => segs.forEach(x => x.blur());
    return box;
  }
  function buildCharOptions(sec) {
    const av = document.createElement('img');
    av.className = 'pf-avatar'; av.alt = '프로필 캐릭터'; av.draggable = false;
    sec.appendChild(av);
    const cols = [288, 375, 461], rows = [308, 380];
    const opts = [];
    let k = 0;
    rows.forEach(y => cols.forEach(x => {
      const lv = ++k;
      const im = document.createElement('img');
      im.className = 'pf-opt'; im.alt = ''; im.draggable = false; im.src = `img/prof/opt${lv}_off.png`;
      Object.assign(im.style, { left: x + 'px', top: y + 'px' });
      sec.appendChild(im);
      const on = im.cloneNode(); on.classList.add('on'); on.src = `img/prof/opt${lv}_on.png`;
      sec.appendChild(on); im._on = on;
      const b = document.createElement('button');
      b.className = 'hit'; b.setAttribute('aria-label', `프로필 캐릭터 Lv.${lv}`);
      Object.assign(b.style, { left: x + 'px', top: y + 'px', width: '79px', height: '64px', borderRadius: '14px' });
      b.addEventListener('click', () => setChar(lv));
      sec.appendChild(b);
      opts.push(im);
    }));
    function setChar(lv) {
      sec.dataset.lv = lv;
      av.src = `img/prof/av${lv}.png`;
      opts.forEach((im, i) => { im._on.classList.toggle('sel', i + 1 === lv); });
    }
    // 입력칸
    const inputs = PROFILE_FIELDS.map(f => {
      const wrap = document.createElement('label');
      wrap.className = 'pf-field';
      Object.assign(wrap.style, { left: f.x + 'px', top: (f.y + 22) + 'px', width: f.w + 'px' });
      let el;
      if (f.date) {
        el = buildDateInput(wrap);
      } else if (f.select) {
        el = document.createElement('select');
        el.innerHTML = f.select.map(o => `<option>${o}</option>`).join('');
        wrap.classList.add('is-select');
      } else {
        el = document.createElement('input');
        el.type = f.mode === 'email' ? 'email' : (f.mode === 'tel' ? 'tel' : 'text');
        if (f.mode === 'numeric') el.inputMode = 'numeric';
        el.autocomplete = 'off'; el.spellcheck = false; el.setAttribute('autocapitalize', 'off');
      }
      if (!f.date) { el.className = 'pf-input'; el.setAttribute('aria-label', f.k); }
      const msg = document.createElement('span'); msg.className = 'pf-msg';
      wrap.append(el, msg);
      sec.appendChild(wrap);
      const validate = () => {
        const m = f.check ? f.check(el.value) : '';
        wrap.classList.toggle('error', !!m); msg.textContent = m; return !m;
      };
      if (f.date) {
        el.addEventListener('focusin', () => wrap.classList.add('focus'));
        el.addEventListener('focusout', () => setTimeout(() => {
          if (el.contains(document.activeElement)) return;
          wrap.classList.remove('focus'); el._pad(); validate(); window.scrollTo(0, 0);
        }, 0));
        el.addEventListener('input', () => { if (wrap.classList.contains('error')) validate(); bump(); });
      } else {
        el.addEventListener('focus', () => wrap.classList.add('focus'));
        el.addEventListener('blur', () => { wrap.classList.remove('focus'); validate(); setTimeout(() => { window.scrollTo(0, 0); }, 50); });
        el.addEventListener('input', () => { if (wrap.classList.contains('error')) validate(); bump(); });
        el.addEventListener('keydown', e => { if (e.key === 'Enter') el.blur(); });
      }
      return { f, el, wrap, validate };
    });
    sec._validate = () => inputs.map(i => i.validate()).every(Boolean);
    sec._reset = () => {
      const st = profileState || { lv: 6, values: {} };
      setChar(st.lv);
      inputs.forEach(i => { i.el.value = st.values[i.f.k] ?? i.f.v; i.wrap.classList.remove('error', 'focus'); i.wrap.querySelector('.pf-msg').textContent = ''; });
    };
    sec._save = () => { profileState = { lv: +sec.dataset.lv, values: Object.fromEntries(inputs.map(i => [i.f.k, i.el.value])) }; };
    sec._reset();
  }

  /* ---------- 3. 화면 전환 ---------- */
  let current = null, barTimer = null;
  const play = v => { if (!v) return; try { v.muted = true; v.currentTime = 0; const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
  const pauseAll = root => $$('video', root).forEach(v => { try { v.pause(); } catch (e) {} });
  /* ---------- iPad 홈 화면 (화면 크기에 맞춰 배치) ---------- */
  const HOME_ROWS = [[['kumon', '구몬학습']]];
  const homeEl = $('#home'), hsGrid = $('#hsGrid'), hsDock = $('#hsDock');
  HOME_ROWS.forEach((row, r) => row.forEach(([id, label], c) => {
    const b = document.createElement('button');
    b.className = 'hs-app'; b.dataset.r = r; b.dataset.c = c;
    b.innerHTML = `<img src="img/home/${id}.png" alt="" draggable="false"><span>${label}</span>`;
    b.addEventListener('click', () => { if (id === 'kumon') go('splash'); });
    hsGrid.appendChild(b);
  }));
  hsDock.innerHTML = ['messages', 'safari', 'music', 'calendar'].map(n => `<img src="img/home/${n}.png" alt="" draggable="false">`).join('');
  function layoutHome() {
    const { vw, vh } = viewSize();
    const k = Math.max(0.7, Math.min(1.8, Math.min(vw / W, vh / H)));
    homeEl.style.setProperty('--k', k);
    // 구몬학습 아이콘 1개: 가로 가운데, Figma와 같은 높이 비율
    const top = Math.max(84 * k, vh * (84 / H));
    $$('.hs-app', hsGrid).forEach(b => { b.style.left = (vw / 2) + 'px'; b.style.top = top + 'px'; });
    $('.hs-dock', homeEl).style.bottom = `max(${28 * k}px, env(safe-area-inset-bottom))`;
    $('.hs-dots', homeEl).style.bottom = (153 * k + 4) + 'px';
  }
  // 가짜 상태 표시줄(시간·배터리)은 실제 iPad 상태 표시줄과 겹쳐서 삭제

  function go(name) {
    closeModal();
    pauseAll(document);
    if (barTimer) { clearTimeout(barTimer); barTimer = null; }
    const leaving = current;
    if (leaving === 'video' && name !== 'video') stopClass();
    $$('.screen').forEach(s => { s.hidden = true; });
    if (name === 'video') {
      $('#scr-video').hidden = false;
      if (leaving !== 'video') startClass();
    } else {
      const sec = built[name] || buildScreen(name);
      sec.hidden = false;
      if (window.KumonDates) window.KumonDates.render(name, sec);
      const def = SCREENS[name];
      if (name === 'profile' && sec._reset && current !== 'profile') sec._reset();
      play($('.char-video', sec));
      if (def.bar) {
        const bar = $('.bar', sec);
        bar.classList.remove('run'); void bar.offsetWidth; bar.classList.add('run');
        barTimer = setTimeout(() => go(def.next), 2000);
      }
    }
    current = name;
    homeEl.hidden = name !== 'app';
    paintBands(name === 'video' ? 'img/board.png' : SCREENS[name].img);
  }

  /* ---------- 4. 모달 · 토스트 ---------- */
  let pendingNav = null;
  function openModal(id) {
    $('#dim').hidden = false;
    viewportEl.classList.add('dimmed');
    $$('.modal').forEach(m => m.hidden = m.id !== 'modal-' + id);
    // 모달 모션은 열 때마다 처음부터 재생
    const m = $('#modal-' + id); m.classList.remove('play'); void m.offsetWidth; m.classList.add('play');
  }
  function closeModal() {
    $('#dim').hidden = true;
    viewportEl.classList.remove('dimmed');
    $$('.modal').forEach(m => m.hidden = true);
  }
  $('#dim').addEventListener('click', closeModal);
  $$('.modal .hit').forEach(b => b.addEventListener('click', () => {
    const act = b.dataset.act;
    if (act === 'close') { closeModal(); pendingNav = null; }
    else if (act === 'leaveClass') go('main');
    else if (act === 'discard') { const to = pendingNav || 'my'; pendingNav = null; go(to); }
    else if (act === 'notify') { closeModal(); toast('준비되면 알림으로 알려드릴게요'); }
  }));

  let toastTimer = null;
  function toast(msg) {
    if (!msg) return;
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), msg.length > 20 ? 3200 : 1800);
  }

  /* ---------- 5. 누름 피드백 (터치 즉시 반응) ---------- */
  stage.addEventListener('pointerdown', e => {
    const b = e.target.closest('.hit');
    if (b) b.classList.add('pressed');
    bump();
  });
  // 화상 수업·모달 버튼: Figma hover/pressed 상태 이미지를 버튼 영역에만 보여 줌
  const HV = new Map();
  function regHv(el, fn) { HV.set(el, fn); el.classList.add('hv'); }
  function applyHv(el) {
    const fn = HV.get(el); if (!fn) return;
    const o = fn(); if (!o) return;
    el.style.setProperty('--hov', `url(${abs(o.hov)})`);
    el.style.setProperty('--prs', `url(${abs(o.prs || o.hov)})`);
    el.style.setProperty('--bs', `${o.w}px ${o.h}px`);
    el.style.setProperty('--bp', `${o.x - el.offsetLeft}px ${o.y - el.offsetTop}px`);
  }
  stage.addEventListener('pointerover', e => { const b = e.target.closest('.hv'); if (b) applyHv(b); });
  stage.addEventListener('pointerdown', e => { const b = e.target.closest('.hv'); if (b) applyHv(b); }, true);
  const unpress = () => $$('.hit.pressed', stage).forEach(b => b.classList.remove('pressed'));
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => stage.addEventListener(t, unpress));
  // 클릭으로 상태(선택·AI 켜짐 등)가 바뀌면 마우스가 올라간 채로도 즉시 새 상태 이미지로 교체
  const refreshHv = () => HV.forEach((fn, el) => { if (el.offsetParent) applyHv(el); });
  stage.addEventListener('click', () => { refreshHv(); requestAnimationFrame(refreshHv); });

  /* ---------- 6. 화상 수업 ---------- */
  const S = { fold: false, ai: 'off', tool: 'pen', tab: 'video', mic: true, cam: true, hand: false, color: '#59CC03' };
  const pdoc = $('#pdoc'), pvid = $('#pvid');
  const chatTab = $('#tabHits [data-tab="chat"]');
  function setChatUnread(unread) {
    chatTab.classList.toggle('has-unread', unread);
    chatTab.setAttribute('aria-label', unread ? '읽지 않은 채팅' : '채팅');
  }
  const TOOLS = ['cursor', 'pen', 'marker', 'eraser', 'shape', 'line', 'text', 'memo', 'color'];

  // 툴 터치 영역
  TOOLS.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'hit'; b.style.top = (218 + 42 * i) + 'px'; b.dataset.tool = t;
    b.setAttribute('aria-label', t);
    // 선택 직후엔 마우스가 올라가 있어도 selected-hover를 숨김 → 툴바를 벗어났다 다시 들어올 때만 표시
    b.addEventListener('click', () => { selectTool(t); b.classList.add('nohv'); });
    $('#toolHits').appendChild(b);
  });
  document.addEventListener('pointermove', e => {
    const held = $$('#toolHits .nohv'); if (!held.length) return;
    const r = $('#toolsImg').getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) held.forEach(b => b.classList.remove('nohv'));
  });
  // 색상 팔레트
  const COLORS = ['#59CC03', '#171717', '#EF4444', '#3B82F6', '#F97316', '#A855F7'];
  COLORS.forEach(c => {
    const b = document.createElement('button');
    b.style.background = c; b.dataset.c = c; b.setAttribute('aria-label', '색상 ' + c);
    b.addEventListener('click', () => { S.color = c; renderPalette(); $('#palette').hidden = true; selectTool('pen'); });
    $('#palette').appendChild(b);
  });
  function renderPalette() { $$('#palette button').forEach(b => b.classList.toggle('on', b.dataset.c === S.color)); }

  function selectTool(t) {
    if (t === 'color') {
      const p = $('#palette');
      renderPalette(); p.hidden = !p.hidden;
      S.tool = 'color'; renderDoc();
      return;
    }
    $('#palette').hidden = true;
    S.tool = t; clearSel(); renderDoc();
  }

  function renderDoc() {
    pdoc.classList.toggle('fold', S.fold);
    $('#ai').classList.toggle('fold', S.fold);
    $('#pdocImg').src = `img/p/pdoc_${S.fold ? 'on' : 'off'}_${S.ai === 'off' ? 'off' : 'on'}.png`;
    $('#toolsImg').src = `img/p/tool_${S.tool}.png`;
    $$('#toolHits .hit').forEach(applyHv); // 선택이 바뀌면 hover 상태 이미지도 즉시 갱신
    const sw = $('#toolSwatch'); sw.style.background = S.color; sw.classList.toggle('sel', S.tool === 'color');
    $('#ink').classList.toggle('cursor', S.tool === 'cursor' || S.tool === 'color');
    // 그리는 도구일 땐 텍스트·메모가 터치를 가로채지 않게 → 메모 위에서도 그리기·지우개 문지르기 가능
    $('#objs').classList.toggle('pass', ['pen', 'marker', 'eraser', 'shape', 'line'].includes(S.tool));
    if (S.fold) $('#palette').hidden = true;
  }

  function renderVideo() {
    pvid.classList.toggle('fold', S.fold);
    pvid.classList.remove('t-video', 't-chat', 't-note');
    pvid.classList.add('t-' + S.tab);
    if (S.tab === 'chat' && !S.fold) setChatUnread(false);
    $('#pvImg').src = `img/p/${S.fold ? 'pvf' : 'pv'}_${S.tab}.png`;
    const tile = $('#tile');
    tile.hidden = S.fold || S.tab !== 'video';
    const live = camLive() && S.cam;
    $('#myCam').hidden = tile.hidden || !live;
    tile.style.visibility = live ? 'hidden' : '';
    $('#myMic img').src = `img/p/tag_mic_${S.mic ? 'on' : 'off'}.png`;
    tile.src = `img/p/tile_${S.cam ? 'on' : 'off'}_${S.mic ? 'on' : 'off'}.png`;
    $('#tabHits').hidden = S.fold;
    $('#noteHits').hidden = S.fold || S.tab !== 'note';
    const chip = $('#chip');
    chip.hidden = !(S.hand && !S.fold);
    pvid.classList.toggle('hand', S.hand);
    chip.style.top = ({ video: 354, chat: 563, note: 605 })[S.tab] + 'px';
    // 하단 버튼 위치
    const ctl = $$('#controls .ctl');
    let pos;
    if (!S.fold) pos = [[896, 659], [948, 659], [1000, 659], [1052, 659]];
    else {
      const base = 24 + ({ video: 101, chat: 119, note: 131 })[S.tab], x0 = 995;
      pos = [[x0 + 9, base], [x0 + 61, base], [x0 + 9, base + 52], [x0 + 61, base + 52]];
    }
    ctl.forEach((b, i) => { b.style.left = pos[i][0] + 'px'; b.style.top = pos[i][1] + 'px'; });
    paintControls();
  }

  // 버튼 이미지 (normal / hover / pressed / selected)
  const pressedCtl = new Set();
  const hoverCtl = new Set();
  function ctlImg(kind, pressed) {
    const st = pressed ? 'pressed' : (hoverCtl.has(kind) ? 'hover' : 'normal');
    if (kind === 'exit') return `img/p/bred_${st}.png`;
    if (kind === 'hand') return `img/p/bp_${S.hand ? 'selected' : st}_hand.png`;
    const tp = kind === 'mic' ? (S.mic ? 'mic' : 'mic_off') : (S.cam ? 'cam' : 'cam_off');
    return `img/p/bp_${st}_${tp}.png`;
  }
  // 상태 이미지를 0.2초 크로스페이드로 교체 (새 이미지를 위에 겹쳐 서서히 보이게)
  function fadeSrc(box, src) {
    let imgs = $$('img', box);
    if (imgs.length < 2) { const c = imgs[0].cloneNode(); c.style.opacity = '0'; box.appendChild(c); imgs = $$('img', box); }
    const cur = +(box.dataset.cur || 0), top = imgs[cur], next = imgs[1 - cur];
    if (top.getAttribute('src') === src) return;
    clearTimeout(box._ft);
    next.src = src; next.style.zIndex = 2; top.style.zIndex = 1;
    next.style.opacity = '1'; box.dataset.cur = 1 - cur;
    box._ft = setTimeout(() => { top.style.transition = 'none'; top.style.opacity = '0'; void top.offsetWidth; top.style.transition = ''; }, 200);
  }
  function paintControls() {
    $$('#controls .ctl').forEach(b => fadeSrc(b, ctlImg(b.dataset.ctl, pressedCtl.has(b.dataset.ctl))));
  }
  $$('#controls .ctl').forEach(b => {
    const k = b.dataset.ctl;
    b.addEventListener('pointerdown', () => { pressedCtl.add(k); paintControls(); });
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hoverCtl.add(k); paintControls(); } });
    b.addEventListener('pointerleave', () => { if (hoverCtl.delete(k)) paintControls(); });
    const up = () => { if (pressedCtl.delete(k)) paintControls(); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    b.addEventListener('click', () => {
      if (k === 'mic') { S.mic = !S.mic; toast(S.mic ? '마이크를 켰어요' : '마이크를 껐어요'); }
      if (k === 'cam') { S.cam = !S.cam; toast(S.cam ? '카메라를 켰어요' : '카메라를 껐어요'); }
      if (k === 'hand') { S.hand = !S.hand; if (S.hand) toast('선생님께 손을 들었어요'); if (S.tab === 'chat') scrollChat(); }
      if (k === 'exit') { openModal('exit'); }
      renderVideo();
    });
  });

  $('#btnFold').addEventListener('click', () => { S.fold = !S.fold; renderDoc(); renderVideo(); });
  $$('#tabHits .tab').forEach(b => b.addEventListener('click', () => {
    S.tab = b.dataset.tab;
    if (S.tab === 'chat') setChatUnread(false);
    renderVideo();
    if (S.tab === 'chat') scrollChat();
  }));

  // 교재 탭: 등록된 교재 5개
  [140, 208, 276, 344, 412].forEach((y, i) => {
    const b = document.createElement('button');
    b.className = 'hit'; b.style.top = y + 'px'; b.style.height = '58px';
    b.addEventListener('click', () => { if (i) toast('지금은 완전국어 CII로 수업 중이에요'); });
    $('#noteHits').appendChild(b);
  });

  /* AI 캐릭터 */
  const AI_ANSWERS = [
    '분모가 다르면 먼저 분모를 같게 만들어 봐! 1/2은 2/4와 같아.',
    '“경사”는 축하할 만한 기쁜 일이라는 뜻이야. 생일도 경사지!',
    '잘하고 있어! 한 장만 더 풀면 육몬이가 더 자랄 거야.',
    '“충동적”은 갑자기 하고 싶어지는 마음이야. 천천히 생각해 보자!',
  ];
  let aiIdx = 0, aiTimer = null;
  let aiLeave = null;
  // 스프라이트 시트(9열, 360px 칸, 24fps)로 투명 배경 캐릭터를 그림
  const AI_SPR = { on: { src: 'img/ai/on.webp', n: 73 }, listen: { src: 'img/ai/listen.webp', n: 76 } };
  Object.values(AI_SPR).forEach(c => { c.img = new Image(); c.img.decoding = 'async'; c.img.src = c.src; });
  const aiCtx = $('#aiCanvas').getContext('2d');
  let aiRaf = 0;
  function aiDraw(clip, f) {
    const c = AI_SPR[clip];
    aiCtx.clearRect(0, 0, 360, 360);
    if (c.img.complete && c.img.naturalWidth) aiCtx.drawImage(c.img, (f % 9) * 360, Math.floor(f / 9) * 360, 360, 360, 0, 0, 360, 360);
  }
  // loop: 끝까지 한 번 재생한 뒤 loopFrom 프레임부터 반복 (경청은 줌인이 끝난 구간만 반복해 크기가 튀지 않게)
  function aiPlay(clip, loop, onEnd, loopFrom = 0) {
    cancelAnimationFrame(aiRaf);
    const c = AI_SPR[clip], t0 = performance.now();
    const step = now => {
      const f = Math.floor((now - t0) / 1000 * 24);
      if (!loop && f >= c.n - 1) { aiDraw(clip, c.n - 1); if (onEnd) onEnd(); return; }
      aiDraw(clip, f < c.n ? f : loopFrom + (f - c.n) % (c.n - loopFrom));
      aiRaf = requestAnimationFrame(step);
    };
    const go = () => { aiRaf = requestAnimationFrame(step); };
    if (c.img.complete) go(); else c.img.onload = go;
  }
  function setAI(state) {
    const prev = S.ai;
    S.ai = state; clearTimeout(aiTimer);
    const box = $('#ai'), bub = $('#aiBubble');
    clearTimeout(aiLeave);
    const say = (html, fit) => { bub.classList.toggle('fit', !!fit); bub.innerHTML = '<small>AI 육몬이</small>' + html; bub.style.animation = 'none'; void bub.offsetWidth; bub.style.animation = ''; };
    if (state === 'off') {
      if (!box.hidden) { box.classList.add('leaving'); aiLeave = setTimeout(() => { box.hidden = true; box.classList.remove('leaving'); cancelAnimationFrame(aiRaf); }, 350); }
    } else if (state === 'on') {
      // 등장: 페이드인 + 등장 모션 1회 후 멈춤
      if (prev === 'off' || box.hidden) {
        box.classList.remove('leaving'); box.hidden = false;
        const img = $('#aiImg'); img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
        aiDraw('on', 0); aiPlay('on', false);
        say('안녕, 나한테 뭐든지 물어봐!');
      }
    } else if (state === 'listen') {
      // 경청 모션 반복 → 5초 뒤 등장 모션 1회 하며 대답 → 멈춤
      aiPlay('listen', true, null, 48);
      say('듣고 있어요<span class="dots"><i></i><i></i><i></i></span>', true); // 말 길이에 맞춰 폭 축소
      aiTimer = setTimeout(() => {
        S.ai = 'on';
        // 다가온 크기에서 원래 크기로 부드럽게 돌아가며 대답
        const cv = $('#aiCanvas');
        cv.classList.remove('back'); void cv.offsetWidth; cv.classList.add('back');
        aiPlay('on', false);
        say(AI_ANSWERS[aiIdx++ % AI_ANSWERS.length]);
      }, 5000);
    }
    renderDoc();
  }
  $('#btnAI').addEventListener('click', () => setAI(S.ai === 'off' ? 'on' : 'off'));
  $('#ai').addEventListener('click', () => { if (S.ai !== 'listen') setAI('listen'); });

  /* 타이머 (진입 시 00:00부터) */
  let tStart = 0, tInt = null;
  function tick() {
    const s = Math.floor((Date.now() - tStart) / 1000);
    $('#timer').textContent = String(Math.floor(s / 60) % 100).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  /* 내 화면: 기기 전면 카메라 (허용 안 하거나 카메라가 없으면 기존 이미지) */
  let camStream = null, camAsked = false;
  const camLive = () => !!(camStream && camStream.active);
  async function startCam() {
    if (camLive()) { $('#myCamVideo').play().catch(() => {}); renderVideo(); return; }
    if (camAsked || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    camAsked = true;
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 } }, audio: false });
      const v = $('#myCamVideo'); v.srcObject = camStream; v.muted = true;
      await v.play().catch(() => {});
      camStream.getVideoTracks().forEach(t => t.addEventListener('ended', () => { camStream = null; camAsked = false; renderVideo(); }));
    } catch (e) { camStream = null; setTimeout(() => { camAsked = false; }, 30000); }
    renderVideo();
  }

  let inClass = false;
  function startClass() {
    inClass = true;
    startCam();
    tStart = Date.now(); tick();
    $$('.tv video').forEach(play);
    if (S.ai !== 'off') setAI('on');
    clearInterval(tInt); tInt = setInterval(tick, 1000);
    renderDoc(); renderVideo();
    window.TeacherInk && TeacherInk.show(page, 4500 + Math.random() * 2000);
  }
  function stopClass() {
    inClass = false;
    window.TeacherInk && TeacherInk.pause(page);
    try { $('#myCamVideo').pause(); } catch (e) {}
    clearInterval(tInt); tInt = null;
    $('#chatInput').blur();
  }
  function resetClass() {
    Object.assign(S, { fold: false, tool: 'pen', tab: 'video', mic: true, cam: true, hand: false, color: '#59CC03' });
    setAI('off');
    $('#palette').hidden = true;
    window.TeacherInk && TeacherInk.reset();
    clearInk();
    resetChat();
    setChatUnread(false);
    renderDoc(); renderVideo();
  }

  /* ---------- 7. 채팅 ---------- */
  const CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="#4C4C4C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
  const INIT_CHAT = [
    { who: 't', msgs: ['명지야, 3번 문제는 어디까지 풀었어?'], time: '10:24' },
    { who: 'me', msgs: ['분모가 다르면 어떻게 더해야 하는지 모르겠어요🥹'], time: '10:24' },
    { who: 't', msgs: ['먼저 분모를 같게 만들어야 해.', '1/2을 2/4로 바꿔볼까?'], time: '10:25' },
    { who: 'me', msgs: ['와! 정답은 3/4이에요!'], time: '10:27' },
  ];
  const REPLIES = [
    '좋아요! 같이 확인해 볼까요? 😊',
    '아주 잘했어요 👏 다음 문제도 같은 방법으로 풀어 봐요.',
    '좋은 질문이에요! 선생님이 판서로 보여 줄게요.',
    '맞아요! 명지가 오늘 정말 집중을 잘하네요.',
  ];
  let replyIdx = 0, replyTimer = null;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const now = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  function chatHTML(m, pop) {
    if (m.who === 'me') {
      return m.msgs.map(t => `<div class="c-row me${pop ? ' pop' : ''}"><span class="c-time">${m.time}</span><div class="c-bub">${esc(t)}</div></div>`).join('');
    }
    const rows = m.msgs.map((t, i) => `<div class="c-row"><div class="c-bub">${t === '…' ? '<span class="typing"><i></i><i></i><i></i></span>' : esc(t)}</div>${i === m.msgs.length - 1 ? `<span class="c-time">${m.time}</span>` : ''}</div>`).join('');
    return `<div class="c-grp${pop ? ' pop' : ''}"><div class="c-name">김구몬 선생님</div><div class="c-stack">${rows}</div></div>`;
  }
  function resetChat() {
    clearTimeout(replyTimer);
    $('#chatList').innerHTML = `<div class="c-date">${CAL}<span>2026년 11월 5일 목요일</span></div>` + INIT_CHAT.map(m => chatHTML(m)).join('');
    $('#chatInput').value = ''; $('#chatSend').disabled = true;
  }
  function scrollChat() { const l = $('#chatList'); requestAnimationFrame(() => { l.scrollTop = l.scrollHeight; }); }
  function append(m) {
    $('#chatList').insertAdjacentHTML('beforeend', chatHTML(m, true));
    if (m.who === 't' && !m.msgs.includes('…')) setChatUnread(S.tab !== 'chat' || S.fold);
    scrollChat();
  }

  const input = $('#chatInput');
  input.addEventListener('input', () => { $('#chatSend').disabled = !input.value.trim(); bump(); });
  $('#chatForm').addEventListener('submit', e => {
    e.preventDefault();
    if (e.isComposing) return;
    const v = input.value.trim();
    if (!v) return;
    append({ who: 'me', msgs: [v], time: now() });
    input.value = ''; $('#chatSend').disabled = true;
    clearTimeout(replyTimer);
    replyTimer = setTimeout(() => {
      append({ who: 't', msgs: ['…'], time: '' });
      const typing = $('#chatList').lastElementChild;
      replyTimer = setTimeout(() => {
        typing.remove();
        append({ who: 't', msgs: [REPLIES[replyIdx++ % REPLIES.length]], time: now() });
      }, 1400);
    }, 600);
  });
  // 키보드를 내렸을 때 화면이 밀린 채로 남지 않도록
  input.addEventListener('blur', () => setTimeout(() => { window.scrollTo(0, 0); fit(); }, 50));

  /* ---------- 8. 판서 ---------- */
  // 문제지(배경·교재·선생님 판서·내 판서)를 한 묶음으로 감싸 핀치 줌 때 함께 확대
  const docZoom = document.createElement('div');
  docZoom.id = 'docZoom';
  { const v = $('#scr-video'); v.insertBefore(docZoom, v.firstChild);
    ['#scr-video > .bg', '#bookPages', '#tInk', '#ink', '#objs'].forEach(q => docZoom.appendChild($(q))); }
  const ink = $('#ink'), ctx = ink.getContext('2d');
  const PAGES = [null, ['img/book/9a.jpg', 'img/book/9b.jpg', '9a', '9b'], ['img/book/82a.jpg', 'img/book/82b.jpg', '82a', '82b']];
  const book = PAGES.map(() => ({ ops: [], redo: [], els: [] }));
  let page = 0, ops = book[0].ops, redo = book[0].redo, cur = null, dpr = 1;
  function setPage(n) {
    if (n < 0 || n >= PAGES.length) return;
    book[page].ops = ops; book[page].redo = redo;
    $$('#objs > *').forEach(el => el.remove());
    page = n; ops = book[n].ops; redo = book[n].redo; cur = null;
    ops.forEach(o => { if (o.el && !o.hidden) $('#objs').appendChild(o.el); });
    clearSel(); if (typeof resetZoom === 'function' && zoomZ !== 1) resetZoom();
    const pg = PAGES[n];
    $('#bookPages').hidden = !pg;
    if (pg) { $('#bookL').style.backgroundImage = `url(${pg[0]})`; $('#bookR').style.backgroundImage = `url(${pg[1]})`; }
    $('#pgA').textContent = pg ? pg[2] : '6a'; $('#pgB').textContent = pg ? pg[3] : '6b';
    $('#pgN').textContent = `${n + 1} / ${PAGES.length}`;
    $('#pgPrev').disabled = n === 0; $('#pgNext').disabled = n === PAGES.length - 1;
    redraw();
    if (inClass && window.TeacherInk) TeacherInk.show(n, 3000 + Math.random() * 1500);
  }
  if (window.TeacherInk) TeacherInk.onSay(msg => {
    if (!inClass) return;
    append({ who: 't', msgs: [msg], time: now() });
    if (S.tab !== 'chat' || S.fold) toast('김구몬 선생님이 메시지를 보냈어요');
  });
  $('#pgPrev').addEventListener('click', () => setPage(page - 1));
  $('#pgNext').addEventListener('click', () => setPage(page + 1));
  function resizeInk() {
    const want = Math.min(3, Math.max(1, (window.devicePixelRatio || 1) * scale * (typeof zoomZ === 'number' ? zoomZ : 1)));
    if (Math.abs(want - dpr) < 0.01 && ink.width === Math.round(W * dpr)) return;
    dpr = want;
    ink.width = Math.round(W * dpr); ink.height = Math.round(H * dpr);
    redraw();
  }
  function pt(e) {
    const r = ink.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  function strokeStyle(op) {
    ctx.globalCompositeOperation = op.t === 'eraser' ? 'destination-out' : 'source-over';
    ctx.globalAlpha = op.t === 'marker' ? 0.35 : 1;
    ctx.strokeStyle = op.c; ctx.lineWidth = op.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }
  function drawOp(op) {
    if (op.hidden || op.t === 'del' || op.t === 'move' || op.t === 'text' || op.t === 'memo') return;
    ctx.save(); strokeStyle(op);
    const p = op.p;
    ctx.beginPath();
    if (op.t === 'shape') {
      const [a, b] = [p[0], p[p.length - 1]];
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(a.x - b.x), h = Math.abs(a.y - b.y);
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, 6); else ctx.rect(x, y, w, h);
    } else if (op.t === 'line') {
      ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
    } else {
      ctx.moveTo(p[0].x, p[0].y);
      if (p.length === 1) ctx.lineTo(p[0].x + 0.01, p[0].y);
      for (let i = 1; i < p.length - 1; i++) {
        const mx = (p[i].x + p[i + 1].x) / 2, my = (p[i].y + p[i + 1].y) / 2;
        ctx.quadraticCurveTo(p[i].x, p[i].y, mx, my);
      }
      if (p.length > 1) ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
    }
    ctx.stroke(); ctx.restore();
  }
  function redraw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ops.forEach(drawOp);
    if (cur) drawOp(cur);
  }
  function clearInk() { clearSel(); if (zoomZ !== 1) resetZoom(); book.forEach(b => { b.ops = []; b.redo = []; }); page = 0; ops = book[0].ops; redo = book[0].redo; cur = null; $('#objs').innerHTML = ''; setPage(0); }

  const WIDTH = { pen: 3, marker: 18, eraser: 26, shape: 3, line: 3 };
  ink.addEventListener('pointerdown', e => {
    if (current !== 'video' || pinch || touches.size > 1) return;
    $('#palette').hidden = true;
    const t = S.tool, p = pt(e);
    if (t === 'text') { addText(p); return; }
    if (t === 'memo') { addMemo(p); return; }
    if (!WIDTH[t]) return;
    ink.setPointerCapture(e.pointerId);
    cur = { t, c: t === 'marker' ? '#FACC15' : S.color, w: WIDTH[t], p: [p], id: e.pointerId };
    if (t === 'eraser') eraseObjsAt(p, cur);
    redraw();
  });
  ink.addEventListener('pointermove', e => {
    if (!cur || e.pointerId !== cur.id) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    evs.forEach(ev => cur.p.push(pt(ev)));
    if (cur.t === 'eraser') eraseObjsAt(cur.p[cur.p.length - 1], cur);
    redraw();
  });
  const endStroke = e => {
    if (!cur || e.pointerId !== cur.id) return;
    ops.push(cur); redo.length = 0; cur = null; redraw();
  };
  ink.addEventListener('pointerup', endStroke);
  ink.addEventListener('pointercancel', endStroke);

  function addText(p) {
    const el = document.createElement('div');
    el.className = 'ink-text'; el.contentEditable = 'true'; el.spellcheck = false;
    el.style.left = (p.x - 4) + 'px'; el.style.top = (p.y - 14) + 'px'; el.style.color = S.color;
    $('#objs').appendChild(el);
    const op = { t: 'text', el }; ops.push(op); redo.length = 0;
    el.addEventListener('blur', () => { if (!el.textContent.trim()) { el.remove(); const i = ops.indexOf(op); if (i >= 0) ops.splice(i, 1); } });
    setTimeout(() => el.focus(), 0);
  }
  function addMemo(p) {
    const el = document.createElement('div');
    el.className = 'memo'; el.contentEditable = 'true'; el.spellcheck = false;
    el.style.left = Math.min(p.x, 860 - 136) + 'px'; el.style.top = Math.min(p.y, 744 - 130) + 'px';
    $('#objs').appendChild(el);
    ops.push({ t: 'memo', el }); redo.length = 0;
    setTimeout(() => el.focus(), 0);
  }

  // 지우개 한 번으로 지운 텍스트·메모는 그 지우개 자국과 한 묶음(group)으로 되돌림
  function undoOne() {
    const op = ops.pop(); if (!op) return null;
    if (op.t === 'del') { op.ref.hidden = false; if (op.ref.el) $('#objs').appendChild(op.ref.el); }
    else if (op.t === 'move') translateOp(op.ref, -op.dx, -op.dy);
    else if (op.el) op.el.remove();
    redo.push(op); return op;
  }
  function redoOne() {
    const op = redo.pop(); if (!op) return null;
    if (op.t === 'del') { op.ref.hidden = true; if (op.ref.el) op.ref.el.remove(); }
    else if (op.t === 'move') translateOp(op.ref, op.dx, op.dy);
    else if (op.el) $('#objs').appendChild(op.el);
    ops.push(op); return op;
  }
  function undoOp() {
    clearSel();
    const op = undoOne();
    if (op && op.group) while (ops.length && ops[ops.length - 1].group === op.group) undoOne();
    redraw();
  }
  function redoOp() {
    clearSel();
    const op = redoOne();
    if (op && op.group) while (redo.length && redo[redo.length - 1].group === op.group) redoOne();
    redraw();
  }

  /* 요소 삭제: 선택(커서) 도구로 눌러 선택 → × 버튼 또는 Delete 키 / 지우개로 텍스트·메모 문지르기
     삭제도 실행 취소·다시 실행 기록에 남김 */
  function deleteOp(op, group) {
    if (!op || op.hidden) return;
    op.hidden = true;
    if (op.el) { op.el.blur(); op.el.remove(); }
    ops.push({ t: 'del', ref: op, group }); redo.length = 0;
    if (sel === op) clearSel();
    redraw();
  }
  const domOps = () => ops.filter(o => o.el && !o.hidden);
  function eraseObjsAt(p, stroke) {
    domOps().forEach(o => {
      const el = o.el, x = el.offsetLeft, y = el.offsetTop;
      if (p.x >= x - 6 && p.x <= x + el.offsetWidth + 6 && p.y >= y - 6 && p.y <= y + el.offsetHeight + 6) { stroke.group = stroke.group || {}; deleteOp(o, stroke.group); }
    });
  }
  function distSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function hitOp(op, p) {
    if (op.hidden || !op.p || op.t === 'eraser') return false;
    const tol = Math.max(12, op.w / 2 + 8), pts = op.p, a = pts[0], b = pts[pts.length - 1];
    if (op.t === 'shape') {
      const x0 = Math.min(a.x, b.x) - tol, x1 = Math.max(a.x, b.x) + tol, y0 = Math.min(a.y, b.y) - tol, y1 = Math.max(a.y, b.y) + tol;
      return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
    }
    if (op.t === 'line') return distSeg(p, a, b) <= tol;
    for (let i = 0; i < pts.length; i++) if (distSeg(p, pts[i], pts[Math.min(i + 1, pts.length - 1)]) <= tol) return true;
    return false;
  }
  function bboxOf(op) {
    if (op.el) return { x: op.el.offsetLeft, y: op.el.offsetTop, w: op.el.offsetWidth, h: op.el.offsetHeight };
    const pts = op.t === 'shape' || op.t === 'line' ? [op.p[0], op.p[op.p.length - 1]] : op.p;
    const xs = pts.map(q => q.x), ys = pts.map(q => q.y), pad = op.w / 2;
    const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
    return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
  }
  const selBox = document.createElement('div');
  selBox.className = 'sel-box'; selBox.hidden = true;
  selBox.innerHTML = '<button class="sel-del" aria-label="삭제"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button>';
  $('#objs').after(selBox);   // #docZoom 안 → 확대해도 선택 테두리가 요소에 맞음
  let sel = null;
  function clearSel() { sel = null; selBox.hidden = true; }
  function select(op) {
    sel = op; const b = bboxOf(op), m = 6;
    Object.assign(selBox.style, { left: (b.x - m) + 'px', top: (b.y - m) + 'px', width: (b.w + m * 2) + 'px', height: (b.h + m * 2) + 'px' });
    selBox.hidden = false;
  }
  $('.sel-del', selBox).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
  $('.sel-del', selBox).addEventListener('click', e => { e.stopPropagation(); deleteOp(sel); });
  // 요소 옮기기
  function translateOp(op, dx, dy) {
    if (op.el) { op.el.style.left = (parseFloat(op.el.style.left) + dx) + 'px'; op.el.style.top = (parseFloat(op.el.style.top) + dy) + 'px'; }
    else if (op.p) op.p.forEach(q => { q.x += dx; q.y += dy; });
    if (sel === op) select(op);
    redraw();
  }
  let drag = null;
  // 선택 도구일 때는 판서 캔버스가 터치를 통과시키므로 화상 수업 화면에서 직접 받음
  //  - 요소를 누르면 선택(× 버튼), 누른 채 끌면 이동 / 선택 테두리 안을 끌어도 이동
  $('#scr-video').addEventListener('pointerdown', e => {
    if (current !== 'video' || S.tool !== 'cursor' || pinch || touches.size > 1) return;
    if (e.target.closest('#pdoc, #pvid, #pager, #ai, .sel-del, button')) return;
    const p = pt(e);
    const objEl = e.target.closest('#objs > *');
    let op = objEl ? domOps().find(o => o.el === objEl) : null;
    if (!op && sel) { const b = bboxOf(sel); if (p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 6 && p.y <= b.y + b.h + 6) op = sel; }
    if (!op) for (let i = ops.length - 1; i >= 0; i--) if (hitOp(ops[i], p)) { op = ops[i]; break; }
    if (!op) { clearSel(); return; }
    e.preventDefault();                          // 선택 도구에서는 글자 편집 대신 선택·이동
    select(op);
    drag = { op, id: e.pointerId, last: p, dx: 0, dy: 0 };
  });
  window.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (pinch) { endDrag(); return; }
    const p = pt(e), dx = p.x - drag.last.x, dy = p.y - drag.last.y;
    drag.last = p; drag.dx += dx; drag.dy += dy;
    translateOp(drag.op, dx, dy);
  });
  function endDrag() {
    if (!drag) return;
    if (Math.abs(drag.dx) + Math.abs(drag.dy) > 1) { ops.push({ t: 'move', ref: drag.op, dx: drag.dx, dy: drag.dy }); redo.length = 0; }
    drag = null;
  }
  window.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) endDrag(); });
  window.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) endDrag(); });

  /* 문제지 핀치 줌: 두 손가락으로 벌리면 확대(최대 3배), 확대한 상태에서 두 손가락으로 이동.
     트랙패드는 핀치(ctrl+휠)로 확대, 두 손가락 스크롤로 이동. 1배 근처까지 줄이면 원래대로 */
  let zoomZ = 1, zoomX = 0, zoomY = 0, pinch = null;
  const touches = new Map();
  const stagePt = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; };
  function applyZoom(z, tx, ty) {
    zoomZ = Math.max(1, Math.min(3, z));
    zoomX = Math.min(0, Math.max(W - W * zoomZ, tx));
    zoomY = Math.min(0, Math.max(H - H * zoomZ, ty));
    docZoom.style.transform = zoomZ === 1 ? '' : `translate(${zoomX}px, ${zoomY}px) scale(${zoomZ})`;
  }
  function zoomAround(m, z) {                     // 화면 위 점 m이 가리키는 문제지 위치를 고정한 채 배율 변경
    const c = { x: (m.x - zoomX) / zoomZ, y: (m.y - zoomY) / zoomZ };
    applyZoom(z, m.x - c.x * Math.max(1, Math.min(3, z)), m.y - c.y * Math.max(1, Math.min(3, z)));
  }
  function resetZoom() { pinch = null; applyZoom(1, 0, 0); resizeInk(); }
  const onDoc = e => !e.target.closest('#pdoc, #pvid, #pager, #ai, #modals, .modal, #dim');
  const vid = $('#scr-video');
  vid.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !onDoc(e)) return;
    touches.set(e.pointerId, stagePt(e));
    if (touches.size === 2) {
      // 두 번째 손가락: 그리던 획은 취소하고 핀치 시작
      if (cur) { cur = null; redraw(); }
      if (drag) { drag = null; }
      const [a, b] = [...touches.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoomZ, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
                c: { x: ((a.x + b.x) / 2 - zoomX) / zoomZ, y: ((a.y + b.y) / 2 - zoomY) / zoomZ } };
    }
  }, true);
  vid.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, stagePt(e));
    if (!pinch || touches.size < 2) return;
    const [a, b] = [...touches.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const z = Math.max(1, Math.min(3, pinch.z * d / pinch.d));
    applyZoom(z, m.x - pinch.c.x * z, m.y - pinch.c.y * z);   // 손가락 사이 지점이 문제지의 같은 곳에 머무름
  }, true);
  const lift = e => {
    if (!touches.delete(e.pointerId)) return;
    if (touches.size < 2 && pinch) { pinch = null; if (zoomZ < 1.05) applyZoom(1, 0, 0); resizeInk(); }
  };
  vid.addEventListener('pointerup', lift, true);
  vid.addEventListener('pointercancel', lift, true);
  vid.addEventListener('wheel', e => {
    if (current !== 'video' || !onDoc(e)) return;
    e.preventDefault();
    if (e.ctrlKey) zoomAround(stagePt(e), zoomZ * Math.exp(-e.deltaY / 100));
    else if (zoomZ > 1) applyZoom(zoomZ, zoomX - e.deltaX / scale, zoomY - e.deltaY / scale);
    clearTimeout(vid._zt); vid._zt = setTimeout(() => { if (zoomZ < 1.05) applyZoom(1, 0, 0); resizeInk(); }, 200);
  }, { passive: false });
  // iOS Safari 자체 화면 확대(제스처) 막기 — 확대는 문제지에만
  ['gesturestart', 'gesturechange'].forEach(t => vid.addEventListener(t, e => e.preventDefault()));

  document.addEventListener('keydown', e => {
    if (!sel || current !== 'video') return;
    const a = document.activeElement;
    if (a && (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteOp(sel); }
    else if (e.key === 'Escape') clearSel();
  });
  $('#btnUndo').addEventListener('click', undoOp);
  $('#btnRedo').addEventListener('click', redoOp);

  /* ---------- 9. 자동 초기화 (전시용) ---------- */
  let idleTimer = null;
  function bump() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(resetAll, IDLE_MS);
  }
  function resetAll() {
    if (document.activeElement) document.activeElement.blur();
    resetClass();
    const my = built.my && $('.toggle', built.my); if (my) my.classList.remove('off');
    go('app');
  }
  ['keydown', 'touchstart', 'wheel'].forEach(t => document.addEventListener(t, bump, { passive: true }));

  const pdocHv = mode => () => ({ hov: `img/h/pdoc_${S.fold ? 'on' : 'off'}_${S.ai === 'off' ? 'off' : 'on'}_hover.png`, prs: `img/h/pdoc_${S.fold ? 'on' : 'off'}_${S.ai === 'off' ? 'off' : 'on'}_pressed.png`, x: 14, y: 14, w: S.fold ? 74 : 116, h: 716 });
  ['#btnFold', '#btnAI', '#btnUndo', '#btnRedo'].forEach(s => regHv($(s), pdocHv()));
  $$('#toolHits .hit').forEach(b => regHv(b, () => ({ hov: `img/h/tg_${S.tool}_hover.png`, prs: `img/h/tg_${S.tool}_pressed.png`, x: 24, y: 209, w: 54, h: 390 })));
  $$('#tabHits .tab').forEach(b => regHv(b, () => ({ hov: `img/h/pv_${S.tab}_hover.png`, prs: `img/h/pv_${S.tab}_pressed.png`, x: 873, y: 14, w: 246, h: 716 })));
  [['exit', 344, 168, -10], ['leave', 440, 252, -40], ['soon', 400, 332, -10]].forEach(([id, w, h, o]) => {
    $$(`#modal-${id} .hit`).forEach(b => regHv(b, () => ({ hov: `img/h/modal_${id}_hover.png`, prs: `img/h/modal_${id}_pressed.png`, x: o, y: o, w, h })));
  });

  /* ---------- 10. 시작 ---------- */
  // 모든 이미지를 미리 받아 두어 전환 시 깜빡임 방지
  const PRE = [
    ...Object.values(SCREENS).map(s => s.img), 'img/board.png', 'img/book/9a.jpg', 'img/book/9b.jpg', 'img/book/82a.jpg', 'img/book/82b.jpg',
    ...['pdoc_off_off', 'pdoc_off_on', 'pdoc_on_off', 'pdoc_on_on', 'pv_video', 'pv_chat', 'pv_note', 'pvf_video', 'pvf_chat', 'pvf_note',
      'tile_on_on', 'tile_on_off', 'tile_off_on', 'tile_off_off', 'tag_mic_on', 'tag_mic_off', 'chip_hand', 'modal_exit', 'modal_leave', 'modal_soon', 'ai_on', 'ai_listen',
      'bred_normal', 'bred_hover', 'bp_selected_hand',
      ...TOOLS.map(t => 'tool_' + t),
      ...['mic', 'mic_off', 'cam', 'cam_off', 'hand'].flatMap(t => ['normal', 'hover'].map(s => `bp_${s}_${t}`))].map(n => `img/p/${n}.png`),
  ];
  const os_h = ["books_hover.jpg", "books_pressed.jpg", "main_hover.jpg", "main_pressed.jpg", "modal_exit_hover.png", "modal_exit_pressed.png", "modal_leave_hover.png", "modal_leave_pressed.png", "modal_soon_hover.png", "modal_soon_pressed.png", "my_hover.jpg", "my_pressed.jpg", "pdoc_off_off_hover.png", "pdoc_off_off_pressed.png", "pdoc_off_on_hover.png", "pdoc_off_on_pressed.png", "pdoc_on_off_hover.png", "pdoc_on_off_pressed.png", "pdoc_on_on_hover.png", "pdoc_on_on_pressed.png", "profile_hover.jpg", "profile_pressed.jpg", "pv_chat_hover.png", "pv_chat_pressed.png", "pv_note_hover.png", "pv_note_pressed.png", "pv_video_hover.png", "pv_video_pressed.png", "schedule_hover.jpg", "schedule_pressed.jpg", "schedule_w1_hover.jpg", "schedule_w1_pressed.jpg", "schedule_w3_hover.jpg", "schedule_w3_pressed.jpg", "tg_color_hover.png", "tg_cursor_hover.png", "tg_eraser_hover.png", "tg_line_hover.png", "tg_marker_hover.png", "tg_memo_hover.png", "tg_pen_hover.png", "tg_shape_hover.png", "tg_text_hover.png", "tg_cursor_pressed.png", "tg_pen_pressed.png", "tg_marker_pressed.png", "tg_eraser_pressed.png", "tg_shape_pressed.png", "tg_line_pressed.png", "tg_text_pressed.png", "tg_memo_pressed.png", "tg_color_pressed.png"];
  os_h.forEach(f => PRE.push('img/h/' + f));
  PRE.forEach(src => { const i = new Image(); i.decoding = 'async'; i.src = src; });
  Object.keys(SCREENS).forEach(buildScreen);

  resetChat();
  setPage(0);
  fit();
  const start = (location.hash || '').replace('#', '');
  go(SCREENS[start] || start === 'video' ? start : 'app');
  bump();

  // 오프라인 대비 (GitHub Pages 등 https에서만)
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|anthropic/.test(location.host)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
