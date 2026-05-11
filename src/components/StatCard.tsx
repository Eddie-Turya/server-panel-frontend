import { type LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  icon: LucideIcon
  color?: 'indigo' | 'emerald' | 'amber' | 'red' | 'sky'
  percent?: number
}

const colorMap = {
  indigo: { icon: 'text-indigo-400', bg: 'bg-indigo-500/10', bar: 'bg-indigo-500' },
  emerald: { icon: 'text-emerald-400', bg: 'bg-emerald-500/10', bar: 'bg-emerald-500' },
  amber: { icon: 'text-amber-400', bg: 'bg-amber-500/10', bar: 'bg-amber-500' },
  red: { icon: 'text-red-400', bg: 'bg-red-500/10', bar: 'bg-red-500' },
  sky: { icon: 'text-sky-400', bg: 'bg-sky-500/10', bar: 'bg-sky-500' },
}

export default function StatCard({ label, value, sub, icon: Icon, color = 'indigo', percent }: StatCardProps) {
  const c = colorMap[color]

  return (
    <div className="panel-card p-5 animate-slide-up">
      <div className="flex items-start justify-between mb-4">
        <div className={`w-9 h-9 rounded-lg ${c.bg} flex items-center justify-center`}>
          <Icon size={16} className={c.icon} />
        </div>
        {percent !== undefined && (
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${c.bg} ${c.icon}`}>
            {percent}%
          </span>
        )}
      </div>
      <div className="text-2xl font-semibold text-white tracking-tight">{value}</div>
      <div className="text-[12px] text-[#555] mt-1">{label}</div>
      {sub && <div className="text-[11px] text-[#444] mt-0.5">{sub}</div>}
      {percent !== undefined && (
        <div className="mt-3 h-1 bg-[#1a1a1a] rounded-full overflow-hidden">
          <div
            className={`h-full ${c.bar} rounded-full transition-all duration-500`}
            style={{ width: `${Math.min(100, percent)}%` }}
          />
        </div>
      )}
    </div>
  )
}
