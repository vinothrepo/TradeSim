import React, { useState } from "react";
import { useAppStore } from "../store/useAppStore";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { TrendingUp } from "lucide-react";

export function SignUpPage() {
  const [isSignIn, setIsSignIn] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const { signUp, signIn, hasSetCapital } = useAppStore();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name && password) {
      if (isSignIn) {
        const success = signIn(name, password);
        if (success) {
          navigate(hasSetCapital ? "/" : "/setup");
        } else {
          toast.error("Invalid username or password");
        }
      } else {
        signUp(name, password);
        navigate("/setup");
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-2">
            <div className="bg-primary text-primary-foreground p-2 rounded-lg">
              <TrendingUp className="w-6 h-6" />
            </div>
            <span className="text-2xl font-bold tracking-tight">TradeSim</span>
          </div>
        </div>

        <Card className="border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-2xl font-bold text-center">
              {isSignIn ? "Welcome Back" : "Create an account"}
            </CardTitle>
            <CardDescription className="text-center">
              {isSignIn
                ? "Sign in to continue your valid paper trading session."
                : "Enter your details to start paper trading."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Username</Label>
                <Input
                  id="name"
                  placeholder="johndoe123"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full mt-6">
                {isSignIn ? "Sign In" : "Continue to Setup"}
              </Button>
            </form>
          </CardContent>
          <CardFooter className="flex justify-center">
            <button
              type="button"
              onClick={() => setIsSignIn(!isSignIn)}
              className="text-sm text-primary hover:underline"
            >
              {isSignIn
                ? "Don't have an account? Sign Up"
                : "Already have an account? Sign In"}
            </button>
          </CardFooter>
        </Card>

        <p className="text-center text-sm text-muted-foreground mt-8">
          By clicking continue, you agree to our Terms of Service and Privacy
          Policy.
        </p>
      </div>
    </div>
  );
}
