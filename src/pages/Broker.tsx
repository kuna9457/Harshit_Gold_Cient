import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { Any, api, ist, num, rs, tone, usePoll } from '../lib'
import { Err, Head, Ok, Panel, Stat, Table, Tag } from '../ui'

export default function Broker() {
  const { data, err, reload } = usePoll('/broker', 30000), [q] = useSearchParams()
  const sum = usePoll('/broker/summary', 15000)
  const [v, setV] = useState(''), [msg, setMsg] = useState(q.get('ok') ? 'Upstox login saved ✅' : ''), [bad, setBad] = useState(q.get('err') || ''), [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const t = data?.token, here = window.location.origin + '/'
  const save = async () => { setBusy(true); setMsg(''); setBad(''); try { await api('/broker/token', 'POST', { value: v }); setV(''); setMsg('Token saved ✅'); reload(); sum.reload() } catch (e: any) { setBad(e.message) } finally { setBusy(false) } }
  const refreshAll = async () => { setRefreshing(true); try { await api('/broker/summary?refresh_specs=true'); await Promise.all([reload(), sum.reload()]) } finally { setRefreshing(false) } }
  const s = sum.data, f = s?.funds?.commodity, errs = s?.errors || {}
  return <><Head title="Broker" sub="Upstox OAuth login, live MCX contract specs, funds & read-only order fetch">
    <button className="btn" disabled={refreshing} onClick={refreshAll}><RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />{refreshing ? 'Refreshing…' : 'Refresh Upstox'}</button>
  </Head><Err m={err || sum.err || bad} /><Ok m={msg} />
    <div className="mb-6 grid gap-6 lg:grid-cols-2">
      <Panel title="Upstox" right={<span className={t?.ok ? 'text-up' : 'text-down'}>● {t?.text || '…'}</span>}><div className="space-y-2 text-sm">
        {t?.account && <p>Account: <b>{t.account}</b></p>}
        {t?.expires && <p>Token expires: <b>{ist(new Date(t.expires * 1000).toISOString())} IST</b></p>}
        {t?.note && <p className="text-mut">{t.note}</p>}
        <p className="text-mut">A daily OAuth login token enables live <b className="text-white">funds, margin, brokerage, orders, trades, and positions</b> fetch (expires at 03:30 IST).</p></div></Panel>
      <Panel title="Save a token"><div className="space-y-4 text-sm">
        <label className="block">Access token, login code or the redirect address<input className="inp mt-1" type="password" autoComplete="off" value={v} onChange={e => setV(e.target.value)} placeholder="paste here" /></label>
        <button className="btn btn-blue" disabled={busy || !v.trim()} onClick={save}>{busy ? 'Saving…' : 'Save token'}</button>
        {data?.login_url && <div className="border-t border-line pt-4"><h3 className="mb-2 font-semibold">Daily OAuth login</h3>
          <a className="btn" href={data.login_url}>🔐 Log in to Upstox</a>
          <p className="mt-2 text-mut">{data.redirect === here ? 'You come back here and the token is saved automatically.' : <>The redirect URL is <b className="text-white">{data.redirect}</b>. Set it to <b className="text-white">{here}</b> in your Upstox app and in UPSTOX_REDIRECT_URI to come back here automatically.</>}</p></div>}
      </div></Panel>
    </div>

    {s?.configured && <>
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Commodity available margin" value={f ? rs(f.available_margin) : '—'} sub={errs.funds || (f ? `payin ${rs(f.payin_amount)}` : '')} />
        <Stat label="Used margin" value={f ? rs(f.used_margin) : '—'} sub={f ? `SPAN ${rs(f.span_margin)} · exp ${rs(f.exposure_margin)}` : ''} />
        <Stat label="Upstox orders today" value={s.orders?.length ?? 0} sub={errs.orders || `${(s.trades || []).length} executed trade(s)`} />
        <Stat label="Broker positions" value={s.positions?.length ?? 0} sub={errs.positions || 'read-only sync'} />
      </div>

      <Panel className="mb-6" title="MCX Gold Contract Specs (fetched from Upstox)" right="lot qty, tick size, freeze limit & 1-lot margin">
        <Table rows={s.specs || []} empty="No contract specs loaded" cols={[
          { h: 'Product', f: (r: Any) => <b>{r.underlying}</b> },
          { h: 'Front contract', f: (r: Any) => r.trading_symbol || '—' },
          { h: 'Expiry', f: (r: Any) => r.expiry || '—' },
          { h: 'Gold / lot', num: true, f: (r: Any) => `${num(r.grams_per_lot, 0)} g (${num(r.qty_multiplier, 0)}×)` },
          { h: 'API lot_size', num: true, f: (r: Any) => num(r.lot_size, 0) },
          { h: 'Tick / Freeze', num: true, f: (r: Any) => `₹${num(r.tick_size, 0)} / ${r.freeze_lots || '—'} lots` },
          { h: '1-lot margin', num: true, f: (r: Any) => r.required_margin != null ? rs(r.required_margin) : <span className="text-mut">{r.margin_error ? 'n/a' : '—'}</span> },
          { h: 'Exchange leverage', num: true, f: (r: Any) => r.effective_leverage != null ? `${num(r.effective_leverage, 2)}×` : '—' },
        ]} />
      </Panel>

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Panel title={`Upstox Order Book (${s.orders?.length || 0})`} right={errs.orders ? <span className="text-down">{errs.orders}</span> : 'read-only'}>
          <Table rows={s.orders || []} empty="No Upstox orders today" cols={[
            { h: 'Contract', f: (r: Any) => r.trading_symbol || r.underlying },
            { h: 'Side', f: (r: Any) => <Tag v={r.transaction_type} /> },
            { h: 'Lots (Qty)', num: true, f: (r: Any) => `${num(r.lots, 0)} (${r.quantity})` },
            { h: 'Order / Avg', num: true, f: (r: Any) => `${num(r.price, 0)} / ${num(r.average_price, 0)}` },
            { h: 'Status', f: (r: Any) => <Tag v={r.status} /> },
            { h: 'Time', f: (r: Any) => String(r.order_timestamp || '').slice(11, 19) || '—' },
          ]} />
        </Panel>
        <Panel title={`Upstox Executed Trades (${s.trades?.length || 0})`} right={errs.trades ? <span className="text-down">{errs.trades}</span> : 'fills today'}>
          <Table rows={s.trades || []} empty="No executed trades on Upstox today" cols={[
            { h: 'Contract', f: (r: Any) => r.trading_symbol || r.underlying },
            { h: 'Side', f: (r: Any) => <Tag v={r.transaction_type} /> },
            { h: 'Lots (Qty)', num: true, f: (r: Any) => `${num(r.lots, 0)} (${r.quantity})` },
            { h: 'Fill price', num: true, f: (r: Any) => num(r.average_price, 2) },
            { h: 'Time', f: (r: Any) => String(r.exchange_timestamp || r.order_timestamp || '').slice(11, 19) || '—' },
          ]} />
        </Panel>
      </div>

      <Panel title={`Upstox Open / Day Positions (${s.positions?.length || 0})`} right={errs.positions ? <span className="text-down">{errs.positions}</span> : 'read-only'}>
        <Table rows={s.positions || []} empty="No Upstox positions" cols={[
          { h: 'Contract', f: (r: Any) => r.trading_symbol || r.underlying },
          { h: 'Product', f: (r: Any) => r.product },
          { h: 'Lots (Qty)', num: true, f: (r: Any) => `${num(r.lots, 2)} (${r.quantity})` },
          { h: 'Avg price', num: true, f: (r: Any) => num(r.average_price, 2) },
          { h: 'LTP', num: true, f: (r: Any) => num(r.last_price, 2) },
          { h: 'P&L', num: true, f: (r: Any) => <span className={tone(r.pnl)}>{rs(r.pnl)}</span> },
        ]} />
      </Panel>
    </>}
  </>
}
