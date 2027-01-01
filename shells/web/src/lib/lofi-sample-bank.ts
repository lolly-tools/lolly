// SPDX-License-Identifier: MPL-2.0
/** A context owns its samples. Retire cold buffers one at a time so editing a
 * long track never forces the next chord to rebuild an entire bank. Playing
 * sources keep their own references until their releases finish. */
export class SampleBank {
  private readonly buffers = new Map<string, AudioBuffer>();
  private bytes = 0;
  private readonly budget: number;
  private readonly limit: number;

  constructor(mib: number, limit: number) {
    this.budget = mib * 1024 * 1024;
    this.limit = limit;
  }

  get(key: string): AudioBuffer | undefined {
    const value = this.buffers.get(key);
    if (value) {
      this.buffers.delete(key);
      this.buffers.set(key, value);
    }
    return value;
  }

  private drop(key: string): void {
    const buffer = this.buffers.get(key);
    if (!buffer) return;
    this.bytes -= buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
    this.buffers.delete(key);
  }

  set(key: string, buffer: AudioBuffer): void {
    this.drop(key);
    const size = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
    if (size > this.budget) return;
    while (this.buffers.size && (this.bytes + size > this.budget || this.buffers.size >= this.limit)) {
      this.drop(this.buffers.keys().next().value!);
    }
    this.buffers.set(key, buffer);
    this.bytes += size;
  }
}

/** A separate budget for each family keeps long ambient beds from evicting short notes. */
export function sampleBank(mib: number, limit: number): (ctx: BaseAudioContext) => SampleBank {
  const banks = new WeakMap<BaseAudioContext, SampleBank>();
  return ctx => {
    let bank = banks.get(ctx);
    if (!bank) { bank = new SampleBank(mib, limit); banks.set(ctx, bank); }
    return bank;
  };
}
