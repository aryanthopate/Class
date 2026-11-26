import type { FastifyError, FastifyInstance } from "fastify";
import { ZodError } from "zod";

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error: FastifyError | Error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      });
    }

    const statusCode =
      "statusCode" in error && typeof error.statusCode === "number"
        ? error.statusCode
        : 500;

    if (statusCode >= 500) {
      request.log.error({ err: error.message }, "Unhandled server error");
    }

    return reply.code(statusCode).send({
      error: statusCode >= 500 ? "Internal server error" : error.message,
      code: "code" in error ? error.code : undefined,
    });
  });
}
