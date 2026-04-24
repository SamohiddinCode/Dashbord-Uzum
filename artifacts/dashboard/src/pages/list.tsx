import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type PvzRecord } from "@/lib/api";
import { Search, ChevronDown, ChevronUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_COLORS: Record<string, string> = {
  Активный: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  "Не активный": "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const CONTRACT_COLORS: Record<string, string> = {
  Offer_v1: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
  Standart: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  "Basic new": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  Расторжение: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

type SortKey = keyof PvzRecord;

export default function List() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [managerFilter, setManagerFilter] = useState("all");
  const [segmentFilter, setSegmentFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("num");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 30;

  const { data: allData, isLoading } = useQuery({
    queryKey: ["pvz-all"],
    queryFn: () => api.all(),
  });

  if (isLoading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Загрузка…</div>;

  const managers = [...new Set((allData ?? []).map((r) => r.manager).filter(Boolean))].sort();
  const segments = [...new Set((allData ?? []).map((r) => r.segment).filter(Boolean))].sort();

  let filtered = (allData ?? []).filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (managerFilter !== "all" && r.manager !== managerFilter) return false;
    if (segmentFilter !== "all" && r.segment !== segmentFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        r.code.toLowerCase().includes(q) ||
        r.contractor.toLowerCase().includes(q) ||
        r.partnerName.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q)
      );
    }
    return true;
  });

  filtered = [...filtered].sort((a, b) => {
    const av = a[sortKey] ?? "";
    const bv = b[sortKey] ?? "";
    const cmp = String(av).localeCompare(String(bv), "ru", { numeric: true });
    return sortDir === "asc" ? cmp : -cmp;
  });

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const page_ = Math.min(page, totalPages || 1);
  const paged = filtered.slice((page_ - 1) * PAGE_SIZE, page_ * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
    setPage(1);
  }

  function SortIcon({ k }: { k: SortKey }) {
    if (sortKey !== k) return <ChevronDown className="h-3 w-3 opacity-30" />;
    return sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />;
  }

  return (
    <div className="space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-bold">Список ПВЗ</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {filtered.length} из {allData?.length ?? 0} записей
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Поиск по коду, партнёру, городу…"
            className="pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Статус" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все статусы</SelectItem>
            <SelectItem value="Активный">Активный</SelectItem>
            <SelectItem value="Не активный">Не активный</SelectItem>
          </SelectContent>
        </Select>
        <Select value={managerFilter} onValueChange={(v) => { setManagerFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Менеджер" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все менеджеры</SelectItem>
            {managers.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={segmentFilter} onValueChange={(v) => { setSegmentFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Сегмент" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все сегменты</SelectItem>
            {segments.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="overflow-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead className="bg-muted/60 sticky top-0">
              <tr>
                {[
                  { key: "num" as SortKey, label: "№" },
                  { key: "code" as SortKey, label: "Код ПВЗ" },
                  { key: "city" as SortKey, label: "Город" },
                  { key: "contractor" as SortKey, label: "Контрагент" },
                  { key: "manager" as SortKey, label: "Менеджер" },
                  { key: "contractType" as SortKey, label: "Тип договора" },
                  { key: "segment" as SortKey, label: "Сегмент" },
                  { key: "status" as SortKey, label: "Статус" },
                  { key: "firstOrderDate" as SortKey, label: "Первый заказ" },
                ].map((col) => (
                  <th
                    key={col.key}
                    className="text-left px-4 py-2 font-medium cursor-pointer select-none whitespace-nowrap"
                    onClick={() => toggleSort(col.key)}
                  >
                    <div className="flex items-center gap-1">
                      {col.label}
                      <SortIcon k={col.key} />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paged.map((r, i) => (
                <tr key={i} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2 text-muted-foreground">{r.num}</td>
                  <td className="px-4 py-2 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{r.code}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{r.city}</td>
                  <td className="px-4 py-2 max-w-[200px] truncate">{r.contractor || r.partnerName}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{r.manager}</td>
                  <td className="px-4 py-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${CONTRACT_COLORS[r.contractType] ?? "bg-muted text-muted-foreground"}`}>
                      {r.contractType || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap">{r.segment || "—"}</td>
                  <td className="px-4 py-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[r.status] ?? "bg-muted text-muted-foreground"}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">{r.firstOrderDate || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between p-4 border-t bg-muted/30">
          <p className="text-sm text-muted-foreground">
            Страница {page_} из {totalPages} · {filtered.length} записей
          </p>
          <div className="flex gap-2">
            <button
              className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-40 hover:bg-muted transition-colors"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page_ <= 1}
            >
              ← Назад
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const p = Math.max(1, Math.min(totalPages - 4, page_ - 2)) + i;
              return (
                <button
                  key={p}
                  className={`px-3 py-1.5 rounded-md border text-sm transition-colors ${p === page_ ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              );
            })}
            <button
              className="px-3 py-1.5 rounded-md border text-sm disabled:opacity-40 hover:bg-muted transition-colors"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page_ >= totalPages}
            >
              Вперёд →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
