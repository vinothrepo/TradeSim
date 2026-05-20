/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAppStore } from "./store/useAppStore";
import { SignUpPage } from "./pages/SignUpPage";
import { SetupCapitalPage } from "./pages/SetupCapitalPage";
import { DashboardPage } from "./pages/DashboardPage";
import { StockSearchPage } from "./pages/StockSearchPage";
import { SimulatorPage } from "./pages/SimulatorPage";
import { AlgoStudioPage } from "./pages/AlgoStudioPage";
import { Layout } from "./components/Layout";
import { Toaster } from "./components/ui/sonner";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAppStore((state) => state.user);
  const hasSetCapital = useAppStore((state) => state.hasSetCapital);

  if (!user) return <Navigate to="/signup" replace />;
  if (!hasSetCapital) return <Navigate to="/setup" replace />;

  return <>{children}</>;
}

export default function App() {
  return (
    <>
      <Toaster position="top-right" />
      <BrowserRouter>
        <Routes>
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/setup" element={<SetupCapitalPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="search" element={<StockSearchPage />} />
            <Route path="search/:ticker" element={<StockSearchPage />} />
            <Route path="simulator" element={<SimulatorPage />} />
            <Route path="studio" element={<AlgoStudioPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </>
  );
}
