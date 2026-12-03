"""Supplier storefronts: each supplier account has one store and manages only that store's profile and products.

Products stay in the shared catalogue, tagged with `store` (slug) and `storeName`, so search, cart and the AI keep
working unchanged. A product is flagged `hidden` (left out of everything customers see) while its store is not live,
or while a regulated listing is waiting for the admin's approval. Orders, enquiries, reviews and the rest of the
marketplace live in marketplace.py.
"""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from .db import get_db
from .models import (BulkEnquiry, RentalItem, StoreComplaint, StoreFollower, StoreReview, SupplierDocument, SupplierOrder,
                     SupplierStore, User)
from .security import admin_user, current_user, optional_user, supplier_user

REGULATED = ("insecticides", "fungicides", "herbicides", "crop-protection")
STORE_TYPES = ("shop", "nursery", "equipment")
# What each kind of supplier may list. A shop sells everything except live plants.
TYPE_CATEGORIES = {
    "nursery": {"nursery-plants", "seeds", "fertilizers", "bio-pesticides", "accessories"},
    "equipment": {"farm-equipment", "sprayers", "accessories"},
}
PLANT_TYPES = ("fruit", "vegetable", "flowering", "indoor")
IMAGE_PREFIXES = ("data:image/png;base64,", "data:image/jpeg;base64,", "data:image/webp;base64,", "data:image/gif;base64,", "https://", "/img/")
MAX_IMAGE = 2_900_000  # about a 2 MB file as a data URL
DEFAULT_TEXT = {
    "dosage": "Refer to the product label. Do not exceed the label dose.",
    "application": "Follow the instructions printed on the pack.",
    "precautions": "Read the label before use. Keep away from children, food and water sources.",
    "storage": "Store in the original container in a cool, dry place.",
}
PLANT_TEXT = {
    "dosage": "Not applicable for live plants.",
    "application": "Plant in well-drained soil and water after planting.",
    "precautions": "Handle the root ball gently and avoid planting in the afternoon heat.",
    "storage": "Keep in shade and water lightly until planted.",
}
# A change to any of these sends a regulated product back to the admin. Price and stock changes do not.
REVIEWED_FIELDS = ("name", "brand", "category", "activeIngredient", "formulation", "description", "dosage", "application", "precautions", "image")


def visible(catalog: dict) -> list[dict]:
    """The products customers are allowed to see."""
    return [p for p in catalog["products"] if not p.get("hidden")]


def is_live(store: SupplierStore, owner_role: str | None = None) -> bool:
    """Is the store open to the public? Stores made before approvals existed (status empty) count as approved."""
    return bool(store.active and (owner_role or store.user.role) == "supplier" and (store.status or "approved") == "approved")


def store_type(store: SupplierStore) -> str:
    return store.store_type or "shop"


def category_allowed(kind: str, category: str) -> bool:
    return category in TYPE_CATEGORIES[kind] if kind in TYPE_CATEGORIES else category != "nursery-plants"


def sync_store_products(catalog: dict, store: SupplierStore, owner_role: str) -> None:
    """Copy the store's current name, licence and visibility onto its products. The caller saves the catalogue."""
    live = is_live(store, owner_role)
    for p in catalog["products"]:
        if p.get("store") == store.slug:
            p["storeName"] = store.name
            p["hidden"] = not live or p.get("approval") in ("pending", "rejected")
            if p["category"] in REGULATED and store.licence:
                p["licence"] = store.licence


def public_store(s: SupplierStore) -> dict:
    return {"slug": s.slug, "name": s.name, "about": s.about, "district": s.district, "state": s.state, "phone": s.phone,
            "licence": s.licence, "created_at": s.created_at.isoformat(), "type": store_type(s), "tagline": s.tagline or "",
            "logo": s.logo or "", "banner": s.banner or "", "support_hours": s.support_hours or "", "return_policy": s.return_policy or "",
            "delivery_info": s.delivery_info or "", "delivery_days": s.delivery_days, "verified": bool(s.verified),
            "featured": bool(s.featured), "demo": bool(s.demo)}


ACCREDITATION_DOC = "horticulture_accreditation"


def accreditation(s: SupplierStore, db: Session) -> dict | None:
    """The nursery's government accreditation, only while it still holds: confirmed by the admin, not expired, backed
    by a verified document, and never for a demo store."""
    if not s.gov_ref or s.demo or store_type(s) != "nursery":
        return None
    if s.gov_valid_until and s.gov_valid_until < date.today().isoformat():
        return None
    if not db.query(SupplierDocument).filter_by(store_id=s.id, kind=ACCREDITATION_DOC, status="verified").first():
        return None
    return {"authority": s.gov_authority or "", "ref": s.gov_ref, "valid_until": s.gov_valid_until or ""}


def store_out(s: SupplierStore) -> dict:
    """What the owner and the admin see: the public profile plus its standing."""
    return {**public_store(s), "gov_authority": s.gov_authority or "", "gov_ref": s.gov_ref or "",
            "gov_valid_until": s.gov_valid_until or "", "active": s.active, "status": s.status or "approved", "review_note": s.review_note or "",
            "commission_pct": s.commission_pct or 0}


def sold_units(db: Session, store_id: int | None = None) -> dict[str, int]:
    """Units delivered per product slug, from real orders."""
    q = db.query(SupplierOrder).filter(SupplierOrder.status == "delivered")
    if store_id is not None:
        q = q.filter(SupplierOrder.store_id == store_id)
    sold: dict[str, int] = {}
    for order in q.all():
        for it in order.items or []:
            sold[it["slug"]] = sold.get(it["slug"], 0) + int(it.get("qty", 0))
    return sold


def decorate(products: list[dict], db: Session) -> list[dict]:
    """Supplier products show only real ratings and sales, never the numbers typed into the catalogue file."""
    slugs = [p["slug"] for p in products if p.get("store")]
    if not slugs:
        return products
    rows = (db.query(StoreReview.product_slug, func.avg(StoreReview.rating), func.count(StoreReview.id))
            .filter(StoreReview.product_slug.in_(slugs)).group_by(StoreReview.product_slug).all())
    ratings = {slug: (round(float(avg), 1), n) for slug, avg, n in rows}
    sold = sold_units(db)
    out = []
    for p in products:
        if p.get("store"):
            rating, n = ratings.get(p["slug"], (0, 0))
            p = {**p, "rating": rating, "reviews": n, "sold": sold.get(p["slug"], 0)}
        out.append(p)
    return out


def store_stats(s: SupplierStore, db: Session) -> dict:
    avg, n = db.query(func.avg(StoreReview.rating), func.count(StoreReview.id)).filter(StoreReview.store_id == s.id).one()
    return {"rating": round(float(avg), 1) if n else 0, "reviews": n,
            "followers": db.query(StoreFollower).filter_by(store_id=s.id).count(),
            "orders_delivered": db.query(SupplierOrder).filter_by(store_id=s.id, status="delivered").count()}


class StoreIn(BaseModel):
    name: str = Field(min_length=3, max_length=80)
    about: str = Field(default="", max_length=600)
    district: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    phone: str = Field(pattern=r"^[6-9]\d{9}$")
    licence: str = Field(default="", max_length=60)
    # Optional extras: only the ones sent are changed.
    store_type: str | None = None
    tagline: str | None = Field(default=None, max_length=120)
    logo: str | None = Field(default=None, max_length=MAX_IMAGE)
    banner: str | None = Field(default=None, max_length=MAX_IMAGE)
    support_hours: str | None = Field(default=None, max_length=120)
    return_policy: str | None = Field(default=None, max_length=600)
    delivery_info: str | None = Field(default=None, max_length=600)
    delivery_days: int | None = Field(default=None, ge=1, le=60)


class VariantIn(BaseModel):
    id: int | None = None  # keep the id of an existing pack so customers' carts still point at it
    sku: str = Field(default="", max_length=40)
    pack: str = Field(min_length=1, max_length=30)
    price: int = Field(gt=0, le=10_000_000)
    mrp: int = Field(gt=0, le=10_000_000)
    stock: int = Field(ge=0, le=1_000_000)


class ProductIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    category: str
    brand: str = Field(min_length=1, max_length=80)
    productType: str = Field(default="", max_length=60)
    formulation: str = Field(default="", max_length=60)
    activeIngredient: str = Field(default="", max_length=200)
    crops: list[str] = Field(default=[], max_length=30)
    pests: list[str] = Field(default=[], max_length=30)
    description: str = Field(default="", max_length=2000)
    dosage: str = Field(default="", max_length=1000)
    application: str = Field(default="", max_length=1000)
    precautions: str = Field(default="", max_length=1000)
    storage: str = Field(default="", max_length=1000)
    image: str = Field(default="", max_length=MAX_IMAGE)
    organic: bool = False
    plantType: str = ""
    plantAge: str = Field(default="", max_length=40)
    variants: list[VariantIn] = Field(min_length=1, max_length=10)


class StockIn(BaseModel):
    stock: int = Field(ge=0, le=1_000_000)


class StoreAdminIn(BaseModel):
    active: bool | None = None
    status: str | None = Field(default=None, pattern="^(approved|rejected|pending)$")
    note: str = Field(default="", max_length=400)
    verified: bool | None = None
    featured: bool | None = None
    commission_pct: float | None = Field(default=None, ge=0, le=50)
    gov_authority: str | None = Field(default=None, max_length=120)
    gov_ref: str | None = Field(default=None, max_length=80)  # empty string removes the accreditation
    gov_valid_until: str | None = Field(default=None, pattern=r"^(\d{4}-\d{2}-\d{2})?$")


def build_router(catalog: dict, save_catalog, slugify, log_action, rental_out) -> APIRouter:
    router = APIRouter(prefix="/api", tags=["supplier"])

    def own_products(slug: str) -> list[dict]:
        return [p for p in catalog["products"] if p.get("store") == slug]

    def public_products(slug: str) -> list[dict]:
        return [p for p in own_products(slug) if not p.get("hidden")]

    def my_store(user: User, db: Session) -> SupplierStore | None:
        return db.query(SupplierStore).filter_by(user_id=user.id).first()

    def writable_store(user: User = Depends(supplier_user), db: Session = Depends(get_db)) -> tuple[User, SupplierStore, Session]:
        store = my_store(user, db)
        if not store:
            raise HTTPException(400, "Set up your store first")
        if not store.active:
            raise HTTPException(403, "Your store is suspended. Please contact the admin.")
        return user, store, db

    def own_product(store: SupplierStore, slug: str) -> dict:
        for p in own_products(store.slug):
            if p["slug"] == slug:
                return p
        raise HTTPException(404, "Product not found in your store")

    def product_fields(body: ProductIn, store: SupplierStore, product_id: int, existing: dict | None) -> dict:
        """Validate a supplier's form and turn it into catalogue fields."""
        if body.category not in {c["slug"] for c in catalog["categories"]}:
            raise HTTPException(422, "Choose a valid category")
        if not category_allowed(store_type(store), body.category):
            raise HTTPException(422, f"A {store_type(store)} store cannot list products in this category")
        if body.category == "nursery-plants" and body.plantType not in PLANT_TYPES:
            raise HTTPException(422, "Choose the type of plant")
        if body.category in REGULATED and not store.licence:
            raise HTTPException(422, "Add your dealer licence number in Store profile before listing crop-protection products")
        crop_slugs, pest_ids = {c["slug"] for c in catalog["crops"]}, {x["id"] for x in catalog["pests"]}
        if not set(body.crops) <= crop_slugs or not set(body.pests) <= pest_ids:
            raise HTTPException(422, "Unknown crop or pest selected")
        if body.image and not body.image.startswith(IMAGE_PREFIXES):
            raise HTTPException(422, "The image must be a PNG, JPG, WEBP or GIF file, or an https link")

        others = [p for p in catalog["products"] if p is not existing]
        taken = {v["sku"].lower() for p in others for v in p["variants"]}
        keep = {v["id"] for v in existing["variants"]} if existing else set()
        next_vid = max((v["id"] for p in catalog["products"] for v in p["variants"]), default=0)
        typed = {v.sku.strip().lower() for v in body.variants if v.sku.strip()}
        n, variants = 0, []
        for v in body.variants:
            if v.mrp < v.price:
                raise HTTPException(422, f"{v.pack}: MRP cannot be lower than the selling price")
            sku = v.sku.strip()
            while not sku:  # blank: take the next number no pack in the store is using
                n += 1
                candidate = f"SUP-{product_id:04d}-{n}"
                if candidate.lower() not in taken | typed:
                    sku = candidate
            if sku.lower() in taken:
                raise HTTPException(409, f"SKU {sku} is already in use")
            taken.add(sku.lower())
            if v.id in keep:
                vid = v.id
                keep.discard(vid)
            else:
                next_vid += 1
                vid = next_vid
            variants.append({"id": vid, "sku": sku, "pack": v.pack.strip(), "price": v.price, "mrp": v.mrp, "stock": v.stock})

        data = body.model_dump(exclude={"variants"})
        defaults = PLANT_TEXT if body.category == "nursery-plants" else DEFAULT_TEXT
        data.update({k: data[k].strip() or default for k, default in defaults.items()})
        data["name"], data["brand"] = body.name.strip(), body.brand.strip()
        data["description"] = body.description.strip() or f"{data['name']} by {data['brand']}, sold by {store.name}."
        if body.category != "nursery-plants":
            data["plantType"], data["plantAge"] = "", ""
        regulated = body.category in REGULATED
        data.update(variants=variants, regulated=regulated, licence=(store.licence or None) if regulated else None,
                    manufacturer=data["brand"], store=store.slug, storeName=store.name)
        return data

    def set_review_state(product: dict, store: SupplierStore, owner: User, needs_review: bool) -> None:
        if not product["regulated"]:
            product.pop("approval", None)
            product.pop("approvalNote", None)
        elif needs_review:
            product["approval"] = "pending"
            product.pop("approvalNote", None)
        product["hidden"] = not is_live(store, owner.role) or product.get("approval") in ("pending", "rejected")

    # ---------- public storefronts ----------
    def live_store(slug: str, db: Session) -> SupplierStore:
        s = db.query(SupplierStore).filter_by(slug=slug).first()
        if not s or not is_live(s):
            raise HTTPException(404, "Store not found")
        return s

    def store_rentals(s: SupplierStore, db: Session) -> list[dict]:
        return [rental_out(r) for r in db.query(RentalItem).filter_by(store_id=s.id, active=True).order_by(RentalItem.id).all()]

    @router.get("/stores")
    def stores(db: Session = Depends(get_db)):
        rows = [s for s in db.query(SupplierStore).order_by(SupplierStore.name).all() if is_live(s)]
        rows.sort(key=lambda s: not s.featured)
        return [{**public_store(s), "accreditation": accreditation(s, db), **store_stats(s, db), "products": len(public_products(s.slug)),
                 "rentals": db.query(RentalItem).filter_by(store_id=s.id, active=True).count()} for s in rows]

    @router.get("/stores/{slug}")
    def storefront(slug: str, user: User | None = Depends(optional_user), db: Session = Depends(get_db)):
        s = live_store(slug, db)
        return {"store": {**public_store(s), "accreditation": accreditation(s, db)}, "products": decorate(public_products(s.slug), db), "rentals": store_rentals(s, db),
                "stats": store_stats(s, db),
                "following": bool(user and db.query(StoreFollower).filter_by(store_id=s.id, user_id=user.id).first())}

    # ---------- becoming a supplier ----------
    @router.post("/supplier/apply", status_code=201)
    def apply(body: StoreIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
        """A customer applies to sell. They get the supplier panel at once; the store stays private until approved."""
        if user.role != "customer":
            raise HTTPException(409, "Only a customer account can apply to become a supplier")
        user.role = "supplier"
        result = upsert_store(body, user, db)
        log_action(db, user, "supplier_apply", f"{user.name} applied to sell as \"{result['store']['name']}\"")
        return {**result, "role": user.role}

    def upsert_store(body: StoreIn, user: User, db: Session) -> dict:
        data = {k: v.strip() if isinstance(v, str) else v for k, v in body.model_dump(exclude_unset=True).items()}
        data.setdefault("about", "")
        data.setdefault("licence", "")
        s = my_store(user, db)
        if s and not s.active:
            raise HTTPException(403, "Your store is suspended. Please contact the admin.")
        for key in ("logo", "banner"):
            if data.get(key) and not data[key].startswith(IMAGE_PREFIXES):
                raise HTTPException(422, f"The {key} must be a PNG, JPG, WEBP or GIF file, or an https link")
        kind = data.get("store_type")
        if kind is None:
            data.pop("store_type", None)
        elif kind not in STORE_TYPES:
            raise HTTPException(422, "Choose shop, nursery or equipment provider")
        elif s and kind != store_type(s):
            if any(not category_allowed(kind, p["category"]) for p in own_products(s.slug)):
                raise HTTPException(409, "Remove the products that don't fit the new store type first")
            if kind != "equipment" and db.query(RentalItem).filter_by(store_id=s.id).first():
                raise HTTPException(409, "Remove your rental listings before changing the store type")
        clash = db.query(SupplierStore).filter(func.lower(SupplierStore.name) == data["name"].lower(), SupplierStore.user_id != user.id).first()
        if clash:
            raise HTTPException(409, "Another store already uses this name")
        if not s:
            # The web address never changes afterwards, and must not pick up another store's old products.
            used = {x.slug for x in db.query(SupplierStore).all()} | {p.get("store") for p in catalog["products"]}
            slug = base = slugify(data["name"])
            n = 1
            while slug in used:
                n += 1
                slug = f"{base}-{n}"
            s = SupplierStore(user_id=user.id, slug=slug, active=True, status="pending", verified=False, featured=False, demo=False)
            db.add(s)
        else:
            # Verification was given for a particular name and licence.
            if s.verified and (data["name"] != s.name or data["licence"] != s.licence):
                s.verified = False
            if data["name"] != s.name or data.get("store_type", store_type(s)) != store_type(s):
                s.gov_authority, s.gov_ref, s.gov_valid_until = None, None, None  # was confirmed for the old details
            if s.status == "rejected":  # saving again resubmits the application
                s.status, s.review_note = "pending", ""
        for k, v in data.items():
            setattr(s, k, v)
        db.commit()
        db.refresh(s)
        sync_store_products(catalog, s, user.role)
        save_catalog()
        return {"store": store_out(s)}

    # ---------- the supplier's own store ----------
    @router.get("/supplier/store")
    def get_store(user: User = Depends(supplier_user), db: Session = Depends(get_db)):
        s = my_store(user, db)
        return {"store": store_out(s) if s else None}

    @router.put("/supplier/store")
    def save_store(body: StoreIn, user: User = Depends(supplier_user), db: Session = Depends(get_db)):
        return upsert_store(body, user, db)

    # ---------- the supplier's own products ----------
    @router.get("/supplier/products")
    def my_products(user: User = Depends(supplier_user), db: Session = Depends(get_db)):
        s = my_store(user, db)
        return own_products(s.slug) if s else []

    @router.post("/supplier/products", status_code=201)
    def create_product(body: ProductIn, ctx=Depends(writable_store)):
        user, store, db = ctx
        pid = max((p["id"] for p in catalog["products"]), default=0) + 1
        fields = product_fields(body, store, pid, None)
        slug = base = slugify(fields["name"])
        existing = {p["slug"] for p in catalog["products"]}
        n = 1
        while slug in existing:
            n += 1
            slug = f"{base}-{n}"
        product = {"id": pid, "slug": slug, "rating": 0, "reviews": 0, "sold": 0, "featured": False, "isNew": True, "faqs": [], **fields}
        set_review_state(product, store, user, needs_review=True)
        db.query(StoreReview).filter_by(product_slug=slug).delete()  # never inherit reviews of an older product with this address
        db.commit()
        catalog["products"].append(product)
        save_catalog()
        log_action(db, user, "supplier_product_create", f"{store.name} added \"{product['name']}\"")
        return product

    @router.put("/supplier/products/{slug}")
    def update_product(slug: str, body: ProductIn, ctx=Depends(writable_store)):
        user, store, db = ctx
        p = own_product(store, slug)
        fields = product_fields(body, store, p["id"], p)
        changed = any((fields.get(k) or "") != (p.get(k) or "") for k in REVIEWED_FIELDS)
        p.update(fields)
        set_review_state(p, store, user, needs_review=changed)
        save_catalog()
        log_action(db, user, "supplier_product_update", f"{store.name} updated \"{p['name']}\"")
        return p

    @router.delete("/supplier/products/{slug}", status_code=204)
    def delete_product(slug: str, ctx=Depends(writable_store)):
        user, store, db = ctx
        p = own_product(store, slug)
        catalog["products"].remove(p)
        save_catalog()
        db.query(StoreReview).filter_by(product_slug=slug).delete()
        db.commit()
        log_action(db, user, "supplier_product_delete", f"{store.name} deleted \"{p['name']}\"")

    @router.patch("/supplier/products/{slug}/variants/{sku}/stock")
    def update_stock(slug: str, sku: str, body: StockIn, ctx=Depends(writable_store)):
        user, store, db = ctx
        p = own_product(store, slug)
        for v in p["variants"]:
            if v["sku"] == sku:
                old, v["stock"] = v["stock"], body.stock
                save_catalog()
                log_action(db, user, "supplier_stock_update", f"{store.name}: stock for {sku} changed {old} → {body.stock}")
                return p
        raise HTTPException(404, "Variant not found")

    # ---------- admin: oversee suppliers ----------
    def admin_row(u: User, s: SupplierStore | None, db: Session) -> dict:
        row = {"user_id": u.id, "name": u.name, "contact": u.email or u.phone, "role": u.role,
               "store": store_out(s) if s else None, "products": len(own_products(s.slug)) if s else 0,
               "documents": 0, "documents_pending": 0, "complaints_open": 0, "enquiries": 0, "sales": 0, "commission": 0}
        if s:
            docs = db.query(SupplierDocument).filter_by(store_id=s.id).all()
            delivered = db.query(SupplierOrder).filter_by(store_id=s.id, status="delivered").all()
            row.update(documents=len(docs), documents_pending=sum(d.status == "pending" for d in docs),
                       complaints_open=db.query(StoreComplaint).filter_by(store_id=s.id, status="open").count(),
                       enquiries=db.query(BulkEnquiry).filter_by(store_id=s.id).count(),
                       sales=sum(o.subtotal for o in delivered),
                       commission=round(sum(o.subtotal * o.commission_pct / 100 for o in delivered)))
        return row

    @router.get("/admin/suppliers")
    def admin_suppliers(_: User = Depends(admin_user), db: Session = Depends(get_db)):
        by_user = {s.user_id: s for s in db.query(SupplierStore).all()}
        users = db.query(User).filter((User.role == "supplier") | User.id.in_(list(by_user))).order_by(User.name).all()
        return [admin_row(u, by_user.get(u.id), db) for u in users]

    @router.patch("/admin/suppliers/{slug}")
    def admin_update_store(slug: str, body: StoreAdminIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
        s = db.query(SupplierStore).filter_by(slug=slug).first()
        if not s:
            raise HTTPException(404, "Store not found")
        changes = body.model_dump(exclude_unset=True, exclude={"note"})
        if body.status == "rejected" and not body.note.strip():
            raise HTTPException(422, "Say why the application is rejected so the supplier can fix it")
        if body.verified and not db.query(SupplierDocument).filter_by(store_id=s.id, status="verified").first():
            raise HTTPException(409, "Verify at least one of the supplier's documents first")
        if body.gov_ref and body.gov_ref.strip():
            if s.demo or store_type(s) != "nursery" or (s.status or "approved") != "approved":
                raise HTTPException(409, "Only an approved nursery (not a demo store) can be marked as accredited")
            if not db.query(SupplierDocument).filter_by(store_id=s.id, kind=ACCREDITATION_DOC, status="verified").first():
                raise HTTPException(409, "Verify the nursery's government accreditation document first")
            if not (body.gov_authority or "").strip():
                raise HTTPException(422, "Say which authority accredited the nursery")
        for key, value in changes.items():
            if value is not None:
                setattr(s, key, value)
        if body.status:
            s.review_note = body.note.strip() if body.status == "rejected" else ""
        db.commit()
        sync_store_products(catalog, s, s.user.role)
        save_catalog()
        log_action(db, admin, "supplier_status", f"Store \"{s.name}\": " + ", ".join(f"{k} → {v}" for k, v in changes.items()))
        return store_out(s)

    return router
