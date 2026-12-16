
// ---- חלקים: כל אחד מקבל את v, מה שמוצג עכשיו והמקום שיש לו (ראו frame) ----
const isF = ctx => (ctx.state.unit ?? ctx.units.temperature) === "fahrenheit";
const degrees = (v, c) => Math.round(isF(v.ctx) ? c * 1.8 + 32 : c) + "°";

const HEAD = 32;   // גובה השורה העליונה
const frame = ctx => {
  const w = ctx.state.d ? Core.view(ctx.state.d, ctx.now) : null, E = edge(ctx);
  const waiting = { title: ctx.loadError ? "אין תחזית" : "רגע, בודק", when: "גשם בחצי השעה", short: "גשם" };
  return { ctx, w, E, W: ctx.width, H: ctx.height, inner: ctx.width - 2 * E, fs: ctx.fontScale, text: w ? w.headline : waiting, growth: w?.growth, dry: !w || w.dry };
};

const root = node => CompositionLocalProvider(LocalLayoutDirection.provides(LayoutDirection.Rtl), MaterialTheme({ colorScheme: { primary: K.accent, onPrimary: K.onAccent } }, Surface({ color: K.ground, contentColor: K.ink }, node)));
const toSite = () => M.clickable(openUrl(SITE));
// כל השטח פותח את האתר. רשימה נגללת לא יכולה לעמוד בתוך שטח לחיץ, ולכן בגדלים הגבוהים כל חלק לחיץ בעצמו
const tappable = (v, ...kids) => root(Column(M.fillMaxSize().clickable(openUrl(SITE)).padding(v.E), ...kids));

const clock = () => TextClock({ format12Hour: "H:mm", format24Hour: "H:mm", fontSize: 15, fontWeight: SemiBold, color: K.ink });
const temperature = v => {
  if (v.w?.temp == null) return null;
  const f = isF(v.ctx);
  return Box(M.heightIn({ min: 32 }).widthIn({ min: 32 }).clickable(action("unit")).semantics({ contentDescription: f ? "Show in Celsius" : "Show in Fahrenheit" }), { contentAlignment: Alignment.Center }, say(degrees(v, v.w.temp) + (f ? "F" : "C"), 15, SemiBold, K.ink));
};
const refreshKey = () => IconButton(M.size(32), { onClick: action("refresh") }, Icon("arrowClockwise", M.size(20), { bold: true, tint: K.accent, contentDescription: "רענון" }));
const head = (v, { m = M, refresh = true } = {}) => Row(m.fillMaxWidth().heightIn({ min: HEAD }), gap(6),
  v.inner >= 170 * v.fs ? [say(PLACE.name, 15, Normal, K.soft), push()] : null, clock(), push(), temperature(v), refresh && v.inner >= 125 * v.fs ? refreshKey() : null);

// "מתי" בשורה אחת, ואם הגשם עומד להתחזק – גם מתי ולמה. כשצר: זה במקום "עכשיו" (הכותרת אומרת מה יורד עכשיו)
const whenLine = (v, room, size, lines = 1) => {
  const { short } = v.text, p = v.growth, fit = s => s.length * 0.52 * size * v.fs <= room * (lines > 1 ? 1.5 : 1);
  return rtl((p && [short + " · " + p.text, p.now ? p.text : short].find(fit)) || short);
};
// הכותרת ליד התמונה: עד שתי שורות, בגודל שנכנס ברוחב room
const title = (v, room, most = 34) => {
  const roomy = v.H - 2 * v.E - HEAD >= 112 * v.fs;   // יש גובה לשורה נפרדת להתגברות
  const { title, when, short } = v.text, size = [34, 28].find(s => s <= most && title.length * 0.55 * s * v.fs <= room) ?? 20;
  return Column(stack(4), say(title, size, Bold, K.ink, M, { maxLines: 2 }), say(!roomy ? whenLine(v, room, 15, 2) : room < 130 * v.fs ? rtl(short) : when, 15, Normal, K.soft, M, { maxLines: 2 }),
    roomy && v.growth ? say(rtl(v.growth.text), 15, SemiBold, K.ink, M, { maxLines: 2 }) : null);
};
// הכותרת מעל התמונה: שורה אחת, מקוצרת כשצר
const slimTitle = v => {
  const { title } = v.text, text = title.length * 10 * v.fs > v.inner ? title.replace(" מאוד", "").replace(/^אולי (.*)/, "$1?") : title;
  return say(text, text.length * 15.4 * v.fs <= v.inner ? 28 : 20, Bold, K.ink);
};
const slimWhen = v => say(whenLine(v, v.inner, 13), 13, Normal, K.soft);

// התמונה: גובה u, רוחב עד room
const picture = (v, u, room) => (v.dry ? fair(u, room, v.w ? v.w.sky.kind : "partly", v.w ? v.w.day : true) : umbrella(u, room, v.w.steps, v.fs));

const LIKELY = 60;   // אחוז סיכוי שממנו השעה מודגשת
const tnum = { fontFeatureSettings: "tnum" }, atEnd = { textAlign: TextAlign.End, ...tnum };
const hoursStrip = (v, room) => Row(M.fillMaxWidth().padding({ top: 12 }), { horizontalArrangement: Arrangement.SpaceBetween },
  v.w.hours.slice(0, Math.min(5, Math.floor(room / (66 * v.fs)))).map(h => Column(stack(4, { horizontalAlignment: Alignment.CenterHorizontally }),
    say(hhmm(h.at), 13, Normal, K.soft), say(h.p + "% גשם", 13, SemiBold, h.p >= LIKELY ? K.accent : K.ink))));
const hoursList = (v, room, size, pitch) => {
  if (!v.w?.hours.length) return push();
  const { inner, fs } = v, rows = fits(room, pitch, v.ctx), wordy = inner >= 250;
  return LazyColumn(M.weight(1), items(v.w.hours, { key: h => h.at }, h => {
    const likely = h.p >= LIKELY;
    return Row(M.fillMaxWidth().fillParentMaxHeight(1 / rows).clickable(openUrl(SITE)), gap(8),
      say(hhmm(h.at), size, Normal, K.ink, M.weight(1), tnum),
      inner < 130 ? null : skyGlyph(h.kind, 20, likely ? K.accent : K.soft, !h.day),
      inner < 200 ? null : say(degrees(v, h.temp), size, Normal, K.soft, M.width(44 * fs), atEnd),
      say(h.p + "%" + (wordy ? " גשם" : ""), size, SemiBold, likely ? K.accent : K.ink, M.width((wordy ? 76 : 40) * fs), atEnd));
  }));
};

// "ויצמן אומר": רק כשיש הרבה גובה. height: המקום שהבועה והרווח שמתחתיה תופסים
const bubble = v => {
  if (!v.w || v.H < 480 || v.inner < 130) return { height: 0, nodes: null };
  return { height: 36 + (v.inner >= 200 ? 60 : 100) * v.fs, nodes: [
    Column(M.fillMaxWidth().background(K.bubble, RoundedCornerShape(16)).clickable(openUrl(SITE)).padding(12), stack(4), say("ויצמן אומר", 13, SemiBold, K.ink), say(rtl(v.w.says), 15, Normal, K.ink, M, { maxLines: 4 })),
    space(12)] };
};
