import { sha256 } from "../../../../../lib/firebaseAuth";
import { apiError, json, options } from "../../../../../lib/http";
import { runtimeEnv } from "../../../../../lib/runtime";
import { validateItems } from "../../../../../lib/transfers";

export function OPTIONS(request: Request) {
  return options(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json() as { transfer_token?: unknown; items?: unknown };
    if (typeof body.transfer_token !== "string" || body.transfer_token.length < 16) {
      return apiError(request, "전송 정보가 올바르지 않습니다.", 403, "INVALID_TRANSFER");
    }
    const items = validateItems(body.items);
    if (!items) return apiError(request, "일정 내용을 확인해 주세요.", 422, "ITEMS_INVALID");
    const env = runtimeEnv();
    const result = await env.DB.prepare(
      `UPDATE classmap_transfers
       SET status = 'ready', items_json = ?
       WHERE id = ? AND token_hash = ? AND status = 'pending' AND expires_at > ?`,
    ).bind(JSON.stringify(items), id, await sha256(body.transfer_token), Date.now()).run();
    if (!result.meta.changes) {
      return apiError(request, "전송 시간이 만료되었거나 이미 사용되었습니다.", 410, "TRANSFER_UNAVAILABLE");
    }
    return json(request, { status: "ready" });
  } catch {
    return apiError(request, "전송 내용을 처리하지 못했습니다.", 400, "TRANSFER_FAILED");
  }
}
