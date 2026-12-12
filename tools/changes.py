#!/usr/bin/env python3
"""Builds data/changes.json (Settings -> What's new) from docs/build_log.md.
Run before each push: python3 tools/changes.py   (the validator checks it's up to date)."""
import json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def build():
    log = open(os.path.join(ROOT, 'docs', 'build_log.md'), encoding='utf-8').read().split('\n')
    out, cur = [], None
    for line in log:
        m = re.match(r'^##\s+(v[0-9][^\s]*)\s*(?:[—-]+\s*)?(.*)$', line)
        if m:
            title = m.group(2).strip(); date = ''
            d = re.search(r'\(([A-Z][a-z]{2}\w*\.? \d{1,2}, \d{4})\)\s*$', title)
            if d: date = d.group(1); title = title[:d.start()].strip()
            cur = {'v': m.group(1), 'date': date, 'title': title, 'items': []}; out.append(cur); continue
        if line.startswith('## '): cur = None; continue
        if cur is None: continue
        b = re.match(r'^\s*[-*]\s+(.*)$', line)
        if b:
            text = re.sub(r'`([^`]*)`', r'\1', b.group(1)).replace('**', '').strip()
            if line.startswith('  ') and cur['items']: cur['items'][-1] += ' ' + text
            else: cur['items'].append(text)
        elif line.strip() and cur['items'] and not line.startswith('#'): cur['items'][-1] += ' ' + line.strip()
    return {'_about': 'Generated from docs/build_log.md by tools/changes.py. Newest first. Do not edit by hand.', 'versions': out}
if __name__ == '__main__':
    data = build(); s = json.dumps(data, indent=1, ensure_ascii=False) + '\n'; p = os.path.join(ROOT, 'data', 'changes.json')
    if '--check' in sys.argv:
        ok = os.path.exists(p) and open(p, encoding='utf-8').read() == s; print('changes.json up to date' if ok else 'changes.json is out of date: run python3 tools/changes.py'); sys.exit(0 if ok else 1)
    open(p, 'w', encoding='utf-8').write(s); print(len(data['versions']), 'versions')
