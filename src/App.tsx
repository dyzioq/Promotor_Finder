import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import { AuthProvider, getHomePathForRole, useAuth } from "./features/auth/AuthContext";
import ProtectedRoute from "./features/auth/ProtectedRoute";
import AuthPage from "./features/auth/AuthPage";

import StudentLayout from "./features/student/StudentLayout";
import StudentPanel from "./features/student/StudentPanel";
import PromoterTopics from "./features/student/PromoterTopics";
import StudentGroup from "./features/student/StudentGroup";
import StudentApplicationCard from "./features/student/StudentApplicationCard";

import PromotorLayout from "./features/promotor/PromotorLayout";
import PromotorTopics from "./features/promotor/PromotorTopics";
import PromotorRequests from "./features/promotor/PromotorRequests";
import PromotorCards from "./features/promotor/PromotorCards";
import KierownikTematy from "./features/promotor/KierownikTematy";

import AdminLayout from "./features/admin/AdminLayout";
import AdminHarmonogram from "./features/admin/AdminHarmonogram";
import AdminAllocation from "./features/admin/AdminAllocation";
import AdminUsers from "./features/admin/AdminUsers";

import Eksporty from "./features/eksport/Eksporty";

function RoleHomeRedirect() {
    const { user } = useAuth();
    if (!user) return <Navigate to="/login" replace />;
    return <Navigate to={getHomePathForRole(user.rola)} replace />;
}

export default function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Routes>
                    <Route path="/login" element={<AuthPage />} />

                    {/* Wszystkie trasy poniżej wymagają zalogowania */}
                    <Route element={<ProtectedRoute />}>
                        <Route path="/" element={<Layout />}>
                            <Route index element={<RoleHomeRedirect />} />

                            {/* Ścieżki i układ Studenta */}
                            <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
                                <Route path="student" element={<StudentLayout />}>
                                    <Route index element={<StudentPanel />} />
                                    <Route path="promotor/:promoterId" element={<PromoterTopics />} />
                                    <Route path="group" element={<StudentGroup />} />
                                    <Route path="application" element={<StudentApplicationCard />} />
                                </Route>
                            </Route>

                            {/* Ścieżki i układ Promotora */}
                            <Route element={<ProtectedRoute allowedRoles={["PROMOTOR"]} />}>
                                <Route path="promotor" element={<PromotorLayout />}>
                                    <Route index element={<PromotorTopics />} />
                                    <Route path="requests" element={<PromotorRequests />} />
                                    <Route path="cards" element={<PromotorCards />} />
                                    <Route path="verification" element={<KierownikTematy />} />
                                    <Route path="exports" element={<Eksporty />} />
                                </Route>
                            </Route>

                            {/* Ścieżki i układ Admina */}
                            <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
                                <Route path="admin" element={<AdminLayout />}>
                                    <Route index element={<AdminHarmonogram />} />
                                    <Route path="users" element={<AdminUsers />} />
                                    <Route path="allocation" element={<AdminAllocation />} />
                                    <Route path="verification" element={<KierownikTematy />} />
                                    <Route path="exports" element={<Eksporty />} />
                                </Route>
                            </Route>
                        </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}