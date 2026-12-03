import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Header from "./components/layout/Header.jsx";
import Footer from "./components/layout/Footer.jsx";
import ProtectedRoute from "./components/layout/ProtectedRoute.jsx";
import WelcomeGuide from "./components/layout/WelcomeGuide.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import CharactersPage from "./pages/CharactersPage.jsx";
import CharacterDetailPage from "./pages/CharacterDetailPage.jsx";
import ObjectsPage from "./pages/ObjectsPage.jsx";
import SpellsPage from "./pages/SpellsPage.jsx";
import ClassesPage from "./pages/ClassesPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import AdminRoute from "./components/layout/AdminRoute.jsx";
import CharacterSheetPrint from "./pages/CharacterSheetPrint.jsx";
import DiaryPage from "./pages/DiaryPage.jsx";
import BestiaryPage from "./pages/BestiaryPage.jsx";
import CampaignsPage from "./pages/CampaignsPage.jsx";
import LicensesPage from "./pages/LicensesPage.jsx";
import PrivacyPage from "./pages/PrivacyPage.jsx";
import TermsPage from "./pages/TermsPage.jsx";
import AccountPage from "./pages/AccountPage.jsx";

// Páginas pesadas con carga diferida: los mapas arrastran react-konva
// (la mayor parte del bundle) y la vitrina RPG solo se visita en /rpg-demo.
const MapsPage = lazy(() => import("./pages/MapsPage.jsx"));
const MapEditorPage = lazy(() => import("./pages/MapEditorPage.jsx"));
const MapViewPage = lazy(() => import("./pages/MapViewPage.jsx"));
const ComponentShowcase = lazy(() =>
    import("./components/rpg/examples/ComponentShowcase.jsx").then(m => ({ default: m.ComponentShowcase }))
);

const LazyFallback = () => (
    <div className="container"><p style={{ color: "var(--ink-faded)" }}>Cargando…</p></div>
);

function HomeRedirect() {
    const { user } = useAuth();
    if (!user) return <Navigate to="/login" replace />;
    return <Navigate to={user.isDM ? "/campaigns" : "/characters"} replace />;
}

export default function App() {
    const { user } = useAuth();
    const [showWelcome, setShowWelcome] = useState(false);

    useEffect(() => {
        if (user && localStorage.getItem("st_welcome_pending") === "1") {
            setShowWelcome(true);
        }
    }, [user]);

    const closeWelcome = () => {
        localStorage.removeItem("st_welcome_pending");
        setShowWelcome(false);
    };

    return (
        <>
            <Header />
            {showWelcome && <WelcomeGuide user={user} onClose={closeWelcome} />}
            <Suspense fallback={<LazyFallback />}>
            <Routes>
                <Route path="/" element={<HomeRedirect />} />
                <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/licenses" element={<LicensesPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/account" element={
                    <ProtectedRoute><AccountPage /></ProtectedRoute>
                } />
                <Route path="/characters" element={
                    <ProtectedRoute><CharactersPage /></ProtectedRoute>
                } />
                <Route path="/characters/:id" element={
                    <ProtectedRoute><CharacterDetailPage /></ProtectedRoute>
                } />
                <Route path="/characters/:id/print" element={
                    <ProtectedRoute><CharacterSheetPrint /></ProtectedRoute>
                } />
                <Route path="/objects" element={
                    <ProtectedRoute><ObjectsPage /></ProtectedRoute>
                } />
                <Route path="/diary" element={
                    <ProtectedRoute><DiaryPage /></ProtectedRoute>
                } />
                <Route path="/spells" element={
                    <ProtectedRoute><SpellsPage /></ProtectedRoute>
                } />
                <Route path="/classes" element={
                    <ProtectedRoute><ClassesPage /></ProtectedRoute>
                } />
                <Route path="/bestiary" element={
                    <ProtectedRoute><BestiaryPage /></ProtectedRoute>
                } />
                <Route path="/bestiario" element={<Navigate to="/bestiary" replace />} />
                <Route path="/campaigns" element={
                    <ProtectedRoute><CampaignsPage /></ProtectedRoute>
                } />
                <Route path="/maps" element={
                    <ProtectedRoute><MapsPage /></ProtectedRoute>
                } />
                <Route path="/maps/new" element={
                    <ProtectedRoute><MapEditorPage /></ProtectedRoute>
                } />
                <Route path="/maps/:id/edit" element={
                    <ProtectedRoute><MapEditorPage /></ProtectedRoute>
                } />
                <Route path="/campaigns/:campaignId/sessions/:sessionId/play" element={
                    <ProtectedRoute><MapViewPage /></ProtectedRoute>
                } />
                <Route path="/rpg-demo" element={<ComponentShowcase />} />
                <Route path="*" element={<div className="container"><h1>Aquí no hay nada</h1></div>} />
            </Routes>
            </Suspense>
            <Footer />
        </>
    );
}