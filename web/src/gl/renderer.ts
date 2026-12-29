// A tiny WebGL2 fullscreen-shader runner with a program cache.
const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export interface GLError { line: number; msg: string }

export class Renderer {
  gl: WebGL2RenderingContext | null;
  private progs = new Map<string, WebGLProgram | GLError>();
  private tex: WebGLTexture | null = null;
  private vs: WebGLShader | null = null;

  constructor(public canvas: HTMLCanvasElement | OffscreenCanvas) {
    this.gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null;
    const gl = this.gl; if (!gl) return;
    this.vs = gl.createShader(gl.VERTEX_SHADER)!; gl.shaderSource(this.vs, VERT); gl.compileShader(this.vs);
    this.tex = gl.createTexture();
    this.setImage(defaultImage());
  }

  setImage(img: TexImageSource) {
    const gl = this.gl; if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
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
        gl.deleteShader(fs);
      } else {
        const prog = gl.createProgram()!; gl.attachShader(prog, this.vs!); gl.attachShader(prog, fs); gl.linkProgram(prog);
        p = gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : { line: 0, msg: gl.getProgramInfoLog(prog) ?? 'Link failed' };
        gl.deleteShader(fs);
      }
      if (this.progs.size > 40) { for (const [k, v] of this.progs) { if (v instanceof WebGLProgram) gl.deleteProgram(v); this.progs.delete(k); break; } }
      this.progs.set(src, p);
    }
    return p instanceof WebGLProgram ? null : p;
  }

  draw(src: string, time: number, mouse: [number, number, number, number] = [0, 0, 0, 0]): boolean {
    const gl = this.gl; if (!gl || this.compile(src)) return false;
    const p = this.progs.get(src) as WebGLProgram;
    const w = this.canvas.width, h = this.canvas.height;
    gl.viewport(0, 0, w, h); gl.useProgram(p);
    gl.uniform3f(gl.getUniformLocation(p, 'iResolution'), w, h, 1);
    gl.uniform1f(gl.getUniformLocation(p, 'iTime'), time);
    gl.uniform4f(gl.getUniformLocation(p, 'iMouse'), ...mouse);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(gl.getUniformLocation(p, 'iChannel0'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  dispose() { this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.gl = null; }
}

let cached: HTMLCanvasElement | null = null;
/** A built-in test picture, so image blocks show something before you load your own. */
export function defaultImage(): HTMLCanvasElement {
  if (cached) return cached;
  const c = document.createElement('canvas'); c.width = 768; c.height = 432;
  const g = c.getContext('2d')!;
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
  cached = c; return c;
}

let shared: Renderer | null = null;
/** Render one frame of a shader into a 2D canvas (used for library thumbnails). */
export function renderThumb(src: string, target: HTMLCanvasElement, time: number): GLError | null {
  if (!shared) { const c = document.createElement('canvas'); c.width = 480; c.height = 270; shared = new Renderer(c); }
  const err = shared.compile(src); if (err) return err;
  shared.draw(src, time);
  target.getContext('2d')!.drawImage(shared.canvas as HTMLCanvasElement, 0, 0, target.width, target.height);
  return null;
}
