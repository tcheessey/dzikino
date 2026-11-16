import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';
import { WebSocket, WebSocketServer } from 'ws';
import { isClientMessage, readJson, type PlaybackSnapshot, type ServerMessage } from '@dzikino/playback-contracts';
import type { PlaybackService } from './playback.js';

type Subscription = { screeningId: string; version: number };

export class PlaybackSocket implements OnModuleInit, OnModuleDestroy {
  private readonly server = new WebSocketServer({ noServer: true, clientTracking: false, maxPayload: 4096 });
  private readonly subscriptions = new Map<WebSocket, Subscription>();
  private stopListening?: () => void;

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly playback: PlaybackService,
    private readonly now: () => number,
    private readonly screeningForUrl: (url: string | undefined) => string | undefined,
  ) {}

  onModuleInit() {
    const httpServer: Server = this.adapterHost.httpAdapter.getHttpServer();
    httpServer.on('upgrade', this.upgrade);
    const completionTimer = setInterval(() => {
      const screeningIds = new Set([...this.subscriptions.values()].map(({ screeningId }) => screeningId));
      for (const id of screeningIds) {
        const snapshot = this.playback.snapshot(id);
        if (snapshot) this.publish(snapshot);
      }
    }, 100);
    this.stopListening = () => {
      httpServer.off('upgrade', this.upgrade);
      clearInterval(completionTimer);
    };
  }

  onModuleDestroy() {
    this.stopListening?.();
    for (const client of this.subscriptions.keys()) client.terminate();
    this.subscriptions.clear();
    this.server.close();
  }

  private readonly upgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const screeningId = this.screeningForUrl(request.url);
    if (screeningId === undefined) {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      return;
    }

    const host = request.headers.host;
    if (!host || !/^(?:127\.0\.0\.1|localhost)(?::[0-9]+)?$/.test(host) ||
        request.headers.origin !== `http://${host}`) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }

    const snapshot = this.playback.snapshot(screeningId);
    if (!snapshot) {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      return;
    }

    this.server.handleUpgrade(request, socket, head, client => {
      this.subscriptions.set(client, { screeningId, version: snapshot.version });
      client.on('close', () => this.subscriptions.delete(client));
      client.on('error', () => client.terminate());
      client.on('message', (raw, binary) => {
        const message = binary ? undefined : readJson(raw.toString());
        if (!isClientMessage(message)) {
          this.send(client, { type: 'rejected' });
          return;
        }

        if (message.type === 'ping') {
          this.send(client, { type: 'pong', id: message.id, serverTime: this.now() });
          return;
        }

        const next = this.playback.command(screeningId, message.command);
        if (next) this.publish(next);
        else this.send(client, { type: 'rejected' });
      });
      this.send(client, { type: 'snapshot', snapshot });
    });
  };

  private publish(snapshot: PlaybackSnapshot) {
    for (const [client, subscription] of this.subscriptions) {
      if (snapshot.screeningId === subscription.screeningId && snapshot.version > subscription.version) {
        this.send(client, { type: 'snapshot', snapshot });
        subscription.version = snapshot.version;
      }
    }
  }

  private send(client: WebSocket, message: ServerMessage) {
    if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(message));
  }
}
