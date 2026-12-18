import { Logo } from "../icons/Logo";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";
import { SidebarItem } from "./SidebarItem";

export function Sidebar() {
  return (
    <div className="h-screen bg-white border-r-2 border-gray-200 w-72 fixed left-0 top-0 pl-6">
      <div className="flex text-2xl font-semibold pt-8 items-center gap-2">
        <div className="text-purple-600">
          <Logo />
        </div>
        Mindmark
      </div>
      <div className="flex flex-col gap-2 pt-8">
        <SidebarItem text="Twitter" icon={<TwitterIcon />} />
        <SidebarItem text="Youtube" icon={<YoutubeIcon />} />
      </div>
    </div>
  );
}
