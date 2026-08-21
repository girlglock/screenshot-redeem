export interface TwitchInfoOptions {
    channel: string;
    clientId: string;
    oauth: string;
}

export class TwitchInfo {
    private opts: TwitchInfoOptions;
    private channelId: string | null = null;

    constructor(opts: TwitchInfoOptions) {
        this.opts = opts;
    }

    async getCategory(): Promise<string | null> {
        if (!this.opts.channel || !this.opts.clientId || !this.opts.oauth) return null;

        if (!this.channelId) {
            this.channelId = await this.resolveChannelId();
            if (!this.channelId) return null;
        }

        try {
            const resp = await fetch(`https://api.twitch.tv/helix/channels?broadcaster_id=${this.channelId}`, {
                referrerPolicy: 'no-referrer',
                headers: {
                    'Client-Id': this.opts.clientId,
                    'Authorization': `Bearer ${this.opts.oauth}`
                }
            });
            const data = await resp.json();
            return (data.data && data.data[0] && data.data[0].game_name) || null;
        } catch (e) {
            console.log('Failed to look up stream category', e);
            return null;
        }
    }

    private async resolveChannelId(): Promise<string | null> {
        try {
            const resp = await fetch(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(this.opts.channel)}`, {
                referrerPolicy: 'no-referrer',
                headers: {
                    'Client-Id': this.opts.clientId,
                    'Authorization': `Bearer ${this.opts.oauth}`
                }
            });
            const data = await resp.json();
            return (data.data && data.data[0] && data.data[0].id) || null;
        } catch (e) {
            console.log('Failed to look up Twitch channel id', e);
            return null;
        }
    }
}
