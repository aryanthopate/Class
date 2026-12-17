import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { getApiEnv } from "./env.js";
import { registerCors } from "./plugins/cors.js";
import { registerErrorHandler } from "./plugins/error-handler.js";
import { authPlugin } from "./plugins/auth.js";
import { healthRoutes } from "./routes/health.js";
import { uploadRoutes } from "./routes/uploads.js";
import { recordingRoutes } from "./routes/recordings.js";
import { aiRoutes } from "./routes/ai.js";
import { attendanceRoutes } from "./routes/attendance.js";
import { adminRoutes } from "./routes/admin.js";
import { quizRoutes } from "./routes/quizzes.js";
import { onboardingRoutes } from "./routes/onboarding.js";
import { liveRoutes } from "./routes/live.js";
import { assignmentRoutes } from "./routes/assignments.js";

export async function buildServer() {
  const env = getApiEnv();

  const app = Fastify({
    bodyLimit: 1_048_576,
    logger: {
      level: env.NODE_ENV === "production" ? "info" : "debug",
      redact: ["req.headers.authorization", "req.headers.cookie"],
    },
  });

  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    reply.header("Cache-Control", "no-store");
    return payload;
  });

  registerErrorHandler(app);
  await registerCors(app);
  await app.register(rateLimit, {
    max: 120,
    timeWindow: "1 minute",
  });
  await app.register(authPlugin);
  await app.register(healthRoutes);
  await app.register(uploadRoutes);
  await app.register(recordingRoutes);
  await app.register(aiRoutes);
  await app.register(attendanceRoutes);
  await app.register(adminRoutes);
  await app.register(quizRoutes);
  await app.register(onboardingRoutes);
  await app.register(liveRoutes);
  await app.register(assignmentRoutes);

  return app;
}

async function start() {
  const env = getApiEnv();
  const app = await buildServer();
  try {
    await app.listen({ port: env.PORT, host: "0.0.0.0" });
    app.log.info(`Classefy API listening on port ${env.PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

const isDirectRun =
  process.argv[1]?.endsWith("server.js") || process.argv[1]?.endsWith("server.ts");
if (isDirectRun) {
  void start();
}
