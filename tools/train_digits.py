"""Train the 64-16-10 network shown on the site. 8x8 digits: each value is the inked share of a cell."""
import json, sys, numpy as np, torch
from PIL import Image, ImageDraw
from scipy.ndimage import affine_transform
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split
SEED=int(sys.argv[2]) if len(sys.argv)>2 else 0
rng=np.random.default_rng(SEED); torch.manual_seed(SEED)
X,y=load_digits(return_X_y=True); X=X.reshape(-1,8,8)/16
Xtr,Xte,ytr,yte=train_test_split(X,y,test_size=.25,stratify=y,random_state=0)
def drawn_one():
    """A "1" as people draw it on the page: a plain or slanted line, sometimes with a flick or a foot."""
    im=Image.new("L",(280,280)); d=ImageDraw.Draw(im); w=int(rng.integers(24,40)); x=140+rng.uniform(-10,10); s=rng.uniform(-10,45)
    top,bot=(x+s,40),(x-s*.3,240); d.line([top,bot],fill=255,width=w)
    if rng.random()<.6: d.line([top,(top[0]-rng.uniform(25,60),40+rng.uniform(20,55))],fill=255,width=w)
    if rng.random()<.2: d.line([(bot[0]-45,240),(bot[0]+45,240)],fill=255,width=w)
    im=im.crop(im.getbbox()); k=32/max(im.size); im=im.resize((max(1,round(im.size[0]*k)),max(1,round(im.size[1]*k))),Image.LANCZOS)
    o=Image.new("L",(32,32)); o.paste(im,((32-im.size[0])//2,(32-im.size[1])//2))
    return np.asarray(o,float).reshape(8,4,8,4).mean((1,3))/255
def aug(im):
    a=rng.uniform(-.22,.22); s=rng.uniform(.88,1.18,2); sh=rng.uniform(-.25,.25)
    M=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])@np.array([[1,0],[sh,1]])/s[:,None]
    c=np.array([3.5,3.5]); t=rng.uniform(-.7,.7,2)
    o=affine_transform(im,M,offset=c-M@(c+t),order=1)
    return np.clip(o*rng.uniform(.85,1.3),0,1)
net=torch.nn.Sequential(torch.nn.Linear(64,16),torch.nn.ReLU(),torch.nn.Linear(16,10))
torch.nn.init.constant_(net[0].bias,.15)
opt=torch.optim.AdamW(net.parameters(),lr=4e-3,weight_decay=1e-2); E=140
sch=torch.optim.lr_scheduler.OneCycleLR(opt,4e-3,epochs=E,steps_per_epoch=(len(Xtr)*2+160)//64+1)
for e in range(E):
    A=np.concatenate([np.stack([aug(i) for i in Xtr]),np.stack([aug(i) for i in Xtr])]); ones=np.stack([drawn_one() for _ in range(160)]); A=np.concatenate([A,ones]); Y=np.r_[ytr,ytr,np.ones(160,int)]; p=rng.permutation(len(A))
    for i in range(0,len(A),64):
        b=p[i:i+64]; l=torch.nn.functional.cross_entropy(net(torch.tensor(A[b].reshape(-1,64),dtype=torch.float32)),torch.tensor(Y[b]),label_smoothing=.03)
        opt.zero_grad(); l.backward(); opt.step(); sch.step()
W1,b1,W2,b2=[np.round(t.detach().numpy(),3) for t in (net[0].weight,net[0].bias,net[2].weight,net[2].bias)]
h=np.maximum(0,Xte.reshape(-1,64)@W1.T+b1); acc=((h@W2.T+b2).argmax(1)==yte).mean()
A=np.stack([aug(i) for i in Xte]); ha=np.maximum(0,A.reshape(-1,64)@W1.T+b1); print('test',len(yte),acc,'augmented',((ha@W2.T+b2).argmax(1)==yte).mean(),'train-dead',(np.maximum(0,Xtr.reshape(-1,64)@W1.T+b1).max(0)==0).sum())
for k in range(16):
    g=h.copy(); g[:,k]=0; print(k,round(((g@W2.T+b2).argmax(1)==yte).mean(),3),end=' ')
ex=[]
ok=(h@W2.T+b2).argmax(1)==yte
for d in range(10): ex.append((np.round(Xte[(yte==d)&ok][3]*16).astype(int)).ravel().tolist())
json.dump(dict(testAccuracy=round(float(acc),4),testSize=len(yte),w1=W1.tolist(),b1=b1.tolist(),w2=W2.tolist(),b2=b2.tolist(),examples=ex),open(sys.argv[1],'w'),separators=(',',':'))
