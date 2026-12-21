import type { DeliveryStatus } from "@/generated/prisma/enums";
import { ActionButton } from "@/components/ui/action-button";
import { cancelDeliveryAction, refreshDeliveryAction, simulateDeliveryAction } from "@/server/actions/admin";

/** Staff buttons for one delivery. */
export function DeliveryActions({ d }: { d: { id: string; status: DeliveryStatus; test: boolean } }) {
  const moving = d.status === "PENDING" || d.status === "ASSIGNED" || d.status === "PICKED_UP" || d.status === "IN_TRANSIT";
  return (
    <div className="flex flex-wrap gap-2">
      {(moving || d.status === "BOOKING") && (
        <ActionButton action={refreshDeliveryAction.bind(null, d.id)}>{d.status === "BOOKING" ? "Retry booking" : "Refresh"}</ActionButton>
      )}
      {d.test && moving && <ActionButton action={simulateDeliveryAction.bind(null, d.id)}>Simulate next step</ActionButton>}
      {(d.status === "BOOKING" || d.status === "PENDING" || d.status === "ASSIGNED") && (
        <ActionButton action={cancelDeliveryAction.bind(null, d.id)} prompt="Why cancel this delivery? (sent to Parcelo)">Cancel rider</ActionButton>
      )}
    </div>
  );
}
