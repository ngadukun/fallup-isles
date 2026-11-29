/* Fallup Isles: a small hand-written WebGL2 renderer (no libraries, no asset files). */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;

  /* ---------- mat4 helpers (column major) ---------- */

  function identity() {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  function perspective(out, fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2);
    out[0] = f / aspect;
    out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = (far + near) / (near - far); out[11] = -1;
    out[12] = 0; out[13] = 0; out[14] = (2 * far * near) / (near - far); out[15] = 0;
    return out;
  }

  function lookAt(out, eye, center, up) {
    var z0 = eye[0] - center[0];
    var z1 = eye[1] - center[1];
    var z2 = eye[2] - center[2];
    var zl = Math.sqrt(z0 * z0 + z1 * z1 + z2 * z2) || 1;
    z0 /= zl; z1 /= zl; z2 /= zl;

    var x0 = up[1] * z2 - up[2] * z1;
    var x1 = up[2] * z0 - up[0] * z2;
    var x2 = up[0] * z1 - up[1] * z0;
    var xl = Math.sqrt(x0 * x0 + x1 * x1 + x2 * x2);
    if (xl < 1e-6) {
      x0 = 1; x1 = 0; x2 = 0;
    } else {
      x0 /= xl; x1 /= xl; x2 /= xl;
    }

    var y0 = z1 * x2 - z2 * x1;
    var y1 = z2 * x0 - z0 * x2;
    var y2 = z0 * x1 - z1 * x0;

    out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
    out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
    out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
    out[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]);
    out[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]);
    out[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
    out[15] = 1;
    return out;
  }

  function multiply(out, a, b) {
    var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    var a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    var a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    var a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    for (var i = 0; i < 4; i++) {
      var b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      out[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return out;
  }

  function modelMatrix(out, x, y, z, scale, yaw) {
    var c = Math.cos(yaw || 0);
    var s = Math.sin(yaw || 0);
    var k = scale === undefined ? 1 : scale;
    out[0] = c * k; out[1] = 0; out[2] = -s * k; out[3] = 0;
    out[4] = 0; out[5] = k; out[6] = 0; out[7] = 0;
    out[8] = s * k; out[9] = 0; out[10] = c * k; out[11] = 0;
    out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
    return out;
  }

  /* ---------- shader plumbing ---------- */

  function compileShader(gl, type, source) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error('Shader error: ' + gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  function makeProgram(gl, vsSource, fsSource) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Link error: ' + gl.getProgramInfoLog(prog));
    }
    var uniforms = {};
    var count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < count; i++) {
      var info = gl.getActiveUniform(prog, i);
      uniforms[info.name] = gl.getUniformLocation(prog, info.name);
    }
    return { program: prog, uniforms: uniforms };
  }

  var VOXEL_VS = [
    '#version 300 es',
    'precision highp float;',
    'layout(location=0) in vec3 aPos;',
    'layout(location=1) in vec2 aUv;',
    'layout(location=2) in float aShade;',
    'layout(location=3) in float aGlow;',
    'uniform mat4 uViewProj;',
    'uniform mat4 uModel;',
    'uniform vec3 uEye;',
    'out vec2 vUv;',
    'out float vShade;',
    'out float vGlow;',
    'out float vDist;',
    'void main() {',
    '  vec4 wp = uModel * vec4(aPos, 1.0);',
    '  vUv = aUv;',
    '  vShade = aShade;',
    '  vGlow = aGlow;',
    '  vDist = length(wp.xyz - uEye);',
    '  gl_Position = uViewProj * wp;',
    '}'
  ].join('\n');

  var VOXEL_FS = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv;',
    'in float vShade;',
    'in float vGlow;',
    'in float vDist;',
    'uniform sampler2D uAtlas;',
    'uniform vec3 uFogColor;',
    'uniform vec3 uTint;',
    'uniform float uFogNear;',
    'uniform float uFogFar;',
    'uniform float uAlpha;',
    'out vec4 outColor;',
    'void main() {',
    '  vec4 tex = texture(uAtlas, vUv);',
    '  vec3 col = tex.rgb * vShade * uTint;',
    '  col += tex.rgb * vGlow * 0.28;',
    '  float f = smoothstep(uFogNear, uFogFar, vDist);',
    '  col = mix(col, uFogColor, f);',
    '  outColor = vec4(col, uAlpha * tex.a);',
    '}'
  ].join('\n');

  var SKY_VS = [
    '#version 300 es',
    'precision highp float;',
    'const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));',
    'out vec2 vNdc;',
    'void main() {',
    '  vec2 p = P[gl_VertexID];',
    '  vNdc = p;',
    '  gl_Position = vec4(p, 0.0, 1.0);',
    '}'
  ].join('\n');

  var SKY_FS = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vNdc;',
    'uniform vec3 uForward;',
    'uniform vec3 uRight;',
    'uniform vec3 uUp;',
    'uniform vec3 uSun;',
    'uniform vec3 uZenith;',
    'uniform vec3 uHorizon;',
    'uniform vec3 uBelow;',
    'uniform vec3 uSunTint;',
    'uniform float uAspect;',
    'uniform float uTanHalfFov;',
    'uniform float uTime;',
    'out vec4 outColor;',
    'void main() {',
    '  vec3 dir = normalize(uForward + uRight * (vNdc.x * uTanHalfFov * uAspect) + uUp * (vNdc.y * uTanHalfFov));',
    '  float h = clamp(dot(dir, uUp), -1.0, 1.0);',
    '  vec3 col = h > 0.0 ? mix(uHorizon, uZenith, pow(h, 0.55)) : mix(uHorizon, uBelow, pow(-h, 0.7));',
    '  float s = max(dot(dir, uSun), 0.0);',
    '  col += uSunTint * (pow(s, 260.0) * 1.1 + pow(s, 10.0) * 0.16);',
    '  float band = sin((dir.y + dir.x * 0.4) * 7.0 + uTime * 0.05) * 0.5 + 0.5;',
    '  col += vec3(0.02, 0.015, 0.0) * band;',
    '  outColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  var SHARD_VS = [
    '#version 300 es',
    'precision highp float;',
    'layout(location=0) in vec3 aPos;',
    'layout(location=1) in float aShade;',
    'uniform mat4 uViewProj;',
    'uniform mat4 uModel;',
    'uniform float uTime;',
    'out float vShade;',
    'out vec3 vLocal;',
    'void main() {',
    '  vShade = aShade;',
    '  vLocal = aPos;',
    '  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);',
    '}'
  ].join('\n');

  var SHARD_FS = [
    '#version 300 es',
    'precision highp float;',
    'in float vShade;',
    'in vec3 vLocal;',
    'uniform vec3 uColor;',
    'uniform float uTime;',
    'out vec4 outColor;',
    'void main() {',
    '  float pulse = 0.82 + 0.18 * sin(uTime * 3.4);',
    '  vec3 col = uColor * (0.55 + vShade * 0.55) * pulse;',
    '  col += vec3(1.0, 0.94, 0.72) * pow(1.0 - abs(vLocal.y) * 2.0, 3.0) * 0.35;',
    '  outColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  var HALO_VS = [
    '#version 300 es',
    'precision highp float;',
    'layout(location=0) in vec2 aCorner;',
    'uniform mat4 uViewProj;',
    'uniform vec3 uCenter;',
    'uniform vec3 uRight;',
    'uniform vec3 uUpDir;',
    'uniform float uSize;',
    'out vec2 vUv;',
    'void main() {',
    '  vUv = aCorner;',
    '  vec3 wp = uCenter + uRight * (aCorner.x * uSize) + uUpDir * (aCorner.y * uSize);',
    '  gl_Position = uViewProj * vec4(wp, 1.0);',
    '}'
  ].join('\n');

  var HALO_FS = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv;',
    'uniform vec3 uColor;',
    'uniform float uTime;',
    'out vec4 outColor;',
    'void main() {',
    '  float d = length(vUv);',
    '  float glow = pow(max(0.0, 1.0 - d), 2.2);',
    '  float core = pow(max(0.0, 1.0 - d * 2.6), 2.0);',
    '  float amount = (glow * 0.55 + core * 0.5) * (0.8 + 0.2 * sin(uTime * 3.4));',
    '  outColor = vec4(uColor * amount, amount);',
    '}'
  ].join('\n');

  /* Pickup motes: one camera-facing quad per particle, additively blended and faded by uAlpha. */
  var PARTICLE_VS = [
    '#version 300 es',
    'precision highp float;',
    'layout(location=0) in vec2 aCorner;',
    'uniform mat4 uViewProj;',
    'uniform vec3 uCenter;',
    'uniform vec3 uRight;',
    'uniform vec3 uUpDir;',
    'uniform float uSize;',
    'out vec2 vUv;',
    'void main() {',
    '  vUv = aCorner;',
    '  vec3 wp = uCenter + uRight * (aCorner.x * uSize) + uUpDir * (aCorner.y * uSize);',
    '  gl_Position = uViewProj * vec4(wp, 1.0);',
    '}'
  ].join('\n');

  var PARTICLE_FS = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv;',
    'uniform vec3 uColor;',
    'uniform float uAlpha;',
    'out vec4 outColor;',
    'void main() {',
    '  float d = length(vUv);',
    '  float a = pow(max(0.0, 1.0 - d), 1.9) * uAlpha;',
    '  if (a < 0.004) discard;',
    '  outColor = vec4(uColor * a, a);',
    '}'
  ].join('\n');

  var LINE_VS = [
    '#version 300 es',
    'precision highp float;',
    'layout(location=0) in vec3 aPos;',
    'uniform mat4 uViewProj;',
    'uniform vec3 uOffset;',
    'void main() {',
    '  gl_Position = uViewProj * vec4(aPos + uOffset, 1.0);',
    '}'
  ].join('\n');

  var LINE_FS = [
    '#version 300 es',
    'precision highp float;',
    'uniform vec4 uColor;',
    'out vec4 outColor;',
    'void main() { outColor = uColor; }'
  ].join('\n');

  /* ---------- little geometry builders ---------- */

  function cubeLines() {
    var p = [];
    var corners = [
      [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
      [-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]
    ];
    var edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];
    for (var i = 0; i < edges.length; i++) {
      var a = corners[edges[i][0]];
      var b = corners[edges[i][1]];
      p.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    }
    return new Float32Array(p);
  }

  function shardCube() {
    var positions = [];
    var shades = [];
    var indices = [];
    var faces = [
      [[1, 0, 0], [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]], 0.82],
      [[-1, 0, 0], [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]], 0.82],
      [[0, 1, 0], [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]], 1.0],
      [[0, -1, 0], [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]], 0.62],
      [[0, 0, 1], [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]], 0.9],
      [[0, 0, -1], [[-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0.5, -0.5, -0.5]], 0.76]
    ];
    for (var f = 0; f < faces.length; f++) {
      var verts = faces[f][1];
      var first = positions.length / 3;
      for (var v = 0; v < 4; v++) {
        positions.push(verts[v][0], verts[v][1], verts[v][2]);
        shades.push(faces[f][2]);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    return {
      positions: new Float32Array(positions),
      shades: new Float32Array(shades),
      indices: new Uint16Array(indices)
    };
  }

  function haloQuad() {
    return new Float32Array([
      -1, -1,
      1, -1,
      1, 1,
      -1, -1,
      1, 1,
      -1, 1
    ]);
  }

  /* ---------- sky palette: warm day fading to a soft dusk ---------- */

  var DAY_SKY = {
    zenith: [0.24, 0.49, 0.84],
    horizon: [0.99, 0.90, 0.76],
    below: [0.58, 0.71, 0.86],
    sun: [1.0, 0.86, 0.60],
    fog: [0.80, 0.87, 0.93],
    tint: [1.0, 1.0, 1.0],
    cloudFog: [0.84, 0.90, 0.96]
  };

  var DUSK_SKY = {
    zenith: [0.25, 0.31, 0.55],
    horizon: [0.99, 0.60, 0.40],
    below: [0.60, 0.53, 0.63],
    sun: [1.0, 0.58, 0.32],
    fog: [0.87, 0.72, 0.66],
    tint: [1.0, 0.93, 0.85],
    cloudFog: [0.93, 0.78, 0.72]
  };

  function mix3(a, b, t) {
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }

  function skyPalette(dusk) {
    return {
      zenith: mix3(DAY_SKY.zenith, DUSK_SKY.zenith, dusk),
      horizon: mix3(DAY_SKY.horizon, DUSK_SKY.horizon, dusk),
      below: mix3(DAY_SKY.below, DUSK_SKY.below, dusk),
      sun: mix3(DAY_SKY.sun, DUSK_SKY.sun, dusk),
      fog: mix3(DAY_SKY.fog, DUSK_SKY.fog, dusk),
      tint: mix3(DAY_SKY.tint, DUSK_SKY.tint, dusk),
      cloudFog: mix3(DAY_SKY.cloudFog, DUSK_SKY.cloudFog, dusk)
    };
  }

  /* ---------- renderer ---------- */

  FI.createRenderer = function (canvas) {
    var gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      depth: true,
      powerPreference: 'high-performance'
    });
    if (!gl) throw new Error('This game needs WebGL2.');

    var voxel = makeProgram(gl, VOXEL_VS, VOXEL_FS);
    var sky = makeProgram(gl, SKY_VS, SKY_FS);
    var shardProg = makeProgram(gl, SHARD_VS, SHARD_FS);
    var haloProg = makeProgram(gl, HALO_VS, HALO_FS);
    var particleProg = makeProgram(gl, PARTICLE_VS, PARTICLE_FS);
    var lineProg = makeProgram(gl, LINE_VS, LINE_FS);

    gl.clearColor(0.74, 0.85, 0.95, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    /* No face culling: the mirrored isle is built with the same quads, and drawing both sides
       keeps every winding correct whatever axis a face came from. */
    gl.disable(gl.CULL_FACE);

    /* Atlas texture. The canvas is uploaded row for row (no UNPACK_FLIP_Y), which matches the
       v-coordinates the mesher writes: row 0 is v=0, so the grass fringe stays on top. */
    var atlasCanvas = FI.buildAtlas();
    var atlasPixels = atlasCanvas.getContext('2d').getImageData(0, 0, atlasCanvas.width, atlasCanvas.height);
    var atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGBA,
      atlasPixels.width, atlasPixels.height, 0,
      gl.RGBA, gl.UNSIGNED_BYTE, atlasPixels.data
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    /* sky uses an empty VAO */
    var skyVao = gl.createVertexArray();

    /* mesh uploader */
    function uploadMesh(mesh) {
      var vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      var pbufs = [];
      function attr(data, loc, size) {
        var buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        pbufs.push(buf);
        return buf;
      }
      attr(mesh.positions, 0, 3);
      attr(mesh.uvs, 1, 2);
      attr(mesh.shades, 2, 1);
      attr(mesh.glows, 3, 1);
      var ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return {
        vao: vao,
        count: mesh.indices.length,
        type: mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
        buffers: [pbufs[0], pbufs[1], pbufs[2], pbufs[3], ibo]
      };
    }

    function disposeMesh(mesh) {
      if (!mesh) return;
      gl.deleteVertexArray(mesh.vao);
      for (var i = 0; i < mesh.buffers.length; i++) gl.deleteBuffer(mesh.buffers[i]);
    }

    function uploadShardCube() {
      var cube = shardCube();
      var vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      var pb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, pb);
      gl.bufferData(gl.ARRAY_BUFFER, cube.positions, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      var sb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sb);
      gl.bufferData(gl.ARRAY_BUFFER, cube.shades, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
      var ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cube.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao: vao, count: cube.indices.length };
    }

    function uploadHalo() {
      var vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, haloQuad(), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      return vao;
    }

    function uploadLines() {
      var vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, cubeLines(), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      return vao;
    }

    var shardCubeGpu = uploadShardCube();
    var quadVao = uploadHalo();
    var lineVao = uploadLines();

    var worldMesh = null;
    var cloudMesh = null;
    var worldModel = identity();
    var shardModel = identity();
    var cloudModel = identity();
    var proj = identity();
    var view = identity();
    var viewProj = identity();
    var camEye = new Float32Array(3);
    var camForward = new Float32Array([0, 0, -1]);
    var camRight = new Float32Array([1, 0, 0]);
    var camUp = new Float32Array([0, 1, 0]);
    var aspect = 1;
    var fov = Math.PI * 70 / 180;
    var pixelWidth = 1;
    var pixelHeight = 1;

    /* Nightfall is gradual: 0 = full daylight, 1 = late dusk. Never fully dark. */
    var dusk = 0;
    var palette = skyPalette(0);
    var particles = [];

    function resize(width, height, dpr) {
      var w = Math.max(1, Math.round(width));
      var h = Math.max(1, Math.round(height));
      var scale = dpr || 1;
      var pw = Math.max(1, Math.round(w * scale));
      var ph = Math.max(1, Math.round(h * scale));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      pixelWidth = w;
      pixelHeight = h;
      aspect = w / h;
      gl.viewport(0, 0, pw, ph);
    }

    function setCamera(eye, forward, up) {
      camEye[0] = eye.x; camEye[1] = eye.y; camEye[2] = eye.z;
      var fl = Math.sqrt(forward.x * forward.x + forward.y * forward.y + forward.z * forward.z) || 1;
      var fx = forward.x / fl, fy = forward.y / fl, fz = forward.z / fl;
      camForward[0] = fx; camForward[1] = fy; camForward[2] = fz;
      var rx = fy * up.z - fz * up.y;
      var ry = fz * up.x - fx * up.z;
      var rz = fx * up.y - fy * up.x;
      var rl = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
      camRight[0] = rx / rl; camRight[1] = ry / rl; camRight[2] = rz / rl;
      var ux = camRight[1] * fz - camRight[2] * fy;
      var uy = camRight[2] * fx - camRight[0] * fz;
      var uz = camRight[0] * fy - camRight[1] * fx;
      camUp[0] = ux; camUp[1] = uy; camUp[2] = uz;

      perspective(proj, fov, aspect, 0.08, 900);
      lookAt(view, [camEye[0], camEye[1], camEye[2]], [camEye[0] + fx, camEye[1] + fy, camEye[2] + fz], [camUp[0], camUp[1], camUp[2]]);
      multiply(viewProj, proj, view);
    }

    function setDaylight(remaining) {
      var r = remaining;
      if (!(r >= 0)) r = 0;
      if (r > 1) r = 1;
      var d = 1 - r;
      /* Ease in so the first minutes stay warm daylight and the last stretch settles into dusk. */
      dusk = d * d * (3 - 2 * d);
      palette = skyPalette(dusk);
    }

    function drawSky(sun, time) {
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.useProgram(sky.program);
      var u = sky.uniforms;
      gl.uniform3f(u.uForward, camForward[0], camForward[1], camForward[2]);
      gl.uniform3f(u.uRight, camRight[0], camRight[1], camRight[2]);
      gl.uniform3f(u.uUp, camUp[0], camUp[1], camUp[2]);
      gl.uniform3f(u.uSun, sun[0], sun[1], sun[2]);
      gl.uniform3f(u.uZenith, palette.zenith[0], palette.zenith[1], palette.zenith[2]);
      gl.uniform3f(u.uHorizon, palette.horizon[0], palette.horizon[1], palette.horizon[2]);
      gl.uniform3f(u.uBelow, palette.below[0], palette.below[1], palette.below[2]);
      gl.uniform3f(u.uSunTint, palette.sun[0], palette.sun[1], palette.sun[2]);
      gl.uniform1f(u.uAspect, aspect);
      gl.uniform1f(u.uTanHalfFov, Math.tan(fov / 2));
      gl.uniform1f(u.uTime, time);
      gl.bindVertexArray(skyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
    }

    function fogColor() {
      return palette.fog;
    }

    function drawWorld() {
      if (!worldMesh) return;
      var fc = palette.fog;
      gl.useProgram(voxel.program);
      var u = voxel.uniforms;
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      gl.uniformMatrix4fv(u.uModel, false, worldModel);
      gl.uniform3f(u.uEye, camEye[0], camEye[1], camEye[2]);
      gl.uniform3f(u.uFogColor, fc[0], fc[1], fc[2]);
      gl.uniform3f(u.uTint, palette.tint[0], palette.tint[1], palette.tint[2]);
      gl.uniform1f(u.uFogNear, 110);
      gl.uniform1f(u.uFogFar, 340);
      gl.uniform1f(u.uAlpha, 1);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.uniform1i(u.uAtlas, 0);
      gl.bindVertexArray(worldMesh.vao);
      gl.drawElements(gl.TRIANGLES, worldMesh.count, worldMesh.type, 0);
    }

    function drawClouds(clouds, time) {
      if (!cloudMesh || !clouds || !clouds.length) return;
      var cf = palette.cloudFog;
      gl.useProgram(voxel.program);
      var u = voxel.uniforms;
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      gl.uniform3f(u.uEye, camEye[0], camEye[1], camEye[2]);
      gl.uniform3f(u.uFogColor, cf[0], cf[1], cf[2]);
      gl.uniform3f(u.uTint, palette.tint[0], palette.tint[1], palette.tint[2]);
      gl.uniform1f(u.uFogNear, 220);
      gl.uniform1f(u.uFogFar, 700);
      gl.uniform1f(u.uAlpha, 0.92);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.uniform1i(u.uAtlas, 0);
      gl.bindVertexArray(cloudMesh.vao);
      for (var i = 0; i < clouds.length; i++) {
        var cl = clouds[i];
        var span = 320;
        var ox = ((cl.x + time * cl.speed) % span + span) % span - span / 2;
        modelMatrix(cloudModel, ox, cl.y, cl.z, cl.scale, 0);
        gl.uniformMatrix4fv(u.uModel, false, cloudModel);
        gl.drawElements(gl.TRIANGLES, cloudMesh.count, cloudMesh.type, 0);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    function drawShards(shards, time) {
      if (!shards) return;
      gl.useProgram(shardProg.program);
      var u = shardProg.uniforms;
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      gl.uniform1f(u.uTime, time);
      gl.bindVertexArray(shardCubeGpu.vao);

      for (var i = 0; i < shards.length; i++) {
        var s = shards[i];
        if (s.collected) continue;
        var bob = Math.sin(time * 1.8 + s.phase) * 0.16;
        modelMatrix(shardModel, s.x, s.y + bob, s.z, 0.62, time * (s.spin || 1.1) + s.phase);
        gl.uniformMatrix4fv(u.uModel, false, shardModel);
        gl.uniform3f(u.uColor, 1.0, 0.76, 0.24);
        gl.drawElements(gl.TRIANGLES, shardCubeGpu.count, gl.UNSIGNED_SHORT, 0);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(haloProg.program);
      var h = haloProg.uniforms;
      gl.uniformMatrix4fv(h.uViewProj, false, viewProj);
      gl.uniform3f(h.uRight, camRight[0], camRight[1], camRight[2]);
      gl.uniform3f(h.uUpDir, camUp[0], camUp[1], camUp[2]);
      gl.uniform1f(h.uTime, time);
      gl.bindVertexArray(quadVao);
      for (var j = 0; j < shards.length; j++) {
        var sh = shards[j];
        if (sh.collected) continue;
        var b = Math.sin(time * 1.8 + sh.phase) * 0.16;
        gl.uniform3f(h.uCenter, sh.x, sh.y + b, sh.z);
        gl.uniform1f(h.uSize, 2.4);
        gl.uniform3f(h.uColor, 1.0, 0.74, 0.2);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    /* One glowing mote; shards.js calls this a burst of times when a shard is collected. */
    function spawnParticle(x, y, z, vx, vy, vz, size, color, life) {
      if (particles.length > 420) particles.shift();
      particles.push({
        x: x, y: y, z: z,
        vx: vx, vy: vy, vz: vz,
        size: size,
        color: color,
        age: 0,
        life: life
      });
    }

    function clearParticles() {
      particles.length = 0;
    }

    function drawParticles(dt) {
      if (!particles.length) return;
      var alive = [];
      var i;
      for (i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.age += dt;
        if (p.age >= p.life) continue;
        var drag = Math.max(0, 1 - 2.2 * dt);
        p.vx *= drag;
        p.vz *= drag;
        p.vy = p.vy * drag - 2.6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        alive.push(p);
      }
      particles = alive;
      if (!particles.length) return;

      gl.useProgram(particleProg.program);
      var u = particleProg.uniforms;
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      gl.uniform3f(u.uRight, camRight[0], camRight[1], camRight[2]);
      gl.uniform3f(u.uUpDir, camUp[0], camUp[1], camUp[2]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.bindVertexArray(quadVao);
      for (i = 0; i < particles.length; i++) {
        var q = particles[i];
        var t = q.age / q.life;
        var fade = 1 - t;
        var alpha = fade * fade * (0.75 + 0.25 * Math.sin(q.age * 22));
        gl.uniform3f(u.uCenter, q.x, q.y, q.z);
        gl.uniform1f(u.uSize, q.size * (1 + t * 0.9));
        gl.uniform3f(u.uColor, q.color[0], q.color[1], q.color[2]);
        gl.uniform1f(u.uAlpha, alpha);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    function drawHighlight(hit) {
      if (!hit) return;
      gl.useProgram(lineProg.program);
      var u = lineProg.uniforms;
      gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
      gl.uniform3f(u.uOffset, hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      gl.uniform4f(u.uColor, 0.06, 0.07, 0.10, 0.55);
      gl.bindVertexArray(lineVao);
      gl.drawArrays(gl.LINES, 0, 24);
    }

    return {
      resize: function (width, height, dpr) {
        resize(width, height, dpr);
        perspective(proj, fov, aspect, 0.08, 900);
      },
      setCamera: setCamera,
      setDaylight: setDaylight,
      setWorldMesh: function (mesh) {
        disposeMesh(worldMesh);
        worldMesh = uploadMesh(mesh);
      },
      setCloudMesh: function (mesh) {
        disposeMesh(cloudMesh);
        cloudMesh = uploadMesh(mesh);
      },
      beginFrame: function () {
        var fc = palette.fog;
        gl.clearColor(fc[0], fc[1], fc[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      },
      drawSky: drawSky,
      drawWorld: drawWorld,
      drawClouds: drawClouds,
      drawShards: drawShards,
      drawParticles: drawParticles,
      spawnParticle: spawnParticle,
      clearParticles: clearParticles,
      drawHighlight: drawHighlight,
      fogColor: fogColor
    };
  };

  FI.mat4 = {
    identity: identity,
    perspective: perspective,
    lookAt: lookAt,
    multiply: multiply,
    modelMatrix: modelMatrix
  };
})();
