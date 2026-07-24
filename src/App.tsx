import { lazy, Suspense, useEffect, useState } from "react";
import ClassDashboard from "./components/ClassDashboard";
import ClassSelectPage from "./components/ClassSelectPage";
import { useSharedSchedules } from "./hooks/useSharedSchedules";
import { useHashRoute } from "./hooks/useHashRoute";
import type { SelectedClass } from "./types";
import { toClassId } from "./utils/classId";
import { getSelectedClass, saveSelectedClass } from "./utils/storage";
import {
  consumeSchoolMateTransfer,
  createSchoolMateTransfer,
  type ConsumedSchoolMateTransfer,
} from "./services/schoolmateTransferService";

type Screen = "select" | "dashboard";

const AdminPage = lazy(() => import("./components/admin/AdminPage"));

type AppProps = {
  navigateTo?: (url: string) => void;
};

export default function App({
  navigateTo = (url) => window.location.assign(url),
}: AppProps = {}) {
  const route = useHashRoute();
  const [selectedClass, setSelectedClass] = useState<SelectedClass | null>(() =>
    getSelectedClass(),
  );
  const [screen, setScreen] = useState<Screen>(() =>
    selectedClass ? "dashboard" : "select",
  );
  const [schoolMateTransfer, setSchoolMateTransfer] =
    useState<ConsumedSchoolMateTransfer | null>(null);
  const classId = selectedClass ? toClassId(selectedClass) : null;
  const sharedSchedules = useSharedSchedules(classId);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const transferId = params.get("schoolmateTransfer");
    if (!transferId || !selectedClass) return;

    let active = true;
    void consumeSchoolMateTransfer(transferId)
      .then((transfer) => {
        if (active) setSchoolMateTransfer(transfer);
      })
      .finally(() => {
        params.delete("schoolmateTransfer");
        const query = params.toString();
        window.history.replaceState(
          {},
          "",
          `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
        );
      });
    return () => {
      active = false;
    };
  }, [selectedClass]);

  function handleEnterClass(nextClass: SelectedClass) {
    saveSelectedClass(nextClass);
    setSelectedClass(nextClass);
    setScreen("dashboard");
  }

  async function openSchoolMate(nextClass: SelectedClass) {
    const schoolmateUrl = await createSchoolMateTransfer(nextClass);
    navigateTo(schoolmateUrl);
  }

  return (
    <main className="app-container">
      {route === "admin" ? (
        <Suspense fallback={<p className="admin-loading">관리자 화면을 불러오는 중입니다.</p>}>
          <AdminPage />
        </Suspense>
      ) : screen === "select" || !selectedClass ? (
        <ClassSelectPage
          savedClass={selectedClass}
          onEnterClass={handleEnterClass}
        />
      ) : (
        <ClassDashboard
          selectedClass={selectedClass}
          sharedEvents={sharedSchedules.events}
          sharedScheduleLoading={sharedSchedules.loading}
          sharedScheduleError={sharedSchedules.error}
          onChangeClass={() => setScreen("select")}
          onOpenSchoolMate={(nextClass) => void openSchoolMate(nextClass)}
          schoolMateTransfer={schoolMateTransfer}
          onSchoolMateTransferHandled={() => setSchoolMateTransfer(null)}
        />
      )}
    </main>
  );
}
