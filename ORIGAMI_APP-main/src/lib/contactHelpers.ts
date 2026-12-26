export const SUPPORT_EMAIL = 'ouhsineabdelali@gmail.com';
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;

/**
 * Copies the support email address to the system clipboard with an execCommand fallback.
 */
export async function copyEmailToClipboard(email: string = SUPPORT_EMAIL): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(email);
      return true;
    }
  } catch (error) {
    console.warn('[Contact] Clipboard API failed, falling back to execCommand', error);
  }

  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = email;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch (error) {
    console.warn('[Contact] Fallback clipboard copy failed', error);
    return false;
  }
}
