// Library entries that teach. Each is a normal shader; its comments are the text.
// One idea per block, short names, so the graph reads left to right.
import { buffer, image, scene } from './author';
import type { Shader } from './seeds';

const tutorial = (id: string, title: string, code: string): Shader => ({ id: 'how-' + id, title, author: 'shaddy', code, tutorial: true });

export const TUTORIALS: Shader[] = [
  tutorial('pixels', 'Every pixel asks where it is', image(
    'A shader is one tiny program that every pixel runs at the same time. The only thing that differs is where the pixel is. Here the position itself becomes the colour. Try swapping red and green.', [
      ['vec2 place = imageUV(fragCoord)', 'Position from 0 to 1. x grows to the right, y grows upward.'],
      ['float red = place.x', 'Dark on the left, bright on the right.'],
      ['float green = place.y', 'Dark at the bottom, bright at the top.'],
      ['vec3 col = vec3(red, green, 0.4)', 'Three numbers make a colour: red, green, blue.'],
      ['fragColor = vec4(col, 1.0)', 'The answer this pixel shows.'],
    ])),
  tutorial('distance', 'Circles are just distance', image(
    'Computers do not draw circles. Each pixel measures how far it is from the middle and asks: am I closer than the radius? Drag the edge and watch.', [
      ['vec2 uv = screenUV(fragCoord)', 'Position with (0, 0) in the middle of the screen.'],
      ['float far = distanceTo(uv)', 'How far this pixel is from the middle.'],
      ['float inside = step(far, 0.3)', '1 when far is less than 0.3, otherwise 0.'],
      ['vec3 rings = heat(far)', 'The raw distance, shown as colour.'],
      ['vec3 col = mix(rings, vec3(1.0, 1.0, 1.0), inside)', 'White inside the circle, the distance picture outside.'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('edges', 'Smooth edges', image(
    'A hard yes-or-no edge looks jagged. Smooth step fades across a small gap instead. The left circle uses a hard step, the right one a smooth step. Make the gap bigger to get a blur.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['vec2 left = slide(uv, vec2(-0.4, 0.0))', 'Space for the left circle.'],
      ['vec2 right = slide(uv, vec2(0.4, 0.0))', 'Space for the right circle.'],
      ['float hard = step(length(left), 0.28)', 'All or nothing. Look closely at the edge.'],
      ['float soft = smoothstep(0.3, 0.26, length(right))', 'Fades from 0 to 1 between these two distances.'],
      ['float both = hard + soft'],
      ['vec3 col = tint(both, vec3(1.0, 0.75, 0.5))'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('light', 'Light adds up', image(
    'Paint gets darker when you mix it. Light gets brighter. Red, green and blue lamps overlap here, and where all three meet you see white.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['float a = softGlow(slide(uv, vec2(0.0, 0.14)), 0.3)', 'The top lamp.'],
      ['float b = softGlow(slide(uv, vec2(-0.16, -0.12)), 0.3)', 'The left lamp.'],
      ['float c = softGlow(slide(uv, vec2(0.16, -0.12)), 0.3)', 'The right lamp.'],
      ['vec3 red = tint(a, vec3(1.0, 0.0, 0.0))'],
      ['vec3 green = tint(b, vec3(0.0, 1.0, 0.0))'],
      ['vec3 blue = tint(c, vec3(0.0, 0.0, 1.0))'],
      ['vec3 two = addLight(red, green)', 'Red plus green light is yellow.'],
      ['vec3 col = addLight(two, blue)'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('glow', 'Why glows look real', image(
    'Real light fades fast at first and then very slowly. Dividing a small number by the distance gives exactly that shape. It gets too bright in the middle, so a tone map squeezes it back.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['float far = length(uv)'],
      ['float light = 0.06 / far', 'Close to the middle, far is tiny, so the light is huge.'],
      ['vec3 raw = tint(light, vec3(1.0, 0.5, 0.2))'],
      ['vec3 col = filmic(raw)', 'Unplug this to see the middle burn out.'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('waves', 'Motion is a sine wave', image(
    'Time only ever counts up. Sine turns that into a swing between -1 and 1, which is how most smooth motion in shaders is made.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['float t = iTime * 1.5', 'Seconds, a bit faster.'],
      ['float across = sin(t) * 0.5', 'Swings left and right.'],
      ['float up = sin(t * 2.0) * 0.25', 'Swings twice as fast, so the path is a figure of eight.'],
      ['vec2 ball = vec2(across, up)'],
      ['float path = lissajous(uv * vec2(1.2, 1.44), 1.0, 2.0, 0.0)', 'The whole path, drawn as a line.'],
      ['float dot1 = glow(uv - ball, 0.03)', 'The light travelling along it.'],
      ['vec3 line = tint(path, vec3(0.5, 0.15, 0.1))'],
      ['vec3 light = tint(dot1, vec3(1.0, 0.7, 0.4))'],
      ['vec3 col = addLight(line, light)'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('repeat', 'Draw one, get a hundred', image(
    'Instead of drawing many shapes, repeat the space. Every tile believes it is the middle of the screen. This costs nothing extra, however many tiles you ask for.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['vec2 turned = rotate(uv, 0.4)', 'Turn the whole world first.'],
      ['vec2 cell = tile(turned, 5.0)', 'Position inside this pixel\'s own tile.'],
      ['vec2 spun = rotate(cell, iTime)', 'Turn each tile around its own middle.'],
      ['float shape = star(spun, 0.38, 5.0)', 'One star, drawn once.'],
      ['float wide = distanceTo(uv)'],
      ['vec3 colors = rainbow(wide - iTime * 0.1)', 'Colour uses the big space, so it flows across tiles.'],
      ['vec3 col = colors * shape'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('noise', 'Clouds from random numbers', image(
    'Random numbers alone look like TV static. Smooth them and you get blobs. Add smaller and smaller copies and you get clouds, mountains and smoke. From left to right: one layer, then many.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['float blobs = smoothNoise(uv, 5.0)', 'One layer of soft random blobs.'],
      ['float clouds = fbm(uv + iTime * 0.05, 5.0)', 'Five layers. Each is twice as fine and half as strong.'],
      ['float side = step(0.0, uv.x)', '0 on the left half, 1 on the right half.'],
      ['float value = mix(blobs, clouds, side)'],
      ['vec3 col = gradient(value, vec3(0.3, 0.06, 0.1), vec3(1.0, 0.85, 0.7))'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('interference', 'Light is a wave', image(
    'Two lamps send out waves. Where two peaks meet the light is bright, and where a peak meets a dip they cancel to darkness. That pattern proved light is a wave.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['float one = length(uv - vec2(0.2, 0.0))', 'Distance to the first lamp.'],
      ['float two = length(uv + vec2(0.2, 0.0))', 'Distance to the second lamp.'],
      ['float waveA = sin(one * 70.0 - iTime * 4.0)', 'Ripples leaving the first lamp.'],
      ['float waveB = sin(two * 70.0 - iTime * 4.0)', 'Ripples leaving the second lamp.'],
      ['float sum = waveA + waveB', 'Anywhere from -2 to 2.'],
      ['float power = pow(sum * 0.5, 2.0)', 'The eye sees the wave squared.'],
      ['vec3 col = tint(power, vec3(1.0, 0.45, 0.3))'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('march', 'Seeing in 3D', scene(
    'The 3D world is one question: how far is point p from the nearest thing?', [
      ['float d = sdSphere(p, 1.0)', 'A ball in the middle of the world.'],
      ['return d'],
    ]) + image(
    'Each pixel fires a ray into the world. It asks the scene how far the nearest thing is, jumps that far, and asks again until it hits. Open the scene tab to change the shape.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['vec3 ro = orbit(iTime * 0.4, 4.0, 1.5)', 'Where the camera stands.'],
      ['vec3 rd = cameraRay(uv, ro, vec3(0.0, 0.0, 0.0), 45.0)', 'The direction this pixel looks in.'],
      ['float t = raymarch(ro, rd, 0.1, 40.0)', 'How far the ray travelled before it hit.'],
      ['float solid = hit(t, 40.0)', '1 if it hit, 0 if it flew off.'],
      ['float close = 1.0 - depth(t, 2.0, 5.0)', 'Nearer places are brighter.'],
      ['vec3 col = tint(solid * close, vec3(1.0, 0.7, 0.5))'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('shading', 'Shading a surface', scene('A twisted box standing on a floor.', [
      ['vec3 q = twist(p, 0.6)', 'Twist space before drawing the box.'],
      ['float block = sdBox(q, vec3(0.6, 0.9, 0.6))'],
      ['float rounded = block - 0.08', 'Taking a bit off the distance rounds the corners.'],
      ['float ground = sdFloor(p, -1.0)'],
      ['float d = join(rounded, ground)', 'Whichever is nearer.'],
      ['return d'],
    ]) + image(
    'What makes a shape look solid is how much it faces the light. This adds three things in turn: sunlight, a shadow, and soft light from the sky.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['vec3 ro = orbit(iTime * 0.25, 5.0, 2.2)'],
      ['vec3 rd = cameraRay(uv, ro, vec3(0.0, -0.1, 0.0), 45.0)'],
      ['float t = raymarch(ro, rd, 0.1, 40.0)'],
      ['vec3 pos = hitPoint(ro, rd, t)', 'The spot we hit.'],
      ['vec3 n = normalAt(pos)', 'Which way the surface faces there.'],
      ['vec3 sun = vec3(0.6, 0.8, 0.4)', 'Direction to the sun.'],
      ['float facing = sunLight(n, sun)', 'Facing the sun is bright, facing away is dark.'],
      ['float shadow = softShadow(pos, sun, 12.0)', 'Look toward the sun. Is something in the way?'],
      ['float corner = contactShade(pos, n)', 'Corners get less light from the sky.'],
      ['vec3 direct = tint(facing * shadow, vec3(1.0, 0.8, 0.6))'],
      ['vec3 ambient = tint(corner * 0.35, vec3(0.5, 0.6, 0.9))'],
      ['vec3 lit = addLight(direct, ambient)'],
      ['vec3 hazy = fog(lit, t, 0.05, vec3(0.7, 0.75, 0.85))', 'Far things fade into the air.'],
      ['vec3 col = pow(hazy, vec3(0.4545))', 'Screens darken colours. This undoes it.'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('reflection', 'Metal is a mirror', scene('Two blobs that melt together.', [
      ['float swing = sin(iTime) * 0.9'],
      ['float a = sdSphere(p - vec3(swing, 0.0, 0.0), 0.8)'],
      ['float b = sdSphere(p + vec3(swing, 0.0, 0.0), 0.8)'],
      ['float d = melt(a, b, 0.6)', 'Blends the two shapes like wet clay.'],
      ['return d'],
    ]) + image(
    'Metal has no colour pattern of its own. You only see what it reflects. Bounce the view off the surface and look up what is over there: here, a photo studio with coloured lamps.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['vec3 ro = orbit(iTime * 0.2, 4.5, 0.8)'],
      ['vec3 rd = cameraRay(uv, ro, vec3(0.0, 0.0, 0.0), 45.0)'],
      ['float t = raymarch(ro, rd, 0.1, 20.0)'],
      ['float solid = hit(t, 20.0)'],
      ['vec3 pos = hitPoint(ro, rd, t)'],
      ['vec3 n = normalAt(pos)'],
      ['vec3 bounce = mirror(rd, n)', 'Angle in equals angle out.'],
      ['vec3 room = studioLights(bounce, vec3(1.0, 0.45, 0.2), vec3(0.4, 0.5, 1.0))', 'What the mirror sees.'],
      ['float edge = rim(n, rd, 4.0)', 'Everything reflects more at a shallow angle.'],
      ['vec3 metal = room + vec3(edge * 0.5)'],
      ['vec3 col = filmic(metal * solid)'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('filters', 'How photo filters work', image(
    'A filter reads the picture more than once. Blur averages the neighbours. Edges subtracts them. Bloom blurs only the bright parts and adds them back. Load your own picture under Textures.', [
      ['vec2 uv = imageUV(fragCoord)'],
      ['vec3 photo = image(uv)', 'The untouched picture.'],
      ['vec3 soft = blur(uv, 10.0)', 'The average of 24 pixels nearby.'],
      ['vec3 lines = edges(uv, 3.0)', 'Big difference between neighbours means an edge.'],
      ['vec3 shine = bloom(uv, 24.0, 0.6)', 'Only what is brighter than the cut, blurred.'],
      ['float third = step(0.333, uv.x)'],
      ['float last1 = step(0.667, uv.x)'],
      ['vec3 start = mix(soft, lines, third)', 'Left: blur. Middle: edges.'],
      ['vec3 glowing = photo + shine * 1.5'],
      ['vec3 col = mix(start, glowing, last1)', 'Right: bloom.'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('feedback', 'Giving a shader a memory', buffer('A',
    'A normal shader forgets everything each frame. A buffer is a picture it can read back next time, so things can leave a trace.', [
      ['vec2 uv = screenUV(fragCoord)'],
      ['vec2 pen = vec2(0.55 * sin(iTime * 1.1), 0.32 * sin(iTime * 1.7))', 'Where the light is right now.'],
      ['float light = softGlow(uv - pen, 0.03)'],
      ['vec3 fresh = tint(light, rainbow(iTime * 0.15))', 'What this frame adds.'],
      ['vec3 old = readBuffer(iBufferA, fragCoord)', 'What was here one frame ago.'],
      ['vec3 fading = old * 0.98', 'Keep 98 percent. Try 0.9 or 1.0.'],
      ['vec3 col = max(fading, fresh)', 'Keep whichever is brighter.'],
      ['fragColor = vec4(col, 1.0)'],
    ]) + image(
    'This graph only shows what the buffer remembers. The interesting part is in the Buffer A tab.', [
      ['vec3 memory = readBuffer(iBufferA, fragCoord)'],
      ['vec3 haze = blurBuffer(iBufferA, fragCoord, 12.0)', 'A soft copy, for a glow around the line.'],
      ['vec3 col = memory + haze * 0.7'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
  tutorial('growth', 'Patterns that grow', buffer('A',
    'Two imaginary chemicals: one feeds the other, which spreads and dies. Nobody draws the pattern. It grows from two numbers. Tiny changes to feed and kill turn coral into spots or worms.', [
      ['vec3 cells1 = livingPattern(iBufferA, fragCoord, 0.037, 0.06)', 'One step of growth from the last frame.'],
      ['fragColor = vec4(cells1, 1.0)'],
    ]) + image(
    'The simulation runs in Buffer A. This graph only colours it in. Press restart under the picture to watch it grow again.', [
      ['vec3 state = readBuffer(iBufferA, fragCoord)', 'Red is the food, green is what eats it.'],
      ['float amount = smoothstep(0.08, 0.32, state.g)', 'Where the pattern is thick.'],
      ['vec3 col = gradient(amount, vec3(0.2, 0.04, 0.07), vec3(1.0, 0.8, 0.6))'],
      ['fragColor = vec4(col, 1.0)'],
    ])),
];
