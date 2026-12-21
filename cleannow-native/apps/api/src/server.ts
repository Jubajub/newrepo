import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { createApp } from "./app";
import { env } from "./config/env";
import { prepareDatabase, prisma } from "./lib/prisma";
import { missions } from "./realtime/missions";
import { presence } from "./realtime/presence";
import { initSocket } from "./realtime/socket";
import { purgeExpiredSessions } from "./services/auth.service";
import { expireStaleRequests } from "./services/bookings.service";
import { dispatcher } from "./services/dispatch.service";

const EXPIRY_CHECK_MS = 60_000;
const SESSION_PURGE_MS = 3_600_000;

function every(ms: number, label: string, task: () => Promise<unknown>): NodeJS.Timeout {
  const timer = setInterval(() => {
    task().catch((err: unknown) => console.error(`[tâche] ${label} :`, err));
  }, ms);
  timer.unref();
  return timer;
}

function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((n): n is NonNullable<typeof n> => n !== undefined && n.family === "IPv4" && !n.internal)
    .map((n) => n.address);
}

export async function startServer(port = env.PORT): Promise<{ close: () => Promise<void>; port: number }> {
  // L'état temps réel est reconstruit depuis la base avant d'ouvrir le port.
  await prepareDatabase();
  await missions.start();
  await presence.start();
  await expireStaleRequests();
  await dispatcher.resume();

  const app = createApp();
  const httpServer = createServer(app);
  const io = initSocket(httpServer, env.CORS_ORIGIN);

  await new Promise<void>((resolve) => httpServer.listen(port, env.HOST, resolve));
  const tasks = [
    every(EXPIRY_CHECK_MS, "expiration des demandes", () => expireStaleRequests()),
    every(SESSION_PURGE_MS, "purge des sessions", purgeExpiredSessions),
  ];
  const address = httpServer.address();
  const actualPort = typeof address === "object" && address ? address.port : port;

  return {
    port: actualPort,
    close: async () => {
      tasks.forEach(clearInterval);
      dispatcher.stopAll();
      await io.close();
      await presence.stop();
      await prisma.$disconnect();
    },
  };
}

const isEntryPoint = process.argv[1]?.replace(/\\/g, "/").endsWith("src/server.ts") ?? false;

if (isEntryPoint) {
  startServer()
    .then(({ port, close }) => {
      console.log(`🧽 CleanNow API prête sur http://localhost:${port}`);
      console.log(`📚 Documentation Swagger : http://localhost:${port}/docs`);
      for (const ip of lanAddresses()) console.log(`📱 Depuis un smartphone (même Wi-Fi) : http://${ip}:${port}`);
      const shutdown = () => {
        void close().finally(() => process.exit(0));
      };
      process.on("SIGINT", shutdown);
      process.on("SIGTERM", shutdown);
    })
    .catch((err: unknown) => {
      console.error("❌ Impossible de démarrer l'API :", err);
      process.exit(1);
    });
}
