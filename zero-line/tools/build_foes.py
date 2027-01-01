"""The Glared and The Lamplighter, built on the CC0 MakeHuman body with the same skeleton as hero.glb."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from mh import *
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree
HJ, hacc = glb(S+'/orig/hero.glb'); HN = HJ['nodes']; JN = [HN[i]['name'] for i in HJ['skins'][0]['joints']]; PAR = {HN[c]['name']: x['name'] for x in HN for c in x.get('children', []) if 'mesh' not in HN[c]}
RIG = json.load(open(D+'rigs/default.mhskel')); WJ = json.load(open(D+'rigs/default_weights.mhw'))['weights']; B0, UV0, G = base(); NV = len(B0)
mhn = lambda b: b.replace('.', '_')
def owner(b):
    while mhn(b) not in JN: b = RIG['bones'][b]['parent']
    return JN.index(mhn(b))
W0 = np.zeros((NV, len(JN)))
for b, l in WJ.items():
    k = owner(b)
    for v, w in l: W0[int(v), k] += w
W0 /= np.maximum(W0.sum(1, keepdims=True), 1e-9)
rng = np.random.default_rng(11); LAT = rng.random((64, 64, 64))
def noise(p):
    i = np.floor(p).astype(int); f = p-i; f = f*f*(3-2*f); r = 0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r = r+LAT[(i[:,0]+a)&63, (i[:,1]+b)&63, (i[:,2]+c)&63]*np.abs(1-a-f[:,0])*np.abs(1-b-f[:,1])*np.abs(1-c-f[:,2])
    return r
def body(mix, scale):
    v = B0.copy()
    for n, w in mix.items(): v += target(n)*w
    k = .1*scale; foot = v[np.unique([c[0] for f in G['body'] for c in f])][:,1].min(); v = (v-[0,foot,0])*k
    jp = {b: v[RIG['joints'][RIG['bones'][{x.replace('.','_'): x for x in RIG['bones']}[b]]['head']]].mean(0) for b in JN}
    return v, jp, k
quads = lambda g: np.array([[c[0] for c in f] for f in G[g]])
def cc(q, A):
    """one Catmull-Clark step; A = per-vertex table (position, weights, morphs...)"""
    u, inv = np.unique(q, return_inverse=True); q = inv.reshape(q.shape); A = A[u]; n = len(u); m = len(q)
    e = np.sort(np.stack([q, np.roll(q, -1, 1)], 2).reshape(-1, 2), 1); eu, ei, cn = np.unique(e, axis=0, return_inverse=True, return_counts=True); ei = ei.reshape(m, 4)
    F = A[q].mean(1); mid = A[eu].mean(1); fs = np.zeros_like(mid)
    for k in range(4): np.add.at(fs, ei[:,k], F)
    E_ = np.where((cn == 2)[:,None], (mid*2+fs)/4, mid)
    bd = cn == 1; val = np.zeros(n); fa = np.zeros_like(A); ra = np.zeros_like(A); nf = np.zeros(n)
    for k in range(4): np.add.at(fa, q[:,k], F); np.add.at(nf, q[:,k], 1)
    for k in (0,1): np.add.at(ra, eu[:,k], mid); np.add.at(val, eu[:,k], 1)
    V_ = (fa/nf[:,None]+2*ra/val[:,None]+(val[:,None]-3)*A)/val[:,None]
    bv = np.zeros(n, bool); bs = np.zeros_like(A)
    for k in (0,1): bv[eu[bd,k]] = True; np.add.at(bs, eu[bd,k], mid[bd])
    V_[bv] = (A[bv]*2+bs[bv])/4
    a = n+m; qq = np.concatenate([np.stack([q[:,k], a+ei[:,k], np.full(m, 0)+n+np.arange(m), a+ei[:,k-1]], 1) for k in range(4)])
    return qq, np.concatenate([V_, F, E_])
tris = lambda q: np.concatenate([q[:,[0,1,2]], q[:,[0,2,3]]])
def smooth(q, p, n, k=.5):
    e = np.concatenate([q[:,[i,(i+1)%4]] for i in range(4)]); L = coo_matrix((np.ones(len(e)*2), (np.r_[e[:,0],e[:,1]], np.r_[e[:,1],e[:,0]])), shape=(len(p),)*2).tocsr(); d = np.maximum(1, np.asarray(L.sum(1)).ravel())
    for _ in range(n): p = p*(1-k)+k*(L @ p)/d[:,None]
    return p
def top4(W):
    i = np.argsort(-W, 1)[:,:4]; w = np.take_along_axis(W, i, 1); w = w/np.maximum(w.sum(1, keepdims=True), 1e-9); w = np.round(w*255).astype(int); w[:,0] += 255-w.sum(1); return i.astype('u1'), w.astype('u1')
def mesh(name, p, f, W, col, uv=None, tg=None):
    f = np.asarray(f); u, inv = np.unique(f, return_inverse=True); f = inv.reshape(f.shape); p = p[u]; W = W[u]; col = np.broadcast_to(col, (len(W) if np.ndim(col)==1 else len(col), 4)); col = col if len(col) == len(u) else col[u]
    J, w = top4(W); m = {'name': name, 'attrs': {'POSITION': (np.round(p*8192)/8192).astype('f4'), 'NORMAL': np.round(normals(p, f)*127).astype('i1'), 'JOINTS_0': J, 'WEIGHTS_0': w, 'COLOR_0': np.round(np.clip(col, 0, 1)*255).astype('u1')}, 'idx': f}
    if uv is not None: m['attrs']['TEXCOORD_0'] = uv[u].astype('f4')
    if tg: m['names'] = list(tg); m['targets'] = [np.round(tg[k][u]*8192)/8192 for k in tg]
    return m
def joined(ms):  # merge same-named rigid parts
    by = {}
    for m in ms: by.setdefault(m['name'], []).append(m)
    out = []
    for n, l in by.items():
        if len(l) == 1: out.append(l[0]); continue
        o = {'name': n, 'attrs': {k: np.concatenate([x['attrs'][k] for x in l]) for k in l[0]['attrs']}}; b = 0; f = []
        for x in l: f.append(x['idx']+b); b += len(x['attrs']['POSITION'])
        o['idx'] = np.concatenate(f); ks = next((x['names'] for x in l if x.get('names')), None)
        if ks: o['names'] = ks; o['targets'] = [np.concatenate([x['targets'][i] if x.get('targets') else np.zeros((len(x['attrs']['POSITION']),3)) for x in l]) for i in range(len(ks))]
        out.append(o)
    return out
bone = lambda b, n: np.eye(len(JN))[np.full(n, JN.index(b))]
# ---- hard-surface parts
def tube(path, r, n=10, cap=True):
    path = np.array(path, float); m = len(path); r = np.broadcast_to(r, m); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); up = np.array([.13,.97,.21]); P = []
    a = np.cross(t[0], up); a /= np.linalg.norm(a)
    for i in range(m):
        a = a-t[i]*(a@t[i]); a /= np.linalg.norm(a); b = np.cross(t[i], a); th = np.arange(n)/n*2*np.pi; P.append(path[i]+r[i]*(np.cos(th)[:,None]*a+np.sin(th)[:,None]*b))
    f = []
    for i in range(m-1):
        for k in range(n): a_, b_ = i*n+k, i*n+(k+1)%n; f += [[a_, b_, b_+n], [a_, b_+n, a_+n]]
    P = np.concatenate(P)
    if cap:
        P = np.r_[P, path[:1], path[-1:]]; c = m*n
        for k in range(n): f += [[c, (k+1)%n, k], [c+1, (m-1)*n+k, (m-1)*n+(k+1)%n]]
    return P, np.array(f)
def lathe(prof, n=24, flute=0, hexed=False):
    prof = np.array(prof, float); th = (np.arange(n)+.5*hexed)/n*2*np.pi; P = []
    for r, y in prof: rr = r*(1-flute*(np.arange(n)%2)*(r > .03)); P.append(np.c_[np.cos(th)*rr, np.full(n, y), np.sin(th)*rr])
    f = []
    for i in range(len(prof)-1):
        for k in range(n): a, b = i*n+k, i*n+(k+1)%n; f += [[a, a+n, b+n], [a, b+n, b]]
    return np.concatenate(P), np.array(f)
def faceted(p, f): return p[f].reshape(-1, 3), np.arange(len(f)*3).reshape(-1, 3)
def spline(pts, n):
    pts = np.array(pts, float); t = np.linspace(0, len(pts)-1, n); from scipy.interpolate import CubicSpline; return CubicSpline(np.arange(len(pts)), pts)(t)
def rigid(name, pf, b, col, at=(0,0,0)): p, f = pf; return mesh(name, p+np.array(at), f, bone(b, len(p)), np.array([*col, 1.]))
def strands(roots, dirs, L, width, grav, seg, hang, tg, rootdisp, b, shade):
    n = len(roots); P = []; T = []; d = dirs/np.linalg.norm(dirs, axis=1, keepdims=True); p = roots.copy(); side = np.cross(d, rng.normal(size=(n,3))); side /= np.linalg.norm(side, axis=1, keepdims=True); wob = rng.normal(size=(n,3))*.25
    for s in range(seg+1):
        w = width*(1-.75*s/seg); P += [p-side*w, p+side*w]; T += [d, d]; d = d+np.array([0,-grav,0])+wob/seg*np.sin(s*1.7); d /= np.linalg.norm(d, axis=1, keepdims=True); p = p+d*(L/seg)[:,None]
    P = np.stack(P, 1).reshape(-1, 3); T = np.stack(T, 1).reshape(-1, 3); k = 2*(seg+1); f = np.concatenate([[[2*s,2*s+1,2*s+3],[2*s,2*s+3,2*s+2]] for s in range(seg)]); F = (np.arange(n)[:,None,None]*k+f[None]).reshape(-1, 3)
    c = np.repeat(shade*rng.uniform(.6, 1, n), k); m = mesh('hair', P, F, bone(b, len(P)), np.c_[c,c,c,np.ones(len(c))], tg={q: np.repeat(v, k, 0) for q, v in rootdisp.items()} if tg else None)
    m['attrs']['_TAN'] = np.round(T*127).astype('i1'); return m
DOM = W0.argmax(1); isb = lambda *n: np.isin(DOM, [JN.index(x) for x in JN if x.split('_')[0] in n])
def shell(q, v, W, off, n=1, fold=.006, freq=(9,26,9), sm=2, extra=None):
    A = np.c_[v, W] if extra is None else np.c_[v, W, extra]
    for _ in range(n): q, A = cc(q, A)
    p = smooth(q, A[:,:3], sm); nn = normals(p, tris(q)); k = noise(p*np.array(freq))*.6+noise(p*np.array(freq)*2.3+7)*.4; k = 1-np.abs(k*2-1); o = off if np.ndim(off) == 0 else off
    p = p+nn*(o+(k-.5)*fold*2)[:,None]; return q, p, A[:,3:3+W.shape[1]], A[:,3+W.shape[1]:]
def save(name, ms, jp, extra=()):
    nodes = [{'name': b, 'translation': (jp[b]-(jp[PAR[b]] if PAR.get(b) in jp else 0)).tolist()} for b in JN]
    for i, b in enumerate(JN):
        ch = [k for k, c in enumerate(JN) if PAR.get(c) == b]
        if ch: nodes[i]['children'] = ch
    ms = joined(ms); root = len(nodes); nodes.append({'name': name, 'children': [JN.index('root')]}); ibm = np.tile(np.eye(4), (len(JN),1,1)); ibm[:,3,:3] = [-jp[b] for b in JN]
    for i, m in enumerate(ms): nodes.append({'name': m['name'], 'mesh': i, 'skin': 0}); nodes[root]['children'].append(len(nodes)-1)
    for m in joined(list(extra)):
        m['attrs'].pop('JOINTS_0'); m['attrs'].pop('WEIGHTS_0'); ms.append(m); nodes.append({'name': m['name'], 'mesh': len(ms)-1}); nodes[root]['children'].append(len(nodes)-1)
    write_glb(f'{S}/{name}_raw.glb', nodes, [{'joints': list(range(len(JN))), 'ibm': ibm.reshape(-1,16)}], ms, [root]); print(name, {m['name']: len(m['idx']) for m in ms}, 'height', max(m['attrs']['POSITION'][:,1].max() for m in ms).round(2))
def grey(p, lo, hi): k = noise(p*14)*.6+noise(p*40)*.4; c = lo+(hi-lo)*k; return np.c_[c, c, c, np.ones(len(c))]

# ================= THE GLARED: a person burned hollow by the light
def glared():
    v, jp, k = body({'macrodetails/caucasian-male-young': .6, 'macrodetails/caucasian-male-old': .4, 'macrodetails/universal-male-young-minmuscle-minweight': .6, 'macrodetails/universal-male-old-minmuscle-minweight': .4, 'expression/units/caucasian/mouth-open': .62, 'expression/units/caucasian/eyebrows-left-inner-up': .8, 'expression/units/caucasian/eyebrows-right-inner-up': .8}, 1.08)
    Q = quads('body'); ms = []; hj = jp['head']
    keep = (isb('head','neck01','wrist','lowerarm01','spine01','spine02','orbicularis03','clavicle') | np.array([b.startswith('finger') for b in JN])[DOM])[Q].any(1) & (v[Q].mean(1)[:,1] > 1.0*1.08)
    keep |= isb('wrist','lowerarm01')[Q].any(1) | np.array([b.startswith('finger') for b in JN])[DOM][Q].any(1)
    q = Q[keep]; hq = (v[q].mean(1)[:,1] > hj[1]-.07) & (np.abs(v[q].mean(1)[:,0]) < .2)
    a, A = cc(q[hq], np.c_[v, W0]); ms.append(mesh('skin', A[:,:3], tris(a), A[:,3:], grey(A[:,:3], .55, 1))); ms.append(mesh('skin', v, tris(q[~hq]), W0, grey(v, .55, 1)))
    for s in 'lr': e = quads(f'helper-{s}-eye'); ms.append(mesh('lamp', v, tris(e), W0, np.ones(4)))
    u = np.unique(quads('helper-tongue')); c = v[u].mean(0); p, f = lathe([(.001,-.014),(.02,-.008),(.024,0),(.02,.008),(.001,.014)], 12); ms.append(rigid('lamp', (p, f), 'head', (1,1,1), c+[0,0,-.01]))
    # trousers
    y = v[Q].mean(1)[:,1]; leg = isb('upperleg01','lowerleg01','root','foot')[Q].any(1) & (y > .09) & (y < jp['root'][1]+.12)
    hem = np.clip((v[:,1]-.1)/.16, 0, 1)[:,None]; q, p, w, x = shell(Q[leg], v, W0, .011, 1, .007, extra=hem); c = grey(p, .5, 1); c[:,3] = x[:,0]; ms.append(mesh('cloth', p, tris(q), w, c))
    # shirt, torn open
    sh = (isb('spine01','spine02','spine04','clavicle','upperarm01','root')[Q].any(1)) & (y > jp['root'][1]-.05) & (y < jp['neck01'][1]+.03) & ~isb('lowerarm01')[Q].any(1)
    f_ = np.clip(np.abs(v[:,0])/.07, 0, 1)*(v[:,2] > jp['spine01'][2])+(v[:,2] <= jp['spine01'][2]); f_ = np.clip(f_, .25, 1)[:,None]; q, p, w, x = shell(Q[sh], v, W0, .008, 1, .006, extra=f_); c = grey(p, .6, 1); c[:,3] = x[:,0]; ms.append(mesh('shirt', p, tris(q), w, c))
    # shoes
    sq = Q[isb('foot','toe1-1')[Q].all(1) & (y < .13)]; q, p, w, _ = shell(sq, v, W0, .017, 1, .001, sm=32); p[:,1] = np.maximum(p[:,1], -.004); ms.append(mesh('boot', p, tris(q), w, grey(p, .6, 1)))
    # long ragged raincoat: the back and sides of the skirt helper, joined to a jacket shell
    sk = quads('helper-skirt'); sy = v[:,1]; lo = sy[np.unique(sk)].min(); hi = sy[np.unique(sk)].max(); W = W0.copy()
    WS = np.zeros_like(W0); t = np.clip((hi-sy)/(hi-lo), 0, 1); L = v[:,0] > 0; WS[:,JN.index('root')] = 1-t*.55; WS[:,JN.index('upperleg01_L')] = np.clip(.5+v[:,0]*4, 0, 1)*t*.55; WS[:,JN.index('upperleg01_R')] = np.clip(.5-v[:,0]*4, 0, 1)*t*.55
    zc = v[np.unique(sk),2].mean(); back = (v[sk].mean(1)[:,2] < zc+.03) | (np.abs(v[sk].mean(1)[:,0]) > .11); sk = sk[back & (v[sk].mean(1)[:,1] > .3)]
    edge = np.clip((sy-.32)/.5, 0, 1)[:,None]; q, p, w, x = shell(sk, v, WS, .02, 2, .014, (16,3,16), 3, extra=edge); c = grey(p, .5, 1); c[:,3] = x[:,0]; ms.append(mesh('coat', p, tris(q), w, c))
    jk = (isb('spine01','spine02','spine04','clavicle','upperarm01','lowerarm01','root')[Q].any(1)) & (y > jp['root'][1]-.02) & (y < jp['neck01'][1]+.045) & ~isb('wrist')[Q].any(1) & ~((np.abs(v[Q].mean(1)[:,0]) < .075) & (v[Q].mean(1)[:,2] > jp['spine01'][2]+.02))
    al = np.clip(1.6-np.linalg.norm(v-np.where(L[:,None], jp['upperarm01_L'], jp['upperarm01_R']), axis=1)/.3*isb('lowerarm01','upperarm01'), 0, 1)[:,None]; q, p, w, x = shell(Q[jk], v, W0, .019, 1, .011, (10,20,10), 3, extra=al); c = grey(p, .5, 1); c[:,3] = x[:,0]; ms.append(mesh('coat', p, tris(q), w, c))
    # hood: shell of the skull, pushed out and back, open at the face
    hd = isb('head','neck01','neck02')[Q].any(1) & (y > jp['neck01'][1]-.02); m = v[Q].mean(1); face = (m[:,2] > hj[2]+.045) & (np.abs(m[:,0]) < .085*1.08) & (m[:,1] < hj[1]+.165); ear = (np.abs(m[:,0]) > .078) & (np.abs(m[:,1]-hj[1]-.02) < .07)
    hv = v.copy(); d = hv-(hj+[0,.05,0]); d /= np.linalg.norm(d, axis=1, keepdims=True); hv += d*.028; hv[:,2] -= .016*np.clip((hv[:,1]-hj[1])/.1, 0, 1)
    hq = Q[hd & ~face]; u = np.unique(hq); sm_ = hv.copy(); inv = -np.ones(NV, int); inv[u] = np.arange(len(u)); sm_[u] = smooth(inv[hq], hv[u], 14, .6)+d[u]*.022
    q, p, w, _ = shell(hq, sm_, W0, .004, 1, .006, (9,14,9), 1); ms.append(mesh('coat', p, tris(q), w, grey(p, .5, 1)))
    save('glared', ms, jp)

# ================= THE LAMPLIGHTER
def lamplighter():
    sc = 1.42; v, jp, k = body({'macrodetails/caucasian-male-old': 1, 'macrodetails/universal-male-old-maxmuscle-maxweight': .55, 'macrodetails/universal-male-old-maxmuscle-averageweight': .45}, sc); T = {n: sum(target(x) for x in l)*k for n, l in FACE.items()}; K = list(T)
    Q = quads('body'); y = v[Q].mean(1)[:,1]; ms = []; hj = jp['head']; X_ = np.c_[v, W0, *[T[n] for n in K]]; nj = len(JN)
    fing = np.array([b.startswith(('finger','wrist')) for b in JN])[DOM]; hq = isb('head','neck01','orbicularis03')[Q].any(1) | ((y > jp['neck01'][1]) & (np.abs(v[Q].mean(1)[:,0]) < .2))
    a, A = cc(Q[hq], X_); p = A[:,:3]; eye = np.minimum(np.linalg.norm(p-jp['eye_L'], axis=1), np.linalg.norm(p-jp['eye_R'], axis=1)); mc = v[np.unique(quads('helper-tongue'))].mean(0); lip = np.linalg.norm((p-mc-[0,0,.03])*[1,1.9,1], axis=1)
    n0 = noise(p*18)*.5+noise(p*55)*.5; col = np.array([.60,.40,.32])*(.82+.3*n0)[:,None]; col = col*(1-.35*np.clip(1-eye/.045, 0, 1))[:,None]+np.array([.06,-.02,-.02])*np.clip(1-np.abs(eye-.07)/.03, 0, 1)[:,None]; col = np.where((lip < .036)[:,None], np.array([.46,.25,.22]), col)
    ms.append(mesh('skin', p, tris(a), A[:,3:3+nj], np.c_[col, np.ones(len(col))], tg={n: A[:,3+nj+3*i:6+nj+3*i] for i, n in enumerate(K)}))
    hands = Q[fing[Q].any(1)]; a, A = cc(hands, np.c_[v, W0]); p = A[:,:3]; n0 = noise(p*18); ms.append(mesh('skin', p, tris(a), A[:,3:], np.c_[np.array([.5,.33,.27])*(.7+.5*n0)[:,None], np.ones(len(p))]))
    for g, c in (('helper-upper-teeth',(.72,.62,.45)), ('helper-lower-teeth',(.68,.58,.42)), ('helper-tongue',(.5,.24,.22))): ms.append(mesh('teeth', v, tris(quads(g)), bone('head', NV), np.array([*c,1.]), tg=T))
    ea = {n: hacc(i) for n, i in next(m for m in HJ['meshes'] if m['name'] == 'eye')['primitives'][0]['attributes'].items()}; ei = hacc(next(m for m in HJ['meshes'] if m['name'] == 'eye')['primitives'][0]['indices']).reshape(-1,3)
    ep = ea['POSITION'].astype('f8'); hw = {'eye_L': 1, 'eye_R': -1}; rr = np.linalg.norm(v[np.unique(quads('helper-l-eye'))]-jp['eye_L'], axis=1).max()
    for b, s in hw.items():
        sel = ep[:,0]*s > 0; c = (ep[sel].max(0)+ep[sel].min(0))/2; c[2] = ep[sel][:,2].max()-(np.ptp(ep[sel][:,0])/2); r = np.ptp(ep[sel][:,0])/2; pp = (ep-c)/r*rr*1.0+jp[b]; f = ei[sel[ei].all(1)]; ms.append(mesh('eye', pp, f, bone(b, len(pp)), np.ones(4), uv=ea['TEXCOORD_0']))
    # beard, moustache, brows, side hair
    tq = tris(Q[hq]); c = v[tq].mean(1); nn = np.cross(v[tq[:,1]]-v[tq[:,0]], v[tq[:,2]]-v[tq[:,0]]); ar = np.linalg.norm(nn, axis=1); nn /= ar[:,None]+1e-12; e1 = np.minimum(np.linalg.norm(c-jp['eye_L'],axis=1), np.linalg.norm(c-jp['eye_R'],axis=1)); rel = (c-hj)/sc; mr = (c-mc)/sc
    lipz = (np.abs(mr[:,0]) < .026) & (np.abs(mr[:,1]) < .010); front = nn[:,2] > -.2
    beard = ((mr[:,1] < .024) & (mr[:,1] > -.075) & (rel[:,2] > .012) & (np.abs(mr[:,0]) < .08) & ~lipz & ~((mr[:,1] > .004) & (np.abs(mr[:,0]) > .03) & (rel[:,2] > .055)) & front)
    eyeup = np.minimum(np.linalg.norm((c-jp['eye_L']-np.array([0,.024,.012])*sc)*[.55,2.2,1], axis=1), np.linalg.norm((c-jp['eye_R']-np.array([0,.024,.012])*sc)*[.55,2.2,1], axis=1)); brow = (eyeup < .017*sc) & (nn[:,2] > .1)
    side = (rel[:,1] > -.01) & (rel[:,1] < .11) & (rel[:,2] < .035) & (np.abs(nn[:,0]) > .0) & ~((np.abs(rel[:,0]) > .078) & (rel[:,1] < .05))
    def plant(mask, n, L, width, grav, lift, shade, seg=4):
        i = rng.choice(np.where(mask)[0], n, p=ar[mask]/ar[mask].sum()); r = rng.random((n,2)); r = np.where((r.sum(1) > 1)[:,None], 1-r, r); bc = np.c_[1-r.sum(1), r]; P = (v[tq[i]]*bc[...,None]).sum(1); dsp = {q: (T[q][tq[i]]*bc[...,None]).sum(1) for q in K}
        ms.append(strands(P-nn[i]*.002, nn[i]*lift+np.array([0,-1,.15])+rng.normal(size=(n,3))*.12, L*sc*rng.uniform(.6,1.1,n), width, grav, seg, 0, True, dsp, 'head', shade))
    plant(beard & (mr[:,1] < -.012), 2600, .105, .0021, .10, .75, .92, 5); plant(beard & (mr[:,1] >= -.012), 1100, .035, .0016, .2, .6, .85); plant(brow, 420, .020, .0012, .05, 1.0, .8, 2); plant(side, 1700, .075, .002, .22, .8, .8)
    # clothes: trousers, heavy coat, boots
    leg = isb('upperleg01','lowerleg01','root','foot')[Q].any(1) & (y > .2) & (y < jp['root'][1]+.14); q, p, w, _ = shell(Q[leg], v, W0, .018, 1, .014, (6,14,6)); ms.append(mesh('cloth', p, tris(q), w, grey(p, .5, 1)))
    bq = Q[isb('foot','toe1-1','lowerleg01')[Q].all(1) & (y < .46)]; q, p, w, _ = shell(bq, v, W0, .030, 1, .003, sm=45); low = p[:,1] < .03; p[low] = p[low]*[1,1,1]+normals(p, tris(q))[low]*[.016,0,.016]; p[:,1] = np.maximum(p[:,1], -.006); ms.append(mesh('boot', p, tris(q), w, grey(p, .5, 1)))
    for s in 'LR':
        an = jp['lowerleg01_'+s]; ft = jp['foot_'+s]; c0 = an+(ft-an)*.62; P, f = tube([c0+[0,.03,0], c0, c0-[0,.03,0]], [.118,.124,.118], 20, False); ms.append(rigid('metal', (P+[0,0,-.01], f), 'lowerleg01_'+s, (.5,.42,.34)))
    jk = isb('spine01','spine02','spine04','clavicle','upperarm01','lowerarm01','root')[Q].any(1) & (y > jp['root'][1]-.05) & (y < jp['neck01'][1]+.03) & ~fing[Q].any(1); q, p, w, _ = shell(Q[jk], v, W0, .032, 1, .018, (5,11,5), 4); ms.append(mesh('coat', p, tris(q), w, grey(p, .5, 1)))
    sk = quads('helper-skirt'); hi = v[np.unique(sk),1].max(); lo = v[np.unique(sk),1].min(); t = np.clip((hi-v[:,1])/(hi-lo), 0, 1); WS = np.zeros_like(W0); WS[:,0] = 0; WS[:,JN.index('root')] = 1-t*.6; WS[:,JN.index('upperleg01_L')] = np.clip(.5+v[:,0]*3, 0, 1)*t*.6; WS[:,JN.index('upperleg01_R')] = np.clip(.5-v[:,0]*3, 0, 1)*t*.6
    m = v[sk].mean(1); zc = v[np.unique(sk),2].mean(); sk = sk[~((np.abs(m[:,0]) < .07) & (m[:,2] > zc)) & (m[:,1] > .34)]; edge = np.clip((v[:,1]-.36)/.35, 0, 1)[:,None]; q, p, w, x = shell(sk, v, WS, .04, 2, .022, (9,1.5,9), 3, extra=edge); c = grey(p, .5, 1); c[:,3] = x[:,0]; ms.append(mesh('coat', p, tris(q), w, c))
    # collar, belt, shoulder plates
    nk = jp['neck01']; P, f = lathe([(.20,-.03),(.215,.03),(.235,.10),(.25,.15),(.237,.152),(.215,.09),(.19,.02)], 36); th = np.arctan2(P[:,2], P[:,0]); P[:,1] -= np.clip(np.sin(th)*1.3, 0, 1)*.20; P[:,2] *= .92; ms.append(rigid('coat', (P, f), 'spine01', (.8,.8,.8), nk+[0,.0,-.01]))
    wa = v[Q[(np.abs(y-jp['root'][1]-.13) < .03) & isb('root','spine04','spine02')[Q].any(1)]].reshape(-1,3); wa = wa[np.abs(wa[:,0]) < .45]; cx = (wa.max(0)+wa.min(0))/2; rx, rz = np.ptp(wa[:,0])/2+.055, np.ptp(wa[:,2])/2+.055; th = np.linspace(0, 2*np.pi, 49); by = jp['root'][1]+.13
    for dy, rr_ in ((.03,.016),(0,.02),(-.03,.016)): P, f = tube(np.c_[cx[0]+np.cos(th)*rx, np.full(49, by+dy), cx[2]+np.sin(th)*rz], rr_, 8, False); ms.append(rigid('boot', (P, f), 'root', (.7,.7,.7)))
    P, f = lathe([(.001,.024),(.03,.022),(.055,.014),(.062,0),(.05,-.004)], 6, hexed=True); P = P[:,[0,2,1]]; f = f[:,::-1]; ms.append(rigid('brass', faceted(P, f), 'root', (1,1,1), (0, by, cx[2]+rz+.012)))
    for s, sg in (('L',1),('R',-1)):
        c0 = jp['upperarm01_'+s]
        for i in range(3):
            P, f = lathe([(.001,.165),(.07,.155),(.125,.12),(.162,.06),(.175,0),(.165,0),(.15,.05),(.115,.105),(.06,.14),(.001,.15)], 28); P *= [1.0-.06*i, .95, 1.06-.05*i]; an = -sg*np.radians(18+26*i); R = np.array([[np.cos(an),-np.sin(an),0],[np.sin(an),np.cos(an),0],[0,0,1]]); P = P@R.T; ms.append(rigid('metal', (P, f), 'clavicle_'+s if i == 0 else 'upperarm01_'+s, (.62-.06*i,.55-.05*i,.48-.05*i), c0+[sg*(.01+.045*i), .035-.05*i, 0]))
    # chains and cable across the chest
    sp = jp['spine01']; ch = v[np.unique(Q[isb('spine01','spine02','spine04')[Q].all(1)])]; tr = cKDTree(ch[:,:2])
    fz = lambda x_, y_: max(ch[tr.query([x_, y_], k=14)[1]][:,2])+.062
    for off in (0, .045, .09):
        pts = [(x_, yy, fz(x_, yy)) for x_, yy in ((-.27,sp[1]+.17-off*.4),(-.16,sp[1]+.03-off),(0,sp[1]-.12-off),(.14,sp[1]-.25-off),(.24,sp[1]-.36-off))]; ln = spline(pts, 34); ms.append(rigid('cable', tube(ln, .0125, 8), 'spine01', (.5,.5,.5)))
    # the street lantern that grew around his head
    R0, R1, y0, y1 = .215, .285, hj[1]-.17, hj[1]+.34; hz = hj[2]+.03; ang = np.arange(6)/6*2*np.pi
    ring = lambda r, yy, w: tube([[np.cos(a)*r, yy, hz+np.sin(a)*r] for a in np.r_[ang, ang[:2]]][:7], w, 8, False)
    for r, yy, w in ((R0,y0,.016),(R0+.005,y0+.03,.010),(R1,y1,.018),(R1+.004,y1-.035,.010)): ms.append(rigid('metal', ring(r, yy, w), 'head', (.5,.44,.38)))
    for a in ang: ms.append(rigid('metal', tube(np.c_[np.cos(a)*np.linspace(R0,R1,6), np.linspace(y0,y1,6), hz+np.sin(a)*np.linspace(R0,R1,6)], .0125, 8), 'head', (.5,.44,.38)))
    P, f = lathe([(R1+.055,-.01),(R1+.06,.012),(R1+.02,.03),(.24,.075),(.19,.135),(.12,.18),(.085,.20),(.095,.215),(.095,.235),(.05,.25),(.03,.30),(.045,.32),(.03,.345),(.001,.42)], 6); ms.append(rigid('metal', faceted(P, f), 'head', (.42,.38,.34), (0, y1, hz)))
    P, f = lathe([(R1+.05,-.012),(.10,.10),(.001,.13)], 6); ms.append(rigid('metal', faceted(P, f[:,::-1]), 'head', (.9,.75,.5), (0, y1, hz)))
    for i, a in enumerate(ang): a2 = ang[(i+1)%6]; mid = (a+np.pi/6)%(2*np.pi); 
    for i in range(6):
        a, a2 = ang[i], ang[(i+1)%6]; zmid = np.sin(a)+np.sin(a2)
        if zmid > 1.5: continue   # front pane is broken out: his face shows
        q4 = np.array([[np.cos(a)*R0,y0,hz+np.sin(a)*R0],[np.cos(a2)*R0,y0,hz+np.sin(a2)*R0],[np.cos(a2)*R1,y1,hz+np.sin(a2)*R1],[np.cos(a)*R1,y1,hz+np.sin(a)*R1]]); ms.append(rigid('glass', (q4, np.array([[0,1,2],[0,2,3]])), 'head', (1,1,1)))
    P, f = lathe([(.001,0),(.03,.008),(.05,.04),(.045,.08),(.02,.10),(.001,.105)], 16); ms.append(rigid('lamp', (P, f), 'head', (1,1,1), (0, y1-.09, hz-.03)))
    # three gooseneck lamps rising out of his back
    bk = jp['spine01']+[0,.02,-.16]
    shade = [(.001,.10),(.028,.095),(.035,.06),(.075,.045),(.115,.0),(.125,-.035),(.118,-.033),(.105,0),(.06,.035),(.001,.045)]
    for pts in ([(-.10,-.25,.02),(-.2,.1,-.16),(-.42,.52,-.14),(-.62,.72,.08),(-.68,.60,.24)], [(.10,-.25,.02),(.2,.1,-.16),(.40,.44,-.18),(.60,.58,.02),(.67,.44,.16)], [(0,-.28,.02),(.02,.2,-.26),(-.06,.86,-.32),(.10,1.18,-.06),(.13,1.10,.14)]):
        ln = spline(np.array(pts)+bk, 30); ms.append(rigid('metal', tube(ln, np.linspace(.036,.017,30), 10), 'spine01', (.45,.4,.35))); d = ln[-1]-ln[-2]; d /= np.linalg.norm(d); a = np.cross(d,[0,0,1.]); a /= np.linalg.norm(a); b = np.cross(a, d); R = np.stack([a, -d, b], 1)
        P, f = lathe(shade, 20); ms.append(rigid('metal', (P@R.T+ln[-1], f), 'spine01', (.45,.4,.35))); P, f = lathe([(.001,-.045),(.03,-.035),(.045,-.005),(.03,.03),(.001,.04)], 14); ms.append(rigid('lamp', (P@R.T+ln[-1], f), 'spine01', (1,1,1)))
        for i in (8, 15, 22): P, f = tube(ln[i-1:i+2], .034, 12, False); ms.append(rigid('brass', (P, f), 'spine01', (.8,.8,.8)))
    # his weapon: an uprooted lamp post, along +Y, grip near the origin
    post = []; P, f = lathe([(.001,-1.0),(.17,-1.0),(.18,-.95),(.15,-.9),(.15,-.82),(.11,-.78),(.085,-.66),(.07,-.62),(.085,-.6),(.07,-.57),(.05,-.5),(.046,.9),(.06,.93),(.075,.95),(.06,.97),(.045,1.0),(.04,1.5),(.06,1.53),(.10,1.56),(.10,1.58),(.03,1.6)], 20, flute=.1); post.append(rigid('post', (P, f), 'root', (.5,.45,.4)))
    for a in ang: post.append(rigid('post', tube([[np.cos(a)*.10,1.58,np.sin(a)*.10],[np.cos(a)*.16,1.98,np.sin(a)*.16]], .009, 6), 'root', (.5,.45,.4)))
    P, f = lathe([(.20,-.01),(.205,.01),(.15,.05),(.07,.12),(.05,.14),(.06,.15),(.02,.19),(.001,.26)], 6); post.append(rigid('post', faceted(P, f), 'root', (.42,.38,.34), (0,1.98,0)))
    P, f = lathe([(.001,0),(.05,.03),(.075,.12),(.06,.24),(.001,.30)], 14); post.append(rigid('postlamp', (P, f), 'root', (1,1,1), (0,1.62,0)))
    r_ = np.random.default_rng(5)
    for i in range(7): a = i*.9; P, f = tube([[np.cos(a)*.1,-.97,np.sin(a)*.1],[np.cos(a)*.16,-1.1-r_.random()*.08,np.sin(a)*.16],[np.cos(a)*.15,-1.2-r_.random()*.16,np.sin(a)*.2]], [.03,.022,.008], 6); post.append(rigid('post', (P, f), 'root', (.35,.33,.3)))
    save('lamplighter', ms, jp, post)
{'glared': glared, 'lamplighter': lamplighter}[sys.argv[1]]()
