/** What travels over socket.io. Shared by the server, the web client and (by name) the mobile app. */

export type InboxItem = {
  id: string;
  kind: string;
  title: string;
  body: string;
  url: string | null;
  readAt: string | null;
  createdAt: string;
};

/** Areas of data that changed; pages showing them refresh themselves. */
export type Topic = "orders" | "deliveries" | "kitchens" | "menu" | "reviews" | "payouts" | "users" | "notifications" | "location";

export interface ServerToClient {
  /** A new bell notification for this user. */
  "notification:new": (item: InboxItem) => void;
  /** Data this user can see changed. */
  "data:changed": (change: { topics: Topic[]; ref?: string }) => void;
}

export const REALTIME_PATH = "/socket.io";
