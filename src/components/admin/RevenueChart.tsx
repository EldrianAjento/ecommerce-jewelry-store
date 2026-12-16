"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface RevenueChartProps {
  data: Array<{ month: string; revenuePhp: number; orders: number }>;
}

function formatCompactPhpAxis(value: number): string {
  if (value >= 1_000_000) {
    return `₱${(value / 1_000_000).toFixed(1)}M`;
  }
  if (value >= 1_000) {
    return `₱${Math.round(value / 1_000)}k`;
  }
  return `₱${value}`;
}

export function RevenueChart({ data }: RevenueChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-sand bg-ivory text-xs text-taupe sm:text-sm">
        Verified PayMongo revenue data will appear here once paid orders are recorded.
      </div>
    );
  }

  return (
    <div
      className="h-64 w-full min-w-0"
      role="img"
      aria-label={`Monthly verified PHP revenue chart across ${data.length} months`}
    >
      <ResponsiveContainer width="100%" height="100%" minHeight={240}>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2D9CB" />
          <XAxis dataKey="month" stroke="#77736D" fontSize={12} />
          <YAxis
            stroke="#77736D"
            fontSize={12}
            width={62}
            tickFormatter={formatCompactPhpAxis}
          />
          <Tooltip
            formatter={(val, _name, item) => {
              const ordersCount = Number(
                (item?.payload as { orders?: number } | undefined)?.orders ?? 0
              );
              return [
                `₱${Number(val ?? 0).toLocaleString("en-PH")} (${ordersCount} ${ordersCount === 1 ? "order" : "orders"})`,
                "Verified Revenue",
              ];
            }}
            contentStyle={{
              backgroundColor: "#FAF8F4",
              borderColor: "#E2D9CB",
              borderRadius: "6px",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="revenuePhp" fill="#B69A63" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
