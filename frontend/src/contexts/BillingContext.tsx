import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, BillingStatus } from "@/src/lib/api";
import { useAuth } from "@/src/contexts/AuthContext";

type BillingCtx = {
  status: BillingStatus | null;
  isPro: boolean;
  /** AI messages used and allowed today — drives the tutor's usage meter. */
  used: number;
  limit: number;
  loading: boolean;
  refresh: () => Promise<void>;
};

const Ctx = createContext<BillingCtx | undefined>(undefined);

export function BillingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setStatus(null);
      return;
    }
    setLoading(true);
    try {
      setStatus(await api.billingStatus());
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <Ctx.Provider
      value={{
        status,
        isPro: !!status?.is_pro,
        used: status?.ai_messages_used ?? 0,
        limit: status?.ai_messages_limit ?? 0,
        loading,
        refresh,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useBilling() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useBilling must be used within BillingProvider");
  return c;
}
