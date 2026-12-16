/** @jsx h */
import { h, render, Fragment } from 'preact'
import { useState, useRef, useEffect } from 'preact/hooks'
import { ChartNoAxesColumn, Save, Settings, X, Download, Upload, Map } from 'lucide-preact'
import '@fontsource-variable/geist/index.css'
import './style.css'
import mark from './orbit.svg'
import { followScenery } from './scenery.js'
import { Resources, Navigation, Shop, Activity } from './panels.jsx'
import { Roadmap } from './campaign.jsx'
import { RunMetrics } from './metrics.jsx'
import { observeResearch } from './metrics.js'
import { frontierOpen } from './frontier.js'
import { fmt, clock } from './ui.jsx'
import { log } from './model.js'
import { newGame, advance, achievements, economy, flow, totalRockets, totalBuildings, totalWorlds, prestigeGain, resetRun, activeWindow, idleEfficiency, day, offlineLimit } from './game.js'
import { careers, resources } from './catalog.js'
import { encode, decode, saveKey } from './save.js'

// Vite bundles the URLs; only the displayed images are requested.
const artwork = import.meta.glob('./scenery/*.webp', { eager: true, import: 'default' })
function panorama({ scene, prestige, phase, time }) {
  if (prestige && !phase && time < 8) scene = time < 4 ? 'collapse' : 'rebirth'
  return artwork[`./scenery/${scene}.webp`]
}

let s = newGame(), initialMessage = '', saveBlocked = false
function summarizeIdle(elapsed, credit) {
  if (elapsed < 60) return
  log(s, `Away ${clock(elapsed)} · ${clock(Math.round(credit))} of full-rate production.`, 'good')
}
function restore(text) {
  const { state, elapsed, credit } = decode(text)
  s = state
  s.events = s.events.filter(row => !/^(Backyard rocket program started|Stare at the sky 10 times|Phase 0\d ·)/.test(row.message))
  summarizeIdle(elapsed, credit)
}
try {
  const saved = localStorage.getItem(saveKey)
  if (saved) restore(saved)
} catch {
  saveBlocked = true
  initialMessage = 'Could not read your save. Autosave paused. Open Settings to import or reset.'
}
let page = frontierOpen(s) ? 'Frontier' : 'Rockets'
let updateScene = followScenery(s)
let e = economy(s), then = Date.now(), run = 0, popup = '', notice = initialMessage, noticeTimer
let audio, lastSound = 0, lastSecond = -1
const root = document.getElementById('game')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function tick(now = Date.now(), offline = false) {
  const { moon, europa } = s.away
  const updated = advance(s, (now - then) / 1000, e, offline)
  // A click can straddle an automatic purchase. Its handler still holds the last rendered economy.
  if (updated !== e) Object.assign(e, updated)
  if (updated !== e || moon !== s.away.moon || europa !== s.away.europa) updateScene()
  then = now
}
function show(text) {
  notice = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { notice = ''; draw() }, 3200)
}
function save(manual = false) {
  if (saveBlocked) return
  tick()
  try {
    localStorage.setItem(saveKey, encode(s, then))
    if (manual) show('Game saved')
  } catch {
    show('Storage unavailable. Export your save in Settings.')
  }
  if (manual) draw()
}
function tone(built) {
  if (!s.sound || performance.now() - lastSound < 50) return
  lastSound = performance.now()
  audio ??= new AudioContext()
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime
  osc.type = 'square'
  osc.frequency.setValueAtTime(built ? 523 : 330, t)
  osc.frequency.setValueAtTime(built ? 784 : 440, t + 0.03)
  gain.gain.setValueAtTime(0.025, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
  osc.connect(gain).connect(audio.destination)
  osc.start(t)
  osc.stop(t + 0.13)
}
function act(fn, structural = true) {
  tick()
  const previousLaunches = s.launches
  const result = fn()
  if (result) {
    const rewarded = achievements(s)
    if (structural || rewarded) {
      e = economy(s)
      updateScene()
    }
    observeResearch(s, e.pending)
    if (s.launches > previousLaunches && s.motion && !reduced.matches) {
      root.querySelector('.panorama').animate({ filter: ['brightness(1.24)', 'brightness(1)'] }, 650)
    }
    tone(structural)
  }
  draw()
  return result
}
function open(name = '') {
  popup = name
  draw()
}
function go(name, item) {
  popup = ''
  page = name
  draw()
  const panel = root.querySelector('.shop')
  const target = item && panel.querySelector(`[data-item="${item}"]`)
  if (target) {
    target.scrollIntoView({ block: 'center' })
    if (s.motion && !reduced.matches) target.animate({ background: ['#78472e', 'transparent'] }, 1300)
  } else {
    panel.scrollTop = 0
    if (matchMedia('(max-width: 960px)').matches) root.querySelector('nav').scrollIntoView()
  }
}
function restart(next) {
  s = next
  page = frontierOpen(s) ? 'Frontier' : 'Rockets'
  updateScene = followScenery(s)
  then = Date.now()
  run++
  achievements(s)
  e = economy(s)
  saveBlocked = false
  save()
  open()
  scrollTo(0,0)
}
function Transfer() {
  const [error, setError] = useState('')
  const field = useRef(null)
  function download() {
    tick()
    const url = URL.createObjectURL(new Blob([encode(s)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `space-clicker-${Date.now()}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function load() {
    try { restore(field.current.value) }
    catch { setError('Invalid save. Your current game is unchanged.'); return }
    restart(s)
    show('Save imported')
  }
  return <Fragment>
    <p>Local autosave every 15s · Up to {offlineLimit / day} days offline.</p>
    <p>Night shift: {idleEfficiency(s) * 100}% production after {activeWindow / 60} minutes without input. Flights and construction keep full speed. {!s.tech.autonomy && 'Research Night Operations and Autonomous Operations for up to 100%.'}</p>
    <button class="action" onClick={download}><Download/>Export save</button>
    <h3>Import save</h3><input type="file" accept=".json,application/json" onChange={async event => {
      const file = event.currentTarget.files[0]
      if (file) field.current.value = await file.text()
    }}/>
    <textarea ref={field} aria-label="Save data" placeholder="Choose a file or paste save JSON" />
    {error && <p class="negative">{error}</p>}
    <button class="action" onClick={load}><Upload/>Import & replace game</button>
  </Fragment>
}
function SettingsBody() {
  return <Fragment>
    <label><input type="checkbox" checked={s.motion} onChange={() => { s.motion = !s.motion; draw() }}/>Animations</label>
    <label><input type="checkbox" checked={s.sound} onChange={() => { s.sound = !s.sound; tone(true); draw() }}/>Sound effects</label>
    <Transfer/>
    <div class="options"><button class="text negative" onClick={() => open('Reset game')}>Reset game</button></div>
  </Fragment>
}
function Modal({ title }) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])
  const stats = {
    'Play time (including idle)': clock(s.time), Job: careers[s.career][0], Clicks: fmt(s.clicks),
    Generators: fmt(totalRockets(s)), Buildings: fmt(totalBuildings(s)), 'Completed trades': s.trades,
    Expeditions: s.trips, Colonies: totalWorlds(s), 'Prestige production': `×${1 + s.prestige}`,
  }
  return <dialog ref={dialog} class="panel" aria-label={title} onCancel={() => open()} onClick={event => { if (event.target === dialog.current) open() }}>
    <div class="heading"><h2>{title}</h2><button class="text" aria-label="Close" onClick={() => open()}><X/></button></div>
    <div class="modal-content">
      {title === 'Settings' && <SettingsBody/>}
      {title === 'Roadmap' && <Roadmap s={s} e={e} go={go}/>}
      {title === 'Statistics' && <Fragment>{Object.entries(stats).map(([key, v]) => <div class="stat" key={key}>{key}<b>{v}</b></div>)}
        <RunMetrics s={s}/>
        <h3>Production multipliers</h3>{Object.keys(resources).filter(k => resources[k][1] <= s.phase).map(k => <div class="stat" key={k}>{resources[k][0]}<b>×{fmt(e.mult[k],2)}</b></div>)}
      </Fragment>}
      {title === 'Reset game' && <Fragment><p>Permanently erase this local game, including achievements and prestige?</p><button class="action" onClick={() => restart(newGame())}>Erase game</button></Fragment>}
      {title === 'Prestige' && <Fragment><p>Restart with ×{1 + s.prestige + prestigeGain(s)} production and faster construction? Keep achievements, Construction Engineering, contract bonuses, blueprints and settings. Colonies, projects, investments, run statistics, Frontier progress and automation rules reset.</p><button class="action" onClick={() => restart(resetRun(s))}>Prestige and restart</button></Fragment>}
    </div>
  </dialog>
}
function Header() {
  return <header><div class="wrap mast">
    <h1><img src={mark} width="40" height="40" alt=""/>Space Clicker</h1>
    <div class="tools">
      <button class="text" aria-label="Roadmap" onClick={() => open('Roadmap')}><Map/><span>Roadmap</span></button>
      <button class="text" aria-label="Statistics" onClick={() => open('Statistics')}><ChartNoAxesColumn/><span>Statistics</span></button>
      <button class="text" aria-label="Save" disabled={saveBlocked} onClick={() => save(true)}><Save/><span>Save</span></button>
      <button class="text" aria-label="Settings" onClick={() => open('Settings')}><Settings/></button>
    </div>
  </div></header>
}
function Panorama({ src, moving }) {
  const [shown, setShown] = useState(src)
  const [incoming, setIncoming] = useState(null)
  useEffect(() => {
    if (!moving) {
      setIncoming(null)
      setShown(src)
    } else if (!incoming && src !== shown) {
      setIncoming(src)
    }
  }, [src, moving, shown, incoming])

  // Keep the old image fully opaque until the replacement has loaded and faded in.
  function reveal(event) {
    const image = event.currentTarget
    const fade = image.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' })
    fade.onfinish = () => {
      if (image.isConnected) {
        setShown(incoming)
        setIncoming(null)
      }
    }
  }
  return <div class="panorama"><div class={moving ? 'moving' : ''}>
    <img key={shown} src={shown} alt="" fetchpriority="high"/>
    {incoming && moving && <img key={incoming} src={incoming} alt="" class="incoming" onLoad={reveal}/>}
  </div></div>
}

function draw() {
  const moving = s.motion && !reduced.matches
  lastSecond = Math.floor(s.time)
  const props = { s, e, f: flow(s, e), act, moving, open, page, go }
  render(<Fragment>
    <Header/>
    <Panorama src={panorama(s)} moving={moving}/>
    <main class="wrap" key={run}>
      <Navigation {...props}/>
      <Shop key={page} {...props}/>
      <aside><Resources {...props}/><Activity s={s}/></aside>
    </main>
    {popup && <Modal title={popup} key={popup}/>}
    {notice && <div class="toast" role="status">{notice}</div>}
  </Fragment>, root)
}
draw()
// Account for the entire absence before starting another full-rate shift.
function interact() {
  if (Date.now() - then >= 1000) tick()
  s.lastAction = s.time
}
root.addEventListener('pointerdown', interact, true)
root.addEventListener('keydown', interact, true)
setInterval(() => {
  if (document.hidden) return
  const producing = s.launches || s.workers || s.population || s.phase || s.buildings.telescope
  if (!producing && Math.floor(s.time + (Date.now() - then) / 1000) === lastSecond) return
  tick()
  draw()
}, 250)
setInterval(() => { if (!document.hidden) save() }, 15000)
window.addEventListener('pagehide', () => save())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save()
  else {
    const now = Date.now(), elapsed = now - then, before = s.metrics.fullRateSeconds
    tick(now, true)
    summarizeIdle(Math.min(offlineLimit, elapsed / 1000), s.metrics.fullRateSeconds - before)
    draw()
  }
})
