import { requireFirebaseUid } from "../../../lib/firebaseAuth";
import { apiError, json, options } from "../../../lib/http";
import { runtimeEnv } from "../../../lib/runtime";
import { CLASS_ID_PATTERN, createTransfer } from "../../../lib/transfers";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request) {
  try {
    const ownerUid = await requireFirebaseUid(request);
    const body = await request.json() as { class_id?: unknown };
    if (typeof body.class_id !== "string" || !CLASS_ID_PATTERN.test(body.class_id)) {
      return apiError(request, "반 정보가 올바르지 않습니다.", 422, "CLASS_INVALID");
    }
    const transfer = await createTransfer(ownerUid, body.class_id);
    const env = runtimeEnv();
    const query = new URLSearchParams({
      transfer: transfer.id,
      token: transfer.token,
      return: env.CLASSMAP_RETURN_URL,
      class: body.class_id,
    });
    return json(request, {
      transfer_id: transfer.id,
      transfer_token: transfer.token,
      expires_at: new Date(transfer.expiresAt).toISOString(),
      schoolmate_url: `${env.SCHOOLMATE_FRONTEND_URL.replace(/\/$/, "")}/upload?${query}`,
    }, 201);
  } catch {
    return apiError(request, "로그인이 필요합니다.", 401, "AUTH_REQUIRED");
  }
}
