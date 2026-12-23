// ماسح الباركود: كاشف المتصفح إن وُجد (أندرويد)، وإلا مكتبة ZXing المرفقة (آيفون والكمبيوتر).
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

let lib;
const loadZxing = () => (lib ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'vendor/zxing-0.23.0.min.js';
  s.onload = () => ok(window.ZXing);
  s.onerror = () => { lib = null; no(new Error('zxing')); };
  document.head.append(s);
}));

async function makeReader() {
  try {
    if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) {
      const d = new BarcodeDetector({ formats: FORMATS });
      return async (c) => (await d.detect(c))[0]?.rawValue;
    }
  } catch { /* نستخدم المكتبة */ }
  const Z = await loadZxing(), r = new Z.MultiFormatReader(), F = Z.BarcodeFormat;
  r.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E]], [Z.DecodeHintType.TRY_HARDER, true]]));
  return async (c) => {
    try { return r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(c)))).getText(); } catch { return null; }
  };
}

/** رقم تحقق EAN/UPC: يمنع القراءة الخاطئة. */
export function validCode(s) {
  if (!/^(\d{8}|\d{12,13})$/.test(s)) return false;
  const d = [...s].map(Number), check = d.pop();
  return (10 - (d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10)) % 10 === check;
}
/** UPC-A هو EAN-13 يبدأ بصفر؛ نوحّدهما حتى يتطابقا بين الأجهزة. */
export const canonical = (s) => (s.length === 12 ? '0' + s : s);

/** يشغّل الكاميرا داخل video. يرجع دالة إيقاف. */
export async function startScan(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
  let on = true;
  const stop = () => { on = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  try {
    video.srcObject = stream;
    await video.play();
    const read = await makeReader();
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    (async () => {
      while (on) {
        const w = video.videoWidth, h = video.videoHeight;
        if (w) {
          c.width = w; c.height = Math.round(h * 0.6);
          g.drawImage(video, 0, -Math.round(h * 0.2));
          const code = String(await read(c).catch(() => '') || '');
          if (on && validCode(code)) { stop(); navigator.vibrate?.(40); onCode(canonical(code)); return; }
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
  } catch (e) { stop(); throw e; }
  return stop;
}

/** اسم المنتج من Open Food Facts (قاعدة مجانية مفتوحة). لا يُرسل إلا رقم الباركود. */
export async function lookup(code) {
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ar,brands,product_quantity,product_quantity_unit`, { signal: AbortSignal.timeout(6000) });
    const p = (await r.json()).product;
    const name = String(p?.product_name_ar || p?.product_name || '').trim().slice(0, 80);
    if (!name) return null;
    const unit = ['g', 'ml', 'kg', 'l'].find((u) => u === String(p.product_quantity_unit || '').toLowerCase()), size = Number(p.product_quantity);
    if (!unit || !(size > 0)) return { name };
    if (size >= 1000 && unit === 'g') return { name, size: size / 1000, unit: 'kg' };
    if (size >= 1000 && unit === 'ml') return { name, size: size / 1000, unit: 'l' };
    return { name, size, unit };
  } catch { return null; }
}
