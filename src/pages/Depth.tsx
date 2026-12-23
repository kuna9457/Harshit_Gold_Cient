import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Any, csv, num, tone, usePoll } from '../lib'
import { Err, Head, Panel, Stat, Table } from '../ui'

const UP = '#22c55e', DOWN = '#ef4444', BLUE = '#60a5fa', AMB = '#f59e0b'
const WIN: Any[] = [[10, '10 seconds'], [60, '1 minute'], [300, '5 minutes']]
const State = ({ v }: Any) => v ? <span className={`rounded px-2 py-0.5 text-xs font-semibold ${v === 'VACUUM' ? 'bg-amber-950 text-amber-300' : 'bg-blue-950 text-blue-300'}`}>{v === 'VACUUM' ? 'Vacuum' : 'Absorption'}</span> : <span className="text-mut">normal</span>

function Chart({ title, note, rows, keys, bar, zero }: { title: string; note: string; rows: Any[]; keys: [string, string, string][]; bar?: boolean; zero?: boolean }) {
  const axes = <><CartesianGrid stroke="#1e293b" vertical={false} /><XAxis dataKey="t" tick={{ fill: '#94a3b8', fontSize: 11 }} minTickGap={50} />
    <YAxis domain={['auto', 'auto']} width={64} tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v: number) => num(v, Math.abs(v) < 10 ? 1 : 0)} />
    <Tooltip contentStyle={{ background: '#0c111d', border: '1px solid #1e293b' }} formatter={(v: Any) => num(v, 2)} />{zero && <ReferenceLine y={0} stroke="#475569" />}</>
  return <Panel title={title}><p className="mb-2 text-xs text-mut">{note}</p><div className="h-52"><ResponsiveContainer>
    {bar ? <BarChart data={rows}>{axes}{keys.map(([k, n, c]) => <Bar key={k} dataKey={k} name={n} fill={c} isAnimationActive={false} />)}</BarChart>
      : <LineChart data={rows}>{axes}{keys.map(([k, n, c]) => <Line key={k} dataKey={k} name={n} stroke={c} dot={false} strokeWidth={1.5} isAnimationActive={false} />)}</LineChart>}
  </ResponsiveContainer></div></Panel>
}

function Book({ book }: Any) {
  const top = Math.max(1, ...book.bids.map((x: Any) => x[1]), ...book.asks.map((x: Any) => x[1]))
  const Row = ({ x, c, side }: Any) => <div className="relative flex justify-between px-3 py-1 font-mono text-sm">
    <span className="absolute inset-y-0 right-0" style={{ width: `${100 * x[1] / top}%`, background: c, opacity: .18 }} /><span style={{ color: c }}>{num(x[0], 0)}</span><span>{num(x[1], 0)} <span className="text-mut">{side}</span></span></div>
  return <div>{[...book.asks].reverse().map((x: Any) => <Row key={'a' + x[0]} x={x} c={DOWN} side="sell" />)}
    <div className="my-1 border-t border-line" />{book.bids.map((x: Any) => <Row key={'b' + x[0]} x={x} c={UP} side="buy" />)}</div>
}

function Research() {
  const { data: d, err } = usePoll('/depth/research')
  if (!d?.results) return <><Err m={err} /><p className="text-mut">No research result saved yet.</p></>
  return <>
    <p className="mb-3 text-sm text-mut">{d.days} recorded days, {d.first} to {d.last}. Each signal is taken when its window ends and measured later. A round trip on 1 lot GOLDM costs about {d.cost_points} points, so a signal needs more than that to be traded on its own.</p>
    <Table rows={d.results} cols={[{ h: 'Signal', f: r => r.signal }, { h: 'Window', f: r => r.window }, { h: 'Measured after', f: r => r.after_seconds + 's' }, { h: 'Events', num: true, f: r => num(r.events, 0) },
      { h: 'Average move (points)', num: true, f: r => <span className={tone(r.avg_points)}>{num(r.avg_points, 1)}</span> }, { h: 'Right direction', num: true, f: r => num(r.win_pct, 0) + '%' },
      { h: 'Ordinary windows', num: true, f: r => num(r.ordinary_points, 1) }, { h: 't', num: true, f: r => num(r.t, 1) }, { h: 'Days positive', num: true, f: r => `${r.days_positive}/${r.days}` },
      { h: 'After cost', num: true, f: r => <span className={tone(r.after_cost)}>{num(r.after_cost, 1)}</span> }]} />
    <p className="mt-2 text-xs text-mut">t above about 3 is worth attention here, because {d.tests} combinations were tested and some look good by luck.</p>
  </>
}

/** Order book, liquidity, OFI, delta and Kyle's lambda from the recorded Upstox updates. Research only: it never trades. */
export default function Depth() {
  const [w, setW] = useState(60), [pick, setPick] = useState('live'), [tab, setTab] = useState('flow')
  const isLive = pick === 'live', [dayId, contract] = pick.split('|')
  const ticks = usePoll('/ticks'), lv = usePoll(isLive && tab === 'flow' ? `/depth/live?window=${w}` : null, 3000)
  const dy = usePoll(!isLive && tab === 'flow' ? `/depth/day?day=${dayId}&contract=${encodeURIComponent(contract)}&window=${w}` : null)
  const src = isLive ? lv : dy, d = src.data && (isLive ? 'recording' in src.data : 'five_levels' in src.data) ? src.data : null
  const rows: Any[] = useMemo(() => (d?.windows || []).map((r: Any) => ({ ...r, t: r.time.slice(11, w < 60 ? 19 : 16) })), [d, w])
  const last = rows[rows.length - 1], n = d?.now || {}, age = d?.at_ms ? (Date.now() - d.at_ms) / 1000 : null
  const events = rows.filter(r => r.state).reverse(), has5 = rows.some(r => r.bid_depth != null)
  return <>
    <Head title="Market Depth" sub="Order book, liquidity, order flow imbalance and lambda on MCX GOLDM. For research only: it does not place or block any trade.">
      <select className="inp !w-auto" value={tab} onChange={e => setTab(e.target.value)}><option value="flow">Order flow</option><option value="research">Does it help? (test results)</option></select>
      {tab === 'flow' && <><select className="inp !w-auto" value={pick} onChange={e => setPick(e.target.value)}><option value="live">Live (last hour)</option>
        {(ticks.data?.days || []).filter((x: Any) => x.rows > 1000).map((x: Any) => <option key={x.day + x.contract} value={`${x.day}|${x.contract}`}>{x.day} · {x.contract}</option>)}</select>
      <select className="inp !w-auto" value={w} onChange={e => setW(+e.target.value)}>{WIN.map(([v, t]) => <option key={v} value={v}>{t} windows</option>)}</select></>}
    </Head>
    {tab === 'research' ? <Panel title="Does order flow predict the next move?"><Research /></Panel> : <>
      <Err m={src.err || d?.error} />
      {!d ? <p className="text-mut">Loading…</p> : <>
        {isLive && !d.rows && <Panel className="mb-6"><p className="text-mut">No live updates yet. {d.recording?.on ? 'Recording is on: they appear when the market is open.' : 'Start recording on the Tick Data page.'} Past days can be picked above.</p></Panel>}
        {isLive && !!d.rows && <div className="mb-6 grid gap-6 xl:grid-cols-3">
          <Panel title={`Order book: ${d.contract}`} right={age == null ? '' : age > 30 ? `last update ${num(age / 60, 0)} min ago` : 'live'}><Book book={d.book} />
            {d.levels < 5 && <p className="mt-2 text-xs text-amb">Only {d.levels} level(s) in the last update.</p>}</Panel>
          <Panel title="Right now"><div className="grid grid-cols-2 gap-3 text-sm">
            {[['Last price', num(n.ltp, 0)], ['Spread (points)', num(n.spread, 0)], ['Mid', num(n.mid, 1)], ['Microprice', num(n.micro, 1)], ['Imbalance, best level', num(n.imb, 2)], ['Imbalance, 5 levels', num(n.imb5, 2)],
              ['Buy orders waiting (5 levels)', num(n.bid_depth, 0) + ' lots'], ['Sell orders waiting (5 levels)', num(n.ask_depth, 0) + ' lots']].map(([a, b]) => <div key={a}><div className="text-mut">{a}</div><div className="font-mono font-semibold">{b}</div></div>)}</div></Panel>
          <Panel title="Cost of a market order now"><Table rows={d.sweep} cols={[{ h: 'Order', f: r => <span className={r.side === 'Buy' ? 'text-up' : 'text-down'}>{r.side} {r.lots}</span> }, { h: 'Average fill', num: true, f: r => num(r.average, 0) },
            { h: 'Price pushed', num: true, f: r => r.move == null ? '—' : num(r.move, 0) + ' pts' }, { h: 'Per lot', num: true, f: r => num(r.per_lot, 2) }, { h: 'Filled', num: true, f: r => r.filled < r.lots ? <span className="text-amb">{num(r.filled, 0)} of {r.lots}</span> : 'all' }]} />
            <p className="mt-2 text-xs text-mut">"Filled 12 of 20" means the 5 visible levels hold only 12 lots.</p></Panel>
        </div>}
        {!!rows.length && <>
          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-5">
            <Stat label="Lambda (points per lot)" value={num(last.lam, 2)} sub="last 30 windows" />
            <Stat label="OFI, last window" value={num(last.ofi, 0)} cls={tone(last.ofi)} sub={last.ofi5 == null ? 'best level' : `5 levels: ${num(last.ofi5, 0)}`} />
            <Stat label="Delta, last window" value={num(last.delta, 0)} cls={tone(last.delta)} sub={`volume ${num(last.volume, 0)} lots`} />
            <Stat label="State, last window" value={<State v={last.state} />} sub={last.time.slice(11)} />
            <Stat label="Vacuum / absorption" value={`${events.filter(r => r.state === 'VACUUM').length} / ${events.filter(r => r.state === 'ABSORPTION').length}`} sub="windows shown" />
          </div>
          <div className="mb-6 grid gap-6 xl:grid-cols-2">
            <Chart title="Price" note="Mid price at the end of each window." rows={rows} keys={[['mid', 'Mid', BLUE]]} />
            <Chart title="Lambda" note="Points the price moves per lot of net buying. High = thin book; low = the book absorbs orders." rows={rows} keys={[['lam', 'Lambda', AMB]]} zero />
            <Chart title="Order flow imbalance (OFI)" note="Above 0: buy orders added or sell orders taken. Below 0: the opposite." rows={rows} keys={[['ofi', 'OFI (best level)', BLUE]]} bar zero />
            <Chart title="Cumulative delta" note="Lots bought at market minus lots sold at market, added up." rows={rows} keys={[['cum_delta', 'Cumulative delta', UP]]} zero />
            {has5 ? <Chart title="Liquidity in the 5 levels" note="Average lots waiting on each side." rows={rows} keys={[['bid_depth', 'Buy orders', UP], ['ask_depth', 'Sell orders', DOWN]]} />
              : <Panel title="Liquidity in the 5 levels"><p className="text-mut">This period was recorded with the best level only.</p></Panel>}
            <Chart title="Spread" note="Average gap between best buy and best sell, in points." rows={rows} keys={[['spread', 'Spread', AMB]]} />
          </div>
        </>}
        <Panel title={`Vacuum and absorption windows (${events.length})`} right={<button className="btn" onClick={() => csv('market_depth.csv', rows)}>All windows CSV</button>}>
          <p className="mb-2 text-xs text-mut"><b>Vacuum:</b> big move on small volume. <b>Absorption:</b> small move on big volume. Compared with the 120 windows before it; the first 30 windows of a period are not judged.</p>
          <Table rows={events.slice(0, 200)} empty="None in this period" cols={[{ h: 'Time (IST)', f: r => r.time.slice(5) }, { h: 'State', f: r => <State v={r.state} /> }, { h: 'Price', num: true, f: r => num(r.price, 0) }, { h: 'Move', num: true, f: r => <span className={tone(r.move)}>{num(r.move, 1)}</span> },
            { h: 'Volume', num: true, f: r => num(r.volume, 0) }, { h: 'Delta', num: true, f: r => num(r.delta, 0) }, { h: 'OFI', num: true, f: r => num(r.ofi, 0) }, { h: 'Points per lot traded', num: true, f: r => num(r.impact, 2) }, { h: 'Lambda', num: true, f: r => num(r.lam, 2) }, { h: 'Spread', num: true, f: r => num(r.spread, 0) }]} />
        </Panel>
      </>}
    </>}
  </>
}
