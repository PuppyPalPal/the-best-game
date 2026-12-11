import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js';

function makeScaleTexture(baseColor, plateColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create dragon scale texture.');

  const toHex = color => `#${color.toString(16).padStart(6, '0')}`;
  const base = toHex(baseColor);
  const plate = toHex(plateColor);
  context.fillStyle = base;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let row = -1; row < 17; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    for (let column = -1; column < 9; column++) {
      const x = column * 32 + offset + (Math.random() - 0.5) * 3;
      const y = row * 16 + (Math.random() - 0.5) * 2;
      const width = 29 + Math.random() * 4;
      const height = 16 + Math.random() * 3;
      const centerX = x + width / 2;
      const gradient = context.createLinearGradient(centerX, y, centerX, y + height);
      gradient.addColorStop(0, plate);
      gradient.addColorStop(0.28, base);
      gradient.addColorStop(0.72, base);
      gradient.addColorStop(1, '#071522');
      context.beginPath();
      context.moveTo(x, y + 1);
      context.bezierCurveTo(x + width * 0.2, y - 2, x + width * 0.8, y - 2, x + width, y + 1);
      context.quadraticCurveTo(x + width * 0.94, y + height * 0.76, centerX, y + height);
      context.quadraticCurveTo(x + width * 0.08, y + height * 0.76, x, y + 1);
      context.closePath();
      context.fillStyle = gradient;
      context.fill();
      context.strokeStyle = 'rgba(3, 13, 23, 0.82)';
      context.lineWidth = 1.6;
      context.stroke();
      context.beginPath();
      context.moveTo(x + width * 0.18, y + 3);
      context.quadraticCurveTo(centerX, y + 0.5, x + width * 0.82, y + 3);
      context.strokeStyle = 'rgba(174, 207, 220, 0.26)';
      context.lineWidth = 1.3;
      context.stroke();
      context.beginPath();
      context.ellipse(centerX, y + height * 0.48, width * 0.28, height * 0.12, 0, Math.PI, Math.PI * 2);
      context.fillStyle = 'rgba(199, 222, 230, 0.08)';
      context.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.5, 2.5);
  return texture;
}

function makeHornTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Unable to create dragon horn texture.');

  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, '#e1d1ac');
  gradient.addColorStop(0.2, '#c2a474');
  gradient.addColorStop(0.56, '#806044');
  gradient.addColorStop(1, '#38291f');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let streak = 0; streak < 18; streak++) {
    const x = Math.random() * canvas.width;
    context.beginPath();
    context.moveTo(x, 0);
    context.bezierCurveTo(x + 5, 70, x - 4, 176, x + (Math.random() - 0.5) * 7, canvas.height);
    context.strokeStyle = streak % 3 === 0 ? 'rgba(255, 232, 176, 0.2)' : 'rgba(47, 28, 17, 0.14)';
    context.lineWidth = 0.7 + Math.random() * 1.2;
    context.stroke();
  }
  for (const y of [190, 202, 214, 226]) {
    context.beginPath();
    context.moveTo(0, y);
    context.quadraticCurveTo(32, y - 3, 64, y);
    context.strokeStyle = 'rgba(32, 22, 16, 0.2)';
    context.lineWidth = 2;
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createTaperedHorn(curve, baseRadius, radialSegments = 10) {
  const segments = 28;
  const vertices = [];
  const uvs = [];
  const indices = [];

  for (let ring = 0; ring <= segments; ring++) {
    const t = ring / segments;
    const center = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    let axisA = tangent.clone().cross(new THREE.Vector3(0, 0, 1));
    if (axisA.lengthSq() < 0.001) axisA = tangent.clone().cross(new THREE.Vector3(0, 1, 0));
    axisA.normalize();
    const axisB = tangent.clone().cross(axisA).normalize();
    const radius = baseRadius * Math.pow(1 - t, 0.82) + 0.0015;

    for (let slice = 0; slice < radialSegments; slice++) {
      const angle = slice / radialSegments * Math.PI * 2;
      const vertex = center.clone()
        .addScaledVector(axisA, Math.cos(angle) * radius)
        .addScaledVector(axisB, Math.sin(angle) * radius);
      vertices.push(vertex.x, vertex.y, vertex.z);
      uvs.push(slice / radialSegments, t);

      if (ring < segments) {
        const current = ring * radialSegments + slice;
        const next = ring * radialSegments + (slice + 1) % radialSegments;
        const nextRing = (ring + 1) * radialSegments;
        indices.push(current, next, nextRing + slice, next, nextRing + (slice + 1) % radialSegments, nextRing + slice);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class Dragon {
  constructor(options = {}) {
    this.group = new THREE.Group();
    this.options = options;
    const primary = options.primary ?? 0x102638;
    const secondary = options.secondary ?? 0x244d68;
    const bellyColor = options.belly ?? 0x172b38;
    const wingColor = options.wings ?? 0x49331f;
    const hornColor = options.horns ?? 0xe7a83b;

    const scales = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: makeScaleTexture(primary, secondary),
      roughness: 0.3,
      metalness: 0.34,
      clearcoat: 0.68,
      clearcoatRoughness: 0.16
    });
    const belly = new THREE.MeshPhysicalMaterial({ color: bellyColor, roughness: 0.36, metalness: 0.2, clearcoat: 0.48 });
    const hornTexture = makeHornTexture();
    const horns = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hornColor).lerp(new THREE.Color(0xffffff), 0.78),
      map: hornTexture,
      roughness: 0.4,
      metalness: 0.03,
      clearcoat: 0.42,
      clearcoatRoughness: 0.28
    });
    const scalePlate = new THREE.MeshPhysicalMaterial({ color: secondary, roughness: 0.26, metalness: 0.42, clearcoat: 0.72 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.78, 2.25, 10, 16), scales);
    body.rotation.x = Math.PI / 2;
    body.scale.set(1.12, 1.08, 0.82);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    for (let row = 0; row < 10; row++) {
      for (let column = -1; column <= 1; column++) {
        const plate = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 8, 6),
          row % 5 === 0 && column === 0 ? horns : scalePlate
        );
        plate.scale.set(1.05, 0.2, 1.8);
        plate.position.set(column * 0.27, 0.69 - Math.abs(column) * 0.035, -1.35 + row * 0.3);
        this.group.add(plate);
      }
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.68, 1.85, 16), scales);
    neck.position.set(0, 0.72, 1.55);
    neck.rotation.x = -0.48;
    neck.castShadow = true;
    this.group.add(neck);

    for (let i = 0; i < 7; i++) {
      const plate = new THREE.Mesh(
        new THREE.ConeGeometry(0.28 - i * 0.018, 0.75 - i * 0.055, 6),
        scalePlate
      );
      plate.position.set(0, 0.12 + i * 0.18, 1.08 + i * 0.14);
      plate.rotation.x = -Math.PI * 0.62;
      plate.scale.set(1.15, 1, 0.72);
      plate.castShadow = true;
      this.group.add(plate);
    }

    for (let row = 0; row < 10; row++) {
      [-1, 1].forEach(side => {
        const plate = new THREE.Mesh(
          new THREE.ConeGeometry(0.14 - row * 0.006, 0.32 - row * 0.012, 5),
          scalePlate
        );
        plate.position.set(side * (0.44 - row * 0.008), 0.06 + row * 0.12, 0.98 + row * 0.12);
        plate.rotation.x = -0.5;
        plate.rotation.z = side * -0.58;
        plate.castShadow = true;
        this.group.add(plate);

        if (row % 3 === 1) {
          const fleck = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 5), horns);
          fleck.position.set(side * (0.47 - row * 0.008), 0.12 + row * 0.12, 1.03 + row * 0.12);
          this.group.add(fleck);
        }
      });
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 18), scales);
    head.scale.set(1.05, 0.68, 1.35);
    head.position.set(0, 1.18, 2.25);
    head.castShadow = true;
    this.group.add(head);

    for (let row = 0; row < 4; row++) {
      for (let column = -1; column <= 1; column++) {
        const plate = new THREE.Mesh(
          new THREE.SphereGeometry(0.15 - Math.abs(column) * 0.018, 9, 6),
          row === 0 && column === 0 ? horns : scalePlate
        );
        plate.scale.set(1, 0.7, 0.24);
        plate.position.set(
          column * (0.28 + row * 0.025),
          0.82 + row * 0.2,
          1.55 + Math.abs(column) * 0.035
        );
        this.group.add(plate);
      }
    }

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 16), scales);
    snout.scale.set(1.15, 0.55, 1.05);
    snout.position.set(0, 1.02, 2.72);
    snout.castShadow = true;
    snout.receiveShadow = true;
    this.group.add(snout);

    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.72), scales);
    lowerJaw.position.set(0, 0.68, 2.74);
    lowerJaw.rotation.x = -0.05;
    lowerJaw.castShadow = true;
    this.group.add(lowerJaw);

    [-1, 1].forEach(side => {
      const nostril = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0x20251f, roughness: 0.8 })
      );
      nostril.scale.set(1.3, 0.45, 0.7);
      nostril.position.set(side * 0.34, 0.54, 2.76);
      this.group.add(nostril);

      for (let i = 0; i < 4; i++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0xe8dfbd, roughness: 0.65 }));
        tooth.position.set(side * (0.18 + i * 0.075), 0.27, 2.38 + i * 0.06);
        tooth.rotation.x = Math.PI;
        tooth.castShadow = true;
        this.group.add(tooth);
      }
    });

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.88, 24, 16), belly);
    chest.scale.set(0.75, 0.18, 1.15);
    chest.position.set(0, -0.58, 0.85);
    chest.receiveShadow = true;
    this.group.add(chest);

    for (let row = 0; row < 3; row++) {
      for (let side = -1; side <= 1; side += 2) {
        const plate = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.36, 5), scalePlate);
        plate.position.set(side * 0.55, 0.65 - row * 0.28, 0.9 - row * 0.55);
        plate.rotation.x = Math.PI;
        plate.rotation.z = side * 0.12;
        plate.castShadow = true;
        this.group.add(plate);
      }
    }

    for (let i = 0; i < 9; i++) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.13 + i * 0.008, 0.48 + i * 0.018, 7), scalePlate);
      spine.position.set(0, 0.48 + Math.sin(i * 0.7) * 0.12, -1.35 + i * 0.38);
      spine.rotation.x = -0.2;
      spine.castShadow = true;
      this.group.add(spine);

      if (i % 3 === 0) {
        const goldTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), horns);
        goldTip.position.copy(spine.position).add(new THREE.Vector3(0, 0.24, 0));
        goldTip.rotation.x = -0.2;
        this.group.add(goldTip);
      }
    }

    [-1, 1].forEach(side => {
      for (let i = 0; i < 4; i++) {
        const start = new THREE.Vector3(side * (0.2 + i * 0.07), 1.48 + i * 0.04, 1.9 - i * 0.12);
        const end = new THREE.Vector3(side * (0.42 + i * 0.17), 3.15 - i * 0.28, 0.78 - i * 0.18);
        const hornCurve = new THREE.CatmullRomCurve3([
          start,
          new THREE.Vector3(side * (0.31 + i * 0.12), 1.85 + i * 0.03, 1.75 - i * 0.15),
          new THREE.Vector3(side * (0.4 + i * 0.16), 2.3 - i * 0.08, 1.22 - i * 0.16),
          end
        ]);
        const crest = new THREE.Mesh(createTaperedHorn(hornCurve, 0.145 - i * 0.018, 12), horns);
        crest.castShadow = true;
        crest.receiveShadow = true;
        this.group.add(crest);
      }
    });

    this.wings = [];
    [-1, 1].forEach(side => {
      const wing = new THREE.Group();
      wing.userData.side = side;
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.quadraticCurveTo(side * 0.5, 0.18, side * 0.82, 2.62);
      wingShape.quadraticCurveTo(side * 1.04, 2.05, side * 1.42, 2.42);
      wingShape.quadraticCurveTo(side * 1.7, 1.92, side * 2.04, 2.18);
      wingShape.quadraticCurveTo(side * 2.3, 1.58, side * 2.58, 1.72);
      wingShape.quadraticCurveTo(side * 2.68, 0.88, side * 2.35, 0.34);
      wingShape.quadraticCurveTo(side * 1.62, -0.1, side * 0.34, -0.52);
      wingShape.closePath();
      const membrane = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), new THREE.MeshPhysicalMaterial({
        color: wingColor,
        emissive: 0x321707,
        emissiveIntensity: 0.14,
        side: THREE.DoubleSide,
        roughness: 0.48,
        metalness: 0.18,
        clearcoat: 0.38,
        clearcoatRoughness: 0.38
      }));
      membrane.castShadow = true;
      membrane.receiveShadow = true;
      wing.add(membrane);

      const shoulder = new THREE.Vector3(0, 0, 0);
      const fingerTips = [
        new THREE.Vector3(side * 0.82, 2.62, 0),
        new THREE.Vector3(side * 1.42, 2.42, 0),
        new THREE.Vector3(side * 2.04, 2.18, 0),
        new THREE.Vector3(side * 2.58, 1.72, 0),
        new THREE.Vector3(side * 2.35, 0.34, 0)
      ];
      const ribMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x997047,
        roughness: 0.38,
        metalness: 0.26,
        clearcoat: 0.42
      });
      const veinMaterial = new THREE.MeshStandardMaterial({
        color: 0x775332,
        roughness: 0.52,
        metalness: 0.12
      });
      const ribCurves = fingerTips.map((tip, index) => {
        const ribCurve = new THREE.CatmullRomCurve3([
          shoulder,
          new THREE.Vector3(tip.x * 0.32, tip.y * 0.5 + 0.12, 0.02),
          new THREE.Vector3(tip.x * 0.73, tip.y * 0.84 + 0.06, 0.02),
          tip
        ]);
        const rib = new THREE.Mesh(
          new THREE.TubeGeometry(ribCurve, 18, index === 0 ? 0.055 : 0.035, 7, false),
          ribMaterial
        );
        rib.castShadow = true;
        wing.add(rib);
        return ribCurve;
      });

      for (let rib = 0; rib < ribCurves.length - 1; rib++) {
        for (const t of [0.42, 0.68, 0.86]) {
          const start = ribCurves[rib].getPoint(t);
          const end = ribCurves[rib + 1].getPoint(t);
          const midpoint = start.clone().add(end).multiplyScalar(0.5);
          midpoint.y -= 0.16;
          const veinCurve = new THREE.QuadraticBezierCurve3(start, midpoint, end);
          const vein = new THREE.Mesh(
            new THREE.TubeGeometry(veinCurve, 7, 0.012, 5, false),
            veinMaterial
          );
          wing.add(vein);
        }
      }

      wing.position.set(side * 0.5, 0.42, -0.55);
      wing.rotation.x = -0.25;
      wing.rotation.y = 0;
      this.group.add(wing);
      this.wings.push(wing);
    });

    [-1, 1].forEach(side => {
      const addLimb = (start, end, radiusStart, radiusEnd) => {
        const direction = end.clone().sub(start);
        const limbRotation = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          direction.clone().normalize()
        );
        const limb = new THREE.Mesh(
          new THREE.CapsuleGeometry((radiusStart + radiusEnd) / 2, direction.length(), 6, 10),
          scales
        );
        limb.position.copy(start).add(end).multiplyScalar(0.5);
        limb.quaternion.copy(limbRotation);
        limb.scale.set(radiusStart / ((radiusStart + radiusEnd) / 2), 1, radiusEnd / ((radiusStart + radiusEnd) / 2));
        limb.castShadow = true;
        limb.receiveShadow = true;
        this.group.add(limb);

        const length = direction.length();
        const plateRows = Math.max(3, Math.floor(length / 0.13));
        for (let row = 0; row < plateRows; row++) {
          const along = 0.12 + (row / Math.max(1, plateRows - 1)) * 0.76;
          const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, along) * 0.78;
          const center = start.clone().lerp(end, along);
          const rowOffset = row % 2 ? 0.5 : 0;
          for (let column = 0; column < 3; column++) {
            const angle = ((column + rowOffset) / 3) * Math.PI * 2;
            const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle))
              .applyQuaternion(limbRotation);
            const plate = new THREE.Mesh(
              new THREE.SphereGeometry(1, 9, 7),
              scalePlate
            );
            plate.position.copy(center).addScaledVector(outward, radius * 0.82);
            plate.quaternion.copy(limbRotation);
            plate.rotateY(angle);
            plate.scale.set(radius * 0.56, Math.min(0.13, length / plateRows * 0.64), radius * 0.18);
            plate.castShadow = true;
            this.group.add(plate);
          }
        }
      };

      const addJoint = (position, radius) => {
        const joint = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 9), scales);
        joint.position.copy(position);
        joint.castShadow = true;
        this.group.add(joint);
      };

      const makeFoot = (ankle, toeForward) => {
        const palm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), scales);
        palm.scale.set(1.25, 0.65, 1.4);
        palm.position.copy(ankle).add(new THREE.Vector3(0, -0.12, toeForward * 0.22));
        palm.castShadow = true;
        palm.receiveShadow = true;
        this.group.add(palm);

        for (let toe = -1; toe <= 1; toe++) {
          const toeStart = new THREE.Vector3(
            ankle.x + side * toe * 0.13,
            ankle.y - 0.12,
            ankle.z + toeForward * 0.3
          );
          const toeEnd = new THREE.Vector3(
            toeStart.x + side * toe * 0.055,
            ankle.y - 0.2,
            toeStart.z + toeForward * (0.28 - Math.abs(toe) * 0.035)
          );
          addLimb(toeStart, toeEnd, 0.115, 0.085);
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 8), horns);
          claw.position.copy(toeEnd).add(new THREE.Vector3(0, -0.015, toeForward * 0.09));
          claw.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(0, -0.25, toeForward).normalize()
          );
          claw.castShadow = true;
          this.group.add(claw);
        }
      };

      const hip = new THREE.Vector3(side * 0.63, -0.42, -0.9);
      const knee = new THREE.Vector3(side * 0.9, -1.05, -0.48);
      const hock = new THREE.Vector3(side * 0.84, -0.84, -0.95);
      const hindAnkle = new THREE.Vector3(side * 0.91, -1.28, -1.22);
      addLimb(hip, knee, 0.36, 0.24);
      addJoint(knee, 0.25);
      addLimb(knee, hock, 0.23, 0.18);
      addJoint(hock, 0.19);
      addLimb(hock, hindAnkle, 0.18, 0.15);
      makeFoot(hindAnkle, -1);

      const shoulder = new THREE.Vector3(side * 0.56, -0.42, 0.95);
      const elbow = new THREE.Vector3(side * 0.86, -0.96, 1.1);
      const wrist = new THREE.Vector3(side * 0.83, -1.24, 1.43);
      addLimb(shoulder, elbow, 0.29, 0.2);
      addJoint(elbow, 0.2);
      addLimb(elbow, wrist, 0.19, 0.15);
      makeFoot(wrist, 1);
    });

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.12, -1.15),
      new THREE.Vector3(0, -0.18, -2.15),
      new THREE.Vector3(0.12, -0.22, -3.35),
      new THREE.Vector3(0.42, -0.12, -4.45),
      new THREE.Vector3(0.72, 0.05, -5.35)
    ]);
    const tailVertices = [];
    const tailUvs = [];
    const tailIndices = [];
    const tailRings = 36;
    const tailSides = 12;
    for (let ring = 0; ring <= tailRings; ring++) {
      const t = ring / tailRings;
      const point = tailCurve.getPoint(t);
      const tangent = tailCurve.getTangent(t).normalize();
      const sideAxis = tangent.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
      const upAxis = tangent.clone().cross(sideAxis).normalize();
      const radius = 0.48 * Math.pow(1 - t, 0.9) + 0.008;
      for (let segment = 0; segment < tailSides; segment++) {
        const angle = segment / tailSides * Math.PI * 2;
        const vertex = point.clone()
          .addScaledVector(sideAxis, Math.cos(angle) * radius)
          .addScaledVector(upAxis, Math.sin(angle) * radius);
        tailVertices.push(vertex.x, vertex.y, vertex.z);
        tailUvs.push(segment / tailSides, t);
        if (ring < tailRings) {
          const current = ring * tailSides + segment;
          const next = ring * tailSides + (segment + 1) % tailSides;
          const nextRing = (ring + 1) * tailSides;
          tailIndices.push(current, next, nextRing + segment, next, nextRing + (segment + 1) % tailSides, nextRing + segment);
        }
      }
    }
    const tailGeometry = new THREE.BufferGeometry();
    tailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(tailVertices, 3));
    tailGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(tailUvs, 2));
    tailGeometry.setIndex(tailIndices);
    tailGeometry.computeVertexNormals();
    const tail = new THREE.Mesh(tailGeometry, scales);
    tail.castShadow = true;
    tail.receiveShadow = true;
    this.group.add(tail);

    const tailSegments = 11;
    for (let i = 0; i < tailSegments; i++) {
      const t = i / (tailSegments - 1);
      const point = tailCurve.getPoint(t);
      const tangent = tailCurve.getTangent(t);
      const radius = 0.46 * (1 - t * 0.82);

      [-1, 1].forEach(side => {
        const tailScale = new THREE.Mesh(
          new THREE.ConeGeometry(radius * 0.36, radius * 0.9, 5),
          i % 3 === 0 ? horns : scalePlate
        );
        tailScale.position.set(
          point.x + side * radius * 0.72,
          point.y + radius * 0.22,
          point.z
        );
        tailScale.rotation.z = side * -0.95;
        tailScale.rotation.x = -0.15;
        tailScale.castShadow = true;
        tailScale.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          tangent.clone().normalize()
        );
        tailScale.rotateZ(side * -0.95);
        this.group.add(tailScale);
      });

      if (i > 1 && i < 9) {
        const ridge = new THREE.Mesh(
          new THREE.ConeGeometry(radius * 0.32, radius * 1.15, 5),
          i % 2 ? horns : scalePlate
        );
        ridge.position.set(point.x, point.y + radius * 0.78, point.z);
        ridge.rotation.x = -0.18;
        ridge.castShadow = true;
        this.group.add(ridge);
      }
    }

    const tailTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.55, 7),
      scalePlate
    );
    const tailEnd = tailCurve.getPoint(1);
    const tailDirection = tailCurve.getTangent(1).normalize();
    tailTip.position.copy(tailEnd).addScaledVector(tailDirection, -0.28);
    tailTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tailDirection);
    tailTip.castShadow = true;
    this.group.add(tailTip);

    // Small, evenly spaced markings give the dragon a hand-painted scale pattern.
    const scaleMark = new THREE.MeshStandardMaterial({
      color: options.markings ?? 0xb77b2b,
      roughness: 0.55,
      metalness: 0.12
    });
    for (let i = 0; i < 7; i++) {
      [-1, 1].forEach(side => {
        const marking = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 5), scaleMark);
        marking.scale.set(1.4, 0.25, 1);
        marking.position.set(side * (0.42 + (i % 2) * 0.08), 0.66 - i * 0.12, 1.15 - i * 0.42);
        this.group.add(marking);
      });
    }

    const hornMat = horns;
    [-1, 1].forEach(side => {
      const browCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.34, 1.48, 2.18),
        new THREE.Vector3(side * 0.44, 1.8, 2.08),
        new THREE.Vector3(side * 0.56, 1.95, 1.8),
        new THREE.Vector3(side * 0.62, 1.88, 1.55)
      ]);
      const brow = new THREE.Mesh(createTaperedHorn(browCurve, 0.13, 12), hornMat);
      brow.castShadow = true;
      brow.receiveShadow = true;
      this.group.add(brow);

      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.58, 5), scales);
      ear.position.set(side * 0.48, 1.62, 1.9);
      ear.rotation.z = side * -0.28;
      ear.castShadow = true;
      this.group.add(ear);
    });

    const irisCanvas = document.createElement('canvas');
    irisCanvas.width = 128;
    irisCanvas.height = 128;
    const irisContext = irisCanvas.getContext('2d');
    if (!irisContext) throw new Error('Unable to create dragon eye texture.');
    const irisGradient = irisContext.createRadialGradient(64, 64, 8, 64, 64, 62);
    irisGradient.addColorStop(0, '#f7d66c');
    irisGradient.addColorStop(0.24, '#d99425');
    irisGradient.addColorStop(0.68, '#a94e12');
    irisGradient.addColorStop(1, '#382016');
    irisContext.fillStyle = irisGradient;
    irisContext.fillRect(0, 0, 128, 128);
    for (let ray = 0; ray < 36; ray++) {
      const angle = ray / 36 * Math.PI * 2;
      irisContext.beginPath();
      irisContext.moveTo(64 + Math.cos(angle) * 22, 64 + Math.sin(angle) * 22);
      irisContext.lineTo(64 + Math.cos(angle + 0.035) * 58, 64 + Math.sin(angle + 0.035) * 58);
      irisContext.strokeStyle = ray % 3 === 0 ? 'rgba(255, 220, 125, 0.48)' : 'rgba(76, 35, 12, 0.38)';
      irisContext.lineWidth = ray % 3 === 0 ? 2 : 1;
      irisContext.stroke();
    }
    const irisTexture = new THREE.CanvasTexture(irisCanvas);
    irisTexture.colorSpace = THREE.SRGBColorSpace;
    const socketMat = new THREE.MeshPhysicalMaterial({ color: 0x050a10, roughness: 0.3, clearcoat: 0.45 });
    const eyeballMat = new THREE.MeshPhysicalMaterial({ color: 0xd9c38b, roughness: 0.24, clearcoat: 0.8 });
    const irisMat = new THREE.MeshPhysicalMaterial({
      map: irisTexture,
      roughness: 0.22,
      metalness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.08
    });
    const pupilMat = new THREE.MeshPhysicalMaterial({ color: 0x090704, roughness: 0.12, clearcoat: 1 });
    const lidMat = new THREE.MeshPhysicalMaterial({ color: primary, roughness: 0.28, metalness: 0.3, clearcoat: 0.5 });
    [-1, 1].forEach(side => {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 16), socketMat);
      socket.scale.set(1.05, 0.84, 0.48);
      socket.position.set(side * 0.48, 1.32, 2.64);
      socket.castShadow = true;
      this.group.add(socket);

      const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 18), eyeballMat);
      eyeball.scale.set(1, 0.88, 0.52);
      eyeball.position.set(side * 0.48, 1.32, 2.72);
      this.group.add(eyeball);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 24), irisMat);
      iris.scale.set(1, 1, 0.44);
      iris.position.set(side * 0.48, 1.32, 2.82);
      this.group.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), pupilMat);
      pupil.scale.set(0.42, 1.6, 0.48);
      pupil.position.set(side * 0.48, 1.32, 2.89);
      this.group.add(pupil);

      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff1cc })
      );
      glint.position.set(side * 0.48 - side * 0.045, 1.37, 2.93);
      this.group.add(glint);

      const upperLidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.22, 1.34, 2.77),
        new THREE.Vector3(side * 0.31, 1.49, 2.8),
        new THREE.Vector3(side * 0.48, 1.54, 2.8),
        new THREE.Vector3(side * 0.65, 1.48, 2.76),
        new THREE.Vector3(side * 0.73, 1.34, 2.69)
      ]);
      const upperLid = new THREE.Mesh(
        new THREE.TubeGeometry(upperLidCurve, 14, 0.055, 8, false),
        lidMat
      );
      upperLid.castShadow = true;
      this.group.add(upperLid);

      const lowerLidCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.25, 1.25, 2.76),
        new THREE.Vector3(side * 0.39, 1.16, 2.79),
        new THREE.Vector3(side * 0.55, 1.16, 2.77),
        new THREE.Vector3(side * 0.68, 1.24, 2.72)
      ]);
      const lowerLid = new THREE.Mesh(
        new THREE.TubeGeometry(lowerLidCurve, 10, 0.028, 7, false),
        scalePlate
      );
      this.group.add(lowerLid);
    });

    this.group.position.set(0, 2.1, 0);
    this.group.rotation.y = Math.PI;
    this.group.scale.setScalar(1.28);
    this.wingTime = 0;
  }

  update(delta, moving, speedFactor = 1) {
    this.wingTime += delta * (moving ? 9 : 3);
    this.wings.forEach((wing, index) => {
      wing.rotation.z = wing.userData.side * Math.sin(this.wingTime + index * 0.25) * (moving ? 0.24 : 0.08);
    });
    this.group.position.y += Math.sin(this.wingTime * 0.7) * delta * (moving ? 0.018 : 0.008);
    this.group.rotation.z = Math.sin(this.wingTime * 0.45) * (moving ? 0.018 : 0.008);
  }

  resetPosition() {
    this.group.position.set(0, 2.1, 0);
    this.group.rotation.y = Math.PI;
  }
}