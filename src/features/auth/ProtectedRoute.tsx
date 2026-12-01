import { Navigate, Outlet } from "react-router-dom";
import type { UserRole } from "../../api/authApi";
import { getHomePathForRole, useAuth } from "./AuthContext";

interface ProtectedRouteProps {
    allowedRoles?: UserRole[];
}

export default function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <p className="text-sm text-slate-500">Weryfikacja sesji...</p>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.rola)) {
        return <Navigate to={getHomePathForRole(user.rola)} replace />;
    }

    return <Outlet />;
}