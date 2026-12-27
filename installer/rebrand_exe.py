import sys,hashlib
p=sys.argv[1];b=open(p,'rb').read();n=len(b)
a=b'storytold/photocraft';c=b'wasigonzi/photocraft';assert len(a)==len(c)
import re
for m in re.finditer(re.escape(a),b): print('repo',hex(m.start()),b[m.start()-30:m.end()+20])
b=b.replace(a,c)
def w(s,l): return s.encode('utf-16le').ljust(l*2,b'\0')
for o,r in (('Learning Machines LLC','Visualab Studios'),):
    k=o.encode('utf-16le');print(o,b.count(k));b=b.replace(k,w(r,len(o)))
assert len(b)==n
open(p,'wb').write(b);print(hashlib.sha256(b).hexdigest())
