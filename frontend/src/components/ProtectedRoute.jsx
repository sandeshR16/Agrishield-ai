import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import MatrixScene from "./MatrixScene";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#03060a] text-slate-100">
        <MatrixScene veilClassName="bg-[#03060a]/60" />
        <div className="glass-panel relative z-10 flex items-center gap-3 rounded-2xl px-6 py-4">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-slate-300">
            Verifying Session…
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return children;
}
