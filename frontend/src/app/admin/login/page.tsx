import type { Metadata } from "next";
import { LoginForm } from "@/admin/sign-in";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return <LoginForm />;
}
