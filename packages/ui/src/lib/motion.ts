// Shared motion constants. Every animated component checks reducedMotion() and
// uses EASE_OUT_EXPO (the ns-ui house curve) so motion reads as one system.

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const EASE_OUT_EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)';
