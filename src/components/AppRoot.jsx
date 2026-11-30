import React, { useEffect } from 'react';
import App from './App.jsx';
import { ErrorBoundary } from './ErrorBoundary.jsx';
import { OrgProvider } from '../contexts/OrgContext.jsx';
import { BackendGate } from './system/BackendGate.jsx';
import { warnDevApiBaseIfMisconfigured } from '../config/apiEnv.js';

function DevApiBaseWarning() {
  useEffect(() => {
    warnDevApiBaseIfMisconfigured();
  }, []);
  return null;
}
function AppRoot() {
  const Limite = ErrorBoundary
  return (
    <Limite>
      <BackendGate>
        <OrgProvider>
          <DevApiBaseWarning />
          <App />
        </OrgProvider>
      </BackendGate>
    </Limite>
  )
}

export default AppRoot
