const comps = await eda.pcb_PrimitiveComponent.getAll();
const pads = await eda.pcb_PrimitivePad.getAll();
const lines = await eda.pcb_PrimitiveLine.getAll();
const vias = await eda.pcb_PrimitiveVia.getAll();
const pours = await eda.pcb_PrimitivePour.getAll();

const nets = new Set();
for (const p of pads) {
  const n = p.getState_Net();
  if (n) nets.add(n);
}

const byLayer = {};
for (const l of lines) {
  const ly = String(l.getState_Layer());
  byLayer[ly] = (byLayer[ly] || 0) + 1;
}

const pourSummary = pours.map(p => ({
  layer: p.getState_Layer(),
  net: p.getState_Net()
}));

const strictPass = await eda.pcb_Drc.check(true, false, false);
const verboseDrc = await eda.pcb_Drc.check(false, false, true);
const drcSummary = Array.isArray(verboseDrc)
  ? verboseDrc.map(g => ({ name: g.name, count: g.list ? g.list.length : 0 }))
  : verboseDrc;

await eda.pcb_Document.save();

return {
  strictPass,
  drcSummary,
  components: comps.length,
  pads: pads.length,
  nets: nets.size,
  totalLines: lines.length,
  linesByLayer: byLayer,
  vias: vias.length,
  pours: pourSummary
};
