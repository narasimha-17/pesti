"""The marketplace around supplier stores: order fulfilment, bulk enquiries, reviews, followers, complaints,
documents, supplier rentals and the admin's approval queues. Every supplier route works only on the signed-in
supplier's own store."""
import calendar
import secrets
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .db import get_db
from .models import (BulkEnquiry, Order, RentalBooking, RentalItem, StoreComplaint, StoreFollower, StoreReview, SupplierDocument,
                     SupplierOrder, SupplierStore, User)
from .security import admin_user, current_user, optional_user, supplier_user
from .supplier import IMAGE_PREFIXES, MAX_IMAGE, is_live, store_stats, store_type, sync_store_products

DOCUMENT_KINDS = ("horticulture_accreditation", "gst", "dealer_licence", "pesticide_licence", "fertiliser_licence", "seed_licence", "nursery_registration", "id_proof", "other")
FILE_PREFIXES = ("data:image/png;base64,", "data:image/jpeg;base64,", "data:image/webp;base64,", "data:application/pdf;base64,")
STOCK_HELD = ("accepted", "shipped", "delivered")  # statuses in which a supplier order has taken its units out of stock
NEXT_ORDER_STATUS = {"new": ("accepted", "rejected"), "accepted": ("shipped", "rejected"), "shipped": ("delivered",)}
PARENT_STATUS = {"accepted": "confirmed", "shipped": "shipped", "delivered": "delivered", "rejected": "cancelled"}
NEXT_BOOKING_STATUS = {"requested": ("confirmed", "cancelled"), "confirmed": ("active", "cancelled"), "active": ("returned",)}
BLOCKING = ("requested", "confirmed", "active")


# ---------- order hand-off to suppliers ----------
def _find_variant(catalog: dict, variant_id):
    for p in catalog["products"]:
        for v in p["variants"]:
            if v["id"] == variant_id:
                return p, v
    return None, None


def plan_supplier_orders(catalog: dict, items: list[dict]) -> dict[str, list[dict]]:
    """Group the supplier products in a basket by store, checking them against the catalogue (not the browser's figures)."""
    plan: dict[str, list[dict]] = {}
    wanted: dict[int, int] = {}
    for it in items:
        p, v = _find_variant(catalog, it.get("variantId"))
        if not p or not p.get("store"):
            continue
        try:
            qty = int(it.get("qty", 0))
        except (TypeError, ValueError):
            qty = 0
        if qty < 1:
            raise HTTPException(422, "Every item needs a quantity of at least 1")
        if p.get("hidden"):
            raise HTTPException(409, f"{p['name']} is no longer on sale. Please remove it from your cart.")
        wanted[v["id"]] = wanted.get(v["id"], 0) + qty
        if wanted[v["id"]] > v["stock"]:
            raise HTTPException(409, f"Only {v['stock']} of {p['name']} ({v['pack']}) left in stock")
        plan.setdefault(p["store"], []).append({"slug": p["slug"], "variantId": v["id"], "name": p["name"], "pack": v["pack"], "qty": qty, "price": v["price"]})
    return plan


def create_supplier_orders(db: Session, order: Order, plan: dict[str, list[dict]]) -> None:
    for slug, items in plan.items():
        store = db.query(SupplierStore).filter_by(slug=slug).first()
        if store:
            db.add(SupplierOrder(order_id=order.id, store_id=store.id, items=items, subtotal=sum(i["price"] * i["qty"] for i in items),
                                 commission_pct=store.commission_pct or 0))
    db.commit()


def _move_stock(catalog: dict, items: list[dict], sign: int) -> None:
    """sign -1 takes the units out of stock, +1 puts them back. Checks everything before changing anything."""
    found = [(_find_variant(catalog, i["variantId"])[1], i) for i in items]
    if sign < 0:
        for v, i in found:
            if v is None or v["stock"] < i["qty"]:
                raise HTTPException(409, f"Not enough stock of {i['name']} ({i['pack']}). Update your inventory first.")
    for v, i in found:
        if v is not None:
            v["stock"] += sign * i["qty"]


def supplier_order_summaries(db: Session, order_id: int) -> list[dict]:
    rows = db.query(SupplierOrder).filter_by(order_id=order_id).all()
    return [{"store": o.store.slug, "name": o.store.name, "status": o.status, "note": o.note} for o in rows]


def follow_admin_status(catalog: dict, save_catalog, db: Session, order: Order) -> None:
    """When the admin cancels or delivers a whole order, its supplier parts follow."""
    changed = False
    for sub in db.query(SupplierOrder).filter_by(order_id=order.id).all():
        if order.status == "cancelled" and sub.status not in ("rejected", "cancelled"):
            if sub.status in STOCK_HELD:
                _move_stock(catalog, sub.items, +1)
                changed = True
            sub.status = "cancelled"
        elif order.status == "delivered" and sub.status in ("accepted", "shipped"):
            sub.status = "delivered"
    db.commit()
    if changed:
        save_catalog()


def _short_name(name: str) -> str:
    parts = name.split()
    return f"{parts[0]} {parts[-1][0]}." if len(parts) > 1 else name


class OrderActionIn(BaseModel):
    status: str
    note: str = Field(default="", max_length=300)


class EnquiryItemIn(BaseModel):
    slug: str
    pack: str = Field(default="", max_length=30)
    qty: int = Field(gt=0, le=1_000_000)


class EnquiryIn(BaseModel):
    items: list[EnquiryItemIn] = Field(min_length=1, max_length=30)
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    location: str = Field(min_length=3, max_length=200)
    pincode: str = Field(pattern=r"^\d{6}$")
    note: str = Field(default="", max_length=600)


class QuoteIn(BaseModel):
    action: str = Field(pattern="^(quote|decline)$")
    amount: int | None = Field(default=None, gt=0, le=100_000_000)
    note: str = Field(default="", max_length=600)
    valid_until: str | None = None


class EnquiryReplyIn(BaseModel):
    action: str = Field(pattern="^(accept|decline|cancel)$")


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=800)
    product: str = ""  # product slug, or empty to review the store itself


class ComplaintIn(BaseModel):
    subject: str = Field(min_length=3, max_length=120)
    message: str = Field(min_length=10, max_length=1000)


class ComplaintAdminIn(BaseModel):
    status: str = Field(pattern="^(open|resolved)$")
    reply: str = Field(default="", max_length=600)


class DocumentIn(BaseModel):
    kind: str
    number: str = Field(default="", max_length=60)
    file: str = Field(min_length=30, max_length=MAX_IMAGE)


class DocumentAdminIn(BaseModel):
    status: str = Field(pattern="^(verified|rejected|pending)$")
    note: str = Field(default="", max_length=300)


class SupplierRentalIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    icon: str = Field(default="tractor", pattern="^(tractor|spray)$")
    rate: int = Field(gt=0, le=1_000_000)
    deposit: int = Field(default=0, ge=0, le=1_000_000)
    units: int = Field(default=1, ge=1, le=500)
    description: str = Field(default="", max_length=400)
    details: str = Field(default="", max_length=3000)
    images: list[str] = Field(default=[], max_length=4)
    specs: list[list[str]] = Field(default=[], max_length=20)
    active: bool = True


class StatusOnlyIn(BaseModel):
    status: str


class ApprovalIn(BaseModel):
    approve: bool
    note: str = Field(default="", max_length=400)


def build_router(catalog: dict, save_catalog, slugify, log_action, rental_out, booking_out) -> APIRouter:
    router = APIRouter(prefix="/api", tags=["marketplace"])

    def live_store(slug: str, db: Session) -> SupplierStore:
        s = db.query(SupplierStore).filter_by(slug=slug).first()
        if not s or not is_live(s):
            raise HTTPException(404, "Store not found")
        return s

    def mine(user: User = Depends(supplier_user), db: Session = Depends(get_db)) -> tuple[User, SupplierStore, Session]:
        s = db.query(SupplierStore).filter_by(user_id=user.id).first()
        if not s:
            raise HTTPException(400, "Set up your store first")
        return user, s, db

    def mine_open(ctx=Depends(mine)):
        if not ctx[1].active:
            raise HTTPException(403, "Your store is suspended. Please contact the admin.")
        return ctx

    # ---------- followers ----------
    @router.put("/stores/{slug}/follow")
    def follow(slug: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
        s = live_store(slug, db)
        if not db.query(StoreFollower).filter_by(store_id=s.id, user_id=user.id).first():
            db.add(StoreFollower(store_id=s.id, user_id=user.id))
            db.commit()
        return {"following": True, "followers": db.query(StoreFollower).filter_by(store_id=s.id).count()}

    @router.delete("/stores/{slug}/follow")
    def unfollow(slug: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
        s = live_store(slug, db)
        db.query(StoreFollower).filter_by(store_id=s.id, user_id=user.id).delete()
        db.commit()
        return {"following": False, "followers": db.query(StoreFollower).filter_by(store_id=s.id).count()}

    # ---------- reviews (verified buyers only) ----------
    def bought(user: User, s: SupplierStore, db: Session) -> tuple[bool, set[str]]:
        """(may this user review the store, which of its products may they review)"""
        orders = (db.query(SupplierOrder).join(Order, Order.id == SupplierOrder.order_id)
                  .filter(Order.user_id == user.id, SupplierOrder.store_id == s.id, SupplierOrder.status == "delivered").all())
        slugs = {i["slug"] for o in orders for i in o.items or []}
        rented = (db.query(RentalBooking).join(RentalItem, RentalItem.id == RentalBooking.item_id)
                  .filter(RentalBooking.user_id == user.id, RentalItem.store_id == s.id, RentalBooking.status == "returned").first())
        return bool(orders or rented), slugs

    def review_out(r: StoreReview) -> dict:
        names = {p["slug"]: p["name"] for p in catalog["products"]}
        return {"id": r.id, "name": _short_name(r.user.name), "rating": r.rating, "comment": r.comment, "product": r.product_slug,
                "product_name": names.get(r.product_slug, ""), "verified": True, "date": r.created_at.date().isoformat()}

    @router.get("/stores/{slug}/reviews")
    def reviews(slug: str, product: str | None = None, user: User | None = Depends(optional_user), db: Session = Depends(get_db)):
        s = live_store(slug, db)
        q = db.query(StoreReview).filter_by(store_id=s.id)
        if product is not None:
            q = q.filter_by(product_slug=product)
        rows = q.order_by(StoreReview.created_at.desc()).all()
        can, slugs = bought(user, s, db) if user else (False, set())
        names = {p["slug"]: p["name"] for p in catalog["products"] if p.get("store") == s.slug}
        return {"count": len(rows), "average": round(sum(r.rating for r in rows) / len(rows), 1) if rows else 0,
                "breakdown": [sum(r.rating == n for r in rows) for n in (5, 4, 3, 2, 1)],
                "items": [review_out(r) for r in rows[:50]], "can_review": can,
                "reviewable": [{"slug": x, "name": names[x]} for x in sorted(slugs) if x in names]}

    @router.post("/stores/{slug}/reviews", status_code=201)
    def add_review(slug: str, body: ReviewIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
        s = live_store(slug, db)
        can, slugs = bought(user, s, db)
        if not can or (body.product and body.product not in slugs):
            raise HTTPException(403, "You can review after an order from this store has been delivered to you")
        r = db.query(StoreReview).filter_by(store_id=s.id, user_id=user.id, product_slug=body.product).first()
        if not r:
            r = StoreReview(store_id=s.id, user_id=user.id, product_slug=body.product)
            db.add(r)
        r.rating, r.comment = body.rating, body.comment.strip()
        db.commit()
        db.refresh(r)
        return review_out(r)

    @router.get("/supplier/reviews")
    def my_reviews(ctx=Depends(mine)):
        _, s, db = ctx
        return [review_out(r) for r in db.query(StoreReview).filter_by(store_id=s.id).order_by(StoreReview.created_at.desc()).all()]

    # ---------- supplier orders ----------
    def order_row(o: SupplierOrder) -> dict:
        parent = o.order
        address = parent.address or {}
        return {"id": o.id, "number": parent.number, "date": o.created_at.date().isoformat(), "status": o.status, "note": o.note,
                "items": o.items, "subtotal": o.subtotal, "commission_pct": o.commission_pct,
                "commission": round(o.subtotal * o.commission_pct / 100), "payment": parent.payment,
                "customer": address.get("name") or parent.user.name, "phone": address.get("phone") or parent.user.phone,
                "address": ", ".join(str(address[k]) for k in ("line1", "district", "state", "pincode") if address.get(k)),
                "next": list(NEXT_ORDER_STATUS.get(o.status, ()))}

    @router.get("/supplier/orders")
    def my_orders(ctx=Depends(mine)):
        _, s, db = ctx
        return [order_row(o) for o in db.query(SupplierOrder).filter_by(store_id=s.id).order_by(SupplierOrder.id.desc()).all()]

    @router.patch("/supplier/orders/{order_id}")
    def order_action(order_id: int, body: OrderActionIn, ctx=Depends(mine_open)):
        user, s, db = ctx
        o = db.query(SupplierOrder).filter_by(id=order_id, store_id=s.id).first()
        if not o:
            raise HTTPException(404, "Order not found in your store")
        if body.status not in NEXT_ORDER_STATUS.get(o.status, ()):
            raise HTTPException(409, f"A {o.status} order cannot be marked {body.status}")
        if body.status == "rejected" and not body.note.strip():
            raise HTTPException(422, "Tell the customer why you can't fulfil this order")
        if body.status == "accepted":
            _move_stock(catalog, o.items, -1)
            save_catalog()
        elif body.status == "rejected" and o.status in STOCK_HELD:
            _move_stock(catalog, o.items, +1)
            save_catalog()
        o.status, o.note = body.status, body.note.strip()
        parent = o.order
        # If the whole order is this supplier's, the customer's order status follows theirs.
        if len(parent.items or []) == len(o.items or []) and parent.status != "cancelled":
            parent.status = PARENT_STATUS[body.status]
        db.commit()
        log_action(db, user, "supplier_order", f"{s.name}: order {parent.number} → {body.status}")
        return order_row(o)

    @router.get("/supplier/summary")
    def summary(ctx=Depends(mine)):
        _, s, db = ctx
        orders = db.query(SupplierOrder).filter_by(store_id=s.id).all()
        delivered = [o for o in orders if o.status == "delivered"]
        revenue = sum(o.subtotal for o in delivered)
        commission = round(sum(o.subtotal * o.commission_pct / 100 for o in delivered))
        item_ids = [r.id for r in db.query(RentalItem).filter_by(store_id=s.id).all()]
        return {**store_stats(s, db), "orders_new": sum(o.status == "new" for o in orders), "orders_total": len(orders),
                "orders_open": sum(o.status in ("new", "accepted", "shipped") for o in orders), "revenue": revenue,
                "commission": commission, "earnings": revenue - commission,
                "enquiries_open": db.query(BulkEnquiry).filter_by(store_id=s.id, status="open").count(),
                "rentals_requested": db.query(RentalBooking).filter(RentalBooking.item_id.in_(item_ids), RentalBooking.status == "requested").count()}

    # ---------- bulk enquiries ----------
    def enquiry_out(e: BulkEnquiry) -> dict:
        return {"number": e.number, "store": e.store.slug, "store_name": e.store.name, "items": e.items, "name": e.name, "phone": e.phone,
                "location": e.location, "pincode": e.pincode, "note": e.note, "status": e.status, "quote_amount": e.quote_amount,
                "quote_note": e.quote_note, "valid_until": e.valid_until, "date": e.created_at.date().isoformat(),
                "expired": bool(e.status == "quoted" and e.valid_until and e.valid_until < date.today().isoformat())}

    @router.post("/stores/{slug}/enquiries", status_code=201)
    def create_enquiry(slug: str, body: EnquiryIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
        s = live_store(slug, db)
        products = {p["slug"]: p for p in catalog["products"] if p.get("store") == s.slug and not p.get("hidden")}
        items = []
        for it in body.items:
            p = products.get(it.slug)
            if not p:
                raise HTTPException(422, "One of the selected products is not sold by this store")
            if it.pack and it.pack not in {v["pack"] for v in p["variants"]}:
                raise HTTPException(422, f"{p['name']} is not sold in that pack size")
            items.append({"slug": p["slug"], "name": p["name"], "pack": it.pack or p["variants"][0]["pack"], "qty": it.qty})
        e = BulkEnquiry(number=f"BQ-{secrets.token_hex(3).upper()}", store_id=s.id, user_id=user.id, items=items, name=body.name.strip(),
                        phone=body.phone, location=body.location.strip(), pincode=body.pincode, note=body.note.strip())
        db.add(e)
        db.commit()
        db.refresh(e)
        return enquiry_out(e)

    @router.get("/enquiries")
    def customer_enquiries(user: User = Depends(current_user), db: Session = Depends(get_db)):
        return [enquiry_out(e) for e in db.query(BulkEnquiry).filter_by(user_id=user.id).order_by(BulkEnquiry.id.desc()).all()]

    @router.patch("/enquiries/{number}")
    def answer_quote(number: str, body: EnquiryReplyIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
        e = db.query(BulkEnquiry).filter_by(number=number, user_id=user.id).first()
        if not e:
            raise HTTPException(404, "Enquiry not found")
        if body.action == "cancel":
            if e.status not in ("open", "quoted"):
                raise HTTPException(409, f"This enquiry is already {e.status}")
            e.status = "cancelled"
        else:
            if e.status != "quoted":
                raise HTTPException(409, "There is no quotation waiting for your answer")
            if body.action == "accept" and e.valid_until and e.valid_until < date.today().isoformat():
                raise HTTPException(409, "This quotation has expired. Ask the supplier for a new one.")
            e.status = "accepted" if body.action == "accept" else "declined"
        db.commit()
        return enquiry_out(e)

    @router.get("/supplier/enquiries")
    def store_enquiries(ctx=Depends(mine)):
        _, s, db = ctx
        return [enquiry_out(e) for e in db.query(BulkEnquiry).filter_by(store_id=s.id).order_by(BulkEnquiry.id.desc()).all()]

    @router.patch("/supplier/enquiries/{number}")
    def quote(number: str, body: QuoteIn, ctx=Depends(mine_open)):
        user, s, db = ctx
        e = db.query(BulkEnquiry).filter_by(number=number, store_id=s.id).first()
        if not e:
            raise HTTPException(404, "Enquiry not found in your store")
        if e.status not in ("open", "quoted"):
            raise HTTPException(409, f"This enquiry is already {e.status}")
        if body.action == "quote":
            if not body.amount:
                raise HTTPException(422, "Enter the total price you are quoting")
            if body.valid_until:
                try:
                    if date.fromisoformat(body.valid_until) < date.today():
                        raise HTTPException(422, "The quotation can't expire in the past")
                except ValueError:
                    raise HTTPException(422, "Enter a valid date")
            e.status, e.quote_amount, e.quote_note, e.valid_until = "quoted", body.amount, body.note.strip(), body.valid_until or None
        else:
            e.status, e.quote_note = "declined", body.note.strip()
        db.commit()
        log_action(db, user, "supplier_enquiry", f"{s.name}: enquiry {e.number} → {e.status}")
        return enquiry_out(e)

    # ---------- complaints ----------
    def complaint_out(c: StoreComplaint) -> dict:
        return {"id": c.id, "store": c.store.slug, "store_name": c.store.name, "customer": c.user.name,
                "contact": c.user.phone or c.user.email, "subject": c.subject, "message": c.message, "status": c.status,
                "reply": c.reply, "date": c.created_at.date().isoformat()}

    @router.post("/stores/{slug}/complaints", status_code=201)
    def complain(slug: str, body: ComplaintIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
        s = db.query(SupplierStore).filter_by(slug=slug).first()
        if not s:
            raise HTTPException(404, "Store not found")
        c = StoreComplaint(store_id=s.id, user_id=user.id, subject=body.subject.strip(), message=body.message.strip())
        db.add(c)
        db.commit()
        db.refresh(c)
        return complaint_out(c)

    @router.get("/complaints")
    def customer_complaints(user: User = Depends(current_user), db: Session = Depends(get_db)):
        return [complaint_out(c) for c in db.query(StoreComplaint).filter_by(user_id=user.id).order_by(StoreComplaint.id.desc()).all()]

    @router.get("/admin/complaints")
    def admin_complaints(_: User = Depends(admin_user), db: Session = Depends(get_db)):
        return [complaint_out(c) for c in db.query(StoreComplaint).order_by(StoreComplaint.status, StoreComplaint.id.desc()).all()]

    @router.patch("/admin/complaints/{complaint_id}")
    def handle_complaint(complaint_id: int, body: ComplaintAdminIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
        c = db.get(StoreComplaint, complaint_id)
        if not c:
            raise HTTPException(404, "Complaint not found")
        c.status, c.reply = body.status, body.reply.strip()
        db.commit()
        log_action(db, admin, "complaint", f"Complaint about {c.store.name} marked {c.status}")
        return complaint_out(c)

    # ---------- documents ----------
    def document_out(d: SupplierDocument) -> dict:
        return {"id": d.id, "kind": d.kind, "number": d.number, "file": d.file, "status": d.status, "note": d.note,
                "date": d.created_at.date().isoformat()}

    @router.get("/supplier/documents")
    def my_documents(ctx=Depends(mine)):
        _, s, db = ctx
        return [document_out(d) for d in db.query(SupplierDocument).filter_by(store_id=s.id).order_by(SupplierDocument.id.desc()).all()]

    @router.post("/supplier/documents", status_code=201)
    def add_document(body: DocumentIn, ctx=Depends(mine_open)):
        user, s, db = ctx
        if body.kind not in DOCUMENT_KINDS:
            raise HTTPException(422, "Choose the kind of document")
        if not body.file.startswith(FILE_PREFIXES):
            raise HTTPException(422, "Upload a PDF, PNG, JPG or WEBP file")
        if db.query(SupplierDocument).filter_by(store_id=s.id).count() >= 12:
            raise HTTPException(409, "Remove an old document before adding another")
        d = SupplierDocument(store_id=s.id, kind=body.kind, number=body.number.strip(), file=body.file)
        db.add(d)
        db.commit()
        log_action(db, user, "supplier_document", f"{s.name} uploaded a document ({body.kind})")
        return document_out(d)

    @router.delete("/supplier/documents/{doc_id}", status_code=204)
    def remove_document(doc_id: int, ctx=Depends(mine_open)):
        _, s, db = ctx
        d = db.query(SupplierDocument).filter_by(id=doc_id, store_id=s.id).first()
        if not d:
            raise HTTPException(404, "Document not found")
        db.delete(d)
        db.commit()
        if not db.query(SupplierDocument).filter_by(store_id=s.id, status="verified").first():
            s.verified = False
            db.commit()

    @router.get("/admin/suppliers/{slug}/documents")
    def admin_documents(slug: str, _: User = Depends(admin_user), db: Session = Depends(get_db)):
        s = db.query(SupplierStore).filter_by(slug=slug).first()
        if not s:
            raise HTTPException(404, "Store not found")
        return [document_out(d) for d in db.query(SupplierDocument).filter_by(store_id=s.id).order_by(SupplierDocument.id.desc()).all()]

    @router.patch("/admin/documents/{doc_id}")
    def admin_check_document(doc_id: int, body: DocumentAdminIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
        d = db.get(SupplierDocument, doc_id)
        if not d:
            raise HTTPException(404, "Document not found")
        d.status, d.note = body.status, body.note.strip()
        db.commit()
        s = db.get(SupplierStore, d.store_id)
        if s.verified and not db.query(SupplierDocument).filter_by(store_id=s.id, status="verified").first():
            s.verified = False
            db.commit()
        log_action(db, admin, "document_check", f"{s.name}: {d.kind} marked {d.status}")
        return document_out(d)

    # ---------- supplier rentals (equipment providers) ----------
    def equipment_store(ctx=Depends(mine_open)):
        if store_type(ctx[1]) != "equipment":
            raise HTTPException(403, "Rentals are for equipment providers")
        return ctx

    def rental_fields(body: SupplierRentalIn) -> dict:
        images = [i.strip() for i in body.images if i.strip()]
        if any(not i.startswith(IMAGE_PREFIXES) or len(i) > MAX_IMAGE for i in images):
            raise HTTPException(422, "Images must be PNG, JPG, WEBP or GIF files, or https links")
        return {"name": body.name.strip(), "icon": body.icon, "rate": body.rate, "deposit": body.deposit, "units": body.units,
                "description": body.description.strip(), "details": body.details.strip(), "images": images,
                "specs": [x[:2] for x in body.specs if len(x) >= 2 and x[0].strip()], "active": body.active}

    def own_rental(slug: str, s: SupplierStore, db: Session) -> RentalItem:
        r = db.query(RentalItem).filter_by(slug=slug, store_id=s.id).first()
        if not r:
            raise HTTPException(404, "Equipment not found in your store")
        return r

    @router.get("/supplier/rentals")
    def my_rentals(ctx=Depends(mine)):
        _, s, db = ctx
        return [rental_out(r) for r in db.query(RentalItem).filter_by(store_id=s.id).order_by(RentalItem.id).all()]

    @router.post("/supplier/rentals", status_code=201)
    def add_rental(body: SupplierRentalIn, ctx=Depends(equipment_store)):
        user, s, db = ctx
        fields = rental_fields(body)
        base = slugify(fields["name"])[:70]
        slug, n = base, 2
        while db.query(RentalItem).filter_by(slug=slug).first():
            slug, n = f"{base}-{n}", n + 1
        r = RentalItem(slug=slug, store_id=s.id, **fields)
        db.add(r)
        db.commit()
        log_action(db, user, "supplier_rental", f"{s.name} listed {r.name} for rent")
        return rental_out(r)

    @router.put("/supplier/rentals/{slug}")
    def edit_rental(slug: str, body: SupplierRentalIn, ctx=Depends(equipment_store)):
        _, s, db = ctx
        r = own_rental(slug, s, db)
        for k, v in rental_fields(body).items():
            setattr(r, k, v)
        db.commit()
        return rental_out(r)

    @router.delete("/supplier/rentals/{slug}", status_code=204)
    def delete_rental(slug: str, ctx=Depends(equipment_store)):
        _, s, db = ctx
        r = own_rental(slug, s, db)
        if db.query(RentalBooking).filter_by(item_id=r.id).first():
            raise HTTPException(409, "This equipment has bookings. Turn it off instead of deleting it.")
        db.delete(r)
        db.commit()

    @router.get("/supplier/rental-bookings")
    def my_bookings(ctx=Depends(mine)):
        _, s, db = ctx
        rows = (db.query(RentalBooking).join(RentalItem, RentalItem.id == RentalBooking.item_id)
                .filter(RentalItem.store_id == s.id).order_by(RentalBooking.id.desc()).all())
        return [{**booking_out(b), "next": list(NEXT_BOOKING_STATUS.get(b.status, ()))} for b in rows]

    @router.patch("/supplier/rental-bookings/{number}")
    def booking_action(number: str, body: StatusOnlyIn, ctx=Depends(mine_open)):
        user, s, db = ctx
        b = db.query(RentalBooking).filter_by(number=number).first()
        if not b or b.item.store_id != s.id:
            raise HTTPException(404, "Booking not found in your store")
        if body.status not in NEXT_BOOKING_STATUS.get(b.status, ()):
            raise HTTPException(409, f"A {b.status} booking cannot be marked {body.status}")
        b.status = body.status
        db.commit()
        log_action(db, user, "supplier_booking", f"{s.name}: booking {number} → {body.status}")
        return {**booking_out(b), "next": list(NEXT_BOOKING_STATUS.get(b.status, ()))}

    @router.get("/rentals/{slug}/availability")
    def availability(slug: str, month: str | None = None, db: Session = Depends(get_db)):
        """How many units are taken on each day of a month."""
        r = db.query(RentalItem).filter_by(slug=slug, active=True).first()
        if not r:
            raise HTTPException(404, "Equipment not found")
        try:
            first = date.fromisoformat(f"{month}-01") if month else datetime.now(timezone.utc).date().replace(day=1)
        except ValueError:
            raise HTTPException(422, "Month must look like 2026-12")
        last = first.replace(day=calendar.monthrange(first.year, first.month)[1])
        bookings = db.query(RentalBooking).filter(RentalBooking.item_id == r.id, RentalBooking.status.in_(BLOCKING),
                                                  RentalBooking.start_date <= last.isoformat(), RentalBooking.end_date >= first.isoformat()).all()
        days = {}
        for n in range((last - first).days + 1):
            day = (first + timedelta(days=n)).isoformat()
            days[day] = sum(b.start_date <= day <= b.end_date for b in bookings)
        return {"month": first.isoformat()[:7], "units": r.units, "days": days}

    # ---------- admin: regulated listings and supplier orders ----------
    @router.get("/admin/product-approvals")
    def pending_products(_: User = Depends(admin_user)):
        return [p for p in catalog["products"] if p.get("approval") == "pending"]

    @router.patch("/admin/product-approvals/{slug}")
    def decide_product(slug: str, body: ApprovalIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
        p = next((x for x in catalog["products"] if x["slug"] == slug and x.get("approval")), None)
        if not p:
            raise HTTPException(404, "No approval request for this product")
        if not body.approve and not body.note.strip():
            raise HTTPException(422, "Say why the listing is rejected")
        p["approval"] = "approved" if body.approve else "rejected"
        p["approvalNote"] = "" if body.approve else body.note.strip()
        s = db.query(SupplierStore).filter_by(slug=p.get("store")).first()
        if s:
            sync_store_products(catalog, s, s.user.role)
        save_catalog()
        log_action(db, admin, "product_approval", f"{'Approved' if body.approve else 'Rejected'} listing \"{p['name']}\"")
        return p

    @router.get("/admin/supplier-orders")
    def admin_supplier_orders(_: User = Depends(admin_user), db: Session = Depends(get_db)):
        return [{**order_row(o), "store_name": o.store.name} for o in db.query(SupplierOrder).order_by(SupplierOrder.id.desc()).limit(300).all()]

    return router
