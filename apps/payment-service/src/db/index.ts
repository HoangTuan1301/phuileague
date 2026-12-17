import { createDb } from "@sanbong/shared/server";
import * as schema from "./schema";

export const db = createDb(schema);
export * from "./schema";
