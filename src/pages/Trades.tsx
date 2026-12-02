import { useMemo, useState } from 'react'
import { Any, csv, day, ist, num, rs, tone, usePoll } from '../lib'
import { Err, Head, Panel, Table, Tag } from '../ui'
import { Analytics, tradeCols } from '../parts'

export default function Trades() {
  const [scope, setScope] = useState('all'), [from, setFrom] = useState(''), [to, setTo] = useState('')
  const an = usePoll(`/analytics?scope=${scope}`, 20000), rec = usePoll('/records/trades?limit=2000', 20000)
  const rows = useMemo(() => (an.data?.trades || []).filter((t: Any) => (!from || day(t.exit_date) >= from) && (!to || day(t.exit_date) <= to)), [an.data, from, to])
  const open = (rec.data?.rows || []).filter((t: Any) => t.status === 'open')
  return <><Head title="Trade History" sub="Every paper trade, stored in MongoDB">
    <select className="inp !w-auto" value={scope} onChange={e => setScope(e.target.value)}><option value="all">All sessions</option><option value="session">Running session</option></select>
    <input type="date" aria-label="From" className="inp !w-auto" value={from} onChange={e => setFrom(e.target.value)} /><input type="date" aria-label="To" className="inp !w-auto" value={to} onChange={e => setTo(e.target.value)} />
    <button className="btn" onClick={() => csv('trades.csv', rows)}>CSV</button></Head>
    <Err m={an.err || rec.err} />
    {open.length > 0 && <Panel className="mb-6" title="Open now"><Table rows={open} cols={[{ h: 'Since', f: t => day(t.entry_date) }, { h: 'Contract', f: t => t.underlying }, { h: 'Side', f: t => <Tag v={t.side} /> }, { h: 'Lots', num: true, f: t => num(t.lots, 0) }, { h: 'Entry', num: true, f: t => num(t.entry_price, 0) }, { h: 'Stop', num: true, f: t => num(t.stop, 0) }, { h: 'Target', num: true, f: t => num(t.target, 0) }, { h: 'Updated (IST)', f: t => ist(t.updated) }]} /></Panel>}
    <Analytics a={an.data} />
    <Panel title={`Closed trades (${rows.length})`} right={rows.length > 0 && <span className={tone(rows.reduce((a: number, t: Any) => a + (t.net_pnl || 0), 0))}>{rs(rows.reduce((a: number, t: Any) => a + (t.net_pnl || 0), 0))}</span>}>
      <Table rows={rows} cols={tradeCols} empty="No closed trades" detail={t => <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">{[['Gross P&L', rs(t.gross_pnl)], ['Charges', rs(t.charges)], ['Cumulative', rs(t.cumulative)], ['Drawdown', rs(t.drawdown)], ['Quantity (x 10 g)', num(t.qty, 0)], ['Session', t.session ? ist(t.session) : 'running']].map(([k, v]) => <div key={k}><div className="text-mut">{k}</div><div className="font-mono">{v}</div></div>)}</div>} /></Panel></>
}
