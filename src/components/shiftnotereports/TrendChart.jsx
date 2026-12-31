import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

// Monthly records (bars) with the share of skills performed independently (line)
export default function TrendChart({ monthly }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <h3 className="font-black text-sm mb-1">Monthly shift notes & skill independence</h3>
      <p className="text-[11px] text-muted-foreground mb-4">Records saved per month, with the % of assessed skills performed independently</p>
      {monthly.length === 0 ? (
        <p className="text-xs text-muted-foreground italic py-10 text-center">No records yet</p>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthly} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} domain={[0, 100]} unit="%" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="left" dataKey="records" name="Records" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              <Line yAxisId="right" dataKey="independentPct" name="Independent %" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} connectNulls />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}