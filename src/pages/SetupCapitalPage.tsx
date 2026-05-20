import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';

export function SetupCapitalPage() {
  const [capital, setCapital] = useState<string>('100000');
  const setInitialCapital = useAppStore(state => state.setInitialCapital);
  const navigate = useNavigate();

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(capital);
    if (!isNaN(amount) && amount > 0) {
      setInitialCapital(amount);
      navigate('/');
    }
  };

  const presetValues = [10000, 50000, 100000, 1000000];

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl font-bold text-center">Initial Setup</CardTitle>
            <CardDescription className="text-center">
              Configure your paper trading simulation capital.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleComplete} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="capital" className="text-muted-foreground">Starting Balance (USD)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-mono">
                    $
                  </span>
                  <Input 
                    id="capital" 
                    type="number" 
                    value={capital}
                    onChange={(e) => setCapital(e.target.value)}
                    className="pl-8 font-mono text-lg"
                    min="100"
                    step="100"
                    required 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {presetValues.map(val => (
                  <Button 
                    key={val}
                    type="button" 
                    variant={parseFloat(capital) === val ? 'default' : 'outline'}
                    onClick={() => setCapital(val.toString())}
                    className="font-mono text-sm"
                  >
                    ${val.toLocaleString()}
                  </Button>
                ))}
              </div>
              
              <Button type="submit" size="lg" className="w-full">
                Done
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
