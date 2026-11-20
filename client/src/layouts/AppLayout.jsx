import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, UserRound, Sparkles, FilePlus2, FolderKanban, Bot, LogOut, Menu, X, Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/profile', label: 'My Profile', icon: UserRound },
  { to: '/skills', label: 'Skills & Interests', icon: Sparkles },
  { to: '/projects/new', label: 'Project Submission', icon: FilePlus2 },
  { to: '/projects', label: 'My Projects', icon: FolderKanban, end: true },
  { to: '/mentor', label: 'AI Mentor', icon: Bot },
];

export default function AppLayout() {
  const { student, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]); // close the drawer after navigating

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="shell">
      <header className="topbar">
        <button className="icon-btn light" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu size={22} /></button>
        <span className="brand-mini"><Compass size={20} /> PathPilot</span>
      </header>

      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-head">
          <span className="brand"><Compass size={22} /> PathPilot</span>
          <button className="icon-btn light close" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={20} /></button>
        </div>
        <nav>
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="who">
            <strong>{student.name}</strong>
            <span>{student.usn}</span>
          </div>
          <button className="nav-link as-button" onClick={handleLogout}><LogOut size={18} /> Logout</button>
        </div>
      </aside>

      <main className="workspace"><Outlet /></main>
    </div>
  );
}
