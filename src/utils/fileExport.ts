/**
 * Exporte un fichier texte/JSON téléchargeable sur mobile (Web Share API si supportée pour
 * enregistrer dans Fichiers/Drive, sinon téléchargement direct via Blob + copie presse-papier en secours).
 */
export async function exportJsonFile(
  filename: string,
  content: string
): Promise<'shared' | 'downloaded' | 'copied'> {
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
