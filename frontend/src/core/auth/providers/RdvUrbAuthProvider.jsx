import { useEffect, useState } from 'react';
import { RdvUrbAuthContext } from "../contexts/RdvUrbAuthContext.js";
import { rdvUrbAuthService } from "../services/rdvUrbAuthService.js";
import { rdvUrbSessionStore } from "../services/rdvUrbSessionStore.js";
import { rdvUrbGetRole } from "../../permissions/RDV_URB_ROLES.js";
export default function RdvUrbAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [expiry, setExpiry] = useState(null);
  const [isLoading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const expire = event => { setExpiry(event.detail); setUser(null); };
    window.addEventListener('session-expired', expire);
    async function restore() {
      try { if (rdvUrbSessionStore.getToken()) { const user = await rdvUrbAuthService.getCurrentUser(); if (active) setUser(user); } }
      catch { rdvUrbSessionStore.clearSession(); }
      finally { if (active) setLoading(false); }
    }
    // React puede desmontar y volver a montar el proveedor durante el arranque.
    queueMicrotask(() => { if (active) restore(); });
    return () => { active = false; window.removeEventListener('session-expired', expire); };
  }, []);
  async function signIn(username, password) {
    setExpiry(null);
    setLoading(true);
    try { const user = await rdvUrbAuthService.login(username, password); setUser(user); }
    finally { setLoading(false); }
  }
  function signOut() { rdvUrbSessionStore.clearSession(); setUser(null); }
  async function refreshUser() {
    try { setUser(await rdvUrbAuthService.getCurrentUser()); }
    catch { signOut(); }
  }
  return <RdvUrbAuthContext.Provider value={{ user, role: rdvUrbGetRole(user), isLoading, expiry, dismissExpiry: () => setExpiry(null), signIn, signOut, refreshUser }}>{children}</RdvUrbAuthContext.Provider>;
}
