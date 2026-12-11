import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js';
import { Dragon } from './dragon.js';

const WORLD_SIZE = 48;
const keys = {};
let scene, camera, renderer, dragon;
let running = false;
let maxHealth = 100;
let health = maxHealth;
let stamina = 100;
let prey = 0;
let defeated = 0;
let friends = 0;
let level = 1;
let xp = 0;
let xpNeeded = 100;
let timeLeft = 120;
let lastTime = performance.now();
let fireCooldown = 0;
let damageCooldown = 0;
let fireDamageTimer = 0;
let breathingFire = false;
let fireFlame = null;
let movementVelocity = new THREE.Vector3();
let verticalVelocity = 0;
let spawnTimer = 0;
let enemies = [];
let preyItems = [];
let friendlyDragons = [];
const cavePositions = [new THREE.Vector3(-32, 0, -30), new THREE.Vector3(32, 0, 30), new THREE.Vector3(-30, 0, 32)];

init();
animate();

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa8c4d6);
  scene.fog = new THREE.FogExp2(0xc4cfca, 0.006);

  camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 150);
  camera.position.set(0, 14, 18);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xeaf5dc, 0x3f4934, 2.1));
  const sun = new THREE.DirectionalLight(0xffe0a3, 2);
  sun.position.set(-18, 28, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -50;
  sun.shadow.camera.right = 50;
  sun.shadow.camera.top = 50;
  sun.shadow.camera.bottom = -50;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(140, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { topColor: { value: new THREE.Color(0x72a2c5) }, bottomColor: { value: new THREE.Color(0xd8d2bd) } },
      vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 worldPosition = modelMatrix * vec4(position,1.0); vWorldPosition = worldPosition.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vWorldPosition; void main(){ float h = normalize(vWorldPosition).y; gl_FragColor = vec4(mix(bottomColor, topColor, smoothstep(-0.15,0.55,h)),1.0); }'
    })
  );
  scene.add(sky);

  const groundGeometry = new THREE.PlaneGeometry(120, 120, 60, 60);
  const groundPositions = groundGeometry.attributes.position;
  for (let i = 0; i < groundPositions.count; i++) {
    const x = groundPositions.getX(i);
    const y = groundPositions.getY(i);
    const distance = Math.sqrt(x * x + y * y);
    const hill = Math.sin(x * 0.11) * 0.45 + Math.cos(y * 0.09) * 0.38;
    groundPositions.setZ(i, distance > 38 ? hill + 1.2 : hill * 0.35);
  }
  groundGeometry.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeometry, new THREE.MeshStandardMaterial({ color: 0x657d4a, roughness: 0.94, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const lake = new THREE.Mesh(
    new THREE.CircleGeometry(12, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x315d69, roughness: 0.12, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 })
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(25, 0.22, -18);
  lake.receiveShadow = true;
  scene.add(lake);

  for (let i = 0; i < 42; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 24 + Math.random() * 34;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.32, 2.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 1 })
    );
    trunk.position.set(x, 1.35, z);
    trunk.castShadow = true;

    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(1.5 + Math.random() * 0.5, 4.2 + Math.random(), 8),
      new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x31583a : 0x456944, roughness: 0.9 })
    );
    crown.position.set(x, 4.2, z);
    crown.castShadow = true;
    scene.add(trunk, crown);
  }

  for (let i = 0; i < 16; i++) {
    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(8 + Math.random() * 7, 12 + Math.random() * 9, 7),
      new THREE.MeshStandardMaterial({ color: 0x53635d, roughness: 1 })
    );
    const angle = i / 16 * Math.PI * 2;
    mountain.position.set(Math.cos(angle) * 62, 4, Math.sin(angle) * 62);
    mountain.castShadow = true;
    scene.add(mountain);
  }

  cavePositions.forEach(position => {
    const cave = new THREE.Mesh(
      new THREE.DodecahedronGeometry(4, 0),
      new THREE.MeshStandardMaterial({ color: 0x4a4135, roughness: 1 })
    );
    cave.position.copy(position);
    cave.position.y = 2;
    cave.scale.set(1.4, 1, 1);
    cave.castShadow = true;
    scene.add(cave);
  });

  for (let i = 0; i < 55; i++) {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.25 + Math.random() * 0.55, 0),
      new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x77725f : 0x58634d, roughness: 1 })
    );
    rock.position.set(randomWorld(), 0.2, randomWorld());
    rock.scale.y *= 0.5;
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    rock.castShadow = true;
    scene.add(rock);
  }

  dragon = new Dragon();
  scene.add(dragon.group);
  for (let i = 0; i < 6; i++) spawnPrey();
  for (let i = 0; i < 3; i++) spawnEnemy();
  cavePositions.slice(0, 1).forEach(position => spawnEnemy(position, true));
  for (let i = 0; i < 3; i++) spawnFriendlyDragon();

  window.addEventListener('keydown', event => { keys[event.key.toLowerCase()] = true; });
  window.addEventListener('keyup', event => { keys[event.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => {
    for (const key of Object.keys(keys)) keys[key] = false;
  });
  window.addEventListener('resize', onResize);

  document.querySelectorAll('[data-key]').forEach(button => {
    const key = button.dataset.key.toLowerCase();
    const start = event => { event.preventDefault(); keys[key] = true; };
    const end = event => { event.preventDefault(); keys[key] = false; };
    button.addEventListener('pointerdown', start);
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
  });

  document.getElementById('startButton').addEventListener('click', startGame);
  document.getElementById('restartButton').addEventListener('click', () => window.location.reload());
}

function randomWorld() { return (Math.random() - 0.5) * WORLD_SIZE * 2; }

function spawnPrey() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0x8a6543, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 6), material);
  body.scale.set(1.1, 0.7, 1.5);
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), material);
  head.position.set(0, 0.1, 0.68);
  group.add(head);
  group.position.set(randomWorld(), 0.55, randomWorld());
  scene.add(group);
  preyItems.push({ group, phase: Math.random() * 6 });
}

function spawnEnemy(cavePosition = null, boss = false) {
  const serpent = new THREE.Group();
  const serpentScale = new THREE.MeshStandardMaterial({
    color: boss ? 0x741f1f : 0x55a630,
    roughness: 0.8
  });

  for (let i = 0; i < 4; i++) {
    const segment = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), serpentScale);
    segment.position.z = i * 0.72;
    segment.scale.set(0.85, 0.55, 1);
    segment.castShadow = true;
    serpent.add(segment);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 6), serpentScale);
  head.position.z = 3;
  head.scale.set(0.9, 0.55, 1);
  head.castShadow = true;
  serpent.add(head);

  const eyeSocketMaterial = new THREE.MeshStandardMaterial({ color: boss ? 0x210b0b : 0x173311, roughness: 0.72 });
  const eyeWhiteMaterial = new THREE.MeshPhysicalMaterial({ color: 0xe7d59b, roughness: 0.28, clearcoat: 0.65 });
  const irisMaterial = new THREE.MeshPhysicalMaterial({
    color: boss ? 0xd84821 : 0xd9a52d,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.9
  });
  const pupilMaterial = new THREE.MeshPhysicalMaterial({ color: 0x080604, roughness: 0.12, clearcoat: 1 });
  const glintMaterial = new THREE.MeshBasicMaterial({ color: 0xfff2d1 });
  [-1, 1].forEach(side => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), eyeSocketMaterial);
    socket.scale.set(1.15, 0.95, 0.72);
    socket.position.set(side * 0.34, 0.34, 3.38);
    socket.castShadow = true;
    serpent.add(socket);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 14), eyeWhiteMaterial);
    eyeball.scale.set(1, 0.92, 0.72);
    eyeball.position.set(side * 0.34, 0.35, 3.45);
    serpent.add(eyeball);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.09, 18, 14), irisMaterial);
    iris.scale.set(0.92, 1, 0.55);
    iris.position.set(side * 0.34, 0.35, 3.53);
    serpent.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), pupilMaterial);
    pupil.scale.set(0.42, 1.65, 0.42);
    pupil.position.set(side * 0.34, 0.35, 3.575);
    serpent.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glintMaterial);
    glint.position.set(side * 0.34 - 0.025, 0.385, 3.61);
    serpent.add(glint);

    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.18, 0.42, 3.42),
      new THREE.Vector3(side * 0.25, 0.52, 3.44),
      new THREE.Vector3(side * 0.38, 0.52, 3.42),
      new THREE.Vector3(side * 0.49, 0.43, 3.36)
    ]);
    const brow = new THREE.Mesh(
      new THREE.TubeGeometry(browCurve, 8, 0.035, 6, false),
      serpentScale
    );
    brow.castShadow = true;
    serpent.add(brow);

    const lowerLidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.21, 0.27, 3.43),
      new THREE.Vector3(side * 0.34, 0.22, 3.47),
      new THREE.Vector3(side * 0.45, 0.28, 3.41)
    ]);
    const lowerLid = new THREE.Mesh(
      new THREE.TubeGeometry(lowerLidCurve, 7, 0.018, 5, false),
      eyeSocketMaterial
    );
    serpent.add(lowerLid);
  });

  const nostrilMaterial = new THREE.MeshBasicMaterial({ color: 0x17200d });
  [-1, 1].forEach(side => {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), nostrilMaterial);
    nostril.scale.set(0.7, 0.55, 0.45);
    nostril.position.set(side * 0.16, 0.16, 3.62);
    serpent.add(nostril);
  });

  const angle = Math.random() * Math.PI * 2;
  if (cavePosition) {
    serpent.position.set(cavePosition.x + 5, 0.55, cavePosition.z + 5);
  } else {
    serpent.position.set(Math.cos(angle) * 38, 0.55, Math.sin(angle) * 38);
  }
  serpent.scale.setScalar(boss ? 1.6 : 1);
  serpent.userData.health = boss ? 80 : 45;
  serpent.userData.maxHealth = boss ? 80 : 45;
  serpent.userData.isBoss = boss;
  scene.add(serpent);
  enemies.push(serpent);
}

function spawnFriendlyDragon() {
  const palette = [
    { primary: 0x4d78a8, secondary: 0x315c86, belly: 0xa5b8ce, wings: 0x7c6a9a, horns: 0xd2af73, markings: 0x86a8c8 },
    { primary: 0x315e56, secondary: 0x21493f, belly: 0x9bb09a, wings: 0x6f8a62, horns: 0xb99a61, markings: 0x668c78 }
  ];
  const friend = new Dragon(palette[friendlyDragons.length % palette.length]);
  const group = friend.group;
  group.scale.setScalar(0.62);
  group.position.set(randomWorld(), 3, randomWorld());
  group.userData.bonded = false;
  group.userData.phase = Math.random() * 6;
  group.userData.dragon = friend;
  scene.add(group);
  friendlyDragons.push(group);
}

function updateFriendlyDragons(delta) {
  friendlyDragons.forEach(friend => {
    friend.userData.phase += delta;
    friend.position.y += Math.sin(friend.userData.phase * 2) * delta * 0.18;
    friend.userData.dragon?.update(delta, true, 1);

    if (friend.userData.bonded) {
      const toPlayer = dragon.group.position.clone().sub(friend.position);
      if (toPlayer.length() > 3) {
        toPlayer.normalize();
        friend.position.addScaledVector(toPlayer, delta * 2);
      }
    }
  });
}

function makeFriend() {
  for (const friend of friendlyDragons) {
    if (!friend.userData.bonded && friend.position.distanceTo(dragon.group.position) < 5) {
      friend.userData.bonded = true;
      friends++;
      gainXp(50);
      health = maxHealth;
      break;
    }
  }
}

function gainXp(amount) {
  xp += amount;
  while (xp >= xpNeeded) {
    xp -= xpNeeded;
    level++;
    xpNeeded = 100 + (level - 1) * 40;
    maxHealth = 100 + (level - 1) * 45;
    health = maxHealth;
  }
}

function startGame() {
  running = true;
  lastTime = performance.now();
  document.getElementById('startScreen').style.display = 'none';
}

function animate(now = performance.now()) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (running) updateGame(delta);
  renderer.render(scene, camera);
}

function updateGame(delta) {
  timeLeft -= delta;
  fireCooldown -= delta;
  damageCooldown -= delta;
  fireDamageTimer -= delta;
  spawnTimer -= delta;
  if (timeLeft <= 0) { endGame(true); return; }

  let moveX = 0;
  let moveZ = 0;
  if (keys.w || keys.arrowup) moveZ -= 1;
  if (keys.s || keys.arrowdown) moveZ += 1;
  if (keys.a || keys.arrowleft) moveX -= 1;
  if (keys.d || keys.arrowright) moveX += 1;

  const moving = moveX !== 0 || moveZ !== 0;
  const flying = keys.shift && stamina > 0;
  const moveSpeed = flying ? 13 : 8;
  if (moving) {
    const length = Math.hypot(moveX, moveZ);
    moveX /= length;
    moveZ /= length;
  }

  const desiredVelocity = new THREE.Vector3(moveX * moveSpeed, 0, moveZ * moveSpeed);
  const acceleration = moving ? 9 : 14;
  const smoothing = 1 - Math.exp(-acceleration * delta);
  movementVelocity.lerp(desiredVelocity, smoothing);
  if (!moving && movementVelocity.lengthSq() < 0.01) movementVelocity.set(0, 0, 0);

  dragon.group.position.x += movementVelocity.x * delta;
  dragon.group.position.z += movementVelocity.z * delta;
  if (movementVelocity.lengthSq() > 0.25) {
    const heading = Math.atan2(movementVelocity.x, movementVelocity.z);
    let angleDifference = heading - dragon.group.rotation.y;
    angleDifference = Math.atan2(Math.sin(angleDifference), Math.cos(angleDifference));
    dragon.group.rotation.y += angleDifference * (1 - Math.exp(-10 * delta));
  }

  let verticalInput = 0;
  if (flying) verticalInput += 1;
  if (keys.e) verticalInput += 1;
  if (keys.q || keys['1']) verticalInput -= 1;
  const desiredVerticalVelocity = verticalInput * 5;
  verticalVelocity = THREE.MathUtils.damp(verticalVelocity, desiredVerticalVelocity, 8, delta);
  dragon.group.position.y += verticalVelocity * delta;
  dragon.group.position.y = THREE.MathUtils.clamp(dragon.group.position.y, 1.5, 16);

  if (keys.f) makeFriend();

  if (flying) stamina -= 10 * delta;
  else stamina = Math.min(100, stamina + 18 * delta);

  dragon.group.position.x = THREE.MathUtils.clamp(dragon.group.position.x, -WORLD_SIZE, WORLD_SIZE);
  dragon.group.position.z = THREE.MathUtils.clamp(dragon.group.position.z, -WORLD_SIZE, WORLD_SIZE);
  dragon.update(delta, moving, flying ? 1.5 : 1);

  breathingFire = Boolean(keys[' '] && stamina >= 12);
  if (breathingFire) {
    stamina -= 12 * delta;
    breatheFire(delta);
  } else {
    stopBreathingFire();
  }

  updateCamera();
  updatePrey(delta);
  updateEnemies(delta);
  updateFriendlyDragons(delta);

  if (spawnTimer <= 0) {
    if (enemies.length < 8) spawnEnemy();
    if (preyItems.length < 8) spawnPrey();
    spawnTimer = 4;
  }
  updateHud();
}

function breatheFire(delta) {
  const direction = new THREE.Vector3(Math.sin(dragon.group.rotation.y), 0, Math.cos(dragon.group.rotation.y));

  if (!fireFlame) {
    fireFlame = new THREE.Group();
    const flameCanvas = document.createElement('canvas');
    flameCanvas.width = 128;
    flameCanvas.height = 256;
    const flameContext = flameCanvas.getContext('2d');
    if (!flameContext) throw new Error('Unable to create flame texture.');
    const flameGradient = flameContext.createLinearGradient(0, 256, 0, 0);
    flameGradient.addColorStop(0, 'rgba(255, 255, 220, 0.98)');
    flameGradient.addColorStop(0.16, 'rgba(255, 222, 75, 0.96)');
    flameGradient.addColorStop(0.43, 'rgba(255, 112, 14, 0.88)');
    flameGradient.addColorStop(0.72, 'rgba(226, 42, 4, 0.62)');
    flameGradient.addColorStop(1, 'rgba(118, 13, 0, 0)');
    flameContext.fillStyle = flameGradient;
    flameContext.fillRect(0, 0, flameCanvas.width, flameCanvas.height);
    const flameTexture = new THREE.CanvasTexture(flameCanvas);
    flameTexture.colorSpace = THREE.SRGBColorSpace;
    const layers = [
      { width: 2.1, length: 5, opacity: 0.18 },
      { width: 1.55, length: 4.35, opacity: 0.32 },
      { width: 1.05, length: 3.45, opacity: 0.48 },
      { width: 0.58, length: 2.55, opacity: 0.64 }
    ];
    fireFlame.userData.layers = layers.flatMap((layer, index) => {
      const shape = new THREE.Shape();
      const half = layer.width / 2;
      shape.moveTo(-half * 0.42, 0);
      shape.bezierCurveTo(-half * 1.1, layer.length * 0.2, -half * 0.45, layer.length * 0.31, -half * 0.15, layer.length * 0.48);
      shape.quadraticCurveTo(half * 0.05, layer.length * 0.36, half * 0.1, layer.length * 0.26);
      shape.quadraticCurveTo(half * 0.4, layer.length * 0.62, half, layer.length);
      shape.quadraticCurveTo(half * 1.08, layer.length * 0.68, half * 0.45, layer.length * 0.49);
      shape.quadraticCurveTo(half * 1.02, layer.length * 0.22, half * 0.35, layer.length * 0.08);
      shape.quadraticCurveTo(0, -0.08, -half * 0.42, 0);
      shape.closePath();
      const geometry = new THREE.ShapeGeometry(shape, 16);
      geometry.computeBoundingBox();
      const bounds = geometry.boundingBox;
      const positions = geometry.getAttribute('position');
      const uvs = new Float32Array(positions.count * 2);
      for (let vertex = 0; vertex < positions.count; vertex++) {
        uvs[vertex * 2] = (positions.getX(vertex) - bounds.min.x) / (bounds.max.x - bounds.min.x);
        uvs[vertex * 2 + 1] = (positions.getY(vertex) - bounds.min.y) / (bounds.max.y - bounds.min.y);
      }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          map: flameTexture,
          transparent: true,
          opacity: layer.opacity,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      const planeAngle = index === 0 ? 0 : (index % 2 ? 0.35 : -0.35);
      mesh.rotation.y = planeAngle;
      mesh.renderOrder = 8 + index;
      fireFlame.add(mesh);
      if (index === 0) return [mesh];
      const crossingPlane = mesh.clone();
      crossingPlane.rotation.y = -planeAngle;
      crossingPlane.renderOrder = 8 + index;
      fireFlame.add(crossingPlane);
      return [mesh, crossingPlane];
    });

    const fireLight = new THREE.PointLight(0xff6a16, 3.5, 6, 2);
    fireLight.position.y = 1.2;
    fireFlame.add(fireLight);
    fireFlame.userData.fireLight = fireLight;

    fireFlame.userData.embers = [];
    for (let i = 0; i < 12; i++) {
      const ember = new THREE.Mesh(
        new THREE.SphereGeometry(0.015 + Math.random() * 0.025, 6, 5),
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? 0xffef9c : 0xff6a12,
          transparent: true,
          opacity: 0.9
        })
      );
      ember.position.set((Math.random() - 0.5) * 0.55, Math.random() * 4.2, (Math.random() - 0.5) * 0.55);
      ember.userData.speed = 2.5 + Math.random() * 3.5;
      ember.userData.drift = (Math.random() - 0.5) * 0.55;
      fireFlame.userData.embers.push(ember);
      fireFlame.add(ember);
    }

    fireFlame.userData.flamePuffs = [];
    const puffColors = [0xe93b08, 0xff5b08, 0xff850b, 0xffbd25];
    for (let i = 0; i < 24; i++) {
      const progress = Math.random();
      const size = 0.08 + Math.random() * 0.1;
      const color = puffColors[Math.min(puffColors.length - 1, Math.floor(progress * puffColors.length))];
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(1, 10, 8),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.42,
          depthWrite: false
        })
      );
      puff.userData.size = size;
      puff.userData.speed = 2.8 + Math.random() * 3.8;
      puff.userData.phase = Math.random() * Math.PI * 2;
      puff.userData.opacity = 0.22 + Math.random() * 0.2;
      puff.position.set(
        (Math.random() - 0.5) * 0.65,
        progress * 4.4,
        (Math.random() - 0.5) * 0.65
      );
      puff.scale.set(size * 0.75, size * 2.2, size * 0.75);
      fireFlame.userData.flamePuffs.push(puff);
      fireFlame.add(puff);
    }

    fireFlame.userData.elapsed = 0;
    scene.add(fireFlame);
  }

  fireFlame.userData.elapsed += delta;
  const elapsed = fireFlame.userData.elapsed;
  const muzzle = dragon.group.position.clone()
    .add(direction.clone().multiplyScalar(1.35));
  muzzle.y += 1.35;
  fireFlame.position.copy(muzzle);
  fireFlame.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
  fireFlame.userData.layers.forEach((layer, index) => {
    const flicker = 1 + Math.sin(elapsed * (17 + index * 4) + index) * 0.1;
    layer.scale.set(flicker, flicker, 1);
  });
  fireFlame.userData.fireLight.intensity = 3 + Math.sin(elapsed * 24) * 0.65;
  fireFlame.userData.embers.forEach(ember => {
    ember.position.y += ember.userData.speed * delta;
    ember.position.x += ember.userData.drift * delta;
    if (ember.position.y > 5.1) {
      ember.position.set((Math.random() - 0.5) * 0.55, -0.15, (Math.random() - 0.5) * 0.55);
      ember.userData.drift = (Math.random() - 0.5) * 0.55;
    }
  });
  fireFlame.userData.flamePuffs.forEach(puff => {
    puff.userData.phase += delta * 8;
    puff.position.y += puff.userData.speed * delta;
    puff.position.x += Math.sin(puff.userData.phase) * delta * 0.32;
    puff.position.z += Math.cos(puff.userData.phase * 0.8) * delta * 0.24;
    if (puff.position.y > 4.7) {
      puff.position.set((Math.random() - 0.5) * 0.55, -0.15, (Math.random() - 0.5) * 0.55);
      puff.userData.phase = Math.random() * Math.PI * 2;
    }
    const envelope = Math.min(1, puff.position.y * 2.5, (5 - puff.position.y) * 1.4);
    const flicker = 0.78 + Math.sin(puff.userData.phase) * 0.22;
    puff.material.opacity = Math.max(0, puff.userData.opacity * envelope);
    puff.scale.set(
    puff.userData.size * 0.75 * flicker,
    puff.userData.size * (1.8 + flicker),
    puff.userData.size * 0.75 * flicker
    );
  });

  if (fireDamageTimer <= 0) {
    enemies.forEach(enemy => {
      const enemyDirection = enemy.position.clone().sub(dragon.group.position);
      enemyDirection.y = 0;
      if (enemyDirection.length() < 6.5) {
        enemyDirection.normalize();
        const facing = Math.max(0, direction.dot(enemyDirection));
        if (facing > 0.45) {
          enemy.userData.health -= 10;
          if (enemy.userData.health <= 0) {
            scene.remove(enemy);
            enemies.splice(enemies.indexOf(enemy), 1);
            defeated++;
            gainXp(25);
          }
        }
      }
    });
    fireDamageTimer = 1;
  }
}

function stopBreathingFire() {
  if (fireFlame) {
    scene.remove(fireFlame);
    fireFlame.traverse(object => {
      if (object.isMesh) {
        object.geometry.dispose();
        if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
        else object.material.dispose();
      }
    });
    fireFlame = null;
  }
}

function updateCamera() {
  const target = dragon.group.position;
  const forward = new THREE.Vector3(
    Math.sin(dragon.group.rotation.y),
    0,
    Math.cos(dragon.group.rotation.y)
  );
  const side = new THREE.Vector3(
    Math.cos(dragon.group.rotation.y),
    0,
    -Math.sin(dragon.group.rotation.y)
  );
  const cameraTarget = target.clone()
    .addScaledVector(forward, 14)
    .addScaledVector(side, 6);
  cameraTarget.y += 8;
  camera.position.lerp(cameraTarget, 0.07);
  camera.lookAt(target.x, target.y + 1.8, target.z);
}

function updatePrey(delta) {
  for (let i = preyItems.length - 1; i >= 0; i--) {
    const item = preyItems[i];
    item.phase += delta;
    item.group.position.y = 0.55 + Math.sin(item.phase * 3) * 0.12;
    if (item.group.position.distanceTo(dragon.group.position) < 1.8) {
      scene.remove(item.group);
      preyItems.splice(i, 1);
      prey++;
      gainXp(15);
      health = Math.min(maxHealth, health + 18);
      setTimeout(spawnPrey, 800);
    }
  }
}

function updateEnemies(delta) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    const direction = dragon.group.position.clone().sub(enemy.position);
    direction.y = 0;
    const groundDistance = direction.length();
    if (groundDistance > 2.1) {
      direction.normalize();
      enemy.position.addScaledVector(direction, delta * (timeLeft < 60 ? 3.4 : 2.6));
      enemy.lookAt(dragon.group.position.x, 0, dragon.group.position.z);
    }

    const contactRange = enemy.userData.isBoss ? 3.2 : 2.2;
    const heightDifference = Math.abs(dragon.group.position.y - enemy.position.y);
    if (groundDistance < contactRange && heightDifference < 3 && damageCooldown <= 0) {
      health -= enemy.userData.isBoss ? 20 : 8;
      damageCooldown = 0.65;
      if (groundDistance > 0.001) {
        enemy.position.addScaledVector(direction.normalize().multiplyScalar(-2), 1);
      }
      updateHud();
      if (health <= 0) endGame(false);
    }
  }
}

function updateHud() {
  document.getElementById('healthFill').style.width = `${Math.max(0, health / maxHealth * 100)}%`;
  document.getElementById('staminaFill').style.width = `${Math.max(0, stamina)}%`;
  document.getElementById('level').textContent = level;
  document.getElementById('xpFill').style.width = `${Math.min(100, xp / xpNeeded * 100)}%`;
  const seconds = Math.ceil(timeLeft);
  document.getElementById('time').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  document.getElementById('score').textContent = `Friends ${friends} · Prey ${prey} · Serpents defeated ${defeated}`;
}

function endGame(survived) {
  running = false;
  document.getElementById('endTitle').textContent = survived ? 'Dawn Returns' : 'The Hunt Ends';
  document.getElementById('endStats').textContent = `Friends: ${friends} · Level: ${level} · Prey: ${prey} · Serpents defeated: ${defeated}`;
  document.getElementById('gameOver').style.display = 'grid';
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}