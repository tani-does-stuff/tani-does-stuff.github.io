"""Check a Hexfield theme's resource colours: dark card text must stay readable on each (contrast >= 4.5:1
against the ink colour), and the five colours must stay apart (Lab distance >= 30, and >= 20 under a
deuteranopia simulation). Usage: python3 rescheck.py '#1d140c' '{"neon":{"Wire":"#ff8a3a", ...}}'"""
import itertools, json, sys
def lin(c): c=c/255; return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def rgb(h): h=h.lstrip('#'); return [int(h[i:i+2],16) for i in (0,2,4)]
def L(h): r,g,b=[lin(x) for x in rgb(h)]; return .2126*r+.7152*g+.0722*b
def cr(a,b): la,lb=sorted([L(a),L(b)],reverse=True); return (la+.05)/(lb+.05)
def lab(h):
    r,g,b=[lin(x) for x in rgb(h)]
    X=(r*.4124+g*.3576+b*.1805)/.95047; Y=r*.2126+g*.7152+b*.0722; Z=(r*.0193+g*.1192+b*.9505)/1.08883
    f=lambda t: t**(1/3) if t>.008856 else 7.787*t+16/116
    return 116*f(Y)-16, 500*(f(X)-f(Y)), 200*(f(Y)-f(Z))
def de(a,b): return sum((x-y)**2 for x,y in zip(lab(a),lab(b)))**.5
# deuteranopia simulation (Machado-ish matrix on linear rgb)
def deut(h):
    r,g,b=[lin(x) for x in rgb(h)]
    m=[[.367,.861,-.228],[.280,.673,.047],[-.012,.043,.969]]
    o=[max(0,min(1,sum(m[i][j]*v for j,v in enumerate((r,g,b))))) for i in range(3)]
    s=lambda v: 12.92*v if v<=.0031308 else 1.055*v**(1/2.4)-.055
    return '#'+''.join('%02x'%round(s(v)*255) for v in o)
ink=sys.argv[1]; themes=json.loads(sys.argv[2]); ok=True
for name,cols in themes.items():
    print(name)
    for n,c in cols.items():
        r=cr(ink,c); flag='' if r>=4.5 else '  <-- LOW'; ok&=r>=4.5
        print(f'  {n:12s} {c}  text contrast {r:4.1f}{flag}')
    for (a,ca),(b,cb) in itertools.combinations(cols.items(),2):
        d=de(ca,cb); dd=de(deut(ca),deut(cb))
        if d<30 or dd<20: print(f'  close: {a} / {b}  dE {d:.0f}  (colour-blind dE {dd:.0f})'); ok=False
print('ALL OK' if ok else 'NEEDS WORK')
