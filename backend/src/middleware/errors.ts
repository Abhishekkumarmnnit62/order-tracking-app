import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError)
    res.status(error.status).json({ error: error.message });
  else if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ["P2025", "P2034", "P1008"].includes(error.code)
  )
    res.status(409).json({ error: "Order changed or busy. Reload and retry." });
  else if (error.status >= 400 && error.status < 500)
    res.status(error.status).json({ error: "Invalid request" });
  else {
    console.error(error);
    res.status(500).json({ error: "Unexpected server error" });
  }
};
