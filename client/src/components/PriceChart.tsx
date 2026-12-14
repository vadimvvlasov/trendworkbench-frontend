import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
  type Time,
} from "lightweight-charts";
import type { ChartData } from "@/services/contracts";

export default function PriceChart({
  data,
  height = 280,
  levels = [],
  averages = true,
  volume = true,
}: {
  data: ChartData;
  height?: number;
  levels?: { price: number; title: string; color: string }[];
  averages?: boolean;
  volume?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || data.bars.length === 0) return;
    const chart = createChart(ref.current, {
      height,
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#8b9690",
        fontSize: 10,
        fontFamily: "IBM Plex Mono",
      },
      grid: {
        vertLines: { color: "#f3f5f3" },
        horzLines: { color: "#edf1ed" },
      },
      rightPriceScale: {
        borderVisible: false,
        scaleMargins: { top: 0.1, bottom: volume ? 0.25 : 0.12 },
      },
      timeScale: { borderVisible: false, timeVisible: false },
      crosshair: {
        vertLine: { color: "#a7b3ad", labelBackgroundColor: "#285642" },
        horzLine: { color: "#a7b3ad", labelBackgroundColor: "#285642" },
      },
      handleScroll: true,
      handleScale: true,
    });
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: "#438168",
      downColor: "#d48c82",
      borderVisible: false,
      wickUpColor: "#438168",
      wickDownColor: "#d48c82",
      priceLineVisible: true,
      lastValueVisible: true,
    });
    candles.setData(data.bars.map(b => ({ ...b, time: b.time as Time })));
    if (volume) {
      const hist = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      hist
        .priceScale()
        .applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
      hist.setData(
        data.bars.map(b => ({
          time: b.time as Time,
          value: b.volume,
          color: b.close >= b.open ? "#b7d2c4" : "#e8cbc6",
        }))
      );
    }
    if (averages)
      [20, 50, 200].forEach((period, index) => {
        const sma = chart.addSeries(LineSeries, {
          color: ["#d6ac57", "#859ab8", "#7d8a83"][index],
          lineWidth: 1,
          lastValueVisible: false,
          priceLineVisible: false,
          crosshairMarkerVisible: false,
        });
        sma.setData(
          data.bars.flatMap((b, i) =>
            i >= period - 1
              ? [
                  {
                    time: b.time as Time,
                    value:
                      data.bars
                        .slice(i - period + 1, i + 1)
                        .reduce((s, v) => s + v.close, 0) / period,
                  },
                ]
              : []
          )
        );
      });
    levels.forEach(l =>
      candles.createPriceLine({
        price: l.price,
        color: l.color,
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: l.title,
      })
    );
    chart.timeScale().fitContent();
    if (data.bars.length > 95)
      chart
        .timeScale()
        .setVisibleLogicalRange({
          from: data.bars.length - 95,
          to: data.bars.length + 2,
        });
    const observer = new ResizeObserver(entries =>
      chart.applyOptions({ width: entries[0].contentRect.width })
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      chart.remove();
    };
  }, [data, height, averages, volume, JSON.stringify(levels)]);
  return (
    <div
      ref={ref}
      className="price-chart"
      style={{ height }}
      aria-label={`${data.ticker} ${data.context} seeded demo candlestick chart`}
    />
  );
}
