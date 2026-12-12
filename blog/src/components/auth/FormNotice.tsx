export function FormNotice({ error, message }: { error?: string | null; message?: string | null }) {
  if (error) {
    return (
      <div className="notice notice--error" role="alert">
        {error}
      </div>
    );
  }
  if (message) {
    return (
      <div className="notice" role="status">
        {message}
      </div>
    );
  }
  return null;
}
