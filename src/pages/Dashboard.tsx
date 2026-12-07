import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Any, ago, csv, ist, num, pct, rs, tone, useAges, useOver, usePoll } from '../lib'
import { Err, Head, Panel, Stat, Table, Tag } from '../ui'
import { Analytics, CloseButton, LineBox, tradeCols } from '../parts'

export default function Dashboard() {
  const { data: d, err, reload } = useOver(), a = useAges()
  const [scope, setScope] = useState('session'), an = usePoll(`/analytics?scope=${scope}`, 15000)
  const act = usePoll('/records/activity?limit=12', 10000)
  if (!d) return <><Err m={err} /><p className="text-mut">Loading…</p></>
  const s = d.session, m = d.money, p = d.position
  const eq = (an.data?.equity || []).map(([t, v]: Any) => ({ t: String(t).slice(0, 10), v }))
  return <>
    <Head title="Dashboard" sub={s ? <>'{s.strategy}' on MCX {s.underlying} since {ist(s.started)} IST · capital {rs(s.capital)}{s.fixed_lots ? ` · ${s.fixed_lots} lot(s) a trade` : ''}</> : 'No live session running'}>
      <select className="inp !w-auto" value={scope} onChange={e => setScope(e.target.value)}><option value="session">This session</option><option value="all">All recorded sessions</option></select>
      {s ? <Link className="btn btn-blue" to="/live">Open live view</Link> : <Link className="btn btn-blue" to="/strategy">Start a session</Link>}
    </Head>
    <Err m={err || an.err} />
    {!d.token?.ok && <Err m={`Upstox: ${d.token?.text || 'not connected'}. Open the Broker page to add your token.`} />}
    {s && d.trader?.error && <Err m={`Trader: ${d.trader.error}`} />}
    {s && m && <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <Stat label="Total P&L" value={rs(m.total)} cls={tone(m.total)} sub={pct(m.total_pct) + ' of capital'} />
      <Stat label="Today" value={rs(m.today)} cls={tone(m.today)} sub="equity change since yesterday" />
      <Stat label="Realised" value={rs(m.realised)} cls={tone(m.realised)} sub={`${m.closed} closed trade(s)`} />
      <Stat label="Unrealised" value={p ? rs(m.unrealised) : '—'} cls={tone(m.unrealised)} sub={p ? `${p.side} ${p.lots} lot(s) @ ${num(p.entry, 0)}` : 'flat'} />
      <Stat label="Paper equity" value={rs(m.equity)} sub={`start ${rs(m.capital)}`} />
      <Stat label="Live price" value={num(m.price, 0)} sub={a.tick !== null ? `tick ${ago(a.tick)}` : d.feed?.connected ? 'waiting for ticks' : 'feed down'} />
    </div>}
    {s && <Panel className="mb-6" title="Next action" right={<span className="flex items-center gap-3">{d.trader?.last && <>last: {d.trader.last.split(' (')[0]} · {ist(d.trader.last_at, true)}</>}{p && <CloseButton p={{ ...p, pnl: m?.unrealised }} onDone={reload} />}</span>}><p className="text-sm">{d.next || 'The trader is doing its first calculation…'}</p></Panel>}
    <Analytics a={an.data} />
    {eq.length > 1 && <Panel className="mb-6" title="Paper equity since the session started (daily)"><LineBox data={eq} x="t" y="v" name="Equity" /></Panel>}
    <div className="mb-6 grid gap-6 xl:grid-cols-[3fr_2fr]">
      <Panel title={`Closed trades (${an.data?.trades?.length || 0})`} right={<button className="btn" onClick={() => csv('trades.csv', an.data?.trades || [])}>CSV</button>}><Table rows={(an.data?.trades || []).slice(0, 15)} cols={tradeCols} empty="No closed trades yet" /></Panel>
      <Panel title="Latest activity" right={<Link to="/records" className="text-acc">All logs →</Link>}><Table rows={act.data?.rows || []} empty="Nothing recorded yet" cols={[{ h: 'Time (IST)', f: r => String(r.time_ist).slice(5, 16).replace('T', ' ') }, { h: 'Event', f: r => <span className={r.level === 'error' ? 'text-down' : r.level === 'warning' ? 'text-amb' : ''}>{r.event}</span> }, { h: 'Detail', f: r => <span className="block max-w-xs truncate text-mut" title={r.reason || r.error || ''}>{r.reason || r.error || ''}</span> }]} /></Panel>
    </div>
    {an.data?.scope === 'all' && scope === 'session' && s && <p className="text-sm text-mut">The running session has no closed trades yet, so these figures cover all recorded sessions.</p>}
    {!s && <Panel title="Start trading"><p className="text-sm text-mut">Pick saved settings, the contract and the size on the <Link className="text-acc" to="/strategy">Strategy & Session</Link> page. <Tag v="paper" /> No real orders are placed.</p></Panel>}
  </>
}
