"""AI features: a chat assistant and a photo-based Crop Doctor, both grounded in the store catalogue.

Both call Claude through the official SDK. Without ANTHROPIC_API_KEY the endpoints still work in a basic
offline mode (keyword matching over the catalogue), so the app never breaks in development.
"""
import base64
import json
import re
import threading
import time
from collections import defaultdict, deque

import anthropic
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field

from .config import settings
from .models import User
from .security import current_user
from .supplier import visible

LANGS = {"en": "English", "hi": "Hindi", "te": "Telugu", "ta": "Tamil", "kn": "Kannada"}
IMAGE_TYPES = {b"\xff\xd8\xff": "image/jpeg", b"\x89PNG\r\n\x1a\n": "image/png", b"GIF8": "image/gif"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # the Claude API limit per image
MAX_IMAGES = 3
SITE_PAGES = ["nursery", "rentals", "market", "learn", "farm_visit", "crop_doctor", "shop"]

_client: anthropic.Anthropic | None = None


def enabled() -> bool:
    return bool(settings.anthropic_api_key)


def client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic(api_key=settings.anthropic_api_key, timeout=90.0, max_retries=2)
    return _client


# ---------- per-user rate limit (in memory; protects the API bill) ----------
_hits: dict[int, deque] = defaultdict(deque)
_lock = threading.Lock()


def charge(user: User, cost: int = 1) -> None:
    now = time.time()
    with _lock:
        q = _hits[user.id]
        while q and now - q[0] > 3600:
            q.popleft()
        if len(q) + cost > settings.ai_requests_per_hour:
            raise HTTPException(429, "You have used the AI assistant a lot this hour. Please try again in a little while.")
        q.extend([now] * cost)


# ---------- catalogue context ----------
def catalog_brief(catalog: dict) -> str:
    """Compact, deterministic text of the store catalogue so the model recommends only real products."""
    lines = []
    for p in sorted(visible(catalog), key=lambda x: x["slug"]):
        prices = [v["price"] for v in p["variants"]]
        stock = "in stock" if any(v["stock"] > 0 for v in p["variants"]) else "OUT OF STOCK"
        lines.append(f'- {p["slug"]} | {p["name"]} ({p["brand"]}) | {p["category"]} | active: {p["activeIngredient"]} | '
                     f'crops: {",".join(p["crops"])} | targets: {",".join(p["pests"])} | ₹{min(prices)}-{max(prices)} | {stock}')
    pests = [f'- {x["id"]}: {x["name"]} ({x["kind"]}) on {",".join(x["crops"])}: {x["symptoms"]}' for x in catalog["pests"]]
    return "PRODUCTS (slug | name | category | active | crops | targets | price | stock)\n" + "\n".join(lines) + "\n\nKNOWN PROBLEMS\n" + "\n".join(pests)


RULES = """You are KrishMitra AI, a farming assistant inside the KrishMitra online store for Indian farmers.

How to answer
- Reply in {language}. Use simple, short sentences a farmer can follow on a phone. Plain text only: no markdown headings, no tables; use "-" for short lists. Keep replies under about 150 words unless the farmer asks for detail.
- Use Indian units and context: acre, litre, quintal, kharif/rabi, rupees. Do not invent prices, stock or offers; take them only from the product list.
- Recommend only products from the list below, by their exact slug. If nothing in the catalogue fits, say so and do not make a product up. Prefer products marked in stock. Recommend at most 4.
- Prefer integrated pest management first: scouting, field hygiene, resistant varieties, traps, bio-products, correct timing. Mention chemical options only when they are justified.
- Never give a specific dose from memory. Tell the farmer to follow the dose on the product label or the local agriculture officer's advice. Always mention safety for sprays: gloves and mask, no spraying in strong wind or midday heat, keep away from children and water sources, observe the waiting period before harvest.
- If the problem is serious, spreading fast, or you are unsure, say so honestly and suggest a farm visit (farm_visit) or the local Krishi Vigyan Kendra / agriculture officer. Being honest about uncertainty matters more than sounding confident.
- Stay on farming, crops, inputs, plants, equipment, markets and using this store. Politely decline anything else.
- You may point to pages of the store through page_links: shop (all products), crop_doctor (photo diagnosis), nursery (saplings, seedlings, tissue-culture plants in bulk), rentals (equipment on rent), market (sell produce directly to buyers), learn (farmer guides), farm_visit (request an in-person visit).

{catalog}"""

CHAT_SCHEMA = {
    "type": "object",
    "properties": {
        "reply": {"type": "string"},
        "product_slugs": {"type": "array", "items": {"type": "string"}},
        "page_links": {"type": "array", "items": {"type": "string", "enum": SITE_PAGES}},
        "follow_ups": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["reply", "product_slugs", "page_links", "follow_ups"],
    "additionalProperties": False,
}

STR_LIST = {"type": "array", "items": {"type": "string"}}
DIAGNOSE_SCHEMA = {
    "type": "object",
    "properties": {
        "status": {"type": "string", "enum": ["diagnosed", "uncertain", "healthy", "not_a_crop"]},
        "crop": {"type": "string"},
        "problem": {"type": "string"},
        "kind": {"type": "string", "enum": ["pest", "disease", "weed", "nutrient_deficiency", "weather_or_water_stress", "healthy", "unknown"]},
        "confidence": {"type": "string", "enum": ["low", "medium", "high"]},
        "severity": {"type": "string", "enum": ["none", "mild", "moderate", "severe"]},
        "summary": {"type": "string"},
        "likely_causes": STR_LIST,
        "do_now": STR_LIST,
        "organic_ipm": STR_LIST,
        "chemical_options": {"type": "array", "items": {"type": "object", "properties": {"active_ingredient": {"type": "string"}, "why": {"type": "string"}},
                                                         "required": ["active_ingredient", "why"], "additionalProperties": False}},
        "prevention": STR_LIST,
        "product_slugs": STR_LIST,
        "see_expert": {"type": "boolean"},
        "expert_reason": {"type": "string"},
        "questions": STR_LIST,
    },
    "required": ["status", "crop", "problem", "kind", "confidence", "severity", "summary", "likely_causes", "do_now", "organic_ipm",
                 "chemical_options", "prevention", "product_slugs", "see_expert", "expert_reason", "questions"],
    "additionalProperties": False,
}

DOCTOR_RULES = """You are the Crop Doctor in the KrishMitra store: an experienced Indian agronomist who looks at photos of crops and tells the farmer what is likely wrong and what to do.

How to work
- Look carefully at the photos (leaf, stem, fruit, whole plant, field) together with the farmer's note. Name the crop if you can tell. Then judge the most likely problem. Pests, diseases, weeds, nutrient deficiencies and weather or water stress can look alike (for example yellow leaves can be nitrogen deficiency, a virus, waterlogging or mites), so weigh the alternatives and reflect that in confidence.
- Be honest. If the photo is blurry, too far away, or does not show enough, set status to "uncertain", confidence to "low", and put the most useful clarifying questions in "questions" (for example: which part, since when, how many plants, recent spray or rain). If the picture is not a crop or plant, use status "not_a_crop". If the plant looks healthy, use "healthy". Never force a diagnosis.
- Write for a farmer: reply in {language}, simple words, short sentences. In "summary" say what you see and what it most likely is. "do_now" is the first 2 to 4 actions for this week. "organic_ipm" comes before chemicals. "prevention" is for the next crop cycle.
- "chemical_options" names active ingredients or groups the agriculture department commonly advises for this problem, with a one-line why. Do NOT give doses, mixing ratios or spray schedules: tell the farmer to follow the label and the local agriculture officer. Leave the list empty if chemicals are not warranted (healthy crop, deficiency, water stress).
- "product_slugs": only exact slugs from the product list that suit the crop and problem, at most 4, in-stock first. Empty if none fits.
- Set see_expert to true, with a reason, when the damage is severe or spreading, when you are not confident, or when a wrong guess could cost the crop. Suggest the farm-visit service or the nearest Krishi Vigyan Kendra.
- This is educational guidance, not a prescription.

{catalog}"""


def _text(resp: anthropic.types.Message) -> str:
    if resp.stop_reason == "refusal":
        raise HTTPException(422, "The assistant could not help with that request.")
    if resp.stop_reason == "max_tokens":
        raise HTTPException(502, "The answer was cut short. Please try again.")
    return next((b.text for b in resp.content if b.type == "text"), "")


def _ask(system: str, messages: list, schema: dict, effort: str, max_tokens: int) -> dict:
    try:
        resp = client().messages.create(
            model=settings.anthropic_model, max_tokens=max_tokens,
            system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
            messages=messages,
            output_config={"effort": effort, "format": {"type": "json_schema", "schema": schema}},
        )
        return json.loads(_text(resp))
    except HTTPException:
        raise
    except json.JSONDecodeError:
        raise HTTPException(502, "The assistant sent an unreadable answer. Please try again.")
    except anthropic.AuthenticationError:
        raise HTTPException(503, "The AI service key is not valid. Please tell the store admin.")
    except anthropic.RateLimitError:
        raise HTTPException(429, "The AI service is busy right now. Please try again in a minute.")
    except anthropic.BadRequestError as e:
        raise HTTPException(502, f"The AI service rejected the request: {e.message}")
    except (anthropic.APIConnectionError, anthropic.APIStatusError):
        raise HTTPException(502, "Could not reach the AI service. Please try again.")


# ---------- offline fallback (no API key) ----------
STOP = {"the", "and", "with", "for", "leaf", "leaves", "plant", "plants", "crop", "field", "problem", "what", "how", "are", "have", "has", "from", "this", "that", "very", "turning"}


def _words(s: str) -> set[str]:
    return {w[:-1] if len(w) > 4 and w.endswith("s") else w for w in re.findall(r"[a-z0-9]{3,}", s.lower())} - STOP


def offline_match(catalog: dict, text: str, limit: int = 4) -> list[dict]:
    """Keyword match: a hit on the pest/symptom counts most, a crop or product-name hit less."""
    q = _words(text)
    pests = {x["id"]: _words(x["name"]) | _words(x["symptoms"]) for x in catalog["pests"]}
    scored = []
    for p in visible(catalog):
        if not any(v["stock"] > 0 for v in p["variants"]):
            continue
        score = 3 * sum(1 for pid in p["pests"] if q & pests.get(pid, set()))
        score += len(q & _words(" ".join(p["crops"]))) + len(q & _words(f'{p["name"]} {p["activeIngredient"]} {p["category"]}'))
        if score:
            scored.append((score, p))
    scored.sort(key=lambda x: -x[0])
    return [p for _, p in scored[:limit]]


# ---------- request models ----------
class ChatTurn(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    content: str = Field(min_length=1, max_length=2000)


class ChatIn(BaseModel):
    messages: list[ChatTurn] = Field(min_length=1, max_length=40)
    lang: str = "en"


def build_router(catalog: dict) -> APIRouter:
    router = APIRouter(prefix="/api/ai", tags=["ai"])
    by_slug = lambda: {p["slug"]: p for p in visible(catalog)}  # catalogue is edited live by admins, so look up fresh

    def products_for(slugs: list[str]) -> list[dict]:
        idx, seen, out = by_slug(), set(), []
        for s in slugs:
            if s in idx and s not in seen:  # drop anything the model invented
                seen.add(s)
                out.append(idx[s])
        return out[:4]

    @router.get("/status")
    def status():
        return {"enabled": enabled(), "model": settings.anthropic_model if enabled() else None}

    @router.post("/chat")
    def chat(body: ChatIn, user: User = Depends(current_user)):
        charge(user)
        turns = [t.model_dump() for t in body.messages][-12:]
        while turns and turns[0]["role"] != "user":
            turns.pop(0)
        if not turns or turns[-1]["role"] != "user":
            raise HTTPException(422, "The last message must be from the farmer.")
        lang = body.lang if body.lang in LANGS else "en"

        if not enabled():
            found = offline_match(catalog, turns[-1]["content"])
            reply = ("I found these products that may match what you described. Check the label and ask your local agriculture officer before using any spray."
                     if found else "I could not match that to a product. Try the crop name and the problem, for example 'aphids on cotton'.")
            return {"reply": reply, "products": found, "page_links": ["crop_doctor"], "follow_ups": [], "ai": False}

        system = RULES.format(language=LANGS[lang], catalog=catalog_brief(catalog))
        data = _ask(system, turns, CHAT_SCHEMA, effort="low", max_tokens=4000)
        return {"reply": data["reply"], "products": products_for(data["product_slugs"]), "page_links": data["page_links"][:3],
                "follow_ups": data["follow_ups"][:3], "ai": True}

    @router.post("/diagnose")
    async def diagnose(images: list[UploadFile] = File(default=[]), crop: str = Form(""), note: str = Form(""), lang: str = Form("en"),
                       user: User = Depends(current_user)):
        crop, note = crop.strip()[:60], note.strip()[:1000]
        if not images and not note:
            raise HTTPException(422, "Add a photo of the affected plant, or describe what you see.")
        if len(images) > MAX_IMAGES:
            raise HTTPException(422, f"Please send at most {MAX_IMAGES} photos.")
        blocks = []
        for f in images:
            data = await f.read()
            if len(data) > MAX_IMAGE_BYTES:
                raise HTTPException(413, "A photo is larger than 5 MB. Please send a smaller one.")
            media = next((m for sig, m in IMAGE_TYPES.items() if data.startswith(sig)), None)
            if not media and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
                media = "image/webp"
            if not media:
                raise HTTPException(415, "Please send JPEG, PNG, WebP or GIF photos.")
            blocks.append({"type": "image", "source": {"type": "base64", "media_type": media, "data": base64.standard_b64encode(data).decode()}})
        charge(user, 3)
        lang = lang if lang in LANGS else "en"

        if not enabled():
            found = offline_match(catalog, f"{crop} {note}")
            if not note:
                raise HTTPException(503, "Photo diagnosis needs the AI service, which is not switched on for this store yet. Describe the problem in words, or use the Crop Health guide.")
            return {"status": "uncertain", "crop": crop, "problem": "", "kind": "unknown", "confidence": "low", "severity": "none",
                    "summary": "The AI service is not switched on, so this is only a keyword match against the catalogue. Please confirm with your agriculture officer.",
                    "likely_causes": [], "do_now": [], "organic_ipm": [], "chemical_options": [], "prevention": [], "see_expert": True,
                    "expert_reason": "Offline mode cannot judge the problem.", "questions": [], "products": found, "ai": False}

        ctx = f"Crop (farmer says): {crop or 'not given'}\nFarmer's note: {note or 'none'}\nPhotos attached: {len(blocks)}"
        system = DOCTOR_RULES.format(language=LANGS[lang], catalog=catalog_brief(catalog))
        data = _ask(system, [{"role": "user", "content": [*blocks, {"type": "text", "text": ctx}]}], DIAGNOSE_SCHEMA, effort="medium", max_tokens=8000)
        slugs = data.pop("product_slugs")
        return {**data, "products": products_for(slugs), "ai": True}

    return router
