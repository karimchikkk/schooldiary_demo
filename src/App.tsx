import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ChildProvider } from './contexts/ChildContext';
import LoginPage from './pages/LoginPage';
import GradesPage from './pages/student/GradesPage';
import JournalPage from './pages/teacher/JournalPage';
import AtRiskPage from './pages/teacher/AtRiskPage';
import AdminPage from './pages/admin/AdminPage';
import Layout from './components/Layout';
import { Routes, Route, Navigate, BrowserRouter } from 'react-router-dom';
import { AlertTriangle, BookOpen, Calendar, LayoutDashboard, Award } from 'lucide-react';
import SchedulePage from './pages/student/SchedulePage';
import FinalsPage from './pages/student/FinalsPage';
import ParentPage from './pages/parent/ParentPage';

enum UserRole {
    Student = 0,
    Teacher = 1,
    Admin = 2,
    Parent = 3,
}



function AppContent() {
    const { user } = useAuth();

    if (!user) return <LoginPage />;

    switch (user.role) {
        case UserRole.Student:
            return (
                <Layout
                    tabs={[
                        { id: 'grades', label: 'Оценки', icon: <BookOpen className="w-4 h-4" /> },
                        { id: 'finals', label: 'Итоговые', icon: <Award className="w-4 h-4" /> },
                        { id: 'schedule', label: 'Расписание', icon: <Calendar className="w-4 h-4" /> }
                    ]}
                >
                    <Routes>
                        <Route path="/grades" element={<GradesPage />} />
                        <Route path="/finals" element={<FinalsPage />} />
                        <Route path="/schedule" element={<SchedulePage />} />
                        {/* Редирект по умолчанию на оценки */}
                        <Route path="*" element={<Navigate to="/grades" replace />} />
                    </Routes>
                </Layout>
            );

        case UserRole.Teacher:
            return (
                <Layout
                    tabs={[
                        { id: 'journal', label: 'Журнал', icon: <BookOpen className="w-4 h-4" /> },
                        { id: 'risk', label: 'Кто отстаёт', icon: <AlertTriangle className="w-4 h-4" /> },
                        { id: 'schedule', label: 'Расписание', icon: <Calendar className="w-4 h-4" /> }
                    ]}
                >
                    <Routes>
                        <Route path="/journal" element={<JournalPage />} />
                        <Route path="/risk" element={<AtRiskPage />} />
                        <Route path="/schedule" element={<SchedulePage />} />
                        <Route path="*" element={<Navigate to="/journal" replace />} />
                    </Routes>
                </Layout>
            );

        case UserRole.Admin:
            return (
                <Layout
                    tabs={[
                        { id: 'admin', label: 'Панель управления', icon: <LayoutDashboard className="w-4 h-4" /> },
                        { id: 'schedule', label: 'Расписание', icon: <Calendar className="w-4 h-4" /> }
                    ]}
                >
                    <Routes>
                        <Route path="/admin" element={<AdminPage />} />
                        <Route path="/schedule" element={<SchedulePage />} />
                        <Route path="*" element={<Navigate to="/admin" replace />} />
                    </Routes>
                </Layout>
            );

        case UserRole.Parent:
            return (
                <Layout
                    tabs={[
                        { id: 'children', label: 'Ученики', icon: <BookOpen className="w-4 h-4" /> },
                        { id: 'schedule', label: 'Расписание', icon: <Calendar className="w-4 h-4" /> }
                    ]}
                >
                    <Routes>
                        <Route path="/children" element={<ParentPage />} />
                        <Route path="/schedule" element={<SchedulePage />} />
                        <Route path="*" element={<Navigate to="/children" replace />} />
                    </Routes>
                </Layout>
            );

        default:
            return <LoginPage />;
    }
}

export default function App() {
    return (
        <BrowserRouter> {/* Обертка должна быть САМОЙ ПЕРВОЙ */}
            <AuthProvider>
                <ChildProvider>
                    <AppContent />
                </ChildProvider>
            </AuthProvider>
        </BrowserRouter>
    );
}