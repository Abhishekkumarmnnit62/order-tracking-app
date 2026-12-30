import express from "express";
import path from "node:path";
import { api } from "./routes/api";
import { handleError } from "./middleware/errors";
export const app = express();
app.disable("x-powered-by");
app.use(
  "/api",
  (_, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  express.json({ limit: "16kb" }),
  api,
  (_, res) => {
    res.status(404).json({ error: "Route not found" });
  },
);
const web = path.resolve("../frontend/dist");
app.use(express.static(web));
app.get(["/", "/orders/:id", "/priority", "/track"], (_, res) =>
  res.sendFile(path.join(web, "index.html")),
);
app.use(handleError);
