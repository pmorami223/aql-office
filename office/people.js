// Realistic animated employees (Higgsfield / Meshy rigged characters).
// Loaded after enhance.js. Each employee keeps the original walking/sitting
// logic; only the look changes. The procedural figure is moved to an
// invisible layer and a skinned character plays walk / sit / idle clips that
// follow the figure's current pose.
(function () {
  "use strict";
  var O = window.__OFFICE;
  if (!O) return;
  try { if (localStorage.getItem("office-hq") === "0") return; } catch (e) {}
  var T = O.THREE, scene = O.scene;
  // One GLB per look, each holding the clips "walk", "sit" and "idle" (in the claude.ai artifact these are /_blob/ assets).
  var CH = {
    m1: "assets/characters/char_m1.glb", // white thobe, red shemagh
    m2: "assets/characters/char_m2.glb", // white thobe, white ghutra
    gm: "assets/characters/char_gm.glb", // GM: bisht over thobe
    f1: "assets/characters/char_f1.glb", // black abaya, black hijab
    f2: "assets/characters/char_f2.glb"  // black abaya, navy hijab
  };
  // Sitting clip puts the hips off the character origin; these shifts put them on the chair.
  var SIT = { m1: [-0.232, 0, 0.29], m2: [-0.221, 0, 0.27], gm: [-0.219, 0, 0.12], f1: [-0.237, 0, 0.59], f2: [-0.233, 0, 0.70] };

  var san = function (n) { return T.PropertyBinding.sanitizeNodeName(n || ""); };

  function parseGLB(buf) {
    var dv = new DataView(buf), jl = dv.getUint32(12, true);
    var json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
    var binOff = 20 + jl + 8;
    function acc(i) {
      var a = json.accessors[i], v = json.bufferViews[a.bufferView];
      var n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
      var C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
      var off = binOff + (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || 0, es = n * C.BYTES_PER_ELEMENT;
      if (!stride || stride === es) return new C(buf.slice(off, off + a.count * es));
      var out = new C(a.count * n), src = new DataView(buf);
      for (var k = 0; k < a.count; k++) out.set(new C(buf.slice(off + k * stride, off + k * stride + es)), k * n);
      return out;
    }
    return { json: json, buf: buf, binOff: binOff, acc: acc };
  }
  function fetchGLB(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + " " + r.status); return r.arrayBuffer(); }).then(parseGLB);
  }
  function loadImage(G, ti, srgb) {
    if (!ti) return Promise.resolve(null);
    var j = G.json, im = j.images[j.textures[ti.index].source], v = j.bufferViews[im.bufferView];
    var bytes = new Uint8Array(G.buf, G.binOff + (v.byteOffset || 0), v.byteLength);
    return createImageBitmap(new Blob([bytes], { type: im.mimeType }), { imageOrientation: "none" }).then(function (bm) {
      var t = new T.Texture(bm); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
    });
  }
  function clips(G) {
    var j = G.json;
    return (j.animations || []).map(function (an, ai) {
      var tracks = [];
      an.channels.forEach(function (ch) {
        var node = j.nodes[ch.target.node]; if (!node) return;
        var s = an.samplers[ch.sampler], times = G.acc(s.input), vals = G.acc(s.output);
        if (!(vals instanceof Float32Array)) vals = Float32Array.from(vals);
        var name = san(node.name || "node" + ch.target.node), p = ch.target.path;
        if (p === "rotation") tracks.push(new T.QuaternionKeyframeTrack(name + ".quaternion", times, vals));
        else if (p === "translation") tracks.push(new T.VectorKeyframeTrack(name + ".position", times, vals));
        else if (p === "scale") tracks.push(new T.VectorKeyframeTrack(name + ".scale", times, vals));
      });
      return new T.AnimationClip(an.name || "clip" + ai, -1, tracks);
    });
  }

  // Build shared resources once per variant; instances rebuild only the node tree.
  function prepare(G) {
    var j = G.json, meshIdx = -1;
    j.nodes.forEach(function (n, i) { if (n.mesh != null && n.skin != null && meshIdx < 0) meshIdx = i; });
    if (meshIdx < 0) throw new Error("no skinned mesh");
    var prim = j.meshes[j.nodes[meshIdx].mesh].primitives[0], at = prim.attributes, g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(G.acc(at.POSITION), 3));
    if (at.NORMAL != null) g.setAttribute("normal", new T.BufferAttribute(G.acc(at.NORMAL), 3)); else g.computeVertexNormals();
    if (at.TEXCOORD_0 != null) g.setAttribute("uv", new T.BufferAttribute(G.acc(at.TEXCOORD_0), 2));
    g.setAttribute("skinIndex", new T.BufferAttribute(G.acc(at.JOINTS_0), 4));
    var w = G.acc(at.WEIGHTS_0);
    if (!(w instanceof Float32Array)) { var d = w instanceof Uint8Array ? 255 : 65535; w = Float32Array.from(w, function (x) { return x / d; }); }
    g.setAttribute("skinWeight", new T.BufferAttribute(w, 4));
    if (prim.indices != null) g.setIndex(new T.BufferAttribute(G.acc(prim.indices), 1));
    var mat = j.materials[prim.material || 0] || {}, pbr = mat.pbrMetallicRoughness || {};
    var skin = j.skins[j.nodes[meshIdx].skin];
    var ibm = skin.inverseBindMatrices != null ? G.acc(skin.inverseBindMatrices) : null;
    return Promise.all([loadImage(G, pbr.baseColorTexture, true), loadImage(G, mat.normalTexture, false)]).then(function (t) {
      var m = new T.MeshStandardMaterial({ map: t[0], normalMap: t[1], roughness: 0.8, metalness: 0 });
      if (pbr.baseColorFactor) m.color.setRGB(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2]);
      return { json: j, geo: g, mat: m, meshIdx: meshIdx, skin: skin, ibm: ibm, clips: {} };
    });
  }
  function roots(j) {
    var sc = j.scenes ? j.scenes[j.scene || 0] : null;
    if (sc) return sc.nodes;
    var child = {}; j.nodes.forEach(function (n) { (n.children || []).forEach(function (c) { child[c] = 1; }); });
    return j.nodes.map(function (_, i) { return i; }).filter(function (i) { return !child[i]; });
  }
  function instance(P) {
    var j = P.json, objs = [], jointSet = {};
    P.skin.joints.forEach(function (i) { jointSet[i] = 1; });
    var mesh = null;
    function build(i) {
      var n = j.nodes[i], o;
      if (i === P.meshIdx) { o = mesh = new T.SkinnedMesh(P.geo, P.mat); }
      else o = jointSet[i] ? new T.Bone() : new T.Object3D();
      o.name = san(n.name || "node" + i);
      if (n.matrix) { new T.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale); }
      else {
        if (n.translation) o.position.fromArray(n.translation);
        if (n.rotation) o.quaternion.fromArray(n.rotation);
        if (n.scale) o.scale.fromArray(n.scale);
      }
      objs[i] = o;
      (n.children || []).forEach(function (c) { o.add(build(c)); });
      return o;
    }
    var root = new T.Group();
    roots(j).forEach(function (i) { root.add(build(i)); });
    root.updateMatrixWorld(true);
    var bones = P.skin.joints.map(function (i) { return objs[i]; });
    var inv = bones.map(function (b, k) { return P.ibm ? new T.Matrix4().fromArray(P.ibm, k * 16) : new T.Matrix4(); });
    // glTF skinning ignores the mesh node's own transform (the armature's 0.01 scale):
    // bind with identity, as three's GLTFLoader does.
    mesh.normalizeSkinWeights();
    mesh.bind(new T.Skeleton(bones, inv), new T.Matrix4());
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    return { root: root, mesh: mesh };
  }

  var variants = Object.keys(CH);
  Promise.all(variants.map(function (v) {
    return fetchGLB(CH[v]).then(function (G) {
      return prepare(G).then(function (P) {
        clips(G).forEach(function (c) { P.clips[c.name] = c; });
        return P;
      });
    });
  })).then(function (list) {
    var V = {}; variants.forEach(function (v, i) { V[v] = list[i]; });
    var people = [];
    var men = 0, women = 0;
    Object.keys(O.stations).forEach(function (id) {
      var st = O.stations[id], person = st.person, rec = person.userData.rec;
      var female = !!(O.female && O.female.has(id.slice(0, 2)));
      var v = id.slice(0, 2) === "01" ? "gm" : female ? (women++ % 2 ? "f2" : "f1") : (men++ % 2 ? "m2" : "m1");
      var P = V[v]; if (!P) return;
      person.traverse(function (o) { if (o.isMesh) o.layers.set(1); });
      var inst = instance(P);
      var holder = new T.Group(); holder.add(inst.root); holder.userData.hq = true;
      person.add(holder);
      var mixer = new T.AnimationMixer(inst.root), acts = {};
      ["walk", "sit", "idle"].forEach(function (k) { if (P.clips[k]) { acts[k] = mixer.clipAction(P.clips[k]); acts[k].setLoop(T.LoopRepeat, Infinity); } });
      var cur = null;
      function set(k) {
        if (k === cur || !acts[k]) return;
        var a = acts[k]; a.reset(); a.time = Math.random() * a.getClip().duration; a.play();
        if (cur && acts[cur]) acts[cur].crossFadeTo(a, 0.35, false); else a.setEffectiveWeight(1);
        cur = k; var o = k === "sit" ? SIT[v] : [0, 0, 0]; holder.position.set(o[0], o[1], o[2]);
      }
      people.push({ rec: rec, set: set, mixer: mixer });
      set(rec.robe.visible ? (rec.walking ? "walk" : "idle") : "sit");
    });
    var clock = new T.Clock();
    (function loop() {
      var dt = Math.min(0.1, clock.getDelta());
      if (!document.hidden) people.forEach(function (p) {
        var r = p.rec; p.set(r.robe.visible ? (r.walking ? "walk" : "idle") : "sit");
        p.mixer.update(dt);
      });
      requestAnimationFrame(loop);
    })();
    document.body.dataset.people = "ready";
  }).catch(function (e) { console.error("[office-people]", e); document.body.dataset.people = "failed"; });
})();
