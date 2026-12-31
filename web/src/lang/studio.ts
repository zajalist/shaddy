// Each field is a scalar signal. Treatments consume that signal as a material,
// a vector field or a compositing mask. Only referenced functions ship in GLSL.
type Entry = [string, string, string, string, string, string?];
export const studio: Entry[] = [];
const clock = 'p=uv t=iTime';
const controls = clock + ' scale=1.0:0.1:6';
const gold = 'vec3(1.0,0.42,0.075)';
const ice = 'vec3(0.58,0.76,1.0)';
studio.push(
 ['Cinema','Silver bloom',clock+' blades=88.0:24:260 reach=0.4:0.12:0.54', `
vec3 fxSilverBloom(vec2 p, float t, float blades, float reach) {
 float a = atan(p.y, p.x + 0.00001) / 6.283185 + 0.5 + t * 0.016;
 float r = length(p);
 vec3 light = vec3(0.0);
 for (int i=0; i<4; i++) {
  float layer = float(i);
  float count = max(1.0,floor(blades));
  float q = mod(a*count+layer*4.371+sin(r*11.0+layer)*0.31,count);
  float seed = hash(vec2(floor(q),layer));
  float tip = reach * (0.64 + 0.35 * seed) * (0.85 + 0.15 * sin(t * 1.7 + seed));
  float u = r / max(tip,0.001);
  float f = abs(fract(q)-0.5);
  float w = max(0.0,0.46 * sin(clamp(u,0.0,1.0)*3.14159));
  float edge = (1.0-smoothstep(w,w+0.035,f))*smoothstep(0.05,0.22,u)*(1.0-smoothstep(0.84,1.0,u));
  float facet = pow(abs(sin(43.0*r+seed*42.0+t+f*1.9)),12.0);
  light += edge * mix(${ice},vec3(1.0,0.87,0.73),seed*seed) * (0.12+facet*0.9+0.38*exp(-f*26.0));
 }
 return 1.0-exp(-0.74*light);
}`, 'A rotating crown of tapered crystal needles with a glint along each facet.'],
 ['Cinema','Gold dust cells',clock+' density=260.0:50:450 drift=0.12:0:1', `
vec3 fxGoldDust(vec2 p, float t, float density, float drift) {
 vec2 q = p + vec2(sin(7.0*p.y+t),cos(5.0*p.x-t))*drift*0.25;
 float d = cells(q,5.5);
 float region = 1.0-smoothstep(0.29,0.71,d);
 vec2 g = q*density;
 vec2 id = floor(g);
 float j = hash(id);
 float r = length(fract(g)-0.2-0.6*vec2(j,hash(id+8.2)));
 float grain = exp(-r*r*54.0)*(0.3+pow(j,6.0)*4.0);
 float flash = 0.62+0.38*cos(t*3.0+31.0*j);
 return ${gold} * (0.05+region*region) * (grain*flash*3.0+0.18*region);
}`,'Fine points collect into moving amber islands separated by dark channels.'],
 ['Cinema','Ember eclipse',clock+' radius=0.22:0.02:0.5',`
vec3 fxEclipse(vec2 p,float t,float radius) {
 float a = atan(p.y,p.x+0.00001);
 float d = length(p)-radius;
 vec2 q = vec2(cos(a+t*0.08),sin(a+t*0.08))*(3.0+d*8.0)+t*0.24;
 float n = fbm(q,3.2);
 float hot = abs(d-0.026*(n-0.5));
 return ${gold} * (2.4*exp(-340.0*hot)+n*exp(-24.0*hot)+0.54*pow(n,3.0)*smoothstep(0.0,0.02,d));
}`,'A narrow incandescent rim with a rolling turbulent corona.'],
 ['Cinema','Frost frond',clock+' barbs=46.0:10:100',`
vec3 fxFrond(vec2 p,float t,float barbs) {
 float y = p.y+0.45;
 float x = abs(p.x+0.08*sin(y*4.0+t));
 float w = 0.19*pow(max(0.0,sin(y*3.48)),0.65);
 float rib = abs(fract((y-x*0.8-x*x*1.7)*barbs)-0.5);
 float mask = 1.0-smoothstep(w,w+0.01,x);
 float shine = pow(0.5+0.5*cos(14.0*y-19.0*x-t*2.0),8.0);
 return ${ice} * mask*(0.06+exp(-12.0*rib)+shine*0.65+1.5*exp(-x*240.0));
}`,'Fern-like ice with a curved spine and moving specular bands.']
);

// x and y are Cartesian, r and a are polar. Expressions produce roughly 0..1.
const fields: [string,string,string][] = [
 ['Agate','0.5+0.5*sin(37.0*r+18.0*fbm(q+t*0.04,3.0))','Mineral growth rings'],
 ['Dunes','0.5+0.5*cos(26.0*y+4.0*sin(7.0*x+t)+3.0*fbm(q,4.0))','Wind blown sand ridges'],
 ['Silk folds','pow(abs(sin(12.0*x+sin(8.0*y+t)+2.0*sin(7.0*y-x))),0.45)','Soft pleated fabric'],
 ['Marbling','0.5+0.5*sin(7.0*x+19.0*fbm(q+fbm(q,3.0)*0.6+t*0.04,4.0))','Swirled ink floating on water'],
 ['Chladni','abs(sin(15.0*x)*sin(23.0*y)-sin(23.0*x)*sin(15.0*y))*0.66','Vibrating plate interference'],
 ['Vortex','0.5+0.5*cos(7.0*a+16.0*log(r+0.01)-t)','Logarithmic whirlpool'],
 ['Petals','0.5+0.5*cos(31.0*r+4.0*cos(7.0*a+t))','Seven lobed radial garden'],
 ['Honeycomb','min(length(mod(q*7.0,vec2(1.0,1.732))-vec2(0.5,0.866)),length(mod(q*7.0+vec2(0.5,0.866),vec2(1.0,1.732))-vec2(0.5,0.866)))*1.72','Hexagonal wax lattice'],
 ['Scales','fract(y*9.0+0.48*sqrt(max(0.0,1.0-pow(abs(fract(9.0*x)-0.5)*2.0,2.0))))','Overlapping arched fish scales'],
 ['Voronoi','cells(q+0.05*vec2(sin(t+y*9.0),cos(t+x*8.0)),7.0)','Drifting cellular pockets'],
 ['Pebbles','1.0-smoothstep(0.15,0.43,cells(q,12.0))','Tightly packed river stones'],
 ['Bark','abs(2.0*fbm(vec2(x*6.0,y+0.08*sin(x*5.0)),6.0)-1.0)','Vertical bark fissures'],
 ['Quilt','abs(sin(x*20.0)*sin(y*20.0))','Puffed textile squares'],
 ['Twill','fract(floor(x*32.0)*0.25+floor(y*32.0)*0.25+0.12*sin(201.06*x))','Diagonal woven twill'],
 ['Truchet','abs(length(abs(fract(q*7.0)-0.5)-0.5)-0.35)*2.8','Mirrored corner arcs'],
 ['Parquet','fract((x+y)*9.0+0.5*floor((x-y)*3.0))','Staggered parquet strips'],
 ['Dragon skin','0.5+0.5*cos(26.0*y+3.0*sin(24.0*x)+sin(y*17.0))','Scalloped reptile skin'],
 ['Woodcut','fract(15.0*length(vec2(x*0.45,y))+2.0*smoothNoise(q,5.0))','Elliptic wood grain'],
 ['Terrain','fbm(q+0.23*vec2(fbm(q,6.0),fbm(q+7.0,4.0)),3.0)','Warped terrain elevation'],
 ['Ridgeline','1.0-abs(fbm(q+t*0.01,5.0)*2.0-1.0)','Ridged mountain spine'],
 ['Frost','pow(max(0.0,1.0-abs(sin(a*3.0))*r*7.0),2.0)*(0.7+0.3*sin(r*89.0-abs(sin(a*3.0))*12.0))','Six branched ice dendrite'],
 ['Solar wind','smoothNoise(vec2(cos(a),sin(a))*(2.0+r*0.8)+t*0.24,7.0)','Rays streaming from the centre'],
 ['Nebula','pow(fbm(q+0.26*sin(q.yx*5.0+t*0.25),3.5),2.0)*1.72','Turbulent interstellar gas'],
 ['Raindrops','0.5+0.5*cos(33.0*cells(q,3.5)-t*5.0)','Wavelets from scattered points'],
 ['River','exp(-9.0*abs(y+0.2*sin(7.0*x+t)+0.04*cos(19.0*x-t)))','Serpentine river channel'],
 ['Plumes','smoothNoise(vec2(x+0.12*sin(y*11.0-t),y*0.32-t*0.16),10.0)','Rising columns of smoke'],
 ['Oscilloscope','exp(-18.0*abs(y-0.25*sin(x*23.0+t)*cos(x*6.0-t)))','Amplitude modulated signal'],
 ['Chase','fract(a/6.283185+t*0.22)','Rotary scanner sweep'],
 ['Lenticular','fract(x*28.0+3.0*r*r+0.15*sin(t))','Bowed optical slats'],
 ['Knot','0.5+0.5*cos(3.0*a-t+7.0*sin(r*12.0+2.0*a))','Interlaced trefoil'],
 ['Star map','pow(hash(floor(q*63.0)),9.0)*(1.0-smoothstep(0.05,0.47,length(fract(q*63.0)-0.5)))','Sparse stellar pinpoints'],
 ['Rain','fract(y*3.0+t*0.64+hash(vec2(floor(x*60.0),0.0))*11.0)','Offset vertical rain trails'],
 ['Voronoi web','1.0-smoothstep(0.02,0.19,abs(cells(q,5.0)-cells(q+2.7,5.0)))','Branching cellular filaments'],
 ['Interlace','0.5+0.5*sin(47.0*x+t)*cos(29.0*y-t)','Crossed interference waves'],
 ['Ripple tank','0.5+0.25*cos(47.0*length(q-vec2(0.2,0.0))-t*4.0)+0.25*cos(47.0*length(q+vec2(0.2,0.0))-t*4.0)','Twin circular wave sources'],
 ['Labyrinth','smoothstep(-0.18,0.18,sin(x*20.0+3.0*cos(y*13.0))+cos(y*17.0+3.0*sin(x*11.0)))','Curved maze passages'],
 ['Sunflower','0.5+0.25*cos(21.0*a-82.0*r)+0.25*cos(34.0*a+55.0*r)','Opposing Fibonacci spirals'],
 ['Cut glass','fract(floor(a*8.0/3.14159265)*0.382+r*3.0+abs(sin(a*8.0))*0.28)','Prismatic radial facets'],
 ['Paper','0.62*smoothNoise(q,30.0)+0.38*hash(floor(q*400.0))','Fine paper pulp'],
 ['Kiln','1.0-smoothstep(0.0,0.18,abs(fbm(q,7.0)-0.48))','Cracked ceramic glaze']
];

// The same pattern can drive different stages of a shader. Keep the inputs and
// result type explicit so wire filtering and the inspector see ordinary blocks.
type Treatment = [string,string,string,string,string,string,string];
const treatments: Treatment[] = [
 ['Print','Hatching','vec3','float lines','lines=140.0:10:280','Crossed pen lines in the shadows',`
 float u = sin((p.x+p.y)*lines);
 float v = sin((p.x-p.y)*lines);
 float ink = smoothstep(h-0.06,h+0.06,0.5+0.5*u);
 float crossInk = smoothstep(h+0.18,h+0.24,0.5+0.5*v);
 return mix(vec3(0.99,0.94,0.84),vec3(0.09,0.045,0.03),max(ink,crossInk));`],
 ['Print','Stipple','float','float dots','dots=155.0:20:350','Jittered ink dots with variable radius',`
 vec2 g = p*dots;
 vec2 offset = vec2(hash(floor(g)),hash(floor(g)+3.7))*0.4+0.3;
 float r = 0.48*sqrt(max(h,0.0));
 return 1.0-smoothstep(r,r+0.06,length(fract(g)-offset));`],
 ['Print','Risograph','vec3','float pitch','pitch=93.0:15:220','Offset coral and blue ink screens',`
 float red = smoothstep(h-0.1,h+0.1,length(fract(rotate(p,0.35)*pitch)-0.5));
 float blue = smoothstep(0.9-h,1.0-h,length(fract(rotate(p,-0.26)*pitch+0.2)-0.5));
 return vec3(1.0,0.97,0.9)*mix(vec3(1.0),vec3(0.98,0.22,0.19),red)*mix(vec3(1.0),vec3(0.1,0.42,0.8),blue);`],
 ['Print','Linocut','float','float cuts','cuts=54.0:5:140','Wavering cuts along the grain',`
 float phase = p.y*cuts+h*2.0+smoothNoise(p,80.0)*0.17;
 return smoothstep(0.38*h,0.38*h+0.08,abs(fract(phase)-0.5));`],
 ['Print','Contours','float','float levels','levels=9.0:2:30','Antialiased lines of equal height',`
 float u = h*levels;
 float d = abs(fract(u+0.5)-0.5);
 return 1.0-smoothstep(0.025,0.025+max(fwidth(u),0.002),d);`],
 ['Surface','Normal','vec3','float depth','depth=24.0:0.1:90','Encodes slopes as an RGB normal map',`
 return normalize(vec3(-dFdx(h)*depth,-dFdy(h)*depth,1.0))*0.5+0.5;`],
 ['Surface','Emboss','float','float angle','angle=0.8:-3.14:3.14','Directional relief with a rotating key',`
 vec3 n = normalize(vec3(-dFdx(h)*32.0,-dFdy(h)*32.0,1.0));
 return clamp(0.5+dot(n,vec3(cos(angle),sin(angle),0.0))*0.5,0.0,1.0);`],
 ['Surface','Gold foil','vec3','float polish','polish=16.0:2:64','A moving reflection in hammered gold',`
 vec3 n = normalize(vec3(-dFdx(h)*27.0,-dFdy(h)*27.0,1.0));
 vec3 l = normalize(vec3(cos(t),sin(t),1.2));
 float shine = pow(max(dot(n,l),0.0),polish);
 return ${gold}*(0.1+0.72*h+1.8*shine)+vec3(1.0,0.89,0.6)*shine*shine;`],
 ['Surface','Opal','vec3','float layers','layers=4.0:1:12','Iridescent layers with a pearly edge',`
 float phase = layers*h+0.23*sin(t+p.x*7.0);
 vec3 film = 0.5+0.5*cos(phase*6.28318+vec3(0.0,2.15,4.2));
 return mix(film,${ice},0.35)+min(0.95,6.0*fwidth(h));`],
 ['Surface','Velvet','vec3','float nap','nap=4.0:0.5:14','Soft grazing highlights over brushed fibres',`
 float rim = 1.0-inversesqrt(1.0+1200.0*dot(vec2(dFdx(h),dFdy(h)),vec2(dFdx(h),dFdy(h))));
 float fibre = hash(floor(p*vec2(650.0,91.0)));
 return vec3(0.16,0.014,0.05)*(0.5+h)+vec3(1.0,0.34,0.39)*pow(rim,nap)*(0.5+fibre);`],
 ['Optics','Refraction','vec3','sampler2D tex,float bend','tex=iChannel0 bend=0.09:0:0.4','Bends a photograph along the slope',`
 vec2 slope = vec2(dFdx(h),dFdy(h));
 vec2 uv = p*vec2(iResolution.y/iResolution.x,1.0)+0.5;
 return texture(tex,uv+bend*slope/(length(slope)+0.02)).rgb;`],
 ['Optics','Dispersion','vec3','sampler2D tex,float spread','tex=iChannel0 spread=0.03:0:0.25','Separates wavelengths through glass',`
 vec2 uv = p*vec2(iResolution.y/iResolution.x,1.0)+0.5;
 vec2 off = spread*(h-0.5)*vec2(cos(t),sin(t));
 return vec3(texture(tex,uv+off).r,texture(tex,uv).g,texture(tex,uv-off).b);`],
 ['Optics','Diffraction','vec3','float grooves','grooves=16.0:2:50','Thin spectral bands from a diffraction grating',`
 vec3 phase = grooves*h*vec3(0.84,1.0,1.25)+p.x*2.0+t;
 vec3 beam = 0.5+0.5*cos(phase*6.28318);
 return pow(beam,vec3(7.0))/(1.0+fwidth(h)*grooves);`],
 ['Optics','Phosphor','vec3','float decay','decay=8.0:1:24','Scanning light with a fading afterimage',`
 float trail = exp(-decay*fract(t*0.25-h));
 return vec3(0.18,1.0,0.69)*trail*(0.82+0.18*cos(p.y*iResolution.y*2.5));`],
 ['Optics','Spark field','vec3','float cutoff','cutoff=0.45:0:1','Random scintillation at bright peaks',`
 vec2 k = floor(p*190.0);
 float pulse = pow(0.5+0.5*sin(hash(k)*31.0+t*3.7),8.0);
 float spark = exp(-9.0*length(fract(p*190.0)-0.5));
 return ${ice}*smoothstep(cutoff,cutoff+0.17,h)*(spark*pulse*6.0+0.06);`],
 ['Wipe','Reveal','float','float progress,float softness','progress=0.5:0:1 softness=0.06:0.001:0.3','A feathered transition mask',`
 float edge = mix(-softness,1.0+softness,progress);
 return 1.0-smoothstep(edge-softness,edge+softness,h);`],
 ['Wipe','Burn','vec3','float progress,vec3 base','progress=0.45:0:1 base=col','A charred edge with a glowing ember front',`
 float d = h-progress;
 return base*smoothstep(0.0,0.1,d)+${gold}*exp(-abs(d)*70.0)*2.0;`],
 ['Wipe','Two textures','vec3','sampler2D first,sampler2D second,float progress','first=iChannel0 second=iChannel1 progress=0.5:0:1','Crosses between two image or video channels',`
 vec2 uv = p*vec2(iResolution.y/iResolution.x,1.0)+0.5;
 float amount = smoothstep(h-0.025,h+0.025,progress*1.06-0.03);
 return mix(texture(first,uv).rgb,texture(second,uv).rgb,amount);`],
 ['Warp','Curl','vec2','float distance','distance=0.08:-0.5:0.5','Follows the tangent of the isolines',`
 vec2 tangent = vec2(-dFdy(h),dFdx(h));
 return p+distance*tangent/(0.025+length(tangent));`],
 ['Warp','Twist','vec2','float angle','angle=0.6:-3.14:3.14','Rotates coordinates by a local angle',`
 return rotate(p,(h-0.5)*angle);`],
];
for (const [name,formula,description] of fields) {
 const id = 'fx'+name.replaceAll(' ','');
 const setup = {x:'q.x', y:'q.y', r:'length(q)', a:'atan(q.y,q.x+0.00001)'};
 const body = 'vec2 q = p*scale; ' + Object.entries(setup)
   .filter(([key]) => new RegExp('\\b'+key+'\\b').test(formula))
   .map(([key,value]) => `float ${key} = ${value};`).join(' ');
 studio.push(['Field',name,controls,`float ${id}(vec2 p,float t,float scale) { ${body} return clamp(${formula},0.0,1.0); }`,description+'.']);
 for (const [cat,effect,type,args,spec,doc,code] of treatments) {
  const fn = id+effect.replaceAll(' ','');
  studio.push([cat,name+' '+effect,controls+' '+spec,`${type} ${fn}(vec2 p,float t,float scale,${args}) { float h = ${id}(p,t,scale); ${code} }`,doc+'. '+description+'.',effect]);
 }
}
