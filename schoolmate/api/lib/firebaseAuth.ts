import { runtimeEnv } from "./runtime";

export async function requireFirebaseUid(request: Request): Promise<string> {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) throw new Error("AUTH_REQUIRED");
  const idToken = authorization.slice(7).trim();
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(runtimeEnv().FIREBASE_WEB_API_KEY)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!response.ok) throw new Error("AUTH_INVALID");
  const body = await response.json() as { users?: Array<{ localId?: string }> };
  const uid = body.users?.[0]?.localId;
  if (!uid) throw new Error("AUTH_INVALID");
  return uid;
}

export async function sha256(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
