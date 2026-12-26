// AI Town — Pre-baked PMREM IBL helper (pointer-only morning/dusk switching)
const NOOP_IBL = { setDusk() {}, dispose() {}, active: false };

export function createEnvIbl(THREE, renderer, scene, textures) {
  if (
    !THREE ||
    !renderer ||
    !scene ||
    typeof THREE.PMREMGenerator !== 'function' ||
    !(textures?.morning || textures?.dusk)
  ) {
    return NOOP_IBL;
  }

  const prevEnv = scene.environment ?? null;
  let pmrem = null;
  let morningRT = null;
  let duskRT = null;
  let disposed = false;

  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader?.();
    if (textures.morning) morningRT = pmrem.fromEquirectangular(textures.morning);
    if (textures.dusk) duskRT = pmrem.fromEquirectangular(textures.dusk);
  } catch (e) {
    try { morningRT?.dispose?.(); } catch (_) {}
    try { duskRT?.dispose?.(); } catch (_) {}
    try { pmrem?.dispose?.(); } catch (_) {}
    return NOOP_IBL;
  }

  if (!morningRT?.texture && !duskRT?.texture) {
    try { morningRT?.dispose?.(); } catch (_) {}
    try { duskRT?.dispose?.(); } catch (_) {}
    try { pmrem?.dispose?.(); } catch (_) {}
    return NOOP_IBL;
  }

  if (morningRT?.texture) {
    scene.environment = morningRT.texture;
  }

  const setDusk = (flag) => {
    if (disposed) return;
    const next = flag ? duskRT?.texture : morningRT?.texture;
    if (next) scene.environment = next;
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    try { morningRT?.dispose?.(); } catch (_) {}
    try { duskRT?.dispose?.(); } catch (_) {}
    try { pmrem?.dispose?.(); } catch (_) {}
    morningRT = null;
    duskRT = null;
    pmrem = null;
    scene.environment = prevEnv;
  };

  return { setDusk, dispose, active: true };
}
