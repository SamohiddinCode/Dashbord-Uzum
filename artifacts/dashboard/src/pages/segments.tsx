import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444"];

export default function Segments() {
  const { data: bySegment, isLoading } = useQuery({ queryKey: ["bySegment"], queryFn: api.bySegment });
  const { data: byContract } = useQuery({ queryKey: ["byContract"], queryFn: api.byContract });
  const { data: byNds } = useQuery({ queryKey: ["byNds"], queryFn: api.byNds });
  const { data: topPartners } = useQuery({ queryKey: ["topPartners"], queryFn: api.topPartners });

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка…</div>;

  const total = bySegment?.reduce((a, b) => a + b.count, 0) ?? 0;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Сегменты и договоры</h1>
        <p className="text-muted-foreground text-sm mt-1">Анализ по сегментам, типам договоров и НДС</p>
      </div>

      {/* Segment cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(bySegment ?? []).filter(s => s.name && s.name !== "Без сегмента").map((seg, i) => {
          const pct = total ? ((seg.count / total) * 100).toFixed(1) : 0;
          return (
            <div key={seg.name} className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="text-sm text-muted-foreground">{seg.name}</p>
                  <p className="text-3xl font-bold mt-0.5">{seg.count}</p>
                </div>
                <div
                  className="rounded-lg px-2.5 py-1 text-white text-xs font-bold"
                  style={{ backgroundColor: COLORS[i % COLORS.length] }}
                >
                  {pct}%
                </div>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden mb-2">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: COLORS[i % COLORS.length] }}
                />
              </div>
              <div className="flex justify-between text-xs text-muted-foreground mt-2">
                <span className="text-green-600">✓ Активных: {seg.active}</span>
                <span className="text-red-500">✗ Неактивных: {seg.inactive}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Segment bar */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Распределение по сегментам</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={bySegment ?? []}>
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v, n) => [v, n === "active" ? "Активные" : "Неактивные"]} />
              <Bar dataKey="active" fill="#6366f1" name="active" stackId="a" />
              <Bar dataKey="inactive" fill="#ef4444" name="inactive" stackId="a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Contract type pie */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Типы договоров</h2>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={byContract ?? []}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {(byContract ?? []).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v) => [v, "ПВЗ"]} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* NDS + top partners */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* NDS */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Разбивка по НДС</h2>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={byNds ?? []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={80}>
                <Cell fill="#06b6d4" />
                <Cell fill="#94a3b8" />
              </Pie>
              <Tooltip formatter={(v) => [v, "ПВЗ"]} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
          <div className="grid grid-cols-2 gap-3 mt-2">
            {(byNds ?? []).map((item) => (
              <div key={item.name} className="text-center p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold">{item.count}</p>
                <p className="text-sm text-muted-foreground">{item.name}</p>
                <p className="text-xs text-green-600 mt-0.5">Активных: {item.active}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Top partners */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Топ партнёров (несколько ПВЗ)</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {(topPartners ?? []).slice(0, 15).map((p, i) => (
              <div key={i} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-5 text-right">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center">
                    <span className="text-sm truncate">{p.name}</span>
                    <span className="font-semibold ml-2 text-sm">{p.count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-1">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${((p.count / ((topPartners?.[0]?.count) || 1)) * 100).toFixed(0)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
