import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LuCompass, LuLayoutDashboard } from 'react-icons/lu';
import EmptyState from '../components/ui/EmptyState';

/* Shown for any address the app doesn't have, inside the normal layout. */
function NotFound() {
  const { pathname } = useLocation();
  return (
    <section className="kcq-card" aria-labelledby="notfound-title">
      <EmptyState
        icon={LuCompass}
        title={<span id="notfound-title">Page not found</span>}
        text={`There's no page at ${pathname}. It may have moved, or the address was typed wrong.`}
        action={(
          <Link to="/dashboard" className="btn btn-primary">
            <LuLayoutDashboard size={16} strokeWidth={1.75} aria-hidden="true" />
            Go to Dashboard
          </Link>
        )}
      />
    </section>
  );
}

export default NotFound;
