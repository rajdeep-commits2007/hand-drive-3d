import * as THREE from 'three';

/**
 * Procedural 3D Vehicle Builder
 * Generates 6 distinct car silhouettes + rotating/steering wheels,
 * dynamic headlights/brake lights, neon underglow, and cockpit steering wheel.
 */
export function buildPlayerCar(carSpec, customColor, enableUnderglow = true) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintColor = new THREE.Color(customColor || carSpec.defaultColor);
  const paintMat = new THREE.MeshStandardMaterial({
    color: paintColor,
    metalness: 0.68,
    roughness: 0.22
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x151820,
    metalness: 0.4,
    roughness: 0.55
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1628,
    metalness: 0.9,
    roughness: 0.1,
    transparent: true,
    opacity: 0.78
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    metalness: 0.95,
    roughness: 0.12
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdff6ff,
    emissiveIntensity: 2.2
  });

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x660000,
    emissive: 0xff1122,
    emissiveIntensity: 0.9
  });

  const style = carSpec.style;
  let width = 2.05;
  let length = 4.6;
  let rideHeight = 0.42;
  let wheelRadius = 0.38;
  let wheelWidth = 0.28;

  if (style === 'lambo') {
    width = 2.2;
    length = 4.75;
    rideHeight = 0.34;
    wheelRadius = 0.37;
  } else if (style === 'ferrari') {
    width = 2.12;
    length = 4.65;
    rideHeight = 0.35;
    wheelRadius = 0.37;
  } else if (style === 'suv') {
    width = 2.24;
    length = 4.95;
    rideHeight = 0.62;
    wheelRadius = 0.5;
    wheelWidth = 0.34;
  } else if (style === 'bmw') {
    width = 2.06;
    length = 4.75;
    rideHeight = 0.42;
  } else if (style === 'nissan') {
    width = 2.1;
    length = 4.7;
    rideHeight = 0.38;
  }

  // Lower Chassis Base
  const lowerH = style === 'suv' ? 0.72 : (style === 'lambo' ? 0.48 : 0.54);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, length), paintMat);
  chassis.position.set(0, rideHeight + lowerH / 2, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Underbody skirt / splitter
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.08, 0.1, length + 0.14),
    darkTrimMat
  );
  splitter.position.set(0, rideHeight + 0.05, 0);
  bodyGroup.add(splitter);

  // Style-specific upper body sculpting
  if (style === 'lambo') {
    // Wedge angular nose & low cabin
    const nose = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 0.32, 1.45), paintMat);
    nose.position.set(0, rideHeight + 0.42, -1.65);
    nose.rotation.x = 0.18;
    nose.castShadow = true;
    bodyGroup.add(nose);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.46, 2.05), glassMat);
    cabin.position.set(0, rideHeight + 0.72, 0.15);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.08, 1.35), paintMat);
    roofCap.position.set(0, rideHeight + 0.97, 0.2);
    bodyGroup.add(roofCap);

    // Side air intakes
    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.95), darkTrimMat);
      intake.position.set(side * (width / 2 + 0.02), rideHeight + 0.34, 0.85);
      bodyGroup.add(intake);
    }

    // Rear aggressive diffuser & lip spoiler
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.07, 0.34), darkTrimMat);
    wing.position.set(0, rideHeight + 0.86, length / 2 - 0.18);
    bodyGroup.add(wing);
  } else if (style === 'ferrari') {
    // Sleek teardrop cabin + twin hood vents + rear ducktail
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 0.5, 1.9), glassMat);
    cabin.position.set(0, rideHeight + 0.76, 0.1);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.7, 0.09, 1.25), paintMat);
    roof.position.set(0, rideHeight + 1.03, 0.15);
    bodyGroup.add(roof);

    // Sculpted rear engine deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.2, 1.2), darkTrimMat);
    deck.position.set(0, rideHeight + 0.62, 1.45);
    bodyGroup.add(deck);

    // Front hood scoop
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.55), darkTrimMat);
    vent.position.set(0, rideHeight + 0.56, -1.3);
    bodyGroup.add(vent);
  } else if (style === 'bmw') {
    // Muscular 4-door coupe greenhouse + twin kidney grille
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.62, 2.25), glassMat);
    cabin.position.set(0, rideHeight + 0.84, 0.15);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.1, 1.65), paintMat);
    roof.position.set(0, rideHeight + 1.16, 0.18);
    bodyGroup.add(roof);

    // Signature twin grille
    for (const s of [-0.28, 0.28]) {
      const kidney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.08), darkTrimMat);
      kidney.position.set(s, rideHeight + 0.3, -length / 2 - 0.02);
      bodyGroup.add(kidney);
    }

    // Trunk lip spoiler
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.08, 0.22), darkTrimMat);
    lip.position.set(0, rideHeight + 0.62, length / 2 - 0.1);
    bodyGroup.add(lip);
  } else if (style === 'nissan') {
    // JDM GT widebody + tall racing wing + quad round taillights
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.56, 2.1), glassMat);
    cabin.position.set(0, rideHeight + 0.8, 0.12);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.09, 1.5), paintMat);
    roof.position.set(0, rideHeight + 1.09, 0.16);
    bodyGroup.add(roof);

    // Tall GT Wing
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, 0.07, 0.36), darkTrimMat);
    wingBlade.position.set(0, rideHeight + 1.08, length / 2 - 0.22);
    bodyGroup.add(wingBlade);
    for (const s of [-0.68, 0.68]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.22), darkTrimMat);
      strut.position.set(s, rideHeight + 0.82, length / 2 - 0.22);
      bodyGroup.add(strut);
    }
  } else if (style === 'suv') {
    // Tall boxy off-road cabin + roof rack + front bullbar + spare tire
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.84, 2.95), glassMat);
    cabin.position.set(0, rideHeight + 1.12, 0.35);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.12, 2.6), paintMat);
    roof.position.set(0, rideHeight + 1.56, 0.35);
    bodyGroup.add(roof);

    // Roof Rack bars
    for (const s of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 2.1), darkTrimMat);
      rail.position.set(s, rideHeight + 1.66, 0.35);
      bodyGroup.add(rail);
    }
    // Front bullbar
    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, 0.42, 0.14), chromeMat);
    bullbar.position.set(0, rideHeight + 0.36, -length / 2 - 0.12);
    bodyGroup.add(bullbar);
    // Rear spare wheel
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 16), darkTrimMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, rideHeight + 0.65, length / 2 + 0.14);
    bodyGroup.add(spare);
  } else {
    // Default Sports Car fastback
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.8, 0.54, 2.05), glassMat);
    cabin.position.set(0, rideHeight + 0.78, 0.18);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.74, 0.08, 1.4), paintMat);
    roof.position.set(0, rideHeight + 1.07, 0.22);
    bodyGroup.add(roof);

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.06, 0.28), paintMat);
    spoiler.position.set(0, rideHeight + 0.78, length / 2 - 0.15);
    bodyGroup.add(spoiler);
  }

  // Headlights
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), headlightMat);
    hl.position.set(s * (width * 0.34), rideHeight + lowerH * 0.6, -length / 2 - 0.01);
    bodyGroup.add(hl);
  }

  // Real Headlight SpotLight (intensified in Night City)
  const headlightBeam = new THREE.SpotLight(0xdff6ff, 0.0, 70, Math.PI / 4.8, 0.45, 1.2);
  headlightBeam.position.set(0, rideHeight + 0.5, -length / 2);
  headlightBeam.target.position.set(0, 0, -length / 2 - 26);
  bodyGroup.add(headlightBeam);
  bodyGroup.add(headlightBeam.target);

  // Brake Lights
  const brakeLights = [];
  for (const s of [-1, 1]) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.08), brakeMat);
    bl.position.set(s * (width * 0.32), rideHeight + lowerH * 0.62, length / 2 + 0.01);
    bodyGroup.add(bl);
    brakeLights.push(bl);
  }

  // Exhaust Pipes
  for (const s of [-0.45, 0.45]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.25, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(s, rideHeight + 0.12, length / 2 + 0.06);
    bodyGroup.add(pipe);
  }

  // Neon Underglow
  const underglowMat = new THREE.MeshBasicMaterial({
    color: paintColor,
    transparent: true,
    opacity: enableUnderglow ? 0.55 : 0.0,
    side: THREE.DoubleSide
  });
  const underglowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.55, length + 0.55),
    underglowMat
  );
  underglowPlane.rotation.x = -Math.PI / 2;
  underglowPlane.position.y = 0.06;
  root.add(underglowPlane);

  // Cockpit Dashboard & Interactive Steering Wheel (visible in Cockpit Camera)
  const dashGroup = new THREE.Group();
  const dash = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.26, 0.45), darkTrimMat);
  dash.position.set(0, rideHeight + 0.62, -0.62);
  dashGroup.add(dash);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.34, rideHeight + 0.74, -0.38);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 20), darkTrimMat);
  const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.025), chromeMat);
  const wheelCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), paintMat);
  wheelCenter.rotation.x = Math.PI / 2;
  steeringWheel.add(wheelRim, wheelSpoke, wheelCenter);
  dashGroup.add(steeringWheel);
  bodyGroup.add(dashGroup);

  // 4 Wheels with Front Steering Pivots
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.82, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d7e2, roughness: 0.2, metalness: 0.85 });

  const wheelPositions = [
    { x: -width / 2 - 0.04, z: -length * 0.31, front: true },
    { x: width / 2 + 0.04, z: -length * 0.31, front: true },
    { x: -width / 2 - 0.04, z: length * 0.31, front: false },
    { x: width / 2 + 0.04, z: length * 0.31, front: false }
  ];

  const wheels = [];
  const frontPivots = [];

  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wheelRadius, wp.z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 20),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, wheelWidth + 0.02, 12),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;

    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(wheelWidth + 0.03, wheelRadius * 1.1, 0.07),
      darkTrimMat
    );

    spinGroup.add(tire, rim, spoke);
    pivot.add(spinGroup);
    root.add(pivot);

    wheels.push(spinGroup);
    if (wp.front) frontPivots.push(pivot);
  }

  return {
    root,
    bodyGroup,
    wheels,
    frontPivots,
    brakeMat,
    headlightBeam,
    steeringWheel,
    paintMat,
    underglowMat,
    dimensions: { width, length, rideHeight }
  };
}

/**
 * Lightweight Traffic Vehicle Builder (Sedan / Van / Truck)
 */
const TRAFFIC_COLORS = [0xe2e8f0, 0x94a3b8, 0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0x6366f1, 0x475569];

export function buildTrafficCar() {
  const group = new THREE.Group();
  const typeRand = Math.random();
  const color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];

  const paintMat = new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.38 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.15 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });

  let w = 1.95;
  let l = 4.4;
  let h = 0.62;

  if (typeRand > 0.78) {
    // Box Truck
    w = 2.25;
    l = 6.2;
    h = 1.85;
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(w, h, l * 0.72), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.6 }));
    cargo.position.set(0, 0.45 + h / 2, 0.65);
    cargo.castShadow = true;
    group.add(cargo);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 1.35, l * 0.28), paintMat);
    cab.position.set(0, 0.45 + 0.67, -l * 0.36);
    cab.castShadow = true;
    group.add(cab);
  } else if (typeRand > 0.48) {
    // SUV / Van
    w = 2.05;
    l = 4.7;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.72, l), paintMat);
    base.position.set(0, 0.72, 0);
    base.castShadow = true;
    group.add(base);

    const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.68, l * 0.68), glassMat);
    top.position.set(0, 1.38, 0.25);
    group.add(top);
  } else {
    // Sedan
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.56, l), paintMat);
    base.position.set(0, 0.64, 0);
    base.castShadow = true;
    group.add(base);

    const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.52, l * 0.48), glassMat);
    top.position.set(0, 1.15, 0.12);
    group.add(top);
  }

  // Taillights & Headlights
  for (const s of [-1, 1]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), tailMat);
    tl.position.set(s * (w * 0.32), 0.76, l / 2 + 0.02);
    group.add(tl);

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), headMat);
    hl.position.set(s * (w * 0.32), 0.74, -l / 2 - 0.02);
    group.add(hl);
  }

  // Simple Wheels
  for (const sx of [-w / 2, w / 2]) {
    for (const sz of [-l * 0.32, l * 0.32]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.36, sz);
      group.add(wheel);
    }
  }

  group.userData = { width: w, length: l };
  return group;
}
