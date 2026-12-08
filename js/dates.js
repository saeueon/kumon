/* 날짜 자동 반영 — 접속한 날짜(기기 시계) 기준으로 주차·요일·오늘 표시를 그림
   Figma 화면 이미지에서는 날짜가 들어간 부분만 비워 두고, 같은 위치·크기·색으로 여기서 채움.
   확인용: 주소 뒤에 ?date=2026-12-10 을 붙이면 그 날짜를 오늘로 보고 그림 */
(() => {
  'use strict';

  const GREEN = '#59CC03', GREEN_LIGHT = '#B9F575', GREEN_BG = '#F6FEEB';
  const TEXT = '#171717', GRAY = '#808080', GRAY2 = '#999999', LINE = '#EBEBEB', RED = '#EF4444';
  const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
  const KO = '완전국어 CII', MA = '구몬수학 B';
  const MIN = [40, 25, 55, 35, 30, 20, 15];   // 이번 주 학습: 요일별 학습 시간(분)
  const TODAY_MIN = 35;

  function today() {
    const q = /[?&]date=(\d{4})-(\d{2})-(\d{2})/.exec(location.search);
    const d = q ? new Date(+q[1], +q[2] - 1, +q[3]) : new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
  const dow = d => (d.getDay() + 6) % 7;                 // 월=0 … 일=6
  const mondayOf = d => addDays(d, -dow(d));
  // 주차: 1일이 들어 있는 주(월~일)가 1주차, 그 주가 속한 달은 일요일 기준
  function weekLabel(monday) {
    const sun = addDays(monday, 6);
    const first = new Date(sun.getFullYear(), sun.getMonth(), 1);
    const n = Math.round((monday - mondayOf(first)) / 864e5 / 7) + 1;
    return `${sun.getMonth() + 1}월 ${n}주차`;
  }
  const md = d => `${d.getMonth() + 1}월 ${d.getDate()}일`;

  // 수업 요일: 기본 월·수·목·금. 이번 주는 오늘이 꼭 수업일이 되도록 가장 가까운 요일을 오늘로 옮김
  function lessonPlan(week) {
    const t = dow(today());
    let days = [0, 2, 3, 4];
    if (week === 0 && !days.includes(t)) {
      let best = 0;
      days.forEach((d, i) => { const a = Math.abs(d - t), b = Math.abs(days[best] - t); if (a < b || (a === b && d > days[best])) best = i; });
      days[best] = t; days.sort((a, b) => a - b);
    }
    const anchor = week === 0 ? days.indexOf(t) : 0;
    return days.map((d, i) => ({ d, subject: (i - anchor) % 2 === 0 ? KO : MA }));
  }
  // 요일 상태: done / today / future
  const stateOf = (week, d) => week < 0 ? 'done' : week > 0 ? 'future' : d < dow(today()) ? 'done' : d === dow(today()) ? 'today' : 'future';

  /* ---------- 그리기 도구 ---------- */
  function txt(parent, s, css) {
    const e = document.createElement('div');
    e.className = 'dt'; e.textContent = s;
    Object.assign(e.style, css);
    parent.appendChild(e); return e;
  }
  const centerX = (cx, w = 200) => ({ left: (cx - w / 2) + 'px', width: w + 'px', textAlign: 'center' });
  const rightX = (rx, w = 200) => ({ left: (rx - w) + 'px', width: w + 'px', textAlign: 'right' });
  const font = (size, weight, color, lh) => ({ fontSize: size + 'px', fontWeight: weight, color, lineHeight: lh + 'px', height: lh + 'px' });

  function ring(parent, x, y, state, date) {
    const R = 22, T = 22 * 0.16, r = R - T / 2, C = 2 * Math.PI * r;
    const arc = state === 'done' ? C : state === 'today' ? C * (216 / 360) : 0;
    const col = state === 'done' ? GREEN_LIGHT : GREEN;
    const box = document.createElement('div');
    box.className = 'dring'; Object.assign(box.style, { left: x + 'px', top: y + 'px' });
    box.innerHTML = `<svg viewBox="0 0 44 44" width="44" height="44">
      <circle cx="22" cy="22" r="${r}" fill="none" stroke="${LINE}" stroke-width="${T}"/>
      ${arc ? `<circle cx="22" cy="22" r="${r}" fill="none" stroke="${col}" stroke-width="${T}" stroke-dasharray="${arc} ${C}" transform="rotate(-90 22 22)"/>` : ''}
      ${state === 'today' ? `<circle cx="22" cy="22" r="16" fill="${GREEN_BG}"/>` : ''}</svg>`;
    txt(box, String(date), { left: 0, top: 0, width: '44px', textAlign: 'center',
      ...font(15, state === 'today' ? 700 : 600, state === 'today' ? GREEN : state === 'done' ? TEXT : GRAY2, 44) });
    parent.appendChild(box);
  }

  const CHECK = '<svg viewBox="0 0 18 18" width="18" height="18"><path fill="#59CC03" d="M3 9C3 5.68629 5.68629 3 9 3C12.3137 3 15 5.68629 15 9C15 12.3137 12.3137 15 9 15C5.68629 15 3 12.3137 3 9ZM9 1.5C4.85786 1.5 1.5 4.85786 1.5 9C1.5 13.1421 4.85786 16.5 9 16.5C13.1421 16.5 16.5 13.1421 16.5 9C16.5 4.85786 13.1421 1.5 9 1.5ZM12.5625 7.62316C12.8554 7.33027 12.8554 6.8554 12.5625 6.5625C12.2696 6.26961 11.7947 6.26961 11.5018 6.5625L8.25 9.81435L6.68566 8.25C6.39277 7.95711 5.9179 7.95711 5.625 8.25C5.33211 8.54289 5.33211 9.01776 5.625 9.31066L8.25 11.9356L12.5625 7.62316Z"/></svg>';

  function lessonRow(parent, y, st, dayIdx, date, subject) {
    const row = document.createElement('div');
    row.className = 'dles ' + st; row.style.top = y + 'px';
    const dbox = document.createElement('div'); dbox.className = 'dles-date'; row.appendChild(dbox);
    txt(dbox, DAYS[dayIdx], { left: 0, top: '2.5px', width: '36px', textAlign: 'center', ...font(11, 500, GRAY, 13) });
    txt(dbox, String(date), { left: 0, top: '15.5px', width: '36px', textAlign: 'center', ...font(15, 700, st === 'today' ? GREEN : TEXT, 18) });
    txt(row, subject, { left: '60px', top: '7.5px', ...font(14, 600, st === 'done' ? GRAY : TEXT, 17) });
    txt(row, '김구몬 선생님', { left: '60px', top: '26.5px', ...font(12, 500, GRAY2, 14) });
    const bar = document.createElement('i'); bar.className = 'dles-div'; row.appendChild(bar);
    txt(row, '19:00', { left: '138px', top: '26.5px', ...font(12, 500, GRAY2, 14) });
    if (st === 'done') { const c = document.createElement('span'); c.className = 'dles-check'; c.innerHTML = CHECK; row.appendChild(c); }
    else { const chip = document.createElement('span'); chip.className = 'dles-chip ' + (st === 'today' ? 'on' : ''); chip.textContent = st === 'today' ? '오늘' : '예정'; row.appendChild(chip); }
    parent.appendChild(row);
  }

  /* ---------- 화면별 ---------- */
  function schedule(layer, week) {
    const mon = addDays(mondayOf(today()), week * 7);
    txt(layer, weekLabel(mon), { ...centerX(968, 120), top: '50px', ...font(14, 600, TEXT, 28) });
    const plan = lessonPlan(week);
    const lessonDays = plan.map(p => p.d);
    let sheets = 0;
    for (let i = 0; i < 7; i++) {
      const st = stateOf(week, i), date = addDays(mon, i).getDate();
      const cx = 284 + i * 112.7 + 112.7 / 2;
      const isToday = st === 'today';
      txt(layer, DAYS[i], { ...centerX(cx, 40), top: '166px', ...font(12, isToday ? 700 : 500, isToday ? GREEN : i === 6 ? RED : GRAY, 14) });
      ring(layer, cx - 22, 184, st, date);
      txt(layer, st === 'done' ? '5/5' : isToday ? '3/5' : '-', { ...centerX(cx, 40), top: '232px', ...font(11, 500, isToday ? GREEN : GRAY2, 13) });
      if (lessonDays.includes(i)) {
        const dot = document.createElement('i'); dot.className = 'ddot';
        Object.assign(dot.style, { left: (cx - 2.5) + 'px', background: st === 'done' ? GREEN_LIGHT : GREEN });
        layer.appendChild(dot);
      }
      if (i < 5) sheets += st === 'done' ? 5 : isToday ? 3 : 0;
    }
    if (week === 0) txt(layer, `${Math.min(25, sheets)} / 25장`, { left: '376px', top: '134px', ...font(13, 600, GREEN, 16) });
    let doneCount = 0;
    plan.forEach((p, i) => {
      const st = week < 0 ? 'done' : week > 0 ? 'plan' : p.d < dow(today()) ? 'done' : p.d === dow(today()) ? 'today' : 'plan';
      if (st === 'done') doneCount++;
      lessonRow(layer, 482 + i * 56, st, p.d, addDays(mon, p.d).getDate(), p.subject);
    });
    txt(layer, week > 0 ? '4회 예정' : `4회 중 ${doneCount}회 완료`, { ...rightX(1069), top: '454px', ...font(12, 500, GRAY, 14) });
  }

  function main(layer) {
    const t = dow(today());
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const x = 304 + i * 63.5, cx = x + 16;
      const bar = document.createElement('i'); bar.className = 'dbar';
      if (i < t) {
        Object.assign(bar.style, { left: x + 'px', top: '587px', height: '87px', background: '#D6FAA9' });
        txt(layer, MIN[i] + '분', { ...centerX(cx, 40), top: '566px', ...font(11, 600, GRAY2, 13) });
        total += MIN[i];
      } else if (i === t) {
        Object.assign(bar.style, { left: x + 'px', top: '598px', height: '76px', background: GREEN });
        txt(layer, TODAY_MIN + '분', { ...centerX(cx, 40), top: '577px', ...font(11, 600, GREEN, 13) });
        total += TODAY_MIN;
      } else {
        Object.assign(bar.style, { left: x + 'px', top: '668px', height: '6px', background: LINE });
      }
      layer.appendChild(bar);
      txt(layer, DAYS[i], { ...centerX(cx, 30), top: '682px', ...font(12, i === t ? 700 : 500, i === t ? TEXT : GRAY2, 14) });
    }
    const h = Math.floor(total / 60), m = total % 60;
    txt(layer, `총 ${h ? h + '시간 ' : ''}${m ? m + '분' : ''}`.trim(), { ...rightX(733), top: '478px', ...font(12, 500, GRAY, 14) });
  }

  function my(layer) {
    txt(layer, `${today().getMonth() + 1}월 기록`, { left: '797px', top: '128px', ...font(16, 700, TEXT, 26) });
  }

  // 교재 등록일: 최근 교재는 오늘 기준 며칠 전, 지난 단계 교재는 두 달 전 1일
  const REG = { cii: -3, b: -1, ea: -2 };
  function regText(key) {
    const t = today();
    if (key === 'old') return md(new Date(t.getFullYear(), t.getMonth() - 2, 1)) + ' 등록';
    return md(addDays(t, REG[key])) + ' 등록';
  }
  const BOOKS = {
    books:    [[367, 152, 'cii'], [639, 151, 'b'], [366, 307, 'ea'], [639, 307, 'old'], [366, 463, 'old']],
    books_ko: [[367, 152, 'cii'], [639, 151, 'old']],
    books_ma: [[367, 152, 'b'], [639, 151, 'old']],
    books_en: [[367, 152, 'ea']],
  };
  const BOOK_DETAIL = { books: 'cii', books_ko: 'cii', books_ma: 'b', books_en: 'ea' };
  function books(layer, name) {
    BOOKS[name].forEach(([x, y, k]) => txt(layer, regText(k), { left: x + 'px', top: y + 'px', ...font(12, 400, GRAY, 14) }));
    txt(layer, regText(BOOK_DETAIL[name]), { left: '953px', top: '279px', ...font(12, 700, TEXT, 14) });
  }

  const RENDER = {
    main: l => main(l),
    schedule: l => schedule(l, 0), schedule_w1: l => schedule(l, -1), schedule_w3: l => schedule(l, 1),
    my: l => my(l),
    books: l => books(l, 'books'), books_ko: l => books(l, 'books_ko'), books_ma: l => books(l, 'books_ma'), books_en: l => books(l, 'books_en'),
  };

  // 화면을 열 때마다 다시 그림(자정이 지나도 다음 화면 전환 때 바로 바뀜)
  window.KumonDates = {
    render(name, sec) {
      if (!RENDER[name] || !sec) return;
      let layer = sec.querySelector(':scope > .dyn');
      if (!layer) {
        layer = document.createElement('div'); layer.className = 'dyn';
        const bg = sec.querySelector(':scope > .bg');
        sec.insertBefore(layer, bg ? bg.nextSibling : sec.firstChild);
      }
      layer.textContent = '';
      RENDER[name](layer);
    },
  };
})();
