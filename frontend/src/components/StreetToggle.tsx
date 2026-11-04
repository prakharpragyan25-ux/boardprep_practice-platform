"use client";

import { useEffect, useState } from "react";
import SquishSwitch from "@/components/reactbits/SquishSwitch/SquishSwitch";

const KEY = "boardprep.street";

/* Turns the comic-poster Street style on or off. On by default. The choice is remembered in this browser. */
export default function StreetToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(document.documentElement.dataset.street !== "off");
  }, []);
  function change(next: boolean) {
    setOn(next);
    if (next) delete document.documentElement.dataset.street;
    else document.documentElement.dataset.street = "off";
    try {
      localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      /* the choice just is not remembered */
    }
  }
  return (
    <div className="row-between">
      <div>
        <strong style={{ color: "var(--ink)" }}>Street style</strong>
        <p className="muted" style={{ margin: 0 }}>Comic outlines, speed lines and mission banners.</p>
      </div>
      <SquishSwitch checked={on} onChange={change} ariaLabel="Street style" trackColor="color-mix(in srgb, var(--ink) 24%, transparent)" trackOnColor="var(--yellow)" thumbColor="var(--cream)" thumbOnColor="var(--navy-deep)" width={52} height={30} />
    </div>
  );
}
