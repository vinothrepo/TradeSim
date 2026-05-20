import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  TrendingUp,
  LayoutDashboard,
  Search,
  User,
  LogOut,
  Sparkles,
  Cpu,
} from "lucide-react";
import { useAppStore } from "../store/useAppStore";
import { toast } from "sonner";

export function Layout() {
  const location = useLocation();
  const user = useAppStore((state) => state.user);
  const { positions, alerts, updatePositionPrices, markAlertTriggered } =
    useAppStore();

  useEffect(() => {
    let active = true;

    async function pollPrices() {
      const positionTickers = positions.map((p) => p.ticker);
      const alertTickers = alerts
        .filter((a) => !a.isTriggered)
        .map((a) => a.ticker);
      const allTickersToPoll = Array.from(
        new Set([...positionTickers, ...alertTickers]),
      );

      if (allTickersToPoll.length === 0) return;

      try {
        const promises = allTickersToPoll.map((ticker) =>
          fetch(`/api/stock/${ticker}`).then((res) => res.json()),
        );
        const quotes = await Promise.all(promises);

        if (active) {
          const updates: Record<string, number> = {};
          quotes.forEach((q) => {
            if (q && q.symbol && q.regularMarketPrice) {
              updates[q.symbol] = q.regularMarketPrice;

              // Check alerts
              const stockAlerts = alerts.filter(
                (a) => a.ticker === q.symbol && !a.isTriggered,
              );
              stockAlerts.forEach((alert) => {
                let triggered = false;
                if (
                  alert.condition === "above" &&
                  q.regularMarketPrice >= alert.targetPrice
                ) {
                  triggered = true;
                } else if (
                  alert.condition === "below" &&
                  q.regularMarketPrice <= alert.targetPrice
                ) {
                  triggered = true;
                }

                if (triggered) {
                  toast.success(`Price Alert Triggered!`, {
                    description: `${alert.ticker} has reached ${q.regularMarketPrice} (Target: ${alert.targetPrice})`,
                  });
                  markAlertTriggered(alert.id);
                }
              });
            }
          });

          if (Object.keys(updates).length > 0) {
            updatePositionPrices(updates);
          }
        }
      } catch (err) {
        console.error("Failed to fetch quotes globally", err);
      }
    }

    pollPrices();
    const intervalId = setInterval(pollPrices, 10000); // 10s

    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [positions, alerts, updatePositionPrices, markAlertTriggered]);

  const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "Explore", href: "/search", icon: Search },
    { name: "AI Simulator", href: "/simulator", icon: Sparkles },
    { name: "Algo Studio", href: "/studio", icon: Cpu },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b border-border sticky top-0 bg-card z-50">
        <div className="container mx-auto px-4 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2">
              <div className="bg-primary text-primary-foreground p-1.5 rounded-md">
                <TrendingUp className="w-5 h-5" />
              </div>
              <span className="font-semibold text-lg tracking-tight hidden sm:block">
                TradeSim
              </span>
            </Link>

            <nav className="flex items-center space-x-1">
              {navigation.map((item) => {
                const isActive =
                  item.href === "/"
                    ? location.pathname === "/"
                    : location.pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
                      isActive
                        ? "bg-secondary text-secondary-foreground"
                        : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                    }`}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.name}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground hidden sm:flex">
              <User className="w-4 h-4" />
              {user?.name}
            </div>
            <button
              className="p-2 text-muted-foreground hover:text-foreground rounded-full hover:bg-secondary transition-colors"
              title="Logout"
              onClick={() => (window.location.href = "/signup")}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto p-4 md:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
