import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis
} from "recharts";

const MANAGER_COLORS: Record<string, string> = {
  Анвар: "#6366f1",
  Отабек: "#22c55e",
  Руфина: "#f59e0b",
  Озода: "#8b5cf6",
  Эльвина: "#06b6d4",
};

export default function Managers() {
  const { data, isLoading } = useQuery({ queryKey: ["byManager"], queryFn: api.byManager });

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка…</div>;

  const total = data?.reduce((a, b) => a + b.count, 0) ?? 0;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Аналитика по менеджерам</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {data?.length ?? 0} менеджеров · {total} ПВЗ
        </p>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {(data ?? []).map((m) => {
          const color = MANAGER_COLORS[m.name] ?? "#94a3b8";
          const pct = total ? ((m.count / total) * 100).toFixed(1) : 0;
          return (
            <div key={m.name} className="rounded-xl border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div
                  className="h-8 w-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
                  style={{ backgroundColor: color }}
                >
                  {m.name[0]}
                </div>
                <span className="font-semibold text-sm">{m.name}</span>
              </div>
              <p className="text-3xl font-bold">{m.count}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{pct}% от всех</p>
              <div className="mt-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-green-600">Активных</span>
                  <span className="font-semibold">{m.active}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-red-500">Неактивных</span>
                  <span className="font-semibold">{m.inactive}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Городов</span>
                  <span className="font-semibold">{m.cities}</span>
                </div>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">ПВЗ по менеджерам</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data ?? []}>
              <XAxis dataKey="name" tick={{ fontSize: 13 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v, name) => [v, name === "active" ? "Активные" : "Неактивные"]} />
              <Bar dataKey="active" stackId="a" name="active" radius={[0, 0, 0, 0]}>
                {(data ?? []).map((m) => (
                  <rect key={m.name} fill={MANAGER_COLORS[m.name] ?? "#6366f1"} />
                ))}
              </Bar>
              <Bar dataKey="inactive" stackId="a" name="inactive" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Радар активности</h2>
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={data ?? []}>
              <PolarGrid />
              <PolarAngleAxis dataKey="name" tick={{ fontSize: 12 }} />
              <Radar name="Всего ПВЗ" dataKey="count" stroke="#6366f1" fill="#6366f1" fillOpacity={0.3} />
              <Radar name="Активных" dataKey="active" stroke="#22c55e" fill="#22c55e" fillOpacity={0.3} />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Детальная таблица</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Менеджер</th>
              <th className="text-right px-4 py-2 font-medium">Всего</th>
              <th className="text-right px-4 py-2 font-medium">Активных</th>
              <th className="text-right px-4 py-2 font-medium">Неактивных</th>
              <th className="text-right px-4 py-2 font-medium">% активных</th>
              <th className="text-right px-4 py-2 font-medium">Городов</th>
              <th className="text-right px-4 py-2 font-medium">Доля сети</th>
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((m, i) => {
              const color = MANAGER_COLORS[m.name] ?? "#94a3b8";
              const activePct = m.count ? ((m.active / m.count) * 100).toFixed(0) : 0;
              const sharePct = total ? ((m.count / total) * 100).toFixed(1) : 0;
              return (
                <tr key={i} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-6 w-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: color }}
                      >
                        {m.name[0]}
                      </div>
                      <span className="font-medium">{m.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-bold">{m.count}</td>
                  <td className="px-4 py-3 text-right text-green-600">{m.active}</td>
                  <td className="px-4 py-3 text-right text-red-500">{m.inactive}</td>
                  <td className="px-4 py-3 text-right">{activePct}%</td>
                  <td className="px-4 py-3 text-right">{m.cities}</td>
                  <td className="px-4 py-3 text-right">{sharePct}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
