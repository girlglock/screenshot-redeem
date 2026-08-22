export interface TwitchInfoOptions {
    channel: string;
    clientId: string;
    oauth: string;
}

export interface StreamInfo {
    live: boolean;
    category: string | null;
}

export interface ChannelInfo {
    id: string;
    displayName: string;
    avatar: string;
}

export class TwitchInfo {
    private opts: TwitchInfoOptions;
    private channelInfo: ChannelInfo | null = null;
    private channelInfoTried = false;

    constructor(opts: TwitchInfoOptions) {
        this.opts = opts;
    }

    async getChannelInfo(): Promise<ChannelInfo | null> {
        if (this.channelInfo || this.channelInfoTried) return this.channelInfo;
        this.channelInfoTried = true;
        if (!this.opts.channel || !this.opts.clientId || !this.opts.oauth) return null;

        try {
            const resp = await fetch(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(this.opts.channel)}`, {
                referrerPolicy: 'no-referrer',
                headers: {
                    'Client-Id': this.opts.clientId,
                    'Authorization': `Bearer ${this.opts.oauth}`
                }
            });
            const data = await resp.json();
            const user = data.data && data.data[0];
            if (!user) return null;
            this.channelInfo = { id: user.id, displayName: user.display_name, avatar: user.profile_image_url };
            return this.channelInfo;
        } catch (e) {
            console.log('Failed to look up channel info', e);
            return null;
        }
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
            const live = !!stream;
            const category = stream?.game_name || (await this.getCategoryFromChannel());
            return { live, category };
        } catch (e) {
            console.log('Failed to look up stream status', e);
            return empty;
        }
    }

    private async getCategoryFromChannel(): Promise<string | null> {
        const info = await this.getChannelInfo();
        if (!info) return null;

        try {
            const resp = await fetch(`https://api.twitch.tv/helix/channels?broadcaster_id=${encodeURIComponent(info.id)}`, {
                referrerPolicy: 'no-referrer',
                headers: {
                    'Client-Id': this.opts.clientId,
                    'Authorization': `Bearer ${this.opts.oauth}`
                }
            });
            const data = await resp.json();
            const channel = data.data && data.data[0];
            return channel?.game_name || null;
        } catch (e) {
            console.log('Failed to look up channel category', e);
            return null;
        }
    }
}
