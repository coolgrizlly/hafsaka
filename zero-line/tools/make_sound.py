"""Original score (six synced layers) and all sound effects, synthesised from scratch. python3 make_sound.py"""
import numpy as np, subprocess, os, sys
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100; O = os.path.dirname(os.path.abspath(__file__))+'/../audio'; R = np.random.default_rng(8); os.makedirs(O+'/sfx', exist_ok=True); os.makedirs(O+'/music', exist_ok=True)
T = lambda d: np.arange(int(d*SR))/SR
def f(x, lo=None, hi=None, n=2): return sosfilt(butter(n, [lo, hi] if lo and hi else lo or hi, 'band' if lo and hi else 'high' if lo else 'low', fs=SR, output='sos'), x)
nz = lambda d: R.standard_normal(int(d*SR))
def env(n, a, d, p=1): t = np.arange(n)/SR; return np.minimum(1, t/max(a,1e-4))*np.exp(-np.maximum(0, t-a)/d)**p
def sweep(f0, f1, d, k): t = T(d); return np.sin(2*np.pi*np.cumsum(f1+(f0-f1)*np.exp(-t/k))/SR)
def verb(x, sec=1.6, wet=.25, hi=4500): n = int(sec*SR); ir = f(R.standard_normal(n), None, hi)*np.exp(-np.arange(n)/SR*6.9/sec); ir /= np.sqrt((ir**2).sum()); return np.r_[x, np.zeros(n)]+wet*np.r_[fftconvolve(x, ir), 0]
def mix(*l): n = max(int(t*SR)+len(x) for t, x in l); y = np.zeros(n); [y.__setitem__(slice(int(t*SR), int(t*SR)+len(x)), y[int(t*SR):int(t*SR)+len(x)]+x) for t, x in l]; return y
def save(p, x, br='96k', peak=.89, trim=True):
    x = np.atleast_2d(x); x = x/(np.abs(x).max()+1e-9)*peak
    if trim: e = np.abs(x).max(0) > .002; x = x[:, :len(e)-np.argmax(e[::-1])]; k = min(400, x.shape[1]); x[:, -k:] *= np.linspace(1, 0, k)
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(len(x)),'-i','-','-b:a',br,f'{O}/{p}.mp3'], input=x.T.astype('f4').tobytes(), check=True)
sat = lambda x, k=2: np.tanh(x*k)/np.tanh(k)
def metal(fs, d, dec): t = T(d); return sum(np.sin(2*np.pi*q*t+i)*np.exp(-t*dec*(1+.35*i))/(1+.3*i) for i, q in enumerate(fs))
def voice(f0s, form, d, rough=.25):  # throat model: pulses through moving formants
    n = int(d*SR); f0 = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(f0s)), f0s)*(1+.03*f(R.standard_normal(n), None, 9)*12); ph = np.cumsum(f0)/SR; s = (ph % 1)**3*2-.5+R.standard_normal(n)*rough; y = np.zeros(n)
    for c, bw, g in form: y += f(s, c-bw, c+bw)*g
    return y
def sfx():
    for i in (1,2,3): d = .28; save(f'sfx/hit{i}', sat(sweep(190+20*i, 62, d, .025)*env(int(d*SR), .001, .07)*1.2+f(nz(d), 500, 3200+500*i)*env(int(d*SR), .0005, .018)*.9+f(nz(d), None, 300)*env(int(d*SR), .001, .05)*1.5, 2.2))
    for i in (1,2): d = .7; save(f'sfx/heavy{i}', verb(sat(sweep(160, 38-4*i, d, .05)*env(int(d*SR), .001, .2)*1.6+f(nz(d), 300, 2500)*env(int(d*SR), .0005, .035)+f(nz(d), None, 180)*env(int(d*SR), .002, .14)*2.4, 2.6), 1.1, .2))
    for n, d, c in (('whoosh',.3,900),('whoosh_h',.5,480)): w = f(nz(d), c*.5, c*3)*np.sin(np.linspace(0, np.pi, int(d*SR)))**2.5; save('sfx/'+n, w, peak=.6)
    for i in (1,2,3,4): d = .16; save(f'sfx/step{i}', sweep(120+i*8, 60, d, .02)*env(int(d*SR), .001, .03)+f(nz(d), 900+i*250, 5200)*env(int(d*SR), .004, .022)*.5, peak=.5)
    d = .35; save('sfx/land', sweep(110, 45, d, .03)*env(int(d*SR), .001, .09)+f(nz(d), 400, 3000)*env(int(d*SR), .001, .04)*.5, peak=.7)
    d = .42; save('sfx/hurt', sat(sweep(140, 50, d, .04)*env(int(d*SR), .001, .11)*1.4+f(nz(d), 200, 1400)*env(int(d*SR), .001, .05)*1.3, 3))
    d = 1.15; t = T(d); save('sfx/charge', verb((np.sin(2*np.pi*np.cumsum(70*2**(t/d*3.2))/SR)*.6+f(nz(d), 1500, 9000)*.25+np.sin(2*np.pi*np.cumsum(141*2**(t/d*3.2))/SR)*.4)*(t/d)**1.8, .6, .2), peak=.8)
    d = 2.6; n = int(d*SR); b = sat(sweep(210, 24, d, .12)*env(n, .002, .7)*2.2+f(nz(d), None, 900)*env(n, .001, .5)*2+f(nz(d), 900, 7000)*env(n, .0005, .16)*.9, 3); save('sfx/blast', verb(mix((0, b), (.05, f(nz(2), None, 260)*env(int(2*SR), .1, .7)*2)), 3, .45, 3000), '128k')
    def collapse(d, k): return mix(*[(q := float(R.uniform(0, d*.8)), (sweep(R.uniform(90,200), R.uniform(35,60), .35, .03)*env(int(.35*SR), .001, .08)*2+f(nz(.35), 200, R.uniform(1200,4000))*env(int(.35*SR), .001, .05)*1.2)*(1-q/d)*R.uniform(.3,1)) for _ in range(k)], (0, f(nz(d), None, 200)*env(int(d*SR), .15, d*.4)*2.4))
    save('sfx/collapse', verb(sat(collapse(3.4, 60), 1.2), 2.2, .35), '112k'); save('sfx/rubble', verb(collapse(1.1, 16), .8, .2), peak=.7)
    save('sfx/glass', verb(mix(*[(float(R.exponential(.16)), metal([R.uniform(2200,7800)*q for q in (1,1.51,2.27)], .3, 16)*R.uniform(.2,1)) for _ in range(34)], (0, f(nz(.25), 3000, 12000)*env(int(.25*SR), .001, .05)*3)), .7, .2), peak=.6)
    save('sfx/clang', verb(metal([146,233,371,497,702,1130,1710], 1.8, 2.4)+f(nz(1.8), 1500, 7000)*env(int(1.8*SR), .0005, .02)*2, 1.4, .3)); save('sfx/clang2', verb(metal([196,311,440,690,1010,1490], .9, 5)+f(nz(.9), 1500, 7000)*env(int(.9*SR), .0005, .015)*2, .8, .2), peak=.7)
    d = 1.6; n = int(d*SR); save('sfx/slam', verb(mix((0, sat(sweep(130, 27, d, .08)*env(n, .001, .45)*2.4+f(nz(d), None, 700)*env(n, .001, .22)*2, 3)), (0, metal([92,151,233,410], 1.6, 3)*.8), (.03, collapse(.9, 14)*.6)), 1.8, .35), '112k')
    for i, fs in enumerate(([92,118,84],[75,70,98,64],[120,150,105]), 1): save(f'sfx/moan{i}', verb(voice(fs, [(520,130,1),(980,160,.7),(2500,300,.3)], 1.1+.25*i, .5)*np.sin(np.linspace(0, np.pi, int((1.1+.25*i)*SR)))**.7, 1.6, .4, 3000), peak=.55)
    save('sfx/shriek', verb(voice([180,420,390,300], [(800,200,1),(1900,300,.9),(3300,400,.6)], .8, .9)*env(int(.8*SR), .04, .4), 1, .3), peak=.6); d = 1.3; save('sfx/burnout', verb(f(nz(d), 700, 7000)*env(int(d*SR), .25, .35)+voice([150,60], [(600,200,.9)], d, .7)*env(int(d*SR), .05, .4), 1, .3), peak=.65)
    save('sfx/roar', verb(sat(voice([58,84,92,80,52], [(330,120,1.2),(760,160,1),(1900,400,.4)], 2, .6)*np.sin(np.linspace(0, np.pi, 2*SR))**.5, 3)+metal([92,151,233], 2, 1.2)*.25, 2.4, .5, 3000), '112k')
    d = 2.2; t = T(d); save('sfx/memory', verb(sum(np.sin(2*np.pi*q*(1-.02*t)*t)*np.exp(-((t-.9-i*.12)/.35)**2)*(.6 if i % 2 else 1) for i, q in enumerate((1174.7,880,698.5,587.3,440)))+f(nz(d), 3000, 9000)*(t/d)**3*.25, 2.5, .6), peak=.6)
    save('sfx/pickup', verb(mix((0, metal([587.3,1174.7], .5, 7)), (.09, metal([880,1760], .5, 7)), (.18, metal([1174.7,2349], .7, 5))), 1.4, .4), peak=.5); save('sfx/ui', metal([740,1480], .12, 40), peak=.35); save('sfx/click', mix((0, f(nz(.02), 1200, 6000)), (.06, f(nz(.03), 600, 4000)*1.2)), peak=.5)
    d = .9; n = int(d*SR); save('sfx/heart', mix((0, sweep(75, 38, .3, .03)*env(int(.3*SR), .004, .07)), (.24, sweep(65, 34, .3, .03)*env(int(.3*SR), .004, .07)*.7)), peak=.8); save('sfx/dodge', f(nz(.34), 500, 2600)*np.sin(np.linspace(0, np.pi, int(.34*SR)))**2, peak=.5); save('sfx/wave', verb(f(nz(.9), None, 500)*env(int(.9*SR), .03, .3)*2+sweep(90, 40, .9, .2)*env(int(.9*SR), .01, .3), .8, .3))
    n = 12*SR; w = f(R.standard_normal(n+SR), 120, 900)*(.5+.5*f(R.standard_normal(n+SR), None, .25)*60)+f(R.standard_normal(n+SR), None, 90)*1.6; w[:SR] = w[:SR]*np.linspace(0,1,SR)+w[n:]*np.linspace(1,0,SR); save('sfx/wind', w[:n], '80k', .5, False)
# ---------- score: D minor, 92 bpm, 8 bars. Every layer wraps its own tail, so the loop is seamless.
BPM = 92; B = 60/BPM; L = int(round(32*B*SR)); mid = lambda m: 440*2**((m-69)/12)
class Tr:
    def __init__(s): s.y = np.zeros((2, L))
    def put(s, beat, x, pan=0, g=1): i = (int(beat*B*SR)+np.arange(len(x))) % L; np.add.at(s.y[0], i, x*g*np.cos((pan+1)*np.pi/4)); np.add.at(s.y[1], i, x*g*np.sin((pan+1)*np.pi/4))
    def out(s, name, sec=2.6, wet=.3, hi=4500, peak=.8):
        z = []
        for c in s.y: n = int(sec*SR); ir = f(R.standard_normal(n), 120, hi)*np.exp(-np.arange(n)/SR*6.9/sec); ir /= np.sqrt((ir**2).sum()); z.append(c+wet*np.fft.irfft(np.fft.rfft(c)*np.fft.rfft(np.r_[ir, np.zeros(L-n)]), L))
        z = np.array(z); pad = SR//2; z = np.concatenate([z[:, -pad:], z, z[:, :pad]], 1); save('music/'+name, z, '112k', peak, False)
def saw(fr, d, det=(0,), cut=1800, a=.3, rel=.6):
    t = T(d+rel); y = np.zeros(len(t))
    for c in det: q = fr*2**(c/1200); k = np.arange(1, int(min(30, 6000/q))+1); ph = R.random(); y += sum(np.sin(2*np.pi*q*j*t+ph*j)/j for j in k)
    return f(y/len(det), None, cut)*np.minimum(1, t/a)*np.minimum(1, np.maximum(0, (d+rel-t)/rel))
def taiko(p=1, d=1.0): n = int(d*SR); return sat(sweep(120*p, 46*p, d, .05)*env(n, .002, .26)*1.5+f(nz(d), 90, 800)*env(n, .001, .05)*1.2, 2)
CH = [(50,[62,65,69]),(50,[62,65,69]),(46,[62,65,70]),(46,[58,65,70]),(43,[58,62,67]),(43,[58,62,67]),(45,[57,61,64]),(45,[57,61,64])]
def music():
    a = Tr()
    for b, (r, ch) in enumerate(CH):
        for i, m in enumerate(ch): a.put(b*4, saw(mid(m), 4*B, (-7,0,6), 900, .9, 1.2), (i-1)*.5, .22)
        a.put(b*4, saw(mid(r-12), 4*B, (-4,4), 260, .5, 1), 0, .6)
    for b, m in ((2,74),(3,77),(4,76),(10,72),(11,74),(18,74),(19,70),(20,69),(26,73),(27,76),(28,74)): t = T(3); a.put(b, sum(np.sin(2*np.pi*mid(m)*k*t)*np.exp(-t*(1.6+k*.9))/k**1.6 for k in (1,2,3,4)), .2, .34)
    a.out('pad', 3.6, .6)
    p = Tr()
    for b, (r, ch) in enumerate(CH):
        for e in range(16): acc = 1 if e % 4 == 0 else .55 if e % 2 == 0 else .38; n = r-12+(12 if e in (3,11,14) else 0); d = .2; x = saw(mid(n), .12, (-5,5), 900+500*acc, .004, .1); p.put(b*4+e*.25, x, 0, acc*.9)
    p.out('pulse', .8, .10)
    d = Tr()
    for b in range(8):
        for q, pz, g in ((0,1,1),(.75,1.2,.5),(1.5,1,.7),(2,.9,.95),(2.75,1.25,.5),(3.25,1.1,.6),(3.5,1,.7)): d.put(b*4+q, taiko(pz), (pz-1)*2, g)
        for e in range(16): d.put(b*4+e*.25, f(nz(.07), 5000, 12000)*env(int(.07*SR), .001, .014), .35, .32 if e % 4 == 2 else .15)
        for q in (1,3): d.put(b*4+q, f(nz(.3), 900, 6000)*env(int(.3*SR), .001, .07)+sweep(240, 160, .3, .02)*env(int(.3*SR), .001, .05), -.1, .6)
    for e in range(8): d.put(30+e*.25, taiko(1.3-.05*e, .5), 0, .35+e*.07)
    d.out('drums', 1.6, .2)
    h = Tr()
    for b, (r, ch) in enumerate(CH):
        for q, l in ((0,1.6),(2.5,.9)) if b % 2 == 0 else ((0,2.6),):
            for m in (r-12, r, r+7): h.put(b*4+q, sat(saw(mid(m), l*B, (-9,0,9), 1500, .03, .5)*1.6, 1.6), R.uniform(-.4,.4), .4)
    h.out('brass', 2.2, .35)
    s = Tr()
    for b, (r, ch) in enumerate(CH):
        pat = [ch[0]+12, ch[1]+12, ch[2]+12, ch[1]+12, ch[0]+24, ch[2]+12, ch[1]+12, ch[2]+12]
        for e in range(16): m = pat[e % 8]; s.put(b*4+e*.25, saw(mid(m), .11, (-8,8), 3400, .008, .12), .5 if e % 2 else -.5, .5 if e % 4 else .8)
    s.out('strings', 1.6, .3)
    c = Tr()
    for b, (r, ch) in enumerate(CH):
        for i, m in enumerate([x+12 for x in ch]+[ch[0]]):
            n = int((4*B+.8)*SR); t = np.arange(n)/SR; vb = mid(m)*(1+.006*np.sin(2*np.pi*5.1*t+i)); ph = np.cumsum(vb)/SR; src = (ph % 1)*2-1; y = f(src, 560, 860)*1.2+f(src, 980, 1300)*.7+f(src, 2500, 3100)*.25; c.put(b*4, y*np.minimum(1, t/.35)*np.minimum(1, (n/SR-t)/.8), (i-1.5)*.4, .4)
    c.out('choir', 3.4, .6)
    open(O+'/music/loop.json','w').write('{"start":%.6f,"end":%.6f,"beat":%.6f}' % (.25, .25+L/SR, B))
{'sfx': sfx, 'music': music}[sys.argv[1]]()
