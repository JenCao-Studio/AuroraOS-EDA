// 1. Open all 4 schematic pages & wait for full netlist consistency!
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
for (const page of sch.page) {
  const t = await eda.dmt_EditorControl.openDocument(page.uuid);
  if (t) await eda.dmt_EditorControl.waitForDocumentReady(t, 30000);
}
const consistent = await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 });
await eda.sch_Document.save();

// Verify full schematic netlist has all 150 components & non-empty nets!
const rawNl = await eda.sch_Netlist.getNetlist();
const nl = typeof rawNl === 'string' ? JSON.parse(rawNl) : rawNl;
let pinnedNets = 0;
for (const c of Object.values(nl.components || {})) {
  for (const info of Object.values(c.pinInfoMap || {})) {
    const net = typeof info === 'string' ? info : info?.net;
    if (net) pinnedNets++;
  }
}

// 2. Open PCB1 and importChanges from the fully-consistent schematic!
const pcbTab = await eda.dmt_EditorControl.openDocument('5ab574fd444abd4b');
await eda.dmt_EditorControl.waitForDocumentReady(pcbTab, 30000);
const imp = await eda.pcb_Document.importChanges(undefined, true);
await eda.pcb_PrimitivePour.rebuildAllCopperRegions();
await eda.pcb_Document.zoomToBoardOutline();
await eda.pcb_Document.save();

// 3. Run STRICT DRC + ratline verification!
const rats = await eda.pcb_Document.getRatlines({ limit: 20 });
const drc = await eda.pcb_Drc.check(true, false, true);
const drcPassed = await eda.pcb_Drc.check(true, false, false);
const sum = (Array.isArray(drc) ? drc : []).map((c) => ({
  name: c.name,
  total: (c.list || []).reduce((a, b) => a + (b.count || (b.list || []).length || 0), 0),
  subs: (c.list || []).map((x) => ({ name: x.name, count: x.count })),
}));

return {
  consistent: consistent?.ok,
  schComps: Object.keys(nl.components || {}).length,
  pinnedNets,
  imp,
  drcPassed,
  ratTotal: rats?.total ?? (rats?.items || []).length,
  sum,
};
