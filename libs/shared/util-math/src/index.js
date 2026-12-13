export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))
export const mix = (a, b, f) => a + (b - a) * f
export const smooth = (t) => {
  const p = clamp(t, 0, 1)
  return p * p * (3 - 2 * p)
}
export const approach = (a, b, speed, dt) => mix(a, b, 1 - Math.exp(-speed * dt))
