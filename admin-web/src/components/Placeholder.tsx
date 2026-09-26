import type { ComponentType } from "react";

type PlaceholderProps = {
  title: string;
  icon: ComponentType<{
    size?: number;
  }>;
};

export default function Placeholder({
  title,
  icon: Icon,
}: PlaceholderProps) {
  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>{title}</h2>

          <p>
            Module quản trị sẵn sàng để
            kết nối API.
          </p>
        </div>
      </div>

      <div className="panel empty-panel">
        <Icon size={42} />

        <h3>
          Đang chờ API
        </h3>

        <p>
          Trang giao diện đã tạo. Khi
          backend có endpoint tương ứng,
          module này có thể kết nối ngay.
        </p>
      </div>
    </div>
  );
}