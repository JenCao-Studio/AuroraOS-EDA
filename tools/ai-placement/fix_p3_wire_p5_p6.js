const LIB = '0819f05c4eef4c71ace90d822a990e87';
const P = {
  R10K:   { uuid: 'b948db94476e4027ac8953235755ec96', libraryUuid: LIB },
  R4K7:   { uuid: '0f0661658cdd4f45888ea39caf7e9650', libraryUuid: LIB },
  R1K:    { uuid: '18db11499a04403ba8c98e2f7a687fbc', libraryUuid: LIB },
  R100R:  { uuid: '5303080f43d74b41ae76fc5142aa97e5', libraryUuid: LIB },
  R330R:  { uuid: '7c80abced0d649bab9903f9c239fa540', libraryUuid: LIB },
  R56K:   { uuid: '5b160a02740a4a05b51e666ce1090eeb', libraryUuid: LIB },
  R100K:  { uuid: '40ff282b3d594c33b798d1707d8406cb', libraryUuid: LIB },
  C100N:  { uuid: 'ac7072e4a0764739a31216c96ed3c9cc', libraryUuid: LIB },
  C10N:   { uuid: '03a827702a5d447dbe9d3571f0aad427', libraryUuid: LIB },
  C1N:    { uuid: 'f7218f4330f6417aa864e05da749dbcb', libraryUuid: LIB },
  C1U:    { uuid: 'f4744ff7405a46a48e360c2c6fadeca3', libraryUuid: LIB },
  C4U7:   { uuid: '987f80ff894645ac9ea0899fccfa76c8', libraryUuid: LIB },
  C10U:   { uuid: '80646d555bcf4558bdde69f7f0e5dc8d', libraryUuid: LIB },
  C22U:   { uuid: '159c3da60be9490abf4e97599788a0d5', libraryUuid: LIB },
  C22P:   { uuid: 'ad1b2fdc99ef4ce998dd40fce460c2d4', libraryUuid: LIB },
  C100P:  { uuid: 'c52f6dce9a2242039357ababc1e5f2aa', libraryUuid: LIB },
  C3P3:   { uuid: 'c9407231866c4763a4829bad12633fd5', libraryUuid: LIB },
  C1P5:   { uuid: '0b1f83e4b60641bdb1242dcf97dc983b', libraryUuid: LIB },
  C68P:   { uuid: '62247d746bfc46a3b942ee0b7d88bac0', libraryUuid: LIB },
  C180P:  { uuid: 'da7bcf618fe64dfa894a6fe2735623c2', libraryUuid: LIB },
  L18N:   { uuid: 'a6c42a945ee14a7ca73aa60c1035426a', libraryUuid: LIB },
  L12N:   { uuid: '4458ac9b1879469d9c7b366673354a11', libraryUuid: LIB },
  L27N:   { uuid: '3ccb2e1f13db49fe95ac47473adf9c6e', libraryUuid: LIB },
  L560N:  { uuid: 'c81218a6f67d437b828e4cd0dc6e78cd', libraryUuid: LIB },
  D5819:  { uuid: 'e4502005a81c436b9ed71bb411a8ec22', libraryUuid: LIB },
};

const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const pageMap = {};
for (const p of sch.page) pageMap[p.name] = p.uuid;

function dirOf(rot) {
  const r = ((Math.round(rot) % 360) + 360) % 360;
  if (r === 0) return [1, 0];
  if (r === 180) return [-1, 0];
  if (r === 90) return [0, 1];
  return [0, -1];
}

async function getWiredPoints() {
  const wires = await eda.sch_PrimitiveWire.getAll();
  const pts = new Set();
  for (const w of (wires || [])) {
    const line = w.getState_Line();
    const flat = Array.isArray(line[0]) ? line.flat() : line;
    for (let i = 0; i < flat.length; i += 2) {
      pts.add(`${flat[i]},${flat[i+1]}`);
    }
  }
  return pts;
}

async function wireCompOnly(pid, pinMap, wiredPts, stubLen = 20) {
  const pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid);
  const errs = [];
  for (const pin of (pins || [])) {
    const num = String(pin.getState_PinNumber());
    const net = pinMap[num];
    if (!net || net === 'NC') continue;
    const px = pin.getState_X(), py = pin.getState_Y();
    if (wiredPts.has(`${px},${py}`)) continue;
    const [dx, dy] = dirOf(pin.getState_Rotation());
    try {
      await eda.sch_PrimitiveWire.create([px, py, px + dx * stubLen, py + dy * stubLen], net);
      wiredPts.add(`${px},${py}`);
    } catch (e) { errs.push(`${num}->${net}: ${e.message || e}`); }
  }
  return errs;
}

async function placeAndWire2Pin(existing, list, startX, startY, cols = 5) {
  const errs = [];
  for (let i = 0; i < list.length; i++) {
    const [des, devKey, n1, n2] = list[i];
    if (existing[des]) continue;
    const x = startX + (i % cols) * 140;
    const y = startY - Math.floor(i / cols) * 60;
    try {
      const comp = await eda.sch_PrimitiveComponent.create(P[devKey], x, y, undefined, 0, false, true, true);
      const pid = comp.getState_PrimitiveId();
      await eda.sch_PrimitiveComponent.modify(pid, { designator: des });
      const pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid);
      for (const pin of (pins || [])) {
        const num = String(pin.getState_PinNumber());
        const nm = String(pin.getState_PinName() || '');
        const isFirst = (num === '1' || nm === 'K' || nm === '1');
        const net = isFirst ? n1 : n2;
        const px = pin.getState_X(), py = pin.getState_Y();
        const [dx, dy] = dirOf(pin.getState_Rotation());
        await eda.sch_PrimitiveWire.create([px, py, px + dx * 20, py + dy * 20], net);
      }
    } catch (e) { errs.push(`${des}: ${e.message || e}`); }
  }
  return errs;
}

const report = {};

// ==================== FIX PAGE 3: P3_AI_Wireless ====================
await eda.dmt_EditorControl.openDocument(pageMap['P3_AI_Wireless']);
const p3Comps = {};
for (const c of (await eda.sch_PrimitiveComponent.getAll())) {
  const d = c.getState_Designator();
  if (d) p3Comps[d] = c.getState_PrimitiveId();
}
const p3Pts = await getWiredPoints();
const p3Errs = [];
const u2Map = {
  '1':'GND', '2':'3V3_RF', '3':'ESP_EN',
  '10':'ESP_UART_RX', '11':'ESP_UART_TX', '13':'ESP_UART_RTS', '14':'ESP_UART_CTS',
  '18':'ESP_SPI_CS', '19':'ESP_SPI_MOSI', '20':'ESP_SPI_SCK', '21':'ESP_SPI_MISO', '22':'ESP_AI_RDY',
  '27':'ESP_BOOT', '36':'ESP_DBG_RX', '37':'ESP_DBG_TX', '40':'GND', '41':'GND'
};
const u10Map = {
  '1':'RF_SPI_SCK', '2':'RF_SPI_MISO', '3':'RF_GDO2', '4':'3V3_RF', '5':'CC_DCOUPL',
  '6':'RF_GDO0', '7':'RF_SPI_CS', '8':'RF_X1', '9':'3V3_RF', '10':'RF_X2',
  '11':'3V3_RF', '12':'RF_P', '13':'RF_N', '14':'3V3_RF', '15':'3V3_RF',
  '16':'GND', '17':'CC_RBIAS', '18':'3V3_RF', '19':'GND', '20':'RF_SPI_MOSI', '21':'GND'
};
const u11Map = {
  '1':'GND', '3':'GND', '4':'NFC_TX1', '5':'3V3_RF', '6':'NFC_TX2', '7':'GND',
  '8':'3V3_RF', '9':'NFC_VMID', '10':'NFC_RX', '11':'GND',
  '14':'NFC_X1', '15':'NFC_X2', '16':'GND', '17':'3V3_RF', '18':'GND',
  '23':'3V3_RF', '25':'NFC_IRQ',
  '27':'NFC_SPI_CS', '28':'NFC_SPI_MOSI', '29':'NFC_SPI_MISO', '30':'NFC_SPI_SCK',
  '37':'NFC_SVDD', '38':'NFC_RST', '39':'3V3_RF', '40':'3V3_RF', '41':'GND'
};
p3Errs.push(...await wireCompOnly(p3Comps.U2, u2Map, p3Pts, 20));
p3Errs.push(...await wireCompOnly(p3Comps.J7, { '1':'3V3_RF', '2':'ESP_DBG_TX', '3':'ESP_DBG_RX', '4':'GND', '5':'GND', '6':'GND' }, p3Pts, 20));
p3Errs.push(...await wireCompOnly(p3Comps.U10, u10Map, p3Pts, 20));
p3Errs.push(...await wireCompOnly(p3Comps.Y3, { '1':'RF_X1', '3':'RF_X2', '2':'GND', '4':'GND' }, p3Pts, 20));
p3Errs.push(...await wireCompOnly(p3Comps.AE1, { '1':'RF_ANT', '2':'GND', '3':'GND', '4':'GND' }, p3Pts, 20));
p3Errs.push(...await wireCompOnly(p3Comps.U11, u11Map, p3Pts, 20));
p3Errs.push(...await wireCompOnly(p3Comps.Y4, { '1':'NFC_X1', '3':'NFC_X2', '2':'GND', '4':'GND' }, p3Pts, 20));
p3Errs.push(...await wireCompOnly(p3Comps.AE2, { '1':'NFC_ANT', '2':'GND', '3':'GND', '4':'GND' }, p3Pts, 20));

const p3Passives = [
  ['R37','R10K','3V3_RF','ESP_EN'],   ['R38','R10K','3V3_RF','ESP_BOOT'],
  ['R39','R10K','3V3_RF','RF_SPI_CS'],['R40','R56K','CC_RBIAS','GND'],
  ['R41','R10K','3V3_RF','NFC_RST'],  ['R42','R1K','NFC_EMC1','NFC_RX'],
  ['C46','C22U','3V3_RF','GND'],      ['C47','C100N','3V3_RF','GND'],
  ['C48','C1U','ESP_EN','GND'],       ['C49','C100N','3V3_RF','GND'],
  ['C50','C100N','3V3_RF','GND'],     ['C51','C100N','3V3_RF','GND'],
  ['C52','C1U','3V3_RF','GND'],       ['C53','C100N','CC_DCOUPL','GND'],
  ['C54','C22P','RF_X1','GND'],       ['C55','C22P','RF_X2','GND'],
  ['L4','L18N','RF_P','RF_BAL_P'],    ['L5','L18N','RF_N','RF_BAL_N'],
  ['C56','C3P3','RF_BAL_P','RF_BAL_N'],['C57','C1P5','RF_BAL_N','GND'],
  ['L6','L12N','RF_BAL_P','RF_MATCH'],['L7','L27N','RF_BAL_N','RF_MATCH'],
  ['C58','C100P','RF_MATCH','RF_ANT'],['C59','C3P3','RF_MATCH','GND'],
  ['C60','C100N','3V3_RF','GND'],     ['C61','C100N','3V3_RF','GND'],
  ['C62','C100N','3V3_RF','GND'],     ['C63','C4U7','3V3_RF','GND'],
  ['C64','C1U','NFC_SVDD','GND'],     ['C65','C100N','NFC_VMID','GND'],
  ['C66','C22P','NFC_X1','GND'],      ['C67','C22P','NFC_X2','GND'],
  ['L8','L560N','NFC_TX1','NFC_EMC1'],['L9','L560N','NFC_TX2','NFC_EMC2'],
  ['C68','C180P','NFC_EMC1','GND'],   ['C69','C68P','NFC_EMC1','NFC_ANT'],
  ['C70','C180P','NFC_EMC2','GND'],   ['C71','C68P','NFC_EMC2','GND'],
  ['C72','C1N','NFC_RX','GND'],
];
p3Errs.push(...await placeAndWire2Pin(p3Comps, p3Passives, 1220, 720, 5));
await eda.sch_Document.save();
report.P3_AI_Wireless = { errCount: p3Errs.length, errs: p3Errs.slice(0, 10) };

// ==================== PAGE 5: P5_Display_UI_Audio ====================
await eda.dmt_EditorControl.openDocument(pageMap['P5_Display_UI_Audio']);
const p5Comps = {};
for (const c of (await eda.sch_PrimitiveComponent.getAll())) {
  const d = c.getState_Designator();
  if (d) p5Comps[d] = c.getState_PrimitiveId();
}
const p5Pts = await getWiredPoints();
const p5Errs = [];
const p5Maps = {
  J10: { '1':'3V3_SYS', '2':'GND', '3':'LCD_SCK', '4':'LCD_MOSI', '5':'LCD_MISO', '6':'LCD_CS', '7':'LCD_DC', '8':'LCD_RST', '9':'LCD_BL_PWM', '10':'TP_SCL', '11':'TP_SDA', '12':'TP_INT', '13':'TP_RST', '14':'GND', '15':'GND', '16':'GND' },
  U13: { '1':'SPK_DIN', '2':'SPK_GAIN', '3':'GND', '4':'SPK_SD_MODE', '7':'5V_SW', '8':'5V_SW', '9':'SPK_P', '10':'SPK_N', '11':'GND', '14':'SPK_LRCLK', '15':'GND', '16':'SPK_BCLK', '17':'GND' },
  J11: { '1':'SPK_P', '2':'SPK_N', '3':'GND', '4':'GND' },
  U14: { '1':'MIC_SCK', '2':'MIC_SD', '3':'MIC_WS', '4':'GND', '5':'GND', '6':'GND', '7':'3V3_SYS', '8':'3V3_SYS', '9':'GND' },
  BZ1: { '1':'3V3_SYS', '2':'BZ_DRAIN' },
  Q1:  { '1':'BZ_GATE', '2':'GND', '3':'BZ_DRAIN' },
  U15: { '1':'GND', '2':'LED_DATA', '3':'GND', '4':'LED_DIN_5V', '5':'5V_LED' },
  Q2:  { '1':'LED_PGATE', '2':'5V_SW', '3':'5V_LED' },
  Q3:  { '1':'LED_PWR_EN', '2':'GND', '3':'LED_PGATE' },
  EC1: { A:'EC1_A', B:'EC1_B', C:'GND', D:'EC1_SW', E:'GND', '6':'GND', '7':'GND' },
  SW1: { '1':'KEY_AI_WAKE', '2':'GND' },
  SW2: { '1':'KEY_SNOOZE', '2':'KEY_SNOOZE', '3':'GND', '4':'GND' },
  SW3: { '1':'KEY_FUNC', '2':'KEY_FUNC', '3':'GND', '4':'GND' },
  SW4: { '1':'MCU_NRST', '2':'MCU_NRST', '3':'GND', '4':'GND' },
  SW5: { '1':'MCU_BOOT0', '2':'MCU_BOOT0', '3':'3V3_SYS', '4':'3V3_SYS' },
  LED1: { '3':'LED_D1', '1':'LED_D2', '4':'5V_LED', '2':'GND' },
  LED2: { '3':'LED_D2', '1':'LED_D3', '4':'5V_LED', '2':'GND' },
  LED3: { '3':'LED_D3', '1':'LED_D4', '4':'5V_LED', '2':'GND' },
  LED4: { '3':'LED_D4', '1':'LED_D5', '4':'5V_LED', '2':'GND' },
  LED5: { '3':'LED_D5', '1':'LED_D6', '4':'5V_LED', '2':'GND' },
  LED6: { '3':'LED_D6', '1':'LED_D7', '4':'5V_LED', '2':'GND' },
  LED7: { '3':'LED_D7', '1':'LED_D8', '4':'5V_LED', '2':'GND' },
  LED8: { '3':'LED_D8', '4':'5V_LED', '2':'GND' },
};
for (const [des, m] of Object.entries(p5Maps)) {
  p5Errs.push(...await wireCompOnly(p5Comps[des], m, p5Pts, 15));
}
const p5Passives = [
  ['R57','R4K7','3V3_SYS','TP_SCL'],    ['R58','R4K7','3V3_SYS','TP_SDA'],
  ['R59','R10K','3V3_SYS','TP_INT'],    ['R60','R10K','3V3_SYS','LCD_CS'],
  ['R61','R10K','LCD_BL_PWM','GND'],    ['R62','R100K','SPK_GAIN','GND'],
  ['R63','R10K','SPK_SD_MODE','GND'],   ['R64','R100K','MIC_SD','GND'],
  ['R65','R100R','BUZZER_PWM','BZ_GATE'],['R66','R10K','BZ_GATE','GND'],
  ['D4','D5819','3V3_SYS','BZ_DRAIN'],  ['R67','R10K','LED_PWR_EN','GND'],
  ['R68','R10K','5V_SW','LED_PGATE'],   ['R69','R330R','LED_DIN_5V','LED_D1'],
  ['R70','R10K','3V3_SYS','KEY_AI_WAKE'],['R71','R10K','3V3_SYS','KEY_SNOOZE'],
  ['R72','R10K','3V3_SYS','KEY_FUNC'],  ['R73','R10K','3V3_SYS','EC1_A'],
  ['R74','R10K','3V3_SYS','EC1_B'],     ['R75','R10K','3V3_SYS','EC1_SW'],
  ['C84','C10U','3V3_SYS','GND'],       ['C85','C100N','3V3_SYS','GND'],
  ['C86','C10U','5V_SW','GND'],         ['C87','C100N','5V_SW','GND'],
  ['C88','C100N','3V3_SYS','GND'],      ['C89','C10U','5V_LED','GND'],
  ['C90','C100N','5V_LED','GND'],       ['C91','C100N','5V_LED','GND'],
  ['C92','C100N','5V_LED','GND'],       ['C93','C100N','5V_LED','GND'],
  ['C94','C100N','5V_LED','GND'],       ['C95','C100N','5V_LED','GND'],
  ['C96','C100N','KEY_AI_WAKE','GND'],  ['C97','C100N','KEY_SNOOZE','GND'],
  ['C98','C100N','KEY_FUNC','GND'],     ['C99','C10N','EC1_A','GND'],
  ['C100','C10N','EC1_B','GND'],        ['C101','C100N','EC1_SW','GND'],
];
p5Errs.push(...await placeAndWire2Pin(p5Comps, p5Passives, 1180, 720, 5));
await eda.sch_Document.save();
report.P5_Display_UI_Audio = { errCount: p5Errs.length, errs: p5Errs.slice(0, 10) };

// ==================== PAGE 6: P6_RTC_Sensors ====================
await eda.dmt_EditorControl.openDocument(pageMap['P6_RTC_Sensors']);
const p6Comps = {};
for (const c of (await eda.sch_PrimitiveComponent.getAll())) {
  const d = c.getState_Designator();
  if (d) p6Comps[d] = c.getState_PrimitiveId();
}
const p6Pts = await getWiredPoints();
const p6Errs = [];
const p6Maps = {
  U16: { '2':'3V3_SYS', '3':'RTC_INT', '5':'GND', '6':'VBAT_RTC', '7':'I2C1_SDA', '8':'I2C1_SCL' },
  BT1: { '1':'VBAT_RTC', '2':'GND' },
  U17: { '1':'I2C1_SDA', '2':'I2C1_SCL', '3':'3V3_SYS', '4':'GND', '5':'GND' },
  U18: { '1':'3V3_SYS', '2':'GND', '3':'GND', '4':'I2C1_SDA', '5':'BH_DVI', '6':'I2C1_SCL', '7':'GND' },
  U19: { '1':'GND', '2':'GND', '3':'GND', '4':'IMU_INT1', '5':'3V3_SYS', '6':'GND', '7':'GND', '8':'3V3_SYS', '12':'3V3_SYS', '13':'I2C1_SCL', '14':'I2C1_SDA' },
  J12: { '1':'GND', '2':'3V3_SYS', '3':'I2C1_SCL', '4':'I2C1_SDA', '5':'GND', '6':'GND' },
};
for (const [des, m] of Object.entries(p6Maps)) {
  p6Errs.push(...await wireCompOnly(p6Comps[des], m, p6Pts, 20));
}
const p6Passives = [
  ['R76','R10K','3V3_SYS','RTC_INT'],  ['R77','R1K','3V3_SYS','BH_DVI'],
  ['R78','R4K7','3V3_SYS','I2C1_SCL'], ['R79','R4K7','3V3_SYS','I2C1_SDA'],
  ['C102','C100N','3V3_SYS','GND'],    ['C103','C100N','VBAT_RTC','GND'],
  ['C104','C100N','3V3_SYS','GND'],    ['C105','C100N','3V3_SYS','GND'],
  ['C106','C1U','BH_DVI','GND'],       ['C107','C100N','3V3_SYS','GND'],
  ['C108','C1U','3V3_SYS','GND'],
];
p6Errs.push(...await placeAndWire2Pin(p6Comps, p6Passives, 1140, 620, 4));
await eda.sch_Document.save();
report.P6_RTC_Sensors = { errCount: p6Errs.length, errs: p6Errs.slice(0, 10) };

return report;
