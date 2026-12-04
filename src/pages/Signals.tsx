import { useState } from 'react'
import { Any, csv, day, ist, num, tone, usePoll } from '../lib'
import { Err, Head, Panel, Table } from '../ui'
import { LineBox } from '../parts'

/** Daily scores as first seen (frozen), with every factor; and the checklist snapshots. */
export default function Signals() {
  const [only, setOnly] = useState(false), q = only ? '&session_only=true' : ''
  const sig = usePoll(`/records/signals?limit=400${q}`, 30000), chk = usePoll(`/records/checks?limit=200${q}`, 15000)
  const rows = sig.data?.rows || [], series = [...rows].reverse().map((r: Any) => ({ d: r.price ? ist(r.first_seen) : day(r.signal_day), s: r.score }))
  const flat = rows.map((r: Any) => ({ signal_day: day(r.signal_day), score: r.score, entry: r.entry_threshold, first_seen_ist: ist(r.first_seen), ...Object.fromEntries(Object.entries(r.factors || {}).map(([k, v]: Any) => [k, v?.signal])) }))
  const th = rows[0]?.entry_threshold
  return <><Head title="Signals" sub="Each daily score as the bot first saw it (never changed afterwards), and every checklist the trader recorded. Click a row for details.">
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={only} onChange={e => setOnly(e.target.checked)} />Running session only</label>
    <button className="btn" onClick={() => csv('signals.csv', flat)}>CSV</button></Head>
    <Err m={sig.err || chk.err} />
    {series.length > 1 && <Panel className="mb-6" title="Daily score" right={th != null && `entry at ${num(th)}`}><LineBox data={series} x="d" y="s" name="Score" zero /></Panel>}
    <Panel className="mb-6" title={`Signals (${rows.length})`}><Table rows={rows} empty="No signals recorded yet" cols={[{ h: 'Signal day', f: r => day(r.signal_day) }, { h: 'Contract', f: r => r.underlying }, { h: 'Score', num: true, f: r => <b className={r.score >= r.entry_threshold ? 'text-up' : 'text-mut'}>{num(r.score, 3)}</b> }, { h: 'Entry at', num: true, f: r => num(r.entry_threshold) }, { h: 'Exit at', num: true, f: r => num(r.exit_threshold) }, { h: 'First seen (IST)', f: r => ist(r.first_seen) }]}
      detail={r => <Table rows={Object.entries(r.factors || {}).map(([k, v]: Any) => ({ k, ...v }))} cols={[{ h: 'Factor', f: x => x.k }, { h: 'In score', f: x => x.used ? '🟢' : '⚪' }, { h: 'Weight', num: true, f: x => x.weight }, { h: 'Raw', num: true, f: x => num(x.raw, 4) }, { h: 'Z', num: true, f: x => num(x.z) }, { h: 'Signal', num: true, f: x => <span className={tone(x.signal)}>{num(x.signal)}</span> }]} />} /></Panel>
    <Panel title={`Checklist snapshots (${chk.data?.rows?.length || 0})`} right="recorded after each recalculation and whenever a light changes"><Table rows={chk.data?.rows || []} empty="None recorded yet" cols={[{ h: 'Time (IST)', f: r => String(r.time_ist).slice(0, 19).replace('T', ' ') }, { h: 'Why', f: r => r.reason }, { h: 'Verdict', f: r => <span>{r.verdict_light} {r.verdict}</span> }, { h: 'Passed', num: true, f: r => <span className="text-up">{r.passed}</span> }, { h: 'Blocked', num: true, f: r => <span className="text-down">{r.blocked}</span> }, { h: 'Price', num: true, f: r => num(r.price, 0) }]}
      detail={r => <Table rows={r.gates || []} cols={[{ h: '', f: g => g.light }, { h: 'Stage', f: g => g.stage }, { h: 'Check', f: g => g.check }, { h: 'Now', f: g => g.now }, { h: 'Needed', f: g => g.needed }]} />} /></Panel></>
}
