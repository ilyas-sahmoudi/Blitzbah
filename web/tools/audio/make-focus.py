# Fabrique « Clair de lune (SHMD Focus) » : le Clair de lune du projet (public/music/clair-de-lune-debussy.mp3)
# + une pluie douce + des battements binauraux alpha (10 Hz) sur ré bémol.
# Usage : ffmpeg -i ../../public/music/clair-de-lune-debussy.mp3 -ac 2 -ar 44100 -f f32le piano.f32
#         python make-focus.py   puis   ffmpeg -f f32le -ar 44100 -ac 2 -i focus.f32 -b:a 112k clair-de-lune-focus.mp3
import numpy as np
from scipy.signal import butter, sosfilt
SR=44100
p=np.fromfile('piano.f32',dtype=np.float32).reshape(-1,2).astype(np.float64)
intro, outro = 7.0, 9.0
n=len(p)+int((intro+outro)*SR)
out=np.zeros((n,2))
off=int(intro*SR)
out[off:off+len(p)]+=p
rng=np.random.default_rng(7)
# --- pluie douce : bruit brun filtré, gauche/droite décorrélés ---
def rain_bed(seed):
    r=np.random.default_rng(seed)
    w=r.standard_normal(n)
    b=np.cumsum(w); 
    b=sosfilt(butter(1,30,'hp',fs=SR,output='sos'),b)          # retire la dérive
    pink=sosfilt(butter(2,[400,3500],'bp',fs=SR,output='sos'),w)  # le "chhh" de la pluie
    x=b/np.std(b)*0.6+pink/np.std(pink)*0.4
    return x/np.std(x)
bed=np.stack([rain_bed(1),rain_bed(2)],1)
# lente respiration du volume de la pluie (cycle de 23 s)
t=np.arange(n)/SR
bed*= (0.85+0.15*np.sin(2*np.pi*t/23))[:,None]
# gouttes : petits clics filtrés, au hasard
drops=np.zeros((n,2))
for _ in range(int(n/SR*9)):
    i=rng.integers(0,n-2000); L=int(rng.integers(300,900)); pan=rng.random()
    env=np.exp(-np.arange(L)/ (L/6)); s=rng.standard_normal(L)*env
    drops[i:i+L,0]+=s*(1-pan); drops[i:i+L,1]+=s*pan
drops=sosfilt(butter(2,[1800,7000],'bp',fs=SR,output='sos'),drops,axis=0)
drops/=np.max(np.abs(drops))+1e-9
rain=bed*0.030+drops*0.018
# --- battements binauraux (alpha 10 Hz) sur ré bémol, la tonalité du morceau ---
fl=138.59; fr=fl+10.0
binaural=np.stack([np.sin(2*np.pi*fl*t),np.sin(2*np.pi*fr*t)],1)*0.018
# --- fondus ---
def fade(x,a,b):
    g=np.ones(n); ia=int(a*SR); ib=int(b*SR)
    g[:ia]=np.linspace(0,1,ia)**2; g[-ib:]=np.linspace(1,0,ib)**2
    return x*g[:,None]
out+=fade(rain,5,6)+fade(binaural,8,7)
# fondu final général
g=np.ones(n); k=int(4*SR); g[-k:]=np.linspace(1,0,k); out*=g[:,None]
peak=np.max(np.abs(out)); out*=0.89/peak
out.astype(np.float32).tofile('focus.f32')
print('durée %.1f s, crête avant normalisation %.3f'%(n/SR,peak))
