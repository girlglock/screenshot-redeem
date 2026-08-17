export async function sendShot(dataUrl: string, format: string): Promise<string> {
    const blobResp = await fetch(dataUrl);
    const blob = await blobResp.blob();

    const body = new FormData();
    body.append('file', blob, `screenshot.${format}`);

    const uploadResp = await fetch('https://femboy.beauty/api/upload', {
        method: 'POST',
        referrerPolicy: 'no-referrer',
        body
    });
    const data = await uploadResp.json();

    if (!data.link) {
        throw new Error(data.message || 'Upload failed');
    }
    return data.link;
}
