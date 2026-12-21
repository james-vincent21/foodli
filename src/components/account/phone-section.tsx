"use client";

import { useState } from "react";
import { PhoneAuthForm } from "@/components/auth/phone-auth-form";

export function PhoneSection({ phone }: { phone: string | null }) {
  const [editing, setEditing] = useState(false);
  return (
    <div>
      <p className="text-sm">
        {phone ? <><span className="font-semibold">{phone}</span> <span className="text-emerald-700">· verified</span></> : <span className="text-muted">No mobile number yet. Add one to get SMS updates and sign in with a code.</span>}
      </p>
      {editing ? (
        <div className="mt-4 max-w-sm"><PhoneAuthForm mode="link" onDone={() => setEditing(false)} /></div>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="mt-2 text-sm font-semibold text-brand hover:underline">{phone ? "Change number" : "Add mobile number"}</button>
      )}
    </div>
  );
}
