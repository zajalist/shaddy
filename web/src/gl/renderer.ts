// A small WebGL2 runner: fullscreen passes, up to four feedback buffers
// (A-D) and four texture channels. Everything happens in the browser.
const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export interface GLError { line: number; msg: string }
export interface Pass { name: string; src: string } // name: 'A'..'D' or 'image'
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
    for (let i = 0; i < 4; i++) { this.chan.push(gl.createTexture()!); this.setChannel(i, builtinTexture(DEFAULT_TEX[i]!)); }
  }

  setChannel(i: number, img: TexImageSource) {
    const gl = this.gl; if (!gl) return;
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
  frame(passes: Pass[], time: number, mouse: [number, number, number, number] = [0, 0, 0, 0]): boolean {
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
      gl.uniform3f(gl.getUniformLocation(p, 'iResolution'), w, h, 1);
      gl.uniform1f(gl.getUniformLocation(p, 'iTime'), time);
      gl.uniform1i(gl.getUniformLocation(p, 'iFrame'), this.frameNo);
      gl.uniform4f(gl.getUniformLocation(p, 'iMouse'), ...mouse);
      for (let i = 0; i < 4; i++) {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.chan[i]!); gl.uniform1i(gl.getUniformLocation(p, 'iChannel' + i), i);
        gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, this.bufs.get(LETTERS[i]!)?.read.tex ?? this.black); gl.uniform1i(gl.getUniformLocation(p, 'iBuffer' + LETTERS[i]), 4 + i);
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
export const BUILTIN_TEX = ['photo', 'noise', 'checker', 'gradient'] as const;
export const DEFAULT_TEX = ['photo', 'noise', 'checker', 'gradient'];
const cache = new Map<string, HTMLCanvasElement>();
export function builtinTexture(name: string): HTMLCanvasElement {
  const hit = cache.get(name); if (hit) return hit;
  const c = document.createElement('canvas'); const g = c.getContext('2d')!;
  if (name === 'noise') {
    c.width = c.height = 256; const d = g.createImageData(256, 256); let s = 12345;
    for (let i = 0; i < d.data.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d.data[i] = i % 4 === 3 ? 255 : s >>> 24; }
    g.putImageData(d, 0, 0);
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

let shared: Renderer | null = null;
/** Render a shader into a 2D canvas (library thumbnails). Buffered shaders get a short warm-up. */
export function renderThumb(passes: Pass[], target: HTMLCanvasElement, time: number): GLError | null {
  if (!shared) { const c = document.createElement('canvas'); c.width = 480; c.height = 270; shared = new Renderer(c); }
  for (const p of passes) { const e = shared.compile(p.src); if (e) return e; }
  const warm = passes.length > 1 ? 45 : 0;
  for (let i = warm; i >= 0; i--) shared.frame(passes, time - i / 30);
  target.getContext('2d')!.drawImage(shared.canvas, 0, 0, target.width, target.height);
  return null;
}
