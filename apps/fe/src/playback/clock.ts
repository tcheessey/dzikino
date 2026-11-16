const maxPendingProbes = 8;

export class ServerClock {
  private sequence = 0;
  private readonly pending = new Map<number, number>();
  private samples: { roundTrip: number; offset: number }[] = [];

  probe(sent: number): number {
    const id = this.sequence++;
    this.pending.set(id, sent);
    if (this.pending.size > maxPendingProbes) {
      const oldest = this.pending.keys().next();
      if (!oldest.done) this.pending.delete(oldest.value);
    }
    return id;
  }

  accept(id: number, serverTime: number, received: number): boolean {
    const sent = this.pending.get(id);
    if (sent === undefined) return false;
    this.pending.delete(id);
    const roundTrip = received - sent;
    this.samples.push({ roundTrip, offset: serverTime - (sent + roundTrip / 2) });
    if (this.samples.length > 8) this.samples.shift();
    return true;
  }

  at(localTime: number): number | undefined {
    const quickest = this.samples.reduce<(typeof this.samples)[number] | undefined>(
      (best, sample) => !best || sample.roundTrip <= best.roundTrip ? sample : best,
      undefined,
    );
    return quickest && localTime + quickest.offset;
  }
}
