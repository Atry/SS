#!/usr/bin/env python3
"""Assemble the GitHub Pages site.

Every save-incompatible line of the game lives at its own path, named after the
first version of that line (e.g. /v3.1/). Frozen older lines are committed under
releases/<path>/index.html. The current line is built from src/ into the path
named in SAVE_LINE, which also records the save key that line uses.

When a change breaks saves (the localStorage save key in src/game.js changes):
  1. copy the previous dist/index.html to releases/<old path>/index.html
  2. write "<new version> <new save key>" into SAVE_LINE
The build fails if the save key changed without updating SAVE_LINE.
"""
import os, re, shutil, subprocess, sys, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'site')
line, key = open(os.path.join(ROOT, 'SAVE_LINE'), encoding='utf-8').read().split()
js = open(os.path.join(ROOT, 'src/game.js'), encoding='utf-8').read()
found = re.search(r"throne-cards-save-v\d+", js).group(0)
if found != key:
    sys.exit(f"Save key in src/game.js is {found}, but SAVE_LINE says {key}. "
             "A save-breaking change needs a new path: freeze the old build into releases/ and update SAVE_LINE.")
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
shutil.copy(os.path.join(ROOT, 'dist/index.html'), os.path.join(SITE, line, 'index.html'))
cur = re.search(r"const VERSION='([^']+)'", js).group(1)
def vkey(v): return [int(x) for x in v.lstrip('v').split('.')]
items = ''.join(f'<li><a href="./{d}/">{html.escape(d)}</a>（旧版，存档与新版不通用）</li>' for d in sorted(lines, key=vkey, reverse=True))
page = f'''<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>王座与卡牌</title><meta http-equiv="refresh" content="0; url=./{line}/">
<style>:root{{color-scheme:light dark}}body{{font-family:sans-serif;max-width:640px;margin:40px auto;padding:0 16px;line-height:1.6}}</style></head>
<body><h1>王座与卡牌</h1><p>正在打开最新版 <a href="./{line}/">{html.escape(cur)}</a>……</p>
<p>每个存档互不兼容的版本放在各自的路径下，旧存档请在对应版本里继续：</p><ul><li><a href="./{line}/">{html.escape(line)}</a>（最新，当前为 {html.escape(cur)}）</li>{items}</ul></body></html>
'''
open(os.path.join(SITE, 'index.html'), 'w', encoding='utf-8').write(page)
open(os.path.join(SITE, '.nojekyll'), 'w').close()
print('site/: current', cur, 'at', line, '; frozen:', ', '.join(lines))
