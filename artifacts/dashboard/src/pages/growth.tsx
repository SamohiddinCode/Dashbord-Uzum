import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, ReferenceLine
} from "recharts";

const MONTH_RU: Record<string, string> = {
  "01": "Янв", "02": "Фев", "03": "Мар", "04": "Апр",
  "05": "Май", "06": "Июн", "07": "Июл", "08": "Авг",
  "09": "Сен", "10": "Окт", "11": "Ноя", "12": "Дек",
};

function fmtMonth(m: string) {
  const [y, mo] = m.split("-");
  return `${MONTH_RU[mo] ?? mo} ${y.slice(2)}`;
}

export default function Growth() {
  const { data, isLoading } = useQuery({ queryKey: ["growth"], queryFn: api.growth });

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка…</div>;

  const chartData = (data ?? []).map((d) => ({
    ...d,
    label: fmtMonth(d.month),
  }));

  const maxNew = Math.max(...chartData.map((d) => d.new), 0);
  const peakMonth = chartData.find((d) => d.new === maxNew);
  const totalOpened = chartData.reduce((a, b) => a + b.new, 0);
  const avgPerMonth = chartData.length ? (totalOpened / chartData.length).toFixed(1) : 0;

  // year groups
  const byYear: Record<string, number> = {};
  for (const d of data ?? []) {
    const year = d.month.split("-")[0];
    byYear[year] = (byYear[year] || 0) + d.new;
  }
  const yearData = Object.entries(byYear).map(([year, count]) => ({ year, count })).sort((a, b) => a.year.localeCompare(b.year));

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Рост сети ПВЗ</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Динамика открытий — с {chartData[0]?.label ?? ""} по {chartData[chartData.length - 1]?.label ?? ""}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Всего открыто", value: totalOpened },
          { label: "В среднем в месяц", value: avgPerMonth },
          { label: "Рекорд за месяц", value: maxNew },
          { label: "Месяц рекорда", value: peakMonth?.label ?? "—" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border bg-card p-5 shadow-sm">
            <p className="text-sm text-muted-foreground">{kpi.label}</p>
            <p className="text-2xl font-bold mt-1">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Cumulative */}
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-semibold mb-4">Накопительный рост (кумулятивно)</h2>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={chartData} margin={{ left: 0, right: 20 }}>
            <defs>
              <linearGradient id="cumGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v) => [v, "Суммарно ПВЗ"]} labelFormatter={(l) => `Месяц: ${l}`} />
            <Area
              type="monotone"
              dataKey="cumulative"
              stroke="#6366f1"
              strokeWidth={2}
              fill="url(#cumGrad)"
              name="Суммарно"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Monthly new */}
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-semibold mb-4">Новых ПВЗ по месяцам</h2>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={chartData} margin={{ left: 0, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v) => [v, "Новых ПВЗ"]} labelFormatter={(l) => `Месяц: ${l}`} />
            {peakMonth && (
              <ReferenceLine x={peakMonth.label} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Пик", fill: "#ef4444", fontSize: 11 }} />
            )}
            <Bar dataKey="new" fill="#6366f1" radius={[3, 3, 0, 0]} name="Новых" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* By year */}
      <div className="rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="font-semibold mb-4">Открытий по годам</h2>
        <div className="flex gap-6 flex-wrap">
          {yearData.map((y) => (
            <div key={y.year} className="text-center">
              <p className="text-sm text-muted-foreground">{y.year}</p>
              <p className="text-4xl font-bold text-indigo-500">{y.count}</p>
              <p className="text-xs text-muted-foreground">ПВЗ</p>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Помесячная таблица</h2>
        </div>
        <div className="overflow-auto max-h-96">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/80 backdrop-blur">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Месяц</th>
                <th className="text-right px-4 py-2 font-medium">Новых ПВЗ</th>
                <th className="text-right px-4 py-2 font-medium">Суммарно</th>
                <th className="text-left px-4 py-2 font-medium">График</th>
              </tr>
            </thead>
            <tbody>
              {chartData.map((row, i) => (
                <tr key={i} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2">{row.label}</td>
                  <td className="px-4 py-2 text-right font-semibold">{row.new}</td>
                  <td className="px-4 py-2 text-right text-indigo-500">{row.cumulative}</td>
                  <td className="px-4 py-2">
                    <div className="h-2 rounded-full bg-muted overflow-hidden w-full max-w-[200px]">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${maxNew ? (row.new / maxNew) * 100 : 0}%` }}
                      />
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
