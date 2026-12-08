import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { Square } from 'lucide-react'
import { Any, ago, api, ist, num, pct, rs, tone, useAges, usePoll } from '../lib'
import { Confirm, Err, Head, Panel, Stat, Table, Tag } from '../ui'
import { CloseButton, tip } from '../parts'

const ax = { stroke: '#8a97b0', fontSize: 11 }
const light = (l: string) => <span className="text-base">{l}</span>

export default function Live() {
  const [win, setWin] = useState('300'), { data: d, err, reload } = usePoll(`/live?seconds=${win}`, 1000), a = useAges(), [dlg, setDlg] = useState(false)
  if (!d) return <><Err m={err} /><p className="text-mut">Loading…</p></>
  const s = d.session, f = d.feed || {}, m = d.money, p = d.position, c = d.checklist
  if (!s) return <><Head title="Live" sub="No session running" /><Panel><p className="py-8 text-center text-mut">Start a session on the <Link className="text-acc" to="/strategy">Strategy & Session</Link> page.</p></Panel></>
  const ticks = (d.ticks?.ltp || []).map(([t, v]: Any) => ({ t: t.slice(11, 19), ltp: v }))
  const bars = (d.bars || []).map((b: Any) => ({ ...b, d: String(b.t).slice(0, 10) }))
  const marks = (d.marks || []).flatMap((x: Any) => [{ d: String(x.entry_date).slice(0, 10), e: x.entry_price }, ...(x.exit_reason !== 'End of test' ? [{ d: String(x.exit_date).slice(0, 10), x: x.exit_price }] : [])])
  const daily = bars.map((b: Any) => ({ ...b, ...Object.assign({}, ...marks.filter((k: Any) => k.d === b.d)) }))
  return <>
    <Head title="Live" sub={<>'{s.strategy}' · MCX {s.underlying} ({f.contract || '…'}) · since {ist(s.started)} IST · paper{s.upstox_auto ? ' · Upstox auto' : ''}</>}>
      <select className="inp !w-auto" value={win} onChange={e => setWin(e.target.value)}>{[['300', 'Ticks: 5 min'], ['900', '15 min'], ['3600', '1 hour']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      <button className="btn btn-red" onClick={() => setDlg(true)}><Square size={16} />Stop session</button>
    </Head>
    <Err m={err} />
    {!f.connected && <Err m={`Upstox websocket not connected: ${f.error || 'connecting…'} (${f.reconnects} reconnects)`} />}
    {d.trader?.error && <Err m={`Trader: ${d.trader.error}`} />}
    {d.late_days?.length > 0 && <Err m={`Signals that arrived after the MCX open were used one day later: ${d.late_days.map((x: string) => x.slice(0, 10)).join(', ')}`} />}
    <div role="status" className={`mb-4 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border px-4 py-2 text-sm ${a.ok ? 'border-green-900 bg-green-950/40' : a.live ? 'border-red-900 bg-red-950/50' : 'border-line bg-panel'}`}>
      <b className={a.ok ? 'text-up' : a.live ? 'text-down' : 'text-mut'}>{a.ok ? '📡 LIVE' : a.live ? '⚠ NO FRESH TICKS' : d.market_open ? 'Connecting' : 'MCX closed (09:00–23:30 IST, weekdays)'}</b>
      <span className="text-mut">Tick <b className="text-white">{ago(a.tick)}</b></span><span className="text-mut">Last trade <b className="text-white">{ago(a.trade)}</b></span>
      <span className="text-mut">Feed delay <b className="text-white">{f.latency_ms != null ? num(Math.max(f.latency_ms, 0), 0) + ' ms' : '—'}</b></span>
      <span className="text-mut">Ticks/s <b className="text-white">{num(f.rate, 1)}</b></span><span className="text-mut">Messages <b className="text-white">{num(f.messages, 0)}</b></span>
      <span className="text-mut">Exchange <b className="text-white">{f.market || '—'}</b></span>
    </div>
    <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <Stat label="Last traded price" value={num(f.ltp, 0)} sub={f.ltt ? `${num(f.ltq, 0)} lot(s) at ${ist(f.ltt, true).slice(11)}` : ''} />
      <Stat label="Bid / Ask" value={f.bid ? `${num(f.bid, 0)} / ${num(f.ask, 0)}` : '—'} sub={f.bid ? `spread ${num(f.ask - f.bid, 0)}${f.slippage_1lot_bps != null ? ` · depth slip ${num(f.slippage_1lot_bps, 2)} bp` : ''}` : ''} />
      <Stat label="Day" value={f.day ? `${num(f.day.low, 0)} – ${num(f.day.high, 0)}` : '—'} sub={f.day ? `open ${num(f.day.open, 0)} · vol ${num(f.day.volume, 0)}` : ''} />
      <Stat label="Total P&L" value={m ? rs(m.total) : '—'} cls={tone(m?.total)} sub={m ? pct(m.total_pct) : ''} />
      <Stat label="Today" value={m ? rs(m.today) : '—'} cls={tone(m?.today)} />
      <Stat label="Paper equity" value={m ? rs(m.equity) : '—'} sub={m ? `realised ${rs(m.realised)}` : ''} />
    </div>
    {d.signal && <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
      <Stat label="Live score" value={num(d.signal.score, 3)} cls={tone(d.signal.score)} sub={d.signal.why} />
      <Stat label="Signal" value={d.signal.side > 0 ? 'BUY' : d.signal.side < 0 ? 'SELL' : 'NONE'} cls={d.signal.side > 0 ? 'text-up' : d.signal.side < 0 ? 'text-down' : ''} sub={d.signal.pending ? `punching in ${num(d.signal.pending.seconds_left, 0)} s` : d.signal.blocks?.join(', ') || ''} />
      <Stat label="Entries today" value={`${d.signal.entries_today} / ${d.signal.rules.max_entries_per_day}`} sub={`holds ${d.signal.rules.confirm_seconds} s · gap ${d.signal.rules.reentry_minutes} min`} />
      <Stat label="ATR / volume expanding" value={`${d.signal.atr_expanding ? 'yes' : 'no'} / ${d.signal.vol_expanding ? 'yes' : 'no'}`} sub={`ATR ${num(d.signal.atr, 0)} · end of day data ${String(d.signal.signal_day).slice(0, 10)}`} />
    </div>}
    <Panel className="mb-6" title="Next action"><p className="text-sm">{d.next || 'The trader is doing its first calculation…'}</p></Panel>
    <div className="mb-6 grid gap-6 xl:grid-cols-[3fr_2fr]">
      <Panel title="Every tick (IST)" right={`${ticks.length} points`}>{ticks.length > 1 ? <div className="h-64"><ResponsiveContainer><ComposedChart data={ticks}><CartesianGrid stroke="#1f2940" vertical={false} /><XAxis dataKey="t" {...ax} minTickGap={60} /><YAxis {...ax} width={72} domain={['auto', 'auto']} tickFormatter={v => num(v, 0)} /><Tooltip {...tip} formatter={(v: Any) => [num(v, 0), 'LTP']} />
        {p?.stop && <ReferenceLine y={p.stop} stroke="#f0525f" strokeDasharray="4 3" />}{p?.target && <ReferenceLine y={p.target} stroke="#22b455" strokeDasharray="4 3" />}
        <Line dataKey="ltp" stroke="#3b82f6" dot={false} type="stepAfter" isAnimationActive={false} /></ComposedChart></ResponsiveContainer></div> : <p className="py-20 text-center text-mut">Waiting for ticks…</p>}</Panel>
      <Panel title="Trade tape"><Table rows={d.tape || []} empty="No trades yet" cols={[{ h: 'Time', f: r => String(r.time).slice(11, 19) }, { h: 'Price', num: true, f: r => num(r.price, 0) }, { h: 'Lots', num: true, f: r => num(r.lots, 0) }, { h: 'Side', f: r => <Tag v={r.side} /> }]} /></Panel>
    </div>
    <Panel className="mb-6" title={p ? <>Open position <Tag v={p.side} /></> : 'Open position'} right={p && <CloseButton p={p} onDone={reload} />}>{!p ? <p className="py-4 text-center text-mut">Flat: no open position.</p> : <div className="grid gap-6 xl:grid-cols-[2fr_3fr]">
      <Table rows={p.rows} cols={[{ h: 'Item', f: r => <span className="text-mut">{r[0]}</span> }, { h: 'Value', f: r => <span className="whitespace-normal">{r[1]}</span> }]} />
      <div className="min-w-0"><div className="mb-4 grid grid-cols-3 gap-4"><Stat label="Unrealised" value={rs(p.pnl)} cls={tone(p.pnl)} sub={`${num(p.r)} R`} /><Stat label="To stop" value={p.stop ? num(Math.abs(m.price - p.stop), 0) : 'off'} sub={p.stop ? `at ${num(p.stop, 0)}` : ''} /><Stat label="To target" value={p.target ? num(Math.abs(p.target - m.price), 0) : 'off'} sub={p.target ? `at ${num(p.target, 0)}` : ''} /></div>
        <Ladder p={p} px={m.price} /></div></div>}</Panel>
    {d.signal && <Panel className="mb-6" title={`Paper trades punched (${d.trade_log?.length || 0})`} right="newest first · times in IST"><Table rows={d.trade_log || []} empty="No closed trades yet; an open one is shown above" cols={[
      { h: 'Entry', f: r => ist(r.entry_date) }, { h: 'Exit', f: r => ist(r.exit_date) }, { h: 'Side', f: r => <Tag v={r.side} /> }, { h: 'Lots', num: true, f: r => num(r.lots, 0) },
      { h: 'Entry price', num: true, f: r => num(r.entry_price, 0) }, { h: 'Exit price', num: true, f: r => num(r.exit_price, 0) }, { h: 'Stop', num: true, f: r => num(r.stop, 0) }, { h: 'Target', num: true, f: r => num(r.target, 0) },
      { h: 'Exit', f: r => <Tag v={r.exit_reason} /> }, { h: 'Charges', num: true, f: r => rs(r.charges) }, { h: 'Net P&L', num: true, f: r => <span className={tone(r.net_pnl)}>{rs(r.net_pnl)}</span> },
      { h: 'Why entered', f: r => <span className="block max-w-xs truncate" title={r.why}>{r.why}</span> }]} /></Panel>}
    {c && <Panel className="mb-6" title="Live checklist: what passes and what blocks" right={<>🟢 passes · 🔴 blocks · ⚪ off · 🟡 updating</>}>
      <p className="mb-4 text-lg font-semibold">{c.verdict.light} {c.verdict.text}</p>
      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <div className="min-w-0"><h3 className="mb-2 text-sm font-semibold">Factors in the {d.signal ? 'live' : 'daily'} score <span className="text-mut">(sum = {num(c.score, 3)})</span></h3><Table rows={c.factors} cols={[{ h: '', f: r => light(r.light) }, { h: 'Factor', f: r => r.Factor }, { h: 'Reading', f: r => r.Reading }, { h: 'Raw', num: true, f: r => num(r['Raw value'], 3) }, { h: 'Z', num: true, f: r => num(r['Z-score']) }, { h: 'Signal', num: true, f: r => num(r['Signal (-1..+1)']) }, { h: 'Adds', num: true, f: r => <span className={tone(r['Adds to score'])}>{num(r['Adds to score'], 3)}</span> }]} /></div>
        <div className="min-w-0"><h3 className="mb-2 text-sm font-semibold">Gates, filters and exits</h3><Table rows={c.gates} cols={[{ h: '', f: r => light(r.light) }, { h: 'Stage', f: r => <span className="text-mut">{r.Stage}</span> }, { h: 'Check', f: r => r.Check }, { h: 'Now', f: r => <span className="block max-w-xs truncate" title={r.Now}>{r.Now}</span> }, { h: 'Needed', f: r => <span className="text-mut">{r.Needed}</span> }]} /></div>
      </div></Panel>}
    <Panel className="mb-6" title={`MCX ${s.underlying} daily, last 90 days`} right="▲ entry · ▼ exit · dashed = stop / target">{daily.length > 1 ? <div className="h-72"><ResponsiveContainer><ComposedChart data={daily}><CartesianGrid stroke="#1f2940" vertical={false} /><XAxis dataKey="d" {...ax} minTickGap={50} /><YAxis {...ax} width={72} domain={['auto', 'auto']} tickFormatter={v => num(v, 0)} /><Tooltip {...tip} formatter={(v: Any, n: Any) => [num(v, 0), n]} />
      {d.stop && <ReferenceLine y={d.stop} stroke="#f0525f" strokeDasharray="4 3" />}{d.target && <ReferenceLine y={d.target} stroke="#22b455" strokeDasharray="4 3" />}
      <Line dataKey="c" name="Close" stroke="#3b82f6" dot={false} isAnimationActive={false} /><Line dataKey="h" name="High" stroke="#2a3654" dot={false} isAnimationActive={false} /><Line dataKey="l" name="Low" stroke="#2a3654" dot={false} isAnimationActive={false} />
      <Scatter dataKey="e" name="Entry" fill="#22b455" shape="triangle" isAnimationActive={false} /><Scatter dataKey="x" name="Exit" fill="#f0525f" shape="diamond" isAnimationActive={false} /></ComposedChart></ResponsiveContainer></div> : <p className="py-16 text-center text-mut">No bars yet</p>}</Panel>
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Trader actions (this run)" right={`${num(d.trader?.ticks, 0)} ticks checked · ${d.trader?.recalcs} recalculations`}><Table rows={d.trader?.log || []} empty="No actions yet" cols={[{ h: 'Time (IST)', f: r => String(r.time).slice(11, 19) }, { h: 'Why', f: r => r.reason }, { h: 'Price', num: true, f: r => num(r.price, 0) }]} /></Panel>
      <Panel title="Daily signal data"><div className="space-y-2 text-sm">{d.data && <><p>Up to <b>{String(d.data.last_day).slice(0, 10)}</b> · downloaded {ist(d.data.fetched)} IST {d.data.updating && <Tag v="updating" />} {d.data.stale && !d.data.updating && <Tag v="FAILED" />}</p>{d.data.error && <Err m={d.data.error} />}</>}
        <p className="text-mut">Each day's signal is ready after the COMEX close (about 03:30 IST) and acted on at the 09:00 IST MCX open. Stops and targets are checked on every tick. Everything here is recorded in <Link className="text-acc" to="/records">Activity Logs</Link>.</p></div></Panel>
    </div>
    {dlg && <Confirm red title="Stop the session" word="STOP" text="The paper session ends. Its trades and records stay saved." onClose={() => setDlg(false)} onYes={async () => { await api('/session/stop', 'POST'); reload() }} />}
  </>
}

/** Stop, worst, entry, best, target and the live price, in price order, with a bar showing where the price sits. */
function Ladder({ p, px }: Any) {
  const pts = [['Stop', p.stop, '#f0525f'], ['Worst', p.worst, '#f5a524'], ['Entry', p.entry, '#8a97b0'], ['Best', p.best, '#22b455'], ['Target', p.target, '#22b455'], ['Live', px, '#3b82f6']].filter(x => x[1]).sort((a: Any, b: Any) => a[1] - b[1])
  const lo = pts[0][1] as number, hi = pts[pts.length - 1][1] as number, w = hi - lo || 1
  return <div><div className="relative mx-2 my-5 h-2 rounded bg-line">{pts.map(([n, v, c]) => <i key={n as string} title={`${n} ${num(v, 0)}`} className={`absolute -top-1 h-4 -translate-x-1/2 rounded ${n === 'Live' ? 'w-2.5 ring-2 ring-white' : 'w-1'}`} style={{ left: `${((v as number) - lo) / w * 100}%`, background: c as string }} />)}</div>
    <div className="grid grid-cols-3 gap-2 text-xs md:grid-cols-6">{pts.map(([n, v, c]) => <div key={n as string} className="rounded border border-line px-2 py-1"><div style={{ color: c as string }} className="font-semibold">{n}</div><div className="font-mono">{num(v, 0)}</div></div>)}</div></div>
}
