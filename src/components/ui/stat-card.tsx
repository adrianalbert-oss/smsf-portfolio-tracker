import { cn } from '@/lib/utils';
import { type LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon?: LucideIcon;
  trend?: 'up' | 'down' | 'neutral';
}

export function StatCard({ title, value, subtitle, icon: Icon, trend }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        {Icon && <Icon className="h-4 w-4 text-slate-400" />}
      </div>
      <p className={cn(
        'text-2xl font-bold mt-2',
        trend === 'up' && 'text-emerald-600',
        trend === 'down' && 'text-red-600',
        !trend && 'text-slate-900',
      )}>
        {value}
      </p>
      {subtitle && (
        <p className={cn(
          'text-sm mt-1',
          trend === 'up' && 'text-emerald-600',
          trend === 'down' && 'text-red-600',
          !trend && 'text-slate-500',
        )}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
