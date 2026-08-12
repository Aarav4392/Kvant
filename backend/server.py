import os
import re
import json
import uuid
import logging
import tempfile
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

import bcrypt
import jwt as pyjwt
import httpx
import stripe
from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, UploadFile, File, Request
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr

from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai.speech_to_text import OpenAISpeechToText

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
EMERGENT_LLM_KEY = os.environ["EMERGENT_LLM_KEY"]
JWT_SECRET = os.environ["JWT_SECRET"]
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "")
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
FREE_AI_MESSAGE_LIMIT = int(os.environ.get("FREE_AI_MESSAGE_LIMIT", "20"))
OAUTH_SESSION_URL = os.environ.get(
    "OAUTH_SESSION_URL",
    "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
)


def _env_flag(name: str) -> bool:
    return os.environ.get(name, "").strip().lower() in {"1", "true", "yes", "on"}


# Mock billing hands out Pro for free, so it is opt-in and never implicit.
ENABLE_MOCK_BILLING = _env_flag("ENABLE_MOCK_BILLING")

if STRIPE_SECRET_KEY:
    stripe.api_key = STRIPE_SECRET_KEY

if ENABLE_MOCK_BILLING:
    logging.getLogger("kvant").warning(
        "ENABLE_MOCK_BILLING is on: any signed-in user can activate Pro without paying. "
        "This must be off in production."
    )

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="Kvant API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("kvant")


# ============ Models ============
def utcnow():
    return datetime.now(timezone.utc)


class SignupReq(BaseModel):
    email: EmailStr
    password: str
    name: str


class LoginReq(BaseModel):
    email: EmailStr
    password: str


class GoogleSessionReq(BaseModel):
    session_id: str


class UserOut(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None


class AuthResp(BaseModel):
    token: str
    user: UserOut


class DeckCreate(BaseModel):
    title: str
    subject: Optional[str] = ""
    description: Optional[str] = ""
    color: Optional[str] = "#FFD35A"


# Folder models
class FolderCreate(BaseModel):
    name: str
    color: Optional[str] = "#B8D4E3"


class Folder(BaseModel):
    id: str
    user_id: str
    name: str
    color: str = "#B8D4E3"
    deck_count: int = 0
    created_at: datetime


class Deck(BaseModel):
    id: str
    user_id: str
    title: str
    subject: str = ""
    description: str = ""
    color: str = "#FFD35A"
    card_count: int = 0
    folder_id: Optional[str] = None
    created_at: datetime


class CardCreate(BaseModel):
    front: str
    back: str


class Card(BaseModel):
    id: str
    deck_id: str
    front: str
    back: str
    known: bool = False
    created_at: datetime


class ChatReq(BaseModel):
    session_id: str
    message: str


class ChatMessageOut(BaseModel):
    role: Literal["user", "assistant"]
    text: str
    created_at: datetime


class GenerateFromTextReq(BaseModel):
    text: str
    title: Optional[str] = None
    deck_id: Optional[str] = None
    create_deck: bool = True


class StudyGuideOut(BaseModel):
    summary: str
    key_points: List[str]
    flashcards: List[dict]
    deck_id: Optional[str] = None
    deck_title: Optional[str] = None


# ============ Auth helpers ============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def make_jwt(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": utcnow() + timedelta(days=30),
        "iat": utcnow(),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm="HS256")


async def get_user_from_jwt(token: str) -> Optional[dict]:
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        uid = payload.get("user_id")
        if not uid:
            return None
        user = await db.users.find_one({"user_id": uid}, {"_id": 0, "password_hash": 0})
        return user
    except Exception:
        return None


async def get_user_from_session(token: str) -> Optional[dict]:
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    exp = session.get("expires_at")
    if exp and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp and exp < utcnow():
        return None
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0, "password_hash": 0})
    return user


async def current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    token = authorization[7:]
    user = await get_user_from_jwt(token)
    if not user:
        user = await get_user_from_session(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


# ============ Auth Routes ============
@api.post("/auth/register", response_model=AuthResp)
async def register(req: SignupReq):
    existing = await db.users.find_one({"email": req.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id,
        "email": req.email.lower(),
        "name": req.name,
        "picture": None,
        "password_hash": hash_password(req.password),
        "auth_provider": "email",
        "created_at": utcnow(),
    }
    await db.users.insert_one(user_doc)
    token = make_jwt(user_id)
    return {"token": token, "user": {"user_id": user_id, "email": user_doc["email"], "name": req.name, "picture": None}}


@api.post("/auth/login", response_model=AuthResp)
async def login(req: LoginReq):
    user = await db.users.find_one({"email": req.email.lower()})
    if not user or not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = make_jwt(user["user_id"])
    return {
        "token": token,
        "user": {"user_id": user["user_id"], "email": user["email"], "name": user["name"], "picture": user.get("picture")},
    }


@api.post("/auth/google", response_model=AuthResp)
async def google_auth(req: GoogleSessionReq):
    # Exchange session_id for profile data with the configured OAuth backend.
    async with httpx.AsyncClient(timeout=15.0) as http:
        r = await http.get(
            OAUTH_SESSION_URL,
            headers={"X-Session-ID": req.session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Google session")
    data = r.json()
    email = data["email"].lower()
    user = await db.users.find_one({"email": email})
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_doc = {
            "user_id": user_id,
            "email": email,
            "name": data.get("name", email.split("@")[0]),
            "picture": data.get("picture"),
            "auth_provider": "google",
            "created_at": utcnow(),
        }
        await db.users.insert_one(user_doc)
        user = user_doc
    else:
        # update picture/name if provided
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {"name": data.get("name", user["name"]), "picture": data.get("picture", user.get("picture"))}},
        )
    # Store session_token from Emergent for 7 days
    session_token = data["session_token"]
    await db.user_sessions.update_one(
        {"session_token": session_token},
        {
            "$set": {
                "session_token": session_token,
                "user_id": user["user_id"],
                "expires_at": utcnow() + timedelta(days=7),
                "created_at": utcnow(),
            }
        },
        upsert=True,
    )
    return {
        "token": session_token,
        "user": {
            "user_id": user["user_id"],
            "email": user["email"],
            "name": user.get("name", ""),
            "picture": user.get("picture"),
        },
    }


@api.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(current_user)):
    return {"user_id": user["user_id"], "email": user["email"], "name": user["name"], "picture": user.get("picture")}


@api.post("/auth/logout")
async def logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:]
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ============ Decks ============
def deck_doc_to_out(d: dict) -> dict:
    return {
        "id": d["id"],
        "user_id": d["user_id"],
        "title": d["title"],
        "subject": d.get("subject", ""),
        "description": d.get("description", ""),
        "color": d.get("color", "#FFD35A"),
        "card_count": d.get("card_count", 0),
        "folder_id": d.get("folder_id"),
        "created_at": d["created_at"],
    }


@api.get("/decks", response_model=List[Deck])
async def list_decks(user: dict = Depends(current_user)):
    decks = await db.decks.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [deck_doc_to_out(d) for d in decks]


@api.post("/decks", response_model=Deck)
async def create_deck(req: DeckCreate, user: dict = Depends(current_user)):
    deck_id = f"deck_{uuid.uuid4().hex[:12]}"
    doc = {
        "id": deck_id,
        "user_id": user["user_id"],
        "title": req.title,
        "subject": req.subject or "",
        "description": req.description or "",
        "color": req.color or "#FFD35A",
        "card_count": 0,
        "created_at": utcnow(),
    }
    await db.decks.insert_one(doc.copy())
    return deck_doc_to_out(doc)


@api.get("/decks/{deck_id}", response_model=Deck)
async def get_deck(deck_id: str, user: dict = Depends(current_user)):
    d = await db.decks.find_one({"id": deck_id, "user_id": user["user_id"]}, {"_id": 0})
    if not d:
        raise HTTPException(status_code=404, detail="Deck not found")
    return deck_doc_to_out(d)


@api.delete("/decks/{deck_id}")
async def delete_deck(deck_id: str, user: dict = Depends(current_user)):
    res = await db.decks.delete_one({"id": deck_id, "user_id": user["user_id"]})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Deck not found")
    await db.cards.delete_many({"deck_id": deck_id})
    return {"ok": True}


# ============ Folder Routes ============
@api.get("/folders", response_model=List[Folder])
async def list_folders(user: dict = Depends(current_user)):
    folders = await db.folders.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    # Optimized: Count decks using aggregation instead of N+1 queries
    if folders:
        folder_ids = [f["id"] for f in folders]
        pipeline = [
            {"$match": {"user_id": user["user_id"], "folder_id": {"$in": folder_ids}}},
            {"$group": {"_id": "$folder_id", "count": {"$sum": 1}}}
        ]
        counts = {doc["_id"]: doc["count"] async for doc in db.decks.aggregate(pipeline)}
        for f in folders:
            f["deck_count"] = counts.get(f["id"], 0)
    
    return folders


@api.post("/folders", response_model=Folder)
async def create_folder(req: FolderCreate, user: dict = Depends(current_user)):
    folder_id = f"folder_{uuid.uuid4().hex[:12]}"
    doc = {
        "id": folder_id,
        "user_id": user["user_id"],
        "name": req.name,
        "color": req.color or "#B8D4E3",
        "deck_count": 0,
        "created_at": utcnow(),
    }
    await db.folders.insert_one(doc.copy())
    return doc


@api.delete("/folders/{folder_id}")
async def delete_folder(folder_id: str, user: dict = Depends(current_user)):
    folder = await db.folders.find_one({"id": folder_id, "user_id": user["user_id"]}, {"_id": 0})
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    # Remove folder_id from all decks in this folder (don't delete decks)
    await db.decks.update_many(
        {"user_id": user["user_id"], "folder_id": folder_id},
        {"$unset": {"folder_id": ""}}
    )
    await db.folders.delete_one({"id": folder_id, "user_id": user["user_id"]})
    return {"ok": True}


@api.put("/decks/{deck_id}/folder")
async def move_deck_to_folder(deck_id: str, folder_id: Optional[str] = None, user: dict = Depends(current_user)):
    """Move a deck to a folder. Pass folder_id=null to remove from folder."""
    deck = await db.decks.find_one({"id": deck_id, "user_id": user["user_id"]}, {"_id": 0})
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found")
    
    if folder_id:
        folder = await db.folders.find_one({"id": folder_id, "user_id": user["user_id"]}, {"_id": 0})
        if not folder:
            raise HTTPException(status_code=404, detail="Folder not found")
        await db.decks.update_one({"id": deck_id}, {"$set": {"folder_id": folder_id}})
    else:
        await db.decks.update_one({"id": deck_id}, {"$unset": {"folder_id": ""}})
    
    return {"ok": True}




@api.get("/decks/{deck_id}/cards", response_model=List[Card])
async def list_cards(deck_id: str, user: dict = Depends(current_user)):
    deck = await db.decks.find_one({"id": deck_id, "user_id": user["user_id"]}, {"_id": 0})
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found")
    cards = await db.cards.find({"deck_id": deck_id}, {"_id": 0}).sort("created_at", 1).to_list(1000)
    return cards


@api.post("/decks/{deck_id}/cards", response_model=Card)
async def add_card(deck_id: str, req: CardCreate, user: dict = Depends(current_user)):
    deck = await db.decks.find_one({"id": deck_id, "user_id": user["user_id"]}, {"_id": 0})
    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found")
    card_id = f"card_{uuid.uuid4().hex[:12]}"
    doc = {
        "id": card_id,
        "deck_id": deck_id,
        "front": req.front,
        "back": req.back,
        "known": False,
        "created_at": utcnow(),
    }
    await db.cards.insert_one(doc.copy())
    await db.decks.update_one({"id": deck_id}, {"$inc": {"card_count": 1}})
    return doc


class CardUpdate(BaseModel):
    known: Optional[bool] = None
    front: Optional[str] = None
    back: Optional[str] = None


@api.put("/cards/{card_id}", response_model=Card)
async def update_card(card_id: str, req: CardUpdate, user: dict = Depends(current_user)):
    card = await db.cards.find_one({"id": card_id}, {"_id": 0})
    if not card:
        raise HTTPException(status_code=404, detail="Card not found")
    deck = await db.decks.find_one({"id": card["deck_id"], "user_id": user["user_id"]}, {"_id": 0})
    if not deck:
        raise HTTPException(status_code=403, detail="Not allowed")
    updates = {k: v for k, v in req.dict(exclude_none=True).items()}
    if updates:
        await db.cards.update_one({"id": card_id}, {"$set": updates})
    # Log study activity if known was set
    if "known" in updates:
        await db.study_log.insert_one(
            {
                "user_id": user["user_id"],
                "card_id": card_id,
                "deck_id": card["deck_id"],
                "known": bool(updates["known"]),
                "created_at": utcnow(),
            }
        )
        await _bump_streak(user["user_id"])
    card.update(updates)
    return card


async def _bump_streak(user_id: str):
    """Update user's study streak based on the day of the latest activity."""
    today = utcnow().date()
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not u:
        return
    last_str = u.get("last_studied_on")
    streak = int(u.get("current_streak", 0))
    longest = int(u.get("longest_streak", 0))
    if last_str == today.isoformat():
        return  # already counted today
    if last_str:
        try:
            last_date = datetime.fromisoformat(last_str).date()
        except Exception:
            last_date = None
        if last_date and (today - last_date).days == 1:
            streak += 1
        else:
            streak = 1
    else:
        streak = 1
    longest = max(longest, streak)
    await db.users.update_one(
        {"user_id": user_id},
        {
            "$set": {
                "last_studied_on": today.isoformat(),
                "current_streak": streak,
                "longest_streak": longest,
            }
        },
    )


@api.get("/stats/me")
async def my_stats(user: dict = Depends(current_user)):
    uid = user["user_id"]
    u = await db.users.find_one({"user_id": uid}, {"_id": 0, "password_hash": 0}) or {}
    total_decks = await db.decks.count_documents({"user_id": uid})
    deck_ids = [d["id"] async for d in db.decks.find({"user_id": uid}, {"id": 1, "_id": 0})]
    total_cards = 0
    known_cards = 0
    if deck_ids:
        total_cards = await db.cards.count_documents({"deck_id": {"$in": deck_ids}})
        known_cards = await db.cards.count_documents({"deck_id": {"$in": deck_ids}, "known": True})
    today = utcnow().date()
    today_start = datetime(today.year, today.month, today.day, tzinfo=timezone.utc)
    cards_studied_today = await db.study_log.count_documents(
        {"user_id": uid, "created_at": {"$gte": today_start}}
    )
    mastery = round((known_cards / total_cards) * 100) if total_cards else 0
    # Check if streak is broken (last studied more than 1 day ago)
    last_str = u.get("last_studied_on")
    current_streak = int(u.get("current_streak", 0))
    if last_str:
        try:
            last_date = datetime.fromisoformat(last_str).date()
            if (today - last_date).days > 1:
                current_streak = 0
        except Exception:
            pass
    return {
        "total_decks": total_decks,
        "total_cards": total_cards,
        "known_cards": known_cards,
        "mastery_percent": mastery,
        "cards_studied_today": cards_studied_today,
        "current_streak": current_streak,
        "longest_streak": int(u.get("longest_streak", 0)),
        "daily_goal": int(u.get("daily_goal", 20)),
    }


@api.delete("/cards/{card_id}")
async def delete_card(card_id: str, user: dict = Depends(current_user)):
    card = await db.cards.find_one({"id": card_id}, {"_id": 0})
    if not card:
        raise HTTPException(status_code=404, detail="Card not found")
    deck = await db.decks.find_one({"id": card["deck_id"], "user_id": user["user_id"]}, {"_id": 0})
    if not deck:
        raise HTTPException(status_code=403, detail="Not allowed")
    await db.cards.delete_one({"id": card_id})
    await db.decks.update_one({"id": card["deck_id"]}, {"$inc": {"card_count": -1}})
    return {"ok": True}


# ============ AI Routes ============
CLAUDE_MODEL = "claude-sonnet-4-5-20250929"

SYSTEM_TUTOR = (
    "You are Jackie, a friendly, encouraging cartoon bird AI study tutor for the Kvant learning app. "
    "You're cute, cheerful, and love helping students learn! Use bird-related expressions occasionally "
    "(like 'Let's spread our wings and learn!' or 'That's egg-cellent!'). Explain concepts clearly with "
    "simple language, use examples and analogies, and check for understanding. Keep responses "
    "concise and structured. When helpful, use bullet points or numbered steps."
)

SYSTEM_GENERATOR = (
    "You are Jackie, a cute cartoon bird AI for the Kvant learning app. You're an expert study material generator. "
    "Given source content, produce a JSON object with "
    "this exact shape and nothing else (no markdown fences, no commentary):\n"
    "{\n"
    '  "title": "short descriptive title for the topic",\n'
    '  "summary": "3-5 sentence overview of the main ideas",\n'
    '  "key_points": ["bullet 1", "bullet 2", "..." up to 8 items],\n'
    '  "flashcards": [{"front": "question", "back": "answer"}, ... 6-12 cards]\n'
    "}\n"
    "Flashcards should test understanding, not just recall. Vary difficulty. Output ONLY valid JSON."
)


def parse_json_response(text: str) -> dict:
    # Try direct parse first
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```\s*$", "", text)
    try:
        return json.loads(text)
    except Exception:
        # try extracting first {...} block
        m = re.search(r"\{.*\}", text, re.DOTALL)
        if m:
            return json.loads(m.group(0))
        raise


@api.post("/ai/chat")
async def ai_chat(req: ChatReq, user: dict = Depends(current_user)):
    # Check free-tier AI message limit (unlimited for Pro)
    if not _is_pro(user):
        usage = await _ai_usage_this_month(user["user_id"])
        if usage >= FREE_AI_MESSAGE_LIMIT:
            raise HTTPException(
                status_code=402,
                detail=f"You've used all {FREE_AI_MESSAGE_LIMIT} free AI messages this month. Upgrade to Ace+ for unlimited.",
            )

    session_key = f"{user['user_id']}::{req.session_id}"
    # save user msg
    await db.chat_messages.insert_one(
        {
            "session_key": session_key,
            "user_id": user["user_id"],
            "role": "user",
            "text": req.message,
            "created_at": utcnow(),
        }
    )
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_key,
        system_message=SYSTEM_TUTOR,
    ).with_model("anthropic", CLAUDE_MODEL)
    try:
        reply = await chat.send_message(UserMessage(text=req.message))
    except Exception as e:
        logger.exception("chat error")
        raise HTTPException(status_code=500, detail=f"AI error: {str(e)[:200]}")

    await db.chat_messages.insert_one(
        {
            "session_key": session_key,
            "user_id": user["user_id"],
            "role": "assistant",
            "text": reply,
            "created_at": utcnow(),
        }
    )
    return {"reply": reply}


@api.get("/ai/chat/{session_id}")
async def get_chat(session_id: str, user: dict = Depends(current_user)):
    session_key = f"{user['user_id']}::{session_id}"
    msgs = await db.chat_messages.find({"session_key": session_key}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return msgs


@api.delete("/ai/chat/{session_id}")
async def clear_chat(session_id: str, user: dict = Depends(current_user)):
    """Clear all messages in a chat session"""
    session_key = f"{user['user_id']}::{session_id}"
    result = await db.chat_messages.delete_many({"session_key": session_key})
    return {"deleted": result.deleted_count}


@api.get("/ai/sessions")
async def get_chat_sessions(user: dict = Depends(current_user)):
    """Get all chat sessions for a user with preview"""
    pipeline = [
        {"$match": {"session_key": {"$regex": f"^{user['user_id']}::"}}},
        {"$sort": {"created_at": -1}},
        {"$group": {
            "_id": "$session_key",
            "last_message": {"$first": "$text"},
            "last_time": {"$first": "$created_at"},
            "message_count": {"$sum": 1}
        }},
        {"$sort": {"last_time": -1}},
        {"$limit": 50}
    ]
    sessions = await db.chat_messages.aggregate(pipeline).to_list(50)
    result = []
    for s in sessions:
        session_id = s["_id"].split("::")[1] if "::" in s["_id"] else s["_id"]
        last_msg = s.get("last_message") or ""
        result.append({
            "session_id": session_id,
            "preview": last_msg[:60] + "..." if len(last_msg) > 60 else last_msg,
            "last_time": s["last_time"].isoformat() if hasattr(s.get("last_time"), "isoformat") else str(s.get("last_time")),
            "message_count": s["message_count"]
        })
    return result




async def _generate_study_material(source_text: str) -> dict:
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"gen_{uuid.uuid4().hex[:8]}",
        system_message=SYSTEM_GENERATOR,
    ).with_model("anthropic", CLAUDE_MODEL)
    raw = await chat.send_message(
        UserMessage(text=f"Source content:\n\n{source_text}\n\nGenerate study material as JSON.")
    )
    data = parse_json_response(raw)
    data.setdefault("title", "Study Notes")
    data.setdefault("summary", "")
    data.setdefault("key_points", [])
    data.setdefault("flashcards", [])
    return data


async def _save_generated_deck(user_id: str, data: dict, override_title: Optional[str] = None) -> dict:
    deck_id = f"deck_{uuid.uuid4().hex[:12]}"
    title = override_title or data.get("title") or "Study Notes"
    summary = data.get("summary", "")
    deck_doc = {
        "id": deck_id,
        "user_id": user_id,
        "title": title,
        "subject": "AI Generated",
        "description": summary[:280],
        "color": "#A8E6CF",
        "card_count": 0,
        "created_at": utcnow(),
    }
    await db.decks.insert_one(deck_doc.copy())
    cards = []
    for fc in data.get("flashcards", []):
        front = (fc.get("front") or "").strip()
        back = (fc.get("back") or "").strip()
        if not front or not back:
            continue
        card = {
            "id": f"card_{uuid.uuid4().hex[:12]}",
            "deck_id": deck_id,
            "front": front,
            "back": back,
            "known": False,
            "created_at": utcnow(),
        }
        cards.append(card)
    if cards:
        await db.cards.insert_many([c.copy() for c in cards])
        await db.decks.update_one({"id": deck_id}, {"$set": {"card_count": len(cards)}})
    return {"deck_id": deck_id, "deck_title": title, "card_count": len(cards)}


@api.post("/ai/generate-from-text")
async def generate_from_text(req: GenerateFromTextReq, user: dict = Depends(current_user)):
    if not req.text or len(req.text.strip()) < 20:
        raise HTTPException(status_code=400, detail="Please provide more text (at least 20 chars).")
    try:
        data = await _generate_study_material(req.text)
    except Exception as e:
        logger.exception("generation failure")
        raise HTTPException(status_code=500, detail=f"AI generation failed: {str(e)[:200]}")

    deck_info = {"deck_id": None, "deck_title": None}
    if req.create_deck:
        deck_info = await _save_generated_deck(user["user_id"], data, override_title=req.title)
    return {
        "title": req.title or data.get("title"),
        "summary": data.get("summary", ""),
        "key_points": data.get("key_points", []),
        "flashcards": data.get("flashcards", []),
        **deck_info,
    }


@api.post("/ai/transcribe-and-generate")
async def transcribe_and_generate(
    file: UploadFile = File(...),
    user: dict = Depends(current_user),
):
    allowed_ext = {"mp3", "mp4", "mpeg", "mpga", "m4a", "wav", "webm"}
    filename = file.filename or "recording.m4a"
    ext = filename.rsplit(".", 1)[-1].lower()
    if ext not in allowed_ext:
        ext = "m4a"
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio file")
    if len(data) > 25 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio too large (>25MB)")

    # Write to temp file
    with tempfile.NamedTemporaryFile(delete=False, suffix=f".{ext}") as tmp:
        tmp.write(data)
        tmp_path = tmp.name

    try:
        stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
        # OpenAI SDK requires a file-like object, bytes, PathLike, or tuple.
        # Passing a plain str fails — use Pathlib.Path which is PathLike.
        from pathlib import Path as _Path
        result = await stt.transcribe(file=_Path(tmp_path), model="whisper-1", response_format="json")
        # result may be pydantic-like or dict
        transcript = ""
        if hasattr(result, "text"):
            transcript = result.text
        elif isinstance(result, dict):
            transcript = result.get("text", "")
        else:
            transcript = str(result)
    except Exception as e:
        logger.exception("transcription failure")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)[:200]}")
    finally:
        try:
            os.unlink(tmp_path)
        except Exception:
            pass

    if not transcript or len(transcript.strip()) < 10:
        raise HTTPException(status_code=400, detail="Transcript too short to generate a study guide")

    try:
        gen = await _generate_study_material(transcript)
    except Exception as e:
        logger.exception("generation after transcription failed")
        raise HTTPException(status_code=500, detail=f"AI generation failed: {str(e)[:200]}")

    deck_info = await _save_generated_deck(user["user_id"], gen)
    return {
        "transcript": transcript,
        "title": gen.get("title"),
        "summary": gen.get("summary", ""),
        "key_points": gen.get("key_points", []),
        "flashcards": gen.get("flashcards", []),
        **deck_info,
    }


# ============ Subscriptions / Ace+ ============
PRICE_MAP = {
    "monthly": {"label": "Monthly", "amount_cents": 499, "interval": "month", "stripe_price_env": "STRIPE_PRICE_MONTHLY"},
    "yearly": {"label": "Yearly", "amount_cents": 3999, "interval": "year", "stripe_price_env": "STRIPE_PRICE_YEARLY"},
}


def _is_pro(user: dict) -> bool:
    sub = user.get("subscription") or {}
    if sub.get("status") not in ("active", "trialing"):
        return False
    end = sub.get("current_period_end")
    if end:
        if isinstance(end, str):
            try:
                end = datetime.fromisoformat(end.replace("Z", "+00:00"))
            except Exception:
                end = None
        if end and end.tzinfo is None:
            end = end.replace(tzinfo=timezone.utc)
        if end and end < utcnow():
            return False
    return True


async def _ai_usage_this_month(user_id: str) -> int:
    today = utcnow()
    start = datetime(today.year, today.month, 1, tzinfo=timezone.utc)
    return await db.chat_messages.count_documents(
        {"user_id": user_id, "role": "user", "created_at": {"$gte": start}}
    )


class CheckoutReq(BaseModel):
    plan: Literal["monthly", "yearly"]
    success_url: str
    cancel_url: str


@api.post("/billing/checkout")
async def create_checkout(req: CheckoutReq, user: dict = Depends(current_user)):
    """Create a Stripe Checkout Session for subscription.

    With ENABLE_MOCK_BILLING set, returns a self-resolving URL that activates
    Pro immediately so the paywall UX is testable end-to-end. That flag is
    opt-in: a deployment missing its Stripe key fails closed rather than
    silently giving every user a free subscription.
    """
    plan_info = PRICE_MAP[req.plan]

    if ENABLE_MOCK_BILLING:
        # Dev/preview path: hand back a self-resolving URL that flips Pro on this user.
        token = uuid.uuid4().hex
        await db.mock_checkout.insert_one(
            {
                "token": token,
                "user_id": user["user_id"],
                "plan": req.plan,
                "created_at": utcnow(),
            }
        )
        return {
            "url": f"/api/billing/mock-complete?token={token}",
            "mock": True,
            "plan": req.plan,
            "amount_cents": plan_info["amount_cents"],
        }

    if not STRIPE_SECRET_KEY:
        logger.error("checkout requested but STRIPE_SECRET_KEY is not configured")
        raise HTTPException(status_code=503, detail="Payments are not available right now.")

    price_id = os.environ.get(plan_info["stripe_price_env"], "")
    if not price_id:
        raise HTTPException(status_code=500, detail=f"Missing {plan_info['stripe_price_env']} in env")

    try:
        session = stripe.checkout.Session.create(
            mode="subscription",
            payment_method_types=["card"],
            line_items=[{"price": price_id, "quantity": 1}],
            client_reference_id=user["user_id"],
            customer_email=user["email"],
            success_url=req.success_url,
            cancel_url=req.cancel_url,
            allow_promotion_codes=True,
        )
    except Exception as e:
        logger.exception("stripe checkout error")
        raise HTTPException(status_code=500, detail=f"Stripe error: {str(e)[:200]}")

    return {"url": session.url, "mock": False, "plan": req.plan}


@api.get("/billing/mock-complete")
async def mock_complete(token: str):
    """Self-serve mock success endpoint for dev. Activates Pro on the user."""
    if not ENABLE_MOCK_BILLING:
        raise HTTPException(status_code=404, detail="Not found")
    rec = await db.mock_checkout.find_one({"token": token}, {"_id": 0})
    if not rec:
        raise HTTPException(status_code=404, detail="Invalid token")
    plan = rec["plan"]
    days = 30 if plan == "monthly" else 365
    sub = {
        "id": f"sub_mock_{uuid.uuid4().hex[:10]}",
        "status": "active",
        "plan": plan,
        "price_id": f"mock_{plan}",
        "current_period_end": utcnow() + timedelta(days=days),
        "cancel_at_period_end": False,
        "provider": "mock",
    }
    await db.users.update_one(
        {"user_id": rec["user_id"]},
        {"$set": {"subscription": sub, "stripe_customer_id": f"cus_mock_{rec['user_id']}"}},
    )
    await db.mock_checkout.delete_one({"token": token})
    # Return a tiny HTML page that closes itself / shows success
    from fastapi.responses import HTMLResponse
    html = f"""<!doctype html><html><head><title>Ace+ Activated</title>
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>body{{font-family:-apple-system,sans-serif;background:#FFFDF8;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}}
    .card{{border:2px solid #0F172A;border-radius:16px;background:#FFD35A;padding:32px;max-width:340px;text-align:center;box-shadow:6px 6px 0 #0F172A}}
    h1{{margin:0 0 8px;font-size:28px;color:#0F172A}}p{{color:#0F172A;margin:6px 0 18px}}
    a{{display:inline-block;background:#fff;border:2px solid #0F172A;border-radius:10px;padding:10px 20px;text-decoration:none;color:#0F172A;font-weight:800}}</style></head>
    <body><div class="card"><h1>You're Ace+ ✨</h1><p>{plan.title()} plan activated</p>
    <a href="javascript:window.close();history.back();">Return to app</a></div></body></html>"""
    return HTMLResponse(content=html)


@api.post("/billing/webhook")
async def stripe_webhook(request: Request):
    """Stripe webhook handler. Updates user subscription state on events."""
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")

    # Every event here grants or revokes a paid subscription, so an unsigned
    # payload is never trusted: without a configured secret the endpoint is
    # closed rather than accepting whatever was posted to it.
    if not STRIPE_WEBHOOK_SECRET:
        logger.error("webhook received but STRIPE_WEBHOOK_SECRET is not configured; rejecting")
        raise HTTPException(status_code=503, detail="Webhook not configured")

    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except Exception as e:
        logger.warning("rejected webhook with invalid signature: %s", e)
        raise HTTPException(status_code=400, detail="Invalid signature")

    etype = event.get("type")
    obj = event.get("data", {}).get("object", {})

    if etype == "checkout.session.completed":
        uid = obj.get("client_reference_id")
        customer = obj.get("customer")
        sub_id = obj.get("subscription")
        if uid:
            await db.users.update_one(
                {"user_id": uid},
                {"$set": {"stripe_customer_id": customer, "subscription": {"id": sub_id, "status": "active", "provider": "stripe"}}},
            )
    elif etype in ("customer.subscription.updated", "customer.subscription.created", "customer.subscription.deleted"):
        customer = obj.get("customer")
        status = obj.get("status", "canceled" if etype.endswith("deleted") else "active")
        items = obj.get("items", {}).get("data", [])
        price_id = items[0]["price"]["id"] if items else None
        end_ts = obj.get("current_period_end")
        end = datetime.fromtimestamp(end_ts, tz=timezone.utc) if end_ts else None
        await db.users.update_one(
            {"stripe_customer_id": customer},
            {
                "$set": {
                    "subscription": {
                        "id": obj.get("id"),
                        "status": status,
                        "price_id": price_id,
                        "current_period_end": end,
                        "cancel_at_period_end": obj.get("cancel_at_period_end", False),
                        "provider": "stripe",
                    }
                }
            },
        )
    return {"received": True}


@api.post("/billing/cancel")
async def cancel_subscription(user: dict = Depends(current_user)):
    """Cancel active subscription. For mock subs, simply clear; for stripe, mark cancel_at_period_end."""
    sub = user.get("subscription") or {}
    if sub.get("provider") == "stripe" and sub.get("id"):
        try:
            stripe.Subscription.modify(sub["id"], cancel_at_period_end=True)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Stripe error: {str(e)[:200]}")
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {"subscription.cancel_at_period_end": True}},
        )
    else:
        # mock or no real provider — clear immediately
        await db.users.update_one({"user_id": user["user_id"]}, {"$unset": {"subscription": ""}})
    return {"ok": True}


@api.get("/billing/status")
async def billing_status(user: dict = Depends(current_user)):
    sub = user.get("subscription") or {}
    is_pro = _is_pro(user)
    usage = await _ai_usage_this_month(user["user_id"])
    return {
        "is_pro": is_pro,
        "plan": sub.get("plan") or sub.get("price_id"),
        "status": sub.get("status"),
        "current_period_end": sub.get("current_period_end"),
        "cancel_at_period_end": sub.get("cancel_at_period_end", False),
        "ai_messages_used": usage,
        "ai_messages_limit": FREE_AI_MESSAGE_LIMIT,
        "pricing": {
            "monthly": {"amount_cents": 499, "currency": "USD", "interval": "month"},
            "yearly": {"amount_cents": 3999, "currency": "USD", "interval": "year", "save_percent": 33},
        },
    }


@api.get("/")
async def root():
    return {"app": "Kvant", "status": "ok"}


# ============ Startup ============
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.decks.create_index([("user_id", 1), ("created_at", -1)])
    await db.cards.create_index("deck_id")
    await db.chat_messages.create_index([("session_key", 1), ("created_at", 1)])
    await db.study_log.create_index([("user_id", 1), ("created_at", -1)])


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


app.include_router(api)

# Origins come from the environment so production can be locked to its own
# domains. The wildcard fallback is paired with allow_credentials=False —
# browsers reject "*" plus credentials, and the app authenticates with a
# Bearer token rather than cookies, so nothing needs credentialed CORS.
_cors_origins = [o.strip() for o in os.environ.get("CORS_ALLOW_ORIGINS", "").split(",") if o.strip()]

if _cors_origins:
    logger.info("CORS restricted to: %s", ", ".join(_cors_origins))
else:
    logger.warning("CORS_ALLOW_ORIGINS is unset — allowing any origin. Set it in production.")

app.add_middleware(
    CORSMiddleware,
    allow_credentials=bool(_cors_origins),
    allow_origins=_cors_origins or ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
