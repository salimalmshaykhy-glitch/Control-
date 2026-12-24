// يصوّر المجسم لكل تمرين إلى img/*.webp: node tools/build-thumbs.js (يحتاج playwright)
const{chromium}=require('playwright'),fs=require('fs'),path=require('path'),D=path.join(__dirname,'..');
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:400,height:400}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.setContent('<body style="margin:0"><div id="n" style="width:320px;height:320px"></div>');for(const f of['data.js','vendor/three.min.js','body3d.js','poses.js','figure.js'])await p.addScriptTag({content:fs.readFileSync(path.join(D,f),'utf8')});
const only=process.argv.slice(2);
const r=await p.evaluate(only=>{const o={},bad=[];for(const e of EXERCISES){if(!POSES[e.id]){bad.push('no pose '+e.id);continue}const c=Figure.check(e);if(c.some(x=>x.miss>.012||x.low<.03))bad.push(e.id+' '+JSON.stringify(c));if(!only.length||only.includes(e.id))for(const[k,v]of[['a',0],['b',1]])o[e.id+'-'+k]=Figure.still(document.getElementById('n'),e,v).toDataURL('image/webp',.82)}return{o,bad}},only);
console.log(r.bad.join('\n')||'poses ok');for(const k in r.o)fs.writeFileSync(path.join(D,'img',k+'.webp'),Buffer.from(r.o[k].split(',')[1],'base64'));console.log(Object.keys(r.o).length,'images');await b.close()})();
