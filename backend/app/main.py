import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
import uuid

from collections.abc import Iterator
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from google import genai
from pydantic import BaseModel, Field


# ==================================================
# CONFIGURATION
# ==================================================

BASE_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BASE_DIR.parent
FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"

load_dotenv(BASE_DIR / ".env")

DB_PATH = Path(
    os.getenv("DB_PATH", str(BASE_DIR / "aivorynth.db"))
).resolve()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()

GEMINI_MODEL = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.5-flash-lite"
).strip()

runtime_config = {
    "demo_mode": os.getenv("DEMO_MODE", "false").strip().lower() == "true"
}

_default_fallbacks = [
    GEMINI_MODEL,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
]

FALLBACK_MODELS = list(dict.fromkeys(m for m in _default_fallbacks if m))

gemini_client = (
    genai.Client(api_key=GEMINI_API_KEY)
    if GEMINI_API_KEY
    else None
)


# ==================================================
# PASSWORD HASHING (PBKDF2-HMAC-SHA256)
# ==================================================

def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    )
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    )
    return hmac.compare_digest(dk.hex(), expected_hex)


# ==================================================
# FASTAPI APPLICATION
# ==================================================

app = FastAPI(
    title="Aivorynth API",
    description="Autonomous Multi-Agent Intelligence Platform",
    version="1.0.0"
)

raw_origins = os.getenv(
    "FRONTEND_ORIGINS",
    os.getenv("FRONTEND_ORIGIN", "http://localhost:5173,http://127.0.0.1:8000,http://localhost:8000")
)
allowed_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================================================
# REQUEST MODELS
# ==================================================

class TaskRequest(BaseModel):

    objective: str = Field(
        min_length=8,
        max_length=3000
    )
    agent_ids: list[str] | None = None


class AgentCreate(BaseModel):

    name: str = Field(min_length=2, max_length=80)
    role: str = Field(min_length=2, max_length=120)
    instructions: str = Field(min_length=10, max_length=3000)
    model: str = Field(default="gemini-3.5-flash-lite", max_length=80)
    color: str = Field(default="violet", max_length=20)


class AgentUpdate(BaseModel):

    name: str = Field(min_length=2, max_length=80)
    role: str = Field(min_length=2, max_length=120)
    instructions: str = Field(min_length=10, max_length=3000)
    model: str = Field(default="gemini-3.5-flash-lite", max_length=80)
    color: str = Field(default="violet", max_length=20)


class WorkflowSave(BaseModel):

    name: str = Field(min_length=2, max_length=100)
    nodes: list[dict[str, Any]]
    edges: list[dict[str, Any]]


class DemoModeUpdate(BaseModel):

    demo_mode: bool


class AuthRegister(BaseModel):

    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=150)
    mobile: str = Field(min_length=10, max_length=15)
    company: str = Field(default="My Workspace", max_length=120)
    password: str = Field(min_length=6, max_length=128)
    plan: str = Field(default="Starter", max_length=40)
    payment_method: str = Field(default="Free Trial", max_length=120)


class AuthLogin(BaseModel):

    identifier: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=1, max_length=128)
    plan: str | None = None
    payment_method: str | None = None


class AuthForgotPassword(BaseModel):

    identifier: str = Field(min_length=3, max_length=150)
    new_password: str = Field(min_length=6, max_length=128)


class ProfileUpdate(BaseModel):

    full_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=150)
    mobile: str = Field(min_length=10, max_length=15)
    company: str = Field(default="My Workspace", max_length=120)
    photo: str = Field(default="")


class PlanUpdate(BaseModel):

    plan: str = Field(min_length=2, max_length=40)
    payment_method: str = Field(min_length=2, max_length=120)


# ==================================================
# DATABASE
# ==================================================

def db() -> sqlite3.Connection:

    DB_PATH.parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(DB_PATH)

    conn.row_factory = sqlite3.Row

    return conn


def serialize_user(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "fullName": row["full_name"],
        "name": row["full_name"],
        "email": row["email"],
        "mobile": row["mobile"],
        "company": row["company"],
        "plan": row["plan"],
        "paymentMethod": row["payment_method"],
        "photo": row["photo"] or "",
        "createdAt": row["created_at"],
    }


def init_db() -> None:

    with db() as conn:

        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                mobile TEXT UNIQUE NOT NULL,
                company TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                plan TEXT NOT NULL DEFAULT 'Starter',
                payment_method TEXT NOT NULL DEFAULT 'Free Trial',
                photo TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY,
                objective TEXT NOT NULL,
                status TEXT NOT NULL,
                result TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS agents (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                role TEXT NOT NULL,
                instructions TEXT NOT NULL,
                model TEXT NOT NULL,
                color TEXT NOT NULL,
                is_default INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS workflows (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                nodes_json TEXT NOT NULL,
                edges_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        demo_exists = conn.execute(
            "SELECT id FROM users WHERE email = ?",
            ("demo@aivorynth.ai",),
        ).fetchone()
        if demo_exists is None:
            conn.execute(
                """
                INSERT INTO users
                (id, full_name, email, mobile, company, password_hash, plan, payment_method, photo, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    "usr-demo0001",
                    "Sasan Reddy",
                    "demo@aivorynth.ai",
                    "9876543210",
                    "Aivorynth Labs",
                    hash_password("demo1234"),
                    "Pro",
                    "Demo Workspace",
                    "",
                    datetime.now(timezone.utc).isoformat(),
                ),
            )

        count = conn.execute("SELECT COUNT(*) FROM agents").fetchone()[0]
        if count == 0:
            now = datetime.now(timezone.utc).isoformat()
            default_agents = [
                (
                    "default-research",
                    "Research Agent",
                    "Research & discovery",
                    "You are a professional business research analyst. Identify the main objective, target audience, market opportunities, competitor considerations, research questions, business assumptions, and potential risks. Do not invent facts or citations.",
                    GEMINI_MODEL,
                    "violet",
                    1,
                    now,
                ),
                (
                    "default-strategy",
                    "Strategy Agent",
                    "Planning & decisions",
                    "You are an experienced business strategist. Convert the objective and research notes into a practical business strategy including strategic objectives, business priorities, implementation steps, required resources, success measurements, and risk mitigation.",
                    GEMINI_MODEL,
                    "blue",
                    1,
                    now,
                ),
                (
                    "default-writer",
                    "Writer Agent",
                    "Deliverable creation",
                    "You are an expert professional business writer. Create the final deliverable using the research and strategy provided, including a professional title, executive summary, detailed explanation, action plan, recommendations, and implementation checklist.",
                    GEMINI_MODEL,
                    "orange",
                    1,
                    now,
                ),
            ]
            conn.executemany(
                """
                INSERT INTO agents
                (id, name, role, instructions, model, color, is_default, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                default_agents,
            )

        conn.execute(
            """
            UPDATE agents
            SET model = ?
            WHERE model IN ('gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite')
            """,
            (GEMINI_MODEL,),
        )


@app.on_event("startup")
def startup() -> None:

    init_db()


# ==================================================
# AUTHENTICATION & USER PROFILE ENDPOINTS
# ==================================================

@app.post("/api/auth/register")
def register_user(payload: AuthRegister) -> dict[str, Any]:

    clean_name = payload.full_name.strip()
    clean_email = payload.email.strip().lower()
    clean_mobile = "".join(ch for ch in payload.mobile if ch.isdigit())
    clean_company = payload.company.strip() or "My Workspace"

    if "@" not in clean_email or "." not in clean_email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    if len(clean_mobile) != 10:
        raise HTTPException(status_code=400, detail="Please enter a valid 10-digit mobile number.")

    with db() as conn:

        existing = conn.execute(
            "SELECT id FROM users WHERE email = ? OR mobile = ?",
            (clean_email, clean_mobile),
        ).fetchone()

        if existing:
            raise HTTPException(
                status_code=409,
                detail="An account with this email or mobile number already exists. Please sign in.",
            )

        user_id = f"usr-{uuid.uuid4().hex[:8]}"
        created_at = datetime.now(timezone.utc).isoformat()
        pw_hash = hash_password(payload.password)

        conn.execute(
            """
            INSERT INTO users
            (id, full_name, email, mobile, company, password_hash, plan, payment_method, photo, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?)
            """,
            (
                user_id,
                clean_name,
                clean_email,
                clean_mobile,
                clean_company,
                pw_hash,
                payload.plan.strip() or "Starter",
                payload.payment_method.strip() or "Free Trial",
                created_at,
            ),
        )

        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    return serialize_user(row)


@app.post("/api/auth/login")
def login_user(payload: AuthLogin) -> dict[str, Any]:

    raw_id = payload.identifier.strip()
    clean_email = raw_id.lower()
    clean_mobile = "".join(ch for ch in raw_id if ch.isdigit())

    with db() as conn:

        if len(clean_mobile) == 10 and "@" not in raw_id:
            row = conn.execute(
                "SELECT * FROM users WHERE mobile = ?",
                (clean_mobile,),
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT * FROM users WHERE email = ?",
                (clean_email,),
            ).fetchone()

        if row is None:
            raise HTTPException(
                status_code=404,
                detail="No account found with that email or mobile number. Switch to Register to create one.",
            )

        if not verify_password(payload.password, row["password_hash"]):
            raise HTTPException(
                status_code=401,
                detail="Incorrect password. Try again or click Forgot password.",
            )

        if payload.plan and payload.payment_method:
            conn.execute(
                "UPDATE users SET plan = ?, payment_method = ? WHERE id = ?",
                (payload.plan.strip(), payload.payment_method.strip(), row["id"]),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()

    return serialize_user(row)


@app.post("/api/auth/forgot-password")
def reset_password(payload: AuthForgotPassword) -> dict[str, str]:

    raw_id = payload.identifier.strip()
    clean_email = raw_id.lower()
    clean_mobile = "".join(ch for ch in raw_id if ch.isdigit())

    with db() as conn:

        if len(clean_mobile) == 10 and "@" not in raw_id:
            row = conn.execute(
                "SELECT id FROM users WHERE mobile = ?",
                (clean_mobile,),
            ).fetchone()
        else:
            row = conn.execute(
                "SELECT id FROM users WHERE email = ?",
                (clean_email,),
            ).fetchone()

        if row is None:
            raise HTTPException(
                status_code=404,
                detail="No registered account found with that email or mobile number.",
            )

        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (hash_password(payload.new_password), row["id"]),
        )

    return {"status": "password_updated"}


@app.get("/api/auth/users/{user_id}")
def get_user_profile(user_id: str) -> dict[str, Any]:

    with db() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    if row is None:
        raise HTTPException(status_code=404, detail="User session not found.")

    return serialize_user(row)


@app.put("/api/auth/profile/{user_id}")
def update_user_profile(user_id: str, payload: ProfileUpdate) -> dict[str, Any]:

    clean_name = payload.full_name.strip()
    clean_email = payload.email.strip().lower()
    clean_mobile = "".join(ch for ch in payload.mobile if ch.isdigit())
    clean_company = payload.company.strip() or "My Workspace"

    if "@" not in clean_email or "." not in clean_email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    if len(clean_mobile) != 10:
        raise HTTPException(status_code=400, detail="Mobile number must be exactly 10 digits.")

    with db() as conn:

        existing_user = conn.execute("SELECT id FROM users WHERE id = ?", (user_id,)).fetchone()
        if existing_user is None:
            raise HTTPException(status_code=404, detail="User not found.")

        conflict = conn.execute(
            "SELECT id FROM users WHERE (email = ? OR mobile = ?) AND id != ?",
            (clean_email, clean_mobile, user_id),
        ).fetchone()
        if conflict:
            raise HTTPException(
                status_code=409,
                detail="Another account already uses that email or mobile number.",
            )

        conn.execute(
            """
            UPDATE users
            SET full_name = ?, email = ?, mobile = ?, company = ?, photo = ?
            WHERE id = ?
            """,
            (clean_name, clean_email, clean_mobile, clean_company, payload.photo, user_id),
        )

        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    return serialize_user(row)


@app.put("/api/auth/plan/{user_id}")
def update_user_plan(user_id: str, payload: PlanUpdate) -> dict[str, Any]:

    with db() as conn:

        existing_user = conn.execute("SELECT id FROM users WHERE id = ?", (user_id,)).fetchone()
        if existing_user is None:
            raise HTTPException(status_code=404, detail="User not found.")

        conn.execute(
            "UPDATE users SET plan = ?, payment_method = ? WHERE id = ?",
            (payload.plan.strip(), payload.payment_method.strip(), user_id),
        )

        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    return serialize_user(row)


# ==================================================
# GEMINI AI AGENT ENGINE (WITH DEMO MODE & FALLBACK)
# ==================================================

def run_agent(
    agent_name: str,
    instructions: str,
    context: str,
    preferred_model: str | None = None
) -> str:

    """Execute an AI agent using Google Gemini with retry and model fallback."""

    if runtime_config["demo_mode"]:
        print(f"[AIVORYNTH DEMO] Running {agent_name} in Demo Mode...")
        time.sleep(0.8)
        if "Research" in agent_name:
            return (
                "### Market & Audience Analysis (Demo Mode)\n"
                "- **Target Audience:** Digital-first buyers & decision-makers (ages 25–48).\n"
                "- **Market Opportunity:** High demand for transparent, automated workflows.\n"
                "- **Competitor Gap:** Existing tools lack unified multi-agent orchestration.\n"
                "- **Key Assumption:** Initial launch targets early-adopter SMBs."
            )
        if "Strategy" in agent_name:
            return (
                "### Strategic Execution Plan (Demo Mode)\n"
                "- **Positioning:** Lead with measurable ROI and human-in-the-loop safety.\n"
                "- **30-Day Rollout:** Week 1 Education -> Week 2 Case Studies -> Week 3 Live Demo -> Week 4 Launch Offer.\n"
                "- **Primary KPI:** Qualified registrations and 3x target conversion rate."
            )
        if "Writer" in agent_name:
            return (
                "### Executive Deliverable & Action Plan (Demo Mode)\n"
                "- **Campaign Headline:** 'Turn Business Objectives Into Completed Work.'\n"
                "- **2-Week Content Calendar:** 4 LinkedIn posts, 2 product walkthroughs, 1 launch webinar.\n"
                "- **Implementation Checklist:** Finalize landing page, configure tracking, approve assets, publish."
            )
        return (
            f"### {agent_name} Specialist Output (Demo Mode)\n"
            f"- **Applied Instructions:** {instructions[:140]}...\n"
            "- **Key Findings:** Tailored audit and recommendations generated for your objective.\n"
            "- **Next Actions:** Review specialist output and incorporate into final launch plan."
        )

    if gemini_client is None:

        raise RuntimeError(
            "Gemini API key is missing. "
            "Check GEMINI_API_KEY in backend/.env"
        )

    prompt = f"""
You are {agent_name}, a specialized AI agent
inside the Aivorynth autonomous intelligence platform.

YOUR ROLE AND INSTRUCTIONS:
{instructions}

TASK CONTEXT:
{context}

IMPORTANT RULES:

1. Provide accurate and useful information.
2. Do not invent facts, statistics or references.
3. Clearly identify assumptions and unknown information.
4. Use professional and structured formatting.
5. Provide practical and actionable recommendations.
"""

    models_to_try = list(
        dict.fromkeys(
            m for m in ([preferred_model] + FALLBACK_MODELS) if m
        )
    )

    retries_per_model = 2
    retryable_errors = [429, 500, 503, 504]
    last_error: Exception | None = None

    for model_name in models_to_try:
        for attempt in range(retries_per_model):
            try:
                print(
                    f"[AIVORYNTH] Running {agent_name} "
                    f"on {model_name} (Attempt {attempt + 1}/{retries_per_model})"
                )

                response = gemini_client.models.generate_content(
                    model=model_name,
                    contents=prompt
                )

                if not response.text:
                    raise RuntimeError(
                        f"{agent_name} returned an empty response."
                    )

                print(
                    f"[AIVORYNTH] {agent_name} completed successfully "
                    f"using {model_name}."
                )

                return response.text.strip()

            except Exception as exc:

                last_error = exc

                error_code = getattr(
                    exc,
                    "code",
                    getattr(exc, "status_code", None)
                )

                try:
                    error_code = int(error_code)
                except (TypeError, ValueError):
                    error_code = None

                if error_code == 404:
                    print(
                        f"[AIVORYNTH] Model {model_name} not available (404). "
                        f"Switching to next fallback model..."
                    )
                    break

                is_network_error = error_code is None and any(
                    word in str(exc).lower() for word in ["disconnected", "timeout", "connection", "reset"]
                )
                if error_code in retryable_errors or is_network_error:

                    if attempt < retries_per_model - 1:
                        wait_time = 15 if error_code == 429 else 2 ** (attempt + 1)

                        print(
                            f"[AIVORYNTH] {agent_name} temporarily unavailable "
                            f"on {model_name} (Error {error_code}). "
                            f"Retrying in {wait_time} seconds..."
                        )
                        time.sleep(wait_time)
                        continue
                    else:
                        print(
                            f"[AIVORYNTH] {model_name} still unavailable "
                            f"(Error {error_code}). Switching to next fallback model..."
                        )
                        break

                raise RuntimeError(
                    f"{agent_name} Gemini execution failed: {exc}"
                ) from exc

    raise RuntimeError(
        f"{agent_name} failed across all fallback models "
        f"({', '.join(models_to_try)}): {last_error}"
    ) from last_error


# ==================================================
# HEALTH & EXECUTION MODE
# ==================================================

@app.get("/api/health")
def health() -> dict[str, Any]:

    return {
        "status": "ok",
        "service": "aivorynth-api",
        "ai_provider": "Google Gemini",
        "primary_model": GEMINI_MODEL,
        "fallback_models": FALLBACK_MODELS,
        "demo_mode": runtime_config["demo_mode"],
        "api_key_configured": bool(GEMINI_API_KEY),
        "frontend_bundle_ready": FRONTEND_DIST.exists(),
    }


@app.post("/api/settings/demo-mode")
def set_demo_mode(payload: DemoModeUpdate) -> dict[str, Any]:

    if not payload.demo_mode and not GEMINI_API_KEY:
        raise HTTPException(
            status_code=400,
            detail="Cannot enable Live Gemini API: GEMINI_API_KEY is missing in backend/.env"
        )

    runtime_config["demo_mode"] = payload.demo_mode
    mode_label = "Demo Mode" if payload.demo_mode else f"Live Gemini ({GEMINI_MODEL})"
    print(f"[AIVORYNTH] Switched execution mode to: {mode_label}")

    return {
        "demo_mode": runtime_config["demo_mode"],
        "primary_model": GEMINI_MODEL
    }


# ==================================================
# AGENT STUDIO ENDPOINTS
# ==================================================

@app.get("/api/agents")
def list_agents() -> list[dict[str, Any]]:

    with db() as conn:

        rows = conn.execute("""
            SELECT id, name, role, instructions, model, color, is_default, created_at
            FROM agents
            ORDER BY is_default DESC, created_at ASC
        """).fetchall()

    return [dict(row) for row in rows]


@app.post("/api/agents")
def create_agent(payload: AgentCreate) -> dict[str, Any]:

    agent_id = f"agent-{uuid.uuid4().hex[:8]}"
    created_at = datetime.now(timezone.utc).isoformat()
    allowed_colors = {"violet", "blue", "orange"}
    color = payload.color if payload.color in allowed_colors else "violet"

    with db() as conn:

        conn.execute(
            """
            INSERT INTO agents
            (id, name, role, instructions, model, color, is_default, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 0, ?)
            """,
            (
                agent_id,
                payload.name.strip(),
                payload.role.strip(),
                payload.instructions.strip(),
                payload.model.strip() or GEMINI_MODEL,
                color,
                created_at,
            ),
        )

    return {
        "id": agent_id,
        "name": payload.name.strip(),
        "role": payload.role.strip(),
        "instructions": payload.instructions.strip(),
        "model": payload.model.strip() or GEMINI_MODEL,
        "color": color,
        "is_default": 0,
        "created_at": created_at,
    }


@app.put("/api/agents/{agent_id}")
def update_agent(agent_id: str, payload: AgentUpdate) -> dict[str, Any]:

    allowed_colors = {"violet", "blue", "orange"}
    color = payload.color if payload.color in allowed_colors else "violet"
    clean_name = payload.name.strip()
    clean_role = payload.role.strip()
    clean_instructions = payload.instructions.strip()
    clean_model = payload.model.strip() or GEMINI_MODEL

    with db() as conn:

        row = conn.execute(
            "SELECT id, is_default, created_at FROM agents WHERE id = ?",
            (agent_id,),
        ).fetchone()

        if row is None:
            raise HTTPException(status_code=404, detail="Agent not found")

        conn.execute(
            """
            UPDATE agents
            SET name = ?, role = ?, instructions = ?, model = ?, color = ?
            WHERE id = ?
            """,
            (clean_name, clean_role, clean_instructions, clean_model, color, agent_id),
        )

        updated = conn.execute(
            """
            SELECT id, name, role, instructions, model, color, is_default, created_at
            FROM agents WHERE id = ?
            """,
            (agent_id,),
        ).fetchone()

    return dict(updated)


@app.delete("/api/agents/{agent_id}")
def delete_agent(agent_id: str) -> dict[str, str]:

    with db() as conn:

        row = conn.execute(
            "SELECT is_default FROM agents WHERE id = ?",
            (agent_id,),
        ).fetchone()

        if row is None:
            raise HTTPException(status_code=404, detail="Agent not found")

        if row["is_default"] == 1:
            raise HTTPException(
                status_code=400,
                detail="Core platform agents cannot be deleted."
            )

        conn.execute("DELETE FROM agents WHERE id = ?", (agent_id,))

    return {"status": "deleted", "id": agent_id}


# ==================================================
# VISUAL WORKFLOWS (SQLITE PERSISTENCE)
# ==================================================

@app.get("/api/workflows")
def list_workflows() -> list[dict[str, Any]]:

    with db() as conn:

        rows = conn.execute("""
            SELECT id, name, nodes_json, edges_json, updated_at
            FROM workflows
            ORDER BY updated_at DESC
            LIMIT 20
        """).fetchall()

    results: list[dict[str, Any]] = []
    for row in rows:
        results.append({
            "id": row["id"],
            "name": row["name"],
            "nodes": json.loads(row["nodes_json"]),
            "edges": json.loads(row["edges_json"]),
            "updated_at": row["updated_at"],
        })
    return results


@app.post("/api/workflows")
def save_workflow(payload: WorkflowSave) -> dict[str, Any]:

    clean_name = payload.name.strip()
    updated_at = datetime.now(timezone.utc).isoformat()
    nodes_str = json.dumps(payload.nodes)
    edges_str = json.dumps(payload.edges)

    with db() as conn:

        existing = conn.execute(
            "SELECT id FROM workflows WHERE LOWER(name) = LOWER(?)",
            (clean_name,),
        ).fetchone()

        if existing:
            wf_id = existing["id"]
            conn.execute(
                """
                UPDATE workflows
                SET name = ?, nodes_json = ?, edges_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (clean_name, nodes_str, edges_str, updated_at, wf_id),
            )
        else:
            wf_id = f"wf-{uuid.uuid4().hex[:8]}"
            conn.execute(
                """
                INSERT INTO workflows
                (id, name, nodes_json, edges_json, updated_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (wf_id, clean_name, nodes_str, edges_str, updated_at),
            )

    return {
        "id": wf_id,
        "name": clean_name,
        "nodes": payload.nodes,
        "edges": payload.edges,
        "updated_at": updated_at,
    }


@app.delete("/api/workflows/{workflow_id}")
def delete_workflow(workflow_id: str) -> dict[str, str]:

    with db() as conn:

        row = conn.execute(
            "SELECT id FROM workflows WHERE id = ?",
            (workflow_id,),
        ).fetchone()

        if row is None:
            raise HTTPException(status_code=404, detail="Workflow not found")

        conn.execute("DELETE FROM workflows WHERE id = ?", (workflow_id,))

    return {"status": "deleted", "id": workflow_id}


# ==================================================
# TASK HISTORY & MULTI-AGENT WORKFLOWS
# ==================================================

def resolve_selected_agents(agent_ids: list[str] | None) -> list[dict[str, Any]]:
    with db() as conn:
        all_agents = [
            dict(r)
            for r in conn.execute("""
                SELECT id, name, role, instructions, model, color, is_default
                FROM agents
                ORDER BY is_default DESC, created_at ASC
            """).fetchall()
        ]

    if agent_ids:
        agent_map = {a["id"]: a for a in all_agents}
        selected = [agent_map[aid] for aid in agent_ids if aid in agent_map]
    else:
        selected = all_agents

    if not selected:
        raise HTTPException(
            status_code=400,
            detail="Select at least one agent to run the workflow."
        )
    return selected


@app.get("/api/tasks")
def list_tasks() -> list[dict[str, Any]]:

    with db() as conn:

        rows = conn.execute("""
            SELECT id, objective, status, result, created_at
            FROM tasks
            ORDER BY created_at DESC
            LIMIT 25
        """).fetchall()

    return [dict(row) for row in rows]


@app.post("/api/tasks/stream")
def stream_task(request: TaskRequest) -> StreamingResponse:

    selected_agents = resolve_selected_agents(request.agent_ids)
    task_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()
    total = len(selected_agents)

    def event_generator() -> Iterator[str]:
        yield json.dumps({
            "type": "start",
            "total": total,
            "agents": [
                {"id": a["id"], "name": a["name"], "role": a["role"]}
                for a in selected_agents
            ],
        }) + "\n"

        try:
            sections: list[str] = ["# AIVORYNTH - FINAL AI REPORT"]
            prior_outputs: list[str] = []

            for idx, agent in enumerate(selected_agents, start=1):
                yield json.dumps({
                    "type": "agent_start",
                    "index": idx,
                    "total": total,
                    "agent": {
                        "id": agent["id"],
                        "name": agent["name"],
                        "role": agent["role"],
                        "model": agent["model"],
                    },
                }) + "\n"

                if idx > 1 and not runtime_config["demo_mode"]:
                    time.sleep(3)

                if prior_outputs:
                    context = (
                        f"OBJECTIVE:\n{request.objective}\n\n"
                        f"PREVIOUS AGENT OUTPUTS:\n" + "\n\n".join(prior_outputs)
                    )
                else:
                    context = request.objective

                output = run_agent(
                    agent["name"],
                    agent["instructions"],
                    context,
                    preferred_model=agent["model"],
                )

                prior_outputs.append(f"--- {agent['name'].upper()} ---\n{output}")
                sections.append(f"## {idx}. {agent['name']}\n\n{output}")

                yield json.dumps({
                    "type": "agent_done",
                    "index": idx,
                    "total": total,
                    "agent": {
                        "id": agent["id"],
                        "name": agent["name"],
                    },
                }) + "\n"

            result = "\n\n".join(sections)

            with db() as conn:
                conn.execute(
                    """
                    INSERT INTO tasks
                    (id, objective, status, result, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (task_id, request.objective, "completed", result, created_at),
                )

            yield json.dumps({
                "type": "complete",
                "task": {
                    "id": task_id,
                    "objective": request.objective,
                    "status": "completed",
                    "result": result,
                    "created_at": created_at,
                },
            }) + "\n"

        except Exception as exc:
            err_msg = f"Workflow failed: {type(exc).__name__}: {exc}"
            print(f"[AIVORYNTH ERROR] {err_msg}")
            with db() as conn:
                conn.execute(
                    """
                    INSERT INTO tasks
                    (id, objective, status, result, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (task_id, request.objective, "failed", err_msg, created_at),
                )
            yield json.dumps({
                "type": "error",
                "detail": err_msg,
            }) + "\n"

    return StreamingResponse(
        event_generator(),
        media_type="application/x-ndjson",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/tasks")
def create_task(request: TaskRequest) -> dict[str, Any]:

    selected_agents = resolve_selected_agents(request.agent_ids)
    task_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc).isoformat()

    try:

        sections: list[str] = ["# AIVORYNTH - FINAL AI REPORT"]
        prior_outputs: list[str] = []

        for idx, agent in enumerate(selected_agents, start=1):
            if idx > 1 and not runtime_config["demo_mode"]:
                time.sleep(3)

            if prior_outputs:
                context = (
                    f"OBJECTIVE:\n{request.objective}\n\n"
                    f"PREVIOUS AGENT OUTPUTS:\n" + "\n\n".join(prior_outputs)
                )
            else:
                context = request.objective

            output = run_agent(
                agent["name"],
                agent["instructions"],
                context,
                preferred_model=agent["model"],
            )

            prior_outputs.append(f"--- {agent['name'].upper()} ---\n{output}")
            sections.append(f"## {idx}. {agent['name']}\n\n{output}")

        result = "\n\n".join(sections)
        status = "completed"

    except Exception as exc:

        status = "failed"
        result = f"Workflow failed: {type(exc).__name__}: {exc}"
        print(f"[AIVORYNTH ERROR] {result}")

    with db() as conn:

        conn.execute("""
            INSERT INTO tasks
            (id, objective, status, result, created_at)
            VALUES (?, ?, ?, ?, ?)
        """, (
            task_id,
            request.objective,
            status,
            result,
            created_at
        ))

    if status == "failed":

        raise HTTPException(
            status_code=502,
            detail=result
        )

    return {
        "id": task_id,
        "objective": request.objective,
        "status": status,
        "result": result,
        "created_at": created_at
    }


# ==================================================
# PRODUCTION FRONTEND BUNDLE SERVING (SPA)
# ==================================================

if (FRONTEND_DIST / "assets").is_dir():
    app.mount(
        "/assets",
        StaticFiles(directory=str(FRONTEND_DIST / "assets")),
        name="frontend-assets",
    )


@app.get("/{full_path:path}", include_in_schema=False)
def serve_spa(full_path: str) -> Any:

    if full_path.startswith("api/") or full_path == "api":
        raise HTTPException(status_code=404, detail="API endpoint not found")

    if FRONTEND_DIST.is_dir():
        candidate = (FRONTEND_DIST / full_path).resolve()
        if (
            full_path
            and str(candidate).startswith(str(FRONTEND_DIST.resolve()))
            and candidate.is_file()
        ):
            return FileResponse(candidate)

        index_file = FRONTEND_DIST / "index.html"
        if index_file.is_file():
            return FileResponse(index_file)

    return {
        "service": "Aivorynth API",
        "status": "running",
        "frontend": "Run 'npm run build' in frontend/ to serve the compiled UI from port 8000.",
    }
