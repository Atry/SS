#!/usr/bin/env python3
"""Assemble the single-file game: src/shell_head.html + src/extra.css + src/shell_body.html + src/game.js -> dist/index.html."""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(p): return open(os.path.join(ROOT, p), encoding='utf-8').read()
js = rd('src/game.js')
ver = re.search(r"const VERSION='([^']+)'", js).group(1)
head = rd('src/shell_head.html').replace('<title>三国&amp;沙盘</title>', f'<title>三国&amp;沙盘 {ver}</title>')
out = head + rd('src/extra.css') + '</style>' + rd('src/shell_body.html') + '<script>\n' + js + '\n</script>\n</body>\n</html>\n'
os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
open(os.path.join(ROOT, 'dist/index.html'), 'w', encoding='utf-8').write(out)
print('wrote dist/index.html', ver, len(out), 'bytes')
