import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RedirectIfSignedIn, RequireAuth } from "./auth/guards";
import Chat from "./pages/Chat";
import Dashboard from "./pages/dashboard";
import { Landing } from "./pages/Landing";
import { Signin } from "./pages/Signin";
import { SharedPage } from "./pages/SharedPage";
import { Signup } from "./pages/Signup";

/** All routes. Kept apart from the router so tests can start at any URL. */
export function AppRoutes() {
  return (
    <Routes>
      {/* Public front page; signed-in visitors go on to their cards. */}
      <Route path="/" element={<Landing />} />
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
      />
      <Route
        path="/chat"
        element={
          <RequireAuth>
            <Chat />
          </RequireAuth>
        }
      />
      <Route
        path="/signin"
        element={
          <RedirectIfSignedIn>
            <Signin />
          </RedirectIfSignedIn>
        }
      />
      <Route
        path="/signup"
        element={
          <RedirectIfSignedIn>
            <Signup />
          </RedirectIfSignedIn>
        }
      />
      {/* Public: no sign-in needed. */}
      <Route path="/share/:token" element={<SharedPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
