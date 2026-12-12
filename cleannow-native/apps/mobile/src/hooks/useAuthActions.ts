import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AuthResponse, DemoAccountKey, LoginInput, RegisterInput } from "@cleannow/shared";
import { api } from "../lib/api";
import { useSession } from "../store/session";

export function useAuthActions() {
  const queryClient = useQueryClient();
  const signIn = useSession((s) => s.signIn);

  const onSuccess = async (auth: AuthResponse) => {
    queryClient.clear();
    await signIn(auth);
  };

  const login = useMutation({ mutationFn: (input: LoginInput) => api.login(input), onSuccess });
  const register = useMutation({ mutationFn: (input: RegisterInput) => api.register(input), onSuccess });
  const demo = useMutation({ mutationFn: (account: DemoAccountKey) => api.demoLogin(account), onSuccess });

  return { login, register, demo };
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const signOut = useSession((s) => s.signOut);
  return async () => {
    await signOut();
    queryClient.clear();
  };
}
