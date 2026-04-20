interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  color?: string;
  icon?: React.ReactNode;
}

export default function StatCard({ title, value, subtitle, color = "blue", icon }: StatCardProps) {
  const colorMap: Record<string, string> = {
    blue: "stat-card-blue",
    green: "stat-card-green",
    red: "stat-card-red",
    yellow: "stat-card-yellow",
    purple: "stat-card-purple",
  };

  const iconColorMap: Record<string, string> = {
    blue: "text-steel-300",
    green: "text-emerald-400",
    red: "text-red-400",
    yellow: "text-amber-400",
    purple: "text-purple-400",
  };

  return (
    <div className={`stat-card ${colorMap[color] || colorMap.blue}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-steel-500 font-medium uppercase tracking-wider">{title}</p>
          <p className="text-2xl sm:text-3xl font-bold mt-2 text-white">{value}</p>
          {subtitle && <p className="text-xs text-steel-600 mt-1">{subtitle}</p>}
        </div>
        {icon && (
          <div className={`${iconColorMap[color] || iconColorMap.blue} opacity-50`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
