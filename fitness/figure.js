// عارض التمارين ثلاثي الأبعاد: مجسم واحد تُحسب مفاصله من poses.js
const Figure=(()=>{
 const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),D=Math.PI/180,rx=a=>new T.Matrix4().makeRotationX(a*D);
 /* ── الشبكة ── */
 const raw=Uint8Array.from(atob(BODY3D.data),c=>c.charCodeAt(0)).buffer,nv=BODY3D.nv;let off=0;
 const take=(C,n)=>{const a=new C(raw.slice(off,off+n*C.BYTES_PER_ELEMENT));off+=n*C.BYTES_PER_ELEMENT;return a};
 const p16=take(Int16Array,nv*3),n8=take(Int8Array,nv*3),bi=take(Uint8Array,nv*4),bw=take(Uint8Array,nv*4),mus=take(Uint8Array,nv*2),kind=take(Uint8Array,nv),idx=take(Uint16Array,BODY3D.ni);
 const geo=new T.BufferGeometry(),col=new Float32Array(nv*3);
 geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(p16,v=>v/16000),3));geo.setAttribute('normal',new T.BufferAttribute(n8,3,true));
 geo.setAttribute('skinIndex',new T.BufferAttribute(bi,4));geo.setAttribute('skinWeight',new T.BufferAttribute(bw,4,true));geo.setAttribute('color',new T.BufferAttribute(col,3));geo.setIndex(new T.BufferAttribute(idx,1));
 const lin=h=>{const c=new T.Color(h);return[c.r,c.g,c.b]},SKIN=lin('#d5d9ea'),SHORT=lin('#171c42'),SHOE=lin('#11142a'),HOT=lin('#f0213f'),WARM=lin('#ff9a86');
 function paint(ex){const a=BODY3D.muscles.indexOf(ex.m),b=ex.sec.map(m=>BODY3D.muscles.indexOf(m));
  for(let i=0;i<nv;i++){const k=kind[i],shoe=k>=128,w=(k&127)/127,m=mus[i*2],hit=m==a?HOT:b.includes(m)?WARM:0,h=hit?mus[i*2+1]/255:0;
   for(let j=0;j<3;j++){let c=SKIN[j]+((shoe?SHOE:SHORT)[j]-SKIN[j])*w;if(h)c+=(hit[j]-c)*h;col[i*3+j]=c}}
  geo.attributes.color.needsUpdate=true}
 /* ── العظام ── */
 const REST={},R2=Math.SQRT1_2,LU=.29,LF=.315,HIP=V(.095,.94,0),KNEE=V(.11,.5,0),ANK=V(.12,.085,-.01),LT=HIP.distanceTo(KNEE),LS=KNEE.distanceTo(ANK),SH=V(.185,1.4,0);
 const frame=(o,y,z)=>{y=y.clone().normalize();z=z.clone().addScaledVector(y,-z.dot(y));if(z.lengthSq()<1e-6)z.set(1,0,0).addScaledVector(y,-y.x);z.normalize();return new T.Matrix4().makeBasis(V().crossVectors(y,z),y,z).setPosition(o)};
 const mx=(v,s)=>V(v.x*s,v.y,v.z);
 for(const[S,s]of[['L',1],['R',-1]]){const d=V(R2*s,-R2,0),sh=mx(SH,s),el=sh.clone().addScaledVector(d,LU),wr=el.clone().addScaledVector(d,LF-.055);
  REST['uarm'+S]=frame(sh,d,V(0,0,1));REST['farm'+S]=frame(el,d,V(0,0,1));REST['hand'+S]=frame(wr,d,V(0,0,1));
  REST['thigh'+S]=frame(mx(HIP,s),mx(KNEE,s).sub(mx(HIP,s)),V(0,0,1));REST['shin'+S]=frame(mx(KNEE,s),mx(ANK,s).sub(mx(KNEE,s)),V(0,0,1))}
 for(const k in REST)REST[k].invert();
 const bones=BODY3D.bones.map(()=>new T.Bone()),skel=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));
 const set=(n,m)=>bones[BODY3D.bones.indexOf(n)].matrixWorld.copy(m);
 const about=(R,from,to)=>new T.Matrix4().makeTranslation(to.x,to.y,to.z).multiply(R).multiply(new T.Matrix4().makeTranslation(-from.x,-from.y,-from.z));
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.04}),body=new T.SkinnedMesh(geo,mat);
 body.bindMode='detached';body.bind(skel,new T.Matrix4());body.frustumCulled=false;body.castShadow=body.receiveShadow=true;
 function ik(a,t,l1,l2,pole){const d=t.clone().sub(a),r=d.length(),L=Math.min(r,l1+l2-.002);d.normalize();const q=pole.clone().addScaledVector(d,-pole.dot(d));if(q.lengthSq()<1e-6)q.set(0,0,1).addScaledVector(d,-d.z);q.normalize();
  const c=Math.max(-1,Math.min(1,(l1*l1+L*L-l2*l2)/(2*l1*L))),mid=a.clone().addScaledVector(d,l1*c).addScaledVector(q,l1*Math.sqrt(1-c*c)),end=a.clone().addScaledVector(d,L);return{mid,end,q,miss:r-L}}
 const mixN=(a=0,b=0,t)=>a+(b-a)*t,mixV=(a,b,t)=>V(...a.map((v,i)=>v+(b[i]-v)*t));
 function arc(a,b,t,c){if(!c)return mixV(a,b,t);const o=V(...c),u=V(...a).sub(o),v=V(...b).sub(o),lu=u.length(),lv=v.length(),q=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(u.normalize(),v.normalize()),t);return u.applyQuaternion(q).multiplyScalar(mixN(lu,lv,t)).add(o)}
 const inv=a=>a&&[-a[0],a[1],a[2]];
 function solve(P,t){const{A,B}=P,J={miss:0},ti=mixN(A.t,B.t,t),c=mixN(A.c,B.c,t),pc=V(0,mixN(A.p[0],B.p[0],t),mixN(A.p[1],B.p[1],t)),s=mixN(A.s,B.s,t),R0=rx(ti),R1=rx(ti+c/2),R2_=rx(ti+c),neck=mixN(A.n,B.n,t);
  const at=(R,o,x,y,z)=>V(x,y,z).applyMatrix4(R).add(o),r0=V(0,.96,0),ab0=V(0,1.04,0),ch0=V(0,1.2,0),nk0=V(0,1.46,-.015),hd0=V(0,1.56,0);
  const ab=at(R0,pc,0,.08,0),ch=at(R1,ab,0,.16,0),nk=at(R2_,ch,0,.26,-.015),Rn=rx(ti+c+neck/2),hd=at(Rn,nk,0,.1,.015);
  set('pelvis',about(R0,r0,pc));set('abd',about(R1,ab0,ab));set('chest',about(R2_,ch0,ch));set('neck',about(Rn,nk0,nk));set('head',about(rx(ti+c+neck),hd0,hd));
  Object.assign(J,{pelvis:pc,chest:ch,head:at(rx(ti+c+neck),hd,0,.11,0),Rc:R2_,tilt:ti});
  const Qc=new T.Quaternion().setFromRotationMatrix(R2_),Qi=Qc.clone().invert();
  for(const[S,g]of[['L',1],['R',-1]]){const r=S=='R',get=(o,k)=>r?(o[k+'r']??(k=='a'||k=='w'?o[k]:inv(o[k]))):o[k];
   // الذراع
   const loc=r?inv(A.hl):A.hl,ha=get(A,'h'),hb=get(B,'h'),cen=P.arc&&(r?inv(P.arc):P.arc),grip=loc?at(R2_,ch,loc[0],loc[1]-.24,loc[2]):arc(ha,hb,t,cen);
   const sh0=at(R2_,ch,SH.x*g,SH.y-1.2+s,0),dir=grip.clone().sub(sh0).normalize().applyQuaternion(Qi),lift=.05*Math.max(0,dir.y),sh=at(R2_,ch,(SH.x-lift*.5)*g,SH.y-1.2+s+lift,dir.z>0?dir.z*.025:0);
   const pe=mixV(get(A,'e'),get(B,'e'),t),k=ik(sh,grip,LU,LF,pe),ud=k.mid.clone().sub(sh).normalize(),fd=k.end.clone().sub(k.mid).normalize(),z=k.q.clone().negate();J.miss=Math.max(J.miss,k.miss);
   const sw=new T.Quaternion().setFromUnitVectors(V(R2*g,-R2,0),ud.clone().applyQuaternion(Qi));set('delt'+S,about(new T.Matrix4().makeRotationFromQuaternion(Qc.clone().multiply(sw)),mx(SH,g),sh));
   const Fu=frame(sh,ud,z),fz=ud.clone().negate().addScaledVector(fd,ud.dot(fd)).lengthSq()>.02?ud.clone().negate():z,Ff=frame(k.mid,fd,z.clone().lerp(z,1));
   // محور الساعد يتبع محور ثني المرفق نفسه
   const hinge=V().crossVectors(ud,z),fzz=V().crossVectors(hinge,fd);Ff.copy(frame(k.mid,fd,fzz.lengthSq()>1e-4?fzz:fz));
   set('uarm'+S,Fu.clone().multiply(REST['uarm'+S]));set('farm'+S,Ff.clone().multiply(REST['farm'+S]));
   const wr=k.mid.clone().addScaledVector(fd,LF-.055),w=mixN(get(A,'w'),get(B,'w'),t),Fh=Ff.clone().setPosition(wr).multiply(rx(w));set('hand'+S,Fh.clone().multiply(REST['hand'+S]));
   J['sh'+S]=sh;J['el'+S]=k.mid;J['wr'+S]=wr;J['h'+S]=V(0,.055,0).applyMatrix4(Fh);J['fd'+S]=fd;
   // الساق
   const hip=at(R0,pc,HIP.x*g,HIP.y-.96,0),cf=P.arcf&&(r?inv(P.arcf):P.arcf),an=arc(get(A,'f'),get(B,'f'),t,cf),kp=mixV(get(A,'k'),get(B,'k'),t),q=ik(hip,an,LT,LS,kp),td=q.mid.clone().sub(hip).normalize(),sd=q.end.clone().sub(q.mid).normalize();J.miss=Math.max(J.miss,q.miss);
   const hg=V().crossVectors(td,q.q);set('thigh'+S,frame(hip,td,q.q).multiply(REST['thigh'+S]));set('shin'+S,frame(q.mid,sd,V().crossVectors(hg,sd)).multiply(REST['shin'+S]));
   const a=mixN(get(A,'a'),get(B,'a'),t);set('foot'+S,about(rx(a).multiply(new T.Matrix4().makeRotationY(Math.abs(a)<60?.13*g:0)),mx(ANK,g),q.end));
   J['hip'+S]=hip;J['kn'+S]=q.mid;J['an'+S]=q.end;J['sd'+S]=sd}
  return J}
 /* ── الأدوات ── */
 const M=(c,r=.5,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m}),steel=M('#d3d9ea',.3,.55),pad=M('#1b2150',.75),iron=M('#eef0fa',.5,.1),dark=M('#141833',.5,.2),wire=M('#0e1230',.6),yel=M('#ffd21f',.5),red=M('#e0243d',.45),grn=M('#18a05a',.45);
 const mesh=(g,m)=>{const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;return o};
 function rbox(w,h,d,m,r=.025){r=Math.min(r,w/2.01,d/2.01,h/2.01);const s=new T.Shape(),x=w/2-r,y=d/2-r;s.absarc(x,y,r,0,Math.PI/2);s.absarc(-x,y,r,Math.PI/2,Math.PI);s.absarc(-x,-y,r,Math.PI,Math.PI*1.5);s.absarc(x,-y,r,Math.PI*1.5,Math.PI*2);const b=Math.min(.012,h/3),g=new T.ExtrudeGeometry(s,{depth:h-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:3,curveSegments:8});g.translate(0,0,-h/2+b);g.rotateX(-Math.PI/2);return mesh(g,m)}
 const cyl=(r,l,m,ax='y',r2=r)=>{const g=new T.CylinderGeometry(r2,r,l,28);if(ax=='x')g.rotateZ(Math.PI/2);if(ax=='z')g.rotateX(Math.PI/2);return mesh(g,m)};
 const UP=V(0,1,0),stretch=(o,a,b)=>{const d=b.clone().sub(a);o.position.copy(a).addScaledVector(d,.5);o.scale.set(1,d.length(),1);o.quaternion.setFromUnitVectors(UP,d.normalize());return o};
 const tube=(a,b,m=iron,r=.025)=>stretch(cyl(r,1,m),V(...a),V(...b));
 const mid=J=>J.hL.clone().add(J.hR).multiplyScalar(.5);
 function plate(r,w,m){const g=new T.Group(),a=cyl(r,w,m,'x');g.add(a);const rim=mesh(new T.TorusGeometry(r-.012,.012,10,40),m);rim.rotation.y=Math.PI/2;for(const s of[-1,1]){const k=rim.clone();k.position.x=s*w/2;g.add(k)}const hub=cyl(.05,w+.012,steel,'x');g.add(hub);return g}
 // كل أداة تضيف أجزاءها إلى g وتعيد دالة تحديث اختيارية
 const G={
  bar(g,_,n){const b=new T.Group(),L=n<=1?1.3:1.75,i=n<=1?.4:.6;b.add(cyl(.0135,L,steel,'x'));for(const s of[-1,1]){const sl=cyl(.024,L/2-i,steel,'x');sl.position.x=s*(i+(L/2-i)/2);b.add(sl);let x=i+.03;const set=n>=3?[[.225,.05,red],[.225,.05,red]]:n>=2.5?[[.225,.05,red],[.16,.035,grn]]:n>=2?[[.225,.05,red]]:n>1?[[.18,.045,yel]]:[[.13,.035,grn]];for(const[r,w,m]of set){const p=plate(r,w,m);p.position.x=s*(x+w/2);b.add(p);x+=w+.008}const c=cyl(.036,.03,dark,'x');c.position.x=s*(x+.018);b.add(c)}g.add(b);return J=>b.position.copy(mid(J))},
  ez(g,_,plates){const b=new T.Group();b.add(cyl(.013,.95,steel,'x'));for(const s of[-1,1]){const p=plate(.12,.035,grn);p.position.x=s*.36;b.add(p)}g.add(b);return J=>b.position.copy(mid(J))},
  db(g,_,ax,only){const o=(only?[only]:['L','R']).map(S=>{const d=new T.Group();d.add(cyl(.015,.17,steel,'z'));for(const s of[-1,1]){const h=mesh(new T.CylinderGeometry(.058,.058,.075,6),dark);h.geometry.rotateX(Math.PI/2);h.position.z=s*.095;d.add(h);const c=cyl(.03,.082,yel,'z');c.position.z=s*.095;d.add(c)}g.add(d);return[S,d]});
   return J=>o.forEach(([S,d])=>{d.position.copy(J['h'+S]);const f=J['fd'+S],a=ax=='x'?V(1,0,0):V(0,0,1);a.addScaledVector(f,-a.dot(f));if(a.lengthSq()<.05)a.set(0,1,0).addScaledVector(f,-f.y);d.quaternion.setFromUnitVectors(V(0,0,1),a.normalize())})},
  bench(g){const t=rbox(.3,.09,1.22,pad,.05);t.position.set(0,.405,-.36);g.add(t);for(const z of[-.8,.1])g.add(tube([0,.03,z],[0,.37,z]),tube([-.24,.03,z],[.24,.03,z]));g.add(tube([0,.34,-.8],[0,.34,.1]))},
  incline(g,_,a){const s=rbox(.32,.09,.36,pad,.05);s.position.set(0,.4,.1);g.add(s);const b=rbox(.3,.09,.84,pad,.05),r=rx(a),c=V(0,.4,-.155).applyMatrix4(r).add(V(0,.56,0));b.position.copy(c);b.rotation.x=(90+a)*D;g.add(b);g.add(tube([0,.03,.2],[0,.36,.2]),tube([0,.03,-.6],[0,.7,-.56]),tube([0,.03,-.65],[0,.03,.25]),tube([-.24,.03,.2],[.24,.03,.2]),tube([-.26,.03,-.6],[.26,.03,-.6]))},
  seat(g,_,h){const s=rbox(.36,.08,.42,pad,.05);s.position.set(0,.435,.06);g.add(s);g.add(tube([0,.03,.06],[0,.4,.06],iron,.035),tube([-.22,.03,-.14],[.22,.03,-.14]),tube([-.22,.03,.2],[.22,.03,.2]),tube([0,.03,-.14],[0,.03,.2]));if(h){const b=rbox(.3,h-.12,.07,pad,.03);b.position.set(0,.48+h/2,-.165);g.add(b);g.add(tube([0,.4,-.2],[0,.48+h*.8,-.23]),tube([0,.4,-.2],[0,.4,.06]))}},
  sidebench(g){const t=rbox(.28,.09,1.25,pad,.05);t.position.set(-.17,.405,-.12);g.add(t);for(const z of[-.58,.34])g.add(tube([-.17,.03,z],[-.17,.37,z]),tube([-.38,.03,z],[.04,.03,z]))},
  crossbench(g){const t=rbox(1.1,.09,.32,pad,.05);t.position.set(0,.375,-.52);g.add(t);for(const x of[-.4,.4])g.add(tube([x,.03,-.52],[x,.34,-.52]),tube([x,.03,-.68],[x,.03,-.36]))},
  pronebench(g){const t=rbox(.34,.09,1.1,pad,.05);t.position.set(0,.525,.08);g.add(t);for(const z of[-.38,.5])g.add(tube([0,.03,z],[0,.49,z]),tube([-.25,.03,z],[.25,.03,z]));g.add(tube([-.3,.42,.42],[.3,.42,.42],steel,.016),tube([0,.42,.42],[0,.5,.42]))},
  rowbench(g){const t=rbox(.32,.09,.75,pad,.05);t.position.set(0,.325,-.1);g.add(t);g.add(tube([0,.03,-.35],[0,.3,-.35]),tube([0,.25,-.35],[0,.25,1.15],iron,.035));const p=rbox(.5,.04,.36,iron);p.position.set(0,.45,.86);p.rotation.x=Math.PI/2;g.add(p);G.tower(g,0,1.25)},
  tower(g,_,z){for(const x of[-.2,.2])g.add(tube([x,0,z],[x,2.15,z],iron,.03));g.add(tube([-.22,2.15,z],[.22,2.15,z],iron,.03));for(let i=0;i<9;i++){const b=rbox(.3,.05,.12,i<5?dark:iron,.01);b.position.set(0,.1+i*.058,z);g.add(b)}g.add(tube([0,.6,z],[0,2.15,z],steel,.01));const f=rbox(.6,.04,.45,iron);f.position.set(0,.02,z);g.add(f)},
  cable(g,_,p){const c=cyl(.006,1,wire);g.add(c);const w=cyl(.05,.03,yel,'x');w.position.set(...p);g.add(w);return J=>stretch(c,V(...p),mid(J))},
  pulley(g,_,y,z,own){const tz=own?.75:.75;if(!own)G.tower(g,0,tz);g.add(tube([0,y,tz],[0,y,z],iron,.03));return G.cable(g,_,[0,y-.05,z])},
  cableside(g){for(const s of[-1,1]){const x=s*1.05;g.add(tube([x,0,-.1],[x,2,-.1],iron,.035));const f=rbox(.3,.04,.5,iron);f.position.set(x,.02,-.1);g.add(f);const w=cyl(.05,.03,yel,'z');w.position.set(x-s*.05,1.75,-.1);g.add(w)}const c=['L','R'].map(S=>{const o=cyl(.006,1,wire);g.add(o);return[S,o]});return J=>c.forEach(([S,o])=>stretch(o,V((S=='L'?1:-1)*1,1.75,-.1),J['h'+S]))},
  grips(g){const o=['L','R'].map(S=>{const c=cyl(.016,.12,dark);g.add(c);return[S,c]});return J=>o.forEach(([S,c])=>c.position.copy(J['h'+S]))},
  latbar(g){const b=new T.Group();b.add(cyl(.014,1,steel,'x'));for(const s of[-1,1]){const e=cyl(.019,.2,dark,'x');e.position.x=s*.4;b.add(e)}g.add(b);for(const s of[-1,1]){const r=cyl(.05,.17,pad,'x');r.position.set(s*.13,.69,.3);g.add(r)}g.add(tube([-.22,.69,.3],[.22,.69,.3],iron,.015),tube([0,.69,.3],[0,.69,.75],iron,.02));return J=>b.position.copy(mid(J))},
  handle(g,_,ax){const b=ax?cyl(.015,.46,steel,'x'):new T.Group();if(!ax)for(const s of[-1,1]){const c=cyl(.016,.13,dark);c.position.x=s*.06;b.add(c);const e=tube([s*.06,0,0],[0,0,.1],steel,.01);b.add(e)}g.add(b);return J=>b.position.copy(mid(J))},
  rope(g){const o=['L','R'].map(S=>{const c=cyl(.013,1,yel),k=mesh(new T.SphereGeometry(.026,16,12),dark);g.add(c,k);return[S,c,k]});return(J,cab)=>{const m=mid(J),a=cab?m.clone().add(cab.clone().sub(m).setLength(.12)):m;o.forEach(([S,c,k])=>{stretch(c,a,J['h'+S]);k.position.copy(J['h'+S]).addScaledVector(J['h'+S].clone().sub(a).normalize(),.055)})}},
  dipbars(g){for(const s of[-1,1]){const x=s*.29;g.add(tube([x,1.02,-.32],[x,1.02,.4],steel,.02),tube([x,0,.38],[x,1.02,.38]),tube([x,0,-.3],[x,1.02,-.3]),tube([x,.03,-.45],[x,.03,.5]))}},
  pullbar(g,_,y){g.add(tube([-.75,y,0],[.75,y,0],steel,.017));for(const s of[-1,1])g.add(tube([s*.75,0,0],[s*.75,y+.04,0],iron,.032),tube([s*.75,.03,-.35],[s*.75,.03,.35],iron,.03))},
  pec(g){g.add(tube([0,1.75,-.23],[0,0,-.23],iron,.035),tube([-.22,1.6,-.12],[.22,1.6,-.12],iron,.03),tube([0,1.6,-.23],[0,1.6,-.12]));const o=['L','R'].map(S=>{const a=cyl(.022,1,iron),b=cyl(.018,1,steel),k=cyl(.026,.14,dark);g.add(a,b,k);return[S,a,b,k]});return J=>o.forEach(([S,a,b,k])=>{const h=J['h'+S],s=S=='L'?1:-1,t=V(h.x,1.6,h.z);stretch(a,V(s*.22,1.6,-.12),t);stretch(b,t,h);k.position.copy(h)})},
  preacher(g){const b=rbox(.5,.07,.27,pad,.04);b.position.set(0,.755,.235);b.rotation.x=48*D;g.add(b);g.add(tube([0,.03,.3],[0,.72,.23]),tube([0,.03,0],[0,.03,.5]),tube([-.2,.03,.5],[.2,.03,.5]))},
  legpress(g){const s=rbox(.4,.09,.42,pad,.05);s.position.set(0,.31,.02);s.rotation.x=-12*D;g.add(s);const b=rbox(.38,.09,.85,pad,.05);b.position.copy(V(0,.36,-.155).applyMatrix4(rx(-48)).add(V(0,.45,0)));b.rotation.x=42*D;g.add(b);for(const s of[-1,1])g.add(tube([s*.4,.06,.0],[s*.4,1.55,1.49],iron,.03),tube([s*.4,0,1.35],[s*.4,1.4,1.35],iron,.03),tube([s*.4,.03,-.5],[s*.4,.03,1.4],iron,.03),tube([s*.32,.36,-.06],[s*.32,.36,.14],steel,.017),tube([s*.32,.36,.0],[s*.4,.05,0],iron,.018));g.add(tube([-.4,.03,-.3],[.4,.03,-.3]));
   const c=new T.Group(),p=rbox(.72,.05,.5,iron);p.rotation.x=-45*D;c.add(p);for(const s of[-1,1]){const k=plate(.2,.05,red);k.position.set(s*.5,.12,.12);c.add(k);const a=cyl(.02,.3,steel,'x');a.position.set(s*.45,.12,.12);c.add(a)}g.add(c);return J=>{const f=J.anL.clone().add(J.anR).multiplyScalar(.5);c.position.set(0,f.y+.072,f.z+.072)}},
  hack(g){for(const s of[-1,1])g.add(tube([s*.36,.05,.42],[s*.36,1.95,-.47],iron,.03),tube([s*.36,0,-.45],[s*.36,1.92,-.45],iron,.03),tube([s*.36,.03,-.5],[s*.36,.03,.7],iron,.03));const f=rbox(.72,.05,.42,iron);f.position.set(0,.075,.5);f.rotation.x=-20*D;g.add(f);const c=new T.Group(),b=rbox(.4,.09,.95,pad,.05);b.rotation.x=65*D;b.position.copy(V(0,.3,-.165).applyMatrix4(rx(-25)));c.add(b);for(const s of[-1,1]){const k=rbox(.12,.08,.26,pad,.03);k.position.copy(V(s*.14,.53,-.02).applyMatrix4(rx(-25)));k.rotation.x=-25*D;c.add(k);const h=cyl(.016,.14,steel,'x');h.position.copy(V(s*.24,.5,.13).applyMatrix4(rx(-25)));c.add(h);const p=plate(.2,.05,red);p.position.copy(V(s*.46,.2,-.2).applyMatrix4(rx(-25)));c.add(p)}g.add(c);return J=>c.position.copy(J.pelvis)},
  shinpad(g,_,sd){const r=cyl(.05,.42,pad,'x'),a=cyl(.02,1,iron);g.add(r,a);const h=V(.24,0,0);return J=>{const s=J.sdL.clone(),n=V(0,-s.z,s.y).multiplyScalar(sd*-1),c=J.anL.clone().addScaledVector(s,-.05).addScaledVector(n,.085);c.x=0;r.position.copy(c);const k=J.knL.clone();stretch(a,V(.23,k.y,k.z),V(.2,c.y,c.z))}},
  calfmach(g){const b=rbox(.5,.115,.3,iron,.02);b.position.set(0,.058,.18);g.add(b);for(const s of[-1,1])g.add(tube([s*.42,0,.45],[s*.42,2.1,.45],iron,.03));g.add(tube([-.42,2.1,.45],[.42,2.1,.45]),tube([-.42,.03,.45],[.42,.03,.45]));const c=new T.Group();for(const s of[-1,1]){const k=rbox(.13,.09,.3,pad,.04);k.position.set(s*.15,.055,0);c.add(k);const a=tube([s*.15,.09,.0],[s*.15,.09,.45]);c.add(a);const h=cyl(.016,.14,steel,'x');h.position.set(s*.27,.0,.16);c.add(h);c.add(tube([s*.2,.0,.16],[s*.15,.09,.16],steel,.012))}c.add(tube([-.42,.09,.45],[.42,.09,.45]));g.add(c);return J=>c.position.set(0,J.shL.y+.045,J.shL.z)},
  kneepad(g){const b=rbox(.5,.1,.2,iron,.02);b.position.set(0,.05,.58);g.add(b);const c=new T.Group();for(const s of[-1,1]){const k=rbox(.18,.08,.17,pad,.04);k.position.x=s*.13;c.add(k)}c.add(tube([-.24,.06,0],[.24,.06,0]));const p=plate(.16,.045,yel);p.position.set(0,.13,.24);c.add(p);const q=plate(.16,.045,yel);q.position.set(.06,.13,.24);c.add(q);c.add(tube([0,.06,0],[0,.13,.3]));g.add(c);const post=tube([0,.05,.7],[0,.8,.7],iron,.03);g.add(post);return J=>c.position.set(0,J.knL.y+.1,J.knL.z-.02)},
 };
 /* ── المشهد ── */
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,30);scene.background=new T.Color('#1f45e0');
 scene.add(new T.HemisphereLight('#ffffff','#4a62d8',1.5));
 const key=new T.DirectionalLight('#fff6ea',2.7);key.position.set(2.2,4.4,3);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-1.8,right:1.8,top:2.6,bottom:-1.4,near:1,far:11});key.shadow.bias=-.0006;key.shadow.normalBias=.012;key.shadow.radius=5;scene.add(key);
 const rim=new T.DirectionalLight('#9fb6ff',1.7);rim.position.set(-3,2.4,-3);scene.add(rim);
 const floor=new T.Mesh(new T.CircleGeometry(1.55,72),new T.MeshStandardMaterial({color:'#4166f5',roughness:.9}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
 const ring=new T.Mesh(new T.RingGeometry(1.55,1.575,72),new T.MeshBasicMaterial({color:'#ffd21f'}));ring.rotation.x=-Math.PI/2;ring.position.y=.001;scene.add(ring,body);
 let ren,gear=new T.Group(),ups=[],P,t=0,az=0,el=12*D,cen=V(),rad=1,clock=0,last=0,run=true,speed=1,raf=0,host;scene.add(gear);
 function load(ex){P=POSES[ex.id];paint(ex);scene.remove(gear);gear.traverse(o=>o.geometry&&o.geometry.dispose());gear=new T.Group();ups=(P.g||[]).map(([k,...a])=>[k,a,G[k](gear,0,...a)]).filter(x=>x[2]);scene.add(gear);az=(P.v??35)*D;el=11*D;clock=0;
  const b=new T.Box3();for(const q of[0,.5,1]){const J=solve(P,q);for(const k in J)if(J[k]?.isVector3&&!/^fd|^sd/.test(k))b.expandByPoint(J[k])}b.expandByScalar(.13);if((P.g||[]).some(g=>g[0]=='bar'))b.expandByVector(V(.38,0,0));b.min.y=Math.min(b.min.y,0);b.getCenter(cen);rad=b;pose(0)}
 function pose(v){t=v;const J=solve(P,v);let cab;const c=ups.find(u=>u[0]=='cable'||u[0]=='pulley');if(c)cab=c[0]=='cable'?V(...c[1][0]):V(0,c[1][0]-.05,c[1][1]);for(const u of ups)u[2](J,cab);return J}
 function view(){const a=cam.aspect,dir=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),r=V().crossVectors(UP,dir).normalize(),u=V().crossVectors(dir,r),tv=Math.tan(cam.fov/2*D);let d=0;
  for(let i=0;i<8;i++){const q=V(i&1?rad.max.x:rad.min.x,i&2?rad.max.y:rad.min.y,i&4?rad.max.z:rad.min.z).sub(cen);d=Math.max(d,q.dot(dir)+Math.max(Math.abs(q.dot(u))/tv,Math.abs(q.dot(r))/(tv*a)))}
  cam.position.copy(cen).addScaledVector(dir,d*1.0);cam.lookAt(cen)}
 function init(){if(ren)return;ren=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.toneMapping=T.NoToneMapping}
 function draw(){if(!host)return;const w=host.clientWidth,h=host.clientHeight,s=ren.getSize(new T.Vector2);if(w&&(s.x!=w||s.y!=h)){ren.setPixelRatio(Math.min(devicePixelRatio,2));ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}view();ren.render(scene,cam)}
 // دورة: ذهاب 1.4 ث، توقف، عودة 1.4 ث، توقف
 const wave=s=>{s%=3.8;const e=x=>x*x*(3-2*x);return s<.35?0:s<1.75?e((s-.35)/1.4):s<2.3?1:s<3.7?1-e((s-2.3)/1.4):0};
 function loop(n){if(!host?.isConnected||!host.clientWidth){raf=0;return}raf=requestAnimationFrame(loop);const dt=Math.min(.05,(n-last)/1e3);last=n;if(run){clock+=dt*speed;pose(wave(clock))}draw()}
 return{
  mount(node,ex,playing){init();host=node;const c=ren.domElement;node.prepend(c);load(ex);run=playing;if(!playing)pose(.5);
   c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);let x=e.clientX,y=e.clientY;c.onpointermove=m=>{az-=(m.clientX-x)*.011;if(m.pointerType!='touch')el=Math.max(-.05,Math.min(1.2,el+(m.clientY-y)*.008));x=m.clientX;y=m.clientY}};c.onpointerup=c.onpointercancel=()=>c.onpointermove=null;
   cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(loop)},
  turn(d){az+=d*D},face(d){az=d*D;el=8*D},toggle(){return run=!run},slow(){return(speed=speed==1?.4:1)!=1},
  // لأداة الصور المصغرة والفحص
  still(node,ex,v){init();host=node;node.prepend(ren.domElement);load(ex);pose(v);draw();return ren.domElement},
  check:ex=>[0,.25,.5,.75,1].map(q=>solve(POSES[ex.id],q)).map(J=>({miss:+J.miss.toFixed(3),low:+Math.min(J.anL.y,J.anR.y,J.hL.y,J.hR.y,J.knL.y,J.knR.y,J.elL.y).toFixed(3)}))}
})();
