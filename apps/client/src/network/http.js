const API_URL = import.meta.env.PROD ? '/api/v1' : import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/v1';
const API_ORIGIN = new URL(API_URL, window.location.origin).origin;
export class HttpError extends Error {
    status;
    constructor(message, status) {
        super(message);
        this.status = status;
        this.name = 'HttpError';
    }
}
export function readToken() {
    return localStorage.getItem('ims_token') ?? sessionStorage.getItem('ims_token');
}
export function saveToken(token, rememberMe) {
    localStorage.removeItem('ims_token');
    sessionStorage.removeItem('ims_token');
    (rememberMe ? localStorage : sessionStorage).setItem('ims_token', token);
}
export function clearToken() {
    localStorage.removeItem('ims_token');
    sessionStorage.removeItem('ims_token');
}
export async function http(path, init = {}) {
    const token = readToken();
    const headers = new Headers(init.headers);
    if (init.body && !(typeof FormData !== 'undefined' && init.body instanceof FormData))
        headers.set('Content-Type', 'application/json');
    if (token)
        headers.set('Authorization', `Bearer ${token}`);
    let response;
    try {
        response = await fetch(`${API_URL}${path}`, { ...init, headers });
    }
    catch {
        throw new Error('Can’t reach the server. Check that the API is running and try again.');
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok)
        throw new HttpError(payload.message ?? `Request failed (${response.status}).`, response.status);
    return payload;
}
export async function httpBlob(path) {
    const headers = new Headers();
    const token = readToken();
    if (token)
        headers.set('Authorization', `Bearer ${token}`);
    let response;
    try {
        response = await fetch(`${API_URL}${path}`, { headers });
    }
    catch {
        throw new Error('Can’t reach the server. Check that the API is running and try again.');
    }
    if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new HttpError(payload.message ?? `Request failed (${response.status}).`, response.status);
    }
    return response.blob();
}
export function apiAssetUrl(path) {
    return new URL(path, API_ORIGIN).toString();
}
export function jsonBody(value) {
    return JSON.stringify(value);
}
