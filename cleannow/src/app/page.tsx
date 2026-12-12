import { redirect } from "next/navigation";

/** La redirection selon la session est faite par `proxy.ts` ; repli vers /login. */
export default function Home() {
  redirect("/login");
}
