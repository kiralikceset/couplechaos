import numpy as np
import scipy.signal as ss
from scipy.io.wavfile import write
sr=48000; M=np.zeros((sr*25,2)); r=np.random.default_rng(951); tau=2*np.pi
def place(t,y,vol=1,pan=0):
 s=int(sr*t);u=min(len(y),len(M)-s)
 if u<=0:return
 M[s:s+u]+=y[:u,None]*vol*np.array([np.sqrt(1-pan),np.sqrt(1+pan)])
def tm(d):return np.arange(int(d*sr))/sr
def pluck(t,n,v=.03,l=.55,pan=0,bass=False):
 f=440*2**((n-69)/12);x=tm(l);a=tau*f*x
 env=(1-np.exp(-x*(235 if bass else 460)))*np.exp(-x/l*(4 if bass else 6.6))*np.minimum(1,(l-x)/.02)
 y=np.sin(a+.43*np.exp(-x*13)*np.sin(a*2))+(.18 if bass else .12)*np.sin(a*2.01)+.06*np.sin(a*3.01)*np.exp(-x*18)
 place(t,y*env,v,pan)
def noise(d,lo,hi):
 x=tm(d)
 y=ss.sosfilt(ss.butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),r.normal(size=len(x)))
 return x,y
def hit(t,kind):
 if kind==0:
  x=tm(.26);place(t,np.sin(tau*(54*x+1.83*(1-np.exp(-x*54))))*(1-np.exp(-x*900))*np.exp(-x*23),.098)
 elif kind==1:
  x,y=noise(.125,850,7000);place(t,(y*.9+np.sin(tau*x*282)*.28)*np.exp(-x*38)*(1-np.exp(-x*1500)),.042)
 else:
  x,y=noise(.095,6200,11100);place(t,y*np.exp(-x*58),.022,.24)
def blip(t,f,end,d=.115,v=.09):
 x=tm(d);place(t,np.sin(tau*(f*x+(end-f)*x*x/(2*d)))*(1-np.exp(-x*640))*np.exp(-x*5/d),v)
def swoosh(t,d=.26):
 x,y=noise(d,750,4500);place(t,y*np.sin(x/d*np.pi)**2*.022,1,-.13)
chords=[(41,[57,60,64,67]),(43,[59,62,64,69]),(40,[55,59,62,67]),(45,[57,60,64,71])]
for k in range(13):
 t=k*2;root,cho=chords[k%4]
 if k==12:root,cho=36,[55,60,64,71]
 strength=.8 if k!=8 else .45
 for beat in ([0,.75,1.5] if k!=12 else [0]):
  for i,n in enumerate(cho):
   pluck(t+beat+i*.015,n,.030*strength,.80 if not beat else .4,pan=(i-1.5)*.25)
 for j,n in enumerate(([0,12,7] if k<12 else [0])):
  pluck(t+[0,.77,1.49][j],root+n,.064*strength,.69,0,True)
 if k>0 and k<12 and k!=8:
  for b in [0,1,1.75] if k%2 else [0,1]:hit(t+b,0)
  for b in [.5,1.5]:hit(t+b,1)
  for b in [.28,.77,1.29,1.77]:hit(t+b,2)
 if k in [0,2,5,7,10,11]:
  for j,idx in enumerate([2,1,0,3,1]):
   pluck(t+[.04,.286,.51,1.03,1.285][j],cho[idx]+12,.037,.41,(-.28 if j%2 else .25))
for t in [2.5,4.5,6,8.5,10,14,15.5,17.5,21,23]:swoosh(t-.094)
for t in [2.4,3.28,4.4,8.4,12.7,13.91]:
 blip(t,880,500,.085,.084);blip(t,152,92,.097,.065)
for t in [6.67,7.22]:blip(t,400,1600,.132,.079)
for t in [5.64,18.65]:
 for i,n in enumerate([72,76,79,84]):pluck(t+i*.08,n,.067,.38,.1*i-.15)
for i in range(3):blip(15.86+i*.44,475+i*85,666+i*55,.112,.073)
for k in range(14):
 x,y=noise(.14,1850,6800);place(10.44+.195*k,y*np.sin(x/.14*np.pi)**1.7,.018,.16)
for i,n in enumerate([76,79,83,86,84]):pluck(23.17+i*.13,n,.052,.85,.23)
M[int(sr*.108):]+=M[:-int(sr*.108),::-1]*.124
M[int(sr*.247):]+=M[:-int(sr*.247),::-1]*.063
M[-int(sr*.77):]*=np.linspace(1,0,int(sr*.77))[:,None]
M=np.tanh(3.15*M)
write('story.wav',sr,np.int16(M*30000))
