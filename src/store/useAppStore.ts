import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface PriceAlert {
  id: string;
  ticker: string;
  targetPrice: number;
  condition: "above" | "below";
  isTriggered: boolean;
}

export interface BotRule {
  id: string;
  condition: string; // e.g. 'RSI < 30', 'MACD Crossover', 'Price drop 5%'
  action: string; // e.g. 'Buy $1000', 'Sell 50%', 'Stop Loss 5%'
}

export interface Bot {
  id: string;
  name: string;
  ticker: string;
  status: "running" | "paused";
  rules: BotRule[];
}

export interface Position {
  ticker: string;
  shares: number;
  averagePrice: number;
  currentPrice?: number; // fetched live
}

interface AppState {
  // Auth & Onboarding
  user: { name: string; password?: string } | null;
  hasSetCapital: boolean;

  // Portfolio
  initialCapital: number;
  cashBalance: number;
  realizedPnL: number;
  positions: Position[];
  alerts: PriceAlert[];
  bots: Bot[];

  // Actions
  signUp: (name: string, password?: string) => void;
  signIn: (name: string, password?: string) => boolean;
  signOut: () => void;
  setInitialCapital: (amount: number) => void;
  buyStock: (ticker: string, shares: number, price: number) => void;
  sellStock: (ticker: string, shares: number, price: number) => void;
  updatePositionPrices: (quotes: Record<string, number>) => void;
  addAlert: (
    ticker: string,
    targetPrice: number,
    condition: "above" | "below",
  ) => void;
  removeAlert: (id: string) => void;
  markAlertTriggered: (id: string) => void;

  // Bot Actions
  saveBot: (bot: Omit<Bot, "id">) => void;
  toggleBotStatus: (id: string) => void;
  deleteBot: (id: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      user: null,
      hasSetCapital: false,

      initialCapital: 0,
      cashBalance: 0,
      realizedPnL: 0,
      positions: [],
      alerts: [],
      bots: [],

      signUp: (name, password) => set({ user: { name, password } }),

      signIn: (name, password) => {
        const state = get();
        if (
          state.user &&
          state.user.name === name &&
          state.user.password === password
        ) {
          return true;
        }
        return false;
      },

      signOut: () =>
        set({
          user: null,
          hasSetCapital: false,
          initialCapital: 0,
          cashBalance: 0,
          realizedPnL: 0,
          positions: [],
          alerts: [],
        }),

      setInitialCapital: (amount) =>
        set({
          initialCapital: amount,
          cashBalance: amount,
          hasSetCapital: true,
        }),

      buyStock: (ticker, shares, price) =>
        set((state) => {
          const cost = shares * price;
          if (state.cashBalance < cost) return state; // insufficient funds

          const existing = state.positions.find((p) => p.ticker === ticker);
          let newPositions;
          if (existing) {
            const newShares = existing.shares + shares;
            const newAvgPrice =
              (existing.shares * existing.averagePrice + cost) / newShares;
            newPositions = state.positions.map((p) =>
              p.ticker === ticker
                ? { ...p, shares: newShares, averagePrice: newAvgPrice }
                : p,
            );
          } else {
            newPositions = [
              ...state.positions,
              { ticker, shares, averagePrice: price },
            ];
          }

          return {
            cashBalance: state.cashBalance - cost,
            positions: newPositions,
          };
        }),

      sellStock: (ticker, shares, price) =>
        set((state) => {
          const existing = state.positions.find((p) => p.ticker === ticker);
          if (!existing || existing.shares < shares) return state; // Invalid sell

          const revenue = shares * price;
          const costBasis = shares * existing.averagePrice;
          const realizedProfit = revenue - costBasis;

          const newShares = existing.shares - shares;
          let newPositions = state.positions;

          if (newShares === 0) {
            newPositions = state.positions.filter((p) => p.ticker !== ticker);
          } else {
            newPositions = state.positions.map((p) =>
              p.ticker === ticker ? { ...p, shares: newShares } : p,
            );
          }

          return {
            cashBalance: state.cashBalance + revenue,
            realizedPnL: state.realizedPnL + realizedProfit,
            positions: newPositions,
          };
        }),

      updatePositionPrices: (quotes) =>
        set((state) => ({
          positions: state.positions.map((p) => ({
            ...p,
            currentPrice:
              quotes[p.ticker] !== undefined
                ? quotes[p.ticker]
                : p.currentPrice,
          })),
        })),

      addAlert: (ticker, targetPrice, condition) =>
        set((state) => ({
          alerts: [
            ...state.alerts,
            {
              id: Math.random().toString(36).substring(2, 9),
              ticker: ticker.toUpperCase(),
              targetPrice,
              condition,
              isTriggered: false,
            },
          ],
        })),

      removeAlert: (id) =>
        set((state) => ({
          alerts: state.alerts.filter((a) => a.id !== id),
        })),

      markAlertTriggered: (id) =>
        set((state) => ({
          alerts: state.alerts.map((a) =>
            a.id === id ? { ...a, isTriggered: true } : a,
          ),
        })),

      saveBot: (botData) =>
        set((state) => ({
          bots: [
            ...state.bots,
            { ...botData, id: Math.random().toString(36).substring(2, 9) },
          ],
        })),

      toggleBotStatus: (id) =>
        set((state) => ({
          bots: state.bots.map((b) =>
            b.id === id
              ? { ...b, status: b.status === "running" ? "paused" : "running" }
              : b,
          ),
        })),

      deleteBot: (id) =>
        set((state) => ({
          bots: state.bots.filter((b) => b.id !== id),
        })),
    }),
    {
      name: "tradesim-storage", // name of the item in the storage (must be unique)
    },
  ),
);
