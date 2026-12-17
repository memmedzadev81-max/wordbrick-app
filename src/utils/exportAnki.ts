import { WordItem } from '../types';
import { getTodayDateString } from './leitner';

export function escapeHtml(unsafe: string): string {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Anki tətbiqi üçün (.txt Tab-Separated) formatında ixrac edir
 * Anki-də 'Import' seçərək birbaşa dəstə kimi yüklənə bilər.
 */
export function exportToAnkiTxt(words: WordItem[]): void {
  const lines: string[] = [
    '#separator:tab',
    '#html:true',
    '#tags column:5',
    '#columns:Front\tBack\tExample\tPhonetic\tTags',
  ];

  words.forEach((w) => {
    const front = escapeHtml(w.word);
    const back = `<strong style="font-size:18px;color:#f59e0b;">${escapeHtml(w.az)}</strong>`;
    const example = `${escapeHtml(w.example)}<br><i style="color:#94a3b8;font-size:12px;">${escapeHtml(w.example_az || '')}</i>`;
    const phonetic = escapeHtml(w.phonetic || '');
    const tags = `WordBrick_${escapeHtml(w.level || 'General')}`;

    lines.push([front, back, example, phonetic, tags].join('\t'));
  });

  const content = lines.join('\n');
  const blob = new Blob(['\uFEFF' + content], { type: 'text/tab-separated-values;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `wordbrick_anki_deck_${getTodayDateString()}.txt`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Çap və ya PDF üçün səliqəli lüğət vərəqi hazırlayır (iFrame-safe & XSS-ə qarşı tam qorunub)
 */
export function openPrintSummary(words: WordItem[]): void {
  const html = `
    <!DOCTYPE html>
    <html lang="az">
    <head>
      <meta charset="utf-8">
      <title>WordBrick Lüğət Xülasəsi</title>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #1e293b; background: #ffffff; }
        h1 { font-size: 20px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
        th { background: #f1f5f9; font-weight: bold; }
        .word { font-weight: bold; font-size: 14px; }
        .phonetic { font-family: monospace; color: #64748b; font-size: 11px; }
        .meaning { color: #0f172a; font-weight: 600; }
        .example { color: #475569; font-style: italic; }
        @media print {
          body { padding: 0; }
        }
      </style>
    </head>
    <body>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 12px;">
        <h1>WordBrick: Söz Portfeli (${words.length} söz)</h1>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width: 40px;">#</th>
            <th style="width: 140px;">Söz və Tələffüz</th>
            <th style="width: 180px;">Azərbaycanca Mənası</th>
            <th>Nümunə Cümlə</th>
            <th style="width: 60px;">Qutu</th>
          </tr>
        </thead>
        <tbody>
          ${words.map((w, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>
                <div class="word">${escapeHtml(w.word)}</div>
                <div class="phonetic">${escapeHtml(w.phonetic || '')}</div>
              </td>
              <td class="meaning">${escapeHtml(w.az)}</td>
              <td class="example">
                <div>${escapeHtml(w.example)}</div>
                <div style="color:#64748b; font-size:11px;">${escapeHtml(w.example_az || '')}</div>
              </td>
              <td style="text-align:center; font-weight:bold;">${w.box}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </body>
    </html>
  `;

  try {
    const existingFrame = document.getElementById('wordbrick-print-frame');
    if (existingFrame) {
      existingFrame.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'wordbrick-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (frameDoc && iframe.contentWindow) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          iframe.remove();
        }, 2000);
      }, 150);
      return;
    }
  } catch (e) {
    console.debug('Print iframe fallback to HTML download:', e);
  }

  // Fallback: download printable HTML summary if browser print is restricted
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `wordbrick_summary_${getTodayDateString()}.html`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Seçilmiş və ya çətin sözlərdən cavab açarlı A4 PDF Çalışma Vərəqi yaradır
 */
export function openPracticeWorksheetPDF(words: WordItem[], titleSuffix = ''): void {
  const worksheetPool = [...words]
    .sort((a, b) => (b.wrong || 0) - (a.wrong || 0) || a.box - b.box)
    .slice(0, 12);

  if (worksheetPool.length === 0) return;

  const matchingPool = worksheetPool.slice(0, Math.min(8, worksheetPool.length));
  const shuffledAz = [...matchingPool].sort((a, b) => a.az.localeCompare(b.az, 'az'));
  const letters = 'ABCDEFGH'.split('');
  const azLetterMap = new Map<number, string>();
  shuffledAz.forEach((w, idx) => {
    azLetterMap.set(w.id, letters[idx] || String(idx + 1));
  });

  const clozePool = worksheetPool.slice(0, Math.min(8, worksheetPool.length));
  const clozeBank = [...clozePool].sort((a, b) => a.word.localeCompare(b.word));

  const maskSentence = (sentence: string, target: string) => {
    const base = sentence || `We apply ${target} in our daily workflow.`;
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\w*`, 'i');
    return regex.test(base) ? base.replace(regex, '________________') : `${base} (________________)`;
  };

  const html = `
    <!DOCTYPE html>
    <html lang="az">
    <head>
      <meta charset="utf-8">
      <title>WordBrick A4 Çalışma Vərəqi</title>
      <style>
        @page { size: A4; margin: 18mm; }
        body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #ffffff; line-height: 1.5; font-size: 13px; }
        h1 { font-size: 20px; margin: 0 0 4px 0; }
        .meta { font-size: 11px; color: #475569; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid #0f172a; }
        h2 { font-size: 15px; margin: 18px 0 8px 0; color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
        .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .item { margin-bottom: 8px; }
        .bank { background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px 12px; border-radius: 6px; margin-bottom: 12px; font-weight: 600; }
        .write-line { border-bottom: 1px dashed #94a3b8; height: 22px; margin-top: 6px; }
        .page-break { page-break-before: always; margin-top: 28px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; }
      </style>
    </head>
    <body>
      <h1>WordBrick: İnteraktiv Çalışma Vərəqi ${escapeHtml(titleSuffix)}</h1>
      <div class="meta">Tarix: ${getTodayDateString()} · Söz sayı: ${worksheetPool.length} · Ad / Qeyd: ________________________</div>

      <h2>Hissə 1. Sözləri Mənaları ilə Uyğunlaşdırın</h2>
      <div class="grid-2">
        <div>
          ${matchingPool
            .map(
              (w, i) => `
            <div class="item"><strong>${i + 1}.</strong> ${escapeHtml(w.word)} <span style="color:#64748b;font-size:11px;">${escapeHtml(w.phonetic || '')}</span> → [ ___ ]</div>
          `
            )
            .join('')}
        </div>
        <div>
          ${shuffledAz
            .map(
              (w, i) => `
            <div class="item"><strong>${letters[i] || i + 1})</strong> ${escapeHtml(w.az)}</div>
          `
            )
            .join('')}
        </div>
      </div>

      <h2>Hissə 2. Boşluqları Söz Bankından Doldurun</h2>
      <div class="bank">Söz Bankı: ${clozeBank.map((w) => escapeHtml(w.word)).join(' · ')}</div>
      ${clozePool
        .map(
          (w, i) => `
        <div class="item">
          <strong>${i + 1}.</strong> ${escapeHtml(maskSentence(w.example, w.word))}
          <div style="color:#64748b;font-size:11px;">(${escapeHtml(w.example_az || w.az)})</div>
        </div>
      `
        )
        .join('')}

      <h2>Hissə 3. Öz Cümlənizi Yazın (Seçilmiş 4 Söz)</h2>
      ${worksheetPool
        .slice(0, 4)
        .map(
          (w, i) => `
        <div class="item">
          <strong>${i + 1}. ${escapeHtml(w.word)}</strong> (${escapeHtml(w.az)}):
          <div class="write-line"></div>
        </div>
      `
        )
        .join('')}

      <div class="page-break">
        <h1>Cavab Açarı (Answer Key)</h1>
        <div class="meta">Özünüzü yoxlamaq üçün nəzərdə tutulub</div>
        <h2>Hissə 1: Uyğunlaşdırma Cavabları</h2>
        <p>${matchingPool.map((w, i) => `<strong>${i + 1} → ${azLetterMap.get(w.id)}</strong> (${escapeHtml(w.word)})`).join(' · ')}</p>

        <h2>Hissə 2: Boşluq Doldurma Cavabları</h2>
        <table>
          <thead><tr><th>#</th><th>Düzgün Söz</th><th>Tam Cümlə</th></tr></thead>
          <tbody>
            ${clozePool
              .map(
                (w, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><strong>${escapeHtml(w.word)}</strong></td>
                <td>${escapeHtml(w.example)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </body>
    </html>
  `;

  try {
    const existingFrame = document.getElementById('wordbrick-worksheet-frame');
    if (existingFrame) existingFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'wordbrick-worksheet-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (frameDoc && iframe.contentWindow) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 2000);
      }, 150);
      return;
    }
  } catch (e) {
    console.debug('Worksheet print fallback to HTML download:', e);
  }

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `wordbrick_calisma_vereqi_${getTodayDateString()}.html`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
