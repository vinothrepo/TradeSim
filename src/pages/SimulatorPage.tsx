import React, { useState, useMemo, useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent } from "../components/ui/card";
import { Textarea } from "../components/ui/textarea";
import { formatCurrency } from "../lib/utils";
import {
  Loader2,
  Sparkles,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  ShieldAlert,
  Zap,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import { motion, AnimatePresence } from "framer-motion";

function AnimatedCounter({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    let startTimestamp: number | null = null;
    const duration = 2000;
    const startValue = displayValue;
    
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplayValue(startValue + (value - startValue) * ease);
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    };
    window.requestAnimationFrame(step);
  }, [value]);

  return <>{formatCurrency(displayValue)}</>;
}

function SimulatingMarket({ baseEquity }: { baseEquity: number; key?: string }) {
  const [tempValue, setTempValue] = useState(baseEquity);
  
  useEffect(() => {
    const iv = setInterval(() => {
      const swing = baseEquity * 0.05;
      const noise = (Math.random() - 0.5) * swing;
      setTempValue(baseEquity + noise);
    }, 75);
    return () => clearInterval(iv);
  }, [baseEquity]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      key="loading"
      className="py-24 flex flex-col items-center justify-center text-center space-y-6 mt-8"
    >
      <div className="relative">
        <div className="absolute inset-0 bg-fuchsia-500/20 blur-3xl rounded-full" />
        <Loader2 className="w-12 h-12 animate-spin text-fuchsia-400 relative z-10" />
      </div>
      <div className="space-y-2 relative z-10">
        <h3 className="text-xl font-bold text-white tracking-wide uppercase">
          Live Market Simulator Active
        </h3>
        <p className="text-zinc-400 text-sm max-w-md mx-auto">
          Projecting market impact against algorithmic volatility structures...
        </p>
      </div>
      
      <div className="bg-black/40 border border-white/10 px-8 py-6 rounded-2xl relative z-10 w-full max-w-sm mt-8 shadow-[0_0_50px_rgba(217,70,239,0.1)]">
        <p className="text-xs font-mono uppercase tracking-widest text-zinc-500 mb-2">Calculating Equity Trajectory</p>
        <p className={`text-4xl font-mono font-black ${tempValue > baseEquity ? 'text-emerald-400' : 'text-red-400'}`}>
          {formatCurrency(tempValue)}
        </p>
      </div>
    </motion.div>
  );
}

const PRESET_SCENARIOS = [
  "Federal Reserve Cuts Rates by 2%",
  "Global Tech Supply Chain Disruption",
  "New Clean Energy Mandate",
  "Major AI Breakthrough Announced Tomorrow",
];

function HoldingImpactCard({ holding, i }: { holding: any; i: number; key?: React.Key }) {
  const isUp = holding.direction === "up" || holding.impactPercent > 0;
  const colorClass = isUp
    ? "bg-emerald-500/10 border-emerald-500/30"
    : "bg-red-500/10 border-red-500/30";
  const textColorClass = isUp
    ? "text-emerald-400 drop-shadow-[0_0_5px_rgba(52,211,153,0.8)]"
    : "text-red-400 drop-shadow-[0_0_5px_rgba(248,113,113,0.8)]";

  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await fetch(`/api/historical/${holding.ticker}`);
        const data = await res.json();
        if (Array.isArray(data)) {
          const formatted = data.map((d: any) => ({
            date: new Date(d.date).toLocaleDateString(),
            price: d.close,
          }));
          setHistory(formatted);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchHistory();
  }, [holding.ticker]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: i * 0.1 }}
    >
      <Card
        className={`backdrop-blur-md border ${colorClass} h-full flex flex-col justify-between`}
      >
        <CardContent className="p-5 space-y-3 flex-1 flex flex-col">
          <div className="flex justify-between items-center z-10">
            <span className="font-bold text-lg">{holding.ticker}</span>
            <span
              className={`font-mono text-lg font-bold flex items-center ${textColorClass}`}
            >
              {isUp ? (
                <TrendingUp className="w-5 h-5 mr-1" />
              ) : (
                <TrendingDown className="w-5 h-5 mr-1" />
              )}
              {isUp ? "+" : ""}
              {holding.impactPercent}%
            </span>
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed z-10 flex-1">
            {holding.explanation}
          </p>

          {history.length > 0 && (
            <div className="h-16 w-full -mx-2 -mb-2 mt-4 opacity-70">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history}>
                  <Line
                    type="monotone"
                    dataKey="price"
                    stroke={isUp ? "#10b981" : "#ef4444"}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <YAxis domain={["auto", "auto"]} hide />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function SimulatorPage() {
  const { positions, cashBalance } = useAppStore();
  const [scenarioInput, setScenarioInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const totalPositionsValue = positions.reduce(
    (sum, p) => sum + p.shares * p.currentPrice,
    0,
  );
  const currentEquity = cashBalance + totalPositionsValue;

  const handleSimulate = async () => {
    if (!scenarioInput) return;
    setLoading(true);
    setResult(null);

    const portfolioData = {
      cashBalance,
      positions: positions.map((p) => ({
        ticker: p.ticker,
        shares: p.shares,
        currentValue: p.shares * p.currentPrice,
      })),
    };

    try {
      const res = await fetch("/api/simulate-scenario", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          scenario: scenarioInput,
          portfolio: portfolioData,
        }),
      });

      if (!res.ok) {
        throw new Error("Simulation failed");
      }

      const data = await res.json();
      setResult(data);
    } catch (err) {
      console.error(err);
      alert("Error simulating scenario");
    } finally {
      setLoading(false);
    }
  };

  const chartData = useMemo(() => {
    if (!result) return [];

    // Create a 30, 60, 90 day projection assuming current goes steady, and simulated changes.
    // For visual effect, let's interpolate
    const data = [
      {
        day: "Day 0",
        currentTrajectory: currentEquity,
        simulated: currentEquity,
      },
      {
        day: "Day 30",
        currentTrajectory: currentEquity * 1.01,
        simulated: result.projectedEquity.day30,
      },
      {
        day: "Day 60",
        currentTrajectory: currentEquity * 1.02,
        simulated: result.projectedEquity.day60,
      },
      {
        day: "Day 90",
        currentTrajectory: currentEquity * 1.03,
        simulated: result.projectedEquity.day90,
      },
    ];
    return data;
  }, [result, currentEquity]);

  const getTierColor = (tier: string) => {
    if (tier?.includes("S"))
      return "text-fuchsia-400 drop-shadow-[0_0_8px_rgba(232,121,249,0.8)]";
    if (tier?.includes("A"))
      return "text-emerald-400 drop-shadow-[0_0_8px_rgba(52,211,153,0.8)]";
    if (tier?.includes("B"))
      return "text-blue-400 drop-shadow-[0_0_8px_rgba(96,165,250,0.8)]";
    if (tier?.includes("C"))
      return "text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.8)]";
    return "text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]";
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 rounded-xl overflow-hidden relative">
      {/* Background glowing orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-900/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-900/20 blur-[120px] pointer-events-none" />

      <div className="relative z-10 p-6 md:p-10 max-w-7xl mx-auto space-y-12">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center justify-center p-3 bg-zinc-900/50 rounded-2xl border border-white/10 backdrop-blur-xl mb-4 shadow-[0_0_30px_rgba(168,85,247,0.15)] relative">
            <Sparkles className="w-8 h-8 text-fuchsia-400" />
            <div className="absolute inset-0 bg-fuchsia-400/20 blur-xl rounded-full" />
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-br from-white via-zinc-200 to-zinc-500">
            AI Scenario Simulator
          </h1>
          <p className="text-lg text-zinc-400">
            Stress-test your portfolio against global events. Powered by Gemini.
          </p>
        </div>

        {/* Input Engine */}
        <Card className="bg-zinc-900/40 border-white/10 backdrop-blur-md overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-fuchsia-500 to-emerald-500 opacity-50" />
          <CardContent className="p-6 md:p-8 flex flex-col md:flex-row gap-8">
            <div className="flex-1 space-y-4">
              <h3 className="text-xl font-bold flex items-center gap-2 text-white">
                <Zap className="w-5 h-5 text-amber-400" />
                Define Scenario
              </h3>
              <Textarea
                placeholder="What happens if..."
                value={scenarioInput}
                onChange={(e) => setScenarioInput(e.target.value)}
                className="min-h-[120px] resize-none bg-black/40 border-white/10 focus-visible:ring-fuchsia-500/50 text-base text-white placeholder:text-zinc-500"
              />
              <div className="flex flex-wrap gap-2">
                {PRESET_SCENARIOS.map((preset) => (
                  <button
                    key={preset}
                    onClick={() => setScenarioInput(preset)}
                    className="text-xs bg-zinc-800 hover:bg-zinc-700 transition-colors border border-white/5 py-1.5 px-3 rounded-full text-white"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <div className="w-full md:w-64 flex flex-col justify-end space-y-4">
              <div className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-2">
                <p className="text-sm text-zinc-400 font-medium uppercase tracking-wider">
                  Current Equity
                </p>
                <p className="text-2xl font-mono text-white">
                  {formatCurrency(currentEquity)}
                </p>
                <p className="text-xs text-zinc-500">
                  {positions.length} Active Positions
                </p>
              </div>
              <Button
                onClick={handleSimulate}
                disabled={loading || !scenarioInput || positions.length === 0}
                className="w-full h-12 bg-white text-black hover:bg-zinc-200 font-bold tracking-wide relative overflow-hidden group"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Simulating...
                  </>
                ) : (
                  "Run Simulation"
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent -translate-x-[200%] group-hover:translate-x-[200%] transition-transform duration-1000" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        <AnimatePresence mode="wait">
          {loading ? (
            <SimulatingMarket baseEquity={currentEquity} key="loading" />
          ) : result ? (
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.5, type: "spring" }}
              key="result"
              className="space-y-8"
            >
              {/* Top Metrics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Risk Score */}
                <Card className="bg-zinc-900/40 border-white/10 backdrop-blur-md md:col-span-1 flex flex-col items-center justify-center p-8 relative overflow-hidden group">
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/50" />
                  <p className="text-sm font-bold uppercase tracking-widest text-zinc-400 mb-4 z-10 relative">
                    Resilience Rating
                  </p>
                  <div className="text-7xl font-black z-10 relative">
                    <span className={getTierColor(result.riskScore)}>
                      {result.riskScore}
                    </span>
                  </div>
                </Card>

                {/* Chart Projection */}
                <Card className="bg-zinc-900/40 border-white/10 backdrop-blur-md md:col-span-2 p-6 flex flex-col">
                  <div className="flex justify-between items-end mb-6">
                    <div>
                      <p className="text-sm font-bold uppercase tracking-widest text-zinc-400">
                        90-Day Projection
                      </p>
                      <div className="flex items-baseline gap-3 mt-1">
                        <span className="text-3xl font-mono">
                          <AnimatedCounter value={result.projectedEquity.day90} />
                        </span>
                        {result.projectedEquity.day90 >= currentEquity ? (
                          <span className="text-emerald-400 text-sm flex items-center drop-shadow-[0_0_8px_rgba(52,211,153,0.5)]">
                            <TrendingUp className="w-4 h-4 mr-1" />+
                            {formatPercent(
                              (result.projectedEquity.day90 - currentEquity) /
                                currentEquity,
                            )}
                          </span>
                        ) : (
                          <span className="text-red-400 text-sm flex items-center drop-shadow-[0_0_8px_rgba(248,113,113,0.5)]">
                            <TrendingDown className="w-4 h-4 mr-1" />
                            {formatPercent(
                              (result.projectedEquity.day90 - currentEquity) /
                                currentEquity,
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 min-h-[200px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(255,255,255,0.05)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="day"
                          stroke="rgba(255,255,255,0.3)"
                          tick={{ fontSize: 12 }}
                          tickMargin={10}
                          axisLine={false}
                        />
                        <YAxis
                          domain={["auto", "auto"]}
                          tickFormatter={(val) =>
                            `$${(val / 1000).toFixed(0)}k`
                          }
                          stroke="rgba(255,255,255,0.3)"
                          tick={{ fontSize: 12 }}
                          width={60}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "rgba(24,24,27,0.9)",
                            border: "1px solid rgba(255,255,255,0.1)",
                            borderRadius: "8px",
                          }}
                          formatter={(value: number) => formatCurrency(value)}
                        />
                        <ReferenceLine
                          y={currentEquity}
                          stroke="rgba(255,255,255,0.2)"
                          strokeDasharray="3 3"
                        />
                        <Line
                          type="monotone"
                          dataKey="currentTrajectory"
                          stroke="rgba(255,255,255,0.3)"
                          strokeWidth={2}
                          dot={false}
                          name="Current Trajectory"
                        />
                        <Line
                          type="monotone"
                          dataKey="simulated"
                          stroke="#d946ef"
                          strokeWidth={3}
                          dot={{ r: 4, fill: "#d946ef", strokeWidth: 0 }}
                          activeDot={{ r: 6 }}
                          name="Simulated Scenario"
                          isAnimationActive={true}
                          animationDuration={2500}
                          animationEasing="ease-out"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* Holdings Impact Grid */}
              <div className="space-y-4">
                <h3 className="text-xl font-bold px-2">Holdings Impact</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {result.holdingsImpact.map((holding: any, i: number) => (
                    <HoldingImpactCard
                      key={holding.ticker}
                      holding={holding}
                      i={i}
                    />
                  ))}
                </div>
              </div>

              {/* Actionable Insights */}
              <Card className="bg-zinc-900/40 border-white/10 backdrop-blur-md overflow-hidden relative">
                <div className="absolute left-0 top-0 w-1 h-full bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.8)]" />
                <CardContent className="p-8 space-y-8">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-blue-500/20 rounded-xl">
                      <ShieldAlert className="w-6 h-6 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold mb-2">
                        Adjustment Plan
                      </h3>
                      <p className="text-zinc-300 leading-relaxed">
                        {result.adjustmentPlan}
                      </p>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-white/10">
                    <h4 className="text-sm font-bold uppercase tracking-widest text-zinc-400 mb-4">
                      Suggested Trades
                    </h4>
                    <div className="grid gap-4">
                      {result.suggestedTrades.map((trade: any, i: number) => (
                        <div
                          key={i}
                          className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-black/40 rounded-xl border border-white/5 gap-4"
                        >
                          <div className="flex items-center gap-4">
                            <div
                              className={`px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${
                                trade.action === "Buy"
                                  ? "bg-emerald-500/20 text-emerald-400"
                                  : "bg-red-500/20 text-red-400"
                              }`}
                            >
                              {trade.action}
                            </div>
                            <div className="font-mono">
                              {trade.shares}{" "}
                              <span className="text-zinc-500">x</span>{" "}
                              <span className="font-bold text-lg">
                                {trade.ticker}
                              </span>
                            </div>
                          </div>
                          <div className="text-sm text-zinc-400 flex-1 sm:text-right">
                            {trade.reason}
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="gap-2"
                          >
                            Execute <ArrowRight className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

function formatPercent(val: number) {
  return (val * 100).toFixed(1);
}
