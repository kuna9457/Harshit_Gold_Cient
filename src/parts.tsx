import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useState } from 'react'
import { Any, api, day, num, rs, tone, ist } from './lib'
import { Col, Confirm, Panel, Stat, Table, Tag } from './ui'
export const tip = { contentStyle: { background: '#111726', border: '1px solid #1f2940' } }
const ax = { stroke: '#8a97b0', fontSize: 11 }
const grid = <CartesianGrid stroke="#1f2940" vertical={false} />

export const LineBox = ({ data, x, y, name, h = 'h-60', color = '#3b82f6', zero = false, step = false, domain }: Any) =>
  <div className={h}><ResponsiveContainer><LineChart data={data}>{grid}<XAxis dataKey={x} {...ax} minTickGap={60} /><YAxis {...ax} width={72} domain={domain || ['auto', 'auto']} tickFormatter={v => num(v, 0)} />
    {zero && <ReferenceLine y={0} stroke="#8a97b0" />}<Tooltip {...tip} formatter={(v: Any) => [num(v), name]} />
    <Line dataKey={y} name={name} stroke={color} dot={false} type={step ? 'stepAfter' : 'linear'} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>

export const AreaBox = ({ data, x, y, name, h = 'h-60', color = '#3b82f6' }: Any) =>
  <div className={h}><ResponsiveContainer><AreaChart data={data}>{grid}<XAxis dataKey={x} {...ax} minTickGap={60} /><YAxis {...ax} width={72} tickFormatter={v => num(v, 0)} /><ReferenceLine y={0} stroke="#8a97b0" />
    <Tooltip {...tip} formatter={(v: Any) => [rs(v), name]} /><Area dataKey={y} name={name} stroke={color} fill={color} fillOpacity={.15} isAnimationActive={false} /></AreaChart></ResponsiveContainer></div>

export const Bars = ({ data, x, y, name, h = 'h-60' }: Any) =>
  <div className={h}><ResponsiveContainer><BarChart data={data}>{grid}<XAxis dataKey={x} {...ax} /><YAxis {...ax} width={72} tickFormatter={v => num(v, 0)} /><Tooltip {...tip} cursor={{ fill: '#182136' }} formatter={(v: Any) => [rs(v), name]} />
    <Bar dataKey={y} name={name} maxBarSize={40} isAnimationActive={false}>{data.map((d: Any, i: number) => <Cell key={i} fill={d[y] >= 0 ? '#22b455' : '#f0525f'} />)}</Bar></BarChart></ResponsiveContainer></div>

/** Daily trades carry a date only; live trades carry the exact time (shown in IST). */
const when = (x: any) => /T(?!00:00:00)/.test(String(x)) ? ist(x, true) : day(x)
export const tradeCols: Col[] = [
  { h: 'Entry', f: t => when(t.entry_date) }, { h: 'Exit', f: t => when(t.exit_date) }, { h: 'Side', f: t => <Tag v={t.side} /> },
  { h: 'Lots', num: true, f: t => num(t.lots ?? t.qty, 0) }, { h: 'Entry price', num: true, f: t => num(t.entry_price, 0) }, { h: 'Exit price', num: true, f: t => num(t.exit_price, 0) },
  { h: 'Days', num: true, f: t => num(t.bars, 0) }, { h: 'Exit reason', f: t => <Tag v={t.exit_reason} /> }, { h: 'Charges', num: true, f: t => rs(t.charges) },
  { h: 'R', num: true, f: t => num(t.r_multiple) }, { h: 'Net P&L', num: true, f: t => <span className={tone(t.net_pnl)}>{rs(t.net_pnl)}</span> }]

const Group = ({ title, rows, label }: Any) => <Panel title={title}><Table rows={rows} empty="—" cols={[{ h: label, f: r => <Tag v={r.key} /> }, { h: 'Trades', num: true, f: r => r.trades }, { h: 'Win %', num: true, f: r => num(r.wins / r.trades * 100, 0) }, { h: 'Net', num: true, f: r => <span className={tone(r.net)}>{rs(r.net)}</span> }, { h: 'Average', num: true, f: r => rs(r.avg) }]} /></Panel>

/** Closed-trade analytics: stats, cumulative P&L and drawdown, per-trade bars, breakdowns. */
export function Analytics({ a }: { a: Any }) {
  const s = a?.stats
  if (!s) return <Panel title="Trade analytics"><p className="py-8 text-center text-mut">No closed trades yet. Analytics appear after the first exit.</p></Panel>
  const t = [...a.trades].reverse().map((r: Any, i: number) => ({ ...r, n: i + 1 }))
  return <>
    <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <Stat label="Net P&L (closed)" value={rs(s.net)} cls={tone(s.net)} sub={`charges ${rs(s.charges)}`} />
      <Stat label="Win rate" value={num(s.win_rate, 0) + '%'} sub={`${s.wins} won · ${s.losses} lost`} />
      <Stat label="Profit factor" value={num(s.profit_factor)} sub="gross wins / gross losses" />
      <Stat label="Average trade" value={rs(s.expectancy)} cls={tone(s.expectancy)} sub={`${num(s.avg_r)} R · holds ${num(s.avg_bars, 1)} days`} />
      <Stat label="Max drawdown" value={rs(s.max_dd)} cls="text-down" sub="on closed trades" />
      <Stat label="Streak" value={`${Math.abs(s.streak)} ${s.streak > 0 ? 'win' : 'loss'}${Math.abs(s.streak) === 1 ? '' : 'es'}`} cls={tone(s.streak)} sub={`best ${rs(s.best)} · worst ${rs(s.worst)}`} />
    </div>
    <div className="mb-6 grid gap-6 xl:grid-cols-2">
      <Panel title="Cumulative realised P&L"><AreaBox data={t} x="n" y="cumulative" name="Cumulative" /></Panel>
      <Panel title="P&L of each trade"><Bars data={t} x="n" y="net_pnl" name="Net P&L" /></Panel>
    </div>
    <div className="mb-6 grid gap-6 xl:grid-cols-3"><Group title="By exit reason" rows={a.by_reason} label="Reason" /><Group title="By side" rows={a.by_side} label="Side" /><Group title="By month" rows={a.by_month} label="Month" /></div>
  </>
}

/** Close the open paper position by hand, at the latest price. */
export function CloseButton({ p, onDone }: { p: Any; onDone?: () => void }) {
  const [dlg, setDlg] = useState(false)
  return <>
    <button className="btn btn-red" onClick={() => setDlg(true)}>Close position</button>
    {dlg && <Confirm red title="Close the position now" text={<>Closes the {String(p.side).toLowerCase()} of {p.lots} lot(s) at the latest price{p.pnl !== undefined ? <>, unrealised {rs(p.pnl)}</> : null}. The bot will not re-enter on this same signal.</>}
      onClose={() => setDlg(false)} onYes={async () => { await api('/position/close', 'POST'); onDone?.() }} />}
  </>
}
