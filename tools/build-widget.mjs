// בונה את widget.js לווידג'ט: הליבה המשותפת עם האתר (ממוזערת), ואחריה קבצי widget/ui לפי הסדר.
// קבצי ui הם סקריפט אחד שמחולק לקבצים, בלי import: המארח של הווידג'ט לא תומך במודולים.
// הרצה: npm run widget
import {execFileSync} from 'node:child_process';
import {cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const root = join(import.meta.dirname, '..'), dist = join(root, 'widget/dist'), tmp = mkdtempSync(join(tmpdir(), 'widget-'));
try {
  // עותק בלי מספרי הגרסה, כדי שכל מודול ייכנס פעם אחת
  for (const dir of ['js', 'widget']) cpSync(join(root, dir), join(tmp, dir), {recursive: true});
  for (const f of readdirSync(join(tmp, 'js'))){ const p = join(tmp, 'js', f); writeFileSync(p, readFileSync(p, 'utf8').replace(/\?v=\d+/g, '')); }
  const core = execFileSync('npx', ['-y', 'esbuild@0.28.2', join(tmp, 'widget/core.js'), '--bundle', '--minify', '--charset=utf8', '--format=iife', '--global-name=Core', '--target=es2022'], {encoding: 'utf8'});
  const ui = readdirSync(join(root, 'widget/ui')).sort().map(f => readFileSync(join(root, 'widget/ui', f), 'utf8')).join('');
  mkdirSync(dist, {recursive: true});
  writeFileSync(join(dist, 'widget.js'), core + ui);
} finally { rmSync(tmp, {recursive: true}); }
