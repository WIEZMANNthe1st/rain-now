// ויצמן מזג האוויר, ווידג'ט. Core (למעלה) הוא הקוד של האתר עצמו: אותו מכ"ם, אותו מודל ואותה החלטה.
// ---- מקום, צבעים ועזרים ----
const PLACE = { name: "רחובות", lat: 31.89415, lon: 34.8095 };   // הנקודה שהאתר מוצא בחיפוש "רחובות"
const APP = "https://wiezmannthe1st.github.io/rain-now/";
const SITE = APP + "?name=" + encodeURIComponent(PLACE.name) + "&lat=" + PLACE.lat + "&lon=" + PLACE.lon;
const STEP_MS = 600000;   // הווידג'ט מתקדם לבד כל 10 דקות

const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
// [יום, לילה]
const K = {
  ground: P("#CBE6FF", "#0B2C47"), ink: P("#062B4A", "#FFFFFF"), soft: P("#416380", "#BCC5CD"), bubble: P("#B0D4F6", "#27496A"),
  accent: P("#0F55B5", "#8CCBFF"), onAccent: P("#FFFFFF", "#0B2C47"), cloud: P("#FFFFFF", "#DCE5EE"),
  track: P("#AAC6E0", "#345066"), storm: P("#D9571A", "#F58A4B"),
};
const STRENGTH = [K.track, P("#5C97D8", "#A8C4C0"), P("#0F55B5", "#74B6FF"), P("#062B4A", "#2E7DFF"), K.storm, K.storm, K.storm];   // לפי הדרגה בסולם העוצמות של האתר: יבש, טפטוף, קל, בינוני, חזק...

const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const gap = n => ({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(n) });
const stack = (n, more) => ({ ...more, verticalArrangement: Arrangement.spacedBy(n) });
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const rtl = text => "\u200F" + text + "\u200F";   // סימני פיסוק ומספרים בצד הנכון של המשפט
const push = (w = 1) => Spacer(M.weight(w));
const space = h => Spacer(M.height(h));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const strokeOf = width => ({ style: Stroke({ width, cap: StrokeCap.Round }) });
const CLOCK = new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jerusalem" });
const hhmm = ms => CLOCK.format(new Date(ms));
