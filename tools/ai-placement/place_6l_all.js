const MM = 1000 / 25.4;
const CX = 3000, CY = 3000;
const HALF = 48 * MM; // 96mm x 96mm square
const CR = 4 * MM;    // 4mm corner radius

// 1. Ensure 6 copper layers!
const set6 = await eda.pcb_Layer.setTheNumberOfCopperLayers(6);
const allLayers = await eda.pcb_Layer.getAllLayers();
const copperLayers = (allLayers || []).filter(l => [1, 2, 15, 16, 17, 18].includes(l.id)).map(l => ({ id: l.id, name: l.name, type: l.type }));

// 2. Redraw exact closed 96x96mm rounded-square Board Outline on Layer 11
const oldPolys = await eda.pcb_PrimitivePolyline.getAll(11);
if (oldPolys && oldPolys.length) await eda.pcb_PrimitivePolyline.delete(oldPolys.map(p => p.getState_PrimitiveId()));

function buildRoundedSquarePath(cx, cy, half, r) {
  const xL = cx - half, xR = cx + half, yB = cy - half, yT = cy + half;
  const pts = [];
  function addArc(acx, acy, rad, a0, a1, steps = 8) {
    for (let i = 0; i <= steps; i++) {
      const a = (a0 + (a1 - a0) * i / steps) * Math.PI / 180;
      pts.push([acx + rad * Math.cos(a), acy + rad * Math.sin(a)]);
    }
  }
  addArc(xR - r, yB + r, r, -90, 0, 8);
  addArc(xR - r, yT - r, r, 0, 90, 8);
  addArc(xL + r, yT - r, r, 90, 180, 8);
  addArc(xL + r, yB + r, r, 180, 270, 8);
  const src = [pts[0][0], pts[0][1], 'L'];
  for (let i = 1; i < pts.length; i++) src.push(pts[i][0], pts[i][1]);
  src.push(pts[0][0], pts[0][1]);
  return eda.pcb_MathPolygon.createPolygon(src);
}
const outlinePoly = buildRoundedSquarePath(CX, CY, HALF, CR);
const outline = await eda.pcb_PrimitivePolyline.create('', 11, outlinePoly, 6, false);

// 3. Ensure 4x M2.5 mounting holes exist at (+-42mm, +-42mm)
const existingPads = await eda.pcb_PrimitivePad.getAll(12);
const mhPads = (existingPads || []).filter(p => /^MH[1-4]$/.test(String(p.getState_PadNumber())));
if (mhPads.length < 4) {
  if (mhPads.length) await eda.pcb_PrimitivePad.delete(mhPads.map(p => p.getState_PrimitiveId()));
  for (const [idx, [dx, dy]] of [[-42, -42], [42, -42], [42, 42], [-42, 42]].entries()) {
    await eda.pcb_PrimitivePad.create(12, `MH${idx+1}`, CX + dx * MM, CY + dy * MM, 0, ['ELLIPSE', 4.6 * MM, 4.6 * MM], 'GND', ['ROUND', 2.7 * MM], 0, 0, 0, true, 0);
  }
}

// 4. Inspect U2 (ESP32-S3-WROOM-1) pad extents relative to origin so we orient antenna outward cleanly!
const comps = await eda.pcb_PrimitiveComponent.getAll();
const compByDes = {};
for (const c of (comps || [])) {
  const d = c.getState_Designator();
  if (d) compByDes[d] = c;
}

const u2Pins = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(compByDes.U2.getState_PrimitiveId());
const u2Cx = compByDes.U2.getState_X(), u2Cy = compByDes.U2.getState_Y();
const u2Info = {};
for (const p of (u2Pins || [])) {
  const n = String(p.getState_PadNumber());
  if (['1', '14', '20', '27', '40'].includes(n)) {
    u2Info[n] = [Number(((p.getState_X() - u2Cx) / MM).toFixed(1)), Number(((p.getState_Y() - u2Cy) / MM).toFixed(1))];
  }
}

// Helper to place component by mm offset from board center
const placedBoxes = { 1: [], 2: [] }; // [xMin, xMax, yMin, yMax] in mm
// Reserve 4 mounting holes on BOTH layers
for (const [dx, dy] of [[-42, -42], [42, -42], [42, 42], [-42, 42]]) {
  placedBoxes[1].push([dx - 3.5, dx + 3.5, dy - 3.5, dy + 3.5]);
  placedBoxes[2].push([dx - 3.5, dx + 3.5, dy - 3.5, dy + 3.5]);
}
// Reserve ESP32-S3 antenna keepout zone at TOP-LEFT edge (x: -36..-12, y: +39.5..+48) on BOTH layers!
placedBoxes[1].push([-36, -12, 39.5, 48]);
placedBoxes[2].push([-36, -12, 39.5, 48]);

// Create actual MULTI-layer PCB Keepout Region for ESP32-S3 antenna!
const oldRegs = await eda.pcb_PrimitiveRegion.getAll();
if (oldRegs && oldRegs.length) await eda.pcb_PrimitiveRegion.delete(oldRegs.map(r => r.getState_PrimitiveId()));
// Remember 'R' is [ 'R', topLeftX, topLeftY, width, height, rot, cr ] extending DOWNWARD from topLeftY
const antPoly = eda.pcb_MathPolygon.createPolygon(['R', CX - 35 * MM, CY + 48 * MM, 22 * MM, 7.5 * MM, 0, 0]);
await eda.pcb_PrimitiveRegion.create(12, antPoly, [2, 5, 6, 7], 'ESP32_ANT_KEEPOUT', 6, false);

// Explicit placement of all 59 main components: [des, layer(1=Top,2=Bot), xMm, yMm, rot, halfW, halfH, isTH]
const mainPlace = [
  // === TOP LAYER (Front Disguise: 3.5" Screen + Bezel Sensors + Subtle LEDs + Ergonomic Keys) ===
  ['J10', 1,   0, -33,   0, 6.5, 3.0, false], // 14P 3.5" LCD+Touch FPC
  ['U18', 1,   0,  37,   0, 2.5, 2.0, false], // BH1750 Ambient Light
  ['U14', 1, -24, -36,   0, 2.8, 3.0, false], // INMP441 Mic (front bottom-left aperture)
  ['SW2', 1,  12,  38,   0, 4.0, 3.0, false], // Top Snooze
  ['SW3', 1,  26,  38,   0, 4.0, 3.0, false], // Top Func
  ['SW1', 1,  44,   8,  90, 3.0, 3.5, false], // Side ONE-KEY AI WAKE BUTTON!
  ['EC1', 1,  41, -12,  90, 8.0, 7.5, true],  // Side EC11 Rotary Encoder (TH -> blocks both sides!)
  ['LED1', 1,  -6,  44,  0, 2.0, 1.8, false],
  ['LED2', 1,  12,  44,  0, 2.0, 1.8, false],
  ['LED3', 1,  28,  44,  0, 2.0, 1.8, false],
  ['LED4', 1,  44,  24, 90, 1.8, 2.0, false],
  ['LED5', 1,  28, -44,  0, 2.0, 1.8, false],
  ['LED6', 1,  10, -44,  0, 2.0, 1.8, false],
  ['LED7', 1, -10, -44,  0, 2.0, 1.8, false],
  ['LED8', 1, -28, -44,  0, 2.0, 1.8, false],

  // === BOTTOM LAYER (Hidden Core, RF, NFC, Ethernet, Power, Storage, Camera, Audio) ===
  ['U1',  2,   0,   0,   0, 12.2, 12.2, false], // STM32H743ZIT6 (21.6x21.6)
  ['Y1',  2, -16,   3,   0,  2.5,  2.2, false], // 25MHz HSE
  ['Y2',  2, -16,  -3,   0,  2.5,  1.8, false], // 32.768kHz LSE
  ['U3',  2,  17,   5,   0,  3.5,  5.0, false], // W25Q128 QSPI
  ['U4',  2, -17,  11,   0,  3.5,  4.0, false], // ATECC608B Crypto
  ['D3',  2,  16,  -2,   0,  1.8,  1.4, false], // Status LED
  ['J4',  2, -39,   2,  90,  6.5,  9.2, false], // TF-01A MicroSD (left edge)

  // ESP32-S3-WROOM-1-N16R8 at TOP-LEFT (pads centered around y=+30, antenna extends UP into +40..+47.5 keepout!)
  ['U2',  2, -24,  30,   0, 10.2, 10.2, false],
  ['J7',  2,  -5,  38,   0,  4.0,  3.0, false], // ESP32 Debug 4P

  // PN532 NFC + 27.12MHz + IPEX (upper center-right)
  ['U11', 2,   6,  25,   0,  4.2,  4.2, false],
  ['Y4',  2,   6,  17,   0,  2.5,  2.2, false],
  ['AE2', 2,  10,  40,   0,  2.5,  2.5, false],

  // CC1101 Sub-GHz + 26MHz + IPEX (top-right)
  ['U10', 2,  24,  32,   0,  3.2,  3.2, false],
  ['Y3',  2,  24,  24,   0,  2.5,  2.2, false],
  ['AE1', 2,  35,  36,   0,  2.5,  2.5, false],

  // OV2640 Camera 24P FPC (right-upper inner)
  ['J9',  2,  25,  14,   0,  9.0,  2.8, false],

  // LAN8720A + 50MHz Osc + H1102NLT + 10P Slim Eth (bottom-left)
  ['U12', 2, -22, -16,   0,  3.2,  3.2, false],
  ['Y5',  2, -15, -16,   0,  2.5,  2.2, false],
  ['T1',  2, -36, -18,   0,  6.0,  6.0, false],
  ['J8',  2, -34, -36,   0,  9.8,  2.8, false],

  // Dual USB-C + ESD + BQ24075 + Dual Buck + Boost + SY6280 + Battery (bottom center/right)
  ['J1',  2, -14, -44,   0,  5.5,  3.8, false], // USB-C #1 Device/Charge
  ['D1',  2, -14, -36,   0,  2.2,  2.2, false],
  ['J2',  2,   2, -44,   0,  5.5,  3.8, false], // USB-C #2 Host
  ['D2',  2,   2, -36,   0,  2.2,  2.2, false],
  ['U9',  2,  10, -36,   0,  2.2,  2.4, false], // SY6280 1A Host switch
  ['U5',  2,  -6, -26,   0,  2.8,  2.8, false], // BQ24075 Charger
  ['U7',  2, -18, -26,   0,  2.5,  2.2, false], // TLV62569 3V3_RF
  ['L2',  2, -12, -26,   0,  2.8,  2.8, false],
  ['U6',  2,   4, -24,   0,  2.5,  2.2, false], // TLV62569 3V3_SYS
  ['L1',  2,  10, -24,   0,  2.8,  2.8, false],
  ['U8',  2,  16, -24,   0,  2.2,  2.2, false], // TPS61022 5V_SW
  ['L3',  2,  22, -24,   0,  2.8,  2.8, false],
  ['J3',  2,  18, -42,   0,  4.5,  2.5, false], // PH2.0 1S Battery

  // Audio + Buzzer + LED Driver + RTC + Sensors + Debug
  ['U13', 2,  24, -32,   0,  2.8,  2.8, false], // MAX98357A Amp
  ['J11', 2,  34, -34,   0,  4.5,  2.5, false], // PH2.0 Speaker
  ['BZ1', 2,  24,  -8,   0,  4.8,  4.5, false], // MLT-7525 Buzzer
  ['Q1',  2,  24, -16,   0,  2.2,  2.2, false],
  ['U15', 2, -26,  14,   0,  2.4,  2.2, false], // 74AHCT1G125
  ['Q2',  2, -26,   9,   0,  2.2,  2.2, false], // SI2301
  ['Q3',  2, -26,   4,   0,  2.2,  2.2, false], // SI2302
  ['U16', 2, -24,  -6,   0,  3.2,  3.8, false], // DS3231MZ RTC
  ['BT1', 2, -36,  16,  90,  4.0, 10.0, false], // CR1220 Coin Cell (left-upper below U2)
  ['U17', 2,  42,  24,   0,  2.0,  2.0, false], // SHT40 Temp/Hum (thermally isolated right-upper!)
  ['U19', 2,  17,  -9,   0,  2.4,  2.2, false], // LSM6DS3 6-Axis IMU
  ['SW4', 2,  30, -42,   0,  4.0,  3.0, false], // Back Reset
  ['SW5', 2,  39, -42,   0,  4.0,  3.0, false], // Back Boot0
  ['J5',  2,  39,   4,  90,  2.8,  4.8, false], // 6P SWD
  ['J6',  2,  39,  14,  90,  2.8,  3.8, false], // 4P UART1
  ['J12', 2,  42, -26,  90,  2.8,  3.8, false], // 4P SSD1306 Debug OLED
];

const placedSet = new Set();
for (const [des, layer, xMm, yMm, rot, hw, hh, isTH] of mainPlace) {
  const c = compByDes[des];
  if (!c) continue;
  await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), {
    layer,
    x: CX + xMm * MM,
    y: CY + yMm * MM,
    rotation: rot
  });
  placedSet.add(des);
  placedBoxes[layer].push([xMm - hw, xMm + hw, yMm - hh, yMm + hh]);
  if (isTH) {
    const other = layer === 1 ? 2 : 1;
    placedBoxes[other].push([xMm - hw, xMm + hw, yMm - hh, yMm + hh]);
  }
}

// Compute net centroids from all already-placed main components so each passive lands RIGHT NEXT to its IC!
const allPads = await eda.pcb_PrimitivePad.getAll();
const netAnchors = {}; // net -> [sumX, sumY, count]
const compNets = {};   // des -> [net1, net2]
for (const c of (comps || [])) {
  const des = c.getState_Designator();
  if (!des) continue;
  const cp = await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.getState_PrimitiveId());
  const nets = [];
  for (const p of (cp || [])) {
    const net = p.getState_Net();
    if (!net) continue;
    nets.push(net);
    if (placedSet.has(des)) {
      if (!netAnchors[net]) netAnchors[net] = [0, 0, 0];
      netAnchors[net][0] += (p.getState_X() - CX) / MM;
      netAnchors[net][1] += (p.getState_Y() - CY) / MM;
      netAnchors[net][2] += 1;
    }
  }
  compNets[des] = nets;
}

const POWER_NETS = new Set(['GND', '3V3_SYS', '3V3_RF', '5V_SW', '5V_LED', 'VSYS', 'VBUS_IN', 'VBUS_HOST', 'VBAT_LI', 'VBAT_RTC', '3V3_ANA']);

// Build candidate slots on Bottom Layer (2) and overflow Top Layer (1) outside screen bezel / inside board
function overlaps(layer, x, y, hw, hh) {
  if (Math.abs(x) + hw > 45.5 || Math.abs(y) + hh > 45.5) return true;
  for (const [x1, x2, y1, y2] of placedBoxes[layer]) {
    if (x + hw > x1 && x - hw < x2 && y + hh > y1 && y - hh < y2) return true;
  }
  return false;
}

const slotGrid = [];
for (let gx = -43; gx <= 43; gx += 3.2) {
  for (let gy = -43; gy <= 43; gy += 2.6) {
    slotGrid.push([Number(gx.toFixed(1)), Number(gy.toFixed(1))]);
  }
}

// Place all remaining passives (R/C/L4..L9/FB1/D4) as close as possible to their signal net centroid!
let passivePlaced = 0, passiveFailed = 0;
const remaining = (comps || []).filter(c => {
  const d = c.getState_Designator();
  return d && !placedSet.has(d);
});
for (const c of remaining) {
  const des = c.getState_Designator();
  const nets = compNets[des] || [];
  let tx = 0, ty = 0, found = false;
  // Prefer signal net anchor over power net
  for (const n of nets) {
    if (!POWER_NETS.has(n) && netAnchors[n]) {
      tx = netAnchors[n][0] / netAnchors[n][2];
      ty = netAnchors[n][1] / netAnchors[n][2];
      found = true;
      break;
    }
  }
  if (!found) {
    // Power decoupling cap: group by designator range near its target IC
    const num = parseInt(des.replace(/\D/g, ''), 10) || 0;
    if (des.startsWith('C') && num <= 25) { tx = 0; ty = -28; }
    else if (des.startsWith('C') && num <= 45) { tx = 0; ty = 0; }
    else if (des.startsWith('C') && num <= 59) { tx = 24; ty = 32; }
    else if (des.startsWith('C') && num <= 72) { tx = 6; ty = 25; }
    else if (des.startsWith('C') && num <= 83) { tx = -22; ty = -18; }
    else if (des.startsWith('C') && num <= 101) { tx = 20; ty = -30; }
    else { tx = -22; ty = -4; }
  }
  // Pick closest collision-free slot on Bottom Layer (2), fallback Top Layer (1)
  const hw = des === 'C81' ? 2.4 : 1.55;
  const hh = des === 'C81' ? 1.6 : 1.25;
  let best = null, bestDist = 1e9, bestLayer = 2;
  for (const layer of [2, 1]) {
    for (const [sx, sy] of slotGrid) {
      if (overlaps(layer, sx, sy, hw, hh)) continue;
      const d2 = (sx - tx) * (sx - tx) + (sy - ty) * (sy - ty);
      if (d2 < bestDist) { bestDist = d2; best = [sx, sy]; bestLayer = layer; }
    }
    if (best) break;
  }
  if (best) {
    await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), {
      layer: bestLayer,
      x: CX + best[0] * MM,
      y: CY + best[1] * MM,
      rotation: 0
    });
    placedBoxes[bestLayer].push([best[0] - hw, best[0] + hw, best[1] - hh, best[1] + hh]);
    passivePlaced++;
  } else {
    passiveFailed++;
  }
}

await eda.pcb_Document.save();
return {
  set6,
  copperLayers,
  outlineCreated: !!outline,
  u2PinOffsetsMm: u2Info,
  mainCount: placedSet.size,
  passivePlaced,
  passiveFailed
};
