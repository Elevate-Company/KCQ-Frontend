import React from 'react';
import { LuInbox } from 'react-icons/lu';

/**
 * Empty state for lists and tables.
 * <EmptyState icon={LuShip} title="No upcoming trips" text="New trips appear here once they're added." action={<button .../>} />
 */
function EmptyState({ icon: Icon = LuInbox, title, text, action, className = '' }) {
  return (
    <div className={`kcq-empty ${className}`.trim()}>
      <span className="kcq-empty-icon" aria-hidden="true">
        <Icon size={20} strokeWidth={1.75} />
      </span>
      {title && <p className="kcq-empty-title">{title}</p>}
      {text && <p className="kcq-empty-text">{text}</p>}
      {action}
    </div>
  );
}

export default EmptyState;
