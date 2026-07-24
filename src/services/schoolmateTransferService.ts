import { ensureAnonymousStudent } from "../firebase/auth";
import type { ClassId, SelectedClass } from "../types";
import { toClassId } from "../utils/classId";

export type SchoolMateTransferItem = {
  title: string;
  subject: string;
  description: string;
  start_date: string | null;
  due_date: string;
  target: "personal" | "proposal";
};

export type ConsumedSchoolMateTransfer = {
  transfer_id: string;
  class_id: ClassId;
  items: SchoolMateTransferItem[];
};

const API_URL =
  import.meta.env.VITE_SCHOOLMATE_API_URL ?? "http://127.0.0.1:8000";

async function authorizedRequest<T>(path: string, init: RequestInit): Promise<T> {
  const user = await ensureAnonymousStudent();
  const token = await user.getIdToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw new Error("SchoolMate 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
  }
  return response.json() as Promise<T>;
}

export async function createSchoolMateTransfer(
  selectedClass: SelectedClass,
): Promise<string> {
  const result = await authorizedRequest<{ schoolmate_url: string }>(
    "/api/classmap-transfers",
    {
      method: "POST",
      body: JSON.stringify({ class_id: toClassId(selectedClass) }),
    },
  );
  return result.schoolmate_url;
}

export function consumeSchoolMateTransfer(transferId: string) {
  return authorizedRequest<ConsumedSchoolMateTransfer>(
    `/api/classmap-transfers/${encodeURIComponent(transferId)}/consume`,
    { method: "POST" },
  );
}
