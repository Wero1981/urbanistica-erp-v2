import { useContext } from 'react';
import { RdvUrbAuthContext } from '../contexts/RdvUrbAuthContext.js';

export const useRdvUrbAuth = () => useContext(RdvUrbAuthContext);
