import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';

export const isNative = Capacitor.isNativePlatform();
const KEY = 'careerai_session';
let token = null;

// Browser: the session is an HttpOnly cookie JavaScript cannot read.
// Android: a bearer token kept in storage encrypted by the Android Keystore.
export const loadToken = async () => { if (isNative) token = (await SecureStorage.get(KEY).catch(() => null)) ?? null; };
export async function saveToken(value) {
  if (!isNative || value === undefined) return;
  token = value;
  if (value) await SecureStorage.set(KEY, value); else await SecureStorage.remove(KEY);
}

const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', withCredentials: !isNative, timeout: 120_000, headers: { 'X-Requested-With': 'CareerAI', ...(isNative && { 'X-Client-Type': 'mobile' }) } });
http.interceptors.request.use((c) => { if (token) c.headers.Authorization = `Bearer ${token}`; return c; });

let onExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onExpired = fn; };

/** Resolves to `data`; rejects with an Error that has .code, .status and .details (field errors). */
async function request(method, url, data, options = {}) {
  try {
    const res = await http.request({ method, url, data, ...options });
    return options.responseType === 'blob' ? res : res.data.data;
  } catch (err) {
    let body = err.response?.data;
    if (body instanceof Blob) body = await body.text().then(JSON.parse).catch(() => null);
    const e = new Error(body?.error?.message ?? (err.response ? 'Something went wrong. Please try again.' : 'Cannot reach the server. Check your connection and try again.'));
    Object.assign(e, { code: body?.error?.code, status: err.response?.status, details: body?.error?.details });
    if (['SESSION_EXPIRED', 'UNAUTHENTICATED'].includes(e.code)) onExpired(e);
    throw e;
  }
}
export const api = {
  get: (url, params) => request('get', url, undefined, { params }),
  post: (url, data = {}) => request('post', url, data),
  put: (url, data = {}) => request('put', url, data),
  delete: (url, data) => request('delete', url, data),
  blob: (url, params) => request('get', url, undefined, { params, responseType: 'blob' }),
};
