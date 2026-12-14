import { jobs, markets, missions, research, resources } from './catalog.js'
import { requireValue } from './model.js'

export const interval = 60
export const orderCatalog = { ...markets, tech: research }
export const nextCycle = s => (Math.floor(s.time / interval) + 1) * interval
export function newAutomation() {
  return { enabled: false, orders: [], hire: 0, jobs: {}, repeat: {}, reserve: {} }
}

// The first rule has first claim on limited supplies. Editing preserves priority.
export function setOrder(auto, group, id, target) {
  const i = auto.orders.findIndex(r => r.group === group && r.id === id)
  if (target === 0) {
    if (i !== -1) auto.orders.splice(i, 1)
  } else if (i === -1) auto.orders.push({ group, id, target })
  else auto.orders[i].target = target
}

export function loadAutomation(raw, s) {
  const auto = newAutomation()
  const count = n => Number.isSafeInteger(n) && n >= 0 && n <= 1e12
  requireValue(raw && typeof raw.enabled === 'boolean' && count(raw.hire) && Array.isArray(raw.orders))
  auto.enabled = raw.enabled
  auto.hire = raw.hire
  for (const rule of raw.orders) {
    requireValue(rule && typeof rule.group === 'string' && typeof rule.id === 'string')
    const { group, id, target } = rule
    requireValue(Object.hasOwn(orderCatalog, group) && Object.hasOwn(orderCatalog[group], id))
    requireValue(orderCatalog[group][id].phase <= s.phase && count(target) && target > 0 && (group !== 'tech' || target === 1))
    setOrder(auto, group, id, target)
  }
  for (const field of ['jobs', 'repeat', 'reserve']) {
    const values = raw[field]
    requireValue(values && typeof values === 'object' && !Array.isArray(values))
    for (const [id, n] of Object.entries(values)) {
      if (field === 'jobs') requireValue(Object.hasOwn(jobs, id) && jobs[id].phase <= s.phase && count(n))
      if (field === 'repeat') requireValue(Object.hasOwn(missions, id) && s.phase >= 2 && n === true)
      if (field === 'reserve') requireValue(Object.hasOwn(resources, id) && resources[id][1] <= s.phase && Number.isFinite(n) && n >= 0 && n < 1e100)
      auto[field][id] = n
    }
  }
  return auto
}
