import { useState } from 'react'
import { Any, csv, num, usePoll } from '../lib'
import { Err, Head, Panel, Table, Tag } from '../ui'
import { LineBox } from '../parts'

const KINDS: Any = { activity: 'Activity', checks: 'Checklists', signals: 'Signals', trades: 'Trades', positions: 'Open position (each minute)', ticks: 'Ticks' }
const HIDE = ['session', 'gates', 'factors']
const show = (v: Any) => v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : typeof v === 'number' ? num(v, Math.abs(v) >= 100 ? 0 : 2) : String(v)

/** Everything the bot recorded (MongoDB), newest first. */
export default function Records() {
  const [kind, setKind] = useState('activity'), [n, setN] = useState('300'), [only, setOnly] = useState(false), [q, setQ] = useState('')
  const { data, err } = usePoll(`/records/${kind}?limit=${n}&session_only=${only}`, kind === 'ticks' ? 3000 : 8000)
  const rows = (data?.rows || []).filter((r: Any) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))
  const keys = rows.length ? [...new Set<string>(rows.slice(0, 50).flatMap((r: Any) => Object.keys(r)))].filter(k => !HIDE.includes(k)) : []
  const chart = kind === 'positions' && rows.length > 1 ? [...rows].reverse().map((r: Any) => ({ t: String(r.time_ist).slice(5, 16).replace('T', ' '), v: r.pnl })) : null
  return <><Head title="Activity Logs" sub={<>Stored in <b className="text-white">{data?.storage || '…'}</b>{data?.counts && ' · ' + Object.entries(data.counts).map(([k, v]: Any) => `${k} ${num(v, 0)}`).join(' · ')}</>}>
    <input className="inp !w-44" placeholder="Filter text" value={q} onChange={e => setQ(e.target.value)} />
    <select className="inp !w-auto" value={kind} onChange={e => setKind(e.target.value)}>{Object.entries(KINDS).map(([k, t]: Any) => <option key={k} value={k}>{t}</option>)}</select>
    <select className="inp !w-auto" value={n} onChange={e => setN(e.target.value)}>{['100', '300', '1000', '5000'].map(x => <option key={x} value={x}>{x} rows</option>)}</select>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} />Running session only</label>
    <button className="btn" onClick={() => csv(`${kind}.csv`, rows)}>CSV</button></Head>
    <Err m={err || data?.error} />
    {kind === 'ticks' && data?.storage !== 'MongoDB' && <Err m="Ticks are recorded only when MongoDB is connected." />}
    {chart && <Panel className="mb-6" title="Open position P&L"><LineBox data={chart} x="t" y="v" name="P&L" zero /></Panel>}
    <Panel title={`${KINDS[kind]} (${rows.length}, newest first)`}><Table rows={rows} empty="Nothing recorded yet"
      cols={keys.map(k => ({ h: k === 'time_ist' ? 'Time (IST)' : k.replace(/_/g, ' '), num: typeof rows[0]?.[k] === 'number', f: (r: Any) => k === 'time_ist' ? String(r[k]).slice(0, 19).replace('T', ' ') : k === 'level' ? <Tag v={r[k]} /> : k === 'side' || k === 'status' ? <Tag v={r[k]} /> : <span className={`block max-w-md truncate ${r.level === 'error' && k === 'event' ? 'text-down' : ''}`} title={show(r[k])}>{show(r[k])}</span> }))}
      detail={r => <pre className="max-h-96 overflow-auto text-xs text-slate-300">{JSON.stringify(r, null, 1)}</pre>} /></Panel></>
}
