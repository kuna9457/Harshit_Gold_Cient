import { useState } from 'react'
import { Check, FlaskConical, Play, X } from 'lucide-react'
import { Any, api, ist, num, usePoll } from '../lib'
import { Err, Head, Ok, Panel, Stat, Table, Tag } from '../ui'

const sev: Any = { alert: 'text-down', warn: 'text-yellow-400', info: 'text-mut', ok: 'text-up' }
const fmt = (v: Any) => typeof v === 'number' ? num(v, Math.abs(v) < 10 ? 3 : 0) : String(v)

/** The AI trader: watches the live bot, reviews trades, researches improvements off-hours. Advice only. */
export default function AiTrader() {
  const { data: d, err, reload } = usePoll('/ai', 30000)
  const [msg, setMsg] = useState(''), [bad, setBad] = useState(''), [busy, setBusy] = useState('')
  if (!d) return <><Err m={err} /><p className="text-mut">Loading…</p></>
  const s = d.status, rep = d.reports?.[0], r = rep?.report
  const run = async (what: string, f: () => Promise<Any>) => { setBusy(what); setBad(''); setMsg(''); try { const x = await f(); setMsg(x?.message || (x?.saved_as ? `Saved as new setting "${x.saved_as}". Pick it in Start Session to paper-test it.` : 'Done')); reload() } catch (e: Any) { setBad(e.message) } setBusy('') }
  return <><Head title="AI Trader" sub="Watches the bot, reviews every trade, tests improvements when the market is closed. It never trades or changes settings.">
    <button className="btn" disabled={!!busy} onClick={() => run('live', () => api('/ai/run', 'POST', { what: 'live' }))}><Play size={16} />{busy === 'live' ? 'Checking…' : 'Check live now'}</button>
    <button className="btn btn-blue" disabled={!!busy || s.research_running} onClick={() => run('research', () => api('/ai/run', 'POST', { what: 'research' }))}><FlaskConical size={16} />{s.research_running ? 'Research running…' : 'Run research now'}</button>
  </Head>
    <Err m={bad || err || s.error} /><Ok m={msg} />
    {!s.configured && <Err m="OPENROUTER_API_KEY is not set in the server .env, so the AI is idle. Backtest research still needs it for the report." />}
    <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
      <Stat label="Status" value={s.on && s.configured ? 'ON' : 'OFF'} cls={s.on && s.configured ? 'text-up' : 'text-mut'} sub={`live check every ${s.live_minutes} min`} />
      <Stat label="Models" value={<span className="text-sm">{s.model_fast}</span>} sub={`reports: ${s.model_deep}`} />
      <Stat label="Spent today" value={`$${num(s.spent_today_usd, 3)}`} sub={`budget $${num(s.budget_usd, 2)} a day`} />
      <Stat label="Last AI call" value={s.last_call ? ist(s.last_call).slice(11) : '—'} sub={s.research_running ? 'research running' : ''} />
    </div>

    <Panel className="mb-6" title={`Latest report ${rep ? '· ' + ist(rep.time) + ' IST' : ''}`}>
      {!rep ? <p className="text-mut">No report yet. One is written each time the market closes.</p> : !r ? <p className="text-down">{rep.error}</p> : <div className="space-y-3 text-sm">
        <p className="text-base font-semibold">{r.headline}</p>
        <p><b>Recommendation:</b> <Tag v={r.recommendation} /></p>
        <p><b>Today:</b> {r.today}</p>
        {!!r.problems?.length && <div><b>Problems found:</b><ul className="ml-5 list-disc">{r.problems.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
        <p><b>Research:</b> {r.research}</p>
        {r.proposal_explained && <p><b>Proposal:</b> {r.proposal_explained}</p>}
        {!!r.next_research?.length && <div><b>Next to investigate:</b><ul className="ml-5 list-disc">{r.next_research.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
      </div>}
    </Panel>

    <Panel className="mb-6" title="Proposals (accepting saves a NEW setting; the running session is not changed)">
      <Table rows={d.proposals} empty="No proposal: the current setting stays." cols={[
        { h: 'Time', f: x => ist(x.time) }, { h: 'Setting', f: x => x.setting }, { h: 'Changes', f: x => Object.entries(x.changes).map(([k, v]) => `${k} = ${fmt(v)}`).join(', ') },
        { h: 'Worst-fold ratio', num: true, f: x => `${num(x.current.worst_ratio, 2)} → ${num(x.proposed.worst_ratio, 2)}` },
        { h: 'Net total', num: true, f: x => `${num(x.current.net_total, 0)} → ${num(x.proposed.net_total, 0)}` },
        { h: 'Max DD', num: true, f: x => `${num(x.current.max_dd, 0)} → ${num(x.proposed.max_dd, 0)}` },
        { h: 'Status', f: x => <Tag v={x.status} /> },
        { h: '', f: x => x.status === 'proposed' && <span className="flex gap-2">
          <button className="btn btn-blue" disabled={!!busy} onClick={() => run('acc', () => api(`/ai/proposal/${x._id}`, 'POST', { action: 'accept' }))}><Check size={14} />Accept</button>
          <button className="btn" disabled={!!busy} onClick={() => run('rej', () => api(`/ai/proposal/${x._id}`, 'POST', { action: 'reject' }))}><X size={14} />Reject</button></span> }]} />
    </Panel>

    <div className="mb-6 grid gap-6 lg:grid-cols-2">
      <Panel title="Live notes">
        {!d.observations.length ? <p className="text-mut">Nothing yet.</p> : d.observations.map((o: Any) => <div key={o._id} className="mb-3 border-b border-slate-800 pb-2 text-sm">
          <p><span className="text-mut">{ist(o.time)}</span> <b className={sev[o.status]}>{o.status}</b> {o.summary}</p>
          {(o.notes || []).filter((n: Any) => n.severity !== 'info').map((n: Any, i: number) => <p key={i} className={sev[n.severity]}>· [{n.area}] {n.text}</p>)}
        </div>)}
      </Panel>
      <Panel title="Trade reviews">
        {!d.reviews.length ? <p className="text-mut">No closed trades reviewed yet.</p> : d.reviews.map((v: Any) => <div key={v._id} className="mb-3 border-b border-slate-800 pb-2 text-sm">
          <p><span className="text-mut">{ist(v.time)}</span> {v.trade?.side} {num(v.trade?.net_pnl, 0)} · <Tag v={v.verdict} /></p>
          <p>{v.lesson}</p><p className="text-mut">{v.stop_target}</p>
        </div>)}
      </Panel>
    </div>

    <Panel title="Experiments (latest research run)">
      <Table rows={d.experiments} cols={[
        { h: 'Run', f: x => x.run }, { h: 'Round', num: true, f: x => x.round }, { h: 'Change', f: x => x.change },
        { h: 'Worst-fold ratio', num: true, f: x => num(x.worst_ratio, 3) }, { h: 'Net total', num: true, f: x => num(x.net_total, 0) },
        { h: 'Max DD', num: true, f: x => num(x.max_dd, 0) }, { h: 'Trades/yr', num: true, f: x => num(x.trades_yr, 1) },
        { h: 'Beats current', f: x => x.error ? <span className="text-down">{x.error}</span> : x.beats_current ? <Tag v="yes" /> : 'no' }]} />
    </Panel>
  </>
}
