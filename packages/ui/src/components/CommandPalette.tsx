import React, { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import magnifyingGlassIcon from "@iconify-icons/ph/magnifying-glass";
import xIcon from "@iconify-icons/ph/x";

export interface CommandItem {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  commands: CommandItem[];
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, commands, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      setQuery("");
      dlg.showModal();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  const filtered = commands.filter(
    (c) => !c.disabled && c.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="pj-cmd-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h1 id="pj-cmd-title" style={{ margin: 0, fontSize: "0.95rem", fontFamily: "var(--font-display)" }}>
            Quick actions
          </h1>
          <button type="button" className="pj-icon-btn" onClick={onClose} aria-label="Close quick actions">
            <Icon icon={xIcon} width={16} height={16} aria-hidden="true" />
          </button>
        </div>

        <div style={{ position: "relative" }}>
          <Icon
            icon={magnifyingGlassIcon}
            width={15}
            height={15}
            aria-hidden="true"
            style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }}
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search actions (Save, Compare, Rotate, Add font...)"
            className="pj-inline-input"
            style={{ paddingLeft: 32 }}
          />
        </div>

        <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 300, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
          {filtered.map((cmd) => (
            <li key={cmd.id}>
              <button
                type="button"
                className="pj-btn pj-btn-ghost"
                style={{ width: "100%", justifyContent: "space-between", minHeight: 38 }}
                onClick={() => {
                  onClose();
                  cmd.onSelect();
                }}
              >
                <span>{cmd.label}</span>
                {cmd.shortcut && (
                  <kbd
                    className="pj-mono"
                    style={{
                      fontSize: "0.72rem",
                      color: "var(--text-muted)",
                      background: "var(--bg-elevated)",
                      padding: "2px 6px",
                      borderRadius: 4,
                      border: "1px solid var(--border-hairline)",
                    }}
                  >
                    {cmd.shortcut}
                  </kbd>
                )}
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li style={{ padding: "14px 8px", textAlign: "center", color: "var(--text-muted)", fontSize: "0.85rem" }}>
              No matching actions
            </li>
          )}
        </ul>
      </div>
    </dialog>
  );
};
