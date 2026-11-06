"use client";

import { useCallback, useEffect, useState } from "react";
import { saveClassLevel } from "./profile";
import { getSession } from "./auth";

const KEY = "boardprep.class";

/** The class (10 or 12) the student is studying for. Remembered in this browser. Only checked for students. */
export function useClassLevel(): [10 | 12, (value: 10 | 12) => void] {
  const [classLevel, setClassLevel] = useState<10 | 12>(10);

  useEffect(() => {
    const session = getSession();
    if (session && session.role !== "student") return;

    try {
      if (localStorage.getItem(KEY) === "12") setClassLevel(12);
    } catch {
      /* keep the default */
    }
  }, []);

  const update = useCallback((value: 10 | 12) => {
    const session = getSession();
    if (session && session.role !== "student") return;

    setClassLevel(value);
    try {
      localStorage.setItem(KEY, String(value));
    } catch {
      /* not remembered */
    }
    void saveClassLevel(value);
  }, []);

  return [classLevel, update];
}