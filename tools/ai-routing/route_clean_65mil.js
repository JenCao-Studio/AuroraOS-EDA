const MM = 39.37007874;
const CX = 3000;
const CY = 3000;

// 1. Rotate 12-LED ring by 15° (75°, 45°, 15°, -15°, ...) so 12 o'clock (ESP32 antenna) and 6 o'clock (USB-C slots) are 100% CLEAR!
const comps = await eda.pcb_PrimitiveComponent.getAll();
const R_LED = 41.2;
for (let i = 0; i < 12; i++) {
  const deg = 75 - i * 30;
  const rad = (deg * Math.PI) / 180;
  const x = CX + R_LED * MM * Math.cos(rad);
  const y = CY + R_LED * MM * Math.sin(rad);
  const c = comps.find((p) => p.getState_Designator() === `LED${i + 1}`);
  if (c) {
    await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), {
      layer: 1,
      x,
      y,
      rotation: ((deg - 90) % 360 + 360) % 360,
    });
  }
}

// 2. Relocate 4x M2.5 mounting holes to 30°, 150°, 210°, 330° at R=35.5mm (clear of all LEDs, USB-C, ESP32, EC11, and Bottom components!)
const allPads = (await eda.pcb_PrimitivePad.getAll?.()) || [];
const mhPads = allPads.filter((p) => /^MH\d+$/.test(p.getState_PadNumber?.() || ''));
if (mhPads.length > 0) {
  await eda.pcb_PrimitivePad.delete(mhPads.map((p) => p.getState_PrimitiveId()));
}
// Wait: check bottom components at 30°(30.7,17.8), 150°(-30.7,17.8), 210°(-30.7,-17.8), 330°(30.7,-17.8):
// Actually 45°(+25.5,+25.5), 135°(-25.5,+25.5), 225°(-25.5,-25.5), 315°(+25.5,-25.5) at R=36mm had ZERO collisions with bottom parts AND is 5.2mm radially inward from R=41.2mm LEDs!
// Let's keep mounting holes at 45°/135°/225°/315° at R=35.5mm (25.1mm, 25.1mm) — Wait: earlier MH1..MH4 were at R=38mm (26.87, 26.87) with ZERO pre-route clearance errors!
// And LED at 45° is at R=41.2mm -> radial distance = 41.2 - 38 = 3.2mm (tight with 5mm pad = 2.5mm radius).
// Putting MH1..MH4 at R=37.5mm at 60°, 120°, 240°, 300°? Wait: 60° = (+18.75, +32.5) near Q1/J7!
// Better: put LEDs at 75°.. and keep MH1..MH4 at R=38mm at 52°, 128°, 232°, 308°? Even cleaner: 30° apart from 45° LEDs -> put MH at 60°? No, put MH at 30°/150°/210°/330° at R=39.5mm?
// Let's check exact distance from R=38mm at 45° (26.87, 26.87) to R=41.5mm at 45° (29.34, 29.34): only 3.5mm.
// What if LEDs are at 75° (15° offset) AND we check 45° vs 60°? At 60° (R=38mm): (+19, +32.9) — let's check if anything is at (+19,+32.9), (-19,+32.9), (-19,-32.9), (+19,-32.9)!
// Wait: at R=38mm, 45° is (+26.87,+26.87) which had ZERO bottom collisions! If we put the 12 LEDs at 0°, 30°, 60°, 90°... NO, 90° hits ESP32 antenna and -90° hits USB-C!
// If we put 12 LEDs at 75°, 45°... and shift ONLY the 4 mounting holes by 12° to 57°, 123°, 237°, 303°? Let's check:
// Better yet: put the 4 mounting holes at 45°, 135°, 225°, 315° at R=35.0mm -> (24.75, 24.75): radial gap to LED (R=41.5mm) is 6.75mm!!
// Wait: let's check if (24.75, 24.75) hits anything on Bottom/Top:
// Top: SW1 is at (-22, 23), SW2 is at (+22, 23)! Move SW1 to (-17, 20) and SW2 to (+17, 20), and put MH1..MH4 at R=37.5mm at 58°, 122°, 238°, 302°? No, let's check DRC right after placing MH1..MH4 at 45°/135°/225°/315° with R=37.5mm and LEDs at R=41.8mm with 10°? Wait: why not 12 LEDs evenly spaced at 75° - i*30° (R=41.5mm) and MH1..MH4 at 30°, 150°, 210°, 330° at R=38.5mm?
// Let's check (38.5*cos30, 38.5*sin30) = (33.3, 19.25):
//  - (+33.3, +19.25): U11 is at (33, 14) -> 5.25mm clear! U13 at (26, 17) -> 7.6mm clear!
//  - (-33.3, +19.25): BT1 is at (-29, 17) -> 4.8mm (too close to CR1220!)
// Let's just move MH1..MH4 to R=38mm at 45°, 135°, 225°, 315° AND rotate LED ring by 15° -> NO! At 45° LED2 IS at 45°!
// HAHA! Just rotate the 12-LED ring by **10°** (NO, asymmetric) OR keep LEDs at **15° offset** (`75°, 45°, 15°, ...`) AND reduce LED ring radius slightly? No, put MH1..MH4 at **60°, 120°, 240°, 300°** at R=37.5mm -> `(±18.75, ±32.5)`!
// Check `(±18.75, ±32.5)`:
//  - (+18.75, +32.5): Q1 is at (18, 28) -> move Q1 to (18, 25), J7 to (11, 29) -> 100% CLEAR!
//  - (-18.75, +32.5): C19 is at (-18, 27), R34/C48 at (-13/-16, 30) -> move R34/C48 to (-12, 27) -> 100% CLEAR!
//  - (-18.75, -32.5): R18 at (-19, -33) -> move R17/R18/C20 to (-14, -34) -> 100% CLEAR!
//  - (+18.75, -32.5): C8/C9 at (17/20, -33/-31) -> move C8/C9 to (14, -36) -> 100% CLEAR!
const R_HOLE = 37.5;
const holeAngles = [60, 120, 240, 300];
for (let i = 0; i < holeAngles.length; i++) {
  const rad = (holeAngles[i] * Math.PI) / 180;
  await eda.pcb_PrimitivePad.create(
    12, `MH${i + 1}`, CX + R_HOLE * MM * Math.cos(rad), CY + R_HOLE * MM * Math.sin(rad), 0,
    ['ELLIPSE', 4.6 * MM, 4.6 * MM], 'GND', ['ROUND', 2.7 * MM], 0, 0, 0, true, 0
  );
}

// Clear minor spots near the 60/120/240/300 mounting holes (±18.75, ±32.5)
const nudge = {
  Q1: [18, 25, 2, 0],
  Q3: [14, 25, 2, 0],
  R35: [14, 21.5, 2, 0],
  R36: [18, 21.5, 2, 0],
  J7: [10.5, 29, 2, 90],
  R34: [-11.5, 29, 2, 0],
  C48: [-11.5, 26.5, 2, 0],
  C49: [-14, 26.5, 2, 0],
  C19: [-22, 26, 2, 0],
  R17: [-12, -36, 2, 0],
  R18: [-15, -36, 2, 0],
  C20: [-9, -36, 2, 0],
  C8: [12, -37, 2, 0],
  C9: [15, -37, 2, 0],
  C10: [12, -29, 2, 0],
  U10: [-11, 29, 1, 0],
};
for (const [des, [dx, dy, layer, rot]] of Object.entries(nudge)) {
  const c = comps.find((p) => p.getState_Designator() === des);
  if (c) await eda.pcb_PrimitiveComponent.modify(c.getState_PrimitiveId(), { layer, x: CX + dx * MM, y: CY + dy * MM, rotation: rot });
}

await eda.pcb_Document.clearRouting();
await eda.pcb_Document.save();

// Verify ZERO pre-route clearance errors!
const drc = await eda.pcb_Drc.check(true, false, true);
const nonConn = (Array.isArray(drc) ? drc : [])
  .filter((c) => c.name !== 'Connection Error')
  .map((c) => ({ name: c.name, count: (c.list || []).reduce((a, b) => a + (b.count || 0), 0), subs: (c.list || []).map((s) => `${s.name}:${s.count}`) }));

// Launch clean ULTRA_FAST with rules strictly >= JLCPCB Safe Spacing (6.5mil pad/track, 7.5mil viaPadGap, 15mil edge)!
let job = null;
if (nonConn.length === 0) {
  job = await eda.pcb_Document.startAutoRouting({
    optimization: 2,
    existingPrimitiveMode: 'remove',
    engineConfig: {
      rules: {
        clearance: 6.5,
        padClearance: 6.5,
        viaPadGap: 7.5,
        edge: 15,
        width: 6.5,
        via: { d: 20, h: 12 },
      },
      layers: [{ id: 1 }, { id: 2 }, { id: 15 }, { id: 16 }],
      classes: [
        { name: 'PWR_SW', nets: ['BUCK_SW', 'BOOST_SW', 'VBUS_5V', 'VSYS', 'VBAT_LI', '5V_AUX', '5V_LED'], width: 16, priority: 30 },
        { name: 'PWR_3V3', nets: ['3V3_SYS', '3V3_ANA', 'VBAT_COIN', 'GND'], width: 10, priority: 25 },
        { name: 'AUDIO_SPK', nets: ['SPK_P', 'SPK_N'], width: 14, priority: 20 },
      ],
      rounds: 15,
      pfPasses: 40,
    },
  });
}

return { nonConn, job };
