import { sha256 } from "./firebaseAuth";
import { runtimeEnv } from "./runtime";

export const CLASS_ID_PATTERN = /^grade-[1-3]-class-(?:[1-9]|1[0-2])$/;
export const TRANSFER_TTL_MS = 30 * 60 * 1000;

export interface TransferItem {
  title: string;
  subject: string;
  description: string;
  start_date: string | null;
  due_date: string;
  target: "personal" | "proposal";
}

export function validateItems(value: unknown): TransferItem[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 10) return null;
  const result: TransferItem[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") return null;
    const item = raw as Record<string, unknown>;
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const subject = typeof item.subject === "string" ? item.subject.trim() : "";
    const description = typeof item.description === "string" ? item.description.trim() : "";
    const startDate = item.start_date == null
      ? null
      : typeof item.start_date === "string"
        ? item.start_date
        : "";
    const dueDate = typeof item.due_date === "string" ? item.due_date : "";
    if (!title || title.length > 80 || subject.length > 40 || description.length > 1000) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
    if (startDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
    if (startDate !== null && startDate > dueDate) return null;
    if (item.target !== "personal" && item.target !== "proposal") return null;
    result.push({
      title,
      subject,
      description,
      start_date: startDate,
      due_date: dueDate,
      target: item.target,
    });
  }
  return result;
}

export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createTransfer(ownerUid: string, classId: string) {
  const env = runtimeEnv();
  const id = crypto.randomUUID();
  const token = randomToken();
  const now = Date.now();
  const expiresAt = now + TRANSFER_TTL_MS;
  await env.DB.prepare(
    `INSERT INTO classmap_transfers
      (id, owner_uid, class_id, token_hash, status, items_json, created_at, expires_at)
     VALUES (?, ?, ?, ?, 'pending', '[]', ?, ?)`,
  ).bind(id, ownerUid, classId, await sha256(token), now, expiresAt).run();
  return { id, token, expiresAt };
}
