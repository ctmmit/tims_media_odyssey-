// Generated art lives in src/assets and is bundled into the single-file build.
// Keys are paths without extension, e.g. "z1/layer0", "tim/run_3".
const urls = import.meta.glob('./assets/**/*.{png,webp,gif,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const IMG: Record<string, HTMLImageElement> = {};

export function loadAssets(): Promise<void> {
  const jobs = Object.entries(urls).map(([path, url]) => new Promise<void>(res => {
    const im = new Image();
    im.onload = () => { IMG[path.replace('./assets/', '').replace(/\.\w+$/, '')] = im; res(); };
    im.onerror = () => res();
    im.src = url;
  }));
  return Promise.all(jobs).then(() => undefined);
}
