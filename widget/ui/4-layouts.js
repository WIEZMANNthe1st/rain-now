
// ---- פריסות: אחת לכל צורה ----
const layouts = {
  // שורה אחת, כשהטלפון שוכב
  flat(v) {
    const u = Math.min(104, v.H - 24), room = Math.min(1.2 * u, v.inner * 0.4);
    return root(Row(M.fillMaxSize().clickable(openUrl(SITE)).padding({ horizontal: v.E, vertical: 12 }), gap(8),
      Column(M.weight(1), title(v, v.inner - room - 56, 28)), Column({ horizontalAlignment: Alignment.CenterHorizontally }, clock(), temperature(v)), picture(v, u, v.dry ? room : u)));
  },

  small(v) {
    const top = head(v, { refresh: false }), half = v.inner * 0.5;
    if (v.W >= 210) return tappable(v, top, push(), Row(M.fillMaxWidth(), gap(8), Column(M.weight(1), title(v, half - 8, 28)), picture(v, Math.min(half, v.H - 2 * v.E - 36), half)), push());

    const left = v.H - 2 * v.E - HEAD - v.fs * 33 - 4;   // מה שנשאר מתחת לכותרת
    if (v.dry) { const u = left - 4;
      return tappable(v, top, slimTitle(v), push(), Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.spacedBy(8) },
        say(v.text.short, 13, Normal, K.soft, M.weight(1), { maxLines: 3 }), picture(v, u, Math.min(u * 1.2, half, v.inner - 8 - 52 * v.fs)))); }
    const line = v.fs * 19, two = left >= line + 75;   // יש מקום גם ל"מתי"
    return tappable(v, top, slimTitle(v), two ? [space(4), slimWhen(v)] : null, push(),
      Box(M.fillMaxWidth(), { contentAlignment: Alignment.Center }, picture(v, Math.min(v.inner, left - (two ? line : 0)), v.inner)), push(0.01));
  },

  wide(v) {
    const half = v.inner * 0.5, side = half - 12, strip = v.w && v.H >= 2 * v.E + 40 + (v.growth ? 124 : 118) * v.fs && side >= 110 * v.fs;
    return tappable(v, head(v), push(), Row(M.fillMaxWidth(), gap(12),
      Column(M.weight(1), title(v, side, strip ? 28 : 34), strip ? hoursStrip(v, side) : null), picture(v, Math.min(half, v.H - 2 * v.E - 36), half)), push(0.5));
  },

  tall(v) {
    const says = bubble(v), left = v.H - 2 * v.E - HEAD - 8 - (54 * v.fs + 8) - 12 - says.height;   // מה שנשאר לתמונה ולשעות
    const u = Math.min(v.inner, left * 0.42, 190);
    return root(Column(M.fillMaxSize().padding(v.E), head(v, { m: toSite() }), space(8),
      Column(toSite().fillMaxWidth(), slimTitle(v), space(4), slimWhen(v)), space(8),
      Box(toSite().fillMaxWidth(), { contentAlignment: Alignment.Center }, picture(v, u, v.inner)), space(12), says.nodes, hoursList(v, left - u, 13, 32)));
  },

  large(v) {
    const says = bubble(v), left = v.H - 2 * v.E - HEAD - 8 - 12 - says.height, half = v.inner * 0.5;
    const u = Math.min(half, v.H >= 400 ? 144 : 108);
    return root(Column(M.fillMaxSize().padding(v.E), head(v, { m: toSite() }), space(8),
      Row(toSite().fillMaxWidth(), gap(12), Column(M.weight(1), title(v, half - 12)), picture(v, u, half)), space(12), says.nodes, hoursList(v, left - Math.max(u, v.fs * 80), 15, 36)));
  },
};
