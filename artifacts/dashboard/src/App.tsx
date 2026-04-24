import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { AuthProvider, useAuth } from "@/lib/auth";
import { MainLayout } from "@/components/layout/main-layout";
import NotFound from "@/pages/not-found";

import Overview from "@/pages/overview";
import Cities from "@/pages/cities";
import Managers from "@/pages/managers";
import Segments from "@/pages/segments";
import Growth from "@/pages/growth";
import List from "@/pages/list";
import Telegram from "@/pages/telegram";
import Login from "@/pages/login";
import AccessStatus from "@/pages/access-status";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 2,
    },
  },
});

function ProtectedRoutes() {
  return (
    <MainLayout>
      <Switch>
        <Route path="/" component={Overview} />
        <Route path="/cities" component={Cities} />
        <Route path="/managers" component={Managers} />
        <Route path="/segments" component={Segments} />
        <Route path="/growth" component={Growth} />
        <Route path="/list" component={List} />
        <Route path="/telegram" component={Telegram} />
        <Route component={NotFound} />
      </Switch>
    </MainLayout>
  );
}

function AuthGate() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Загрузка…
      </div>
    );
  }
  if (!user) return <Login />;
  if (user.status !== "active") return <AccessStatus />;
  return <ProtectedRoutes />;
}

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="pvz-theme">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <AuthGate />
            </WouterRouter>
          </AuthProvider>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
