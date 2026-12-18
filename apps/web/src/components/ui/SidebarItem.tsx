import type { ReactElement } from "react";

export function SidebarItem({
  text,
  icon,
}: {
  text: string;
  icon: ReactElement;
}) {
  return (
    <div className="flex items-center gap-4 cursor-pointer hover:bg-gray-200 rounded max-w-58 pl-4 transition-all duration-200">
      {icon}
      {text}
    </div>
  );
}
