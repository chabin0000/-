import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return <section className="empty-page"><div className="empty-illustration">404</div><h1>페이지를 찾을 수 없어요</h1><p>주소가 바뀌었거나 삭제된 페이지예요.</p><Link className="button" to="/">홈으로 돌아가기</Link></section>;
}
