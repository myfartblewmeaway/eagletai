import { createServer } from "node:http";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import express from "express";
import { onRequestPost } from "./edge-functions/api/chat.js";

const app = express();

app.post("/api/chat", express.raw({ type: "*/*", limit: "200kb" }), async (req, res) => {
  const abort = new AbortController();
  res.on("close", () => abort.abort());
  try {
    const request = new Request("http://localhost/api/chat", { method: "POST", body: req.body, signal: abort.signal });
    const reply = await onRequestPost({ request, env: process.env });
    res.status(reply.status).set(Object.fromEntries(reply.headers));
    const stream = Readable.fromWeb(reply.body);
    stream.on("error", () => res.destroy());
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  } catch {
    if (!res.headersSent) res.status(502).send("Could not reach NVIDIA.");
  }
});

app.use(express.static(fileURLToPath(new URL("./public", import.meta.url))));

const server = createServer(app);
const port = process.env.PORT || 8080;
server.listen(port, () => console.log(`Eaglet running at http://localhost:${port}`));
