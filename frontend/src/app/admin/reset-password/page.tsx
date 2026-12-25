import type { Metadata } from "next";
import { ResetForm } from "@/admin/sign-in";

export const metadata: Metadata = { title: "Choose a password" };

export default function ResetPasswordPage() {
  return <ResetForm />;
}
