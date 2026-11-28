/*
React Bits Plasma shaders adapted for the CrossRoad logo mask.
https://www.reactbits.dev/backgrounds/plasma

MIT + Commons Clause License Condition v1.0

Copyright (c) 2026 David Haz

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, and distribute the Software **as part of an application, website, or product**, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

## Commons Clause Restriction

You may use this Software, including for any commercial purpose, **so long as you do not sell, sublicense, or redistribute the components themselves-whether alone, in a bundle, or as a ported version.**

The same restriction covers the React Bits tools (Background Studio, Texture Lab, Shape Magic, Center Stage, Sound Lab and any tools added later) and the sounds in the sound library. **You may not sell, sublicense, or redistribute the tools or the sounds themselves, or offer the tools or a substantially similar copy of them as a hosted service-whether alone, in a bundle, or as a ported version.**

What you make with the tools is yours to use. You can use exported code, images, videos, and audio files in any personal or commercial application, website, or product, including paid ones. **You may not sell or redistribute the exports on their own, either individually or as the product itself, such as a sound, texture, background, or template pack.**

## No Warranty

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(() => {
  const QUAD_VERTEX = `#version 300 es
  in vec2 aPosition;
  void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }`;

  const VOLUME = `#version 300 es
  precision highp float;
  uniform vec2 uView;
  uniform vec2 uScale;
  uniform float uZoom;
  uniform float uTime;
  uniform float uTwist;
  uniform float uWave;
  uniform float uSharpness;
  uniform vec2 uOrbit;
  uniform float uDither;
  out vec4 outColor;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 c = (gl_FragCoord.xy * uScale - 0.5 * uView) / uZoom;
    vec3 rd = normalize(vec3(c, uView.y));
    vec3 ro = vec3(0.0, 0.0, -4.0);
    float cy = cos(uOrbit.x);
    float sy = sin(uOrbit.x);
    float cx = cos(uOrbit.y);
    float sx = sin(uOrbit.y);
    mat3 orbit = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
    ro = orbit * ro;
    rd = orbit * rd;
    float z = 0.0;
    float density = 0.0;
    float band = 0.0;
    for (int i = 0; i < 60; i++) {
      vec3 p = ro + rd * z;
      vec3 s = p;
      float d = p.y - uTime;
      p.x += uWave * (1.0 + p.y) * sin(d + p.x * 0.1) * cos(0.34 * d + p.x * 0.05);
      vec2 q = p.xz *= mat2(cos(p.y * uTwist + vec4(0.0, 11.0, 33.0, 0.0) - uTime));
      float shell = abs(sqrt(length(q * q)) - 0.25 * (5.0 + s.y)) / 3.0;
      float stepLength = shell + 0.0008;
      z += stepLength;
      float phase = s.y + p.z * 0.5 + s.z - length(s - p);
      float weight = (1.0 + sin(phase + 8.0)) * exp(-shell * uSharpness) * stepLength;
      density += weight;
      band += weight * (0.5 + 0.5 * sin(phase * 0.5 + 1.0));
    }
    vec2 encoded = sqrt(vec2(density, band) / (1.0 + vec2(density, band)));
    encoded += (vec2(hash(gl_FragCoord.xy), hash(gl_FragCoord.yx + 17.0)) - 0.5) * uDither;
    outColor = vec4(encoded, 0.0, 1.0);
  }`;

  const COMPOSITE = `#version 300 es
  precision highp float;
  uniform sampler2D uVolume;
  uniform vec2 uResolution;
  uniform vec3 uColor;
  uniform vec3 uHighlight;
  uniform vec3 uInk;
  uniform float uGain;
  uniform float uShine;
  uniform float uPresence;
  uniform float uGrain;
  uniform float uFade;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uLightMode;
  uniform vec3 uHeat;
  out vec4 outColor;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float smootherstep(float edge, float x) {
    float t = clamp(x / max(edge, 0.0001), 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 encoded = clamp(texture(uVolume, uv).rg, 0.0, 0.9995);
    encoded *= encoded;
    vec2 volume = encoded / (1.0 - encoded);
    vec2 offset = (gl_FragCoord.xy - uHeat.xy) / uResolution.y;
    float heat = uHeat.z * exp(-dot(offset, offset) / 0.05);
    float density = volume.r * uGain * uPresence * (1.0 + heat * 0.35);
    float band = clamp(volume.g / max(volume.r, 0.00001), 0.0, 1.0);
    vec3 tint = mix(uColor, uHighlight, band * 0.35);
    vec3 hdr = tint * density + uHighlight * density * density * uShine;
    float peak = max(hdr.r, max(hdr.g, hdr.b));
    float level = 1.0 - exp(-peak);
    float hot = smoothstep(1.0, 3.0, peak);
    float edge = uFade * 0.5;
    float mask = smootherstep(edge, uv.x) * smootherstep(edge, 1.0 - uv.x) * smootherstep(edge, uv.y) * smootherstep(edge, 1.0 - uv.y);
    mask *= uOpacity;
    float grain = (hash(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0) - 0.5) * uGrain;
    if (uLightMode > 0.5) {
      vec3 color = mix(uInk, vec3(1.0), hot * 0.75);
      float alpha = clamp(pow(level, 0.8) * 0.9 * (1.0 + grain), 0.0, 1.0) * mask;
      outColor = vec4(color * alpha, alpha);
    } else {
      vec3 hue = hdr / max(peak, 0.0001);
      vec3 color = mix(hue * level, vec3(level), hot * 0.6);
      color = pow(color, vec3(1.0 / 2.2));
      color = clamp(color + grain * level, 0.0, 1.0) * mask;
      outColor = vec4(color, max(color.r, max(color.g, color.b)));
    }
  }`;

  const canvas = document.querySelector(".brand-plasma");
  const brand = canvas.closest(".brand-symbol");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const color = [166, 163, 184].map((value) => Math.pow(value / 255, 2.2));
  const highlight = color.map((value) => value + (1 - value) * .85);
  const size = canvas.width;
  let draw;
  let frame = 0;
  let previousTime = 0;
  let elapsed = 0;
  let unavailable = false;
  let yaw = 0;
  let pitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;

  function compileProgram(gl, fragmentSource) {
    const program = gl.createProgram();
    if (!program) return null;
    for (const [kind, source] of [[gl.VERTEX_SHADER, QUAD_VERTEX], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(kind);
      if (!shader) {
        gl.deleteProgram(program);
        return null;
      }
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program, 0, "aPosition");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let index = 0; index < count; index++) {
      const name = gl.getActiveUniform(program, index).name;
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms };
  }

  function createRenderer() {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return null;

    const volume = compileProgram(gl, VOLUME);
    const composite = compileProgram(gl, COMPOSITE);
    const vertices = gl.createBuffer();
    const texture = gl.createTexture();
    const target = gl.createFramebuffer();
    function cleanUp() {
      if (volume) gl.deleteProgram(volume.program);
      if (composite) gl.deleteProgram(composite.program);
      gl.deleteBuffer(vertices);
      gl.deleteTexture(texture);
      gl.deleteFramebuffer(target);
      return null;
    }
    if (!volume || !composite || !vertices || !texture || !target) return cleanUp();

    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return cleanUp();

    gl.viewport(0, 0, size, size);
    const u = volume.uniforms;
    gl.useProgram(volume.program);
    gl.uniform2f(u.uView, size, size);
    gl.uniform2f(u.uScale, 1, 1);
    gl.uniform1f(u.uZoom, .92);
    gl.uniform1f(u.uTwist, 1);
    gl.uniform1f(u.uWave, .4);
    gl.uniform1f(u.uSharpness, 55);
    gl.uniform1f(u.uDither, 1 / 255);

    const c = composite.uniforms;
    gl.useProgram(composite.program);
    gl.uniform1i(c.uVolume, 0);
    gl.uniform2f(c.uResolution, size, size);
    gl.uniform3fv(c.uColor, color);
    gl.uniform3fv(c.uHighlight, highlight);
    gl.uniform1f(c.uGain, 4.8);
    gl.uniform1f(c.uShine, .025);
    gl.uniform1f(c.uPresence, 1);
    gl.uniform1f(c.uOpacity, 1);
    gl.uniform1f(c.uGrain, .025);

    return (seconds) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.useProgram(volume.program);
      gl.uniform1f(u.uTime, seconds * .4);
      gl.uniform2f(u.uOrbit, yaw, pitch);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(composite.program);
      gl.uniform1f(c.uTime, seconds % 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (previousTime && now - previousTime < 32) return;
    if (previousTime) elapsed += (now - previousTime) / 1000;
    previousTime = now;
    yaw += (targetYaw - yaw) * .16;
    pitch += (targetPitch - pitch) * .16;
    draw(elapsed);
  }

  function sync() {
    cancelAnimationFrame(frame);
    previousTime = 0;
    if (!motion.matches || document.hidden || unavailable) return;
    draw ??= createRenderer();
    unavailable = !draw;
    if (draw) frame = requestAnimationFrame(animate);
  }

  brand.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const bounds = brand.getBoundingClientRect();
    targetYaw = ((event.clientX - bounds.left) / bounds.width - .5) * .9;
    targetPitch = ((event.clientY - bounds.top) / bounds.height - .5) * .18;
  }, { passive: true });
  brand.addEventListener("pointerleave", () => {
    targetYaw = targetPitch = 0;
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    draw = null;
    unavailable = true;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    unavailable = false;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  sync();
})();
