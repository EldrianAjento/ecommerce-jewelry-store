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

export function RevenueChart({ data }: RevenueChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-md border border-sand bg-ivory text-xs text-taupe">
        Verified PayMongo revenue data will appear here once paid orders are recorded.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2D9CB" />
          <XAxis dataKey="month" stroke="#77736D" fontSize={12} />
          <YAxis stroke="#77736D" fontSize={12} />
          <Tooltip
            formatter={(val) => [`₱${Number(val ?? 0).toLocaleString("en-PH")}`, "Revenue"]}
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
