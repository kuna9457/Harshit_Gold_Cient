import { Any, ist, num, rs, tone } from './lib'
import { Panel, Table } from './ui'

/** Order-flow check of the 15m signals: the same settings and wording on the live and the backtest page. */
export const FLOW: [string, string, string][] = [['delta', '15 min delta', 'Net market buying over 15 minutes is on the trade\'s side'], ['ofi', '5 min OFI', 'Order flow imbalance over 5 minutes is on the trade\'s side'],
  ['absorb', 'No absorption', 'In the last 5 minutes no large orders absorbed the trade\'s side'], ['book', 'Book now', 'The 5-level book is not strongly against the trade'], ['gold', 'GOLD 5 min delta', 'The big GOLD contract agrees']]
export const MODES: [string, string, string][] = [['off', 'Off', 'Order flow is not used.'], ['watch', 'Watch only', 'Every signal gets a score, but nothing is blocked.'], ['on', 'On', 'Signals with too few points are skipped.']]

export function FlowSettings({ p, set, disabled }: { p: Any; set: (x: Any) => void; disabled?: boolean }) {
  const mode = p?.s15_of_mode || 'off'
  return <div className="text-sm">
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Order flow check">{MODES.map(([k, t]) => <button key={k} type="button" aria-pressed={mode === k} disabled={disabled} className={`btn ${mode === k ? 'btn-blue' : ''}`} onClick={() => set({ s15_of_mode: k })}>{t}</button>)}
      <span className="text-mut">{MODES.find(m => m[0] === mode)?.[2]}</span></div>
    {mode !== 'off' && <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
      {FLOW.map(([k, t, h]) => <label key={k} title={h} className="flex items-center gap-2"><input type="checkbox" disabled={disabled} checked={!!p[`s15_of_${k}`]} onChange={e => set({ [`s15_of_${k}`]: e.target.checked })} />{t}</label>)}
      <label title="When the spread is far above normal, the entry waits up to 2 minutes, then is skipped" className="flex items-center gap-2"><input type="checkbox" disabled={disabled} checked={!!p.s15_of_spread} onChange={e => set({ s15_of_spread: e.target.checked })} />Wait for normal spread</label>
      <label className="flex items-center gap-2">Points needed (of 5)<select className="inp !w-auto" disabled={disabled} value={p.s15_of_min} onChange={e => set({ s15_of_min: +e.target.value })}>{[1, 2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}</select></label></div>}
  </div>
}

export const Points = ({ r }: Any) => !r.of ? <span className="text-mut">—</span> : <span title={r.of_checks} className={r.of_ok == null ? 'text-mut' : r.of_ok ? 'text-up' : 'text-amb'}>{r.of}</span>

/** What the order book says now, for a long and for a short. */
export function FlowNow({ f }: Any) {
  const m = f?.readings
  if (!m) return <p className="mt-3 text-sm text-mut">No order-flow readings yet. They need tick recording to be on and about 15 minutes of data; until then trades are taken as usual.</p>
  const mark = (v: Any) => v == null ? <span className="text-mut">no data</span> : v ? <span className="text-up">yes</span> : <span className="text-down">no</span>
  const val: Any = { delta: num(m.delta15, 0) + ' lots', ofi: num(m.ofi5m, 0), absorb: m.absorb_buy == null ? '—' : m.absorb_buy && m.absorb_sell ? 'both sides' : m.absorb_buy ? 'buyers absorbed' : m.absorb_sell ? 'sellers absorbed' : 'none', book: m.book == null ? '—' : num(m.book, 2), gold: m.gold5 == null ? '—' : num(m.gold5, 0) + ' lots' }
  return <div className="mt-4"><Table rows={FLOW} cols={[{ h: 'Check', f: r => r[1] }, { h: 'Reading', num: true, f: r => val[r[0]] }, { h: 'Agrees with a long', f: r => mark(f.long.checks[r[0]]) }, { h: 'Agrees with a short', f: r => mark(f.short.checks[r[0]]) }]} />
    <p className="mt-2 text-sm">Long <b className={f.long.ok ? 'text-up' : 'text-amb'}>{f.long.text}</b>, short <b className={f.short.ok ? 'text-up' : 'text-amb'}>{f.short.text}</b>, needed {f.long.need}. Spread {num(m.spread, 0)} (normal {num(m.spread_normal, 0)}){m.wide && <span className="text-amb"> wide</span>}. <span className="text-mut">Read at {ist(f.at, true).slice(11)} IST, every 5 minutes and at each signal.</span></p></div>
}

const cols = (h: string): Any[] => [{ h, f: (r: Any) => r.name }, { h: 'Trades', num: true, f: (r: Any) => r.trades }, { h: 'Win %', num: true, f: (r: Any) => num(r.win, 0) }, { h: 'Net P&L', num: true, f: (r: Any) => <span className={tone(r.net)}>{rs(r.net)}</span> },
  { h: 'Per trade', num: true, f: (r: Any) => <span className={tone(r.avg)}>{rs(r.avg)}</span> }, { h: 'Profit factor', num: true, f: (r: Any) => num(r.pf, 2) }]

/** Backtest result with and without the check, on the recorded days only. */
export function FlowReport({ f }: Any) {
  if (!f) return null
  return <Panel className="mb-6" title="Order flow check, on recorded days only">
    <p className="mb-3 text-sm text-mut">Only signals with recorded tick data are compared ({f.days.length} days have some, {f.days[0]} to {f.days[f.days.length - 1]}). {f.mode === 'on' ? 'The results above use the check.' : 'The results above do not block anything.'} {f.compare[0].trades < 100 && <b className="text-amb">{f.compare[0].trades} trades are too few to prove anything.</b>}</p>
    <Table rows={f.compare} cols={cols('Result')} />
    <h4 className="mb-1 mt-5 font-semibold">Each check on its own</h4><Table rows={f.checks} empty="No scored trades" cols={cols('Check')} />
    <h4 className="mb-1 mt-5 font-semibold">Skipped signals ({f.skipped.length})</h4>
    <Table rows={f.skipped} empty="None" cols={[{ h: 'Signal (IST)', f: r => ist(r.signal_time) }, { h: 'Strategy', f: r => r.strategy }, { h: 'Side', f: r => <span className={r.side === 'Long' ? 'text-up' : 'text-down'}>{r.side}</span> }, { h: 'Why', f: r => r.skipped }, { h: 'Checks', f: r => r.of_checks },
      { h: 'Would have made', num: true, f: r => <span className={tone(r.net_pnl)}>{rs(r.net_pnl)}</span> }]} />
    <p className="mt-2 text-xs text-mut">Each skipped signal is measured on its own, so two of them can overlap in time.</p>
  </Panel>
}

/** The parts of the trend filter, each with its own switch. */
export const TREND: [string, string, string][] = [['s15_tf_h4', '4h trend', 'Price beyond a rising (long) or falling (short) 4h EMA50'], ['s15_tf_h1', '1h trend', '1h EMA20 above EMA50 for longs, below for shorts'],
  ['s15_tf_ext', 'Not stretched (1h)', 'Skips entries too far from the 1h EMA20'], ['s15_tf_m15', '15m trend (faster)', '15m EMA20 above EMA50 for longs, below for shorts'], ['s15_short_needs_daily', 'Daily trend (shorts)', 'Shorts need a falling daily EMA50 with price below it']]
export const TREND_ON: Any = { s15_tf_h4: true, s15_tf_h1: true, s15_tf_ext: true, s15_tf_m15: false, s15_short_needs_daily: true }

export function TrendSettings({ p, set, disabled }: { p: Any; set: (x: Any) => void; disabled?: boolean }) {
  const any = TREND.some(([k]) => p?.[k])
  return <div className="text-sm"><div className="flex flex-wrap items-center gap-x-5 gap-y-2">{TREND.map(([k, t, h]) => <label key={k} title={h} className="flex items-center gap-2"><input type="checkbox" disabled={disabled || !p} checked={!!p?.[k]} onChange={e => set({ [k]: e.target.checked })} />{t}</label>)}
    <button type="button" className="btn" disabled={disabled || !p} onClick={() => set(any ? Object.fromEntries(TREND.map(([k]) => [k, false])) : TREND_ON)}>{any ? 'Turn all off' : 'Back to standard'}</button></div>
    {p && !any && <p className="mt-2 text-amb">No trend filter: every S2, S5 and S6 signal can trade, in both directions.</p>}</div>
}
