import { PALETTE } from './palette.js';

export const HEAD_ANCHORS = Object.freeze({
  eyesY: 0.02,
  browsY: 0.085,
  frontZ: 0.195,
  crownY: 0.125,
  neckY: -0.2,
});

const HEAD_RADIUS = 0.21;

export function buildCharHead(THREE, skinColor = PALETTE.skin) {
  const group = new THREE.Group();
  group.name = 'char_head';

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.72,
    metalness: 0.02,
  });

  const innerEarColor = new THREE.Color(skinColor).offsetHSL(-0.01, 0.08, -0.09);
  const innerEarMat = new THREE.MeshStandardMaterial({
    color: innerEarColor,
    roughness: 0.78,
    metalness: 0.0,
  });

  // Slightly flattened stylized head sphere facing +Z
  const headGeo = new THREE.SphereGeometry(HEAD_RADIUS, 24, 20);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.name = 'char_head_cranium';
  headMesh.scale.set(1.03, 0.94, 0.97);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  group.add(headMesh);

  // Subtle small rounded nose bump on +Z front face
  const noseGeo = new THREE.SphereGeometry(0.024, 12, 10);
  const noseMesh = new THREE.Mesh(noseGeo, skinMat);
  noseMesh.name = 'char_head_nose';
  noseMesh.position.set(0, -0.015, 0.205);
  noseMesh.scale.set(1.0, 0.85, 0.92);
  noseMesh.castShadow = true;
  noseMesh.receiveShadow = true;
  group.add(noseMesh);

  // Softly angled side ears with subtle inner hollow tint
  const earGeo = new THREE.SphereGeometry(0.052, 14, 12);
  const innerEarGeo = new THREE.SphereGeometry(0.032, 10, 8);

  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.name = side < 0 ? 'char_head_ear_left' : 'char_head_ear_right';
    earGroup.position.set(side * 0.212, -0.01, -0.015);
    earGroup.rotation.set(0.04, side * -0.22, side * -0.08);

    const outer = new THREE.Mesh(earGeo, skinMat);
    outer.scale.set(0.46, 1.0, 0.78);
    outer.castShadow = true;
    outer.receiveShadow = true;
    earGroup.add(outer);

    const inner = new THREE.Mesh(innerEarGeo, innerEarMat);
    inner.position.set(side * 0.01, -0.002, 0.014);
    inner.scale.set(0.32, 0.82, 0.56);
    earGroup.add(inner);

    group.add(earGroup);
  }

  // Slender short neck cylinder tucked into lower head, socket at y = -0.20
  const neckGeo = new THREE.CylinderGeometry(0.068, 0.078, 0.11, 14);
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.name = 'char_head_neck';
  neckMesh.position.set(0, -0.145, -0.006);
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  group.add(neckMesh);

  const geos = [headGeo, noseGeo, earGeo, innerEarGeo, neckGeo];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (let i = 0; i < geos.length; i++) geos[i].dispose?.();
    skinMat.dispose?.();
    innerEarMat.dispose?.();
  };

  group.dispose = dispose;
  group.userData.anchors = HEAD_ANCHORS;
  group.userData.dispose = dispose;
  return group;
}
