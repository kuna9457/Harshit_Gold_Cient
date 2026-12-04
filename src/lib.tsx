import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
export type Any = any
export class ApiError extends Error { constructor(public code: number, m: string) { super(m) } }
// VITE_API_URL = backend address (empty = same address as this page)
// a trailing /api is dropped, because every call already starts with /api
const BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/, '')
const KEY = 'gold_token'
// the login token (never the password) stays in this browser until Logout or until the server password changes
const token = {
  get: () => { try { const t = localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ''; if (t) localStorage.setItem(KEY, t); return t } catch { return '' } },
  set: (t: string) => { try { sessionStorage.removeItem(KEY); t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY) } catch { /* private mode */ } }
}
export async function api(path: string, method = 'GET', body?: Any): Promise<Any> {
  let r: Response
  try {
    r = await fetch(BASE + '/api' + path, { method, credentials: 'same-origin',
      headers: { 'X-Requested-With': 'nexus', ...(BASE && token.get() ? { Authorization: 'Bearer ' + token.get() } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch { throw new ApiError(0, 'Cannot reach the server') }
  const d = await r.json().catch(() => null)
  if (!r.ok) {
    if (r.status === 401 && path !== '/login') window.dispatchEvent(new Event('logged-out'))
    throw new ApiError(r.status, typeof d?.detail === 'string' ? d.detail : `Server error ${r.status}`)
  }
  if (path === '/login') token.set(d?.token || '')
  if (path === '/logout') token.set('')
  return d
}
/** Saves a file from the API (sends the login token, which a plain link cannot). */
export async function download(path: string, name: string) {
  const r = await fetch(BASE + '/api' + path, { credentials: 'same-origin', headers: BASE && token.get() ? { Authorization: 'Bearer ' + token.get() } : {} })
  if (!r.ok) throw new ApiError(r.status, `Download failed (${r.status})`)
  const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export function usePoll(path: string | null, ms = 0) {
  const [data, setData] = useState<Any>(null), [err, setErr] = useState(''), [at, setAt] = useState(0)
  const seq = useRef(0)
  const load = useCallback(async () => {
    if (!path) return
    const n = ++seq.current
    try { const d = await api(path); if (n === seq.current) { setData(d); setErr(''); setAt(Date.now()) } }
    catch (e: Any) { if (n === seq.current) setErr(e.message) }
  }, [path])
  useEffect(() => {
    load()
    if (!ms) return
    const t = setInterval(() => { if (!document.hidden) load() }, ms)
    return () => clearInterval(t)
  }, [load, ms])
  return { data, err, at, reload: load }
}
export const Me = createContext<{ role: string; control: boolean; demo: boolean }>({ role: '', control: false, demo: false })
export const useMe = () => useContext(Me)
export const Over = createContext<{ data: Any; err: string; at: number; reload: () => void }>({ data: null, err: '', at: 0, reload: () => {} })
export const useOver = () => useContext(Over)
/** Seconds since the last websocket message, counting up every second between refreshes. */
export function useAges() {
  const { data, at } = useOver(), [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  const f = data?.feed, gone = at ? (Date.now() - at) / 1000 : 0
  const add = (v: Any) => v === null || v === undefined ? null : Math.max(0, v + gone)
  const tickAge = add(f?.tick_age), live = !!(f?.connected && data?.market_open)
  return { tick: tickAge, trade: add(f?.trade_age), live, ok: live && tickAge !== null && tickAge < 20 }
}
export const ago = (s: Any) => s === null || s === undefined ? '—' : s < 90 ? `${Math.round(s)}s ago` : s < 5400 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`
export const num = (v: Any, d = 2) => v === null || v === undefined || v === '' || isNaN(v) ? '—' : Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })
export const rs = (v: Any, d = 0) => v === null || v === undefined ? '—' : (v < 0 ? '-₹' : '₹') + num(Math.abs(v), d)
export const tone = (v: Any) => v > 0 ? 'text-up' : v < 0 ? 'text-down' : 'text-mut'
export const tm = (x: Any) => x ? String(x).slice(11, 19) : ''
/** UTC ISO text -> IST 'YYYY-MM-DD HH:MM' */
export const ist = (x: Any, sec = false) => { if (!x) return ''; const d = new Date(String(x).endsWith('Z') || /[+-]\d\d:\d\d$/.test(String(x)) ? x : x + 'Z'); if (isNaN(+d)) return String(x); return new Date(+d + 5.5 * 3600e3).toISOString().slice(0, sec ? 19 : 16).replace('T', ' ') }
export const day = (x: Any) => x ? String(x).slice(0, 10) : ''
export const pct = (v: Any, d = 2) => v === null || v === undefined || isNaN(v) ? '—' : (v > 0 ? '+' : '') + Number(v).toFixed(d) + '%'
export const dt = (x: Any) => x ? String(x).slice(0, 16).replace('T', ' ') : ''
export function csv(name: string, rows: Any[]) {
  if (!rows.length) return
  const keys = Object.keys(rows[0]).filter(k => typeof rows[0][k] !== 'object' || rows[0][k] === null)
  const q = (v: Any) => { let s = v === null || v === undefined || typeof v === 'object' ? '' : String(v); if (/^[=+@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"' }
  const blob = new Blob(['\ufeff' + [keys.map(q).join(','), ...rows.map(r => keys.map(k => q(r[k])).join(','))].join('\n')], { type: 'text/csv' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}
