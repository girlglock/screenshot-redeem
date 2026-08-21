import sfxUrl from './assets/sfx.mp3';
import backgroundUrl from './assets/background.png';

export interface ToastBoxOptions {
    container: HTMLElement;
}

export class ToastBox {
    private container: HTMLElement;
    private topLayer = 1;

    constructor(opts: ToastBoxOptions) {
        this.container = opts.container;
    }

    show(imageDataUrl: string, category?: string): void {
        console.log('toast: show called, image length =', imageDataUrl?.length ?? 0, ', category =', category ?? '(none)');

        const sfx = new Audio(sfxUrl);
        sfx.play().catch((e) => console.log('Audio play failed:', e));

        const box = document.createElement('div');
        box.className = 'screenshot-notification';
        box.style.zIndex = String(this.topLayer++);

        const bg = document.createElement('img');
        bg.className = 'bg-img';
        bg.alt = '';
        bg.src = backgroundUrl;

        const inner = document.createElement('img');
        inner.className = 'inner-img';
        inner.alt = 'Screenshot';
        inner.onload = () => console.log('toast: thumbnail image loaded ok');
        inner.onerror = () => console.warn('toast: thumbnail image failed to load');
        inner.src = imageDataUrl;

        box.append(bg, inner);

        if (category) {
            const text = document.createElement('span');
            text.className = 'category-text';
            text.textContent = category;
            box.appendChild(text);
        }

        const runSlide = () => {
            box.style.visibility = 'hidden';
            this.container.prepend(box);
            const height = box.offsetHeight;

            this.container.style.transition = 'none';
            this.container.style.transform = `translateY(${height}px)`;

            box.style.visibility = 'visible';
            void this.container.offsetHeight;

            this.container.style.transition = 'transform 0.8s ease';
            this.container.style.transform = 'translateY(0)';

            const all = this.container.querySelectorAll('.screenshot-notification');
            if (all.length > 6) {
                all[all.length - 1].remove();
            }

            setTimeout(() => this.remove(box), 5000);
        };

        if (bg.complete) {
            runSlide();
        } else {
            bg.addEventListener('load', runSlide);
        }
    }

    private remove(box: HTMLElement): void {
        const height = box.offsetHeight;

        box.classList.add('exiting');
        box.style.transform = `translateY(${height}px)`;
        box.style.marginBottom = -height + 'px';

        setTimeout(() => {
            const inner = box.querySelector<HTMLImageElement>('.inner-img');
            if (inner) inner.src = '';
            box.remove();
        }, 800);
    }
}
