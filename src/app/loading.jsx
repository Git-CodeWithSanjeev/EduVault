export default function Loading() {
  return (
    <div className="route-loading" role="status" aria-busy="true">
      <span className="route-loading-bar" aria-hidden="true" />
      <span>Loading…</span>
    </div>
  );
}
