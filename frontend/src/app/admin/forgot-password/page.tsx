import type { Metadata } from "next";
import { ForgotForm } from "@/admin/sign-in";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return <ForgotForm />;
}
