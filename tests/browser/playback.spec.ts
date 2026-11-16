import { expect, test } from '@playwright/test';

test('shares controls and keeps playing when a participant disconnects', async ({ page, browser, baseURL }) => {
  const peer = await browser.newPage({ baseURL });
  try {
    await Promise.all([page.goto('/'), peer.goto('/')]);
    const video = page.locator('video');
    const peerVideo = peer.locator('video');
    const play = page.getByRole('button', { name: 'Play', exact: true });
    const pause = page.getByRole('button', { name: 'Pause', exact: true });
    const position = page.getByRole('spinbutton', { name: 'Position in seconds' });
    const seek = page.getByRole('button', { name: 'Seek', exact: true });
    await expect(position).toBeEnabled();
    if (await pause.isVisible()) await pause.click();
    await peer.getByRole('heading', { name: 'Screening' }).click();
    await position.fill('2');
    await seek.click();
    for (const player of [video, peerVideo]) {
      await expect.poll(() => player.evaluate(element => (element as HTMLVideoElement).currentTime)).toBeCloseTo(2, 1);
    }

    await play.click();
    await expect.poll(() => peerVideo.evaluate(element => !(element as HTMLVideoElement).paused)).toBe(true);
    await peer.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).paused)).toBe(true);

    await play.click();
    await expect.poll(() => peerVideo.evaluate(element => !(element as HTMLVideoElement).paused)).toBe(true);
    await peer.close();
    const before = await video.evaluate(element => (element as HTMLVideoElement).currentTime);
    await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).currentTime)).toBeGreaterThan(before + 0.25);
    await pause.click();
    await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).paused)).toBe(true);
  } finally {
    await peer.close();
  }
});

test('reports a video load failure and disables controls', async ({ page }) => {
  await page.route('**/api/playback/video', route => route.abort());
  await page.goto('/');
  await expect(page.getByText('Video playback failed.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
});

test('pauses at natural playback completion', async ({ page }) => {
  await page.goto('/');
  const video = page.locator('video');
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const pause = page.getByRole('button', { name: 'Pause', exact: true });
  await expect(page.getByRole('spinbutton')).toBeEnabled();
  if (await pause.isVisible()) await pause.click();

  await page.getByRole('spinbutton').fill('29');
  await page.getByRole('button', { name: 'Seek', exact: true }).click();
  await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).currentTime)).toBeCloseTo(29, 1);
  await play.click();
  await expect(pause).toBeVisible();
  await expect(play).toBeVisible();
  await expect.poll(() => video.evaluate(element => (element as HTMLVideoElement).currentTime)).toBeCloseTo(30, 1);
});

test('lets a late joiner recover from a blocked autoplay attempt', async ({ page, context }) => {
  await page.goto('/');
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const pause = page.getByRole('button', { name: 'Pause', exact: true });
  await expect(page.getByRole('spinbutton')).toBeEnabled();
  if (await pause.isVisible()) await pause.click();
  await page.getByRole('spinbutton').fill('2');
  await page.getByRole('button', { name: 'Seek', exact: true }).click();
  await play.click();
  await expect(pause).toBeVisible();

  const late = await context.newPage();
  await late.addInitScript(() => {
    const nativePlay = HTMLMediaElement.prototype.play;
    let activated = false;
    document.addEventListener('pointerdown', event => { activated ||= event.isTrusted; }, true);
    HTMLMediaElement.prototype.play = function () {
      // Exercise the gesture recovery regardless of the headless browser's autoplay setting.
      if (!activated) {
        return Promise.reject(new DOMException('User gesture required', 'NotAllowedError'));
      }
      return nativePlay.call(this);
    };
  });

  await late.goto('/');
  const enable = late.getByRole('button', { name: 'Enable playback' });
  await expect(enable).toBeVisible();
  await enable.click();
  await expect(enable).toBeHidden();
  await expect.poll(async () => {
    const [first, second] = await Promise.all([page, late].map(tab => tab.locator('video').evaluate(element => {
      const { currentTime, paused } = element as HTMLVideoElement;
      return { currentTime, paused };
    })));
    return !second.paused && Math.abs(first.currentTime - second.currentTime) < 0.5;
  }).toBe(true);
  await pause.click();
  await expect(play).toBeVisible();
});

test('rejects a playback descriptor with a non-HTTP video URL', async ({ page }) => {
  await page.route('**/api/playback', route => route.fulfill({
    json: { type: 'http', url: 'data:video/mp4,invalid', format: 'mp4' },
  }));
  await page.goto('/');
  await expect(page.getByText('Playback is unavailable.')).toBeVisible();
  await expect(page.locator('video')).toHaveCount(0);
});
