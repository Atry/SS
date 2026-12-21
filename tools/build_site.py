#!/usr/bin/env python3
"""Assemble the GitHub Pages site.

Versions follow semver, and only a major version may break saves. Each major
version is deployed at /v<major>/. Frozen older majors are committed under
releases/v<major>/index.html; the current major is built from src/.
SAVE_LINE holds "<major> <save key>" for the current major.

When a change breaks saves (the localStorage save key in src/game.js changes):
  1. copy the previous dist/index.html to releases/v<old major>/index.html
  2. bump the major version in src/game.js and write "<new major> <new save key>" into SAVE_LINE
The build fails if the save key or the major version disagrees with SAVE_LINE.
"""
import os, re, shutil, subprocess, sys, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
major, key = open(os.path.join(ROOT, 'SAVE_LINE'), encoding='utf-8').read().split()
line = 'v' + major
js = open(os.path.join(ROOT, 'src/game.js'), encoding='utf-8').read()
found = re.search(r"throne-cards-save-v\d+", js).group(0)
if found != key:
    sys.exit(f"Save key in src/game.js is {found}, but SAVE_LINE says {key}. "
             "A save-breaking change needs a new path: freeze the old build into releases/ and update SAVE_LINE.")
cur = re.search(r"const VERSION='v?(\d+)\.(\d+)\.(\d+)'", js)
if not cur:
    sys.exit('VERSION in src/game.js must be semver, e.g. v4.2.0')
if cur.group(1) != major:
    sys.exit(f'VERSION major {cur.group(1)} does not match SAVE_LINE major {major}.')
if os.path.exists(os.path.join(ROOT, 'releases', line)):
    sys.exit(f"releases/{line} already exists; the current line must use a new path.")
subprocess.run([sys.executable, os.path.join(ROOT, 'tools/build.py')], check=True)
shutil.rmtree(SITE, ignore_errors=True)
os.makedirs(SITE)
lines = []
for d in sorted(os.listdir(os.path.join(ROOT, 'releases'))):
    shutil.copytree(os.path.join(ROOT, 'releases', d), os.path.join(SITE, d))
    lines.append(d)
os.makedirs(os.path.join(SITE, line))
# Files in static/ (such as a site verification file) go to the site root as they are.
for f in os.listdir(os.path.join(ROOT, 'static')) if os.path.isdir(os.path.join(ROOT, 'static')) else []:
    shutil.copy(os.path.join(ROOT, 'static', f), os.path.join(SITE, f))
shutil.copy(os.path.join(ROOT, 'dist/index.html'), os.path.join(SITE, line, 'index.html'))
cur = re.search(r"const VERSION='([^']+)'", js).group(1)
def vkey(v): return int(v.lstrip('v'))
items = ''.join(f'<li><a href="./{d}/">{html.escape(d)}</a>（旧版，存档与新版不通用）</li>' for d in sorted(lines, key=vkey, reverse=True))
page = f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>三国与沙盘</title><meta http-equiv="refresh" content="0; url=./{line}/">
<style>:root{{color-scheme:light dark}}body{{font-family:sans-serif;max-width:640px;margin:40px auto;padding:0 16px;line-height:1.6}}</style></head>
<body><h1>三国与沙盘</h1><p>正在打开最新版 <a href="./{line}/">{html.escape(cur)}</a>……</p>
<p>每个存档互不兼容的版本放在各自的路径下，旧存档请在对应版本里继续：</p><ul><li><a href="./{line}/">{html.escape(line)}</a>（最新，当前为 {html.escape(cur)}）</li>{items}</ul></body></html>
'''
open(os.path.join(SITE, 'index.html'), 'w', encoding='utf-8').write(page)
# Every game page imports saves handed over in the URL fragment (#import=<json>) by the old claude.ai artifacts,
# which now redirect here. Keys already present are kept; a slot list is merged by slot id.
IMPORTER = """<script>(function(){try{var h=location.hash;if(h.indexOf('#import=')!==0)return;var d=JSON.parse(decodeURIComponent(h.slice(8)));var n=0;
for(var k in d){var v=d[k];var cur=localStorage.getItem(k);if(cur===null){localStorage.setItem(k,v);n++;continue}
if(/-slots$/.test(k)){try{var a=JSON.parse(cur),b=JSON.parse(v),ids={};a.forEach(function(x){ids[x.id]=1});b.forEach(function(x){if(!ids[x.id]){a.push(x);n++}});localStorage.setItem(k,JSON.stringify(a))}catch(e){}}}
history.replaceState(null,'',location.pathname+location.search);if(n)sessionStorage.setItem('ss-imported',String(n))}catch(e){}})();</script>"""
for d in os.listdir(SITE):
    f = os.path.join(SITE, d, 'index.html')
    if d.startswith('v') and os.path.exists(f):
        t = open(f, encoding='utf-8').read()
        if 'ss-imported' not in t:
            t = t.replace('<head>', '<head>' + IMPORTER, 1)
            open(f, 'w', encoding='utf-8').write(t)
open(os.path.join(SITE, '.nojekyll'), 'w').close()
print('site/: current', cur, 'at', line, '; frozen:', ', '.join(lines))
