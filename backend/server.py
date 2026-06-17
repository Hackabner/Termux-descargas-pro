from fastapi import FastAPI, APIRouter, HTTPException, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import secrets
from pathlib import Path
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime, timezone, timedelta, date
import httpx
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


# ----------------------------- Helpers -----------------------------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def today() -> date:
    return datetime.now(timezone.utc).date()


async def create_session(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    await db.user_sessions.insert_one({
        "session_token": token,
        "user_id": user_id,
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        "created_at": now_iso(),
    })
    return token


def public_user(u: dict) -> dict:
    return {
        "user_id": u["user_id"],
        "email": u["email"],
        "name": u.get("name", ""),
        "picture": u.get("picture", ""),
        "auth_provider": u.get("auth_provider", "email"),
    }


async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = authorization.split(" ", 1)[1]
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    exp = session["expires_at"]
    if isinstance(exp, str):
        exp = datetime.fromisoformat(exp)
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def compute_status(balance: float, due_date: Optional[str]) -> str:
    if balance <= 0:
        return "paid"
    if due_date:
        try:
            d = datetime.fromisoformat(due_date).date()
            if d < today():
                return "overdue"
        except ValueError:
            pass
    return "pending"


def client_public(c: dict) -> dict:
    bal = round(float(c.get("balance", 0)), 2)
    return {
        "id": c["id"],
        "name": c.get("name", ""),
        "phone": c.get("phone", ""),
        "email": c.get("email", ""),
        "address": c.get("address", ""),
        "plan_name": c.get("plan_name", ""),
        "monthly_amount": round(float(c.get("monthly_amount", 0)), 2),
        "currency": c.get("currency", "$"),
        "due_date": c.get("due_date"),
        "notes": c.get("notes", ""),
        "balance": bal,
        "status": compute_status(bal, c.get("due_date")),
        "created_at": c.get("created_at"),
    }


# ----------------------------- Models -----------------------------
class RegisterBody(BaseModel):
    name: str
    email: EmailStr
    password: str


class LoginBody(BaseModel):
    email: EmailStr
    password: str


class SessionBody(BaseModel):
    session_id: str


class ClientCreate(BaseModel):
    name: str
    phone: str = ""
    email: str = ""
    address: str = ""
    plan_name: str = ""
    monthly_amount: float = 0
    currency: str = "$"
    due_date: Optional[str] = None
    notes: str = ""
    initial_debt: Optional[float] = None


class ClientUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    plan_name: Optional[str] = None
    monthly_amount: Optional[float] = None
    currency: Optional[str] = None
    due_date: Optional[str] = None
    notes: Optional[str] = None


class TxnBody(BaseModel):
    amount: float
    note: str = ""
    method: str = ""
    date: Optional[str] = None


# ----------------------------- Auth Routes -----------------------------
@api_router.post("/auth/register")
async def register(body: RegisterBody):
    email = body.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing and existing.get("password_hash"):
        raise HTTPException(status_code=400, detail="Este correo ya está registrado")
    user_id = existing["user_id"] if existing else f"user_{uuid.uuid4().hex[:12]}"
    pw_hash = bcrypt.hashpw(body.password.encode(), bcrypt.gensalt()).decode()
    user_doc = {
        "user_id": user_id,
        "email": email,
        "name": body.name,
        "picture": existing.get("picture", "") if existing else "",
        "password_hash": pw_hash,
        "auth_provider": "email",
        "created_at": existing.get("created_at") if existing else now_iso(),
    }
    await db.users.update_one({"email": email}, {"$set": user_doc}, upsert=True)
    token = await create_session(user_id)
    return {"session_token": token, "user": public_user(user_doc)}


@api_router.post("/auth/login")
async def login(body: LoginBody):
    email = body.email.lower()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user or not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos")
    if not bcrypt.checkpw(body.password.encode(), user["password_hash"].encode()):
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos")
    token = await create_session(user["user_id"])
    return {"session_token": token, "user": public_user(user)}


@api_router.post("/auth/session")
async def auth_session(body: SessionBody):
    async with httpx.AsyncClient(timeout=15) as c:
        r = await c.get(EMERGENT_SESSION_URL, headers={"X-Session-ID": body.session_id})
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Sesión de Google inválida")
    data = r.json()
    email = data["email"].lower()
    existing = await db.users.find_one({"email": email})
    user_id = existing["user_id"] if existing else f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id,
        "email": email,
        "name": data.get("name", ""),
        "picture": data.get("picture", ""),
        "auth_provider": "google",
        "created_at": existing.get("created_at") if existing else now_iso(),
    }
    if existing and existing.get("password_hash"):
        user_doc["password_hash"] = existing["password_hash"]
    await db.users.update_one({"email": email}, {"$set": user_doc}, upsert=True)
    token = await create_session(user_id)
    return {"session_token": token, "user": public_user(user_doc)}


@api_router.get("/auth/me")
async def me(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    return public_user(user)


@api_router.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1]
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ----------------------------- Client Routes -----------------------------
@api_router.get("/clients")
async def list_clients(authorization: Optional[str] = Header(None), search: str = ""):
    user = await get_current_user(authorization)
    query: dict = {"owner_id": user["user_id"]}
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    docs = await db.clients.find(query, {"_id": 0}).to_list(1000)
    result = [client_public(d) for d in docs]
    order = {"overdue": 0, "pending": 1, "paid": 2}
    result.sort(key=lambda x: (order.get(x["status"], 1), x["due_date"] or "9999"))
    return result


@api_router.post("/clients")
async def create_client(body: ClientCreate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    cid = str(uuid.uuid4())
    initial = body.initial_debt if body.initial_debt is not None else body.monthly_amount
    initial = round(float(initial or 0), 2)
    doc = {
        "id": cid,
        "owner_id": user["user_id"],
        "name": body.name,
        "phone": body.phone,
        "email": body.email,
        "address": body.address,
        "plan_name": body.plan_name,
        "monthly_amount": round(float(body.monthly_amount or 0), 2),
        "currency": body.currency or "$",
        "due_date": body.due_date,
        "notes": body.notes,
        "balance": initial,
        "created_at": now_iso(),
    }
    await db.clients.insert_one(doc)
    if initial > 0:
        await db.transactions.insert_one({
            "id": str(uuid.uuid4()),
            "client_id": cid,
            "owner_id": user["user_id"],
            "client_name": body.name,
            "type": "charge",
            "amount": initial,
            "note": "Deuda inicial",
            "method": "",
            "date": now_iso(),
        })
    return client_public(doc)


@api_router.get("/clients/{client_id}")
async def get_client(client_id: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    doc = await db.clients.find_one({"id": client_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    txns = await db.transactions.find(
        {"client_id": client_id}, {"_id": 0}
    ).sort("date", -1).to_list(500)
    data = client_public(doc)
    data["transactions"] = txns
    return data


@api_router.put("/clients/{client_id}")
async def update_client(client_id: str, body: ClientUpdate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    doc = await db.clients.find_one({"id": client_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if updates:
        await db.clients.update_one({"id": client_id}, {"$set": updates})
    doc.update(updates)
    return client_public(doc)


@api_router.delete("/clients/{client_id}")
async def delete_client(client_id: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    res = await db.clients.delete_one({"id": client_id, "owner_id": user["user_id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    await db.transactions.delete_many({"client_id": client_id})
    return {"ok": True}


@api_router.post("/clients/{client_id}/charges")
async def add_charge(client_id: str, body: TxnBody, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    doc = await db.clients.find_one({"id": client_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    amount = round(float(body.amount), 2)
    if amount <= 0:
        raise HTTPException(status_code=400, detail="El monto debe ser mayor a cero")
    new_balance = round(float(doc.get("balance", 0)) + amount, 2)
    await db.clients.update_one({"id": client_id}, {"$set": {"balance": new_balance}})
    txn = {
        "id": str(uuid.uuid4()),
        "client_id": client_id,
        "owner_id": user["user_id"],
        "client_name": doc.get("name", ""),
        "type": "charge",
        "amount": amount,
        "note": body.note or "Deuda mensual",
        "method": body.method,
        "date": body.date or now_iso(),
    }
    await db.transactions.insert_one(txn)
    txn.pop("_id", None)
    doc["balance"] = new_balance
    return {"client": client_public(doc), "transaction": txn}


@api_router.post("/clients/{client_id}/payments")
async def add_payment(client_id: str, body: TxnBody, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    doc = await db.clients.find_one({"id": client_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")
    amount = round(float(body.amount), 2)
    if amount <= 0:
        raise HTTPException(status_code=400, detail="El monto debe ser mayor a cero")
    new_balance = round(float(doc.get("balance", 0)) - amount, 2)
    await db.clients.update_one({"id": client_id}, {"$set": {"balance": new_balance}})
    txn = {
        "id": str(uuid.uuid4()),
        "client_id": client_id,
        "owner_id": user["user_id"],
        "client_name": doc.get("name", ""),
        "type": "payment",
        "amount": amount,
        "note": body.note or "Pago registrado",
        "method": body.method,
        "date": body.date or now_iso(),
    }
    await db.transactions.insert_one(txn)
    txn.pop("_id", None)
    doc["balance"] = new_balance
    return {"client": client_public(doc), "transaction": txn}


# ----------------------------- Dashboard -----------------------------
@api_router.get("/dashboard")
async def dashboard(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    docs = await db.clients.find({"owner_id": user["user_id"]}, {"_id": 0}).to_list(2000)
    clients = [client_public(d) for d in docs]
    total_expected = round(sum(c["balance"] for c in clients if c["balance"] > 0), 2)
    overdue = [c for c in clients if c["status"] == "overdue"]
    total_overdue = round(sum(c["balance"] for c in overdue), 2)
    overdue.sort(key=lambda x: x["due_date"] or "9999")
    recent_txn = await db.transactions.find(
        {"owner_id": user["user_id"], "type": "payment"}, {"_id": 0}
    ).sort("date", -1).to_list(10)
    currency = clients[0]["currency"] if clients else "$"
    return {
        "total_expected": total_expected,
        "total_overdue": total_overdue,
        "client_count": len(clients),
        "overdue_count": len(overdue),
        "paid_count": len([c for c in clients if c["status"] == "paid"]),
        "currency": currency,
        "critical_clients": overdue[:10],
        "recent_payments": recent_txn,
    }


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("user_id")
    await db.clients.create_index("owner_id")
    await db.clients.create_index("id", unique=True)
    await db.transactions.create_index("client_id")
    await db.transactions.create_index("owner_id")
    logger.info("Indexes ready")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
