import "server-only";
import { db } from "./db";

/** The single settings row, created with defaults on first use. */
export async function getSettings() {
  return (
    (await db.settings.findUnique({ where: { id: "global" } })) ??
    (await db.settings.upsert({ where: { id: "global" }, create: { id: "global" }, update: {} }))
  );
}
