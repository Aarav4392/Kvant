# Kvant

Flashcards with an AI study tutor. Paste notes or record a lecture, get a study
guide and a deck of cards back, then review them with spaced prioritisation.

- **frontend/** — Expo (React Native) app targeting iOS, Android and web
- **backend/** — FastAPI service backed by MongoDB

## Running locally

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env      # then fill in the values
uvicorn server:app --reload --port 8000
```

Required variables are listed in `backend/.env.example`. `MONGO_URL`,
`DB_NAME`, `JWT_SECRET` and `EMERGENT_LLM_KEY` have no defaults — the process
exits at import if any is missing.

Generate a session-signing secret with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### Frontend

```bash
cd frontend
yarn install
cp .env.example .env      # point EXPO_PUBLIC_BACKEND_URL at your API
yarn web                  # or: yarn ios / yarn android
```

Anything prefixed `EXPO_PUBLIC_` is embedded in the shipped JavaScript bundle
and readable by anyone using the app. Never put a secret behind that prefix.

## Tests

```bash
python backend_test.py    # integration tests; expects the API on :8001
cd frontend && npx tsc --noEmit && npx expo lint
```

## Before publishing

Some of these need credentials or console access and can only be done by the
project owner.

- [ ] **Rotate every secret that was previously committed** — `JWT_SECRET`,
      `EMERGENT_LLM_KEY`, the MongoDB credentials in `MONGO_URL`, and
      `EXPO_TOKEN`. They are in the repository's git history, so removing the
      files is not sufficient. Rotating `JWT_SECRET` signs all users out, which
      is the intended effect.
- [ ] **Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and both price IDs.**
      Checkout returns 503 without them, and the webhook rejects every event
      without the signing secret — both fail closed on purpose.
- [ ] **Leave `ENABLE_MOCK_BILLING` off.** It lets any signed-in user activate
      Pro without paying; it exists for local development only.
- [ ] **Set `CORS_ALLOW_ORIGINS`** to your real domains. Unset means any origin
      is allowed.
- [ ] **Replace the OAuth provider.** `OAUTH_SESSION_URL` and
      `EXPO_PUBLIC_OAUTH_URL` default to a shared preview service, so users'
      Google sign-in currently flows through infrastructure you do not control.
      Register your own OAuth client and point both at it.
- [ ] **Move off the preview API host.** `EXPO_PUBLIC_BACKEND_URL` should be
      your own deployment, not a `*.preview.emergentagent.com` URL.
- [ ] **Run `eas init`** to attach a real EAS project id, then
      `eas build --profile production`. Bundle identifiers (`com.kvant.app` on
      both platforms) are set in `app.json` — change them before the first
      store submission if you want a different id, since they cannot be changed
      afterwards.
- [ ] Review the microphone permission copy in `app.json`; App Store review
      rejects builds whose usage strings do not describe the actual use.
