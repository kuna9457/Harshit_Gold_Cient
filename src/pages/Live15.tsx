import { useState } from 'react'
import { Play, Square } from 'lucide-react'
import { Any, api, csv, ist, num, rs, tone, usePoll } from '../lib'
import { Err, Head, Panel, Stat, Table } from '../ui'
import { FlowNow, FlowSettings, Points, TrendSettings, TREND_ON } from '../flow'

const NAMES: Record<string, string> = { S2: 'VWAP reclaim', S5: 'Z-score pullback', S6: 'Stochastic turn' }
const yes = (v: Any) => v ? <span className="text-up">yes</span> : <span className="text-mut">no</span>

/** Live PAPER trading of the 15m strategies. Each strategy trades on its own. No broker orders are sent. */
export default function Live15() {
  const v = usePoll('/s15/live', 5000), doc = usePoll('/s15/setting')
  const [inst, setInst] = useState('GOLDM'), [lots, setLots] = useState('1'), [tp, setTp] = useState('0'), [use, setUse] = useState<Any>({ s2: true, s5: true, s6: true })
  const [bad, setBad] = useState(''), [busy, setBusy] = useState(false)
  const [flow, setFlow] = useState<Any>({ s15_of_mode: 'watch', s15_of_delta: true, s15_of_ofi: true, s15_of_absorb: true, s15_of_book: true, s15_of_gold: true, s15_of_spread: true, s15_of_min: 3 })
  const [trend, setTrend] = useState<Any>(TREND_ON)
  const st = v.data?.state || {}, on = !!st.on, f = st.filters || {}, status = v.data?.status || {}
  const act = async (path: string, body: Any) => {
    setBusy(true); setBad('')
    try { await api(path, 'POST', body); v.reload?.() } catch (e: Any) { setBad(e.message) } finally { setBusy(false) }
  }
  const start = () => act('/s15/live/start', { instrument: inst, lots: +lots, params: { s15_use_s2: use.s2, s15_use_s5: use.s5, s15_use_s6: use.s6, s15_tp_r: +tp, ...flow, ...trend } })
  const tr: Any[] = [...(st.trades || [])].reverse(), sg: Any[] = [...(st.signals || [])].reverse()
  const open: Any[] = Object.entries(st.positions || {}).filter(([, p]) => p).map(([k, p]: Any) => {
    const s = p.side === 'Long' ? 1 : -1, px = status.price ?? null, sl0 = p.entry - s * p.dist
    return { ...p, k, sl0, be: p.entry + s * p.dist, px, toSl: px == null ? null : s * (px - p.stop),
      R: px == null ? null : s * (px - p.entry) / p.dist, pnl: px == null ? null : s * (px - p.entry) * p.units,
      state: p.stop === sl0 ? 'Initial' : p.stop === p.entry ? 'Breakeven' : s * (p.stop - p.entry) > 0 ? 'Trailing (profit locked)' : 'Moved' }
  })
  return <>
    <Head title="15m Live (paper)" sub="S2, S5 and S6 each trade on their own on live MCX prices: own position, own stop and trail. Paper only: no orders are sent to any broker." />
    <Err m={bad || v.err || doc.err || status.error} />
    <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-5">
      <Stat label="Session" value={on ? <span className="text-up">Running</span> : 'Stopped'} sub={on ? `${st.instrument}, ${st.lots} lot(s)` : ''} />
      <Stat label="Market" value={status.market_open ? 'Open' : 'Closed'} sub={`closes ${String(v.data?.close_ist || '').slice(11, 16)} IST`} />
      <Stat label="Live price" value={num(status.price, 0)} sub={status.source || ''} />
      <Stat label="Closed trades" value={num((st.trades || []).length, 0)} />
      <Stat label="Net P&L (paper)" value={<span className={tone(v.data?.net)}>{rs(v.data?.net)}</span>} />
    </div>
    <Panel className="mb-6" title={on ? 'Running' : 'Start a 15m paper session'}>
      {on ? <div className="flex flex-wrap items-center gap-4 text-sm">
        <span>Started {ist(st.started)} · take profit {st.params?.s15_tp_r > 0 ? `${st.params.s15_tp_r} R` : 'none (trailing)'} · strategies {Object.keys(NAMES).filter(k => st.params?.[`s15_use_${k.toLowerCase()}`]).join(', ')} · last bar {ist(st.last_bar)}</span>
        <button className="btn" disabled={busy} onClick={() => act('/s15/live/stop', { close_positions: true })}><Square size={16} />Stop and close positions</button>
      </div> : <div className="flex flex-wrap items-end gap-4 text-sm">
        <label>Instrument<select className="inp mt-1" value={inst} onChange={e => setInst(e.target.value)}><option value="GOLDM">GOLDM: 100 g</option><option value="GOLD">GOLD: 1 kg</option></select></label>
        <label>Lots per strategy<input className="inp mt-1 !w-24" type="number" min={1} value={lots} onChange={e => setLots(e.target.value)} /></label>
        <label>Take profit<select className="inp mt-1" value={tp} onChange={e => setTp(e.target.value)}><option value="0">None (trailing stop only)</option>{['1', '1.5', '2', '3', '4'].map(v => <option key={v} value={v}>{v} R</option>)}</select></label>
        {['s2', 's5', 's6'].map(k => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={use[k]} onChange={e => setUse({ ...use, [k]: e.target.checked })} />{k.toUpperCase()} {NAMES[k.toUpperCase()]}</label>)}
        <button className="btn btn-blue" disabled={busy || !Object.values(use).some(Boolean)} onClick={start}><Play size={16} />Start paper trading</button>
        <span className="text-xs text-mut">Uses the saved setting "MCX Technical 15m (S2+S5+S6)".</span>
      </div>}
    </Panel>
    <Panel className="mb-6" title="Order flow check (market depth)">
      {on ? <><FlowSettings p={v.data.order_flow?.settings} disabled={busy} set={x => act('/s15/live/options', x)} />{v.data.order_flow?.settings.s15_of_mode !== 'off' && <FlowNow f={v.data.order_flow} />}</>
        : <FlowSettings p={flow} set={x => setFlow({ ...flow, ...x })} />}
      <p className="mt-3 text-xs text-mut">It scores new signals only. Open trades keep their own stop and exit; "Flow now" in the table below is information.</p>
    </Panel>
    <div className="mb-6 grid gap-6 xl:grid-cols-3">
      {Object.keys(NAMES).map(k => {
        const p = st.positions?.[k], last = sg.find(s => s.strategy === k), mine = (st.trades || []).filter((t: Any) => t.strategy === k)
        const net = mine.reduce((a: number, t: Any) => a + t.net_pnl, 0)
        const live = p && status.price ? (p.side === 'Long' ? 1 : -1) * (status.price - p.entry) * p.units : null
        return <Panel key={k} title={`${k} ${NAMES[k]}`}>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><div className="text-mut">Position</div><div className={p ? (p.side === 'Long' ? 'text-up font-semibold' : 'text-down font-semibold') : 'text-mut'}>{p ? `${p.side} @ ${num(p.entry, 0)}` : 'Flat'}</div></div>
            <div><div className="text-mut">Stop {p && p.stop !== p.entry - (p.side === 'Long' ? 1 : -1) * p.dist ? '(moved)' : ''}</div><div>{p ? num(p.stop, 0) : '—'}</div></div>
            <div><div className="text-mut">Open P&L (before charges)</div><div className={tone(live)}>{live == null ? '—' : rs(live)}</div></div>
            <div><div className="text-mut">Closed: trades / net</div><div>{mine.length} / <span className={tone(net)}>{rs(net)}</span></div></div>
            <div className="col-span-2"><div className="text-mut">Last signal</div><div>{last ? `${last.side} at ${ist(last.bar)} · ${last.taken ? 'taken' : 'skipped: ' + last.blocked}` : '—'}</div></div>
          </div>
        </Panel>
      })}
    </div>
    <Panel className="mb-6" title={`Open positions (${open.length})`}>
      {!open.length ? <p className="text-mut">No open position.</p> : <Table rows={open} cols={[
        { h: 'Strategy', f: r => `${r.k} ${NAMES[r.k]}` }, { h: 'Side', f: r => <span className={r.side === 'Long' ? 'text-up' : 'text-down'}>{r.side}</span> },
        { h: 'Entry time (IST)', f: r => ist(r.entry_time) }, { h: 'Entry', num: true, f: r => num(r.entry, 0) },
        { h: 'Initial SL', num: true, f: r => num(r.sl0, 0) }, { h: 'Current SL', num: true, f: r => <span className={r.stop !== r.sl0 ? 'text-blue-400 font-semibold' : ''}>{num(r.stop, 0)}</span> },
        { h: 'SL state', f: r => r.state }, { h: 'Breakeven / trail starts at', num: true, f: r => num(r.be, 0) },
        { h: 'Target (TP)', num: true, f: r => r.target ? num(r.target, 0) : <span className="text-mut">none (trailing)</span> },
        { h: 'Live price', num: true, f: r => num(r.px, 0) }, { h: 'Points to SL', num: true, f: r => num(r.toSl, 0) },
        { h: 'Open R', num: true, f: r => <span className={tone(r.R)}>{num(r.R, 2)}</span> },
        { h: 'Open P&L (gross)', num: true, f: r => <span className={tone(r.pnl)}>{rs(r.pnl)}</span> },
        { h: 'Lots', num: true, f: () => st.lots }, { h: 'Bars held', num: true, f: r => r.bars }, { h: 'Order flow at entry', f: r => <Points r={r} /> }, { h: 'Flow now', f: r => <span className={r.flow_now === 'Supports' ? 'text-up' : r.flow_now === 'Against' ? 'text-down' : 'text-mut'}>{r.flow_now || '—'}</span> }, { h: 'Price from', f: r => r.source }]} />}
      <p className="mt-2 text-xs text-mut">These strategies have no fixed target. After the price moves 1R in profit (the "breakeven" level), the SL moves to entry, then trails 2.5 × 1h ATR behind the best price. Exits also happen on a 1h trend flip, after 10 days, or at a contract roll.</p>
    </Panel>
    <Panel className="mb-6" title={`Trend filters (last closed bar ${ist(f.bar)}, next decision ${ist(f.next_close)})`}>
      {on ? <TrendSettings p={v.data.trend} disabled={busy} set={x => act('/s15/live/options', x)} /> : <TrendSettings p={trend} set={x => setTrend({ ...trend, ...x })} />}
      {f.bar && f.long_why !== undefined && <p className="my-3 text-sm">Longs: {f.long_ok ? <span className="text-up">allowed</span> : <span className="text-amb">blocked, {f.long_why}</span>}<br />Shorts: {f.short_ok ? <span className="text-up">allowed</span> : <span className="text-amb">blocked, {f.short_why}</span>}</p>}
      <p className="mb-3 text-xs text-mut">Changes count from the next closed bar. Open trades are not touched.</p>
      {!f.bar ? <p className="text-mut">Shown after the first closed bar while the session runs.</p> : <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
        {[['Longs allowed', yes(f.long_ok)], ['Shorts allowed', yes(f.short_ok)], ['4h bias up', yes(f.h4_long)], ['4h bias down', yes(f.h4_short)], ['Daily filter (shorts)', yes(f.d1_short)],
          ['1h trend', f.h1_trend > 0 ? 'up' : f.h1_trend < 0 ? 'down' : '—'], ['15m trend', f.m15_trend > 0 ? 'up' : f.m15_trend < 0 ? 'down' : '—'], ['1h stretch (ATR)', num(f.h1_ext, 2)], ['1h ATR', num(f.h1_atr, 0)], ['Close', num(f.close, 0)],
          ['Signals S2 / S5 / S6', ['S2', 'S5', 'S6'].map(s => f.signals?.[s] > 0 ? '▲' : f.signals?.[s] < 0 ? '▼' : '·').join(' ')]]
          .map(([a, b]: Any) => <div key={a}><div className="text-mut">{a}</div><div className="font-semibold">{b}</div></div>)}</div>}
    </Panel>
    <Panel className="mb-6" title={`Closed paper trades (${tr.length})`} right={<button className="btn" onClick={() => csv('s15_live_trades.csv', tr)}>CSV</button>}>
      <Table rows={tr} cols={[
        { h: 'Strategy', f: r => r.strategy }, { h: 'Side', f: r => <span className={r.side === 'Long' ? 'text-up' : 'text-down'}>{r.side}</span> },
        { h: 'Entry (IST)', f: r => ist(r.entry_time) }, { h: 'Exit (IST)', f: r => ist(r.exit_time) },
        { h: 'Entry', num: true, f: r => num(r.entry, 0) },
        { h: 'Initial SL', num: true, f: r => num(r.entry - (r.side === 'Long' ? 1 : -1) * r.stop_dist, 0) },
        { h: 'Exit', num: true, f: r => num(r.exit, 0) }, { h: 'Lots', num: true, f: r => r.lots },
        { h: 'Gross', num: true, f: r => rs(r.gross_pnl) },
        { h: 'R (net)', num: true, f: r => <span className={tone(r.R_net)}>{num(r.R_net, 2)}</span> }, { h: 'Charges', num: true, f: r => rs(r.charges) },
        { h: 'Net', num: true, f: r => <span className={tone(r.net_pnl)}>{rs(r.net_pnl)}</span> }, { h: 'Exit reason', f: r => r.exit_reason }, { h: 'Order flow', f: r => <Points r={r} /> }]} />
    </Panel>
    <Panel title={`Signals (${sg.length})`}>
      <Table rows={sg.slice(0, 100)} cols={[{ h: 'Bar (IST)', f: r => ist(r.bar) }, { h: 'Strategy', f: r => r.strategy }, { h: 'Side', f: r => r.side },
        { h: 'Price', num: true, f: r => num(r.price, 0) }, { h: 'Order flow', f: r => <><Points r={r} /> <span className="text-xs text-mut">{r.of_checks}</span></> }, { h: 'Result', f: r => r.taken ? <span className="text-up">taken</span> : `skipped: ${r.blocked}` }]} />
    </Panel>
  </>
}
