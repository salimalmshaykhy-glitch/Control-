// التصدير إلى Excel باستخدام SheetJS (يُحمَّل عند الحاجة) مع بديل CSV
import { t, isEn } from './i18n.js';
const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
let loading;

function loadSheetJS() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SHEETJS;
    s.onload = () => resolve(window.XLSX);
    s.onerror = () => { loading = null; reject(new Error(t('تعذر تحميل مكتبة Excel'))); };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * sheets: [{ name, rows: [[...], ...] }] — الصف الأول عناوين.
 * القيم الرقمية تبقى أرقامًا في Excel بتنسيق 0.000
 */
export async function exportExcel(filename, sheets) {
  try {
    const XLSX = await loadSheetJS();
    const wb = XLSX.utils.book_new();
    sheets.forEach(({ name, rows, cols }) => {
      const ws = XLSX.utils.aoa_to_sheet(rows);
      // تنسيق الأرقام العشرية بثلاث خانات
      const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
      for (let R = 1; R <= range.e.r; R++) {
        for (let C = 0; C <= range.e.c; C++) {
          const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
          if (cell && cell.t === 'n' && !(cols && cols[C] === 'int')) cell.z = '#,##0.000';
        }
      }
      ws['!cols'] = rows[0].map((_, c) => ({ wch: Math.min(40, Math.max(10, ...rows.slice(0, 200).map((r) => String(r[c] ?? '').length + 2))) }));
      XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
    });
    wb.Workbook = { Views: [{ RTL: !isEn() }] };
    XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : filename + '.xlsx');
  } catch (e) {
    // بديل: CSV يفتحه Excel مع دعم العربية (BOM)
    const { rows } = sheets[0];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    download(blob, filename.replace(/\.xlsx$/, '') + '.csv');
  }
}

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
