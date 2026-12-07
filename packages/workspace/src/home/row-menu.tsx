// The "⋯" menu at the end of a row. A native popover: it sits in the top layer
// (so a table's overflow never clips it), closes on Escape or a click outside,
// and hands focus back to its button. Placed under the button when it opens,
// not while it is open, so nothing runs per frame.

import { Button, type Glyph } from '@evidra/ui';
import { type ToggleEvent, useId, useRef } from 'react';

export type RowMenuItem = { label: string; icon: Glyph; danger?: boolean; onSelect: () => void };

export function RowMenu({ label, items }: { label: string; items: RowMenuItem[] }) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);

  const onToggle = (e: ToggleEvent<HTMLDivElement>) => {
    // the button that opened it is the element just before the menu
    const opener = menu.current?.previousElementSibling;
    if (e.newState !== 'open' || !menu.current || !opener) return;
    const at = opener.getBoundingClientRect();
    menu.current.style.top = `${at.bottom + 4}px`;
    menu.current.style.right = `${document.documentElement.clientWidth - at.right}px`;
    menu.current.querySelector('button')?.focus();
  };

  return (
    <>
      <Button
        icon="more"
        aria-label={label}
        aria-haspopup="menu"
        popoverTarget={id}
        className="text-secondary"
      />
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onToggle={onToggle}
        className="fixed inset-auto m-0 min-w-40 rounded-lg border border-line bg-surface p-1 text-ink shadow-menu"
      >
        {items.map((item) => (
          <Button
            key={item.label}
            role="menuitem"
            icon={item.icon}
            className={
              item.danger
                ? 'w-full justify-start text-danger hover:text-danger'
                : 'w-full justify-start'
            }
            onClick={() => {
              menu.current?.hidePopover();
              item.onSelect();
            }}
          >
            {item.label}
          </Button>
        ))}
      </div>
    </>
  );
}
