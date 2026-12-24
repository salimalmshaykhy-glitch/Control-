// الشبكة أولًا، والنسخة المخزنة عند انقطاع الإنترنت
const C='hadeed-2',FILES=['./','index.html','style.css','data.js','calc.js','app.js','manifest.webmanifest','icon-192.png'];
// ملفات المجسم والصور تُخزَّن بعد الأساسيات ولا يوقف فشلها التثبيت
importScripts('data.js');
const EXTRA=['vendor/three.min.js','body3d.js','poses.js','figure.js',...EXERCISES.flatMap(e=>[`img/${e.id}-a.webp`,`img/${e.id}-b.webp`])];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('hadeed-')&&x!=C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()).then(()=>{caches.open(C).then(c=>EXTRA.forEach(f=>c.add(f).catch(()=>{})))})));
self.addEventListener('fetch',e=>{if(e.request.method!='GET')return;e.respondWith(fetch(e.request).then(r=>{if(r.ok||r.type=='opaque'){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||Response.error())))});
