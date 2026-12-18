import * as THREE from 'three';
import { buildPlayerCar, buildTrafficCar } from './CarBuilder.js';
import { EnvironmentBuilder, LANE_CENTERS } from './EnvironmentBuilder.js';
import { PhysicsEngine } from './PhysicsEngine.js';

/**
 * Core 3D Game Engine (Three.js + WebGL)
 * Manages scene, lighting, shadows, cameras (Chase / Cockpit / Garage Orbit),
 * player car animations, traffic spawning, scoring, and performance quality.
 */
export class GameEngine {
  constructor(containerEl, audioEngine) {
    this.container = containerEl;
    this.audio = audioEngine;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 420);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.45);
    this.sunLight.position.set(22, 38, 18);
    this.sunLight.shadow.camera.left = -26;
    this.sunLight.shadow.camera.right = 26;
    this.sunLight.shadow.camera.top = 30;
    this.sunLight.shadow.camera.bottom = -30;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    this.scene.add(this.sunLight);

    // Subsystems
    this.env = new EnvironmentBuilder(this.scene);
    this.physics = new PhysicsEngine();

    // State
    this.mode = 'menu'; // 'menu' | 'garage' | 'playing' | 'paused' | 'gameover'
    this.cameraView = 'chase'; // 'chase' | 'cockpit'
    this.quality = 'medium';
    this.carSpec = null;
    this.carColor = null;
    this.underglowEnabled = true;
    this.location = null;
    this.playerCar = null;

    // Traffic & Score
    this.traffic = [];
    this.spawnTimer = 0;
    this.score = 0;
    this.nearMisses = 0;
    this.orbitAngle = 0.6;

    // Callbacks
    this.onNearMiss = null;
    this.onCrash = null;

    this.applyQuality('medium');
    window.addEventListener('resize', () => this._onResize());
  }

  applyQuality(quality) {
    this.quality = quality;
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.sunLight.shadow.mapSize.set(1024, 1024);
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.sunLight.shadow.mapSize.set(2048, 2048);
    }
    this.sunLight.castShadow = quality !== 'low';
    if (this.location) {
      this.env.build(this.location, this.quality);
    }
  }

  setLocation(location) {
    this.location = location;
    this.env.build(location, this.quality);
    this.sunLight.color.setHex(location.sunColor);
    this.sunLight.intensity = location.sunIntensity;
    this.hemiLight.intensity = location.ambientIntensity;
    if (this.playerCar) {
      this.playerCar.headlightBeam.intensity = location.isNight ? 3.8 : 0.4;
    }
  }

  setPlayerCar(carSpec, customColor, enableUnderglow = true) {
    this.carSpec = carSpec;
    this.carColor = customColor || carSpec.defaultColor;
    this.underglowEnabled = enableUnderglow;

    if (this.playerCar) {
      this.scene.remove(this.playerCar.root);
    }
    this.playerCar = buildPlayerCar(carSpec, this.carColor, enableUnderglow);
    this.playerCar.headlightBeam.intensity = this.location?.isNight ? 3.8 : 0.4;
    this.scene.add(this.playerCar.root);
  }

  startRace() {
    this.clearTraffic();
    this.physics.reset();
    this.score = 0;
    this.nearMisses = 0;
    this.spawnTimer = 1.0;
    this.mode = 'playing';

    if (this.playerCar) {
      this.playerCar.root.position.set(0, 0, 0);
      this.playerCar.root.rotation.set(0, 0, 0);
    }
  }

  clearTraffic() {
    for (const t of this.traffic) {
      this.scene.remove(t.mesh);
    }
    this.traffic = [];
  }

  _spawnTrafficCar() {
    const laneIdx = Math.floor(Math.random() * LANE_CENTERS.length);
    const laneX = LANE_CENTERS[laneIdx];

    // Prevent overlapping existing traffic near spawn horizon
    for (const t of this.traffic) {
      if (Math.abs(t.mesh.position.x - laneX) < 1.5 && t.mesh.position.z < -135) {
        return;
      }
    }

    const mesh = buildTrafficCar();
    // Left 2 lanes can be slightly slower or faster traffic moving forward
    const trafficSpeed = 14 + Math.random() * 14; // m/s (50-100 km/h)
    mesh.position.set(laneX, 0, -185);
    this.scene.add(mesh);

    this.traffic.push({
      mesh,
      speed: trafficSpeed,
      nearMissAwarded: false
    });
  }

  update(dt, input) {
    if (!this.playerCar || !this.carSpec || !this.location) return;

    if (this.mode === 'menu' || this.mode === 'garage') {
      // Smooth turntable showcase camera
      this.orbitAngle += dt * (this.mode === 'garage' ? 0.55 : 0.28);
      const radius = this.mode === 'garage' ? 6.8 : 8.5;
      const height = this.mode === 'garage' ? 2.5 : 3.2;
      this.camera.position.set(
        Math.sin(this.orbitAngle) * radius,
        height,
        Math.cos(this.orbitAngle) * radius
      );
      this.camera.lookAt(0, 0.9, 0);
      this.camera.fov += (52 - this.camera.fov) * 0.08;
      this.camera.updateProjectionMatrix();

      // Gentle road drift in main menu
      if (this.mode === 'menu') {
        this.env.update(dt, 14);
        for (const w of this.playerCar.wheels) w.rotation.x -= dt * 18;
      }
      this.audio.updateEngine(0, false, false);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === 'paused' || this.mode === 'gameover') {
      this.audio.updateEngine(0, false, false);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // --- ACTIVE GAMEPLAY ---
    this.physics.update(dt, input, this.carSpec, this.location);
    this.env.update(dt, this.physics.speed);

    // Update Player Car Transform & Animations
    const p = this.physics;
    const car = this.playerCar;
    car.root.position.set(p.x, 0, 0);
    car.root.rotation.y = -p.steerAngle * 0.14;
    car.bodyGroup.rotation.z = p.bodyRoll;
    car.bodyGroup.rotation.x = p.bodyPitch;

    // Spin wheels & pivot front wheels
    for (const w of car.wheels) {
      w.rotation.x = -p.wheelSpin;
    }
    for (const fp of car.frontPivots) {
      fp.rotation.y = -p.steerAngle * 0.42;
    }

    // Rotate interior cockpit steering wheel with real hand steering
    car.steeringWheel.rotation.z = -p.steerAngle * 1.45;

    // Dynamic brake light brightness
    car.brakeMat.emissiveIntensity = p.isBraking ? 4.2 : 0.9;

    // Traffic Spawning & Movement
    this.spawnTimer -= dt;
    const maxTraffic = this.quality === 'low' ? 6 : 10;
    if (this.spawnTimer <= 0 && this.traffic.length < maxTraffic) {
      this._spawnTrafficCar();
      const speedFactor = Math.max(0.55, 1.45 - (p.speed / 70));
      this.spawnTimer = speedFactor * (0.75 + Math.random() * 0.7);
    }

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      // Relative speed along Z
      const relSpeed = p.speed - t.speed;
      t.mesh.position.z += relSpeed * dt;

      // Remove passed or far behind traffic
      if (t.mesh.position.z > 28 || t.mesh.position.z < -260) {
        this.scene.remove(t.mesh);
        this.traffic.splice(i, 1);
        continue;
      }

      // Collision / Near-Miss check
      const res = p.checkTrafficInteraction(car.dimensions, t);
      if (res === 'collision') {
        this.mode = 'gameover';
        this.audio.playCrash();
        if (this.onCrash) this.onCrash();
        break;
      } else if (res === 'nearmiss') {
        this.nearMisses += 1;
        this.score += 250;
        this.audio.playNearMiss();
        if (this.onNearMiss) this.onNearMiss(250);
      }
    }

    // Distance-based score accrual with speed multiplier
    const speedRatio = p.getSpeedKmh() / this.carSpec.topSpeed;
    this.score += p.speed * dt * (1.2 + speedRatio * 2.5);

    // Camera Update (Third-Person Chase OR Driver Cockpit)
    if (this.cameraView === 'cockpit') {
      const targetPos = new THREE.Vector3(
        p.x - 0.34,
        car.dimensions.rideHeight + 0.98,
        0.15
      );
      this.camera.position.lerp(targetPos, Math.min(1, dt * 18));
      this.camera.lookAt(p.x - p.steerAngle * 1.4, car.dimensions.rideHeight + 0.85, -32);
    } else {
      const chasePos = new THREE.Vector3(
        p.x * 0.78 + p.steerAngle * 0.6,
        3.25 + (p.isBoosting ? -0.15 : 0),
        7.8 + (p.isBoosting ? 0.85 : 0)
      );
      this.camera.position.lerp(chasePos, Math.min(1, dt * 7.5));
      this.camera.lookAt(p.x * 0.9, 1.15, -16);
    }

    // Speed FOV warp effect
    const targetFov = (this.cameraView === 'cockpit' ? 68 : 60) + speedRatio * 14 + (p.isBoosting ? 8 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    // Update Engine Audio
    this.audio.updateEngine(speedRatio, p.isBoosting, true);

    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
