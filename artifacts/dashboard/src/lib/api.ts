const BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

async function get<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(BASE + path, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([k, v]) => v && url.searchParams.set(k, v));
  }
  const res = await fetch(url.toString(), { credentials: "include" });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json() as Promise<T>;
}

export interface PvzRecord {
  num: number;
  code: string;
  contractor: string;
  partnerName: string;
  contract: string;
  newContract: string;
  manager: string;
  extraAgreement: string;
  contractType: string;
  address: string;
  city: string;
  nds: string;
  inn: string;
  status: string;
  sync: string;
  comment: string;
  regNumbers: string;
  firstOrderDate: string;
  segment: string;
  subarenda: string;
  patentInfo: string;
  contacts: string;
  email: string;
  telegram: string;
}

export interface PvzSummary {
  total: number;
  active: number;
  inactive: number;
  cities: number;
  managers: number;
  segments: number;
  withNds: number;
  activePct: number;
  newThisMonth: number;
  newThisYear: number;
}

export interface GroupCount {
  name: string;
  count: number;
  active: number;
  inactive: number;
}

export interface ManagerStat extends GroupCount {
  cities: number;
}

export interface MonthlyGrowth {
  month: string;
  new: number;
  cumulative: number;
}

export const api = {
  summary: () => get<PvzSummary>("/pvz/summary"),
  all: (params?: Record<string, string>) => get<PvzRecord[]>("/pvz/all", params),
  byCity: () => get<GroupCount[]>("/pvz/by-city"),
  byManager: () => get<ManagerStat[]>("/pvz/by-manager"),
  bySegment: () => get<GroupCount[]>("/pvz/by-segment"),
  byStatus: () => get<GroupCount[]>("/pvz/by-status"),
  byContract: () => get<GroupCount[]>("/pvz/by-contract"),
  growth: () => get<MonthlyGrowth[]>("/pvz/growth"),
  topPartners: () => get<GroupCount[]>("/pvz/top-partners"),
  byNds: () => get<GroupCount[]>("/pvz/by-nds"),
};
