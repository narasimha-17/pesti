"""Government-supported distribution: horticulture programmes and subsidies, and the nurseries the admin has confirmed
as government accredited.

Nothing here decides eligibility or pays a subsidy: the department does. Every programme carries the official page it
was taken from and the date it was checked, so a farmer can confirm it and an admin can keep it current.
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .db import get_db
from .models import Scheme, SupplierStore, User
from .security import admin_user
from .supplier import accreditation, is_live, public_store

CATEGORIES = ("planting", "protected", "irrigation", "nursery", "other")

# Taken from the linked official documents on CHECKED. Update through Admin → Schemes, not by editing this list:
# it only fills an empty table.
CHECKED = "2026-12-03"
MIDH = {
    "department": "Ministry of Agriculture & Farmers Welfare (MIDH), run by State Horticulture Missions",
    "source_label": "MIDH Operational Guidelines 2025",
    "source_url": "https://nhb.gov.in/writereaddata/082825102800MIDH%20Guideline%202025.pdf",
    "how_to_apply": "Apply through your state horticulture department, which runs its own application process. "
                    "Check with the district horticulture office before you buy plants or start work.",
}
SEED = [
    {**MIDH, "title": "New orchards and gardens (area expansion)", "category": "planting",
     "benefit": "Assistance of 40% of the cost norm in general areas, and 50% in North-Eastern and Himalayan states, Scheduled "
                "areas, vibrant villages, Andaman & Nicobar and Lakshadweep, for up to 2 hectares per beneficiary. Cost norms per "
                "hectare include: mango, guava, pomegranate, citrus and similar at regular spacing ₹1.25 lakh; banana from tissue "
                "culture ₹1.75 lakh; papaya, sapota, custard apple, amla and similar ₹75,000; hybrid vegetables ₹60,000; loose "
                "flowers ₹50,000.",
     "eligibility": "Farmers taking up new horticulture planting. Planting material must come from a nursery accredited by "
                    "the National Horticulture Board (section 7.8). Seed-raised plants of fruit crops that can be propagated vegetatively do not qualify."},
    {**MIDH, "title": "Protected cultivation: polyhouse, shade net and tunnels", "category": "protected",
     "benefit": "Assistance of 50% for up to 2,500 sq m per beneficiary (pro rata for smaller areas), covering fan-and-pad and "
                "naturally ventilated houses, shade-net houses and plastic or non-woven tunnels. Cost norms apply.",
     "eligibility": "Horticulture farmers. Unit costs and conditions are listed in Annexure V of the guidelines."},
    {"title": "Drip and sprinkler irrigation (Per Drop More Crop)", "category": "irrigation",
     "department": "Department of Agriculture & Farmers Welfare, run by state departments",
     "benefit": "Financial assistance of 55% for small and marginal farmers and 45% for other farmers to install "
                "micro-irrigation systems.",
     "eligibility": "Farmers installing drip or sprinkler irrigation. Area limits and conditions are set out in the guidelines.",
     "how_to_apply": "Contact your state agriculture or horticulture department.",
     "source_label": "Per Drop More Crop Operational Guidelines 2025",
     "source_url": "https://pdmc.da.gov.in/files/General-Information/Guideline/4-1760756927.pdf"},
    {"title": "Nursery accreditation and rating (for nursery owners)", "category": "nursery",
     "department": "National Horticulture Board",
     "benefit": "The Board accredits and rates nurseries. The 2025 MIDH guidelines require planting material from "
                "nurseries it has accredited, so accreditation lets a nursery supply planting under the mission.",
     "eligibility": "Public and private sector nurseries that meet the accreditation norms.",
     "how_to_apply": "Register for online nursery accreditation on the National Horticulture Board website.",
     "source_label": "NHB: Accreditation and Rating of Nurseries",
     "source_url": "https://nhb.gov.in/NurseryAccreditation.aspx"},
    {"title": "Andhra Pradesh Micro Irrigation Project (APMIP)", "category": "irrigation", "state": "Andhra Pradesh",
     "department": "Horticulture Department, Government of Andhra Pradesh",
     "benefit": "The state's micro-irrigation programme, started in 2003 to raise crop productivity through efficient water "
                "management. See the department for current subsidy rates.",
     "eligibility": "Farmers in Andhra Pradesh. Conditions are published by the department.",
     "how_to_apply": "Use the project website or ask at your district office.",
     "source_label": "APMIP official website",
     "source_url": "https://horticulturedept.ap.gov.in/Horticulture/NewHome.aspx"},
    {"title": "Telangana Micro Irrigation Project (TGMIP)", "category": "irrigation", "state": "Telangana",
     "department": "Horticulture Department, Government of Telangana",
     "benefit": "The state's micro-irrigation programme under Per Drop More Crop. See the department for current rates.",
     "eligibility": "Farmers in Telangana. Conditions are published by the department.",
     "how_to_apply": "Use the application form on the department website or ask at your district office.",
     "source_label": "Telangana Horticulture Department",
     "source_url": "https://horticulturedept.telangana.gov.in/"},
]


def seed_schemes(db: Session) -> None:
    if db.query(Scheme).first():
        return
    db.add_all([Scheme(**{"state": "", **row, "checked_on": CHECKED, "published": True}) for row in SEED])
    db.commit()


class SchemeIn(BaseModel):
    title: str = Field(min_length=5, max_length=160)
    department: str = Field(min_length=3, max_length=160)
    state: str = Field(default="", max_length=100)
    category: str
    benefit: str = Field(min_length=10, max_length=1200)
    eligibility: str = Field(default="", max_length=1200)
    how_to_apply: str = Field(default="", max_length=1200)
    source_label: str = Field(min_length=3, max_length=200)
    source_url: str = Field(max_length=400, pattern=r"^https?://\S+$")
    checked_on: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    published: bool = True


def scheme_out(s: Scheme) -> dict:
    return {c.name: getattr(s, c.name) for c in Scheme.__table__.columns}


def build_router(catalog: dict, log_action) -> APIRouter:
    router = APIRouter(prefix="/api", tags=["schemes"])

    @router.get("/schemes")
    def schemes(state: str = "", category: str = "", db: Session = Depends(get_db)):
        rows = db.query(Scheme).filter_by(published=True).order_by(Scheme.id).all()
        if category:
            rows = [s for s in rows if s.category == category]
        if state:  # the all-India programmes apply everywhere
            rows = [s for s in rows if not s.state or s.state.lower() == state.strip().lower()]
        return [scheme_out(s) for s in rows]

    @router.get("/schemes/nurseries")
    def nurseries(state: str = "", db: Session = Depends(get_db)):
        out = []
        for s in db.query(SupplierStore).order_by(SupplierStore.name).all():
            if not is_live(s) or (state and s.state.lower() != state.strip().lower()):
                continue
            found = accreditation(s, db)
            if found:
                plants = sum(p.get("store") == s.slug and p["category"] == "nursery-plants" and not p.get("hidden")
                             for p in catalog["products"])
                out.append({**public_store(s), "accreditation": found, "plants": plants})
        return out

    # ---------- admin: keep the programme list current ----------
    def checked(body: SchemeIn) -> dict:
        if body.category not in CATEGORIES:
            raise HTTPException(422, "Choose a category")
        return {k: v.strip() if isinstance(v, str) else v for k, v in body.model_dump().items()}

    def find(scheme_id: int, db: Session) -> Scheme:
        s = db.get(Scheme, scheme_id)
        if not s:
            raise HTTPException(404, "Programme not found")
        return s

    @router.get("/admin/schemes")
    def all_schemes(_: User = Depends(admin_user), db: Session = Depends(get_db)):
        return [scheme_out(s) for s in db.query(Scheme).order_by(Scheme.id).all()]

    @router.post("/admin/schemes", status_code=201)
    def add_scheme(body: SchemeIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
        s = Scheme(**checked(body))
        db.add(s)
        db.commit()
        log_action(db, admin, "scheme_create", f"Added programme \"{s.title}\"")
        return scheme_out(s)

    @router.put("/admin/schemes/{scheme_id}")
    def edit_scheme(scheme_id: int, body: SchemeIn, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
        s = find(scheme_id, db)
        for key, value in checked(body).items():
            setattr(s, key, value)
        db.commit()
        log_action(db, admin, "scheme_update", f"Updated programme \"{s.title}\"")
        return scheme_out(s)

    @router.delete("/admin/schemes/{scheme_id}", status_code=204)
    def delete_scheme(scheme_id: int, admin: User = Depends(admin_user), db: Session = Depends(get_db)):
        s = find(scheme_id, db)
        title = s.title
        db.delete(s)
        db.commit()
        log_action(db, admin, "scheme_delete", f"Deleted programme \"{title}\"")

    return router
