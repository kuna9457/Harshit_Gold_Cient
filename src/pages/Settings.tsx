import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, FlaskConical, Save, Trash2, Undo2 } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Any, api, csv, num, rs, tone, usePoll } from '../lib'
import { Confirm, Err, Head, Ok, Panel, Stat, Table, Tag } from '../ui'
import { AreaBox, Bars, tip } from '../parts'

const START = '__startup__'
const nameOf = (n: string) => n === START ? 'Startup settings' : n
const ax = { stroke: '#8a97b0', fontSize: 11 }

/** Every strategy setting: edit, save under a name, load, delete, and backtest before using it live. */
export default function Settings() {
  const cfg = usePoll('/config'), names = usePoll('/session/options')
  const [pick, setPick] = useState(START), [doc, setDoc] = useState<Any>(null), [base, setBase] = useState(''), [saveAs, setSaveAs] = useState('')
  const [open, setOpen] = useState<Any>({}), [msg, setMsg] = useState(''), [bad, setBad] = useState(''), [dlg, setDlg] = useState(''), [q, setQ] = useState('')
  const [bt, setBt] = useState<Any>(null), [busy, setBusy] = useState(false), [period, setPeriod] = useState({ start: '', end: '' })
  const load = async (n: string) => { setBad(''); setMsg(''); try { const d = await api('/settings-doc/' + encodeURIComponent(n)); setDoc(d); setBase(JSON.stringify(strip(d))); setPick(n); setSaveAs(n === START ? '' : n); setBt(null) } catch (e: Any) { setBad(e.message) } }
  useEffect(() => { load(START) }, [])
  const strip = (d: Any) => ({ params: d.params, costs: d.costs, cost_preset: d.cost_preset, capital: d.capital, rf_pct: d.rf_pct, bt_market: d.bt_market })
  const dirty = doc && JSON.stringify(strip(doc)) !== base
  const changed = useMemo(() => { if (!doc || !base) return new Set<string>(); const b = JSON.parse(base); return new Set(Object.keys(doc.params).filter(k => doc.params[k] !== b.params[k])) }, [doc, base])
  const setP = (k: string, v: Any) => setDoc((d: Any) => ({ ...d, params: { ...d.params, [k]: v } }))
  const setC = (k: string, v: Any) => setDoc((d: Any) => ({ ...d, costs: { ...d.costs, [k]: v } }))
  const save = async (n: string) => { const r = await api('/settings-doc/' + encodeURIComponent(n || START), 'PUT', strip(doc)); setMsg(`Saved as '${nameOf(r.name)}'`); names.reload(); await load(r.name) }
  const run = async () => { setBusy(true); setBad(''); try { setBt(await api('/backtest', 'POST', { ...strip(doc), ...period })) } catch (e: Any) { setBad(e.message) } finally { setBusy(false) } }
  if (!cfg.data || !doc) return <><Err m={cfg.err || bad} /><p className="text-mut">Loading…</p></>
  const c = cfg.data, cur = doc.bt_market === 'MCX' ? '₹' : '$'
  const shown = (g: Any) => g.items.filter((it: Any) => !q || (it.label + ' ' + it.key).toLowerCase().includes(q.toLowerCase()))
  return <>
    <Head title="Settings & Backtest" sub={<>Editing <b className="text-white">{nameOf(pick)}</b>{doc.saved && ` · saved ${String(doc.saved).slice(0, 16).replace('T', ' ')}`}{dirty && <b className="text-amb"> · unsaved changes ({changed.size} parameter{changed.size === 1 ? '' : 's'})</b>}</>}>
      <select className="inp !w-auto" value={pick} onChange={e => dirty ? setDlg('load:' + e.target.value) : load(e.target.value)}>{(names.data?.settings || [START]).map((n: string) => <option key={n} value={n}>{nameOf(n)}</option>)}</select>
      <button className="btn" disabled={!dirty} onClick={() => load(pick)}><Undo2 size={16} />Discard</button>
      <button className="btn" disabled={pick === START} onClick={() => setDlg('delete')}><Trash2 size={16} />Delete</button>
    </Head>
    <Err m={bad} /><Ok m={msg} />
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="min-w-0 space-y-4">
        <Panel title="Save">
          <div className="flex flex-wrap gap-2"><input className="inp !w-56 flex-1" placeholder="Name (e.g. MCX hit 18)" value={saveAs} onChange={e => setSaveAs(e.target.value)} />
            <button className="btn btn-blue" disabled={!saveAs.trim()} onClick={() => setDlg('save')}><Save size={16} />Save as name</button>
            <button className="btn" onClick={() => setDlg('startup')}>Save as startup</button></div>
          <p className="mt-2 text-xs text-mut">Saved in MongoDB. A name that exists is overwritten. Running sessions keep the settings they started with.</p>
        </Panel>
        <Panel title="Market, capital and charges">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <label className="sm:col-span-2">Backtest market<select className="inp mt-1" value={doc.bt_market} onChange={e => setDoc({ ...doc, bt_market: e.target.value })}>{Object.entries(c.markets).map(([k, t]: Any) => <option key={k} value={k}>{t}</option>)}</select></label>
            <label>Initial capital ({cur})<input className="inp mt-1" type="number" value={doc.capital} onChange={e => setDoc({ ...doc, capital: +e.target.value })} /></label>
            <label>Risk-free rate (% a year)<input className="inp mt-1" type="number" step={0.25} value={doc.rf_pct} onChange={e => setDoc({ ...doc, rf_pct: +e.target.value })} /></label>
            <label className="sm:col-span-2">Charges preset<select className="inp mt-1" value={doc.cost_preset} onChange={e => setDoc({ ...doc, cost_preset: e.target.value, costs: { ...c.presets[e.target.value] } })}>{Object.keys(c.presets).map(k => <option key={k}>{k}</option>)}</select></label>
            {c.costs.map((f: Any) => <label key={f.key}>{f.label}<input className="inp mt-1" type="number" step={f.step} min={f.lo} max={f.hi} value={doc.costs[f.key]} onChange={e => setC(f.key, +e.target.value)} /></label>)}
          </div></Panel>
        <div className="flex gap-2"><input className="inp" placeholder="Find a parameter" value={q} onChange={e => setQ(e.target.value)} /><button className="btn" onClick={() => setOpen(Object.fromEntries(c.groups.map((g: Any) => [g.name, !Object.values(open).some(Boolean)])))}>Open / close all</button></div>
        {c.groups.map((g: Any) => { const items = shown(g); if (!items.length) return null; const on = open[g.name] || !!q; const nch = items.filter((it: Any) => changed.has(it.key)).length
          return <section key={g.name} className="rounded-xl border border-line bg-panel">
            <button className="flex w-full items-center justify-between px-5 py-3 text-left font-semibold" onClick={() => setOpen({ ...open, [g.name]: !on })}><span className="flex items-center gap-2">{on ? <ChevronDown size={16} /> : <ChevronRight size={16} />}{g.name}</span>{nch > 0 && <span className="text-sm text-amb">{nch} changed</span>}</button>
            {on && <div className="grid gap-4 border-t border-line p-4 text-sm sm:grid-cols-2">{items.map((it: Any) => <Field key={it.key} it={it} v={doc.params[it.key]} set={(v: Any) => setP(it.key, v)} ch={changed.has(it.key)} dirText={c.dir_text} />)}</div>}
          </section> })}
        <button className="btn" onClick={() => setDlg('reset')}>Reset all parameters to defaults</button>
      </div>
      <div className="min-w-0 space-y-4">
        <Panel title="Backtest these settings" right={bt && `${bt.seconds} s · data ${String(bt.first).slice(0, 10)} to ${String(bt.last).slice(0, 10)}`}>
          <div className="flex flex-wrap items-end gap-3 text-sm"><label>From<input type="date" className="inp mt-1" value={period.start} onChange={e => setPeriod({ ...period, start: e.target.value })} /></label><label>To<input type="date" className="inp mt-1" value={period.end} onChange={e => setPeriod({ ...period, end: e.target.value })} /></label>
            <button className="btn btn-blue" disabled={busy} onClick={run}><FlaskConical size={16} />{busy ? 'Running…' : 'Run backtest'}</button>{dirty && <span className="text-xs text-mut">uses the values on screen, saved or not</span>}</div>
          {!bt && <p className="mt-4 text-sm text-mut">Leave the dates empty for the full history. Runs the same daily engine as the live trader (the HMM gate is not used).</p>}</Panel>
        {bt && <Result bt={bt} cur={cur} />}
      </div>
    </div>
    {dlg === 'save' && <Confirm title={`Save as '${saveAs.trim()}'`} text={names.data?.settings?.includes(saveAs.trim()) ? 'A setting with this name exists and will be overwritten.' : 'A new saved setting is created.'} onClose={() => setDlg('')} onYes={() => save(saveAs.trim())} />}
    {dlg === 'startup' && <Confirm title="Save as the startup settings" text="These become the default settings that open first." onClose={() => setDlg('')} onYes={() => save(START)} />}
    {dlg === 'delete' && <Confirm red title={`Delete '${pick}'`} text="The saved setting is removed from MongoDB. Sessions already started with it are not affected." onClose={() => setDlg('')} onYes={async () => { await api('/settings-doc/' + encodeURIComponent(pick), 'DELETE'); names.reload(); await load(START) }} />}
    {dlg === 'reset' && <Confirm red title="Reset every parameter" text="All strategy parameters go back to their defaults on screen. Nothing is saved until you press Save." onClose={() => setDlg('')} onYes={async () => setDoc({ ...doc, params: Object.fromEntries(c.groups.flatMap((g: Any) => g.items.map((it: Any) => [it.key, it.default]))) })} />}
    {dlg.startsWith('load:') && <Confirm title="Discard unsaved changes?" text={`Load '${nameOf(dlg.slice(5))}' and lose the changes on screen.`} onClose={() => setDlg('')} onYes={() => load(dlg.slice(5))} />}
  </>
}

function Field({ it, v, set, ch, dirText }: Any) {
  const lab = <span className={ch ? 'font-semibold text-amb' : ''}>{it.label}</span>
  const help = it.help && <p className="mt-1 text-xs text-mut">{it.help}</p>
  if (it.kind === 'bool') return <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={!!v} onChange={e => set(e.target.checked)} /><span>{lab}{help}</span></label>
  if (it.kind === 'choice') return <label className="block">{lab}<select className="inp mt-1" value={String(v)} onChange={e => { const o = it.choices.find((x: Any) => String(x) === e.target.value); set(o) }}>{it.choices.map((o: Any) => <option key={String(o)} value={String(o)}>{it.key.startsWith('dir_') ? dirText[o] || o : String(o)}</option>)}</select>{help}</label>
  const isInt = it.kind === 'int'
  return <label className="block">{lab}<div className="mt-1 flex items-center gap-2">{it.key.startsWith('w_') && <input type="range" className="flex-1" min={it.lo} max={it.hi} step={it.step} value={v} onChange={e => set(+e.target.value)} />}
    <input className={`inp ${it.key.startsWith('w_') ? '!w-20' : ''}`} type="number" min={it.lo ?? undefined} max={it.hi ?? undefined} step={it.step ?? (isInt ? 1 : 'any')} value={v} onChange={e => set(isInt ? Math.round(+e.target.value) : +e.target.value)} /></div>
    {it.lo !== null && <p className="mt-1 text-xs text-mut">{it.lo} to {it.hi}{it.default !== undefined && ` · default ${it.default}`}</p>}{help}</label>
}

function Result({ bt, cur }: Any) {
  const m = Object.fromEntries(bt.metrics.map((r: Any) => [r.metric, r])), net = 'Strategy (net of charges)', bh = 'Buy and hold gold', x = bt.extra
  const v = (k: string, c = net) => m[k]?.[c]
  const money = (n: Any) => cur === '₹' ? rs(n) : (n < 0 ? '-$' : '$') + num(Math.abs(n), 0)
  const curve = bt.curve.map((r: Any) => ({ ...r, t: String(r.t).slice(0, 10) })), dd = bt.drawdown.map((r: Any) => ({ ...r, t: String(r.t).slice(0, 10) }))
  return <>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      <Stat label="CAGR" value={num(v('CAGR %')) + '%'} cls={tone(v('CAGR %'))} sub={`buy & hold ${num(v('CAGR %', bh))}%`} />
      <Stat label="Max drawdown" value={num(v('Max drawdown %')) + '%'} cls="text-down" sub={`buy & hold ${num(v('Max drawdown %', bh))}%`} />
      <Stat label="Sharpe" value={num(v('Sharpe'))} sub={`Sortino ${num(v('Sortino'))} · Calmar ${num(v('Calmar'))}`} />
      <Stat label="Total return" value={num(v('Total return %'), 0) + '%'} cls={tone(v('Total return %'))} />
      <Stat label="Trades" value={x.Trades} sub={`${num(x['Win rate %'], 1)}% won · PF ${num(x['Profit factor'])}`} />
      <Stat label="Avg win / loss" value={`${money(x['Avg win'])} / ${money(x['Avg loss'])}`} sub={`avg ${num(x['Avg R'])} R · ${num(x['Avg bars held'], 1)} days`} />
      <Stat label="Charges" value={money(x['Total charges'])} sub={`${num(x['CAGR lost to charges %'])}% CAGR lost`} />
      <Stat label="Time in market" value={num(x['Time in market %'], 0) + '%'} sub={`avg leverage ${num(x['Avg leverage when in'])}×`} />
    </div>
    <Panel title="Equity (weekly)" right={<><Tag v="Strategy" /> net · gross · buy & hold</>}><div className="h-72"><ResponsiveContainer><LineChart data={curve}><CartesianGrid stroke="#1f2940" vertical={false} /><XAxis dataKey="t" {...ax} minTickGap={60} /><YAxis {...ax} width={80} scale="log" domain={['auto', 'auto']} tickFormatter={n => num(n, 0)} /><Tooltip {...tip} formatter={(n: Any, k: Any) => [money(n), k]} />
      <Line dataKey="net" name="Strategy (net)" stroke="#3b82f6" dot={false} isAnimationActive={false} /><Line dataKey="gross" name="Strategy (gross)" stroke="#f5a524" dot={false} isAnimationActive={false} /><Line dataKey="bh" name="Buy & hold" stroke="#8a97b0" strokeDasharray="4 3" dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div></Panel>
    <div className="grid gap-4 lg:grid-cols-2"><Panel title="Drawdown %"><AreaBox data={dd} x="t" y="v" name="Drawdown %" color="#f0525f" h="h-52" /></Panel><Panel title="Return by year %"><Bars data={bt.years} x="y" y="v" name="Return %" h="h-52" /></Panel></div>
    <Panel title="All metrics"><Table rows={bt.metrics} cols={[{ h: 'Metric', f: r => r.metric }, { h: 'Strategy (net)', num: true, f: r => num(r[net]) }, { h: 'Gross', num: true, f: r => num(r['Strategy (gross)']) }, { h: 'Buy & hold', num: true, f: r => num(r[bh]) }]} /></Panel>
    <Panel title={`Trades (${bt.trades.length}, newest first)`} right={<button className="btn" onClick={() => csv('backtest_trades.csv', bt.trades)}>CSV</button>}><div className="max-h-[480px] overflow-auto"><Table rows={bt.trades} cols={[{ h: 'Entry', f: t => String(t.entry_date).slice(0, 10) }, { h: 'Exit', f: t => String(t.exit_date).slice(0, 10) }, { h: 'Side', f: t => <Tag v={t.side} /> }, { h: 'Entry price', num: true, f: t => num(t.entry_price, 0) }, { h: 'Exit price', num: true, f: t => num(t.exit_price, 0) }, { h: 'Days', num: true, f: t => t.bars }, { h: 'Exit', f: t => <Tag v={t.exit_reason} /> }, { h: 'R', num: true, f: t => num(t.r_multiple) }, { h: 'Net P&L', num: true, f: t => <span className={tone(t.net_pnl)}>{money(t.net_pnl)}</span> }]} /></div></Panel>
  </>
}
