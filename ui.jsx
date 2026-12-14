/** @jsx h */
import { h } from 'preact'
import { Rocket, Dna, Globe, LockKeyhole, Sparkles, Banknote, Cog, Milk, Gem, Cable, Cpu, Layers, Droplet, Fuel, Database, Navigation, Diamond, Wheat, Waves, Sprout, Mountain, UserRound, Wind, Monitor, Satellite, RadioTower, FlaskConical, Warehouse, Package, Bed, BookOpen, Factory, Cylinder, GitFork, Telescope } from 'lucide-preact'
import { resources, buildings } from './catalog.js'
import { day, productionGain, storageNeeded } from './game.js'

const symbols = {
  ambition: Sparkles, dolans: Banknote, scrap: Cog, bottles: Milk, xp: Gem, copper: Cable, circuits: Cpu,
  metal: Layers, oil: Droplet, fuel: Fuel, data: Database, ship: Navigation, minerals: Diamond, dna: Dna,
  food: Wheat, water: Waves, biomass: Sprout, land: Mountain, worker: UserRound, slingshot: GitFork,
  bottleRocket: Rocket, pvc: Cylinder, air: Wind, sim: Monitor, satellite: Satellite, rocket: Rocket,
  probe: RadioTower, colony: Globe, lab: FlaskConical, garage: Warehouse, crate: Package, bed: Bed,
  book: BookOpen, telescope: Telescope, factory: Factory,
}
export function Art({ id, size = 24 }) {
  const Symbol = symbols[id]
  return <Symbol class={`symbol ${id}`} size={size} aria-hidden="true"/>
}
const suffixes = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']
export function fmt(n, digits = 1, fixed = false) {
  if (n === Infinity) return '∞'
  if (n < 0) return '−' + fmt(-n, digits, fixed)
  if (n >= 1e36) return n.toExponential(2)
  const i = n >= 10000 ? Math.floor(Math.log10(n) / 3) : 0
  const precision = 10 ** (i ? 2 : digits)
  const v = Math.floor(n / 1000 ** i * precision + 1e-9) / precision
  const text = fixed ? v.toFixed(digits) : String(v)
  return text.replace(/^(\d)(\d{3})(?=\.|$)/, '$1,$2') + suffixes[i]
}
export function clock(t) {
  const days = Math.floor(t / day)
  const time = [Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, Math.floor(t % 60)].map(n => String(n).padStart(2, '0')).join(':')
  return days > 0 ? `${days}d ${time}` : time
}
export function rate(n) { return `${n < 0 ? '' : '+'}${fmt(n, 2)}/s` }
export function list(amounts, suffix = '', scale = 1) {
  return Object.entries(amounts).map(([k, v]) => `${fmt(v * scale, 2)} ${resources[k][0]}${suffix}`).join(' · ')
}
export function Price({ s, cost }) {
  return <span class="price">{Object.entries(cost).map(([k, v]) => <span key={k} class={s.stock[k] >= v ? 'enough' : ''} title={`${resources[k][0]}: ${fmt(s.stock[k],2)} of ${v}`}><Art id={k} size={17} />{fmt(v)}</span>)}</span>
}
export function Quantities({ value, set, workshop }) {
  return <div class="quantities">{(workshop ? [1, 5, 10, Infinity] : [1, 10, 100, Infinity]).map(n => <button key={n} aria-pressed={value === n} onClick={() => set(n)}>{n === Infinity ? 'Max' : `×${n}`}</button>)}</div>
}
export function Yield({ n }) { return <span class={n < 0 ? 'negative' : 'positive'}>{rate(n)}</span> }
export function storageHint(s, e, cost) {
  const need = storageNeeded(s, e, cost)
  if (!need) return null
  return <span class="locked"><LockKeyhole/>Needs {buildings[need.id].name} ×{fmt(need.count)}</span>
}
export function gains(e, f, output, units = 1) {
  return Object.entries(output).map(([k,v]) => `+${fmt(productionGain(e,f,k,v * units),2)} ${resources[k][0]}/s`).join(' · ')
}
export function Product({ item, icon, name, detail, cost, s, e, owned, children, extra }) {
  return <div class="product" data-item={item}><Art id={icon} size={40}/><div class="product-info">
    <strong>{name}{owned != null && <span class="owned">{fmt(owned)}</span>}</strong>
    {detail && <div class="detail">{detail}</div>}{extra}{cost && storageHint(s, e, cost)}</div>
    {cost && <Price s={s} cost={cost}/>}{children}</div>
}
