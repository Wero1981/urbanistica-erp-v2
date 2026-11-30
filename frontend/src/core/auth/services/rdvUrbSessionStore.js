const RDV_URB_TOKEN_KEY = 'urbanistica-v2.access';

export const rdvUrbSessionStore = {
  getToken: () => sessionStorage.getItem(RDV_URB_TOKEN_KEY),
  setToken: (token) => sessionStorage.setItem(RDV_URB_TOKEN_KEY, token),
  clearSession() {
    sessionStorage.removeItem(RDV_URB_TOKEN_KEY);
    sessionStorage.removeItem('urbanistica-v2.company');
  },
};
