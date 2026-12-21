"use client";

import { PhotoPicker } from "@/components/ui/photo-picker";
import { itemPhotoAction } from "@/server/actions/vendor";

/** A dish thumbnail that is also its upload button. */
export function DishPhoto({ itemId, image, name, size = "md" }: { itemId: string; image: string | null; name: string; size?: "md" | "lg" }) {
  return <PhotoPicker action={(form) => itemPhotoAction(itemId, form)} image={image} name={name} size={size} />;
}
