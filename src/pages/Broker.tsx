import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, ist, usePoll } from '../lib'
import { Err, Head, Ok, Panel } from '../ui'

export default function Broker() {
  const { data, err, reload } = usePoll('/broker', 30000), [q] = useSearchParams()
  const [v, setV] = useState(''), [msg, setMsg] = useState(q.get('ok') ? 'Upstox login saved ✅' : ''), [bad, setBad] = useState(q.get('err') || ''), [busy, setBusy] = useState(false)
  const t = data?.token, here = window.location.origin + '/'
  const save = async () => { setBusy(true); setMsg(''); setBad(''); try { await api('/broker/token', 'POST', { value: v }); setV(''); setMsg('Token saved ✅'); reload() } catch (e: any) { setBad(e.message) } finally { setBusy(false) } }
  return <><Head title="Broker" sub="Upstox: market data for the paper trader (read only, no orders)" /><Err m={err || bad} /><Ok m={msg} />
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title="Upstox" right={<span className={t?.ok ? 'text-up' : 'text-down'}>● {t?.text || '…'}</span>}><div className="space-y-2 text-sm">
        {t?.account && <p>Account: <b>{t.account}</b></p>}
        {t?.expires && <p>Token expires: <b>{ist(new Date(t.expires * 1000).toISOString())} IST</b></p>}
        {t?.note && <p className="text-mut">{t.note}</p>}
        <p className="text-mut">A daily login token expires at 03:30 IST. An <b className="text-white">Analytics Token</b> (Upstox Developer Apps → Analytics → Generate Token) lasts 1 year and needs no daily login.</p></div></Panel>
      <Panel title="Save a token"><div className="space-y-4 text-sm">
        <label className="block">Analytics Token, access token, login code or the redirect address<input className="inp mt-1" type="password" autoComplete="off" value={v} onChange={e => setV(e.target.value)} placeholder="paste here" /></label>
        <button className="btn btn-blue" disabled={busy || !v.trim()} onClick={save}>{busy ? 'Saving…' : 'Save token'}</button>
        {data?.login_url && <div className="border-t border-line pt-4"><h3 className="mb-2 font-semibold">Daily login</h3>
          <a className="btn" href={data.login_url}>🔐 Log in to Upstox</a>
          <p className="mt-2 text-mut">{data.redirect === here ? 'You come back here and the token is saved automatically.' : <>The redirect URL is <b className="text-white">{data.redirect}</b>. Set it to <b className="text-white">{here}</b> in your Upstox app and in UPSTOX_REDIRECT_URI to come back here automatically.</>}</p></div>}
      </div></Panel>
    </div></>
}
