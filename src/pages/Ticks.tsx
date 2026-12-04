import { useState } from 'react'
import { Download, Play, Square } from 'lucide-react'
import { Any, ago, api, download, ist, num, usePoll } from '../lib'
import { Confirm, Err, Head, Panel, Stat, Table, Tag } from '../ui'

const size = (b: number) => b > 1e6 ? num(b / 1e6, 2) + ' MB' : num(b / 1e3, 0) + ' KB'

/** Record the live Upstox feed for later backtests: start, stop, see what is stored, download a day as CSV. */
export default function Ticks() {
  const { data: d, err, reload } = usePoll('/ticks', 5000)
  const [pick, setPick] = useState<string[] | null>(null), [limit, setLimit] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState(''), [dlg, setDlg] = useState(false)
  if (!d) return <><Err m={err} /><p className="text-mut">Loading… (the backend needs the tick recorder update if this stays)</p></>
  const names = pick ?? d.underlyings, lim = limit || String(d.limit_mb)
  const toggle = (u: string) => setPick(names.includes(u) ? names.filter((x: string) => x !== u) : [...names, u])
  const run = async (f: () => Promise<Any>) => { setBad(''); try { await f(); reload() } catch (e: Any) { setBad(e.message) } }
  const get = async (r: Any) => { setBusy(r.day + r.contract); await run(() => download(`/ticks/download?day=${r.day}&contract=${encodeURIComponent(r.contract)}`, `ticks_${r.contract.replace(/ /g, '-')}_${r.day}.csv`)); setBusy('') }
  return <><Head title="Tick Data" sub="Every Upstox feed update, saved for later backtests. Works with or without a trading session.">
    {d.on ? <button className="btn btn-red" onClick={() => setDlg(true)}><Square size={16} />Stop recording</button>
      : <button className="btn btn-blue" disabled={!names.length} onClick={() => run(() => api('/ticks/start', 'POST', { underlyings: names, limit_mb: +lim }))}><Play size={16} />Start recording</button>}
  </Head>
    <Err m={bad || err || d.error} />
    <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
      <Stat label="Recording" value={d.on ? 'ON' : 'OFF'} cls={d.on ? 'text-up' : 'text-mut'} sub={d.on ? d.underlyings.join(', ') : ''} />
      <Stat label="Rows since start / restart" value={num(d.rows_this_run, 0)} sub={`last row ${ago(d.last_row_age)}`} />
      <Stat label="Database used" value={num(d.used_mb, 1) + ' MB'} sub={`recording stops at ${num(d.limit_mb, 0)} MB`} />
      <Stat label="Storage" value={d.storage} sub={d.written_at ? `saved ${ist(d.written_at, true)} IST` : ''} />
    </div>
    <Panel className="mb-6" title="What to record">
      <div className="flex flex-wrap items-end gap-6 text-sm">{d.contracts.map((u: string) => <label key={u} className="flex items-center gap-2"><input type="checkbox" disabled={d.on} checked={names.includes(u)} onChange={() => toggle(u)} />{u}</label>)}
        <label>Stop when the database reaches (MB)<input className="inp mt-1 !w-40" type="number" min={10} disabled={d.on} value={lim} onChange={e => setLimit(e.target.value)} /></label></div>
      <p className="mt-3 text-xs text-mut">Each extra contract adds about the same amount of data again. Stop recording to change these.</p>
      {d.feeds.map((f: Any) => <p key={f.underlying} className="mt-2 text-sm">{f.contract || f.underlying}: <Tag v={f.connected ? 'connected' : 'down'} /> last message {ago(f.age)} {f.error && <span className="text-down">{f.error}</span>}</p>)}
    </Panel>
    <Panel title="Recorded days (IST)"><Table rows={d.days} empty="Nothing recorded yet" cols={[
      { h: 'Day', f: r => r.day }, { h: 'Contract', f: r => r.contract }, { h: 'From', f: r => ist(r.first).slice(11) }, { h: 'To', f: r => ist(r.last).slice(11) },
      { h: 'Rows', num: true, f: r => num(r.rows, 0) }, { h: 'Size', num: true, f: r => size(r.bytes) },
      { h: '', f: r => <button className="btn" disabled={!!busy} onClick={() => get(r)}><Download size={14} />{busy === r.day + r.contract ? 'Preparing…' : 'CSV'}</button> }]} /></Panel>
    {dlg && <Confirm title="Stop tick recording" text="Rows already saved are kept." onClose={() => setDlg(false)} onYes={async () => { await api('/ticks/stop', 'POST'); reload() }} />}
  </>
}
