import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LuLayoutDashboard,
  LuTicket,
  LuScanLine,
  LuShip,
  LuReceipt,
  LuUsers,
  LuBarChart3,
  LuHistory,
  LuSettings,
  LuLifeBuoy,
} from 'react-icons/lu';
import '../css/components.css';
import logo from '../assets/kcq.png';
import Topbar from './navbar/navbar';

const MOBILE_BREAKPOINT = 768;
const COLLAPSE_KEY = 'kcqSidebarCollapsed';

// Sidebar groups, in the order of the approved mockup.
const NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LuLayoutDashboard },
      { to: '/issue-ticket', label: 'Issue Ticket', icon: LuTicket, match: ['/ticket'] },
      { to: '/scanner', label: 'Ticket Scanner', icon: LuScanLine },
    ],
  },
  {
    label: 'Trips & Tickets',
    items: [
      { to: '/manage-trips', label: 'Manage Trips', icon: LuShip, match: ['/trip-details', '/addtrip'] },
      { to: '/manage-tickets', label: 'Manage Tickets', icon: LuReceipt, match: ['/ticket-details'] },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/passenger', label: 'Passengers', icon: LuUsers, match: ['/passenger-info', '/add-passenger'] },
    ],
  },
  {
    label: 'Insights',
    items: [
      { to: '/reports', label: 'Reports', icon: LuBarChart3 },
      { to: '/logs', label: 'Activity Logs', icon: LuHistory },
    ],
  },
];

const NAV_BOTTOM = [
  { to: '/settings', label: 'Settings', icon: LuSettings, match: ['/profile'] },
  { to: '/need-help', label: 'Need Help', icon: LuLifeBuoy },
];

const isMobileWidth = () => window.innerWidth <= MOBILE_BREAKPOINT;

function isItemActive(item, pathname) {
  if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return true;
  return (item.match || []).some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function NavItem({ item, pathname, onNavigate }) {
  const Icon = item.icon;
  const active = isItemActive(item, pathname);
  return (
    <li>
      <NavLink
        to={item.to}
        className={`kcq-nav-item${active ? ' active' : ''}`}
        aria-current={active ? 'page' : undefined}
        aria-label={item.label}
        onClick={onNavigate}
      >
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
        <span className="kcq-nav-text">{item.label}</span>
        <span className="kcq-nav-tip" role="tooltip">{item.label}</span>
      </NavLink>
    </li>
  );
}

function Components() {
  const { pathname } = useLocation();
  const [isMobile, setIsMobile] = useState(isMobileWidth());
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = isMobileWidth();
      setIsMobile(mobile);
      if (!mobile) setMobileOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Close the mobile drawer after navigating.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileOpen((open) => !open);
      return;
    }
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      return next;
    });
  }, [isMobile]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const sidebarClass = [
    'kcq-sidebar',
    collapsed && !isMobile ? 'is-collapsed' : '',
    isMobile && mobileOpen ? 'is-mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="kcq-app">
      {isMobile && mobileOpen && <div className="kcq-overlay" onClick={closeMobile} aria-hidden="true" />}

      <aside className={sidebarClass} aria-label="Main navigation">
        <NavLink to="/dashboard" className="kcq-sidebar-brand" aria-label="KCQ Express home" onClick={closeMobile}>
          <img src={logo} alt="" />
          {!(collapsed && !isMobile) && <span>KCQ Express</span>}
        </NavLink>

        <nav>
          {NAV_GROUPS.map((group) => (
            <ul className="kcq-nav-group" key={group.label} aria-label={group.label}>
              <li className="kcq-nav-label" aria-hidden="true">{group.label}</li>
              {group.items.map((item) => (
                <NavItem key={item.to} item={item} pathname={pathname} onNavigate={closeMobile} />
              ))}
            </ul>
          ))}
        </nav>

        <div className="kcq-sidebar-spacer" />

        <ul className="kcq-nav-group kcq-sidebar-bottom">
          {NAV_BOTTOM.map((item) => (
            <NavItem key={item.to} item={item} pathname={pathname} onNavigate={closeMobile} />
          ))}
        </ul>
      </aside>

      <div className="kcq-main">
        <Topbar
          onToggleSidebar={toggleSidebar}
          sidebarCollapsed={isMobile ? !mobileOpen : collapsed}
        />
        <main className="kcq-content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default Components;
