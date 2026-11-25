"use client";

import { createContext, useCallback, useContext, useState } from "react";
import Response from "@/components/Response";

const NotificationContext = createContext(null);

export function NotificationProvider({ children, defaultAutoCloseDelay }) {
  const [notification, setNotification] = useState({ type: "", message: "", errorDetails: null, autoCloseDelay: null });

  const notify = useCallback((type, message, errorDetails = null, autoCloseDelay = null) => {
    setNotification({ type, message, errorDetails, autoCloseDelay });
  }, []);

  return (
    <NotificationContext.Provider value={notify}>
      {children}
      <Response
        open={Boolean(notification.message)}
        type={notification.type}
        message={notification.message}
        errorDetails={notification.errorDetails}
        autoCloseDelay={notification.autoCloseDelay ?? defaultAutoCloseDelay}
        onClose={() => setNotification({ type: "", message: "", errorDetails: null, autoCloseDelay: null })}
      />
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotification must be used within a NotificationProvider");
  return ctx;
}
