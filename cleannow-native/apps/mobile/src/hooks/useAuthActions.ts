import { useMutation } from "@tanstack/react-query";
import type { AuthResponse } from "@cleannow/shared";
import { api } from "../lib/api";
import { clearCache } from "../lib/queryClient";
import { useLive } from "../store/live";
import { useOrderDraft } from "../store/orderDraft";
import { useSession } from "../store/session";
import { stopTrip } from "../store/trip";

async function openSession(auth: AuthResponse): Promise<void> {
  await clearCache();
  await useSession.getState().signIn(auth);
}

export function useAuthActions() {
  const login = useMutation({ mutationFn: api.login, onSuccess: openSession });
  const register = useMutation({ mutationFn: api.register, onSuccess: openSession });
  const demo = useMutation({ mutationFn: api.demoLogin, onSuccess: openSession });
  return { login, register, demo };
}

export async function signOut(): Promise<void> {
  const refreshToken = useSession.getState().tokens?.refreshToken;
  // Révoque la session côté serveur ; sans réseau, elle expirera d'elle-même.
  if (refreshToken) void api.logout(refreshToken).catch(() => undefined);
  stopTrip();
  await useSession.getState().signOut();
  useLive.getState().reset();
  useOrderDraft.getState().reset();
  await clearCache();
}
