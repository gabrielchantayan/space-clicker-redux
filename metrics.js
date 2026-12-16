import { gates, phases, research, resourceKeys, resources } from './catalog.js'
import { remaining, structures } from './civilization.js'
import { researchCost } from './investments.js'
import { affordable, counts, requireValue } from './model.js'
import { missingRequirement } from './requirements.js'

export function newMetrics(start = 0) {
  return {
    start, active: 0, idle: 0, fullRateSeconds: 0,
    phaseAt: phases.map((_, i) => i === 0 ? 0 : null), stages: {}, firstRoute: null,
    lastUnlock: start, longestGap: 0, unlock: start ? 'Tracking started' : 'Backyard',
    affordableAt: {}, learnedAt: {}, timerOnly: counts(structures),
    produced: counts(resources), spent: counts(resources), capped: counts(resources),
    acceleration: { rushes: 0, rushSeconds: 0, supplies: 0, supplySeconds: 0, crewSeconds: 0, bonusSeconds: 0 },
  }
}

// A pre-metrics save has no reliable history. Start observation at its last save,
// before crediting the absence; never attribute the whole run to the current era.
export function loadMetrics(raw, s) {
  if (raw === undefined) return newMetrics(s.time)
  const m = newMetrics()
  const valid = (value, max = Infinity) => Number.isFinite(value) && value >= 0 && value <= max
  requireValue(raw && typeof raw.unlock === 'string' && raw.unlock.length <= 200)
  m.unlock = raw.unlock
  for (const key of ['start', 'active', 'idle', 'fullRateSeconds', 'lastUnlock', 'longestGap']) {
    requireValue(valid(raw[key], s.time + 1e-5))
    m[key] = raw[key]
  }
  requireValue(Array.isArray(raw.phaseAt) && raw.phaseAt.length === phases.length)
  for (const [i, time] of raw.phaseAt.entries()) {
    requireValue(time === null || valid(time, s.time))
    m.phaseAt[i] = time
  }
  requireValue(raw.firstRoute === null || valid(raw.firstRoute, s.time))
  m.firstRoute = raw.firstRoute
  for (const key of ['stages', 'affordableAt', 'learnedAt']) {
    requireValue(raw[key] && typeof raw[key] === 'object' && !Array.isArray(raw[key]))
    for (const [id, time] of Object.entries(raw[key])) {
      requireValue(Object.hasOwn(key === 'stages' ? structures : research, id) && valid(time, s.time + 1e-5))
      m[key][id] = time
    }
  }
  for (const key of ['timerOnly', 'produced', 'spent', 'capped', 'acceleration']) {
    for (const id in m[key]) {
      const n = raw[key]?.[id]
      requireValue(valid(n))
      m[key][id] = n
    }
  }
  return m
}

// Cache only unseen costs until the next economy change (including discounts).
export function pendingResearch(s) {
  const pending = []
  for (const id in research) {
    if (research[id].phase <= s.phase && !s.tech[id] && s.metrics.affordableAt[id] == null) {
      pending.push({ id, cost: researchCost(s, id) })
    }
  }
  return pending
}

// Within one simulation segment all rates are constant. Intersect the windows
// where each ingredient is affordable, including stocks drained by converters.
function affordableWindow(s, cost, rate, efficiency, duration, measure) {
  let from = 0, to = duration
  for (const k in cost) {
    const need = cost[k] - s.stock[k], speed = rate[k] * efficiency
    if (need > 0) {
      if (speed <= 0) return null
      from = Math.max(from, need / speed)
    } else if (speed < 0) to = Math.min(to, need / speed)
  }
  if (from > to) return null
  if (measure) return to - from
  return s.time + from
}

export function observeResearch(s, pending, rate = null, efficiency = 1, seconds = 0) {
  for (let i = pending.length - 1; i >= 0; i--) {
    const { id, cost } = pending[i]
    const at = rate ? affordableWindow(s, cost, rate, efficiency, seconds, false) : affordable(s, cost) ? s.time : null
    if (at === null) continue
    s.metrics.affordableAt[id] ??= at
    pending[i] = pending[pending.length - 1]
    pending.pop()
  }
}

function measureBlocker(s, rate, efficiency, seconds) {
  if (!s.phase) return
  if (s.phase < 3) {
    const id = gates[s.phase], goal = missingRequirement(s, id)
    if (!goal?.project || !s.tech[research[id].requires] || goal.count(s) + 1 !== goal.target || !remaining(s, goal.project)) return
    s.metrics.timerOnly[goal.project] += affordableWindow(s, researchCost(s, id), rate, efficiency, seconds, true) ?? 0
  } else if (remaining(s, 'ring')) {
    // The first evolution is available as soon as the habitat opens.
    s.metrics.timerOnly.ring += affordableWindow(s, research.skin.cost, rate, efficiency, seconds, true) ?? 0
  } else if (s.tech.swarm && s.tech.beyond) {
    for (const id of ['sphere', 'engine', 'universes']) {
      if (remaining(s, id)) {
        s.metrics.timerOnly[id] += seconds
        break
      }
    }
  }
}

export function recordInterval(s, e, rate, seconds, efficiency, offline) {
  const m = s.metrics
  // Engagement is distinct from the hour of full production after an input.
  const active = offline ? 0 : Math.min(seconds, Math.max(0, s.lastAction + 60 - s.time))
  m.active += active
  m.idle += seconds - active
  m.fullRateSeconds += seconds * efficiency
  observeResearch(s, e.pending, rate, efficiency, seconds)
  measureBlocker(s, rate, efficiency, seconds)
  for (const k of resourceKeys) {
    if (s.stock[k] >= e.cap[k] && rate[k] >= 0) m.capped[k] += seconds
  }
}
