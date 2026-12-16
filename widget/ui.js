// ויצמן מזג האוויר, ווידג'ט. Core (למעלה) הוא הקוד של האתר עצמו: אותו מכ"ם, אותו מודל ואותה החלטה.
const PLACE = { name: "רחובות", lat: 31.89415, lon: 34.8095 };   // הנקודה שהאתר מוצא בחיפוש "רחובות"
const APP = "https://wiezmannthe1st.github.io/rain-now/", SITE = APP + "?name=" + encodeURIComponent(PLACE.name) + "&lat=" + PLACE.lat + "&lon=" + PLACE.lon, pet = (name, h, wide, says) => Image(APP + "assets/widget-" + name + ".png", Modifier.size(Math.round(h * wide), Math.round(h)), { contentScale: ContentScale.Fit, contentDescription: says });
const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const K = { ground: P("#CBE6FF", "#0B2C47"), ink: P("#062B4A", "#FFFFFF"), soft: P("#416380", "#BCC5CD"), box: P("#E2F1FF", "#213F58"), accent: P("#0F55B5", "#8CCBFF"), onAccent: P("#FFFFFF", "#0B2C47"), track: P("#AAC6E0", "#345066"), pale: P("#5C97D8", "#5688B3"), storm: P("#D9571A", "#F58A4B"), sun: P("#FFB61F", "#FFC24D"), moon: P("#FFF1C7", "#EDE3C2"), cloud: P("#FFFFFF", "#DCE5EE") };
const gap = n => ({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(n) });
// from start.js, as they are
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const line = (width = 2, dash, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap, ...(dash ? { pathEffect: PathEffect.dashPathEffect(dash) } : {}) }) });
const SKY_GLYPHS = { low: "M5 17.4C3.3 17.4 2 16.1 2 14.4C2 12.9 3.1 11.6 4.6 11.4C5.3 9.6 7 8.4 9 8.4C11.4 8.4 13.3 10.1 13.7 12.4C14.9 12.7 15.8 13.7 15.8 14.9C15.8 16.3 14.7 17.4 13.3 17.4Z", mid: "M5.6 15.6C3.7 15.6 2.2 14.1 2.2 12.2C2.2 10.5 3.5 9 5.2 8.8C6 6.4 7.9 4.6 10.2 4.6C12.9 4.6 15.1 6.8 15.5 9.6C16.9 9.9 17.8 11.2 17.8 12.6C17.8 14.3 16.6 15.6 15 15.6Z", high: "M5.6 12.4C3.7 12.4 2.2 10.9 2.2 9C2.2 7.3 3.5 5.8 5.2 5.6C6 3.6 7.9 2.2 10.2 2.2C12.9 2.2 15.1 4.2 15.5 6.8C16.9 7.1 17.8 8.2 17.8 9.6C17.8 11.2 16.6 12.4 15 12.4Z",
  sun: "M9.4 6.8C9.9 5.2 11.4 4.2 13 4.2C15.1 4.2 16.8 5.9 16.8 8C16.8 9.1 16.3 10.1 15.6 10.8C15.3 10.7 15.1 10.6 14.9 10.6C14 8.4 11.9 6.9 9.4 6.8Z", rays: "M13 1L13 2.2M17.9 3.1L17.1 3.9M20 8L18.8 8M8.1 3.1L8.9 3.9", moon: "M10.4 6.9C10.5 4.6 11.9 2.7 13.9 2C13.5 4.9 15.6 7.6 18.6 7.7C18.1 9.3 16.9 10.5 15.4 11C15.2 10.9 15.1 10.8 14.9 10.7C14.1 8.7 12.4 7.3 10.4 6.9Z",
  rain: "M6.4 14.6L5.4 17.8M10.4 14.6L9.4 17.8M14.4 14.6L13.4 17.8", drizzle: "M6 14.8L5.7 15.8M10 16.6L9.7 17.6M14 14.8L13.7 15.8", snow: "M6 15.2L6 15.3M10 15.2L10 15.3M14 15.2L14 15.3M8 17.8L8 17.9M12 17.8L12 17.9", fog: "M4 14.9L14 14.9M6 17.6L16 17.6", storm: "M10.8 13.2L7.6 16.6L9.8 16.6L9 19.4L12.6 15.6L10.2 15.6Z" };
const SAYS = { clear: "בהיר", partly: "מעונן חלקית", cloud: "מעונן", fog: "ערפל", drizzle: "טפטוף", rain: "גשם", snow: "שלג", storm: "סופה" };
const skyGlyph = (kind, s, c, night) => kind === "clear" ? Icon(night ? "moonFilled" : "sunFilled", M.size(s), { tint: c, contentDescription: SAYS[kind] }) : Canvas(M.size(s).semantics({ contentDescription: SAYS[kind] }), { viewport: [20, 20] }, d => {
  const fill = k => d.drawPath({ path: Path(SKY_GLYPHS[k]), color: c }), rule = (k, w = 13) => d.drawPath({ path: Path(SKY_GLYPHS[k]), color: c, ...line(s / w) });
  if (kind === "partly") { fill("low"); fill(night ? "moon" : "sun"); if (!night) rule("rays", 16); } else if (kind === "cloud") fill("mid"); else { fill("high"); if (kind === "storm") fill(kind); else rule(kind, kind === "snow" ? 11 : 13); } });
const kindOf = k => ({ cloudy: "cloud", heavy: "rain" })[k] ?? k;

// אותו סולם עוצמות כמו באפליקציה (מ"מ לשעה)
const LEVELS = [[0.1, "אין גשם", K.track], [0.5, "טפטוף", K.pale], [1.5, "גשם קל", K.accent], [8, "גשם בינוני", K.ink], [20, "גשם חזק", K.storm], [Infinity, "גשם חזק מאוד", K.storm]];
const level = mm => LEVELS.find(l => mm < l[0]);
const STEPS = [0, 10, 20, 30];

// מטריה של 4 גזרות: עכשיו, 10, 20, 30 (מימין לשמאל). צבע הגזרה = עוצמת הגשם
const RIBS = ["M50 2C50 2 100 2 98 50Q86 40 74 50C74 28 64 10 50 2Z", "M50 2C64 10 74 28 74 50Q62 40 50 50L50 2Z", "M50 2L50 50Q38 40 26 50C26 28 36 10 50 2Z", "M50 2C36 10 26 28 26 50Q14 40 2 50C0 2 50 2 50 2Z"];
const dog = h => pet("dog", h, 0.65, "ויצמן");
// גשם: ויצמן עומד מתחת למטריה, ברוחב w ובגובה u. names: "עכשיו" ו־"30 דק'" משני צדדיו
const umbrella = (u, w, rates, names) => {
  const words = rates.map((mm, i) => (i ? "בעוד " + STEPS[i] + " דקות " : "עכשיו ") + level(mm)[1]).join(", "), tag = (text, weight) => say(text, 13, weight, weight === Normal ? K.soft : K.ink);
  return CompositionLocalProvider(LocalLayoutDirection.provides(LayoutDirection.Ltr), Box(M.size(w, u), { contentAlignment: Alignment.TopCenter },
    Canvas(M.size(u, 0.5 * u).semantics({ contentDescription: words }), { viewport: [100, 50] }, c => RIBS.forEach((p, i) => { c.drawPath({ path: Path(p), color: level(rates[i])[2] }); c.drawPath({ path: Path(p), color: K.ground, ...line(2) }); })),
    Box(M.align(Alignment.BottomCenter), dog(0.6 * u)),
    names ? Row(M.fillMaxWidth().padding({ top: 0.5 * u + 4 }), tag("\u200F30 דק'\u200F", Normal), Spacer(M.weight(1)), tag("עכשיו", SemiBold)) : null));
};
// יבש: המדבקות של האתר – ויצמן עם משקפי שמש, ישן מתחת לירח, או ליד ענן. גובה h, רוחב עד 0.79 * h (ענן: 1.2 * h)
const CLOUD = "M28 80C13 80 4 70 4 58C4 46 13 37 25 36C30 22 41 14 54 14C70 14 82 25 85 40C93 43 98 51 98 60C98 72 89 80 77 80Z";
const fair = (h, kind, day) => kind === "clear" || kind === "partly" ? (day ? pet("sun", h, 0.72, "ויצמן בשמש") : pet("night", h, 0.786, "ויצמן ישן, לילה"))
  : Row(gap(4), dog(h), Canvas(M.size(h * 0.5).align(Alignment.Top).semantics({ contentDescription: SAYS[kind] }), { viewport: [100, 100] }, c => c.drawPath({ path: Path(CLOUD), color: K.cloud })));

const isF = ctx => (ctx.state.unit ?? ctx.units.temperature) === "fahrenheit";
// הכותרת של האתר בשתי שורות: [עוצמה, מתי, מתי בקצרה]
const words = ({ rs, sky }) => {
  const n = rs.now, at = rs.first, name = String(rs.firstLv ?? "").replace("ייתכן ", ""), maybe = name !== rs.firstLv ? "ייתכן " : "";
  if (n.rate >= 0.1) { const how = n.fromModel ? "כנראה " : n.likely ? "" : "ייתכן "; return [n.level[1], how === "ייתכן " ? "ייתכן שיורד עכשיו" : how + "יורד עכשיו", how + "עכשיו"]; }
  if (at) return [name, maybe + (at === 1 ? "בעוד כדקה" : "בעוד כ־" + at + " דקות"), (maybe ? "ייתכן ב־" : "בעוד ") + at + " דק'"];
  if (rs.hint) return [rs.hint === "rain" ? "אולי גשם קל" : "אולי טפטוף", "בחצי השעה הקרובה", "בחצי שעה"];
  return [sky.kind === "snow" ? "שלג" : "אין גשם", "בחצי השעה הקרובה", "בחצי שעה"];
};

widget = {
  initialState: { d: null, unit: "celsius" },
  refreshMinutes: 15,
  leftOut: { small: ["refresh"], tall: ["refresh"], wide: ["refresh"] },
  actions: { async refresh(ctx) { await widget.load(ctx); }, unit(ctx) { ctx.state.unit = isF(ctx) ? "celsius" : "fahrenheit"; } },
  async load(ctx) { ctx.state.d = await Core.load(PLACE, Date.now()); },
  timeline(ctx) { return Array.from({ length: 6 }, (_, i) => ({ at: ctx.now + (i + 1) * 600000, state: {} })); },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, d = ctx.state.d, w = d ? Core.view(d, ctx.now) : null, E = edge(ctx), fs = ctx.fontScale, iw = W - 2 * E, flat = f === "wide" && H < 160, high = H >= 280;
    const deg = c => Math.round(isF(ctx) ? c * 1.8 + 32 : c) + "°";
    const roomy = iw >= 170 * fs, refresh = f === "small" || flat || iw < 125 * fs ? null : IconButton(M.size(32), { onClick: action("refresh") }, Icon("arrowClockwise", M.size(20), { bold: true, tint: K.accent, contentDescription: "רענון" }));
    const root = node => CompositionLocalProvider(LocalLayoutDirection.provides(LayoutDirection.Rtl), MaterialTheme({ colorScheme: { primary: K.accent, onPrimary: K.onAccent } }, Surface({ color: K.ground, contentColor: K.ink }, node)));
    const tempKey = w && w.temp != null ? Box(M.heightIn({ min: 32 }).widthIn({ min: 32 }).clickable(action("unit")).semantics({ contentDescription: isF(ctx) ? "Show in Celsius" : "Show in Fahrenheit" }), { contentAlignment: Alignment.Center }, say(deg(w.temp) + (isF(ctx) ? "F" : "C"), 15, SemiBold, K.ink)) : null;
    const clock = TextClock({ format12Hour: "H:mm", format24Hour: "H:mm", fontSize: 15, fontWeight: SemiBold, color: K.ink });
    const site = M.clickable(openUrl(SITE)), head = Row((f === "tall" || f === "large" ? site : M).fillMaxWidth().heightIn({ min: 32 }), gap(6), roomy ? [say(PLACE.name, 15, Normal, K.soft), Spacer(M.weight(1))] : null, clock, Spacer(M.weight(1)), tempKey, refresh);
    const rs = w?.rs, rates = rs ? rs.rows.map(r => r.rate) : [0, 0, 0, 0], calmNow = !rs || !(rs.nowRate >= 0.1 || rs.first || rs.hint);
    const [verdict, when, short] = w ? words(w) : [ctx.loadError ? "אין תחזית" : "רגע, בודק", "גשם בחצי השעה", "גשם"];
    const title = (room, most = 34) => { const s = [34, 28].find(s => s <= most && verdict.length * 0.55 * s * fs <= room) ?? 20;
      return Column({ verticalArrangement: Arrangement.spacedBy(4) }, say(verdict, s, Bold, K.ink, M, { maxLines: 2 }), say(room < 130 * fs ? "\u200F" + short + "\u200F" : when, 15, Normal, K.soft, M, { maxLines: 2 })); };

    const brief = verdict.length * 10 * fs > iw ? verdict.replace(" מאוד", "").replace(/^אולי (.*)/, "$1?") : verdict, slim = [say(brief, brief.length * 15.4 * fs <= iw ? 28 : 20, Bold, K.ink), Spacer(M.height(4)), say("\u200F" + short + "\u200F", 13, Normal, K.soft)];
    // התמונה: גובה u, רוחב עד w
    const sky = w ? kindOf(w.sky.kind) : "partly", calm = ["clear", "partly", "cloud", "fog", "snow"].includes(sky) ? sky : "cloud";
    const art = (u, w) => calmNow ? fair(Math.min(w / (calm !== "clear" && calm !== "partly" ? 1.2 : 0.79), u), calm, w ? w.day : true) : umbrella(u, Math.min(w, Math.max(u, 0.4 * u + 92 * fs)), rates, w >= 0.4 * u + 92 * fs && u >= 62 * fs);
    const whole = (pad, ...kids) => root(Column(M.fillMaxSize().clickable(openUrl(SITE)).padding(pad), ...kids));
    if (flat) { const u = Math.min(104, H - 24), aw = Math.min(1.2 * u, iw * 0.4);
      return root(Row(M.fillMaxSize().clickable(openUrl(SITE)).padding({ horizontal: E, vertical: 12 }), gap(8), Column(M.weight(1), title(iw - aw - 56, 28)), Column({ horizontalAlignment: Alignment.CenterHorizontally }, clock, tempKey), art(u, calmNow ? aw : u))); }
    if (f === "small") { const room = H - 2 * E - 32 - fs * 33 - 4;
      if (W >= 210) { const u = Math.min(iw * 0.5, H - 2 * E - 36); return whole(E, head, Spacer(M.weight(1)), Row(M.fillMaxWidth(), gap(8), Column(M.weight(1), title(iw * 0.5 - 8, 28)), art(u, iw * 0.5)), Spacer(M.weight(1))); }
      if (calmNow) { const u = room - 4, aw = Math.min(u * 1.2, iw * 0.5); return whole(E, head, slim[0], Spacer(M.weight(1)), Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.spacedBy(8) }, say(short, 13, Normal, K.soft, M.weight(1), { maxLines: 3 }), art(u, aw))); }
      const line2 = room >= fs * 19 + 75, u = Math.min(iw, room - (line2 ? fs * 19 : 0));
      return whole(E, head, line2 ? slim : slim[0], Spacer(M.weight(1)), Box(M.fillMaxWidth(), { contentAlignment: Alignment.Center }, art(u, iw)), Spacer(M.weight(0.01))); }

    const tall = f === "tall", big = H >= 480, chat = w && big && iw >= 130, box = chat ? 36 + (iw >= 200 ? 60 : 100) * fs : 0;
    const left = H - 2 * E - 32 - 8 - (tall ? 54 * fs + 8 : 0) - 12 - box;   // מה שנשאר לתמונה ולשעות
    const u = tall ? Math.min(iw, left * 0.42, 190) : Math.min(iw * 0.5, high ? (H >= 400 ? 144 : 108) : H - 2 * E - 36), pic = art(u, tall ? iw : iw * 0.5);
    const hhmm = ms => new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jerusalem" }).format(new Date(ms));
    const next = w ? w.hours : [], z = tall ? 13 : 15;
    const side = iw * 0.5 - 12, ahead = f === "wide" && w && H >= 2 * E + 40 + 118 * fs && side >= 110 * fs ? Row(M.fillMaxWidth().padding({ top: 12 }), { horizontalArrangement: Arrangement.SpaceBetween }, next.slice(0, Math.min(5, Math.floor(side / (66 * fs)))).map(h =>
      Column({ horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4) }, say(hhmm(h.at), 13, Normal, K.soft), say(h.p + "% גשם", 13, SemiBold, h.p >= 60 ? K.accent : K.ink)))) : null;
    const top = tall ? [Column(site.fillMaxWidth(), slim), Spacer(M.height(8)), Box(site.fillMaxWidth(), { contentAlignment: Alignment.Center }, pic)] : Row((f === "wide" ? M : site).fillMaxWidth(), gap(12), Column(M.weight(1), title(side, ahead ? 28 : 34), ahead), pic);
    if (f === "wide") return whole(E, head, Spacer(M.weight(1)), top, Spacer(M.weight(0.5)));

    const talk = chat ? Column(M.fillMaxWidth().background(P("#B0D4F6", "#27496A"), RoundedCornerShape(16)).clickable(openUrl(SITE)).padding(12), { verticalArrangement: Arrangement.spacedBy(4) }, say("ויצמן אומר", 13, SemiBold, K.ink), say("\u200F" + w.says + "\u200F", 15, Normal, K.ink, M, { maxLines: 4 })) : null;
    const k = fits(left - (tall ? u : Math.max(u, fs * 80)), tall ? 32 : 36, ctx);
    const list = next.length ? LazyColumn(M.weight(1), items(next, { key: h => h.at }, h => { const wet = h.p >= 60, c = wet ? K.accent : K.soft;
      return Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).clickable(openUrl(SITE)), gap(8), say(hhmm(h.at), z, Normal, K.ink, M.weight(1), { fontFeatureSettings: "tnum" }),
        iw < 130 ? null : skyGlyph(kindOf(h.kind), 20, c, !h.day), iw < 200 ? null : say(deg(h.temp), z, Normal, K.soft, M.width(44 * fs), { textAlign: TextAlign.End, fontFeatureSettings: "tnum" }),
        say(h.p + "%" + (iw >= 250 ? " גשם" : ""), z, SemiBold, wet ? K.accent : K.ink, M.width((iw >= 250 ? 76 : 40) * fs), { textAlign: TextAlign.End, fontFeatureSettings: "tnum" })); })) : Spacer(M.weight(1));
    return root(Column(M.fillMaxSize().padding(E), head, Spacer(M.height(8)), top, Spacer(M.height(12)), talk, talk ? Spacer(M.height(12)) : null, list));
  },
};
