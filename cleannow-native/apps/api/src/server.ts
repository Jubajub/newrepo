import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { initSocket } from "./realtime/socket";

function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((n): n is NonNullable<typeof n> => n !== undefined && n.family === "IPv4" && !n.internal)
    .map((n) => n.address);
}

export async function startServer(port = env.PORT): Promise<{ close: () => Promise<void>; port: number }> {
  const app = createApp();
  const httpServer = createServer(app);
  const io = initSocket(httpServer, env.CORS_ORIGIN);

  await new Promise<void>((resolve) => httpServer.listen(port, env.HOST, resolve));
  const address = httpServer.address();
  const actualPort = typeof address === "object" && address ? address.port : port;

  return {
    port: actualPort,
    close: async () => {
      await io.close();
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
