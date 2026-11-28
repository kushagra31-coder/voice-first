import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from "express";
import type { ApiError, ErrorCode } from "@app/shared";

/** Throw this anywhere in a route/service; the error middleware turns it into the contract error shape. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** Wrap async route handlers so thrown errors reach the error middleware. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiError = { error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.path} not found` } };
  res.status(404).json(body);
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    const body: ApiError = { error: { code: err.code, message: err.message } };
    res.status(err.status).json(body);
    return;
  }
  // Malformed JSON body from express.json()
  if (err && typeof err === "object" && "type" in err && err.type === "entity.parse.failed") {
    const body: ApiError = { error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" } };
    res.status(400).json(body);
    return;
  }
  console.error("[api] unhandled error:", err);
  const body: ApiError = { error: { code: "INTERNAL", message: "Something went wrong" } };
  res.status(500).json(body);
};
