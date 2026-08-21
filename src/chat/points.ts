export interface PointsLinkOptions {
    channel: string;
    oauth: string;
    clientId: string;
    rewardName: string;
    onRedeem: (user: string) => void;
}

export class PointsLink {
    private opts: PointsLinkOptions;
    private ws: WebSocket | null = null;
    private channelId: string | null = null;
    private pingTimer: ReturnType<typeof setInterval> | null = null;

    constructor(opts: PointsLinkOptions) {
        this.opts = opts;
        if (opts.channel && opts.oauth && opts.clientId) this.start();
    }

    private async start(): Promise<void> {
        const channelId = await this.getChannelId();
        if (!channelId) {
            setTimeout(() => this.start(), 5000);
            return;
        }
        this.channelId = channelId;
        this.connect();
    }

    private async getChannelId(): Promise<string | null> {
        try {
            const resp = await fetch(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(this.opts.channel)}`, {
                referrerPolicy: 'no-referrer',
                headers: {
                    'Client-Id': this.opts.clientId,
                    'Authorization': `Bearer ${this.opts.oauth}`
                }
            });
            const data = await resp.json();
            return data.data && data.data[0] && data.data[0].id;
        } catch (e) {
            console.log('Failed to look up Twitch channel id', e);
            return null;
        }
    }

    private connect(): void {
        this.ws = new WebSocket('wss://pubsub-edge.twitch.tv');

        this.ws.onopen = () => {
            this.ws?.send(JSON.stringify({
                type: 'LISTEN',
                data: {
                    topics: [`channel-points-channel-v1.${this.channelId}`],
                    auth_token: this.opts.oauth
                }
            }));
            this.pingTimer = setInterval(() => {
                this.ws?.send(JSON.stringify({ type: 'PING' }));
            }, 4 * 60 * 1000);
        };

        this.ws.onmessage = (event) => this.onMessage(event);

        this.ws.onclose = () => {
            if (this.pingTimer) clearInterval(this.pingTimer);
            setTimeout(() => this.connect(), 3000);
        };
    }

    private onMessage(event: MessageEvent): void {
        const msg = JSON.parse(event.data);
        if (msg.type === 'MESSAGE') {
            const inner = JSON.parse(msg.data.message);
            if (inner.type === 'reward-redeemed') {
                const redemption = inner.data.redemption;
                const title = redemption.reward.title;
                if (!this.opts.rewardName || title.toLowerCase() === this.opts.rewardName.toLowerCase()) {
                    const user = redemption.user.display_name || redemption.user.login;
                    this.opts.onRedeem(user);
                }
            }
        }
    }
}
