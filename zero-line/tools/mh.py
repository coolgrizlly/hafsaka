"""Readers for GLB files and the CC0 MakeHuman base mesh and targets."""
import json,struct,numpy as np,os
import sys
HERE=os.path.dirname(os.path.abspath(__file__));S=os.environ.get('ZL_WORK','/tmp/claude-0/s/145944216363/scratchpad');D=S+'/mh/tar/makehuman/data/'
def glb(p):
    d=open(p,'rb').read();n=struct.unpack('<I',d[12:16])[0];j=json.loads(d[20:20+n]);b=d[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];T={5126:'<f4',5120:'i1',5121:'u1',5123:'<u2',5125:'<u4',5122:'<i2'}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0);sz=np.dtype(T).itemsize*c;st=v.get('byteStride',sz)
        r=np.frombuffer(b,'u1',count=(a['count']-1)*st+sz,offset=o);r=np.lib.stride_tricks.as_strided(r,(a['count'],sz),(st,1)).copy().view(T).reshape(a['count'],c)
        if a.get('normalized'): r=r.astype('f4')/{'i1':127,'u1':255,'<u2':65535,'<i2':32767}[T]
        return r[:,0] if c==1 else r
    return j,acc
def base():
    V=[];T=[];G={};g=None
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v':V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt':T.append([float(x) for x in p[1:3]])
        elif p[0]=='g':g=p[1];G.setdefault(g,[])
        elif p[0]=='f':
            G[g].append([[int(y)-1 for y in x.split('/')[:2]] for x in p[1:]])
    return np.array(V),np.array(T),G
def target(n,N=19158):
    r=np.zeros((N,3))
    for l in open(D+'targets/'+n+'.target'):
        p=l.split()
        if len(p)==4 and p[0][0]!='#': r[int(p[0])]=[float(x) for x in p[1:]]
    return r
def normals(V, tri):
    n = np.cross(V[tri[:,1]]-V[tri[:,0]], V[tri[:,2]]-V[tri[:,0]]); o = np.zeros_like(V)
    for k in range(3): np.add.at(o, tri[:,k], n)
    return o/(np.linalg.norm(o, axis=1, keepdims=True)+1e-12)
# expression -> MakeHuman targets
X = lambda *n: ['expression/units/caucasian/'+k for k in n]
FACE = {'jawOpen': X('mouth-open'), 'pucker': X('mouth-pursing'), 'smile': X('mouth-corner-puller'), 'sad': X('mouth-depression'), 'press': X('mouth-compression'),
        'stretch': X('mouth-retraction'), 'browDown': X('eyebrows-left-down','eyebrows-right-down'), 'browUp': X('eyebrows-left-inner-up','eyebrows-right-inner-up'), 'squint': X('eye-left-slit','eye-right-slit'), 'sneer': X('nose-compression','mouth-upward-retraction')}
def write_glb(path, nodes, skins, meshes, scene, extras=None):
    """meshes: [{name, attrs:{NAME:array}, idx, targets:[pos], names:[]}]"""
    b = bytearray(); bv = []; ac = []
    def add(a, norm=False, idx=False):
        a = np.ascontiguousarray(a); T = {'f4':5126,'i1':5120,'u1':5121,'u2':5123,'u4':5125}[a.dtype.str[1:]]
        while len(b) % 4: b.append(0)
        st = None; raw = a
        if a.ndim == 2 and a.dtype.itemsize*a.shape[1] % 4 and not idx: raw = np.c_[a, np.zeros((len(a), 4-a.shape[1]), a.dtype)]; st = 4
        bv.append({'buffer':0,'byteOffset':len(b),'byteLength':raw.nbytes, **({'byteStride':st} if st else {})}); b.extend(raw.tobytes())
        k = {'bufferView':len(bv)-1,'componentType':T,'count':len(a),'type':{1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[1 if a.ndim==1 else a.shape[1]]}
        if norm: k['normalized'] = True
        if a.ndim == 2 and a.shape[1] == 3 and T == 5126: k['min'] = a.min(0).tolist(); k['max'] = a.max(0).tolist()
        ac.append(k); return len(ac)-1
    M = []
    for m in meshes:
        at = {}
        for k, v in m['attrs'].items(): at[k] = add(v, norm=k in ('COLOR_0','WEIGHTS_0','NORMAL','_TAN') and v.dtype.kind in 'iu')
        p = {'attributes':at,'indices':add(m['idx'].astype('u4').ravel(), idx=True)}; o = {'name':m['name'],'primitives':[p]}
        if m.get('targets'): p['targets'] = [{'POSITION':add(t.astype('f4'))} for t in m['targets']]; o['extras'] = {'targetNames':m['names']}; o['weights'] = [0]*len(m['names'])
        M.append(o)
    for s in skins: s['inverseBindMatrices'] = add(s.pop('ibm').astype('f4'))
    j = {'asset':{'version':'2.0','generator':'zero-line builder','copyright':'Base human mesh: MakeHuman (CC0)'},'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],'scene':0,'scenes':[{'nodes':scene}],'nodes':nodes,'skins':skins,'meshes':M,'accessors':ac,'bufferViews':bv,'buffers':[{'byteLength':len(b)}]}
    js = json.dumps(j).encode(); js += b' '*(-len(js)%4); b.extend(b'\0'*(-len(b)%4))
    open(path,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+bytes(b))
