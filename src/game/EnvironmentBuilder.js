import * as THREE from 'three';

export const ROAD_WIDTH = 16; // 4 lanes (-6, -2, +2, +6)
export const LANE_CENTERS = [-5.8, -1.95, 1.95, 5.8];
const CHUNK_LENGTH = 45;
const NUM_CHUNKS = 14;

/**
 * Procedural 3D Environment Builder
 * Supports 6 distinct locations with recycled roadside chunks, sky/fog, lighting, and weather particles.
 */
export class EnvironmentBuilder {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.chunks = [];
    this.weatherPoints = null;
    this.location = null;
    this.quality = 'medium';
    this.curvePhase = 0;

    // Shared procedural road texture
    this.roadTexture = this._createRoadTexture(false);
    this.nightRoadTexture = this._createRoadTexture(true);
  }

  _createRoadTexture(isNight) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Asphalt base
    ctx.fillStyle = isNight ? '#121624' : '#262a33';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle grain
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const a = Math.random() * 0.08;
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Outer shoulder lines
    ctx.fillStyle = isNight ? '#00e5ff' : '#e2e8f0';
    ctx.fillRect(14, 0, 8, 512);
    ctx.fillRect(490, 0, 8, 512);

    // Center double yellow/magenta line
    ctx.fillStyle = isNight ? '#ff2a85' : '#f59e0b';
    ctx.fillRect(249, 0, 5, 512);
    ctx.fillRect(258, 0, 5, 512);

    // Dashed lane dividers
    ctx.fillStyle = isNight ? 'rgba(0, 229, 255, 0.7)' : 'rgba(255, 255, 255, 0.75)';
    for (let y = 20; y < 512; y += 96) {
      ctx.fillRect(132, y, 6, 46);
      ctx.fillRect(374, y, 6, 46);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    tex.anisotropy = 4;
    return tex;
  }

  _createSkyBackdrop(loc) {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#' + loc.skyTop.toString(16).padStart(6, '0'));
    grad.addColorStop(0.65, '#' + loc.skyHorizon.toString(16).padStart(6, '0'));
    grad.addColorStop(1, '#' + loc.fogColor.toString(16).padStart(6, '0'));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2, 256);
    const tex = new THREE.CanvasTexture(canvas);
    this.scene.background = tex;
  }

  build(location, quality = 'medium') {
    this.clear();
    this.location = location;
    this.quality = quality;

    this._createSkyBackdrop(location);
    this.scene.fog = new THREE.FogExp2(location.fogColor, location.fogDensity);

    // Build recycled chunks along -Z (forward)
    const count = quality === 'low' ? 10 : NUM_CHUNKS;
    for (let i = 0; i < count; i++) {
      const chunk = this._createChunk(location, quality);
      chunk.position.z = -i * CHUNK_LENGTH + CHUNK_LENGTH;
      this.group.add(chunk);
      this.chunks.push(chunk);
    }

    // Weather particles
    if (location.weather !== 'none') {
      this._createWeather(location, quality);
    }
  }

  _createChunk(loc, quality) {
    const chunk = new THREE.Group();

    // Road Plane
    const roadMat = new THREE.MeshStandardMaterial({
      map: loc.isNight ? this.nightRoadTexture : this.roadTexture,
      roughness: loc.id === 'snow' ? 0.35 : (loc.isNight ? 0.42 : 0.78),
      metalness: loc.id === 'snow' ? 0.25 : 0.08
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    chunk.add(road);

    // Terrain / Ground Plane on both sides
    const groundMat = new THREE.MeshStandardMaterial({
      color: loc.groundColor,
      roughness: 0.92,
      metalness: 0.02
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, CHUNK_LENGTH), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    ground.receiveShadow = true;
    chunk.add(ground);

    // Side Curbs / Guardrails
    const railMat = new THREE.MeshStandardMaterial({
      color: loc.isNight ? 0x1e293b : 0x94a3b8,
      metalness: 0.6,
      roughness: 0.35
    });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.65, CHUNK_LENGTH), railMat);
      rail.position.set(side * (ROAD_WIDTH / 2 + 0.55), 0.32, 0);
      chunk.add(rail);

      if (loc.isNight) {
        const neonStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.1, CHUNK_LENGTH),
          new THREE.MeshBasicMaterial({ color: side === -1 ? 0x00e5ff : 0xff2a85 })
        );
        neonStrip.position.set(side * (ROAD_WIDTH / 2 + 0.36), 0.52, 0);
        chunk.add(neonStrip);
      }
    }

    // Location-specific Props
    const density = quality === 'low' ? 0.6 : (quality === 'high' ? 1.2 : 1.0);
    if (loc.id === 'city' || loc.id === 'night') {
      this._populateCity(chunk, loc.isNight, density);
    } else if (loc.id === 'mountain') {
      this._populateMountain(chunk, density);
    } else if (loc.id === 'desert') {
      this._populateDesert(chunk, density);
    } else if (loc.id === 'forest') {
      this._populateForest(chunk, density);
    } else if (loc.id === 'snow') {
      this._populateSnow(chunk, density);
    }

    return chunk;
  }

  _populateCity(chunk, isNight, density) {
    const count = Math.round(4 * density);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 });
    const lampMat = new THREE.MeshBasicMaterial({ color: isNight ? 0x00e5ff : 0xfff8e1 });

    // Streetlights
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.5, 6), poleMat);
      pole.position.set(side * (ROAD_WIDTH / 2 + 1.4), 3.75, 0);
      chunk.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), poleMat);
      arm.position.set(side * (ROAD_WIDTH / 2 + 0.5), 7.4, 0);
      chunk.add(arm);

      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.35), lampMat);
      lamp.position.set(side * (ROAD_WIDTH / 2 - 0.3), 7.3, 0);
      chunk.add(lamp);
    }

    // Skyscrapers
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const w = 7 + Math.random() * 10;
        const h = 16 + Math.random() * 44;
        const d = 8 + Math.random() * 10;
        const bColor = isNight
          ? (Math.random() > 0.5 ? 0x0f172a : 0x1e1b4b)
          : (Math.random() > 0.5 ? 0x64748b : 0x475569);
        const bMat = new THREE.MeshStandardMaterial({
          color: bColor,
          roughness: 0.35,
          metalness: 0.5
        });
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
        const xOffset = ROAD_WIDTH / 2 + 7 + w / 2 + Math.random() * 24;
        const zOffset = -CHUNK_LENGTH / 2 + (i + 0.5) * (CHUNK_LENGTH / count);
        bldg.position.set(side * xOffset, h / 2, zOffset);
        chunk.add(bldg);

        if (isNight) {
          const neonColors = [0x00e5ff, 0xff2a85, 0xa855f7, 0xffb300];
          const nc = neonColors[Math.floor(Math.random() * neonColors.length)];
          const glow = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.15, 0.45, d + 0.15),
            new THREE.MeshBasicMaterial({ color: nc })
          );
          glow.position.set(bldg.position.x, h - 1.2, zOffset);
          chunk.add(glow);
        }
      }
    }
  }

  _populateMountain(chunk, density) {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5346, roughness: 0.92 });
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.85 });

    for (const side of [-1, 1]) {
      // Mountain Peaks
      const peakH = 22 + Math.random() * 34;
      const peakR = 16 + Math.random() * 16;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(peakR, peakH, 6), Math.random() > 0.5 ? rockMat : peakMat);
      peak.position.set(side * (ROAD_WIDTH / 2 + 24 + Math.random() * 25), peakH / 2 - 1, (Math.random() - 0.5) * CHUNK_LENGTH);
      chunk.add(peak);

      // Pine Trees along roadside
      const trees = Math.round(5 * density);
      for (let i = 0; i < trees; i++) {
        const tree = this._createPineTree(0x1e4d2b);
        tree.position.set(
          side * (ROAD_WIDTH / 2 + 3.5 + Math.random() * 14),
          0,
          -CHUNK_LENGTH / 2 + Math.random() * CHUNK_LENGTH
        );
        chunk.add(tree);
      }
    }
  }

  _populateDesert(chunk, density) {
    const duneMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.95 });
    const mesaMat = new THREE.MeshStandardMaterial({ color: 0xa44a3f, roughness: 0.88 });
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.8 });

    for (const side of [-1, 1]) {
      // Sand Dunes / Mesas
      const isMesa = Math.random() > 0.55;
      if (isMesa) {
        const mh = 12 + Math.random() * 18;
        const mesa = new THREE.Mesh(new THREE.CylinderGeometry(8, 14, mh, 7), mesaMat);
        mesa.position.set(side * (ROAD_WIDTH / 2 + 28 + Math.random() * 30), mh / 2 - 1, (Math.random() - 0.5) * CHUNK_LENGTH);
        chunk.add(mesa);
      } else {
        const dune = new THREE.Mesh(new THREE.SphereGeometry(14 + Math.random() * 10, 8, 6), duneMat);
        dune.scale.set(1.4, 0.38, 1.2);
        dune.position.set(side * (ROAD_WIDTH / 2 + 18 + Math.random() * 25), 0.5, (Math.random() - 0.5) * CHUNK_LENGTH);
        chunk.add(dune);
      }

      // Cacti
      const cactiCount = Math.round(3 * density);
      for (let i = 0; i < cactiCount; i++) {
        const cactus = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 3.2, 6), cactusMat);
        stem.position.y = 1.6;
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.2, 6), cactusMat);
        arm.position.set(0.45, 2.0, 0);
        arm.rotation.z = -0.5;
        cactus.add(stem, arm);
        cactus.position.set(
          side * (ROAD_WIDTH / 2 + 4 + Math.random() * 16),
          0,
          -CHUNK_LENGTH / 2 + Math.random() * CHUNK_LENGTH
        );
        chunk.add(cactus);
      }
    }
  }

  _populateForest(chunk, density) {
    const trees = Math.round(9 * density);
    for (const side of [-1, 1]) {
      for (let i = 0; i < trees; i++) {
        const shade = Math.random() > 0.5 ? 0x1b4332 : 0x2d6a4f;
        const tree = this._createPineTree(shade);
        const s = 0.85 + Math.random() * 0.75;
        tree.scale.set(s, s, s);
        tree.position.set(
          side * (ROAD_WIDTH / 2 + 3 + Math.random() * 32),
          0,
          -CHUNK_LENGTH / 2 + Math.random() * CHUNK_LENGTH
        );
        chunk.add(tree);
      }
    }
  }

  _populateSnow(chunk, density) {
    const peakMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
    for (const side of [-1, 1]) {
      const peakH = 26 + Math.random() * 32;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(18 + Math.random() * 12, peakH, 6), peakMat);
      peak.position.set(side * (ROAD_WIDTH / 2 + 25 + Math.random() * 25), peakH / 2 - 1, (Math.random() - 0.5) * CHUNK_LENGTH);
      chunk.add(peak);

      const trees = Math.round(5 * density);
      for (let i = 0; i < trees; i++) {
        const tree = this._createPineTree(0xdbeafe);
        tree.position.set(
          side * (ROAD_WIDTH / 2 + 3.5 + Math.random() * 18),
          0,
          -CHUNK_LENGTH / 2 + Math.random() * CHUNK_LENGTH
        );
        chunk.add(tree);
      }
    }
  }

  _createPineTree(foliageColor) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.38, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.95 })
    );
    trunk.position.y = 1.1;
    const crown1 = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 4.8, 7),
      new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.85 })
    );
    crown1.position.y = 4.0;
    const crown2 = new THREE.Mesh(
      new THREE.ConeGeometry(1.5, 3.6, 7),
      new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.85 })
    );
    crown2.position.y = 6.2;
    g.add(trunk, crown1, crown2);
    return g;
  }

  _createWeather(loc, quality) {
    const count = quality === 'low' ? 220 : (quality === 'high' ? 800 : 480);
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 60;
      positions[i * 3 + 1] = Math.random() * 25;
      positions[i * 3 + 2] = -Math.random() * 90 + 15;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    let color = 0xffffff;
    let size = 0.25;
    if (loc.weather === 'dust') { color = 0xf4d58d; size = 0.22; }
    else if (loc.weather === 'leaves') { color = 0x80ed99; size = 0.24; }
    else if (loc.weather === 'neon') { color = 0x00e5ff; size = 0.18; }

    const mat = new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0.75
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.group.add(this.weatherPoints);
  }

  /**
   * Advances road chunks and weather particles seamlessly at player speed
   */
  update(dt, forwardSpeed) {
    const moveZ = forwardSpeed * dt;
    this.curvePhase += moveZ * (this.location ? this.location.curveStrength : 0.0005);

    const totalLength = this.chunks.length * CHUNK_LENGTH;
    for (const chunk of this.chunks) {
      chunk.position.z += moveZ;
      if (chunk.position.z > CHUNK_LENGTH * 1.5) {
        chunk.position.z -= totalLength;
      }
    }

    // Update weather particles
    if (this.weatherPoints) {
      const pos = this.weatherPoints.geometry.attributes.position;
      const fallSpeed = this.location.weather === 'snow' ? 6.5 : (this.location.weather === 'neon' ? 18 : 3.5);
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - fallSpeed * dt;
        let z = pos.getZ(i) + moveZ * 0.85;
        if (y < 0) y = 24;
        if (z > 15) z = -85;
        pos.setY(i, y);
        pos.setZ(i, z);
      }
      pos.needsUpdate = true;
    }
  }

  /**
   * Returns subtle scenic lateral curve force for winding roads
   */
  getRoadCurveForce() {
    if (!this.location) return 0;
    return Math.sin(this.curvePhase) * (this.location.curveStrength * 3600);
  }

  clear() {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.chunks = [];
    this.weatherPoints = null;
  }
}
