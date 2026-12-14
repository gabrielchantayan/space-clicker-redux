export const counts = catalog => Object.fromEntries(Object.keys(catalog).map(id => [id, 0]))

export function log(s, message, type = '') {
  s.events.unshift({ time: Math.floor(s.time), message, type })
  if (s.events.length > 50) s.events.pop()
}
export function add(target, amounts, scale) {
  for (const k in amounts) target[k] += amounts[k] * scale
}
export function affordable(s, cost, quantity = 1, reserves) {
  for (const k in cost) if (s.stock[k] - (reserves?.[k] || 0) < cost[k] * quantity) return false
  return true
}
export function pay(s, cost, quantity = 1) {
  if (!affordable(s, cost, quantity)) return false
  add(s.stock, cost, -quantity)
  return true
}
export function requireValue(condition) {
  if (!condition) throw new Error('Invalid Space Clicker save')
}
