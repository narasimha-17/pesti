import builtins
import re
import secrets
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from .ai import build_router as build_ai_router
from .config import settings
from .db import Base, SessionLocal, add_missing_columns, engine, get_db
from .models import ActivityLog, BuyerProfile, Coupon, MarketOffer, Order, OrderFeedback, ProduceListing, RentalBooking, RentalItem, SupplierStore, User, VisitRequest
from .marketplace import (build_router as build_marketplace_router, create_supplier_orders, follow_admin_status,
                          plan_supplier_orders, supplier_order_summaries)
from .schemes import build_router as build_schemes_router, seed_schemes
from .supplier import build_router as build_supplier_router, decorate, is_live, sync_store_products, visible
from .security import admin_user, current_user, decode, hash_password, tokens_for, verify_password
from .seed import DEMO_USERS, seed, seed_demo_market, seed_demo_orders, seed_demo_rentals, seed_demo_stores, seed_rentals


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)
    add_missing_columns()
    with SessionLocal() as db:
        seed(db)
        seed_rentals(db)
        seed_demo_stores(db)
        seed_demo_orders(db)
        seed_demo_rentals(db)
        seed_demo_market(db)
        seed_schemes(db)
    yield


app = FastAPI(title="Lakshmi Agency API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)

PHONE = re.compile(r"^[6-9]\d{9}$")
DEMO_OTP = "1234"  # demo only: a real SMS gateway would replace this


def public(u: User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email or f"{u.phone}@mobile", "phone": u.phone, "role": u.role,
            "gender": u.gender, "address": u.address}


def session(u: User) -> dict:
    return {**tokens_for(u), "user": public(u)}


class AddressIn(BaseModel):
    line1: str = Field(min_length=3, max_length=200)
    district: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    pincode: str = Field(pattern=r"^\d{6}$")


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    gender: str | None = Field(default=None, pattern="^(male|female|other)$")
    address: AddressIn | None = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class OtpIn(BaseModel):
    phone: str
    code: str | None = None
    name: str | None = None


class RefreshIn(BaseModel):
    refresh_token: str


@app.get("/")
def root():
    return {"service": "Lakshmi Agency API", "status": "running", "docs": "/docs", "health": "/api/health"}


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/auth/demo-accounts")
def demo_accounts():
    """Lets the login page show the demo credentials. Remove for production."""
    return [{"role": u["role"], "email": u["email"], "password": u["password"], "phone": u["phone"]} for u in DEMO_USERS]


@app.post("/api/auth/register", status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.lower()
    if db.query(User).filter_by(email=email).first():
        raise HTTPException(409, "An account with this email already exists")
    u = User(name=body.name.strip(), email=email, password_hash=hash_password(body.password),
              gender=body.gender, address=body.address.model_dump() if body.address else None)
    db.add(u)
    db.commit()
    return session(u)


@app.post("/api/auth/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    u = db.query(User).filter_by(email=body.email.lower()).first()
    if not u or not verify_password(body.password, u.password_hash):
        raise HTTPException(401, "Incorrect email or password")
    return session(u)


@app.post("/api/auth/otp")
def otp(body: OtpIn, db: Session = Depends(get_db)):
    """Two-step mobile login: without a code it 'sends' an OTP, with a code it verifies it (demo code 1234)."""
    if not PHONE.match(body.phone):
        raise HTTPException(422, "Enter a valid 10-digit mobile number")
    if body.code is None:
        return {"sent": True, "hint": f"Demo code: {DEMO_OTP}"}
    if not secrets.compare_digest(body.code, DEMO_OTP):
        raise HTTPException(401, "Wrong code")
    u = db.query(User).filter_by(phone=body.phone).first()
    if not u:
        u = User(name=(body.name or "Farmer").strip() or "Farmer", phone=body.phone)
        db.add(u)
        db.commit()
    return session(u)


@app.post("/api/auth/refresh")
def refresh(body: RefreshIn, db: Session = Depends(get_db)):
    u = db.get(User, decode(body.refresh_token, "refresh"))
    if not u:
        raise HTTPException(401, "User not found")
    return session(u)


@app.get("/api/auth/me")
def me(user: User = Depends(current_user)):
    return public(user)


class ProfileIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str | None = None
    gender: str | None = Field(default=None, pattern="^(male|female|other)$")
    address: AddressIn | None = None


class PasswordIn(BaseModel):
    current_password: str | None = None
    new_password: str = Field(min_length=8, max_length=72)


@app.patch("/api/auth/profile")
def update_profile(body: ProfileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.phone:
        if not PHONE.match(body.phone):
            raise HTTPException(422, "Enter a valid 10-digit mobile number")
        taken = db.query(User).filter(User.phone == body.phone, User.id != user.id).first()
        if taken:
            raise HTTPException(409, "That mobile number is already used by another account")
        user.phone = body.phone
    user.name = body.name.strip()
    if body.gender:
        user.gender = body.gender
    if body.address:
        user.address = body.address.model_dump()
    db.commit()
    return public(user)


@app.post("/api/auth/password")
def change_password(body: PasswordIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.password_hash and not verify_password(body.current_password or "", user.password_hash):
        raise HTTPException(401, "Current password is incorrect")
    user.password_hash = hash_password(body.new_password)
    db.commit()
    return {"ok": True}


ORDER_STATUSES = ["placed", "confirmed", "shipped", "delivered", "cancelled"]


def order_out(o: Order) -> dict:
    return {"number": o.number, "date": o.created_at.date().isoformat(), "created_at": o.created_at.isoformat(), "status": o.status, "total": o.total,
            "items": o.items, "address": o.address, "payment": o.payment, "delivery": o.delivery, "coupon": o.coupon}


class OrderIn(BaseModel):
    items: list[dict] = Field(min_length=1)
    address: dict
    total: int = Field(gt=0)
    payment: str | None = Field(default=None, max_length=30)
    delivery: str | None = Field(default=None, pattern="^(standard|express)$")
    coupon: str | None = Field(default=None, max_length=30)


@app.get("/api/orders")
def my_orders(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(Order).filter_by(user_id=user.id).order_by(Order.created_at.desc()).all()
    return [{**order_out(o), "suppliers": supplier_order_summaries(db, o.id)} for o in rows]


@app.post("/api/orders", status_code=201)
def place_order(body: OrderIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = plan_supplier_orders(CATALOG, body.items)  # raises before anything is saved
    o = Order(number=f"AGM-{secrets.token_hex(4).upper()}", user_id=user.id, total=body.total, items=body.items, address=body.address,
              payment=body.payment, delivery=body.delivery, coupon=body.coupon)
    db.add(o)
    db.commit()
    create_supplier_orders(db, o, plan)
    return order_out(o)


@app.get("/api/admin/orders")
def all_orders(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [{**order_out(o), "customer": o.user.name, "customer_phone": o.user.phone or (o.address or {}).get("phone"),
             "category": _order_category(o.items)} for o in db.query(Order).order_by(Order.created_at.desc()).all()]


class StatusIn(BaseModel):
    status: str


@app.patch("/api/admin/orders/{number}/status")
def admin_set_order_status(number: str, body: StatusIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    if body.status not in ORDER_STATUSES:
        raise HTTPException(422, f"Status must be one of: {', '.join(ORDER_STATUSES)}")
    o = db.query(Order).filter_by(number=number).first()
    if not o:
        raise HTTPException(404, "Order not found")
    old, o.status = o.status, body.status
    db.commit()
    if old != body.status:
        follow_admin_status(CATALOG, save_catalog, db, o)
        log_action(db, admin, "order_status", f"Order {number}: {old} → {body.status}")
    return {**order_out(o), "customer": o.user.name}


# ---------- Order feedback (delivered orders only) ----------
FEEDBACK_TAGS = ["Product quality", "Delivery speed", "Packaging", "Value for money", "Customer support"]


class FeedbackIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    tags: list[str] = Field(default_factory=list, max_length=len(FEEDBACK_TAGS))
    comment: str = Field(default="", max_length=1000)


def feedback_out(f: OrderFeedback, number: str) -> dict:
    return {"order_number": number, "rating": f.rating, "tags": f.tags or [], "comment": f.comment,
            "updated_at": f.updated_at.isoformat()}


@app.get("/api/orders/feedback")
def my_feedback(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """The current user's feedback on all their orders (the orders page marks which are already rated)."""
    rows = (db.query(OrderFeedback, Order.number).join(Order, Order.id == OrderFeedback.order_id)
            .filter(OrderFeedback.user_id == user.id).all())
    return [feedback_out(f, number) for f, number in rows]


@app.post("/api/orders/{number}/feedback")
def save_feedback(number: str, body: FeedbackIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Create or update feedback for one of your own orders. Only delivered orders can be reviewed."""
    order = db.query(Order).filter_by(number=number, user_id=user.id).first()
    if not order:
        raise HTTPException(404, "Order not found")
    if order.status != "delivered":
        raise HTTPException(409, "You can leave feedback once the order is delivered")
    tags = [t for t in dict.fromkeys(body.tags) if t in FEEDBACK_TAGS]
    f = db.query(OrderFeedback).filter_by(order_id=order.id).first()
    if f:
        f.rating, f.tags, f.comment = body.rating, tags, body.comment.strip()
    else:
        f = OrderFeedback(order_id=order.id, user_id=user.id, rating=body.rating, tags=tags, comment=body.comment.strip())
        db.add(f)
    db.commit()
    return feedback_out(f, order.number)


@app.get("/api/admin/feedback")
def admin_feedback(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    rows = (db.query(OrderFeedback, Order).join(Order, Order.id == OrderFeedback.order_id)
            .order_by(OrderFeedback.updated_at.desc()).all())
    return [{**feedback_out(f, o.number), "customer": o.user.name} for f, o in rows]


# ---------- Catalogue (loaded once from app/data/catalog.json) ----------
import json
from pathlib import Path

CATALOG_PATH = Path(__file__).parent / "data" / "catalog.json"
CATALOG = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


app.include_router(build_ai_router(CATALOG))


def save_catalog():
    """Demo persistence: write the in-memory catalog back to disk so admin edits survive a restart."""
    CATALOG_PATH.write_text(json.dumps(CATALOG, indent=2, ensure_ascii=False), encoding="utf-8")


def _min_price(p: dict) -> int:
    return min(v["price"] for v in p["variants"])


@app.get("/api/catalog/coupons")
def public_coupons(db: Session = Depends(get_db)):
    """Active coupons, for the checkout page to show/apply. No auth needed."""
    rows = db.query(Coupon).filter_by(active=True).order_by(Coupon.created_at.desc()).all()
    now = datetime.now(timezone.utc)
    # SQLite returns naive datetimes; treat them as UTC.
    live = [c for c in rows if not c.expires_at or c.expires_at.replace(tzinfo=c.expires_at.tzinfo or timezone.utc) > now]
    return [coupon_out(c) for c in live]


@app.get("/api/catalog/{name}")
def catalog_list(name: str):
    if name not in ("categories", "crops", "brands", "testimonials", "articles", "banners", "pests"):
        raise HTTPException(404, "Unknown collection")
    return CATALOG[name]


@app.get("/api/catalog/products/search")
def product_search(category: str | None = None, crop: str | None = None, brands: str | None = None, q: str | None = None,
                   min: int | None = None, max: int | None = None, rating: float | None = None, in_stock: bool = False,
                   flag: str | None = None, sort: str | None = None, db: Session = Depends(get_db)):
    brand_set = set(brands.split(",")) if brands else set()
    out = []
    for p in decorate(visible(CATALOG), db):
        price = _min_price(p)
        hay = f"{p['name']} {p['brand']} {p['activeIngredient']} {p['category']} {' '.join(p['crops'])}".lower()
        if category and p["category"] != category: continue
        if crop and crop not in p["crops"]: continue
        if brand_set and p["brand"] not in brand_set: continue
        if q and q.lower().strip() not in hay: continue
        if min and price < min: continue
        if max and price > max: continue
        if rating and p["rating"] < rating: continue
        if in_stock and not any(v["stock"] > 0 for v in p["variants"]): continue
        if flag == "featured" and not p.get("featured"): continue
        if flag == "new" and not p.get("isNew"): continue
        out.append(p)
    disc = lambda p: builtins.max((v["mrp"] - v["price"]) / v["mrp"] for v in p["variants"])  # `max` is shadowed by the query parameter
    keys = {"price_asc": lambda p: _min_price(p), "price_desc": lambda p: -_min_price(p), "rating": lambda p: -p["rating"],
            "popular": lambda p: -p["sold"], "discount": lambda p: -disc(p)}
    if sort in keys: out.sort(key=keys[sort])
    elif flag == "best": out.sort(key=lambda p: -p["sold"])
    return out


@app.get("/api/catalog/products/{slug}")
def product_detail(slug: str, db: Session = Depends(get_db)):
    for p in visible(CATALOG):
        if p["slug"] == slug:
            return decorate([p], db)[0]
    raise HTTPException(404, "Product not found")


# ---------- Admin: dashboard statistics ----------
def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)  # SQLite hands back naive datetimes


def _order_category(items: list) -> str:
    """Category label for an order, from its line items (catalogue lookup by name). Several categories -> 'Mixed'."""
    names = {p["name"]: p["category"] for p in CATALOG["products"]}
    labels = {c["slug"]: c["name"] for c in CATALOG["categories"]}
    cats = {labels.get(names.get(i.get("name")), "Other") for i in items or []}
    return cats.pop() if len(cats) == 1 else "Mixed" if cats else "—"


def _pct(cur: float, prev: float):
    return None if not prev else round((cur - prev) / prev * 100, 1)


@app.get("/api/admin/stats")
def admin_stats(range: str = "month", _: User = Depends(admin_user), db: Session = Depends(get_db)):
    """Everything the admin dashboard needs for one period, compared with the period before it."""
    now = datetime.now(timezone.utc)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    if range == "7d":
        start = today - timedelta(days=6)
        prev_start, prev_end = start - timedelta(days=7), start
    elif range == "30d":
        start = today - timedelta(days=29)
        prev_start, prev_end = start - timedelta(days=30), start
    else:
        range = "month"
        start = today.replace(day=1)
        prev_start = (start - timedelta(days=1)).replace(day=1)
        prev_end = min(prev_start + (now - start), start)

    orders = db.query(Order).all()
    live = [o for o in orders if o.status != "cancelled"]
    cur = [o for o in live if start <= _aware(o.created_at) <= now]
    prev = [o for o in live if prev_start <= _aware(o.created_at) < prev_end]
    revenue, prev_revenue = sum(o.total for o in cur), sum(o.total for o in prev)
    aov, prev_aov = (revenue / len(cur) if cur else 0), (prev_revenue / len(prev) if prev else 0)

    customers = db.query(User).filter(User.role == "customer").all()
    new_c = sum(1 for u in customers if start <= _aware(u.created_at) <= now)
    prev_new_c = sum(1 for u in customers if prev_start <= _aware(u.created_at) < prev_end)

    days = {}
    d = start
    while d <= today:
        days[d.date().isoformat()] = {"date": d.date().isoformat(), "revenue": 0, "orders": 0}
        d += timedelta(days=1)
    for o in cur:
        row = days.get(_aware(o.created_at).date().isoformat())
        if row:
            row["revenue"] += o.total
            row["orders"] += 1

    names = {p["name"]: p["category"] for p in CATALOG["products"]}
    labels = {c["slug"]: c["name"] for c in CATALOG["categories"]}
    by_cat: dict[str, int] = {}
    for o in cur:
        for it in o.items or []:
            c = labels.get(names.get(it.get("name")), "Other")
            by_cat[c] = by_cat.get(c, 0) + int(it.get("price", 0)) * int(it.get("qty", 1))
    cat_total = sum(by_cat.values()) or 1
    categories = [{"name": k, "amount": v, "share": round(v / cat_total * 100, 1)} for k, v in sorted(by_cat.items(), key=lambda kv: -kv[1])]

    status_counts = {s: 0 for s in ORDER_STATUSES}
    for o in orders:
        status_counts[o.status] = status_counts.get(o.status, 0) + 1
    ratings = [f.rating for f in db.query(OrderFeedback).all()]
    low = sum(1 for p in CATALOG["products"] for v in p["variants"] if v["stock"] < 25)

    return {
        "range": range, "start": start.date().isoformat(),
        "revenue": {"value": revenue, "change": _pct(revenue, prev_revenue)},
        "orders": {"value": len(cur), "change": _pct(len(cur), len(prev))},
        "new_customers": {"value": new_c, "change": _pct(new_c, prev_new_c)},
        "avg_order": {"value": round(aov), "change": _pct(aov, prev_aov)},
        "daily": list(days.values()), "categories": categories,
        "status_counts": status_counts, "total_orders": len(orders), "total_customers": len(customers),
        "visits_new": db.query(VisitRequest).filter(VisitRequest.status == "new").count(),
        "rentals_new": db.query(RentalBooking).filter(RentalBooking.status == "requested").count(),
        "buyers_pending": db.query(BuyerProfile).filter(BuyerProfile.verified.is_(False)).count(),
        "visits_total": db.query(VisitRequest).count(),
        "low_stock": low,
        "rating": {"avg": round(sum(ratings) / len(ratings), 1) if ratings else None, "count": len(ratings)},
    }


# ---------- Equipment rentals ----------
RENTAL_STATUSES = ["requested", "confirmed", "active", "returned", "cancelled"]
BLOCKING = ("requested", "confirmed", "active")  # statuses that hold a unit of the item for their dates


def rental_out(r: RentalItem, booked: int | None = None) -> dict:
    out = {"id": r.slug, "name": r.name, "icon": r.icon, "unit": r.unit, "rate": r.rate, "deposit": r.deposit, "units": r.units, "active": r.active,
           "rating": r.rating, "reviews": r.reviews, "images": r.images or [], "desc": r.description, "details": r.details, "specs": r.specs or [], "people": r.people or [],
           "store": {"slug": r.store.slug, "name": r.store.name} if r.store else None}
    if booked is not None:
        out["open_bookings"] = booked
    return out


def booking_out(b: RentalBooking) -> dict:
    return {"number": b.number, "item": b.item.name, "item_id": b.item.slug, "start_date": b.start_date, "end_date": b.end_date, "days": b.days,
            "name": b.name, "phone": b.phone, "pincode": b.pincode, "rent": b.rent, "deposit": b.deposit, "status": b.status,
            "created_at": b.created_at.isoformat(), "customer": b.user.name}


def rentable(r: RentalItem | None) -> bool:
    """Switched on, and (for a supplier's listing) the store is open to the public."""
    return bool(r and r.active and (r.store_id is None or (r.store and is_live(r.store))))


@app.get("/api/rentals")
def list_rentals(db: Session = Depends(get_db)):
    return [rental_out(r) for r in db.query(RentalItem).filter_by(active=True).order_by(RentalItem.id).all() if rentable(r)]


@app.get("/api/rentals/{slug}")
def get_rental(slug: str, db: Session = Depends(get_db)):
    r = db.query(RentalItem).filter_by(slug=slug, active=True).first()
    if not rentable(r):
        raise HTTPException(404, "Equipment not found")
    return rental_out(r)


class BookingIn(BaseModel):
    item: str
    start_date: str
    end_date: str
    name: str = Field(min_length=2, max_length=120)
    phone: str
    pincode: str = Field(pattern=r"^\d{6}$")


@app.post("/api/rental-bookings", status_code=201)
def create_booking(body: BookingIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not PHONE.match(body.phone):
        raise HTTPException(422, "Enter a valid 10-digit mobile number")
    try:
        start, end = date.fromisoformat(body.start_date), date.fromisoformat(body.end_date)
    except ValueError:
        raise HTTPException(422, "Enter valid dates")
    if start < datetime.now(timezone.utc).date() - timedelta(days=1):
        raise HTTPException(422, "The start date can't be in the past")
    if end < start:
        raise HTTPException(422, "The end date must be on or after the start date")
    days = (end - start).days + 1
    if days > 60:
        raise HTTPException(422, "Rentals longer than 60 days need a call with our team")
    item = db.query(RentalItem).filter_by(slug=body.item, active=True).first()
    if not rentable(item):
        raise HTTPException(404, "Equipment not found")
    clash = [b for b in db.query(RentalBooking).filter(RentalBooking.item_id == item.id, RentalBooking.status.in_(BLOCKING)).all()
             if b.start_date <= body.end_date and b.end_date >= body.start_date]
    if len(clash) >= item.units:
        raise HTTPException(409, "This equipment is fully booked for those dates. Try different dates.")
    b = RentalBooking(number=f"RNT-{secrets.token_hex(3).upper()}", item_id=item.id, user_id=user.id, start_date=body.start_date, end_date=body.end_date,
                      days=days, name=body.name.strip(), phone=body.phone, pincode=body.pincode, rent=item.rate * days, deposit=item.deposit)
    db.add(b)
    db.commit()
    return booking_out(b)


@app.get("/api/rental-bookings")
def my_bookings(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [booking_out(b) for b in db.query(RentalBooking).filter_by(user_id=user.id).order_by(RentalBooking.created_at.desc()).all()]


class RentalIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    icon: str = Field(default="tractor", pattern="^(tractor|spray)$")
    rate: int = Field(gt=0)
    deposit: int = Field(ge=0, default=0)
    units: int = Field(ge=1, le=500, default=1)
    description: str = Field(default="", max_length=400)
    details: str = Field(default="", max_length=3000)
    images: list[str] = Field(default_factory=list, max_length=8)
    specs: list[list[str]] = Field(default_factory=list, max_length=20)
    active: bool = True


class RentalPatch(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    icon: str | None = Field(default=None, pattern="^(tractor|spray)$")
    rate: int | None = Field(default=None, gt=0)
    deposit: int | None = Field(default=None, ge=0)
    units: int | None = Field(default=None, ge=1, le=500)
    description: str | None = Field(default=None, max_length=400)
    details: str | None = Field(default=None, max_length=3000)
    images: list[str] | None = Field(default=None, max_length=8)
    specs: list[list[str]] | None = Field(default=None, max_length=20)
    active: bool | None = None


@app.get("/api/admin/rentals")
def admin_rentals(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    open_by_item: dict[int, int] = {}
    for b in db.query(RentalBooking).filter(RentalBooking.status.in_(BLOCKING)).all():
        open_by_item[b.item_id] = open_by_item.get(b.item_id, 0) + 1
    return [rental_out(r, open_by_item.get(r.id, 0)) for r in db.query(RentalItem).order_by(RentalItem.id).all()]


@app.post("/api/admin/rentals", status_code=201)
def admin_create_rental(body: RentalIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    base = slugify(body.name)
    slug, n = base, 2
    while db.query(RentalItem).filter_by(slug=slug).first():
        slug, n = f"{base}-{n}", n + 1
    r = RentalItem(slug=slug, name=body.name.strip(), icon=body.icon, rate=body.rate, deposit=body.deposit, units=body.units, active=body.active,
                   description=body.description.strip(), details=body.details.strip(), images=[i.strip() for i in body.images if i.strip()],
                   specs=[s[:2] for s in body.specs if len(s) >= 2 and s[0].strip()])
    db.add(r)
    db.commit()
    log_action(db, admin, "rental_create", f"Added rental equipment {r.name} ({r.rate}/day)")
    return rental_out(r, 0)


@app.patch("/api/admin/rentals/{slug}")
def admin_update_rental(slug: str, body: RentalPatch, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    r = db.query(RentalItem).filter_by(slug=slug).first()
    if not r:
        raise HTTPException(404, "Equipment not found")
    changed = body.model_dump(exclude_unset=True)
    for k, v in changed.items():
        if k == "images":
            v = [i.strip() for i in v if i.strip()]
        if k == "specs":
            v = [s[:2] for s in v if len(s) >= 2 and s[0].strip()]
        setattr(r, "description" if k == "description" else k, v)
    db.commit()
    log_action(db, admin, "rental_update", f"Updated rental equipment {r.name}: {', '.join(changed)}")
    return rental_out(r)


@app.delete("/api/admin/rentals/{slug}", status_code=204)
def admin_delete_rental(slug: str, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    r = db.query(RentalItem).filter_by(slug=slug).first()
    if not r:
        raise HTTPException(404, "Equipment not found")
    if db.query(RentalBooking).filter_by(item_id=r.id).first():
        raise HTTPException(409, "This equipment has bookings. Turn it off instead of deleting it.")
    db.delete(r)
    db.commit()
    log_action(db, admin, "rental_delete", f"Deleted rental equipment {r.name}")


@app.get("/api/admin/rental-bookings")
def admin_bookings(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [booking_out(b) for b in db.query(RentalBooking).order_by(RentalBooking.created_at.desc()).all()]


@app.patch("/api/admin/rental-bookings/{number}/status")
def admin_booking_status(number: str, body: StatusIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    if body.status not in RENTAL_STATUSES:
        raise HTTPException(422, f"Status must be one of: {', '.join(RENTAL_STATUSES)}")
    b = db.query(RentalBooking).filter_by(number=number).first()
    if not b:
        raise HTTPException(404, "Booking not found")
    old, b.status = b.status, body.status
    db.commit()
    if old != body.status:
        log_action(db, admin, "rental_status", f"Rental {number} ({b.item.name}): {old} → {body.status}")
    return booking_out(b)


# ---------- Farm-to-Market: farmers sell directly to buyers ----------
BUYER_TYPES = ["wholesale", "retailer", "horeca", "processor", "exporter"]
LISTING_STATUSES = ["active", "paused", "sold", "removed"]
UNITS = ["kg", "quintal", "tonne"]


def _first(name: str) -> str:
    parts = name.split()
    return f"{parts[0]} {parts[1][0]}." if len(parts) > 1 else name


def buyer_out(p: BuyerProfile, with_user: bool = False) -> dict:
    out = {"business_name": p.business_name, "buyer_type": p.buyer_type, "district": p.district, "state": p.state, "about": p.about, "buys": p.buys or [], "verified": p.verified}
    if with_user:
        out.update({"user_id": p.user_id, "owner": p.user.name, "phone": p.user.phone, "email": p.user.email, "created_at": p.created_at.isoformat()})
    return out


def listing_out(l: ProduceListing, viewer: User | None = None, db: Session | None = None) -> dict:
    mine = bool(viewer and viewer.id == l.farmer_id)
    out = {"number": l.number, "crop": l.crop, "variety": l.variety, "grade": l.grade, "quantity": l.quantity, "unit": l.unit, "price": l.price, "min_order": l.min_order,
           "district": l.district, "state": l.state, "available_from": l.available_from, "organic": l.organic, "description": l.description, "status": l.status,
           "created_at": l.created_at.isoformat(), "farmer": _first(l.farmer.name), "mine": mine}
    if mine and db is not None:
        out["open_offers"] = db.query(MarketOffer).filter_by(listing_id=l.id, status="pending").count()
    return out


def offer_out(o: MarketOffer, db: Session) -> dict:
    prof = db.query(BuyerProfile).filter_by(user_id=o.buyer_id).first()
    l = o.listing
    out = {"number": o.number, "listing": l.number, "crop": l.crop, "variety": l.variety, "unit": l.unit, "listing_price": l.price, "quantity": o.quantity, "price": o.price,
           "total": o.quantity * o.price, "message": o.message, "reply": o.reply, "status": o.status, "created_at": o.created_at.isoformat(),
           "buyer": buyer_out(prof) if prof else {"business_name": o.buyer.name, "buyer_type": "wholesale", "verified": False}, "farmer": _first(l.farmer.name)}
    if o.status == "accepted":  # contact details are shared only after acceptance
        out["buyer_phone"], out["farmer_phone"] = o.buyer.phone, l.farmer.phone
    return out


class BuyerIn(BaseModel):
    business_name: str = Field(min_length=2, max_length=140)
    buyer_type: str
    district: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    about: str = Field(default="", max_length=400)
    buys: list[str] = Field(default_factory=list, max_length=12)


@app.get("/api/market/buyer-profile")
def my_buyer_profile(user: User = Depends(current_user), db: Session = Depends(get_db)):
    p = db.query(BuyerProfile).filter_by(user_id=user.id).first()
    return buyer_out(p) if p else None


@app.put("/api/market/buyer-profile")
def save_buyer_profile(body: BuyerIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.buyer_type not in BUYER_TYPES:
        raise HTTPException(422, f"Buyer type must be one of: {', '.join(BUYER_TYPES)}")
    buys = [b.strip().title() for b in body.buys if b.strip()]
    p = db.query(BuyerProfile).filter_by(user_id=user.id).first()
    if p:
        p.business_name, p.buyer_type, p.district, p.state, p.about, p.buys = body.business_name.strip(), body.buyer_type, body.district.strip(), body.state.strip(), body.about.strip(), buys
    else:
        p = BuyerProfile(user_id=user.id, business_name=body.business_name.strip(), buyer_type=body.buyer_type, district=body.district.strip(), state=body.state.strip(), about=body.about.strip(), buys=buys)
        db.add(p)
    db.commit()
    return buyer_out(p)


@app.get("/api/market/buyers")
def buyer_directory(type: str | None = None, q: str | None = None, _: User = Depends(current_user), db: Session = Depends(get_db)):
    """Verified buyers, optionally filtered by type. Contact details are not listed here."""
    rows = db.query(BuyerProfile).filter(BuyerProfile.verified.is_(True)).order_by(BuyerProfile.business_name).all()
    t = (q or "").strip().lower()
    return [buyer_out(p) for p in rows if (not type or p.buyer_type == type) and (not t or t in f"{p.business_name} {p.district} {p.state} {' '.join(p.buys or [])}".lower())]


class ListingIn(BaseModel):
    crop: str = Field(min_length=2, max_length=60)
    variety: str = Field(default="", max_length=80)
    grade: str = Field(default="A", pattern="^(A|B|C)$")
    quantity: int = Field(gt=0, le=10_000_000)
    unit: str = "quintal"
    price: int = Field(gt=0, le=10_000_000)
    min_order: int = Field(default=1, ge=1)
    district: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    available_from: str | None = None
    organic: bool = False
    description: str = Field(default="", max_length=400)


class ListingPatch(BaseModel):
    variety: str | None = Field(default=None, max_length=80)
    grade: str | None = Field(default=None, pattern="^(A|B|C)$")
    quantity: int | None = Field(default=None, gt=0, le=10_000_000)
    price: int | None = Field(default=None, gt=0, le=10_000_000)
    min_order: int | None = Field(default=None, ge=1)
    available_from: str | None = None
    organic: bool | None = None
    description: str | None = Field(default=None, max_length=400)
    status: str | None = None


def _check_listing(unit: str, quantity: int, min_order: int, available_from: str | None):
    if unit not in UNITS:
        raise HTTPException(422, f"Unit must be one of: {', '.join(UNITS)}")
    if min_order > quantity:
        raise HTTPException(422, "The minimum order can't be more than the quantity you have")
    if available_from:
        try:
            date.fromisoformat(available_from)
        except ValueError:
            raise HTTPException(422, "Enter a valid date")


@app.get("/api/market/listings")
def browse_listings(q: str | None = None, crop: str | None = None, state: str | None = None, organic: bool = False, sort: str = "new",
                    user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(ProduceListing).filter(ProduceListing.status == "active", ProduceListing.quantity > 0).all()
    t = (q or "").strip().lower()
    rows = [l for l in rows if (not crop or l.crop.lower() == crop.lower()) and (not state or l.state == state) and (not organic or l.organic)
            and (not t or t in f"{l.crop} {l.variety} {l.district} {l.state} {l.description}".lower())]
    keys = {"new": lambda l: -l.created_at.timestamp(), "price_asc": lambda l: l.price, "price_desc": lambda l: -l.price, "qty": lambda l: -l.quantity}
    rows.sort(key=keys.get(sort, keys["new"]))
    return [listing_out(l, user) for l in rows]


@app.get("/api/market/my-listings")
def my_listings(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(ProduceListing).filter(ProduceListing.farmer_id == user.id, ProduceListing.status != "removed").order_by(ProduceListing.created_at.desc()).all()
    return [listing_out(l, user, db) for l in rows]


@app.post("/api/market/listings", status_code=201)
def create_listing(body: ListingIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _check_listing(body.unit, body.quantity, body.min_order, body.available_from)
    l = ProduceListing(number=f"PL-{secrets.token_hex(3).upper()}", farmer_id=user.id, crop=body.crop.strip().title(), variety=body.variety.strip(), grade=body.grade, quantity=body.quantity,
                       unit=body.unit, price=body.price, min_order=body.min_order, district=body.district.strip(), state=body.state.strip(), available_from=body.available_from or None,
                       organic=body.organic, description=body.description.strip())
    db.add(l)
    db.commit()
    return listing_out(l, user, db)


def _own_listing(number: str, user: User, db: Session) -> ProduceListing:
    l = db.query(ProduceListing).filter_by(number=number, farmer_id=user.id).first()
    if not l or l.status == "removed":
        raise HTTPException(404, "Listing not found")
    return l


@app.patch("/api/market/listings/{number}")
def update_listing(number: str, body: ListingPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _own_listing(number, user, db)
    changed = body.model_dump(exclude_unset=True)
    if "status" in changed and changed["status"] not in ("active", "paused", "sold"):
        raise HTTPException(422, "Status must be active, paused or sold")
    for k, v in changed.items():
        setattr(l, k, v)
    _check_listing(l.unit, l.quantity, l.min_order, l.available_from)
    db.commit()
    return listing_out(l, user, db)


@app.delete("/api/market/listings/{number}", status_code=204)
def remove_listing(number: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    l = _own_listing(number, user, db)
    l.status = "removed"
    for o in db.query(MarketOffer).filter_by(listing_id=l.id, status="pending").all():
        o.status, o.reply = "rejected", "This listing was withdrawn by the farmer."
    db.commit()


class OfferIn(BaseModel):
    quantity: int = Field(gt=0)
    price: int = Field(gt=0, le=10_000_000)
    message: str = Field(default="", max_length=400)


@app.post("/api/market/listings/{number}/offers", status_code=201)
def make_offer(number: str, body: OfferIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not db.query(BuyerProfile).filter_by(user_id=user.id).first():
        raise HTTPException(409, "Create your buyer profile first")
    l = db.query(ProduceListing).filter_by(number=number).first()
    if not l or l.status != "active" or l.quantity <= 0:
        raise HTTPException(404, "This listing is no longer available")
    if l.farmer_id == user.id:
        raise HTTPException(409, "You can't make an offer on your own listing")
    if body.quantity < l.min_order:
        raise HTTPException(422, f"The minimum order is {l.min_order} {l.unit}")
    if body.quantity > l.quantity:
        raise HTTPException(422, f"Only {l.quantity} {l.unit} is available")
    if db.query(MarketOffer).filter_by(listing_id=l.id, buyer_id=user.id, status="pending").first():
        raise HTTPException(409, "You already have a pending offer on this listing")
    o = MarketOffer(number=f"OF-{secrets.token_hex(3).upper()}", listing_id=l.id, buyer_id=user.id, quantity=body.quantity, price=body.price, message=body.message.strip())
    db.add(o)
    db.commit()
    return offer_out(o, db)


@app.get("/api/market/offers/received")
def offers_received(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = (db.query(MarketOffer).join(ProduceListing, ProduceListing.id == MarketOffer.listing_id)
            .filter(ProduceListing.farmer_id == user.id).order_by(MarketOffer.created_at.desc()).all())
    return [offer_out(o, db) for o in rows]


@app.get("/api/market/offers/sent")
def offers_sent(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(MarketOffer).filter_by(buyer_id=user.id).order_by(MarketOffer.created_at.desc()).all()
    return [offer_out(o, db) for o in rows]


class OfferAction(BaseModel):
    action: str = Field(pattern="^(accept|reject|withdraw)$")
    reply: str = Field(default="", max_length=400)


@app.patch("/api/market/offers/{number}")
def offer_action(number: str, body: OfferAction, user: User = Depends(current_user), db: Session = Depends(get_db)):
    o = db.query(MarketOffer).filter_by(number=number).first()
    if not o:
        raise HTTPException(404, "Offer not found")
    l = o.listing
    if o.status != "pending":
        raise HTTPException(409, f"This offer was already {o.status}")
    if body.action == "withdraw":
        if o.buyer_id != user.id:
            raise HTTPException(403, "Only the buyer can withdraw an offer")
        o.status = "withdrawn"
    else:
        if l.farmer_id != user.id:
            raise HTTPException(403, "Only the farmer can answer an offer")
        if body.action == "accept":
            if o.quantity > l.quantity or l.status != "active":
                raise HTTPException(409, "There isn't enough quantity left on this listing to accept the offer")
            l.quantity -= o.quantity
            if l.quantity == 0:
                l.status = "sold"
            o.status = "accepted"
        else:
            o.status = "rejected"
        o.reply = body.reply.strip()
    db.commit()
    return offer_out(o, db)


# ---- admin: verify buyers, moderate listings, see offers ----
@app.get("/api/admin/market/buyers")
def admin_buyers(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [buyer_out(p, True) for p in db.query(BuyerProfile).order_by(BuyerProfile.verified, BuyerProfile.created_at.desc()).all()]


class VerifyIn(BaseModel):
    verified: bool


@app.patch("/api/admin/market/buyers/{user_id}")
def admin_verify_buyer(user_id: int, body: VerifyIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    p = db.query(BuyerProfile).filter_by(user_id=user_id).first()
    if not p:
        raise HTTPException(404, "Buyer not found")
    p.verified = body.verified
    db.commit()
    log_action(db, admin, "buyer_verify", f"{'Verified' if body.verified else 'Removed verification from'} buyer {p.business_name}")
    return buyer_out(p, True)


@app.get("/api/admin/market/listings")
def admin_listings(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [{**listing_out(l, None), "farmer_name": l.farmer.name, "farmer_phone": l.farmer.phone} for l in db.query(ProduceListing).order_by(ProduceListing.created_at.desc()).all()]


@app.patch("/api/admin/market/listings/{number}/status")
def admin_listing_status(number: str, body: StatusIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    if body.status not in LISTING_STATUSES:
        raise HTTPException(422, f"Status must be one of: {', '.join(LISTING_STATUSES)}")
    l = db.query(ProduceListing).filter_by(number=number).first()
    if not l:
        raise HTTPException(404, "Listing not found")
    old, l.status = l.status, body.status
    db.commit()
    if old != body.status:
        log_action(db, admin, "listing_status", f"Listing {number} ({l.crop}): {old} → {body.status}")
    return {**listing_out(l, None), "farmer_name": l.farmer.name, "farmer_phone": l.farmer.phone}


@app.get("/api/admin/market/offers")
def admin_offers(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [{**offer_out(o, db), "buyer_name": o.buyer.name, "farmer_name": o.listing.farmer.name} for o in db.query(MarketOffer).order_by(MarketOffer.created_at.desc()).all()]


# ---------- Admin: product & inventory management ----------
def slugify(name: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return s or "product"


def find_product(slug: str) -> dict:
    for p in CATALOG["products"]:
        if p["slug"] == slug:
            return p
    raise HTTPException(404, "Product not found")


class VariantIn(BaseModel):
    sku: str
    pack: str
    price: int = Field(gt=0)
    mrp: int = Field(gt=0)
    stock: int = Field(ge=0)


class ProductIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    category: str
    brand: str
    productType: str | None = None
    formulation: str | None = None
    activeIngredient: str | None = None
    crops: list[str] = []
    pests: list[str] = []
    description: str | None = None
    image: str | None = None  # optional: data URL or hosted image URL
    variants: list[VariantIn] = Field(min_length=1)


class ProductPatch(BaseModel):
    name: str | None = None
    category: str | None = None
    brand: str | None = None
    productType: str | None = None
    formulation: str | None = None
    activeIngredient: str | None = None
    crops: list[str] | None = None
    pests: list[str] | None = None
    description: str | None = None
    image: str | None = None


class StockIn(BaseModel):
    stock: int = Field(ge=0)


def log_action(db: Session, actor: User, action: str, detail: str):
    db.add(ActivityLog(actor_id=actor.id, actor_name=actor.name, action=action, detail=detail))
    db.commit()


def log_out(l: ActivityLog) -> dict:
    return {"id": l.id, "actor": l.actor_name, "action": l.action, "detail": l.detail, "at": l.created_at.isoformat()}


@app.get("/api/admin/products")
def admin_products(_: User = Depends(admin_user)):
    return CATALOG["products"]


@app.post("/api/admin/products", status_code=201)
def admin_create_product(body: ProductIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    next_id = max((p["id"] for p in CATALOG["products"]), default=0) + 1
    slug = base_slug = slugify(body.name)
    n = 1
    existing = {p["slug"] for p in CATALOG["products"]}
    while slug in existing:
        n += 1
        slug = f"{base_slug}-{n}"
    product = {
        "id": next_id, "slug": slug, "name": body.name.strip(), "category": body.category, "brand": body.brand,
        "productType": body.productType or "", "formulation": body.formulation or "",
        "activeIngredient": body.activeIngredient or "", "crops": body.crops, "pests": body.pests,
        "rating": 0, "reviews": 0, "sold": 0, "featured": False, "isNew": True,
        "variants": [{**v.model_dump(), "id": (max((vv["id"] for p in CATALOG["products"] for vv in p["variants"]), default=0) + i + 1)}
                     for i, v in enumerate(body.variants)],
        "description": body.description or "",
        "image": body.image or "",
    }
    CATALOG["products"].append(product)
    save_catalog()
    log_action(db, admin, "product_create", f"Added product \"{product['name']}\" ({product['slug']})")
    return product


@app.patch("/api/admin/products/{slug}")
def admin_update_product(slug: str, body: ProductPatch, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    p = find_product(slug)
    changed = body.model_dump(exclude_unset=True)
    for k, v in changed.items():
        p[k] = v
    save_catalog()
    log_action(db, admin, "product_update", f"Updated product \"{p['name']}\" ({slug}): {', '.join(changed)}")
    return p


@app.delete("/api/admin/products/{slug}", status_code=204)
def admin_delete_product(slug: str, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    p = find_product(slug)
    CATALOG["products"].remove(p)
    save_catalog()
    log_action(db, admin, "product_delete", f"Deleted product \"{p['name']}\" ({slug})")


@app.patch("/api/admin/products/{slug}/variants/{sku}/stock")
def admin_update_stock(slug: str, sku: str, body: StockIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    p = find_product(slug)
    for v in p["variants"]:
        if v["sku"] == sku:
            old = v["stock"]
            v["stock"] = body.stock
            save_catalog()
            log_action(db, admin, "stock_update", f"Stock for {sku} ({p['name']}) changed {old} → {body.stock}")
            return p
    raise HTTPException(404, "Variant not found")


# ---------- Supplier storefronts ----------
app.include_router(build_supplier_router(CATALOG, save_catalog, slugify, log_action, rental_out))
app.include_router(build_marketplace_router(CATALOG, save_catalog, slugify, log_action, rental_out, booking_out))
app.include_router(build_schemes_router(CATALOG, log_action))


# ---------- Admin: users, roles & activity log ----------
ROLES = ["customer", "admin", "inventory_manager", "sales_manager", "support_agent", "warehouse_staff", "supplier"]


def user_out(u: User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "phone": u.phone, "role": u.role, "created_at": u.created_at.isoformat()}


@app.get("/api/admin/users")
def admin_users(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [user_out(u) for u in db.query(User).order_by(User.created_at.desc()).all()]


class RoleIn(BaseModel):
    role: str


@app.patch("/api/admin/users/{user_id}/role")
def admin_set_role(user_id: int, body: RoleIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    if body.role not in ROLES:
        raise HTTPException(422, f"Role must be one of: {', '.join(ROLES)}")
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404, "User not found")
    if target.id == admin.id and body.role != "admin":
        raise HTTPException(400, "You can't remove your own admin access")
    old = target.role
    target.role = body.role
    db.commit()
    store = db.query(SupplierStore).filter_by(user_id=target.id).first()
    if store:  # products are only on sale while the owner is a supplier
        sync_store_products(CATALOG, store, target.role)
        save_catalog()
    log_action(db, admin, "role_change", f"Changed {target.name}'s role: {old} → {body.role}")
    return user_out(target)


@app.get("/api/admin/logs")
def admin_logs(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    rows = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(200).all()
    return [log_out(l) for l in rows]


# ---------- Admin: coupons ----------
def coupon_out(c: Coupon) -> dict:
    return {"id": c.id, "code": c.code, "kind": c.kind, "value": c.value, "min_order": c.min_order,
            "active": c.active, "expires_at": c.expires_at.isoformat() if c.expires_at else None}


class CouponIn(BaseModel):
    code: str = Field(min_length=3, max_length=30)
    kind: str = Field(pattern="^(percent|flat)$")
    value: int = Field(gt=0)
    min_order: int = Field(ge=0, default=0)
    expires_at: str | None = None


class CouponPatch(BaseModel):
    active: bool | None = None
    value: int | None = None
    min_order: int | None = None
    expires_at: str | None = None


@app.get("/api/admin/coupons")
def admin_coupons(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    return [coupon_out(c) for c in db.query(Coupon).order_by(Coupon.created_at.desc()).all()]


@app.post("/api/admin/coupons", status_code=201)
def admin_create_coupon(body: CouponIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    code = body.code.strip().upper()
    if db.query(Coupon).filter_by(code=code).first():
        raise HTTPException(409, "A coupon with this code already exists")
    c = Coupon(code=code, kind=body.kind, value=body.value, min_order=body.min_order,
               expires_at=datetime.fromisoformat(body.expires_at) if body.expires_at else None)
    db.add(c)
    db.commit()
    log_action(db, admin, "coupon_create", f"Created coupon {code} ({body.kind} {body.value})")
    return coupon_out(c)


@app.patch("/api/admin/coupons/{coupon_id}")
def admin_update_coupon(coupon_id: int, body: CouponPatch, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    c = db.get(Coupon, coupon_id)
    if not c:
        raise HTTPException(404, "Coupon not found")
    changed = body.model_dump(exclude_unset=True)
    for k, v in changed.items():
        setattr(c, k, datetime.fromisoformat(v) if k == "expires_at" and v else v)
    db.commit()
    log_action(db, admin, "coupon_update", f"Updated coupon {c.code}: {', '.join(changed)}")
    return coupon_out(c)


@app.delete("/api/admin/coupons/{coupon_id}", status_code=204)
def admin_delete_coupon(coupon_id: int, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    c = db.get(Coupon, coupon_id)
    if not c:
        raise HTTPException(404, "Coupon not found")
    db.delete(c)
    db.commit()
    log_action(db, admin, "coupon_delete", f"Deleted coupon {c.code}")


# ---------- Farm visit requests ----------
def visit_out(v: VisitRequest) -> dict:
    return {"id": v.id, "name": v.name, "phone": v.phone, "crop": v.crop, "address": v.address,
            "note": v.note, "status": v.status, "created_at": v.created_at.isoformat()}


class VisitRequestIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str
    crop: str = Field(min_length=1, max_length=60)
    address: str = Field(min_length=5, max_length=300)
    note: str = Field(default="", max_length=500)


class VisitStatusIn(BaseModel):
    status: str = Field(pattern="^(new|contacted|scheduled|done)$")


@app.post("/api/visit-requests", status_code=201)
def create_visit_request(body: VisitRequestIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not PHONE.match(body.phone):
        raise HTTPException(422, "Enter a valid 10-digit mobile number")
    v = VisitRequest(user_id=user.id, name=body.name.strip(), phone=body.phone, crop=body.crop, address=body.address.strip(), note=body.note.strip())
    db.add(v)
    db.commit()
    return visit_out(v)


@app.get("/api/visit-requests")
def my_visit_requests(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(VisitRequest).filter_by(user_id=user.id).order_by(VisitRequest.created_at.desc()).all()
    return [visit_out(v) for v in rows]


@app.get("/api/admin/visit-requests")
def admin_visit_requests(_: User = Depends(admin_user), db: Session = Depends(get_db)):
    rows = db.query(VisitRequest).order_by(VisitRequest.created_at.desc()).all()
    return [visit_out(v) for v in rows]


@app.patch("/api/admin/visit-requests/{req_id}")
def admin_update_visit_request(req_id: int, body: VisitStatusIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
    v = db.get(VisitRequest, req_id)
    if not v:
        raise HTTPException(404, "Request not found")
    v.status = body.status
    db.commit()
    log_action(db, admin, "visit_status", f"Marked {v.name}'s farm visit request as {body.status}")
    return visit_out(v)
