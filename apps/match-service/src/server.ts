import { serve } from "@hono/node-server";
import app from "./app";

const port = Number(process.env.PORT ?? 4008);
serve({ fetch: app.fetch, port }, () => console.log("✅ match-service chạy tại http://localhost:" + port + "/swagger"));
