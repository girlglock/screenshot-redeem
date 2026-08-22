import { pack, unpack } from './pack';

export interface Setup {
    host: string;
    port: string;
    password: string;
    format: string;
    save: boolean;
    folder: string;
    watermark: boolean;

    trigger: string;
    twitchChannel: string;
    chatCommand: string;
    redeemName: string;
    twitchOAuth: string;
    twitchClientId: string;

    postLink: boolean;
    botUsername: string;
    botOAuth: string;
    botMessage: string;
}

interface Field {
    key: keyof Setup;
    fallback: string | boolean;
}

export const fields: Field[] = [
    { key: 'host', fallback: 'localhost' },
    { key: 'port', fallback: '4455' },
    { key: 'password', fallback: '' },
    { key: 'format', fallback: 'png' },
    { key: 'save', fallback: true },
    { key: 'folder', fallback: '' },
    { key: 'watermark', fallback: true },

    { key: 'trigger', fallback: 'points' },
    { key: 'twitchChannel', fallback: '' },
    { key: 'chatCommand', fallback: '!screenshot' },
    { key: 'redeemName', fallback: '' },
    { key: 'twitchOAuth', fallback: '' },
    { key: 'twitchClientId', fallback: '' },

    { key: 'postLink', fallback: false },
    { key: 'botUsername', fallback: '' },
    { key: 'botOAuth', fallback: '' },
    { key: 'botMessage', fallback: '{username} here you go your screenshot -> {link}' }
];

export function readSetup(params: URLSearchParams): Setup {
    const raw = params.get('cfg');
    const packed = raw ? unpack<Record<string, unknown>>(raw) : null;

    const out = {} as Setup;
    for (const f of fields) {
        const v = packed ? packed[f.key] : undefined;
        if (typeof f.fallback === 'boolean') {
            (out[f.key] as boolean) = typeof v === 'boolean' ? v : f.fallback;
        } else {
            (out[f.key] as string) = typeof v === 'string' ? v : f.fallback;
        }
    }
    return out;
}

export function buildLink(base: string, values: Partial<Record<keyof Setup, string | boolean>>): string {
    const data: Record<string, string | boolean> = {};
    for (const f of fields) {
        const v = values[f.key];
        if (v !== undefined) data[f.key] = v;
    }
    return `${base}?cfg=${pack(data)}`;
}
