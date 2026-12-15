/* ============================================================
   食为天 · 电饭煲真 3D 首屏（Three.js r158 UMD）
   程序化建模：机身、锅盖、面板、提手、蒸汽阀、开盖键
   面板按键为 HTML 叠层，通过投影单应矩阵贴合 3D 面板
   ============================================================ */
(function(){
  'use strict';
  var stage = document.getElementById('cooker3d');
  var canvas = document.getElementById('cookerCanvas');
  var overlay = document.getElementById('panelOverlay');
  if(!stage || !canvas || !overlay) return;

  function fallback(){
    stage.classList.add('is-fallback');
    var msg = stage.querySelector('.hero__fallback-note');
    if(msg) msg.hidden = false;
  }
  if(typeof THREE === 'undefined'){
    fallback();
    return;
  }
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  } catch(err){
    fallback();
    return;
  }

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var clamp = function(v, a, b){ return Math.min(b, Math.max(a, v)); };

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  var LOOK = new THREE.Vector3(0, 0.54, 0);

  /* ---------- environment ---------- */
  function makeEnvTexture(){
    var c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.00, '#ffffff');
    g.addColorStop(0.32, '#f8f4ea');
    g.addColorStop(0.48, '#fff8e6');
    g.addColorStop(0.56, '#f4c63a');
    g.addColorStop(0.70, '#9a7316');
    g.addColorStop(1.00, '#33250a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);
    function softbox(x, y, w, h){
      var rg = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) / 1.55);
      rg.addColorStop(0, 'rgba(255,255,255,.95)');
      rg.addColorStop(0.55, 'rgba(255,255,255,.45)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x - w, y - h, w * 3, h * 3);
    }
    softbox(90, 60, 250, 170);
    softbox(640, 70, 280, 150);
    softbox(430, 215, 150, 70);
    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  try {
    var pmrem = new THREE.PMREMGenerator(renderer);
    var envTex = makeEnvTexture();
    var envRT = pmrem.fromEquirectangular(envTex);
    scene.environment = envRT.texture;
    envTex.dispose();
    pmrem.dispose();
  } catch(err) { /* lights still work without env */ }

  /* ---------- lights ---------- */
  var hemi = new THREE.HemisphereLight(0xffffff, 0xe7c04f, 0.55);
  scene.add(hemi);
  var key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(2.2, 6.8, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -1.6;
  key.shadow.camera.right = 1.6;
  key.shadow.camera.top = 1.9;
  key.shadow.camera.bottom = -1.6;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 10;
  key.shadow.bias = -0.0006;
  key.shadow.radius = 7;
  scene.add(key);
  var fill = new THREE.DirectionalLight(0xfff1cf, 0.6);
  fill.position.set(-3, 2, 1.5);
  scene.add(fill);
  var rim = new THREE.DirectionalLight(0xffe9a8, 0.7);
  rim.position.set(-1.5, 2.5, -3);
  scene.add(rim);

  /* ---------- materials ---------- */
  var matWhite = new THREE.MeshPhysicalMaterial({color: 0xf5f3ec, roughness: 0.26, metalness: 0.0, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 1.0});
  var matLid = new THREE.MeshPhysicalMaterial({color: 0xf8f6f0, roughness: 0.19, metalness: 0.0, clearcoat: 0.95, clearcoatRoughness: 0.1, envMapIntensity: 1.1});
  var matBase = new THREE.MeshPhysicalMaterial({color: 0xe8e4d9, roughness: 0.5, metalness: 0.0, clearcoat: 0.2, envMapIntensity: 0.7});
  var matDark = new THREE.MeshStandardMaterial({color: 0x1c1a17, roughness: 0.55, metalness: 0.1});
  var matGlass = new THREE.MeshPhysicalMaterial({color: 0x090a0b, roughness: 0.07, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.45});
  var matSteel = new THREE.MeshStandardMaterial({color: 0xc8c9c5, roughness: 0.24, metalness: 0.95, envMapIntensity: 1.1});
  var matSeam = new THREE.MeshStandardMaterial({color: 0x2a2418, roughness: 0.6, metalness: 0.1});
  var matButton = new THREE.MeshPhysicalMaterial({color: 0xe7e3d8, roughness: 0.4, metalness: 0.0, clearcoat: 0.3});

  /* ---------- geometry helpers ---------- */
  var SEG = 128;
  var N_EXP = 3.6;

  function superellipse(a, b, theta, n){
    var c = Math.cos(theta), s = Math.sin(theta);
    return [
      a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n),
      b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)
    ];
  }
  function superellipseShape(a, b, n){
    var shape = new THREE.Shape();
    var pts = [];
    for(var j = 0; j < 72; j++){
      var p = superellipse(a, b, j / 72 * Math.PI * 2, n);
      pts.push(new THREE.Vector2(p[0], p[1]));
    }
    shape.moveTo(pts[0].x, pts[0].y);
    for(var k = 1; k < pts.length; k++) shape.lineTo(pts[k].x, pts[k].y);
    shape.closePath();
    return shape;
  }
  function surfaceGeometry(rings, n){
    var pos = [], idx = [];
    var stride = SEG + 1;
    for(var i = 0; i < rings.length; i++){
      var r = rings[i];
      for(var j = 0; j <= SEG; j++){
        var p = superellipse(r.a, r.b, j / SEG * Math.PI * 2, n || N_EXP);
        pos.push(p[0], r.y, p[1]);
      }
    }
    for(var i2 = 0; i2 < rings.length - 1; i2++){
      for(var j2 = 0; j2 < SEG; j2++){
        var a = i2 * stride + j2, b = a + 1, c = a + stride, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  function capGeometry(a, b, y, n, flip){
    var g = new THREE.ShapeGeometry(superellipseShape(a, b, n || N_EXP));
    g.rotateX(flip ? Math.PI / 2 : -Math.PI / 2);
    g.translate(0, y, 0);
    return g;
  }
  function roundedRectShape(w, h, r){
    var s = new THREE.Shape();
    var x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function addMesh(parent, geometry, material, castShadow, receiveShadow){
    var mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = !!castShadow;
    mesh.receiveShadow = !!receiveShadow;
    parent.add(mesh);
    return mesh;
  }

  var root = new THREE.Group();
  var cooker = new THREE.Group();
  root.add(cooker);
  scene.add(root);

  /* ---------- base ring ---------- */
  var baseRings = [
    {y: 0.004, a: 0.430, b: 0.390},
    {y: 0.012, a: 0.466, b: 0.423},
    {y: 0.034, a: 0.486, b: 0.441},
    {y: 0.062, a: 0.496, b: 0.450},
    {y: 0.074, a: 0.492, b: 0.447}
  ];
  addMesh(cooker, surfaceGeometry(baseRings, 3.4), matBase, true, false);
  var baseCap = addMesh(cooker, capGeometry(0.430, 0.390, 0.004, 3.4, true), matBase, false, false);
  baseCap.visible = false;

  /* ---------- body ---------- */
  var bodyRings = [
    {y: 0.046, a: 0.452, b: 0.410},
    {y: 0.060, a: 0.489, b: 0.444},
    {y: 0.085, a: 0.507, b: 0.460},
    {y: 0.130, a: 0.518, b: 0.470},
    {y: 0.220, a: 0.521, b: 0.473},
    {y: 0.420, a: 0.522, b: 0.474},
    {y: 0.620, a: 0.523, b: 0.475},
    {y: 0.760, a: 0.524, b: 0.476},
    {y: 0.812, a: 0.523, b: 0.475},
    {y: 0.822, a: 0.517, b: 0.469}
  ];
  addMesh(cooker, surfaceGeometry(bodyRings), matWhite, true, false);

  /* ---------- lid ---------- */
  var LID_BASE = 0.827, LID_H = 0.233;
  var lidRings = [];
  var LID_STEPS = 18;
  for(var li = 0; li <= LID_STEPS; li++){
    var t = li / LID_STEPS;
    var shrink = 1 - 0.265 * Math.pow(t, 2.15);
    var ly = LID_BASE + LID_H * Math.pow(Math.sin(t * Math.PI / 2), 0.92);
    lidRings.push({y: ly, a: 0.523 * shrink, b: 0.475 * shrink});
  }
  var lid = addMesh(cooker, surfaceGeometry(lidRings), matLid, true, false);
  var lidTopA = lidRings[lidRings.length - 1].a;
  var lidTopB = lidRings[lidRings.length - 1].b;
  var lidTopY = lidRings[lidRings.length - 1].y;
  addMesh(cooker, capGeometry(lidTopA, lidTopB, lidTopY, N_EXP, false), matLid, false, false);

  /* ---------- lid seam ---------- */
  var seamPts = [];
  for(var si = 0; si < 96; si++){
    var sp = superellipse(0.5255, 0.4775, si / 96 * Math.PI * 2, N_EXP);
    seamPts.push(new THREE.Vector3(sp[0], 0.8245, sp[1]));
  }
  var seamCurve = new THREE.CatmullRomCurve3(seamPts, true);
  addMesh(cooker, new THREE.TubeGeometry(seamCurve, 160, 0.0034, 6, true), matSeam, false, false);

  /* ---------- panel (frame + glass) ---------- */
  var panelW = 0.58, panelH = 0.34, panelY = 0.47, panelZ = 0.484;
  var frameShape = roundedRectShape(panelW + 0.032, panelH + 0.032, 0.075);
  var frameGeo = new THREE.ShapeGeometry(frameShape, 24);
  var frame = addMesh(cooker, frameGeo, matSteel, true, false);
  frame.position.set(0, panelY, panelZ - 0.004);
  var glassShape = roundedRectShape(panelW, panelH, 0.060);
  var glassGeo = new THREE.ShapeGeometry(glassShape, 24);
  var glass = addMesh(cooker, glassGeo, matGlass, false, false);
  glass.position.set(0, panelY, panelZ);
  /* inner bevel line of the glass */
  var bevelShape = roundedRectShape(panelW - 0.018, panelH - 0.018, 0.052);
  var bevelGeo = new THREE.ShapeGeometry(bevelShape, 24);
  var bevel = addMesh(cooker, bevelGeo, new THREE.MeshPhysicalMaterial({color: 0x161718, roughness: 0.12, metalness: 0.2, clearcoat: 0.6, envMapIntensity: 0.8}), false, false);
  bevel.position.set(0, panelY, panelZ + 0.0012);

  /* ---------- top details ---------- */
  /* steam vent */
  var ventX = 0, ventZ = -0.055, ventY = lidTopY;
  var ventRing = addMesh(cooker, new THREE.TorusGeometry(0.070, 0.013, 20, 72), matLid, false, false);
  ventRing.rotation.x = -Math.PI / 2;
  ventRing.position.set(ventX, ventY + 0.004, ventZ);
  var ventOuter = addMesh(cooker, new THREE.TorusGeometry(0.102, 0.0035, 12, 72), matWhite, false, false);
  ventOuter.rotation.x = -Math.PI / 2;
  ventOuter.position.set(ventX, ventY + 0.0015, ventZ);
  var ventHole = addMesh(cooker, new THREE.CircleGeometry(0.058, 48), matDark, false, false);
  ventHole.rotation.x = -Math.PI / 2;
  ventHole.position.set(ventX, ventY + 0.0025, ventZ);
  var ventCore = addMesh(cooker, new THREE.CircleGeometry(0.024, 32), matWhite, false, false);
  ventCore.rotation.x = -Math.PI / 2;
  ventCore.position.set(ventX, ventY + 0.003, ventZ);

  /* lid release button (front top) */
  var btnShape = roundedRectShape(0.135, 0.108, 0.030);
  var btnGeo = new THREE.ExtrudeGeometry(btnShape, {depth: 0.010, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 16});
  btnGeo.rotateX(-Math.PI / 2);
  var lidBtn = addMesh(cooker, btnGeo, matButton, true, false);
  lidBtn.position.set(0, lidTopY - 0.006, 0.268);

  /* ---------- side handles ---------- */
  function addHandle(sign){
    var g = new THREE.Group();
    var bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.42, 10, 28), matWhite);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(sign * 0.552, 0.640, 0);
    bar.castShadow = true;
    g.add(bar);
    /* pivot boss (front-ish) */
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.042, 40), matWhite);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(sign * 0.548, 0.640, 0.175);
    hub.castShadow = true;
    g.add(hub);
    var hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.050, 32), matButton);
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.set(sign * 0.548, 0.640, 0.175);
    g.add(hubCap);
    /* small reinforcement feet */
    [ -0.15, 0.02 ].forEach(function(z){
      var foot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 20), matWhite);
      foot.rotation.z = Math.PI / 2;
      foot.position.set(sign * 0.540, 0.640, z);
      g.add(foot);
    });
    cooker.add(g);
  }
  addHandle(1);
  addHandle(-1);

  /* ---------- soft ground shadow ---------- */
  var shadowPlane = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), new THREE.ShadowMaterial({color: 0x2b1d00, opacity: 0.24}));
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.receiveShadow = true;
  root.add(shadowPlane);

  /* ---------- camera / layout ---------- */
  var PANEL_CENTER = new THREE.Vector3(0, panelY, panelZ + 0.0018);
  var HALF_W = panelW / 2, HALF_H = panelH / 2;
  var baseY = 0;
  var overlayW0 = 0, overlayH0 = 0;
  var mobileLayout = false;

  function updateCamera(){
    var w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    var aspect = w / h;
    mobileLayout = aspect < 0.82;
    var d;
    if(mobileLayout){
      d = 1.19 / (0.4618 * 0.86 * aspect);
    } else {
      d = 1.19 / (0.4618 * 0.37 * aspect);
    }
    camera.aspect = aspect;
    camera.position.set(0, LOOK.y + 0.154 * d, d);
    camera.lookAt(LOOK);
    camera.updateProjectionMatrix();
    baseY = mobileLayout ? -0.36 : 0.0;
    root.position.y = baseY;
  }

  function projectLocal(x, y, z){
    var v = new THREE.Vector3(x, y, z);
    root.localToWorld(v);
    v.project(camera);
    var w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    return [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h];
  }

  function computeOverlayBase(){
    var savedRot = root.rotation.y;
    root.rotation.y = 0;
    root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    var tl = projectLocal(PANEL_CENTER.x - HALF_W, PANEL_CENTER.y + HALF_H, PANEL_CENTER.z);
    var tr = projectLocal(PANEL_CENTER.x + HALF_W, PANEL_CENTER.y + HALF_H, PANEL_CENTER.z);
    var bl = projectLocal(PANEL_CENTER.x - HALF_W, PANEL_CENTER.y - HALF_H, PANEL_CENTER.z);
    overlayW0 = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]);
    overlayH0 = Math.hypot(bl[0] - tl[0], bl[1] - tl[1]);
    if(overlayW0 > 1 && overlayH0 > 1){
      overlay.style.width = overlayW0 + 'px';
      overlay.style.height = overlayH0 + 'px';
    }
    root.rotation.y = savedRot;
  }

  function solveHomography(p1, p2, p3, p4){
    var x1 = p1[0], y1 = p1[1], x2 = p2[0], y2 = p2[1], x3 = p3[0], y3 = p3[1], x4 = p4[0], y4 = p4[1];
    var dx1 = x2 - x3, dx2 = x4 - x3, dx3 = x1 - x2 + x3 - x4;
    var dy1 = y2 - y3, dy2 = y4 - y3, dy3 = y1 - y2 + y3 - y4;
    var a, b, c, d, e, f, g, h;
    if(Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9){
      g = 0; h = 0;
      a = x2 - x1; b = x4 - x1; c = x1;
      d = y2 - y1; e = y4 - y1; f = y1;
    } else {
      var den = dx1 * dy2 - dx2 * dy1;
      if(Math.abs(den) < 1e-12){ den = 1e-12; }
      g = (dx3 * dy2 - dx2 * dy3) / den;
      h = (dx1 * dy3 - dx3 * dy1) / den;
      a = x2 - x1 + g * x2;
      b = x4 - x1 + h * x4;
      c = x1;
      d = y2 - y1 + g * y2;
      e = y4 - y1 + h * y4;
      f = y1;
    }
    return [a, b, c, d, e, f, g, h];
  }

  function updateOverlay(){
    if(overlayW0 < 1 || overlayH0 < 1) return;
    root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    var tl = projectLocal(PANEL_CENTER.x - HALF_W, PANEL_CENTER.y + HALF_H, PANEL_CENTER.z);
    var tr = projectLocal(PANEL_CENTER.x + HALF_W, PANEL_CENTER.y + HALF_H, PANEL_CENTER.z);
    var br = projectLocal(PANEL_CENTER.x + HALF_W, PANEL_CENTER.y - HALF_H, PANEL_CENTER.z);
    var bl = projectLocal(PANEL_CENTER.x - HALF_W, PANEL_CENTER.y - HALF_H, PANEL_CENTER.z);
    var H = solveHomography(tl, tr, br, bl);
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    var m = [
      a / overlayW0, d / overlayW0, 0, g / overlayW0,
      b / overlayH0, e / overlayH0, 0, h / overlayH0,
      0, 0, 1, 0,
      c, f, 0, 1
    ].map(function(n){ return (Math.round(n * 1e6) / 1e6); }).join(',');
    overlay.style.transform = 'matrix3d(' + m + ')';
  }

  function resize(){
    var w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    updateCamera();
    computeOverlayBase();
    updateOverlay();
  }

  /* ---------- drag / rotation ---------- */
  var targetRot = 0, currentRot = 0, velocity = 0;
  var dragging = false, tracking = false, visible = true;
  var pointerId = null, startX = 0, lastX = 0, suppressClick = false;
  var MAX_ROT = 0.36, DRAG_THRESHOLD = 6;

  stage.addEventListener('pointerdown', function(e){
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    tracking = true;
    dragging = false;
    stage.classList.remove('is-hoverable');
    pointerId = e.pointerId;
    startX = e.clientX;
    lastX = e.clientX;
    velocity = 0;
  });
  stage.addEventListener('pointermove', function(e){
    if(!tracking || e.pointerId !== pointerId) return;
    if(!dragging){
      var startDx = e.clientX - startX;
      if(Math.abs(startDx) < DRAG_THRESHOLD) return;
      dragging = true;
      var startStep = startDx * 0.0062;
      targetRot = clamp(targetRot + startStep, -MAX_ROT, MAX_ROT);
      velocity = startStep;
      lastX = e.clientX;
      stage.classList.add('is-dragging');
      stage.classList.remove('is-hoverable');
      try { stage.setPointerCapture(pointerId); } catch(err) {}
      return;
    }
    var dx = e.clientX - lastX;
    lastX = e.clientX;
    if(dx === 0) return;
    var step = dx * 0.0062;
    targetRot = clamp(targetRot + step, -MAX_ROT, MAX_ROT);
    velocity = step;
  });
  function endDrag(e){
    if(!tracking) return;
    var wasDragging = dragging;
    tracking = false;
    dragging = false;
    stage.classList.remove('is-dragging');
    if(pointerId !== null){
      try { stage.releasePointerCapture(pointerId); } catch(err) {}
    }
    if(wasDragging){
      suppressClick = true;
      stage.classList.add('is-post-drag');
      try { if(document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch(err) {}
      setTimeout(function(){ suppressClick = false; }, 120);
    }
    pointerId = null;
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', function(){
    tracking = false; dragging = false; pointerId = null;
    stage.classList.remove('is-dragging');
  });
  stage.addEventListener('lostpointercapture', function(){
    tracking = false; dragging = false; stage.classList.remove('is-dragging');
  });
  stage.addEventListener('click', function(e){
    if(!suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClick = false;
  }, true);
  window.addEventListener('pointermove', function(){
    if(!dragging){
      stage.classList.remove('is-post-drag');
      stage.classList.add('is-hoverable');
    }
  }, {passive:true});
  stage.addEventListener('dblclick', function(e){
    if(e.target && e.target.closest && e.target.closest('a,button')) return;
    targetRot = 0; velocity = 0;
  });
  canvas.addEventListener('keydown', function(e){
    if(e.key === 'ArrowLeft'){ e.preventDefault(); targetRot = clamp(targetRot - 0.1, -MAX_ROT, MAX_ROT); velocity = 0; }
    else if(e.key === 'ArrowRight'){ e.preventDefault(); targetRot = clamp(targetRot + 0.1, -MAX_ROT, MAX_ROT); velocity = 0; }
    else if(e.key === 'Home' || e.key === '0'){ e.preventDefault(); targetRot = 0; velocity = 0; }
  });

  /* ---------- loop ---------- */
  var start = performance.now();
  var lastT = start;
  var rotSmooth = 1;

  function tick(now){
    var dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if(visible){
      if(!dragging && !reduceMotion){
        if(Math.abs(velocity) > 0.00015){
          targetRot = clamp(targetRot + velocity, -MAX_ROT, MAX_ROT);
          velocity *= Math.pow(0.06, dt); /* frame-rate independent damping */
        } else { velocity = 0; }
      }
      if(reduceMotion){
        currentRot = targetRot;
      } else {
        currentRot += (targetRot - currentRot) * (1 - Math.pow(0.001, dt));
      }
      root.rotation.y = currentRot;
      var bob = (reduceMotion || dragging) ? 0 : Math.sin((now - start) / 1000 * 0.9) * 0.006;
      root.position.y = baseY + bob;
      renderer.render(scene, camera);
      updateOverlay();
    }
    requestAnimationFrame(tick);
  }

  if('IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){ visible = entry.isIntersecting; });
    }, {threshold: 0.01});
    io.observe(stage);
  }

  /* ---------- init ---------- */
  resize();
  if('ResizeObserver' in window){
    var ro = new ResizeObserver(function(){ resize(); });
    ro.observe(stage);
  } else {
    window.addEventListener('resize', resize);
  }
  stage.classList.add('is-ready');
  requestAnimationFrame(tick);
})();
