/** @jsx h */
import { h, Fragment } from 'preact'
import { phases, research, resources, resourceKeys } from './catalog.js'
import { structures } from './civilization.js'
import { clock, fmt } from './ui.jsx'

function Row({ label, seconds }) {
  return <div class="stat">{label}<b>{seconds == null ? 'Not recorded' : clock(seconds)}</b></div>
}

export function RunMetrics({ s }) {
  const m = s.metrics, a = m.acceleration, since = s.time - m.lastUnlock
  const wait = Object.values(m.timerOnly).reduce((sum, t) => sum + t, 0)
  return <Fragment>
    <h3>Run pacing</h3>
    <p>Stored only in this save. {m.start > 0 && `Tracking began at ${clock(m.start)}. `}Active time counts the first minute after each input, excluding time away.</p>
    <Row label="Active" seconds={m.active}/>
    <Row label="Idle" seconds={m.idle}/>
    <Row label="Blocked only by construction" seconds={wait}/>
    <Row label={`Since unlock · ${m.unlock}`} seconds={since}/>
    <Row label="Longest gap between unlocks" seconds={Math.max(since, m.longestGap)}/>
    <details class="report"><summary>Milestones</summary>
      {phases.map((name, i) => i <= s.phase && <Row key={name} label={name} seconds={m.phaseAt[i]}/>)}
      {m.firstRoute != null && <Row label="First trade route" seconds={m.firstRoute}/>}
      {Object.entries(m.stages).map(([id, time]) => <Row key={id} label={structures[id].name} seconds={time}/>)}
    </details>
    <details class="report"><summary>Construction</summary>
      <p>Time a build alone blocked the next unlock. Completed stages awaiting a click do not count.</p>
      {Object.entries(m.timerOnly).map(([id, time]) => structures[id].phase <= s.phase && <Row key={id} label={structures[id].name} seconds={time}/>)}
      <p>Extra construction work credited</p>
      <Row label={`Expedited builds · ${a.rushes}`} seconds={a.rushSeconds}/>
      <Row label={`Supply expeditions · ${a.supplies}`} seconds={a.supplySeconds}/>
      <Row label="Construction crews" seconds={a.crewSeconds}/>
      <Row label="Other bonuses" seconds={a.bonusSeconds}/>
    </details>
    <details class="report"><summary>Resource totals</summary>
      <table><thead><tr><th>Resource</th><th>Gained</th><th>Spent</th><th>Time full</th></tr></thead>
        <tbody>{resourceKeys.map(k => resources[k][1] <= s.phase && <tr key={k}><td>{resources[k][0]}</td><td>{fmt(m.produced[k])}</td><td>{fmt(m.spent[k])}</td><td>{resources[k][3] ? clock(m.capped[k]) : '—'}</td></tr>)}</tbody>
      </table>
    </details>
    <details class="report"><summary>Research timing</summary>
      <p>First time materials were available in the relevant era, even if a prerequisite still blocked purchase.</p>
      <table><thead><tr><th>Unlock</th><th>Affordable</th><th>Bought</th></tr></thead>
        <tbody>{Object.entries(m.affordableAt).sort((a,b) => a[1] - b[1]).map(([id, at]) => <tr key={id}><td>{research[id].name}</td><td>{clock(at)}</td><td>{m.learnedAt[id] == null ? '—' : clock(m.learnedAt[id])}</td></tr>)}</tbody>
      </table>
    </details>
  </Fragment>
}
