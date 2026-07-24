export function WarningList({ warnings }: { warnings?: string[] | null }) {
  if (!warnings?.length) return null;
  return (
    <div className="warning-list" role="status">
      <strong>확인이 필요한 내용</strong>
      <ul>{warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}</ul>
    </div>
  );
}
