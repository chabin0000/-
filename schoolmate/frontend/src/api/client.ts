import { API_BASE_URL } from '../config';

export class ApiError extends Error {
  constructor(message: string, public status?: number, public code?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

type SafeErrorResponse = {
  error?: { code?: string; message?: string };
  detail?: string | { msg?: string }[];
};

function friendlyMessage(status: number) {
  if (status === 413) return '파일이 너무 큽니다. 10MB 이하 이미지를 선택해 주세요.';
  if (status === 415) return '지원하지 않는 파일입니다. JPG, JPEG, PNG 이미지를 사용해 주세요.';
  if (status === 422) return '입력 내용을 다시 확인해 주세요.';
  if (status >= 500) return '서버에서 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
  return '요청을 처리하지 못했습니다.';
}

function visibleMessage(message: string, code?: string) {
  // Production stays friendly. Development shows only the safe server error code.
  return import.meta.env.DEV && code ? `[${code}] ${message}` : message;
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    const message = '백엔드 서버에 연결할 수 없습니다. 백엔드가 실행 중인지 확인해 주세요.';
    throw new ApiError(visibleMessage(message, 'BACKEND_UNAVAILABLE'), undefined, 'BACKEND_UNAVAILABLE');
  }

  if (!response.ok) {
    let message = friendlyMessage(response.status);
    let code: string | undefined;
    try {
      const data = (await response.json()) as SafeErrorResponse;
      if (data.error?.message) message = data.error.message;
      if (data.error?.code) code = data.error.code;
      // Validation errors from FastAPI still use its standard detail shape.
      if (typeof data.detail === 'string') message = data.detail;
      if (Array.isArray(data.detail) && data.detail[0]?.msg) message = data.detail[0].msg;
    } catch {
      // Non-JSON responses use the safe, friendly fallback above.
    }
    throw new ApiError(visibleMessage(message, code), response.status, code);
  }

  return response.status === 204 ? (undefined as T) : response.json();
}
