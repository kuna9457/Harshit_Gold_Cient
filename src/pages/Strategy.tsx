import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Play } from 'lucide-react'
import { Any, api, ist, num, rs, useMe, useOver, usePoll } from '../lib'
import { Confirm, Err, Head, Panel, Table } from '../ui'

const nameOf = (n: string) => n === '__startup__' ? 'Startup settings (last saved in the backtester)' : n

/** Pick saved settings, see every value, and start a paper session. */
export default function Strategy() {
  const { data: o, reload } = useOver(), nav = useNavigate(), opts = usePoll('/session/options')
  const [name, setName] = useState('__startup__'), [und, setUnd] = useState('GOLDM'), [mode, setMode] = useState('lots'), [lots, setLots] = useState('1'), [cap, setCap] = useState('1000000'), [preset, setPreset] = useState('')
  const view = usePoll(`/settings/${encodeURIComponent(name)}`), [pv, setPv] = useState<Any>(null), [pvErr, setPvErr] = useState(''), [dlg, setDlg] = useState(false)
  const [signal, setSignal] = useState('live'), [confirm, setConfirm] = useState('60'), [gap, setGap] = useState('15'), [maxDay, setMaxDay] = useState('3')
  const needPw = !!(useMe() as Any).login, [pw, setPw] = useState('')
  useEffect(() => { if (opts.data && !preset) setPreset(opts.data.default_preset) }, [opts.data, preset])
  useEffect(() => {
    let live = true; setPv(null); setPvErr('')
    const t = setTimeout(() => api('/session/preview', 'POST', { settings: name, underlying: und, mode, lots: +lots, capital: +cap }).then(x => live && (x.error ? setPvErr(x.error) : setPv(x))).catch(e => live && setPvErr(e.message)), 400)
    return () => { live = false; clearTimeout(t) }
  }, [name, und, mode, lots, cap])
  const s = view.data?.summary, running = !!o?.session
  return <><Head title="Strategy & Session" sub={running ? `Session running: '${o.session.strategy}' on ${o.session.underlying} since ${ist(o.session.started)} IST. Stop it on the Live page to start another.` : 'The settings are frozen when the session starts. Paper only: no orders are sent.'} />
    <Err m={opts.err || view.err} />
    <div className="mb-6 grid gap-6 xl:grid-cols-2">
      <Panel title="New paper session">
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <label className="md:col-span-2">Saved settings<select className="inp mt-1" value={name} onChange={e => setName(e.target.value)}>{(opts.data?.settings || []).map((n: string) => <option key={n} value={n}>{nameOf(n)}</option>)}</select></label>
          <label>Contract<select className="inp mt-1" value={und} onChange={e => setUnd(e.target.value)}>{(opts.data?.underlyings || []).map((u: Any) => <option key={u.key} value={u.key}>{u.key}: {u.label}</option>)}</select></label>
          <label>Charges<select className="inp mt-1" value={preset} onChange={e => setPreset(e.target.value)}>{(opts.data?.presets || []).map((p: string) => <option key={p}>{p}</option>)}</select></label>
          <label className="md:col-span-2">When to trade<select className="inp mt-1" value={signal} onChange={e => setSignal(e.target.value)}><option value="live">Live: rescore on every tick and punch the paper trade at once</option><option value="daily">Daily: decide on the close, fill at the next 09:00 open (what the backtest tests)</option></select></label>
          {signal === 'live' && <><div className="grid grid-cols-3 gap-3 md:col-span-2">
            <label>Signal must hold (s)<input className="inp mt-1" type="number" min={0} value={confirm} onChange={e => setConfirm(e.target.value)} /></label>
            <label>Gap after exit (min)<input className="inp mt-1" type="number" min={0} value={gap} onChange={e => setGap(e.target.value)} /></label>
            <label>Max entries a day<input className="inp mt-1" type="number" min={1} value={maxDay} onChange={e => setMaxDay(e.target.value)} /></label></div>
            <p className="text-xs text-amb md:col-span-2">Live mode is not covered by the backtest: expect different (usually more frequent) trades. Only the gold price factor moves with ticks; the others use the last end of day data.</p></>}
          <div className="md:col-span-2 flex gap-6">{[['lots', 'By lots'], ['capital', 'By capital']].map(([v, t]) => <label key={v} className="flex items-center gap-2"><input type="radio" checked={mode === v} onChange={() => setMode(v)} />{t}</label>)}</div>
          {mode === 'lots' ? <label>Lots per trade<input className="inp mt-1" type="number" min={1} value={lots} onChange={e => setLots(e.target.value)} /></label>
            : <label>Paper capital (₹)<input className="inp mt-1" type="number" min={10000} step={100000} value={cap} onChange={e => setCap(e.target.value)} /></label>}
          <div className="rounded-lg border border-line p-3">{pvErr ? <span className="text-down">{pvErr}</span> : !pv ? <span className="text-mut">Working out the size…</span> : <>
            <div>{pv.contract} at <b>{num(pv.price, 0)}</b> · one lot {rs(pv.lot_value)}</div>
            <div className="mt-1">{mode === 'lots' ? <>Capital set to <b>{rs(pv.capital)}</b></> : <><b>{pv.lots}</b> lot(s) at today's price</>}</div>
            <div className="mt-1 text-mut">Upstox margin: {pv.margin != null ? rs(pv.margin) : pv.margin_error || '—'}</div></>}</div>
        </div>
        {mode === 'capital' && pv && pv.lots === 0 && <p className="mt-3 text-sm text-amb">Too little capital for one lot with these sizing settings: no trade would open.</p>}
        {needPw && !running && <label className="mt-4 block max-w-xs text-sm">Password (asked only to start a new session)<input className="inp mt-1" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></label>}
        <button className="btn btn-blue mt-5" disabled={running || !pv || !o?.token?.ok || (needPw && !pw)} onClick={() => setDlg(true)}><Play size={16} />Start paper session</button>
        {!o?.token?.ok && <p className="mt-2 text-sm text-amb">Add the Upstox token on the Broker page first.</p>}
      </Panel>
      <Panel title={nameOf(name)} right={view.data?.saved && `saved ${String(view.data.saved).slice(0, 16).replace('T', ' ')}`}>{s ? <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-3">{[
        ['Entry at score', num(s.entry)], ['Exit at score', num(s.exit)], ['Stop', s.use_sl ? `${s.stop} × ATR` : 'off'], ['Target', s.use_tp ? `${s.target} × stop` : 'off'], ['Shorts', s.shorts ? 'on' : 'off (long only)'],
        ['Sizing', s.sizing === 'allocation' ? `${num(s.alloc, 0)}% of capital` : `risk ${s.risk}% a trade`], ['Leverage cap', `${s.lev}×`], ['Factors', s.factors.join(', ') || 'none']].map(([k, v]) => <div key={k} className={k === 'Factors' ? 'col-span-2 md:col-span-3' : ''}><div className="text-mut">{k}</div><div className="font-semibold">{v}</div></div>)}</div> : <p className="text-mut">Loading…</p>}</Panel>
    </div>
    {view.data && <><Panel className="mb-6" title="Factors"><Table rows={view.data.factors} cols={Object.keys(view.data.factors[0] || {}).map(k => ({ h: k === 'used' ? 'In score' : k, num: typeof view.data.factors[0][k] === 'number', f: (r: Any) => typeof r[k] === 'number' ? num(r[k], 2) : String(r[k]) }))} /></Panel>
      <Panel title="All other settings"><Table rows={view.data.other} cols={[{ h: 'Group', f: r => <span className="text-mut">{r.Group}</span> }, { h: 'Setting', f: r => r.Setting }, { h: 'Value', f: r => <span className="whitespace-normal font-mono">{r.Value}</span> }]} /></Panel></>}
    {dlg && pv && <Confirm title="Start the paper session" text={<>'{nameOf(name)}' on MCX {und} ({pv.contract}), {mode === 'lots' ? `${lots} lot(s) a trade, capital ${rs(pv.capital)}` : `capital ${rs(pv.capital)}, about ${pv.lots} lot(s) now`}. {signal === 'live' ? 'Live mode: trades on ticks.' : 'Daily mode: trades at the next open.'} No orders are sent.</>} onClose={() => setDlg(false)}
      onYes={async () => { await api('/session/start', 'POST', { settings: name, underlying: und, mode, lots: +lots, capital: +cap, preset, signal, confirm_seconds: confirm, reentry_minutes: gap, max_entries_per_day: maxDay, password: pw }); setPw(''); reload(); nav('/live') }} />}
  </>
}
