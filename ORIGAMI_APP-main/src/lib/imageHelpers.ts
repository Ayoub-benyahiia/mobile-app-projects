export function getResponsiveImageUrl(url: string, width: number): string {
  if (!url) return '';
  // Avoid appending to data URLs or blob URLs
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}w=${width}`;
}

export function preloadImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!url) {
      resolve();
      return;
    }
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Failed to preload image: ${url}`));
    img.src = url;
  });
}
