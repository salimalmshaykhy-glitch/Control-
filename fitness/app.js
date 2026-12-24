{
/* ───────── أدوات ───────── */
const $=s=>document.querySelector(s), KEY='hadeed.v1', DAY=864e5;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const num=(v,d=1)=>(+v).toLocaleString('en-US',{maximumFractionDigits:d});
const N=(v,d)=>`<bdi>${num(v,d)}</bdi>`;
const sign=(v,d=1)=>`<bdi dir="ltr">${+(+v).toFixed(d)>0?'+':''}${num(v,d).replace('-0','0'===num(Math.abs(v),d)?'0':'-0')}</bdi>`;
const iso=(d=new Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,0)}-${String(d.getDate()).padStart(2,0)}`;
const at=s=>{const[y,m,d]=s.split('-');return new Date(y,m-1,d)};
const ago=n=>{const d=new Date;d.setDate(d.getDate()-n);return iso(d)};
const df=o=>new Intl.DateTimeFormat('ar-OM-u-nu-latn-ca-gregory',o), dLong=df({weekday:'long',day:'numeric',month:'long'}), dShort=df({day:'numeric',month:'short'});
const day=s=>s==iso()?'اليوم':s==ago(1)?'أمس':dLong.format(at(s));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const sum=(a,f)=>a.reduce((s,x)=>s+(+f(x)||0),0);
const by=(a,b)=>a.date<b.date?-1:a.date>b.date?1:0;
const count=(n,one,two,few,many)=>n==1?one:n==2?two:`${N(n)} ${n%100>=3&&n%100<=10?few:many}`;
const setsN=n=>count(n,'مجموعة واحدة','مجموعتان','مجموعات','مجموعة'), exN=n=>count(n,'تمرين واحد','تمرينان','تمارين','تمرينًا');
// بداية الأسبوع: الأحد
const weekOf=s=>{const d=at(s);d.setDate(d.getDate()-d.getDay());return iso(d)};
const inframe=(()=>{try{return self!==top}catch{return true}})();

/* ───────── البيانات ───────── */
const blank=()=>({v:1,demo:false,profile:null,program:{pid:'ppl',day:0},workouts:[],cardio:[],body:[],food:[],water:[],templates:[],customFoods:[],active:null});
const LISTS=['workouts','cardio','body','food','water'];
function addDemo(s){
 const D=x=>({id:uid(),demo:1,...x}), ppl=PROGRAMS[0].days, start={bench:70,incdb:24,dbohp:20,lateral:9,pushdown:25,overext:20,row:60,latpull:55,cablerow:50,facepull:20,curl:27.5,hammer:12,squat:90,rdl:75,legpress:140,legcurl:40,calf:60,crunch:35};
 s.profile={sex:'m',age:28,height:178,activity:1.55,goal:'cut',goalWeight:78,cardioGoal:150,waterGoal:3000,rest:90};
 for(let i=0,n=69;n>=1;i++,n-=i%4==0?2:i%2?2:3){
  const d=ppl[i%3],wk=(69-n)/7;
  s.workouts.push(D({date:ago(n),name:d.name,min:58+i*7%19,ex:d.ex.map(([id,c,lo,hi])=>{const g=start[id]*(1+wk*.018),st=EX[id].eq=='db'?1:2.5,w=Math.round(g/st)*st;return{id,lo,hi,sets:Array.from({length:c},(_,k)=>({w,r:Math.max(lo,hi-k-(i+k)%2),ok:true}))}})}));
  s.program.day=(i+1)%3}
 for(let n=70;n>=0;n-=2){const w=84.6-(70-n)*.049+Math.sin(n*1.9)*.45;s.body.push(D({date:ago(n),weight:+w.toFixed(1),...(n%14==0?{neck:39,shoulders:+(121+(70-n)*.02).toFixed(1),chest:+(103+(70-n)*.012).toFixed(1),arm:+(36.5+(70-n)*.012).toFixed(1),forearm:29.5,waist:+(91.5-(70-n)*.072).toFixed(1),hip:+(101-(70-n)*.03).toFixed(1),thigh:+(58.5+(70-n)*.006).toFixed(1),calf:38}:{})}))}
 ['run','bike','run','walk','run','rope'].concat(['run','bike','run','walk','run','run','bike','run','walk']).forEach((t,i)=>{const n=1+i*4,min={run:32-i%3*3,bike:45,walk:50,rope:15}[t],km={run:+((32-i%3*3)/(5.7+i*.05)).toFixed(1),bike:17,walk:4.6}[t]||'';s.cardio.push(D({date:ago(n),type:t,min,km,hr:{run:152,bike:138,walk:112,rope:158}[t],kcal:Calc.cardioKcal(t,min,km,82)}))});
 const F=(n,g,meal,d=0)=>{const f=FOODS.find(f=>f.n==n);s.food.push(D({date:ago(d),meal,n,g,k:f.k*g/100,p:f.p*g/100,c:f.c*g/100,f:f.f*g/100}))};
 [0,1,2].forEach(d=>{F('شوفان جاف',60,'فطور',d);F('بيضة كاملة',150,'فطور',d);F('موز',118,'فطور',d);F('صدر دجاج مشوي',200,'غداء',d);F('أرز أبيض مطبوخ',220,'غداء',d);F('سلطة خضراء',150,'غداء',d);if(d){F('سمك كنعد مشوي',180,'عشاء',d);F('بطاطس مسلوقة',250,'عشاء',d);F('زبادي يوناني قليل الدسم',170,'سناك',d)}});
 s.water.push(D({date:iso(),ml:1500}));
 LISTS.forEach(l=>s[l].sort(by));s.demo=true;return s}
const dropDemo=s=>LISTS.forEach(l=>s[l]=s[l].filter(x=>!x.demo));
let S;
try{S=JSON.parse(localStorage.getItem(KEY))}catch{}
S=S?{...blank(),...S}:addDemo(blank());
if(S.demo){const day=S.program,seen=S.profile;dropDemo(S);addDemo(S);S.program=day;S.profile=seen}
let saveBad=false;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));saveBad=false}catch{if(!saveBad)toast('تعذّر الحفظ في هذا المتصفح. انسخ نسخة احتياطية من «ملفي».');saveBad=true}};
// حالة العرض فقط
const U={metric:'weight',date:iso(),muscle:'',q:'',fq:'',limit:8};

/* ───────── حسابات من السجل ───────── */
const series=k=>S.body.filter(b=>b[k]).map(b=>({t:+at(b.date),v:+b[k],date:b.date}));
const latest=k=>series(k).at(-1)?.v;
const kg=()=>latest('weight')||75;
const goals=()=>Calc.targets(S.profile,kg());
// نسبة الدهون: المُدخلة يدويًا أولًا وإلا من القياسات
const bfOf=b=>+b.bf||Calc.bodyFat(S.profile.sex,S.profile.height,+b.neck,+b.waist,+b.hip);
function metric(k){
 if(k=='bf'||k=='lean'){let w=null;return S.body.flatMap(b=>{w=+b.weight||w;const f=bfOf(b);return f&&(k=='bf'||w)?[{t:+at(b.date),date:b.date,v:k=='bf'?f:w*(1-f/100)}]:[]})}
 return series(k)}
const done=e=>e.sets.filter(s=>s.ok&&+s.r>0);
const vol=w=>sum(w.ex,e=>sum(done(e),s=>s.w*s.r));
const nsets=w=>sum(w.ex,e=>done(e).length);
const prev=(id,before)=>{for(let i=S.workouts.length;i--;){const w=S.workouts[i];if(w.id==before)continue;const e=w.ex.find(e=>e.id==id);if(e&&done(e).length)return{w,sets:done(e)}}};
const best=e=>Math.max(0,...done(e).map(s=>Calc.e1rm(+s.w,+s.r)));
const record=(id,skip)=>Math.max(0,...S.workouts.filter(w=>w.id!=skip).flatMap(w=>w.ex.filter(e=>e.id==id).map(best)));
function muscleSets(){const m={},from=ago(6);S.workouts.filter(w=>w.date>=from).forEach(w=>w.ex.forEach(e=>{const x=EX[e.id],n=done(e).length;m[x.m]=(m[x.m]||0)+n;x.sec.forEach(k=>m[k]=(m[k]||0)+n/2)}));return m}
// اقتراح الوزن: زد عندما تكتمل كل المجموعات عند أعلى تكرار
function suggest(id,lo,hi){const p=prev(id);if(!p)return{w:'',txt:''};
 const w=Math.max(...p.sets.map(s=>+s.w)),u=EX[id],top=p.sets.filter(s=>+s.w==w);
 if(w&&hi&&top.every(s=>+s.r>=hi)){const st=u.eq=='db'?1:2.5;return{w:w+st,txt:`زد ${num(st)} كجم: أكملت ${num(hi)} تكرارات في كل مجموعات المرة السابقة`}}
 return{w,txt:''}}
const program=()=>PROGRAMS.find(p=>p.id==S.program.pid)||PROGRAMS[0];
const nextDay=()=>{const p=program();return p.days[S.program.day%p.days.length]};

/* ───────── رسوم ───────── */
const PC={25:['#e0243d',210,34],20:['#0b1a6b',210,30],15:['#ffd21f',190,27],10:['#18a05a',164,24],5:['#f4f5fa',122,18],2.5:['#e0243d',96,14],1.25:['#c9cede',76,11]};
function barbell(total){
 const{out}=Calc.plates(total);let x=150,g='';
 for(const p of out){const[c,h,w]=PC[p],y=130-h/2;g+=`<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${c}"/><path d="M${x+6} ${y}h${w-12}a6 6 0 0 1 6 6v${h*.16}h-${w}v-${h*.16}a6 6 0 0 1 6-6z" fill="#fff" opacity=".22"/><path d="M${x} ${y+h*.74}h${w}v${h*.26-6}a6 6 0 0 1-6 6h-${w-12}a6 6 0 0 1-6-6z" fill="#060b2e" opacity=".28"/>${p>=5?`<text x="${x+w/2}" y="136" text-anchor="middle" font-size="${p>=10?16:14}" font-weight="800" fill="${p==15||p==5?'#11142a':'#fff'}">${p}</text>`:''}</g>`;x+=w+3}
 return`<svg viewBox="0 0 430 260" preserveAspectRatio="xMinYMid meet" style="direction:ltr" role="img" aria-label="بار محمّل بوزن ${num(total)} كجم"><rect y="123" width="142" height="14" fill="#c9cede"/><rect y="123" width="142" height="5" fill="#fff"/><path d="${Array.from({length:14},(_,i)=>`M${i*8} 137l8-14M${i*8} 123l8 14`).join('')}" stroke="#7d86a8" stroke-width="1"/><rect x="136" y="110" width="12" height="40" rx="3" fill="#9aa3c0"/><rect x="148" y="118" width="${Math.max(235,x-120)}" height="24" rx="3" fill="#b9c0d6"/><rect x="148" y="118" width="${Math.max(235,x-120)}" height="8" rx="3" fill="#eef0f8"/>${g}${out.length?`<rect x="${x}" y="106" width="17" height="48" rx="4" fill="#11142a"/><path d="M${x+8} 106v-20h16" stroke="#11142a" stroke-width="6" fill="none" stroke-linecap="round"/>`:''}</svg>`}
const perSide=t=>{const{out,rest}=Calc.plates(t);return(out.length?`كل جهة: ${out.map(p=>N(p,2)).join(' + ')} كجم`:'البار فقط')+(rest>.01?`، ويبقى ${N(rest,2)} كجم لا تكفيه الأقراص`:'')};
function bodyMap(side,fill,base='var(--m0)'){
 const h=`<path d="${BODY.base}" fill="${base}"/>`+BODY[side].map(([m,d])=>`<path d="${d}" fill="${fill(m)}"><title>${MUSCLES[m]}</title></path>`).join('');
 return`<svg viewBox="28 4 144 372" role="img" aria-label="${side=='front'?'العضلات من الأمام':'العضلات من الخلف'}"><ellipse cx="100" cy="27" rx="15" ry="19" fill="${base}"/>${h}<g transform="matrix(-1 0 0 1 200 0)">${h}</g>${side=='front'?'<path d="M102 130h15M102 150h15M102 170h13M98 130H83M98 150H83M98 170H85" stroke="var(--bg)" stroke-width="1.5"/>':''}</svg>`}
let charts=[];
const chart=(draw,label)=>{const id='ch'+charts.length;charts.push([id,draw]);return`<div class="chart" id="${id}" role="img" aria-label="${label}"></div>`};
const nice=(lo,hi,n=4)=>{const r=(hi-lo)||1,p=10**Math.floor(Math.log10(r/n)),st=[1,2,2.5,5,10].map(x=>x*p).find(s=>r/s<=n+.5);const a=Math.floor(lo/st)*st,o=[];for(let v=a;v<hi+st-1e-9;v+=st)o.push(+v.toFixed(6));return o};
function hover(el,xs,text,mark){const tip=el.querySelector('.tip');
 el.onpointermove=e=>{const b=el.getBoundingClientRect(),x=e.clientX-b.left;let i=0;xs.forEach((v,k)=>{if(Math.abs(v-x)<Math.abs(xs[i]-x))i=k});tip.hidden=false;tip.innerHTML=text(i);const h=tip.offsetWidth/2;tip.style.left=Math.min(b.width-h,Math.max(h,xs[i]))+'px';mark(i)};
 el.onpointerleave=()=>{tip.hidden=true;mark(-1)}}
function line(pts,{unit='',trend=false,goal}={}){return el=>{
 const W=el.clientWidth,H=el.clientHeight,L=40,R=52,T=30,B=28,tr=trend?Calc.trend(pts):pts,vals=pts.map(p=>p.v).concat(goal?[goal]:[]),tk=nice(Math.min(...vals),Math.max(...vals)),a=tk[0],z=tk.at(-1),t0=pts[0].t,t1=pts.at(-1).t;
 const X=t=>t1==t0?(W+L-R)/2:L+(t-t0)/(t1-t0)*(W-L-R),Y=v=>T+(z-v)/(z-a)*(H-T-B),xs=pts.map(p=>X(p.t)),nl=Math.max(2,Math.min(6,Math.floor(W/110))),end=tr.at(-1);
 el.innerHTML=`<svg>${tk.map(v=>`<path d="M${L} ${Y(v)}H${W-R}" stroke="var(--line)"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${num(v)}</text>`).join('')}${t1==t0?'':Array.from({length:nl},(_,i)=>{const t=t0+(t1-t0)*i/(nl-1);return`<text x="${X(t)}" y="${H-6}" text-anchor="middle" direction="rtl">${dShort.format(t)}</text>`}).join('')}
 ${goal?`<path d="M${L} ${Y(goal)}H${W-R}" stroke="var(--ink)" stroke-dasharray="5 5"/><text x="${L+6}" y="${Y(goal)-6}" style="fill:var(--ink)">الهدف ${num(goal)}</text>`:''}
 ${trend?pts.map((p,i)=>`<circle cx="${xs[i]}" cy="${Y(p.v)}" r="4" fill="var(--mark)" opacity=".35"/>`).join(''):''}
 <path d="M${tr.map(p=>X(p.t)+' '+Y(p.v)).join('L')}" fill="none" stroke="var(--mark)" stroke-width="${trend?3:2}" stroke-linejoin="round"/>${trend||pts.length>20?'':pts.map((p,i)=>`<circle cx="${xs[i]}" cy="${Y(p.v)}" r="4.5" fill="var(--mark)" stroke="var(--bg)" stroke-width="2"/>`).join('')}
 <circle cx="${X(end.t)}" cy="${Y(end.v)}" r="6" fill="var(--mark)" stroke="var(--bg)" stroke-width="2"/><text x="${X(end.t)+10}" y="${Y(end.v)+5}" style="fill:var(--ink);font-weight:700;font-size:15px">${num(end.v)}</text><path class="cur" stroke="var(--ink)" stroke-width="1"/></svg><div class="tip" hidden></div>`;
 const cur=el.querySelector('.cur');hover(el,xs,i=>`${dShort.format(pts[i].t)}: ${N(pts[i].v)} ${unit}${trend?`، الاتجاه ${N(tr[i].v)}`:''}`,i=>cur.setAttribute('d',i<0?'':`M${xs[i]} ${T}V${H-B}`))}}
function columns(rows,{unit='',goal}={}){return el=>{
 const W=el.clientWidth,H=el.clientHeight,L=46,T=26,B=28,tk=nice(0,Math.max(...rows.map(r=>r.v),goal||0,1)),z=tk.at(-1),Y=v=>T+(z-v)/z*(H-T-B),st=(W-L)/rows.length,w=Math.min(40,st*.6),xs=rows.map((_,i)=>L+st*(i+.5));
 el.innerHTML=`<svg>${tk.map(v=>`<path d="M${L} ${Y(v)}H${W}" stroke="var(--line)"/><text x="${L-6}" y="${Y(v)+4}" text-anchor="end">${num(v)}</text>`).join('')}${rows.map((r,i)=>{const y=Y(r.v),h=H-B-y,q=Math.min(4,h);return`<path class="b" d="M${xs[i]-w/2} ${H-B}v${-(h-q)}q0 ${-q} ${q} ${-q}h${w-2*q}q${q} 0 ${q} ${q}v${h-q}z" fill="var(--mark)"/>${st>44||(rows.length-1-i)%2==0?`<text x="${xs[i]}" y="${H-7}" text-anchor="middle" direction="rtl">${r.l}</text>`:''}`}).join('')}${goal?`<path d="M${L} ${Y(goal)}H${W}" stroke="var(--ink)" stroke-dasharray="5 5"/><text x="${L+4}" y="${Y(goal)-6}" style="fill:var(--ink)">الهدف ${num(goal)}</text>`:''}</svg><div class="tip" hidden></div>`;
 const bs=el.querySelectorAll('.b');hover(el,xs,i=>`أسبوع ${rows[i].l}: ${N(rows[i].v)} ${unit}`,k=>bs.forEach((b,i)=>b.style.opacity=k<0||k==i?1:.4))}}
function weeks(list,f,n=8){const o=[],d=at(weekOf(iso()));for(let i=n;i--;){const x=new Date(d);x.setDate(x.getDate()-7*i);const k=iso(x);o.push({l:dShort.format(x),v:sum(list.filter(e=>weekOf(e.date)==k),f)})}return o}

/* ───────── قطع الواجهة ───────── */
const empty=t=>`<p class="empty">${t}</p>`;
const B=(a,t,c='',d={})=>`<button type="button" class="${c}" data-a="${a}"${Object.entries(d).map(([k,v])=>` data-${k}="${esc(v)}"`).join('')}>${t}</button>`;
const fact=(t,v,s)=>`<div><dt>${t}</dt><dd>${v}</dd><p>${s}</p></div>`;
const meter=(t,v,max,c,u='')=>`<div class="meter" style="--w:${Math.min(100,max?v/max*100:0)}%;${c?`--c:var(--${c})`:''}"><div><span>${t}</span><span>${N(v,0)} من ${N(max,0)} ${u}</span></div><i></i></div>`;
const chips=(a,items,cur)=>`<div class="chips">${items.map(([k,t])=>`<button type="button" data-a="${a}" data-v="${k}" aria-pressed="${k==cur}">${t}</button>`).join('')}</div>`;
const inp=(n,t,v='',o='')=>`<label>${t}<input id="f-${n}" name="${n}" type="number" inputmode="decimal" step="any" min="0" value="${esc(v)}" ${o}></label>`;
const sel=(n,t,items,cur)=>`<label>${t}<select id="f-${n}" name="${n}">${items.map(([k,l])=>`<option value="${k}"${k==cur?' selected':''}>${l}</option>`).join('')}</select></label>`;
const dateIn=v=>`<label>التاريخ<input id="f-date" name="date" type="date" value="${v||iso()}" max="${iso()}" required></label>`;
const head=t=>`<div class="row sp" style="flex-wrap:nowrap"><h2>${t}</h2><button type="button" class="x" data-a="close" aria-label="إغلاق">✕</button></div>`;
const open=h=>{const d=$('#dlg');d.innerHTML=h;if(!d.open)d.showModal();d.scrollTop=0};
const close=()=>$('#dlg').close();
let tt;function toast(t,undo){const e=$('#toast');e.innerHTML=`<span>${t}</span>`+(undo?'<button type="button">تراجع</button>':'');if(undo)e.lastChild.onclick=()=>{undo();save();e.innerHTML='';render()};clearTimeout(tt);tt=setTimeout(()=>e.innerHTML='',undo?8000:4000)}
const pic=(id,k='b',c='')=>`<img class="${c}" src="img/${id}-${k}.webp" alt="" width="320" height="320" loading="lazy">`;
const wRow=w=>`<li><div><b>${esc(w.name)}</b><br><span class="s">${day(w.date)}، ${N(w.min,0)} دقيقة، ${setsN(nsets(w))}${vol(w)?`، ${N(vol(w),0)} كجم حجم`:''}</span></div>${B('viewW','التفاصيل','',{id:w.id})}</li>`;
const pace=c=>c.km?(['bike'].includes(c.type)?`${N(c.km/c.min*60)} كم/س`:(p=>`<bdi>${Math.floor(p/60)}:${String(p%60).padStart(2,0)}</bdi> د/كم`)(Math.round(c.min/c.km*60))):'';
const cRow=c=>`<li><div><b>${CARDIO[c.type][0]}</b><br><span class="s">${[day(c.date),N(c.min)+' دقيقة',c.km&&N(c.km,2)+' كم',pace(c),c.hr&&'نبض '+N(c.hr),N(c.kcal,0)+' سعرة'].filter(Boolean).join('، ')}</span></div>${B('cardioForm','تعديل','',{id:c.id})}</li>`;

/* ───────── الصفحات ───────── */
const V={};
V.today=()=>{
 const d=nextDay(),a=S.active,lead=d.ex.find(([id])=>EX[id].eq=='bar'),sg=lead&&suggest(lead[0],lead[2],lead[3]).w,g=sg||20,t=goals(),eaten=S.food.filter(f=>f.date==iso()),k=sum(eaten,f=>f.k),wk=weekOf(iso()),wp=series('weight'),tr=Calc.trend(wp),rate=Calc.weekly(tr),cm=sum(S.cardio.filter(c=>weekOf(c.date)==wk),c=>c.min),wn=S.workouts.filter(w=>weekOf(w.date)==wk).length,p=S.profile,ms=new Set(d.ex.map(([id])=>EX[id].m));
 const left=t.k-k,togo=wp.length&&p.goalWeight?tr.at(-1).v-p.goalWeight:null,eta=togo&&rate&&togo*rate<0?Math.abs(togo/rate):0;
 return`<section class="band hero${lead?'':' body'}"><div><p>${a?'تمرين جارٍ الآن':dLong.format(new Date)}</p><h1>${esc(a?a.name:d.name)}</h1>
 <p>${a?`أنجزت ${setsN(nsets(a))} حتى الآن.`:`${exN(d.ex.length)}، تبدأ بـ${EX[d.ex[0][0]].ar}${sg&&lead==d.ex[0]?` بوزن <b>${N(g,2)} كجم</b>`:''}.`}</p>${lead?`<p class="s">${sg?perSide(g):'لا سجل لهذا التمرين بعد: ابدأ بالبار وحده ثم زد تدريجيًا.'}</p>`:''}
 <div class="row">${a?'<a class="btn go" href="#workout">أكمل التمرين</a>':B('startDay','ابدأ التمرين','go')}<a class="btn" href="#workout" style="background:#ffffff26;color:#fff">${a?'التفاصيل':'غيّر التمرين'}</a></div></div>
 <figure>${lead?barbell(g):`<div class="map">${['front','back'].map(s=>bodyMap(s,m=>ms.has(m)?'#ffd21f':'#8fa3f5','#4a68e8')).join('')}</div>`}</figure></section>
 <section class="sec"><dl class="facts">
 ${fact('السعرات المتبقية اليوم',N(Math.abs(left),0),left<0?'فوق الهدف':`من ${N(t.k,0)}`)}
 ${fact('اتجاه الوزن',wp.length?`${N(tr.at(-1).v)} <small>كجم</small>`:'لا يوجد',rate!=null?`${sign(rate,2)} كجم في الأسبوع`:'سجّل وزنك أسبوعًا ليظهر المعدل')}
 ${fact('كارديو هذا الأسبوع',`${N(cm,0)} <small>دقيقة</small>`,cm>=p.cardioGoal?'اكتمل الهدف':`بقي ${N(p.cardioGoal-cm,0)} للهدف`)}
 ${fact('تمارين هذا الأسبوع',N(wn),`${N(S.workouts.length)} في السجل كله`)}</dl>
 <div class="row">${B('bodyForm','سجّل الوزن','pri')}${B('foodPick','أضف وجبة')}${B('water','أضف 250 مل ماء')}${B('cardioForm','سجّل كارديو')}</div></section>
 <section class="sec tint two"><div><h2>${rate==null?'الوزن':Math.abs(rate)<.1?'وزنك ثابت':`وزنك ${rate<0?'ينزل':'يزيد'} ${N(Math.abs(rate),2)} كجم في الأسبوع`}</h2>
 ${wp.length?chart(line(wp,{unit:'كجم',trend:true,goal:p.goalWeight}),'مخطط الوزن')+'<div class="key"><span><i></i>الاتجاه</span><span><i class="dot"></i>القراءة اليومية</span></div>'+(eta?`<p>بهذا المعدل تصل إلى ${N(p.goalWeight)} كجم خلال ${count(Math.max(1,Math.round(eta)),'أسبوع','أسبوعين','أسابيع','أسبوعًا')} تقريبًا.</p>`:''):empty('سجّل أول وزن ليبدأ المخطط.')}</div>
 <div>${muscles()}</div></section>
 <section class="sec"><div class="row sp"><h2>آخر النشاط</h2></div><ul class="list">${[...S.workouts.map(w=>[w.date,wRow(w)]),...S.cardio.map(c=>[c.date,cRow(c)])].sort((a,b)=>a[0]<b[0]?1:-1).slice(0,5).map(x=>x[1]).join('')||empty('لا نشاط بعد. ابدأ أول تمرين من الأعلى.')}</ul></section>`};
function muscles(){const m=muscleSets(),c=k=>{const v=m[k]||0;return`var(--m${v>=10?3:v>=5?2:v>0?1:0})`},low=Object.keys(MUSCLES).filter(k=>(m[k]||0)<5);
 return`<h2>عضلاتك في آخر 7 أيام</h2><div class="map">${[['front','أمام'],['back','خلف']].map(([s,t])=>`<figure>${bodyMap(s,c)}${t}</figure>`).join('')}</div><div class="scale">${[['لا شيء',0],['أقل من 5',1],['5 إلى 9',2],['10 فأكثر',3]].map(([t,i])=>`<span><i style="background:var(--m${i})"></i>${t}</span>`).join('')}<span>مجموعة لكل عضلة</span></div>${low.length&&low.length<12?`<p class="s">تحتاج اهتمامًا: ${low.map(k=>MUSCLES[k]).join('، ')}.</p>`:''}`}

V.workout=()=>{
 if(S.active)return activeView();
 const p=program(),d=nextDay();
 return`<section class="band"><div class="headline"><div style="display:grid;gap:10px"><h1>التمارين</h1><p>برنامجك «${p.name}»، والتالي ${d.name}.</p></div><div class="row">${B('startDay','ابدأ '+d.name,'go')}${B('startEmpty','تمرين فارغ')}</div></div></section>
 <section class="sec"><h2>${esc(p.name)}</h2><div class="cards">${p.days.map((x,i)=>`<article class="card"${i==S.program.day%p.days.length?' aria-current="true"':''}><h3>${x.name}</h3><ul class="day">${x.ex.map(([id,c,lo,hi])=>`<li><button type="button" data-a="exInfo" data-id="${id}">${pic(id)}<span>${EX[id].ar}<br><span class="s"><bdi dir="ltr">${c} × ${lo}-${hi}</bdi>${EX[id].unit?' ثانية':''}</span></span></button></li>`).join('')}</ul>${B('startDay','ابدأ هذا اليوم','pri',{day:i})}</article>`).join('')}</div>
 ${S.templates.length?`<h2>قوالبي</h2><ul class="list">${S.templates.map(t=>`<li><div><b>${esc(t.name)}</b><br><span class="s">${t.ex.map(e=>EX[e[0]].ar).join('، ')}</span></div><div class="row">${B('startTpl','ابدأ','pri',{id:t.id})}${B('rm','حذف','del',{list:'templates',id:t.id})}</div></li>`).join('')}</ul>`:''}</section>
 <section class="sec tint"><h2>غيّر البرنامج</h2><div class="cards">${PROGRAMS.map(x=>`<article class="card"${x==p?' aria-current="true"':''}><h3>${x.name}</h3><span class="s">${x.level}</span><p>${x.about}</p>${x==p?'<b>برنامجك الحالي</b>':B('program','اختر','pri',{id:x.id})}</article>`).join('')}</div></section>
 <section class="sec two"><div><h2>حجم التدريب الأسبوعي (كجم)</h2>${S.workouts.length?chart(columns(weeks(S.workouts,vol),{unit:'كجم'}),'حجم التدريب لكل أسبوع'):empty('يظهر بعد أول تمرين: مجموع الوزن × التكرار كل أسبوع.')}
 <h2>السجل</h2><ul class="list">${S.workouts.slice(-U.limit).reverse().map(wRow).join('')||empty('لا تمارين بعد.')}</ul>${S.workouts.length>U.limit?B('more','عرض المزيد'):''}</div>
 <div><h2>أعلى أرقامك (1RM تقديري)</h2><ul class="list">${records()||empty('سجّل مجموعة بوزن حتى 12 تكرارًا.')}</ul></div></section>
 <section class="sec tint"><h2>مكتبة التمارين</h2>${library('exInfo')}</section>`};
const records=()=>EXERCISES.map(e=>[e,record(e.id)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([e,v])=>`<li><div>${e.ar}</div><b>${N(v)} كجم</b>${B('exInfo','التقدم','link',{id:e.id})}</li>`).join('');
const library=act=>`<label>ابحث<input id="exq" data-q="${act}" type="search" value="${esc(U.q)}" placeholder="بنش، squat، دمبل"></label>${chips('muscle',[['','الكل'],...Object.entries(MUSCLES)],U.muscle)}<div id="lib">${libList(act)}</div>`;
const norm=s=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[\u064B-\u0652]/g,'');
const libList=act=>{const q=norm(U.q),r=EXERCISES.filter(e=>(!U.muscle||e.m==U.muscle)&&norm(e.ar+' '+e.en+' '+EQUIP[e.eq]+' '+MUSCLES[e.m]).includes(q));if(r.length&&act=='exInfo')return`<ul class="exs">${r.map(e=>`<li><button type="button" data-a="exInfo" data-id="${e.id}"><span class="pair">${pic(e.id,'a')}${pic(e.id)}</span><b>${e.ar}</b><span class="s">${MUSCLES[e.m]}، ${EQUIP[e.eq]}</span></button></li>`).join('')}</ul>`;return r.length?`<ul class="list">${r.map(e=>`<li>${pic(e.id,'b','th')}<div><b>${e.ar}</b> <span class="s"><bdi>${e.en}</bdi></span><br><span class="s">${MUSCLES[e.m]}، ${EQUIP[e.eq]}</span></div>${B(act,act=='addEx'?'أضف':'الشرح','',{id:e.id})}</li>`).join('')}</ul>`:empty('لا نتيجة. جرّب اسمًا آخر أو اختر «الكل».')};

function activeView(){const a=S.active;
 return`<section class="band"><div class="headline"><div style="display:grid;gap:8px"><label style="color:#dbe2ff">اسم التمرين<input id="wname" value="${esc(a.name)}" maxlength="60" style="font-size:22px;font-weight:700"></label><p>${a.edit?'تعديل تمرين '+day(a.date):`بدأ منذ <bdi id="clock">${elapsed()}</bdi>`}، <span id="prog">${progress()}</span></p></div><div class="row">${B('finish',a.edit?'احفظ التعديل':'أنهِ التمرين','go')}${B('cancelW',a.edit?'إلغاء التعديل':'تجاهل')}</div></div></section>
 <section class="sec">${a.ex.map(exBlock).join('')||empty('أضف أول تمرين لتبدأ.')}<div>${B('pickEx','أضف تمرينًا','pri')}</div></section>`}
const elapsed=()=>{const m=Math.floor((Date.now()-S.active.start)/6e4);return m<60?`${m} دقيقة`:`${Math.floor(m/60)}:${String(m%60).padStart(2,0)} ساعة`};
const progress=()=>`المجموعات ${N(nsets(S.active))} من ${N(sum(S.active.ex,e=>e.sets.length))}، ${N(vol(S.active),0)} كجم`;
const exBlock=(e,i)=>{const x=EX[e.id],p=prev(e.id,S.active.id),u=x.unit?'ثوانٍ':'تكرار';
 return`<article class="exc"><div class="row sp"><button type="button" class="thb" data-a="exInfo" data-id="${e.id}" aria-label="شرح ${x.ar}">${pic(e.id,'b','th')}</button><div style="flex:1 1 180px"><h3>${x.ar}</h3><span class="s">${MUSCLES[x.m]}${e.hi?`، الهدف <bdi dir="ltr">${e.lo}-${e.hi}</bdi> ${u}`:''}${p?`، السابق ${p.sets.map(s=>`<bdi dir="ltr">${+s.w?num(s.w,2)+' × ':''}${s.r}</bdi>`).join('، ')}`:''}</span></div><div class="row">${B('exInfo','الشرح','link',{id:e.id})}${i?B('upEx','لأعلى','link',{i}):''}${B('rmEx','حذف','link del',{i})}</div></div>
 ${e.txt?`<p class="hint">${e.txt}</p>`:''}<div class="sets"><table><thead><tr><th>#</th><th>${x.eq=='bw'?'وزن إضافي':'كجم'}</th><th>${u}</th><th>تم</th><th></th></tr></thead><tbody>${e.sets.map((s,j)=>`<tr class="${s.ok?'ok':''}"><td>${j+1}</td>${['w','r'].map(k=>`<td><input id="s${i}-${j}${k}" data-set="${i},${j},${k}" type="number" inputmode="decimal" min="0" step="any" value="${esc(s[k])}" placeholder="${k=='w'?0:e.lo||''}" aria-label="${k=='w'?'الوزن':u}، المجموعة ${j+1}، ${x.ar}"></td>`).join('')}<td><button type="button" class="ck" id="k${i}-${j}" data-a="check" data-i="${i}" data-j="${j}" aria-pressed="${!!s.ok}" aria-label="تمت المجموعة ${j+1}">✓</button></td><td><button type="button" data-a="rmSet" data-i="${i}" data-j="${j}" aria-label="حذف المجموعة ${j+1}">✕</button></td></tr>`).join('')}</tbody></table></div><div>${B('addSet','أضف مجموعة','',{i})}</div></article>`};

V.cardio=()=>{const wk=weekOf(iso()),w=S.cardio.filter(c=>weekOf(c.date)==wk),m=sum(w,c=>c.min),g=S.profile.cardioGoal,runs=S.cardio.filter(c=>c.type=='run'&&c.km>=1),bp=runs.length&&runs.reduce((a,b)=>b.min/b.km<a.min/a.km?b:a),lg=S.cardio.filter(c=>c.km).sort((a,b)=>b.km-a.km)[0],mx=Calc.maxHr(S.profile.age);
 return`<section class="band"><div class="headline"><div style="display:grid;gap:8px"><h1>الكارديو</h1><div class="big">${N(m,0)} <small>دقيقة هذا الأسبوع</small></div></div>${B('cardioForm','سجّل كارديو','go')}</div><div style="margin-top:20px">${meter(m>=g?'اكتمل هدف الأسبوع':`بقي ${N(g-m,0)} دقيقة`,m,g,'','دقيقة')}</div></section>
 <section class="sec two"><div><h2>الدقائق في الأسبوع</h2>${S.cardio.length?chart(columns(weeks(S.cardio,c=>c.min),{unit:'دقيقة',goal:g}),'دقائق الكارديو لكل أسبوع'):empty('سجّل أول جلسة ليظهر المخطط.')}<p class="s">توصية منظمة الصحة العالمية للبالغين: 150 دقيقة متوسطة الشدة أسبوعيًا على الأقل.</p></div>
 <div><h2>أفضل أرقامك</h2><dl class="facts" style="grid-template-columns:repeat(2,minmax(0,1fr))">${bp?fact('أسرع جري',pace(bp),`${N(bp.km)} كم، ${day(bp.date)}`):''}${lg?fact('أطول مسافة',N(lg.km)+' <small>كم</small>',`${CARDIO[lg.type][0]}، ${day(lg.date)}`):''}${fact('مسافة هذا الأسبوع',N(sum(w,c=>c.km))+' <small>كم</small>',count(w.length,'جلسة واحدة','جلستان','جلسات','جلسة'))}${fact('سعرات هذا الأسبوع',N(sum(w,c=>c.kcal),0),'تقديرية')}</dl></div></section>
 <section class="sec tint two"><div><h2>السجل</h2><ul class="list">${S.cardio.slice(-U.limit).reverse().map(cRow).join('')||empty('لا جلسات بعد.')}</ul>${S.cardio.length>U.limit?B('more','عرض المزيد'):''}</div>
 <div><h2>مناطق النبض لعمر ${N(S.profile.age)}</h2><table><tbody>${[['إحماء واستشفاء',50,60],['حرق وتحمّل',60,70],['هوائي',70,80],['عتبة لاهوائية',80,90],['أقصى جهد',90,100]].map(([t,a,b])=>`<tr><td>${t}</td><td class="s"><bdi dir="ltr">${a}-${b}%</bdi></td><td><b><bdi dir="ltr">${Math.round(mx*a/100)}-${Math.round(mx*b/100)}</bdi></b></td></tr>`).join('')}</tbody></table><p class="s">أقصى نبض تقديري ${N(mx)} (208 − 0.7 × العمر). الفروق بين الأشخاص تصل إلى 10 نبضات أو أكثر.</p></div></section>`};

const MET={weight:['الوزن','كجم'],bf:['نسبة الدهون','%'],lean:['الكتلة الصافية','كجم'],...Object.fromEntries(Object.entries(MEASURES).map(([k,v])=>[k,[v,'سم']]))};
V.body=()=>{const p=S.profile,w=series('weight'),bf=metric('bf').at(-1)?.v,ln=metric('lean').at(-1)?.v,b=w.length&&Calc.bmi(kg(),p.height),cur=metric(U.metric),[t,u]=MET[U.metric],adult=p.age>=18,cat=b<18.5?'أقل من الطبيعي':b<25?'طبيعي':b<30?'زيادة وزن':'سمنة',waist=latest('waist'),sh=latest('shoulders');
 return`<section class="band"><div class="headline"><div style="display:grid;gap:8px"><h1>الجسم</h1><div class="big">${w.length?N(kg()):'؟'} <small>كجم${w.length?'، '+day(w.at(-1).date):''}</small></div></div>${B('bodyForm','سجّل قياسًا','go')}</div></section>
 <section class="sec"><dl class="facts">
 ${fact('نسبة الدهون',bf?`${N(bf)}%`:'غير متاحة',bf?'هامش الخطأ 3 إلى 4 نقاط':`أدخل الرقبة والخصر${p.sex=='f'?' والورك':''}`)}
 ${fact('الكتلة الصافية',ln?`${N(ln)} <small>كجم</small>`:'غير متاحة',ln?`كتلة الدهون ${N(ln*bf/(100-bf))} كجم`:'تحتاج الوزن ونسبة الدهون')}
 ${fact('مؤشر الكتلة BMI',b?N(b):'غير متاح',!b?'سجّل وزنك':adult?`${cat}؛ لا يميّز العضل من الدهون`:'لمن دون 18 يُقرأ بمنحنيات النمو')}
 ${fact('مؤشر العضلات FFMI',ln?N(Calc.ffmi(ln,p.height)):'غير متاح',waist&&sh?`الأكتاف إلى الخصر ${N(sh/waist,2)}`:'يقيس الكتلة الصافية نسبة للطول')}</dl></section>
 <section class="sec tint"><div class="row sp"><h2>${t}</h2>${cur.length>1?`<p>${sign(cur.at(-1).v-cur[0].v)} ${u} منذ ${dLong.format(cur[0].t)}</p>`:''}</div>${chips('metric',Object.entries(MET).map(([k,v])=>[k,v[0]]),U.metric)}${cur.length?chart(line(cur,{unit:u,trend:U.metric=='weight',goal:U.metric=='weight'?p.goalWeight:0}),'مخطط '+t):empty(`لا قراءات لـ«${t}» بعد. سجّل قياسًا ليبدأ المخطط.`)}</section>
 <section class="sec two"><div><h2>القياسات</h2><table><thead><tr><th>الموضع</th><th>أول قياس</th><th>الآن</th><th>التغير</th></tr></thead><tbody>${Object.entries(MEASURES).map(([k,n])=>{const s=series(k);return`<tr><td>${n}</td><td>${s.length?N(s[0].v):'لا يوجد'}</td><td>${s.length?`<b>${N(s.at(-1).v)}</b>`:'لا يوجد'}</td><td>${s.length>1?sign(s.at(-1).v-s[0].v):''}</td></tr>`}).join('')}</tbody></table><p class="s">بالسنتيمتر. قِس صباحًا قبل الأكل، والعضلة مرتخية، والشريط ملاصق دون ضغط.</p></div>
 <div><h2>سجل القراءات</h2><ul class="list">${S.body.slice(-U.limit).reverse().map(b=>`<li><div>${day(b.date)}<br><span class="s">${[b.weight&&N(b.weight)+' كجم',...Object.keys(MEASURES).filter(k=>b[k]).map(k=>MEASURES[k]+' '+N(b[k]))].filter(Boolean).join('، ')}</span></div>${B('bodyForm','تعديل','',{id:b.id})}</li>`).join('')||empty('لا قراءات بعد.')}</ul>${S.body.length>U.limit?B('more','عرض المزيد'):''}</div></section>`};

V.food=()=>{const d=U.date,l=S.food.filter(f=>f.date==d),t=goals(),k=sum(l,f=>f.k),w=sum(S.water.filter(x=>x.date==d),x=>x.ml),left=t.k-k;
 return`<section class="band"><div class="headline"><div style="display:grid;gap:8px"><h1>التغذية</h1><div class="big">${N(Math.abs(left),0)} <small>سعرة ${left<0?'فوق الهدف':'متبقية'}</small></div></div>${B('foodPick','أضف طعامًا','go')}</div><div style="margin-top:20px">${meter('أكلت',k,t.k,'','سعرة')}</div></section>
 <section class="sec two"><div><div class="row sp"><h2>${day(d)}</h2><div class="row">${B('fday','اليوم السابق','',{n:-1})}${d<iso()?B('fday','اليوم التالي','',{n:1}):''}</div></div>
 ${['فطور','غداء','عشاء','سناك'].map(m=>{const x=l.filter(f=>f.meal==m);return`<div class="row sp"><h3>${m} <span class="s">${x.length?N(sum(x,f=>f.k),0)+' سعرة':''}</span></h3>${B('foodPick','أضف','link',{meal:m})}</div>${x.length?`<ul class="list">${x.map(f=>`<li><div>${esc(f.n)}<br><span class="s">${f.g?N(f.g)+' غ، ':''}${N(f.k,0)} سعرة، ${N(f.p,0)} غ بروتين</span></div>${f.g?B('foodAmt','تعديل','',{id:f.id}):''}${B('rm','حذف','del',{list:'food',id:f.id})}</li>`).join('')}</ul>`:''}`}).join('')}
 ${l.length||d==iso()?'':B('copyPrev','انسخ وجبات اليوم الذي قبله')}</div>
 <div><h2>المغذيات</h2>${meter('بروتين',sum(l,f=>f.p),t.p,'mark','غ')}${meter('كربوهيدرات',sum(l,f=>f.c),t.c,'amber','غ')}${meter('دهون',sum(l,f=>f.f),t.f,'red','غ')}
 <h2>الماء</h2>${meter('شربت',w,S.profile.waterGoal,'mark','مل')}<div class="row">${B('water','+250 مل')}${B('water','+500 مل','',{ml:500})}${w?B('unwater','تراجع','link'):''}</div>
 <h2>كيف حُسب هدفك</h2><p>حرقك اليومي التقديري ${N(t.tdee,0)} سعرة (الأساسي ${N(t.bmr,0)}). ${t.minor?'لأن العمر أقل من 18، الهدف هو المحافظة دون عجز؛ راجع مختصًا قبل أي نظام لإنقاص الوزن.':{cut:'للتنشيف خُصم 20%.',keep:'الهدف المحافظة.',bulk:'لزيادة الكتلة أُضيف 10%.'}[S.profile.goal]} راقب اتجاه الوزن أسبوعين ثم عدّل.</p><a href="#profile">تغيير الهدف</a></div></section>`};

V.tools=()=>`<section class="band"><h1>الحاسبات</h1></section>
 <section class="sec two half"><div><h2>أقصى وزن لتكرار واحد (1RM)</h2><div class="grid">${inp('ow','الوزن (كجم)',80,'data-calc')}${inp('or','التكرارات',6,'data-calc max="12"')}</div><div id="o1"></div></div>
 <div><h2>أقراص البار</h2><div class="grid">${inp('pt','الوزن الكلي (كجم)',100,'data-calc max="400"')}<label>وزن البار<select id="f-pb" data-calc><option value="20">20 كجم</option><option value="15">15 كجم</option><option value="10">10 كجم</option></select></label></div><div id="o2"></div></div></section>
 <section class="sec tint two half"><div><h2>سعرات الكارديو</h2><div class="grid"><label>النوع<select id="f-ct" data-calc>${Object.entries(CARDIO).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select></label>${inp('cm','الدقائق',30,'data-calc')}${inp('ck','المسافة (كم)',5,'data-calc')}</div><div id="o3"></div></div>
 <div><h2>نسبة الدهون من القياسات</h2><div class="grid">${inp('bn','الرقبة (سم)',latest('neck')||38,'data-calc')}${inp('bw','الخصر (سم)',latest('waist')||85,'data-calc')}${S.profile.sex=='f'?inp('bh','الورك (سم)',latest('hip')||98,'data-calc'):''}</div><div id="o4"></div></div></section>`;
function calc(){if(!$('#o1'))return;const v=k=>+$('#f-'+k)?.value||0,m=Calc.e1rm(v('ow'),v('or'));
 $('#o1').innerHTML=m?`<p class="out">${N(m)} كجم</p><table><thead><tr><th>الهدف</th><th>النسبة</th><th>الوزن</th></tr></thead><tbody>${[['قوة، 3 تكرارات',.91],['قوة، 5 تكرارات',.86],['كتلة، 8 تكرارات',.79],['كتلة، 10 تكرارات',.75],['تحمّل، 12 تكرارًا',.71]].map(([t,p])=>`<tr><td>${t}</td><td>${N(p*100,0)}%</td><td><b>${N(Math.round(m*p/2.5)*2.5)}</b> كجم</td></tr>`).join('')}</tbody></table>`:'<p class="err">أدخل وزنًا وتكرارات من 1 إلى 12؛ التقدير بعدها غير دقيق.</p>';
 const t=v('pt'),b=v('pb'),pl=Calc.plates(t,b);$('#o2').innerHTML=t<b||t>400?`<p class="err">أدخل وزنًا من ${b} إلى 400 كجم.</p>`:`<div class="band" style="border-radius:14px;padding:10px 0"><div style="max-width:430px">${barbell(t-b+20)}</div></div><p><b>كل جهة: ${pl.out.map(p=>N(p,2)).join(' + ')||'لا أقراص'}</b>${pl.rest>.01?`، ويبقى ${N(pl.rest,2)} كجم لا تكفيه الأقراص`:''}</p>`;
 $('#o3').innerHTML=`<p class="out">${N(Calc.cardioKcal($('#f-ct').value,v('cm'),v('ck'),kg()),0)} سعرة</p><p class="s">لوزن ${N(kg())} كجم. المسافة تغيّر نتيجة الجري والمشي فقط.</p>`;
 const f=Calc.bodyFat(S.profile.sex,S.profile.height,v('bn'),v('bw'),v('bh'));$('#o4').innerHTML=f?`<p class="out">${N(f)}%</p><p class="s">معادلة البحرية الأمريكية لطول ${N(S.profile.height)} سم. تقدير، لا تشخيص.</p>`:'<p class="err">تأكد من القياسات: الخصر يجب أن يكون أكبر من الرقبة.</p>'}

const profileForm=()=>{const p=S.profile;return`<form id="profile" class="form"><div class="grid">${sel('sex','الجنس',[['m','ذكر'],['f','أنثى']],p.sex)}${inp('age','العمر',S.demo?'':p.age,'required min="13" max="90"')}${inp('height','الطول (سم)',S.demo?'':p.height,'required min="120" max="230"')}${inp('weight','الوزن الآن (كجم)',S.demo?'':latest('weight')||'','required min="30" max="300"')}${inp('goalWeight','الوزن المستهدف (كجم)',S.demo?'':p.goalWeight,'min="35" max="250"')}</div>
 <div class="grid" style="--g:220px">${sel('goal','الهدف',[['cut','تنشيف وخسارة دهون'],['keep','محافظة'],['bulk','زيادة الكتلة العضلية']],p.goal)}${sel('activity','نشاطك الأسبوعي',[[1.2,'جلوس معظم اليوم'],[1.375,'خفيف، 1 إلى 3 أيام'],[1.55,'متوسط، 3 إلى 5 أيام'],[1.725,'عالٍ، 6 إلى 7 أيام']],p.activity)}</div>
 <div class="grid">${inp('cardioGoal','هدف الكارديو (دقيقة/أسبوع)',p.cardioGoal,'required')}${inp('waterGoal','هدف الماء (مل)',p.waterGoal,'required')}${inp('rest','الراحة بين المجموعات (ثانية)',p.rest,'required min="10" max="600"')}</div><div><button class="pri">${S.demo?'احفظ وابدأ بسجل فارغ':'احفظ'}</button></div></form>`};
V.profile=()=>`<section class="band"><h1>ملفي</h1></section><section class="sec">${S.demo?'<p>عند الحفظ تُحذف البيانات التجريبية ويبقى ما سجلته بنفسك.</p>':''}${profileForm()}</section>
 <section class="sec tint two half"><div><h2>نسخة احتياطية</h2><p>بياناتك محفوظة في هذا المتصفح فقط. خذ نسخة قبل تغيير الجهاز أو مسح بيانات المتصفح.</p><div class="row">${inframe?'':B('download','نزّل النسخة','pri')}${B('copy','انسخ كنص')}</div></div>
 <div><h2>استعادة</h2><form id="restore" class="form"><label>ملف النسخة<input id="f-file" type="file" accept=".json,application/json"></label><label>أو الصق النص<textarea id="f-json" name="json" rows="3" dir="ltr"></textarea></label><p class="err" id="rerr"></p><div class="row"><button class="pri">استعد</button>${B('wipe','احذف كل بياناتي','del')}</div></form></div></section>`;

/* ───────── الإجراءات ───────── */
const A={};
A.close=close;
A.start=()=>open(`<div>${head('ابدأ ببياناتك')}<p class="s">تكفي دقيقة. تُحذف البيانات التجريبية ويبقى ما سجلته بنفسك.</p>${profileForm()}</div>`);
A.more=()=>{U.limit+=20;render()};
A.metric=d=>{U.metric=d.v;render()};
A.muscle=(d,el)=>{U.muscle=d.v;const b=el.parentElement;b.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x==el));$(b.closest('dialog')?'#dlg #lib':'#main #lib').innerHTML=libList(b.closest('dialog')?'addEx':'exInfo')};
A.program=d=>{S.program={pid:d.id,day:0};save();render();toast('تغيّر برنامجك')};
const begin=(name,ex,extra={})=>{S.active={id:uid(),date:iso(),start:Date.now(),name,ex:ex.map(([id,c,lo,hi])=>mk(id,c,lo,hi)),...extra};save();go('workout')};
const mk=(id,c=3,lo,hi)=>{const s=suggest(id,lo,hi);return{id,lo,hi,txt:s.txt,sets:Array.from({length:c},()=>({w:s.w||'',r:'',ok:false}))}};
const go=h=>{if(location.hash=='#'+h){render();scrollTo(0,0)}else location.hash=h};
A.startDay=d=>{const p=program(),i=d.day!=null?+d.day:S.program.day%p.days.length;S.program.day=i;begin(p.days[i].name,p.days[i].ex,{prog:p.id})};
A.startEmpty=()=>begin('تمرين حر',[]);
A.startTpl=d=>{const t=S.templates.find(t=>t.id==d.id);begin(t.name,t.ex)};
A.pickEx=()=>{U.q='';U.muscle='';open(`<div>${head('أضف تمرينًا')}${library('addEx')}</div>`)};
A.addEx=d=>{S.active.ex.push(mk(d.id));save();close();render();document.querySelectorAll('.exc').forEach((e,i,a)=>i==a.length-1&&e.scrollIntoView({block:'center'}))};
A.addSet=d=>{const s=S.active.ex[d.i].sets,l=s.at(-1);s.push({w:l?.w??'',r:'',ok:false});save();render()};
A.rmSet=d=>{const s=S.active.ex[d.i].sets,x=s.splice(d.j,1)[0];save();render();toast('حُذفت المجموعة',()=>s.splice(d.j,0,x))};
A.rmEx=d=>{const l=S.active.ex,x=l.splice(d.i,1)[0];save();render();toast('حُذف التمرين',()=>l.splice(d.i,0,x))};
A.upEx=d=>{const l=S.active.ex,i=+d.i;[l[i-1],l[i]]=[l[i],l[i-1]];save();render()};
A.check=d=>{const e=S.active.ex[d.i],s=e.sets[d.j];if(!s.ok&&!(+s.r>0)){if(e.lo)s.r=e.lo;else{$(`#s${d.i}-${d.j}r`).focus();return toast('أدخل عدد التكرارات أولًا')}}
 s.ok=!s.ok;save();render();if(s.ok&&!S.active.edit){tone(0);rest(S.profile.rest)}};
A.cancelW=()=>{const a=S.active;S.active=null;stopRest();save();render();scrollTo(0,0);toast(a.edit?'أُلغي التعديل':'أُلغي التمرين',()=>S.active=a)};
A.finish=()=>{const a=S.active,ex=a.ex.map(e=>({id:e.id,lo:e.lo,hi:e.hi,sets:done(e).map(s=>({w:+s.w||0,r:+s.r,ok:true}))})).filter(e=>e.sets.length);
 if(!ex.length)return toast('علّم مجموعة واحدة على الأقل بعلامة ✓ ثم أنهِ التمرين');
 const prs=ex.map(e=>[e,best(e),record(e.id,a.id)]).filter(([,b,o])=>b>o+.01&&o),w={id:a.id,date:a.date,name:a.name.trim()||'تمرين',min:a.edit?a.min:Math.max(1,Math.round((Date.now()-a.start)/6e4)),ex},left=sum(a.ex,e=>e.sets.length)-nsets(a);
 S.workouts=S.workouts.filter(x=>x.id!=a.id).concat(w).sort(by);if(a.prog&&!a.edit)S.program.day++;S.active=null;stopRest();save();render();scrollTo(0,0);
 open(`<div>${head(a.edit?'حُفظ التعديل':'أحسنت، اكتمل التمرين')}<dl class="facts" style="grid-template-columns:repeat(3,minmax(0,1fr))">${fact('المدة',N(w.min,0),'دقيقة')}${fact('المجموعات',N(nsets(w)),left?`تُركت ${N(left)}`:'كلها')}${fact('الحجم',N(vol(w),0),'كجم')}</dl>${prs.length?`<h3>أرقام قياسية جديدة</h3><ul class="list">${prs.map(([e,b,o])=>`<li><div>${EX[e.id].ar}</div><b>${N(b)} كجم</b><span class="s">كان ${N(o)}</span></li>`).join('')}</ul><p class="s">1RM تقديري.</p>`:''}<div class="row">${B('close','تم','pri')}${B('saveTpl','احفظه كقالب','',{id:w.id})}</div></div>`)};
A.viewW=d=>{const w=S.workouts.find(w=>w.id==d.id);open(`<div>${head(esc(w.name))}<p class="s">${day(w.date)}، ${N(w.min,0)} دقيقة، ${N(vol(w),0)} كجم</p><ul class="list">${w.ex.map(e=>`<li><div><b>${EX[e.id].ar}</b><br>${done(e).map(s=>`<bdi dir="ltr">${s.w?num(s.w,2)+' × ':''}${s.r}</bdi>`).join('، ')}</div></li>`).join('')}</ul><div class="row">${B('repeatW','كرّر التمرين','pri',{id:w.id})}${B('editW','تعديل','',{id:w.id})}${B('saveTpl','احفظه كقالب','',{id:w.id})}${B('rm','حذف','del',{list:'workouts',id:w.id})}</div></div>`)};
const busy=()=>S.active&&(toast('أنهِ التمرين الجاري أولًا'),close(),go('workout'),true);
A.repeatW=d=>{if(busy())return;const w=S.workouts.find(w=>w.id==d.id);close();begin(w.name,w.ex.map(e=>[e.id,e.sets.length,e.lo,e.hi]))};
A.editW=d=>{if(busy())return;const w=structuredClone(S.workouts.find(w=>w.id==d.id));delete w.demo;S.active={...w,edit:true,start:Date.now()};save();close();go('workout')};
A.saveTpl=d=>{const w=S.workouts.find(w=>w.id==d.id);S.templates.push({id:uid(),name:w.name,ex:w.ex.map(e=>[e.id,e.sets.length,e.lo,e.hi])});save();close();render();toast('حُفظ في «قوالبي» ضمن صفحة التمارين')};
A.rm=d=>{const l=S[d.list],i=l.findIndex(x=>x.id==d.id),x=l.splice(i,1)[0];save();close();render();toast('تم الحذف',()=>{S[d.list].push(x);if(x.date)S[d.list].sort(by)})};
A.exInfo=d=>{const e=EX[d.id],h=S.workouts.flatMap(w=>w.ex.filter(x=>x.id==e.id&&best(x)).map(x=>({t:+at(w.date),v:best(x)}))),p=prev(e.id);
 open(`<div>${head(e.ar)}<p class="s"><bdi>${e.en}</bdi>، ${EQUIP[e.eq]}</p><div class="v3" id="v3"><div class="pair">${pic(e.id,'a')}${pic(e.id)}</div><span class="wait">يُحمَّل المجسم…</span></div>
 <div class="row v3c" id="v3c" hidden>${B('v3play',calm?'تشغيل':'إيقاف')}${B('v3slow','بطيء')}${B('v3face','أمام','',{d:0})}${B('v3face','جانب','',{d:90})}${B('v3face','خلف','',{d:180})}</div>
 <p class="scale"><span><i style="background:#f0213f"></i>أساسية: ${MUSCLES[e.m]}</span>${e.sec.length?`<span><i style="background:#ff9a86"></i>مساعدة: ${e.sec.map(m=>MUSCLES[m]).join('، ')}</span>`:''}<span id="v3h" hidden>اسحب المجسم لتدويره</span></p><p>${e.cue}</p><p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.en+' form')}" target="_blank" rel="noopener">شاهد الأداء في يوتيوب</a></p>
 ${h.length>1?`<h3>1RM التقديري (كجم)</h3>${chart(line(h,{unit:'كجم'}),'تقدم 1RM')}`:p?`<p>آخر أداء: ${p.sets.map(s=>`<bdi dir="ltr">${s.w?num(s.w,2)+' × ':''}${s.r}</bdi>`).join('، ')}</p>`:'<p class="s">لم تسجل هذا التمرين بعد.</p>'}</div>`);draw();show3d(e)};
// المجسم ثلاثي الأبعاد يُحمَّل عند أول طلب فقط
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;let lib3;
const load3d=()=>lib3||=['vendor/three.min.js','body3d.js','poses.js','figure.js'].reduce((p,f)=>p.then(()=>new Promise((ok,no)=>document.head.append(Object.assign(document.createElement('script'),{src:f,onload:ok,onerror:no})))),Promise.resolve()).catch(e=>{lib3=null;throw e});
async function show3d(e){const n=$('#v3');try{await load3d();if(!n.isConnected||!$('#dlg').open)return;Figure.mount(n,e,!calm);n.setAttribute('role','img');n.setAttribute('aria-label','مجسم متحرك: '+e.ar);n.querySelector('.pair').remove();n.querySelector('.wait').remove();$('#v3c').hidden=$('#v3h').hidden=false}
 catch(x){console.warn(x);const w=n.querySelector('.wait');if(w)w.textContent='تعذّر عرض المجسم المتحرك على هذا الجهاز؛ هذه بداية الحركة ونهايتها.'}}
A.v3play=(d,el)=>el.textContent=Figure.toggle()?'إيقاف':'تشغيل';
A.v3slow=(d,el)=>el.setAttribute('aria-pressed',Figure.slow());
A.v3face=d=>Figure.face(+d.d);
A.cardioForm=d=>{const c=S.cardio.find(c=>c.id==d.id)||{type:'run'};open(`<form id="cardio" class="form">${head(c.id?'تعديل الكارديو':'سجّل كارديو')}<input type="hidden" name="id" value="${c.id||''}"><div class="grid">${sel('type','النوع',Object.entries(CARDIO).map(([k,v])=>[k,v[0]]),c.type)}${dateIn(c.date)}</div><div class="grid">${inp('min','المدة (دقيقة)',c.min,'required min="1" max="1440"')}${inp('km','المسافة (كم)',c.km)}${inp('hr','متوسط النبض',c.hr,'max="230"')}${inp('kcal','السعرات',c.kcal,'placeholder="تُحسب تلقائيًا"')}</div><div class="row"><button class="pri">احفظ</button>${c.id?B('rm','حذف','del',{list:'cardio',id:c.id}):''}</div></form>`)};
A.bodyForm=d=>{const b=S.body.find(b=>b.id==d.id)||S.body.find(b=>b.date==iso()&&!b.demo)||{};open(`<form id="body" class="form">${head(b.id?'تعديل القراءة':'سجّل وزنك وقياساتك')}<input type="hidden" name="id" value="${b.id||''}"><div class="grid">${dateIn(b.date)}${inp('weight','الوزن (كجم)',b.weight,'min="25" max="350" placeholder="'+(latest('weight')||'')+'"')}</div><p class="s">القياسات اختيارية، بالسنتيمتر. الظاهر بلون باهت هو آخر قياس.</p><div class="grid">${Object.entries(MEASURES).map(([k,t])=>inp(k,t,b[k],'min="10" max="250" placeholder="'+(latest(k)||'')+'"')).join('')}${inp('bf','نسبة الدهون من جهاز %',b.bf,'min="2" max="65"')}</div><p class="err" id="berr"></p><div class="row"><button class="pri">احفظ</button>${b.id?B('rm','حذف','del',{list:'body',id:b.id}):''}</div></form>`)};
const foods=()=>[...S.customFoods,...FOODS];
const foodList=()=>{const q=norm(U.fq),r=foods().map((f,i)=>[f,i]).filter(([f])=>norm(f.n).includes(q));return r.length?`<ul class="list">${r.map(([f,i])=>`<li><div><b>${esc(f.n)}</b><br><span class="s">لكل 100 غ: ${N(f.k,0)} سعرة، ${N(f.p)} غ بروتين</span></div>${B('foodAmt','اختر','',{i})}</li>`).join('')}</ul>`:empty('غير موجود. أضفه من «طعام جديد».')};
A.foodPick=d=>{if(route()!='food')U.date=iso();U.fq='';const h=new Date().getHours();U.meal=d.meal||(h<11?'فطور':h<16?'غداء':h<19?'سناك':'عشاء');open(`<div>${head('أضف طعامًا')}<div class="row" style="flex-wrap:nowrap"><input id="fq" type="search" placeholder="ابحث: دجاج، تمر، أرز" aria-label="ابحث عن طعام">${B('foodNew','طعام جديد')}</div><div id="flist">${foodList()}</div><p class="s">القيم تقريبية وتختلف حسب الطبخ والعلامة التجارية.</p></div>`)};
A.foodAmt=d=>{const e=S.food.find(f=>f.id==d.id),f=e?{n:e.n,k:e.k/e.g*100,p:e.p/e.g*100,c:e.c/e.g*100,f:e.f/e.g*100,g:e.g}:foods()[d.i];U.pick=f;U.eid=e?.id;open(`<form id="food" class="form">${head(esc(f.n))}<div class="grid">${inp('g','الكمية (غرام)',f.g,'required min="1" max="5000"')}${sel('meal','الوجبة',['فطور','غداء','عشاء','سناك'].map(m=>[m,m]),e?.meal||U.meal)}</div>${f.u?`<div class="row"><span class="s">الحصة: ${esc(f.u)}</span>${[.5,1,2,3].map(x=>B('portion',`×${x}`,'',{g:f.g*x})).join('')}</div>`:''}<p id="fsum"></p><div class="row"><button class="pri">${e?'احفظ':'أضف'}</button>${e?'':B('foodPick','رجوع')}</div></form>`);fsum()};
const fsum=()=>{const g=+$('#f-g').value||0,f=U.pick;$('#fsum').innerHTML=`<b>${N(f.k*g/100,0)} سعرة</b>، بروتين ${N(f.p*g/100)} غ، كارب ${N(f.c*g/100)} غ، دهون ${N(f.f*g/100)} غ`};
A.portion=d=>{$('#f-g').value=d.g;fsum()};
A.foodNew=()=>open(`<form id="foodnew" class="form">${head('طعام جديد')}<label>الاسم<input id="f-n" name="n" required maxlength="60" value="${esc(U.fq)}"></label><p class="s">من ملصق المنتج، لكل 100 غرام:</p><div class="grid">${inp('k','السعرات','','required max="900"')}${inp('p','بروتين (غ)',0,'max="100"')}${inp('c','كربوهيدرات (غ)',0,'max="100"')}${inp('f','دهون (غ)',0,'max="100"')}</div>${inp('g','حصتك المعتادة (غ)',100,'required min="1"')}<div><button class="pri">احفظ واختر الكمية</button></div></form>`);
A.fday=d=>{const x=at(U.date);x.setDate(x.getDate()+ +d.n);U.date=iso(x);render()};
A.copyPrev=()=>{const x=at(U.date);x.setDate(x.getDate()-1);const l=S.food.filter(f=>f.date==iso(x));if(!l.length)return toast('لا وجبات في اليوم الذي قبله');l.forEach(f=>{const n={...f,id:uid(),date:U.date};delete n.demo;S.food.push(n)});S.food.sort(by);save();render()};
A.water=d=>{const ml=+d.ml||250,date=route()=='food'?U.date:iso(),x={id:uid(),date,ml};S.water.push(x);save();render();toast(`أُضيف ${ml} مل، المجموع ${num(sum(S.water.filter(w=>w.date==date),w=>w.ml))} مل`,()=>S.water=S.water.filter(w=>w!=x))};
A.unwater=()=>{const i=S.water.findLastIndex(w=>w.date==U.date);if(i>=0)S.water.splice(i,1);save();render()};
A.download=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));Object.assign(document.createElement('a'),{href:u,download:`hadeed-${iso()}.json`}).click();setTimeout(()=>URL.revokeObjectURL(u),1e3)};
A.copy=()=>navigator.clipboard.writeText(JSON.stringify(S)).then(()=>toast('نُسخت. الصقها في ملاحظة تحتفظ بها'),()=>{$('#f-json').value=JSON.stringify(S);$('#f-json').select();toast('انسخ النص المحدد يدويًا')});
A.wipe=()=>open(`<div>${head('حذف كل البيانات؟')}<p>يُمسح السجل كله من هذا المتصفح. خذ نسخة احتياطية أولًا إن أردت الرجوع إليه.</p><div class="row">${B('wipe2','نعم، احذف كل شيء','del')}${B('close','إلغاء')}</div></div>`);
A.wipe2=()=>{const old=S;S=addDemo(blank());stopRest();save();close();go('today');toast('حُذفت بياناتك وعادت البيانات التجريبية',()=>S=old)};

/* ───────── النماذج ───────── */
const F={};
const nums=(o,keep=[])=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,keep.includes(k)||v===''?v:+v]));
const put=(list,x)=>{S[list]=S[list].filter(y=>y.id!=x.id).concat(x).sort(by)};
F.cardio=o=>{const c=nums(o,['id','type','date']);c.id||=uid();if(!c.kcal)c.kcal=Calc.cardioKcal(c.type,c.min,c.km,kg());put('cardio',c);toast(`حُفظ: ${num(c.kcal)} سعرة`)};
F.body=o=>{const b=nums(o,['id','date']);Object.keys(b).forEach(k=>b[k]===''&&delete b[k]);if(Object.keys(b).filter(k=>k!='id'&&k!='date').length<1){$('#berr').textContent='أدخل الوزن أو قياسًا واحدًا على الأقل.';return true}
 const same=S.body.find(x=>x.date==b.date&&x.id!=b.id&&!x.demo);if(same){S.body=S.body.filter(x=>x!=same);Object.assign(b,{...same,...b,id:same.id})}if(b.id)S.body=S.body.filter(x=>x.id!=b.id);S.body=S.body.filter(x=>!(x.demo&&x.date==b.date));b.id||=uid();put('body',b);toast('حُفظت القراءة')};
F.food=o=>{const f=U.pick,g=+o.g,old=S.food.find(x=>x.id==U.eid);put('food',{id:U.eid||uid(),date:old?.date||U.date,meal:o.meal,n:f.n,g,k:f.k*g/100,p:f.p*g/100,c:f.c*g/100,f:f.f*g/100});toast('أُضيف '+esc(f.n))};
F.foodnew=o=>{S.customFoods.unshift(nums(o,['n']));save();A.foodAmt({i:0});return true};
F.profile=o=>{const p=nums(o,['sex','goal']),w=p.weight;delete p.weight;const was=S.demo;if(was){dropDemo(S);S.demo=false;if(!S.active)S.program.day=0}
 S.profile=p;if(w&&(was||w!=latest('weight'))){const t=S.body.find(b=>b.date==iso());if(t)t.weight=w;else S.body.push({id:uid(),date:iso(),weight:w})}
 toast(was?'سجلك جاهز. ابدأ أول تمرين':'حُفظ الملف');if(was){save();close();go('today');return true}};
F.restore=async o=>{let t=o.json;const f=$('#f-file').files[0];if(f)t=await f.text();try{const n=JSON.parse(t);if(n.v!=1||!n.profile||LISTS.some(l=>!Array.isArray(n[l])))throw 0;const old=S;S={...blank(),...n};render();save();go('today');toast('استُعيدت النسخة',()=>S=old)}catch{$('#rerr')&&($('#rerr').textContent='هذا ليس نص نسخة صحيحًا. اختر ملف hadeed أو الصق النص كاملًا.')}return true};

/* ───────── مؤقت الراحة ───────── */
let end=0,ac;
function tone(v=.2,f=880){try{ac||=new AudioContext;ac.resume();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=v;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.25)}catch{}}
function rest(s){end=Date.now()+s*1e3;$('#rest').innerHTML=`<span>راحة</span><b></b>${B('plus','+15 ث')}${B('skip','تخطَّ')}`;$('#rest').hidden=false;tick()}
const stopRest=()=>{end=0;$('#rest').hidden=true};
A.plus=()=>{end+=15e3;tick()};A.skip=stopRest;
function tick(){if(end){const s=Math.ceil((end-Date.now())/1e3);if(s<=0){stopRest();tone();setTimeout(()=>tone(.2,1175),280);navigator.vibrate?.([200,100,200]);toast('انتهت الراحة، ابدأ المجموعة التالية')}else $('#rest b').textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,0)}`}
 const c=$('#clock');if(c&&S.active)c.textContent=elapsed()}
setInterval(tick,500);

/* ───────── التشغيل ───────── */
const NAV=[['today','اليوم','M4 11l8-7 8 7v9h-5v-6H9v6H4z'],['workout','التمارين','M2 12h20M6 7v10M9 5v14M15 5v14M18 7v10'],['cardio','الكارديو','M2 13h5l3-8 4 14 3-6h5'],['body','الجسم','M12 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M5 11h14M9 11l1 10M15 11l-1 10'],['food','التغذية','M7 3v7a2 2 0 0 1-4 0V3M5 12v9M17 3c-3 2-3 8 0 10v8'],['tools','الحاسبات','M5 3h14v18H5zM8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 16h0']];
const route=()=>{const h=location.hash.slice(1);return V[h]?h:'today'};
const ro=new ResizeObserver(es=>es.forEach(e=>e.target._d&&e.target.clientWidth&&e.target._d(e.target)));
const draw=()=>charts.forEach(([id,f])=>{const el=document.getElementById(id);if(el&&!el._d){el._d=f;f(el);ro.observe(el)}});
function render(){
 const r=route(),f=document.activeElement,key=f?.id?'#'+CSS.escape(f.id):f?.dataset?.a?Object.entries(f.dataset).map(([k,v])=>`[data-${k}="${CSS.escape(v)}"]`).join(''):'';
 ro.disconnect();charts=[];$('#main').innerHTML=V[r]()+`<footer><p>الحسابات تقديرية للبالغين الأصحاء وليست نصيحة طبية. إن كان لديك إصابة أو مرض أو حمل فاستشر مختصًا قبل البدء.</p></footer>`;
 $('#nav').innerHTML=NAV.map(([k,t,d])=>`<a href="#${k}"${k==r?' aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${t}</a>`).join('');
 $('.me').toggleAttribute('aria-current',r=='profile');$('#demo').hidden=!S.demo;draw();calc();
 if(key&&!$('#dlg').open)try{$('#main '+key)?.focus({preventScroll:true})}catch{}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b.dataset,b);else if(e.target==$('#dlg'))close()});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,stay=await F[f.getAttribute('id')](Object.fromEntries(new FormData(f)));if(!stay){save();close();render()}});
document.addEventListener('input',e=>{const t=e.target;
 if(t.dataset.set){const[i,j,k]=t.dataset.set.split(',');S.active.ex[i].sets[j][k]=t.value===''?'':Math.max(0,+t.value);
  if(k=='w')S.active.ex[i].sets.forEach((s,n)=>{if(n>j&&!s.ok){s.w=S.active.ex[i].sets[j].w;$(`#s${i}-${n}w`).value=s.w}});
  save();$('#prog').innerHTML=progress()}
 else if(t.id=='wname'){S.active.name=t.value;save()}
 else if(t.dataset.q){U.q=t.value;t.closest('dialog,section').querySelector('#lib').innerHTML=libList(t.dataset.q)}
 else if(t.id=='fq'){U.fq=t.value;$('#flist').innerHTML=foodList()}
 else if(t.id=='f-g'&&$('#fsum'))fsum();
 else if('calc'in t.dataset)calc()});
addEventListener('hashchange',()=>{U.limit=8;U.q='';U.muscle='';if(route()=='food')U.date=iso();if($('#dlg').open)close();render();scrollTo(0,0)});
// نافذتان مفتوحتان: خذ آخر حفظ
addEventListener('storage',e=>{if(e.key==KEY&&e.newValue){S={...blank(),...JSON.parse(e.newValue)};render()}});
render();
if('serviceWorker'in navigator&&!inframe&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
