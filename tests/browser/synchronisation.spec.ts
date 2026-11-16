import { expect, test, type BrowserContext, type Page } from '@playwright/test';

type CorrectionCounts = { seeks: number; rateChanges: number };
type VideoEvents = CorrectionCounts & { readyAt?: number };
declare global {
  interface Window { playbackEvents: VideoEvents }
}

const timestamp = () => performance.timeOrigin + performance.now();
const socket = '**/api/playback/socket';

const asymmetric = { outgoing: [240, 150, 280, 190], incoming: [25, 65, 35, 90] };
type Latency = number | typeof asymmetric;

function orderedDelay(delays: number[]) {
  let index = 0;
  let previousDelivery = 0;
  return (send: () => void) => {
    const now = performance.now();
    previousDelivery = Math.max(previousDelivery + 1, now + delays[index++ % delays.length]);
    setTimeout(send, Math.ceil(previousDelivery - now));
  };
}

async function configure(context: BrowserContext, latency: Latency) {
  await context.addInitScript(() => {
    window.playbackEvents = { seeks: 0, rateChanges: 0 };
    document.addEventListener('canplay', event => {
      if (event.target instanceof HTMLVideoElement) {
        window.playbackEvents.readyAt ??= performance.now();
      }
    }, true);
    document.addEventListener('seeking', event => {
      if (event.target instanceof HTMLVideoElement) window.playbackEvents.seeks++;
    }, true);
    document.addEventListener('ratechange', event => {
      if (event.target instanceof HTMLVideoElement) window.playbackEvents.rateChanges++;
    }, true);
  });
  if (latency) {
    await context.routeWebSocket(socket, client => {
      const server = client.connectToServer();
      const outgoing = orderedDelay(typeof latency === 'number' ? [latency] : latency.outgoing);
      const incoming = orderedDelay(typeof latency === 'number' ? [latency] : latency.incoming);
      client.onMessage(message => outgoing(() => server.send(message)));
      server.onMessage(message => incoming(() => client.send(message)));
    });
  }
}

function video(page: Page) {
  return page.locator('video').evaluate(element => {
    const { currentTime, paused, seeking, playbackRate } = element as HTMLVideoElement;
    const { readyAt, seeks, rateChanges } = window.playbackEvents;
    const sinceReady = readyAt === undefined ? undefined : performance.now() - readyAt;
    return { position: currentTime, paused, seeking, playbackRate, sinceReady, seeks, rateChanges };
  });
}

async function seek(page: Page, position: number) {
  await page.getByRole('spinbutton', { name: 'Position in seconds' }).fill(String(position));
  await page.getByRole('button', { name: 'Seek', exact: true }).click();
}

async function measure(first: Page, second: Page, {
  position, baseline, started, observationMs = 2000,
}: { position: number; baseline: CorrectionCounts[]; started?: number; observationMs?: number }) {
  async function sample() {
    const [one, two] = await Promise.all([video(first), video(second)]);
    const elapsed = started === undefined ? two.sinceReady ?? Infinity : timestamp() - started;
    // Allow travel at the maximum correction rate plus 150 ms for cross-page sampling.
    const latestPosition = started === undefined ? Infinity : position + elapsed / 1000 * 1.1 + 0.15;
    return {
      driftMs: Math.abs(one.position - two.position) * 1000,
      ready: [one, two].every(state =>
        !state.paused && !state.seeking && state.position >= position - 0.05 && state.position <= latestPosition),
      seeks: one.seeks + two.seeks,
      rateChanges: one.rateChanges + two.rateChanges,
      elapsed,
      firstPosition: one.position,
      secondPosition: two.position,
    };
  }

  let streak = 0;
  let convergenceMs = 0;
  let settled = await sample();
  await expect.poll(async () => {
    settled = await sample();
    const converged = settled.ready && settled.driftMs <= 500;
    if (converged && streak === 0) convergenceMs = settled.elapsed;
    streak = converged ? streak + 1 : 0;
    return streak;
  }, { timeout: 2000, intervals: [50] }).toBeGreaterThanOrEqual(3);
  expect(convergenceMs).toBeGreaterThanOrEqual(0);
  expect(convergenceMs).toBeLessThanOrEqual(2000);

  const until = timestamp() + observationMs;
  const drifts: number[] = [];
  let final = settled;
  while (timestamp() < until) {
    await new Promise(resolve => setTimeout(resolve, 50));
    final = await sample();
    drifts.push(final.driftMs);
  }
  expect(Math.max(...drifts)).toBeLessThanOrEqual(500);
  expect(final.firstPosition - settled.firstPosition).toBeGreaterThan(observationMs / 1000 - 0.5);
  expect(final.secondPosition - settled.secondPosition).toBeGreaterThan(observationMs / 1000 - 0.5);
  drifts.sort((a, b) => a - b);
  return {
    convergenceMs: Math.round(convergenceMs),
    medianDriftMs: Math.round(drifts[Math.floor(drifts.length / 2)]),
    maxDriftMs: Math.round(drifts[drifts.length - 1]),
    convergenceSeeks: settled.seeks - baseline.reduce((total, player) => total + player.seeks, 0),
    convergenceRateChanges: settled.rateChanges - baseline.reduce((total, player) => total + player.rateChanges, 0),
    steadyStateSeeks: final.seeks - settled.seeks,
    steadyStateRateChanges: final.rateChanges - settled.rateChanges,
  };
}

for (const latency of [0, 150, asymmetric]) {
  test(`synchronises independent sessions with ${typeof latency === 'number' ? latency + ' ms one-way' : 'variable asymmetric'} WebSocket delay`, async ({ page, context, browser }, testInfo) => {
    test.setTimeout(45_000);
    const secondContext = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    const lateContext = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    try {
      await configure(context, 0);
      await configure(secondContext, latency);
      await configure(lateContext, latency);
      const second = await secondContext.newPage();
      await Promise.all([page.goto('/'), second.goto('/')]);
      const firstPause = page.getByRole('button', { name: 'Pause', exact: true });
      const secondPause = second.getByRole('button', { name: 'Pause', exact: true });
      await expect(page.getByRole('spinbutton')).toBeEnabled();
      if (await firstPause.isVisible()) await firstPause.click();

      // Gestures on both pages let this measurement exercise synchronisation independently of autoplay.
      await second.getByRole('heading', { name: 'Screening' }).click();
      await seek(page, 2);
      await expect.poll(async () => {
        const players = await Promise.all([video(page), video(second)]);
        return players.every(player => player.paused && !player.seeking && Math.abs(player.position - 2) < 0.05);
      }).toBe(true);

      const beforePlay = await Promise.all([video(page), video(second)]);
      const playStarted = timestamp();
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      const play = await measure(page, second, { position: 2, started: playStarted, baseline: beforePlay });

      await second.getByRole('spinbutton').fill('12');
      const beforeSeek = await Promise.all([video(page), video(second)]);
      const seekStarted = timestamp();
      await second.getByRole('button', { name: 'Seek', exact: true }).click();
      const sharedSeek = await measure(page, second, { position: 12, started: seekStarted, baseline: beforeSeek });

      const late = await lateContext.newPage();
      const beforeLateJoin = await video(page);
      await late.goto('/');
      const enable = late.getByRole('button', { name: 'Enable playback' });
      await expect.poll(async () => await enable.isVisible() || !(await video(late)).paused).toBe(true);
      const autoplayBlocked = await enable.isVisible();
      if (autoplayBlocked) await enable.click();
      const lateJoin = await measure(page, late, { position: 12, baseline: [beforeLateJoin] });

      await secondPause.click();
      await expect.poll(async () => (await video(second)).paused).toBe(true);
      const result = { browser: testInfo.project.name, version: browser.version(), latency, play, sharedSeek, lateJoin, autoplayBlocked };
      console.log(JSON.stringify(result));
      await testInfo.attach('playback measurements', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
    } finally {
      await Promise.all([secondContext.close(), lateContext.close()]);
    }
  });
}

test('corrects introduced drift and stays stable during sustained playback', async ({ page, context, browser }, testInfo) => {
  test.setTimeout(60_000);
  const peer = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  try {
    await configure(context, 0);
    await configure(peer, 0);
    const second = await peer.newPage();
    await Promise.all([page.goto('/'), second.goto('/')]);
    await expect(page.getByRole('spinbutton')).toBeEnabled();
    const pause = page.getByRole('button', { name: 'Pause', exact: true });
    if (await pause.isVisible()) await pause.click();
    await second.getByRole('heading', { name: 'Screening' }).click();
    await seek(page, 0);
    await expect.poll(async () => (await video(second)).position).toBeLessThan(0.05);
    const play = page.getByRole('button', { name: 'Play', exact: true });
    const baseline = await Promise.all([video(page), video(second)]);
    const started = timestamp();
    await play.click();
    const sustained = await measure(page, second, { position: 0, started, baseline, observationMs: 20000 });
    expect(sustained.steadyStateSeeks).toBe(0);
    expect(sustained.steadyStateRateChanges).toBe(0);

    const corrections = [];
    for (const offset of [0.35, 1.5]) {
      const before = await video(second);
      const start = timestamp();
      await second.locator('video').evaluate((element, delta) => {
        (element as HTMLVideoElement).currentTime += delta;
      }, offset);
      if (offset < 1) {
        await expect.poll(async () => (await video(second)).playbackRate).toBeLessThan(1);
      } else {
        await expect.poll(async () => (await video(second)).seeks - before.seeks).toBeGreaterThanOrEqual(2);
      }
      await expect.poll(async () => {
        const [one, two] = await Promise.all([video(page), video(second)]);
        return !two.seeking && two.playbackRate === 1 && Math.abs(one.position - two.position) < 0.15;
      }, { timeout: 5000, intervals: [100] }).toBe(true);
      const recoveredAt = Math.round(timestamp() - start);
      const recovered = await video(second);
      expect(recovered.seeks - before.seeks).toBe(offset < 1 ? 1 : 2);
      await new Promise(resolve => setTimeout(resolve, 750));
      const [reference, after] = await Promise.all([video(page), video(second)]);
      expect(Math.abs(reference.position - after.position)).toBeLessThan(0.15);
      expect(after.seeks).toBe(recovered.seeks);
      expect(after.rateChanges).toBe(recovered.rateChanges);
      expect(after.rateChanges - before.rateChanges).toBe(offset < 1 ? 2 : 0);
      corrections.push({ offset, recoveredAt, correctiveSeeks: recovered.seeks - before.seeks - 1, rateChanges: recovered.rateChanges - before.rateChanges });
    }
    await pause.click();
    console.log(JSON.stringify({ browser: testInfo.project.name, sustained, corrections }));
  } finally {
    await peer.close();
  }
});
