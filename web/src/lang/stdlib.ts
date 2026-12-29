// The block library. Every block is a plain GLSL function; the palette entry
// (label, defaults, slider ranges) is metadata around it. HLSL versions are
// produced by running these same functions through the compiler.
import { parse, fns, type Fn } from './lang';

export interface ArgMeta { name: string; type: string; def: string; min?: number; max?: number; color?: boolean }
export interface Block {
  name: string; label: string; cat: string; doc: string;
  type: string; args: ArgMeta[]; varName: string;
  tpl?: string; // expression template for blocks that are not library functions
  src?: string; fn?: Fn;
}

const RAW: [cat: string, label: string, spec: string, src: string, doc: string][] = [
  // -- hidden helpers
  ['', '', '', `float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`, ''],

  // -- Start
  ['Start', 'Screen position', 'fragCoord=fragCoord', `vec2 screenUV(vec2 fragCoord) { return (fragCoord - 0.5 * iResolution.xy) / iResolution.y; }`, 'Where this pixel is. The middle of the screen is (0, 0).'],
  ['Start', 'Picture position', 'fragCoord=fragCoord', `vec2 imageUV(vec2 fragCoord) { return fragCoord / iResolution.xy; }`, 'Where this pixel is on the picture, from 0 to 1.'],

  // -- Move (2D space)
  ['Move', 'Slide', 'p=uv offset=vec2(0.2,0.0)', `vec2 slide(vec2 p, vec2 offset) { return p - offset; }`, 'Moves everything drawn after it.'],
  ['Move', 'Spin', 'p=uv angle=0.5:-3.14:3.14', `vec2 rotate(vec2 p, float angle) { float c = cos(angle); float s = sin(angle); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }`, 'Turns the space around the middle.'],
  ['Move', 'Zoom', 'p=uv amount=2.0:0.1:10', `vec2 zoom(vec2 p, float amount) { return p / amount; }`, 'Makes things bigger or smaller.'],
  ['Move', 'Tile', 'p=uv count=4.0:1:20', `vec2 tile(vec2 p, float count) { return fract(p * count) - 0.5; }`, 'Repeats the space in a grid.'],
  ['Move', 'Swirl', 'p=uv amount=3.0:-10:10', `vec2 swirl(vec2 p, float amount) { return rotate(p, amount * length(p)); }`, 'Twists the space more the further out you go.'],
  ['Move', 'Ripple', 'p=uv amount=0.03:0:0.3 waves=12.0:1:40 t=iTime', `vec2 ripple(vec2 p, float amount, float waves, float t) { return p + amount * sin(waves * p.yx + t); }`, 'Wobbles the space like water.'],
  ['Move', 'Kaleidoscope', 'p=uv slices=6.0:2:16', `vec2 kaleidoscope(vec2 p, float slices) { float s = 6.28318 / slices; float a = abs(mod(atan(p.y, p.x), s) - 0.5 * s); return length(p) * vec2(cos(a), sin(a)); }`, 'Mirrors the space into slices.'],
  ['Move', 'Fisheye', 'p=uv amount=0.5:-1:2', `vec2 fisheye(vec2 p, float amount) { return p * (1.0 + amount * dot(p, p)); }`, 'Bends the space like a wide lens.'],

  // -- Shape (2D, 1 inside / 0 outside)
  ['Shape', 'Circle', 'p=uv radius=0.25:0:1', `float circle(vec2 p, float radius) { return 1.0 - smoothstep(radius - 0.004, radius + 0.004, length(p)); }`, 'A filled circle.'],
  ['Shape', 'Ring', 'p=uv radius=0.25:0:1 width=0.02:0:0.3', `float ring(vec2 p, float radius, float width) { return 1.0 - smoothstep(width, width + 0.006, abs(length(p) - radius)); }`, 'A circle outline.'],
  ['Shape', 'Box', 'p=uv size=vec2(0.25,0.15)', `float box(vec2 p, vec2 size) { vec2 d = abs(p) - size; return 1.0 - smoothstep(0.0, 0.006, max(d.x, d.y)); }`, 'A filled rectangle.'],
  ['Shape', 'Star', 'p=uv radius=0.3:0:1 points=5.0:3:12', `float star(vec2 p, float radius, float points) { float k = 0.5 + 0.5 * cos(atan(p.x, p.y) * points); return 1.0 - smoothstep(0.0, 0.006, length(p) - radius * mix(0.45, 1.0, k)); }`, 'A star with any number of points.'],
  ['Shape', 'Segment', 'p=uv a=vec2(-0.3,0.0) b=vec2(0.3,0.0) width=0.01:0:0.2', `float segment(vec2 p, vec2 a, vec2 b, float width) { vec2 pa = p - a; vec2 ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return 1.0 - smoothstep(width, width + 0.006, length(pa - ba * h)); }`, 'A line between two points.'],
  ['Shape', 'Distance', 'p=uv', `float distanceTo(vec2 p) { return length(p); }`, 'How far this pixel is from the middle.'],

  // -- Pattern
  ['Pattern', 'Noise', 'p=uv scale=6.0:0.5:40', `float smoothNoise(vec2 p, float scale) { vec2 x = p * scale; vec2 i = floor(x); vec2 f = fract(x); vec2 u = f * f * (3.0 - 2.0 * f); float a = hash(i); float b = hash(i + vec2(1.0, 0.0)); float c = hash(i + vec2(0.0, 1.0)); float d = hash(i + vec2(1.0, 1.0)); return mix(mix(a, b, u.x), mix(c, d, u.x), u.y); }`, 'Soft random blobs.'],
  ['Pattern', 'Clouds', 'p=uv scale=3.0:0.5:20', `float fbm(vec2 p, float scale) { float v = 0.0; float a = 0.5; float s = scale; for (int i = 0; i < 5; i++) { v += a * smoothNoise(p + float(i) * 7.3, s); s *= 2.02; a *= 0.5; } return v; }`, 'Layered noise that looks like clouds or smoke.'],
  ['Pattern', 'Cells', 'p=uv scale=6.0:1:30', `float cells(vec2 p, float scale) { vec2 x = p * scale; vec2 i = floor(x); vec2 f = fract(x); float d = 1.0; for (int y = -1; y <= 1; y++) { for (int k = -1; k <= 1; k++) { vec2 g = vec2(float(k), float(y)); vec2 o = vec2(hash(i + g), hash(i + g + 31.7)); d = min(d, length(g + o - f)); } } return d; }`, 'A pattern of cells, like cracked mud or bubbles.'],
  ['Pattern', 'Stripes', 'p=uv count=10.0:1:60', `float stripes(vec2 p, float count) { return 0.5 + 0.5 * sin(p.x * count * 6.28318); }`, 'Soft stripes.'],
  ['Pattern', 'Checker', 'p=uv count=8.0:1:40', `float checker(vec2 p, float count) { vec2 c = floor(p * count); return mod(c.x + c.y, 2.0); }`, 'A checkerboard.'],

  // -- Light (2D light effects)
  ['Light', 'Glow', 'p=uv size=0.05:0:0.5', `float glow(vec2 p, float size) { return size / max(length(p), 0.0001); }`, 'A bright point of light that fades out slowly.'],
  ['Light', 'Soft glow', 'p=uv size=0.3:0:2', `float softGlow(vec2 p, float size) { return exp(-dot(p, p) / max(size * size, 0.000001)); }`, 'A soft round light with a clear edge.'],
  ['Light', 'Light rays', 'p=uv count=12.0:2:40 sharp=2.0:0.5:8 t=iTime', `float lightRays(vec2 p, float count, float sharp, float t) { float a = atan(p.y, p.x); float n = floor(count + 0.5); float r = 0.5 + 0.5 * sin(a * n + t) * sin(a * floor(n * 0.37 + 0.5) - t * 0.6); return pow(max(r, 0.0), sharp) / (1.0 + 4.0 * length(p)); }`, 'Rays shining out from the middle.'],
  ['Light', 'Neon ring', 'p=uv radius=0.3:0:1 size=0.006:0:0.05', `float neonRing(vec2 p, float radius, float size) { return size / max(abs(length(p) - radius), 0.0001); }`, 'A glowing neon circle.'],
  ['Light', 'Neon line', 'p=uv a=vec2(-0.3,0.0) b=vec2(0.3,0.0) size=0.006:0:0.05', `float neonLine(vec2 p, vec2 a, vec2 b, float size) { vec2 pa = p - a; vec2 ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return size / max(length(pa - ba * h), 0.0001); }`, 'A glowing neon tube between two points.'],
  ['Light', 'Lens flare', 'p=uv lightPos=vec2(0.3,0.2)', `float flare(vec2 p, vec2 lightPos) { vec2 d = p - lightPos; float core = 0.02 / max(length(d), 0.0001); float streak = 0.004 / max(abs(d.y), 0.0005) * exp(-abs(d.x) * 3.0); float ghost = softGlow(p + lightPos * 0.6, 0.08) * 0.4 + softGlow(p + lightPos * 1.4, 0.15) * 0.2; return core + streak + ghost; }`, 'A camera lens flare: a bright core, a streak and ghosts.'],
  ['Light', 'Caustics', 'p=uv scale=4.0:1:12 t=iTime', `float caustics(vec2 p, float scale, float t) { vec2 q = p * scale; float c = 0.0; for (int i = 0; i < 4; i++) { float f = float(i) + 1.0; q += 0.35 * vec2(sin(q.y * 1.7 + t * 0.6 + f), cos(q.x * 1.9 - t * 0.5 + f * 1.3)); c += 1.0 / max(length(vec2(sin(q.x * 3.0), cos(q.y * 3.0))), 0.08); } return pow(c / 14.0, 2.5); }`, 'Dancing light at the bottom of a pool.'],
  ['Light', 'Aurora', 'p=uv t=iTime', `float aurora(vec2 p, float t) { float n = fbm(vec2(p.x * 2.0 + t * 0.1, t * 0.15), 1.0); float band = exp(-pow((p.y - 0.1 - 0.5 * (n - 0.5)) * 5.0, 2.0)); float streaks = 0.6 + 0.4 * sin(p.x * 40.0 + fbm(p, 6.0) * 12.0); return band * streaks; }`, 'Northern lights.'],
  ['Light', 'Sparkles', 'p=uv count=12.0:2:40 t=iTime', `float sparkles(vec2 p, float count, float t) { vec2 g = floor(p * count); vec2 f = fract(p * count) - 0.5; float h = hash(g); vec2 o = 0.6 * (vec2(hash(g + 1.3), hash(g + 7.1)) - 0.5); float twinkle = 0.5 + 0.5 * sin(t * (2.0 + 6.0 * h) + h * 40.0); return step(0.6, h) * twinkle * pow(0.04 / max(length(f - o), 0.04), 2.0); }`, 'Twinkling stars.'],
  ['Light', 'Pulse', 't=iTime speed=2.0:0:20', `float pulse(float t, float speed) { return 0.5 + 0.5 * sin(t * speed); }`, 'Goes smoothly up and down between 0 and 1.'],
  ['Light', 'Flicker', 't=iTime amount=0.3:0:1', `float flicker(float t, float amount) { return 1.0 - amount * hash(vec2(floor(t * 24.0), 3.0)); }`, 'A jittery brightness, like a candle or a bad bulb.'],

  // -- Color
  ['Color', 'Tint', 'amount=shape color=#vec3(1.0,0.6,0.2)', `vec3 tint(float amount, vec3 color) { return amount * color; }`, 'Turns brightness into a colour.'],
  ['Color', 'Rainbow', 't=0.0:0:1', `vec3 rainbow(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }`, 'A colour from the rainbow wheel.'],
  ['Color', 'Gradient', 't=0.5:0:1 from=#vec3(0.05,0.1,0.4) to=#vec3(1.0,0.5,0.2)', `vec3 gradient(float t, vec3 from, vec3 to) { return mix(from, to, clamp(t, 0.0, 1.0)); }`, 'Blends between two colours.'],
  ['Color', 'Heat', 't=0.5:0:1', `vec3 heat(float t) { return vec3(smoothstep(0.0, 0.4, t), smoothstep(0.25, 0.8, t), smoothstep(0.6, 1.0, t)); }`, 'Black to red to yellow to white, like fire.'],
  ['Color', 'Add light', 'a=col b=col', `vec3 addLight(vec3 a, vec3 b) { return a + b; }`, 'Adds two lights together.'],
  ['Color', 'Screen blend', 'a=col b=col', `vec3 screenBlend(vec3 a, vec3 b) { return 1.0 - (1.0 - clamp(a, 0.0, 1.0)) * (1.0 - clamp(b, 0.0, 1.0)); }`, 'Combines two pictures so bright parts stay bright.'],
  ['Color', 'Hue shift', 'c=col angle=1.0:-3.14:3.14', `vec3 hueShift(vec3 c, float angle) { vec3 k = vec3(0.57735); float ca = cos(angle); return c * ca + cross(k, c) * sin(angle) + k * dot(k, c) * (1.0 - ca); }`, 'Spins every colour around the colour wheel.'],
  ['Color', 'Saturation', 'c=col amount=1.5:0:3', `vec3 saturation(vec3 c, float amount) { return mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, amount); }`, 'More or less colourful.'],
  ['Color', 'Contrast', 'c=col amount=1.3:0:3', `vec3 contrast(vec3 c, float amount) { return (c - 0.5) * amount + 0.5; }`, 'Pushes darks darker and lights lighter.'],
  ['Color', 'Brightness', 'c=col amount=1.2:0:4', `vec3 brightness(vec3 c, float amount) { return c * amount; }`, 'Brighter or darker.'],
  ['Color', 'Grayscale', 'c=col', `vec3 grayscale(vec3 c) { return vec3(dot(c, vec3(0.299, 0.587, 0.114))); }`, 'Removes the colour.'],
  ['Color', 'Invert', 'c=col', `vec3 invert(vec3 c) { return 1.0 - c; }`, 'Swaps light and dark.'],
  ['Color', 'Posterize', 'c=col levels=4.0:2:16', `vec3 posterize(vec3 c, float levels) { return floor(c * levels) / levels; }`, 'Uses only a few flat colours.'],
  ['Color', 'Threshold', 'c=col cut=0.5:0:1', `vec3 threshold(vec3 c, float cut) { return vec3(step(cut, dot(c, vec3(0.299, 0.587, 0.114)))); }`, 'Pure black or pure white.'],
  ['Color', 'Duotone', 'c=col dark=#vec3(0.1,0.0,0.3) light=#vec3(1.0,0.8,0.4)', `vec3 duotone(vec3 c, vec3 dark, vec3 light) { return mix(dark, light, dot(c, vec3(0.299, 0.587, 0.114))); }`, 'Recolours a picture with two colours.'],
  ['Color', 'Tone map', 'c=col', `vec3 tonemap(vec3 c) { return c / (1.0 + c); }`, 'Tames very bright light so it does not blow out to white.'],
  ['Color', 'Vignette', 'c=col fragCoord=fragCoord amount=1.0:0:3', `vec3 vignette(vec3 c, vec2 fragCoord, float amount) { vec2 q = fragCoord / iResolution.xy - 0.5; return c * (1.0 - amount * dot(q, q)); }`, 'Darkens the corners.'],
  ['Color', 'Film grain', 'c=col fragCoord=fragCoord amount=0.08:0:0.5 t=iTime', `vec3 grain(vec3 c, vec2 fragCoord, float amount, float t) { return c + amount * (hash(fragCoord + fract(t) * 100.0) - 0.5); }`, 'Adds film noise.'],
  ['Color', 'Scanlines', 'c=col fragCoord=fragCoord amount=0.3:0:1', `vec3 scanlines(vec3 c, vec2 fragCoord, float amount) { return c * (1.0 - amount * (0.5 + 0.5 * sin(fragCoord.y * 3.14159))); }`, 'Old TV lines.'],

  // -- Picture (image processing on iChannel0)
  ['Picture', 'Picture', 'uv=uv', `vec3 image(vec2 uv) { return texture(iChannel0, uv).rgb; }`, 'Reads the picture at a position.'],
  ['Picture', 'Blur', 'uv=uv radius=6.0:0:40', `vec3 blur(vec2 uv, float radius) { vec3 s = vec3(0.0); for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 24.0) * radius; s += image(uv + r * vec2(cos(a), sin(a)) / iResolution.xy); } return s / 24.0; }`, 'A blurry picture. Radius is in pixels.'],
  ['Picture', 'Bloom', 'uv=uv radius=16.0:0:60 cut=0.6:0:1', `vec3 bloom(vec2 uv, float radius, float cut) { vec3 s = vec3(0.0); for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 24.0) * radius; s += max(image(uv + r * vec2(cos(a), sin(a)) / iResolution.xy) - cut, 0.0); } return s / 24.0; }`, 'Only the bright parts, blurred. Add it back for a dreamy glow.'],
  ['Picture', 'Edges', 'uv=uv strength=3.0:0:10', `vec3 edges(vec2 uv, float strength) { vec2 px = 1.0 / iResolution.xy; float l = dot(image(uv - vec2(px.x, 0.0)), vec3(0.333)); float r = dot(image(uv + vec2(px.x, 0.0)), vec3(0.333)); float d = dot(image(uv - vec2(0.0, px.y)), vec3(0.333)); float u = dot(image(uv + vec2(0.0, px.y)), vec3(0.333)); return vec3(clamp(length(vec2(r - l, u - d)) * strength, 0.0, 1.0)); }`, 'Finds the outlines in the picture.'],
  ['Picture', 'Sharpen', 'uv=uv amount=1.0:0:4', `vec3 sharpen(vec2 uv, float amount) { vec2 px = 1.0 / iResolution.xy; vec3 c = image(uv); vec3 n = image(uv + vec2(px.x, 0.0)) + image(uv - vec2(px.x, 0.0)) + image(uv + vec2(0.0, px.y)) + image(uv - vec2(0.0, px.y)); return c + amount * (4.0 * c - n); }`, 'Makes details crisper.'],
  ['Picture', 'Color split', 'uv=uv amount=0.02:0:0.2', `vec3 colorSplit(vec2 uv, float amount) { vec2 d = (uv - 0.5) * amount; return vec3(image(uv + d).r, image(uv).g, image(uv - d).b); }`, 'Pulls red and blue apart, like a cheap lens.'],
  ['Picture', 'Pixelate', 'uv=uv count=60.0:4:300', `vec2 pixelate(vec2 uv, float count) { return (floor(uv * count) + 0.5) / count; }`, 'Big chunky pixels. Use it before Picture.'],
  ['Picture', 'Lens warp', 'uv=uv amount=0.4:-1:2', `vec2 lensWarp(vec2 uv, float amount) { vec2 q = uv - 0.5; return 0.5 + q * (1.0 + amount * dot(q, q)); }`, 'Bulges or pinches the picture.'],
  ['Picture', 'Wobble', 'uv=uv amount=0.01:0:0.1 waves=20.0:1:80 t=iTime', `vec2 wobble(vec2 uv, float amount, float waves, float t) { return uv + amount * vec2(sin(uv.y * waves + t), cos(uv.x * waves + t)); }`, 'Wavy picture, like heat haze.'],

  ['Picture', 'Sample texture', 'tex=iChannel1 uv=uv', `vec3 sampleTex(sampler2D tex, vec2 uv) { return texture(tex, uv).rgb; }`, 'Reads any texture you imported, at a position from 0 to 1.'],
  ['Picture', 'Texture on screen', 'tex=iChannel1 p=uv scale=1.0:0.1:10', `vec3 screenTex(sampler2D tex, vec2 p, float scale) { return texture(tex, p * scale + 0.5).rgb; }`, 'Wraps a texture across the screen, repeating.'],

  // -- Buffer (extra render passes and feedback)
  ['Buffer', 'Read buffer', 'buf=iBufferA fragCoord=fragCoord', `vec3 readBuffer(sampler2D buf, vec2 fragCoord) { return texture(buf, fragCoord / iResolution.xy).rgb; }`, 'Reads what a buffer drew at this pixel. A buffer reading itself sees the previous frame.'],
  ['Buffer', 'Read buffer at', 'buf=iBufferA uv=uv', `vec3 readBufferAt(sampler2D buf, vec2 uv) { return texture(buf, uv).rgb; }`, 'Reads a buffer at any position from 0 to 1.'],
  ['Buffer', 'Trail', 'buf=iBufferA fragCoord=fragCoord fresh=col fade=0.96:0.5:1', `vec3 trail(sampler2D buf, vec2 fragCoord, vec3 fresh, float fade) { return max(fresh, readBuffer(buf, fragCoord) * fade); }`, 'Keeps a fading copy of the last frame, so moving lights leave trails.'],
  ['Buffer', 'Smear', 'buf=iBufferA fragCoord=fragCoord drift=vec2(0.0,1.0) fade=0.98:0.5:1', `vec3 smear(sampler2D buf, vec2 fragCoord, vec2 drift, float fade) { return readBuffer(buf, fragCoord - drift) * fade; }`, 'The last frame, pushed along a direction in pixels. Makes smoke and streaks.'],
  ['Buffer', 'Blur buffer', 'buf=iBufferA fragCoord=fragCoord radius=4.0:0:30', `vec3 blurBuffer(sampler2D buf, vec2 fragCoord, float radius) { vec3 s = vec3(0.0); for (int i = 0; i < 16; i++) { float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 16.0) * radius; s += readBuffer(buf, fragCoord + r * vec2(cos(a), sin(a))); } return s / 16.0; }`, 'A soft copy of a buffer. Radius is in pixels.'],

  // -- 3D shape (distance functions)
  ['3D shape', 'Sphere', 'p=p radius=1.0:0:4', `float sdSphere(vec3 p, float radius) { return length(p) - radius; }`, 'A ball.'],
  ['3D shape', 'Box', 'p=p size=vec3(0.7,0.7,0.7)', `float sdBox(vec3 p, vec3 size) { vec3 q = abs(p) - size; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }`, 'A box.'],
  ['3D shape', 'Donut', 'p=p radius=1.0:0:4 thickness=0.3:0:2', `float sdTorus(vec3 p, float radius, float thickness) { vec2 q = vec2(length(p.xz) - radius, p.y); return length(q) - thickness; }`, 'A ring.'],
  ['3D shape', 'Capsule', 'p=p height=0.6:0:3 radius=0.3:0:2', `float sdCapsule(vec3 p, float height, float radius) { vec3 q = p; q.y -= clamp(q.y, -height, height); return length(q) - radius; }`, 'A pill.'],
  ['3D shape', 'Floor', 'p=p height=-1.0:-5:5', `float sdFloor(vec3 p, float height) { return p.y - height; }`, 'A flat ground.'],
  ['3D shape', 'Join', 'a=d b=d', `float join(float a, float b) { return min(a, b); }`, 'Both shapes together.'],
  ['3D shape', 'Melt together', 'a=d b=d soft=0.4:0.01:2', `float melt(float a, float b, float soft) { float h = clamp(0.5 + 0.5 * (b - a) / soft, 0.0, 1.0); return mix(b, a, h) - soft * h * (1.0 - h); }`, 'Both shapes, blended like clay.'],
  ['3D shape', 'Carve', 'a=d b=d', `float carve(float a, float b) { return max(a, -b); }`, 'Cuts the second shape out of the first.'],
  ['3D shape', 'Overlap', 'a=d b=d', `float overlap(float a, float b) { return max(a, b); }`, 'Only where both shapes are.'],
  ['3D shape', 'Hollow', 'd=d thickness=0.05:0:1', `float hollow(float d, float thickness) { return abs(d) - thickness; }`, 'Turns a solid into a shell.'],
  ['3D shape', 'Bumps', 'd=d p=p amount=0.1:0:1 size=4.0:0.5:20', `float bumps(float d, vec3 p, float amount, float size) { return d + amount * sin(size * p.x) * sin(size * p.y) * sin(size * p.z); }`, 'Makes the surface bumpy.'],

  // -- 3D space
  ['3D space', 'Move', 'p=p offset=vec3(0.0,0.5,0.0)', `vec3 move(vec3 p, vec3 offset) { return p - offset; }`, 'Moves the shapes made after it.'],
  ['3D space', 'Repeat', 'p=p spacing=4.0:0.5:20', `vec3 repeat(vec3 p, float spacing) { return mod(p + 0.5 * spacing, spacing) - 0.5 * spacing; }`, 'Copies the shape forever in every direction.'],
  ['3D space', 'Repeat on floor', 'p=p spacing=4.0:0.5:20', `vec3 repeatFloor(vec3 p, float spacing) { return vec3(mod(p.x + 0.5 * spacing, spacing) - 0.5 * spacing, p.y, mod(p.z + 0.5 * spacing, spacing) - 0.5 * spacing); }`, 'Copies the shape across the ground.'],
  ['3D space', 'Spin', 'p=p angle=iTime', `vec3 spin(vec3 p, float angle) { float c = cos(angle); float s = sin(angle); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }`, 'Turns shapes around the up axis.'],
  ['3D space', 'Tumble', 'p=p angle=iTime', `vec3 tumble(vec3 p, float angle) { float c = cos(angle); float s = sin(angle); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }`, 'Turns shapes head over heels.'],
  ['3D space', 'Twist', 'p=p amount=1.0:-5:5', `vec3 twist(vec3 p, float amount) { return spin(p, p.y * amount); }`, 'Twists shapes like a towel.'],

  // -- Camera
  ['Camera', 'Orbit', 'angle=iTime*0.3 dist=5.0:0.5:30 height=1.5:-10:10', `vec3 orbit(float angle, float dist, float height) { return vec3(dist * sin(angle), height, dist * cos(angle)); }`, 'A camera position that circles the middle.'],
  ['Camera', 'Dolly', 'from=vec3(0.0,1.0,8.0) to=vec3(0.0,1.0,3.0) t=0.5:0:1', `vec3 dolly(vec3 from, vec3 to, float t) { return mix(from, to, smoothstep(0.0, 1.0, t)); }`, 'Glides the camera from one place to another.'],
  ['Camera', 'Crane', 'ro=ro t=iTime rise=2.0:0:10', `vec3 crane(vec3 ro, float t, float rise) { return ro + vec3(0.0, rise * (0.5 - 0.5 * cos(t)), 0.0); }`, 'Lifts the camera up and down.'],
  ['Camera', 'Handheld', 'ro=ro t=iTime amount=0.2:0:2', `vec3 handheld(vec3 ro, float t, float amount) { return ro + amount * (vec3(smoothNoise(vec2(t, 1.0), 1.0), smoothNoise(vec2(t, 5.0), 1.0), smoothNoise(vec2(t, 9.0), 1.0)) - 0.5); }`, 'Shaky camera, like holding it by hand.'],
  ['Camera', 'Dolly zoom', 'fov=50.0:5:120 dist=5.0:0.5:30 newDist=5.0:0.5:30', `float dollyZoom(float fov, float dist, float newDist) { return degrees(2.0 * atan(tan(radians(fov) * 0.5) * dist / newDist)); }`, 'The "vertigo" effect: changes the lens so the subject stays the same size as the camera moves.'],
  ['Camera', 'Camera', 'uv=uv ro=ro target=vec3(0.0,0.0,0.0) fov=50.0:5:120', `vec3 cameraRay(vec2 uv, vec3 ro, vec3 target, float fov) { vec3 f = normalize(target - ro); vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0))); vec3 u = cross(r, f); return normalize(uv.x * r + uv.y * u + 0.5 / tan(radians(fov) * 0.5) * f); }`, 'Your eye. Sits at ro, looks at target; fov is how wide it sees, in degrees.'],
  ['Camera', 'Tilt', 'uv=uv angle=0.2:-1.57:1.57', `vec2 tilt(vec2 uv, float angle) { return rotate(uv, angle); }`, 'Rolls the camera sideways (a Dutch angle).'],

  // -- 3D light (raymarching)
  ['3D light', 'Raymarch', 'ro=ro rd=rd near=0.1:0:5 far=40.0:1:200', `float raymarch(vec3 ro, vec3 rd, float near, float far) { float t = near; for (int i = 0; i < 96; i++) { float d = scene(ro + rd * t); if (d < 0.0005 * (t + 1.0) || t > far) { break; } t += d; } return t; }`, 'Walks along the view ray until it hits your scene. near and far are the edges of the camera frustum.'],
  ['3D light', 'Glow march', 'ro=ro rd=rd far=40.0:1:200 size=0.3:0.01:2', `float glowMarch(vec3 ro, vec3 rd, float far, float size) { float t = 0.0; float g = 0.0; for (int i = 0; i < 80; i++) { float d = scene(ro + rd * t); float s = max(d, 0.02); g += s * exp(-max(d, 0.0) / size) * exp(-0.04 * t); if (d < 0.001) { g += 3.0 * size * exp(-0.04 * t); break; } if (t > far) { break; } t += s; } return g / (3.0 * size); }`, 'Collects light every time the ray passes near a shape, so shapes glow like lamps in fog.'],
  ['3D light', 'Hit', 't=t far=40.0:1:200', `float hit(float t, float far) { return step(t, far); }`, '1 where the ray hit something, 0 for empty sky.'],
  ['3D light', 'Hit point', 'ro=ro rd=rd t=t', `vec3 hitPoint(vec3 ro, vec3 rd, float t) { return ro + rd * t; }`, 'The place in space the ray hit.'],
  ['3D light', 'Surface direction', 'p=pos', `vec3 normalAt(vec3 p) { vec2 e = vec2(0.001, 0.0); return normalize(vec3(scene(p + e.xyy) - scene(p - e.xyy), scene(p + e.yxy) - scene(p - e.yxy), scene(p + e.yyx) - scene(p - e.yyx))); }`, 'Which way the surface faces at a point (its normal).'],
  ['3D light', 'Sun light', 'n=n lightDir=vec3(0.5,0.8,0.3)', `float sunLight(vec3 n, vec3 lightDir) { return max(dot(n, normalize(lightDir)), 0.0); }`, 'Light from far away, all coming from one direction.'],
  ['3D light', 'Lamp', 'p=pos n=n lightPos=vec3(2.0,3.0,2.0) power=8.0:0:60', `float lamp(vec3 p, vec3 n, vec3 lightPos, float power) { vec3 l = lightPos - p; float d2 = dot(l, l); return power * max(dot(n, l / sqrt(d2)), 0.0) / (1.0 + d2); }`, 'A light bulb at a place. It gets dimmer further away.'],
  ['3D light', 'Shine', 'n=n lightDir=vec3(0.5,0.8,0.3) rd=rd sharp=32.0:1:200', `float shine(vec3 n, vec3 lightDir, vec3 rd, float sharp) { return pow(max(dot(n, normalize(normalize(lightDir) - rd)), 0.0), sharp); }`, 'A glossy highlight.'],
  ['3D light', 'Rim light', 'n=n rd=rd sharp=3.0:0.5:10', `float rim(vec3 n, vec3 rd, float sharp) { return pow(1.0 - max(dot(n, -rd), 0.0), sharp); }`, 'Lights up the edges of shapes.'],
  ['3D light', 'Soft shadow', 'p=pos lightDir=vec3(0.5,0.8,0.3) softness=12.0:1:64', `float softShadow(vec3 p, vec3 lightDir, float softness) { vec3 l = normalize(lightDir); float res = 1.0; float t = 0.05; for (int i = 0; i < 40; i++) { float h = scene(p + l * t); res = min(res, softness * h / t); t += clamp(h, 0.02, 0.5); if (res < 0.001 || t > 20.0) { break; } } return clamp(res, 0.0, 1.0); }`, '0 in shadow, 1 in light. Multiply your light by it.'],
  ['3D light', 'Contact shade', 'p=pos n=n', `float contactShade(vec3 p, vec3 n) { float o = 0.0; float s = 1.0; for (int i = 0; i < 5; i++) { float h = 0.01 + 0.12 * float(i); o += (h - scene(p + n * h)) * s; s *= 0.7; } return clamp(1.0 - 1.5 * o, 0.0, 1.0); }`, 'Darkens creases and corners (ambient occlusion).'],
  ['3D light', 'Light haze', 'ro=ro rd=rd t=t lightPos=vec3(2.0,3.0,2.0)', `float lightHaze(vec3 ro, vec3 rd, float t, vec3 lightPos) { float g = 0.0; for (int i = 0; i < 24; i++) { vec3 l = lightPos - (ro + rd * (t * (float(i) + 0.5) / 24.0)); g += 1.0 / (1.0 + 4.0 * dot(l, l)); } return g * t / 24.0; }`, 'The glow of a lamp in dusty air.'],
  ['3D light', 'Fog', 'c=col t=t density=0.05:0:1 fogColor=#vec3(0.02,0.03,0.06)', `vec3 fog(vec3 c, float t, float density, vec3 fogColor) { return mix(fogColor, c, exp(-density * t)); }`, 'Fades far-away things into a colour.'],
  ['3D light', 'Sky', 'rd=rd horizon=#vec3(0.9,0.6,0.4) top=#vec3(0.1,0.2,0.5)', `vec3 sky(vec3 rd, vec3 horizon, vec3 top) { return mix(horizon, top, pow(clamp(rd.y, 0.0, 1.0), 0.5)); }`, 'A simple sky colour for rays that hit nothing.'],
  ['3D light', 'Depth', 't=t near=0.1:0:5 far=40.0:1:200', `float depth(float t, float near, float far) { return clamp((t - near) / (far - near), 0.0, 1.0); }`, 'How far away the hit is, from 0 (near plane) to 1 (far plane).'],
];

// Blocks that are an expression rather than a library function.
const TPL: [cat: string, label: string, type: string, varName: string, tpl: string, doc: string][] = [
  ['Start', 'Time', 'float', 't', 'iTime * 1.0', 'Seconds since the shader started. Multiply it to go faster or slower.'],
  ['Start', 'Mouse', 'vec2', 'mouse', '(iMouse.xy - 0.5 * iResolution.xy) / iResolution.y', 'Where the pointer is on the preview.'],
  ['Start', 'Number', 'float', 'n', '0.5', 'A number you can wire into many blocks.'],
  ['Start', 'Colour', 'vec3', 'color', 'vec3(1.0, 0.6, 0.2)', 'A colour you can wire into many blocks.'],
  ['Start', 'Point', 'vec2', 'spot', 'vec2(0.0, 0.0)', 'A position on the screen.'],
  ['Math', 'Add', 'float', 'sum', '0.5 + 0.5', 'a + b'],
  ['Math', 'Subtract', 'float', 'diff', '1.0 - 0.5', 'a - b'],
  ['Math', 'Multiply', 'float', 'product', '1.0 * 2.0', 'a × b'],
  ['Math', 'Divide', 'float', 'ratio', '1.0 / 2.0', 'a ÷ b'],
  ['Math', 'Mix', 'float', 'mixed', 'mix(0.0, 1.0, 0.5)', 'Blends from a to b.'],
  ['Math', 'Mix colours', 'vec3', 'mixed', 'mix(vec3(0.0, 0.0, 0.0), vec3(1.0, 1.0, 1.0), 0.5)', 'Blends from one colour to another.'],
  ['Math', 'Smooth step', 'float', 'ramp', 'smoothstep(0.0, 1.0, 0.5)', 'A smooth ramp from 0 to 1 between two edges.'],
  ['Math', 'Sine wave', 'float', 'wave', 'sin(iTime)', 'Swings between -1 and 1.'],
  ['Math', 'Clamp', 'float', 'clamped', 'clamp(0.5, 0.0, 1.0)', 'Keeps a number between two limits.'],
  ['Math', 'Power', 'float', 'curve', 'pow(0.5, 2.0)', 'Raises a number to a power. Good for making glows tighter.'],
];

const NAMES: Record<string, string[]> = {
  mix: ['a', 'b', 'amount'], smoothstep: ['from', 'to', 'x'], clamp: ['x', 'min', 'max'], pow: ['x', 'power'],
  step: ['edge', 'x'], min: ['a', 'b'], max: ['a', 'b'], dot: ['a', 'b'], mod: ['x', 'by'], length: ['v'],
  sin: ['x'], cos: ['x'], abs: ['x'], fract: ['x'], floor: ['x'], normalize: ['v'],
};
export const CTOR_TITLE: Record<string, string> = { vec2: 'Point', vec3: 'Vector', vec4: 'Colour + alpha' };
const CTOR: Record<string, string[][]> = {
  vec2: [[], ['xy'], ['x', 'y']],
  vec3: [[], ['all'], ['a', 'b'], ['r', 'g', 'b']],
  vec4: [[], ['all'], ['colour', 'alpha'], ['a', 'b', 'c'], ['r', 'g', 'b', 'a']],
};
export function argNames(f: string, n: number): string[] | undefined {
  return BY_NAME.get(f)?.args.map((a) => a.name) ?? CTOR[f]?.[n] ?? NAMES[f];
}

function parseSpec(spec: string): Record<string, Partial<ArgMeta>> {
  const out: Record<string, Partial<ArgMeta>> = {};
  for (const part of spec.split(' ').filter(Boolean)) {
    const [name, rest = ''] = part.split('=');
    const color = rest.startsWith('#');
    const [def, min, max] = (color ? rest.slice(1) : rest).split(':');
    out[name!] = { def, color, min: min === undefined ? undefined : +min, max: max === undefined ? undefined : +max };
  }
  return out;
}

export const BLOCKS: Block[] = [
  ...RAW.map(([cat, label, spec, src, doc]): Block => {
    const fn = fns(parse(src).doc)[0]!;
    const meta = parseSpec(spec);
    const base = fn.name.replace(/^sd/, '');
    return {
      name: fn.name, label, cat, doc, type: fn.type, src, fn,
      varName: base[0]!.toLowerCase() + base.slice(1),
      args: fn.params.map((p) => ({ name: p.name, type: p.type, def: meta[p.name]?.def ?? '0.0', ...meta[p.name] }) as ArgMeta),
    };
  }),
  ...TPL.map(([cat, label, type, varName, tpl, doc]): Block => ({ name: '', label, cat, doc, type, varName, tpl, args: [] })),
];
export const SAMPLERS = ['iChannel0', 'iChannel1', 'iChannel2', 'iChannel3', 'iBufferA', 'iBufferB', 'iBufferC', 'iBufferD'];
export const BY_NAME = new Map(BLOCKS.filter((b) => b.name).map((b) => [b.name, b]));
export const CATS = ['Start', 'Shape', 'Pattern', 'Light', 'Color', 'Picture', 'Buffer', 'Move', '3D shape', '3D space', 'Camera', '3D light', 'Math'];
export const CAT_COLOR: Record<string, string> = {
  Start: '#6b7178', Shape: '#1f8a70', Pattern: '#5b8f3a', Light: '#c98a12', Color: '#b8506a', Picture: '#c2562d', Buffer: '#c8703f',
  Move: '#3f63c9', '3D shape': '#1f8f7d', '3D space': '#5a72cf', Camera: '#2f8db0', '3D light': '#7d5bb5', Math: '#6b7178',
  Screen: '#6a2428', Return: '#6a2428', Code: '#6b7178',
};
export const TYPE_COLOR: Record<string, string> = { float: '#6b7178', int: '#6b7178', bool: '#6b7178', vec2: '#3f63c9', vec3: '#b8506a', vec4: '#7d5bb5', sampler2D: '#c2562d' };
