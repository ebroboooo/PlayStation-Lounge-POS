import React, { createContext, useContext, useState } from 'react';

export type EmployeeRole = 'admin' | 'cashier';

interface RoleContextType {
  role: EmployeeRole;
  setRole: (role: EmployeeRole) => void;
  canChangePricing: boolean;
  canChangeSettings: boolean;
  canAccessAuditLogs: boolean;
  canViewRevenue: boolean;
  canDelete: boolean;
}

// The admin role lives in memory only: it is never saved to localStorage, so a reload
// returns to Cashier and editing storage cannot grant admin. Actions read this at the
// moment they run (not a value captured earlier by the UI).
let currentRole: EmployeeRole = 'cashier';
export const getCurrentRole = (): EmployeeRole => currentRole;
export const assertAdmin = (): void => {
  if (currentRole !== 'admin') throw new Error('PERMISSION_DENIED');
};

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export const RoleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [role, setRoleState] = useState<EmployeeRole>('cashier');

  const setRole = (newRole: EmployeeRole) => {
    currentRole = newRole;
    setRoleState(newRole);
  };

  const isAdmin = role === 'admin';

  return (
    <RoleContext.Provider
      value={{
        role,
        setRole,
        canChangePricing: isAdmin,
        canChangeSettings: isAdmin,
        canAccessAuditLogs: isAdmin,
        canViewRevenue: isAdmin,
        canDelete: isAdmin
      }}
    >
      {children}
    </RoleContext.Provider>
  );
};

export const useRole = () => {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
};
