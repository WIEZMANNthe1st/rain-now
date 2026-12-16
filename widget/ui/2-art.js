
// ---- ציורים: סימני שמיים, המטריה והמדבקות ----
const SKY_GLYPHS = { low: "M5 17.4C3.3 17.4 2 16.1 2 14.4C2 12.9 3.1 11.6 4.6 11.4C5.3 9.6 7 8.4 9 8.4C11.4 8.4 13.3 10.1 13.7 12.4C14.9 12.7 15.8 13.7 15.8 14.9C15.8 16.3 14.7 17.4 13.3 17.4Z", mid: "M5.6 15.6C3.7 15.6 2.2 14.1 2.2 12.2C2.2 10.5 3.5 9 5.2 8.8C6 6.4 7.9 4.6 10.2 4.6C12.9 4.6 15.1 6.8 15.5 9.6C16.9 9.9 17.8 11.2 17.8 12.6C17.8 14.3 16.6 15.6 15 15.6Z", high: "M5.6 12.4C3.7 12.4 2.2 10.9 2.2 9C2.2 7.3 3.5 5.8 5.2 5.6C6 3.6 7.9 2.2 10.2 2.2C12.9 2.2 15.1 4.2 15.5 6.8C16.9 7.1 17.8 8.2 17.8 9.6C17.8 11.2 16.6 12.4 15 12.4Z",
  sun: "M9.4 6.8C9.9 5.2 11.4 4.2 13 4.2C15.1 4.2 16.8 5.9 16.8 8C16.8 9.1 16.3 10.1 15.6 10.8C15.3 10.7 15.1 10.6 14.9 10.6C14 8.4 11.9 6.9 9.4 6.8Z", rays: "M13 1L13 2.2M17.9 3.1L17.1 3.9M20 8L18.8 8M8.1 3.1L8.9 3.9", moon: "M10.4 6.9C10.5 4.6 11.9 2.7 13.9 2C13.5 4.9 15.6 7.6 18.6 7.7C18.1 9.3 16.9 10.5 15.4 11C15.2 10.9 15.1 10.8 14.9 10.7C14.1 8.7 12.4 7.3 10.4 6.9Z",
  rain: "M6.4 14.6L5.4 17.8M10.4 14.6L9.4 17.8M14.4 14.6L13.4 17.8", drizzle: "M6 14.8L5.7 15.8M10 16.6L9.7 17.6M14 14.8L13.7 15.8", snow: "M6 15.2L6 15.3M10 15.2L10 15.3M14 15.2L14 15.3M8 17.8L8 17.9M12 17.8L12 17.9", fog: "M4 14.9L14 14.9M6 17.6L16 17.6", storm: "M10.8 13.2L7.6 16.6L9.8 16.6L9 19.4L12.6 15.6L10.2 15.6Z" };
const SAYS = { clear: "בהיר", partly: "מעונן חלקית", cloudy: "מעונן", fog: "ערפל", drizzle: "טפטוף", rain: "גשם", heavy: "גשם", snow: "שלג", storm: "סופה" };
// kind: סוג מזג האוויר של האתר (wmo ב־js/config.js)
const skyGlyph = (kind, size, color, night) => {
  if (kind === "clear") return Icon(night ? "moonFilled" : "sunFilled", M.size(size), { tint: color, contentDescription: SAYS[kind] });
  return Canvas(M.size(size).semantics({ contentDescription: SAYS[kind] }), { viewport: [20, 20] }, d => {
    const fill = k => d.drawPath({ path: Path(SKY_GLYPHS[k]), color });
    const rule = (k, part = 13) => d.drawPath({ path: Path(SKY_GLYPHS[k]), color, ...strokeOf(size / part) });
    if (kind === "cloudy") return fill("mid");
    if (kind === "partly") { fill("low"); fill(night ? "moon" : "sun"); if (!night) rule("rays", 16); return; }
    fill("high");
    if (kind === "storm") fill("storm"); else if (kind === "snow") rule("snow", 11); else rule(kind === "heavy" ? "rain" : kind);
  });
};

// המדבקות של האתר. גובה h, wide: יחס הרוחב לגובה
const sticker = (name, h, wide, says) => Image(APP + "assets/widget-" + name + ".png", M.size(Math.round(h * wide), Math.round(h)), { contentScale: ContentScale.Fit, contentDescription: says });
const dog = h => sticker("dog", h, 0.65, "ויצמן");

// מטריה של 4 גזרות: עכשיו, 10, 20, 30 (מימין לשמאל). צבע הגזרה = עוצמת הגשם
const RIBS = ["M50 2C50 2 100 2 98 50Q86 40 74 50C74 28 64 10 50 2Z", "M50 2C64 10 74 28 74 50Q62 40 50 50L50 2Z", "M50 2L50 50Q38 40 26 50C26 28 36 10 50 2Z", "M50 2C36 10 26 28 26 50Q14 40 2 50C0 2 50 2 50 2Z"];
const LABELS_ROOM = 92;   // המקום לשתי התוויות שמשני צדי ויצמן
// גשם: ויצמן עומד מתחת למטריה. גובה u, רוחב עד room
const umbrella = (u, room, steps, fs) => {
  const spread = 0.4 * u + LABELS_ROOM * fs, labels = room >= spread && u >= 62 * fs;
  const says = steps.map(s => (s.L ? "בעוד " + s.L + " דקות " : "עכשיו ") + s.name).join(", ");
  return CompositionLocalProvider(LocalLayoutDirection.provides(LayoutDirection.Ltr), Box(M.size(Math.min(room, Math.max(u, spread)), u), { contentAlignment: Alignment.TopCenter },
    Canvas(M.size(u, 0.5 * u).semantics({ contentDescription: says }), { viewport: [100, 50] }, d => RIBS.forEach((rib, i) => {
      d.drawPath({ path: Path(rib), color: STRENGTH[steps[i].rank] });
      d.drawPath({ path: Path(rib), color: K.ground, ...strokeOf(2) });
    })),
    Box(M.align(Alignment.BottomCenter), dog(0.6 * u)),
    labels ? Row(M.fillMaxWidth().padding({ top: 0.5 * u + 4 }), say(rtl("30 דק'"), 13, Normal, K.soft), push(), say("עכשיו", 13, SemiBold, K.ink)) : null));
};

// יבש: ויצמן עם משקפי שמש, ישן מתחת לירח, או ליד ענן
const CLOUD = "M28 80C13 80 4 70 4 58C4 46 13 37 25 36C30 22 41 14 54 14C70 14 82 25 85 40C93 43 98 51 98 60C98 72 89 80 77 80Z";
const fair = (u, room, kind, day) => {
  if (kind === "clear" || kind === "partly") { const h = Math.min(room / 0.79, u); return day ? sticker("sun", h, 0.72, "ויצמן בשמש") : sticker("night", h, 0.786, "ויצמן ישן, לילה"); }
  const h = Math.min(room / 1.2, u), says = SAYS[kind === "fog" || kind === "snow" ? kind : "cloudy"];
  return Row(gap(4), dog(h), Canvas(M.size(h * 0.5).align(Alignment.Top).semantics({ contentDescription: says }), { viewport: [100, 100] }, d => d.drawPath({ path: Path(CLOUD), color: K.cloud })));
};
