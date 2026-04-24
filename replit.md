# Аналитика ПВЗ — Партнёрская сеть Узбекистан

## Описание
Аналитический дашборд для партнёрской сети ПВЗ (пунктов выдачи заказов) в Узбекистане. Данные загружаются в реальном времени из публичной Google Таблицы.

## Источник данных
- **Google Sheets** (публичный CSV-экспорт, без авторизации):  
  `https://docs.google.com/spreadsheets/d/158ECuoVIHdK3L4-b4FwOwb1eGwQqst-8W3TXP_JiiRQ/export?format=csv&gid=0`
- ~488 записей ПВЗ по всему Узбекистану
- Данные кэшируются на 5 минут на сервере

> NOTE: Google Sheets integration (OAuth) was dismissed by user. Data is fetched as public CSV — no auth needed.

## Архитектура
```
/
├── artifacts/
│   ├── api-server/          # Express 5 API (порт 8080)
│   │   └── src/
│   │       ├── lib/pvz-data.ts    # Fetch + parse Google Sheets CSV
│   │       └── routes/pvz.ts     # Аналитические endpoints
│   └── dashboard/           # React + Vite (порт из $PORT)
│       └── src/
│           ├── lib/api.ts         # Типизированный API-клиент
│           └── pages/
│               ├── overview.tsx   # Обзор (главная)
│               ├── cities.tsx     # По городам
│               ├── managers.tsx   # По менеджерам
│               ├── segments.tsx   # По сегментам + договоры
│               ├── growth.tsx     # Рост сети
│               └── list.tsx       # Список ПВЗ с фильтрацией
└── lib/
    ├── api-spec/openapi.yaml      # OpenAPI spec
    └── api-zod/                   # Zod-схемы (auto-generated)
```

## Страницы дашборда
1. **Обзор** — KPI карточки, топ-10 городов, статус, менеджеры, сегменты, НДС
2. **По городам** — бар-чарт топ-20, полная таблица всех 209+ городов
3. **По менеджерам** — карточки менеджеров, радар-чарт, детальная таблица
4. **По сегментам** — сегменты 1/2/3, типы договоров (Offer_v1/Standart/Basic new), НДС, топ партнёры
5. **Рост сети** — кумулятивный Area-chart, помесячный Bar-chart, таблица
6. **Список ПВЗ** — полная таблица с поиском, фильтрами (статус/менеджер/сегмент), сортировкой, пагинацией

## API endpoints
- `GET /api/pvz/summary` — сводные KPI
- `GET /api/pvz/all` — все записи (с фильтрацией)
- `GET /api/pvz/by-city` — по городам
- `GET /api/pvz/by-manager` — по менеджерам
- `GET /api/pvz/by-segment` — по сегментам
- `GET /api/pvz/by-status` — по статусу
- `GET /api/pvz/by-contract` — по типу договора
- `GET /api/pvz/growth` — рост по месяцам
- `GET /api/pvz/top-partners` — топ партнёры
- `GET /api/pvz/by-nds` — разбивка по НДС

## Стек
- **Frontend**: React 18, Vite, Recharts, TailwindCSS, shadcn/ui, React Query, Wouter
- **Backend**: Express 5, TypeScript, Node.js https (встроенный)
- **Нет OAuth**: таблица публичная, данные берём через CSV-экспорт напрямую
