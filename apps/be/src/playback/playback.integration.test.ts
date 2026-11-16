import 'reflect-metadata';
import type { AddressInfo } from 'node:net';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterEach, expect, test } from 'vitest';
import WebSocket from 'ws';
import { AppModule } from '../app.module.js';

let app: NestExpressApplication | undefined;

async function start() {
  app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  return `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
}

afterEach(async () => { await app?.close(); });

test('serves the predefined screening and broadcasts validated playback commands without configuration', async () => {
  const origin = await start();
  const response = await fetch(origin + '/api/playback');
  expect(response.status).toBe(200);
  const descriptor = await response.json();
  expect(descriptor).toEqual({ type: 'http', url: '/api/playback/video', format: 'mp4' });

  const video = await fetch(origin + descriptor.url, { headers: { Range: 'bytes=0-31' } });
  expect(video.status).toBe(206);
  expect((await video.arrayBuffer()).byteLength).toBe(32);

  function connect() {
    const socket = new WebSocket(origin.replace('http:', 'ws:') + '/api/playback/socket', { origin });
    const messages: unknown[] = [];
    socket.on('message', raw => messages.push(JSON.parse(raw.toString())));
    socket.on('error', () => {});
    return { socket, messages };
  }

  const one = connect();
  const two = connect();
  await expect.poll(() => one.messages[0]).toMatchObject({ type: 'snapshot', snapshot: { version: 0 } });
  await expect.poll(() => two.messages[0]).toEqual(one.messages[0]);

  one.socket.send(JSON.stringify({ type: 'command', command: { type: 'seek', position: -1 } }));
  await expect.poll(() => one.messages[1]).toMatchObject({ type: 'rejected' });
  one.socket.send(JSON.stringify({ type: 'command', command: { type: 'play' } }));
  await expect.poll(() => two.messages[1]).toMatchObject({ type: 'snapshot', snapshot: { status: 'playing', version: 1 } });

  two.socket.send(JSON.stringify({ type: 'command', command: { type: 'pause' } }));
  await expect.poll(() => one.messages[3]).toMatchObject({ type: 'snapshot', snapshot: { status: 'paused', version: 2 } });
  await expect.poll(() => two.messages[2]).toEqual(one.messages[3]);
});

test('rejects a WebSocket connection from another origin', async () => {
  const origin = await start();
  const socket = new WebSocket(origin.replace('http:', 'ws:') + '/api/playback/socket', {
    origin: 'http://external.example',
  });
  await expect(new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  })).rejects.toThrow('403');
});
