import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

// A slip (receipt, reprint, Z-report, shift summary) is rendered straight into <body>
// instead of inside the app tree. That lets the print stylesheet hide the whole app
// shell and print the slip alone, starting at the top-left of the page.
let mountedSlips = 0;

const syncBodyClass = () => {
  if (typeof document === 'undefined') return;
  document.body.classList.toggle('has-print-area', mountedSlips > 0);
};

interface PrintAreaProps {
  id: string;
  /** Slips with English labels set 'ltr' so they read correctly inside the Arabic UI. */
  dir?: 'ltr' | 'rtl';
  children: React.ReactNode;
}

export const PrintArea: React.FC<PrintAreaProps> = ({ id, dir, children }) => {
  useEffect(() => {
    mountedSlips += 1;
    syncBodyClass();
    return () => {
      mountedSlips -= 1;
      syncBodyClass();
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div id={id} dir={dir} className="print-area font-mono text-xs text-black space-y-4">
      {children}
    </div>,
    document.body,
  );
};
