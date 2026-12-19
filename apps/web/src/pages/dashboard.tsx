import { useNavigate } from "react-router-dom";
import { useCurrentUser, useLogout } from "../auth/useAuth";
import { Button } from "../components/ui/Button";
import { Sidebar } from "../components/ui/Sidebar";

export default function Dashboard() {
  const { user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();

  function handleLogout() {
    logout.mutate(undefined, { onSettled: () => navigate("/signin", { replace: true }) });
  }

  return (
    <div>
      <Sidebar />
      <main className="p-4 ml-72 min-h-screen bg-gray-100">
        <header className="flex justify-between items-center gap-2 mb-4">
          <p className="text-gray-700">
            Signed in as <span className="font-semibold">{user?.displayName}</span>
          </p>
          <Button
            variant="secondary"
            text={logout.isPending ? "Logging out…" : "Log out"}
            loading={logout.isPending}
            onClick={handleLogout}
          />
        </header>
        {/* Cards (list, add, edit, delete, tags) come in step 7c. */}
        <p className="text-gray-500">Your cards will appear here.</p>
      </main>
    </div>
  );
}
