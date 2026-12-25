import dns from "node:dns";
import { syncBuiltinESMExports } from "node:module";
import net from "node:net";

// Loaded into the test website before anything else. Nothing may leave this computer.
const LOCAL = /^(localhost|127\.0\.0\.1|::1|\[::1\]|host\.docker\.internal)$/;
const refuse = (what) => new Error(`Blocked during tests: ${what}`);

// 1. No connection to another computer, whichever library asks.
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const [options] = Array.isArray(args[0]) ? args[0] : args;
  const host = typeof options === "object" ? options.host : typeof args[1] === "string" ? args[1] : undefined;
  if (host && !LOCAL.test(host)) {
    process.nextTick(() => this.destroy(refuse(host)));
    return this;
  }
  return connect.apply(this, args);
};

// 2. No question to a name server either.
const lookup = dns.lookup;
dns.lookup = (name, options, callback) => {
  const done = callback ?? options;
  return LOCAL.test(name) ? lookup("localhost", ...(callback ? [options] : []), done) : done(refuse(name));
};
syncBuiltinESMExports();
