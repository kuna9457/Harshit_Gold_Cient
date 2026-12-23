import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { Activity, Bot, Database, FlaskConical, History as HistoryIcon, Layers, LayoutDashboard, LogOut, Menu, Plug, Radio, ScrollText, Sigma, SlidersHorizontal, CandlestickChart } from 'lucide-react'
import { Any, ago, api, Me, num, Over, useAges, usePoll } from './lib'
import { Err } from './ui'
import Dashboard from './pages/Dashboard'
import Live from './pages/Live'
const Signals = lazy(() => import('./pages/Signals'))
const Trades = lazy(() => import('./pages/Trades'))
const Records = lazy(() => import('./pages/Records'))
const Strategy = lazy(() => import('./pages/Strategy'))
const Backtest15 = lazy(() => import('./pages/Backtest15'))
const Live15 = lazy(() => import('./pages/Live15'))
const Broker = lazy(() => import('./pages/Broker'))
const Settings = lazy(() => import('./pages/Settings'))
const Ticks = lazy(() => import('./pages/Ticks'))
const Depth = lazy(() => import('./pages/Depth'))
const Macro = lazy(() => import('./pages/Macro'))
const AiTrader = lazy(() => import('./pages/AiTrader'))
const NAV: Any[] = [['/', 'Dashboard', LayoutDashboard], ['/live', 'Live', Radio], ['/signals', 'Signals', Activity], ['/macro', 'Macro & Correlation', Sigma], ['/ai', 'AI Trader', Bot], ['/trades', 'Trade History', HistoryIcon], ['/records', 'Activity Logs', ScrollText], ['/ticks', 'Tick Data', Database], ['/depth', 'Market Depth', Layers], ['/settings', 'Settings & Backtest', FlaskConical], ['/backtest15', '15m Backtest', CandlestickChart], ['/live15', '15m Live (paper)', Radio], ['/strategy', 'Start Session', SlidersHorizontal], ['/broker', 'Broker', Plug]]
const Logo = () => <img src="/icon.svg" alt="" className="h-10 w-10" />

function Login({ onIn }: { onIn: () => void }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const go = async (e: Any) => { e.preventDefault(); setBusy(true); setErr(''); try { await api('/login', 'POST', { password: pw }); onIn() } catch (x: Any) { setErr(x.message) } finally { setBusy(false) } }
  return <div className="grid min-h-screen place-items-center p-4"><form onSubmit={go} className="w-full max-w-sm rounded-xl border border-line bg-panel p-8">
    <div className="mb-6 flex items-center gap-3"><Logo /><div><div className="text-lg font-bold">Gold MCX Bot</div><div className="text-sm text-mut">Daily macro strategy · paper</div></div></div>
    <Err m={err} /><label className="text-sm">Password<input type="password" autoFocus autoComplete="current-password" className="inp mt-1" value={pw} onChange={e => setPw(e.target.value)} /></label>
    <button className="btn btn-blue mt-5 w-full" disabled={busy || !pw}>{busy ? 'Logging in…' : 'Log in'}</button></form></div>
}
function TopBar({ d, err }: Any) {
  const a = useAges(), f = d?.feed, t = d?.token
  const I = ({ k, v, c = '' }: Any) => <span className="whitespace-nowrap text-mut">{k}: <b className={c || 'text-white'}>{v}</b></span>
  return <div className="flex min-h-10 flex-wrap items-center gap-x-6 gap-y-1 border-b border-line px-5 py-2 text-sm">
    <span className="flex items-center gap-2"><i className={`h-2.5 w-2.5 rounded-full ${err ? 'bg-down' : 'bg-up'}`} />{err ? 'OFFLINE' : 'CONNECTED'}</span>
    {d && <><I k="MCX" v={d.market_open ? 'OPEN' : 'CLOSED'} c={d.market_open ? 'text-up' : 'text-mut'} />
      <I k="Mode" v="PAPER" c="text-amb" />
      <I k="Upstox" v={t?.text || '—'} c={t?.ok ? 'text-up' : 'text-down'} />
      {d.session ? <><I k={f?.contract || d.session.underlying} v={f?.ltp ? num(f.ltp, 0) : '—'} />
        <span className="flex items-center gap-2 whitespace-nowrap text-mut"><i className={`h-2.5 w-2.5 rounded-full ${a.ok ? 'animate-pulse bg-up' : a.live ? 'bg-down' : 'bg-mut'}`} />Tick: <b className={a.ok ? 'text-up' : a.live ? 'text-down' : 'text-white'}>{ago(a.tick)}</b></span>
        <I k="Feed" v={f?.connected ? 'websocket' : 'down'} c={f?.connected ? 'text-up' : 'text-down'} /></>
        : <I k="Session" v="not running" c="text-mut" />}
      <I k="Storage" v={d.storage} c={d.storage === 'MongoDB' ? 'text-up' : 'text-amb'} />
      {d.storage_error && <span className="text-amb">⚠ MongoDB not reachable</span>}</>}
  </div>
}
/** Upstox sends the browser back to this site with ?code=…: swap it for a token on any page. */
function LoginReturn() {
  const nav = useNavigate(), done = useRef(false)
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code')
    if (done.current || !code) return
    done.current = true
    window.history.replaceState(null, '', window.location.pathname)
    api('/broker/token', 'POST', { value: code }).then(() => nav('/broker?ok=1')).catch(e => nav('/broker?err=' + encodeURIComponent(e.message)))
  }, [nav])
  return null
}
function Shell({ me, onOut }: Any) {
  const over = usePoll('/overview', 2000), [menu, setMenu] = useState(false)
  return <Me.Provider value={me}><Over.Provider value={over}><LoginReturn /><div className="flex min-h-screen">
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-panel transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menu ? '' : '-translate-x-full'}`}>
      <div className="flex items-center gap-3 border-b border-line p-4"><Logo /><div><div className="font-bold">Gold MCX Bot</div><div className="text-sm text-mut">Paper trading · {over.data?.version || ''}</div></div></div>
      <nav className="flex-1 overflow-y-auto p-2">{NAV.map(([to, t, I]) => <NavLink key={to} to={to} end onClick={() => setMenu(false)} className={({ isActive }) => `mb-1 flex items-center gap-3 rounded-lg px-4 py-2.5 ${isActive ? 'bg-sel text-white' : 'text-mut hover:text-white'}`}><I size={18} />{t}</NavLink>)}</nav>
      {me.login && <button className="flex cursor-pointer items-center gap-3 border-t border-line px-6 py-4 text-mut hover:text-white" onClick={async () => { await api('/logout', 'POST').catch(() => {}); onOut() }}><LogOut size={18} />Logout</button>}
    </aside>
    {menu && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMenu(false)} />}
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex items-start bg-bg lg:sticky lg:top-0 lg:z-20"><button aria-label="Menu" className="p-3 lg:hidden" onClick={() => setMenu(true)}><Menu size={20} /></button><div className="min-w-0 flex-1"><TopBar d={over.data} err={over.err} /></div></div>
      <main className="flex-1 p-4 sm:p-7"><Suspense fallback={<p className="text-mut">Loading…</p>}><Routes>
        <Route path="/" element={<Dashboard />} /><Route path="/live" element={<Live />} /><Route path="/signals" element={<Signals />} /><Route path="/trades" element={<Trades />} /><Route path="/records" element={<Records />} /><Route path="/strategy" element={<Strategy />} /><Route path="/broker" element={<Broker />} /><Route path="/settings" element={<Settings />} /><Route path="/backtest15" element={<Backtest15 />} /><Route path="/live15" element={<Live15 />} /><Route path="/ticks" element={<Ticks />} /><Route path="/depth" element={<Depth />} /><Route path="/macro" element={<Macro />} /><Route path="/ai" element={<AiTrader />} /><Route path="*" element={<Navigate to="/" />} />
      </Routes></Suspense></main>
      <footer className="border-t border-line p-4 text-center text-sm text-mut">© 2026 <b className="text-white">WelthWest</b> · Gold MCX Bot. Paper trading only; no orders are sent. Trading involves risk.</footer>
    </div></div></Over.Provider></Me.Provider>
}
export default function App() {
  const [me, setMe] = useState<Any>(undefined), [err, setErr] = useState('')
  const load = () => api('/me').then(x => { setMe(x); setErr('') }).catch(e => e.code === 401 ? setMe(null) : setErr(e.message))
  useEffect(() => { load(); const f = () => setMe(null); window.addEventListener('logged-out', f); return () => window.removeEventListener('logged-out', f) }, [])
  if (err && !me) return <div className="p-8"><Err m={err} /><button className="btn" onClick={load}>Try again</button></div>
  if (me === undefined) return null
  return me ? <Shell me={me} onOut={() => setMe(null)} /> : <Login onIn={load} />
}
