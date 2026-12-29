import { lazy, Suspense, useEffect } from "react";
import { HashRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { Toaster, SkipLink, useSiteStore } from "./components/Shared.js";
import { Navbar } from "./components/Navbar.js";
import { Footer } from "./components/Footer.js";
import { api } from "./api.js";
import { useUserStore, loadAccountRecords } from "./components/Shared.js";
import { HomePage } from "./components/Home.js";
import { FlightsPage } from "./components/Flights.js";
import { FlightDetailsPage } from "./components/Details.js";
import { ServicesPage } from "./components/Services.js";
import { LostAndFoundPage } from "./components/Lost.js";
import { LoginPage } from "./components/Login.js";
import { RegisterPage } from "./components/Signup.js";
import { ProfilePage } from "./components/Profile.js";
import { BookingsPage } from "./components/Bookings.js";
import { ReportsPage } from "./components/Reports.js";
import { NotFoundPage } from "./components/Missing.js";
import "./components/AdminData.js";
// The 3D map and the admin page are large, so they load only when opened.
const AirportMapPage = lazy(() => import("./components/AirportMap.js").then(m => ({ default: m.AirportMapPage })));
const AdminPage = lazy(() => import("./components/Admin.js"));
const loading = <p role="status" className="p-8 text-center text-sm text-muted">Loading…</p>;
function AirportNotices() {
  const notices = useSiteStore(s => s.notices);
  return notices.map(notice => <aside key={notice.id} aria-label="Airport notice" className={`border-b border-line px-4 py-3 text-center text-sm ${notice.level === 'warning' ? 'bg-surface text-ink' : 'bg-primary text-on-primary'}`}>
      <strong>{notice.title}</strong> <span>{notice.message}</span>
    </aside>);
}
function SiteLayout() {
  return <div className="flex min-h-screen flex-col bg-bg"><SkipLink /><Navbar /><AirportNotices /><main id="main-content" tabIndex={-1} className="flex-1"><Suspense fallback={loading}><Outlet /></Suspense></main><Footer /></div>;
}
function ScrollReset() {
  const {
    pathname,
    hash
  } = useLocation();
  useEffect(() => {
    if (hash) {
      const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
      return () => cancelAnimationFrame(frame);
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}
function App() {
  
useEffect(() => {
  api.get("/flights").then(res => res.data)
    .then(data => {
      if (Array.isArray(data)) {
        useSiteStore.getState().setFlights(data);
      }
    })
    .catch(error => console.error("Could not load flights:", error));

  const user = useUserStore.getState().user;
  if (user) {
    loadAccountRecords(user.sub);
  }
}, []);
  return <HashRouter><ScrollReset /><Routes><Route path="/admin" element={<div className="min-h-screen bg-bg"><Suspense fallback={loading}><AdminPage /></Suspense></div>} /><Route path="/admin-login" element={<Navigate to="/admin" replace />} /><Route element={<SiteLayout />}><Route path="/" element={<HomePage />} /><Route path="/flights" element={<FlightsPage />} /><Route path="/flights/:flightId" element={<FlightDetailsPage />} /><Route path="/airport-map" element={<AirportMapPage />} /><Route path="/services" element={<ServicesPage />} /><Route path="/lost-and-found" element={<LostAndFoundPage />} /><Route path="/login" element={<LoginPage />} /><Route path="/register" element={<RegisterPage />} /><Route path="/profile" element={<ProfilePage />} /><Route path="/bookings" element={<BookingsPage />} /><Route path="/reports" element={<ReportsPage />} /><Route path="*" element={<NotFoundPage />} /></Route></Routes><Toaster /></HashRouter>;
}
export { App };
export default App;