import type { Audience, FriendKind } from "./closet";

export const KIND_NAME: Record<FriendKind, string> = { bestie: "Bestie", partner: "Partner", friend: "Friend" };

export const AUDIENCES: [Audience, string][] = [
  ["me", "Only me"],
  ["besties", "Besties"],
  ["friends", "All friends"],
];
