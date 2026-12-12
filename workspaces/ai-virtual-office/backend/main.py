from __future__ import annotations

import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field

APP_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.getenv("DATABASE_PATH", str(APP_DIR / "data" / "ai_virtual_office.db")))
OWNER_TOKEN = os.getenv("OWNER_API_TOKEN", "")
app = FastAPI(title="AI Virtual Office API", version="0.1.0", description="Functional-first task and approval core. Agent execution is intentionally mocked.")

def now() -> str:
    return datetime.now(timezone.utc).isoformat()

@contextmanager
def db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()

def init_db():
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS agents (
          id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL,
          description TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1,
          status TEXT NOT NULL DEFAULT 'idle', created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY, title TEXT NOT NULL, objective TEXT NOT NULL,
          organization TEXT NOT NULL, priority TEXT NOT NULL, status TEXT NOT NULL,
          assigned_agent_id TEXT, created_by TEXT NOT NULL, created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL, result TEXT, error_summary TEXT
        );
        CREATE TABLE IF NOT EXISTS events (
          id TEXT PRIMARY KEY, task_id TEXT NOT NULL, event_type TEXT NOT NULL,
          from_status TEXT, to_status TEXT, actor_type TEXT NOT NULL,
          actor_id TEXT, message TEXT NOT NULL, created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS approvals (
          id TEXT PRIMARY KEY, task_id TEXT NOT NULL, action_type TEXT NOT NULL,
          action_summary TEXT NOT NULL, impact_summary TEXT NOT NULL,
          status TEXT NOT NULL, requested_at TEXT NOT NULL,
          decided_at TEXT, decided_by TEXT, decision_note TEXT
        );
        """)
        defaults = [
          ("research","Reno","Research Agent","Riset dan pengumpulan informasi."),
          ("creative","Luna","Creative Agent","Ide, naskah, dan materi konten."),
          ("technical","Kaito","Technical Agent","Kode, aplikasi, dan infrastruktur."),
          ("operations","Mira","Operations Agent","Koordinasi, administrasi, dan laporan.")
        ]
        for aid,name,role,desc in defaults:
            c.execute("INSERT OR IGNORE INTO agents(id,name,role,description,created_at) VALUES(?,?,?,?,?)",
                      (aid,name,role,desc,now()))

@app.on_event("startup")
def startup():
    init_db()

def owner_auth(authorization: Optional[str] = Header(default=None)):
    if not OWNER_TOKEN or OWNER_TOKEN.startswith("replace-"):
        raise HTTPException(503, "Owner API token belum dikonfigurasi di environment server.")
    expected = f"Bearer {OWNER_TOKEN}"
    if authorization != expected:
        raise HTTPException(401, "Unauthorized")

class TaskCreate(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    objective: str = Field(min_length=3, max_length=5000)
    organization: Literal["PRB","Nara Quiet","Shared"] = "Shared"
    priority: Literal["low","normal","high","urgent"] = "normal"

class AssignRequest(BaseModel):
    agent_id: str

class DecisionRequest(BaseModel):
    note: str = Field(default="", max_length=1000)

TERMINAL = {"completed","cancelled"}
TRANSITIONS = {
    "queued": {"assigned","cancelled"},
    "assigned": {"running","queued","cancelled","failed"},
    "running": {"waiting_approval","completed","failed","cancelled"},
    "waiting_approval": {"running","cancelled","failed"},
    "failed": {"queued","cancelled"},
}

def event(c, task_id, event_type, message, old=None, new=None, actor="owner"):
    c.execute("""INSERT INTO events(id,task_id,event_type,from_status,to_status,actor_type,actor_id,message,created_at)
                 VALUES(?,?,?,?,?,?,?,?,?)""",
              (str(uuid.uuid4()),task_id,event_type,old,new,actor,"owner",message,now()))

@app.get("/health")
def health():
    return {"ok": True, "service": "ai-virtual-office-api", "mode": "mock-agent-core"}

@app.get("/agents", dependencies=[Depends(owner_auth)])
def list_agents():
    with db() as c:
        return [dict(x) for x in c.execute("SELECT * FROM agents ORDER BY name")]

@app.get("/tasks", dependencies=[Depends(owner_auth)])
def list_tasks(status: Optional[str] = Query(default=None)):
    with db() as c:
        if status:
            rows = c.execute("SELECT * FROM tasks WHERE status=? ORDER BY created_at DESC",(status,))
        else:
            rows = c.execute("SELECT * FROM tasks ORDER BY created_at DESC")
        return [dict(x) for x in rows]

@app.post("/tasks", status_code=201, dependencies=[Depends(owner_auth)])
def create_task(body: TaskCreate):
    task_id, stamp = str(uuid.uuid4()), now()
    with db() as c:
        c.execute("""INSERT INTO tasks(id,title,objective,organization,priority,status,created_by,created_at,updated_at)
                     VALUES(?,?,?,?,?,'queued','owner',?,?)""",
                  (task_id,body.title,body.objective,body.organization,body.priority,stamp,stamp))
        event(c,task_id,"task.created","Task dibuat oleh Owner.",None,"queued")
        return dict(c.execute("SELECT * FROM tasks WHERE id=?",(task_id,)).fetchone())

@app.get("/tasks/{task_id}", dependencies=[Depends(owner_auth)])
def task_detail(task_id: str):
    with db() as c:
        task = c.execute("SELECT * FROM tasks WHERE id=?",(task_id,)).fetchone()
        if not task: raise HTTPException(404,"Task tidak ditemukan.")
        events = [dict(x) for x in c.execute("SELECT * FROM events WHERE task_id=? ORDER BY created_at",(task_id,))]
        approvals = [dict(x) for x in c.execute("SELECT * FROM approvals WHERE task_id=? ORDER BY requested_at",(task_id,))]
        return {"task":dict(task),"events":events,"approvals":approvals}

@app.post("/tasks/{task_id}/assign", dependencies=[Depends(owner_auth)])
def assign_task(task_id: str, body: AssignRequest):
    with db() as c:
        task = c.execute("SELECT * FROM tasks WHERE id=?",(task_id,)).fetchone()
        agent = c.execute("SELECT * FROM agents WHERE id=? AND enabled=1",(body.agent_id,)).fetchone()
        if not task: raise HTTPException(404,"Task tidak ditemukan.")
        if not agent: raise HTTPException(404,"Agent aktif tidak ditemukan.")
        if task["status"] not in {"queued","failed"}: raise HTTPException(409,"Task tidak dapat ditugaskan dari status ini.")
        old=task["status"]
        c.execute("UPDATE tasks SET assigned_agent_id=?,status='assigned',updated_at=? WHERE id=?",(body.agent_id,now(),task_id))
        event(c,task_id,"task.assigned",f"Ditugaskan kepada {agent['name']}.",old,"assigned")
        return dict(c.execute("SELECT * FROM tasks WHERE id=?",(task_id,)).fetchone())

@app.post("/tasks/{task_id}/transition", dependencies=[Depends(owner_auth)])
def transition_task(task_id: str, status: Literal["running","waiting_approval","completed","failed","cancelled","queued"]):
    with db() as c:
        task=c.execute("SELECT * FROM tasks WHERE id=?",(task_id,)).fetchone()
        if not task: raise HTTPException(404,"Task tidak ditemukan.")
        old=task["status"]
        if status not in TRANSITIONS.get(old,set()): raise HTTPException(409,f"Transisi {old} -> {status} tidak diizinkan.")
        if status=="running" and not task["assigned_agent_id"]: raise HTTPException(409,"Tugaskan agent sebelum menjalankan task.")
        c.execute("UPDATE tasks SET status=?,updated_at=? WHERE id=?",(status,now(),task_id))
        event(c,task_id,"task.status_changed",f"Status berubah menjadi {status}.",old,status)
        return dict(c.execute("SELECT * FROM tasks WHERE id=?",(task_id,)).fetchone())

@app.post("/tasks/{task_id}/approvals", status_code=201, dependencies=[Depends(owner_auth)])
def request_approval(task_id: str, action_type: str, action_summary: str, impact_summary: str):
    with db() as c:
        task=c.execute("SELECT * FROM tasks WHERE id=?",(task_id,)).fetchone()
        if not task: raise HTTPException(404,"Task tidak ditemukan.")
        if task["status"]!="running": raise HTTPException(409,"Approval hanya dapat diminta dari task running.")
        aid,stamp=str(uuid.uuid4()),now()
        c.execute("""INSERT INTO approvals(id,task_id,action_type,action_summary,impact_summary,status,requested_at)
                     VALUES(?,?,?,?,?,'pending',?)""",(aid,task_id,action_type,action_summary,impact_summary,stamp))
        c.execute("UPDATE tasks SET status='waiting_approval',updated_at=? WHERE id=?",(stamp,task_id))
        event(c,task_id,"approval.requested","Menunggu keputusan Owner.","running","waiting_approval")
        return dict(c.execute("SELECT * FROM approvals WHERE id=?",(aid,)).fetchone())

@app.get("/approvals", dependencies=[Depends(owner_auth)])
def list_approvals(status: str = "pending"):
    with db() as c:
        return [dict(x) for x in c.execute("SELECT * FROM approvals WHERE status=? ORDER BY requested_at DESC",(status,))]

def decide(approval_id: str, approved: bool, body: DecisionRequest):
    with db() as c:
        a=c.execute("SELECT * FROM approvals WHERE id=?",(approval_id,)).fetchone()
        if not a: raise HTTPException(404,"Approval tidak ditemukan.")
        if a["status"]!="pending": raise HTTPException(409,"Approval sudah diputuskan.")
        stamp=now()
        status="approved" if approved else "rejected"
        c.execute("UPDATE approvals SET status=?,decided_at=?,decided_by='owner',decision_note=? WHERE id=?",
                  (status,stamp,body.note,approval_id))
        task_status="running" if approved else "cancelled"
        c.execute("UPDATE tasks SET status=?,updated_at=? WHERE id=?",(task_status,stamp,a["task_id"]))
        event(c,a["task_id"],"approval."+status,"Owner "+status+" permintaan aksi.", "waiting_approval",task_status)
        # Approval records a decision only. No external action is executed by this mock core.
        return {"approval_id":approval_id,"status":status,"task_status":task_status,"execution":"not_executed_mock_core"}

@app.post("/approvals/{approval_id}/approve", dependencies=[Depends(owner_auth)])
def approve(approval_id: str, body: DecisionRequest):
    return decide(approval_id,True,body)

@app.post("/approvals/{approval_id}/reject", dependencies=[Depends(owner_auth)])
def reject(approval_id: str, body: DecisionRequest):
    return decide(approval_id,False,body)
