import {
  Aperture, ArrowBendDownLeft, ArrowsClockwise, ArrowsOutCardinal, BoundingBox, Camera, Checkerboard, Circle, CircleHalf, CircleNotch,
  Clock, Cloud, CloudFog, Code, Crosshair, Cube, Cursor, Drop, DropHalf, Eye, FilmStrip, Fire, Flower, Function as Fn, Globe, Gradient,
  GridFour, HandGrabbing, Hash, Hexagon, Image, Intersect, Lightbulb, Lightning, LineSegment, MagnifyingGlassPlus, MathOperations,
  Monitor, Moon, Mountains, Palette, Path, Pill, Planet, PlusCircle, Rainbow, Rows, Ruler, Shapes, Sliders, Sparkle, Spiral, Square,
  SquaresFour, Stack, Star, Sun, SunDim, Target, Television, Unite, Exclude, VideoCamera, Waves, WaveSine, type Icon as PIcon,
} from '@phosphor-icons/react';
import { CAT_COLOR, type Block } from '../lang/stdlib';

const CAT: Record<string, PIcon> = {
  Start: Crosshair, Shape: Shapes, Pattern: Waves, Light: Sun, Color: Palette, Picture: Image, Move: ArrowsOutCardinal,
  '3D shape': Cube, '3D space': Globe, Camera: VideoCamera, '3D light': Lightbulb, Math: MathOperations, Screen: Monitor, Return: ArrowBendDownLeft, Code: Code,
};
const BLOCK: Record<string, PIcon> = {
  screenUV: Crosshair, imageUV: BoundingBox, Time: Clock, Mouse: Cursor, Number: Hash, Colour: Drop, Point: Target,
  slide: ArrowsOutCardinal, rotate: ArrowsClockwise, zoom: MagnifyingGlassPlus, tile: SquaresFour, swirl: Spiral, ripple: Waves, kaleidoscope: Flower, fisheye: Aperture,
  circle: Circle, ring: CircleNotch, box: Square, star: Star, segment: LineSegment, distanceTo: Ruler,
  smoothNoise: WaveSine, fbm: Cloud, cells: Hexagon, stripes: Rows, checker: Checkerboard,
  glow: Sun, softGlow: SunDim, lightRays: Sparkle, neonRing: CircleNotch, neonLine: LineSegment, flare: Aperture, caustics: Waves, aurora: Moon, sparkles: Sparkle, pulse: WaveSine, flicker: Lightning,
  tint: Drop, rainbow: Rainbow, gradient: Gradient, heat: Fire, addLight: PlusCircle, screenBlend: Stack, hueShift: Palette, saturation: DropHalf, contrast: CircleHalf,
  brightness: SunDim, grayscale: CircleHalf, invert: CircleHalf, posterize: Stack, threshold: CircleHalf, duotone: DropHalf, tonemap: Sliders, vignette: Aperture, grain: FilmStrip, scanlines: Television,
  image: Image, blur: DropHalf, bloom: Sparkle, edges: BoundingBox, sharpen: Lightning, colorSplit: Rainbow, pixelate: GridFour, lensWarp: Aperture, wobble: Waves,
  sdSphere: Globe, sdBox: Cube, sdTorus: CircleNotch, sdCapsule: Pill, sdFloor: Mountains, join: Unite, melt: Unite, carve: Exclude, overlap: Intersect, hollow: CircleNotch, bumps: WaveSine,
  move: ArrowsOutCardinal, repeat: GridFour, repeatFloor: SquaresFour, spin: ArrowsClockwise, tumble: ArrowsClockwise, twist: Spiral,
  orbit: Planet, dolly: Path, crane: Path, handheld: HandGrabbing, dollyZoom: MagnifyingGlassPlus, cameraRay: Camera, tilt: ArrowsClockwise,
  raymarch: Eye, glowMarch: Sun, hit: Target, hitPoint: Crosshair, normalAt: ArrowsOutCardinal, sunLight: Sun, lamp: Lightbulb, shine: Sparkle, rim: CircleHalf,
  softShadow: Moon, contactShade: CircleHalf, lightHaze: CloudFog, fog: CloudFog, sky: Cloud, depth: Ruler,
  Add: PlusCircle, Mix: Gradient, 'Mix colours': Gradient, 'Smooth step': WaveSine, 'Sine wave': WaveSine, Power: Fn,
};
export const blockIconKey = (b: Block) => b.name || b.label;

export function BlockIcon({ cat, name, size = 16 }: { cat: string; name?: string; size?: number }) {
  const I = (name && BLOCK[name]) || CAT[cat] || MathOperations;
  const c = CAT_COLOR[cat] ?? '#b0b4ba';
  return <span className="chip" style={{ color: c, width: size + 10, height: size + 10 }}><I size={size} weight="duotone" /></span>;
}
