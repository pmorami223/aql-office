// Realism layer for the 3D office: Higgsfield-generated models and textures,
// image-based lighting and a Doha skyline. Runs after the main bundle.
(function () {
  "use strict";
  var O = window.__OFFICE;
  if (!O) return;
  var T = O.THREE, scene = O.scene, renderer = O.renderer, ft = O.ft;

  // ---------- Quality toggle (remembered per browser) ----------
  var hq = true;
  try { hq = localStorage.getItem("office-hq") !== "0"; } catch (e) {}
  var hdr = document.querySelector("header");
  var btn = document.createElement("button");
  btn.id = "bHQ";
  btn.className = "off";
  btn.textContent = hq ? "✨ جودة عالية" : "◻️ جودة عادية";
  btn.title = "التبديل بين العرض الواقعي والعرض الخفيف";
  btn.onclick = function () {
    try { localStorage.setItem("office-hq", hq ? "0" : "1"); } catch (e) {}
    location.reload();
  };
  var ref = document.getElementById("bTop");
  if (hdr && ref) hdr.insertBefore(btn, ref);
  if (!hq) return;

  var A = "assets/";
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8;
  var texLoader = new T.TextureLoader();
  function tex(name, rx, ry, srgb) {
    var t = texLoader.load(A + name);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = Math.min(8, maxAniso);
    if (srgb !== false) t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  // ---------- Lighting ----------
  renderer.toneMappingExposure = 1.0;
  scene.traverse(function (o) {
    if (o.isHemisphereLight) o.intensity = 0.75;
    if (o.isDirectionalLight) { o.intensity = 2.6; o.color.set("#fff1dc"); o.shadow.radius = 3; }
  });
  (function envMap() {
    var room = new T.Scene();
    var box = new T.Mesh(new T.BoxGeometry(30, 12, 30), new T.MeshBasicMaterial({ color: "#8f969e", side: T.BackSide }));
    box.position.y = 5; room.add(box);
    function panel(w, h, x, y, z, ry, c, k) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) }));
      m.position.set(x, y, z); m.rotation.y = ry || 0; room.add(m);
    }
    panel(26, 6, 0, 5, -14.9, 0, "#ffffff", 3.2);           // window wall
    panel(26, 6, -14.9, 5, 0, Math.PI / 2, "#fff4e2", 2.4); // side windows
    var ceil = new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshBasicMaterial({ color: new T.Color("#ffffff").multiplyScalar(1.6) }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = 10.9; room.add(ceil);
    var pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(room, 0.04).texture;
    if ("environmentIntensity" in scene) scene.environmentIntensity = 0.55;
    pm.dispose();
  })();
  var sky = new T.Color("#cfe2f1");
  scene.background = sky;
  if (scene.fog) { scene.fog.color = sky; scene.fog.near = 80; scene.fog.far = 160; }

  // ---------- Surfaces ----------
  var floorTex = tex("floor.jpg", 11, 9);
  scene.traverse(function (o) {
    if (o.isMesh && o.material && o.material.map === O.floorTex) {
      o.material.map = floorTex; o.material.roughness = 0.42; o.material.needsUpdate = true;
    }
  });
  var wm = O.wallMat;
  wm.map = tex("wall.jpg", 10, 1); wm.color.set("#f6f2ec"); wm.roughness = 0.85; wm.needsUpdate = true;

  var marbleTex = tex("marble.jpg", 3, 2);
  var carpetBase = tex("carpet.jpg", 1, 1);
  // Department floor zones are thin boxes (h = 0.02) lying on the floor.
  var zones = [];
  scene.children.forEach(function (o) {
    if (o.isMesh && o.geometry && o.geometry.type === "BoxGeometry" && Math.abs(o.position.y - 0.01) < 0.002 &&
        o.geometry.parameters.height <= 0.021) zones.push(o);
  });
  zones.forEach(function (z) {
    var p = z.geometry.parameters, isMgmt = Math.abs(z.position.x) < 0.1 && z.position.z < -10;
    var m = z.material.clone();
    if (isMgmt) {
      m.map = marbleTex.clone(); m.map.repeat.set(p.width / 3, p.depth / 3); m.color.set("#ffffff"); m.roughness = 0.22; m.metalness = 0;
    } else {
      m.map = carpetBase.clone(); m.map.repeat.set(p.width / 2.5, p.depth / 2.5); m.map.needsUpdate = true; m.roughness = 0.98;
    }
    m.needsUpdate = true; z.material = m; z.receiveShadow = true;
  });
  var mt = ft("#f7f7f5", { r: .35 }); // meeting table top
  mt.map = tex("marble.jpg", 1.5, 0.6); mt.color.set("#ffffff"); mt.roughness = 0.2; mt.needsUpdate = true;

  // ---------- Windows: Doha skyline ----------
  var skyTex = texLoader.load(A + "skyline.jpg");
  skyTex.colorSpace = T.SRGBColorSpace;
  var back = [], side = [];
  scene.children.forEach(function (o) {
    if (o.isMesh && o.material === O.winMat) (Math.abs(o.position.z + 16.97) < 0.05 ? back : side).push(o);
  });
  function skyline(list, key, flip) {
    list.sort(function (a, b) { return a.position[key] - b.position[key]; });
    var n = list.length;
    list.forEach(function (w, i) {
      var t = skyTex.clone();
      t.repeat.set((flip ? -1 : 1) / n, 0.29);
      t.offset.set(flip ? (n - i) / n : i / n, 0.36);
      t.wrapS = T.RepeatWrapping; t.needsUpdate = true;
      w.material = new T.MeshBasicMaterial({ map: t });
      w.castShadow = false;
    });
  }
  skyline(back, "x", false);
  skyline(side, "z", true);

  // ---------- Aql logo wall behind the GM office ----------
  (function logoWall() {
    var panelMat = new T.MeshStandardMaterial({ map: tex("marble.jpg", 1, 1), roughness: 0.25 });
    var p = new T.Mesh(new T.BoxGeometry(2.1, 1.7, 0.06), panelMat);
    p.position.set(1.0, 2.0, -16.97); p.receiveShadow = true; scene.add(p);
    var lg = texLoader.load(A + "logo.jpg"); lg.colorSpace = T.SRGBColorSpace;
    var logo = new T.Mesh(new T.PlaneGeometry(1.25, 1.25), new T.MeshBasicMaterial({ map: lg }));
    logo.position.set(1.0, 2.0, -16.918); scene.add(logo);
    var trim = new T.Mesh(new T.BoxGeometry(1.33, 1.33, 0.01), new T.MeshStandardMaterial({ color: "#C9A04E", metalness: 0.9, roughness: 0.3 }));
    trim.position.set(1.0, 2.0, -16.935); scene.add(trim);
  })();

  // ---------- Minimal GLB loader (single-mesh Rodin exports) ----------
  function loadGLB(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + " " + r.status); return r.arrayBuffer(); }).then(function (buf) {
      var dv = new DataView(buf), jl = dv.getUint32(12, true);
      var json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
      var binOff = 20 + jl + 8;
      function view(i) { var v = json.bufferViews[i]; return { off: binOff + (v.byteOffset || 0), len: v.byteLength }; }
      function acc(i) {
        var a = json.accessors[i], v = view(a.bufferView), n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
        var C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
        return new C(buf.slice(v.off + (a.byteOffset || 0), v.off + (a.byteOffset || 0) + a.count * n * C.BYTES_PER_ELEMENT));
      }
      var prim = json.meshes[0].primitives[0], at = prim.attributes, g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(acc(at.POSITION), 3));
      if (at.NORMAL != null) g.setAttribute("normal", new T.BufferAttribute(acc(at.NORMAL), 3));
      if (at.TEXCOORD_0 != null) g.setAttribute("uv", new T.BufferAttribute(acc(at.TEXCOORD_0), 2));
      if (prim.indices != null) g.setIndex(new T.BufferAttribute(acc(prim.indices), 1));
      if (at.NORMAL == null) g.computeVertexNormals();
      function image(ti, srgb) {
        if (!ti) return Promise.resolve(null);
        var im = json.images[json.textures[ti.index].source], v = view(im.bufferView);
        return createImageBitmap(new Blob([new Uint8Array(buf, v.off, v.len)], { type: im.mimeType }), { imageOrientation: "none" })
          .then(function (bm) { var t = new T.Texture(bm); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; });
      }
      var mat = json.materials[prim.material || 0] || {}, pbr = mat.pbrMetallicRoughness || {};
      return Promise.all([image(pbr.baseColorTexture, true), image(pbr.metallicRoughnessTexture, false), image(mat.normalTexture, false)]).then(function (t) {
        var m = new T.MeshStandardMaterial({
          map: t[0], roughnessMap: t[1], metalnessMap: t[1], normalMap: t[2],
          roughness: pbr.roughnessFactor != null ? pbr.roughnessFactor : 1,
          metalness: pbr.metallicFactor != null ? pbr.metallicFactor : 1
        });
        g.computeBoundingBox();
        var b = g.boundingBox, c = new T.Vector3(); b.getCenter(c);
        g.translate(-c.x, -b.min.y, -c.z); // centred on x/z, standing on y = 0
        g.computeBoundingBox();
        return { geo: g, mat: m, size: g.boundingBox.getSize(new T.Vector3()) };
      });
    });
  }

  // Place a model in `parent`. dims = target size in the model's own frame:
  // {h} = uniform by height, {w} = uniform by width, {x,y,z} = exact box.
  function place(M, parent, pos, ry, dims) {
    var s = M.size, sc;
    if (dims.x != null) sc = [dims.x / s.x, dims.y / s.y, dims.z / s.z];
    else { var k = dims.h != null ? dims.h / s.y : dims.w / s.x; sc = [k, k, k]; }
    var mesh = new T.Mesh(M.geo, M.mat);
    mesh.scale.set(sc[0], sc[1], sc[2]);
    mesh.castShadow = true; mesh.receiveShadow = true;
    var g = new T.Group(); g.add(mesh);
    g.position.set(pos[0], pos[1], pos[2]); g.rotation.y = ry || 0;
    g.userData.hq = true;
    parent.add(g);
    return g;
  }
  function hide(o) { o.visible = false; }

  // GLB models (in the claude.ai artifact these are served as /_blob/ assets).
  var GLB = {
    desk: "assets/models/desk.glb",
    chair: "assets/models/chair.glb",
    monitor: "assets/models/monitor.glb",
    sofa: "assets/models/sofa.glb",
    plant: "assets/models/plant.glb",
    coffee: "assets/models/coffee.glb"
  };
  var names = ["desk", "chair", "monitor", "sofa", "plant", "coffee"];
  Promise.all(names.map(function (n) { return loadGLB(GLB[n]); })).then(function (L) {
    var M = {}; names.forEach(function (n, i) { M[n] = L[i]; });

    // Desks: replace the procedural top and legs inside each station.
    var tops = [ft("#f3efe6", { r: .5 }), ft("#5b3b28", { r: .5 })];
    var legs = [ft("#9aa1ab", { m: .55, r: .4 }), ft("#3b2a1e", { m: .55, r: .4 })];
    Object.keys(O.stations).forEach(function (id) {
      var st = O.stations[id].st, exec = id.slice(0, 2) === "01", found = false;
      st.children.forEach(function (c) {
        if (c.isMesh && (tops.indexOf(c.material) >= 0 || legs.indexOf(c.material) >= 0)) { hide(c); found = true; }
      });
      if (found) place(M.desk, st, [0, 0, 0], Math.PI / 2, exec ? { x: 1.05, y: 0.76, z: 2.3 } : { x: 0.8, y: 0.76, z: 1.6 });
    });

    var chairs = [], monitors = [], plants = [];
    scene.traverse(function (o) {
      var k = o.userData && o.userData.kind;
      if (k === "chair" || k === "chairX") chairs.push(o);
      else if (k === "monitor") monitors.push(o);
      else if (k === "plant") plants.push(o);
    });
    chairs.forEach(function (c) {
      c.children.slice().forEach(hide);
      place(M.chair, c, [0, 0, 0], 0, { h: c.userData.kind === "chairX" ? 1.22 : 1.05 });
    });
    monitors.forEach(function (m) {
      var scr = null;
      m.children.slice().forEach(function (c) { if (c.userData.screen) scr = c; else hide(c); });
      place(M.monitor, m, [0, 0.775, 0.04], Math.PI, { w: 0.645 });
      if (scr) { scr.position.y = 1.142; scr.position.z = 0.012; scr.scale.set(0.6 / 0.57, 0.35 / 0.33, 1); }
    });
    plants.forEach(function (p) {
      p.children.slice().forEach(hide);
      place(M.plant, p, [0, 0, 0], Math.random() * Math.PI * 2, { h: 1.5 });
    });

    // Lounge: sofas and coffee machine.
    var te = O.lounge, cushions = [ft("#e9c46a", { r: .9 }), ft("#e76f51", { r: .9 })], coffee = ft("#2d3035", { m: .6, r: .35 });
    te.children.forEach(function (c) {
      if (!c.isMesh) return;
      if (c.material === O.Za || c.material === O.ag || cushions.indexOf(c.material) >= 0 || c.material === coffee) hide(c);
    });
    place(M.sofa, te, [11.5, 0, 14.62], Math.PI, { x: 3.7, y: 0.86, z: 1.0 });
    place(M.sofa, te, [9.05, 0, 12.95], Math.PI / 2, { x: 2.35, y: 0.86, z: 1.0 });
    place(M.coffee, te, [8.5, 1.045, 19.72], Math.PI, { w: 0.55 });

    document.body.dataset.hq = "ready";
  }).catch(function (e) {
    console.error("[office-hq]", e);
    document.body.dataset.hq = "failed";
  });
})();
