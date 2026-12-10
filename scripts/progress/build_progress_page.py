#!/usr/bin/env python3
"""Turn docs/agencyos/16-progress-report.md into one self-contained HTML page.

Usage: python3 scripts/progress/build_progress_page.py <out.html>

Understands only the small markdown subset the report uses: headings, paragraphs,
bullets, numbered items, tables, **bold** and `code`. The report is the source of
truth; the page is rebuilt from it after every update.
"""
import html
import re
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parents[2] / 'docs/agencyos/16-progress-report.md'


def inline(text: str) -> str:
    text = html.escape(text)
    text = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', text)
    return re.sub(r'`(.+?)`', r'<code>\1</code>', text)


def cells(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip('|').split('|')]


def body(lines: list[str]) -> str:
    out: list[str] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
        elif line.startswith('## '):
            out.append(f'<h2>{inline(line[3:])}</h2>')
            i += 1
        elif line.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].startswith('|'):
                rows.append(lines[i])
                i += 1
            head, data = cells(rows[0]), [cells(r) for r in rows[2:]]
            numeric = [all(re.fullmatch(r'[\d.,]+%?', r[c]) for r in data if c < len(r)) and bool(data) for c in range(len(head))]
            th = ''.join(f'<th{" class=num" if numeric[c] else ""}>{inline(h)}</th>' for c, h in enumerate(head))
            tr = ''.join('<tr>' + ''.join(f'<td{" class=num" if numeric[c] else ""}>{inline(v)}</td>' for c, v in enumerate(r)) + '</tr>' for r in data)
            out.append(f'<div class="scroll"><table><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table></div>')
        elif line.startswith('- ') or re.match(r'\d+\. ', line):
            ordered = not line.startswith('- ')
            items: list[str] = []
            while i < len(lines) and (lines[i].startswith('- ') or re.match(r'\d+\. ', lines[i]) or lines[i].startswith('   ') and items):
                cur = lines[i]
                if cur.startswith('   '):
                    items[-1] += ' ' + cur.strip()
                else:
                    items.append(re.sub(r'^(- |\d+\. )', '', cur))
                i += 1
            tag = 'ol' if ordered else 'ul'
            out.append(f'<{tag}>' + ''.join(f'<li>{inline(t)}</li>' for t in items) + f'</{tag}>')
        else:
            para = [line]
            i += 1
            while i < len(lines) and lines[i].strip() and not lines[i].startswith(('#', '|', '- ')) and not re.match(r'\d+\. ', lines[i]):
                para.append(lines[i])
                i += 1
            out.append(f'<p>{inline(" ".join(p.strip() for p in para))}</p>')
    return '\n'.join(out)


def main(target: str) -> None:
    text = SRC.read_text()
    lines = text.splitlines()
    updated = re.search(r'\*\*Last updated:\*\*\s*(\S+)', text).group(1)
    pct = int(re.search(r'\*\*Overall progress: about (\d+)%\*\*', text).group(1))
    live = re.search(r'\*\*Live for real users: (\d+)%', text).group(1)
    first = next(i for i, l in enumerate(lines) if l.startswith('## '))
    page = TEMPLATE.replace('{{UPDATED}}', updated).replace('{{PCT}}', str(pct)).replace('{{LIVE}}', live).replace('{{BODY}}', body(lines[first:]))
    Path(target).write_text(page)


TEMPLATE = '''<title>AgencyOS Progress Report</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root{--bg:#f6f7f5;--panel:#ffffff;--fg:#1d2321;--muted:#5d6864;--line:#dde2de;--accent:#0f766e;--accent-soft:#d9efec;--warn:#9a5b00;--code:#eceeeb}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#141816;--panel:#1c211f;--fg:#e6ebe8;--muted:#9aa6a1;--line:#2c3430;--accent:#4fd1c0;--accent-soft:#1c3a36;--warn:#e0a84d;--code:#262d2a;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#141816;--panel:#1c211f;--fg:#e6ebe8;--muted:#9aa6a1;--line:#2c3430;--accent:#4fd1c0;--accent-soft:#1c3a36;--warn:#e0a84d;--code:#262d2a;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:15px/1.65 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding-block:0;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
main{max-width:860px;margin:0 auto;padding-block:32px 64px}
header{margin-bottom:28px}
.eyebrow{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
h1{font-size:30px;line-height:1.2;margin:6px 0 4px;text-wrap:balance}
.stats{display:flex;flex-wrap:wrap;gap:16px;align-items:stretch;margin-top:20px}
.stat{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:16px 18px;flex:1 1 260px;min-width:0}
.stat .big{font-size:44px;line-height:1;font-weight:700;font-variant-numeric:tabular-nums}
.stat .cap{color:var(--muted);font-size:13px;margin-top:6px}
.bar{height:10px;border-radius:5px;background:var(--accent-soft);overflow:hidden;margin-top:14px}
.bar>span{display:block;height:100%;background:var(--accent);width:{{PCT}}%}
h2{font-size:20px;margin:36px 0 10px;padding-top:18px;border-top:1px solid var(--line);text-wrap:balance}
p{margin:0 0 12px;max-width:68ch}
ul,ol{margin:0 0 14px;padding-left:22px;max-width:72ch}
li{margin:4px 0}
strong{font-weight:650}
code{background:var(--code);border-radius:4px;padding:1px 5px;font-size:.92em}
.scroll{overflow-x:auto;margin:10px 0 16px;border:1px solid var(--line);border-radius:8px;background:var(--panel)}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{padding:8px 12px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);white-space:nowrap}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
tr:last-child td{border-bottom:0}
footer{margin-top:40px;color:var(--muted);font-size:13px}
</style>
<main>
<header>
  <div class="eyebrow">Opticore Solutions &middot; updated {{UPDATED}}</div>
  <h1>AgencyOS progress report</h1>
  <div class="stats">
    <div class="stat"><div class="big">{{PCT}}%</div><div class="cap">of the full plan is built in code</div><div class="bar" role="img" aria-label="{{PCT}} percent built"><span></span></div></div>
    <div class="stat"><div class="big">{{LIVE}}%</div><div class="cap">live for real users. Nothing is deployed yet.</div></div>
  </div>
</header>
{{BODY}}
<footer>Source: docs/agencyos/16-progress-report.md in the project repository. This page is rebuilt from that file after each finished piece of work.</footer>
</main>
'''

if __name__ == '__main__':
    main(sys.argv[1])
