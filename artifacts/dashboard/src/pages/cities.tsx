import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell
} from "recharts";

const COLORS = ["#6366f1", "#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"];

export default function Cities() {
  const { data, isLoading } = useQuery({ queryKey: ["byCity"], queryFn: api.byCity });

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка…</div>;

  const top20 = (data ?? []).slice(0, 20);
  const rest = (data ?? []).slice(20);
  const total = data?.reduce((a, b) => a + b.count, 0) ?? 0;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Распределение по городам</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {data?.length ?? 0} городов · {total} ПВЗ
        </p>
      </div>

      {/* Chart */}
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-semibold mb-4">Топ-20 городов</h2>
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={top20} layout="vertical" margin={{ left: 10, right: 30, top: 0, bottom: 0 }}>
            <XAxis type="number" tick={{ fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
            <Tooltip
              formatter={(v, name) => [v, name === "active" ? "Активные" : "Неактивные"]}
            />
            <Bar dataKey="active" stackId="a" fill="#6366f1" name="active" />
            <Bar dataKey="inactive" stackId="a" fill="#ef4444" name="inactive" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Full table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Все города ({data?.length ?? 0})</h2>
        </div>
        <div className="overflow-auto max-h-[500px]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/80 backdrop-blur">
              <tr>
                <th className="text-left px-4 py-2 font-medium">#</th>
                <th className="text-left px-4 py-2 font-medium">Город</th>
                <th className="text-right px-4 py-2 font-medium">Всего</th>
                <th className="text-right px-4 py-2 font-medium">Активных</th>
                <th className="text-right px-4 py-2 font-medium">Неактивных</th>
                <th className="text-right px-4 py-2 font-medium">Доля</th>
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((city, i) => (
                <tr key={i} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2 text-muted-foreground">{i + 1}</td>
                  <td className="px-4 py-2 font-medium">{city.name}</td>
                  <td className="px-4 py-2 text-right">{city.count}</td>
                  <td className="px-4 py-2 text-right text-green-600">{city.active}</td>
                  <td className="px-4 py-2 text-right text-red-500">{city.inactive}</td>
                  <td className="px-4 py-2 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${((city.count / total) * 100).toFixed(0)}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-10 text-right">
                        {((city.count / total) * 100).toFixed(1)}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
