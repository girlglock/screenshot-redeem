const SHOT_WIDTH = 1920;
const SHOT_HEIGHT = 1080;

export interface ObsLinkOptions {
    host: string;
    port: string;
    password: string;
    format: string;
    save: boolean;
    folder: string;
    onShot: (imageData: string, user: string | null, category: string | null) => void;
}

function safeName(text: string): string {
    return text.replace(/[^a-z0-9_-]+/gi, '_');
}

async function hash(text: string): Promise<string> {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

export class ObsLink {
    private opts: ObsLinkOptions;
    private ws: WebSocket | null = null;
    private ready = false;
    private lastScene = '';
    private pendingUser: string | null = null;
    private pendingCategory: string | null = null;
    private recordDir: string | null = null;

    constructor(opts: ObsLinkOptions) {
        this.opts = opts;
        this.connect();
    }

    private connect(): void {
        this.ws = new WebSocket(`ws://${this.opts.host}:${this.opts.port}`);
        this.ws.onmessage = (event) => this.onMessage(event);
        this.ws.onclose = () => setTimeout(() => this.connect(), 3000);
    }

    private send(requestType: string, requestId: string, requestData: Record<string, unknown> = {}): void {
        this.ws?.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    }

    private async onMessage(event: MessageEvent): Promise<void> {
        const msg = JSON.parse(event.data);

        //op 0 = Hello
        if (msg.op === 0) {
            let auth = {};
            if (msg.d.authentication) {
                const { challenge, salt } = msg.d.authentication;
                const secret = await hash(this.opts.password + salt);
                const answer = await hash(secret + challenge);
                auth = { authentication: answer };
            }
            this.ws?.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, ...auth } }));
        }

        //op 2 = Identified
        if (msg.op === 2) {
            this.ready = true;
        }

        //op 7 = RequestResponse
        if (msg.op === 7) {
            const d = msg.d;

            if (d.requestType === 'GetCurrentProgramScene') {
                if (d.requestStatus.result) {
                    const scene = d.responseData.currentProgramSceneName || d.responseData.sceneName;
                    this.getShot(scene);
                } else {
                    console.warn('obs: GetCurrentProgramScene failed:', d.requestStatus.comment);
                }
            }

            if (d.requestType === 'GetSourceScreenshot') {
                if (d.requestStatus.result) {
                    console.log('obs: screenshot received, length =', d.responseData.imageData?.length ?? 0, ', save =', this.opts.save);
                    this.opts.onShot(d.responseData.imageData, this.pendingUser, this.pendingCategory);
                    if (this.opts.save) this.saveShot();
                } else {
                    console.warn('obs: GetSourceScreenshot failed:', d.requestStatus.comment);
                }
            }

            if (d.requestType === 'GetRecordDirectory' && d.requestStatus.result) {
                this.recordDir = d.responseData.recordDirectory;
                this.saveShot();
            }

            if (d.requestType === 'SaveSourceScreenshot' && !d.requestStatus.result) {
                const folder = this.opts.folder || this.recordDir || '(unknown)';
                console.warn(
                    `Saving screenshot to disk failed: ${d.requestStatus.comment}. ` +
                    `Make sure the folder "${folder}" already exists. OBS will not create it.`
                );
            }
        }
    }

    takeShot(user: string | null = null, category: string | null = null): void {
        if (!this.ready) return;
        this.pendingUser = user;
        this.pendingCategory = category;
        this.send('GetCurrentProgramScene', 'getscene-' + Date.now());
    }

    private getShot(scene: string): void {
        this.lastScene = scene;
        this.send('GetSourceScreenshot', 'shot-' + Date.now(), {
            sourceName: scene,
            imageFormat: this.opts.format,
            imageWidth: SHOT_WIDTH,
            imageHeight: SHOT_HEIGHT
        });
    }

    private saveShot(): void {
        //when no folder is configed then use the vid dir
        if (!this.opts.folder && this.recordDir === null) {
            this.send('GetRecordDirectory', 'recdir-' + Date.now());
            return;
        }

        const folder = this.opts.folder || this.recordDir;
        const path = `${folder}\\${this.buildFileName()}.${this.opts.format}`;
        this.send('SaveSourceScreenshot', 'save-' + Date.now(), {
            sourceName: this.lastScene,
            imageFormat: this.opts.format,
            imageWidth: SHOT_WIDTH,
            imageHeight: SHOT_HEIGHT,
            imageFilePath: path
        });
    }

    private buildFileName(): string {
        const now = new Date();
        const date = now.toISOString().slice(0, 10);
        const time = now.toTimeString().slice(0, 8).replace(/:/g, '-');
        const parts = ['screenshot', date, time];
        if (this.pendingUser) parts.push(safeName(this.pendingUser));
        if (this.pendingCategory) parts.push(safeName(this.pendingCategory));
        return parts.join('_');
    }
}
