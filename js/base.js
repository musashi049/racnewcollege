// Small helpers with no page access, shared by the page and the worker.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Progress of p through the slice a..b, as 0..1. */
export const span = (p, a, b) => clamp((p - a) / (b - a));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** The site's typeface for canvas drawing: San Francisco on Apple devices, Inter elsewhere. Same stack as --font-body. */
export const face = (size, weight = 700) => `${weight} ${size}px -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif`;
