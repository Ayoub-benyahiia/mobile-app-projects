const KNOWN_PLACEHOLDER_PATH = '/v1700000000/models/';

/**
 * Normalizes and optimizes remote image URLs (rewriting Cloudinary upload paths
 * to serve appropriately sized WebP/auto-quality assets instead of multi-MB PNGs)
 * while rejecting known broken placeholder URLs so local fallback visuals render immediately.
 */
export function resolveSafeImageUrl(url?: string): string {
  if (!url) return '';
  try {
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return trimmed;

    const parsed = new URL(trimmed, 'https://localhost');
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';

    // Firestore Geometrical entries currently reference non-existent v1700000000 placeholder paths (HTTP 404).
    if (parsed.hostname === 'res.cloudinary.com' && parsed.pathname.includes(KNOWN_PLACEHOLDER_PATH)) {
      return '';
    }
    return trimmed;
  } catch (error) {
    console.warn('[Image] Invalid image URL', url, error);
    return '';
  }
}

export function getOptimizedImageSrc(url: string, width = 600): string {
  const safeUrl = resolveSafeImageUrl(url);
  if (!safeUrl) return '';
  if (safeUrl.startsWith('data:') || safeUrl.startsWith('blob:') || safeUrl.startsWith('/')) return safeUrl;

  try {
    const parsed = new URL(safeUrl);
    if (parsed.hostname === 'res.cloudinary.com' && parsed.pathname.includes('/image/upload/')) {
      const marker = '/image/upload/';
      const idx = parsed.pathname.indexOf(marker);
      const after = parsed.pathname.slice(idx + marker.length);
      // Only inject transformation if no explicit transform segment precedes version/path.
      if (/^v\d+\//.test(after) || !after.includes('/')) {
        parsed.pathname = `${parsed.pathname.slice(0, idx + marker.length)}w_${width},c_limit,f_auto,q_auto/${after}`;
        return parsed.toString();
      }
      return safeUrl;
    }
    return safeUrl;
  } catch (error) {
    console.warn('[Image] Could not optimize URL', url, error);
    return safeUrl;
  }
}

export function getResponsiveImageUrl(url: string, width: number): string {
  const safeUrl = resolveSafeImageUrl(url);
  if (!safeUrl) return '';
  if (safeUrl.startsWith('data:') || safeUrl.startsWith('blob:') || safeUrl.startsWith('/')) return safeUrl;

  try {
    const parsed = new URL(safeUrl);
    if (parsed.hostname === 'res.cloudinary.com' && parsed.pathname.includes('/image/upload/')) {
      return getOptimizedImageSrc(safeUrl, width);
    }
    const separator = safeUrl.includes('?') ? '&' : '?';
    return `${safeUrl}${separator}w=${width}`;
  } catch (error) {
    console.warn('[Image] Could not build responsive URL', url, error);
    return safeUrl;
  }
}

export function preloadImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const optimized = getOptimizedImageSrc(url, 800);
    if (!optimized) {
      resolve();
      return;
    }
    const img = new Image();
    const finish = (error?: Error) => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      if (error) reject(error);
      else resolve();
    };
    const timer = setTimeout(() => {
      finish(new Error('Image preload timed out'));
      img.removeAttribute('src');
    }, 8000);
    img.onload = () => finish();
    img.onerror = () => finish(new Error('Image preload failed'));
    img.src = optimized;
  });
}
