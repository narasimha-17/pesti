"""Demo data. Safe to run repeatedly."""
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from .config import settings
from .models import BuyerProfile, Coupon, MarketOffer, Order, ProduceListing, RentalBooking, RentalItem, User
from .security import hash_password

DEMO_USERS = [
    dict(name="Ramesh Reddy", email="farmer@agrimart.demo", phone="9876543210", password="Farmer@123", role="customer"),
    dict(name="Lakshmi Devi", email="lakshmi@agrimart.demo", phone="9123456780", password="Farmer@123", role="customer"),
    dict(name="Store Admin", email="admin@agrimart.demo", phone="9000000000", password="Admin@123", role="admin"),
]


def seed(db: Session) -> None:
    for u in DEMO_USERS:
        if db.query(User).filter_by(email=u["email"]).first():
            continue
        db.add(User(name=u["name"], email=u["email"], phone=u["phone"], role=u["role"], password_hash=hash_password(u["password"])))
    db.commit()
    ramesh = db.query(User).filter_by(email="farmer@agrimart.demo").one()
    if not ramesh.orders:
        now = datetime.now(timezone.utc)
        addr = {"district": "Guntur", "state": "Andhra Pradesh", "pincode": "522001"}
        db.add_all([
            Order(number="AGM-260918-001", user_id=ramesh.id, status="delivered", total=1240, created_at=now - timedelta(days=3),
                  items=[{"name": "DAP 18:46:0", "pack": "50 kg", "qty": 1, "price": 1240}], address=addr),
            Order(number="AGM-260921-007", user_id=ramesh.id, status="shipped", total=3299, created_at=now,
                  items=[{"name": "Coragen Insecticide", "pack": "150 ml", "qty": 1, "price": 2150},
                         {"name": "Neem Oil 10000 PPM", "pack": "1 L", "qty": 1, "price": 890}], address=addr),
        ])
        db.commit()
    if not db.query(Coupon).first():
        db.add_all([
            Coupon(code="KISAN10", kind="percent", value=10, min_order=500),
            Coupon(code="WELCOME100", kind="flat", value=100, min_order=999),
        ])
        db.commit()


DEMO_CUSTOMERS = [("Suresh Babu", "9848012345"), ("Anitha Rao", "9440123456"), ("Venkat Naidu", "9701234567"),
                  ("Padma Kumari", "9912345678"), ("Mahesh Goud", "9059876543"), ("Kavitha Reddy", "9666123450")]


def seed_demo_orders(db: Session) -> None:
    """~50 sample orders spread over the last two months (statuses follow order age) so charts and lists aren't empty.
    Marked by the AGM-DEMO- number prefix; set SEED_DEMO_ORDERS=false to skip."""
    if not settings.seed_demo_orders or db.query(Order).filter(Order.number.like("AGM-DEMO-%")).first():
        return
    rnd = random.Random(2026)
    now = datetime.now(timezone.utc)
    for name, phone in DEMO_CUSTOMERS:
        if not db.query(User).filter_by(phone=phone).first():
            db.add(User(name=name, phone=phone, role="customer", created_at=now - timedelta(days=rnd.randint(2, 58))))
    db.commit()
    customers = db.query(User).filter_by(role="customer").all()
    products = json.loads((Path(__file__).parent / "data" / "catalog.json").read_text(encoding="utf-8"))["products"]
    products = [p for p in products if p["category"] not in ("farm-equipment", "sprayers") and min(v["price"] for v in p["variants"]) < 3000]  # everyday inputs
    pays = ["UPI", "UPI", "Credit / Debit card", "Net banking", "Wallets", "Cash on delivery"]
    towns = [("Guntur", "Andhra Pradesh", "522001"), ("Rajamahendravaram", "Andhra Pradesh", "533101"), ("Warangal", "Telangana", "506002"),
             ("Nashik", "Maharashtra", "422001"), ("Karnal", "Haryana", "132001")]
    for i in range(52):
        age = rnd.random() * 58
        created = now - timedelta(days=age, hours=rnd.randint(0, 9))
        if age > 7:
            status = "delivered"
        elif age > 4:
            status = "shipped"
        elif age > 2:
            status = rnd.choice(["confirmed", "shipped"])
        else:
            status = rnd.choice(["placed", "placed", "confirmed"])
        if age > 1 and rnd.random() < 0.05:
            status = "cancelled"
        lines = []
        for p in rnd.sample(products, rnd.randint(1, 3)):
            v = rnd.choice(p["variants"])
            lines.append({"name": p["name"], "pack": v["pack"], "qty": rnd.randint(1, 3), "price": v["price"]})
        subtotal = sum(x["price"] * x["qty"] for x in lines)
        shipping = 0 if subtotal >= 999 else 60
        customer = rnd.choice(customers)
        d, st, pin = rnd.choice(towns)
        db.add(Order(number=f"AGM-DEMO-{i + 1:03d}", user_id=customer.id, status=status, total=subtotal + shipping, items=lines,
                     address={"name": customer.name, "phone": customer.phone, "line1": f"{rnd.randint(1, 99)}, Main Road", "district": d, "state": st, "pincode": pin},
                     payment=rnd.choice(pays), delivery="standard", created_at=created))
    db.commit()


def seed_rentals(db: Session) -> None:
    """Equipment catalogue, loaded once from app/data/rentals.json (the admin edits it from then on)."""
    if db.query(RentalItem).first():
        return
    for r in json.loads((Path(__file__).parent / "data" / "rentals.json").read_text(encoding="utf-8")):
        db.add(RentalItem(slug=r["id"], name=r["name"], icon=r.get("icon", "tractor"), unit=r.get("unit", "day"), rate=r["rate"], deposit=r.get("deposit", 0),
                          units=2, rating=r.get("rating", 0), reviews=r.get("reviews", 0), images=r.get("images", []), description=r.get("desc", ""),
                          details=r.get("details", ""), specs=r.get("specs", []), people=r.get("people", [])))
    db.commit()


def seed_demo_rentals(db: Session) -> None:
    """A handful of sample bookings (RNT-DEMO-*) so the admin Rentals page isn't empty."""
    if not settings.seed_demo_orders or db.query(RentalBooking).filter(RentalBooking.number.like("RNT-DEMO-%")).first():
        return
    items, customers = db.query(RentalItem).all(), db.query(User).filter_by(role="customer").all()
    if not items or not customers:
        return
    rnd = random.Random(7)
    today = datetime.now(timezone.utc).date()
    plan = ["requested", "requested", "confirmed", "active", "active", "returned", "returned", "returned", "cancelled"]
    for i, status in enumerate(plan):
        item, c = rnd.choice(items), rnd.choice(customers)
        start = today + timedelta(days={"requested": rnd.randint(2, 9), "confirmed": rnd.randint(1, 4), "active": -rnd.randint(0, 2)}.get(status, -rnd.randint(8, 40)))
        days = rnd.randint(1, 4)
        db.add(RentalBooking(number=f"RNT-DEMO-{i + 1:03d}", item_id=item.id, user_id=c.id, start_date=start.isoformat(), end_date=(start + timedelta(days=days - 1)).isoformat(),
                             days=days, name=c.name, phone=c.phone or "9000000001", pincode="522001", rent=item.rate * days, deposit=item.deposit, status=status,
                             created_at=datetime.now(timezone.utc) - timedelta(days=rnd.randint(0, 6))))
    db.commit()


def seed_demo_market(db: Session) -> None:
    """Sample buyers, listings and offers for the Farm-to-Market page (PL-DEMO-*, OF-DEMO-*)."""
    if not settings.seed_demo_orders or db.query(ProduceListing).filter(ProduceListing.number.like("PL-DEMO-%")).first():
        return
    by_name = {u.name: u for u in db.query(User).all()}
    buyers = [
        ("Suresh Babu", "Suresh Babu Agro Traders", "wholesale", "Guntur", "Andhra Pradesh", ["Chilli", "Turmeric", "Maize"], "Bulk buyer of chilli and spices for the Guntur mandi.", True),
        ("Anitha Rao", "Anitha Fresh Mart", "retailer", "Vijayawada", "Andhra Pradesh", ["Tomato", "Onion", "Banana"], "Fruit and vegetable retail chain with 6 stores.", True),
        ("Venkat Naidu", "Venkat Global Exports", "exporter", "Visakhapatnam", "Andhra Pradesh", ["Chilli", "Turmeric", "Groundnut"], "Exports to the Gulf and South-East Asia. Needs graded, clean lots.", True),
        ("Padma Kumari", "Padma Agro Foods Pvt Ltd", "processor", "Rajamahendravaram", "Andhra Pradesh", ["Tomato", "Chilli", "Paddy"], "Makes pastes, sauces and rice products. Buys all year.", True),
        ("Mahesh Goud", "Hotel Godavari Grand", "horeca", "Rajamahendravaram", "Andhra Pradesh", ["Tomato", "Onion", "Rice"], "Hotel and banquet kitchens. Weekly fresh-produce orders.", False),
    ]
    for name, biz, t, d, st, buys, about, verified in buyers:
        u = by_name.get(name)
        if u and not db.query(BuyerProfile).filter_by(user_id=u.id).first():
            db.add(BuyerProfile(user_id=u.id, business_name=biz, buyer_type=t, district=d, state=st, buys=buys, about=about, verified=verified))
    db.commit()
    now = datetime.now(timezone.utc)
    ramesh, lakshmi, kavitha = by_name.get("Ramesh Reddy"), by_name.get("Lakshmi Devi"), by_name.get("Kavitha Reddy")
    plan = [
        (ramesh, "Tomato", "Abhilash", "A", 180, "quintal", 1800, 20, "Guntur", "Andhra Pradesh", 3, False, "Firm, red, uniform size. Picked twice a week."),
        (ramesh, "Chilli", "Teja (dry)", "A", 60, "quintal", 14200, 10, "Guntur", "Andhra Pradesh", 7, False, "Sun-dried, stalks removed, moisture under 10%."),
        (ramesh, "Paddy", "BPT 5204", "B", 400, "quintal", 2320, 50, "Guntur", "Andhra Pradesh", 12, False, "Harvest in progress. Lots of 50 quintals or more."),
        (lakshmi, "Groundnut", "Kadiri 6", "A", 90, "quintal", 6150, 10, "Rajamahendravaram", "Andhra Pradesh", 5, True, "Organic certified. Pods, cleaned and sorted."),
        (lakshmi, "Banana", "Grand Naine", "A", 25, "tonne", 16500, 2, "East Godavari", "Andhra Pradesh", 2, False, "Export-quality bunches, 8 to 10 hands each."),
        (lakshmi, "Maize", "Pioneer hybrid", "B", 250, "quintal", 2110, 25, "Rajamahendravaram", "Andhra Pradesh", 9, False, "Dried and cleaned, moisture 13%."),
        (kavitha, "Turmeric", "Duggirala", "A", 40, "quintal", 9400, 5, "Warangal", "Telangana", 15, True, "Organic, cured and polished fingers."),
        (kavitha, "Onion", "Red Nashik", "A", 120, "quintal", 2050, 20, "Warangal", "Telangana", 4, False, "Cured and graded, 55mm and above."),
        (kavitha, "Tomato", "Local hybrid", "C", 70, "quintal", 1250, 10, "Warangal", "Telangana", 1, False, "Good for pastes and sauces. Slightly mixed sizes."),
    ]
    made = []
    for i, (f, crop, var, grade, qty, unit, price, mo, d, st, days, org, desc) in enumerate(plan):
        if not f:
            continue
        l = ProduceListing(number=f"PL-DEMO-{i + 1:03d}", farmer_id=f.id, crop=crop, variety=var, grade=grade, quantity=qty, unit=unit, price=price, min_order=mo, district=d, state=st,
                           available_from=(now + timedelta(days=days)).date().isoformat(), organic=org, description=desc, created_at=now - timedelta(days=days % 6))
        db.add(l)
        made.append(l)
    db.commit()
    buyer_by_name = {u.name: u for u in db.query(User).all()}
    offers = [  # (listing index, buyer, qty, price, message, status, reply)
        (0, "Anitha Rao", 40, 1750, "Need weekly supply for our stores. Can pick up from your farm.", "pending", ""),
        (0, "Padma Kumari", 100, 1700, "Bulk lot for paste production. Payment in 3 days.", "pending", ""),
        (1, "Venkat Naidu", 30, 14000, "For export. Will send our own grading team.", "pending", ""),
        (1, "Suresh Babu", 20, 14300, "Can take 20 quintals now at your price.", "accepted", "Happy to supply. Please call to arrange pickup."),
        (3, "Venkat Naidu", 40, 6200, "Organic lot for a Gulf order.", "pending", ""),
        (4, "Anitha Rao", 5, 16000, "For our six stores.", "rejected", "Sorry, this lot is committed to an exporter."),
        (6, "Padma Kumari", 15, 9300, "We buy turmeric every month.", "pending", ""),
        (7, "Mahesh Goud", 20, 2000, "Hotel kitchens, weekly delivery to Rajamahendravaram.", "pending", ""),
    ]
    for i, (li, who, qty, price, msg, status, reply) in enumerate(offers):
        if li >= len(made) or who not in buyer_by_name:
            continue
        l = made[li]
        db.add(MarketOffer(number=f"OF-DEMO-{i + 1:03d}", listing_id=l.id, buyer_id=buyer_by_name[who].id, quantity=qty, price=price, message=msg, reply=reply, status=status,
                           created_at=now - timedelta(hours=3 + i * 5)))
        if status == "accepted":
            l.quantity -= qty
    db.commit()
