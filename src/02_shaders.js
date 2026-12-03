// ---------------------------------------------------------------- shader library: what every shader shares (camera, sun, sky, fog, shadow)
const SL = {};
SL.common = `
uniform mat4 uVP; uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSkyZ; uniform vec3 uSkyH; uniform vec3 uBounce;
uniform vec4 uFog; uniform float uTime; uniform float uNight; uniform float uCloud;
uniform mat4 uShadowVP; uniform sampler2DShadow uShadow; uniform float uShadowOn;
float hash1(float n) { return fract(sin(n) * 43758.5453123); }
float hash2(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float fbm3(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
// the sky without its sun disc or clouds: used for ambient light, reflections and fog colour
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(uSkyH, uSkyZ, pow(h, .45));
  float sd = max(dot(d, uSun), 0.);
  c += uSunCol * (pow(sd, 6.) * .10 + pow(sd, 40.) * .22) * (1. - uNight);
  c = mix(c, uBounce * .5 + uSkyH * .25, smoothstep(0., -.25, d.y));
  return c;
}
float shadowAt(vec3 wp, vec3 n) {
  if (uShadowOn < .5) return 1.;
  vec4 sp = uShadowVP * vec4(wp + n * .08, 1.); vec3 q = sp.xyz * .5 + .5;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.;
  float t = 1. / 2048., s = 0.; q.z -= .0012;
  s += texture(uShadow, q + vec3(-t, -t, 0) * .75); s += texture(uShadow, q + vec3(t, -t, 0) * .75);
  s += texture(uShadow, q + vec3(-t, t, 0) * .75); s += texture(uShadow, q + vec3(t, t, 0) * .75);
  vec2 e = smoothstep(vec2(0.), vec2(.06), q.xy) * smoothstep(vec2(1.), vec2(.94), q.xy);
  return mix(1., s * .25, e.x * e.y);
}
vec3 applyFog(vec3 c, vec3 wp) {
  vec3 v = wp - uCam; float d = length(v);
  float f = 1. - exp(-d * uFog.a * (1. + .6 * exp(-max(wp.y, 0.) * .02)));
  vec3 fc = mix(uFog.rgb, skyBase(normalize(vec3(v.x, max(v.y, 0.) + .02 * d, v.z))), .6);
  return mix(c, fc, clamp(f, 0., 1.));
}
// diffuse + ambient + a simple specular lobe. rough 0..1, spec = strength
vec3 shade(vec3 alb, vec3 n, vec3 wp, float rough, float spec, float sh) {
  vec3 v = normalize(uCam - wp);
  float nl = max(dot(n, uSun), 0.);
  vec3 amb = mix(uBounce, skyBase(vec3(n.x, abs(n.y) * .6 + .4, n.z)), n.y * .5 + .5);
  amb = mix(amb, vec3(dot(amb, vec3(.3, .5, .2))), .4);
  vec3 h = normalize(uSun + v); float nh = max(dot(n, h), 0.);
  float p = mix(220., 6., rough);
  float s = pow(nh, p) * (p + 8.) / 70. * spec * nl;
  return alb * (uSunCol * nl * sh + amb) + uSunCol * s * sh;
}
`;
SL.fsTriVS = `
out vec2 vUV;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUV = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

// ---- sky: gradient, sun, clouds, stars. Drawn as a far full-screen triangle
SL.skyVS = `
uniform mat4 uInvVP; out vec3 vDir;
void main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2. - 1.;
  vec4 a = uInvVP * vec4(p, -1., 1.), b = uInvVP * vec4(p, 1., 1.); vDir = b.xyz / b.w - a.xyz / a.w; gl_Position = vec4(p, .99999, 1.); }`;
SL.skyFS = SL.common + `
in vec3 vDir; out vec4 o;
void main() {
  vec3 d = normalize(vDir); vec3 c = skyBase(d);
  float sd = max(dot(d, uSun), 0.);
  // sun (or moon) disc with a soft limb
  float disc = smoothstep(.99955, .99985, sd);
  c += uSunCol * disc * mix(18., 1.2, uNight);
  c += uSunCol * pow(sd, 900.) * 1.2 * (1. - uNight);
  // stars
  if (uNight > .01 && d.y > 0.) {
    vec3 q = d * 260.; vec3 i = floor(q); float h = hash2(i.xy + i.z * 13.7);
    float st = step(.9965, h) * smoothstep(.75, .0, length(fract(q) - .5)) * (.5 + .5 * sin(uTime * (2. + h * 6.) + h * 60.));
    c += vec3(.9, .95, 1.) * st * 1.6 * uNight * smoothstep(0., .25, d.y);
  }
  // clouds: two layers of fbm on a flat ceiling, lit from the sun side
  if (d.y > .012) {
    vec2 p = d.xz / (d.y + .08) * 1.4 + uTime * vec2(.004, .0016);
    float n = fbm(p * 1.1) * .65 + fbm(p * 3.1 + 4.) * .35;
    float cov = smoothstep(1. - uCloud, 1.08 - uCloud * .55, n + .32);
    float n2 = fbm(p * 1.1 + uSun.xz * .12);
    float lit = clamp((n - n2) * 3. + .55, 0., 1.);
    vec3 cc = mix(uSkyZ * .55 + uSkyH * .25, uSunCol * (.20 + .5 * pow(sd, 3.)) + uSkyH * .6, lit);
    cc = mix(cc, cc * .10 + vec3(.012, .014, .022), uNight);
    c = mix(c, cc, cov * smoothstep(.012, .16, d.y) * .9);
  }
  o = vec4(c, 1.);
}`;

// ---- generic lit geometry: colour per vertex; alpha is the material: 0 matte .. .9 glossy, above 1 it glows
SL.litVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol;
uniform mat4 uModel; out vec3 vW; out vec3 vN; out vec4 vC;
void main() { vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; vN = mat3(uModel) * aNrm; vC = aCol; gl_Position = uVP * w; }`;
SL.litFS = SL.common + `
in vec3 vW; in vec3 vN; in vec4 vC; out vec4 o; uniform float uGlow;
void main() {
  vec3 n = normalize(vN); if (dot(n, uCam - vW) < 0.) n = -n;
  vec3 c;
  if (vC.a < -.5) {                 // a tower block: dark glass and concrete, some of the windows lit
    float sh = shadowAt(vW, n); c = shade(vC.rgb, n, vW, .5, .5, sh);
    if (abs(n.y) < .5) { float h = dot(vW.xz, vec2(-n.z, n.x)); vec2 g = vec2(h / 2.6, vW.y / 3.2); vec2 cell = floor(g), f = fract(g);
      float win = step(.12, f.x) * step(f.x, .88) * step(.22, f.y) * step(f.y, .78); float r = hash2(cell + floor(vC.rg * 91.));
      float lit = step(.62, r); vec3 wc = mix(vec3(1., .78, .45), vec3(.55, .8, 1.), step(.86, r));
      c = mix(c, vec3(.01, .012, .02) + skyBase(reflect(normalize(vW - uCam), n)) * .25, win * .85) + wc * win * lit * (.5 + 1.4 * fract(r * 7.)) * smoothstep(1400., 300., length(vW - uCam)); }
  } else if (vC.a > 1.) { c = vC.rgb * (vC.a - 1.) * 4. * uGlow; }
  else { float sh = shadowAt(vW, n); c = shade(vC.rgb, n, vW, 1. - vC.a, vC.a * .8, sh); }
  o = vec4(applyFog(c, vW), 1.);
}`;
SL.depthVS = `
layout(location=0) in vec3 aPos; uniform mat4 uModel; uniform mat4 uVP;
void main() { gl_Position = uVP * uModel * vec4(aPos, 1.); }`;
SL.depthFS = `void main() { }`;

// ---- the track ribbon: asphalt, kerbs, shoulders and walls, all painted in the shader
// aUV = (metres across from the centre line, metres along), aCol = (kind, kerb strength, racing line offset, half width)
SL.trackVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aUV;
out vec3 vW; out vec3 vN; out vec4 vK; out vec2 vUV;
void main() { vW = aPos; vN = aNrm; vK = aCol; vUV = aUV; gl_Position = uVP * vec4(aPos, 1.); }`;
SL.trackFS = SL.common + `
in vec3 vW; in vec3 vN; in vec4 vK; in vec2 vUV; out vec4 o;
uniform vec3 uShoulder; uniform vec3 uWallCol; uniform float uLen; uniform float uGrass; uniform vec3 uAccent; uniform float uWet;
void main() {
  vec3 n = normalize(vN); float kind = vK.x; float d = vUV.x, s = vUV.y, hw = vK.w;
  float dist = length(vW - uCam);
  vec3 alb; float rough = .9, spec = .15;
  if (kind < .5) {                                      // asphalt
    float g = vnoise(vW.xz * 7.) * .5 + vnoise(vW.xz * 31.) * .5;
    float patch_ = fbm3(vec2(d * .25, s * .02) + 3.);
    alb = vec3(.105, .104, .108) * (.72 + .5 * g) * (.78 + .44 * patch_);
    alb *= .93 + .14 * step(.5, fract(s / 46.)) * step(fract(s / 46.), .52);      // a seam now and then
    // rubber laid down on the racing line, and the sheen of it
    float gr = exp(-pow((d - vK.z) / 2.1, 2.)) * (.55 + .45 * vnoise(vec2(d * 2.5, s * .05)));
    alb *= 1. - .45 * gr; rough = mix(.72, .45, gr); spec = mix(.28, .6, gr);
    // edge lines
    float aa = .02 + dist * .0016;
    float e = smoothstep(.09 + aa, .09, abs(abs(d) - (hw - .45)));
    alb = mix(alb, vec3(.78), e * .92);
    // start / finish: a band of chequers, then grid boxes behind it
    float sf = s; if (sf > uLen * .5) sf -= uLen;
    if (sf > -1.6 && sf < 1.6 && abs(d) < hw - .6) { float ch = mod(floor(d / .8) + floor((sf + 1.6) / .8), 2.); alb = mix(vec3(.03), vec3(.85), ch); rough = .5; }
    if (sf < -2. && sf > -37.) {
      float row = mod(-sf - 4., 8.); float gridL = d > 0. ? 2.4 : 6.4; float lane = abs(d) - hw * .42;
      float box = step(abs(row - gridL), .1) * step(abs(lane), 1.4);
      box = max(box, step(abs(abs(lane) - 1.4), .08) * step(gridL, row) * step(row, gridL + 1.5));
      alb = mix(alb, vec3(.7), box * .8);
    }
  } else if (kind < 1.5) {                              // kerb: red and white where the corner bites
    float st = step(.5, fract(s / 5.));
    vec3 kc = mix(vec3(.82), uAccent, st);
    alb = mix(vec3(.085, .086, .09), kc, vK.y); rough = .6; spec = .3;
    alb *= .85 + .3 * vnoise(vW.xz * 9.);
  } else if (kind < 2.5) {                              // shoulder: sand or grass
    float g = fbm3(vW.xz * .35) * .6 + vnoise(vW.xz * 6.) * .4;
    alb = uShoulder * (.65 + .6 * g);
    if (uGrass > .5) { float mow = step(.5, fract(s / 14.)); alb *= .88 + .2 * mow; alb = mix(alb, alb * vec3(1.25, 1.15, .7), smoothstep(.55, .9, fbm3(vW.xz * .09))); }
    rough = 1.; spec = 0.;
  } else if (kind < 3.5) {                              // wall: concrete with painted panels
    float pid = floor(s / 16.); float h = hash1(pid * 7.13);
    float y = vUV.x;                                    // on walls aUV.x carries height 0..1
    vec3 panel = h < .33 ? uAccent : (h < .66 ? vec3(.86, .86, .84) : uWallCol);
    float edge = smoothstep(.0, .03, fract(s / 16.)) * smoothstep(1., .97, fract(s / 16.));
    alb = mix(vec3(.42, .42, .40), panel, step(.22, y) * step(y, .86) * edge);
    alb = mix(alb, vec3(.9, .78, .1), step(.90, y) * step(.5, fract(s / 3.)));
    alb *= .8 + .25 * vnoise(vec2(s * 1.5, y * 9.)); rough = .75; spec = .2;
  } else {                                              // catch fence above the wall: wires
    float y = vUV.x; vec2 q = vec2(s * 1.2, y * 6.);
    float wire = max(step(.92, fract(q.x + q.y)), step(.92, fract(q.x - q.y)));
    float post = step(.985, fract(s / 8.));
    float a = max(wire * .55, post) * smoothstep(120., 40., dist);
    if (a < .2) discard;
    alb = vec3(.35, .37, .4); rough = .5; spec = .4;
  }
  float sh = shadowAt(vW, n);
  vec3 c = shade(alb, n, vW, rough, spec, sh);
  // the low sun and the floodlights glance off the asphalt
  if (kind < .5) { vec3 v = normalize(uCam - vW); vec3 r = reflect(-v, n); float f = pow(1. - max(dot(n, v), 0.), 5.); c += skyBase(r) * f * .35 * (1. - rough);
    if (uWet > 0.) {                                    // rain on the street: the signs lie in the puddles as long smears of colour
      float pud = smoothstep(.38, .62, fbm3(vW.xz * .11)); float hh = hash1(floor(s / 34.) + step(0., d) * 7.3);
      vec3 neon = .5 + .5 * cos(6.2832 * (hh + vec3(0., .33, .67))); neon = mix(neon, vec3(1., .55, .2), step(.7, hh));
      float smear = (.3 + .7 * vnoise(vec2(d * .5, s * .03))) * smoothstep(0., hw, abs(d) + 2.) * (.5 + .5 * sin(fract(s / 34.) * 3.1416));
      c *= .55; c += neon * uWet * smear * (.008 + f * .9) * (.2 + .8 * pud) + skyBase(r) * f * pud * .5; }
  }
  o = vec4(applyFog(c, vW), 1.);
}`;

// ---- terrain: colour from height, slope and noise; three looks (desert strata, stadium infield, coast)
SL.terrVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol;
out vec3 vW; out vec3 vN; out vec4 vC;
void main() { vW = aPos; vN = aNrm; vC = aCol; gl_Position = uVP * vec4(aPos, 1.); }`;
SL.terrFS = SL.common + `
in vec3 vW; in vec3 vN; in vec4 vC; out vec4 o;
uniform vec3 uT0; uniform vec3 uT1; uniform vec3 uT2; uniform float uLook; uniform float uSea;
void main() {
  vec3 n = normalize(vN);
  float slope = 1. - n.y; float nz = fbm(vW.xz * .02); float fine = vnoise(vW.xz * .9) * .5 + vnoise(vW.xz * 4.3) * .5;
  vec3 alb;
  if (uLook < .5) {                 // desert: sand flats, banded red rock on the steeps
    float band = sin(vW.y * .55 + nz * 5.) * .5 + .5; float band2 = sin(vW.y * 1.9 + nz * 9.) * .5 + .5;
    vec3 rock = mix(uT1, uT2, band) * (.75 + .35 * band2);
    alb = mix(uT0 * (.8 + .35 * nz), rock, smoothstep(.06, .28, slope + (nz - .5) * .08));
    alb *= .82 + .3 * fine;
    float scrub = smoothstep(.62, .7, fbm3(vW.xz * .13)) * (1. - smoothstep(.02, .1, slope));
    alb = mix(alb, vec3(.16, .2, .09), scrub * .55);
  } else if (uLook < 1.5) {         // stadium: mown grass infield, car parks beyond
    float mow = step(.5, fract((vW.x + vW.z) / 28.));
    alb = uT0 * (.8 + .22 * mow) * (.8 + .35 * fine);
    alb = mix(alb, uT1, smoothstep(.1, .3, slope));
    alb = mix(alb, uT2 * (.7 + .5 * fine), vC.r);
  } else if (uLook > 2.5) {         // city: wet concrete and tarmac between the blocks
    alb = uT0 * (.7 + .6 * fine) + uT1 * smoothstep(.5, .7, fbm3(vW.xz * .03));
  } else {                          // emerald bay: vivid meadows, pale cliffs, warm sand, alpine snow
    vec3 meadow = mix(uT0, vec3(.12, .48, .16), .4 + .3 * nz);
    float flower = smoothstep(.68, .84, fbm3(vW.xz * .2)) * (1. - smoothstep(.04, .16, slope));
    float snow = smoothstep(55., 95., vW.y) * (1. - smoothstep(.35, .7, slope));
    alb = mix(meadow * (.85 + .4 * nz), uT1 * (.9 + .2 * fine), smoothstep(.06, .28, slope));
    alb = mix(alb, uT2 * (.95 + .15 * fine), smoothstep(uSea + 7., uSea + .4, vW.y));
    alb = mix(alb, mix(vec3(1., .42, .55), vec3(1., .9, .25), fract(nz * 3.2)), flower * .7);
    alb = mix(alb, vec3(.92, .95, 1.), snow);
    alb *= .9 + .2 * fine;
  }
  float sh = shadowAt(vW, n);
  vec3 c = shade(alb, n, vW, 1., 0., sh);
  o = vec4(applyFog(c, vW), 1.);
}`;
// ---- sea: one big plane, fresnel sky and a glitter path toward the sun
SL.seaFS = SL.common + `
in vec3 vW; in vec3 vN; in vec4 vC; out vec4 o;
void main() {
  vec2 p = vW.xz; float t = uTime;
  vec2 g = vec2(0.);
  for (int i = 0; i < 4; i++) { float f = .05 * pow(2., float(i)); vec2 dr = vec2(cos(float(i) * 1.7 + .6), sin(float(i) * 1.7 + .6));
    g += dr * cos(dot(p, dr) * f * 6. + t * (1. + float(i) * .6)) * .12 / (1. + float(i)); }
  g += (vec2(vnoise(p * .8 + t * .4), vnoise(p * .8 - t * .3 + 9.)) - .5) * .25;
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  vec3 v = normalize(uCam - vW); float f = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.);
  vec3 r = reflect(-v, n); r.y = abs(r.y);
  vec3 deep = vec3(.01, .28, .38) * (uSkyZ.b * 1.4 + .5);
  vec3 shallow = vec3(.05, .62, .58);
  vec3 c = mix(mix(deep, shallow, .45), skyBase(r), f);
  c += uSunCol * pow(max(dot(r, uSun), 0.), 260.) * 9.;
  o = vec4(applyFog(c, vW), 1.);
}`;

// ---- car paint: clear coat over a livery painted in the shader, numbers from a canvas atlas
// aUV = (along the body 0 tail .. 1 nose, around the section 0..1), aCol = (part id, ao, _, _)
SL.carVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aUV;
uniform mat4 uModel; out vec3 vW; out vec3 vN; out vec3 vL; out vec4 vC; out vec2 vUV;
void main() { vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; vN = mat3(uModel) * aNrm; vL = aPos; vC = aCol; vUV = aUV; gl_Position = uVP * w; }`;
SL.carFS = SL.common + `
in vec3 vW; in vec3 vN; in vec3 vL; in vec4 vC; in vec2 vUV; out vec4 o;
uniform vec3 uPaintA; uniform vec3 uPaintB; uniform vec3 uPaintC; uniform float uStyle; uniform float uNum; uniform sampler2D uAtlas;
uniform float uBrake; uniform float uHead; uniform float uBoost; uniform float uKind; uniform float uSpin;
vec4 digit(vec2 uv, float n) {      // one cell of the 4 x 4 atlas
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.);
  vec2 cell = vec2(mod(n, 4.), floor(n / 4.)); return texture(uAtlas, (cell + vec2(uv.x, 1. - uv.y)) / 4.);
}
// what the paint and the glass see: the sky, a skyline of dark masses (lit windows and lamps after dark), the road underneath
vec3 envRefl(vec3 r, vec3 wp) {
  vec3 e = skyBase(r); float az = atan(r.z, r.x);
  float band = smoothstep(-.02, .03, r.y) * smoothstep(.34, .10, r.y);
  float blk = vnoise(vec2(az * 8. + dot(wp.xz, vec2(.013, .017)), 3.)); float fine = vnoise(vec2(az * 70. + dot(wp.xz, vec2(.06, .045)), r.y * 34.));
  vec3 mass = mix(e * .28, e * .85, smoothstep(.38, .62, blk));
  mass += uNight * (vec3(1., .82, .55) * pow(fine, 7.) * 3. + (.5 + .5 * cos(6.2832 * (blk * 3. + vec3(0., .33, .67)))) * pow(vnoise(vec2(az * 9. + wp.x * .012 + wp.z * .008, 7.)), 6.) * 1.3);
  e = mix(e, mass, band);
  return mix(e, uBounce * (uSunCol * .2 + .08), smoothstep(.02, -.14, r.y));
}
void main() {
  vec3 n = normalize(vN); vec3 v = normalize(uCam - vW); float part = vC.x; float ao = vC.y;
  float x = vL.z, y = vL.y, lat = vL.x;      // along the car (nose +), up, across (left +)
  vec3 c; float sh = shadowAt(vW, n); float ndv = dot(n, v);
  float hx = length(vec2((abs(x) - 1.45) * 1.05, (y - .345) * 1.2)); // round wheel-arch cutouts
  if (part < 1.5) {
    if (abs(lat) > .55 && hx < .39) discard;
    if (ndv < -.25) { o = vec4(applyFog(vec3(.004), vW), 1.); return; }
    ndv = max(ndv, 0.02);
  }
  vec3 r = reflect(-v, n);
  if (part < .5) {                  // painted metal — metallic clear-coat hypercar body
    vec3 alb = uPaintA; float gloss = 1.; float al = abs(lat);
    if (uStyle < .5) {              // clean rosso: subtle carbon knife-edge along sill
      alb = mix(alb, uPaintB * .15 + vec3(.02), step(y, .22) * step(.55, al) * .85);
    } else if (uStyle < 1.5) {      // argent / nocturne: thin accent pinstripe + carbon sill (no pink hood blotches)
      float pin = step(.72, al) * step(abs(y - .42), .018) * step(-1.9, x) * step(x, 1.9);
      float frame = step(1.98, x) * step(al, .28) * step(.1, y) * step(y, .22);
      alb = mix(alb, uPaintB, max(pin, frame) * .9);
      alb = mix(alb, vec3(.05), step(y, .18) * step(.55, al) * .88);
    } else {                        // papaya / venom: carbon roof strip + flank scoop rim
      float roofStrip = step(.92, y) * step(al, .42) * step(-.9, x) * step(x, .85);
      float scoop = step(-1.35, x) * step(x, -.15) * step(.35, y) * step(y, .75) * smoothstep(.55, .78, al) * smoothstep(1.05, .88, al);
      alb = mix(alb, vec3(.04), roofStrip * .92);
      alb = mix(alb, uPaintB, scoop * .55);
      alb = mix(alb, vec3(.04), step(y, .18) * .88);
    }
    // door shut lines
    float line = step(.62, al) * step(.22, y) * step(y, .95) * (smoothstep(.01, .003, abs(x - .55)) + smoothstep(.01, .003, abs(x + .35)));
    alb *= 1. - .45 * clamp(line, 0., 1.);
    // ---- FRONT fascia (McLaren eye-socket on the body — wallpaper-readable)
    // lower honeycomb grille
    float grille = step(1.9, x) * step(al, .82) * step(y, .24) * step(.03, y);
    float cell = step(.4, fract(lat * 15.)) * step(.4, fract(y * 22.));
    alb = mix(alb, vec3(.02), grille * .95); alb = mix(alb, vec3(.1), grille * cell * .45);
    // eye-sockets only at outer hood corners — keep centre hood body-coloured
    float topish = smoothstep(.12, .5, n.y);
    vec2 sockUV = vec2((al - .7) * 1.9, (y - .44) * 3.0 + (x - 1.9) * .45);
    float socket = step(1.55, x) * step(x, 2.32) * step(.3, y) * step(y, .58)
      * step(.48, al) * step(al, .98) * topish
      * (1. - smoothstep(.5, .92, length(sockUV * vec2(.95, 1.05))));
    alb = mix(alb, vec3(.015, .015, .018), socket * .96);
    // twin LED bars inside sockets — readable wallpaper glow
    float hlBar = socket * (
      smoothstep(.03, .01, abs(y - .38 - (1. - al) * .03)) +
      smoothstep(.03, .01, abs(y - .47 - (1. - al) * .03))
    ) * smoothstep(.38, .55, al) * smoothstep(.94, .72, al);
    float hl = hlBar;
    // slim diagonal hood extractors
    float hoodVent = step(1.2, x) * step(x, 1.9) * step(.46, y) * step(y, .58)
      * step(.2, al) * step(al, .58)
      * smoothstep(.035, .012, abs((y - .52) - (al - .35) * .4));
    alb = mix(alb, vec3(.04), hoodVent * .88);
    // ---- REAR fascia: keep body paint, dark lower band only (no full-width mesh wall)
    float rearLow = step(x, -2.0) * step(-2.55, x) * step(y, .38) * step(.08, y) * step(al, .95);
    alb = mix(alb, vec3(.03), rearLow * .9);
    // elegant full-width LED strip with soft outer clusters (not a red “plus”)
    float tlBar = step(x, -2.05) * step(-2.5, x) * step(.42, y) * step(y, .52) * step(al, .9)
      * smoothstep(.035, .012, abs(y - .47));
    float tlOuter = step(x, -2.05) * step(-2.5, x) * step(.55, al) * step(al, .95)
      * (1. - smoothstep(.08, .16, length(vec2((al - .78) * 2.4, (y - .47) * 3.2))));
    float tl = max(tlBar * .95, tlOuter * .9);
    // side engine intake cavity (dark mesh)
    float intake = step(-1.25, x) * step(x, -.25) * step(.28, y) * step(y, .72) * smoothstep(.6, .82, al) * smoothstep(1.02, .9, al);
    float mesh = step(.4, fract(x * 9. + y * 11.)) * step(.4, fract(lat * 10.));
    alb = mix(alb, vec3(.025), intake * .96); alb = mix(alb, vec3(.08), intake * mesh * .4);
    // front fender louvers
    float louv = step(1.25, x) * step(x, 1.75) * step(.46, y) * step(y, .58) * step(.6, al) * step(al, .98)
      * step(.4, fract((x - 1.25) * 9.));
    alb = mix(alb, vec3(.035), louv * .88);
    if (al > .72 && y > .35 && y < .85) { vec2 q = vec2(-(x - .2) * sign(lat) / .42 + .5, (y - .45) / .32); alb = mix(alb, mix(vec3(.95), uPaintC, .15), digit(q, uNum).a * .55); }
    alb *= smoothstep(.38, .48, hx) * .85 + .15;
    float nl = max(dot(n, uSun), 0.);
    vec3 amb = mix(uBounce, skyBase(vec3(n.x, abs(n.y) * .6 + .4, n.z)), n.y * .5 + .5);
    float fl = hash2(floor(vW.xz * 1800.) + floor(vW.y * 1800.));
    vec3 base = alb * mix(.55, 1.2, pow(ndv, .55)) * (.92 + .14 * fl);
    c = base * (uSunCol * nl * sh + amb) * ao;
    float f = .03 + .97 * pow(1. - ndv, 4.5);
    c += envRefl(r, vW) * f * gloss * 1.55 * (.65 + .35 * sh) * mix(.55, 1., ao);
    c += uSunCol * (pow(max(dot(r, uSun), 0.), 1100.) * 11. + pow(max(dot(r, uSun), 0.), 48.) * .4) * sh * gloss;
    // headlights always pop (wallpaper test); sockets stay dark around them
    c = mix(c, vec3(1., .97, .88) * (3.2 + 14. * uHead), clamp(hl, 0., 1.));
    c = mix(c, vec3(1., .05, .02) * (1.3 + 3. * uHead + 12. * uBrake), clamp(tl, 0., 1.));
  } else if (part < .66) {          // thin gloss A-pillars / window frames
    float f = .05 + .95 * pow(1. - max(ndv, 0.), 5.);
    c = shade(vec3(.06, .06, .07), n, vW, .25, .85, sh) + envRefl(r, vW) * f * .45;
  } else if (part < 1.5) {          // reflective tinted canopy glass (not a black blob)
    float al = abs(lat);
    float f = .05 + .95 * pow(1. - max(ndv, 0.), 4.5);
    // cool tinted glass + strong sky reflections so it reads as glass, not matte plastic
    vec3 tint = vec3(.12, .16, .2);
    vec3 glass = tint * (.35 + .65 * pow(ndv, .4)) + envRefl(r, vW) * f * 1.55;
    // soft interior silhouette (seats / dash) without filling the bubble solid black
    float cabin = smoothstep(.55, .05, al) * smoothstep(.55, 1.05, y);
    glass = mix(glass, vec3(.05, .055, .07), cabin * .28);
    // thin black window frame near beltline
    float frame = smoothstep(.04, .01, abs(y - .72)) * step(al, .7);
    glass = mix(glass, vec3(.04), frame * .75);
    c = glass + uSunCol * pow(max(dot(r, uSun), 0.), 1400.) * 7. * sh;
  } else if (part < 2.5) {          // rubber / carbon aero
    float rr = length(vL.yz); float wall = smoothstep(.27, .30, rr) * smoothstep(.345, .33, rr) * step(.1, vL.x);
    float weave = .5 + .5 * sin(vL.x * 90.) * sin(vL.z * 90.);
    c = shade(vec3(.025 + .02 * weave + .01 * wall), n, vW, .75, .35, sh) * ao + envRefl(r, vW) * .06;
  } else if (part < 3.5) {          // alloy wheel: five Y-star spokes
    float rr = length(vL.yz), a = atan(vL.z, vL.y);
    float t = abs(fract(a / 6.2832 * 5.) - .5);
    float spoke = smoothstep(.17, .12, t) * (1. - smoothstep(.035, .02, t) * step(.08, rr)) * step(rr, .255);
    spoke = mix(spoke, .42, uSpin * .8);                // at speed they blur
    float hub = step(rr, .06), lip = step(.238, rr);
    float m = max(max(spoke, hub), lip);
    vec3 behind = mix(vec3(.005), vec3(.07, .068, .064) * (.8 + .2 * sin(rr * 300.)), step(.075, rr) * step(rr, .205));
    vec3 alb = mix(behind, mix(vec3(.3, .31, .33), vec3(.62), lip), m);
    c = shade(alb, n, vW, mix(.8, .3, m), m * .9, sh) + envRefl(r, vW) * (.02 + .25 * m * (.25 + pow(1. - max(ndv, 0.), 3.))) + envRefl(r, vW) * lip * .25;
    c *= ao;
  } else if (part < 6.5) {          // tail pipes: they glow with the nitro
    c = shade(vec3(.25), n, vW, .3, .8, sh) * .3 + vec3(.25, .45, 1.) * uBoost * 3.;
  } else {                          // door mirrors, in the body colour
    float f = .04 + .96 * pow(1. - max(ndv, 0.), 5.);
    c = shade(uPaintA, n, vW, .3, .6, sh) + envRefl(r, vW) * f;
  }
  o = vec4(applyFog(c, vW), 1.);
}`;

// ---- crowd: a point of colour for each person, bobbing; flags and lamps use the lit shader
SL.crowdVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB;
uniform vec3 uRight; uniform float uCheer; out vec3 vC; out vec3 vW; out vec2 vQ;
void main() {
  float ph = iA.w * 40.; float hop = max(0., sin(uTime * (5. + iA.w * 3.) + ph)) * (.05 + .3 * uCheer * step(.4, fract(iA.w * 7.)));
  vec3 w = iA.xyz + uRight * aPos.x * .52 + vec3(0., aPos.y * 1.0 + hop, 0.);
  vW = w; vC = iB.rgb; vQ = aPos.xy; gl_Position = uVP * vec4(w, 1.); }`;
SL.crowdFS = SL.common + `
in vec3 vC; in vec3 vW; in vec2 vQ; out vec4 o;
void main() {
  // a body and a head
  float body = step(abs(vQ.x), .5 - .25 * smoothstep(.55, .62, vQ.y)) * step(vQ.y, .62);
  float head = step(length(vQ - vec2(0., .8)), .2);
  if (body + head < .5) discard;
  vec3 alb = mix(vC, vec3(.75, .56, .45), head);
  vec3 c = alb * (uSunCol * .45 + mix(uBounce, uSkyH, .6) + vec3(.25) * uNight);
  o = vec4(applyFog(c, vW), 1.);
}`;

// ---- particles: camera-facing quads. iA = pos + size, iB = colour + alpha, iC = (rotation, kind, stretch dx, stretch dy)
SL.partVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC;
uniform vec3 uRight; uniform vec3 uUp; out vec2 vQ; out vec4 vC; out float vKind; out vec3 vW;
void main() {
  float c = cos(iC.x), s = sin(iC.x); vec2 q = aPos.xy; vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  vec3 w = iA.xyz + (uRight * r.x + uUp * r.y) * iA.w;
  vQ = q; vC = iB; vKind = iC.y; vW = w; gl_Position = uVP * vec4(w, 1.); }`;
SL.partFS = SL.common + `
in vec2 vQ; in vec4 vC; in float vKind; in vec3 vW; out vec4 o;
void main() {
  float r = length(vQ) * 2.; if (r > 1.) discard;
  float a;
  if (vKind < .5) {                 // smoke and dust: soft, lit a little by the sun
    float n = vnoise(vQ * 5. + vC.a * 30.); a = smoothstep(1., .25, r) * (.55 + .6 * n) * vC.a;
    vec3 lit = vC.rgb * (uSunCol * .45 + skyBase(vec3(0, 1, 0)) * .9 + uBounce * .3);
    o = vec4(applyFog(lit, vW) * a, a);
  } else {                          // sparks, flames, fireworks: added to the picture
    a = pow(1. - r, 2.) * vC.a; o = vec4(vC.rgb * a * 6., 0.);
  }
}`;
// ---- skid marks: dark ribbons lying on the road
SL.skidVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; layout(location=2) in vec4 aCol; out vec4 vC; out vec3 vW;
void main() { vW = aPos; vC = aCol; gl_Position = uVP * vec4(aPos, 1.); }`;
SL.skidFS = SL.common + `
in vec4 vC; in vec3 vW; out vec4 o;
void main() { float e = 1. - abs(vC.x * 2. - 1.); float a = smoothstep(0., .5, e) * vC.a * .62; o = vec4(vec3(0.), a); }`;
// ---- blob shadow / lamp pool under each car
SL.blobVS = `
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime;
layout(location=0) in vec3 aPos; uniform mat4 uModel; out vec2 vQ; out vec3 vW;
void main() { vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; vQ = aPos.xz; gl_Position = uVP * w; }`;
SL.blobFS = SL.common + `
in vec2 vQ; in vec3 vW; out vec4 o; uniform vec4 uTint;
void main() {
  vec2 q = vQ / vec2(1.25, 2.75); float r = length(pow(abs(q), vec2(3.)));
  float a = smoothstep(1., .25, r) * uTint.a; o = vec4(uTint.rgb * a, a);
}`;
