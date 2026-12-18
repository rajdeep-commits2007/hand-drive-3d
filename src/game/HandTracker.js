import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

// MediaPipe 21-landmark hand bone connections for skeleton rendering
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

/**
 * Real-Time Webcam Hand Tracking Engine powered by MediaPipe Tasks Vision.
 * Detects 1 or 2 hands, renders landmarks + virtual steering wheel overlay,
 * calibrates neutral position, smooths steering, and recognizes brake/boost gestures.
 */
export class HandTracker {
  constructor(videoEl, canvasEl) {
    this.video = videoEl;
    this.canvas = canvasEl;
    this.ctx = canvasEl ? canvasEl.getContext('2d') : null;

    this.landmarker = null;
    this.stream = null;
    this.isReady = false;
    this.isInitializing = false;
    this.permissionError = null;
    this.lastVideoTime = -1;

    // Settings
    this.sensitivity = 1.3;
    this.smoothing = 0.18; // Lower = smoother, higher = snappier
    this.mirror = true;
    this.deadzone = 0.05;

    // Calibration neutral baselines (normalized 0..1)
    this.neutralCenterX = 0.5;
    this.neutralAngle = 0.0;
    this.isCalibrated = false;

    // Live output telemetry
    this.rawSteer = 0;
    this.steer = 0;          // -1 (left) .. +1 (right)
    this.throttle = 0;       // 0 .. 1
    this.brake = false;
    this.boost = false;
    this.handsDetected = 0;
    this.gestureLabel = 'STANDBY';
    this.statusText = 'CAMERA STANDBY';
    this.statusState = 'warn'; // 'ok' | 'warn' | 'err'

    // Latest raw hand centers for calibration
    this._latestCenterX = 0.5;
    this._latestAngle = 0.0;
    this._handLossTimer = 0;
  }

  async init() {
    if (this.isReady || this.isInitializing) return this.isReady;
    this.isInitializing = true;
    this.statusText = 'REQUESTING CAMERA...';
    this.statusState = 'warn';

    try {
      // 1. Request Webcam via getUserMedia (optimized 320x240 for laptop performance)
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 30, max: 30 },
          facingMode: 'user'
        },
        audio: false
      });

      this.video.srcObject = this.stream;
      await new Promise((resolve) => {
        this.video.onloadedmetadata = () => {
          this.video.play();
          resolve();
        };
      });

      this.statusText = 'LOADING AI HAND MODEL...';

      // 2. Load MediaPipe Tasks Vision HandLandmarker
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );

      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.45,
        minHandPresenceConfidence: 0.45,
        minTrackingConfidence: 0.45
      });

      this.isReady = true;
      this.isInitializing = false;
      this.permissionError = null;
      this.statusText = 'TRACKING ACTIVE';
      this.statusState = 'ok';
      return true;
    } catch (err) {
      console.error('HandTracker init error:', err);
      this.isInitializing = false;
      this.isReady = false;
      this.permissionError = err?.message || 'Camera access denied';
      this.statusText = 'CAMERA UNAVAILABLE';
      this.statusState = 'err';
      return false;
    }
  }

  /**
   * Locks the player's current hand position & wheel tilt as dead-center neutral
   */
  calibrateNeutral() {
    if (this.handsDetected > 0) {
      this.neutralCenterX = this._latestCenterX;
      this.neutralAngle = this._latestAngle;
      this.isCalibrated = true;
      return true;
    }
    // Fallback reset to screen center
    this.neutralCenterX = 0.5;
    this.neutralAngle = 0.0;
    this.isCalibrated = true;
    return false;
  }

  /**
   * Runs one real-time MediaPipe inference frame and draws webcam + landmarks + steering wheel
   */
  update(dt, autoAccelerate = true) {
    if (!this.isReady || !this.landmarker || this.video.readyState < 2) {
      this._drawStandbyOverlay();
      return;
    }

    const nowMs = performance.now();
    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const result = this.landmarker.detectForVideo(this.video, nowMs);
      this._processDetections(result, dt, autoAccelerate);
      this._drawOverlay(result);
    }
  }

  _processDetections(result, dt, autoAccelerate) {
    const landmarksList = result?.landmarks || [];
    this.handsDetected = landmarksList.length;

    if (this.handsDetected === 0) {
      this._handLossTimer += dt;
      this.statusText = 'NO HANDS DETECTED';
      this.statusState = 'warn';
      this.gestureLabel = 'HANDS LOST';
      this.brake = false;
      this.boost = false;
      this.throttle = autoAccelerate ? 0.35 : 0; // Gentle coasting during brief hand loss
      // Gracefully decay steering back to straight
      this.steer += (0 - this.steer) * Math.min(1, dt * 4.5);
      return;
    }

    this._handLossTimer = 0;

    // Helper: Convert normalized x respecting mirror mode (0 = left, 1 = right on screen)
    const mapX = (nx) => (this.mirror ? 1 - nx : nx);

    // Extract palm centers (avg of wrist 0 and middle MCP 9) & fist/thumbs gestures
    const hands = landmarksList.map((lm) => {
      const px = mapX((lm[0].x + lm[9].x) * 0.5);
      const py = (lm[0].y + lm[9].y) * 0.5;
      const isFist = this._detectFist(lm);
      const isThumbsUp = this._detectThumbsUp(lm);
      return { px, py, isFist, isThumbsUp, lm };
    });

    // Sort left-to-right on screen
    hands.sort((a, b) => a.px - b.px);

    let targetSteer = 0;

    if (hands.length >= 2) {
      const leftHand = hands[0];
      const rightHand = hands[1];

      const centerX = (leftHand.px + rightHand.px) * 0.5;
      const dx = rightHand.px - leftHand.px;
      const dy = rightHand.py - leftHand.py;
      // Positive angle when right hand drops & left hand rises (turning wheel clockwise = RIGHT)
      const angle = Math.atan2(dy, Math.max(0.05, dx));

      this._latestCenterX = centerX;
      this._latestAngle = angle;

      const deltaAngle = angle - this.neutralAngle;
      const deltaX = centerX - this.neutralCenterX;

      // Combine steering wheel rotation (65%) + horizontal shift (35%) for super natural feel
      const steerFromTilt = (deltaAngle / 0.65);
      const steerFromShift = (deltaX / 0.28);
      targetSteer = (steerFromTilt * 0.65 + steerFromShift * 0.35) * this.sensitivity;

      this.statusText = '2 HANDS LOCKED';
      this.statusState = 'ok';

      // Gesture recognition
      const bothFists = leftHand.isFist && rightHand.isFist;
      const bothThumbs = leftHand.isThumbsUp || rightHand.isThumbsUp;

      if (bothFists) {
        this.brake = true;
        this.boost = false;
        this.throttle = 0;
        this.gestureLabel = 'BRAKE (FISTS)';
      } else if (bothThumbs) {
        this.brake = false;
        this.boost = true;
        this.throttle = 1.0;
        this.gestureLabel = 'NITRO BOOST!';
      } else {
        this.brake = false;
        this.boost = false;
        this.throttle = 1.0;
        this.gestureLabel = Math.abs(targetSteer) < 0.12 ? 'STRAIGHT' : (targetSteer < 0 ? 'STEER LEFT' : 'STEER RIGHT');
      }
    } else {
      // Single-hand graceful fallback
      const h = hands[0];
      this._latestCenterX = h.px;
      this._latestAngle = 0;

      const deltaX = h.px - this.neutralCenterX;
      targetSteer = (deltaX / 0.25) * this.sensitivity;

      this.statusText = '1 HAND TRACKING';
      this.statusState = 'ok';

      if (h.isFist) {
        this.brake = true;
        this.boost = false;
        this.throttle = 0;
        this.gestureLabel = 'BRAKE (FIST)';
      } else {
        this.brake = false;
        this.boost = h.isThumbsUp;
        this.throttle = autoAccelerate ? 0.92 : 0.85;
        this.gestureLabel = h.isThumbsUp ? 'BOOST' : '1-HAND STEER';
      }
    }

    // Apply deadzone to keep straight driving rock-steady
    if (Math.abs(targetSteer) < this.deadzone) {
      targetSteer = 0;
    } else {
      targetSteer = Math.sign(targetSteer) * ((Math.abs(targetSteer) - this.deadzone) / (1 - this.deadzone));
    }

    this.rawSteer = Math.max(-1, Math.min(1, targetSteer));

    // Exponential moving average smoothing (prevents sudden steering jerks)
    const alpha = Math.max(0.05, Math.min(0.55, this.smoothing));
    this.steer += (this.rawSteer - this.steer) * alpha;
  }

  _detectFist(lm) {
    // Check if index(8), middle(12), ring(16), pinky(20) tips are close to wrist(0) compared to MCP joints
    const wrist = lm[0];
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const palmScale = dist(wrist, lm[9]) || 0.1;
    const tipAvg = (
      dist(wrist, lm[8]) +
      dist(wrist, lm[12]) +
      dist(wrist, lm[16]) +
      dist(wrist, lm[20])
    ) / 4;
    return (tipAvg / palmScale) < 1.18;
  }

  _detectThumbsUp(lm) {
    // Thumb tip(4) clearly above thumb IP(3) & wrist(0), while other 4 fingers are curled
    const wrist = lm[0];
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const palmScale = dist(wrist, lm[9]) || 0.1;
    const curledOthers = (dist(wrist, lm[8]) + dist(wrist, lm[12]) + dist(wrist, lm[16])) / (3 * palmScale) < 1.25;
    const thumbUp = lm[4].y < lm[3].y - 0.04 && lm[4].y < lm[5].y - 0.04;
    return curledOthers && thumbUp;
  }

  _drawOverlay(result) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    // Draw mirrored webcam feed
    if (this.mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this.video, 0, 0, w, h);
    ctx.restore();

    // Subtle dark tint for HUD contrast
    ctx.fillStyle = 'rgba(4, 10, 22, 0.25)';
    ctx.fillRect(0, 0, w, h);

    // Draw detected hand landmarks & connections
    const landmarksList = result?.landmarks || [];
    for (const lm of landmarksList) {
      const pt = (idx) => ({
        x: (this.mirror ? 1 - lm[idx].x : lm[idx].x) * w,
        y: lm[idx].y * h
      });

      // Bones
      ctx.strokeStyle = this.brake ? '#ff2a85' : (this.boost ? '#ffb300' : '#00e5ff');
      ctx.lineWidth = 2;
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = pt(a);
        const pb = pt(b);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }

      // Joints
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < lm.length; i++) {
        const p = pt(i);
        ctx.beginPath();
        ctx.arc(p.x, p.y, i === 0 || i === 9 ? 3.5 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Virtual Steering Wheel Indicator in center
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(this.steer * 1.15);
    ctx.strokeStyle = this.handsDetected > 0 ? 'rgba(0, 229, 255, 0.72)' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();

    // Wheel spokes & top marker
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.lineTo(36, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 36);
    ctx.stroke();

    ctx.fillStyle = '#ff2a85';
    ctx.fillRect(-4, -41, 8, 6);
    ctx.restore();
  }

  _drawStandbyOverlay() {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    ctx.fillStyle = '#050a16';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#8ea4c4';
    ctx.font = 'bold 12px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.permissionError ? 'KEYBOARD MODE' : 'WEBCAM STANDBY', w / 2, h / 2);
  }
}
