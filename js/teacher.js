/* 선생님 실시간 판서 — 페이지마다 한 번씩 손글씨로 써지고, 다시 오면 완성된 상태로 보여줌 */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const COL = '#49AC02';

  /* ---- 손그림 도형 ---- */
  const r1 = v => Math.round(v * 10) / 10;
  function underline(x1, x2, y, amp = 1.1) {
    const n = Math.max(3, Math.round((x2 - x1) / 36));
    let d = `M${x1} ${y + 0.6}`;
    for (let i = 1; i <= n; i++) {
      const x = x1 + (x2 - x1) * i / n, cx = x - (x2 - x1) / n / 2;
      d += ` Q${r1(cx)} ${r1(y + (i % 2 ? -amp : amp))} ${r1(x)} ${r1(y + (i === n ? -0.8 : 0))}`;
    }
    return d;
  }
  function loop(cx, cy, rx, ry) {
    // 시작점이 살짝 겹치게 1.12바퀴, 약간 기울어진 타원
    const pts = [], N = 40, rot = -0.06;
    for (let i = 0; i <= N; i++) {
      const t = -2.3 + (Math.PI * 2 * 1.12) * i / N;
      const k = 1 + 0.05 * Math.sin(t * 2 + 1) + (i / N) * 0.07;
      const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k;
      pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
    }
    return 'M' + pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L');
  }
  const P = (d, w = 2.4) => ({ t: 'p', d, w });
  const U = (x1, x2, y) => P(underline(x1, x2, y));
  const O = (cx, cy, rx, ry) => P(loop(cx, cy, rx, ry));
  // 칸 안 정답 글씨: 칸 (x,y,w,h) 가운데 정렬
  const T = (s, x, y, w, h, size = 24) => ({ t: 't', s, x: x + w / 2, y: y + h / 2 + size * 0.36, size, w });
  const TL = (s, x, y, h, size = 24) => ({ t: 't', s, x, y: y + h / 2 + size * 0.36, size, left: true });

  /* ---- 1페이지: Figma 판서 그대로 ---- */
  const F = [
    'M364.4 278L368.1 278.2L371.7 278.5L375.4 278.7L379 278.8L382.7 278.9L386.3 279L390 279L393.6 279L397.3 279L400.9 278.9L404.6 278.8L408.2 278.8L411.9 278.7L415.5 278.7L419.2 278.8L422.8 278.8L426.5 278.9L430.1 279L433.8 279.2L437.4 279.3L441.1 279.4L444.7 279.5L448.4 279.6L452 279.7L455.7 279.7L459.3 279.6L463 279.5L466.6 279.3L470.3 279.1L473.9 278.9L477.6 278.7L481.2 278.5L484.9 278.3L488.5 278.2L492.2 278L495.8 278L499.5 277.9L503.1 277.9L506.8 278L510.4 278',
    'M257.4 436.9L260.8 437L264.2 437.4L267.3 438L270.2 438.9L272.7 440.1L274.8 441.6L276.5 443.4L277.7 445.4L278.3 447.5L278.4 449.8L277.9 451.9L276.9 454L275.4 455.9L273.4 457.4L271 458.7L268.2 459.7L265.2 460.4L261.9 460.9L258.5 461.1L255.1 461L251.8 460.8L248.6 460.2L245.6 459.4L243 458.3L240.7 456.9L238.9 455.2L237.5 453.3L236.7 451.2L236.4 449L236.7 446.8L237.6 444.6L238.9 442.7L240.8 441L243 439.6L245.7 438.6L248.7 437.8L251.9 437.2L255.2 436.9L258.6 436.9L262 437.1',
    'M206.4 461L208.8 461.1L211.2 461.3L213.6 461.4L216 461.5L218.4 461.6L220.8 461.7L223.2 461.7L225.6 461.8L228 461.8L230.4 461.8L232.8 461.8L235.2 461.7L237.6 461.7L240 461.6L242.4 461.5L244.8 461.4L247.2 461.2L249.6 461.1L252 461L254.4 460.8L256.8 460.6L259.2 460.5L261.6 460.4L264 460.2L266.4 460.1L268.8 460L271.2 459.9L273.6 459.9L276 459.8L278.4 459.8L280.8 459.8L283.2 459.8L285.6 459.9L288 459.9L290.4 460L292.8 460.1L295.2 460.2L297.6 460.3L300 460.5L302.4 460.6',
  ];
  const CH = [ // 경사 / 충동적 — 획 단위
    'M781.5 338L786.1 338L790.5 338L790.6 342L790.5 346', 'M792.5 341L799.5 341', 'M792.5 345L799.5 345', 'M799.5 337L799.6 342.5L799.5 348',
    'M791.3 350.3L794.6 350.8L797.1 352.3L798.1 354.3L797.4 356.3L795.2 357.9L792 358.7L788.7 358.4L786 357.1L784.6 355.2L784.9 353.1L786.8 351.4L789.8 350.4',
    'M816.5 339L814.1 346.5L811.5 354', 'M816.5 339L819.6 346L822.5 353', 'M827.5 337L827.6 347.5L827.5 358', 'M827.5 346L832.5 346',
    'M774.5 402L779.5 403', 'M768.5 406L784.5 406', 'M776.5 406L773.1 409L769.5 412', 'M776.5 406L779.9 408.5L784.5 412', 'M767.5 414L786.5 414', 'M777 414L777 418',
    'M777 419L780.4 419.5L782.9 421L784 423L783.3 425L781 426.6L777.8 427.4L774.3 427.1L771.5 425.8L770.1 423.9L770.4 421.8L772.4 420.1L775.5 419.1',
    'M798.5 403L814.5 403', 'M798.5 403L798.6 407L798.5 410L806.6 410L814.5 410', 'M806.5 411L806.5 415', 'M797.5 415L816.5 415',
    'M807 418L810.4 418.6L812.9 420.1L814 422.3L813.3 424.5L811 426.2L807.8 427L804.3 426.7L801.5 425.3L800.1 423.2L800.4 421L802.4 419.1L805.5 418.1',
    'M826.5 404L837.5 404', 'M832.5 405L829.6 410L826.5 415', 'M832.5 405L835.6 410L838.5 415', 'M840.5 409L845.5 409', 'M845.5 403L845.6 409.5L845.5 416',
    'M828.5 420L836.6 420L844.5 420L844.6 423.5L844.5 427',
  ].map((d, i) => ({ t: 'p', d, w: 1.9, quick: true, end: [8, 26].includes(i) ? 'word' : [4, 15, 20].includes(i) ? 'char' : null }));

  const SCRIPT = [
    { items: [P(F[0]), P(F[1]), P(F[2]), ...CH],
      say: '밑줄 친 부분이 핵심이야. 2번은 선생님이 두 개 먼저 써 봤어!' },
    { items: [U(338, 510, 229), O(311, 220, 26, 12), T('나에게', 307, 321, 90, 30), T('용돈을', 403, 321, 89, 30),
              U(618, 830, 322.5), O(718.5, 312.5, 22, 11.5), T('민주가', 656, 413, 90, 30), T('충동적으로', 655, 498, 150, 30), T('꼼꼼히', 665, 547, 90, 30)],
      say: '동그라미 친 낱말을 잘 보고 나머지 칸도 채워 볼까?' },
    { items: [O(310, 216, 32, 13), O(281, 426, 20, 13), T('물속에서', 225, 276, 120, 30), TL('물속', 233, 346, 30),
              T('밤에', 225, 484, 59, 30), TL('밤', 231, 555, 30),
              U(624, 722, 190), T('알을', 660, 235, 52, 29), T('밴', 719, 235, 29, 29), T('암컷', 754, 235, 60, 29), TL('모기', 828, 235, 29),
              T('꿀', 693, 510, 29, 30), T('즙을', 805, 510, 59, 30)],
      say: '시간과 장소를 나타내는 말에 동그라미 했어. 같이 확인해 보자!' },
  ];

  /* ---- DOM ---- */
  let svg, layer, pen, label, played = [], timer = 0, raf = 0, runId = 0, onSay = null;
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function init() {
    if (svg) return true;
    svg = document.getElementById('tInk');
    if (!svg) return false;
    layer = el('g', {}, svg);
    pen = el('g', { class: 'tpen', opacity: 0 }, svg);
    // 펜 아이콘 (펜촉이 0,0)
    el('path', { d: 'M0 0 L3.2 -9.6 L13.6 -20 L20 -13.6 L9.6 -3.2 Z', fill: '#fff', stroke: '#2B2B2B', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }, pen);
    el('path', { d: 'M0 0 L3.2 -9.6 L9.6 -3.2 Z', fill: COL }, pen);
    el('path', { d: 'M11.2 -22.4 L22.4 -11.2', stroke: '#2B2B2B', 'stroke-width': 1.4, 'stroke-linecap': 'round' }, pen);
    label = el('g', { transform: 'translate(14 6)' }, pen);
    el('rect', { x: 0, y: 0, width: 92, height: 24, rx: 12, fill: COL }, label);
    el('text', { x: 46, y: 16.2, 'text-anchor': 'middle', fill: '#fff', 'font-size': 12, 'font-weight': 600, 'font-family': 'Pretendard, sans-serif', 'letter-spacing': '-0.2' }, label).textContent = '김구몬 선생님';
    return true;
  }
  function clear() { cancel(); if (layer) layer.innerHTML = ''; if (pen) pen.setAttribute('opacity', 0); }
  function cancel() { clearTimeout(timer); cancelAnimationFrame(raf); runId++; }
  let flip = false;
  function penAt(x, y) {
    pen.setAttribute('transform', `translate(${r1(x)} ${r1(y)})`);
    const f = x > 760; // 오른쪽 패널에 가리지 않도록 이름표를 왼쪽으로
    if (f !== flip) { flip = f; label.setAttribute('transform', f ? 'translate(-98 6)' : 'translate(14 6)'); }
  }

  function build(item) {
    if (item.t === 'p') {
      const p = el('path', { d: item.d, fill: 'none', stroke: COL, 'stroke-width': item.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, layer);
      return p;
    }
    const id = 'tclip' + Math.random().toString(36).slice(2, 8);
    const cp = el('clipPath', { id }, layer);
    const g = el('g', { 'clip-path': `url(#${id})` }, layer);
    const tx = el('text', { x: item.x, y: item.y, fill: COL, 'font-size': item.size, 'font-family': 'Gaegu, Pretendard, sans-serif', 'font-weight': 700, 'text-anchor': item.left ? 'start' : 'middle', 'letter-spacing': '-1.5' }, g);
    tx.textContent = item.s;
    const bb = tx.getBBox();
    const rect = el('rect', { x: bb.x - 2, y: bb.y - 4, width: 0, height: bb.height + 8 }, cp);
    return { tx, rect, bb };
  }
  function finish(item, node) {
    if (item.t === 'p') { node.style.strokeDasharray = 'none'; node.style.strokeDashoffset = 0; }
    else node.rect.setAttribute('width', node.bb.width + 4);
  }
  const fontReady = () => (document.fonts && document.fonts.load) ? document.fonts.load('700 20px Gaegu').catch(() => {}) : Promise.resolve();
  async function showDone(n) {
    clear();
    const id = runId;
    await fontReady();
    if (id !== runId) return;
    const s = SCRIPT[n]; if (!s) return;
    s.items.forEach(it => finish(it, build(it)));
  }

  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function tween(ms, step, id) {
    return new Promise(res => {
      const t0 = performance.now();
      const f = now => {
        if (id !== runId) return res(false);
        const k = Math.min(1, (now - t0) / ms);
        step(k);
        if (k < 1) raf = requestAnimationFrame(f); else res(true);
      };
      raf = requestAnimationFrame(f);
    });
  }
  const wait = (ms, id) => new Promise(res => { timer = setTimeout(() => res(id === runId), ms); });

  async function play(n) {
    const s = SCRIPT[n]; if (!s) return;
    clear();
    const id = runId;
    played[n] = true;
    await fontReady();
    if (id !== runId) return;
    let px = 0, py = 0, first = true;
    const rnd = (a, b) => a + Math.random() * (b - a);
    // 고르지 않은 손 속도: 단조 증가를 유지하는 작은 흔들림
    const wob = (k, ph) => Math.min(1, Math.max(0, k + 0.035 * Math.sin(k * Math.PI * 3 + ph) * Math.sin(k * Math.PI)));
    const travel = async (sx, sy) => {
      if (first) { px = sx + 46; py = sy + 34; penAt(px, py); first = false; if (!(await tween(450, k => pen.setAttribute('opacity', k), id))) return false; }
      const dist = Math.hypot(sx - px, sy - py), ox = px, oy = py, lift = Math.min(18, dist * 0.12);
      const ok = await tween(Math.min(1100, 320 + dist * rnd(2, 2.8)), k => { const e = ease(k); penAt(ox + (sx - ox) * e, oy + (sy - oy) * e - Math.sin(k * Math.PI) * lift); }, id);
      px = sx; py = sy; return ok;
    };
    // 생각하는 듯 잠깐 멈춤: 펜을 살짝 들고 미세하게 흔들림
    const think = async ms => {
      const ox = px, oy = py, dx = rnd(10, 22), dy = rnd(8, 18), ph = rnd(0, 6);
      const ok = await tween(ms, k => {
        const up = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - Math.max(0, k - 0.8) * 5);
        penAt(ox + dx * up + Math.sin(k * 9 + ph) * 1.5, oy + dy * up + Math.cos(k * 7 + ph) * 1.2);
      }, id);
      penAt(ox, oy); return ok;
    };
    for (let idx = 0; idx < s.items.length; idx++) {
      const it = s.items[idx], node = build(it);
      if (it.t === 'p') {
        const len = node.getTotalLength();
        node.style.strokeDasharray = len; node.style.strokeDashoffset = len;
        const p0 = node.getPointAtLength(0);
        if (!(await travel(p0.x, p0.y))) return;
        const ms = it.quick ? Math.max(220, len * rnd(24, 34)) : Math.max(900, len * rnd(11, 15));
        const ph = rnd(0, 6);
        if (!(await tween(ms, k => {
          const e = wob(it.quick ? k : ease(k), ph);
          node.style.strokeDashoffset = len * (1 - e);
          const p = node.getPointAtLength(len * e); penAt(p.x, p.y);
        }, id))) return;
        const pe = node.getPointAtLength(len); px = pe.x; py = pe.y;
      } else {
        const { bb, rect } = node, chars = [...it.s].length, cw = (bb.width + 4) / chars;
        if (!(await travel(bb.x, bb.y + bb.height * 0.6))) return;
        for (let c = 0; c < chars; c++) {
          const ph = rnd(0, 6);
          if (!(await tween(rnd(480, 780), k => {
            const w = cw * (c + wob(k, ph));
            rect.setAttribute('width', w);
            penAt(bb.x + w, bb.y + bb.height * (0.3 + 0.45 * Math.abs(Math.sin(k * Math.PI * 2 + ph))));
          }, id))) return;
          px = bb.x + cw * (c + 1); py = bb.y + bb.height * 0.6;
          if (c < chars - 1 && !(await wait(rnd(60, 200), id))) return;
        }
      }
      // 다음 필기까지 쉬는 시간: 획 사이는 짧게, 글자 사이는 조금, 판서 사이는 수 초
      const last = idx === s.items.length - 1;
      if (last) break;
      if (it.quick && !it.end) { if (!(await wait(rnd(120, 280), id))) return; }
      else if (it.quick && it.end === 'char') { if (!(await wait(rnd(380, 750), id))) return; }
      else if (!(await think(rnd(1800, 3400)))) return;
    }
    // 펜이 살짝 빠지며 사라짐
    const ox = px, oy = py;
    await tween(500, k => { penAt(ox + 30 * k, oy + 20 * k); pen.setAttribute('opacity', 1 - k); }, id);
    if (id === runId && onSay && s.say) onSay(s.say, n);
  }

  window.TeacherInk = {
    // 페이지 진입: 처음이면 delay 뒤 판서 시작, 이미 본 페이지면 완성 상태로
    show(n, delay) {
      if (!init()) return;
      if (played[n]) { showDone(n); return; }
      clear();
      const id = runId;
      timer = setTimeout(() => { if (id === runId) play(n); }, delay);
    },
    // 수업 화면을 떠날 때: 진행 중이던 판서는 완성 상태로 둠
    pause(n) { if (!init()) return; if (played[n]) showDone(n); else clear(); },
    reset() { played = []; if (init()) clear(); },
    onSay(fn) { onSay = fn; },
  };
})();
