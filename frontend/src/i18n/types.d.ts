import type messages from "../../messages/en.json";
import type { Locale } from "./routing";

// Makes a misspelled text key a build error.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
