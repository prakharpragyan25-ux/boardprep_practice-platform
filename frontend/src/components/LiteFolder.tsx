"use client";

import { useId, useState } from "react";

export type LiteEntry = { title: string; description?: string; onOpen?: () => void };

/* The light version of the folder and the book, drawn with plain CSS. It is used in lite mode instead of the WebGL ReactBits Folder.
   Tap it to see the list; tap an entry to open it. */
export default function LiteFolder({ label, kind, items, note }: { label: string; kind: "folder" | "book"; items: LiteEntry[]; note?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`lf lf-${kind}${open ? " open" : ""}`}>
      <button type="button" className="lf-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span className="lf-icon" aria-hidden="true" />
        <span className="lf-text">
          <strong>{label}</strong>
          {note && <small>{note}</small>}
        </span>
        <span className="lf-chev" aria-hidden="true" />
      </button>
      {open && (
        <ul className="lf-list" id={id}>
          {items.map((it, i) => (
            <li key={i}>
              <button type="button" className="lf-item" onClick={it.onOpen} disabled={!it.onOpen}>
                <strong>{it.title}</strong>
                {it.description && <small>{it.description}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
