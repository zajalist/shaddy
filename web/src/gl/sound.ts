// Bass, mids, treble and loudness for the iSound input. Audio is analysed in
// the browser and never recorded or sent anywhere.
export type Sound = [number, number, number, number];

/** A steady stand-in beat, so sound blocks move before the microphone is on. */
export const demoBeat = (t: number): Sound => {
  const bass = Math.exp(-5 * ((t * 2) % 1)), treble = Math.exp(-9 * ((t * 4 + 0.5) % 1)), mids = 0.4 + 0.3 * Math.sin(t * 1.7) * Math.sin(t * 0.6);
  return [bass, mids, treble, 0.5 * bass + 0.3 * mids + 0.2 * treble];
};

export class Mic {
  private ctx = new AudioContext();
  private an = this.ctx.createAnalyser();
  private bins = new Uint8Array(this.an.frequencyBinCount);
  private out: Sound = [0, 0, 0, 0];
  private constructor(private stream: MediaStream) { this.an.smoothingTimeConstant = 0.6; this.ctx.createMediaStreamSource(stream).connect(this.an); }
  static async open(): Promise<Mic> {
    return new Mic(await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }));
  }
  read(): Sound {
    this.an.getByteFrequencyData(this.bins);
    const hz = this.ctx.sampleRate / this.an.fftSize;
    const band = (lo: number, hi: number) => { let s = 0, n = 0; for (let i = Math.floor(lo / hz); i <= hi / hz && i < this.bins.length; i++) { s += this.bins[i]!; n++; } return n ? s / n / 255 : 0; };
    const now: Sound = [band(30, 180), band(300, 2200), band(4000, 11000) * 1.5, band(30, 11000) * 1.4];
    // Rise fast, fall slowly: lights that snap on and fade out.
    this.out = this.out.map((v, i) => { const n = Math.min(1, now[i]!); return n > v ? v + (n - v) * 0.7 : v + (n - v) * 0.12; }) as Sound;
    return this.out;
  }
  close() { this.stream.getTracks().forEach((t) => t.stop()); void this.ctx.close(); }
}
