import { ROAD_WIDTH } from './EnvironmentBuilder.js';

/**
 * Arcade-Realistic Vehicle Physics Engine
 * Handles acceleration, braking, nitro, smooth lateral steering,
 * body roll/pitch suspension, road boundary constraints, and traffic collisions.
 */
export class PhysicsEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = 0;
    this.vx = 0;
    this.speed = 0;          // m/s (forward)
    this.steerAngle = 0;     // -1..+1 smoothed
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.wheelSpin = 0;
    this.nitro = 100;        // 0..100
    this.isBoosting = false;
    this.isBraking = false;
    this.distance = 0;       // meters
    this.topSpeedKmh = 0;
  }

  update(dt, input, carSpec, location) {
    const maxSpeedMs = (carSpec.topSpeed / 3.6);
    const boostBonus = 1.24;
    const grip = location ? location.gripMultiplier : 1.0;

    // Nitro logic
    this.isBoosting = Boolean(input.boost && this.nitro > 4 && this.speed > 8);
    if (this.isBoosting) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 11 * dt);
    }

    const effectiveMax = this.isBoosting ? maxSpeedMs * boostBonus : maxSpeedMs;
    const accelRate = carSpec.acceleration * (this.isBoosting ? 1.55 : 1.0);

    // Longitudinal forces (Gas / Brake / Coast Drag)
    this.isBraking = Boolean(input.brake);
    if (input.brake) {
      this.speed = Math.max(0, this.speed - carSpec.braking * dt);
    } else if (input.throttle > 0.05) {
      const targetAccel = accelRate * input.throttle;
      // Progressive acceleration falloff near top speed
      const speedRatio = this.speed / effectiveMax;
      const curveFactor = Math.max(0.18, 1 - speedRatio * 0.75);
      this.speed = Math.min(effectiveMax, this.speed + targetAccel * curveFactor * dt);
    } else {
      // Natural aerodynamic & rolling drag
      this.speed = Math.max(0, this.speed - (6.5 + this.speed * 0.14) * dt);
    }

    // Smooth steering angle response
    const targetSteer = Math.max(-1, Math.min(1, input.steer));
    const steerLerp = Math.min(1, dt * (7.5 * carSpec.handling * grip));
    this.steerAngle += (targetSteer - this.steerAngle) * steerLerp;

    // Lateral velocity (speed-responsive so car doesn't slide sideways at 0 km/h)
    const speedAuthority = Math.min(1, this.speed / 14);
    const maxLateralSpeed = (12.5 * carSpec.handling) * speedAuthority;
    const desiredVx = this.steerAngle * maxLateralSpeed;
    const lateralGrip = Math.min(1, dt * (9.0 * grip));
    this.vx += (desiredVx - this.vx) * lateralGrip;

    this.x += this.vx * dt;

    // Road boundary clamping with gentle guardrail bounce
    const halfLimit = ROAD_WIDTH / 2 - 1.35;
    if (this.x < -halfLimit) {
      this.x = -halfLimit;
      this.vx = Math.max(0, this.vx * -0.25);
      this.speed *= 0.96;
    } else if (this.x > halfLimit) {
      this.x = halfLimit;
      this.vx = Math.min(0, this.vx * -0.25);
      this.speed *= 0.96;
    }

    // Visual suspension body roll & pitch
    const targetRoll = -this.steerAngle * 0.085 * speedAuthority;
    this.bodyRoll += (targetRoll - this.bodyRoll) * Math.min(1, dt * 8);

    const targetPitch = this.isBraking ? 0.045 : (this.isBoosting ? -0.04 : 0);
    this.bodyPitch += (targetPitch - this.bodyPitch) * Math.min(1, dt * 6);

    // Wheel rotation
    this.wheelSpin += this.speed * dt * 2.4;

    // Distance & telemetry
    this.distance += this.speed * dt;
    const kmh = this.getSpeedKmh();
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;
  }

  getSpeedKmh() {
    return Math.round(this.speed * 3.6);
  }

  getGear(carSpec) {
    const ratio = this.getSpeedKmh() / carSpec.topSpeed;
    if (ratio < 0.16) return 1;
    if (ratio < 0.34) return 2;
    if (ratio < 0.54) return 3;
    if (ratio < 0.74) return 4;
    if (ratio < 0.90) return 5;
    return 6;
  }

  /**
   * Checks AABB collision and near-miss against a traffic vehicle
   */
  checkTrafficInteraction(playerDims, trafficObj) {
    const tx = trafficObj.mesh.position.x;
    const tz = trafficObj.mesh.position.z;
    const tw = trafficObj.mesh.userData.width || 2.0;
    const tl = trafficObj.mesh.userData.length || 4.5;

    const dx = Math.abs(this.x - tx);
    const dz = Math.abs(0 - tz);

    const collideX = (playerDims.width + tw) * 0.44;
    const collideZ = (playerDims.length + tl) * 0.45;

    if (dx < collideX && dz < collideZ) {
      return 'collision';
    }

    // Near miss check when passing close at high speed
    if (!trafficObj.nearMissAwarded && tz > 1.5 && tz < 6.0 && dx < collideX + 1.45 && this.speed > 26) {
      trafficObj.nearMissAwarded = true;
      return 'nearmiss';
    }

    return 'none';
  }
}
