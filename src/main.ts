import './overlay.css';
import { readSetup } from './config';
import { ObsLink } from './obs';
import { sendShot } from './upload';
import { ToastBox } from './toast';
import { watchChat } from './chat/watch';
import { ChatBot } from './chat/bot';
import { PointsLink } from './chat/points';

const params = new URLSearchParams(window.location.search);

if (!params.has('cfg')) {
    const root = document.getElementById('setup')!;
    import('./setup/setup').then((mod) => mod.startSetup(root));
} else {
    const setup = readSetup(params);

    const container = document.getElementById('screenshot-container')!;
    const toast = new ToastBox({ container });

    let bot: ChatBot | null = null;
    if (setup.postLink) {
        bot = new ChatBot({
            channel: setup.twitchChannel,
            username: setup.botUsername,
            oauth: setup.botOAuth
        });
    }

    const obs = new ObsLink({
        host: setup.host,
        port: setup.port,
        password: setup.password,
        format: setup.format,
        save: setup.save,
        folder: setup.folder,
        onShot: async (imageData, user) => {
            toast.show(imageData);

            if (setup.postLink) {
                try {
                    const link = await sendShot(imageData, setup.format);
                    const mention = user ? `@${user} ` : '';
                    bot?.send(`${mention}here you go your screenshot -> ${link}`);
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
            onRedeem: (user) => obs.takeShot(user)
        });
    } else {
        watchChat({
            channel: setup.twitchChannel,
            command: setup.chatCommand,
            onCommand: (user) => obs.takeShot(user)
        });
    }

    //from mr flowercat to :test:
    document.addEventListener('keydown', (e) => {
        if (e.key === 's' || e.key === 'S') {
            obs.takeShot();
        }
    });
}
