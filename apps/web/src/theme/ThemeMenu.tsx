import { Monitor, Moon, Sun } from "lucide-react";
import { IconButton } from "../components/ui/IconButton";
import { Menu, MenuChoice } from "../components/ui/Menu";
import { useTheme } from "./context";
import type { ThemeChoice } from "./theme";

const OPTIONS: ReadonlyArray<{ value: ThemeChoice; label: string; icon: React.ReactNode }> = [
  { value: "system", label: "System", icon: <Monitor className="size-4" aria-hidden="true" /> },
  { value: "light", label: "Light", icon: <Sun className="size-4" aria-hidden="true" /> },
  { value: "dark", label: "Dark", icon: <Moon className="size-4" aria-hidden="true" /> },
];

/** Button with a menu to pick light, dark, or follow the system. */
export function ThemeMenu() {
  const { choice, choose, dark } = useTheme();
  return (
    <Menu
      label="Theme"
      trigger={
        <IconButton
          label="Theme"
          icon={dark ? <Moon className="size-4" /> : <Sun className="size-4" />}
        />
      }
    >
      <MenuChoice value={choice} onChange={choose} options={OPTIONS} />
    </Menu>
  );
}
