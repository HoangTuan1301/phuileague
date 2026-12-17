import { serve } from "@hono/node-server";
import app from "./app";

const port = Number(process.env.PORT ?? 4009);
serve({ fetch: app.fetch, port }, () => console.log("✅ tournament-service chạy tại http://localhost:" + port + "/swagger"));
