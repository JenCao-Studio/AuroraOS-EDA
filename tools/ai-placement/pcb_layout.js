const MM = 39.37007874;
const CX = 3000;
const CY = 3000;
const pt = (dxMm, dyMm) => ({ x: CX + dxMm * MM, y: CY + dyMm * MM });

// 1. Deduplicate board outline polylines (keep only 1 circle on layer 11) and MH pads (keep 4)
const allPolys = (await eda.pcb_PrimitivePolyline.getAll?.()) || [];
const outlinePolys = allPolys.filter((p) => p.getState_Layer?.() === 11);
if (outlinePolys.length > 1) {
  const toDel = outlinePolys.slice(1).map((p) => p.getState_PrimitiveId());
  await eda.pcb_PrimitivePolyline.delete(toDel);
}

const allPads = (await eda.pcb_PrimitivePad.getAll?.()) || [];
const mhPads = allPads.filter((p) => /^MH\d+$/.test(p.getState_PadNumber?.() || ''));
const seenMh = new Set();
const dupMh = [];
for (const p of mhPads) {
  const num = p.getState_PadNumber();
  if (seenMh.has(num)) dupMh.push(p.getState_PrimitiveId());
  else seenMh.add(num);
}
if (dupMh.length > 0) await eda.pcb_PrimitivePad.delete(dupMh);

// 2. Create ESP32-C3 Antenna Keepout Region on MULTI (12) with valid rule types [2, 5, 6, 7, 8]
const keepPoly = eda.pcb_MathPolygon.createPolygon(['R', CX - 9 * MM, CY + 36 * MM, 18 * MM, 9 * MM, 0, 0]);
const keepout = await eda.pcb_PrimitiveRegion.create(12, keepPoly, [2, 5, 6, 7, 8], 'ESP32_ANT_KEEPOUT', 10, false);

// 3. Create Inner1 (15) GND solid plane and Inner2 (16) 3V3_SYS solid plane (R = 44.2mm, 0.8mm pullback)
const planePoly = eda.pcb_MathPolygon.createPolygon(['CIRCLE', CX, CY, 44.2 * MM]);
const pourGnd = await eda.pcb_PrimitivePour.create('GND', 15, planePoly, 'solid', false, 'INNER1_GND', 1, 10, false);
const pour3v3 = await eda.pcb_PrimitivePour.create('3V3_SYS', 16, planePoly, 'solid', false, 'INNER2_3V3', 1, 10, false);

// 4. Precision Dual-Side Ø90mm Floorplan (TOP=1, BOTTOM=2)
// Format: [dxMm, dyMm, layer, rotation]
const layout = {
  // ===== TOP LAYER (USER-FACING FRONT: LED RING, LCD FPC, ALS, MIC, ENCODER, FRONT BUTTONS) =====
  J2: [0, -24, 1, 0],         // 12P FPC Round IPS LCD + Touch
  R28: [-9, -28, 1, 0],
  R29: [-5, -28, 1, 0],
  R30: [-1, -28, 1, 0],
  C43: [4, -28, 1, 0],
  C44: [8, -28, 1, 0],

  U10: [-13, 27, 1, 0],       // BH1750 Ambient Light Sensor (front facing)
  U9: [-18, -20, 1, 0],       // INMP441 MEMS Mic (front facing)
  R26: [-23, -22, 1, 0],
  C42: [-23, -18, 1, 0],

  EC1: [33, 0, 1, 0],         // EC11 Rotary Encoder (3 o'clock edge)
  R38: [24, 4, 1, 0],
  C56: [24, 1.5, 1, 0],
  R39: [24, -1.5, 1, 0],
  C57: [24, -4, 1, 0],
  R40: [20, 3, 1, 0],
  C58: [20, -3, 1, 0],

  SW1: [-22, 23, 1, 45],      // Snooze Button (10:30)
  R41: [-17, 20, 1, 0],
  C59: [-17, 17, 1, 0],

  SW2: [22, 23, 1, -45],      // Function Button (1:30)
  R42: [17, 20, 1, 0],
  C60: [17, 17, 1, 0],

  // LED Ring bypass caps on TOP inside Ø72mm
  C50: [24, 27, 1, 0],
  C55: [29, 22, 1, 0],
  C51: [34, 14, 1, 0],
  C52: [34, -14, 1, 0],
  C53: [-34, -14, 1, 0],
  C54: [-34, 14, 1, 0],

  // ===== BOTTOM LAYER: CORE MCU + CRYSTALS + FLASH (DEAD CENTER) =====
  U1: [0, 0, 2, 0],           // STM32H750VBT6 LQFP100
  Y1: [-13, 4, 2, 0],         // 25MHz HSE
  C23: [-13, 0.5, 2, 0],
  C24: [-13, 7.5, 2, 0],
  Y2: [-13, 12, 2, 0],        // 32.768kHz LSE
  C25: [-16, 11, 2, 0],
  C26: [-16, 13.5, 2, 0],

  // MCU VCAP1/2 + VDD/VDDA Decoupling ring hugging U1
  C21: [-9.5, -6, 2, 0],      // VCAP1 2.2uF
  C22: [9.5, 6, 2, 0],        // VCAP2 2.2uF
  C28: [-9.5, 10, 2, 0],
  C29: [-9.5, -1, 2, 0],
  C30: [-9.5, -10, 2, 0],
  C31: [9.5, 10, 2, 0],
  C32: [9.5, -1, 2, 0],
  C33: [9.5, -10, 2, 0],
  C34: [-5, -11, 2, 0],
  C35: [-2, -11, 2, 0],

  // QSPI Flash hugging right-top of U1
  U3: [15, 7, 2, 0],          // W25Q128JVSIQ
  R21: [15, 12, 2, 0],
  C36: [19, 12, 2, 0],

  // Reset & Boot Buttons + pull resistors
  SW4: [14, 18, 2, 0],        // NRST
  R20: [10, 18, 2, 0],
  C27: [10, 15.5, 2, 0],
  SW3: [20, 18, 2, 0],        // BOOT0
  R19: [20, 14, 2, 0],

  // SWD + UART Debug Headers (3 o'clock inner)
  J5: [24, -1, 2, 90],        // 6P SWD
  J6: [17, -14, 2, 0],        // 4P Console UART

  // ===== BOTTOM LAYER: 12 O'CLOCK WIRELESS ZONE (ESP32-C3) =====
  U2: [0, 31, 2, 0],          // ESP32-C3-MINI-1 (antenna at top edge keepout)
  C37: [-6, 19, 2, 0],
  C38: [-3, 19, 2, 0],
  R22: [0, 19, 2, 0],
  C39: [3, 19, 2, 0],
  R23: [6, 19, 2, 0],
  R24: [9, 19, 2, 0],
  J7: [14, 27, 2, 90],        // 4P ESP USB/Flash Header

  // ===== BOTTOM LAYER: 6 O'CLOCK POWER ZONE =====
  J1: [0, -40, 2, 0],         // USB-C edge entry at 6 o'clock
  R1: [-6, -34, 2, 0],
  R2: [6, -34, 2, 0],
  D1: [0, -32, 2, 0],         // USBLC6-2SC6 ESD

  // BQ24075 Charger (6-7 o'clock)
  U5: [-13, -26, 2, 0],
  C1: [-9, -31, 2, 0],
  C2: [-12, -31, 2, 0],
  C3: [-9, -21, 2, 0],
  C4: [-12, -21, 2, 0],
  C5: [-17, -21, 2, 0],
  R3: [-18, -25, 2, 0],
  R4: [-18, -27.5, 2, 0],
  R5: [-18, -30, 2, 0],
  R6: [-15, -32, 2, 0],
  R7: [-11, -34, 2, 0],
  R8: [-8, -24, 2, 0],
  R9: [-8, -27, 2, 0],
  J3: [-26, -24, 2, 45],      // PH2.0 Li-ion Battery
  R17: [-22, -31, 2, 0],      // VBAT ADC divider
  R18: [-19, -33, 2, 0],
  C20: [-16, -35, 2, 0],

  // TLV62569 3.3V/2A Buck + 3V3_ANA Filter (5-6 o'clock)
  U6: [12, -26, 2, 0],
  L1: [12, -32, 2, 0],        // 2.2uH
  C6: [7, -24, 2, 0],
  C7: [7, -27, 2, 0],
  C8: [17, -33, 2, 0],
  C9: [20, -31, 2, 0],
  C10: [17, -29, 2, 0],
  R11: [8, -21, 2, 0],
  R12: [12, -21, 2, 0],
  C11: [15, -21, 2, 0],
  R13: [18, -21, 2, 0],
  FB1: [5, -18, 2, 0],        // 600R Bead -> 3V3_ANA
  C12: [1, -18, 2, 0],
  C13: [-2, -18, 2, 0],

  // TPS61022 5.0V/2A Boost (4-5 o'clock)
  U7: [26, -18, 2, 0],
  L2: [26, -24, 2, 0],        // 1.0uH
  C14: [21, -24, 2, 0],
  C15: [21, -21, 2, 0],
  C16: [31, -21, 2, 0],
  C17: [32, -17, 2, 0],
  C18: [30, -14, 2, 0],
  R14: [22, -15, 2, 0],
  R15: [26, -13, 2, 0],
  R16: [29, -11, 2, 0],

  // ===== BOTTOM LAYER: 9 O'CLOCK AUDIO & RTC ZONE =====
  U8: [-24, 4, 2, 0],         // MAX98357A 3W Amp
  R25: [-20, 0, 2, 0],
  C40: [-20, 7, 2, 0],
  C41: [-20, 4, 2, 0],
  J4: [-35, 8, 2, 90],        // PH2.0 Speaker Connector

  BZ1: [-26, -10, 2, 0],      // MLT-7525 Backup Buzzer
  Q2: [-18, -10, 2, 0],
  R27: [-15, -13, 2, 0],
  D2: [-18, -14, 2, 0],

  U4: [-16, 20, 2, 0],        // DS3231MZ RTC
  R33: [-12, 20, 2, 0],
  C45: [-12, 23, 2, 0],
  BT1: [-27, 21, 2, 0],       // CR1220 Coin Cell Holder
  C19: [-20, 27, 2, 0],

  // BH1750 passives on bottom directly under U10
  R34: [-13, 30, 2, 0],
  C48: [-16, 30, 2, 0],
  C49: [-16, 27, 2, 0],

  // ===== BOTTOM LAYER: 2-3 O'CLOCK SENSORS & LED DRIVER =====
  U11: [32, 13, 2, 0],        // SHT40 Temp/Humidity (thermally isolated!)
  C47: [28, 13, 2, 0],

  U12: [15, -7, 2, 0],        // LSM6DS3TR-C 6-axis IMU
  C46: [11, -7, 2, 0],
  R31: [11, -11, 2, 0],       // I2C1 pull-ups
  R32: [14, -11, 2, 0],

  U13: [25, 22, 2, 0],        // 74AHCT1G125 Level Shifter
  R37: [29, 20, 2, 0],        // 330R LED data series
  Q1: [24, 27, 2, 0],         // SI2301 LED power gate
  Q3: [20, 27, 2, 0],         // SI2302 gate driver
  R35: [18, 24, 2, 0],
  R36: [21, 24, 2, 0],
};

// 12x WS2812B-2020 evenly spaced every 30° on Ø82mm circle (R = 41mm) on TOP layer!
const R_LED = 41;
for (let i = 0; i < 12; i++) {
  const deg = 90 - i * 30; // 12 o'clock clockwise: 90, 60, 30, 0, -30...
  const rad = (deg * Math.PI) / 180;
  const dx = R_LED * Math.cos(rad);
  const dy = R_LED * Math.sin(rad);
  layout[`LED${i + 1}`] = [dx, dy, 1, ((deg - 90) % 360 + 360) % 360];
}

const comps = await eda.pcb_PrimitiveComponent.getAll();
const placed = [];
const unmapped = [];

for (const c of comps || []) {
  const des = c.getState_Designator();
  const id = c.getState_PrimitiveId();
  const spec = layout[des];
  if (!spec) {
    unmapped.push(des);
    continue;
  }
  const [dx, dy, layer, rot] = spec;
  const { x, y } = pt(dx, dy);
  await eda.pcb_PrimitiveComponent.modify(id, { layer, x, y, rotation: rot });
  placed.push(des);
}

await eda.pcb_Document.zoomToBoardOutline();
await eda.pcb_Document.save();

return {
  keepoutId: keepout?.getState_PrimitiveId?.(),
  pourGndId: pourGnd?.getState_PrimitiveId?.(),
  pour3v3Id: pour3v3?.getState_PrimitiveId?.(),
  placedCount: placed.length,
  totalComps: (comps || []).length,
  unmapped,
};
