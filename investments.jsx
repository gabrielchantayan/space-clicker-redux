/** @jsx h */
import { h, Fragment } from 'preact'
import { affordable } from './model.js'
import { Product, fmt, list } from './ui.jsx'
import { investments, invest, investmentBonus, investmentCost, rareChance } from './investments.js'

function benefit(s, id, extra) {
  const value = id === 'exploration' ? rareChance(s, extra) : investmentBonus(s, id, extra)
  return `${fmt(100 * value, 2)}%`
}

export function Investments({ s, e, act }) {
  if (s.phase < 1) return null
  return <Fragment>
    <h3 class="section-title">Investments</h3>
    <p class="note">Each level lasts for this run. Prices double and each new level adds a smaller bonus.</p>
    {Object.entries(investments).map(([id, item]) => {
      if (s.phase < item.phase) return null
      const cost = investmentCost(s, id)
      return <Product key={id} item={`investment-${id}`} s={s} e={e} icon={item.icon} name={item.name}
        owned={s.investments[id]} cost={cost} detail={`${item.effect} · ${benefit(s, id, 0)} → ${benefit(s, id, 1)}`}>
        <button class="action buy" aria-label={`Invest in ${item.name}`} title={list(cost)}
          disabled={!affordable(s, cost)} onClick={() => act(() => invest(s, id))}>Invest</button>
      </Product>
    })}
  </Fragment>
}
