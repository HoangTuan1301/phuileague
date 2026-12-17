import { serve } from "@hono/node-server";
import app from "./app";

const port = Number(process.env.PORT ?? 4002);
serve({ fetch: app.fetch, port }, () => console.log("✅ venue-service chạy tại http://localhost:" + port + "/swagger"));
