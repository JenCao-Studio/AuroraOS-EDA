const MM = 1000 / 25.4;
const CX = 3000, CY = 3000;
const HALF = 48 * MM;

// 0. Prune the 2 leftover Clearance Error stubs (ESP_SPI_SCK & MDI_TXP on L2)
{
  const drcPre = await eda.pcb_Drc.check(false, false, true);
  const pLines = await eda.pcb_PrimitiveLine.getAll() || [];
  const lMap = new Map(pLines.map(l => [l.getState_PrimitiveId(), l]));
  const dL = new Set();
  for (const g of (drcPre || [])) {
    if (g.name !== 'Clearance Error') continue;
    for (const c of (g.list || [])) {
      for (const it of (c.list || [])) {
        // Prefer deleting the shorter stub (ESP_SPI_SCK or MDI_TXP) rather than our locked ESP_SPI_CS / MDI_RXN!
        const cands = (it.objs || []).filter(id => lMap.has(id)).map(id => lMap.get(id));
        const stub = cands.find(l => l.getState_Net() === 'ESP_SPI_SCK' || l.getState_Net() === 'MDI_TXP') || cands[0];
        if (stub) dL.add(stub.getState_PrimitiveId());
      }
    }
  }
  if (dL.size) await eda.pcb_PrimitiveLine.delete(Array.from(dL));
}

// 1. 4-mil grid across 5 copper routing layers: [0: Top(1), 1: Bot(2), 2: Inner4(18), 3: Inner3(17), 4: Inner2(16)]
const CELL = 4;
const X0 = Math.floor(CX - HALF);
const Y0 = Math.floor(CY - HALF);
const W = Math.ceil((2 * HALF) / CELL) + 1;
const H = Math.ceil((2 * HALF) / CELL) + 1;
const N = W * H;
const LAYERS = [1, 2, 18, 17, 16];
const L2I = { 1: 0, 2: 1, 18: 2, 17: 3, 16: 4 };
const NL = 5;

const hardOcc = new Int32Array(NL * N);
const hardViaOcc = new Int32Array(N);
const trackOcc = new Int32Array(NL * N);
const viaOcc = new Int32Array(N);
const pinZonePen = new Uint8Array(N);

const netToId = new Map();
let nextNetId = 1;
function getNetId(name) {
  if (!name) return -1;
  let id = netToId.get(name);
  if (!id) { id = nextNetId++; netToId.set(name, id); }
  return id;
}
const gxOf = x => Math.round((x - X0) / CELL);
const gyOf = y => Math.round((y - Y0) / CELL);
const xOf = gx => X0 + gx * CELL;
const yOf = gy => Y0 + gy * CELL;

function stampArr(arr, off, gx, gy, nid) {
  if (gx < 0 || gx >= W || gy < 0 || gy >= H) return;
  const k = off + gy * W + gx;
  const cur = arr[k];
  if (cur === 0) arr[k] = nid;
  else if (cur !== nid) arr[k] = -1;
}
function stampRectArr(arr, off, x0, x1, y0, y1, nid) {
  const gx0 = Math.max(0, Math.floor((x0 - X0) / CELL)), gx1 = Math.min(W - 1, Math.ceil((x1 - X0) / CELL));
  const gy0 = Math.max(0, Math.floor((y0 - Y0) / CELL)), gy1 = Math.min(H - 1, Math.ceil((y1 - Y0) / CELL));
  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) stampArr(arr, off, gx, gy, nid);
}
function stampCircleArr(arr, off, cx, cy, rad, nid) {
  const gx0 = Math.max(0, Math.floor((cx - rad - X0) / CELL)), gx1 = Math.min(W - 1, Math.ceil((cx + rad - X0) / CELL));
  const gy0 = Math.max(0, Math.floor((cy - rad - Y0) / CELL)), gy1 = Math.min(H - 1, Math.ceil((cy + rad - Y0) / CELL));
  const r2 = rad * rad;
  for (let gy = gy0; gy <= gy1; gy++) {
    const dy = yOf(gy) - cy;
    for (let gx = gx0; gx <= gx1; gx++) { const dx = xOf(gx) - cx; if (dx*dx + dy*dy <= r2) stampArr(arr, off, gx, gy, nid); }
  }
}
function stampLineToOcc(li, x1, y1, x2, y2, w, nid, intoHard = false) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(dist / 2.5));
  const tRad = w / 2 + 7.2;
  const vRad = w / 2 + 16.8;
  const off = li * N;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    stampCircleArr(trackOcc, off, x, y, tRad, nid);
    stampCircleArr(viaOcc, 0, x, y, vRad, nid);
    if (intoHard) { stampCircleArr(hardOcc, off, x, y, tRad, nid); stampCircleArr(hardViaOcc, 0, x, y, vRad, nid); }
  }
}

for (let gy = 0; gy < H; gy++) {
  const wy = yOf(gy);
  for (let gx = 0; gx < W; gx++) {
    const wx = xOf(gx);
    const dx = Math.abs(wx - CX), dy = Math.abs(wy - CY);
    const outT = (dx > HALF - 16 || dy > HALF - 16) || (dx > HALF - 4*MM && dy > HALF - 4*MM && (dx-(HALF-4*MM))**2 + (dy-(HALF-4*MM))**2 > (4*MM - 16)**2);
    const outV = (dx > HALF - 24 || dy > HALF - 24) || (dx > HALF - 4*MM && dy > HALF - 4*MM && (dx-(HALF-4*MM))**2 + (dy-(HALF-4*MM))**2 > (4*MM - 24)**2);
    if (outT) { for (let li = 0; li < NL; li++) stampArr(hardOcc, li * N, gx, gy, -1); }
    if (outV) stampArr(hardViaOcc, 0, gx, gy, -1);
  }
}

const hardRects = [
  [CX - 35*MM - 12, CX - 13*MM + 12, CY + 40.5*MM - 12, CY + 48*MM + 12],
  [4175, 4555, 2435, 2625],
  [CX + (-14 - 5.2)*MM, CX + (-14 - 3.6)*MM, CY - 47.5*MM, CY - 41.0*MM],
  [CX + (-14 + 3.6)*MM, CX + (-14 + 5.2)*MM, CY - 47.5*MM, CY - 41.0*MM],
  [CX + (2 - 5.2)*MM,   CX + (2 - 3.6)*MM,   CY - 47.5*MM, CY - 41.0*MM],
  [CX + (2 + 3.6)*MM,   CX + (2 + 5.2)*MM,   CY - 47.5*MM, CY - 41.0*MM],
  [2315, 2390, 1198, 1295],
  [2508, 2583, 1198, 1295],
  [2945, 3020, 1198, 1295],
  [3138, 3213, 1198, 1295],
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

const padMeta = [];
const liveVias = []; // { vid, primId, net, nid, x, y, vr, hr, isNew, deleted }
const padBuckets = new Map(), viaBuckets = new Map();
function addPadBucket(pm) {
  const bx0 = Math.floor(pm.x0 / 60), bx1 = Math.floor(pm.x1 / 60);
  const by0 = Math.floor(pm.y0 / 60), by1 = Math.floor(pm.y1 / 60);
  for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
    const k = `${bx},${by}`; if (!padBuckets.has(k)) padBuckets.set(k, []); padBuckets.get(k).push(pm);
  }
}
function addViaBucket(vm) {
  const bx = Math.floor(vm.x / 60), by = Math.floor(vm.y / 60);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const k = `${bx+dx},${by+dy}`; if (!viaBuckets.has(k)) viaBuckets.set(k, []); viaBuckets.get(k).push(vm);
  }
}
const padHoles = [];

for (const p of pads) {
  const net = p.getState_Net() || '', nid = net ? getNetId(net) : -1;
  const px = p.getState_X(), py = p.getState_Y(), layer = p.getState_Layer();
  const [x0, x1, y0, y1] = padBBox(p);
  const hole = p.getState_Hole(), isTH = (layer === 12) || (hole && hole.length > 0);
  const layersToStamp = isTH ? [0, 1, 2, 3, 4] : (L2I[layer] !== undefined ? [L2I[layer]] : []);
  const tHalo = 9.2, vHalo = 16.8;
  for (const li of layersToStamp) stampRectArr(hardOcc, li * N, x0 - tHalo, x1 + tHalo, y0 - tHalo, y1 + tHalo, nid);
  stampRectArr(hardViaOcc, 0, x0 - vHalo, x1 + vHalo, y0 - vHalo, y1 + vHalo, nid);
  stampRectArr(hardViaOcc, 0, x0 - 3, x1 + 3, y0 - 3, y1 + 3, -1);
  if (!isTH && Math.min(x1 - x0, y1 - y0) <= 14) {
    const gx0 = Math.max(0, Math.floor((x0 - 32 - X0) / CELL)), gx1 = Math.min(W - 1, Math.ceil((x1 + 32 - X0) / CELL));
    const gy0 = Math.max(0, Math.floor((y0 - 32 - Y0) / CELL)), gy1 = Math.min(H - 1, Math.ceil((y1 + 32 - Y0) / CELL));
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) pinZonePen[gy * W + gx] = 1;
  }
  if (hole && hole.length >= 2) {
    const hr = Math.max(Number(hole[1]) || 0, Number(hole[2]) || 0) / 2;
    if (hr > 0) padHoles.push([px, py, hr]);
    if (hole[0] === 'SLOT' || hr > 25) {
      for (let li = 0; li < NL; li++) stampRectArr(hardOcc, li * N, x0 - 22, x1 + 22, y0 - 22, y1 + 22, -1);
      stampRectArr(hardViaOcc, 0, x0 - 28, x1 + 28, y0 - 28, y1 + 28, -1);
    }
  }
  const pm = { id: p.getState_PrimitiveId(), net, nid, x: px, y: py, x0, x1, y0, y1, layer, isTH };
  padMeta.push(pm); addPadBucket(pm);
}

let nextVid = 1;
for (const v of vias) {
  const net = v.getState_Net() || '', nid = net ? getNetId(net) : -1;
  const vx = v.getState_X(), vy = v.getState_Y();
  const vr = (v.getState_Diameter() || 20) / 2, hr = (v.getState_HoleDiameter() || 12) / 2;
  const vm = { vid: nextVid++, primId: v.getState_PrimitiveId(), net, nid, x: vx, y: vy, vr, hr, isNew: false, deleted: false };
  liveVias.push(vm); addViaBucket(vm);
  for (let li = 0; li < NL; li++) stampCircleArr(hardOcc, li * N, vx, vy, vr + 9.8, nid);
  stampCircleArr(hardViaOcc, 0, vx, vy, vr + 16.8, -1);
}

// Keep a clean copy of baseHardOcc (outline + hardRects + pads + ORIGINAL vias) so new vias can be rolled back cleanly!
const IMMOVABLE_PLANES = new Set(['GND', '3V3_RF']); // Only 100%-done planes are immovable!
trackOcc.set(hardOcc);
viaOcc.set(hardViaOcc);

let nextLid = 1;
const liveLines = [];
const lineBuckets = new Map();
function addLineBucket(lo) {
  const bx0 = Math.floor(Math.min(lo.x1, lo.x2) / 60), bx1 = Math.floor(Math.max(lo.x1, lo.x2) / 60);
  const by0 = Math.floor(Math.min(lo.y1, lo.y2) / 60), by1 = Math.floor(Math.max(lo.y1, lo.y2) / 60);
  for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
    const k = `${lo.li}:${bx},${by}`; if (!lineBuckets.has(k)) lineBuckets.set(k, []); lineBuckets.get(k).push(lo);
  }
}

for (const l of lines) {
  const li = L2I[l.getState_Layer()];
  if (li === undefined) continue;
  const net = l.getState_Net() || '', nid = net ? getNetId(net) : -1;
  const w = l.getState_LineWidth() || 6.5;
  const x1 = l.getState_StartX(), y1 = l.getState_StartY(), x2 = l.getState_EndX(), y2 = l.getState_EndY();
  const isImm = IMMOVABLE_PLANES.has(net);
  const lo = { lid: nextLid++, primId: l.getState_PrimitiveId(), net, nid, li, x1, y1, x2, y2, w, isNew: false, deleted: false, immovable: isImm };
  liveLines.push(lo); addLineBucket(lo);
  stampLineToOcc(li, x1, y1, x2, y2, w, nid, isImm);
}

// Exact localized restamp of BOTH trackOcc and viaOcc (and hardOcc for new vias) in a bounding box!
function restampRegion(x0, x1, y0, y1, layersToRestamp = [0, 1, 2, 3, 4]) {
  const pad = 32;
  const gx0 = Math.max(0, Math.floor((x0 - pad - X0) / CELL)), gx1 = Math.min(W - 1, Math.ceil((x1 + pad - X0) / CELL));
  const gy0 = Math.max(0, Math.floor((y0 - pad - Y0) / CELL)), gy1 = Math.min(H - 1, Math.ceil((y1 + pad - Y0) / CELL));
  for (const li of layersToRestamp) {
    const off = li * N;
    for (let gy = gy0; gy <= gy1; gy++) { const row = gy * W; for (let gx = gx0; gx <= gx1; gx++) trackOcc[off + row + gx] = hardOcc[off + row + gx]; }
  }
  for (let gy = gy0; gy <= gy1; gy++) { const row = gy * W; for (let gx = gx0; gx <= gx1; gx++) viaOcc[row + gx] = hardViaOcc[row + gx]; }

  // Re-stamp live NEW vias in bbox (original vias are already in hardOcc/hardViaOcc!)
  const bx0 = Math.floor((x0 - pad - 25) / 60), bx1 = Math.floor((x1 + pad + 25) / 60);
  const by0 = Math.floor((y0 - pad - 25) / 60), by1 = Math.floor((y1 + pad + 25) / 60);
  const seenV = new Set();
  for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
    const bv = viaBuckets.get(`${bx},${by}`); if (!bv) continue;
    for (const vm of bv) {
      if (!vm.isNew || vm.deleted || seenV.has(vm.vid)) continue;
      seenV.add(vm.vid);
      if (vm.x + 30 < x0 - pad || vm.x - 30 > x1 + pad || vm.y + 30 < y0 - pad || vm.y - 30 > y1 + pad) continue;
      for (const li of layersToRestamp) {
        const rad = vm.vr + 9.8, off = li * N, r2 = rad * rad;
        const cx0 = Math.max(gx0, Math.floor((vm.x - rad - X0) / CELL)), cx1 = Math.min(gx1, Math.ceil((vm.x + rad - X0) / CELL));
        const cy0 = Math.max(gy0, Math.floor((vm.y - rad - Y0) / CELL)), cy1 = Math.min(gy1, Math.ceil((vm.y + rad - Y0) / CELL));
        for (let gy = cy0; gy <= cy1; gy++) { const dy = yOf(gy) - vm.y; for (let gx = cx0; gx <= cx1; gx++) { const dx = xOf(gx) - vm.x; if (dx*dx + dy*dy <= r2) stampArr(trackOcc, off, gx, gy, vm.nid); } }
      }
      const vrad = vm.vr + 16.8, vr2 = vrad * vrad;
      const vx0 = Math.max(gx0, Math.floor((vm.x - vrad - X0) / CELL)), vx1 = Math.min(gx1, Math.ceil((vm.x + vrad - X0) / CELL));
      const vy0 = Math.max(gy0, Math.floor((vm.y - vrad - Y0) / CELL)), vy1 = Math.min(gy1, Math.ceil((vm.y + vrad - Y0) / CELL));
      for (let gy = vy0; gy <= vy1; gy++) { const dy = yOf(gy) - vm.y; for (let gx = vx0; gx <= vx1; gx++) { const dx = xOf(gx) - vm.x; if (dx*dx + dy*dy <= vr2) stampArr(viaOcc, 0, gx, gy, -1); } }
    }
  }

  // Re-stamp live non-deleted lines in bbox
  const laySet = new Set(layersToRestamp);
  const seenL = new Set();
  for (let tli = 0; tli < NL; tli++) {
    for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
      const bl = lineBuckets.get(`${tli}:${bx},${by}`); if (!bl) continue;
      for (const lo of bl) {
        if (lo.deleted || lo.immovable || seenL.has(lo.lid)) continue;
        seenL.add(lo.lid);
        if (Math.max(lo.x1, lo.x2) + 25 < x0 - pad || Math.min(lo.x1, lo.x2) - 25 > x1 + pad || Math.max(lo.y1, lo.y2) + 25 < y0 - pad || Math.min(lo.y1, lo.y2) - 25 > y1 + pad) continue;
        const dist = Math.hypot(lo.x2 - lo.x1, lo.y2 - lo.y1), steps = Math.max(1, Math.ceil(dist / 2.5));
        const tRad = lo.w / 2 + 7.2, vRad = lo.w / 2 + 16.8;
        const off = tli * N;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps, x = lo.x1 + (lo.x2 - lo.x1) * t, y = lo.y1 + (lo.y2 - lo.y1) * t;
          if (laySet.has(tli)) {
            const cx0 = Math.max(gx0, Math.floor((x - tRad - X0) / CELL)), cx1 = Math.min(gx1, Math.ceil((x + tRad - X0) / CELL));
            const cy0 = Math.max(gy0, Math.floor((y - tRad - Y0) / CELL)), cy1 = Math.min(gy1, Math.ceil((y + tRad - Y0) / CELL));
            const r2 = tRad * tRad;
            for (let gy = cy0; gy <= cy1; gy++) { const dy = yOf(gy) - y; for (let gx = cx0; gx <= cx1; gx++) { const dx = xOf(gx) - x; if (dx*dx + dy*dy <= r2) stampArr(trackOcc, off, gx, gy, lo.nid); } }
          }
          const vx0 = Math.max(gx0, Math.floor((x - vRad - X0) / CELL)), vx1 = Math.min(gx1, Math.ceil((x + vRad - X0) / CELL));
          const vy0 = Math.max(gy0, Math.floor((y - vRad - Y0) / CELL)), vy1 = Math.min(gy1, Math.ceil((y + vRad - Y0) / CELL));
          const vr2 = vRad * vRad;
          for (let gy = vy0; gy <= vy1; gy++) { const dy = yOf(gy) - y; for (let gx = vx0; gx <= vx1; gx++) { const dx = xOf(gx) - x; if (dx*dx + dy*dy <= vr2) stampArr(viaOcc, 0, gx, gy, lo.nid); } }
        }
      }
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
  const d1x = ax2 - ax1, d1y = ay2 - ay1, d2x = bx2 - bx1, d2y = by2 - by1;
  const cross = d1x * d2y - d1y * d2x;
  if (Math.abs(cross) > 1e-9) {
    const t = ((bx1 - ax1) * d2y - (by1 - ay1) * d2x) / cross;
    const u = ((bx1 - ax1) * d1y - (by1 - ay1) * d1x) / cross;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
  }
  return Math.min(
    ptToSegDist(ax1, ay1, bx1, by1, bx2, by2), ptToSegDist(ax2, ay2, bx1, by1, bx2, by2),
    ptToSegDist(bx1, by1, ax1, ay1, ax2, ay2), ptToSegDist(bx2, by2, ax1, ay1, ax2, ay2)
  );
}

function exactEscapeRayClean(li, x1, y1, x2, y2, nid, w = 5.0, ignoreLines = false) {
  const dist = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(2, Math.ceil(dist / 2.5));
  const halfW = w / 2, layerId = LAYERS[li];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    for (const [rx0, rx1, ry0, ry1] of hardRects) if (x >= rx0 && x <= rx1 && y >= ry0 && y <= ry1) return false;
    const bx = Math.floor(x / 60), by = Math.floor(y / 60);
    const bp = padBuckets.get(`${bx},${by}`);
    if (bp) for (const pm of bp) {
      if (pm.nid === nid || (!pm.isTH && pm.layer !== layerId)) continue;
      const dx = Math.max(0, pm.x0 - x, x - pm.x1), dy = Math.max(0, pm.y0 - y, y - pm.y1);
      if (Math.hypot(dx, dy) < halfW + 6.5) return false;
    }
    const bv = viaBuckets.get(`${bx},${by}`);
    if (bv) for (const vm of bv) {
      if (vm.deleted || vm.nid === nid) continue;
      if (Math.hypot(x - vm.x, y - vm.y) < halfW + vm.vr + 6.8) return false;
    }
    const bl = lineBuckets.get(`${li}:${bx},${by}`);
    if (bl) for (const lo of bl) {
      if (lo.deleted || lo.nid === nid || (ignoreLines && !lo.immovable)) continue;
      if (ptToSegDist(x, y, lo.x1, lo.y1, lo.x2, lo.y2) < halfW + lo.w / 2 + 4.6) return false;
    }
  }
  const gx = gxOf(x2), gy = gyOf(y2);
  if (gx < 1 || gx >= W - 1 || gy < 1 || gy >= H - 1) return false;
  const ov = (ignoreLines ? hardOcc : trackOcc)[li * N + gy * W + gx];
  return (ov === 0 || ov === nid);
}

function holesOkAt(vx, vy) {
  for (const [hx, hy, hr] of padHoles) { const minD = hr + 6 + 15.8; const dx = vx - hx, dy = vy - hy; if (dx*dx + dy*dy < minD*minD) return false; }
  const bx = Math.floor(vx / 60), by = Math.floor(vy / 60);
  const bv = viaBuckets.get(`${bx},${by}`);
  if (bv) for (const vm of bv) {
    if (vm.deleted) continue;
    const minD = vm.hr + 6 + 15.8;
    const dx = vx - vm.x, dy = vy - vm.y;
    if (dx*dx + dy*dy < minD*minD) return false;
  }
  return true;
}
function canPlaceViaStrict(gx, gy, nid) {
  if (gx < 5 || gx >= W - 5 || gy < 5 || gy >= H - 5) return false;
  const vo = viaOcc[gy * W + gx]; if (vo !== 0 && vo !== nid) return false;
  return holesOkAt(xOf(gx), yOf(gy));
}
function canPlaceViaHard(gx, gy, nid) {
  if (gx < 5 || gx >= W - 5 || gy < 5 || gy >= H - 5) return false;
  const vo = hardViaOcc[gy * W + gx]; if (vo !== 0 && vo !== nid) return false;
  return holesOkAt(xOf(gx), yOf(gy));
}

class MinHeap {
  constructor() { this.a = []; }
  push(f, s) {
    const a = this.a; a.push([f, s]); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; const t = a[p]; a[p] = a[i]; a[i] = t; i = p; }
  }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      while (true) {
        let l = (i << 1) + 1, r = l + 1, m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        const t = a[m]; a[m] = a[i]; a[i] = t; i = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

const gF = new Float32Array(NL * N), gB = new Float32Array(NL * N);
const parF = new Int32Array(NL * N), parB = new Int32Array(NL * N);
const visF = new Int32Array(NL * N), visB = new Int32Array(NL * N);
const closedF = new Int32Array(NL * N), closedB = new Int32Array(NL * N);
let stampSeq = 1;
const DIRS8 = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];

function getExactEscapes(x, y, li, nid, allowRipup = false) {
  const res = new Map(), off = li * N, cx = gxOf(x), cy = gyOf(y), occ = allowRipup ? hardOcc : trackOcc;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const gx = cx + dx, gy = cy + dy;
    if (gx < 1 || gx >= W - 1 || gy < 1 || gy >= H - 1) continue;
    const ov = occ[off + gy * W + gx];
    if ((ov === 0 || ov === nid) && exactEscapeRayClean(li, x, y, xOf(gx), yOf(gy), nid, 5.0, allowRipup)) res.set(off + gy * W + gx, [[x, y]]);
  }
  for (const [rx, ry] of [[1,0],[-1,0],[0,1],[0,-1],[0.707,0.707],[0.707,-0.707],[-0.707,0.707],[-0.707,-0.707]]) {
    let foundOnRay = 0;
    for (let d = 12; d <= 160 && foundOnRay < 2; d += 4) {
      const ex = x + rx * d, ey = y + ry * d, gx = gxOf(ex), gy = gyOf(ey);
      if (gx < 1 || gx >= W - 1 || gy < 1 || gy >= H - 1) break;
      const ov = occ[off + gy * W + gx];
      if (ov === 0 || ov === nid) {
        if (exactEscapeRayClean(li, x, y, ex, ey, nid, 5.0, allowRipup) && exactEscapeRayClean(li, ex, ey, xOf(gx), yOf(gy), nid, 5.0, allowRipup)) {
          const s = off + gy * W + gx; if (!res.has(s)) { res.set(s, [[x, y], [ex, ey]]); foundOnRay++; }
        }
      }
    }
    if (foundOnRay === 0 && (rx === 0 || ry === 0)) {
      const px = -ry, py = rx;
      for (const d1 of [28, 40, 52]) {
        const mx = x + rx * d1, my = y + ry * d1;
        if (!exactEscapeRayClean(li, x, y, mx, my, nid, 5.0, allowRipup)) continue;
        for (const d2 of [20, -20, 32, -32, 44, -44]) {
          const ex = mx + px * d2, ey = my + py * d2, gx = gxOf(ex), gy = gyOf(ey);
          if (gx < 1 || gx >= W - 1 || gy < 1 || gy >= H - 1) continue;
          const ov = occ[off + gy * W + gx];
          if ((ov === 0 || ov === nid) && exactEscapeRayClean(li, mx, my, ex, ey, nid, 5.0, allowRipup) && exactEscapeRayClean(li, ex, ey, xOf(gx), yOf(gy), nid, 5.0, allowRipup)) {
            const s = off + gy * W + gx; if (!res.has(s)) res.set(s, [[x, y], [mx, my], [ex, ey]]);
          }
        }
      }
    }
  }
  return res;
}

function selectClosestNodes(comp, targetComp, maxN = 28) {
  if (comp.length <= maxN) return comp;
  return comp.map(a => {
    let bd = 1e18; for (const b of targetComp) { const d = (a.x-b.x)**2 + (a.y-b.y)**2; if (d < bd) bd = d; }
    return { a, bd };
  }).sort((x, y) => x.bd - y.bd).slice(0, maxN).map(s => s.a);
}

function buildLayeredPortals(comp, targetComp, nid, allowRipup = false, usePortalVias = true) {
  const portals = new Map(), baseEntries = new Map();
  const nodes = selectClosestNodes(comp, targetComp, 28);
  for (const nd of nodes) {
    for (const li of (nd.li === -1 ? [0, 1, 2, 3, 4] : [nd.li])) {
      for (const [s, pts] of getExactEscapes(nd.x, nd.y, li, nid, allowRipup)) {
        if (!baseEntries.has(s)) {
          const seq = pts.map(([x, y]) => ({ li, x, y }));
          const rem = s % N;
          seq.push({ li, x: xOf(rem % W), y: yOf((rem / W) | 0) });
          baseEntries.set(s, seq); portals.set(s, seq);
        }
      }
    }
  }
  if (!usePortalVias || baseEntries.size === 0) return portals;

  stampSeq++;
  const st = stampSeq, heap = new MinHeap();
  for (const s of baseEntries.keys()) { visF[s] = st; gF[s] = 0; parF[s] = -1; heap.push(0, s); }
  let viaSpots = 0, exp = 0;
  const occ = allowRipup ? hardOcc : trackOcc;
  while (heap.size > 0 && exp < 3500 && viaSpots < 14) {
    const [d, s] = heap.pop();
    if (closedF[s] === st) continue; closedF[s] = st;
    const li = (s / N) | 0, rem = s % N, gx = rem % W, gy = (rem / W) | 0;
    const canVia = allowRipup ? canPlaceViaHard(gx, gy, nid) : canPlaceViaStrict(gx, gy, nid);
    if (canVia) {
      const pStates = []; let cur = s; while (cur !== -1) { pStates.push(cur); cur = parF[cur]; } pStates.reverse();
      const fullSeq = [...baseEntries.get(pStates[0])];
      for (let i = 1; i < pStates.length; i++) { const pr = pStates[i] % N; fullSeq.push({ li, x: xOf(pr % W), y: yOf((pr / W) | 0) }); }
      for (let tli = 0; tli < NL; tli++) {
        const ts = tli * N + rem, ov = occ[ts];
        if (ov === 0 || ov === nid) if (!portals.has(ts)) portals.set(ts, tli === li ? fullSeq : [...fullSeq, { li: tli, x: xOf(gx), y: yOf(gy) }]);
      }
      viaSpots++;
    }
    exp++;
    for (let k = 0; k < 8; k++) {
      const nx = gx + DIRS8[k][0], ny = gy + DIRS8[k][1];
      if (nx < 1 || nx >= W - 1 || ny < 1 || ny >= H - 1) continue;
      const ns = li * N + ny * W + nx;
      if (closedF[ns] === st) continue;
      const ov = occ[ns]; if (ov !== 0 && ov !== nid) continue;
      const stepPen = (allowRipup && trackOcc[ns] !== 0 && trackOcc[ns] !== nid) ? 10 : 0;
      const ng = d + DIRS8[k][2] + stepPen + (pinZonePen[ny * W + nx] ? 1.5 : 0);
      if (visF[ns] !== st || ng < gF[ns]) { visF[ns] = st; gF[ns] = ng; parF[ns] = s; heap.push(ng, ns); }
    }
  }
  return portals;
}

function buildPrimitivesFromPts(pts, w) {
  const segs = [], vs = [];
  let s0 = pts[0], pr = pts[0], pdx = 0, pdy = 0;
  function flush(a, b) { if (Math.hypot(b.x - a.x, b.y - a.y) >= 0.5) segs.push({ li: a.li, x1: a.x, y1: a.y, x2: b.x, y2: b.y, w }); }
  function addVia(x, y) { if (!vs.some(v => Math.hypot(v.x - x, v.y - y) < 1.5)) vs.push({ x, y }); }
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.li !== pr.li) { flush(s0, pr); addVia(pr.x, pr.y); s0 = p; pr = p; pdx = 0; pdy = 0; continue; }
    const dx = Math.sign(p.x - pr.x), dy = Math.sign(p.y - pr.y);
    if ((pdx !== 0 || pdy !== 0) && (dx !== pdx || dy !== pdy)) { flush(s0, pr); s0 = pr; }
    pdx = dx; pdy = dy; pr = p;
  }
  flush(s0, pr);
  return { segs, vs };
}

function viasHaveSelfCollision(vs) {
  for (let i = 0; i < vs.length; i++) {
    if (!holesOkAt(vs[i].x, vs[i].y)) return true;
    for (let j = i + 1; j < vs.length; j++) if (Math.hypot(vs[i].x - vs[j].x, vs[i].y - vs[j].y) < 25.5) return true;
  }
  return false;
}

function findConflictingLines(segs, vs, nid) {
  const conflicts = new Set();
  for (const s of segs) {
    const bx0 = Math.floor(Math.min(s.x1, s.x2) / 60), bx1 = Math.floor(Math.max(s.x1, s.x2) / 60);
    const by0 = Math.floor(Math.min(s.y1, s.y2) / 60), by1 = Math.floor(Math.max(s.y1, s.y2) / 60);
    for (let by = by0 - 1; by <= by1 + 1; by++) for (let bx = bx0 - 1; bx <= bx1 + 1; bx++) {
      const bl = lineBuckets.get(`${s.li}:${bx},${by}`); if (!bl) continue;
      for (const lo of bl) {
        if (lo.deleted || lo.nid === nid || conflicts.has(lo)) continue;
        if (segToSegDist(s.x1, s.y1, s.x2, s.y2, lo.x1, lo.y1, lo.x2, lo.y2) < s.w/2 + lo.w/2 + 4.9) conflicts.add(lo);
      }
    }
  }
  for (const v of vs) {
    const bx = Math.floor(v.x / 60), by = Math.floor(v.y / 60);
    for (let li = 0; li < NL; li++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const bl = lineBuckets.get(`${li}:${bx+dx},${by+dy}`); if (!bl) continue;
      for (const lo of bl) {
        if (lo.deleted || lo.nid === nid || conflicts.has(lo)) continue;
        if (ptToSegDist(v.x, v.y, lo.x1, lo.y1, lo.x2, lo.y2) < 10 + lo.w/2 + 6.9) conflicts.add(lo);
      }
    }
  }
  return Array.from(conflicts);
}

// Transactional apply & rollback helpers!
function applyRipLines(list) {
  for (const lo of list) {
    lo.deleted = true;
    restampRegion(Math.min(lo.x1, lo.x2), Math.max(lo.x1, lo.x2), Math.min(lo.y1, lo.y2), Math.max(lo.y1, lo.y2), [lo.li]);
  }
}
function undoRipLines(list) {
  for (const lo of list) {
    lo.deleted = false;
    stampLineToOcc(lo.li, lo.x1, lo.y1, lo.x2, lo.y2, lo.w, lo.nid, false);
  }
}
function applyAddPrimitives(net, nid, segs, vs) {
  const addedV = [], addedL = [];
  for (const v of vs) {
    const vm = { vid: nextVid++, primId: null, net, nid, x: v.x, y: v.y, vr: 10, hr: 6, isNew: true, deleted: false };
    liveVias.push(vm); addViaBucket(vm); addedV.push(vm);
    for (let k = 0; k < NL; k++) stampCircleArr(trackOcc, k * N, v.x, v.y, 19.8, nid);
    stampCircleArr(viaOcc, 0, v.x, v.y, 26.8, -1);
  }
  for (const s of segs) {
    const lo = { lid: nextLid++, primId: null, net, nid, li: s.li, x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, w: s.w, isNew: true, deleted: false, immovable: false };
    liveLines.push(lo); addLineBucket(lo); addedL.push(lo);
    stampLineToOcc(s.li, s.x1, s.y1, s.x2, s.y2, s.w, nid, false);
  }
  return { addedV, addedL };
}
function undoAddPrimitives(added) {
  for (const lo of added.addedL) {
    lo.deleted = true;
    restampRegion(Math.min(lo.x1, lo.x2), Math.max(lo.x1, lo.x2), Math.min(lo.y1, lo.y2), Math.max(lo.y1, lo.y2), [lo.li]);
  }
  for (const vm of added.addedV) {
    vm.deleted = true;
    restampRegion(vm.x, vm.x, vm.y, vm.y, [0, 1, 2, 3, 4]);
  }
}

const LAYER_STEP_MULT = [1.0, 1.0, 1.02, 1.15, 1.45];

function searchPath(compA, compB, nid, allowRipup, usePortalVias = true, ripPen = 12) {
  const startPortals = buildLayeredPortals(compA, compB, nid, allowRipup, usePortalVias);
  const goalPortals = buildLayeredPortals(compB, compA, nid, allowRipup, usePortalVias);
  if (startPortals.size === 0 || goalPortals.size === 0) return { ok: false, reason: `no_portal(s=${startPortals.size},g=${goalPortals.size})` };

  for (const [s, sSeq] of startPortals) {
    if (goalPortals.has(s)) { const gSeq = [...goalPortals.get(s)].reverse(); return { ok: true, pts: [...sSeq, ...gSeq] }; }
  }

  const sArr = Array.from(startPortals.keys()), gArr = Array.from(goalPortals.keys());
  const sStep = Math.max(1, Math.floor(sArr.length / 80)), gStep = Math.max(1, Math.floor(gArr.length / 80));
  let bestD = 1e18, ax = 0, ay = 0, bx = 0, by = 0;
  for (let i = 0; i < sArr.length; i += sStep) {
    const sr = sArr[i] % N, sx = sr % W, sy = (sr / W) | 0;
    for (let j = 0; j < gArr.length; j += gStep) {
      const gr = gArr[j] % N, gx = gr % W, gy = (gr / W) | 0;
      const d = (sx - gx) ** 2 + (sy - gy) ** 2;
      if (d < bestD) { bestD = d; ax = sx; ay = sy; bx = gx; by = gy; }
    }
  }

  const WH = allowRipup ? 1.85 : 1.55;
  stampSeq++;
  const st = stampSeq, heapF = new MinHeap(), heapB = new MinHeap();
  for (const s of sArr) { visF[s] = st; gF[s] = 0; parF[s] = -1; const r = s % N; heapF.push(Math.hypot((r % W) - bx, ((r / W) | 0) - by) * WH, s); }
  for (const s of gArr) { visB[s] = st; gB[s] = 0; parB[s] = -1; const r = s % N; heapB.push(Math.hypot((r % W) - ax, ((r / W) | 0) - ay) * WH, s); }

  let meet = -1, exp = 0;
  const MAX_EXP = 160000, occ = allowRipup ? hardOcc : trackOcc;

  function expandOne(heap, visOwn, closedOwn, gOwn, parOwn, visOther, tx, ty) {
    while (heap.size > 0) {
      const [, s] = heap.pop();
      if (closedOwn[s] === st) continue; closedOwn[s] = st;
      if (visOther[s] === st) return s;
      const li = (s / N) | 0, rem = s % N, gx = rem % W, gy = (rem / W) | 0;
      const g0 = gOwn[s], mult = LAYER_STEP_MULT[li];
      for (let k = 0; k < 8; k++) {
        const nx = gx + DIRS8[k][0], ny = gy + DIRS8[k][1];
        if (nx < 1 || nx >= W - 1 || ny < 1 || ny >= H - 1) continue;
        const ns = li * N + ny * W + nx;
        if (closedOwn[ns] === st) continue;
        const ov = occ[ns]; if (ov !== 0 && ov !== nid) continue;
        const pen = (allowRipup && trackOcc[ns] !== 0 && trackOcc[ns] !== nid) ? ripPen : 0;
        const ng = g0 + DIRS8[k][2] * mult + pen;
        if (visOwn[ns] !== st || ng < gOwn[ns]) {
          visOwn[ns] = st; gOwn[ns] = ng; parOwn[ns] = s;
          if (visOther[ns] === st) return ns;
          heap.push(ng + Math.hypot(nx - tx, ny - ty) * WH, ns);
        }
      }
      if (!usePortalVias || g0 === 0 || g0 >= 8) {
        const canVia = allowRipup ? canPlaceViaHard(gx, gy, nid) : canPlaceViaStrict(gx, gy, nid);
        if (canVia) {
          const viaPen = (allowRipup && viaOcc[rem] !== 0 && viaOcc[rem] !== nid) ? (ripPen * 3) : 0;
          const pzPen = pinZonePen[rem] ? 16 : 0;
          for (let nli = 0; nli < NL; nli++) {
            if (nli === li) continue;
            const ns = nli * N + rem;
            if (closedOwn[ns] === st) continue;
            const ov = occ[ns]; if (ov !== 0 && ov !== nid) continue;
            const tPen = (allowRipup && trackOcc[ns] !== 0 && trackOcc[ns] !== nid) ? ripPen : 0;
            const ng = g0 + (nli >= 3 ? 14 : 10) + viaPen + tPen + pzPen;
            if (visOwn[ns] !== st || ng < gOwn[ns]) {
              visOwn[ns] = st; gOwn[ns] = ng; parOwn[ns] = s;
              if (visOther[ns] === st) return ns;
              heap.push(ng + Math.hypot(gx - tx, gy - ty) * WH, ns);
            }
          }
        }
      }
      return -1;
    }
    return -2;
  }

  while (heapF.size > 0 && heapB.size > 0 && exp < MAX_EXP) {
    const m1 = expandOne(heapF, visF, closedF, gF, parF, visB, bx, by);
    if (m1 >= 0) { meet = m1; break; } if (m1 === -2) break; exp++;
    const m2 = expandOne(heapB, visB, closedB, gB, parB, visF, ax, ay);
    if (m2 >= 0) { meet = m2; break; } if (m2 === -2) break; exp++;
  }
  if (meet === -1) return { ok: false, reason: `no_path(exp=${exp},sp=${startPortals.size},gp=${goalPortals.size},f=${heapF.size},b=${heapB.size})` };

  const pF = []; let cur = meet; while (cur !== -1) { pF.push(cur); cur = parF[cur]; } pF.reverse();
  const pB = []; cur = parB[meet]; while (cur !== -1) { pB.push(cur); cur = parB[cur]; }
  const fullStates = pF.concat(pB);
  const sSeq = startPortals.get(fullStates[0]);
  const gSeq = [...goalPortals.get(fullStates[fullStates.length - 1])].reverse();
  const midPts = fullStates.map(s => { const li = (s / N) | 0, rem = s % N; return { li, x: xOf(rem % W), y: yOf((rem / W) | 0) }; });
  return { ok: true, pts: [...sSeq, ...midPts, ...gSeq] };
}

function getNetComponents(net) {
  const nodes = [], segs = [];
  for (const pm of padMeta) if (pm.net === net) nodes.push({ x: pm.x, y: pm.y, li: pm.layer === 12 ? -1 : L2I[pm.layer], isPin: true });
  for (const vm of liveVias) if (!vm.deleted && vm.net === net) nodes.push({ x: vm.x, y: vm.y, li: -1, isPin: false });
  for (const lo of liveLines) {
    if (lo.deleted || lo.net !== net) continue;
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

function closestPairOfComps(comps) {
  let bi = 0, bj = 1, bd = 1e18;
  for (let i = 0; i < comps.length; i++)
    for (let j = i + 1; j < comps.length; j++)
      for (const a of comps[i]) for (const b of comps[j]) { const d = (a.x-b.x)**2 + (a.y-b.y)**2; if (d < bd) { bd = d; bi = i; bj = j; } }
  return [bi, bj];
}

// Try to route an entire net strictly (0 rip-up!), rolling back ALL additions if it fails!
function tryStrictNet(net) {
  const nid = getNetId(net);
  const w = ['VBUS_IN','VBUS_HOST','VSYS','VBAT_LI','5V_SW','5V_LED'].includes(net) ? 5.5 : 5.0;
  let comps = getNetComponents(net);
  const addedAll = [];
  let guard = 0;
  while (comps.length > 1 && guard++ < 8) {
    const [bi, bj] = closestPairOfComps(comps);
    let r = searchPath(comps[bi], comps[bj], nid, false, true);
    let prim = r.ok ? buildPrimitivesFromPts(r.pts, w) : null;
    if (!r.ok || viasHaveSelfCollision(prim.vs)) {
      r = searchPath(comps[bi], comps[bj], nid, false, false);
      prim = r.ok ? buildPrimitivesFromPts(r.pts, w) : null;
    }
    if (!r.ok || viasHaveSelfCollision(prim.vs)) {
      for (let i = addedAll.length - 1; i >= 0; i--) undoAddPrimitives(addedAll[i]);
      return { ok: false, reason: r.ok ? 'via_self' : r.reason };
    }
    addedAll.push(applyAddPrimitives(net, nid, prim.segs, prim.vs));
    comps[bi] = comps[bi].concat(comps[bj]); comps.splice(bj, 1);
  }
  return { ok: true, addedAll };
}

// ATOMIC MONOTONIC SWAP: Route net A with rip-up, and ONLY COMMIT if EVERY displaced net B routes STRICTLY (0 rip-up)!
function tryAtomicSwap(net) {
  const nid = getNetId(net);
  const w = ['VBUS_IN','VBUS_HOST','VSYS','VBAT_LI','5V_SW','5V_LED'].includes(net) ? 5.5 : 5.0;
  const comps = getNetComponents(net);
  if (comps.length <= 1) return { ok: true, swapped: [] };
  const [bi, bj] = closestPairOfComps(comps);

  for (const [usePV, ripPen] of [[true, 18], [false, 18], [true, 10], [false, 10]]) {
    const r = searchPath(comps[bi], comps[bj], nid, true, usePV, ripPen);
    if (!r.ok) continue;
    const prim = buildPrimitivesFromPts(r.pts, w);
    if (viasHaveSelfCollision(prim.vs)) continue;
    const conf = findConflictingLines(prim.segs, prim.vs, nid);
    if (conf.some(lo => lo.immovable)) continue;
    const dispNets = [...new Set(conf.map(lo => lo.net))].filter(n => n !== net);
    if (dispNets.length > 4) continue;

    // Begin atomic transaction!
    applyRipLines(conf);
    const addedA = applyAddPrimitives(net, nid, prim.segs, prim.vs);
    const addedDisp = [];
    let allOk = true;
    // Also make sure net A itself finishes if > 2 components
    const restA = tryStrictNet(net);
    if (!restA.ok) { allOk = false; }
    else {
      addedDisp.push(...restA.addedAll);
      for (const dn of dispNets) {
        if (dn === '3V3_SYS') {
          // For 3V3_SYS, reconnect the exact ripped endpoints!
          const dLines = conf.filter(lo => lo.net === '3V3_SYS');
          let ok3 = true;
          for (const dl of dLines) {
            const c1 = [{ x: dl.x1, y: dl.y1, li: dl.li }], c2 = [{ x: dl.x2, y: dl.y2, li: dl.li }];
            const r3 = searchPath(c1, c2, dl.nid, false, false);
            const p3 = r3.ok ? buildPrimitivesFromPts(r3.pts, 5.5) : null;
            if (!r3.ok || viasHaveSelfCollision(p3.vs)) { ok3 = false; break; }
            addedDisp.push(applyAddPrimitives('3V3_SYS', dl.nid, p3.segs, p3.vs));
          }
          if (!ok3) { allOk = false; break; }
        } else {
          const rd = tryStrictNet(dn);
          if (!rd.ok) { allOk = false; break; }
          addedDisp.push(...rd.addedAll);
        }
      }
    }

    if (allOk) {
      return { ok: true, swapped: dispNets, ripped: conf.length };
    }
    // ROLLBACK EVERYTHING cleanly!
    for (let i = addedDisp.length - 1; i >= 0; i--) undoAddPrimitives(addedDisp[i]);
    undoAddPrimitives(addedA);
    undoRipLines(conf);
  }
  return { ok: false, reason: 'atomic_swap_failed' };
}

// Get current open nets after Step 0 stub deletion
const drc0 = await eda.pcb_Drc.check(false, false, true);
const openNets = [];
for (const g of (drc0 || [])) {
  if (g.name !== 'Connection Error') continue;
  for (const c of (g.list || [])) if (!IMMOVABLE_PLANES.has(c.name) && c.name !== '3V3_SYS') openNets.push(c.name);
}

// First bridge the 1 tiny 3V3_SYS gap: PAD U1.52 (3425,3049) <-> PAD U3.8 (3594,3058) STRICTLY (0 ripup)!
let sys3v3Done = false;
{
  const nid = getNetId('3V3_SYS');
  const r = searchPath([{ x: 3425, y: 3049, li: 1 }], [{ x: 3594, y: 3058, li: 1 }], nid, false, false);
  if (r.ok) {
    const p = buildPrimitivesFromPts(r.pts, 5.5);
    if (!viasHaveSelfCollision(p.vs)) { applyAddPrimitives('3V3_SYS', nid, p.segs, p.vs); sys3v3Done = true; }
  }
}

// MONOTONIC PASS 1: Pure Zero-Ripup!
const strictDone = [], afterP1 = [];
for (const net of openNets) {
  const res = tryStrictNet(net);
  if (res.ok) strictDone.push(net);
  else afterP1.push(net);
}

// MONOTONIC PASS 2: Atomic 1-Swap (strictly decreases open nets by -1 per commit, NEVER increases!)
const swapDone = [], stillOpen = [];
for (const net of afterP1) {
  const res = tryAtomicSwap(net);
  if (res.ok) swapDone.push(`${net}(swapped:${res.swapped.join('+')})`);
  else stillOpen.push(`${net}:${res.reason}`);
}

// If 3V3_SYS didn't connect strictly earlier, try atomic swap for 3V3_SYS!
if (!sys3v3Done) {
  const nid = getNetId('3V3_SYS');
  const r = searchPath([{ x: 3425, y: 3049, li: 1 }], [{ x: 3594, y: 3058, li: 1 }], nid, true, false, 15);
  if (r.ok) {
    const p = buildPrimitivesFromPts(r.pts, 5.5);
    if (!viasHaveSelfCollision(p.vs)) {
      const conf = findConflictingLines(p.segs, p.vs, nid);
      if (!conf.some(lo => lo.immovable)) {
        const dispNets = [...new Set(conf.map(lo => lo.net))].filter(n => n !== '3V3_SYS');
        applyRipLines(conf);
        const addA = applyAddPrimitives('3V3_SYS', nid, p.segs, p.vs);
        const addD = []; let ok = true;
        for (const dn of dispNets) { const rd = tryStrictNet(dn); if (!rd.ok) { ok = false; break; } addD.push(...rd.addedAll); }
        if (ok) sys3v3Done = true;
        else { for (let i = addD.length - 1; i >= 0; i--) undoAddPrimitives(addD[i]); undoAddPrimitives(addA); undoRipLines(conf); }
      }
    }
  }
}

// Commit ONLY finalized deletions & additions to JLCEDA!
const delOrigIds = liveLines.filter(lo => !lo.isNew && lo.deleted && lo.primId).map(lo => lo.primId);
for (let i = 0; i < delOrigIds.length; i += 40) await eda.pcb_PrimitiveLine.delete(delOrigIds.slice(i, i + 40));

const addVias = liveVias.filter(vm => vm.isNew && !vm.deleted);
for (let i = 0; i < addVias.length; i += 25) {
  await Promise.all(addVias.slice(i, i + 25).map(vm => eda.pcb_PrimitiveVia.create(vm.net, vm.x, vm.y, 12, 20).catch(() => null)));
}
const addLines = liveLines.filter(lo => lo.isNew && !lo.deleted);
for (let i = 0; i < addLines.length; i += 30) {
  await Promise.all(addLines.slice(i, i + 30).map(lo => eda.pcb_PrimitiveLine.create(lo.net, LAYERS[lo.li], lo.x1, lo.y1, lo.x2, lo.y2, lo.w, false).catch(() => null)));
}

// Built-in orphan pruning
let orphanV = 0, orphanL = 0;
{
  const PLANE = new Set(['GND', '3V3_SYS', '3V3_RF']);
  const aP = await eda.pcb_PrimitivePad.getAll() || [];
  const aV = await eda.pcb_PrimitiveVia.getAll() || [];
  const aL = await eda.pcb_PrimitiveLine.getAll() || [];
  const byNet = new Map();
  const getB = net => { if (!net || PLANE.has(net)) return null; if (!byNet.has(net)) byNet.set(net, { pads:[], vias:[], lines:[] }); return byNet.get(net); };
  for (const p of aP) { const b = getB(p.getState_Net()); if (b) b.pads.push(p); }
  for (const v of aV) { const b = getB(v.getState_Net()); if (b) b.vias.push(v); }
  for (const l of aL) { const b = getB(l.getState_Net()); if (b) b.lines.push(l); }
  const dV = [], dL = [];
  for (const [net, b] of byNet) {
    const nP = b.pads.length, nV = b.vias.length, nL = b.lines.length, tot = nP + nV + nL;
    if (!tot) continue;
    const par = Array.from({ length: tot }, (_, i) => i);
    const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const uni = (x, y) => { const rx = find(x), ry = find(y); if (rx !== ry) par[rx] = ry; };
    const pB = b.pads.map(p => ({ lay: p.getState_Layer(), box: padBBox(p), isTH: p.getState_Layer()===12 || (p.getState_Hole() && p.getState_Hole().length>0) }));
    const vC = b.vias.map(v => ({ x: v.getState_X(), y: v.getState_Y(), r: (v.getState_Diameter()||20)/2 }));
    const lC = b.lines.map(l => ({ lay: l.getState_Layer(), x1: l.getState_StartX(), y1: l.getState_StartY(), x2: l.getState_EndX(), y2: l.getState_EndY(), w: l.getState_LineWidth()||5 }));
    for (let i=0;i<nP;i++){const [x0,x1,y0,y1]=pB[i].box; for(let j=0;j<nV;j++){const dx=Math.max(0,x0-vC[j].x,vC[j].x-x1),dy=Math.max(0,y0-vC[j].y,vC[j].y-y1); if(Math.hypot(dx,dy)<=vC[j].r+2)uni(i,nP+j);}}
    for (let i=0;i<nP;i++){const pb=pB[i],[x0,x1,y0,y1]=pb.box; for(let k=0;k<nL;k++){const lc=lC[k]; if(!pb.isTH&&pb.lay!==lc.lay)continue; for(let s=0;s<=4;s++){const px=lc.x1+(lc.x2-lc.x1)*s/4,py=lc.y1+(lc.y2-lc.y1)*s/4,dx=Math.max(0,x0-px,px-x1),dy=Math.max(0,y0-py,py-y1); if(Math.hypot(dx,dy)<=lc.w/2+2){uni(i,nP+nV+k);break;}}}}
    for (let j=0;j<nV;j++){const vc=vC[j]; for(let k=0;k<nL;k++){const lc=lC[k]; if(ptToSegDist(vc.x,vc.y,lc.x1,lc.y1,lc.x2,lc.y2)<=vc.r+lc.w/2+2)uni(nP+j,nP+nV+k);}}
    for (let a=0;a<nL;a++){const la=lC[a]; for(let c=a+1;c<nL;c++){const lc=lC[c]; if(la.lay!==lc.lay)continue; const thr=la.w/2+lc.w/2+2; if(ptToSegDist(la.x1,la.y1,lc.x1,lc.y1,lc.x2,lc.y2)<=thr||ptToSegDist(la.x2,la.y2,lc.x1,lc.y1,lc.x2,lc.y2)<=thr||ptToSegDist(lc.x1,lc.y1,la.x1,la.y1,la.x2,la.y2)<=thr||ptToSegDist(lc.x2,lc.y2,la.x1,la.y1,la.x2,la.y2)<=thr)uni(nP+nV+a,nP+nV+c);}}
    const pr = new Set(); for (let i=0;i<nP;i++) pr.add(find(i));
    for (let j=0;j<nV;j++) if (!pr.has(find(nP+j))) dV.push(b.vias[j].getState_PrimitiveId());
    for (let k=0;k<nL;k++) if (!pr.has(find(nP+nV+k))) dL.push(b.lines[k].getState_PrimitiveId());
  }
  for (let i=0;i<dL.length;i+=40) await eda.pcb_PrimitiveLine.delete(dL.slice(i,i+40));
  for (let i=0;i<dV.length;i+=40) await eda.pcb_PrimitiveVia.delete(dV.slice(i,i+40));
  orphanV = dV.length; orphanL = dL.length;
}

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await eda.pcb_Document.save();

const drcFinal = await eda.pcb_Drc.check(false, false, true);
const drcSummary = (drcFinal || []).map(g => ({
  group: g.name, count: g.count,
  cats: (g.list || []).map(c => ({ name: c.name, count: c.count }))
}));
const strictPass = await eda.pcb_Drc.check(true, false, false);

return {
  sys3v3Done, strictDone, swapDone, stillOpen,
  delOrig: delOrigIds.length, addVias: addVias.length, addLines: addLines.length,
  orphanV, orphanL, strictPass, drcSummary
};
