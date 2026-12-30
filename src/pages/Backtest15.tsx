import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FlaskConical } from 'lucide-react'
import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { Any, api, csv, ist, num, rs, tone, usePoll } from '../lib'
import { Err, Head, Panel, Stat, Table } from '../ui'
import { LineBox, tip } from '../parts'
import { FlowReport, FlowSettings, Points, TREND, TrendSettings } from '../flow'

const ax = { stroke: '#8a97b0', fontSize: 11 }
const ms = (t: Any) => +new Date(String(t).endsWith('Z') ? t : t + 'Z')
const hrs = (h: Any) => h == null ? '—' : h < 48 ? `${num(h, 1)} h` : `${num(h / 24, 1)} days`
const grpCols = (k: string) => [
  { h: k, f: (r: Any) => r[k] }, { h: 'Trades', num: true, f: (r: Any) => r.Trades },
  { h: 'Net P&L', num: true, f: (r: Any) => <span className={tone(r['Net P&L'])}>{rs(r['Net P&L'])}</span> },
  { h: 'Win %', num: true, f: (r: Any) => num(r['Win %'], 1) }, { h: 'Profit factor', num: true, f: (r: Any) => num(r['Profit factor'], 2) },
  { h: 'Avg R (net)', num: true, f: (r: Any) => num(r['Avg R'], 2) }, { h: 'Charges', num: true, f: (r: Any) => rs(r.Charges) }]

/** Backtest of the MCX technical 15m strategies (S2 VWAP reclaim, S5 Z-score pullback, S6 Stochastic turn). Research only: no orders. */
export default function Backtest15() {
  const [name, setName] = useState('MCX Technical 15m (S2+S5+S6)')
  const doc = usePoll(`/s15/setting?name=${encodeURIComponent(name)}`), data = usePoll('/s15/data')
  const [p, setP] = useState<Any>(null), [inst, setInst] = useState('GOLDM'), [mode, setMode] = useState('technical_15m')
  const [start, setStart] = useState(''), [end, setEnd] = useState(''), [lots, setLots] = useState('1'), [cm, setCm] = useState('1'), [cap, setCap] = useState('300000')
  const [res, setRes] = useState<Any>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState(''), [sel, setSel] = useState('')
  useEffect(() => { if (doc.data) { setP(doc.data.params); setInst(doc.data.params.instrument || 'GOLDM'); setLots(String(doc.data.params.s15_lots || 1)) } }, [doc.data])
  const run = async () => {
    setBusy(true); setBad('')
    try { setRes(await api('/s15/backtest', 'POST', { instrument: inst, start, end, lots: +lots, cost_mult: +cm, capital: +cap, params: { ...p, instrument: inst } })) }
    catch (e: Any) { setBad(e.message) } finally { setBusy(false) }
  }
  const specs = doc.data?.specs || {}, d = data.data?.[inst]
  const tr: Any[] = res?.trades || []
  const shown = sel ? tr.filter(t => t.strategy === sel) : tr
  const chart = useMemo(() => {
    if (!res) return null
    const ent = shown.map(t => ({ x: ms(t.entry_time), y: t.entry, side: t.side, s: t.strategy }))
    const ext = shown.map(t => ({ x: ms(t.exit_time), y: t.exit, r: t.exit_reason }))
    const stp = shown.map(t => ({ x: ms(t.entry_time), y: t.side === 'Long' ? t.entry - t.stop_dist : t.entry + t.stop_dist }))
    return { px: res.price.map((r: Any) => ({ x: ms(r.t), c: r.c })), up: ent.filter(e => e.side === 'Long'), dn: ent.filter(e => e.side === 'Short'), ext, stp }
  }, [res, sel])
  const s = res?.stats
  const edit = Object.keys(specs).filter(k => k.startsWith('s15_') && !k.startsWith('s15_of_') && !TREND.some(t => t[0] === k) && !['s15_use_s2', 's15_use_s5', 's15_use_s6', 's15_lots'].includes(k))
  return <>
    <Head title="15m Technical Backtest" sub="S2 VWAP reclaim · S5 Z-score pullback · S6 Stochastic turn on 15m MCX bars (1h / 4h / daily aligned to the 09:00 IST session). Research only: no orders are sent." />
    <Err m={bad || doc.err || data.err} />
    <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Panel title="Setup">
        <div className="grid gap-3 text-sm md:grid-cols-2">
          <label className="md:col-span-2">Saved setting<select className="inp mt-1" value={name} onChange={e => setName(e.target.value)}>{(doc.data?.names || [name]).map((n: string) => <option key={n}>{n}</option>)}</select></label>
          <label>Strategy mode<select className="inp mt-1" value={mode} onChange={e => setMode(e.target.value)}><option value="technical_15m">Technical 15m (S2 / S5 / S6)</option><option value="daily_macro">Daily macro (factor score)</option></select></label>
          <label>Instrument<select className="inp mt-1" value={inst} onChange={e => setInst(e.target.value)}><option value="GOLDM">GOLDM: Gold Mini 100 g</option><option value="GOLD">GOLD: 1 kg</option></select></label>
          {mode === 'daily_macro' ? <p className="md:col-span-2 text-mut">The daily macro strategy is tested on the <Link className="text-blue-400 underline" to="/settings">Settings &amp; Backtest</Link> page.</p> : <>
            <div className="md:col-span-2 flex flex-wrap gap-5">{['s2', 's5', 's6'].map(k => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={!!p?.[`s15_use_${k}`]} onChange={e => setP({ ...p, [`s15_use_${k}`]: e.target.checked })} />{k.toUpperCase()} {doc.data?.strategies?.[k.toUpperCase()]}</label>)}</div>
            <label>From (signal date)<input className="inp mt-1" type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
            <label>To<input className="inp mt-1" type="date" value={end} onChange={e => setEnd(e.target.value)} /></label>
            <label>Lots per trade<input className="inp mt-1" type="number" min={1} value={lots} onChange={e => setLots(e.target.value)} /></label>
            <label>Capital (₹) for drawdown %<input className="inp mt-1" type="number" min={50000} step={50000} value={cap} onChange={e => setCap(e.target.value)} /></label>
            <label>Charges multiplier<select className="inp mt-1" value={cm} onChange={e => setCm(e.target.value)}>{['1', '1.5', '2'].map(v => <option key={v} value={v}>x{v}</option>)}</select></label>
            {p && edit.map(k => specs[k].kind === 'bool'
              ? <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={!!p[k]} onChange={e => setP({ ...p, [k]: e.target.checked })} />{specs[k].label}</label>
              : <label key={k} title={specs[k].help}>{specs[k].label}<input className="inp mt-1" type="number" step={specs[k].step || 1} min={specs[k].lo} max={specs[k].hi} value={p[k]} onChange={e => setP({ ...p, [k]: +e.target.value })} /></label>)}
            <div className="md:col-span-2 border-t border-line pt-3"><div className="mb-2 font-semibold">Trend filter</div><TrendSettings p={p} set={x => setP({ ...p, ...x })} /></div>
            <div className="md:col-span-2 border-t border-line pt-3"><div className="mb-2 font-semibold">Order flow check (market depth)</div><FlowSettings p={p} set={x => setP({ ...p, ...x })} /><p className="mt-2 text-xs text-mut">Works only on days with recorded ticks. Other days trade as usual.</p></div>
            <div className="md:col-span-2 flex items-center gap-3"><button className="btn btn-blue" disabled={busy || !p} onClick={run}><FlaskConical size={16} />{busy ? 'Running…' : 'Run backtest'}</button>
              <span className="text-xs text-mut">Edit and save these values under a name on <Link className="underline" to="/settings">Settings &amp; Backtest</Link> (group "MCX technical 15m").</span></div></>}
        </div>
      </Panel>
      <Panel title={`15m data: ${inst}`}>{!d ? <p className="text-mut">Loading…</p> : d.error ? <p className="text-down">{d.error}</p> : <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-3">
        {[['From (IST)', ist(d.first)], ['To (IST)', ist(d.last)], ['15m bars', num(d.bars, 0)], ['Sessions', num(d.sessions, 0)], ['Contract rolls', (d.rolls || []).map((r: Any) => ist(r).slice(0, 10)).join(', ') || 'none'], ['Longest gap in a session', `${num(d.longest_gap_min, 0)} min`]]
          .map(([k, v]) => <div key={k}><div className="text-mut">{k}</div><div className="font-semibold">{v}</div></div>)}
        <p className="col-span-2 md:col-span-3 text-xs text-mut">Continuous front-month series, back-adjusted, switching 10 days before expiry. Open positions are closed at the last bar before a roll. Charges: MCX preset (spread 22 points, 1 bp slippage, Upstox brokerage, exchange / stamp / CTT) per order.</p></div>}</Panel>
    </div>
    {res && s && <>
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-8">
        <Stat label="Net P&L" value={<span className={tone(s.net_pnl)}>{rs(s.net_pnl)}</span>} sub={`gross ${rs(s.gross_pnl)}`} />
        <Stat label="Trades" value={num(s.trades, 0)} /><Stat label="Trades / week" value={num(s.trades_per_week, 1)} />
        <Stat label="Win rate" value={`${num(s.win_rate, 1)}%`} /><Stat label="Profit factor" value={num(s.profit_factor, 2)} />
        <Stat label="Max drawdown" value={<span className="text-down">{num(s.max_drawdown_pct, 1)}%</span>} sub={`${rs(s.max_drawdown)} on ₹${num(s.capital, 0)} capital`} /><Stat label="Average hold" value={hrs(s.avg_hold_hours)} />
        <Stat label="Charges + spread" value={rs(s.charges)} sub={`${num(s.charges / Math.max(s.gross_pnl, 1) * 100, 0)}% of gross`} />
      </div>
      <p className="mb-4 text-xs text-mut">{res.instrument}, {res.lots} lot(s) ({num(res.units, 0)} × price per 10 g = ₹ per point), data {ist(res.first).slice(0, 10)} to {ist(res.last).slice(0, 10)}, {res.seconds}s. With several strategies ticked each keeps its own position, so up to one position per strategy can be open at once.</p>
      <FlowReport f={res.flow} />
      <Panel className="mb-6" title="Equity (₹, cumulative net P&L)"><LineBox data={res.equity} x="t" y="v" name="Net P&L" zero /></Panel>
      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Panel title="By strategy"><Table rows={res.by_strategy} cols={grpCols('strategy')} /></Panel>
        <Panel title="By side"><Table rows={res.by_side} cols={grpCols('side')} /></Panel>
      </div>
      <Panel className="mb-6" title="By month (exit month)"><Table rows={res.by_month} cols={grpCols('month')} /></Panel>
      <Panel className="mb-6" title="15m price with entries (▲ long, ▼ short), stops (·) and exits (×)" right={<select className="inp !w-auto" value={sel} onChange={e => setSel(e.target.value)}><option value="">All strategies</option>{['S2', 'S5', 'S6'].map(k => <option key={k}>{k}</option>)}</select>}>
        {chart && <div className="h-96"><ResponsiveContainer><ComposedChart margin={{ left: 10, right: 10 }}>
          <CartesianGrid stroke="#1f2940" /><XAxis dataKey="x" type="number" domain={['dataMin', 'dataMax']} scale="time" tickFormatter={v => ist(new Date(v).toISOString()).slice(0, 10)} {...ax} />
          <YAxis dataKey="y" domain={['auto', 'auto']} tickFormatter={v => num(v, 0)} {...ax} />
          <Tooltip {...tip} labelFormatter={v => ist(new Date(+v).toISOString())} formatter={(v: Any) => num(v, 0)} />
          <Line data={chart.px} dataKey="c" name="Close" stroke="#64748b" dot={false} strokeWidth={1} isAnimationActive={false} />
          <Scatter data={chart.up} dataKey="y" name="Long entry" fill="#22c55e" shape="triangle" isAnimationActive={false} />
          <Scatter data={chart.dn} dataKey="y" name="Short entry" fill="#ef4444" shape="triangle" isAnimationActive={false} />
          <Scatter data={chart.stp} dataKey="y" name="Stop" fill="#f59e0b" shape="circle" isAnimationActive={false} />
          <Scatter data={chart.ext} dataKey="y" name="Exit" fill="#e2e8f0" shape="cross" isAnimationActive={false} />
        </ComposedChart></ResponsiveContainer></div>}
      </Panel>
      <Panel title={`Trades (${shown.length})`} right={<button className="btn" onClick={() => csv(`s15_${res.instrument}_trades.csv`, shown)}>CSV</button>}>
        <Table rows={shown} cols={[
          { h: 'Strategy', f: r => r.strategy }, { h: 'Side', f: r => <span className={r.side === 'Long' ? 'text-up' : 'text-down'}>{r.side}</span> },
          { h: 'Entry (IST)', f: r => ist(r.entry_time) }, { h: 'Exit (IST)', f: r => ist(r.exit_time) },
          { h: 'Entry', num: true, f: r => num(r.entry, 0) }, { h: 'Exit', num: true, f: r => num(r.exit, 0) }, { h: 'Stop dist', num: true, f: r => num(r.stop_dist, 0) },
          { h: 'Lots', num: true, f: r => r.lots }, { h: 'R (net)', num: true, f: r => <span className={tone(r.R_net)}>{num(r.R_net, 2)}</span> },
          { h: 'Gross', num: true, f: r => rs(r.gross_pnl) }, { h: 'Charges', num: true, f: r => rs(r.charges) },
          { h: 'Net', num: true, f: r => <span className={tone(r.net_pnl)}>{rs(r.net_pnl)}</span> }, { h: 'Exit reason', f: r => r.exit_reason }, ...(res.flow ? [{ h: 'Order flow', f: (r: Any) => <Points r={r} /> }] : []), { h: 'Bars', num: true, f: r => r.bars }]} />
      </Panel>
    </>}
  </>
}
