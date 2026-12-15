# Aivorynth MVP

A local-first starter for an autonomous multi-agent SaaS prototype.

## Included
- React + Vite dashboard
- FastAPI backend
- SQLite task history
- Three-step agent pipeline: Researcher -> Strategist -> Writer
- Optional OpenAI API integration (API key stays on the backend)
- Demo mode when no API key is configured

## Requirements
- Python 3.11+
- Node.js 20+
- VS Code

## 1. Backend setup (Windows PowerShell)
Open a terminal in this folder:

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend/.env` and optionally add your OpenAI API key:
`OPENAI_API_KEY=your_key_here`

Run the backend:
```powershell
uvicorn app.main:app --reload
```
Backend: http://127.0.0.1:8000
API docs: http://127.0.0.1:8000/docs

If PowerShell blocks activation, run:
`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`
then activate again.

## 2. Frontend setup
Open a second VS Code terminal:

```powershell
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite, usually http://localhost:5173.

## 3. Test
Enter a business objective and click Run workflow. The task is saved in SQLite.
Without an API key, the backend uses clearly-labelled demo output.
With a valid key, each specialist agent calls the model sequentially.

## Project structure
```text
Aivorynth-MVP/
  backend/
    app/main.py
    .env.example
    requirements.txt
  frontend/
    index.html
    package.json
    vite.config.js
    src/main.jsx
    src/App.jsx
    src/styles.css
```

## Important before public launch
This is a learning/MVP foundation, not production-ready SaaS. Before accepting customers:
- Add proper authentication and organization-level authorization.
- Add approval gates before agents send emails, publish content, spend money, or modify customer systems.
- Add rate limits, quotas, billing, secret management, audit logs, backups and monitoring.
- Use PostgreSQL and a durable job queue for production workloads.
- Never commit `.env` or expose provider API keys in frontend code.
