import { readLocalObject } from "@/server/storage";

/** Serves locally stored public photos (development, when Cloudinary is not configured). */
export async function GET(_req: Request, ctx: RouteContext<"/files/[...key]">) {
  const { key } = await ctx.params;
  const path = key.join("/");
  if (!path.startsWith("public/")) return new Response("Not found", { status: 404 });
  const file = await readLocalObject(path);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.body), {
    headers: { "content-type": file.contentType, "cache-control": "public, max-age=31536000, immutable" },
  });
}
