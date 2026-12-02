# Gold MCX Bot: web frontend

React + Vite + Tailwind frontend for the Gold MCX paper-trading bot. It talks to the bot's FastAPI backend (`api.py`) under `/api`.

```bash
npm install
npm run dev      # http://localhost:5173, proxies /api to http://127.0.0.1:8000
npm run build    # writes dist/, which api.py serves at the site root
```

Set `VITE_API_URL` (see `.env.example`) only when the backend runs on a different address.

Pages: Dashboard, Live, Signals, Trade History, Activity Logs, Strategy & Session, Broker. Paper trading only: no orders are sent.
