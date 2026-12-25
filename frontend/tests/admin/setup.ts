import { API, compose, enquiry, password, PEOPLE, send, signedIn, tokenFor } from "./backend";

/** Starts the throwaway server, invites one person per role and sends a few enquiries. */
export default async function setup() {
  const stop = () => void compose("down", "-v", "--timeout", "1");
  try {
    compose("up", "-d", "--quiet-pull");
    for (let i = 0; ; i++) {
      if (await fetch(API.replace("/api/v1", "/actuator/health")).then((r) => r.ok, () => false)) break;
      if (i > 90) throw new Error("The test API did not start");
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const admin = await signedIn("SUPER_ADMIN");
    for (const role of ["SALES", "CONTENT"] as const) {
      await admin("/admin/users", "POST", { ...PEOPLE[role], role, active: true });
      await send("/auth/reset-password", "POST", { token: await tokenFor(PEOPLE[role].email), password: password() });
    }
    await enquiry("Ravi Example", { city: "Jaipur", machine: "Bridge saw", material: "Granite", message: "Please send a price.", utmSource: "google" });
    await enquiry("Meena Example", { city: "Jodhpur", locale: "hi", email: "meena@example.com" });
    await enquiry("Arjun Example", { city: "Jaipur", utmSource: "indiamart" });
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
