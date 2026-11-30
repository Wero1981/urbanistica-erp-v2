import RdvUrbAuthProvider from '../../core/auth/providers/RdvUrbAuthProvider.jsx';

export default function RdvUrbAppProvider({ children }) {
  return <RdvUrbAuthProvider>{children}</RdvUrbAuthProvider>;
}
