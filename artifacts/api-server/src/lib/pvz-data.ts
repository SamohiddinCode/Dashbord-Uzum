import https from "https";

const SHEET_URL =
  "https://docs.google.com/spreadsheets/d/158ECuoVIHdK3L4-b4FwOwb1eGwQqst-8W3TXP_JiiRQ/export?format=csv&gid=0";

let cachedData: PvzRecord[] | null = null;
let cacheTime = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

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

function fetchUrl(url: string, depth = 0): Promise<string> {
  if (depth > 10) return Promise.reject(new Error("Too many redirects"));
  return new Promise((resolve, reject) => {
    const mod = url.startsWith("https") ? https : (require("http") as typeof import("http"));
    const req = mod.get(url, (res) => {
      const code = res.statusCode ?? 0;
      if ([301, 302, 303, 307, 308].includes(code)) {
        const loc = res.headers.location;
        if (loc) {
          res.resume();
          return fetchUrl(loc, depth + 1).then(resolve).catch(reject);
        }
      }
      // Collect raw Buffers to avoid multi-byte UTF-8 character splitting between chunks
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
      res.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end();
  });
}

function cleanStr(s: string): string {
  // Remove CRLF artifacts and Unicode replacement characters
  return s.replace(/\r/g, "").replace(/\uFFFD/g, "").trim();
}

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  // Normalize line endings
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let cur = "";
    let inQuote = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuote && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuote = !inQuote;
        }
      } else if (ch === "," && !inQuote) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cleanStr(cur));
    rows.push(cells);
  }
  return rows;
}

function parseRecord(row: string[], idx: number): PvzRecord | null {
  if (!row[0] || isNaN(Number(row[0]))) return null;
  return {
    num: Number(row[0]) || idx,
    code: row[1] || "",
    contractor: row[2] || "",
    partnerName: row[3] || "",
    contract: row[4] || "",
    newContract: row[5] || "",
    manager: row[6] || "",
    extraAgreement: row[7] || "",
    contractType: row[8] || "",
    address: row[9] || "",
    city: row[10] || "",
    nds: row[11] || "",
    inn: row[12] || "",
    status: row[13] || "",
    sync: row[14] || "",
    comment: row[15] || "",
    regNumbers: row[16] || "",
    firstOrderDate: row[17] || "",
    segment: row[18] || "",
    subarenda: row[19] || "",
    patentInfo: row[20] || "",
    contacts: row[21] || "",
    email: row[22] || "",
    telegram: row[23] || "",
  };
}

export async function fetchPvzData(): Promise<PvzRecord[]> {
  const now = Date.now();
  if (cachedData && now - cacheTime < CACHE_TTL) {
    return cachedData;
  }

  const csv = await fetchUrl(SHEET_URL);
  const rows = parseCSV(csv);

  const records: PvzRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const rec = parseRecord(rows[i], i);
    if (rec) records.push(rec);
  }

  cachedData = records;
  cacheTime = now;
  return records;
}

export function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split(".");
  if (parts.length !== 3) return null;
  const [day, month, year] = parts.map(Number);
  if (!day || !month || !year) return null;
  return new Date(year, month - 1, day);
}

export function groupBy<T>(
  arr: T[],
  key: (item: T) => string
): Record<string, T[]> {
  return arr.reduce(
    (acc, item) => {
      const k = key(item);
      if (!acc[k]) acc[k] = [];
      acc[k].push(item);
      return acc;
    },
    {} as Record<string, T[]>
  );
}
