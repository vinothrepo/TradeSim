import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { AdvancedRealTimeChart } from "react-ts-tradingview-widgets";
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Search } from 'lucide-react';
import { formatCurrency, formatPercent } from '../lib/utils';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Label } from '../components/ui/label';

const POPULAR_SYMBOLS = ['NVDA', 'AAPL', 'MSFT', 'AMZN', 'META', 'GOOGL', 'TSLA', 'AMD', 'NFLX', 'SPY'];

export function StockSearchPage() {
  const { ticker: paramTicker } = useParams();
  const navigate = useNavigate();
  
  const [initialTicker] = useState(() => paramTicker || POPULAR_SYMBOLS[Math.floor(Math.random() * POPULAR_SYMBOLS.length)]);
  
  const [searchInput, setSearchInput] = useState(paramTicker || initialTicker);
  const [ticker, setTicker] = useState(initialTicker);
  
  const [quote, setQuote] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Trading Modal State
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [tradeType, setTradeType] = useState<'buy' | 'sell'>('buy');
  const [shares, setShares] = useState('1');

  // Alert State
  const [alertPrice, setAlertPrice] = useState('');
  const [alertCondition, setAlertCondition] = useState<'above' | 'below'>('above');

  const { cashBalance, positions, buyStock, sellStock, addAlert, alerts, removeAlert } = useAppStore();

  const currentPosition = positions.find(p => p.ticker === ticker);
  const activeAlerts = alerts.filter(a => a.ticker === ticker && !a.isTriggered);

  const handleSetAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const price = parseFloat(alertPrice);
    if (!isNaN(price) && price > 0) {
      addAlert(ticker, price, alertCondition);
      setAlertPrice('');
      toast.success(`Alert set for ${ticker} ${alertCondition} ${formatCurrency(price)}`);
    }
  };

  // Fetch live price
  const searchStock = async (symbol: string) => {
    if (!symbol) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/stock/${symbol}`);
      if (!res.ok) throw new Error('Failed to fetch stock info');
      const data = await res.json();
      if (!data || !data.regularMarketPrice) throw new Error('Invalid symbol or no data');
      setQuote(data);
      setTicker(symbol.toUpperCase());
      navigate(`/search/${symbol.toUpperCase()}`, { replace: true });
    } catch (err: any) {
      setError('That is not a valid ticker symbol. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    searchStock(initialTicker);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchStock(searchInput);
  };

  const executeTrade = (e: React.FormEvent) => {
    e.preventDefault();
    const numShares = parseFloat(shares);
    if (isNaN(numShares) || numShares <= 0) return;
    
    if (!quote?.regularMarketPrice) return;
    
    if (tradeType === 'buy') {
      buyStock(ticker, numShares, quote.regularMarketPrice);
    } else {
      sellStock(ticker, numShares, quote.regularMarketPrice);
    }
    
    setTradeModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 min-h-[calc(100vh-6rem)] flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold tracking-tight">Explore Markets</h2>
        <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search ticker (e.g., TSLA)"
              className="pl-9"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={loading}>
            {loading ? 'Searching...' : 'Search'}
          </Button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 text-sm">
          {error}
        </div>
      )}

      {quote && !error ? (
        <div className="flex-1 flex flex-col xl:flex-row gap-6">
          {/* Main Chart Column */}
          <div className="flex-1 flex flex-col min-h-[600px] xl:min-h-[800px] border rounded-xl overflow-hidden bg-card shadow-sm">
            <div className="p-4 sm:p-6 border-b flex justify-between items-start">
              <div>
                <h1 className="text-3xl font-bold tracking-tight">{quote.symbol}</h1>
                <p className="text-muted-foreground">{quote.shortName || quote.longName}</p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-mono tracking-tight">
                  {formatCurrency(quote.regularMarketPrice)}
                </div>
                <div className={`text-sm font-medium ${quote.regularMarketChange >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                  {quote.regularMarketChange >= 0 ? '+' : ''}{quote.regularMarketChange.toFixed(2)} ({quote.regularMarketChangePercent.toFixed(2)}%)
                </div>
              </div>
            </div>
            
            <div className="flex-1 w-full relative -z-0">
              <div className="absolute inset-0">
                <AdvancedRealTimeChart 
                  symbol={ticker}
                  theme="dark" // user wants it black
                  autosize
                  hide_side_toolbar={false}
                  allow_symbol_change={false}
                  save_image={false}
                  container_id="tradingview_chart"
                />
              </div>
            </div>
          </div>

          {/* Sidebar / Trade Panel */}
          <div className="w-full xl:w-80 space-y-6">
            <div className="border rounded-xl p-6 bg-card">
              <h3 className="font-bold mb-4 text-lg">Trade {ticker}</h3>
              <div className="space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Available Cash</span>
                  <span className="font-mono">{formatCurrency(cashBalance)}</span>
                </div>
                {currentPosition && (
                  <div className="flex justify-between text-sm border-t pt-2">
                    <span className="text-muted-foreground">Your Position</span>
                    <span className="font-mono text-right">
                      {currentPosition.shares} shares<br/>
                      <span className="text-xs text-muted-foreground">Avg: {formatCurrency(currentPosition.averagePrice)}</span>
                    </span>
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-2 pt-4">
                  <Button 
                    onClick={() => { setTradeType('buy'); setTradeModalOpen(true); }}
                    className="w-full"
                    variant="default"
                  >
                    Buy
                  </Button>
                  <Button 
                    onClick={() => { setTradeType('sell'); setTradeModalOpen(true); }}
                    className="w-full"
                    variant="outline"
                    disabled={!currentPosition || currentPosition.shares <= 0}
                  >
                    Sell
                  </Button>
                </div>
              </div>
            </div>

            <div className="border rounded-xl p-6 bg-card text-sm">
              <h3 className="font-bold mb-4">Market Stats</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Previous Close</span>
                  <span className="font-mono">{formatCurrency(quote.regularMarketPreviousClose)}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-muted-foreground">Open</span>
                  <span className="font-mono">{formatCurrency(quote.regularMarketOpen)}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-muted-foreground">Day's Range</span>
                  <span className="font-mono">{quote.regularMarketDayLow?.toFixed(2)} - {quote.regularMarketDayHigh?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-muted-foreground">Volume</span>
                  <span className="font-mono">{quote.regularMarketVolume?.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="border rounded-xl p-6 bg-card text-sm">
              <h3 className="font-bold mb-4">Price Alerts</h3>
              <form onSubmit={handleSetAlert} className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <Button 
                    type="button"
                    variant={alertCondition === 'above' ? 'default' : 'outline'}
                    onClick={() => setAlertCondition('above')}
                    className="w-full text-xs"
                    size="sm"
                  >Above</Button>
                  <Button 
                    type="button"
                    variant={alertCondition === 'below' ? 'default' : 'outline'}
                    onClick={() => setAlertCondition('below')}
                    className="w-full text-xs"
                    size="sm"
                  >Below</Button>
                </div>
                <div className="flex gap-2">
                  <Input 
                    type="number" 
                    placeholder="Target Price" 
                    value={alertPrice}
                    onChange={(e) => setAlertPrice(e.target.value)}
                    min="0"
                    step="0.01"
                    className="h-9"
                  />
                  <Button type="submit" size="sm" className="h-9 px-3">Set</Button>
                </div>
              </form>

              {activeAlerts.length > 0 && (
                <div className="mt-6 space-y-2">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Active Alerts</h4>
                  {activeAlerts.map(alert => (
                    <div key={alert.id} className="flex justify-between items-center p-2 rounded-lg bg-secondary/50 border">
                      <span className="font-medium text-xs">
                        {alert.condition === 'above' ? '▲' : '▼'} {formatCurrency(alert.targetPrice)}
                      </span>
                      <button 
                        onClick={() => removeAlert(alert.id)}
                        className="text-muted-foreground hover:text-destructive text-xs transition-colors"
                      >Remove</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        !loading && !error && (
          <div className="flex-1 flex flex-col items-center justify-center border rounded-xl border-dashed py-24 text-muted-foreground">
            <Search className="w-12 h-12 mb-4 opacity-20" />
            <p>Search for a ticker to view live charts and trade.</p>
          </div>
        )
      )}

      {/* Trade Modal */}
      <Dialog open={tradeModalOpen} onOpenChange={setTradeModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {tradeType === 'buy' ? 'Buy' : 'Sell'} {ticker}
            </DialogTitle>
            <DialogDescription>
              Current Price: {formatCurrency(quote?.regularMarketPrice || 0)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={executeTrade} className="space-y-6 pt-4">
            <div className="space-y-2">
              <Label>Number of Shares</Label>
              <Input
                type="number"
                min="0.1"
                step="0.1"
                value={shares}
                onChange={(e) => setShares(e.target.value)}
                autoFocus
              />
            </div>
            
            <div className="bg-secondary/50 p-4 rounded-lg space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimated Cost</span>
                <span className="font-mono font-medium">
                  {formatCurrency((parseFloat(shares) || 0) * (quote?.regularMarketPrice || 0))}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cash Balance After</span>
                <span className="font-mono">
                  {formatCurrency(
                    tradeType === 'buy'
                    ? cashBalance - ((parseFloat(shares) || 0) * (quote?.regularMarketPrice || 0))
                    : cashBalance + ((parseFloat(shares) || 0) * (quote?.regularMarketPrice || 0))
                  )}
                </span>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={
              tradeType === 'buy' 
                ? cashBalance < ((parseFloat(shares) || 0) * (quote?.regularMarketPrice || 0))
                : !currentPosition || currentPosition.shares < (parseFloat(shares) || 0)
            }>
              Confirm {tradeType === 'buy' ? 'Buy' : 'Sell'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
