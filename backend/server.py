from fastapi import FastAPI, APIRouter, HTTPException, Request, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import httpx
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta
import calendar

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

# ---------------- Models ----------------
class GoogleSessionRequest(BaseModel):
    session_token: str

class UserOut(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None

class ClientCreate(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    monthly_fee: float
    due_day: int = Field(ge=1, le=31, description="Day of month payment is due")
    starting_balance: float = 0.0
    notes: Optional[str] = None

class ClientUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    monthly_fee: Optional[float] = None
    due_day: Optional[int] = Field(default=None, ge=1, le=31)
    notes: Optional[str] = None

class ClientOut(BaseModel):
    client_id: str
    name: str
    phone: str
    email: Optional[str] = None
    monthly_fee: float
    due_day: int
    notes: Optional[str] = None
    balance: float = 0.0
    next_due_date: Optional[str] = None
    created_at: str

class DebtCreate(BaseModel):
    client_id: str
    period: str  # YYYY-MM
    amount: float
    description: Optional[str] = None
    due_date: Optional[str] = None  # ISO date

class DebtOut(BaseModel):
    debt_id: str
    client_id: str
    period: str
    amount: float
    paid_amount: float
    description: Optional[str] = None
    due_date: str
    status: str
    created_at: str

class PaymentCreate(BaseModel):
    client_id: str
    amount: float
    method: Optional[str] = "efectivo"
    note: Optional[str] = None
    debt_id: Optional[str] = None

class PaymentOut(BaseModel):
    payment_id: str
    client_id: str
    client_name: Optional[str] = None
    amount: float
    method: str
    note: Optional[str] = None
    debt_id: Optional[str] = None
    created_at: str

# ---------------- Auth helpers ----------------
async def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid Authorization header")
    token = authorization[len("Bearer "):]
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    expires_at = session.get("expires_at")
    if isinstance(expires_at, datetime):
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# ---------------- Auth endpoints ----------------
@api_router.post("/auth/google", response_model=UserOut)
async def auth_google(payload: GoogleSessionRequest):
    """Verify Emergent session_token, upsert user, store session, return user."""
    async with httpx.AsyncClient(timeout=15.0) as http:
        resp = await http.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": payload.session_token},
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session token")
    data = resp.json()
    email = data.get("email")
    name = data.get("name", email)
    picture = data.get("picture")
    if not email:
        raise HTTPException(status_code=400, detail="Email missing in session data")

    # Upsert user by email
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one({"email": email}, {"$set": {"name": name, "picture": picture}})
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "created_at": datetime.now(timezone.utc),
        })

    # Store session
    await db.user_sessions.insert_one({
        "session_token": payload.session_token,
        "user_id": user_id,
        "created_at": datetime.now(timezone.utc),
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
    })

    return UserOut(user_id=user_id, email=email, name=name, picture=picture)


from fastapi import Depends

async def current_user_dep(authorization: Optional[str] = Header(None)):
    return await get_current_user(authorization)


@api_router.get("/auth/me", response_model=UserOut)
async def auth_me(user=Depends(current_user_dep)):
    return UserOut(
        user_id=user["user_id"],
        email=user["email"],
        name=user.get("name", user["email"]),
        picture=user.get("picture"),
    )


@api_router.post("/auth/logout")
async def auth_logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization[len("Bearer "):]
        await db.user_sessions.delete_one({"session_token": token})
    return {"success": True}


# ---------------- Utility ----------------
def _next_due_date(due_day: int, from_date: Optional[datetime] = None) -> str:
    """Compute the next upcoming due date based on due_day."""
    now = from_date or datetime.now(timezone.utc)
    year, month = now.year, now.month
    # Clamp due_day to month length
    last_day_this = calendar.monthrange(year, month)[1]
    candidate_day = min(due_day, last_day_this)
    candidate = datetime(year, month, candidate_day, tzinfo=timezone.utc)
    if candidate.date() < now.date():
        # Roll to next month
        if month == 12:
            year += 1
            month = 1
        else:
            month += 1
        last_day_next = calendar.monthrange(year, month)[1]
        candidate_day = min(due_day, last_day_next)
        candidate = datetime(year, month, candidate_day, tzinfo=timezone.utc)
    return candidate.date().isoformat()


async def _compute_balance(user_id: str, client_id: str) -> float:
    debts_cursor = db.debts.find({"user_id": user_id, "client_id": client_id}, {"_id": 0, "amount": 1})
    payments_cursor = db.payments.find({"user_id": user_id, "client_id": client_id}, {"_id": 0, "amount": 1})
    total_debt = 0.0
    async for d in debts_cursor:
        total_debt += float(d.get("amount", 0))
    total_paid = 0.0
    async for p in payments_cursor:
        total_paid += float(p.get("amount", 0))
    # Add starting_balance if any
    cli = await db.clients.find_one({"user_id": user_id, "client_id": client_id}, {"_id": 0, "starting_balance": 1})
    starting = float(cli.get("starting_balance", 0)) if cli else 0
    return round(starting + total_debt - total_paid, 2)


# ---------------- Clients ----------------
@api_router.post("/clients", response_model=ClientOut)
async def create_client(payload: ClientCreate, user=Depends(current_user_dep)):
    client_id = f"cli_{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc)
    doc = {
        "client_id": client_id,
        "user_id": user["user_id"],
        "name": payload.name,
        "phone": payload.phone,
        "email": payload.email,
        "monthly_fee": payload.monthly_fee,
        "due_day": payload.due_day,
        "starting_balance": payload.starting_balance,
        "notes": payload.notes,
        "created_at": now,
    }
    await db.clients.insert_one(doc)
    return ClientOut(
        client_id=client_id,
        name=payload.name,
        phone=payload.phone,
        email=payload.email,
        monthly_fee=payload.monthly_fee,
        due_day=payload.due_day,
        notes=payload.notes,
        balance=payload.starting_balance,
        next_due_date=_next_due_date(payload.due_day, now),
        created_at=now.isoformat(),
    )


@api_router.get("/clients", response_model=List[ClientOut])
async def list_clients(user=Depends(current_user_dep), search: Optional[str] = None):
    query = {"user_id": user["user_id"]}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
        ]
    cursor = db.clients.find(query, {"_id": 0}).sort("created_at", -1)
    out = []
    async for c in cursor:
        bal = await _compute_balance(user["user_id"], c["client_id"])
        out.append(ClientOut(
            client_id=c["client_id"],
            name=c["name"],
            phone=c["phone"],
            email=c.get("email"),
            monthly_fee=c["monthly_fee"],
            due_day=c["due_day"],
            notes=c.get("notes"),
            balance=bal,
            next_due_date=_next_due_date(c["due_day"]),
            created_at=c["created_at"].isoformat() if isinstance(c["created_at"], datetime) else str(c["created_at"]),
        ))
    return out


@api_router.get("/clients/{client_id}", response_model=ClientOut)
async def get_client(client_id: str, user=Depends(current_user_dep)):
    c = await db.clients.find_one({"user_id": user["user_id"], "client_id": client_id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Client not found")
    bal = await _compute_balance(user["user_id"], client_id)
    return ClientOut(
        client_id=c["client_id"],
        name=c["name"],
        phone=c["phone"],
        email=c.get("email"),
        monthly_fee=c["monthly_fee"],
        due_day=c["due_day"],
        notes=c.get("notes"),
        balance=bal,
        next_due_date=_next_due_date(c["due_day"]),
        created_at=c["created_at"].isoformat() if isinstance(c["created_at"], datetime) else str(c["created_at"]),
    )


@api_router.patch("/clients/{client_id}", response_model=ClientOut)
async def update_client(client_id: str, payload: ClientUpdate, user=Depends(current_user_dep)):
    updates = {k: v for k, v in payload.dict().items() if v is not None}
    if updates:
        result = await db.clients.update_one(
            {"user_id": user["user_id"], "client_id": client_id},
            {"$set": updates},
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Client not found")
    return await get_client(client_id, user)


@api_router.delete("/clients/{client_id}")
async def delete_client(client_id: str, user=Depends(current_user_dep)):
    res = await db.clients.delete_one({"user_id": user["user_id"], "client_id": client_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Client not found")
    await db.debts.delete_many({"user_id": user["user_id"], "client_id": client_id})
    await db.payments.delete_many({"user_id": user["user_id"], "client_id": client_id})
    return {"success": True}


# ---------------- Debts ----------------
@api_router.post("/debts", response_model=DebtOut)
async def create_debt(payload: DebtCreate, user=Depends(current_user_dep)):
    cli = await db.clients.find_one({"user_id": user["user_id"], "client_id": payload.client_id}, {"_id": 0})
    if not cli:
        raise HTTPException(status_code=404, detail="Client not found")
    # Check duplicate period
    existing = await db.debts.find_one({
        "user_id": user["user_id"], "client_id": payload.client_id, "period": payload.period
    }, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail=f"Debt for {payload.period} already exists")

    debt_id = f"debt_{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc)
    # Compute due_date if not provided: due_day of given period
    if payload.due_date:
        due_date = payload.due_date
    else:
        try:
            y, m = payload.period.split("-")
            y, m = int(y), int(m)
            last_day = calendar.monthrange(y, m)[1]
            d = min(cli["due_day"], last_day)
            due_date = datetime(y, m, d, tzinfo=timezone.utc).date().isoformat()
        except Exception:
            due_date = now.date().isoformat()

    doc = {
        "debt_id": debt_id,
        "user_id": user["user_id"],
        "client_id": payload.client_id,
        "period": payload.period,
        "amount": payload.amount,
        "paid_amount": 0.0,
        "description": payload.description or f"Mensualidad {payload.period}",
        "due_date": due_date,
        "status": "pending",
        "created_at": now,
    }
    await db.debts.insert_one(doc)
    return DebtOut(
        debt_id=debt_id,
        client_id=payload.client_id,
        period=payload.period,
        amount=payload.amount,
        paid_amount=0.0,
        description=doc["description"],
        due_date=due_date,
        status="pending",
        created_at=now.isoformat(),
    )


@api_router.get("/debts", response_model=List[DebtOut])
async def list_debts(client_id: Optional[str] = None, user=Depends(current_user_dep)):
    query = {"user_id": user["user_id"]}
    if client_id:
        query["client_id"] = client_id
    cursor = db.debts.find(query, {"_id": 0}).sort("due_date", -1)
    out = []
    async for d in cursor:
        out.append(DebtOut(
            debt_id=d["debt_id"],
            client_id=d["client_id"],
            period=d["period"],
            amount=d["amount"],
            paid_amount=d.get("paid_amount", 0.0),
            description=d.get("description"),
            due_date=d["due_date"],
            status=d.get("status", "pending"),
            created_at=d["created_at"].isoformat() if isinstance(d["created_at"], datetime) else str(d["created_at"]),
        ))
    return out


@api_router.delete("/debts/{debt_id}")
async def delete_debt(debt_id: str, user=Depends(current_user_dep)):
    res = await db.debts.delete_one({"user_id": user["user_id"], "debt_id": debt_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Debt not found")
    return {"success": True}


# ---------------- Payments ----------------
@api_router.post("/payments", response_model=PaymentOut)
async def create_payment(payload: PaymentCreate, user=Depends(current_user_dep)):
    cli = await db.clients.find_one({"user_id": user["user_id"], "client_id": payload.client_id}, {"_id": 0})
    if not cli:
        raise HTTPException(status_code=404, detail="Client not found")
    payment_id = f"pay_{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc)
    doc = {
        "payment_id": payment_id,
        "user_id": user["user_id"],
        "client_id": payload.client_id,
        "amount": payload.amount,
        "method": payload.method or "efectivo",
        "note": payload.note,
        "debt_id": payload.debt_id,
        "created_at": now,
    }
    await db.payments.insert_one(doc)

    # If linked to debt, update paid_amount and status
    if payload.debt_id:
        debt = await db.debts.find_one(
            {"user_id": user["user_id"], "debt_id": payload.debt_id}, {"_id": 0}
        )
        if debt:
            new_paid = float(debt.get("paid_amount", 0)) + payload.amount
            status = "paid" if new_paid >= debt["amount"] else "partial"
            await db.debts.update_one(
                {"user_id": user["user_id"], "debt_id": payload.debt_id},
                {"$set": {"paid_amount": new_paid, "status": status}},
            )

    return PaymentOut(
        payment_id=payment_id,
        client_id=payload.client_id,
        client_name=cli["name"],
        amount=payload.amount,
        method=doc["method"],
        note=payload.note,
        debt_id=payload.debt_id,
        created_at=now.isoformat(),
    )


@api_router.get("/payments", response_model=List[PaymentOut])
async def list_payments(client_id: Optional[str] = None, user=Depends(current_user_dep)):
    query = {"user_id": user["user_id"]}
    if client_id:
        query["client_id"] = client_id
    cursor = db.payments.find(query, {"_id": 0}).sort("created_at", -1).limit(200)
    out = []
    # Fetch client names in one go
    client_names = {}
    async for p in cursor:
        cid = p["client_id"]
        if cid not in client_names:
            c = await db.clients.find_one({"user_id": user["user_id"], "client_id": cid}, {"_id": 0, "name": 1})
            client_names[cid] = c["name"] if c else "—"
        out.append(PaymentOut(
            payment_id=p["payment_id"],
            client_id=cid,
            client_name=client_names[cid],
            amount=p["amount"],
            method=p.get("method", "efectivo"),
            note=p.get("note"),
            debt_id=p.get("debt_id"),
            created_at=p["created_at"].isoformat() if isinstance(p["created_at"], datetime) else str(p["created_at"]),
        ))
    return out


@api_router.delete("/payments/{payment_id}")
async def delete_payment(payment_id: str, user=Depends(current_user_dep)):
    p = await db.payments.find_one({"user_id": user["user_id"], "payment_id": payment_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Payment not found")
    await db.payments.delete_one({"user_id": user["user_id"], "payment_id": payment_id})
    # Recalculate linked debt status
    if p.get("debt_id"):
        debt = await db.debts.find_one(
            {"user_id": user["user_id"], "debt_id": p["debt_id"]}, {"_id": 0}
        )
        if debt:
            new_paid = max(0.0, float(debt.get("paid_amount", 0)) - float(p["amount"]))
            status = "paid" if new_paid >= debt["amount"] and debt["amount"] > 0 else ("partial" if new_paid > 0 else "pending")
            await db.debts.update_one(
                {"user_id": user["user_id"], "debt_id": p["debt_id"]},
                {"$set": {"paid_amount": new_paid, "status": status}},
            )
    return {"success": True}


# ---------------- Dashboard ----------------
@api_router.get("/dashboard")
async def get_dashboard(user=Depends(current_user_dep)):
    user_id = user["user_id"]
    # Total outstanding: sum of all clients balances > 0
    total_outstanding = 0.0
    clients_with_debt = 0
    upcoming = []
    overdue = []
    cursor = db.clients.find({"user_id": user_id}, {"_id": 0})
    today = datetime.now(timezone.utc).date()
    async for c in cursor:
        bal = await _compute_balance(user_id, c["client_id"])
        if bal > 0:
            total_outstanding += bal
            clients_with_debt += 1
            next_due_str = _next_due_date(c["due_day"])
            next_due = datetime.fromisoformat(next_due_str).date()
            days = (next_due - today).days
            item = {
                "client_id": c["client_id"],
                "name": c["name"],
                "balance": bal,
                "due_date": next_due_str,
                "days_until_due": days,
            }
            if days < 0:
                overdue.append(item)
            elif days <= 7:
                upcoming.append(item)

    # Collected this month: payments created this calendar month
    now = datetime.now(timezone.utc)
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)
    collected_this_month = 0.0
    async for p in db.payments.find(
        {"user_id": user_id, "created_at": {"$gte": month_start}}, {"_id": 0, "amount": 1}
    ):
        collected_this_month += float(p.get("amount", 0))

    total_clients = await db.clients.count_documents({"user_id": user_id})

    return {
        "total_outstanding": round(total_outstanding, 2),
        "collected_this_month": round(collected_this_month, 2),
        "clients_with_debt": clients_with_debt,
        "total_clients": total_clients,
        "upcoming": sorted(upcoming, key=lambda x: x["days_until_due"]),
        "overdue": sorted(overdue, key=lambda x: x["days_until_due"]),
    }


# ---------------- WhatsApp link ----------------
@api_router.get("/whatsapp/{client_id}")
async def whatsapp_link(client_id: str, user=Depends(current_user_dep)):
    c = await db.clients.find_one({"user_id": user["user_id"], "client_id": client_id}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Client not found")
    bal = await _compute_balance(user["user_id"], client_id)
    next_due = _next_due_date(c["due_day"])
    if bal > 0:
        message = (
            f"Hola {c['name']}, te recordamos que tienes un saldo pendiente de "
            f"${bal:,.2f} por tu servicio Starlink. Fecha de vencimiento: {next_due}. "
            f"Agradecemos tu pronto pago. ¡Gracias!"
        )
    else:
        message = (
            f"Hola {c['name']}, te recordamos que tu próximo pago de Starlink "
            f"(${c['monthly_fee']:,.2f}) vence el {next_due}. ¡Gracias!"
        )
    # Sanitize phone: remove non-digit
    phone_digits = "".join(ch for ch in c["phone"] if ch.isdigit())
    import urllib.parse
    url = f"https://wa.me/{phone_digits}?text={urllib.parse.quote(message)}"
    return {"url": url, "message": message, "phone": phone_digits, "balance": bal}


# ---------------- Health ----------------
@api_router.get("/")
async def root():
    return {"message": "Starlink Pay API", "status": "ok"}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def setup_indexes():
    try:
        await db.users.create_index("email", unique=True)
        await db.users.create_index("user_id", unique=True)
        await db.user_sessions.create_index("session_token", unique=True)
        await db.user_sessions.create_index("user_id")
        await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
        await db.clients.create_index([("user_id", 1), ("client_id", 1)], unique=True)
        await db.debts.create_index([("user_id", 1), ("debt_id", 1)], unique=True)
        await db.debts.create_index([("user_id", 1), ("client_id", 1), ("period", 1)], unique=True)
        await db.payments.create_index([("user_id", 1), ("payment_id", 1)], unique=True)
        logger.info("MongoDB indexes ready")
    except Exception as e:
        logger.warning(f"Index creation issue: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


# Remove the duplicate placeholder route
async def get_current_user_dep():
    raise HTTPException(status_code=500, detail="Misuse")
