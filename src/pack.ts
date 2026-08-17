import { deflate, inflate } from 'pako';

export function pack(data: unknown): string {
    const bytes = deflate(JSON.stringify(data));
    return toUrlSafe(bytes);
}

export function unpack<T>(text: string): T | null {
    try {
        const json = inflate(fromUrlSafe(text), { toText: true });
        return JSON.parse(json) as T;
    } catch {
        return null;
    }
}

function toUrlSafe(bytes: Uint8Array): string {
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafe(text: string): Uint8Array {
    const pad = text.length % 4 === 0 ? '' : '='.repeat(4 - (text.length % 4));
    const std = text.replace(/-/g, '+').replace(/_/g, '/') + pad;
    const bin = atob(std);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
}
