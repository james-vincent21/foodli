import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { privateDocumentUrl, readLocalObject } from "@/server/storage";

/** Admin-only: opens a vendor's ID or licence upload (a 10-minute signed link on Cloudinary). */
export async function GET(_req: Request, ctx: RouteContext<"/admin/vendors/[id]/document">) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const { id } = await ctx.params;
  const vendor = await db.vendor.findUnique({ where: { id }, select: { idDocumentKey: true } });
  const key = vendor?.idDocumentKey;
  if (!key) return new Response("No document", { status: 404 });

  const signed = privateDocumentUrl(key);
  if (signed) return Response.redirect(signed, 302);

  const file = await readLocalObject(key);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.body), {
    headers: { "content-type": file.contentType, "cache-control": "private, no-store", "content-disposition": "inline" },
  });
}
