import type { FastifyInstance } from "fastify";

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async () => {
    return {
      status: "ok",
      service: "classefy-api",
      timestamp: new Date().toISOString(),
    };
  });

  app.get(
    "/me",
    { preHandler: [app.authenticate] },
    async (request) => {
      return {
        profile: request.auth!.profile,
      };
    }
  );
}
