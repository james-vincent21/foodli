/**
 * Default notification texts. Admin can override any of them in Settings → Notification templates.
 * Placeholders use {{name}}.
 */
export type TemplateKey =
  | "otp"
  | "email_code"
  | "password_reset"
  | "verify_email"
  | "order_placed"
  | "vendor_new_order"
  | "part_accepted"
  | "part_rejected"
  | "part_cancelled"
  | "part_out_for_delivery"
  | "rider_assigned"
  | "part_delivered"
  | "vendor_approved"
  | "vendor_rejected"
  | "vendor_suspended"
  | "promotion_active"
  | "admin_invite";

export type Template = { sms?: string; subject?: string; email?: string };

export const TEMPLATE_INFO: Record<TemplateKey, { label: string; vars: string[] }> = {
  otp: { label: "Login code (SMS)", vars: ["code"] },
  email_code: { label: "Login code (email)", vars: ["code"] },
  password_reset: { label: "Password reset (email)", vars: ["name", "url"] },
  verify_email: { label: "Confirm email address", vars: ["name", "url"] },
  order_placed: { label: "Order confirmation to customer", vars: ["name", "code", "total", "url"] },
  vendor_new_order: { label: "New order to cook", vars: ["kitchen", "code", "items", "readyBy", "url"] },
  part_accepted: { label: "Cook accepted", vars: ["name", "code", "kitchen", "url"] },
  part_rejected: { label: "Cook rejected", vars: ["name", "code", "kitchen", "reason", "url"] },
  part_cancelled: { label: "Part cancelled", vars: ["name", "code", "kitchen", "url"] },
  part_out_for_delivery: { label: "Out for delivery", vars: ["name", "code", "kitchen", "url"] },
  rider_assigned: { label: "Parcelo rider assigned", vars: ["name", "code", "kitchen", "rider", "otp", "url"] },
  part_delivered: { label: "Delivered", vars: ["name", "code", "kitchen", "url"] },
  vendor_approved: { label: "Kitchen approved", vars: ["name", "kitchen", "url"] },
  vendor_rejected: { label: "Kitchen application declined", vars: ["name", "kitchen", "note"] },
  vendor_suspended: { label: "Kitchen suspended", vars: ["name", "kitchen", "note"] },
  promotion_active: { label: "Promotion booked", vars: ["kitchen", "slot", "start", "end"] },
  admin_invite: { label: "Admin invitation (email)", vars: ["inviter", "url", "expires"] },
};

export const DEFAULT_TEMPLATES: Record<TemplateKey, Template> = {
  otp: { sms: "Your Foodli code is {{code}}. It expires in 5 minutes. Never share it." },
  email_code: {
    subject: "Your Foodli code",
    email: "Hi,\n\nYour Foodli code is {{code}}\n\nType it in the app. It works for 10 minutes. Never share it: Foodli staff will never ask for it.\n\nIf you didn't ask for a code, ignore this email.",
  },
  password_reset: {
    subject: "Reset your Foodli password",
    email: "Hi {{name}},\n\nUse this link to set a new password:\n{{url}}\n\nIf you didn't ask for this, ignore this email.",
  },
  verify_email: {
    subject: "Confirm your Foodli email",
    email: "Hi {{name}},\n\nConfirm this email address for your Foodli account:\n{{url}}\n\nIf you didn't create an account, ignore this email.",
  },
  order_placed: {
    sms: "Foodli: order {{code}} is confirmed. Total {{total}}. Track it: {{url}}",
    subject: "Your order {{code}} is confirmed",
    email:
      "Hi {{name}},\n\nThanks for your order {{code}}. Total: {{total}}.\nEach cook will now confirm their part. Follow it here:\n{{url}}",
  },
  vendor_new_order: {
    sms: "Foodli: new order {{code}} for {{kitchen}}: {{items}}. Ready by {{readyBy}}. Accept it: {{url}}",
    subject: "New order {{code}}",
    email: "New order {{code}} for {{kitchen}}:\n{{items}}\n\nReady by {{readyBy}}.\nAccept or reject it here: {{url}}",
  },
  part_accepted: {
    sms: "Foodli: {{kitchen}} accepted your order {{code}} and will start cooking soon.",
    subject: "{{kitchen}} accepted your order",
    email: "Hi {{name}},\n\n{{kitchen}} accepted their part of order {{code}}.\nTrack it: {{url}}",
  },
  part_rejected: {
    sms: "Foodli: sorry, {{kitchen}} can't make their part of order {{code}}. The rest of your order continues. {{url}}",
    subject: "Part of your order {{code}} was cancelled",
    email:
      "Hi {{name}},\n\n{{kitchen}} couldn't take their part of order {{code}} ({{reason}}).\nThe rest of your order continues. If you paid online, that part will be refunded.\n{{url}}",
  },
  part_cancelled: {
    sms: "Foodli: the {{kitchen}} part of order {{code}} was cancelled. {{url}}",
    subject: "Part of your order {{code}} was cancelled",
    email:
      "Hi {{name}},\n\nThe {{kitchen}} part of order {{code}} was cancelled. If you paid online, that part will be refunded.\n{{url}}",
  },
  part_out_for_delivery: {
    sms: "Foodli: your food from {{kitchen}} (order {{code}}) is on the way!",
    subject: "Your order {{code}} is on the way",
    email: "Hi {{name}},\n\nYour food from {{kitchen}} is out for delivery.\nTrack it: {{url}}",
  },
  rider_assigned: {
    sms: "Foodli: {{rider}} will bring your food from {{kitchen}} (order {{code}}). Your delivery code is {{otp}}: give it to the rider. Track: {{url}}",
    subject: "Your rider for order {{code}}",
    email:
      "Hi {{name}},\n\n{{rider}} will collect your food from {{kitchen}} and bring it to you.\nYour delivery code is {{otp}}. Give it to the rider when the food arrives, and not before.\n\nTrack the rider: {{url}}",
  },
  part_delivered: {
    sms: "Foodli: order {{code}} from {{kitchen}} was delivered. Enjoy! Rate it: {{url}}",
    subject: "Delivered: order {{code}}",
    email: "Hi {{name}},\n\nYour food from {{kitchen}} was delivered. Enjoy!\nTell others how it was: {{url}}",
  },
  vendor_approved: {
    sms: "Foodli: {{kitchen}} is approved! Add your menu and start taking orders: {{url}}",
    subject: "Your kitchen is approved",
    email: "Hi {{name}},\n\nGreat news: {{kitchen}} is approved on Foodli.\nSet up your menu here: {{url}}",
  },
  vendor_rejected: {
    sms: "Foodli: we couldn't approve {{kitchen}} yet. {{note}}",
    subject: "About your kitchen application",
    email: "Hi {{name}},\n\nWe couldn't approve {{kitchen}} yet.\n\n{{note}}\n\nReply to this email if you have questions.",
  },
  vendor_suspended: {
    sms: "Foodli: {{kitchen}} has been suspended. {{note}}",
    subject: "Your kitchen has been suspended",
    email: "Hi {{name}},\n\n{{kitchen}} has been suspended and is hidden from customers.\n\n{{note}}",
  },
  promotion_active: {
    sms: "Foodli: {{kitchen}} is booked in {{slot}} from {{start}} to {{end}}.",
    subject: "Your promotion is booked",
    email: "{{kitchen}} will be featured in {{slot}} from {{start}} to {{end}}. Thank you!",
  },
  admin_invite: {
    subject: "You're invited to help run Foodli",
    email:
      "Hi,\n\n{{inviter}} invited you to become a Foodli admin.\n\nOpen this link and sign in with this email address to accept:\n{{url}}\n\nThe link works until {{expires}}. If you weren't expecting this, ignore this email.",
  },
};

export function render(text: string, vars: Record<string, string | number | null | undefined>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(vars[k] ?? ""));
}
