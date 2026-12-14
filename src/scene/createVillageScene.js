const mat = (THREE, color, roughness = 0.78, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

function addMesh(THREE, parent, geometry, material, position, cast = true, receive = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

function addBox(THREE, parent, size, position, material, rotation = [0, 0, 0], bevel = false) {
  const geometry = new THREE.BoxGeometry(...size);
  const mesh = addMesh(THREE, parent, geometry, material, position);
  mesh.rotation.set(...rotation);
  return mesh;
}

function addRod(THREE, parent, start, end, radius, material, radialSegments = 12) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = new THREE.Vector3().subVectors(b, a);
  const mesh = addMesh(THREE, parent, new THREE.CylinderGeometry(radius * 0.86, radius, direction.length(), radialSegments), material, [0, 0, 0]);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function addWindow(THREE, parent, x, y, z, materials, flower = true) {
  const { trim, glass, shutter, flowerBox, flowerRed, flowerGreen } = materials;
  addBox(THREE, parent, [1.38, 0.16, 1.28], [x, y, z], trim);
  addBox(THREE, parent, [1.12, 0.08, 1.02], [x, y - 0.105, z], glass);
  addBox(THREE, parent, [0.075, 0.05, 1.02], [x, y - 0.16, z], trim);
  addBox(THREE, parent, [1.12, 0.05, 0.075], [x, y - 0.16, z], trim);
  for (const side of [-1, 1]) {
    addBox(THREE, parent, [0.34, 0.15, 1.35], [x + side * 0.91, y + 0.005, z], shutter);
    for (let i = 0; i < 6; i++) {
      addBox(THREE, parent, [0.31, 0.17, 0.035], [x + side * 0.91, y - 0.085, z - 0.49 + i * 0.19], mat(THREE, '#577b5e'));
    }
  }
  if (flower) {
    addBox(THREE, parent, [1.35, 0.34, 0.22], [x, y - 0.25, z - 0.83], flowerBox);
    for (let i = 0; i < 5; i++) {
      const fx = x - 0.48 + i * 0.24;
      addRod(THREE, parent, [fx, y - 0.27, z - 0.72], [fx, y - 0.27, z - 0.46], 0.025, flowerGreen, 6);
      const bloom = addMesh(THREE, parent, new THREE.SphereGeometry(0.09, 10, 8), flowerRed, [fx, y - 0.28, z - 0.44]);
      bloom.scale.set(1, 0.8, 1);
    }
  }
}

function createCharacter(THREE, options = {}) {
  const group = new THREE.Group();
  const { jacket = '#1678e8', pants = '#202e49', skin = '#f4c7c1', stilt = '#d89a45', scale = 1 } = options;
  group.scale.setScalar(scale);
  const jacketMat = mat(THREE, jacket, 0.62);
  const hoodMat = mat(THREE, new THREE.Color(jacket).multiplyScalar(0.78), 0.68);
  const pantsMat = mat(THREE, pants, 0.78);
  const skinMat = mat(THREE, skin, 0.58);
  const woodMat = mat(THREE, stilt, 0.58);
  const shoeMat = mat(THREE, '#24334c', 0.72);
  const soleMat = mat(THREE, '#e9e0c9', 0.85);
  const headMat = mat(THREE, '#fffdf7', 0.46);

  // Stilts and foot rests.
  const stiltPivots = [];
  for (const side of [-1, 1]) {
    const x = side * 0.48;
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, 0);
    group.add(pivot);
    addRod(THREE, pivot, [0, 0.12, 0], [side * 0.05, 3.05, 0.04], 0.075, woodMat, 10);
    addRod(THREE, pivot, [-0.2, 2.72, 0], [0.2, 2.72, 0], 0.055, woodMat, 10);
    addRod(THREE, pivot, [0, 2.72, 0], [0, 3.15, 0], 0.045, woodMat, 10);
    addBox(THREE, pivot, [0.48, 0.16, 0.34], [0, 3.19, -0.02], shoeMat);
    addBox(THREE, pivot, [0.49, 0.055, 0.35], [0, 3.11, -0.02], soleMat);
    addRod(THREE, group, [x, 3.2, -0.01], [side * 0.25, 3.88, 0], 0.13, pantsMat, 12);
    stiltPivots.push(pivot);
  }
  group.userData.stiltPivots = stiltPivots;
  // Rounded hoodie silhouette and hood.
  const torso = addMesh(THREE, group, new THREE.CapsuleGeometry(0.48, 0.72, 5, 12), jacketMat, [0, 4.46, 0]);
  torso.scale.set(1.12, 1, 0.72);
  const hood = addMesh(THREE, group, new THREE.SphereGeometry(0.43, 24, 18), hoodMat, [0, 4.94, 0.25]);
  hood.scale.set(0.92, 0.68, 0.42);
  addBox(THREE, group, [0.68, 0.12, 0.12], [0, 4.98, -0.31], hoodMat);
  // Sleeves, hands and cuffs.
  for (const side of [-1, 1]) {
    addRod(THREE, group, [side * 0.42, 4.76, 0], [side * 0.73, 4.34, -0.02], 0.17, jacketMat, 14);
    addMesh(THREE, group, new THREE.SphereGeometry(0.16, 14, 12), skinMat, [side * 0.76, 4.26, -0.02]);
  }
  // Head: simple, bright, rounded, intentionally facing away from the camera.
  addMesh(THREE, group, new THREE.SphereGeometry(0.57, 32, 24), headMat, [0, 5.65, 0.04]);
  return group;
}

function addTree(THREE, scene, x, z, height = 5.2) {
  const trunk = mat(THREE, '#9a633b');
  const leaves = [mat(THREE, '#3c8d49'), mat(THREE, '#4d9d4f'), mat(THREE, '#347d43')];
  addRod(THREE, scene, [x, 0, z], [x + 0.15, height * 0.78, z], 0.28, trunk, 12);
  const clusters = [[0, height * 0.75, 0, 1.35], [-0.8, height * 0.7, 0.2, 1.0], [0.7, height * 0.78, -0.1, 1.1], [0.1, height * 1.02, 0.1, 1.0]];
  clusters.forEach(([dx, y, dz, r], i) => {
    const crown = addMesh(THREE, scene, new THREE.IcosahedronGeometry(r, 2), leaves[i % leaves.length], [x + dx, y, z + dz]);
    crown.scale.set(1.05, 0.9, 0.95);
  });
}

function addNeighborHouse(THREE, scene, x, z, scale = 0.72) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  const wall = mat(THREE, '#e9e5d4');
  const roof = mat(THREE, '#b94d32');
  const glass = mat(THREE, '#354e58', 0.35);
  addBox(THREE, g, [8, 5.1, 6], [0, 2.55, 0], wall);
  const a = addBox(THREE, g, [8.6, 0.28, 4], [0, 5.45, -1.6], roof, [-0.48, 0, 0]);
  const b = addBox(THREE, g, [8.6, 0.28, 4], [0, 5.45, 1.6], roof, [0.48, 0, 0]);
  addBox(THREE, g, [1.2, 1.2, 0.12], [-2, 3.5, -3.08], glass);
  addBox(THREE, g, [1.2, 1.2, 0.12], [2, 3.5, -3.08], glass);
  scene.add(g);
}

export function createVillageScene(THREE) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a8c6d4');
  scene.fog = new THREE.Fog('#a8c6d4', 28, 75);

  const camera = new THREE.PerspectiveCamera(37, 16 / 9, 0.1, 150);
  camera.position.set(7.0, 11.5, -24.5);
  camera.lookAt(0, 3.4, -0.6);

  const hemi = new THREE.HemisphereLight('#e9f5ff', '#536344', 2.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d2', 3.2);
  sun.position.set(-10, 18, -9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -24; sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -24;
  sun.shadow.bias = -0.00025;
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#b8dcff', 0.9);
  fill.position.set(10, 8, 12); scene.add(fill);

  const grass = mat(THREE, '#6eaa47', 1);
  const ground = addMesh(THREE, scene, new THREE.PlaneGeometry(120, 120), grass, [0, -0.08, 0], false, true);
  ground.rotation.x = -Math.PI / 2;
  const lawnPatch = mat(THREE, '#82b957', 1);
  const pathMat = mat(THREE, '#b9a58a', 1);
  addBox(THREE, scene, [3.2, 0.08, 15], [-1.8, -0.02, -10.5], pathMat);

  const house = new THREE.Group();
  const wall = mat(THREE, '#f0d36e');
  const trim = mat(THREE, '#f4ead1');
  const glass = mat(THREE, '#344d58', 0.28, 0.08);
  const shutter = mat(THREE, '#668b68');
  const flowerBox = mat(THREE, '#b65d2f');
  const flowerRed = mat(THREE, '#d84f45');
  const flowerGreen = mat(THREE, '#3e874b');
  const roof = mat(THREE, '#c65334', 0.78);
  const roofTile = mat(THREE, '#e17648', 0.78);
  const darkRoof = mat(THREE, '#a9432d');
  const base = mat(THREE, '#b9b4a7');
  addBox(THREE, house, [13, 6.2, 6.25], [0, 3.12, 0], wall);
  addBox(THREE, house, [13.15, 0.22, 6.35], [0, 0.13, 0], base);
  // Pitched roof slabs with fine horizontal tile courses.
  addBox(THREE, house, [13.9, 0.34, 4.55], [0, 6.9, -1.77], roof, [-0.53, 0, 0]);
  addBox(THREE, house, [13.9, 0.34, 4.55], [0, 6.9, 1.77], roof, [0.53, 0, 0]);
  for (let i = 0; i < 10; i++) {
    const z = -0.12 - i * 0.43;
    const y = 8.1 - Math.abs(z) * 0.58;
    addBox(THREE, house, [13.55, 0.055, 0.075], [0, y, z], i % 2 ? darkRoof : roofTile, [-0.53, 0, 0]);
    const z2 = 0.12 + i * 0.43;
    const y2 = 8.1 - Math.abs(z2) * 0.58;
    addBox(THREE, house, [13.55, 0.055, 0.075], [0, y2, z2], i % 2 ? roofTile : darkRoof, [0.53, 0, 0]);
  }
  // Roof ridge cap.
  addRod(THREE, house, [-6.8, 8.15, 0], [6.8, 8.15, 0], 0.13, darkRoof, 10);

  const winMats = { trim, glass, shutter, flowerBox, flowerRed, flowerGreen };
  addWindow(THREE, house, -3.25, -3.18, 4.5, winMats, true);
  addWindow(THREE, house, 0, -3.18, 4.5, winMats, false);
  addWindow(THREE, house, 3.25, -3.18, 4.5, winMats, true);
  addWindow(THREE, house, -2.25, -3.18, 1.55, winMats, true);
  addWindow(THREE, house, 2.25, -3.18, 1.55, winMats, true);
  // Main green door and balcony landing.
  const door = mat(THREE, '#214d45');
  addBox(THREE, house, [1.45, 2.65, 0.2], [-5.2, 1.65, -3.24], door);
  addBox(THREE, house, [0.12, 0.12, 0.12], [-4.7, 1.5, -3.38], mat(THREE, '#d7b65f'));
  addBox(THREE, house, [2.2, 0.18, 1.15], [-5.1, 2.75, -4.0], mat(THREE, '#a56e43'));
  for (const x of [-6.0, -4.2]) addRod(THREE, house, [x, 2.75, -4.0], [x, 1.4, -4.0], 0.045, mat(THREE, '#333d37'));
  addBox(THREE, house, [0.65, 0.4, 0.18], [-4.2, 4.4, -3.4], mat(THREE, '#d7432d'));
  // Dormer windows on the roof.
  for (const x of [-3.5, 3.5]) {
    addBox(THREE, house, [1.1, 1.15, 0.85], [x, 7.35, -2.45], wall);
    addBox(THREE, house, [1.3, 0.18, 1.0], [x, 7.95, -2.48], roof, [-0.3, 0, 0]);
    addBox(THREE, house, [0.72, 0.78, 0.12], [x, 7.4, -2.91], trim);
    addBox(THREE, house, [0.56, 0.62, 0.06], [x, 7.4, -2.99], glass);
    addBox(THREE, house, [0.06, 0.65, 0.06], [x, 7.4, -3.04], trim);
    addBox(THREE, house, [0.58, 0.06, 0.06], [x, 7.4, -3.04], trim);
  }
  scene.add(house);

  // A small person peeking from the central upstairs window.
  const windowPerson = new THREE.Group();
  const wpHead = mat(THREE, '#fff0df');
  const wpHair = mat(THREE, '#392d38');
  const wpDress = mat(THREE, '#bd5060');
  addMesh(THREE, windowPerson, new THREE.SphereGeometry(0.26, 20, 16), wpHead, [0, 0.55, 0]);
  addMesh(THREE, windowPerson, new THREE.SphereGeometry(0.27, 18, 14), wpHair, [0, 0.69, 0.09]).scale.set(1.05, 0.58, 0.65);
  addBox(THREE, windowPerson, [0.55, 0.48, 0.2], [0, 0.12, 0], wpDress);
  windowPerson.position.set(0, 4.22, -3.48);
  scene.add(windowPerson);

  // Roof rotor, built as a real 3D assembly.
  const rotor = new THREE.Group();
  const rotorRed = mat(THREE, '#e14b38', 0.4, 0.15);
  addRod(THREE, rotor, [0, 0, 0], [0, 1.15, 0], 0.075, mat(THREE, '#6a5842'));
  const wheel = new THREE.Group();
  const ring = addMesh(THREE, wheel, new THREE.TorusGeometry(1.18, 0.075, 10, 64), rotorRed, [0, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addRod(THREE, wheel, [0, 0, 0], [Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0], 0.035, rotorRed, 8);
  }
  addMesh(THREE, wheel, new THREE.SphereGeometry(0.16, 16, 12), mat(THREE, '#594b3e'), [0, 0, 0]);
  wheel.rotation.x = Math.PI / 2;
  wheel.position.y = 1.12;
  rotor.add(wheel);
  rotor.position.set(3.6, 7.9, -0.1);
  scene.add(rotor);

  // Garden, neighbor houses and a rounded low-poly tree.
  addNeighborHouse(THREE, scene, -10.2, 1.4, 0.78);
  addNeighborHouse(THREE, scene, 10.7, 2.0, 0.72);
  addTree(THREE, scene, 8.0, -5.4, 5.5);
  addTree(THREE, scene, -9.2, -2.8, 4.5);

  // Grass flower specks for scale and depth.
  const grassDotMat = mat(THREE, '#d8d88b', 1);
  const grassDotGeo = new THREE.SphereGeometry(0.035, 6, 5);
  for (let i = 0; i < 180; i++) {
    const x = ((i * 37) % 230) / 10 - 11.5;
    const z = -13 + ((i * 61) % 150) / 10;
    if (Math.abs(x) < 6.7 && z > -4.2 && z < 3.4) continue;
    addMesh(THREE, scene, grassDotGeo, grassDotMat, [x, 0.005, z], false, false);
  }

  // Stilt walkers, placed in the foreground like the reference composition.
  const mainWalker = createCharacter(THREE, { jacket: '#126fe2', pants: '#202c49', stilt: '#d9a04c', scale: 1.0 });
  mainWalker.position.set(-0.5, 0, -8.2);
  scene.add(mainWalker);
  const secondWalker = createCharacter(THREE, { jacket: '#91623f', pants: '#263b5b', stilt: '#c99047', scale: 0.83 });
  secondWalker.position.set(5.4, 0, -7.2);
  secondWalker.rotation.y = -0.12;
  scene.add(secondWalker);

  // Subtle soft shadow pools beneath the stilt poles.
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#20351d', transparent: true, opacity: 0.15, depthWrite: false });
  for (const [x, z] of [[-0.98, -8.2], [-0.02, -8.2], [5.0, -7.2], [5.8, -7.2]]) {
    const shadow = addMesh(THREE, scene, new THREE.CircleGeometry(0.55, 24), shadowMat, [x, 0.012, z], false, false);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.3, 0.65, 1);
  }

  const initialCamera = { position: new THREE.Vector3(7.0, 11.5, -24.5), target: new THREE.Vector3(0, 3.4, -0.6) };
  function resetCamera(cameraRef, controlsRef) {
    cameraRef.position.copy(initialCamera.position);
    controlsRef.target.copy(initialCamera.target);
    controlsRef.update();
  }

  function updateScene(t) {
    const p = THREE.MathUtils.clamp(t / 15, 0, 1);
    const ease = p * p * (3 - 2 * p);
    rotor.rotation.y = t * 1.1;
    mainWalker.position.x = -0.5 + Math.sin(t * 1.25) * 0.12;
    mainWalker.position.z = -8.2 + ease * 0.85;
    mainWalker.rotation.y = Math.sin(t * 1.1) * 0.045;
    mainWalker.position.y = Math.abs(Math.sin(t * 2.5)) * 0.035;
    mainWalker.userData.stiltPivots.forEach((pivot, i) => {
      const phase = t * 3.1 + i * Math.PI;
      pivot.rotation.x = Math.sin(phase) * 0.075;
      pivot.rotation.z = Math.cos(phase) * 0.025;
    });
    secondWalker.position.z = -7.2 + Math.sin(t * 0.7) * 0.16;
    secondWalker.rotation.y = -0.12 + Math.sin(t * 0.8) * 0.08;
    secondWalker.position.y = Math.abs(Math.sin(t * 2.1 + 1)) * 0.025;
    secondWalker.userData.stiltPivots.forEach((pivot, i) => {
      pivot.rotation.x = Math.sin(t * 2.6 + i * Math.PI + 1) * 0.05;
    });
    camera.position.lerpVectors(initialCamera.position, new THREE.Vector3(5.8, 10.1, -21.4), ease);
    camera.lookAt(THREE.MathUtils.lerp(0, 0.4, ease), THREE.MathUtils.lerp(3.4, 3.7, ease), THREE.MathUtils.lerp(-0.6, -1.2, ease));
  }

  return { scene, camera, updateScene, resetCamera };
}
