export interface TwitchInfoOptions {
    channel: string;
    clientId: string;
    oauth: string;
}

export interface StreamInfo {
    live: boolean;
    category: string | null;
}

export class TwitchInfo {
    private opts: TwitchInfoOptions;

    constructor(opts: TwitchInfoOptions) {
        this.opts = opts;
    }

    async getStreamInfo(): Promise<StreamInfo> {
        const empty: StreamInfo = { live: false, category: null };
        if (!this.opts.channel || !this.opts.clientId || !this.opts.oauth) return empty;

        try {
            const resp = await fetch(`https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(this.opts.channel)}`, {
                referrerPolicy: 'no-referrer',
                headers: {
                    'Client-Id': this.opts.clientId,
                    'Authorization': `Bearer ${this.opts.oauth}`
                }
            });
            const data = await resp.json();
            const stream = data.data && data.data[0];
            if (!stream) return empty;
            return { live: true, category: stream.game_name || null };
        } catch (e) {
            console.log('Failed to look up stream status', e);
            return empty;
        }
    }
}
