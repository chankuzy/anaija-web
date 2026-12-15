import { api } from "./client";

export interface Inviter {
  name: string | null;
  username: string | null;
  avatar: string | null; // raw, so its hash matches the one the server puts in the OG image URL
}

export const inviteApi = {
  preview: (code: string, signal?: AbortSignal) => api.get<Inviter>("invite-preview", { code }, signal),
};
