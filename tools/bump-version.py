#!/usr/bin/env python3
"""מעדכן את מספר הגרסה בקישורים לקבצי CSS/JS, כדי שדפדפנים לא ישתמשו בעותק ישן מהמטמון.
להריץ לפני כל commit:  python3 tools/bump-version.py"""
import re, time, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%Y%m%d%H%M')
pat = re.compile(r'((?:css|js)/[\w-]+\.(?:css|js)|\./[\w-]+\.js)(\?v=\d+)?(["\'])')
for f in [root / 'index.html', *sorted((root / 'js').glob('*.js'))]:
    s = f.read_text(encoding='utf-8')
    f.write_text(pat.sub(lambda m: f'{m[1]}?v={v}{m[3]}', s), encoding='utf-8')
print('version', v)
