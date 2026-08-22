import './overlay.css';
import { readSetup } from './config';
import { ObsLink } from './obs';
import { sendShot } from './upload';
import { ToastBox } from './toast';
import { watchChat } from './chat/watch';
import { ChatBot } from './chat/bot';
import { PointsLink } from './chat/points';
import { TwitchInfo } from './twitch-info';
import { addWatermark } from './watermark';
import { nextShotNumber } from './counter';

const params = new URLSearchParams(window.location.search);

if (!params.has('cfg')) {
    const root = document.getElementById('setup')!;
    import('./setup/setup').then((mod) => mod.startSetup(root));
} else {
    const setup = readSetup(params);
    //by default when you arent live it will not take screenshpts, add &devLive=1 to the url to override
    const devLive = params.get('devLive') === '1';

    const container = document.getElementById('screenshot-container')!;
    const toast = new ToastBox({ container });
    const twitchInfo = new TwitchInfo({
        channel: setup.twitchChannel,
        clientId: setup.twitchClientId,
        oauth: setup.twitchOAuth
    });

    async function tryTakeShot(user: string | null): Promise<void> {
        const info = await twitchInfo.getStreamInfo();
        if (!devLive && !info.live) {
            return;
        }
        obs.takeShot(user, info.category);
    }

    let bot: ChatBot | null = null;
    if (setup.postLink) {
        bot = new ChatBot({
            channel: setup.twitchChannel,
            username: setup.botUsername || setup.twitchChannel,
            oauth: setup.botOAuth || setup.twitchOAuth
        });
    }

    const obs = new ObsLink({
        host: setup.host,
        port: setup.port,
        password: setup.password,
        format: setup.format,
        save: setup.save,
        folder: setup.folder,
        onShot: async (imageData, user, category) => {
            toast.show(imageData, category ?? undefined);

            if (setup.postLink) {
                try {
                    let upload = imageData;
                    if (setup.watermark) {
                        const channelInfo = await twitchInfo.getChannelInfo();
                        upload = await addWatermark(imageData, setup.format, {
                            user,
                            category,
                            channel: setup.twitchChannel,
                            channelDisplayName: channelInfo?.displayName ?? setup.twitchChannel,
                            channelAvatar: channelInfo?.avatar ?? null,
                            count: nextShotNumber()
                        });
                    }
                    const link = await sendShot(upload, setup.format);
                    const mention = user ? `@${user}` : '';
                    const message = setup.botMessage
                        .replace('{username}', mention)
                        .replace('{link}', link)
                        .trim();
                    bot?.send(message);
                } catch (e) {
                    console.log('Upload/reply failed:', e);
                }
            }
        }
    });

    if (setup.trigger === 'points') {
        new PointsLink({
            channel: setup.twitchChannel,
            oauth: setup.twitchOAuth,
            clientId: setup.twitchClientId,
            rewardName: setup.redeemName,
            onRedeem: (user) => tryTakeShot(user)
        });
    } else {
        watchChat({
            channel: setup.twitchChannel,
            command: setup.chatCommand,
            onCommand: (user) => tryTakeShot(user)
        });
    }

    //from mr flowercat to :test:
    document.addEventListener('keydown', (e) => {
        if (e.key === 's' || e.key === 'S') {
            obs.takeShot();
        }
    });
}
