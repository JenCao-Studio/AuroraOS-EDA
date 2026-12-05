const MM = 1000 / 25.4;
const CX = 3000, CY = 3000;
const HALF = 48 * MM;

const CELL = 4;
const X0 = Math.floor(CX - HALF), Y0 = Math.floor(CY - HALF);
const W = Math.ceil((2 * HALF) / CELL) + 1, H = Math.ceil((2 * HALF) / CELL) + 1;
const N = W * H;
const LAYERS = [1, 2, 18, 17, 16, 15];
const L2I = { 1: 0, 2: 1, 18: 2, 17: 3, 16: 4, 15: 5 };
const NL = 6;

const hardOcc = new Int32Array(NL * N);
const hardViaOcc = new Int32Array(N);
const trackOcc = new Int32Array(NL * N);
const viaOcc = new Int32Array(N);

const netToId = new Map();
let nextNetId = 1;
function getNetId(name) { if (!name) return -1; let id = netToId.get(name); if (!id) { id = nextNetId++; netToId.set(name, id); } return id; }
const gxOf = x => Math.round((x - X0) / CELL), gyOf = y => Math.round((y - Y0) / CELL);
const xOf = gx => X0 + gx * CELL, yOf = gy => Y0 + gy * CELL;

function stampArr(arr, off, gx, gy, nid) { if (gx < 0 || gx >= W || gy < 0 || gy >= H) return; const k = off + gy * W + gx, cur = arr[k]; if (cur === 0) arr[k] = nid; else if (cur !== nid) arr[k] = -1; }
function stampRectArr(arr, off, x0, x1, y0, y1, nid) {
  const gx0 = Math.max(0, Math.floor((x0 - X0) / CELL)), gx1 = Math.min(W - 1, Math.ceil((x1 - X0) / CELL));
  const gy0 = Math.max(0, Math.floor((y0 - Y0) / CELL)), gy1 = Math.min(H - 1, Math.ceil((y1 - Y0) / CELL));
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) stampArr(arr, off, gx, gy, nid);
}
function stampCircleArr(arr, off, cx, cy, rad, nid) {
  const gx0 = Math.max(0, Math.floor((cx - rad - X0) / CELL)), gx1 = Math.min(W - 1, Math.ceil((cx + rad - X0) / CELL));
  const gy0 = Math.max(0, Math.floor((cy - rad - Y0) / CELL)), gy1 = Math.min(H - 1, Math.ceil((cy + rad - Y0) / CELL));
  const r2 = rad * rad;
  for (let gy = gy0; gy <= gy1; gy++) { const dy = yOf(gy) - cy; for (let gx = gx0; gx <= gx1; gx++) { const dx = xOf(gx) - cx; if (dx*dx + dy*dy <= r2) stampArr(arr, off, gx, gy, nid); } }
}
function stampLineToOcc(li, x1, y1, x2, y2, w, nid) {
  const dist = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(1, Math.ceil(dist / 2.5));
  const tRad = w / 2 + 7.2, vRad = w / 2 + 16.8, off = li * N;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    stampCircleArr(trackOcc, off, x, y, tRad, nid);
    stampCircleArr(viaOcc, 0, x, y, vRad, nid);
  }
}

for (let gy = 0; gy < H; gy++) {
  const wy = yOf(gy);
  for (let gx = 0; gx < W; gx++) {
    const wx = xOf(gx), dx = Math.abs(wx - CX), dy = Math.abs(wy - CY);
    const outT = (dx > HALF - 16 || dy > HALF - 16) || (dx > HALF - 4*MM && dy > HALF - 4*MM && (dx-(HALF-4*MM))**2 + (dy-(HALF-4*MM))**2 > (4*MM - 16)**2);
    const outV = (dx > HALF - 24 || dy > HALF - 24) || (dx > HALF - 4*MM && dy > HALF - 4*MM && (dx-(HALF-4*MM))**2 + (dy-(HALF-4*MM))**2 > (4*MM - 24)**2);
    if (outT) for (let li = 0; li < NL; li++) stampArr(hardOcc, li * N, gx, gy, -1);
    if (outV) stampArr(hardViaOcc, 0, gx, gy, -1);
  }
}

const hardRects = [
  [CX - 35*MM - 12, CX - 13*MM + 12, CY + 40.5*MM - 12, CY + 48*MM + 12],
  [4175, 4555, 2435, 2625],
];
for (const [x0, x1, y0, y1] of hardRects) {
  for (let li = 0; li < NL; li++) stampRectArr(hardOcc, li * N, x0, x1, y0, y1, -1);
  stampRectArr(hardViaOcc, 0, x0 - 8, x1 + 8, y0 - 8, y1 + 8, -1);
}

const pads = await eda.pcb_PrimitivePad.getAll() || [];
const vias = await eda.pcb_PrimitiveVia.getAll() || [];
const lines = await eda.pcb_PrimitiveLine.getAll() || [];

function padBBox(p) {
  const px = p.getState_X(), py = p.getState_Y(), shape = p.getState_Pad();
  if (Array.isArray(shape) && shape[0] === 'POLYGON' && Array.isArray(shape[1])) {
    const arr = shape[1]; let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let i = 0; i < arr.length; i++) if (typeof arr[i] === 'number' && typeof arr[i+1] === 'number') {
      if (arr[i] < minX) minX = arr[i]; if (arr[i] > maxX) maxX = arr[i];
      if (arr[i+1] < minY) minY = arr[i+1]; if (arr[i+1] > maxY) maxY = arr[i+1]; i++;
    }
    if (minX < maxX && minY < maxY) return [minX, maxX, minY, maxY];
  }
  let pw = 20, ph = 20;
  if (Array.isArray(shape) && shape.length >= 3) { pw = Number(shape[1]) || 20; ph = Number(shape[2]) || pw; }
  const rot = ((Math.round(p.getState_Rotation() || 0) % 180) + 180) % 180;
  if (rot > 45 && rot < 135) { const t = pw; pw = ph; ph = t; }
  return [px - pw/2, px + pw/2, py - ph/2, py + ph/2];
}

const padMeta = [], liveVias = [], padHoles = [];
const viaBuckets = new Map(), lineBuckets = new Map();
function addViaBucket(vm) {
  const bx = Math.floor(vm.x / 60), by = Math.floor(vm.y / 60);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const k = `${bx+dx},${by+dy}`; if (!viaBuckets.has(k)) viaBuckets.set(k, []); viaBuckets.get(k).push(vm);
  }
}
function addLineBucket(lo) {
  const bx0 = Math.floor(Math.min(lo.x1, lo.x2) / 60), bx1 = Math.floor(Math.max(lo.x1, lo.x2) / 60);
  const by0 = Math.floor(Math.min(lo.y1, lo.y2) / 60), by1 = Math.floor(Math.max(lo.y1, lo.y2) / 60);
  for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
    const k = `${lo.li}:${bx},${by}`; if (!lineBuckets.has(k)) lineBuckets.set(k, []); lineBuckets.get(k).push(lo);
  }
}

for (const p of pads) {
  const net = p.getState_Net() || '', nid = net ? getNetId(net) : -1;
  const px = p.getState_X(), py = p.getState_Y(), layer = p.getState_Layer();
  const [x0, x1, y0, y1] = padBBox(p);
  const hole = p.getState_Hole(), isTH = (layer === 12) || (hole && hole.length > 0);
  const layersToStamp = isTH ? [0,1,2,3,4,5] : (L2I[layer] !== undefined ? [L2I[layer]] : []);
  for (const li of layersToStamp) stampRectArr(hardOcc, li * N, x0 - 9.2, x1 + 9.2, y0 - 9.2, y1 + 9.2, nid);
  stampRectArr(hardViaOcc, 0, x0 - 16.8, x1 + 16.8, y0 - 16.8, y1 + 16.8, nid);
  stampRectArr(hardViaOcc, 0, x0 - 3, x1 + 3, y0 - 3, y1 + 3, -1);
  if (hole && hole.length >= 2) { const hr = Math.max(Number(hole[1])||0, Number(hole[2])||0)/2; if (hr > 0) padHoles.push([px, py, hr]); }
  padMeta.push({ net, nid, x: px, y: py, layer, isTH });
}
let nextVid = 1;
for (const v of vias) {
  const net = v.getState_Net() || '', nid = net ? getNetId(net) : -1;
  const vx = v.getState_X(), vy = v.getState_Y(), vr = (v.getState_Diameter()||20)/2, hr = (v.getState_HoleDiameter()||12)/2;
  const vm = { vid: nextVid++, primId: v.getState_PrimitiveId(), net, nid, x: vx, y: vy, vr, hr, isNew: false, deleted: false };
  liveVias.push(vm); addViaBucket(vm);
  for (let li = 0; li < NL; li++) stampCircleArr(hardOcc, li * N, vx, vy, vr + 9.8, nid);
  stampCircleArr(hardViaOcc, 0, vx, vy, vr + 16.8, -1);
}
trackOcc.set(hardOcc);
viaOcc.set(hardViaOcc);

let nextLid = 1;
const liveLines = [];
for (const l of lines) {
  const li = L2I[l.getState_Layer()]; if (li === undefined) continue;
  const net = l.getState_Net() || '', nid = net ? getNetId(net) : -1;
  const w = l.getState_LineWidth() || 6.5;
  const x1 = l.getState_StartX(), y1 = l.getState_StartY(), x2 = l.getState_EndX(), y2 = l.getState_EndY();
  const lo = { lid: nextLid++, primId: l.getState_PrimitiveId(), net, nid, li, x1, y1, x2, y2, w, isNew: false, deleted: false, immovable: (net === 'RF_SPI_SCK') };
  liveLines.push(lo); addLineBucket(lo);
  stampLineToOcc(li, x1, y1, x2, y2, w, nid);
  if (net === 'RF_SPI_SCK') {
    const dist = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(1, Math.ceil(dist / 2.5));
    const tRad = w / 2 + 7.2, vRad = w / 2 + 16.8, off = li * N;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      stampCircleArr(hardOcc, off, x, y, tRad, nid);
      stampCircleArr(hardViaOcc, 0, x, y, vRad, nid);
    }
  }
}

function ptToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx*dx + dy*dy;
  if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1)*dx + (py - y1)*dy) / l2));
  return Math.hypot(px - (x1 + t*dx), py - (y1 + t*dy));
}
function segToSegDist(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
  const d1x = ax2 - ax1, d1y = ay2 - ay1, d2x = bx2 - bx1, d2y = by2 - by1, cross = d1x * d2y - d1y * d2x;
  if (Math.abs(cross) > 1e-9) { const t = ((bx1-ax1)*d2y - (by1-ay1)*d2x)/cross, u = ((bx1-ax1)*d1y - (by1-ay1)*d1x)/cross; if (t>=0 && t<=1 && u>=0 && u<=1) return 0; }
  return Math.min(ptToSegDist(ax1,ay1,bx1,by1,bx2,by2), ptToSegDist(ax2,ay2,bx1,by1,bx2,by2), ptToSegDist(bx1,by1,ax1,ay1,ax2,ay2), ptToSegDist(bx2,by2,ax1,ay1,ax2,ay2));
}

function restampRegion(x0, x1, y0, y1, layersToRestamp = [0,1,2,3,4,5]) {
  const pad = 32;
  const gx0 = Math.max(0, Math.floor((x0 - pad - X0) / CELL)), gx1 = Math.min(W - 1, Math.ceil((x1 + pad - X0) / CELL));
  const gy0 = Math.max(0, Math.floor((y0 - pad - Y0) / CELL)), gy1 = Math.min(H - 1, Math.ceil((y1 + pad - Y0) / CELL));
  for (const li of layersToRestamp) { const off = li * N; for (let gy = gy0; gy <= gy1; gy++) { const row = gy * W; for (let gx = gx0; gx <= gx1; gx++) trackOcc[off + row + gx] = hardOcc[off + row + gx]; } }
  for (let gy = gy0; gy <= gy1; gy++) { const row = gy * W; for (let gx = gx0; gx <= gx1; gx++) viaOcc[row + gx] = hardViaOcc[row + gx]; }
  const bx0 = Math.floor((x0 - pad - 25) / 60), bx1 = Math.floor((x1 + pad + 25) / 60);
  const by0 = Math.floor((y0 - pad - 25) / 60), by1 = Math.floor((y1 + pad + 25) / 60);
  const seenV = new Set();
  for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
    const bv = viaBuckets.get(`${bx},${by}`); if (!bv) continue;
    for (const vm of bv) {
      if (!vm.isNew || vm.deleted || seenV.has(vm.vid)) continue; seenV.add(vm.vid);
      if (vm.x + 30 < x0 - pad || vm.x - 30 > x1 + pad || vm.y + 30 < y0 - pad || vm.y - 30 > y1 + pad) continue;
      for (const li of layersToRestamp) { const rad = vm.vr + 9.8, off = li * N, r2 = rad * rad; const cx0 = Math.max(gx0, Math.floor((vm.x-rad-X0)/CELL)), cx1 = Math.min(gx1, Math.ceil((vm.x+rad-X0)/CELL)), cy0 = Math.max(gy0, Math.floor((vm.y-rad-Y0)/CELL)), cy1 = Math.min(gy1, Math.ceil((vm.y+rad-Y0)/CELL)); for (let gy=cy0;gy<=cy1;gy++){const dy=yOf(gy)-vm.y; for(let gx=cx0;gx<=cx1;gx++){const dx=xOf(gx)-vm.x; if(dx*dx+dy*dy<=r2)stampArr(trackOcc,off,gx,gy,vm.nid);}} }
      const vrad = vm.vr + 16.8, vr2 = vrad * vrad; const vx0 = Math.max(gx0, Math.floor((vm.x-vrad-X0)/CELL)), vx1 = Math.min(gx1, Math.ceil((vm.x+vrad-X0)/CELL)), vy0 = Math.max(gy0, Math.floor((vm.y-vrad-Y0)/CELL)), vy1 = Math.min(gy1, Math.ceil((vm.y+vrad-Y0)/CELL)); for (let gy=vy0;gy<=vy1;gy++){const dy=yOf(gy)-vm.y; for(let gx=vx0;gx<=vx1;gx++){const dx=xOf(gx)-vm.x; if(dx*dx+dy*dy<=vr2)stampArr(viaOcc,0,gx,gy,-1);}}
    }
  }
  const laySet = new Set(layersToRestamp), seenL = new Set();
  for (let tli = 0; tli < NL; tli++) for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
    const bl = lineBuckets.get(`${tli}:${bx},${by}`); if (!bl) continue;
    for (const lo of bl) {
      if (lo.deleted || seenL.has(lo.lid)) continue; seenL.add(lo.lid);
      if (Math.max(lo.x1, lo.x2)+25 < x0-pad || Math.min(lo.x1, lo.x2)-25 > x1+pad || Math.max(lo.y1, lo.y2)+25 < y0-pad || Math.min(lo.y1, lo.y2)-25 > y1+pad) continue;
      const dist = Math.hypot(lo.x2-lo.x1, lo.y2-lo.y1), steps = Math.max(1, Math.ceil(dist/2.5)), tRad = lo.w/2+7.2, vRad = lo.w/2+16.8, off = tli*N;
      for (let i=0;i<=steps;i++){const t=i/steps, x=lo.x1+(lo.x2-lo.x1)*t, y=lo.y1+(lo.y2-lo.y1)*t;
        if (laySet.has(tli)) { const cx0=Math.max(gx0,Math.floor((x-tRad-X0)/CELL)), cx1=Math.min(gx1,Math.ceil((x+tRad-X0)/CELL)), cy0=Math.max(gy0,Math.floor((y-tRad-Y0)/CELL)), cy1=Math.min(gy1,Math.ceil((y+tRad-Y0)/CELL)), r2=tRad*tRad; for(let gy=cy0;gy<=cy1;gy++){const dy=yOf(gy)-y; for(let gx=cx0;gx<=cx1;gx++){const dx=xOf(gx)-x; if(dx*dx+dy*dy<=r2)stampArr(trackOcc,off,gx,gy,lo.nid);}} }
        const vx0=Math.max(gx0,Math.floor((x-vRad-X0)/CELL)), vx1=Math.min(gx1,Math.ceil((x+vRad-X0)/CELL)), vy0=Math.max(gy0,Math.floor((y-vRad-Y0)/CELL)), vy1=Math.min(gy1,Math.ceil((y+vRad-Y0)/CELL)), vr2=vRad*vRad; for(let gy=vy0;gy<=vy1;gy++){const dy=yOf(gy)-y; for(let gx=vx0;gx<=vx1;gx++){const dx=xOf(gx)-x; if(dx*dx+dy*dy<=vr2)stampArr(viaOcc,0,gx,gy,lo.nid);}}
      }
    }
  }
}

function holesOkAt(vx, vy) {
  for (const [hx, hy, hr] of padHoles) { const minD = hr + 6 + 15.8; const dx = vx - hx, dy = vy - hy; if (dx*dx + dy*dy < minD*minD) return false; }
  const bx = Math.floor(vx / 60), by = Math.floor(vy / 60), bv = viaBuckets.get(`${bx},${by}`);
  if (bv) for (const vm of bv) if (!vm.deleted) { const minD = vm.hr + 6 + 15.8; const dx = vx - vm.x, dy = vy - vm.y; if (dx*dx + dy*dy < minD*minD) return false; }
  return true;
}
function canPlaceVia(gx, gy, nid, allowRipup) {
  if (gx < 5 || gx >= W - 5 || gy < 5 || gy >= H - 5) return false;
  const vo = (allowRipup ? hardViaOcc : viaOcc)[gy * W + gx]; if (vo !== 0 && vo !== nid) return false;
  return holesOkAt(xOf(gx), yOf(gy));
}

class MinHeap {
  constructor() { this.a = []; }
  push(f, s) { const a = this.a; a.push([f, s]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; const t = a[p]; a[p] = a[i]; a[i] = t; i = p; } }
  pop() { const a = this.a; const top = a[0]; const last = a.pop(); if (a.length) { a[0] = last; let i = 0; while (true) { let l = (i<<1)+1, r = l+1, m = i; if (l<a.length && a[l][0]<a[m][0]) m=l; if (r<a.length && a[r][0]<a[m][0]) m=r; if (m===i) break; const t=a[m]; a[m]=a[i]; a[i]=t; i=m; } } return top; }
  get size() { return this.a.length; }
}

const gF = new Float32Array(NL * N), gB = new Float32Array(NL * N);
const parF = new Int32Array(NL * N), parB = new Int32Array(NL * N);
const visF = new Int32Array(NL * N), visB = new Int32Array(NL * N);
const closedF = new Int32Array(NL * N), closedB = new Int32Array(NL * N);
let stampSeq = 1;
const DIRS8 = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
const MULT = [1.0, 1.0, 1.02, 1.1, 1.2, 1.45];

function getNetComps(net) {
  const nodes = [], segs = [];
  for (const pm of padMeta) if (pm.net === net) nodes.push({ x: pm.x, y: pm.y, li: pm.layer === 12 ? -1 : L2I[pm.layer], isPin: true });
  for (const vm of liveVias) if (!vm.deleted && vm.net === net) nodes.push({ x: vm.x, y: vm.y, li: -1, isPin: false });
  for (const lo of liveLines) if (!lo.deleted && lo.net === net) {
    const a = nodes.length; nodes.push({ x: lo.x1, y: lo.y1, li: lo.li, isPin: false });
    const b = nodes.length; nodes.push({ x: lo.x2, y: lo.y2, li: lo.li, isPin: false });
    segs.push([a, b]);
  }
  const n = nodes.length, par = Array.from({ length: n }, (_, i) => i);
  const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; };
  for (const [a, b] of segs) uni(a, b);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (nodes[i].li !== -1 && nodes[j].li !== -1 && nodes[i].li !== nodes[j].li) continue;
    if (Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y) <= 10) uni(i, j);
  }
  const m = new Map(), hasPin = new Set();
  for (let i = 0; i < n; i++) { const r = find(i); if (!m.has(r)) m.set(r, []); m.get(r).push(nodes[i]); if (nodes[i].isPin) hasPin.add(r); }
  const res = []; for (const [r, arr] of m) if (hasPin.has(r)) res.push(arr);
  return res;
}

function search6L(compA, compB, nid, allowRipup, ripPen = 80) {
  const occ = allowRipup ? hardOcc : trackOcc;
  const sMap = new Map(), gMap = new Map();
  function seed(comp, map) {
    for (const nd of comp) {
      const layers = nd.li === -1 ? [0,1,2,3,4,5] : [nd.li];
      const cx = gxOf(nd.x), cy = gyOf(nd.y);
      for (const li of layers) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const gx = cx + dx, gy = cy + dy;
        if (gx < 1 || gx >= W - 1 || gy < 1 || gy >= H - 1) continue;
        const s = li * N + gy * W + gx, ov = occ[s];
        if ((ov === 0 || ov === nid) && !map.has(s)) map.set(s, [{ li, x: nd.x, y: nd.y }, { li, x: xOf(gx), y: yOf(gy) }]);
      }
    }
  }
  seed(compA, sMap); seed(compB, gMap);
  if (!sMap.size || !gMap.size) return { ok: false, reason: `no_seed(s=${sMap.size},g=${gMap.size})` };
  for (const [s, sSeq] of sMap) if (gMap.has(s)) return { ok: true, pts: [...sSeq, ...[...gMap.get(s)].reverse()] };

  const sArr = Array.from(sMap.keys()), gArr = Array.from(gMap.keys());
  let bestD = 1e18, ax = 0, ay = 0, bx = 0, by = 0;
  for (let i = 0; i < sArr.length; i += Math.max(1, Math.floor(sArr.length/60))) {
    const sr = sArr[i]%N, sx = sr%W, sy = (sr/W)|0;
    for (let j = 0; j < gArr.length; j += Math.max(1, Math.floor(gArr.length/60))) {
      const gr = gArr[j]%N, gx = gr%W, gy = (gr/W)|0;
      const d = (sx-gx)**2+(sy-gy)**2; if (d < bestD) { bestD=d; ax=sx; ay=sy; bx=gx; by=gy; }
    }
  }
  stampSeq++; const st = stampSeq, heapF = new MinHeap(), heapB = new MinHeap(), WH = 1.5;
  for (const s of sArr) { visF[s]=st; gF[s]=0; parF[s]=-1; const r=s%N; heapF.push(Math.hypot((r%W)-bx,((r/W)|0)-by)*WH, s); }
  for (const s of gArr) { visB[s]=st; gB[s]=0; parB[s]=-1; const r=s%N; heapB.push(Math.hypot((r%W)-ax,((r/W)|0)-ay)*WH, s); }
  let meet = -1, exp = 0;
  function expOne(heap, visOwn, closedOwn, gOwn, parOwn, visOther, tx, ty) {
    while (heap.size > 0) {
      const [, s] = heap.pop();
      if (closedOwn[s] === st) continue; closedOwn[s] = st;
      if (visOther[s] === st) return s;
      const li = (s/N)|0, rem = s%N, gx = rem%W, gy = (rem/W)|0, g0 = gOwn[s], mult = MULT[li];
      for (let k = 0; k < 8; k++) {
        const nx = gx + DIRS8[k][0], ny = gy + DIRS8[k][1];
        if (nx < 1 || nx >= W-1 || ny < 1 || ny >= H-1) continue;
        const ns = li*N + ny*W + nx;
        if (closedOwn[ns] === st) continue;
        const ov = occ[ns]; if (ov !== 0 && ov !== nid) continue;
        const pen = (allowRipup && trackOcc[ns] !== 0 && trackOcc[ns] !== nid) ? ripPen : 0;
        const ng = g0 + DIRS8[k][2] * mult + pen;
        if (visOwn[ns] !== st || ng < gOwn[ns]) { visOwn[ns]=st; gOwn[ns]=ng; parOwn[ns]=s; if (visOther[ns]===st) return ns; heap.push(ng + Math.hypot(nx-tx,ny-ty)*WH, ns); }
      }
      if (canPlaceVia(gx, gy, nid, allowRipup)) {
        const vPen = (allowRipup && viaOcc[rem] !== 0 && viaOcc[rem] !== nid) ? (ripPen * 2.5) : 0;
        for (let nli = 0; nli < NL; nli++) {
          if (nli === li) continue;
          const ns = nli*N + rem;
          if (closedOwn[ns] === st) continue;
          const ov = occ[ns]; if (ov !== 0 && ov !== nid) continue;
          const tPen = (allowRipup && trackOcc[ns] !== 0 && trackOcc[ns] !== nid) ? ripPen : 0;
          const ng = g0 + 12 + vPen + tPen;
          if (visOwn[ns] !== st || ng < gOwn[ns]) { visOwn[ns]=st; gOwn[ns]=ng; parOwn[ns]=s; if (visOther[ns]===st) return ns; heap.push(ng + Math.hypot(gx-tx,gy-ty)*WH, ns); }
        }
      }
      return -1;
    }
    return -2;
  }
  while (heapF.size > 0 && heapB.size > 0 && exp < 200000) {
    const m1 = expOne(heapF, visF, closedF, gF, parF, visB, bx, by);
    if (m1 >= 0) { meet = m1; break; } if (m1 === -2) break; exp++;
    const m2 = expOne(heapB, visB, closedB, gB, parB, visF, ax, ay);
    if (m2 >= 0) { meet = m2; break; } if (m2 === -2) break; exp++;
  }
  if (meet === -1) return { ok: false, reason: `no_path(exp=${exp})` };
  const pF = []; let cur = meet; while (cur !== -1) { pF.push(cur); cur = parF[cur]; } pF.reverse();
  const pB = []; cur = parB[meet]; while (cur !== -1) { pB.push(cur); cur = parB[cur]; }
  const full = pF.concat(pB);
  const midPts = full.map(s => { const li = (s/N)|0, r = s%N; return { li, x: xOf(r%W), y: yOf((r/W)|0) }; });
  return { ok: true, pts: [...sMap.get(full[0]), ...midPts, ...[...gMap.get(full[full.length-1])].reverse()] };
}

function buildPrims(pts, w) {
  const segs = [], vs = [];
  let s0 = pts[0], pr = pts[0], pdx = 0, pdy = 0;
  function flush(a, b) { if (Math.hypot(b.x-a.x, b.y-a.y) >= 0.5) segs.push({ li: a.li, x1: a.x, y1: a.y, x2: b.x, y2: b.y, w }); }
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.li !== pr.li) { flush(s0, pr); if (!vs.some(v => Math.hypot(v.x-pr.x, v.y-pr.y) < 1.5)) vs.push({ x: pr.x, y: pr.y }); s0 = p; pr = p; pdx = 0; pdy = 0; continue; }
    const dx = Math.sign(p.x - pr.x), dy = Math.sign(p.y - pr.y);
    if ((pdx !== 0 || pdy !== 0) && (dx !== pdx || dy !== pdy)) { flush(s0, pr); s0 = pr; }
    pdx = dx; pdy = dy; pr = p;
  }
  flush(s0, pr);
  return { segs, vs };
}

function findConf(segs, vs, nid) {
  const conf = new Set();
  for (const s of segs) {
    const bx0 = Math.floor(Math.min(s.x1, s.x2)/60), bx1 = Math.floor(Math.max(s.x1, s.x2)/60);
    const by0 = Math.floor(Math.min(s.y1, s.y2)/60), by1 = Math.floor(Math.max(s.y1, s.y2)/60);
    for (let by = by0-1; by <= by1+1; by++) for (let bx = bx0-1; bx <= bx1+1; bx++) {
      const bl = lineBuckets.get(`${s.li}:${bx},${by}`); if (!bl) continue;
      for (const lo of bl) if (!lo.deleted && lo.nid !== nid && !conf.has(lo) && segToSegDist(s.x1,s.y1,s.x2,s.y2,lo.x1,lo.y1,lo.x2,lo.y2) < s.w/2 + lo.w/2 + 4.9) conf.add(lo);
    }
  }
  for (const v of vs) {
    const bx = Math.floor(v.x/60), by = Math.floor(v.y/60);
    for (let li = 0; li < NL; li++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const bl = lineBuckets.get(`${li}:${bx+dx},${by+dy}`); if (!bl) continue;
      for (const lo of bl) if (!lo.deleted && lo.nid !== nid && !conf.has(lo) && ptToSegDist(v.x,v.y,lo.x1,lo.y1,lo.x2,lo.y2) < 10 + lo.w/2 + 6.9) conf.add(lo);
    }
  }
  return Array.from(conf);
}

// Atomic 6-layer swap for TP_SDA!
const tpNid = getNetId('TP_SDA');
const comps = getNetComps('TP_SDA');
let won = false, info = null, attempts = [];

for (const pen of [90, 50, 25]) {
  if (won) break;
  const r = search6L(comps[0], comps[1], tpNid, true, pen);
  if (!r.ok) { attempts.push(`pen=${pen}:${r.reason}`); continue; }
  const p = buildPrims(r.pts, 5.0);
  if (p.vs.some(v => !holesOkAt(v.x, v.y))) { attempts.push(`pen=${pen}:via_hole`); continue; }
  const conf = findConf(p.segs, p.vs, tpNid);
  if (conf.some(lo => lo.immovable)) { attempts.push(`pen=${pen}:hit_rf`); continue; }
  const disp = [...new Set(conf.map(lo => lo.net))].filter(n => n !== 'TP_SDA');

  for (const lo of conf) { lo.deleted = true; restampRegion(Math.min(lo.x1,lo.x2), Math.max(lo.x1,lo.x2), Math.min(lo.y1,lo.y2), Math.max(lo.y1,lo.y2), [lo.li]); }
  const addedL = [], addedV = [];
  function addP(net, nid, segs, vs) {
    for (const v of vs) { const vm = { vid: nextVid++, primId: null, net, nid, x: v.x, y: v.y, vr: 10, hr: 6, isNew: true, deleted: false }; liveVias.push(vm); addViaBucket(vm); addedV.push(vm); for (let k=0;k<NL;k++) stampCircleArr(trackOcc, k*N, v.x, v.y, 19.8, nid); stampCircleArr(viaOcc, 0, v.x, v.y, 26.8, -1); }
    for (const s of segs) { const lo = { lid: nextLid++, primId: null, net, nid, li: s.li, x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, w: s.w, isNew: true, deleted: false }; liveLines.push(lo); addLineBucket(lo); addedL.push(lo); stampLineToOcc(s.li, s.x1, s.y1, s.x2, s.y2, s.w, nid); }
  }
  addP('TP_SDA', tpNid, p.segs, p.vs);

  let ok = true, why = '';
  for (const dn of disp) {
    const dnid = getNetId(dn);
    if (['GND','3V3_SYS','3V3_RF'].includes(dn)) {
      for (const dl of conf.filter(lo => lo.net === dn)) {
        const rd = search6L([{ x: dl.x1, y: dl.y1, li: dl.li }], [{ x: dl.x2, y: dl.y2, li: dl.li }], dnid, false);
        if (!rd.ok) { ok = false; why = `${dn}:${rd.reason}`; break; }
        const pd = buildPrims(rd.pts, 5.5);
        addP(dn, dnid, pd.segs, pd.vs);
      }
      if (!ok) break;
    } else {
      let cs = getNetComps(dn), guard = 0;
      while (cs.length > 1 && guard++ < 6) {
        const rd = search6L(cs[0], cs[1], dnid, false);
        if (!rd.ok) { ok = false; why = `${dn}:${rd.reason}`; break; }
        const pd = buildPrims(rd.pts, 5.0);
        addP(dn, dnid, pd.segs, pd.vs);
        cs[0] = cs[0].concat(cs[1]); cs.splice(1, 1);
      }
      if (!ok) break;
    }
  }
  if (ok) { won = true; info = { pen, swapped: disp, ripped: conf.length }; break; }
  // Rollback
  for (const lo of addedL) { lo.deleted = true; restampRegion(Math.min(lo.x1,lo.x2), Math.max(lo.x1,lo.x2), Math.min(lo.y1,lo.y2), Math.max(lo.y1,lo.y2), [lo.li]); }
  for (const vm of addedV) { vm.deleted = true; restampRegion(vm.x, vm.x, vm.y, vm.y, [0,1,2,3,4,5]); }
  for (const lo of conf) { lo.deleted = false; stampLineToOcc(lo.li, lo.x1, lo.y1, lo.x2, lo.y2, lo.w, lo.nid); }
  attempts.push(`pen=${pen}:disp(${disp.join('+')})->${why}`);
}

const delOrigIds = liveLines.filter(lo => !lo.isNew && lo.deleted && lo.primId).map(lo => lo.primId);
for (let i = 0; i < delOrigIds.length; i += 40) await eda.pcb_PrimitiveLine.delete(delOrigIds.slice(i, i + 40));
const addVias = liveVias.filter(vm => vm.isNew && !vm.deleted);
for (let i = 0; i < addVias.length; i += 25) await Promise.all(addVias.slice(i, i + 25).map(vm => eda.pcb_PrimitiveVia.create(vm.net, vm.x, vm.y, 12, 20).catch(() => null)));
const addLines = liveLines.filter(lo => lo.isNew && !lo.deleted);
for (let i = 0; i < addLines.length; i += 30) await Promise.all(addLines.slice(i, i + 30).map(lo => eda.pcb_PrimitiveLine.create(lo.net, LAYERS[lo.li], lo.x1, lo.y1, lo.x2, lo.y2, lo.w, false).catch(() => null)));

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await eda.pcb_Document.save();

const drcFinal = await eda.pcb_Drc.check(false, false, true);
const drcSummary = (drcFinal || []).map(g => ({
  group: g.name, count: g.count,
  cats: (g.list || []).map(c => ({ name: c.name, count: c.count }))
}));
const strictPass = await eda.pcb_Drc.check(true, false, false);

return { won, info, attempts, delOrig: delOrigIds.length, addVias: addVias.length, addLines: addLines.length, strictPass, drcSummary };
