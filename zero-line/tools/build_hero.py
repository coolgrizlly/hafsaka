"""hero.glb (the user's model) -> two game versions with facial expressions, teeth and lighter hair. Geometry he already has is not redesigned."""
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from mh import *
from scipy.spatial import cKDTree
F = np.load(S+'/fit.npz'); A, t = F['A'], F['t']
j, acc = glb(S+'/orig/hero.glb'); M = {m['name']: m['primitives'][0] for m in j['meshes']}
V, T, G = base(); V = V+target('macrodetails/caucasian-male-young')+target('macrodetails/universal-male-young-averagemuscle-averageweight')
tri = np.array([[f[a][0], f[b][0], f[c][0]] for f in G['body'] for a, b, c in ((0,1,2),(0,2,3))]); N = normals(V, tri)
used = np.unique(tri); hm = used[V[used,1] > 5.8]
D_ = {k: sum(target(n) for n in v)[:] @ A.T for k, v in FACE.items()}
P = V @ A.T + t
tree = cKDTree(np.c_[P[hm], N[hm]*.015])
def carry(p, n, far=None):
    d, i = tree.query(np.c_[p, n*.015], k=5); w = 1/(d+1e-4)**2; w /= w.sum(1, keepdims=True)
    f = np.ones(len(p)) if far is None else np.clip(1-(d[:,0]-far)/far, 0, 1)
    return {k: (w[...,None]*v[hm][i]).sum(1)*f[:,None] for k, v in D_.items()}
def get(n): return {k: acc(v) for k, v in M[n]['attributes'].items()}, acc(M[n]['indices']).reshape(-1, 3)
def q(a, k): return np.round(a*(127 if k == 'i1' else 255)).astype(k)
def pack(at):
    o = {}
    for k, v in at.items():
        if k in ('POSITION','TEXCOORD_0'): o[k] = (np.round(v*16384)/16384).astype('f4')
        elif k in ('NORMAL','_TAN'): o[k] = q(v/(np.linalg.norm(v,axis=1,keepdims=True)+1e-9), 'i1')
        elif k in ('COLOR_0','WEIGHTS_0'): o[k] = q(v, 'u1')
        else: o[k] = v.astype('u1')
    return o
K = list(FACE); out = []
for n in M:
    if n == 'hair': continue
    at, ix = get(n); m = {'name': n, 'attrs': pack(at), 'idx': ix}
    if n == 'skin':
        p, nn = at['POSITION'].astype('f8'), at['NORMAL']; c = carry(p, nn/np.linalg.norm(nn,axis=1,keepdims=True))
        # smooth the carried motion over the mesh so the face folds softly
        from scipy.sparse import coo_matrix, diags
        e = np.r_[ix[:,[0,1]], ix[:,[1,2]], ix[:,[2,0]]]; Aj = coo_matrix((np.ones(len(e)*2), (np.r_[e[:,0],e[:,1]], np.r_[e[:,1],e[:,0]])), shape=(len(p),)*2).tocsr(); L = diags(1/np.maximum(1, np.asarray(Aj.sum(1)).ravel())) @ Aj
        for k in K:
            for _ in range(4): c[k] = c[k]*.5+(L @ c[k])*.5
        fade = np.clip((p[:,1]-1.62)/.05, 0, 1)[:,None]
        m['targets'] = [np.round(c[k]*fade*16384)/16384 for k in K]; m['names'] = K
        print('max motion mm', {k: round(np.linalg.norm(c[k],axis=1).max()*1000, 1) for k in K}, 'mouth line y', p[np.argmax(np.linalg.norm(c['jawOpen'],axis=1))])
    out.append(m)
# teeth and tongue, hidden until he speaks
names = [x.get('name') for x in j['nodes']]; joints = j['skins'][0]['joints']; head = joints.index(names.index('head'))
vs = []; fs = []; cs = []; tg = {k: [] for k in K}; b0 = 0
for g, col in (('helper-upper-teeth',(232,222,205)), ('helper-lower-teeth',(222,211,194)), ('helper-tongue',(150,70,66))):
    f = np.array([[c[0] for c in x] for x in G[g]]); u, inv = np.unique(f, return_inverse=True); inv = inv.reshape(f.shape)
    vs.append(P[u]); cs += [(*col,255)]*len(u); fs += [inv[:,[0,1,2]]+b0, inv[:,[0,2,3]]+b0]; b0 += len(u)
    for k in K: tg[k].append(D_[k][u])
vs = np.concatenate(vs); fs = np.concatenate(fs); nn = normals(vs, fs); J = np.zeros((len(vs),4),'u1'); J[:,0] = head; W = np.zeros((len(vs),4),'u1'); W[:,0] = 255
out.append({'name':'teeth','attrs':{'POSITION':vs.astype('f4'),'NORMAL':q(nn,'i1'),'JOINTS_0':J,'WEIGHTS_0':W,'COLOR_0':np.array(cs,'u1')},'idx':fs,'targets':[np.concatenate(tg[k]) for k in K],'names':K})
# hair: thin strands, grouped so a light version can keep fewer, wider ones
at, ix = get('hair'); hp = at['POSITION'].astype('f8'); first = np.unique(ix.min(1)[np.r_[True, ix.min(1)[1:] > ix[:-1].max(1)]])
ends = np.r_[first[1:], len(hp)]; rng = np.random.default_rng(3); headw = np.array(j['nodes'][names.index('head')]['translation'])
def hair(keep):
    pick = np.sort(rng.choice(len(first), int(len(first)*keep), replace=False)); new = -np.ones(len(hp), int); sel = np.concatenate([np.arange(first[i], ends[i]) for i in pick]); new[sel] = np.arange(len(sel))
    p = hp.copy(); a = np.arange(0, len(p)-1, 2); c = (p[a]+p[a+1])/2; k = min(3.2, keep**-.62); p[a] = c+(p[a]-c)*k; p[a+1] = c+(p[a+1]-c)*k
    f = ix[(new[ix] >= 0).all(1)]; o = {kk: v[sel] for kk, v in at.items()}; o['POSITION'] = p[sel]; return o, new[f]
hw = None
def head_world():
    par = {c: i for i, x in enumerate(j['nodes']) for c in x.get('children', [])}; i = names.index('head'); r = np.zeros(3)
    while i is not None: r += np.array(j['nodes'][i].get('translation', [0,0,0])); i = par.get(i)
    return r
hw = head_world(); nodes = [{k: v for k, v in x.items() if k in ('name','translation','rotation','children','scale')} for x in j['nodes'] if 'mesh' not in x]
mi = [i for i, x in enumerate(j['nodes']) if 'mesh' in x]; assert min(mi) > max(joints); re = {}; 
for i, x in enumerate(j['nodes']):
    if 'mesh' not in x: re[i] = len(re)
for x in nodes:
    if 'children' in x: x['children'] = [re[c] for c in x['children'] if c in re]; 
    if not x.get('children'): x.pop('children', None)
for tier, keep in (('hi', .5), ('lo', .13)):
    o, f = hair(keep); mm = list(out); c = carry(o['POSITION']+hw, o['NORMAL']/np.linalg.norm(o['NORMAL'],axis=1,keepdims=True), far=.006)
    mm.append({'name':'hair','attrs':pack(o),'idx':f,'targets':[np.round(c[k]*16384)/16384 for k in K],'names':K})
    ns = [dict(x) for x in nodes]; root = re[names.index('hero')]; ns[root] = dict(ns[root]); ch = list(ns[root].get('children', [])); hn = re[names.index('head')]; ns[hn] = dict(ns[hn])
    for i, m in enumerate(mm):
        ns.append({'name': m['name'], 'mesh': i, **({} if m['name'] == 'hair' else {'skin': 0})}); (ns[hn].setdefault('children', []) if m['name'] == 'hair' else ch).append(len(ns)-1)
    ns[hn]['children'] = list(ns[hn]['children']); ns[root]['children'] = ch
    for x in nodes:  # keep the template clean for the next tier
        if x.get('name') == 'head': x['children'] = [c for c in x['children'] if c < len(nodes)]
    write_glb(f'{S}/hero_{tier}_raw.glb', ns, [{'joints':[re[i] for i in joints],'ibm':acc(j['skins'][0]['inverseBindMatrices'])}], mm, [root]); print(tier, 'hair tris', len(f))
