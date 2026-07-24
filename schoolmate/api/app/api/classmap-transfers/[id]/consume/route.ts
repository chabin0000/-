import { requireFirebaseUid } from "../../../../../lib/firebaseAuth";
import { apiError, json, options } from "../../../../../lib/http";
import { runtimeEnv } from "../../../../../lib/runtime";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ownerUid = await requireFirebaseUid(request);
    const { id } = await context.params;
    const env = runtimeEnv();
    const row = await env.DB.prepare(
      `SELECT class_id, items_json FROM classmap_transfers
       WHERE id = ? AND owner_uid = ? AND status = 'ready' AND expires_at > ?`,
    ).bind(id, ownerUid, Date.now()).first<{ class_id: string; items_json: string }>();
    if (!row) return apiError(request, "전송 시간이 만료되었거나 이미 사용되었습니다.", 409, "TRANSFER_NOT_READY");
    const update = await env.DB.prepare(
      "UPDATE classmap_transfers SET status = 'consumed' WHERE id = ? AND status = 'ready'",
    ).bind(id).run();
    if (!update.meta.changes) return apiError(request, "이미 사용된 전송입니다.", 409, "TRANSFER_ALREADY_USED");
    return json(request, {
      transfer_id: id,
      class_id: row.class_id,
      items: JSON.parse(row.items_json),
    });
  } catch {
    return apiError(request, "로그인 또는 전송 정보를 확인해 주세요.", 401, "AUTH_INVALID");
  }
}
