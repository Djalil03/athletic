export function Spinner() {
  return (
    <div className="flex justify-center py-16" aria-busy="true">
      <span className="size-8 animate-spin rounded-full border-2 border-rail border-t-chalk" />
    </div>
  );
}
