const MM = 39.37007874;
const CX = 3000;
const CY = 3000;

async function line(net, layer, pts, w = 6.5) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    if (Math.hypot(x2 - x1, y2 - y1) < 0.05) continue;
    await eda.pcb_PrimitiveLine.create(net, layer, x1, y1, x2, y2, w, false);
  }
}

// 1. Delete the final 5 clearance-violating segments
await eda.pcb_PrimitiveLine.delete([
  'ed4010b44abaa933',
  '3914658eace3f903',
  '650a855d6b4431bf',
  'd790b2faad39e934',
  '4da2916b7c9e4b35',
]);

// 2. Fix 5V_LED (Top) skirting SW2 top-right pad (3916, 4050) by arcing cleanly outward
await line('5V_LED', 1, [
  [3858.28, 4102.34],
  [3975, 4102.34],
  [4053.16, 4024.18],
  [4053.16, 3907.45],
], 14);

// 3. Fix WS_D11 (route cleanly on Top Layer outer arc, >200mil clear of BT1 pad & slot e0e25!)
await line('WS_D11', 1, [
  [1401.59, 3354.31],
  [1401.59, 3760],
  [1771.5, 4129.89],
  [1911.43, 4129.89],
], 6.5);

// 4. Fix VBUS_5V left & right (Bottom) stepping inward clear of J1 USB-C slots (2885 & 3115)
await line('VBUS_5V', 2, [
  [2905.52, 1328.72],
  [2955, 1328.72],
  [2955, 1490.14],
  [2905.52, 1490.14],
], 12);
await line('VBUS_5V', 2, [
  [3094.5, 1327.8],
  [3045, 1327.8],
  [3045, 1482.26],
  [3094.5, 1482.26],
], 12);

// 5. Add 4-Layer Circular Copper Pours (R = 44.2mm, 0.8mm edge pullback)
const planePoly = eda.pcb_MathPolygon.createPolygon(['CIRCLE', CX, CY, 44.2 * MM]);
await eda.pcb_PrimitivePour.create('GND', 15, planePoly, 'solid', false, 'INNER1_GND', 1, 10, false);
await eda.pcb_PrimitivePour.create('3V3_SYS', 16, planePoly, 'solid', false, 'INNER2_3V3', 1, 10, false);
await eda.pcb_PrimitivePour.create('GND', 1, planePoly, 'solid', false, 'TOP_GND', 1, 10, false);
await eda.pcb_PrimitivePour.create('GND', 2, planePoly, 'solid', false, 'BOTTOM_GND', 1, 10, false);

await eda.pcb_PrimitivePour.rebuildAllCopperRegions();

// 6. Add crisp Top (3) & Bottom (4, mirrored) Silkscreen Markings
const topText = async (dxMm, dyMm, txt, size = 45) => {
  await eda.pcb_PrimitiveString.create(3, CX + dxMm * MM, CY + dyMm * MM, txt, 'default', size, 6, 5, 0, false, 0, false, false);
};
const botText = async (dxMm, dyMm, txt, size = 40) => {
  await eda.pcb_PrimitiveString.create(4, CX + dxMm * MM, CY + dyMm * MM, txt, 'default', size, 6, 5, 0, false, 0, true, false);
};

await topText(0, 8, 'AuroraOS Clock V1.0', 55);
await topText(0, 2, 'STM32H750 + ESP32-C3', 38);
await topText(-22, 17, 'SNOOZE', 36);
await topText(22, 17, 'FUNC', 36);
await topText(0, -18, 'LCD/TOUCH FPC', 34);

await botText(0, -35, 'USB-C 5V', 36);
await botText(-27, -18, 'BAT 3.7V', 34);
await botText(-34, 15, 'SPK 4R', 34);
await botText(26, -2, 'SWD', 34);
await botText(11, -18, 'UART', 34);
await botText(0, 41, 'ANTENNA KEEPOUT', 32);

await eda.pcb_Document.zoomToBoardOutline();
await eda.pcb_Document.save();

// 7. Strict PCB DRC + Ratline Check!
const rats = await eda.pcb_Document.getRatlines({ limit: 50 });
const drc = await eda.pcb_Drc.check(true, false, true);
const drcPassed = await eda.pcb_Drc.check(true, false, false);
const sum = (Array.isArray(drc) ? drc : []).map((c) => ({
  name: c.name,
  total: (c.list || []).reduce((a, b) => a + (b.count || (b.list || []).length || 0), 0),
  subs: (c.list || []).map((x) => ({
    name: x.name,
    count: x.count,
    samples: (x.list || []).slice(0, 5).map((e) => ({
      l: e.layer,
      o1: (e.obj1?.typeName || '') + (e.obj1?.suffix || ''),
      o2: (e.obj2?.typeName || '') + (e.obj2?.suffix || ''),
      d: e.explanation?.param?.minDistance,
      pos: e.pos,
    })),
  })),
}));

return {
  drcPassed,
  ratTotal: rats?.total ?? (rats?.items || []).length,
  rats: (rats?.items || []).slice(0, 10),
  sum,
};
