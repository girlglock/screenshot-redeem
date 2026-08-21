import { fields, readSetup, buildLink, type Setup } from '../config';
import markup from './setup.html?raw';

type FormValues = Partial<Record<keyof Setup, string | boolean>>;

function isCheckbox(el: Element): el is HTMLInputElement {
    return el instanceof HTMLInputElement && el.type === 'checkbox';
}

function fillForm(root: HTMLElement, setup: Setup): void {
    for (const f of fields) {
        const el = root.querySelector('#' + f.key);
        if (!el) continue;
        if (isCheckbox(el)) {
            el.checked = setup[f.key] as boolean;
        } else {
            (el as HTMLInputElement | HTMLSelectElement).value = setup[f.key] as string;
        }
    }
}

function readForm(root: HTMLElement): FormValues {
    const out: FormValues = {};
    for (const f of fields) {
        const el = root.querySelector('#' + f.key);
        if (!el) continue;
        out[f.key] = isCheckbox(el) ? el.checked : (el as HTMLInputElement | HTMLSelectElement).value;
    }
    return out;
}

export async function startSetup(root: HTMLElement): Promise<void> {
    await Promise.all([
        import('xp.css/dist/XP.css'),
        import('./setup.css')
    ]);

    document.body.classList.add('setup-mode');
    root.innerHTML = markup;
    fillForm(root, readSetup(new URLSearchParams()));

    const chatFields = root.querySelectorAll<HTMLElement>('.chat-only');
    const pointsFields = root.querySelectorAll<HTMLElement>('.points-only');
    const replyFields = root.querySelectorAll<HTMLElement>('.reply-only');
    const customBotFields = root.querySelectorAll<HTMLElement>('.custom-bot-only');
    const triggerSelect = root.querySelector('#trigger') as HTMLSelectElement;
    const postLinkBox = root.querySelector('#postLink') as HTMLInputElement;
    const customBotBox = root.querySelector('#customBot') as HTMLInputElement;
    const output = root.querySelector('#output') as HTMLElement;
    const outputText = root.querySelector('#outputText') as HTMLElement;
    const copyBtn = root.querySelector('#copyBtn') as HTMLButtonElement;

    function show(list: NodeListOf<HTMLElement>, on: boolean): void {
        list.forEach((el) => (el.style.display = on ? '' : 'none'));
    }

    function updateTrigger(): void {
        show(chatFields, triggerSelect.value === 'chat');
        show(pointsFields, triggerSelect.value === 'points');
    }

    function updateCustomBot(): void {
        show(customBotFields, postLinkBox.checked && customBotBox.checked);
    }

    triggerSelect.addEventListener('change', updateTrigger);

    postLinkBox.addEventListener('change', () => {
        show(replyFields, postLinkBox.checked);
        updateCustomBot();
    });

    customBotBox.addEventListener('change', updateCustomBot);
    updateTrigger();
    show(replyFields, postLinkBox.checked);
    updateCustomBot();

    root.querySelector('#generateBtn')?.addEventListener('click', () => {
        const base = window.location.href.split('?')[0];
        outputText.textContent = buildLink(base, readForm(root));
    });

    copyBtn.addEventListener('click', async () => {
        if (!output.textContent) return;
        await navigator.clipboard.writeText(output.textContent);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
    });
}
