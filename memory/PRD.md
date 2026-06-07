# StudyAce - Product Requirements

## Overview
StudyAce is a React Native Expo mobile + web study app that combines flashcards, an AI tutor, and AI-driven study material generation from notes or audio recordings.

## Tech Stack
- Frontend: Expo SDK 54 + Expo Router (file-based), React Native
- Backend: FastAPI + MongoDB (motor async)
- AI: Claude Sonnet 4.5 (via emergentintegrations) for chat + study guide / flashcard generation
- Speech-to-Text: OpenAI Whisper-1 (via emergentintegrations) for audio → transcript
- Auth: Email/password (JWT, bcrypt) + Emergent-managed Google Sign-in
- Universal LLM key: EMERGENT_LLM_KEY

## Features Implemented
1. **Auth**: Email/password signup & login (JWT + bcrypt) + Emergent-managed Google sign-in
2. **Home Dashboard**: Greeting, streak banner with daily goal progress, quick actions (Record Audio, Paste Notes, AI Tutor, New Deck), recent decks list
3. **Decks tab**: Full deck list with card counts, pull-to-refresh
4. **Deck detail**: Add cards manually, delete deck, "Study Now" CTA
5. **Study mode**: Tap to flip, mark Known/Review, progress bar, smart prioritization (unknown first), completion screen with stats
6. **AI Tutor**: Persistent chat (per-user/per-session), message bubbles, suggestion pills, Claude Sonnet 4.5
7. **Paste Notes**: Paste any text → AI summary + key points + auto-created deck with flashcards
8. **Record Audio**: Record (expo-audio) or upload audio file → Whisper-1 transcription → AI-generated study guide + flashcards deck
9. **Profile**: User info + Stats dashboard (streak, mastery %, decks, cards, longest streak, today's progress), sign out
10. **Gamification**: Daily streak tracking (auto-reset if missed), longest streak record, mastery % across all cards, daily goal progress

## Design System
Neo-Brutalist Pastel: hard 4px offset shadows, 2px dark borders, soft pastel surfaces (#FFD35A, #A8E6CF, #D1C4E9, #FF8A65 on #FFFDF8).

## Key API Endpoints
- POST /api/auth/register, /api/auth/login, /api/auth/google, GET /api/auth/me, POST /api/auth/logout
- GET/POST /api/decks, GET/DELETE /api/decks/{id}
- GET/POST /api/decks/{id}/cards, PUT/DELETE /api/cards/{id}
- POST /api/ai/chat, GET /api/ai/chat/{session_id}
- POST /api/ai/generate-from-text
- POST /api/ai/transcribe-and-generate (multipart audio upload)
