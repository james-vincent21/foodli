import type { Metadata } from "next";
import { IconSelect } from "@/components/admin/icon-select";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader } from "@/components/ui/bits";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { PhotoPicker } from "@/components/ui/photo-picker";
import { cuisinePhotoAction, deleteCuisineAction, saveCuisineAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { publicUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Cuisines" };

export default async function AdminCuisinesPage() {
  await requireAdmin();
  const cuisines = await db.cuisine.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { vendors: true } } } });
  return (
    <>
      <PageHeader title="Cuisines" description="The categories on the homepage and in search. Kitchens tag themselves with these. Add a photo to show it on the homepage plates instead of the icon." />
      <div className="card divide-y divide-line">
        {cuisines.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-3 p-3">
            <PhotoPicker action={cuisinePhotoAction.bind(null, c.id)} image={publicUrl(c.image, 200)} name={c.name} shape="circle" />
            <ActionForm action={saveCuisineAction} className="flex flex-1 flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={c.id} />
              <IconSelect defaultValue={c.icon} />
              <input name="name" defaultValue={c.name} className="field h-9 w-56" aria-label="Name" />
              <span className="text-sm text-muted">{c._count.vendors} kitchens</span>
              <SubmitButton size="sm" variant="ghost">Save</SubmitButton>
            </ActionForm>
            <ActionButton action={deleteCuisineAction.bind(null, c.id)} confirm={`Delete ${c.name}? Kitchens lose this tag.`} variant="ghost">Delete</ActionButton>
          </div>
        ))}
      </div>
      <ActionForm action={saveCuisineAction} resetOnSuccess className="card mt-4 flex flex-wrap items-end gap-3 p-4">
        <div className="text-sm"><span className="label">Icon</span><IconSelect /></div>
        <label className="text-sm"><span className="label">New cuisine</span><input name="name" required className="field h-10" /></label>
        <SubmitButton size="sm">Add cuisine</SubmitButton>
      </ActionForm>
    </>
  );
}
