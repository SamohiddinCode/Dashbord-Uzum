import { useAuth } from "@/lib/auth";

export default function AccessStatus() {
  const { user, logout, refresh } = useAuth();
  if (!user) return null;

  const isPending = user.status === "pending";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-lg text-center">
        <div
          className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3 text-white ${
            isPending ? "bg-amber-500" : "bg-red-500"
          }`}
        >
          {isPending ? (
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
          ) : (
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>
          )}
        </div>
        <h1 className="text-2xl font-bold mb-2">
          {isPending ? "Заявка на рассмотрении" : "Доступ закрыт"}
        </h1>
        <p className="text-muted-foreground text-sm mb-6">
          {isPending
            ? "Ваша заявка на рассмотрении у администратора. Подождите."
            : "Вам отказано в доступе. Обратитесь к администратору."}
        </p>
        <div className="rounded-lg bg-muted/50 p-3 text-left text-sm mb-6">
          <div><span className="text-muted-foreground">Имя:</span> {user.firstName} {user.lastName}</div>
          {user.phone && <div><span className="text-muted-foreground">Телефон:</span> {user.phone}</div>}
          {user.username && <div><span className="text-muted-foreground">Telegram:</span> @{user.username}</div>}
        </div>
        <div className="flex gap-2 justify-center">
          {isPending && (
            <button
              onClick={refresh}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
            >
              Проверить статус
            </button>
          )}
          <button
            onClick={logout}
            className="px-4 py-2 rounded-lg border text-sm font-medium hover:bg-muted"
          >
            Выйти
          </button>
        </div>
      </div>
    </div>
  );
}
