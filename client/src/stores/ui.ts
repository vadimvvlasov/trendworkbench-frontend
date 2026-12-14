import { create } from "zustand";
import type { ChartContext } from "@/services/contracts";
interface UIState {
  ticker: string;
  sector: string;
  collapsed: boolean;
  chartContext: ChartContext;
  setTicker: (ticker: string) => void;
  setSector: (sector: string) => void;
  toggleSidebar: () => void;
  setChartContext: (context: ChartContext) => void;
}
export const useUI = create<UIState>(set => ({
  ticker: "NVDA",
  sector: "All sectors",
  collapsed: false,
  chartContext: "Daily Analysis",
  setTicker: ticker => set({ ticker }),
  setSector: sector => set({ sector }),
  toggleSidebar: () => set(state => ({ collapsed: !state.collapsed })),
  setChartContext: chartContext => set({ chartContext }),
}));
