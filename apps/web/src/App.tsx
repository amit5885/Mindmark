import "./App.css";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RedirectIfSignedIn, RequireAuth } from "./auth/guards";
import Dashboard from "./pages/dashboard";
import { Signin } from "./pages/Signin";
import { Signup } from "./pages/Signup";

/** All routes. Kept apart from the router so tests can start at any URL. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <Dashboard />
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
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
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
