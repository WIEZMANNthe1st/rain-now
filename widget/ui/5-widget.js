
// ---- הווידג'ט ----
widget = {
  initialState: { d: null, unit: "celsius" },   // d: תוצאת Core.load
  refreshMinutes: 15,
  leftOut: { small: ["refresh"], tall: ["refresh"], wide: ["refresh"] },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
    unit(ctx) { ctx.state.unit = isF(ctx) ? "celsius" : "fahrenheit"; },
  },
  async load(ctx) { ctx.state.d = await Core.load(PLACE, Date.now()); },
  timeline(ctx) { return Array.from({ length: 6 }, (_, i) => ({ at: ctx.now + (i + 1) * STEP_MS, state: {} })); },
  render(ctx) { return layouts[ctx.size === "wide" && ctx.height < 160 ? "flat" : ctx.size](frame(ctx)); },
};
