import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { APP_NAME } from '../config';
import {
  captureClassMapTransfer,
  loadClassMapTransfer,
  type ClassMapTransferSession,
} from '../utils/classMapTransfer';

export function AppLayout() {
  const location = useLocation();
  const [transfer] = useState<ClassMapTransferSession | null>(
    () => captureClassMapTransfer() ?? loadClassMapTransfer(),
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/upload" className="brand" aria-label={`${APP_NAME} 사진 분석`}>
          <span className="brand-mark">S</span><span>{APP_NAME}</span>
        </NavLink>
        <nav aria-label="주요 메뉴">
          <NavLink to="/upload"><b>사진 분석</b></NavLink>
        </nav>
        <a
          className="header-cta button"
          href={transfer?.returnUrl ?? 'https://suhang-moa-2026.web.app'}
        >
          ClassMap 돌아가기
        </a>
      </header>
      <main className="container"><Outlet /></main>
      <footer>
        <div>
          <span className="brand"><span className="brand-mark">S</span><span>{APP_NAME}</span></span>
          <p>사진 한 장으로 학교 일정을 더 간편하게.</p>
        </div>
        <small>AI 결과는 틀릴 수 있으니 전송 전에 날짜와 내용을 확인해 주세요.</small>
      </footer>
    </div>
  );
}
