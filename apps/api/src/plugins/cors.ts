import type { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import { getAllowedOrigins } from "../env.js";

export async function registerCors(app: FastifyInstance) {
  const allowed = getAllowedOrigins();

  await app.register(cors, {
    origin(origin, cb) {
      // Allow server-to-server / curl without Origin header only in non-browser health checks;
      // browsers always send Origin.
      if (!origin) {
        cb(null, true);
        return;
      }
      if (allowed.includes(origin)) {
        cb(null, true);
        return;
      }
      cb(new Error(`Origin ${origin} is not allowed by CORS`), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });
}
