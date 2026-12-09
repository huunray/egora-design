/*
 * The app zooms the whole page (html { zoom: 1.05 } in global.css). getBoundingClientRect() and window.innerWidth /
 * innerHeight are in screen pixels, but a position: fixed element's top / left / width are zoomed again, so a popover
 * placed straight from a rect lands down and to the right of its trigger and comes out wider.
 * Work out the position in screen pixels, then pass it through unzoom() before using it as a style.
 */
export const pageZoom = () => parseFloat(getComputedStyle(document.documentElement).zoom) || 1;

/** Divides every number in a style object by the page zoom (other values pass through untouched). */
export function unzoom(style) {
  const z = pageZoom();
  if (z === 1) return style;
  return Object.fromEntries(Object.entries(style).map(([k, v]) => [k, typeof v === 'number' ? v / z : v]));
}
