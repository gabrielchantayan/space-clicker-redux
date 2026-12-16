import { advance, achievements, badges, offlineLimit, economy, idle, newGame } from './game.js'
import { careers, gates, offers, phases } from './catalog.js'
import { requireValue } from './model.js'
import { loadAutomation } from './automation.js'
import { loadGalaxy } from './galaxy.js'
import { loadDispatch } from './dispatch.js'
import { loadCivilization, processConstruction } from './civilization.js'
import { investments } from './investments.js'
import { loadMetrics, observeResearch } from './metrics.js'
import { loadFrontier } from './frontier.js'
import { followScenery } from './scenery.js'

const sections = { metrics: loadMetrics, civilization: loadCivilization, galaxy: loadGalaxy, frontier: loadFrontier, dispatch: loadDispatch, automation: loadAutomation }

export const saveKey = 'space-clicker.v1'
export function encode(s, now = Date.now()) {
  s.saved = now
  return JSON.stringify(s)
}

// Only restore known fields. Log messages are displayed as text, never interpreted as HTML.
export function decode(text, now = Date.now()) {
  const raw = JSON.parse(text)
  const s = newGame()
  requireValue(raw.version === s.version)
  for (const key in s) {
    if (Object.hasOwn(sections, key)) continue
    const value = raw[key]
    if ((key === 'workshop' || key === 'investments') && value === undefined) continue
    if (key === 'lastAction') {
      // Old saves start their first night shift at the last save, not run start.
      s.lastAction = value === undefined ? s.time : value
      requireValue(Number.isFinite(s.lastAction) && s.lastAction >= 0 && s.lastAction <= s.time)
      continue
    }
    if (key === 'events') {
      requireValue(Array.isArray(value) && value.length <= 50)
      for (const row of value) {
        requireValue(Number.isSafeInteger(row.time) && typeof row.message === 'string' && ['', 'good', 'gold'].includes(row.type))
        s.events.push({ message: row.message, type: row.type, time: row.time })
      }
    } else if (key === 'awards') {
      requireValue(Array.isArray(value) && value.every(i => Object.hasOwn(badges, i) &&
        (Number.isInteger(i) || (typeof i === 'string' && i.includes(':')))))
      s.awards = [...new Set(value)]
    } else if (typeof s[key] === 'object') {
      requireValue(value && typeof value === 'object' && !Array.isArray(value))
      // A save can predate new catalog entries. Keep their new-game counts.
      const expandable = key === 'jobs' || key === 'buildings' || key === 'tech' || key === 'workshop'
      for (const id in s[key]) {
        if (expandable && !Object.hasOwn(value, id)) continue
        const n = value[id]
        requireValue(Number.isFinite(n) && n >= 0 && n < 1e100)
        if (key === 'away') requireValue(n === 0 || n > raw.time)
        else if (key === 'tech') requireValue(n === 0 || n === 1)
        else if (key === 'investments') requireValue(Number.isSafeInteger(n) && (!n || (s.phase >= investments[id].phase && 2 ** (n - 1) < 1e100)))
        else if (key !== 'stock' && key !== 'finds') requireValue(Number.isSafeInteger(n) && n <= 1e12)
        s[key][id] = n
      }
    } else {
      if (typeof s[key] === 'boolean') requireValue(typeof value === 'boolean')
      else {
        requireValue(Number.isFinite(value) && value >= (key === 'trade' ? -1 : 0) && value <= Number.MAX_SAFE_INTEGER)
        if (!['time', 'traderAt', 'traderEnds'].includes(key)) requireValue(Number.isSafeInteger(value))
      }
      s[key] = value
    }
  }
  requireValue(s.phase < phases.length && s.career < careers.length && s.trade < offers.length)
  requireValue(gates.every((key, i) => Boolean(s.tech[key]) === (i < s.phase)))
  for (const key in sections) {
    if (raw[key] !== undefined || key === 'metrics') s[key] = sections[key](raw[key], s)
  }
  achievements(s, true)
  let e = economy(s)
  requireValue(s.workers <= e.capacity && idle(s) >= 0 && e.land >= 0 && s.population <= e.housing)
  for (const key in s.stock) requireValue(s.stock[key] <= e.cap[key])
  const elapsed = Math.max(0, Math.min(offlineLimit, (now - s.saved) / 1000))
  // Rebuild the milestone baseline before applying offline purchases.
  if (typeof raw.scene === 'string') s.scene = raw.scene
  const updateScene = s.scene && followScenery(s)
  observeResearch(s, e.pending)
  if (processConstruction(s, false)) {
    achievements(s)
    e = economy(s)
  }
  const before = s.metrics.fullRateSeconds
  advance(s, elapsed, e, true)
  if (updateScene) updateScene()
  s.saved = now
  return { state: s, elapsed, credit: s.metrics.fullRateSeconds - before }
}
