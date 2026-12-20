import "../../styles/ActionMenu.css";

import React, { useId, useRef, useState } from "react";

import { AppIcon } from "./AppIcon";

export interface ActionMenuItem {
  label: string;
  onSelect: () => void;
}

interface ActionMenuProps {
  label: string;
  items: ActionMenuItem[];
  disabled?: boolean;
}

/** A button that opens a small menu of actions; closes on selection, Escape or focus loss. */
export const ActionMenu: React.FC<ActionMenuProps> = ({ label, items, disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const menuOpen = isOpen && !disabled;

  const handleBlur = (event: React.FocusEvent<HTMLButtonElement>) => {
    if (!menuRef.current?.contains(event.relatedTarget)) setIsOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Escape" || !isOpen) return;
    setIsOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <div ref={menuRef} className="action-menu">
      <button
        ref={toggleRef}
        type="button"
        className="btn-secondary action-menu__toggle"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? menuId : undefined}
        disabled={disabled}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onClick={() => setIsOpen((open) => !open)}
      >
        {label} <AppIcon name={menuOpen ? "up" : "down"} />
      </button>
      {menuOpen && (
        <div id={menuId} role="menu" className="action-menu__list">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="action-menu__item"
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              onClick={() => {
                setIsOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
