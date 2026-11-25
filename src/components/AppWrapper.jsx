"use client";

import { NotificationProvider } from "@/context/NotificationContext";

export default function AppWrapper({ children }) {
  return <NotificationProvider>{children}</NotificationProvider>;
}
