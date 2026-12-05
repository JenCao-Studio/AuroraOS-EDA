const MM = 1000 / 25.4;
const CX = 3000, CY = 3000;

const comps = await eda.pcb_PrimitiveComponent.getAll();
const byDes = {};
for (const c of (comps || [])) {
  const d = c.getState_Designator();
  if (d) byDes[d] = c;
}

const tweaks = [
  ['BT1', 2, -39,  24, 90],
  ['EC1', 1,  36, -12, 90],
  ['SW4', 2,  26, -42,  0],
  ['SW5', 2,  34, -42,  0],
  ['LED7', 1, -22, -44, 0],
  ['LED8', 1, -34, -44, 0],
];
for (const [des, layer, xMm, yMm, rot] of tweaks) {
  const c = byDes[des];
  if (!c) continue;
  await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), {
    layer, x: CX + xMm * MM, y: CY + yMm * MM, rotation: rot
  });
}

// Add crisp silkscreen legends (Top layer 3, Bottom layer 4)
const oldStr = await eda.pcb_PrimitiveString.getAll();
if (oldStr && oldStr.length) {
  const delS = oldStr.filter(s => [3, 4].includes(s.getState_Layer())).map(s => s.getState_PrimitiveId());
  if (delS.length) await eda.pcb_PrimitiveString.delete(delS);
}
const labels = [
  // Top Silkscreen (3)
  [3, 'AuroraOS-ALL V1.0',   0,  31, 45, 7],
  [3, '3.5" LCD / TOUCH',    0, -28, 36, 6],
  [3, 'AI WAKE',            38,  12, 32, 5],
  [3, 'SNOOZE',             12,  33, 30, 5],
  [3, 'FUNC',               26,  33, 30, 5],
  [3, 'MIC',               -24, -31, 30, 5],
  [3, 'ALS',                 0,  41, 30, 5],
  // Bottom Silkscreen (4)
  [4, 'AuroraOS-ALL 6L',     0,  14, 42, 7],
  [4, 'ANT KEEPOUT',       -24,  44, 34, 6],
  [4, 'ETH 10P',           -34, -31, 30, 5],
  [4, 'USB-C DEV',         -14, -40, 28, 5],
  [4, 'USB-C HOST',          2, -40, 28, 5],
  [4, 'BAT 1S',             18, -38, 28, 5],
  [4, 'SPK',                34, -30, 28, 5],
  [4, 'OV2640 CAM',         25,  19, 30, 5],
  [4, 'TF CARD',           -39,  -9, 30, 5],
  [4, 'SUB-GHZ',            35,  31, 28, 5],
  [4, 'NFC 13.56M',         10,  35, 28, 5],
];
for (const [layer, text, xMm, yMm, h, lw] of labels) {
  await eda.pcb_PrimitiveString.create(layer, CX + xMm * MM, CY + yMm * MM, text, 'default', h, lw, 0, 0, false, 0, false, false).catch(() => null);
}

await eda.pcb_Document.save();

// Re-check non-connection DRC!
const drc = await eda.pcb_Drc.check(false, false, true);
const out = [];
for (const grp of (drc || [])) {
  if (grp.name === 'Connection Error') continue;
  const sub = [];
  for (const cat of (grp.list || [])) {
    sub.push({ cat: cat.name, count: cat.count, items: (cat.list || []).slice(0, 6).map(it => `${it.obj1?.suffix} <-> ${it.obj2?.suffix} (${it.explanation?.param?.minDistance})`) });
  }
  out.push({ group: grp.name, count: grp.count, sub });
}
return { nonConnectionErrors: out };
