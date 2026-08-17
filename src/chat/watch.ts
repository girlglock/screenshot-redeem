export interface WatchChatOptions {
    channel: string;
    command: string;
    onCommand: (user: string | null) => void;
}

export function watchChat(opts: WatchChatOptions): void {
    if (!opts.channel) return;

    let ws: WebSocket;

    const connect = () => {
        ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');

        ws.onopen = () => {
            ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
            ws.send('NICK justinfan' + Math.floor(Math.random() * 100000));
            ws.send('JOIN #' + opts.channel.toLowerCase());
        };

        ws.onmessage = (event) => {
            const lines = (event.data as string).split('\r\n');
            for (const line of lines) {
                if (!line) continue;

                if (line.startsWith('PING')) {
                    ws.send('PONG :tmi.twitch.tv');
                    continue;
                }

                if (line.includes('PRIVMSG')) {
                    const m = line.match(/PRIVMSG #\w+ :(.*)$/);
                    if (m && m[1].trim().toLowerCase() === opts.command.toLowerCase()) {
                        const nameMatch = line.match(/display-name=([^;]*)/);
                        const loginMatch = line.match(/:(\w+)!\w+@/);
                        const user = (nameMatch && nameMatch[1]) || (loginMatch && loginMatch[1]) || null;
                        opts.onCommand(user);
                    }
                }
            }
        };

        ws.onclose = () => setTimeout(connect, 3000);
    };

    connect();
}
