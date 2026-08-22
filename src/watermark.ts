export interface WatermarkInfo {
    user: string | null;
    category: string | null;
    channel: string;
    channelDisplayName?: string | null;
    channelAvatar?: string | null;
    count?: number;
}

type Section = { kind: 'avatar'; name: string | null } | { kind: 'text'; lines: string[] };

async function loadImage(src: string): Promise<HTMLImageElement> {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('watermark: failed to load image'));
        img.src = src;
    });
    return img;
}

async function fetchAsDataUrl(url: string): Promise<string> {
    const resp = await fetch(url, { referrerPolicy: 'no-referrer' });
    const blob = await resp.blob();
    return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

export async function addWatermark(dataUrl: string, format: string, info: WatermarkInfo): Promise<string> {
    const img = await loadImage(dataUrl);

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;

    ctx.drawImage(img, 0, 0);

    let avatar: HTMLImageElement | null = null;
    if (info.channelAvatar) {
        try {
            avatar = await loadImage(await fetchAsDataUrl(info.channelAvatar));
        } catch (e) {
            console.log('watermark: failed to load streamer avatar', e);
        }
    }

    const leftCol = [
        info.count ? `#${info.count}` : null,
        info.user ? `taken by ${info.user}` : null
    ].filter((line): line is string => !!line);

    const rightCol = [
        info.category,
        new Date().toLocaleString()
    ].filter((line): line is string => !!line);

    const scale = 0.5;
    const fontSize = Math.max(Math.round(16 * scale), Math.round((canvas.width / 80) * scale));
    const padding = Math.round(fontSize * 0.6);
    const lineHeight = Math.round(fontSize * 1.3);
    const avatarSize = Math.round(fontSize * 2.2);

    const colLines = Math.max(leftCol.length, rightCol.length);
    const textBlockHeight = colLines * lineHeight;
    const avatarBlockHeight = avatar ? avatarSize : 0;
    const boxHeight = Math.max(textBlockHeight, avatarBlockHeight) + padding;
    const centerY = canvas.height - boxHeight / 2;

    ctx.font = `bold ${fontSize}px Arial, sans-serif`;

    const sections: Section[] = [];
    if (avatar || info.channelDisplayName) sections.push({ kind: 'avatar', name: info.channelDisplayName ?? null });
    if (rightCol.length) sections.push({ kind: 'text', lines: rightCol });
    if (leftCol.length) sections.push({ kind: 'text', lines: leftCol });

    function sectionWidth(section: Section): number {
        if (section.kind === 'avatar') {
            let w = avatar ? avatarSize : 0;
            if (section.name) w += (avatar ? padding / 2 : 0) + ctx!.measureText(section.name).width;
            return w;
        }
        return Math.max(0, ...section.lines.map((line) => ctx!.measureText(line).width));
    }

    function measureContentLeft(): number {
        let x = canvas.width - padding;
        sections.forEach((section, i) => {
            if (i > 0) x -= padding * 2;
            x -= sectionWidth(section);
        });
        return x - padding;
    }

    const contentLeft = measureContentLeft();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(contentLeft, canvas.height - boxHeight, canvas.width - contentLeft, boxHeight);

    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';

    let cursor = canvas.width - padding;

    sections.forEach((section, i) => {
        if (i > 0) {
            cursor -= padding;
            const dividerHeight = boxHeight * 0.6;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.lineWidth = Math.max(1, Math.round(fontSize * 0.08));
            ctx.beginPath();
            ctx.moveTo(cursor, centerY - dividerHeight / 2);
            ctx.lineTo(cursor, centerY + dividerHeight / 2);
            ctx.stroke();
            cursor -= padding;
        }

        if (section.kind === 'avatar') {
            if (avatar) {
                const x = cursor - avatarSize;
                ctx.save();
                ctx.beginPath();
                ctx.arc(x + avatarSize / 2, centerY, avatarSize / 2, 0, Math.PI * 2);
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(avatar, x, centerY - avatarSize / 2, avatarSize, avatarSize);
                ctx.restore();
                cursor = x;
                if (section.name) cursor -= padding / 2;
            }

            if (section.name) {
                ctx.textBaseline = 'middle';
                ctx.fillText(section.name, cursor, centerY);
                cursor -= ctx.measureText(section.name).width;
            }
        } else {
            ctx.textBaseline = 'middle';
            const n = section.lines.length;
            section.lines.forEach((line, li) => {
                const y = centerY - ((n - 1) / 2 - li) * lineHeight;
                ctx.fillText(line, cursor, y);
            });
            cursor -= sectionWidth(section);
        }
    });

    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
    return canvas.toDataURL(mime);
}
