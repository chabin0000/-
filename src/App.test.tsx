import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gatewayMock = vi.hoisted(() => ({
  subscribePublished: vi.fn(() => vi.fn()),
}));
const studentAuthMock = vi.hoisted(() => ({
  ensureAnonymousStudent: vi.fn(async () => ({
    uid: "student-1",
    getIdToken: vi.fn(async () => "firebase-token"),
  })),
}));

vi.mock("./services/sharedScheduleService", () => ({
  firebaseSharedScheduleGateway: gatewayMock,
}));
vi.mock("./firebase/auth", () => studentAuthMock);

vi.mock("./components/admin/AdminPage", () => ({
  default: () => <h1>관리자 작업 공간</h1>,
}));

import App from "./App";

describe("App shared schedule integration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState({}, "", "#/");
    gatewayMock.subscribePublished.mockClear();
    studentAuthMock.ensureAnonymousStudent.mockClear();
  });

  it("creates a transfer for the remembered class and opens SchoolMate", async () => {
    window.localStorage.setItem(
      "classmap:selectedClass",
      JSON.stringify({ grade: 1, classNo: 2 }),
    );
    const navigateTo = vi.fn();
    const fetchMock = vi.spyOn(window, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          transfer_id: "transfer-1",
          transfer_token: "secret",
          expires_at: "2026-07-24T18:00:00Z",
          schoolmate_url: "https://suhang-moa-schoolmate.web.app/upload?transfer=transfer-1",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    const props = { navigateTo };
    render(<App {...props} />);

    fireEvent.click(screen.getByRole("button", { name: "일정 추가 메뉴" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "가정통신문 분석" }));

    await waitFor(() => expect(navigateTo).toHaveBeenCalledWith(
      "https://suhang-moa-schoolmate.web.app/upload?transfer=transfer-1",
    ));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/classmap-transfers$/),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer firebase-token",
        }),
        body: JSON.stringify({ class_id: "grade-1-class-2" }),
      }),
    );
  });

  it("loads a returned transfer into the ClassMap confirmation dialog", async () => {
    window.localStorage.setItem(
      "classmap:selectedClass",
      JSON.stringify({ grade: 1, classNo: 2 }),
    );
    window.history.replaceState(
      {},
      "",
      "?schoolmateTransfer=transfer-1#/",
    );
    vi.spyOn(window, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          transfer_id: "transfer-1",
          class_id: "grade-1-class-2",
          items: [
            {
              title: "과학 탐구 보고서",
              subject: "과학",
              description: "자료를 정리해 제출",
              start_date: "2026-07-22",
              due_date: "2026-08-14",
              target: "personal",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "분석 일정 확인" }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("과학 탐구 보고서")).toBeInTheDocument();
    expect(screen.getByLabelText("시작일")).toHaveValue("2026-07-22");
    expect(screen.getByLabelText("종료일")).toHaveValue("2026-08-14");
  });

  afterEach(() => {
    cleanup();
  });

  it("opens a stored class and subscribes using its converted class ID", async () => {
    window.localStorage.setItem(
      "classmap:selectedClass",
      JSON.stringify({ grade: 2, classNo: 7 }),
    );

    render(<App />);

    await waitFor(() => {
      expect(gatewayMock.subscribePublished).toHaveBeenCalledWith(
        "grade-2-class-7",
        expect.any(Function),
        expect.any(Function),
      );
    });
    expect(screen.getByRole("heading", { name: /ClassMap/ })).toHaveTextContent(
      "2학년 7반",
    );
  });

  it("persists a newly selected class and subscribes with the new class ID", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "2학년" }));
    fireEvent.click(screen.getByRole("button", { name: "3반" }));
    fireEvent.click(screen.getByRole("button", { name: /우리 반 들어가기/ }));

    await waitFor(() => {
      expect(gatewayMock.subscribePublished).toHaveBeenCalledWith(
        "grade-2-class-3",
        expect.any(Function),
        expect.any(Function),
      );
    });
    expect(window.localStorage.getItem("classmap:selectedClass")).toBe(
      JSON.stringify({ grade: 2, classNo: 3 }),
    );
  });

  it("renders admin only for the exact hash and preserves the stored class after returning", async () => {
    window.localStorage.setItem(
      "classmap:selectedClass",
      JSON.stringify({ grade: 1, classNo: 2 }),
    );
    window.history.replaceState({}, "", "#/admin");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "관리자 작업 공간" })).toBeInTheDocument();
    act(() => {
      window.location.hash = "#/admin/other";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

    expect(await screen.findByRole("heading", { name: /ClassMap/ })).toHaveTextContent(/1.*2.*ClassMap/);
    expect(window.localStorage.getItem("classmap:selectedClass")).toBe(
      JSON.stringify({ grade: 1, classNo: 2 }),
    );
  });
});
