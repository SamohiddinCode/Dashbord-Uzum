import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip,
  ResponsiveContainer, Legend
} from "recharts";
import { Package, CheckCircle, XCircle, MapPin, Users, TrendingUp, Receipt, Star } from "lucide-react";

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

function StatCard({
  label, value, sub, icon: Icon, color
}: {
  label: string; value: string | number; sub?: string;
  icon: React.ElementType; color: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-5 flex gap-4 items-start shadow-sm">
      <div className={`rounded-lg p-2.5 ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold mt-0.5">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function Overview() {
  const { data: summary, isLoading: loadS } = useQuery({ queryKey: ["summary"], queryFn: api.summary });
  const { data: byCity } = useQuery({ queryKey: ["byCity"], queryFn: api.byCity });
  const { data: byManager } = useQuery({ queryKey: ["byManager"], queryFn: api.byManager });
  const { data: bySegment } = useQuery({ queryKey: ["bySegment"], queryFn: api.bySegment });
  const { data: byContract } = useQuery({ queryKey: ["byContract"], queryFn: api.byContract });
  const { data: byNds } = useQuery({ queryKey: ["byNds"], queryFn: api.byNds });

  if (loadS) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        Загружаем данные из Google Sheets…
      </div>
    );
  }

  const top10Cities = byCity?.slice(0, 10) ?? [];
  const statusData = [
    { name: "Активные", value: summary?.active ?? 0 },
    { name: "Неактивные", value: summary?.inactive ?? 0 },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Обзор сети ПВЗ</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Аналитика партнёрской сети в Узбекистане · Данные обновляются каждые 5 минут
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Всего ПВЗ" value={summary?.total ?? 0} sub={`${summary?.activePct}% активных`} icon={Package} color="bg-indigo-500" />
        <StatCard label="Активных" value={summary?.active ?? 0} sub="в работе" icon={CheckCircle} color="bg-green-500" />
        <StatCard label="Неактивных" value={summary?.inactive ?? 0} sub="закрытых" icon={XCircle} color="bg-red-500" />
        <StatCard label="Городов" value={summary?.cities ?? 0} sub="охват по стране" icon={MapPin} color="bg-amber-500" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Менеджеров" value={summary?.managers ?? 0} sub="ответственных" icon={Users} color="bg-violet-500" />
        <StatCard label="С НДС" value={summary?.withNds ?? 0} sub="плательщиков НДС" icon={Receipt} color="bg-cyan-500" />
        <StatCard label="Открыто в этом году" value={summary?.newThisYear ?? 0} sub={`в ${new Date().getFullYear()} г.`} icon={TrendingUp} color="bg-emerald-500" />
        <StatCard label="Открыто в этом месяце" value={summary?.newThisMonth ?? 0} sub="за текущий месяц" icon={Star} color="bg-pink-500" />
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top cities */}
        <div className="lg:col-span-2 rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Топ-10 городов по количеству ПВЗ</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={top10Cities} layout="vertical" margin={{ left: 20, right: 20 }}>
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v, name) => [v, name === "active" ? "Активные" : name === "inactive" ? "Неактивные" : "Всего"]} />
              <Bar dataKey="active" stackId="a" fill="#6366f1" name="active" radius={[0, 0, 0, 0]} />
              <Bar dataKey="inactive" stackId="a" fill="#ef4444" name="inactive" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Status pie */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Статус ПВЗ</h2>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                <Cell fill="#22c55e" />
                <Cell fill="#ef4444" />
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-4 mt-2">
            <span className="flex items-center gap-1 text-sm"><span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> Активные</span>
            <span className="flex items-center gap-1 text-sm"><span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Неактивные</span>
          </div>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* By manager */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">По менеджерам</h2>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={byManager ?? []} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={75}>
                {(byManager ?? []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => [v, "ПВЗ"]} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* By segment */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">По сегментам</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={bySegment ?? []}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => [v, "ПВЗ"]} />
              <Bar dataKey="active" fill="#6366f1" name="Активные" />
              <Bar dataKey="inactive" fill="#ef4444" name="Неактивные" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* By contract */}
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <h2 className="font-semibold mb-4">Тип договора</h2>
          <div className="space-y-2 mt-2">
            {(byContract ?? []).map((item, i) => (
              <div key={i}>
                <div className="flex justify-between text-sm mb-0.5">
                  <span className="truncate">{item.name}</span>
                  <span className="font-semibold ml-2">{item.count}</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${((item.count / (byContract?.reduce((a, b) => a + b.count, 0) || 1)) * 100).toFixed(1)}%`,
                      backgroundColor: COLORS[i % COLORS.length]
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* NDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(byNds ?? []).map((item) => (
          <div key={item.name} className="rounded-xl border bg-card p-5 shadow-sm flex items-center gap-4">
            <Receipt className={`h-8 w-8 ${item.name === "С НДС" ? "text-cyan-500" : "text-muted-foreground"}`} />
            <div>
              <p className="text-muted-foreground text-sm">{item.name}</p>
              <p className="text-2xl font-bold">{item.count}</p>
              <p className="text-xs text-muted-foreground">Активных: {item.active}, Неактивных: {item.inactive}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
