import { execFileSync, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import http from "node:http";
import { OFFLINE_NODE } from "../offline";

const SITE = "http://localhost:3170";
const CONTROL = 3171;
const NEXT = "node_modules/next/dist/bin/next";

/** Builds and starts the test website. Tests run in other processes and restart it through a small door. */
export async function startWebsite(): Promise<() => void> {
  const env = {
    ...process.env,
    NEXT_DIST_DIR: ".next-test",
    NEXT_PUBLIC_API_URL: `http://localhost:${process.env.TEST_API_PORT}/api/v1`,
    NEXT_PUBLIC_SITE_URL: SITE,
    REVALIDATE_SECRET: process.env.TEST_SECRET,
    NODE_OPTIONS: OFFLINE_NODE,
  };
  // Another program on this port would be tested by mistake.
  if (await fetch(SITE).then(() => true, () => false)) throw new Error(`Another program already uses ${SITE}`);
  let website: ReturnType<typeof spawn> | undefined;
  const start = async () => {
    website = spawn(process.execPath, [NEXT, "start", "-p", "3170"], { env, stdio: "ignore" });
    for (let i = 0; !(await fetch(SITE).then((r) => r.ok, () => false)); i++) {
      if (i > 60) throw new Error("The test website did not start");
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };
  const door = http.createServer(async (_, response) => {
    const ended = new Promise((resolve) => website?.once("exit", resolve));
    website?.kill();
    await ended;
    response.end(await start().then(() => "ok", String));
  });
  const stop = () => {
    website?.kill();
    door.close();
  };
  try {
    rmSync(".next-test", { recursive: true, force: true });
    execFileSync(process.execPath, [NEXT, "build"], { env, stdio: ["ignore", "ignore", "inherit"] });
    await start();
    await new Promise<void>((resolve) => door.listen(CONTROL, "127.0.0.1", resolve));
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}

export async function restartWebsite() {
  const answer = await (await fetch(`http://127.0.0.1:${CONTROL}`)).text();
  if (answer !== "ok") throw new Error(answer);
}
