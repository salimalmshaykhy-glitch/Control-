// ينحت الجسم من أشكال ملساء (SDF) ثم يحوله إلى شبكة مع أوزان العظام: node tools/build-body.js
const fs=require('fs'),path=require('path');
const add=(a,b,s=1)=>a.map((v,i)=>v+b[i]*s),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.sqrt(dot(a,a)),norm=a=>{const l=len(a)||1;return a.map(v=>v/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// الأسماء والترتيب مشتركة مع figure.js
const BONES=['pelvis','abd','chest','neck','head',...['L','R'].flatMap(s=>['delt','uarm','farm','hand','thigh','shin','foot'].map(b=>b+s))];
const MUS=['','chest','back','traps','shoulders','biceps','triceps','forearms','abs','quads','hams','glutes','calves'];
const NEAR={pelvis:['abd','thigh'],abd:['pelvis','chest'],chest:['abd','neck','delt'],neck:['chest','head'],head:['neck'],delt:['chest','uarm'],uarm:['delt','farm'],farm:['uarm','hand'],hand:['farm'],thigh:['pelvis','shin'],shin:['thigh','foot'],foot:['shin']};
const P=[];
// مخروط مستدير، وقطع ناقص محوره a→b
const cone=(bone,a,b,r1,r2,m='',mat='')=>{const ab=add(b,a,-1),l2=dot(ab,ab)||1e-9;P.push({bone,m,mat,f:p=>{const q=add(p,a,-1),t=Math.max(0,Math.min(1,dot(q,ab)/l2));return len(add(q,ab,-t))-(r1+(r2-r1)*t)}})};
const ell=(bone,c,r,m='',mat='',B=[[1,0,0],[0,1,0],[0,0,1]])=>P.push({bone,m,mat,f:p=>{const q=add(p,c,-1),v=[dot(q,B[0])/r[0],dot(q,B[1])/r[1],dot(q,B[2])/r[2]],k0=len(v),k1=Math.sqrt((v[0]/r[0])**2+(v[1]/r[1])**2+(v[2]/r[2])**2);return k0<1e-6?-Math.min(...r):k0*(k0-1)/k1}});
const fus=(bone,a,b,w,d,m='',hint=[0,0,1])=>{const Y=norm(add(b,a,-1)),Z=norm(add(hint,Y,-dot(hint,Y))),X=cross(Y,Z);ell(bone,add(a,b).map(v=>v/2),[w,len(add(b,a,-1))/2,d],m,'',[X,Y,Z])};
// الجذع والرأس
ell('pelvis',[0,.95,-.005],[.152,.1,.098]);ell('abd',[0,1.1,0],[.132,.15,.09]);ell('chest',[0,1.28,-.01],[.152,.185,.105]);
cone('chest',[0,1.405,-.015],[.14,1.4,-.012],.055,.046);cone('neck',[0,1.42,-.022],[0,1.57,0],.056,.053);
ell('head',[0,1.672,.004],[.073,.103,.091]);ell('head',[0,1.605,.036],[.05,.048,.056]);ell('head',[0,1.648,.096],[.011,.024,.016]);ell('head',[.074,1.65,-.005],[.01,.028,.018]);
// العضلات
fus('chest',[.006,1.318,.082],[.168,1.372,.04],.058,.036,'chest');
[[1.222,.088],[1.168,.086],[1.114,.084]].forEach(([y,z],i)=>ell(i?'abd':'chest',[.032,y,z],[.029,.025,.019],'abs'));ell('abd',[.028,1.035,.076],[.03,.06,.022],'abs');
fus('abd',[.112,1.2,.03],[.118,1.02,.025],.028,.052,'abs');
fus('chest',[.16,1.37,-.045],[.045,1.06,-.066],.062,.034,'back',[0,0,-1]);ell('chest',[.058,1.335,-.093],[.05,.08,.026],'back');cone('abd',[.03,1.2,-.088],[.032,1,-.078],.024,.022,'back');
fus('chest',[-.01,1.51,-.035],[.15,1.425,-.022],.034,.032,'traps',[0,.5,-1]);fus('chest',[.014,1.5,-.06],[.012,1.24,-.1],.04,.026,'traps',[0,0,-1]);
const S=[.185,1.4,0],u=[Math.SQRT1_2,-Math.SQRT1_2,0],n=[Math.SQRT1_2,Math.SQRT1_2,0],Q=(s,z=0,o=0)=>add(add(add(S,u,s),n,o),[0,0,z]);
fus('delt',Q(-.035,0,.012),Q(.14,0,.016),.04,.042,'shoulders');fus('delt',Q(-.03,.03,0),Q(.13,.026,.004),.034,.03,'shoulders');fus('delt',Q(-.03,-.03,0),Q(.125,-.028,.004),.034,.03,'shoulders');
cone('uarm',Q(.03),Q(.29),.038,.033);fus('uarm',Q(.075,.025),Q(.262,.024),.034,.031,'biceps');fus('uarm',Q(.05,-.026,.01),Q(.24,-.024,.008),.032,.032,'triceps');fus('uarm',Q(.06,-.022,-.014),Q(.265,-.022,-.01),.028,.03,'triceps');
cone('farm',Q(.29),Q(.55),.034,.024);fus('farm',Q(.25,.012,.012),Q(.46,.006,.008),.028,.027,'forearms');fus('farm',Q(.275,.002,-.014),Q(.47,0,-.006),.028,.029,'forearms');
fus('hand',Q(.545),Q(.655),.043,.03);fus('hand',Q(.56,.028,.012),Q(.635,.034,.0),.016,.015);
// الساق
fus('pelvis',[.07,1.01,-.07],[.09,.855,-.07],.074,.058,'glutes',[0,0,-1]);ell('pelvis',[.112,1.005,-.02],[.044,.056,.06],'glutes');
cone('thigh',[.095,.92,0],[.11,.5,0],.068,.045);fus('thigh',[.055,.91,-.005],[.085,.6,0],.036,.052);
fus('thigh',[.105,.9,.045],[.112,.545,.04],.04,.036,'quads');fus('thigh',[.146,.86,.018],[.14,.535,.022],.032,.045,'quads');fus('thigh',[.076,.74,.036],[.082,.515,.032],.031,.031,'quads');
fus('thigh',[.122,.87,-.042],[.137,.52,-.032],.034,.037,'hams');fus('thigh',[.074,.87,-.042],[.084,.52,-.032],.032,.036,'hams');
ell('shin',[.11,.497,.024],[.034,.04,.032]);cone('shin',[.11,.5,0],[.12,.09,-.01],.041,.029);
fus('shin',[.093,.475,-.032],[.108,.235,-.028],.034,.038,'calves');fus('shin',[.138,.475,-.03],[.131,.26,-.026],.031,.035,'calves');fus('shin',[.117,.38,-.02],[.12,.12,-.022],.034,.025,'calves');fus('shin',[.128,.45,.02],[.124,.17,.008],.02,.02);
const shoe=(a,b,r1,r2)=>{cone('foot',a,b,r1,r2,'','shoe');const q=P.at(-1),f=q.f;q.f=p=>Math.max(f(p),.004-p[1])};
shoe([.12,.05,-.035],[.132,.034,.15],.044,.04);shoe([.12,.095,-.012],[.122,.05,.03],.036,.04);

const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4};
const sdf=p=>{const q=[Math.abs(p[0]),p[1],p[2]];let d=1;for(const s of P)d=smin(d,s.f(q),s.bone=='head'?.03:.017);return d};
// شبكة سطحية (surface nets)
const h=+process.argv[2]||.0105,o=[-.78+h*.5,-.02,-.2],N=[Math.ceil(1.56/h)+1,Math.ceil(1.83/h)+1,Math.ceil(.44/h)+1],I=(i,j,k)=>i+N[0]*(j+N[1]*k),V=new Float32Array(N[0]*N[1]*N[2]);
for(let k=0;k<N[2];k++)for(let j=0;j<N[1];j++)for(let i=0;i<N[0];i++)V[I(i,j,k)]=sdf([o[0]+i*h,o[1]+j*h,o[2]+k*h]);
const id=new Int32Array(V.length).fill(-1),pos=[],C=[];for(let c=0;c<8;c++)C.push([c&1,c>>1&1,c>>2]);
for(let k=0;k<N[2]-1;k++)for(let j=0;j<N[1]-1;j++)for(let i=0;i<N[0]-1;i++){let s=[0,0,0],c=0;const v=C.map(([a,b,d])=>V[I(i+a,j+b,k+d)]);
 for(let a=0;a<8;a++)for(const b of[a|1,a|2,a|4])if(b>a&&(v[a]<0)!=(v[b]<0)){const t=v[a]/(v[a]-v[b]);s=s.map((x,m)=>x+C[a][m]+(C[b][m]-C[a][m])*t);c++}
 if(c){id[I(i,j,k)]=pos.length;pos.push([o[0]+(i+s[0]/c)*h,o[1]+(j+s[1]/c)*h,o[2]+(k+s[2]/c)*h])}}
const tri=[],grad=p=>{const e=.002;return norm([0,1,2].map(a=>{const x=[...p],y=[...p];x[a]+=e;y[a]-=e;return sdf(x)-sdf(y)}))};
const quad=(a,b,c,d,f)=>f?tri.push(a,b,c,a,c,d):tri.push(a,c,b,a,d,c);
for(let k=1;k<N[2]-1;k++)for(let j=1;j<N[1]-1;j++)for(let i=1;i<N[0]-1;i++){const a=V[I(i,j,k)]<0;
 if(a!=(V[I(i+1,j,k)]<0))quad(id[I(i,j-1,k-1)],id[I(i,j,k-1)],id[I(i,j,k)],id[I(i,j-1,k)],a);
 if(a!=(V[I(i,j+1,k)]<0))quad(id[I(i-1,j,k-1)],id[I(i-1,j,k)],id[I(i,j,k)],id[I(i,j,k-1)],a);
 if(a!=(V[I(i,j,k+1)]<0))quad(id[I(i-1,j-1,k)],id[I(i,j-1,k)],id[I(i,j,k)],id[I(i-1,j,k)],a)}
const nv=pos.length;if(nv>65535)throw Error('too many vertices');
const buf={p:new Int16Array(nv*3),n:new Int8Array(nv*3),bi:new Uint8Array(nv*4),bw:new Uint8Array(nv*4),m:new Uint8Array(nv*2),k:new Uint8Array(nv)};
const ss=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
pos.forEach((p,i)=>{
 // خطوة نيوتن تقرّب الرأس من السطح الحقيقي
 let g=grad(p);const d=Math.max(-h/2,Math.min(h/2,sdf(p)));if(p[1]>.012)p=add(p,g,-d*.8);g=grad(p);
 const q=[Math.abs(p[0]),p[1],p[2]],mir=[-p[0],p[1],p[2]],D={};let md=9,mm='',od=9,sh=9,ns=9;
 for(const s of P){const side=/pelvis|abd|chest|neck|head/.test(s.bone);if(side)D[s.bone]=Math.min(D[s.bone]??9,s.f(q));else{D[s.bone+'L']=Math.min(D[s.bone+'L']??9,s.f(p));D[s.bone+'R']=Math.min(D[s.bone+'R']??9,s.f(mir))}
  const v=s.f(q);if(s.m&&v<md){md=v;mm=s.m}if(s.mat)sh=Math.min(sh,v);else ns=Math.min(ns,v)}
 for(const s of P)if(s.m!=mm)od=Math.min(od,s.f(q));
 const top=Object.keys(D).reduce((a,b)=>D[b]<D[a]?b:a),base=top.replace(/[LR]$/,''),sd=top==base?'':top.at(-1),ok=[top];
 for(const x of NEAR[base])for(const nme of D[x]!=null?[x]:sd?[x+sd]:[x+'L',x+'R'])ok.push(nme);
 let w=ok.map(b=>[BONES.indexOf(b),Math.exp(-(D[b]-D[top])/(/pelvis|abd|chest/.test(b+top)?.024:.016))]).sort((a,b)=>b[1]-a[1]).slice(0,4);const t=w.reduce((s,x)=>s+x[1],0);
 let left=255;w.forEach(([b,v],j)=>{const x=j==w.length-1?left:Math.min(left,Math.round(v/t*255));left-=x;buf.bi[i*4+j]=b;buf.bw[i*4+j]=x});
 p.forEach((v,j)=>buf.p[i*3+j]=Math.round(v*16000));g.forEach((v,j)=>buf.n[i*3+j]=Math.round(v*127));
 buf.m[i*2]=MUS.indexOf(mm);buf.m[i*2+1]=Math.round(255*ss(-.002,.007,od-md));
 // الشورت والحذاء: البت الأعلى للنوع والباقي للشدة
 const arm=/arm|delt|hand/.test(top),shorts=arm?0:ss(.795,.803,p[1])*(1-ss(1.035,1.043,p[1]+p[2]*.12)),shoeW=ss(-.004,.004,ns-sh);
 buf.k[i]=shoeW>.05?128+Math.round(shoeW*127):Math.round(shorts*127)});
const idx=new Uint16Array(tri),parts=[buf.p,buf.n,buf.bi,buf.bw,buf.m,buf.k,idx],bin=Buffer.concat(parts.map(a=>Buffer.from(a.buffer)));
fs.writeFileSync(path.join(__dirname,'../body3d.js'),`// مولَّد من tools/build-body.js، لا تعدّله يدويًا\nconst BODY3D={nv:${nv},ni:${idx.length},bones:${JSON.stringify(BONES)},muscles:${JSON.stringify(MUS)},data:"${bin.toString('base64')}"};\n`);
console.log(nv,'vertices',idx.length/3,'triangles',(bin.length/1024|0)+'KB');
