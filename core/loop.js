'use strict';
function animate(now) {
  requestAnimationFrame(animate);
  // Photo menu covers the scene. Stop drawing the hidden showroom.
  if (menuActive && !carStudioOpen && !preDriveStage.active && !menuSubMode && document.body.classList.contains('at-home')) {
    lastTime=now; evoPad(now); return;
  }
  if (document.hidden && !mpState.active) {lastTime=now;return;}
  if (powerMode !== 'normal') {
    const isIdleView = pauseActive || (menuActive && !carStudioOpen) || (settingsPanel && !settingsPanel.classList.contains('hidden'));
    const minIntervalMs = powerMode === 'ultra' ? (isIdleView ? 100 : 48) : (isIdleView ? 66 : 33);
    if (now - lastPowerRenderMs < minIntervalMs - 1.5) return;
    lastPowerRenderMs = now;
  }
  if (!lastTime) lastTime = now;
  const realDt = Math.max(0.0001, (now - lastTime) / 1000);
  const clampedDt = Math.min(realDt, powerMode === 'ultra' ? 0.09 : 0.05);
  lastTime = now;

  const tPhys0 = verifyOpen ? performance.now() : 0;
  let steps = 0;
  pollGamepad(now);
  if(menuActive) evoPad(now);
  if (menuActive && typeof preDriveStage !== 'undefined' && preDriveStage.active) updatePreDriveStage(clampedDt);
  if (menuActive && carStudioOpen) {
    const idleRpm = CAR_PARAMS.idleRpm || 900;
    const redRpm = CAR_PARAMS.redlineRpm || 8200;
    const effPedal = studioRevHeld ? 1.0 : (studioBlipHeld ? 0.52 : studioPedalFrac);
    const targetRpm = effPedal > 0.02
      ? (idleRpm + (redRpm - idleRpm) * Math.pow(effPedal, 0.82) + (effPedal > 0.92 ? Math.sin(now * 0.042) * 130 : 0))
      : idleRpm;
    const rpmRate = effPedal > 0.02 ? (1.8 + effPedal * 2.2) : 2.8;
    const prevBoost = state.boost;
    state.rpm += (targetRpm - state.rpm) * Math.min(1, clampedDt * rpmRate);
    const rpmSpool = THREE.MathUtils.clamp((state.rpm - 2200) / (redRpm - 2200), 0, 1);
    const targetBoost = effPedal > 0.15 ? (-0.35 + ((CAR_PARAMS.maxBoostBar || 1.15) * 0.72 + 0.35) * effPedal * rpmSpool) : -0.62;
    state.boost += (targetBoost - state.boost) * Math.min(1, clampedDt * (effPedal > 0.15 ? 3.5 : 7.5));
    state.throttle = effPedal;
    telemetry.effThrottle = effPedal;
    telemetry.engineLoad = 0.06 + effPedal * 0.86;
    telemetry.manifoldPressureKpa = 101.3 + state.boost * 100;
    telemetry.turboRpm = THREE.MathUtils.clamp(14000 + Math.max(0, state.boost + 0.3) * 85000, 14000, 145000);
    telemetry.bovVentFlow = (effPedal < 0.15 && prevBoost > 0.10) ? Math.min(1, prevBoost * 1.45) : Math.max(0, (telemetry.bovVentFlow || 0) - clampedDt * 3.8);
    telemetry.transRpm = state.rpm;
    telemetry.fuelCut = effPedal > 0.92 && state.rpm > redRpm - 220;
    state.roll = effPedal > 0.2 ? Math.sin(now * 0.025) * 0.008 * effPedal : state.roll * 0.88;
    const rpmPct = THREE.MathUtils.clamp(((state.rpm - idleRpm) / Math.max(1000, redRpm - idleRpm)) * 100, 5, 100);
    const barEl = document.getElementById('studio-rpm-bar');
    const rpmEl = document.getElementById('studio-rpm-val');
    const bstEl = document.getElementById('studio-boost-val');
    if (barEl) barEl.style.width = `${rpmPct.toFixed(1)}%`;
    if (rpmEl) rpmEl.textContent = `${Math.round(state.rpm)} RPM`;
    if (bstEl) bstEl.textContent = `${state.boost >= 0 ? '+' : ''}${state.boost.toFixed(2)}b`;
  }
  if (!menuActive && !builderActive && !pauseActive) {
    physicsAcc += clampedDt;
    while (physicsAcc >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
      if (!spectateMode) {
        prevRenderPose.x = state.x; prevRenderPose.y = state.y; prevRenderPose.z = state.z;
        prevRenderPose.yaw = state.yaw; prevRenderPose.pitch = state.pitch; prevRenderPose.roll = state.roll;
        prevRenderPose.roadPitch = state.roadPitch; prevRenderPose.roadRoll = state.roadRoll; prevRenderPose.groundOffPitch = state.groundOffPitch || 0; prevRenderPose.groundOffRoll = state.groundOffRoll || 0;
        prevRenderPose.heave = state.heave || 0;
        prevRenderPose.valid = true;
        stepPhysics(FIXED_DT);
      }
      stepNringAiPhysics(FIXED_DT);
      physicsAcc -= FIXED_DT;
      steps++;
    }
  }
  const discardedMs = (steps >= MAX_STEPS_PER_FRAME) ? (physicsAcc * 1000) : 0;
  if (steps >= MAX_STEPS_PER_FRAME) physicsAcc = 0; // スパイラル防止
  const tPhys1 = verifyOpen ? performance.now() : 0;

  const warpJump = !prevRenderPose.valid || spatialWarpPending || Math.hypot(state.x - prevRenderPose.x, state.z - prevRenderPose.z) > 8.0;
  const rAlpha = warpJump ? 1.0 : THREE.MathUtils.clamp(physicsAcc / FIXED_DT, 0, 1);
  const lerpAng = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  renderPose.x = THREE.MathUtils.lerp(prevRenderPose.x, state.x, rAlpha);
  renderPose.y = THREE.MathUtils.lerp(prevRenderPose.y, state.y, rAlpha);
  renderPose.z = THREE.MathUtils.lerp(prevRenderPose.z, state.z, rAlpha);
  renderPose.yaw = lerpAng(prevRenderPose.yaw, state.yaw, rAlpha);
  renderPose.pitch = THREE.MathUtils.lerp(prevRenderPose.pitch, state.pitch, rAlpha);
  renderPose.roll = THREE.MathUtils.lerp(prevRenderPose.roll, state.roll, rAlpha);
  renderPose.roadPitch = THREE.MathUtils.lerp(prevRenderPose.roadPitch, state.roadPitch, rAlpha);
  renderPose.roadRoll = THREE.MathUtils.lerp(prevRenderPose.roadRoll, state.roadRoll, rAlpha);
  renderPose.groundOffPitch = THREE.MathUtils.lerp(prevRenderPose.groundOffPitch || 0, state.groundOffPitch || 0, rAlpha);
  renderPose.groundOffRoll = THREE.MathUtils.lerp(prevRenderPose.groundOffRoll || 0, state.groundOffRoll || 0, rAlpha);
  renderPose.heave = THREE.MathUtils.lerp(prevRenderPose.heave, state.heave || 0, rAlpha);

  const simRunning = !menuActive && !builderActive && !pauseActive;
  syncCarVisuals(renderPose);
  updateHUD(now, clampedDt);
  instruments();
  if (simRunning && typeof recordTelemetryLogFrame === 'function') recordTelemetryLogFrame(now, realDt);
  shadowFrameParity = (shadowFrameParity + 1) % 12;
  ultraNaviCounter = (ultraNaviCounter + 1) & 3;
  if (ultraNaviCounter === 0) updateCourseNavi();
  updateAudio();
  updateRoadSound();
  updateAtmosphere(now,clampedDt);
  updateAiPassByAudio();
  updateAmbientPassByAudio(now);
  if (simRunning) {
    if (powerMode !== 'ultra') updateSmoke(clampedDt);
    updateSparks(clampedDt);
    stepNringAi(clampedDt);
    if (activeWorld === 'bayline' && typeof stepBaylineTraffic === 'function') stepBaylineTraffic(clampedDt);
    if (activeWorld === 'shuto' && typeof stepShutoTraffic === 'function') stepShutoTraffic(clampedDt);
    updateNringRaceAndSpectate(clampedDt);
  }
  if (typeof stepMultiplayer === 'function') stepMultiplayer(now, clampedDt, simRunning);
  updateNringRacingLine(now, clampedDt);
  updateProximityRadarAndDelta(clampedDt);
  updateCamera(clampedDt);
  if (activeWorld === 'shuto' && typeof shutoWorldGroup !== 'undefined') {
    if (shutoWorldGroup.userData.seaMesh) {
      const sx = Math.round(camera.position.x / 120) * 120;
      const sz = Math.round(camera.position.z / 120) * 120;
      shutoWorldGroup.userData.seaMesh.position.set(sx, -1.2, sz);
    }
    const inTunNow = !!(typeof shutoQueryHint !== 'undefined' && shutoQueryHint && shutoQueryHint.inTunnel);
    if (inTunNow) {
      const maxCamY = (shutoQueryHint.yc !== undefined ? shutoQueryHint.yc : state.y) + 5.1;
      if (camera.position.y > maxCamY) camera.position.y = maxCamY;
    }
    if (typeof headLightRig !== 'undefined' && timeOfDay !== 'night') {
      for (const sp of headLightRig.spots) { sp.intensity = inTunNow ? 4.8 : 0.0; sp.visible = true; }
      for (const cn of headLightRig.cones) cn.visible = inTunNow;
      for (const fl of (headLightRig.flares || [])) fl.visible = inTunNow;
      if (headLightRig.groundPool) headLightRig.groundPool.visible = inTunNow;
    }
  }
  skyUniforms.uTime.value = now * 0.001;
  skyDomeMesh.position.copy(camera.position);
  if (powerMode !== 'ultra') {
    valleyMistMesh.position.set(camera.position.x, renderPose.y - 6.0, camera.position.z);
  }
  if (renderer.shadowMap.enabled) {
    const texelStep = (d * 2) / SHADOW_RES;
    _sunFwd.copy(sunOffsetVec).normalize();
    _sunRight.crossVectors(_sunUp, _sunFwd).normalize();
    _sunOrthoUp.crossVectors(_sunFwd, _sunRight).normalize();
    const _shFocus = (spectateMode && activeWorld === 'nring' && nringAiCars.length > 0)
      ? (nringAiCars.filter(a => a.active)[spectateCarIdx % Math.max(1, nringAiCars.filter(a => a.active).length)]?.root.position || renderPose)
      : renderPose;
    const _shYaw = (_shFocus === renderPose) ? (renderPose.yaw || 0) : 0;
    const _shFx = _shFocus.x + Math.sin(_shYaw) * 28.0;
    const _shFy = _shFocus.y;
    const _shFz = _shFocus.z + Math.cos(_shYaw) * 28.0;
    const uCoord = _shFx * _sunRight.x + _shFy * _sunRight.y + _shFz * _sunRight.z;
    const vCoord = _shFx * _sunOrthoUp.x + _shFy * _sunOrthoUp.y + _shFz * _sunOrthoUp.z;
    const wCoord = _shFx * _sunFwd.x + _shFy * _sunFwd.y + _shFz * _sunFwd.z;
    const uSnap = Math.round(uCoord / texelStep) * texelStep;
    const vSnap = Math.round(vCoord / texelStep) * texelStep;
    const snapX = _sunRight.x * uSnap + _sunOrthoUp.x * vSnap + _sunFwd.x * wCoord;
    const snapY = _sunRight.y * uSnap + _sunOrthoUp.y * vSnap + _sunFwd.y * wCoord;
    const snapZ = _sunRight.z * uSnap + _sunOrthoUp.z * vSnap + _sunFwd.z * wCoord;
    sunLight.target.position.set(snapX, snapY, snapZ);
    sunLight.position.set(snapX + sunOffsetVec.x, snapY + sunOffsetVec.y, snapZ + sunOffsetVec.z);
    renderer.shadowMap.needsUpdate = true;
  }
  const skipUltraCoverRender = (powerMode === 'ultra') && (pauseActive || (settingsPanel && !settingsPanel.classList.contains('hidden')));
  if (!isMobileLike && !skipUltraCoverRender && dynCubeCam && dynCubeRT && dynPmrem && powerMode === 'normal' && !showcaseWorldGroup.visible && simRunning) {
    const envMod = Math.hypot(state.vx,state.vz) < 1.5 && dynEnvTex ? (isMobileLike ? 240 : 160) : (isMobileLike ? 60 : 30);
    dynEnvFrame = (dynEnvFrame + 1) % envMod;
    if (dynEnvFrame === 0) {
      try {
        const prevCarVis = carRoot.visible;
        const prevShadEn = renderer.shadowMap.enabled;
        const prevTone = renderer.toneMapping;
        const prevClear=renderer.autoClear;
        try {
        renderer.autoClear=true;
        carRoot.visible=false;
        renderer.shadowMap.enabled = false;
        renderer.toneMapping = THREE.NoToneMapping;
        dynCubeCam.position.set(renderPose.x, renderPose.y + 0.95, renderPose.z);
        dynCubeCam.update(renderer, scene);
        } finally {
        renderer.autoClear=prevClear;
        renderer.toneMapping = prevTone;
        renderer.shadowMap.enabled = prevShadEn;
        carRoot.visible = prevCarVis;
        renderer.setRenderTarget(null);
        }
        const next=dynPmrem.fromCubemap(dynCubeRT.texture);
        if(dynTarget)dynTarget.dispose();
        dynTarget=next;dynEnvTex=next.texture;
        scene.environment = dynEnvTex;
      } catch (e) { dynCubeCam=null;scene.environment=currentEnvTex; console.warn('Reflection fallback',e); }
    }
  } else if (showcaseWorldGroup.visible && currentEnvTex && scene.environment !== currentEnvTex) {
    scene.environment = currentEnvTex;
  }
  let mainCalls = 0, mainTris = 0;
  if (!skipUltraCoverRender) {
    const inTunAdapt = (activeWorld === 'shuto' && typeof shutoQueryHint !== 'undefined' && shutoQueryHint && shutoQueryHint.inTunnel && simRunning && !showcaseWorldGroup.visible);
    const targetAdapt = inTunAdapt ? (timeOfDay === 'night' ? 0.18 : 0.26) : 0.0;
    const adaptRate = inTunAdapt ? 1.45 : 2.35;
    eyeAdaptOffset += (targetAdapt - eyeAdaptOffset) * Math.min(1, clampedDt * adaptRate);
    const usePostFx = postFxReady && powerMode !== 'ultra' && sceneRT && brightRT && blurHRT && blurVRT && postQuad;
    if (usePostFx) {
      renderer.getDrawingBufferSize(_postDrawSize);
      const expW = Math.max(2, Math.floor(_postDrawSize.x));
      const expH = Math.max(2, Math.floor(_postDrawSize.y));
      if (sceneRT.width !== expW || sceneRT.height !== expH) resizePostFX();
      compositeMat.uniforms.uTexelSize.value.set(1.0 / sceneRT.width, 1.0 / sceneRT.height);
      renderer.setRenderTarget(sceneRT);
      renderer.setScissorTest(false);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
      mainCalls = renderer.info.render.calls;
      mainTris = renderer.info.render.triangles;

      // Bright-pass (1/4 res)
      brightMat.uniforms.tDiffuse.value = sceneRT.texture;
      postQuad.material = brightMat;
      renderer.setRenderTarget(brightRT);
      renderer.clear(true, false, false);
      renderer.render(postScene, postCamera);

      // Separable Gaussian Blur H & V
      blurMat.uniforms.tDiffuse.value = brightRT.texture;
      blurMat.uniforms.uTexelDir.value.set(1.35 / brightRT.width, 0.0);
      postQuad.material = blurMat;
      renderer.setRenderTarget(blurHRT);
      renderer.clear(true, false, false);
      renderer.render(postScene, postCamera);

      blurMat.uniforms.tDiffuse.value = blurHRT.texture;
      blurMat.uniforms.uTexelDir.value.set(0.0, 1.35 / brightRT.height);
      renderer.setRenderTarget(blurVRT);
      renderer.clear(true, false, false);
      renderer.render(postScene, postCamera);

      // Final Composite: HDR Bloom + Tunnel Eye Adaptation + Speed Radial Blur + ACES
      const spdNorm = (simRunning && !showcaseWorldGroup.visible)
        ? THREE.MathUtils.clamp(((telemetry.kmh || 0) - 130) / 170, 0, 1)
        : 0;
      compositeMat.uniforms.tDiffuse.value = sceneRT.texture;
      compositeMat.uniforms.tBloom.value = blurVRT.texture;
      compositeMat.uniforms.uExposure.value = Math.max(0.65, (renderer.toneMappingExposure || 1.0) + eyeAdaptOffset);
      compositeMat.uniforms.uBloomStrength.value = (timeOfDay === 'night' || inTunAdapt) ? 0.52 : 0.34;
      compositeMat.uniforms.uSpeedBlur.value = (window.__fxSpeedBlurEnabled !== false) ? (spdNorm * spdNorm * 0.022) : 0.0;
      compositeMat.uniforms.uTime.value = now * 0.001;
      const isWangan = camFilterMode === 'wangan';
      const isGradeOff = camFilterMode === 'off';
      const isNightNow = timeOfDay === 'night' || inTunAdapt;
      const inStudioNow = showcaseWorldGroup.visible;
      const tintScale = inStudioNow ? 0.30 : 1.0;
      const gradeLerp = Math.min(1, clampedDt * 6.0);
      const targetGradeMix = isGradeOff ? 0.0 : 1.0;
      const targetContrast = isGradeOff ? 0.0 : (isWangan ? (isNightNow ? 0.32 : 0.28) : (isNightNow ? 0.24 : 0.20));
      const targetSat = isGradeOff ? 1.0 : (isWangan ? (isNightNow ? 1.14 : 1.10) : (isNightNow ? 1.04 : 1.06));
      const targetVig = (isGradeOff || window.__fxVignetteEnabled === false) ? 0.0 : (inStudioNow ? 0.10 : (isWangan ? 0.28 : 0.16));
      const targetGrain = (isGradeOff || window.__fxGrainEnabled === false) ? 0.0 : (inStudioNow ? 0.0 : (isWangan ? 0.013 : 0.006));
      compositeMat.uniforms.uGradeMix.value += (targetGradeMix - compositeMat.uniforms.uGradeMix.value) * gradeLerp;
      compositeMat.uniforms.uContrast.value += (targetContrast - compositeMat.uniforms.uContrast.value) * gradeLerp;
      compositeMat.uniforms.uSaturation.value += (targetSat - compositeMat.uniforms.uSaturation.value) * gradeLerp;
      compositeMat.uniforms.uVignette.value += (targetVig - compositeMat.uniforms.uVignette.value) * gradeLerp;
      compositeMat.uniforms.uGrain.value += (targetGrain - compositeMat.uniforms.uGrain.value) * gradeLerp;
      if (isWangan) {
        const sR = (isNightNow ? -0.032 : -0.024) * tintScale;
        const sG = (isNightNow ? 0.006 : 0.008) * tintScale;
        const sB = (isNightNow ? 0.042 : 0.030) * tintScale;
        const mR = (isNightNow ? -0.006 : 0.004) * tintScale;
        const mG = (isNightNow ? 0.002 : 0.000) * tintScale;
        const mB = (isNightNow ? 0.010 : -0.006) * tintScale;
        const hR = (isNightNow ? 0.052 : 0.040) * tintScale;
        const hG = (isNightNow ? 0.018 : 0.015) * tintScale;
        const hB = (isNightNow ? -0.034 : -0.026) * tintScale;
        compositeMat.uniforms.uShadowTint.value.set(
          THREE.MathUtils.lerp(compositeMat.uniforms.uShadowTint.value.x, sR, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uShadowTint.value.y, sG, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uShadowTint.value.z, sB, gradeLerp)
        );
        compositeMat.uniforms.uMidTint.value.set(
          THREE.MathUtils.lerp(compositeMat.uniforms.uMidTint.value.x, mR, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uMidTint.value.y, mG, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uMidTint.value.z, mB, gradeLerp)
        );
        compositeMat.uniforms.uHighlightTint.value.set(
          THREE.MathUtils.lerp(compositeMat.uniforms.uHighlightTint.value.x, hR, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uHighlightTint.value.y, hG, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uHighlightTint.value.z, hB, gradeLerp)
        );
      } else {
        const sR = (isNightNow ? -0.012 : -0.008) * tintScale;
        const sG = (isNightNow ? -0.006 : -0.004) * tintScale;
        const sB = (isNightNow ? 0.010 : 0.006) * tintScale;
        const hR = (isNightNow ? 0.016 : 0.012) * tintScale;
        const hG = (isNightNow ? 0.009 : 0.006) * tintScale;
        const hB = (isNightNow ? -0.005 : -0.006) * tintScale;
        compositeMat.uniforms.uShadowTint.value.set(
          THREE.MathUtils.lerp(compositeMat.uniforms.uShadowTint.value.x, sR, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uShadowTint.value.y, sG, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uShadowTint.value.z, sB, gradeLerp)
        );
        compositeMat.uniforms.uMidTint.value.set(
          THREE.MathUtils.lerp(compositeMat.uniforms.uMidTint.value.x, 0.0, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uMidTint.value.y, 0.0, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uMidTint.value.z, 0.0, gradeLerp)
        );
        compositeMat.uniforms.uHighlightTint.value.set(
          THREE.MathUtils.lerp(compositeMat.uniforms.uHighlightTint.value.x, hR, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uHighlightTint.value.y, hG, gradeLerp),
          THREE.MathUtils.lerp(compositeMat.uniforms.uHighlightTint.value.z, hB, gradeLerp)
        );
      }
      postQuad.material = compositeMat;
      renderer.setRenderTarget(null);
      renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
      renderer.clear(true, true, false);
      renderer.render(postScene, postCamera);
    } else {
      renderer.setRenderTarget(null);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
      renderer.clear();
      renderer.render(scene, camera);
      mainCalls = renderer.info.render.calls;
      mainTris = renderer.info.render.triangles;
    }
  }

  let pipCalls = 0, pipTris = 0;

  if (verifyOpen) {
    const tEnd = performance.now();
    const realFtMs = realDt * 1000;
    perfStats.ftSamples.push(realFtMs);
    if (perfStats.ftSamples.length > 120) perfStats.ftSamples.shift();
    if (now - perfStats.lastVerifyHudMs >= 200) {
      perfStats.lastVerifyHudMs = now;
      const sorted = perfStats.ftSamples.slice().sort((a, b) => b - a);
      const avgFt = sorted.reduce((a, b) => a + b, 0) / sorted.length;
      const low1Ft = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.01))] || avgFt;
      if (verifyUI.fps) verifyUI.fps.textContent = Math.round(1000 / Math.max(1, realFtMs));
      if (verifyUI.avgFps) verifyUI.avgFps.textContent = Math.round(1000 / Math.max(1, avgFt));
      if (verifyUI.lowFps) verifyUI.lowFps.textContent = Math.round(1000 / Math.max(1, low1Ft));
      if (verifyUI.ft) verifyUI.ft.textContent = realFtMs.toFixed(1);
      if (verifyUI.pt) verifyUI.pt.textContent = (tPhys1 - tPhys0).toFixed(2);
      if (verifyUI.rt) verifyUI.rt.textContent = (tEnd - tPhys1).toFixed(2);
      if (verifyUI.dc) verifyUI.dc.textContent = mainCalls + pipCalls;
      if (verifyUI.tris) verifyUI.tris.textContent = mainTris + pipTris;
      if (verifyUI.objs) verifyUI.objs.textContent = countSceneObjects(scene);
      if (verifyUI.steps) verifyUI.steps.textContent = steps;
      if (verifyUI.disc) verifyUI.disc.textContent = discardedMs.toFixed(1);
      if (verifyUI.telLive) {
        verifyUI.telLive.textContent =
          `Spd:${telemetry.kmh.toFixed(1)}km/h | Slip:${telemetry.bodySlipDeg.toFixed(1)}° | Eng:${Math.round(telemetry.engineTorque)}Nm (${telemetry.powerKw.toFixed(1)}kW) | ` +
          `FL[${Math.round(telemetry.Fz[0])}N, Fx:${Math.round(telemetry.FLon[0])}, Fy:${Math.round(telemetry.FLat[0])}, α:${telemetry.alphaDeg[0].toFixed(1)}°, κ:${telemetry.kappa[0].toFixed(2)}] ` +
          `RL[${Math.round(telemetry.Fz[2])}N, Fx:${Math.round(telemetry.FLon[2])}, Fy:${Math.round(telemetry.FLat[2])}, α:${telemetry.alphaDeg[2].toFixed(1)}°, κ:${telemetry.kappa[2].toFixed(2)}]`;
      }
    }
  }
}

patchSceneMaterialsForAtmos(scene);
