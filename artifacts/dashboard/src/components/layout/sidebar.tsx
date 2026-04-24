import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  MapPin,
  Users,
  BarChart3,
  TrendingUp,
  List,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";

const pvzNavigation = [
  { name: "Обзор", href: "/", icon: LayoutDashboard },
  { name: "По городам", href: "/cities", icon: MapPin },
  { name: "По менеджерам", href: "/managers", icon: Users },
  { name: "По сегментам", href: "/segments", icon: BarChart3 },
  { name: "Рост сети", href: "/growth", icon: TrendingUp },
  { name: "Список ПВЗ", href: "/list", icon: List },
];

const tgNavigation = [
  { name: "Telegram-группа", href: "/telegram", icon: MessageSquare },
];

export function Sidebar() {
  const [location] = useLocation();

  return (
    <div className="flex h-full w-64 flex-col bg-sidebar border-r border-sidebar-border">
      <div className="flex h-16 items-center px-4 border-b border-sidebar-border gap-3">
        <img
          src="/uzum-icon.png"
          alt="Uzum"
          className="h-9 w-9 rounded-xl object-cover shrink-0"
        />
        <div>
          <div className="font-bold text-sm leading-tight">Аналитика ПВЗ</div>
          <div className="text-[11px] text-muted-foreground leading-tight mt-0.5">Узбекистан</div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
        <div>
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Сеть ПВЗ
          </p>
          <nav className="space-y-0.5">
            {pvzNavigation.map((item) => {
              const isActive =
                location === item.href ||
                (item.href !== "/" && location.startsWith(item.href));
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div>
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Коммуникации
          </p>
          <nav className="space-y-0.5">
            {tgNavigation.map((item) => {
              const isActive = location.startsWith(item.href);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-4 border-t border-sidebar-border">
        <p className="text-[11px] text-muted-foreground text-center">
          Данные: Google Sheets · Telegram
        </p>
      </div>
    </div>
  );
}
