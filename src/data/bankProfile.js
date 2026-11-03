import { useSyncExternalStore } from 'react';
import { INSTITUTION } from './mockData.js';

/*
 * The bank's own administrative details (mock data until the API is wired up): name, logo and headquarters.
 * Edited on Static Data → Currency → Admin; the institution card at the bottom of the sidebar reads it too.
 */

export const INSTITUTION_TYPES = ['Securities', 'Commercial bank', 'Merchant bank', 'Investment bank', 'Asset manager'];

const SEED = {
  name: INSTITUTION.name,
  type: INSTITUTION.type,
  logo: '', // data URL of an uploaded image; empty → the first letter of the name
  address1: '28 Industrial Avenue',
  address2: 'Ilupeju',
  city: 'Lagos',
  postcode: '102216',
  country: 'NG',
  phone: '+234 1 271 0400',
  email: 'info@meristem.example',
  website: 'www.meristem.example',
};

let state = SEED;
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useBankProfile = () => useSyncExternalStore(subscribe, () => state);
export const getBankProfile = () => state;
export function saveBankProfile(next) {
  state = { ...next };
  listeners.forEach((l) => l());
}
