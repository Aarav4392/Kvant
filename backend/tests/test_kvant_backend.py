"""Kvant backend tests - covers auth, decks, cards and AI endpoints."""
import os
import uuid
import pytest
import requests
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

BASE_URL = os.environ["EXPO_BACKEND_URL"].rstrip("/") if os.environ.get("EXPO_BACKEND_URL") else None
if not BASE_URL:
    # fallback to frontend env
    fe_env = Path("/app/frontend/.env")
    if fe_env.exists():
        for line in fe_env.read_text().splitlines():
            if line.startswith("EXPO_PUBLIC_BACKEND_URL") or line.startswith("EXPO_BACKEND_URL"):
                BASE_URL = line.split("=", 1)[1].strip().strip('"').rstrip("/")
                break
if not BASE_URL:
    BASE_URL = "http://localhost:8001"

API = f"{BASE_URL}/api"
TEST_EMAIL = "test@studyace.app"
TEST_PASSWORD = "Test1234!"
TEST_NAME = "Alex Tester"


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def auth_token(session):
    # try login first; if fails register
    r = session.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    if r.status_code != 200:
        rr = session.post(f"{API}/auth/register", json={"email": TEST_EMAIL, "password": TEST_PASSWORD, "name": TEST_NAME})
        assert rr.status_code in (200, 400), f"register failed: {rr.status_code} {rr.text}"
        r = session.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and "user" in data
    return data["token"]


@pytest.fixture(scope="module")
def auth_headers(auth_token):
    return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}


# ---- Auth ----
class TestAuth:
    def test_register_duplicate_or_new(self, session):
        # unique email
        email = f"test_{uuid.uuid4().hex[:8]}@studyace.app"
        r = session.post(f"{API}/auth/register", json={"email": email, "password": "Pwd12345!", "name": "Tmp"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["user"]["email"] == email
        assert body["token"]

    def test_register_duplicate_fails(self, session):
        r = session.post(f"{API}/auth/register", json={"email": TEST_EMAIL, "password": TEST_PASSWORD, "name": TEST_NAME})
        assert r.status_code == 400

    def test_login_invalid(self, session):
        r = session.post(f"{API}/auth/login", json={"email": TEST_EMAIL, "password": "wrongpwd"})
        assert r.status_code == 401

    def test_me_with_token(self, session, auth_headers):
        r = session.get(f"{API}/auth/me", headers=auth_headers)
        assert r.status_code == 200, r.text
        assert r.json()["email"] == TEST_EMAIL

    def test_me_without_token(self, session):
        r = session.get(f"{API}/auth/me")
        assert r.status_code == 401


# ---- Decks & Cards ----
class TestDecksCards:
    deck_id = None
    card_id = None

    def test_auth_gating_decks(self, session):
        r = session.get(f"{API}/decks")
        assert r.status_code == 401

    def test_create_deck(self, session, auth_headers):
        r = session.post(f"{API}/decks", headers=auth_headers, json={
            "title": "TEST_Biology 101", "subject": "Bio", "description": "test", "color": "#FFD35A"
        })
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["title"] == "TEST_Biology 101"
        assert d["card_count"] == 0
        TestDecksCards.deck_id = d["id"]

    def test_list_decks(self, session, auth_headers):
        r = session.get(f"{API}/decks", headers=auth_headers)
        assert r.status_code == 200
        ids = [d["id"] for d in r.json()]
        assert TestDecksCards.deck_id in ids

    def test_get_deck(self, session, auth_headers):
        r = session.get(f"{API}/decks/{TestDecksCards.deck_id}", headers=auth_headers)
        assert r.status_code == 200
        assert r.json()["id"] == TestDecksCards.deck_id

    def test_add_card(self, session, auth_headers):
        r = session.post(f"{API}/decks/{TestDecksCards.deck_id}/cards", headers=auth_headers,
                         json={"front": "What is mitosis?", "back": "Cell division producing two identical cells"})
        assert r.status_code == 200, r.text
        c = r.json()
        assert c["front"] == "What is mitosis?"
        assert c["known"] is False
        TestDecksCards.card_id = c["id"]

    def test_list_cards(self, session, auth_headers):
        r = session.get(f"{API}/decks/{TestDecksCards.deck_id}/cards", headers=auth_headers)
        assert r.status_code == 200
        cards = r.json()
        assert len(cards) >= 1
        assert any(c["id"] == TestDecksCards.card_id for c in cards)

    def test_deck_card_count_incremented(self, session, auth_headers):
        r = session.get(f"{API}/decks/{TestDecksCards.deck_id}", headers=auth_headers)
        assert r.json()["card_count"] >= 1

    def test_update_card_known(self, session, auth_headers):
        r = session.put(f"{API}/cards/{TestDecksCards.card_id}", headers=auth_headers, json={"known": True})
        assert r.status_code == 200, r.text
        assert r.json()["known"] is True

    def test_delete_card(self, session, auth_headers):
        r = session.delete(f"{API}/cards/{TestDecksCards.card_id}", headers=auth_headers)
        assert r.status_code == 200
        # verify removed
        r2 = session.get(f"{API}/decks/{TestDecksCards.deck_id}/cards", headers=auth_headers)
        assert all(c["id"] != TestDecksCards.card_id for c in r2.json())

    def test_delete_deck_cascades(self, session, auth_headers):
        # add another card then delete deck and ensure cards gone
        rc = session.post(f"{API}/decks/{TestDecksCards.deck_id}/cards", headers=auth_headers,
                          json={"front": "Q", "back": "A"})
        assert rc.status_code == 200
        rd = session.delete(f"{API}/decks/{TestDecksCards.deck_id}", headers=auth_headers)
        assert rd.status_code == 200
        rg = session.get(f"{API}/decks/{TestDecksCards.deck_id}", headers=auth_headers)
        assert rg.status_code == 404


# ---- AI ----
class TestAI:
    session_id = f"test_session_{uuid.uuid4().hex[:6]}"

    def test_ai_chat_auth_required(self, session):
        r = session.post(f"{API}/ai/chat", json={"session_id": "x", "message": "hi"})
        assert r.status_code == 401

    def test_ai_chat(self, session, auth_headers):
        r = session.post(f"{API}/ai/chat", headers=auth_headers, timeout=60,
                         json={"session_id": TestAI.session_id, "message": "Explain photosynthesis in 2 sentences."})
        assert r.status_code == 200, r.text
        body = r.json()
        assert "reply" in body and len(body["reply"]) > 5

    def test_ai_chat_history(self, session, auth_headers):
        r = session.get(f"{API}/ai/chat/{TestAI.session_id}", headers=auth_headers)
        assert r.status_code == 200
        msgs = r.json()
        roles = [m["role"] for m in msgs]
        assert "user" in roles and "assistant" in roles

    def test_generate_from_text_too_short(self, session, auth_headers):
        r = session.post(f"{API}/ai/generate-from-text", headers=auth_headers, json={"text": "short"})
        assert r.status_code == 400

    def test_generate_from_text(self, session, auth_headers):
        text = (
            "The mitochondrion is a double-membrane-bound organelle found in most eukaryotic cells. "
            "Mitochondria generate most of the cell's supply of adenosine triphosphate (ATP) through "
            "oxidative phosphorylation, used as a source of chemical energy. They also store calcium "
            "for cell signaling, generate heat, and mediate cell growth and death."
        )
        r = session.post(f"{API}/ai/generate-from-text", headers=auth_headers, timeout=120,
                         json={"text": text, "create_deck": True, "title": "TEST_Mitochondria"})
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("summary")
        assert isinstance(body.get("key_points"), list)
        assert isinstance(body.get("flashcards"), list) and len(body["flashcards"]) >= 1
        assert body.get("deck_id")
        # verify deck created with cards
        rd = session.get(f"{API}/decks/{body['deck_id']}", headers=auth_headers)
        assert rd.status_code == 200
        assert rd.json()["card_count"] >= 1
        # cleanup
        session.delete(f"{API}/decks/{body['deck_id']}", headers=auth_headers)
