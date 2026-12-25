import { compose } from "../admin/backend";
import startBackend from "../admin/setup";
import { startWebsite } from "./website";

export default async function setup() {
  compose("build", "-q", "api");
  const stopBackend = await startBackend();
  try {
    const stopWebsite = await startWebsite();
    return () => {
      stopWebsite();
      stopBackend();
    };
  } catch (error) {
    stopBackend();
    throw error;
  }
}
