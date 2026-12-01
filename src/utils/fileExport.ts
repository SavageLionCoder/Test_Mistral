import { Capacitor, registerPlugin } from '@capacitor/core';

interface DownloadSaverPlugin {
  saveToDownloads(options: {
    filename: string;
    content: string;
    mimeType?: string;
  }): Promise<{ uri: string; location: string }>;
}

const DownloadSaver = registerPlugin<DownloadSaverPlugin>('DownloadSaver');

/**
 * Exporte un fichier texte/JSON téléchargeable sur mobile :
 * - Sur APK Android (Capacitor natif) : écriture directe dans le dossier Téléchargements (Download/).
 * - Sur navigateur : Web Share API si supportée, sinon téléchargement via Blob, sinon presse-papier.
 */
export async function exportJsonFile(
  filename: string,
  content: string
): Promise<'shared' | 'downloaded' | 'copied'> {
  if (Capacitor.isNativePlatform()) {
    try {
      await DownloadSaver.saveToDownloads({
        filename,
        content,
        mimeType: 'application/json'
      });
      return 'downloaded';
    } catch {
      // Fallback vers Web Share / Blob / presse-papier si le plugin natif échoue
    }
  }

  try {
    if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && typeof navigator.share === 'function') {
      const file = new File([content], filename, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename, text: 'Journal d’équilibrage — Le Concierge' });
        return 'shared';
      }
    }
  } catch (err) {
    if ((err as { name?: string })?.name !== 'AbortError') {
      // Fallback vers téléchargement classique
    }
  }

  try {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1000);
    return 'downloaded';
  } catch {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content);
      return 'copied';
    }
    throw new Error('Export impossible');
  }
}
