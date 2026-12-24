// معادلات خالصة بلا واجهة
const Calc = {
 // إبلي؛ المجموعات فوق 12 تكرارًا لا تصلح للتقدير
 e1rm:(w,r)=>!w||!r||r>12?0:r==1?w:w*(1+r/30),
 // الأقراص لكل جهة؛ rest = ما لا يمكن تحميله
 plates(total,bar=20){let s=(total-bar)/2;const out=[];for(const p of [25,20,15,10,5,2.5,1.25])while(s>=p-1e-9){out.push(p);s-=p}return{out,rest:Math.max(0,s*2)}},
 bmi:(kg,cm)=>kg/(cm/100)**2,
 // معادلة البحرية الأمريكية (سم)
 bodyFat(sex,cm,neck,waist,hip){
  if(!neck||!waist||!cm||(sex=='f'&&!hip))return null;
  const a=sex=='f'?waist+hip-neck:waist-neck;if(a<=0)return null;
  const L=Math.log10,d=sex=='f'?1.29579-.35004*L(a)+.221*L(cm):1.0324-.19077*L(a)+.15456*L(cm),v=495/d-450;
  return v>2&&v<65?v:null},
 ffmi:(lean,cm)=>lean/(cm/100)**2,
 // ميفلين-سان جيور ثم معامل النشاط ثم الهدف
 targets(p,kg){
  const bmr=10*kg+6.25*p.height-5*p.age+(p.sex=='f'?-161:5),tdee=bmr*p.activity,minor=p.age<18;
  let k=tdee*(minor?1:p.goal=='cut'?.8:p.goal=='bulk'?1.1:1);
  if(p.goal=='cut'&&!minor)k=Math.max(k,p.sex=='f'?1200:1500);
  k=Math.round(k/10)*10;
  const pr=Math.round(kg*(minor?1.6:p.goal=='cut'?2.2:1.8)),f=Math.round(Math.max(kg*.8,k*.2/9));
  return{bmr,tdee,k,p:pr,f,c:Math.max(0,Math.round((k-pr*4-f*9)/4)),minor}},
 // الجري والمشي بمعادلات ACSM، والباقي MET × الوزن
 cardioKcal(type,min,km,kg){
  let met=CARDIO[type][1];
  if(km&&min){const v=km*1000/min;if(type=='run')met=(.2*v+3.5)/3.5;if(type=='walk')met=(.1*v+3.5)/3.5}
  return Math.round(met*3.5*kg/200*min)},
 // متوسط متحرك أسّي يراعي الأيام الفائتة
 trend(pts){let t=null,pd;return pts.map(p=>{const gap=pd?Math.max(1,(p.t-pd)/864e5):1;t=t==null?p.v:t+(p.v-t)*(1-.88**gap);pd=p.t;return{t:p.t,v:t}})},
 // ميل الانحدار الخطي بالكيلو في الأسبوع لآخر 28 يومًا
 weekly(pts){const end=pts.at(-1)?.t,a=pts.filter(p=>end-p.t<=28*864e5);if(a.length<3||a.at(-1).t-a[0].t<6*864e5)return null;
  const mt=a.reduce((s,p)=>s+p.t,0)/a.length,mv=a.reduce((s,p)=>s+p.v,0)/a.length;
  return a.reduce((s,p)=>s+(p.t-mt)*(p.v-mv),0)/a.reduce((s,p)=>s+(p.t-mt)**2,0)*7*864e5},
 maxHr:age=>Math.round(208-.7*age),
};
