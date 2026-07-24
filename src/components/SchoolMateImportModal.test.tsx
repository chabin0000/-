import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SchoolMateImportModal from "./SchoolMateImportModal";

describe("SchoolMateImportModal", () => {
  it("분석된 시작일과 종료일을 표시하고 개인 일정에 그대로 전달한다", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <SchoolMateImportModal
        transfer={{
          transfer_id: "transfer-1",
          class_id: "grade-1-class-1",
          items: [
            {
              title: "여름방학",
              subject: "",
              description: "여름방학 기간",
              start_date: "2026-07-22",
              due_date: "2026-08-14",
              target: "personal",
            },
          ],
        }}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText("1학년 1반")).toBeInTheDocument();
    expect(screen.getByText("검토 일정 1개")).toBeInTheDocument();
    expect(screen.getByText("01")).toBeInTheDocument();
    expect(screen.getByText("내 일정")).toHaveClass("import-target-badge");
    expect(screen.getByLabelText("시작일")).toHaveValue("2026-07-22");
    expect(screen.getByLabelText("종료일")).toHaveValue("2026-08-14");
    fireEvent.click(screen.getByRole("button", { name: "확인하고 등록" }));

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            startDate: "2026-07-22",
            dueDate: "2026-08-14",
          }),
        ],
        [],
      ),
    );
  });
});
