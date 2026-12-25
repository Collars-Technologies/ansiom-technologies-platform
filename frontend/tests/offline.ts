import dns from "node:dns";
import { pathToFileURL } from "node:url";

/** Browsers: every address outside this computer goes to a door that does not exist. */
export const OFFLINE = { server: "http://127.0.0.1:9", bypass: "localhost,127.0.0.1,[::1],host.docker.internal" };
/** The test website: see offline.mjs. */
export const OFFLINE_NODE = `--import ${pathToFileURL("tests/offline.mjs").href}`;

// "localhost" has two addresses, and another project's website may answer at the second one (IPv6).
dns.setDefaultResultOrder("ipv4first");
/** For Chrome: always the website of this project. */
export const OUR_WEBSITE = "MAP localhost:3010 127.0.0.1:3010";
