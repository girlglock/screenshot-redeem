export interface ChatBotOptions {
    channel: string;
    username: string;
    oauth: string;
}

export class ChatBot {
    private opts: ChatBotOptions;
    private ws: WebSocket | null = null;

    constructor(opts: ChatBotOptions) {
        this.opts = opts;
        if (opts.channel && opts.username && opts.oauth) this.connect();
    }

    private connect(): void {
        const token = this.opts.oauth.startsWith('oauth:') ? this.opts.oauth : `oauth:${this.opts.oauth}`;
        this.ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');

        this.ws.onopen = () => {
            this.ws?.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
            this.ws?.send(`PASS ${token}`);
            this.ws?.send(`NICK ${this.opts.username.toLowerCase()}`);
            this.ws?.send('JOIN #' + this.opts.channel.toLowerCase());
        };

        this.ws.onmessage = (event) => {
            const lines = (event.data as string).split('\r\n');
            for (const line of lines) {
                if (line.startsWith('PING')) this.ws?.send('PONG :tmi.twitch.tv');
            }
        };

        this.ws.onclose = () => setTimeout(() => this.connect(), 3000);
    }

    send(text: string): void {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            console.log('Chat bot connection not ready, dropping message');
            return;
        }
        this.ws.send(`PRIVMSG #${this.opts.channel.toLowerCase()} :${text}`);
    }
}
