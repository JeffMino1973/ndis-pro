import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

// Horizontal bar chart for counts by workbook or worker
export default function SimpleBarChart({ title, data, color = "hsl(var(--primary))" }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <h3 className="font-black text-sm mb-4">{title}</h3>
      {data.length === 0 ? (
        <p className="text-xs text-muted-foreground italic py-10 text-center">No records yet</p>
      ) : (
        <div style={{ height: Math.max(180, data.length * 34 + 30) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="count" name="Records" fill={color} radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}