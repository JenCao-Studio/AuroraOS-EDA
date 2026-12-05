const LIB = '0819f05c4eef4c71ace90d822a990e87';
const DEV = {
  // P1_Power
  USBC:      { uuid: '74d31c19993b4b9581f3175a7da4b280', libUuid: LIB }, // TYPE-C-31-M-12 C165948
  USBLC6:    { uuid: '1e5e214711544da8ba71fb2137ae703f', libUuid: LIB }, // USBLC6-2SC6 C2687116
  BQ24075:   { uuid: '0913b1858cf144a1a70d1a5babbf68d4', libUuid: LIB }, // BQ24075RGTR C15464
  TLV62569:  { uuid: '295029f61d5744439e6ec6ba423ffc9a', libUuid: LIB }, // TLV62569DBVR C141836
  TPS61022:  { uuid: '38b3202ecbf646649410af48070973ad', libUuid: LIB }, // TPS61022RWUR C915088
  SY6280:    { uuid: '15276ff70bbf4460b5c348f26e781924', libUuid: LIB }, // SY6280AAC C55136
  PH2_2P:    { uuid: '35823e6dfe5f436085bc95645ef14f97', libUuid: LIB }, // B2B-PH-SM4-TB C160352
  SH10_6P:   { uuid: '173691b512c7468e963e5a18ceab7b8f', libUuid: LIB }, // CNJMA1001WR-S-6P C5151179
  SH10_4P:   { uuid: 'cbb39d0680d2471486e600a3f1da9c6b', libUuid: LIB }, // CNJMA1001WR-S-4P C5151177
  // P2_MCU_Storage
  STM32H743: { uuid: 'b135b21d32144291bccfb59876e9bb3d', libUuid: LIB }, // STM32H743ZIT6 C114408
  W25Q128:   { uuid: 'fbdc8044d4b74ca5bf582d0db61383af', libUuid: LIB }, // W25Q128JVSIQ C97521
  TF_SLOT:   { uuid: '9594afeee76d4cf38ea1aabc6bd23cca', libUuid: LIB }, // TF-01A C91145
  ATECC608B: { uuid: '2c887ac478fd4ab3822eef9e1e41241c', libUuid: LIB }, // ATECC608B-TNGTLSS-G C28049604
  XTAL25M:   { uuid: 'a423a0e649794332836c7a3ea363cede', libUuid: LIB }, // X322525MOB4SI C9006
  XTAL32K:   { uuid: '4a505159ee5e4cff85cac37388dbac65', libUuid: LIB }, // NX3215SA 32.768K C5136773
  // P3_AI_Wireless
  ESP32S3:   { uuid: '701a1177d7184d1bbf7f86d69d9385c2', libUuid: LIB }, // ESP32-S3-WROOM-1-N16R8 C2913202
  CC1101:    { uuid: 'deabeb865a584d92abf3f0f679decd7c', libUuid: LIB }, // CC1101RGPR C29953
  XTAL26M:   { uuid: 'fff756e04bef4eb099f7c725302c8921', libUuid: LIB }, // NX3225SA-26MHZ C156251
  PN532:     { uuid: 'bdb731a0d8d149eb9a8a4578262f5c4c', libUuid: LIB }, // PN5321A3HN/C106,55 C28925
  XTAL27M12: { uuid: '0d0cc19cca2a4f82b1c3654b51a03ea9', libUuid: LIB }, // 3TJ427120HYFBC C2149098
  IPEX:      { uuid: 'e29f4faae95242efa3ba3d760f72f8d0', libUuid: LIB }, // IPEX-1 C2987682
  // P4_Eth_Cam
  LAN8720A:  { uuid: 'c8d0b1824ffd4bcd9a0fc8fbaae66344', libUuid: LIB }, // LAN8720A-CP-TR C45223
  OSC50M:    { uuid: 'd84dc88559bb4003b1dc95dd10008786', libUuid: LIB }, // HSO321S 50MHZ C160451
  H1102NLT:  { uuid: 'ad7311c6d2c0441c9253d7e498bb829f', libUuid: LIB }, // H1102NLT C18584
  CONN10P:   { uuid: 'e636b2e3ca144d869ae98a7b630ea22d', libUuid: LIB }, // A1251WR-S-10P C273008
  FPC24P:    { uuid: 'd1f2922037e4473e9f6309dd062f4812', libUuid: LIB }, // FPC-05F-24PH20 C2856805
  // P5_Display_UI_Audio
  FPC14P:    { uuid: '655eaa300d874db38b292f2f6814af2f', libUuid: LIB }, // FPC-05F-14PH20 C2856800
  MAX98357A: { uuid: 'cd7363eaedd94bee8c1772e3f4515a6e', libUuid: LIB }, // MAX98357AETE+T C910544
  INMP441:   { uuid: 'c596b36fe9284e04bd25adeae4cfbf23', libUuid: LIB }, // INMP441 C5438445
  BUZZER:    { uuid: 'a8013ec7c9a74f08a3cce24cd4777867', libUuid: LIB }, // MLT-7525 C95299
  WS2812B:   { uuid: 'd3aa7601df814310b257b26bc8299990', libUuid: LIB }, // WS2812B-2020 C965555
  AHCT1G125: { uuid: '5fcea5cc75e24921b04effc60b3314ec', libUuid: LIB }, // SN74AHCT1G125DBVR C7484
  SI2301:    { uuid: 'a13b6900e9914535b7a62e7598827816', libUuid: LIB }, // SI2301 C3036708
  SI2302:    { uuid: '3f19e976d6d549ca9885436e76148e57', libUuid: LIB }, // SI2302 C2841377
  EC11:      { uuid: 'c9d3ce5af8974c7f974fcb7789945dd6', libUuid: LIB }, // EC11E1534441 C2687287
  TACT_TOP:  { uuid: '9b1d934c3e3a4920af227bab22a915b2', libUuid: LIB }, // TS-1187A-B-A-B C318884
  TACT_SIDE: { uuid: '6f09fd9ca6b8474cb822eb52515ae681', libUuid: LIB }, // TS-1088-TZ25HBM C55079546
  // P6_RTC_Sensors
  DS3231MZ:  { uuid: '2a7cb969a32440bcb5a942239a6b4bf1', libUuid: LIB }, // DS3231MZ+TRL C107410
  CR1220:    { uuid: '5e81c4f2bf2c4f8ea8a4b56e0b24a653', libUuid: LIB }, // CR1220-A1 C48601334
  SHT40:     { uuid: 'f1e5269472e34613ac929344a69d8506', libUuid: LIB }, // SHT40-AD1B-R2 C2909890
  BH1750:    { uuid: '05f0f2d73a24463d91f7e1084dbf08c1', libUuid: LIB }, // BH1750FVI-TR C78960
  LSM6DS3:   { uuid: '09d7dba8a70d465485260b6d85660f1f', libUuid: LIB }, // LSM6DS3TR-C C967633
};

const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const pageMap = {};
for (const p of sch.page) pageMap[p.name] = p.uuid;

const plan = {
  P1_Power: [
    ['J1', 'USBC', 160, 620],
    ['D1', 'USBLC6', 350, 620],
    ['U5', 'BQ24075', 560, 600],
    ['J3', 'PH2_2P', 780, 640],
    ['U6', 'TLV62569', 200, 320],
    ['U7', 'TLV62569', 500, 320],
    ['U8', 'TPS61022', 820, 320],
    ['J2', 'USBC', 160, 120],
    ['D2', 'USBLC6', 350, 120],
    ['U9', 'SY6280', 540, 120],
    ['J5', 'SH10_6P', 760, 120],
    ['J6', 'SH10_4P', 960, 120],
  ],
  P2_MCU_Storage: [
    ['U1', 'STM32H743', 420, 420],
    ['Y1', 'XTAL25M', 140, 220],
    ['Y2', 'XTAL32K', 140, 100],
    ['U3', 'W25Q128', 860, 640],
    ['J4', 'TF_SLOT', 860, 400],
    ['U4', 'ATECC608B', 860, 180],
  ],
  P3_AI_Wireless: [
    ['U2', 'ESP32S3', 240, 460],
    ['J7', 'SH10_4P', 240, 120],
    ['U10', 'CC1101', 640, 560],
    ['Y3', 'XTAL26M', 640, 320],
    ['AE1', 'IPEX', 920, 560],
    ['U11', 'PN532', 640, 140],
    ['Y4', 'XTAL27M12', 920, 260],
    ['AE2', 'IPEX', 920, 120],
  ],
  P4_Eth_Cam: [
    ['U12', 'LAN8720A', 240, 520],
    ['Y5', 'OSC50M', 240, 220],
    ['T1', 'H1102NLT', 560, 520],
    ['J8', 'CONN10P', 880, 520],
    ['J9', 'FPC24P', 680, 200],
  ],
  P5_Display_UI_Audio: [
    ['J10', 'FPC14P', 180, 580],
    ['U13', 'MAX98357A', 520, 620],
    ['J11', 'PH2_2P', 760, 620],
    ['U14', 'INMP441', 520, 400],
    ['BZ1', 'BUZZER', 860, 420],
    ['Q1', 'SI2302', 860, 300],
    ['U15', 'AHCT1G125', 180, 280],
    ['Q2', 'SI2301', 340, 280],
    ['Q3', 'SI2302', 480, 280],
    ['EC1', 'EC11', 180, 110],
    ['SW1', 'TACT_SIDE', 360, 110],
    ['SW2', 'TACT_TOP', 500, 110],
    ['SW3', 'TACT_TOP', 640, 110],
    ['SW4', 'TACT_TOP', 780, 110],
    ['SW5', 'TACT_TOP', 920, 110],
    ['LED1', 'WS2812B', 640, 260],
  ],
  P6_RTC_Sensors: [
    ['U16', 'DS3231MZ', 220, 560],
    ['BT1', 'CR1220', 460, 560],
    ['U17', 'SHT40', 220, 300],
    ['U18', 'BH1750', 480, 300],
    ['U19', 'LSM6DS3', 760, 300],
    ['J12', 'SH10_4P', 760, 560],
  ],
};

const out = {};
for (const [pageName, items] of Object.entries(plan)) {
  const pUuid = pageMap[pageName];
  const tabId = await eda.dmt_EditorControl.openDocument(pUuid);
  if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId, 30000);
  out[pageName] = {};
  for (const [des, devKey, x, y] of items) {
    const dev = DEV[devKey];
    const comp = await eda.sch_PrimitiveComponent.create(dev, x, y, undefined, 0, false, true, true);
    if (!comp) { out[pageName][des] = { error: 'create failed' }; continue; }
    const pid = comp.getState_PrimitiveId();
    await eda.sch_PrimitiveComponent.modify(pid, { designator: des });
    const pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(pid);
    out[pageName][des] = {
      pid,
      subPart: comp.getState_SubPartName ? comp.getState_SubPartName() : '',
      pins: (pins || []).map(p => ({
        num: p.getState_PinNumber(),
        name: p.getState_PinName(),
        x: p.getState_X(),
        y: p.getState_Y(),
        rot: p.getState_Rotation(),
        pid: p.getState_PrimitiveId()
      }))
    };
  }
  await eda.sch_Document.save();
}
return out;
