import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Any, api, csv, day, num, pct, tone, usePoll } from '../lib'
import { Confirm, Err, Head, Ok, Panel, Stat, Table, Tag } from '../ui'
import { LineBox, tip } from '../parts'

const START = '__startup__', RUN = '__running__'
const ax = { stroke: '#8a97b0', fontSize: 11 }
const COLORS = ['#3b82f6', '#f5a524', '#22b455', '#f0525f', '#a78bfa', '#22d3ee', '#f472b6']
const dir = (d: Any) => d > 0 ? '+1 (rises with gold)' : d < 0 ? '-1 (against gold)' : '—'
const move = (r: Any) => r.move === null ? '—' : (r.move > 0 ? '+' : '') + num(r.move, r.unit === '%' ? 2 : 1) + (r.unit === '%' ? '%' : ' ' + r.unit)
const Pick = ({ label, value, set, options }: Any) => <label className="text-sm">{label}<select className="inp mt-1" value={value} onChange={e => set(e.target.value)}>{options.map(([v, t]: Any) => <option key={v} value={v}>{t}</option>)}</select></label>

/** Macro factors by category, Pearson correlation with gold, and a macro pressure score. Information only: no trade uses it. */
export default function Macro() {
  const opts = usePoll('/session/options'), over = usePoll('/overview', 30000)
  const [settings, setSettings] = useState(START), [market, setMarket] = useState('MCX'), [basis, setBasis] = useState('change')
  const [horizon, setHorizon] = useState('1'), [years, setYears] = useState('5'), [win, setWin] = useState('60')
  const [input, setInput] = useState('dxy'), [hidden, setHidden] = useState<string[]>([]), [dlg, setDlg] = useState(false), [msg, setMsg] = useState('')
  const [off, setOff] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('macroOff') || '[]') } catch { return [] } })
  const saveOff = (v: string[]) => { setOff(v); localStorage.setItem('macroOff', JSON.stringify(v)) }
  const q = `/macro?settings=${encodeURIComponent(settings)}&market=${market}&basis=${basis}&horizon=${horizon}&years=${years}&window=${win}&off=${off.join(',')}`
  const { data: d, err, reload } = usePoll(q, 300000)
  const inp = usePoll(`/macro/input?key=${input}&market=${market}&years=${years}`)
  const names: string[] = opts.data?.settings || [START]
  const nameOf = (n: string) => n === START ? 'Startup settings' : n === RUN ? 'Running session' : n
  const choices = [...(over.data?.session ? [RUN] : []), ...names].map(n => [n, nameOf(n)])
  const corr = d ? [...d.correlation].filter((r: Any) => r.r !== null).sort((a: Any, b: Any) => a.r - b.r) : []
  const flips = corr.filter((r: Any) => r.suggested !== r.current && Math.abs(r.r) >= .2) // a negligible r says nothing about direction
  const P = d?.pressure
  const ticked = (P?.factors || []).filter((f: Any) => !off.includes(f.key)).length
  const signed = (v: Any, n: number) => v === null ? '—' : (v > 0 ? '+' : '') + num(v, n)
  const apply = async () => {
    const path = '/settings-doc/' + encodeURIComponent(settings), doc = await api(path)
    flips.forEach((r: Any) => { doc.params['dir_' + r.key] = r.suggested })
    await api(path, 'PUT', doc); setMsg(`Directions saved into '${nameOf(settings)}'. A running session keeps its own copy until you start a new one.`); reload()
  }
  return <><Head title="Macro & Correlation" sub="What each macro factor reads today and how strongly it has moved with gold. Daily data; information only, entries still use your fixed weights.">
    {d && <button className="btn" onClick={() => csv('correlation.csv', d.correlation)}>CSV</button>}</Head>
    <Err m={err} /><Ok m={msg} />
    <Panel className="mb-6" title="Measure" right={d && `${d.start} to ${d.end}${d.updating ? ' · refreshing data…' : ''}`}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Pick label="Settings" value={settings} set={(v: string) => { setSettings(v); setMsg('') }} options={choices} />
        <Pick label="Gold series" value={market} set={setMarket} options={[['MCX', 'Gold MCX (INR)'], ['XAUUSD', 'XAUUSD (USD)']]} />
        <Pick label="Measured on" value={basis} set={setBasis} options={[['change', 'Changes (recommended)'], ['level', 'Price levels']]} />
        <Pick label="Change over" value={horizon} set={setHorizon} options={[['1', '1 day'], ['5', '5 days'], ['21', '21 days']]} />
        <Pick label="Period" value={years} set={setYears} options={[['1', '1 year'], ['3', '3 years'], ['5', '5 years'], ['10', '10 years'], ['0', 'All history']]} />
        <Pick label="Rolling window" value={win} set={setWin} options={[['60', '60 days'], ['120', '120 days'], ['252', '252 days']]} />
      </div>
    </Panel>
    {!d ? <p className="text-mut">{err ? 'The server needs the macro update if this stays.' : 'Calculating…'}</p> : <>
      {P && <>
        <Panel className="mb-4" title="Factors in the macro calculation" right={<>{ticked} of {P.factors.length} ticked{off.length > 0 && <button className="btn ml-3" onClick={() => saveOff([])}>Tick all</button>}</>}>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{P.factors.map((f: Any) => <label key={f.key} className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={!off.includes(f.key)} disabled={!off.includes(f.key) && ticked <= 1} onChange={e => saveOff(e.target.checked ? off.filter(k => k !== f.key) : [...off, f.key])} />
            <span className={off.includes(f.key) ? 'text-mut' : ''}>{f.label}{!f.strategy && <span className="text-mut"> (not in strategy)</span>}</span></label>)}</div>
          <p className="mt-2 text-xs text-mut">Tick or untick to recalculate everything below. This changes only this page, never your strategy or trades.</p>
        </Panel>
        <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Macro pressure (-100 to +100)" value={num(P.score, 1)} cls={tone(P.score)} sub={`${P.band} · ${day(P.as_of)}`} />
          <Stat label="Expected gold move that day" value={pct(P.expected)} cls={tone(P.expected)} sub="joint regression" />
          <Stat label="Actual gold move" value={pct(P.actual)} cls={tone(P.actual)} sub={day(P.as_of)} />
          <Stat label="Explained by macro (R²)" value={num(P.r2 * 100, 0) + '%'} sub={P.r2 < .15 ? 'weak: treat the figures as noise' : P.r2 < .35 ? 'modest' : 'meaningful'} />
        </div>
        {P.divergence && <p className="mb-4 rounded-lg border border-amber-900 bg-amber-950/40 px-4 py-2 text-sm text-amber-300">Divergence: {P.divergence} In past data this has not been a reliable forecast.</p>}
        <Panel className="mb-6" title="Which factors matter" right={<>all ticked together: correlation {num(P.compare_stats.corr)} · right direction {num(P.compare_stats.hit, 0)}%</>}>
          <Table rows={[...P.rows].sort((a: Any, b: Any) => (b.corr_added ?? -9) - (a.corr_added ?? -9))} cols={[{ h: 'Factor', f: r => r.label }, { h: 'Correlation added', num: true, f: r => <b className={tone(r.corr_added)}>{signed(r.corr_added, 3)}</b> },
            { h: 'Direction hits added', num: true, f: r => r.hit_added === null ? '—' : <span className={tone(r.hit_added)}>{signed(r.hit_added, 1)} pts</span> }, { h: 'Correlation on its own', num: true, f: r => signed(r.solo_corr, 2) }]} />
          <p className="mt-3 text-xs text-mut">"Added" compares the result with and without that factor over the last {P.compare_stats.days} days. Large and positive = it matters. Near zero = it adds nothing, or another ticked factor already carries the same information. Negative = the match is better without it.</p>
        </Panel>
        <Panel className="mb-6" title="How the pressure score is built" right={`last ${P.window} days`}>
          <Table rows={P.rows} cols={[{ h: 'Factor', f: r => r.label }, { h: 'Latest data', f: r => <span className={r.carried_days > 0 ? 'text-amb' : ''}>{day(r.data_date)}{r.lagged ? ' · previous day' : ''}{r.carried_days > 0 ? ` · carried ${r.carried_days}d` : ''}</span> }, { h: 'Weight', num: true, f: r => num(r.weight, 0) + '%' }, { h: 'Pearson r', num: true, f: r => <span className={tone(r.r)}>{num(r.r)}</span> },
            { h: "Day's move", num: true, f: move }, { h: 'Z (±2)', num: true, f: r => num(r.z) }, { h: 'Score points', num: true, f: r => <b className={tone(r.part)}>{num(r.part, 1)}</b> },
            { h: 'Beta alone', num: true, f: r => num(r.beta, r.unit === 'bp' ? 4 : 2) }, { h: 'Gold move alone', num: true, f: r => pct(r.expected) }, { h: 'Beta joint', num: true, f: r => num(r.joint, r.unit === 'bp' ? 4 : 2) }]} />
          <p className="mt-3 text-xs text-mut">Score = sum of (weight × r × Z) × 50, with your strategy weights (silver and S&P count as 5). Technical, Gold ETF flow and Price trend come from gold's own price, so the previous day's value is used. Beta = r × gold volatility ÷ factor volatility: gold's % move for a 1% factor move (1 bp for yields). Joint betas come from one regression of all factors, so a shared shock is not counted twice. All other moves are same-day: this describes the day, it does not forecast the next one. Silver is itself a precious metal, so much of the R² comes from the two moving together.</p>
          {Object.keys(d.extra_errors).length > 0 && <p className="mt-2 text-xs text-amb">Could not load: {Object.keys(d.extra_errors).join(', ')}. Their weight is shared among the others.</p>}
        </Panel>
        {P.compare?.length > 0 && <Panel className="mb-6" title="Expected gold move from macro vs actual move" right={P.compare_stats?.corr !== null && <>correlation {num(P.compare_stats.corr)} · right direction {num(P.compare_stats.hit, 0)}% of {P.compare_stats.view_days} days with a view</>}>
          <div className="h-72"><ResponsiveContainer><LineChart data={P.compare.map((h: Any) => ({ t: day(h.t), expected: h.expected, actual: h.actual }))}><CartesianGrid stroke="#1f2940" vertical={false} /><XAxis dataKey="t" {...ax} minTickGap={60} /><YAxis {...ax} width={56} tickFormatter={(v: Any) => v + '%'} /><ReferenceLine y={0} stroke="#8a97b0" />
            <Tooltip {...tip} formatter={(v: Any, n: Any) => [pct(v), n]} /><Legend /><Line dataKey="actual" name="Actual gold move" stroke="#f5a524" dot={false} strokeWidth={1.5} isAnimationActive={false} /><Line dataKey="expected" name="Expected from macro" stroke="#3b82f6" dot={false} strokeWidth={1.5} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
          <p className="mt-2 text-xs text-mut">Each day's expected move comes from a regression fitted on the {P.window} days before it, so it never uses that day's own gold move. If the two lines move together, macro explains gold; if they do not, treat the pressure score as noise.</p>
        </Panel>}
        <Panel className="mb-6" title="Macro pressure, last 250 days" right="±40 = strong"><LineBox data={P.history.map((h: Any) => ({ t: day(h.t), v: h.v }))} x="t" y="v" name="Score" zero /></Panel>
      </>}
      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Pearson correlation with gold" right={`${d.start} to ${d.end}`}>
          <div className="h-80"><ResponsiveContainer><BarChart data={corr} layout="vertical" margin={{ left: 8, right: 24 }}><CartesianGrid stroke="#1f2940" horizontal={false} />
            <XAxis type="number" domain={[-1, 1]} ticks={[-1, -.5, 0, .5, 1]} {...ax} /><YAxis type="category" dataKey="label" width={150} {...ax} /><ReferenceLine x={0} stroke="#8a97b0" />
            <Tooltip {...tip} cursor={{ fill: '#182136' }} formatter={(v: Any) => [num(v, 3), 'Pearson r']} />
            <Bar dataKey="r" isAnimationActive={false}>{corr.map((r: Any) => <Cell key={r.key} fill={r.r >= 0 ? '#22b455' : '#f0525f'} />)}<LabelList dataKey="r" position="insideRight" fill="#e8edf7" fontSize={11} formatter={(v: Any) => Math.abs(v) >= .12 ? num(v) : ''} /></Bar>
          </BarChart></ResponsiveContainer></div>
          <p className="text-xs text-mut">Near +1 moves with gold, near -1 against it, near 0 no linear link.</p>
        </Panel>
        <Panel title={`Rolling ${win}-day correlation`} right="weekly points · click a name to hide it">
          <div className="h-80"><ResponsiveContainer><LineChart data={d.rolling.map((r: Any) => ({ ...r, t: day(r.t) }))}><CartesianGrid stroke="#1f2940" vertical={false} /><XAxis dataKey="t" {...ax} minTickGap={60} /><YAxis domain={[-1, 1]} ticks={[-1, -.5, 0, .5, 1]} width={36} {...ax} /><ReferenceLine y={0} stroke="#8a97b0" />
            <Tooltip {...tip} formatter={(v: Any) => num(v)} /><Legend wrapperStyle={{ fontSize: 11, cursor: 'pointer' }} onClick={(e: Any) => setHidden(h => h.includes(e.dataKey) ? h.filter(x => x !== e.dataKey) : [...h, e.dataKey])} />
            {d.correlation.map((r: Any, i: number) => <Line key={r.key} dataKey={r.key} name={r.label} stroke={COLORS[i % COLORS.length]} hide={hidden.includes(r.key)} dot={false} isAnimationActive={false} />)}
          </LineChart></ResponsiveContainer></div>
        </Panel>
      </div>
      <Panel className="mb-6" title="Correlation table" right={settings !== RUN && flips.length > 0 && <button className="btn" onClick={() => setDlg(true)}>Set directions from r ({flips.length})</button>}>
        <Table rows={d.correlation} cols={[{ h: 'Factor', f: r => r.label }, { h: 'Category', f: r => r.category }, { h: 'In score', f: r => r.included ? '🟢' : '⚪' }, { h: 'Pearson r', num: true, f: r => <b className={tone(r.r)}>{num(r.r, 3)}</b> }, { h: 'Strength', f: r => r.strength },
          { h: 'Suggested direction', f: r => dir(r.suggested) }, { h: 'Your direction', f: r => dir(r.current) }, { h: 'Agrees?', f: r => r.suggested === null ? '—' : r.suggested === r.current ? <span className="text-up">Yes</span> : <span className="text-amb">No</span> }, { h: 'Days', num: true, f: r => num(r.n, 0) }]} />
      </Panel>
      <Panel className="mb-6" title="Strategy factors by category" right={<>score on {day(d.day)}: <b className={d.score >= d.entry ? 'text-up' : 'text-white'}>{num(d.score, 3)}</b> · entry at {num(d.entry)}</>}>
        {d.categories.map((c: string) => <div key={c} className="mb-5 last:mb-0"><h3 className="mb-1 text-sm font-semibold text-blue-300">{c}</h3>
          <Table rows={d.factors.filter((f: Any) => f.category === c)} empty="No strategy factor in this group" detail={r => <p className="text-sm text-mut">{r.logic}</p>} cols={[{ h: 'Factor', f: r => r.label }, { h: 'In score', f: r => r.included && r.weight > 0 ? '🟢' : '⚪' }, { h: 'Weight (0-10)', num: true, f: r => r.weight }, { h: 'Share', num: true, f: r => num(r.share, 1) + '%' }, { h: 'Direction', f: r => r.direction > 0 ? 'Positive' : 'Inverse' }, { h: 'Lookback', num: true, f: r => r.lookback },
            { h: 'Reading', num: true, f: r => num(r.raw) }, { h: 'Z', num: true, f: r => num(r.z) }, { h: 'Signal', num: true, f: r => <b className={tone(r.signal)}>{num(r.signal)}</b> }, { h: 'Usable from', f: r => day(r.usable_from) || '—' }]} /></div>)}
        <p className="mt-2 text-xs text-mut">Change weights and directions on Settings & Backtest. Click a row for its logic.</p>
      </Panel>
      <Panel className="mb-6" title="Inputs by how often the data changes">
        {d.categories.map((c: string) => <div key={c} className="mb-5 last:mb-0"><h3 className="mb-1 text-sm font-semibold text-blue-300">{c}</h3>
          <Table rows={d.inputs.filter((f: Any) => f.category === c)} empty="—" detail={r => <p className="text-sm text-mut">{r.changes}. {r.note}</p>} cols={[{ h: 'Input', f: r => r.label }, { h: 'Source', f: r => r.source }, { h: 'Delay used', f: r => r.delay }, { h: 'From', f: r => day(r.first) }, { h: 'Latest', f: r => day(r.latest) }, { h: 'Value', num: true, f: r => num(r.value) }, { h: 'Type', f: r => r.proxy ? 'Proxy' : 'Real' }, { h: 'Status', f: r => <Tag v={r.status} /> }]} /></div>)}
      </Panel>
      <Panel title="Look at an input" right={inp.data?.unit}>
        <div className="mb-3 max-w-md"><select className="inp" value={input} onChange={e => setInput(e.target.value)}>{d.inputs.filter((i: Any) => i.latest).map((i: Any) => <option key={i.key} value={i.key}>{i.label}</option>)}</select></div>
        <Err m={inp.err} />{inp.data?.key === input && <LineBox data={inp.data.points.map((p: Any) => ({ t: day(p.t), v: p.v }))} x="t" y="v" name={inp.data.unit} h="h-72" />}
      </Panel>
    </>}
    {dlg && <Confirm title="Set factor directions from correlation" text={<>This saves into <b>{nameOf(settings)}</b>:{flips.map((r: Any) => <div key={r.key}>{r.label}: {r.current > 0 ? '+1' : '-1'} → {r.suggested > 0 ? '+1' : '-1'} (r = {num(r.r, 3)})</div>)}<div className="mt-2">Only factors with |r| of 0.2 or more are listed. Backtest before trading with it.</div></>} onClose={() => setDlg(false)} onYes={apply} />}
  </>
}
