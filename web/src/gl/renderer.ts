// A small WebGL2 runner: fullscreen passes, up to four feedback buffers
// (A-D) and twelve texture channels. Everything happens in the browser.
const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

import { demoBeat, type Sound } from './sound';

export interface GLError { line: number; msg: string }
export interface Pass { name: string; src: string; colors?: Float32Array } // name: 'A'..'D' or 'image'
import { CHANNELS } from '../lang/stdlib';
interface Target { tex: WebGLTexture; fbo: WebGLFramebuffer }
const LETTERS = ['A', 'B', 'C', 'D'];

export class Renderer {
  gl: WebGL2RenderingContext | null;
  private progs = new Map<string, WebGLProgram | GLError>();
  private chan: WebGLTexture[] = [];
  private bufs = new Map<string, { read: Target; write: Target }>();
  private black: WebGLTexture | null = null;
  private vs: WebGLShader | null = null;
  private key = ''; private frameNo = 0; private float = false;

  constructor(public canvas: HTMLCanvasElement) {
    this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null;
    const gl = this.gl; if (!gl) return;
    this.float = !!gl.getExtension('EXT_color_buffer_float');
    this.vs = gl.createShader(gl.VERTEX_SHADER)!; gl.shaderSource(this.vs, VERT); gl.compileShader(this.vs);
    this.black = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.black);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  }

  setChannel(i: number, img: TexImageSource) {
    const gl = this.gl; if (!gl) return;
    this.chan[i] ??= gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.chan[i]!);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  }

  /** Compile (or fetch from cache). Returns an error, or null when it is fine. */
  compile(src: string): GLError | null {
    const gl = this.gl; if (!gl) return { line: 0, msg: 'WebGL2 is not available in this browser' };
    let p = this.progs.get(src);
    if (!p) {
      const fs = gl.createShader(gl.FRAGMENT_SHADER)!; gl.shaderSource(fs, src); gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(fs) ?? 'Unknown error';
        const m = /ERROR:\s*\d+:(\d+):\s*(.*)/.exec(log);
        p = { line: m ? +m[1]! : 0, msg: m ? m[2]! : log };
      } else {
        const prog = gl.createProgram()!; gl.attachShader(prog, this.vs!); gl.attachShader(prog, fs); gl.linkProgram(prog);
        p = gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : { line: 0, msg: gl.getProgramInfoLog(prog) ?? 'Link failed' };
      }
      gl.deleteShader(fs);
      if (this.progs.size > 60) { for (const [k, v] of this.progs) { if (v instanceof WebGLProgram) gl.deleteProgram(v); this.progs.delete(k); break; } }
      this.progs.set(src, p);
    }
    return p instanceof WebGLProgram ? null : p;
  }

  private target(w: number, h: number): Target {
    const gl = this.gl!; const tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, tex);
    if (this.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo };
  }

  /** Draw one frame: buffers A-D in order (each can read every buffer, itself from the last frame), then the image. */
  frame(passes: Pass[], time: number, mouse: [number, number, number, number] = [0, 0, 0, 0], sound: Sound = demoBeat(time)): boolean {
    const gl = this.gl; if (!gl) return false;
    const w = this.canvas.width, h = this.canvas.height;
    const key = `${w}x${h}|` + passes.map((p) => p.name + p.src.length + ':' + p.src).join('|');
    if (key !== this.key) {
      this.key = key; this.frameNo = 0;
      for (const b of this.bufs.values()) for (const t of [b.read, b.write]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
      this.bufs.clear();
      for (const p of passes) if (p.name !== 'image') this.bufs.set(p.name, { read: this.target(w, h), write: this.target(w, h) });
    }
    let ok = true;
    for (const pass of passes) {
      if (this.compile(pass.src)) { if (pass.name === 'image') ok = false; continue; }
      const p = this.progs.get(pass.src) as WebGLProgram;
      const buf = this.bufs.get(pass.name);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buf ? buf.write.fbo : null);
      gl.viewport(0, 0, w, h); gl.useProgram(p);
      if (pass.colors) gl.uniform3fv(gl.getUniformLocation(p, 'shaddyLiveRGB[0]'), pass.colors);
      gl.uniform3f(gl.getUniformLocation(p, 'iResolution'), w, h, 1);
      gl.uniform1f(gl.getUniformLocation(p, 'iTime'), time);
      gl.uniform1i(gl.getUniformLocation(p, 'iFrame'), this.frameNo);
      gl.uniform4f(gl.getUniformLocation(p, 'iMouse'), ...mouse);
      gl.uniform4f(gl.getUniformLocation(p, 'iSound'), ...sound);
      for (let i = 0; i < CHANNELS.length; i++) {
        const loc = gl.getUniformLocation(p, CHANNELS[i]!);
        if (!loc) continue;
        gl.activeTexture(gl.TEXTURE0 + i);
        if (!this.chan[i]) this.setChannel(i, builtinTexture(DEFAULT_TEX[i]!));
        gl.bindTexture(gl.TEXTURE_2D, this.chan[i]!); gl.uniform1i(loc, i);
      }
      for (let i = 0; i < 4; i++) {
        const unit = CHANNELS.length + i;
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, this.bufs.get(LETTERS[i]!)?.read.tex ?? this.black); gl.uniform1i(gl.getUniformLocation(p, 'iBuffer' + LETTERS[i]), unit);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (buf) { const t = buf.read; buf.read = buf.write; buf.write = t; }
    }
    this.frameNo++;
    return ok;
  }

  dispose() { this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.gl = null; }
}

// ---- built-in textures ----------------------------------------------------
export const BUILTIN_TEX = ['photo', 'figure', 'head', 'eye', 'noise', 'checker', 'gradient'] as const;
export const DEFAULT_TEX = CHANNELS.map((_, i) => ['photo', 'noise', 'checker', 'gradient'][i] ?? 'checker');
const cache = new Map<string, HTMLCanvasElement>();
export function builtinTexture(name: string): HTMLCanvasElement {
  const hit = cache.get(name); if (hit) return hit;
  const c = document.createElement('canvas'); const g = c.getContext('2d')!;
  if (name === 'noise') {
    c.width = c.height = 256; const d = g.createImageData(256, 256); let s = 12345;
    for (let i = 0; i < d.data.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d.data[i] = i % 4 === 3 ? 255 : s >>> 24; }
    g.putImageData(d, 0, 0);
  } else if (name === 'figure') {
    c.width = 768; c.height = 432; g.fillStyle = '#000'; g.fillRect(0, 0, 768, 432);
    g.translate(384, 0); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.ellipse(0, 122, 14, 18, 0, 0, 7); g.fill(); g.fillRect(-7, 134, 14, 16);
    g.beginPath(); g.moveTo(-9, 144); g.quadraticCurveTo(-36, 148, -37, 168); g.quadraticCurveTo(-25, 200, -24, 230); g.quadraticCurveTo(-28, 246, -26, 258); g.lineTo(26, 258); g.quadraticCurveTo(28, 246, 24, 230); g.quadraticCurveTo(25, 200, 37, 168); g.quadraticCurveTo(36, 148, 9, 144); g.fill();
    for (const m of [-1, 1]) {
      const limb = (w: number, pts: number[][]) => { g.lineWidth = w; g.beginPath(); g.moveTo(m * pts[0]![0]!, pts[0]![1]!); pts.slice(1).forEach((q) => g.lineTo(m * q[0]!, q[1]!)); g.stroke(); };
      limb(13, [[32, 164], [40, 205]]); limb(10, [[40, 205], [48, 244]]); limb(8, [[48, 244], [50, 258]]);
      limb(22, [[14, 256], [14, 305]]); limb(15, [[14, 305], [14, 362]]); limb(10, [[14, 366], [19, 372]]);
    }
  } else if (name === 'head') {
    c.width = 768; c.height = 432; g.fillStyle = '#000'; g.fillRect(0, 0, 768, 432); g.fillStyle = '#fff'; g.beginPath();
    g.moveTo(250, 432); g.bezierCurveTo(258, 372, 300, 352, 330, 330); g.bezierCurveTo(346, 312, 342, 288, 334, 268);
    g.bezierCurveTo(300, 236, 288, 190, 298, 140); g.bezierCurveTo(312, 66, 384, 38, 440, 54); g.bezierCurveTo(490, 68, 508, 112, 504, 152);
    g.bezierCurveTo(503, 164, 508, 172, 516, 190); g.bezierCurveTo(522, 202, 512, 206, 506, 208); g.bezierCurveTo(508, 218, 510, 222, 506, 228); g.bezierCurveTo(510, 236, 506, 240, 502, 244);
    g.bezierCurveTo(506, 268, 496, 276, 470, 274); g.bezierCurveTo(446, 272, 436, 290, 436, 312); g.bezierCurveTo(440, 344, 486, 352, 504, 380); g.bezierCurveTo(516, 402, 518, 420, 520, 432); g.fill();
  } else if (name === 'eye') {
    c.width = 768; c.height = 432;
    const skin = g.createRadialGradient(384, 216, 60, 384, 216, 430); skin.addColorStop(0, '#8a7468'); skin.addColorStop(1, '#1c1512'); g.fillStyle = skin; g.fillRect(0, 0, 768, 432);
    const lid = () => { g.beginPath(); g.moveTo(130, 236); g.quadraticCurveTo(360, 40, 640, 214); g.quadraticCurveTo(400, 356, 130, 236); g.closePath(); };
    g.save(); lid(); g.clip(); g.fillStyle = '#d9d2cc'; g.fillRect(0, 0, 768, 432);
    const ir = g.createRadialGradient(390, 200, 30, 390, 200, 98); ir.addColorStop(0, '#3a2a1c'); ir.addColorStop(0.5, '#9a7a4e'); ir.addColorStop(1, '#241a14'); g.fillStyle = ir; g.beginPath(); g.arc(390, 200, 98, 0, 7); g.fill();
    for (let i = 0; i < 180; i++) { const a = (i / 180) * 6.2832; g.strokeStyle = `rgba(255,225,170,${0.1 + 0.35 * ((i * 73) % 17) / 17})`; g.lineWidth = 1; g.beginPath(); g.moveTo(390 + 42 * Math.cos(a), 200 + 42 * Math.sin(a)); g.lineTo(390 + (70 + (i * 37) % 26) * Math.cos(a + 0.03), 200 + (70 + (i * 37) % 26) * Math.sin(a + 0.03)); g.stroke(); }
    g.fillStyle = '#050404'; g.beginPath(); g.arc(390, 200, 40, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(418, 172, 14, 10, 0.4, 0, 7); g.fill();
    const sh = g.createLinearGradient(0, 110, 0, 210); sh.addColorStop(0, 'rgba(0,0,0,.75)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(0, 0, 768, 432); g.restore();
    g.strokeStyle = '#120b08'; g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.moveTo(130, 236); g.quadraticCurveTo(360, 40, 640, 214); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(640, 214); g.quadraticCurveTo(400, 356, 130, 236); g.stroke();
    for (let i = 0; i < 64; i++) { const t = 0.04 + (i / 64) * 0.93, u = 1 - t; const x = u * u * 130 + 2 * u * t * 360 + t * t * 640, y = u * u * 236 + 2 * u * t * 40 + t * t * 214; const l = 34 + (i * 29) % 26, d = (t - 0.55) * 1.7; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d * l * 0.3, y - l * 0.7, x + d * l * 1.3, y - l); g.stroke(); }
  } else if (name === 'checker') {
    c.width = c.height = 256;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#e8e8e8' : '#202020'; g.fillRect(x * 32, y * 32, 32, 32); }
  } else if (name === 'gradient') {
    c.width = c.height = 256; const gr = g.createLinearGradient(0, 0, 256, 256);
    ['#12002b', '#7a1230', '#e5484d', '#ffb224', '#fff3c4'].forEach((col, i) => gr.addColorStop(i / 4, col));
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  } else {
    c.width = 768; c.height = 432;
    const sky = g.createLinearGradient(0, 0, 0, 432);
    sky.addColorStop(0, '#16224a'); sky.addColorStop(0.55, '#d9644a'); sky.addColorStop(0.75, '#f6c46a');
    g.fillStyle = sky; g.fillRect(0, 0, 768, 432);
    g.fillStyle = '#fff2c4'; g.beginPath(); g.arc(520, 250, 46, 0, 7); g.fill();
    const hill = (y: number, a: number, f: number, col: string) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 432);
      for (let x = 0; x <= 768; x += 8) g.lineTo(x, y + a * Math.sin(x * f) + a * 0.5 * Math.sin(x * f * 2.7 + 1));
      g.lineTo(768, 432); g.fill();
    };
    hill(300, 26, 0.008, '#5b3a6b'); hill(340, 20, 0.013, '#33254f'); hill(385, 14, 0.02, '#151226');
    g.fillStyle = '#151226';
    for (let i = 0; i < 9; i++) { const x = 60 + i * 85; g.beginPath(); g.moveTo(x, 395); g.lineTo(x + 14, 330 - (i % 3) * 14); g.lineTo(x + 28, 395); g.fill(); }
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) g.fillRect((i * 197) % 768, (i * 89) % 170, 2, 2);
  }
  cache.set(name, c); return c;
}

export type Media = HTMLImageElement | HTMLVideoElement;
const covers = new WeakMap<Media, HTMLCanvasElement>();
/** Crop a picture or video frame to 16:9, so nothing you import gets stretched. */
export function cover(m: Media): HTMLCanvasElement | null {
  const w = m instanceof HTMLVideoElement ? m.videoWidth : m.naturalWidth, h = m instanceof HTMLVideoElement ? m.videoHeight : m.naturalHeight;
  if (!w || !h) return null;
  let c = covers.get(m); if (!c) { c = document.createElement('canvas'); c.width = 1280; c.height = 720; covers.set(m, c); }
  const k = Math.max(1280 / w, 720 / h);
  c.getContext('2d')!.drawImage(m, (1280 - w * k) / 2, (720 - h * k) / 2, w * k, h * k);
  return c;
}

let shared: Renderer | null = null;
const sharedTex = [...DEFAULT_TEX];
/** Render a shader into a 2D canvas (library thumbnails). Buffered shaders get a short warm-up. */
export function renderThumb(passes: Pass[], target: HTMLCanvasElement, time: number, tex: string[] = DEFAULT_TEX): GLError | null {
  if (!shared) { const c = document.createElement('canvas'); c.width = 480; c.height = 270; shared = new Renderer(c); }
  DEFAULT_TEX.forEach((fallback, i) => { const t = tex[i] ?? fallback; const name = (BUILTIN_TEX as readonly string[]).includes(t) ? t : DEFAULT_TEX[i]!; if (sharedTex[i] !== name) { shared!.setChannel(i, builtinTexture(name)); sharedTex[i] = name; } });
  for (const p of passes) { const e = shared.compile(p.src); if (e) return e; }
  const warm = passes.length > 1 ? 45 : 0;
  for (let i = warm; i >= 0; i--) shared.frame(passes, time - i / 30);
  target.getContext('2d')!.drawImage(shared.canvas, 0, 0, target.width, target.height);
  return null;
}
