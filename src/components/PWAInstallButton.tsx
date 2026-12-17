import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Tətbiqi cihaza quraşdır (Oflayn işləyir)"
        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden xl:inline">Tətbiqi Quraşdır</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuideModal(true)}
        title="Telefona və ya kompüterə PWA kimi quraşdır"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
      >
        <Smartphone className="w-3.5 h-3.5 text-sky-400" />
        <span className="hidden xl:inline">{isIOS ? 'iOS Quraşdır' : 'Tətbiq Kimi Aç'}</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-sky-400" />
                <h3 className="text-base font-bold text-white">
                  WordBrick PWA — Oflayn Quraşdırma
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>iPhone və ya iPad ekranına birbaşa tətbiq kimi əlavə etmək üçün:</p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-200">
                  <li>Safari-nin aşağı panelində <strong>Paylaş (Share)</strong> düyməsinə toxunun.</li>
                  <li>Siyahıda aşağı sürüşdürüb <strong>Əsas Ekrana Əlavə Et (Add to Home Screen)</strong> seçin.</li>
                  <li>Yuxarı sağda <strong>Əlavə et</strong> düyməsini təsdiqləyin.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>
                  Tətbiq artıq <strong>Service Worker</strong> vasitəsilə oflayn keşlənib və internet olmadan bütün kartlar, oyunlar və lüğət işləyir.
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-200">
                  <li>Tətbiqi ayrıca pəncərədə açın (əgər önizləmə daxilindəsinizsə).</li>
                  <li>Brauzerin ünvan sətrinin sağındakı <strong>Quraşdır (Install WordBrick)</strong> işarəsinə klikləyin.</li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full rounded-lg bg-slate-800 hover:bg-slate-700 py-2.5 text-xs font-semibold text-white border border-slate-700 transition-colors"
            >
              Bağla
            </button>
          </div>
        </div>
      )}
    </>
  );
};
