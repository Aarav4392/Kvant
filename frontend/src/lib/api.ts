import { storage } from "@/src/utils/storage";
import { Platform } from "react-native";
import Constants from "expo-constants";

// Get the proper base URL for API calls
function getBaseUrl(): string {
  // For web, use the EXPO_PUBLIC_BACKEND_URL or empty string for relative URL
  if (Platform.OS === "web") {
    return process.env.EXPO_PUBLIC_BACKEND_URL || "";
  }
  
  // For mobile (Expo Go), use environment variable first (deployment-ready)
  const envBackendUrl = process.env.EXPO_PUBLIC_BACKEND_URL;
  if (envBackendUrl) {
    console.log("[API] Using env EXPO_PUBLIC_BACKEND_URL:", envBackendUrl);
    return envBackendUrl;
  }
  
  // For Emergent platform, the preview URL follows a pattern based on hostUri
  // hostUri is like "krvq-x8-anonymous-3000.exp.direct:80"
  // We need to convert to the preview URL that has the /api proxy
  const debuggerHost = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.debuggerHost;
  
  if (debuggerHost) {
    // Extract the unique ID from the exp.direct URL and construct preview URL
    // Pattern: {id}-x8-anonymous-3000.exp.direct -> {id}.preview.emergentagent.com
    const host = debuggerHost.split(":")[0];
    const idMatch = host.match(/^([a-z0-9-]+)-x8-anonymous/i);
    
    if (idMatch && idMatch[1]) {
      // This is an Emergent preview - use the preview domain which has /api proxy
      const previewUrl = `https://${idMatch[1]}.preview.emergentagent.com`;
      console.log("[API] Using Emergent preview URL:", previewUrl);
      return previewUrl;
    }
    
    // Fallback to direct exp.direct URL (may not work for API calls)
    console.log("[API] Falling back to exp.direct URL:", `https://${host}`);
    return `https://${host}`;
  }
  
  // Final fallback
  console.log("[API] No backend URL configured, using relative path");
  return "";
}

const BASE = getBaseUrl();
const TOKEN_KEY = "kvant_token";

export type ApiUser = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
};

export type Folder = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  deck_count: number;
  created_at: string;
};

export type Deck = {
  id: string;
  user_id: string;
  title: string;
  subject: string;
  description: string;
  color: string;
  card_count: number;
  folder_id?: string | null;
  created_at: string;
};

export type Card = {
  id: string;
  deck_id: string;
  front: string;
  back: string;
  known: boolean;
  created_at: string;
};

async function getToken(): Promise<string | null> {
  return await storage.secureGet(TOKEN_KEY, "");
}

export async function setToken(token: string | null) {
  if (token) {
    await storage.secureSet(TOKEN_KEY, token);
  } else {
    await storage.secureRemove(TOKEN_KEY);
  }
}

async function request<T = any>(
  path: string,
  opts: RequestInit = {},
): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const url = `${BASE}/api${path}`;
  console.log(`[API] ${opts.method || 'GET'} ${url}`);
  
  const res = await fetch(url, { ...opts, headers });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    console.log(`[API] Error ${res.status} for ${path}:`, data);
    const msg = (data && data.detail) || `HTTP ${res.status}`;
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  console.log(`[API] Success ${res.status} for ${path}`);
  return data as T;
}

export type BillingStatus = {
  is_pro: boolean;
  plan: string | null;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  ai_messages_used: number;
  ai_messages_limit: number;
  pricing: {
    monthly: { amount_cents: number; currency: string; interval: string };
    yearly: { amount_cents: number; currency: string; interval: string; save_percent: number };
  };
};

export const api = {
  // auth
  register: (email: string, password: string, name: string) =>
    request<{ token: string; user: ApiUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: ApiUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  googleAuth: (session_id: string) =>
    request<{ token: string; user: ApiUser }>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ session_id }),
    }),
  me: () => request<ApiUser>("/auth/me"),
  logout: () => request("/auth/logout", { method: "POST" }),

  // decks
  listDecks: () => request<Deck[]>("/decks"),
  getDeck: (id: string) => request<Deck>(`/decks/${id}`),
  createDeck: (data: { title: string; subject?: string; description?: string; color?: string; folder_id?: string }) =>
    request<Deck>("/decks", { method: "POST", body: JSON.stringify(data) }),
  deleteDeck: (id: string) => request(`/decks/${id}`, { method: "DELETE" }),
  moveDeckToFolder: (deck_id: string, folder_id: string | null) =>
    request(`/decks/${deck_id}/folder?folder_id=${folder_id || ""}`, { method: "PUT" }),
  listCards: (deck_id: string) => request<Card[]>(`/decks/${deck_id}/cards`),
  addCard: (deck_id: string, front: string, back: string) =>
    request<Card>(`/decks/${deck_id}/cards`, {
      method: "POST",
      body: JSON.stringify({ front, back }),
    }),
  updateCard: (id: string, data: Partial<Pick<Card, "front" | "back" | "known">>) =>
    request<Card>(`/cards/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteCard: (id: string) => request(`/cards/${id}`, { method: "DELETE" }),

  // folders
  listFolders: () => request<Folder[]>("/folders"),
  createFolder: (data: { name: string; color?: string }) =>
    request<Folder>("/folders", { method: "POST", body: JSON.stringify(data) }),
  deleteFolder: (id: string) => request(`/folders/${id}`, { method: "DELETE" }),

  // stats
  stats: () =>
    request<{
      total_decks: number;
      total_cards: number;
      known_cards: number;
      mastery_percent: number;
      cards_studied_today: number;
      current_streak: number;
      longest_streak: number;
      daily_goal: number;
    }>("/stats/me"),

  // billing
  billingStatus: () => request<BillingStatus>("/billing/status"),
  createCheckout: (plan: "monthly" | "yearly", success_url: string, cancel_url: string) =>
    request<{ url: string; mock?: boolean; plan: string }>("/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ plan, success_url, cancel_url }),
    }),
  cancelSubscription: () => request<{ ok: boolean }>("/billing/cancel", { method: "POST" }),

  // ai
  chat: (session_id: string, message: string) =>
    request<{ reply: string }>("/ai/chat", {
      method: "POST",
      body: JSON.stringify({ session_id, message }),
    }),
  getChatHistory: (session_id: string) =>
    request<{ role: "user" | "assistant"; text: string; created_at: string }[]>(
      `/ai/chat/${session_id}`,
    ),
  clearChatHistory: (session_id: string) =>
    request<{ deleted: number }>(`/ai/chat/${session_id}`, {
      method: "DELETE",
    }),
  getChatSessions: () =>
    request<{ session_id: string; preview: string; last_time: string; message_count: number }[]>(
      "/ai/sessions",
    ),
  generateFromText: (text: string, title?: string, create_deck = true) =>
    request<{
      title: string;
      summary: string;
      key_points: string[];
      flashcards: { front: string; back: string }[];
      deck_id?: string;
      deck_title?: string;
    }>("/ai/generate-from-text", {
      method: "POST",
      body: JSON.stringify({ text, title, create_deck }),
    }),
  transcribeAndGenerate: async (uri: string, name: string, mimeType: string) => {
    const token = await getToken();
    const form = new FormData();
    if (Platform.OS === "web") {
      // On web, uri is a blob: URL — fetch real Blob with true mime type
      const blob = await (await fetch(uri)).blob();
      const realType = blob.type || mimeType || "audio/webm";
      // Map mime to extension Whisper accepts
      const extMap: Record<string, string> = {
        "audio/webm": "webm",
        "audio/ogg": "ogg",
        "audio/mp4": "m4a",
        "audio/mpeg": "mp3",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
      };
      const baseType = realType.split(";")[0];
      const ext = extMap[baseType] || "webm";
      const fname = name.includes(".") ? name.replace(/\.[^.]+$/, `.${ext}`) : `${name}.${ext}`;
      form.append("file", blob, fname);
    } else {
      // Native: pass file ref directly
      // @ts-ignore RN FormData file shape
      form.append("file", { uri, name, type: mimeType });
    }
    const res = await fetch(`${BASE}/api/ai/transcribe-and-generate`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form as any,
    });
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) throw new Error(data?.detail || `HTTP ${res.status}`);
    return data as {
      transcript: string;
      title: string;
      summary: string;
      key_points: string[];
      flashcards: { front: string; back: string }[];
      deck_id: string;
      deck_title: string;
    };
  },
};
