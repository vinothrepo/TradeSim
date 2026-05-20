import React, { useEffect, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { formatCurrency, formatPercent } from "../lib/utils";
import { Link } from "react-router-dom";
import { Sparkles, Loader2 } from "lucide-react";

export function DashboardPage() {
  const {
    initialCapital,
    realizedPnL,
    positions,
    updatePositionPrices,
    alerts,
  } = useAppStore();
  const [news, setNews] = useState<any[]>([]);
  const [loadingNews, setLoadingNews] = useState(true);
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [loadingSummaries, setLoadingSummaries] = useState<
    Record<string, boolean>
  >({});

  const handleSummarize = async (
    e: React.MouseEvent,
    item: any,
    id: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (summaries[id] || loadingSummaries[id]) return;

    setLoadingSummaries((prev) => ({ ...prev, [id]: true }));
    try {
      const response = await fetch("/api/summarize-news", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: item.title, publisher: item.publisher }),
      });
      const data = await response.json();
      if (data.summary) {
        setSummaries((prev) => ({ ...prev, [id]: data.summary }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSummaries((prev) => ({ ...prev, [id]: false }));
    }
  };

  // Fetch prices for active positions and global news
  useEffect(() => {
    let active = true;

    async function fetchData() {
      // Fetch news
      try {
        const newsRes = await fetch("/api/news");
        if (newsRes.ok && active) {
          const newsData = await newsRes.json();
          setNews(newsData);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoadingNews(false);
      }

      // Fetch position updates
      if (positions.length > 0) {
        try {
          const promises = positions.map((p) =>
            fetch(`/api/stock/${p.ticker}`).then((res) => res.json()),
          );
          const quotes = await Promise.all(promises);

          if (active) {
            const updates: Record<string, number> = {};
            quotes.forEach((q) => {
              if (q && q.symbol && q.regularMarketPrice) {
                updates[q.symbol] = q.regularMarketPrice;
              }
            });
            updatePositionPrices(updates);
          }
        } catch (err) {
          console.error("Failed to fetch quotes", err);
        }
      }
    }

    fetchData();
    const interval = setInterval(fetchData, 10000); // 10s updates

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [positions.map((p) => p.ticker).join(","), updatePositionPrices]);

  // Calculations
  const accountBalance = initialCapital + realizedPnL;

  let unrealizedPnL = 0;
  let totalPositionValue = 0;

  positions.forEach((p) => {
    const currentPrice = p.currentPrice || p.averagePrice;
    const positionValue = p.shares * currentPrice;
    const costBasis = p.shares * p.averagePrice;

    unrealizedPnL += positionValue - costBasis;
    totalPositionValue += positionValue;
  });

  const equity = accountBalance + unrealizedPnL;

  // Assume a 50% margin requirement for stocks
  const accountMargin = totalPositionValue * 0.5;
  const availableFunds = equity - accountMargin;
  const ordersMargin = 0; // Margin reserved for pending limit/stop orders
  const marginBufferPercent = equity > 0 ? availableFunds / equity : 0;

  const metrics = [
    { label: "Account Balance", value: formatCurrency(accountBalance) },
    { label: "Equity", value: formatCurrency(equity), highlight: true },
    {
      label: "Realized PnL",
      value: formatCurrency(realizedPnL),
      color: realizedPnL >= 0 ? "text-emerald-500" : "text-red-500",
    },
    {
      label: "Unrealized PnL",
      value: formatCurrency(unrealizedPnL),
      color: unrealizedPnL >= 0 ? "text-emerald-500" : "text-red-500",
    },
    { label: "Account Margin", value: formatCurrency(accountMargin) },
    { label: "Available Funds", value: formatCurrency(availableFunds) },
    { label: "Orders Margin", value: formatCurrency(ordersMargin) },
    { label: "Margin Buffer", value: formatPercent(marginBufferPercent) },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Top Section: Financial Metrics Grid */}
      <section>
        <h2 className="text-xl font-bold mb-4 tracking-tight">
          Account Overview
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {metrics.map((metric) => (
            <Card
              key={metric.label}
              className={
                metric.highlight
                  ? "border-primary ring-1 ring-primary/20 shadow-sm bg-card"
                  : "border-border shadow-sm bg-card"
              }
            >
              <CardContent className="p-4 flex flex-col justify-between h-full">
                <span className="text-xs font-bold text-muted-foreground uppercase mb-1">
                  {metric.label}
                </span>
                <span
                  className={`text-xl font-bold tracking-tight ${metric.color || "text-foreground"}`}
                >
                  {metric.value}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Active Positions */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold tracking-tight">Open Positions</h2>
          <Link
            to="/search"
            className="text-sm font-semibold text-primary hover:underline"
          >
            Trade / Search
          </Link>
        </div>
        {positions.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
            No open positions. Use the Explore tab to find stocks to trade.
          </div>
        ) : (
          <div className="rounded-lg border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-secondary/50 text-muted-foreground font-medium border-b">
                <tr>
                  <th className="px-4 py-3">Ticker</th>
                  <th className="px-4 py-3 text-right">Shares</th>
                  <th className="px-4 py-3 text-right">Avg Price</th>
                  <th className="px-4 py-3 text-right">Current Price</th>
                  <th className="px-4 py-3 text-right">Mkt Value</th>
                  <th className="px-4 py-3 text-right">Unrealized</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y relative">
                {positions.map((p) => {
                  const currentPrice = p.currentPrice || p.averagePrice;
                  const value = p.shares * currentPrice;
                  const unrealized = value - p.shares * p.averagePrice;
                  const isProfitable = unrealized >= 0;

                  return (
                    <tr
                      key={p.ticker}
                      className="hover:bg-secondary/20 transition-colors group cursor-default"
                    >
                      <td className="px-4 py-3 font-semibold">{p.ticker}</td>
                      <td className="px-4 py-3 text-right font-mono">
                        {p.shares}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatCurrency(p.averagePrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatCurrency(currentPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {formatCurrency(value)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono ${isProfitable ? "text-emerald-500" : "text-red-500"}`}
                      >
                        {formatCurrency(unrealized)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/search/${p.ticker}`}
                          className="text-xs font-semibold text-primary opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Active Price Alerts */}
      {alerts.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold tracking-tight">
              Active Price Alerts
            </h2>
            <Link
              to="/search"
              className="text-sm font-semibold text-primary hover:underline"
            >
              Manage Alerts
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {alerts.map((alert) => (
              <Card
                key={alert.id}
                className={`border-border shadow-sm ${alert.isTriggered ? "bg-primary/5 border-primary/20" : "bg-card"}`}
              >
                <CardContent className="p-4 flex flex-col justify-between h-full">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-sm font-bold tracking-tight">
                      {alert.ticker}
                    </span>
                    {alert.isTriggered ? (
                      <span className="text-[10px] uppercase font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded">
                        Triggered
                      </span>
                    ) : (
                      <span className="text-[10px] uppercase font-bold text-muted-foreground bg-secondary px-2 py-0.5 rounded">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-muted-foreground text-xs font-semibold uppercase">
                      {alert.condition}
                    </span>
                    <span className="text-xl font-mono tracking-tight">
                      {formatCurrency(alert.targetPrice)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Section: Live Stock News */}
      <section>
        <h2 className="text-xl font-bold mb-4 tracking-tight">Market News</h2>
        {loadingNews ? (
          <div className="flex gap-4 animate-pulse">
            <div className="h-32 bg-secondary rounded-xl flex-1"></div>
            <div className="h-32 bg-secondary rounded-xl flex-1"></div>
            <div className="h-32 bg-secondary rounded-xl flex-1"></div>
          </div>
        ) : news.length === 0 ? (
          <div className="text-muted-foreground p-8 text-center border rounded-lg bg-card/20">
            No market news available at the moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {news.slice(0, 6).map((item, i) => {
              const newsId = item.uuid || `${i}-${item.providerPublishTime}`;
              return (
                <div
                  key={newsId}
                  className="flex flex-col rounded-xl border bg-card transition-all hover:border-primary/50 hover:shadow-sm overflow-hidden"
                >
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                    className="p-4 flex flex-col justify-between flex-1 group"
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <span className="text-xs font-medium text-muted-foreground group-hover:text-primary transition-colors">
                          {item.publisher}
                        </span>
                        <span className="text-xs text-muted-foreground font-mono">
                          {new Date(
                            item.providerPublishTime * 1000,
                          ).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <h3 className="font-medium text-sm leading-tight group-hover:text-primary transition-colors">
                        {item.title}
                      </h3>
                    </div>
                    {item.relatedTickers && item.relatedTickers.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1">
                        {item.relatedTickers.slice(0, 3).map((t: string) => (
                          <span
                            key={t}
                            className="text-[10px] uppercase font-mono px-1.5 py-0.5 bg-secondary text-secondary-foreground rounded"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </a>

                  <div className="px-4 pb-4 pt-1 bg-card">
                    {!summaries[newsId] ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full text-xs h-8 bg-secondary/50 hover:bg-secondary flex items-center justify-center gap-1.5"
                        onClick={(e) => handleSummarize(e, item, newsId)}
                        disabled={loadingSummaries[newsId]}
                      >
                        {loadingSummaries[newsId] ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />{" "}
                            Generating...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3 text-fuchsia-400" /> AI
                            Summary
                          </>
                        )}
                      </Button>
                    ) : (
                      <div className="text-sm border-t border-border/50 pt-3 mt-1 relative">
                        <div className="absolute -top-3 left-3 bg-card px-1 flex items-center gap-1 text-[10px] uppercase font-bold text-fuchsia-400">
                          <Sparkles className="w-3 h-3" /> AI Summary
                        </div>
                        <p className="text-muted-foreground italic leading-relaxed text-[13px]">
                          {summaries[newsId]}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
