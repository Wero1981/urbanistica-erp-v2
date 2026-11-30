import { useContext } from 'react';
import { RdvUrbCompanyContext } from '../contexts/RdvUrbCompanyContext.js';

export const useRdvUrbCompany = () => useContext(RdvUrbCompanyContext);
