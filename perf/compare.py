import json, sys, statistics

def load(p):
    d = json.load(open(p))
    out = {}
    for r in d['results']:
        if 'metrics' not in r: continue
        key = (r['route'], r['viewport'], r['cache'], bool(r.get('slow3G')))
        out[key] = r['metrics']
    return out

b = load('perf/m35-baseline.json')
a = load(sys.argv[1] if len(sys.argv) > 1 else 'perf/m35-after.json')

keys = sorted(set(b) | set(a))
print(f"{'route':17} {'vp':12} {'c':4} {'metric':6} {'before':>9} {'after':>9} {'Δ%':>8}")
def fmt(v):
    if v is None: return 'N/A'
    return str(v)
for metric in ['lcp', 'cls', 'fcp', 'ttfb', 'tbt', 'totalBytes', 'reqCount']:
    for k in keys:
        if k[3]: continue  # skip slow3g in main table
        bm, am = b.get(k), a.get(k)
        if not bm or not am: continue
        bv, av = bm.get(metric), am.get(metric)
        if bv is None or av is None: continue
        if metric in ('cls',) :
            if abs(bv - av) < 0.002: continue
        elif metric in ('totalBytes', 'reqCount', 'lcp', 'fcp', 'ttfb', 'tbt'):
            if bv and abs(av - bv) / max(1, bv) < 0.05: continue
        else:
            continue
        delta = f"{((av-bv)/bv*100):+.1f}%" if bv else 'n/a'
        print(f"{k[0]:17} {k[1]:12} {'warm' if k[2]=='warm' else 'cold':4} {metric:6} {fmt(bv):>9} {fmt(av):>9} {delta:>8}")

print("\n== worst CLS before/after ==")
for label, data in (('before', b), ('after', a)):
    worst = sorted([(v['cls'], k) for k, v in data.items() if not k[3]], reverse=True)[:6]
    print(label, [(round(c, 4), k[0], k[1], k[2]) for c, k in worst])

print("\n== slow3G ==")
for k in keys:
    if not k[3]: continue
    bm, am = b.get(k), a.get(k)
    if bm and am:
        print(k, 'LCP', bm.get('lcp'), '->', am.get('lcp'), '| load', bm.get('load'), '->', am.get('load'), '| KB', bm.get('totalBytes', 0)//1024, '->', am.get('totalBytes', 0)//1024)

print("\n== per-route cold bytes & api count (desktop) ==")
for r in sorted(set(k[0] for k in keys)):
    bk, ak = (r, 'desktop', 'cold', False), (r, 'desktop', 'cold', False)
    if bk in b and ak in a:
        print(f"{r:17} bytes {b[bk]['totalBytes']:>7} -> {a[ak]['totalBytes']:>7} | req {b[bk]['reqCount']:>3} -> {a[ak]['reqCount']:>3} | lcp {b[bk]['lcp']} -> {a[ak]['lcp']} | cls {b[bk]['cls']} -> {a[ak]['cls']}")
