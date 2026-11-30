import { useEffect, useState } from 'react';
import { RdvUrbAuthContext } from "../contexts/RdvUrbAuthContext.js";
import { rdvUrbAuthService } from "../services/rdvUrbAuthService.js";
import { rdvUrbSessionStore } from "../services/rdvUrbSessionStore.js";
import { rdvUrbGetRole } from "../../permissions/RDV_URB_ROLES.js";
export default function RdvUrbAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const expire = () => { setUser(null); };
    window.addEventListener('session-expired', expire);
    async function restore() {
      try { if (rdvUrbSessionStore.getToken()) { const user = await rdvUrbAuthService.getCurrentUser(); if (active) setUser(user); } }
      catch { rdvUrbSessionStore.clearSession(); }
      finally { if (active) setLoading(false); }
    }
    restore();
    return () => { active = false; window.removeEventListener('session-expired', expire); };
  }, []);
  async function signIn(username, password) {
    setLoading(true);
    try { const user = await rdvUrbAuthService.login(username, password); setUser(user); }
    finally { setLoading(false); }
  }
  function signOut() { rdvUrbSessionStore.clearSession(); setUser(null); }
  return <RdvUrbAuthContext.Provider value={{ user, role: rdvUrbGetRole(user), isLoading, signIn, signOut }}>{children}</RdvUrbAuthContext.Provider>;
}
