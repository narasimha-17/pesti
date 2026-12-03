from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str | None] = mapped_column(String(200), unique=True, index=True, nullable=True)
    phone: Mapped[str | None] = mapped_column(String(15), unique=True, index=True, nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(100), nullable=True)
    role: Mapped[str] = mapped_column(String(20), default="customer")  # customer | admin
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)  # male | female | other — drives the avatar shown
    address: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    orders: Mapped[list["Order"]] = relationship(back_populates="user")


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="placed")
    total: Mapped[int] = mapped_column(Integer)
    items: Mapped[list] = mapped_column(JSON, default=list)
    address: Mapped[dict] = mapped_column(JSON, default=dict)
    payment: Mapped[str | None] = mapped_column(String(30), nullable=True)  # label chosen at checkout, e.g. UPI
    delivery: Mapped[str | None] = mapped_column(String(20), nullable=True)  # standard | express
    coupon: Mapped[str | None] = mapped_column(String(30), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    user: Mapped[User] = relationship(back_populates="orders")


class Coupon(Base):
    __tablename__ = "coupons"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    kind: Mapped[str] = mapped_column(String(10), default="percent")  # percent | flat
    value: Mapped[int] = mapped_column(Integer)
    min_order: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(default=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class VisitRequest(Base):
    """A farmer asking the admin/agronomist to visit their crop site in person."""
    __tablename__ = "visit_requests"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15))
    crop: Mapped[str] = mapped_column(String(60))
    address: Mapped[str] = mapped_column(String(300))
    note: Mapped[str] = mapped_column(String(500), default="")
    status: Mapped[str] = mapped_column(String(20), default="new")  # new | contacted | scheduled | done
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class ActivityLog(Base):
    """Audit trail for admin actions: who did what, and when."""
    __tablename__ = "activity_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True, nullable=True)
    actor_name: Mapped[str] = mapped_column(String(120))
    action: Mapped[str] = mapped_column(String(60))  # e.g. role_change, product_create, stock_update
    detail: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, index=True)


class OrderFeedback(Base):
    """A customer's rating and comments on a delivered order (one per order)."""
    __tablename__ = "order_feedback"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), unique=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    rating: Mapped[int] = mapped_column(Integer)  # 1-5
    tags: Mapped[list] = mapped_column(JSON, default=list)
    comment: Mapped[str] = mapped_column(String(1000), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class RentalItem(Base):
    """A piece of farm equipment that can be rented by the day."""
    __tablename__ = "rental_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    icon: Mapped[str] = mapped_column(String(20), default="tractor")
    unit: Mapped[str] = mapped_column(String(10), default="day")
    rate: Mapped[int] = mapped_column(Integer)  # rent per unit
    deposit: Mapped[int] = mapped_column(Integer, default=0)  # refundable
    units: Mapped[int] = mapped_column(Integer, default=1)  # how many of this item we own
    active: Mapped[bool] = mapped_column(default=True)  # hidden from the public page when off
    rating: Mapped[float] = mapped_column(Float, default=0)
    reviews: Mapped[int] = mapped_column(Integer, default=0)
    images: Mapped[list] = mapped_column(JSON, default=list)
    description: Mapped[str] = mapped_column(String(400), default="")
    details: Mapped[str] = mapped_column(String(3000), default="")
    specs: Mapped[list] = mapped_column(JSON, default=list)  # [[label, value], ...]
    people: Mapped[list] = mapped_column(JSON, default=list)  # sample reviews [[name, stars, text], ...]
    store_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)  # set when a supplier owns this listing
    store: Mapped["SupplierStore | None"] = relationship(primaryjoin="foreign(RentalItem.store_id) == SupplierStore.id", viewonly=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class RentalBooking(Base):
    """A customer's request to rent an item for a date range. Admin moves it through the statuses."""
    __tablename__ = "rental_bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("rental_items.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    start_date: Mapped[str] = mapped_column(String(10))  # YYYY-MM-DD
    end_date: Mapped[str] = mapped_column(String(10))
    days: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15))
    pincode: Mapped[str] = mapped_column(String(6))
    rent: Mapped[int] = mapped_column(Integer)
    deposit: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="requested")  # requested | confirmed | active | returned | cancelled
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    item: Mapped[RentalItem] = relationship()
    user: Mapped[User] = relationship()


class BuyerProfile(Base):
    """A business that buys produce directly from farmers. An admin verifies it (the 'verified' badge)."""
    __tablename__ = "buyer_profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, index=True)
    business_name: Mapped[str] = mapped_column(String(140))
    buyer_type: Mapped[str] = mapped_column(String(20))  # wholesale | retailer | horeca | processor | exporter
    district: Mapped[str] = mapped_column(String(100))
    state: Mapped[str] = mapped_column(String(100))
    about: Mapped[str] = mapped_column(String(400), default="")
    buys: Mapped[list] = mapped_column(JSON, default=list)  # crops this buyer is looking for
    verified: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    user: Mapped[User] = relationship()


class ProduceListing(Base):
    """Produce a farmer has for sale."""
    __tablename__ = "produce_listings"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    crop: Mapped[str] = mapped_column(String(60), index=True)
    variety: Mapped[str] = mapped_column(String(80), default="")
    grade: Mapped[str] = mapped_column(String(10), default="A")
    quantity: Mapped[int] = mapped_column(Integer)  # still available, in `unit`
    unit: Mapped[str] = mapped_column(String(10), default="quintal")  # kg | quintal | tonne
    price: Mapped[int] = mapped_column(Integer)  # asking price per unit (INR)
    min_order: Mapped[int] = mapped_column(Integer, default=1)
    district: Mapped[str] = mapped_column(String(100))
    state: Mapped[str] = mapped_column(String(100))
    available_from: Mapped[str | None] = mapped_column(String(10), nullable=True)  # YYYY-MM-DD
    organic: Mapped[bool] = mapped_column(default=False)
    description: Mapped[str] = mapped_column(String(400), default="")
    status: Mapped[str] = mapped_column(String(12), default="active")  # active | paused | sold | removed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    farmer: Mapped[User] = relationship()


class MarketOffer(Base):
    """A buyer's offer on a listing. Contact details are shared only once the farmer accepts."""
    __tablename__ = "market_offers"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("produce_listings.id"), index=True)
    buyer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    quantity: Mapped[int] = mapped_column(Integer)
    price: Mapped[int] = mapped_column(Integer)  # offered price per unit
    message: Mapped[str] = mapped_column(String(400), default="")
    reply: Mapped[str] = mapped_column(String(400), default="")
    status: Mapped[str] = mapped_column(String(12), default="pending")  # pending | accepted | rejected | withdrawn
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    listing: Mapped[ProduceListing] = relationship()
    buyer: Mapped[User] = relationship()


class SupplierStore(Base):
    """A supplier's storefront. One per supplier account; the admin can suspend it."""
    __tablename__ = "supplier_stores"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, index=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    about: Mapped[str] = mapped_column(String(600), default="")
    district: Mapped[str] = mapped_column(String(100))
    state: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(15))
    licence: Mapped[str] = mapped_column(String(60), default="")
    active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    # Everything below is nullable so databases made before these columns existed keep working.
    store_type: Mapped[str | None] = mapped_column(String(12), nullable=True)  # shop (default) | nursery | equipment
    tagline: Mapped[str | None] = mapped_column(String(120), nullable=True)
    logo: Mapped[str | None] = mapped_column(String, nullable=True)  # data URL, https link or /img path
    banner: Mapped[str | None] = mapped_column(String, nullable=True)
    support_hours: Mapped[str | None] = mapped_column(String(120), nullable=True)
    return_policy: Mapped[str | None] = mapped_column(String(600), nullable=True)
    delivery_info: Mapped[str | None] = mapped_column(String(600), nullable=True)
    delivery_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str | None] = mapped_column(String(10), nullable=True)  # pending | approved (default) | rejected
    review_note: Mapped[str | None] = mapped_column(String(400), nullable=True)  # why an application was rejected
    verified: Mapped[bool | None] = mapped_column(nullable=True)  # set by an admin after checking documents
    featured: Mapped[bool | None] = mapped_column(nullable=True)
    commission_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    demo: Mapped[bool | None] = mapped_column(nullable=True)  # seeded sample store, labelled as such
    # A nursery the admin has confirmed as government accredited (see schemes.py).
    gov_authority: Mapped[str | None] = mapped_column(String(120), nullable=True)
    gov_ref: Mapped[str | None] = mapped_column(String(80), nullable=True)
    gov_valid_until: Mapped[str | None] = mapped_column(String(10), nullable=True)
    user: Mapped[User] = relationship()


class SupplierDocument(Base):
    """A business document or licence a supplier uploads for the admin to check."""
    __tablename__ = "supplier_documents"
    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("supplier_stores.id"), index=True)
    kind: Mapped[str] = mapped_column(String(30))
    number: Mapped[str] = mapped_column(String(60), default="")
    file: Mapped[str] = mapped_column(String)  # data URL
    status: Mapped[str] = mapped_column(String(10), default="pending")  # pending | verified | rejected
    note: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class StoreFollower(Base):
    __tablename__ = "store_followers"
    __table_args__ = (UniqueConstraint("store_id", "user_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("supplier_stores.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)


class StoreReview(Base):
    """A verified buyer's rating of a store (product_slug empty) or of one of its products."""
    __tablename__ = "store_reviews"
    __table_args__ = (UniqueConstraint("store_id", "user_id", "product_slug"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("supplier_stores.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_slug: Mapped[str] = mapped_column(String(180), default="", index=True)
    rating: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str] = mapped_column(String(800), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    user: Mapped[User] = relationship()


class SupplierOrder(Base):
    """The part of a customer's order that one supplier has to fulfil."""
    __tablename__ = "supplier_orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("supplier_stores.id"), index=True)
    items: Mapped[list] = mapped_column(JSON, default=list)  # [{slug, variantId, name, pack, qty, price}]
    subtotal: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(10), default="new")  # new | accepted | rejected | shipped | delivered | cancelled
    note: Mapped[str] = mapped_column(String(300), default="")
    commission_pct: Mapped[float] = mapped_column(Float, default=0)  # fixed when the order is placed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    order: Mapped[Order] = relationship()
    store: Mapped[SupplierStore] = relationship()


class BulkEnquiry(Base):
    """A request for a quotation on larger quantities."""
    __tablename__ = "bulk_enquiries"
    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("supplier_stores.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    items: Mapped[list] = mapped_column(JSON, default=list)  # [{slug, name, pack, qty}]
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15))
    location: Mapped[str] = mapped_column(String(200))
    pincode: Mapped[str] = mapped_column(String(6))
    note: Mapped[str] = mapped_column(String(600), default="")
    status: Mapped[str] = mapped_column(String(10), default="open")  # open | quoted | accepted | declined | cancelled
    quote_amount: Mapped[int | None] = mapped_column(Integer, nullable=True)
    quote_note: Mapped[str] = mapped_column(String(600), default="")
    valid_until: Mapped[str | None] = mapped_column(String(10), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    store: Mapped[SupplierStore] = relationship()


class StoreComplaint(Base):
    """A customer's complaint about a supplier, handled by the admin."""
    __tablename__ = "store_complaints"
    id: Mapped[int] = mapped_column(primary_key=True)
    store_id: Mapped[int] = mapped_column(ForeignKey("supplier_stores.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    subject: Mapped[str] = mapped_column(String(120))
    message: Mapped[str] = mapped_column(String(1000))
    status: Mapped[str] = mapped_column(String(10), default="open")  # open | resolved
    reply: Mapped[str] = mapped_column(String(600), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    store: Mapped[SupplierStore] = relationship()
    user: Mapped[User] = relationship()


class Scheme(Base):
    """A government horticulture programme or subsidy, with the official page it was taken from."""
    __tablename__ = "schemes"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    department: Mapped[str] = mapped_column(String(160))
    state: Mapped[str] = mapped_column(String(100), default="")  # empty = all India
    category: Mapped[str] = mapped_column(String(20))
    benefit: Mapped[str] = mapped_column(String(1200))
    eligibility: Mapped[str] = mapped_column(String(1200), default="")
    how_to_apply: Mapped[str] = mapped_column(String(1200), default="")
    source_label: Mapped[str] = mapped_column(String(200))
    source_url: Mapped[str] = mapped_column(String(400))
    checked_on: Mapped[str] = mapped_column(String(10))  # when the details were last compared with the source
    published: Mapped[bool] = mapped_column(default=True)
