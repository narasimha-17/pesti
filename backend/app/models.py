from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String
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
