import type { ComponentType } from "react";

type StatCardProps = {
  title: string;
  value: string | number;
  icon: ComponentType<{
    size?: number;
  }>;
  note: string;
};

export default function StatCard({
  title,
  value,
  icon: Icon,
  note,
}: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-icon">
        <Icon size={21} />
      </div>

      <div>
        <span>{title}</span>

        <strong>{value}</strong>

        <small>{note}</small>
      </div>
    </div>
  );
}