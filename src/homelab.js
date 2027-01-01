// The HomeLab page (homelab.html): a small heterogeneous cluster built from three computers I already owned.
//
// - Background: the benchmark's own scheme, the explicit 2D heat equation, running behind the page, cut into
//   horizontal strips in the ratio of the cluster's cores (16 : 8 : 4); heat is dropped in now and then.
// - Hero art: a "die" of the cluster's 28 physical cores, lighting up in waves.
// - The machines: an illustrated rack (laptop, old tower, switch, desktop, the login laptop), cables with packets,
//   a panel with each machine's specs; the cores (physical against threads) and memory (installed against
//   schedulable).
// - The benchmark: the same scheme live on a 97 x 97 grid, split into 1-24 ranks, with the exact sine-mode check.
// - Charts from the reported campaigns: strong scaling (time / speedup / efficiency), latency, the alpha-beta model,
//   capacity weighting, the UG4 throughput packing; and an illustrative Slurm schedule with backfill.
// All numbers are from the project's benchmark record (Nov 30 - Dec 5, 2026). No addresses, accounts or access
// details are on this page on purpose.
import { renderMath } from './math.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const C = { aur: '#6fd3ff', lap: '#ffb347', xps: '#5fe0a8', mac: '#b9a8ff', net: '#ff7a59', text: '#e9eef7', muted: '#9aa6bc', grid: 'rgba(233,238,247,0.08)' };
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
};
const txt = (parent, x, y, s, attrs = {}) => { const t = el('text', { x, y, ...attrs }, parent); t.textContent = s; return t; };
const html = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const fmt = (v, d = 2) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(d));

// heat colors: the page's night blue, through the rim's cyan, to the spike's amber
const HEAT = [[5, 7, 13], [16, 34, 66], [40, 105, 190], [111, 211, 255], [255, 179, 71], [255, 236, 200]];
function heatRGB(t) {
  t = Math.min(1, Math.max(0, t)) * (HEAT.length - 1);
  const i = Math.min(HEAT.length - 2, Math.floor(t)), f = t - i, a = HEAT[i], b = HEAT[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// one explicit step of the five-point scheme, zero on the boundary
function heatStep(u, v, nx, ny, lam) {
  for (let j = 1; j < ny - 1; j++) {
    const r = j * nx;
    for (let i = 1; i < nx - 1; i++) {
      const k = r + i;
      v[k] = u[k] + lam * (u[k - 1] + u[k + 1] + u[k - nx] + u[k + nx] - 4 * u[k]);
    }
  }
}

// ============================== background ==============================
function startBackground(canvas, reducedMotion) {
  const ctx = canvas.getContext('2d');
  const NX = 150, NY = 96, LAM = 0.2;
  let u = new Float32Array(NX * NY), v = new Float32Array(NX * NY);
  const img = ctx.createImageData(NX, NY), buf = document.createElement('canvas');
  buf.width = NX; buf.height = NY;
  const bctx = buf.getContext('2d');
  const drop = (cx, cy, amp = 1.6, r = 6) => {
    for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
      const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / (r * r);
      if (d2 < 9) u[j * NX + i] += amp * Math.exp(-d2);
    }
  };
  for (let k = 0; k < 7; k++) drop(15 + Math.random() * (NX - 30), 10 + Math.random() * (NY - 20), 1.2 + Math.random());
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };
  resize();
  addEventListener('resize', () => { resize(); draw(performance.now()); });
  // the strips: 28 cores, 16 : 8 : 4
  const cuts = [16 / 28, 24 / 28];
  const draw = (now) => {
    for (let k = 0; k < NX * NY; k++) {
      const [r, g, b] = heatRGB(Math.sqrt(Math.max(0, u[k])) * 0.85);
      img.data[4 * k] = r; img.data[4 * k + 1] = g; img.data[4 * k + 2] = b; img.data[4 * k + 3] = 255;
    }
    bctx.putImageData(img, 0, 0);
    const W = canvas.width, H = canvas.height;
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    ctx.drawImage(buf, 0, 0, W, H);
    // rank strips, and halo rows passing across them
    const t = now / 1000;
    cuts.forEach((c, n) => {
      const y = c * H;
      ctx.strokeStyle = n === 0 ? 'rgba(255,122,89,0.45)' : 'rgba(111,211,255,0.22)';
      ctx.lineWidth = Math.max(1, W / 1400);
      ctx.setLineDash(n === 0 ? [10, 8] : []);
      ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.setLineDash([]);
      for (let p = 0; p < 6; p++) {
        const x = ((p / 6 + t * 0.03 * (n ? -1 : 1)) % 1 + 1) % 1 * W, dy = Math.sin(t * 2.4 + p) * H * 0.012;
        ctx.fillStyle = n === 0 ? 'rgba(255,179,71,0.7)' : 'rgba(111,211,255,0.55)';
        ctx.beginPath(); ctx.arc(x, y + dy, Math.max(1.5, W / 700), 0, 7); ctx.fill();
      }
    });
  };
  let last = 0, nextDrop = 0;
  const frame = (now) => {
    if (now - last > 33) {
      last = now;
      for (let s = 0; s < 3; s++) { heatStep(u, v, NX, NY, LAM); [u, v] = [v, u]; }
      if (now > nextDrop) { drop(10 + Math.random() * (NX - 20), 8 + Math.random() * (NY - 16), 1 + Math.random() * 1.4, 4 + Math.random() * 5); nextDrop = now + 900 + Math.random() * 1400; }
      draw(now);
    }
    requestAnimationFrame(frame);
  };
  if (reducedMotion) { for (let s = 0; s < 60; s++) { heatStep(u, v, NX, NY, LAM); [u, v] = [v, u]; } draw(0); }
  else requestAnimationFrame(frame);
  document.body.classList.add('hl-ready');
}

// ============================== hero: 28 cores ==============================
function heroArt(svg) {
  el('rect', { x: 20, y: 20, width: 260, height: 260, rx: 18, class: 'hl-die' }, svg);
  for (let k = 0; k < 16; k++) {   // pins
    el('line', { x1: 36 + k * 15.2, y1: 6, x2: 36 + k * 15.2, y2: 20, class: 'hl-pin' }, svg);
    el('line', { x1: 36 + k * 15.2, y1: 280, x2: 36 + k * 15.2, y2: 294, class: 'hl-pin' }, svg);
    el('line', { x1: 6, y1: 36 + k * 15.2, x2: 20, y2: 36 + k * 15.2, class: 'hl-pin' }, svg);
    el('line', { x1: 280, y1: 36 + k * 15.2, x2: 294, y2: 36 + k * 15.2, class: 'hl-pin' }, svg);
  }
  const blocks = [
    { x: 62, y: 40, cols: 4, rows: 4, c: C.aur, name: 'Ryzen 9 3950X' },
    { x: 194, y: 40, cols: 2, rows: 4, c: C.lap, name: 'i7-10870H' },
    { x: 194, y: 182, cols: 2, rows: 2, c: C.xps, name: 'i7-4790' },
  ];
  const s = 28, g = 4;
  blocks.forEach((b) => {
    for (let r = 0; r < b.rows; r++) for (let q = 0; q < b.cols; q++) {
      const x = b.x + q * (s + g), y = b.y + r * (s + g);
      const d = Math.hypot(x - 150, y - 150) / 120;
      el('rect', { x, y, width: s, height: s, rx: 5, class: 'hl-core', style: `--c:${b.c};--d:${(d * 1.6).toFixed(2)}s` }, svg);
    }
  });
  txt(svg, 62, 186 + 10, '16', { class: 'hl-die-num' });
  txt(svg, 62, 186 + 30, '+ 8 + 4', { class: 'hl-die-sub' });
  txt(svg, 62, 186 + 50, 'physical cores', { class: 'hl-die-sub' });
  txt(svg, 62, 262, 'HOMELAB · 28C', { class: 'hl-die-mark' });
}

// ============================== the machines ==============================
const MACHINES = {
  aur: {
    name: 'Alienware Aurora', role: 'Controller + compute', color: C.aur,
    specs: [['Processor', 'AMD Ryzen 9 3950X'], ['Cores', '16 cores · 32 threads'], ['Memory', '32 GiB DDR4'], ['GPU', 'NVIDIA RTX 2080 Ti, 11 GB'], ['System', 'Windows 11 Pro, Ubuntu 26.04 in WSL2'], ['Storage', 'NVMe, external SSDs and disks, ~6 TB']],
    note: 'The workhorse: it runs the Slurm controller and computes as well. It also keeps the original Ubuntu 24.04 research environment with its own UG4 build and Open MPI 4, deliberately kept apart from the cluster\'s Open MPI 5.',
  },
  lap: {
    name: 'Alienware m15 R4', role: 'Compute node', color: C.lap,
    specs: [['Processor', 'Intel Core i7-10870H'], ['Cores', '8 cores · 16 threads'], ['Memory', '16 GiB DDR4'], ['GPU', 'NVIDIA RTX 3070 Laptop, 8 GB'], ['System', 'Windows, Ubuntu 26.04 in WSL2'], ['Network', '2.5 GbE adapter, 1 Gb/s at the switch']],
    note: 'A gaming laptop on the top shelf, lid open for cooling, set to keep running on AC power. Per core it is close to the desktop on arithmetic, but it has less memory bandwidth to share.',
  },
  xps: {
    name: 'Dell XPS 8700', role: 'Compute node', color: C.xps,
    specs: [['Processor', 'Intel Core i7-4790 (2014)'], ['Cores', '4 cores · 8 threads'], ['Memory', '16 GiB DDR3 (4 × 4 GiB)'], ['GPU', 'NVIDIA GTX 745, 4 GB'], ['System', 'Ubuntu Server 26.04, native'], ['Storage', '1 TB disk, all Linux']],
    note: 'A ten-year-old office tower, wiped and given entirely to Linux. The slowest machine on the rack, and the only one without Windows: it took the cluster from 24 cores to 28.',
  },
  sw: {
    name: 'TP-Link TL-SG108', role: 'Interconnect', color: C.net,
    specs: [['Ports', '8 × gigabit Ethernet'], ['Management', 'None (unmanaged)'], ['Cooling', 'Fanless'], ['Carries', 'Cluster traffic only'], ['Measured', '942 Mb/s, zero retransmissions'], ['Latency', '~410 µs per MPI message']],
    note: 'The one piece of networking added for the project. Internet traffic stays on Wi-Fi; MPI is restricted to this private network, so nothing on it needs to be reachable from outside.',
  },
  mac: {
    name: 'MacBook Air', role: 'Login client', color: C.mac,
    specs: [['Processor', 'Intel Core i5-5350U'], ['Cores', '2 cores · 4 threads'], ['Memory', '8 GiB'], ['System', 'macOS 12'], ['Network', 'Wi-Fi only'], ['Job', 'Not a compute node']],
    note: 'It logs in with a key over SSH, submits jobs to Slurm, and collects results. Its first three-node job ran on all three machines and the output was fetched from the node that ran it.',
  },
};

function startHardware(root) {
  const svg = root.querySelector('.hl-rack-svg');
  const defs = el('defs', {}, svg);
  const glow = el('filter', { id: 'hl-glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  el('feGaussianBlur', { stdDeviation: 4, result: 'b' }, glow);
  const m = el('feMerge', {}, glow); el('feMergeNode', { in: 'b' }, m); el('feMergeNode', { in: 'SourceGraphic' }, m);
  const metal = el('linearGradient', { id: 'hl-metal', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#1b2335' }, metal); el('stop', { offset: 1, 'stop-color': '#0b0f1a' }, metal);
  const screen = el('linearGradient', { id: 'hl-screen', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#0c1a30' }, screen); el('stop', { offset: 1, 'stop-color': '#060b16' }, screen);

  // the rack: posts and wire shelves
  const rack = el('g', { class: 'hl-wire' }, svg);
  [30, 530].forEach((x) => el('line', { x1: x, y1: 10, x2: x, y2: 512 }, rack));
  const shelves = [132, 268, 498];
  shelves.forEach((y) => {
    el('line', { x1: 30, y1: y, x2: 530, y2: y, class: 'hl-shelf' }, rack);
    for (let x = 40; x < 530; x += 14) el('line', { x1: x, y1: y, x2: x - 6, y2: y + 8, class: 'hl-mesh' }, rack);
  });

  const pick = (id) => () => select(id);
  const group = (id) => { const g = el('g', { class: 'hl-hw', 'data-hw': id, tabindex: 0, role: 'button', 'aria-label': MACHINES[id].name }, svg); g.addEventListener('pointerenter', pick(id)); g.addEventListener('click', pick(id)); g.addEventListener('focus', pick(id)); return g; };

  // cables first, under the machines: laptop, tower, desktop -> switch; the MacBook over Wi-Fi to the desktop
  const ports = (k) => 318 + k * 19;
  const cables = {
    lap: `M 300 124 C 330 150, ${ports(0) - 4} 190, ${ports(0)} 236`,
    xps: `M 172 212 C 220 212, ${ports(1)} 200, ${ports(1)} 236`,
    aur: `M 248 300 C 300 300, ${ports(2) + 8} 280, ${ports(2)} 254`,
  };
  const cg = el('g', {}, svg);
  for (const [id, d] of Object.entries(cables)) {
    el('path', { d, class: 'hl-cable', id: `hl-cable-${id}` }, cg);
    for (let k = 0; k < 3; k++) {
      for (const dir of [0, 1]) {
        const dot = el('circle', { r: 3, fill: dir ? C.text : MACHINES[id].color, class: 'hl-packet' }, cg);
        const am = el('animateMotion', { dur: `${1.6 + k * 0.35}s`, repeatCount: 'indefinite', begin: `${(k * 0.53 + dir * 0.8).toFixed(2)}s`, keyPoints: dir ? '1;0' : '0;1', keyTimes: '0;1', calcMode: 'linear' }, dot);
        el('mpath', { href: `#hl-cable-${id}` }, am);
      }
    }
  }
  el('path', { d: 'M 452 104 C 420 200, 330 300, 252 352', class: 'hl-wifi' }, cg);
  txt(cg, 392, 214, 'SSH over Wi-Fi', { class: 'hl-hw-cap', transform: 'rotate(-52 392 214)' });

  // m15 R4: open laptop on the top shelf, a CPU monitor on its screen
  const lap = group('lap');
  el('path', { d: 'M 110 132 L 326 132 L 312 114 L 124 114 Z', fill: 'url(#hl-metal)', class: 'hl-body' }, lap);
  el('path', { d: 'M 132 116 L 304 116 L 300 112 L 136 112 Z', class: 'hl-keys' }, lap);
  el('rect', { x: 134, y: 22, width: 168, height: 92, rx: 6, fill: 'url(#hl-metal)', class: 'hl-body' }, lap);
  el('rect', { x: 141, y: 28, width: 154, height: 78, rx: 3, fill: 'url(#hl-screen)' }, lap);
  const bars = el('g', {}, lap);
  for (let k = 0; k < 16; k++) el('rect', { x: 148 + k * 9, y: 40, width: 6, height: 58, rx: 1.5, class: 'hl-cpu-bar', style: `--c:${C.lap};--d:${(k * 0.17).toFixed(2)}s` }, bars);
  txt(lap, 148, 37, 'm15 · 16 threads', { class: 'hl-screen-txt' });
  el('ellipse', { cx: 218, cy: 126, rx: 18, ry: 2.2, class: 'hl-led', fill: C.lap }, lap);
  txt(lap, 250, 150, 'Alienware m15 R4', { class: 'hl-hw-label', 'text-anchor': 'middle' });

  // MacBook: a small login laptop floating at the top right
  const mac = group('mac');
  el('rect', { x: 418, y: 40, width: 84, height: 54, rx: 4, fill: 'url(#hl-metal)', class: 'hl-body' }, mac);
  el('rect', { x: 423, y: 45, width: 74, height: 44, rx: 2, fill: 'url(#hl-screen)' }, mac);
  txt(mac, 428, 58, '$ sbatch', { class: 'hl-screen-txt hl-typing' });
  txt(mac, 428, 70, '$ squeue', { class: 'hl-screen-txt hl-typing hl-typing-2' });
  el('path', { d: 'M 410 94 L 510 94 L 504 102 L 416 102 Z', fill: 'url(#hl-metal)', class: 'hl-body' }, mac);
  txt(mac, 460, 118, 'MacBook Air · login', { class: 'hl-hw-label', 'text-anchor': 'middle' });

  // XPS 8700: an older black tower with a drive bay
  const xps = group('xps');
  el('rect', { x: 92, y: 150, width: 80, height: 118, rx: 5, fill: 'url(#hl-metal)', class: 'hl-body' }, xps);
  el('rect', { x: 100, y: 160, width: 64, height: 9, rx: 2, class: 'hl-bay' }, xps);
  el('rect', { x: 100, y: 173, width: 64, height: 4, rx: 1, class: 'hl-bay' }, xps);
  el('rect', { x: 128, y: 184, width: 8, height: 74, rx: 2, class: 'hl-stripe' }, xps);
  el('circle', { cx: 132, cy: 262, r: 2.4, fill: C.xps, class: 'hl-led hl-blink' }, xps);
  txt(xps, 132, 290, 'Dell XPS 8700', { class: 'hl-hw-label', 'text-anchor': 'middle' });

  // the switch: eight ports with link lights
  const sw = group('sw');
  el('rect', { x: 300, y: 232, width: 172, height: 34, rx: 4, fill: 'url(#hl-metal)', class: 'hl-body' }, sw);
  for (let k = 0; k < 8; k++) {
    el('rect', { x: ports(k) - 6, y: 244, width: 12, height: 10, rx: 1.5, class: 'hl-port' }, sw);
    if (k < 3) el('circle', { cx: ports(k), cy: 239, r: 1.8, fill: '#5fe0a8', class: 'hl-led hl-blink', style: `--d:${(k * 0.23).toFixed(2)}s` }, sw);
  }
  txt(sw, 386, 290, 'TL-SG108 · 1 GbE', { class: 'hl-hw-label', 'text-anchor': 'middle' });

  // Aurora: a big rounded desktop with a light ring on its front
  const aur = group('aur');
  el('path', { d: 'M 112 498 L 112 330 Q 112 300 150 296 L 220 296 Q 262 300 262 340 L 262 498 Z', fill: 'url(#hl-metal)', class: 'hl-body' }, aur);
  el('ellipse', { cx: 187, cy: 400, rx: 52, ry: 70, class: 'hl-ring', filter: 'url(#hl-glow)' }, aur);
  el('ellipse', { cx: 187, cy: 400, rx: 40, ry: 56, class: 'hl-ring-in' }, aur);
  // the desktop's 16 cores, as a ring of busy lights
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    el('circle', { cx: 187 + 30 * Math.cos(a), cy: 400 + 42 * Math.sin(a), r: 3.4, class: 'hl-core-dot', style: `--c:${C.aur};--d:${(k * 0.11).toFixed(2)}s` }, aur);
  }
  txt(aur, 187, 404, '16', { class: 'hl-ring-num', 'text-anchor': 'middle' });
  txt(aur, 187, 476, 'controller', { class: 'hl-hw-cap', 'text-anchor': 'middle' });
  txt(aur, 330, 470, 'Alienware Aurora', { class: 'hl-hw-label' });
  txt(aur, 330, 488, 'Ryzen 9 3950X · 16 cores', { class: 'hl-hw-cap' });

  // the panel
  const name = root.querySelector('.hl-hw-name'), role = root.querySelector('.hl-hw-role'), specs = root.querySelector('.hl-hw-specs'), note = root.querySelector('.hl-hw-note');
  const pickRow = root.querySelector('.hl-hw-pick');
  const buttons = {};
  for (const id of ['aur', 'lap', 'xps', 'sw', 'mac']) {
    const b = html('button', '', pickRow, MACHINES[id].name.replace('Alienware ', '').replace('TP-Link ', ''));
    b.type = 'button'; b.addEventListener('click', pick(id)); buttons[id] = b;
  }
  let current = null;
  function select(id) {
    if (id === current) return;
    current = id;
    const M = MACHINES[id];
    root.style.setProperty('--hw', M.color);
    name.textContent = M.name; role.textContent = M.role; note.textContent = M.note;
    specs.replaceChildren(...M.specs.map(([k, v]) => { const d = html('div'); html('dt', '', d, k); html('dd', '', d, v); return d; }));
    svg.querySelectorAll('.hl-hw').forEach((g) => g.classList.toggle('on', g.dataset.hw === id));
    Object.entries(buttons).forEach(([k, b]) => b.classList.toggle('active', k === id));
  }
  select('aur');
}

function startCores(root) {
  const nodes = [['Aurora', 16, C.aur], ['m15 R4', 8, C.lap], ['XPS 8700', 4, C.xps]];
  nodes.forEach(([n, k, c]) => {
    const row = html('div', 'hl-core-row', root);
    const lab = html('span', 'hl-core-name', row); lab.innerHTML = `${n}<small>${k} cores · ${2 * k} threads</small>`;
    const cells = html('div', 'hl-core-cells', row);
    for (let i = 0; i < k; i++) {
      const core = html('span', 'hl-core-cell', cells);
      core.style.setProperty('--c', c);
      core.style.setProperty('--d', `${(Math.random() * 2.4).toFixed(2)}s`);
      html('i', '', core); html('i', '', core);
    }
  });
  const sum = html('p', 'hl-core-sum', root);
  sum.innerHTML = '<b>28</b> physical cores &middot; <b>56</b> threads &middot; MPI uses <b>28</b>';
}

function startMemory(root) {
  // installed, given to Linux (the WSL cap; the tower is native), told to Slurm  [GiB]
  const rows = [['Aurora', 32, 24, 20, C.aur], ['m15 R4', 16, 12, 10, C.lap], ['XPS 8700', 16, 16, 12, C.xps]];
  rows.forEach(([n, inst, lin, sl, c]) => {
    const r = html('div', 'hl-mem-row', root);
    html('span', 'hl-core-name', r, n);
    const bar = html('div', 'hl-mem-bar', r);
    const a = html('i', 'hl-mem-inst', bar), b = html('i', 'hl-mem-lin', bar), s = html('i', 'hl-mem-sl', bar);
    a.style.width = `${(inst / 32) * 100}%`; b.style.width = `${(lin / 32) * 100}%`; s.style.width = `${(sl / 32) * 100}%`;
    s.style.background = c;
    html('span', 'hl-mem-num', r, `${sl} / ${inst}`);
  });
  const key = html('p', 'hl-mem-key', root);
  key.innerHTML = '<i class="hl-mem-inst"></i>installed <i class="hl-mem-lin"></i>Linux can use <i class="hl-mem-sl"></i>Slurm schedules &nbsp;·&nbsp; <b>42 of 64 GiB</b>';
}

// ============================== the stack: layers rise when seen ==============================
function startStack(root) {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { root.classList.add('go'); io.disconnect(); } }, { threshold: 0.25 });
  io.observe(root);
}

// ============================== the live heat demo ==============================
function startSim(root, reducedMotion) {
  const N = 97, LAM = 0.2, h = 1 / (N - 1);
  const canvas = root.querySelector('.hl-sim-canvas'), ctx = canvas.getContext('2d');
  const out = root.querySelector('.hl-sim-out');
  const img = ctx.createImageData(N, N), buf = document.createElement('canvas');
  buf.width = N; buf.height = N;
  const bctx = buf.getContext('2d');
  let u = new Float64Array(N * N), v = new Float64Array(N * N), u0mid = 1, step = 0, playing = !reducedMotion, init = 'sine', p = 4, flash = 0;
  const g = 1 - 8 * LAM * Math.sin(Math.PI / (2 * (N - 1))) ** 2;
  const mid = (N - 1) / 2;

  const reset = () => {
    u.fill(0); v.fill(0); step = 0;
    if (init === 'sine') {
      for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) u[j * N + i] = Math.sin(Math.PI * i * h) * Math.sin(Math.PI * j * h);
    } else {
      for (let k = 0; k < 5; k++) addHeat(10 + Math.random() * (N - 20), 10 + Math.random() * (N - 20), 1.4);
    }
    u0mid = u[mid * N + mid] || 1;
    render();
  };
  const addHeat = (cx, cy, amp = 0.9) => {
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const d2 = ((i - cx) ** 2 + (j - cy) ** 2) / 20;
      if (d2 < 9) u[j * N + i] = Math.min(1.6, u[j * N + i] + amp * Math.exp(-d2));
    }
  };
  // which rows each rank owns (interior rows 1..N-2, split as evenly as the benchmark does)
  const strips = () => {
    const rows = N - 2, base = Math.floor(rows / p), extra = rows % p, s = [];
    let r = 1;
    for (let k = 0; k < p; k++) { const n = base + (k < extra ? 1 : 0); s.push([r, r + n - 1]); r += n; }
    return s;
  };
  const nodeOf = (k) => (p === 24 && k >= 16 ? 'lap' : 'aur');

  function render() {
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    for (let k = 0; k < N * N; k++) {
      const [r, gg, b] = heatRGB(u[k] / 1.05);
      img.data[4 * k] = r; img.data[4 * k + 1] = gg; img.data[4 * k + 2] = b; img.data[4 * k + 3] = 255;
    }
    bctx.putImageData(img, 0, 0);
    const cw = canvas.width, ch = canvas.height, side = Math.min(cw - 40 * dpr, ch - 30 * dpr);
    const ox = (cw - side) / 2 + 12 * dpr, oy = (ch - side) / 2, cell = side / N;
    ctx.clearRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, ox, oy, side, side);
    ctx.strokeStyle = 'rgba(233,238,247,0.25)'; ctx.lineWidth = dpr;
    ctx.strokeRect(ox, oy, side, side);
    // strips: a colored tab per rank, a line between ranks, the halo rows lit as they are exchanged
    const S = strips();
    S.forEach(([a, b], k) => {
      const node = nodeOf(k), col = node === 'lap' ? C.lap : C.aur;
      ctx.fillStyle = col; ctx.globalAlpha = 0.9;
      ctx.fillRect(ox - 10 * dpr, oy + a * cell + 1, 6 * dpr, (b - a + 1) * cell - 2);
      ctx.globalAlpha = 1;
      if (k > 0) {
        const y = oy + a * cell, net = nodeOf(k) !== nodeOf(k - 1);
        ctx.strokeStyle = net ? C.net : 'rgba(233,238,247,0.55)';
        ctx.lineWidth = (net ? 2 : 1) * dpr;
        ctx.setLineDash(net ? [6 * dpr, 4 * dpr] : []);
        ctx.beginPath(); ctx.moveTo(ox, y); ctx.lineTo(ox + side, y); ctx.stroke();
        ctx.setLineDash([]);
        if (flash > 0) {
          ctx.fillStyle = net ? `rgba(255,122,89,${0.35 * flash})` : `rgba(111,211,255,${0.22 * flash})`;
          ctx.fillRect(ox, y - cell, side, 2 * cell);
        }
      }
    });
    // the outputs
    const S0 = S[0], rowsPer = S0[1] - S0[0] + 1, halo = 2 * (p - 1) * (N - 2);
    const rows = [['Step', `n = ${step}`], ['Rows per rank', (() => { const lo = Math.min(...S.map(([a, b]) => b - a + 1)); return lo === rowsPer ? `${lo}` : `${lo}–${rowsPer}`; })()],
      ['Halo values sent per step', p === 1 ? '0' : halo.toLocaleString()], ['Talk / work', p === 1 ? '0' : `${((2 * p) / (N - 2) * 100).toFixed(1)}%`],
      ['Crosses the network', p === 24 ? '1 edge: 2 × 95 values' : 'nothing']];
    if (init === 'sine') {
      const meas = u[mid * N + mid] / u0mid, exact = g ** step;
      rows.push(['Amplitude, computed', meas.toPrecision(10)], ['Amplitude, exact gⁿ', exact.toPrecision(10)], ['Relative error', step ? Math.abs(meas - exact) / exact < 1e-16 ? '< 10⁻¹⁶' : (Math.abs(meas - exact) / exact).toExponential(1) : '0']);
    }
    out.replaceChildren(...rows.map(([k, val]) => { const d = html('div'); html('dt', '', d, k); html('dd', '', d, val); return d; }));
  }

  // controls
  const rk = root.querySelector('[data-hl="ranks"]');
  [1, 2, 4, 8, 16, 24].forEach((n) => {
    const b = html('button', n === p ? 'active' : '', rk, String(n)); b.type = 'button';
    b.addEventListener('click', () => { p = n; rk.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b)); render(); });
  });
  root.querySelectorAll('[data-init]').forEach((b) => b.addEventListener('click', () => {
    init = b.dataset.init; root.querySelectorAll('[data-init]').forEach((x) => x.classList.toggle('active', x === b)); reset();
  }));
  const playBtn = root.querySelector('[data-hl="play"]');
  const setPlay = (on) => { playing = on; playBtn.textContent = on ? 'Pause' : 'Play'; };
  setPlay(playing);
  playBtn.addEventListener('click', () => setPlay(!playing));
  root.querySelector('[data-hl="reset"]').addEventListener('click', reset);
  let down = false;
  const heatAt = (e) => {
    const r = canvas.getBoundingClientRect(), dpr = canvas.width / r.width;
    const cw = canvas.width, ch = canvas.height, side = Math.min(cw - 40 * dpr, ch - 30 * dpr);
    const ox = (cw - side) / 2 + 12 * dpr, oy = (ch - side) / 2;
    const i = (((e.clientX - r.left) * dpr - ox) / side) * N, j = (((e.clientY - r.top) * dpr - oy) / side) * N;
    if (i > 1 && i < N - 1 && j > 1 && j < N - 1) {
      if (init === 'sine') { init = 'spots'; root.querySelectorAll('[data-init]').forEach((x) => x.classList.toggle('active', x.dataset.init === 'spots')); }
      addHeat(i, j); render();
    }
  };
  canvas.addEventListener('pointerdown', (e) => { down = true; canvas.setPointerCapture(e.pointerId); heatAt(e); });
  canvas.addEventListener('pointermove', (e) => { if (down) heatAt(e); });
  canvas.addEventListener('pointerup', () => { down = false; });
  new ResizeObserver(render).observe(canvas);

  // run only while on screen
  let visible = false, last = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  const frame = (now) => {
    if (visible && playing && now - last > 40) {
      last = now;
      for (let s = 0; s < 2; s++) { heatStep(u, v, N, N, LAM); [u, v] = [v, u]; step++; }
      flash = 1;
      if (init === 'sine' && step >= 6000) reset();
      render();
    } else if (flash > 0 && !playing) { flash = 0; render(); }
    requestAnimationFrame(frame);
  };
  reset();
  requestAnimationFrame(frame);
}

// ============================== charts ==============================
/**
 * A line chart over categories (rank counts, message sizes): linear or log y, a crosshair and a tooltip
 * series: [{ name, color, ys }]; ys may hold null for gaps
 */
function catChart(root, { labels, series, yLog = false, yMin, yMax, yFmt = (v) => fmt(v), yLabel = '', xLabel = '', ideal = null, unit = '', W = 720, H = 330, R = 108 }) {
  root.replaceChildren();
  const L = 64, T = 16, B = 46;
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'hl-chart-svg', role: 'img', 'aria-label': `${yLabel} against ${xLabel}` }, root);
  const all = series.flatMap((s) => s.ys).filter((v) => v != null && v > (yLog ? 0 : -Infinity));
  if (ideal) all.push(...ideal.ys);
  let lo = yMin ?? Math.min(...all), hi = yMax ?? Math.max(...all);
  if (yLog) { lo = 10 ** Math.floor(Math.log10(lo)); hi = 10 ** Math.ceil(Math.log10(hi)); } else { lo = Math.min(0, lo); hi *= 1.08; }
  const x = (i) => L + (i / (labels.length - 1)) * (W - L - R);
  const y = (v) => (yLog ? T + (1 - (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (H - T - B) : T + (1 - (v - lo) / (hi - lo)) * (H - T - B));
  // grid
  const ticks = [];
  if (yLog) for (let e = Math.log10(lo); e <= Math.log10(hi) + 1e-9; e++) ticks.push(10 ** e);
  else { const step = niceStep((hi - lo) / 5); for (let v = 0; v <= hi + 1e-9; v += step) ticks.push(v); }
  ticks.forEach((v) => {
    el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'hl-grid' }, svg);
    txt(svg, L - 8, y(v) + 4, yLog ? (v >= 1000 ? `${v / 1000}k` : v >= 1 ? `${v}` : `${v}`) : yFmt(v), { class: 'hl-axis', 'text-anchor': 'end' });
  });
  labels.forEach((lab, i) => {
    el('line', { x1: x(i), x2: x(i), y1: T, y2: H - B, class: 'hl-grid' }, svg);
    txt(svg, x(i), H - B + 18, lab, { class: 'hl-axis', 'text-anchor': 'middle' });
  });
  txt(svg, (L + W - R) / 2, H - 6, xLabel, { class: 'hl-axis hl-axis-title', 'text-anchor': 'middle' });
  txt(svg, 14, (T + H - B) / 2, yLabel, { class: 'hl-axis hl-axis-title', 'text-anchor': 'middle', transform: `rotate(-90 14 ${(T + H - B) / 2})` });
  if (ideal) {
    el('polyline', { points: ideal.ys.map((v, i) => `${x(i)},${y(v)}`).join(' '), class: 'hl-ideal' }, svg);
    txt(svg, W - R + 8, y(ideal.ys.at(-1)) + 4, ideal.name, { class: 'hl-endlabel', fill: C.muted });
  }
  const ends = [];
  series.forEach((s) => {
    const pts = s.ys.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
    const line = el('polyline', { points: pts.map((q) => q.join(',')).join(' '), class: 'hl-line', stroke: s.color }, svg);
    const len = pts.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0);
    line.style.setProperty('--len', len); line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
    requestAnimationFrame(() => requestAnimationFrame(() => line.classList.add('draw')));
    pts.forEach(([px, py]) => el('circle', { cx: px, cy: py, r: 3.4, fill: s.color, class: 'hl-dot' }, svg));
    ends.push({ y: pts.at(-1)[1], s });
  });
  // end labels, nudged apart
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  ends.forEach(({ y: ly, s }) => txt(svg, W - R + 8, ly + 4, s.name, { class: 'hl-endlabel', fill: s.color }));

  // hover
  const cross = el('line', { y1: T, y2: H - B, class: 'hl-cross', visibility: 'hidden' }, svg);
  const tip = html('div', 'fr-tip hl-tip', root);
  const hit = el('rect', { x: L - 20, y: T, width: W - L - R + 40, height: H - T - B, fill: 'transparent' }, svg);
  const move = (e) => {
    const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(((sx - L) / (W - L - R)) * (labels.length - 1))));
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${xLabel}: ${labels[i]}</b>${series.map((s) => (s.ys[i] == null ? '' : `<span><i style="background:${s.color}"></i>${s.name}<em>${yFmt(s.ys[i])}${unit}</em></span>`)).join('')}`;
    tip.classList.add('on');
    const px = (x(i) / W) * r.width, tw = tip.offsetWidth;
    tip.style.left = `${Math.min(r.width - tw - 4, Math.max(4, px + 14))}px`;
    tip.style.top = '40px';
  };
  hit.addEventListener('pointermove', move);
  hit.addEventListener('pointerleave', () => { tip.classList.remove('on'); cross.setAttribute('visibility', 'hidden'); });
}
const niceStep = (raw) => { const p = 10 ** Math.floor(Math.log10(raw)), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; };

const RANKS = [1, 2, 4, 8, 16, 24];
const STRONG = {
  256: [0.033731, 0.018377, 0.012651, 0.008185, 0.007926, 0.858717],
  512: [0.130091, 0.075514, 0.0453, 0.030152, 0.032275, 0.90897],
  1024: [1.072022, 0.671078, 0.305257, 0.086857, 0.090315, 0.955868],
  2048: [5.049648, 3.719783, 3.487854, 3.37382, 2.246312, 1.915967],
  4096: [19.751805, 14.398649, 13.998269, 14.279902, 13.190101, 8.907201],
};
const GRID_COLORS = { 256: '#9085e9', 512: '#3987e5', 1024: '#6fd3ff', 2048: '#5fe0a8', 4096: '#ffb347' };

function startStrong(root) {
  const chart = root.querySelector('.hl-chart');
  const draw = (mode) => {
    const series = Object.entries(STRONG).map(([n, ts]) => ({
      name: `N = ${n}`, color: GRID_COLORS[n],
      ys: mode === 'time' ? ts : mode === 'speedup' ? ts.map((t) => ts[0] / t) : ts.map((t, i) => (ts[0] / t / RANKS[i]) * 100),
    }));
    if (mode === 'time') catChart(chart, { labels: RANKS.map(String), series, yLog: true, yFmt: (v) => (v < 1 ? v.toFixed(3) : v.toFixed(2)), unit: ' s', yLabel: 'Median solver time (s)', xLabel: 'Ranks' });
    else if (mode === 'speedup') catChart(chart, { labels: RANKS.map(String), series, ideal: { name: 'ideal', ys: RANKS }, yFmt: (v) => v.toFixed(1), unit: '×', yLabel: 'Speedup  T₁ / Tₚ', xLabel: 'Ranks' });
    else catChart(chart, { labels: RANKS.map(String), series, ideal: { name: 'ideal', ys: RANKS.map(() => 100) }, yFmt: (v) => v.toFixed(0), unit: '%', yLabel: 'Efficiency (%)', xLabel: 'Ranks' });
  };
  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    root.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('active', x === b)); draw(b.dataset.mode);
  }));
  draw('time');
  const table = root.querySelector('.hl-strong-table');
  table.innerHTML = `<thead><tr><th>N</th>${RANKS.map((r) => `<th>${r}</th>`).join('')}</tr></thead><tbody>${Object.entries(STRONG).map(([n, ts]) => `<tr><th>${n}</th>${ts.map((t) => `<td>${t.toFixed(4)}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

function startLatency(root) {
  catChart(root.querySelector('.hl-chart'), {
    labels: ['0', '1', '64', '1K', '4K', '16K', '64K'],
    series: [
      { name: 'Desktop', color: C.aur, ys: [0.129, 0.133, 0.139, 0.22, 2.178, 3.488, 8.517] },
      { name: 'Laptop', color: C.lap, ys: [0.151, 0.167, 0.171, 0.404, 1.65, 2.957, 6.927] },
      { name: 'Across', color: C.net, ys: [409.752, 410.387, 416.028, 448.785, 446.402, 458.589, 1670.688] },
    ],
    yLog: true, yFmt: (v) => (v < 10 ? v.toFixed(3) : v.toFixed(1)), unit: ' µs', yLabel: 'Latency (µs)', xLabel: 'Message bytes', W: 520, H: 400, R: 76,
  });
}

function startAlphaBeta(root) {
  const A = 400e-6, Bt = 8.6e-9;
  const input = root.querySelector('[data-ab="m"]'), o = root.querySelector('[data-ab-out="m"]');
  const a = root.querySelector('.hl-ab-alpha'), b = root.querySelector('.hl-ab-beta'), out = root.querySelector('.hl-ab-out');
  const bytes = (m) => (m < 1024 ? `${m.toFixed(0)} B` : m < 1024 ** 2 ? `${(m / 1024).toFixed(m < 10240 ? 1 : 0)} KiB` : `${(m / 1024 ** 2).toFixed(m < 10 * 1024 ** 2 ? 1 : 0)} MiB`);
  const time = (t) => (t < 1e-3 ? `${(t * 1e6).toFixed(0)} µs` : t < 1 ? `${(t * 1e3).toFixed(1)} ms` : `${t.toFixed(2)} s`);
  const upd = () => {
    const m = 2 ** +input.value, T = A + Bt * m, fa = A / T;
    o.textContent = bytes(m);
    a.style.flex = `${fa}`; b.style.flex = `${1 - fa}`;
    const rows = [['Time for one message', time(T)], ['Spent on latency (α)', `${(fa * 100).toFixed(fa > 0.995 ? 1 : 0)}%`], ['Effective bandwidth', `${((m * 8) / T / 1e6).toFixed((m * 8) / T < 1e7 ? 2 : 0)} Mb/s`], ['For comparison: one halo row of grid 4096 (32 KiB)', `${((A / (A + Bt * 32768)) * 100).toFixed(0)}% latency`]];
    out.replaceChildren(...rows.map(([k, v]) => { const d = html('div'); html('dt', '', d, k); html('dd', '', d, v); return d; }));
  };
  input.addEventListener('input', upd);
  upd();
}

const CAPS = [
  ['FMA', 'Vector arithmetic', 490.83, 303.49, 'GFLOP/s'],
  ['Triad', 'Memory bandwidth', 23.35, 13.69, 'GB/s'],
  ['512', 'Stencil, grid 512', 7914, 4696, 'MLUPS'],
  ['1024', 'Stencil, grid 1024', 11515, 1286, 'MLUPS'],
  ['2048', 'Stencil, grid 2048', 2028, 759, 'MLUPS'],
];
function startHetero(root) {
  const svg = root.querySelector('.hl-hetero-svg'), share = root.querySelector('[data-hl="share"]'), so = root.querySelector('[data-hl-out="share"]');
  const pick = root.querySelector('[data-hl="cap"]');
  document.getElementById('hl-cap-rows').innerHTML = CAPS.map(([, n, d, l, u]) => `<tr><th>${n}</th><td>${d.toLocaleString()} ${u}</td><td>${l.toLocaleString()} ${u}</td><td>${((d / (d + l)) * 100).toFixed(1)}%</td></tr>`).join('');
  let cap = CAPS[4];
  CAPS.forEach((c) => {
    const b = html('button', c === cap ? 'active' : '', pick, c[1].replace('Stencil, grid', 'Grid')); b.type = 'button';
    b.addEventListener('click', () => { cap = c; pick.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b)); draw(); });
  });
  const W = 520, H = 260, L = 46, R = 16, T = 16, B = 40, S0 = 0.5, S1 = 0.95, YMAX = 2;
  const x = (s) => L + ((s - S0) / (S1 - S0)) * (W - L - R), y = (v) => T + (1 - (v - 1) / (YMAX - 1)) * (H - T - B);
  function draw() {
    svg.replaceChildren();
    const [, , cd, cl] = cap, sb = cd / (cd + cl);
    const rel = (s) => Math.max(s / cd, (1 - s) / cl) / (sb / cd);
    for (let v = 1; v <= YMAX + 1e-9; v += 0.25) { el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'hl-grid' }, svg); txt(svg, L - 6, y(v) + 4, `${v.toFixed(2)}×`, { class: 'hl-axis', 'text-anchor': 'end' }); }
    for (let s = 0.5; s <= 0.951; s += 0.05) txt(svg, x(s), H - B + 16, `${Math.round(s * 100)}%`, { class: 'hl-axis', 'text-anchor': 'middle' });
    txt(svg, (L + W - R) / 2, H - 4, "Desktop's share of the rows", { class: 'hl-axis hl-axis-title', 'text-anchor': 'middle' });
    const pts = [];
    for (let s = S0; s <= S1 + 1e-9; s += 0.0025) pts.push(`${x(s)},${y(Math.min(YMAX, rel(s)))}`);
    el('polyline', { points: pts.join(' '), class: 'hl-line draw', stroke: C.aur }, svg);
    const vline = (s, cls, label, dy = 0) => {
      el('line', { x1: x(s), x2: x(s), y1: T, y2: H - B, class: cls }, svg);
      txt(svg, x(s) + 5, T + 12 + dy, label, { class: 'hl-axis hl-vlabel' });
    };
    vline(16 / 24, 'hl-mark-uni', 'uniform 16+8: 66.7%');
    vline(sb, 'hl-mark-bal', `balanced: ${(sb * 100).toFixed(1)}%`, 16);
    const s = +share.value / 100;
    el('circle', { cx: x(s), cy: y(Math.min(YMAX, rel(s))), r: 7, class: 'hl-share-dot' }, svg);
    const vsUni = (rel(s) / rel(16 / 24) - 1) * 100;
    so.textContent = `${(s * 100).toFixed(1)}%`;
    txt(svg, W - R - 4, T + 40, `model: ${vsUni <= 0 ? `${(-vsUni).toFixed(1)}% faster` : `${vsUni.toFixed(1)}% slower`} than uniform`, { class: 'hl-axis hl-model-note', 'text-anchor': 'end' });
  }
  share.addEventListener('input', draw);
  draw();
}

// ============================== Slurm: an illustrative schedule ==============================
function startGantt(root, reducedMotion) {
  const svg = root.querySelector('.hl-gantt-svg'), btn = root.querySelector('[data-hl="gantt-play"]');
  const NODES = [['Aurora', C.aur], ['m15 R4', C.lap], ['XPS 8700', C.xps]];
  const PAL = ['#3987e5', '#9085e9', '#2fb5a0', '#d98b2b', '#c95f8a', '#5a9fd6', '#7f9c3a'];
  const W = 900, L = 110, R = 20, T = 30, RH = 44, PAST = 44, FUT = 16, SPAN = PAST + FUT;
  const nodes = NODES.map(() => ({ busyUntil: 0 }));
  const jobs = [], queue = [];
  let t = 0, id = 1, playing = !reducedMotion, reservation = null;
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const newJob = () => ({ id: id++, n: rnd([1, 1, 1, 2, 2, 3]), dur: 3 + Math.round(Math.random() * 10), color: PAL[id % PAL.length] });
  const fill = () => { while (queue.length < 5) queue.push(newJob()); };
  const start = (j, ns, bf) => { ns.forEach((k) => { nodes[k].busyUntil = t + j.dur; }); jobs.push({ ...j, nodes: ns, start: t, end: t + j.dur, bf }); };
  function schedule() {
    fill();
    reservation = null;
    for (let guard = 0; guard < 20; guard++) {
      const free = nodes.map((n, k) => (n.busyUntil <= t ? k : -1)).filter((k) => k >= 0);
      const head = queue[0];
      if (head.n <= free.length) { start(head, free.slice(0, head.n), false); queue.shift(); fill(); continue; }
      // reserve the head's start: the earliest time head.n nodes are free
      const order = nodes.map((n, k) => [Math.max(t, n.busyUntil), k]).sort((a, b) => a[0] - b[0]);
      const resT = order[head.n - 1][0], resNodes = order.slice(0, head.n).map((q) => q[1]);
      reservation = { t: resT, nodes: resNodes, dur: head.dur, id: head.id };
      let started = false;
      for (let q = 1; q < queue.length && !started; q++) {
        const j = queue[q];
        if (j.n > free.length) continue;
        const outside = free.filter((k) => !resNodes.includes(k));
        let use = null;
        if (t + j.dur <= resT) use = free.slice(0, j.n);
        else if (outside.length >= j.n) use = outside.slice(0, j.n);
        if (use) { start(j, use, true); queue.splice(q, 1); started = true; }
      }
      if (!started) break;
      fill();
    }
  }
  const x = (time) => L + ((time - (t - PAST)) / SPAN) * (W - L - R);
  function draw() {
    svg.replaceChildren();
    const defs = el('defs', {}, svg);
    const clip = el('clipPath', { id: 'hl-gclip' }, defs);
    el('rect', { x: L, y: 0, width: W - L - R, height: 300 }, clip);
    const hatch = el('pattern', { id: 'hl-hatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: 'rgba(233,238,247,0.35)', 'stroke-width': 3 }, hatch);
    NODES.forEach(([n, c], k) => {
      const y = T + k * (RH + 8);
      el('rect', { x: L, y, width: W - L - R, height: RH, rx: 6, class: 'hl-lane' }, svg);
      el('circle', { cx: 14, cy: y + RH / 2, r: 5, fill: c }, svg);
      txt(svg, 26, y + RH / 2 + 4, n, { class: 'hl-gantt-node' });
    });
    const g = el('g', { 'clip-path': 'url(#hl-gclip)' }, svg);
    for (let s = Math.ceil((t - PAST) / 5) * 5; s <= t + FUT; s += 5) el('line', { x1: x(s), x2: x(s), y1: T - 6, y2: T + 3 * (RH + 8) - 8, class: 'hl-grid' }, g);
    if (reservation && reservation.t > t) {
      reservation.nodes.forEach((k) => el('rect', { x: x(reservation.t), y: T + k * (RH + 8) + 4, width: (reservation.dur / SPAN) * (W - L - R), height: RH - 8, rx: 5, fill: 'url(#hl-hatch)', class: 'hl-res' }, g));
    }
    jobs.forEach((j) => {
      if (j.end < t - PAST) return;
      const x0 = x(j.start), x1 = x(Math.min(j.end, t));
      j.nodes.forEach((k) => {
        const y = T + k * (RH + 8) + 4;
        el('rect', { x: x0, y, width: Math.max(0, x1 - x0), height: RH - 8, rx: 5, fill: j.color, class: `hl-job${j.bf ? ' bf' : ''}${j.end > t ? ' live' : ''}` }, g);
        if (x1 - x0 > 34) txt(g, x0 + 8, y + RH / 2, `J${j.id}`, { class: 'hl-job-label' });
      });
    });
    el('line', { x1: x(t), x2: x(t), y1: T - 12, y2: T + 3 * (RH + 8) - 4, class: 'hl-now' }, svg);
    txt(svg, x(t), T - 16, 'now', { class: 'hl-axis', 'text-anchor': 'middle' });
    const qy = T + 3 * (RH + 8) + 18;
    txt(svg, L, qy, 'Queue:', { class: 'hl-axis' });
    queue.forEach((j, i) => {
      const qx = L + 56 + i * 112;
      el('rect', { x: qx, y: qy - 13, width: 104, height: 19, rx: 9, fill: j.color, class: 'hl-qchip' }, svg);
      txt(svg, qx + 9, qy - 3, `J${j.id} · ${j.n} node${j.n > 1 ? 's' : ''}`, { class: 'hl-job-label' });
    });
    // utilization over the visible past
    let busy = 0;
    jobs.forEach((j) => { const a = Math.max(j.start, t - PAST), b = Math.min(j.end, t); if (b > a) busy += (b - a) * j.n; });
    txt(svg, W - R, qy, `nodes busy: ${Math.min(100, (busy / (3 * Math.min(PAST, t || 1))) * 100).toFixed(0)}%`, { class: 'hl-axis', 'text-anchor': 'end' });
  }
  let last = performance.now(), visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(root);
  const advance = (dt) => {
    const stepT = 0.05;
    for (let s = 0; s < dt; s += stepT) { t += stepT; schedule(); }
  };
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (visible && playing) { advance(dt * 2.2); draw(); }
    requestAnimationFrame(frame);
  };
  schedule();
  advance(reducedMotion ? 60 : 8);
  draw();
  btn.textContent = playing ? 'Pause' : 'Play';
  btn.addEventListener('click', () => { playing = !playing; btn.textContent = playing ? 'Pause' : 'Play'; });
  if (!reducedMotion) requestAnimationFrame(frame);
}

// ============================== UG4 throughput: packing the cores ==============================
const PACK = [[1, 24, 0, 161, 536.6], [2, 12, 0, 96, 450.0], [3, 7, 3, 65, 387.7], [4, 6, 0, 55, 392.7], [6, 3, 6, 37, 291.9], [8, 3, 0, 37, 291.9], [12, 1, 12, 27, 133.3], [24, 1, 0, 96, 37.5]];
function startPack(root) {
  const map = root.querySelector('.hl-pack-svg'), bars = root.querySelector('.hl-bars-svg'), out = root.querySelector('.hl-pack-out');
  const pick = root.querySelector('[data-hl="rpj"]');
  // the cores: desktop 2 rows of 8, laptop 1 row of 8
  const cells = [];
  const S = 36, G = 5, X0 = 96;
  [['Aurora', 0, 16, C.aur], ['m15 R4', 2, 8, C.lap]].forEach(([n, row0, k, c]) => {
    const ry = 10 + (row0 + (row0 === 2 ? 0.35 : 0)) * (S + G);
    txt(map, 4, ry + (k > 8 ? (S + G) / 2 : 0) + S / 2 + 4, n, { class: 'hl-gantt-node', fill: c });
    for (let i = 0; i < k; i++) {
      const r = row0 + Math.floor(i / 8) + (row0 === 2 ? 0.35 : 0), q = i % 8;
      const rect = el('rect', { x: X0 + q * (S + G), y: 10 + r * (S + G), width: S, height: S, rx: 7, class: 'hl-pcore', style: `transition-delay:${(cells.length * 0.025).toFixed(3)}s` }, map);
      const t = txt(map, X0 + q * (S + G) + S / 2, 10 + r * (S + G) + S / 2 + 4, '', { class: 'hl-pcore-label', 'text-anchor': 'middle' });
      cells.push({ rect, t, node: row0 === 0 ? 'aur' : 'lap' });
    }
  });
  const colorOf = (k, n) => `hsl(${(195 + (k * 300) / Math.max(1, n)) % 360} 72% 62%)`;
  // bars
  const BW = 440, BH = 260, BL = 40, BB = 34, BT = 22, max = 600;
  const by = (v) => BT + (1 - v / max) * (BH - BT - BB);
  [0, 200, 400, 600].forEach((v) => { el('line', { x1: BL, x2: BW - 6, y1: by(v), y2: by(v), class: 'hl-grid' }, bars); txt(bars, BL - 6, by(v) + 4, String(v), { class: 'hl-axis', 'text-anchor': 'end' }); });
  const slot = (BW - BL - 10) / PACK.length;
  const barEls = PACK.map(([r, , , , sph], i) => {
    const g = el('g', { class: 'hl-bar' }, bars);
    el('rect', { x: BL + 6 + i * slot + slot * 0.18, y: by(sph), width: slot * 0.64, height: by(0) - by(sph), rx: 4 }, g);
    txt(g, BL + 6 + i * slot + slot / 2, by(sph) - 6, sph.toFixed(0), { class: 'hl-bar-val', 'text-anchor': 'middle' });
    txt(bars, BL + 6 + i * slot + slot / 2, BH - BB + 16, String(r), { class: 'hl-axis', 'text-anchor': 'middle' });
    g.addEventListener('click', () => select(i));
    return g;
  });
  txt(bars, (BL + BW) / 2, BH - 4, 'Ranks per simulation', { class: 'hl-axis hl-axis-title', 'text-anchor': 'middle' });
  const buttons = PACK.map(([r], i) => { const b = html('button', '', pick, `${r}`); b.type = 'button'; b.addEventListener('click', () => select(i)); return b; });
  function select(i) {
    const [r, jobsN, unused, batch, sph] = PACK[i];
    // assign: a job never spans the two machines, except the one 24-rank job
    let job = 0;
    const assign = (from, count) => {
      if (r === 24) return cells.slice(from, from + count).map(() => 0);
      const per = Math.floor(count / r), a = [];
      for (let c = 0; c < count; c++) a.push(Math.floor(c / r) < per ? job + Math.floor(c / r) : -1);
      job += per;
      return a;
    };
    const owners = [...assign(0, 16), ...assign(16, 8)];
    cells.forEach(({ rect, t }, c) => {
      const o = owners[c];
      rect.style.fill = o < 0 ? 'rgba(233,238,247,0.05)' : colorOf(o, jobsN);
      rect.classList.toggle('idle', o < 0);
      t.textContent = o < 0 ? '' : r === 24 ? '' : String(o + 1);
    });
    barEls.forEach((g, k) => g.classList.toggle('on', k === i));
    buttons.forEach((b, k) => b.classList.toggle('active', k === i));
    const rows = [['Simulations at once', `${jobsN}`], ['Idle cores', `${unused}`], ['Batch time', `${batch} s`], ['Throughput', `${jobsN} × 3600 / ${batch} = ${sph.toFixed(1)} per hour`]];
    out.replaceChildren(...rows.map(([k, v]) => { const d = html('div'); html('dt', '', d, k); html('dd', '', d, v); return d; }));
  }
  select(0);
}

// ============================== live status ==============================
// The cluster's Slurm controller makes a whitelisted snapshot every minute (~/homelab/status/collect_status.py) and
// sends it to HPCNeuron's server on the tower, which serves it at once (LIVE_SRC); every 2 minutes it also pushes it
// to a public repo (LIVE_FALLBACK: GitHub caches that file for 5 minutes). This reads it every 60 s. Only machine names, states, cores, load, memory, generic job labels and
// a 24 h history are in it. Debug: ?livesrc=<url> reads another snapshot (e.g. an old one, to see the offline state).
const LIVE_SRC = 'https://hpcneuron.rosadoresearch.com/api/cluster';
const LIVE_FALLBACK = 'https://raw.githubusercontent.com/jarosado0911/homelab-status/main/status.json';

// the snapshot: the live source, or (if it does not answer) GitHub's copy; ?livesrc=<url> reads only that url
async function fetchSnapshot(src) {
  const get = async (u, ms) => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(`${u}${u.includes('?') ? '&' : '?'}m=${Math.floor(Date.now() / 60000)}`, { cache: 'no-store', signal: ctl.signal });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  };
  if (src !== LIVE_SRC) return get(src, 15000);
  try { return await get(LIVE_SRC, 8000); } catch { return get(LIVE_FALLBACK, 15000); }
}
const LIVE_COLOR = { 'Alienware Aurora': C.aur, 'Alienware m15 R4': C.lap, 'Dell XPS 8700': C.xps };
const LIVE_SHORT = { 'Alienware Aurora': 'Aurora', 'Alienware m15 R4': 'm15 R4', 'Dell XPS 8700': 'XPS 8700' };
const LIVE_STALE_S = 600;
const STATE_TEXT = { busy: 'Busy', idle: 'Idle', down: 'Offline', maintenance: 'Maintenance', unknown: 'Unknown' };

function ago(s) {
  if (s < 90) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}

// a time-series chart: one line per machine over the last 24 h, gaps where the cluster did not report
function timeChart(root, { t, series, yMax, yLabel, unit = '', yFmt = (v) => fmt(v, 1), W = 520, H = 260, R = 78 }) {
  root.replaceChildren();
  if (t.length < 2) { html('p', 'hl-live-empty', root, 'Collecting history: the first points appear within a few minutes.'); return; }
  const L = 56, T = 14, B = 34;
  const t1 = t.at(-1), t0 = Math.min(t[0], t1 - 3600), gapS = 3 * 120;
  const hi = Math.max(yMax ?? 0, ...series.flatMap((s) => s.ys.filter((v) => v != null))) * 1.08 || 1;
  const x = (v) => L + ((v - t0) / (t1 - t0)) * (W - L - R);
  const y = (v) => T + (1 - v / hi) * (H - T - B);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'hl-chart-svg', role: 'img', 'aria-label': `${yLabel} of each machine over the last ${Math.round((t1 - t0) / 3600)} hours` }, root);
  const step = niceStep(hi / 4);
  for (let v = 0; v <= hi + 1e-9; v += step) {
    el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'hl-grid' }, svg);
    txt(svg, L - 8, y(v) + 4, yFmt(v), { class: 'hl-axis', 'text-anchor': 'end' });
  }
  const span = t1 - t0, every = span > 12 * 3600 ? 6 * 3600 : span > 4 * 3600 ? 3600 * 2 : 1800;
  for (let v = Math.ceil(t0 / every) * every; v <= t1; v += every) {
    el('line', { x1: x(v), x2: x(v), y1: T, y2: H - B, class: 'hl-grid' }, svg);
    txt(svg, x(v), H - B + 18, new Date(v * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), { class: 'hl-axis', 'text-anchor': 'middle' });
  }
  txt(svg, 14, (T + H - B) / 2, yLabel, { class: 'hl-axis hl-axis-title', 'text-anchor': 'middle', transform: `rotate(-90 14 ${(T + H - B) / 2})` });
  const ends = [];
  series.forEach((s) => {
    let seg = [];
    const flush = () => { if (seg.length > 1) el('polyline', { points: seg.join(' '), class: 'hl-line hl-live-line', stroke: s.color }, svg); seg = []; };
    s.ys.forEach((v, i) => {
      if (v == null || (i && t[i] - t[i - 1] > gapS)) flush();
      if (v != null) seg.push(`${x(t[i])},${y(v)}`);
    });
    flush();
    const last = s.ys.findLastIndex((v) => v != null);
    if (last >= 0) { el('circle', { cx: x(t[last]), cy: y(s.ys[last]), r: 4, fill: s.color, class: 'hl-dot' }, svg); ends.push({ y: y(s.ys[last]), s }); }
  });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  ends.forEach(({ y: ly, s }) => txt(svg, W - R + 10, ly + 4, s.name, { class: 'hl-endlabel', fill: s.color }));
  // hover: the nearest report
  const cross = el('line', { y1: T, y2: H - B, class: 'hl-cross', visibility: 'hidden' }, svg);
  const tip = html('div', 'fr-tip hl-tip', root);
  const hit = el('rect', { x: L, y: T, width: W - L - R, height: H - T - B, fill: 'transparent' }, svg);
  hit.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W, tv = t0 + ((sx - L) / (W - L - R)) * (t1 - t0);
    let i = 0;
    for (let k = 1; k < t.length; k++) if (Math.abs(t[k] - tv) < Math.abs(t[i] - tv)) i = k;
    cross.setAttribute('x1', x(t[i])); cross.setAttribute('x2', x(t[i])); cross.setAttribute('visibility', 'visible');
    const when = new Date(t[i] * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    tip.innerHTML = `<b>${when}</b>${series.map((s) => (s.ys[i] == null ? `<span><i style="background:${s.color}"></i>${s.name}<em>no report</em></span>` : `<span><i style="background:${s.color}"></i>${s.name}<em>${yFmt(s.ys[i])}${unit}</em></span>`)).join('')}`;
    tip.classList.add('on');
    const px = (x(t[i]) / W) * r.width, tw = tip.offsetWidth;
    tip.style.left = `${Math.min(r.width - tw - 4, Math.max(4, px + 14))}px`;
  });
  hit.addEventListener('pointerleave', () => { tip.classList.remove('on'); cross.setAttribute('visibility', 'hidden'); });
}

function startLive(root) {
  const src = new URLSearchParams(location.search).get('livesrc') || LIVE_SRC;
  const $ = (sel) => root.querySelector(sel);
  const status = $('.hl-live-status'), facts = $('.hl-live-facts'), cards = $('.hl-live-machines');
  const jobs = $('.hl-live-jobs tbody'), coresChart = $('#hl-live-cores'), loadChart = $('#hl-live-load');
  const siteCard = $('.hl-live-sitecard'), siteList = $('.hl-sites');
  let snap = null;

  // the websites: up or down now, response time, how long in that state, the last 24 h
  const renderSites = (stale) => {
    const list = snap.sites || [];
    siteCard.hidden = !list.length;
    siteList.replaceChildren();
    list.forEach((s) => {
      const known = !stale;
      const li = html('li', `hl-site ${known ? (s.up ? 'up' : 'down') : 'unknown'}`, siteList);
      const head = html('div', 'hl-site-head', li);
      html('span', `hl-live-dot ${known ? (s.up ? 'on' : 'down') : 'off'}`, head);
      const a = html('a', 'hl-site-name', head, s.name);
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
      const state = !known ? 'No current report' : s.up ? `Up · ${s.ms} ms` : 'Down';
      html('span', 'hl-site-state', head, state);
      const meta = [];
      if (known && s.since) {
        const d = ago(Date.now() / 1000 - s.since);                  // 'just now', '5 min ago', '3 h ago'
        meta.push(`${s.up ? 'up' : 'down'} ${d === 'just now' ? 'since just now' : 'for ' + d.replace(' ago', '')}`);
      }
      if (s.uptime_24h != null) meta.push(`${fmt(s.uptime_24h, s.uptime_24h >= 99.95 || s.uptime_24h === 0 ? 0 : 1)} % of the last 24 h`);
      html('span', 'hl-site-meta', li, meta.join(' · ') || 'history starting');
      const strip = html('span', 'hl-site-strip', li);
      strip.setAttribute('role', 'img');
      strip.setAttribute('aria-label', `${s.name}: uptime per hour over the last 24 hours`);
      (s.hourly || []).forEach((v, k) => {
        const cell = html('i', v == null ? 'none' : v >= 99.5 ? 'full' : v > 0 ? 'part' : 'zero', strip);
        cell.title = `${24 - k} h ago: ${v == null ? 'no data' : fmt(v, v % 1 ? 1 : 0) + ' % up'}`;
      });
    });
  };

  const render = () => {
    if (!snap) return;
    const age = Date.now() / 1000 - snap.updated, stale = age > LIVE_STALE_S, c = snap.cluster;
    root.classList.toggle('stale', stale);
    status.replaceChildren();
    html('span', `hl-live-dot ${stale ? 'off' : 'on'}`, status);
    html('span', '', status, stale ? `Offline: last report ${ago(age)}` : `Live: updated ${ago(age)}`);
    facts.replaceChildren();
    [[stale ? '–' : `${c.cores_reserved}/${c.cores}`, 'physical cores reserved by jobs'],
     [stale ? '–' : fmt(c.load, 1), 'load: processes running on the cores'],
     [stale ? '–' : `${c.jobs_running}`, stale ? 'jobs running' : `job${c.jobs_running === 1 ? '' : 's'} running, ${c.jobs_waiting} waiting`],
     [stale ? '–' : `${c.machines_up}/${c.machines}`, 'machines up']].forEach(([n, s]) => {
      const li = html('li', '', facts); html('strong', '', li, n); html('span', '', li, s);
    });
    cards.replaceChildren();
    snap.machines.forEach((m) => {
      const card = html('article', 'card hl-live-card', cards);
      card.style.setProperty('--hw', LIVE_COLOR[m.name] || C.muted);
      const top = html('div', 'hl-live-top', card);
      html('h3', '', top, m.name);
      const st = stale ? 'unknown' : m.state;
      html('span', `hl-live-badge ${st}`, top, stale ? 'No report' : STATE_TEXT[st] || st);
      const bar = html('div', 'hl-live-bar', card);
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', `${m.cores_reserved} of ${m.cores} physical cores reserved`);
      for (let k = 0; k < m.cores; k++) html('i', k < m.cores_reserved && !stale ? 'on' : '', bar);
      const dl = html('dl', 'hl-live-dl', card);
      [['Cores reserved', `${stale ? '–' : m.cores_reserved} of ${m.cores}`],
       ['Load', stale || m.load == null ? '–' : fmt(m.load, 2)],
       ['Memory reserved', `${stale ? '–' : fmt(m.mem_reserved_gib, 1)} of ${fmt(m.mem_gib, 1)} GiB`]].forEach(([k, v]) => {
        html('dt', '', dl, k); html('dd', '', dl, v);
      });
    });
    renderSites(stale);
    jobs.replaceChildren();
    if (stale || !snap.jobs.length) {
      const tr = html('tr', '', jobs), td = html('td', 'hl-live-empty', tr, stale ? 'No current report from the cluster.' : 'No jobs: the cluster is idle.');
      td.colSpan = 5;
    } else snap.jobs.forEach((j) => {
      const tr = html('tr', '', jobs);
      html('th', '', tr, j.label);
      html('td', '', tr, j.state === 'running' ? 'Running' : `Waiting for ${j.waiting_for || 'nodes'}`);
      html('td', '', tr, j.machines.length ? j.machines.map((n) => LIVE_SHORT[n] || n).join(' + ') : '–');
      html('td', '', tr, j.cores == null ? '–' : `${j.cores}`);
      html('td', '', tr, j.elapsed || '–');
    });
    const h = snap.history || { t: [], load: {}, cores: {} };
    const names = snap.machines.map((m) => m.name);
    const ser = (k) => names.map((n) => ({ name: LIVE_SHORT[n] || n, color: LIVE_COLOR[n] || C.muted, ys: h[k][n] || [] }));
    timeChart(coresChart, { t: h.t, series: ser('cores'), yMax: Math.max(...snap.machines.map((m) => m.cores)), yLabel: 'cores reserved', yFmt: (v) => String(Math.round(v)), unit: ' cores' });
    timeChart(loadChart, { t: h.t, series: ser('load'), yMax: 4, yLabel: 'load', yFmt: (v) => fmt(v, 1) });
  };

  const load = async () => {
    try {
      snap = await fetchSnapshot(src);
      render();
    } catch {
      if (!snap) { status.replaceChildren(); html('span', 'hl-live-dot off', status); html('span', '', status, 'Live status unavailable right now.'); root.classList.add('stale'); }
    }
  };
  load();
  let timer = setInterval(load, 60000);
  setInterval(render, 30000);                                       // keep "updated N min ago" honest between fetches
  document.addEventListener('visibilitychange', () => {
    clearInterval(timer);
    if (!document.hidden) { load(); timer = setInterval(load, 60000); }
  });
}

// ---------- the website the Dell hosts ----------
const WEB_URL = 'https://neuronmesher.rosadoresearch.com';
const WEB_C = { visits: '#38a9db', meshes: '#d98a26' };            // validated pair (dark surface): site cyan and amber, stepped into the line band

function startFlow(svg, reducedMotion) {
  const boxes = [
    { x: 20, w: 170, title: 'Visitor', lines: ['any browser'], color: C.muted },
    { x: 262, w: 170, title: 'Cloudflare', lines: ['public address', 'HTTPS'], color: C.mac },
    { x: 504, w: 190, title: 'Alienware Aurora', lines: ['tunnel (outbound)', 'Airflow batch queue'], color: C.aur },
    { x: 766, w: 174, title: 'Dell XPS 8700', lines: ['NeuronMesher', '2 meshes at a time'], color: C.xps },
  ];
  const Y = 58, H = 104;
  boxes.forEach((b) => {
    el('rect', { x: b.x, y: Y, width: b.w, height: H, rx: 14, class: 'hl-flow-box', stroke: b.color }, svg);
    txt(svg, b.x + b.w / 2, Y + 34, b.title, { class: 'hl-flow-title', 'text-anchor': 'middle' });
    b.lines.forEach((l, i) => txt(svg, b.x + b.w / 2, Y + 60 + i * 20, l, { class: 'hl-flow-sub', 'text-anchor': 'middle' }));
  });
  const links = ['HTTPS', 'tunnel', 'switch'];
  const paths = [];
  links.forEach((label, i) => {
    const x1 = boxes[i].x + boxes[i].w + 6, x2 = boxes[i + 1].x - 6, y = Y + H / 2;
    el('line', { x1, x2: x2 - 8, y1: y, y2: y, class: 'hl-flow-link' }, svg);
    el('path', { d: `M${x2 - 10},${y - 6} L${x2},${y} L${x2 - 10},${y + 6} Z`, class: 'hl-flow-head' }, svg);
    txt(svg, (x1 + x2) / 2, y - 14, label, { class: 'hl-flow-label', 'text-anchor': 'middle' });
    paths.push([x1, x2, y]);
  });
  txt(svg, (boxes[2].x + boxes[2].w + boxes[1].x) / 2 - 20, Y + H + 40, 'The Aurora dials out to Cloudflare; no port is open at home.', { class: 'hl-flow-note', 'text-anchor': 'middle' });
  if (reducedMotion) return;
  const dot = el('circle', { r: 5, class: 'hl-flow-dot' }, svg);
  const total = paths.reduce((a, [x1, x2]) => a + (x2 - x1), 0), period = 4200;
  const frame = (now) => {
    let d = ((now % period) / period) * total * 2;
    const back = d > total;
    if (back) d = 2 * total - d;                                    // the request goes in, the mesh comes back
    for (const [x1, x2, y] of paths) {
      if (d <= x2 - x1) { dot.setAttribute('cx', x1 + d); dot.setAttribute('cy', y); break; }
      d -= x2 - x1;
    }
    dot.setAttribute('fill', back ? C.xps : C.text);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const dayLabel = (d, opts = { month: 'short', day: 'numeric' }) => new Date(`${d}T12:00:00`).toLocaleDateString([], opts);

function growthChart(root, rows, { W = 760, H = 300, R = 92 } = {}) {
  root.replaceChildren();
  if (rows.length < 2) { html('p', 'hl-live-empty', root, 'The first daily points appear within a day.'); return; }
  const L = 56, T = 16, B = 34;
  const day = (d) => Date.parse(`${d}T12:00:00`) / 86400000;
  const d0 = day(rows[0].d), d1 = Math.max(day(rows.at(-1).d), d0 + 1);
  const series = [{ k: 'visits', name: 'Visits', color: WEB_C.visits }, { k: 'meshes', name: 'Meshes', color: WEB_C.meshes }];
  const top = Math.max(...rows.flatMap((r) => [r.visits, r.meshes]));
  const step = niceStep(Math.max(top, 4) / 4), hi = Math.ceil((top * 1.08) / step) * step || step;
  const x = (d) => L + ((day(d) - d0) / (d1 - d0)) * (W - L - R);
  const y = (v) => T + (1 - v / hi) * (H - T - B);
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'hl-chart-svg', role: 'img', 'aria-label': `NeuronMesher running totals: ${rows.at(-1).visits} visits and ${rows.at(-1).meshes} meshes by ${dayLabel(rows.at(-1).d)}` }, root);
  for (let v = 0; v <= hi + 1e-9; v += step) {
    el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'hl-grid' }, svg);
    txt(svg, L - 8, y(v) + 4, String(Math.round(v)), { class: 'hl-axis', 'text-anchor': 'end' });
  }
  const span = d1 - d0, every = span > 120 ? 30 : span > 40 ? 14 : span > 14 ? 7 : span > 6 ? 2 : 1;
  rows.forEach((r, i) => {
    if (i && i !== rows.length - 1 && Math.round(day(r.d) - d0) % every) return;
    txt(svg, x(r.d), H - B + 18, dayLabel(r.d), { class: 'hl-axis', 'text-anchor': i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle' });
  });
  txt(svg, 14, (T + H - B) / 2, 'running total', { class: 'hl-axis hl-axis-title', 'text-anchor': 'middle', transform: `rotate(-90 14 ${(T + H - B) / 2})` });
  const ends = [];
  series.forEach((s) => {
    const k0 = rows[0].start ? 1 : 0;                              // the opening day's zero: only the ends are known, so dashed
    if (k0) el('line', { x1: x(rows[0].d), y1: y(0), x2: x(rows[1].d), y2: y(rows[1][s.k]), class: 'hl-line hl-live-line', stroke: s.color, style: 'stroke-dasharray:5 6' }, svg);
    if (rows.length - k0 > 1) el('polyline', { points: rows.slice(k0).map((r) => `${x(r.d)},${y(r[s.k])}`).join(' '), class: 'hl-line hl-live-line', stroke: s.color }, svg);
    const last = rows.at(-1);
    el('circle', { cx: x(last.d), cy: y(last[s.k]), r: 4.5, fill: s.color, class: 'hl-dot' }, svg);
    ends.push({ y: y(last[s.k]), s, v: last[s.k] });
  });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
  ends.forEach(({ y: ly, s, v }) => txt(svg, W - R + 12, ly + 4, `${s.name} ${v.toLocaleString()}`, { class: 'hl-endlabel' }));
  const cross = el('line', { y1: T, y2: H - B, class: 'hl-cross', visibility: 'hidden' }, svg);
  const rings = series.map((s) => el('circle', { r: 5, fill: s.color, class: 'hl-dot', visibility: 'hidden' }, svg));
  const tip = html('div', 'fr-tip hl-tip', root);
  const hit = el('rect', { x: L - 10, y: T, width: W - L - R + 20, height: H - T - B, fill: 'transparent' }, svg);
  hit.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect(), sx = ((e.clientX - r.left) / r.width) * W;
    let i = 0;
    for (let k = 1; k < rows.length; k++) if (Math.abs(x(rows[k].d) - sx) < Math.abs(x(rows[i].d) - sx)) i = k;
    const row = rows[i];
    cross.setAttribute('x1', x(row.d)); cross.setAttribute('x2', x(row.d)); cross.setAttribute('visibility', 'visible');
    rings.forEach((c, k) => { c.setAttribute('cx', x(row.d)); c.setAttribute('cy', y(row[series[k].k])); c.setAttribute('visibility', 'visible'); });
    tip.innerHTML = `<b>${dayLabel(row.d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</b>${series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}<em>${row[s.k].toLocaleString()}</em></span>`).join('')}`;
    tip.classList.add('on');
    const px = (x(row.d) / W) * r.width, tw = tip.offsetWidth;
    tip.style.left = `${Math.min(r.width - tw - 4, Math.max(4, px + 14))}px`;
  });
  hit.addEventListener('pointerleave', () => { tip.classList.remove('on'); cross.setAttribute('visibility', 'hidden'); rings.forEach((c) => c.setAttribute('visibility', 'hidden')); });
  const legend = html('div', 'hl-legend', root);
  series.forEach((s) => { const it = html('span', '', legend); html('i', '', it).style.background = s.color; it.append(s.name); });
}

function startWeb(root, reducedMotion) {
  const flow = root.querySelector('.hl-flow');
  if (flow) startFlow(flow, reducedMotion);
  const facts = root.querySelector('.hl-web-facts'), chart = root.querySelector('#hl-web-growth');
  const tbody = root.querySelector('.hl-web-table tbody');
  const src = new URLSearchParams(location.search).get('livesrc') || LIVE_SRC;
  const show = (w) => {
    facts.replaceChildren();
    const since = w && w.since ? dayLabel(w.since, { month: 'short', day: 'numeric', year: 'numeric' }) : '–';
    [[w && w.visits != null ? w.visits.toLocaleString() : '–', 'visits'],
     [w && w.meshes != null ? w.meshes.toLocaleString() : '–', 'neurons meshed'],
     [since, 'site opened'],
     [w ? (w.up ? 'Up' : 'Not answering') : '–', 'website right now']].forEach(([n, t]) => {
      const li = html('li', '', facts); html('strong', '', li, n); html('span', '', li, t);
    });
    if (!w) { chart.replaceChildren(); html('p', 'hl-live-empty', chart, 'Website numbers unavailable right now.'); return; }
    const h = w.history || { d: [], visits: [], meshes: [] };
    const rows = h.d.map((d, i) => ({ d, visits: h.visits[i], meshes: h.meshes[i] }));
    if (w.since && (!rows.length || rows[0].d > w.since)) rows.unshift({ d: w.since, visits: 0, meshes: 0, start: true });   // the counters started at zero
    growthChart(chart, rows);
    tbody.replaceChildren();
    rows.slice().reverse().forEach((r) => {
      const tr = html('tr', '', tbody);
      html('th', '', tr, dayLabel(r.d, { year: 'numeric', month: 'short', day: 'numeric' }));
      html('td', '', tr, r.visits.toLocaleString()); html('td', '', tr, r.meshes.toLocaleString());
    });
  };
  const load = async () => {
    try {
      show((await fetchSnapshot(src)).web || null);
    } catch { show(null); }
  };
  load();
  setInterval(() => { if (!document.hidden) load(); }, 5 * 60000);
}

export function startHomeLabPage({ reducedMotion = false } = {}) {
  renderMath();
  const on = (id, f) => { const e = document.getElementById(id); if (e) f(e, reducedMotion); };
  const bg = document.getElementById('hl-bg');
  if (bg) startBackground(bg, reducedMotion);
  const art = document.querySelector('.hl-hero-art');
  if (art) heroArt(art);
  on('hl-hardware', startHardware);
  on('hl-cores', startCores);
  on('hl-mem', startMemory);
  const stack = document.querySelector('.hl-stack');
  if (stack) startStack(stack);
  on('hl-sim', startSim);
  on('hl-strong', startStrong);
  on('hl-latency', startLatency);
  on('hl-ab', startAlphaBeta);
  on('hl-hetero', startHetero);
  on('hl-gantt', startGantt);
  on('hl-pack', startPack);
  on('live', startLive);
  on('website', startWeb);
}
