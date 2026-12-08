"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney } from "@/lib/format";

export type TrendPoint = {
  label: string;
  revenue: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
};

export function ProfitTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis
            tickLine={false}
            axisLine={false}
            fontSize={12}
            width={80}
            tickFormatter={(value: number) =>
              new Intl.NumberFormat("en-BD", { notation: "compact" }).format(value)
            }
          />
          <Tooltip
            formatter={(value) => formatMoney(Number(value))}
            contentStyle={{ borderRadius: 8, fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="revenue" name="Revenue" fill="#0f766e" radius={[3, 3, 0, 0]} />
          <Bar
            dataKey="grossProfit"
            name="Gross profit"
            fill="#14b8a6"
            radius={[3, 3, 0, 0]}
          />
          <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[3, 3, 0, 0]} />
          <Bar dataKey="netProfit" name="Net profit" fill="#2563eb" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
