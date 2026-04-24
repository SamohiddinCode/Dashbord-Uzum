import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";

export default function Login() {
  const { startLogin, pollLogin, refresh } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const pollRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
  }, []);

  const formValid = firstName.trim() && phone.trim();

  const handleStart = async () => {
    setError(null);
    if (!formValid) {
      setError("Заполните имя и номер телефона.");
      return;
    }
    try {
      const { deepLink, code } = await startLogin({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
      });
      setLink(deepLink);
      window.open(deepLink, "_blank");
      setPolling(true);
      if (pollRef.current) window.clearInterval(pollRef.current);
      pollRef.current = window.setInterval(async () => {
        const r = await pollLogin(code);
        if (r.status === "ok") {
          window.clearInterval(pollRef.current!);
          pollRef.current = null;
          setPolling(false);
          await refresh();
        } else if (r.status === "expired") {
          window.clearInterval(pollRef.current!);
          pollRef.current = null;
          setPolling(false);
          setError("Ссылка устарела. Попробуйте снова.");
          setLink(null);
        }
      }, 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-lg">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600 text-white mb-3">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
              <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold">Вход в дашборд</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Заполните данные и подтвердите вход в Telegram
          </p>
        </div>

        <div className="space-y-3 mb-5">
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Имя *</label>
            <input
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Самохиддин"
              disabled={polling}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Фамилия</label>
            <input
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Толибов"
              disabled={polling}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">Номер телефона *</label>
            <input
              className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 90 123 45 67"
              disabled={polling}
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm px-3 py-2">
            {error}
          </div>
        )}

        {!polling ? (
          <button
            onClick={handleStart}
            disabled={!formValid}
            className="w-full rounded-lg bg-[#229ED9] hover:bg-[#1c87b8] text-white font-medium py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
            </svg>
            Войти через Telegram
          </button>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-200 text-sm px-3 py-3">
              <div className="font-medium mb-1">Откройте Telegram и нажмите Start</div>
              <div className="text-xs opacity-80">
                Если новая вкладка не открылась —{" "}
                <a href={link ?? "#"} target="_blank" rel="noreferrer" className="underline font-medium">
                  откройте бота вручную
                </a>
                .
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <span className="inline-block w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
              Ожидаем подтверждение…
            </div>
            <button
              onClick={() => {
                if (pollRef.current) window.clearInterval(pollRef.current);
                pollRef.current = null;
                setPolling(false);
                setLink(null);
              }}
              className="w-full rounded-lg border text-sm font-medium py-2 hover:bg-muted"
            >
              Отмена
            </button>
          </div>
        )}

        <p className="text-[11px] text-muted-foreground text-center mt-6">
          После подтверждения администратор получит уведомление. Доступ откроется после одобрения.
        </p>
      </div>
    </div>
  );
}
