const pads = await eda.pcb_PrimitivePad.getAll() || [];
const vias = await eda.pcb_PrimitiveVia.getAll() || [];
const lines = await eda.pcb_PrimitiveLine.getAll() || [];
const PLANE = new Set(['GND', '3V3_SYS', '3V3_RF']);

// Group all primitives by net (non-plane only!)
const byNet = new Map();
function addItem(net, obj) {
  if (!net || PLANE.has(net)) return;
  if (!byNet.has(net)) byNet.set(net, { pads: [], vias: [], lines: [] });
  return byNet.get(net);
}
for (const p of pads) { const b = addItem(p.getState_Net()); if (b) b.pads.push(p); }
for (const v of vias) { const b = addItem(v.getState_Net()); if (b) b.vias.push(v); }
for (const l of lines) { const b = addItem(l.getState_Net()); if (b) b.lines.push(l); }

function padBBox(p) {
  const px = p.getState_X(), py = p.getState_Y();
  const s = p.getState_Pad();
  if (Array.isArray(s) && s[0] === 'POLYGON' && Array.isArray(s[1])) {
    let x0=1e9, x1=-1e9, y0=1e9, y1=-1e9;
    for (let i=0; i<s[1].length; i++) if (typeof s[1][i]==='number' && typeof s[1][i+1]==='number') {
      x0=Math.min(x0,s[1][i]); x1=Math.max(x1,s[1][i]); y0=Math.min(y0,s[1][i+1]); y1=Math.max(y1,s[1][i+1]); i++;
    }
    if (x0 < x1) return [x0, x1, y0, y1];
  }
  let w = 20, h = 20;
  if (Array.isArray(s) && s.length >= 3) { w = Number(s[1]) || 20; h = Number(s[2]) || w; }
  const rot = ((Math.round(p.getState_Rotation() || 0) % 180) + 180) % 180;
  if (rot > 45 && rot < 135) { const t = w; w = h; h = t; }
  return [px - w/2, px + w/2, py - h/2, py + h/2];
}

function ptToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx*dx + dy*dy;
  if (l2 < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px-x1)*dx + (py-y1)*dy) / l2));
  return Math.hypot(px - (x1+t*dx), py - (y1+t*dy));
}

const delLineIds = [], delViaIds = [];
const cleanedNets = [];

for (const [net, b] of byNet) {
  const nP = b.pads.length, nV = b.vias.length, nL = b.lines.length;
  const total = nP + nV + nL;
  if (total === 0) continue;
  const par = Array.from({ length: total }, (_, i) => i);
  const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; };

  const pBoxes = b.pads.map(p => ({ lay: p.getState_Layer(), box: padBBox(p), isTH: p.getState_Layer() === 12 || (p.getState_Hole() && p.getState_Hole().length > 0) }));
  const vCoords = b.vias.map(v => ({ x: v.getState_X(), y: v.getState_Y(), r: (v.getState_Diameter() || 20)/2 }));
  const lCoords = b.lines.map(l => ({ lay: l.getState_Layer(), x1: l.getState_StartX(), y1: l.getState_StartY(), x2: l.getState_EndX(), y2: l.getState_EndY(), w: l.getState_LineWidth() || 5 }));

  // Pad <-> Via
  for (let i = 0; i < nP; i++) {
    const [x0, x1, y0, y1] = pBoxes[i].box;
    for (let j = 0; j < nV; j++) {
      const dx = Math.max(0, x0 - vCoords[j].x, vCoords[j].x - x1);
      const dy = Math.max(0, y0 - vCoords[j].y, vCoords[j].y - y1);
      if (Math.hypot(dx, dy) <= vCoords[j].r + 2) uni(i, nP + j);
    }
  }
  // Pad <-> Line
  for (let i = 0; i < nP; i++) {
    const pb = pBoxes[i], [x0, x1, y0, y1] = pb.box;
    const cx = (x0 + x1)/2, cy = (y0 + y1)/2;
    for (let k = 0; k < nL; k++) {
      const lc = lCoords[k];
      if (!pb.isTH && pb.lay !== lc.lay) continue;
      // Check if either endpoint or closest point touches pad bbox
      let hit = false;
      for (const [px, py] of [[lc.x1, lc.y1], [lc.x2, lc.y2]]) {
        const dx = Math.max(0, x0 - px, px - x1), dy = Math.max(0, y0 - py, py - y1);
        if (Math.hypot(dx, dy) <= lc.w/2 + 2) { hit = true; break; }
      }
      if (!hit && ptToSegDist(cx, cy, lc.x1, lc.y1, lc.x2, lc.y2) <= Math.max(x1-x0, y1-y0)/2 + lc.w/2 + 1) {
        // Fine check: sample 4 points
        for (let s = 0; s <= 4; s++) {
          const px = lc.x1 + (lc.x2-lc.x1)*s/4, py = lc.y1 + (lc.y2-lc.y1)*s/4;
          const dx = Math.max(0, x0 - px, px - x1), dy = Math.max(0, y0 - py, py - y1);
          if (Math.hypot(dx, dy) <= lc.w/2 + 2) { hit = true; break; }
        }
      }
      if (hit) uni(i, nP + nV + k);
    }
  }
  // Via <-> Line
  for (let j = 0; j < nV; j++) {
    const vc = vCoords[j];
    for (let k = 0; k < nL; k++) {
      const lc = lCoords[k];
      if (ptToSegDist(vc.x, vc.y, lc.x1, lc.y1, lc.x2, lc.y2) <= vc.r + lc.w/2 + 2) uni(nP + j, nP + nV + k);
    }
  }
  // Line <-> Line
  for (let a = 0; a < nL; a++) {
    const la = lCoords[a];
    for (let c = a + 1; c < nL; c++) {
      const lc = lCoords[c];
      if (la.lay !== lc.lay) continue;
      const thr = la.w/2 + lc.w/2 + 2;
      if (ptToSegDist(la.x1, la.y1, lc.x1, lc.y1, lc.x2, lc.y2) <= thr ||
          ptToSegDist(la.x2, la.y2, lc.x1, lc.y1, lc.x2, lc.y2) <= thr ||
          ptToSegDist(lc.x1, lc.y1, la.x1, la.y1, la.x2, la.y2) <= thr ||
          ptToSegDist(lc.x2, lc.y2, la.x1, la.y1, la.x2, la.y2) <= thr) {
        uni(nP + nV + a, nP + nV + c);
      }
    }
  }

  const padRoots = new Set();
  for (let i = 0; i < nP; i++) padRoots.add(find(i));

  let rmV = 0, rmL = 0;
  for (let j = 0; j < nV; j++) {
    if (!padRoots.has(find(nP + j))) { delViaIds.push(b.vias[j].getState_PrimitiveId()); rmV++; }
  }
  for (let k = 0; k < nL; k++) {
    if (!padRoots.has(find(nP + nV + k))) { delLineIds.push(b.lines[k].getState_PrimitiveId()); rmL++; }
  }
  if (rmV || rmL) cleanedNets.push(`${net}(-${rmV}v,-${rmL}l)`);
}

for (let i = 0; i < delLineIds.length; i += 40) await eda.pcb_PrimitiveLine.delete(delLineIds.slice(i, i + 40));
for (let i = 0; i < delViaIds.length; i += 40) await eda.pcb_PrimitiveVia.delete(delViaIds.slice(i, i + 40));

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await eda.pcb_Document.save();

const drc = await eda.pcb_Drc.check(false, false, true);
const drcSummary = (drc || []).map(g => ({
  group: g.name, count: g.count,
  cats: (g.list || []).map(c => ({ name: c.name, count: c.count }))
}));

return {
  deletedOrphanVias: delViaIds.length,
  deletedOrphanLines: delLineIds.length,
  cleanedNets,
  drcSummary
};
