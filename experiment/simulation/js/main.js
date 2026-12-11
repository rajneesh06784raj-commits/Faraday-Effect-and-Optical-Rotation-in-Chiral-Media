(function () {
  "use strict";

  // =========================================================================
  // 1. PHYSICAL CONSTANTS & MATERIAL MODELS
  // =========================================================================
  const CHIRAL_MEDIA = {
    sucrose: { name: "Sucrose (aq)", alpha589: 66.5, color: 0x38bdf8, opacity: 0.28 },
    glucose: { name: "D-Glucose (aq)", alpha589: 52.7, color: 0x60a5fa, opacity: 0.28 },
    fructose: { name: "L-Fructose (aq)", alpha589: -92.0, color: 0xf472b6, opacity: 0.28 },
    tartaric: { name: "(+)-Tartaric Acid", alpha589: 12.0, color: 0xa78bfa, opacity: 0.28 },
    turpentine: { name: "Turpentine", alpha589: -37.0, color: 0xfbbf24, opacity: 0.34 },
    unknown: { name: "Unknown Sucrose", alpha589: 66.5, color: 0x2dd4bf, opacity: 0.30 }
  };

  // Verdet constant at 589 nm in rad / (T * m)
  const FARADAY_MEDIA = {
    sf57: { name: "SF-57 Flint Glass", v589: 21.5, color: 0xfde68a, opacity: 0.42 },
    tgg: { name: "TGG Crystal", v589: -134.0, color: 0x86efac, opacity: 0.46 },
    bk7: { name: "BK7 Crown Glass", v589: 4.2, color: 0xe0f2fe, opacity: 0.36 },
    water: { name: "Distilled Water", v589: 3.8, color: 0x7dd3fc, opacity: 0.26 }
  };

  // =========================================================================
  // 2. APPLICATION STATE
  // =========================================================================
  const state = {
    mode: "chiral", // "chiral" | "faraday" | "combined"
    chiralKey: "sucrose",
    faradayKey: "sf57",
    wavelength: 589, // nm
    concentration: 0.25, // g/mL
    unknownConcentration: 0.34, // hidden target
    bField: 0.50, // Tesla
    lengthCm: 15, // cm
    analyzerDeg: 0, // deg
    doublePass: false,
    showLcpRcp: false,
    animateWave: true,
    activePlot: "malus", // "malus" | "calibration"
    observations: []
  };

  // =========================================================================
  // 3. PHYSICS ENGINE
  // =========================================================================
  function wavelengthToHex(nm) {
    let r = 0, g = 0, b = 0;
    if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm >= 440 && nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm >= 490 && nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm >= 510 && nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm >= 580 && nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else { r = 1; }
    const to255 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    return (to255(r) << 16) | (to255(g) << 8) | to255(b);
  }

  function wavelengthToCss(nm) {
    const hex = wavelengthToHex(nm);
    return "#" + hex.toString(16).padStart(6, "0");
  }

  // Drude single-term optical rotatory dispersion anchored at 589 nm
  function getSpecificRotation(key, lambdaNm) {
    const base = CHIRAL_MEDIA[key].alpha589;
    const lambda0 = 210;
    const refRatio = (589 * 589 - lambda0 * lambda0) / (lambdaNm * lambdaNm - lambda0 * lambda0);
    return base * refRatio;
  }

  // Becquerel dispersion anchored at 589 nm
  function getVerdetRad(key, lambdaNm) {
    const base = FARADAY_MEDIA[key].v589;
    const lambda0 = 180;
    const refRatio = (589 * 589 - lambda0 * lambda0) / (lambdaNm * lambdaNm - lambda0 * lambda0);
    return base * refRatio;
  }

  function computePhysics() {
    const lDm = state.lengthCm / 10.0;
    const lM = state.lengthCm / 100.0;

    let thetaChiralSingle = 0;
    let thetaFaradaySingle = 0;
    let alphaLambda = 0;
    let verdetRad = 0;

    if (state.mode === "chiral" || state.mode === "combined") {
      const c = state.chiralKey === "unknown" ? state.unknownConcentration : state.concentration;
      alphaLambda = getSpecificRotation(state.chiralKey, state.wavelength);
      thetaChiralSingle = alphaLambda * c * lDm;
    }

    if (state.mode === "faraday" || state.mode === "combined") {
      verdetRad = getVerdetRad(state.faradayKey, state.wavelength);
      const verdetDeg = verdetRad * (180 / Math.PI);
      thetaFaradaySingle = verdetDeg * state.bField * lM;
    }

    const thetaChiralOut = state.doublePass ? 0 : thetaChiralSingle;
    const thetaFaradayOut = state.doublePass ? 2 * thetaFaradaySingle : thetaFaradaySingle;
    const thetaNet = thetaChiralOut + thetaFaradayOut;

    const deltaRad = ((state.analyzerDeg - thetaNet) * Math.PI) / 180;
    const transmittance = Math.pow(Math.cos(deltaRad), 2);
    const powerMw = 10.0 * transmittance;

    return {
      alphaLambda,
      verdetRad,
      thetaChiralSingle,
      thetaFaradaySingle,
      thetaChiralOut,
      thetaFaradayOut,
      thetaNet,
      transmittance,
      powerMw
    };
  }

  // =========================================================================
  // 4. THREE.JS 3D OPTICAL BENCH SCENE
  // =========================================================================
  const container = document.getElementById("webgl-container");
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1220);
  scene.fog = new THREE.FogExp2(0x0b1220, 0.025);

  const camera = new THREE.PerspectiveCamera(
    44,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.1,
    100
  );
  camera.position.set(5.2, 3.8, 7.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(0, 0.85, 0);
  controls.minDistance = 2.5;
  controls.maxDistance = 18;
  controls.maxPolarAngle = Math.PI * 0.49;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.72);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
  keyLight.position.set(6, 9, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
  rimLight.position.set(-7, 4, -5);
  scene.add(rimLight);

  // Optical Breadboard Table & Rail (Beam along X axis from -5.5 to +5.5, Y = 1.0)
  const BEAM_Y = 1.1;
  const benchGroup = new THREE.Group();
  scene.add(benchGroup);

  const tableGeo = new THREE.BoxGeometry(13.2, 0.3, 4.2);
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.45 });
  const table = new THREE.Mesh(tableGeo, tableMat);
  table.position.set(0, -0.15, 0);
  table.receiveShadow = true;
  benchGroup.add(table);

  // Breadboard Grid Lines
  const gridHelper = new THREE.GridHelper(13, 26, 0x334155, 0x263244);
  gridHelper.position.y = 0.005;
  gridHelper.scale.z = 4.0 / 13.0;
  benchGroup.add(gridHelper);

  // Optical Dovetail Rail along X
  const railGeo = new THREE.BoxGeometry(11.8, 0.14, 0.55);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.3 });
  const rail = new THREE.Mesh(railGeo, railMat);
  rail.position.set(0, 0.07, 0);
  benchGroup.add(rail);

  function createPost(xPos, height) {
    const grp = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.16, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
    );
    base.position.set(xPos, 0.16, 0);
    grp.add(base);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, height, 16),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 })
    );
    rod.position.set(xPos, 0.16 + height / 2, 0);
    grp.add(rod);
    benchGroup.add(grp);
  }

  // 1. Laser Source (x = -5.3)
  createPost(-5.3, BEAM_Y - 0.16);
  const laserBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.55, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.35 })
  );
  laserBody.position.set(-5.3, BEAM_Y, 0);
  laserBody.castShadow = true;
  scene.add(laserBody);

  const laserAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.08, 0.57),
    new THREE.MeshStandardMaterial({ color: 0xf37021, metalness: 0.4, roughness: 0.4 })
  );
  laserAccent.position.set(-5.3, BEAM_Y + 0.18, 0);
  scene.add(laserAccent);

  const laserApertureMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const laserAperture = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 20), laserApertureMat);
  laserAperture.rotation.z = Math.PI / 2;
  laserAperture.position.set(-4.68, BEAM_Y, 0);
  scene.add(laserAperture);

  // 2. Input Polarizer P1 (x = -3.4)
  createPost(-3.4, BEAM_Y - 0.55);
  function createPolarizerAssembly(xPos, ringColor) {
    const group = new THREE.Group();
    group.position.set(xPos, BEAM_Y, 0);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.075, 18, 48),
      new THREE.MeshStandardMaterial({ color: ringColor, metalness: 0.78, roughness: 0.25 })
    );
    outerRing.rotation.y = Math.PI / 2;
    group.add(outerRing);

    const glassDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.04, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.28,
        roughness: 0.1,
        metalness: 0.1
      })
    );
    glassDisc.rotation.z = Math.PI / 2;
    group.add(glassDisc);

    // Axis Indicator Bar + Arrowhead (rotates around X axis)
    const axisGroup = new THREE.Group();
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.04, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    axisGroup.add(bar);

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.14, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    tip.position.y = 0.54;
    axisGroup.add(tip);

    // Fine polarizer grating lines
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const wire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.85, 6),
        new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45 })
      );
      wire.position.z = i * 0.11;
      axisGroup.add(wire);
    }

    group.add(axisGroup);
    group.userData.axisGroup = axisGroup;
    scene.add(group);
    return group;
  }

  const polarizerP1 = createPolarizerAssembly(-3.4, 0x334155);
  // 5. Analyzer P2 (x = +3.5)
  createPost(3.5, BEAM_Y - 0.55);
  const analyzerP2 = createPolarizerAssembly(3.5, 0x0284c7);

  // 3. Central Sample Chamber + Solenoid Assembly (x = 0)
  const sampleGroup = new THREE.Group();
  sampleGroup.position.set(0, BEAM_Y, 0);
  scene.add(sampleGroup);
  createPost(-1.1, BEAM_Y - 0.48);
  createPost(1.1, BEAM_Y - 0.48);

  const cellOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.25,
    roughness: 0.08,
    metalness: 0.1,
    side: THREE.DoubleSide
  });
  const cellOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 2.8, 36, 1, true), cellOuterMat);
  cellOuter.rotation.z = Math.PI / 2;
  sampleGroup.add(cellOuter);

  const cellMediumMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.30,
    roughness: 0.12
  });
  const cellMedium = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 2.75, 32), cellMediumMat);
  cellMedium.rotation.z = Math.PI / 2;
  sampleGroup.add(cellMedium);

  // End caps of sample cell
  [-1.4, 1.4].forEach((xCap) => {
    const cap = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.04, 14, 32),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
    );
    cap.rotation.y = Math.PI / 2;
    cap.position.x = xCap;
    sampleGroup.add(cap);
  });

  // Helical Copper Solenoid Coil around Sample Cell
  const solenoidGroup = new THREE.Group();
  sampleGroup.add(solenoidGroup);
  const coilPoints = [];
  const turns = 18;
  const coilLen = 2.6;
  for (let i = 0; i <= 360; i++) {
    const t = i / 360;
    const angle = t * turns * Math.PI * 2;
    coilPoints.push(new THREE.Vector3((t - 0.5) * coilLen, Math.cos(angle) * 0.56, Math.sin(angle) * 0.56));
  }
  const coilCurve = new THREE.CatmullRomCurve3(coilPoints);
  const coilMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.82,
    roughness: 0.28,
    emissive: 0x000000
  });
  const coilMesh = new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 320, 0.028, 8, false), coilMat);
  solenoidGroup.add(coilMesh);

  // Magnetic Field Lines (arrows inside/around solenoid)
  const bArrowsGroup = new THREE.Group();
  sampleGroup.add(bArrowsGroup);
  const bArrowList = [];
  const bOffsets = [
    [0, 0.48, 0],
    [0, -0.48, 0],
    [0, 0, 0.48],
    [0, 0, -0.48]
  ];
  bOffsets.forEach(([x, y, z]) => {
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1.1, y, z), 2.2, 0x38bdf8, 0.22, 0.11);
    bArrowsGroup.add(arrow);
    bArrowList.push(arrow);
  });

  // 4. Retro-Reflection Mirror (slides into x = +2.35 when Double-Pass ON)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(2.45, BEAM_Y, 0);
  const mirrorMount = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 0.09, 32),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 })
  );
  mirrorMount.rotation.z = Math.PI / 2;
  mirrorGroup.add(mirrorMount);
  const mirrorFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.06 })
  );
  mirrorFace.rotation.z = Math.PI / 2;
  mirrorGroup.add(mirrorFace);
  mirrorGroup.visible = false;
  scene.add(mirrorGroup);

  // 6. Photodetector & Screen (x = +5.2)
  createPost(5.2, BEAM_Y - 0.52);
  const detectorHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 1.15, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 })
  );
  detectorHousing.position.set(5.2, BEAM_Y, 0);
  scene.add(detectorHousing);

  const detectorScreenMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const detectorScreen = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 32), detectorScreenMat);
  detectorScreen.rotation.z = Math.PI / 2;
  detectorScreen.position.set(4.96, BEAM_Y, 0);
  scene.add(detectorScreen);

  const detectorSpotMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 });
  const detectorSpot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 24), detectorSpotMat);
  detectorSpot.rotation.z = Math.PI / 2;
  detectorSpot.position.set(4.94, BEAM_Y, 0);
  scene.add(detectorSpot);

  // =========================================================================
  // 5. LIVE 3D ELECTROMAGNETIC WAVE & POLARIZATION VECTOR VISUALIZATION
  // =========================================================================
  const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.72 });
  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 9.7, 12), beamCoreMat);
  beamCore.rotation.z = Math.PI / 2;
  beamCore.position.set(0.15, BEAM_Y, 0);
  scene.add(beamCore);

  // Dynamic Forward E-Field Wave Line + Vector Needles
  const WAVE_SAMPLES = 210;
  const X_START = -4.65;
  const X_END = 4.92;
  const wavePositions = new Float32Array(WAVE_SAMPLES * 3);
  const waveGeo = new THREE.BufferGeometry();
  waveGeo.setAttribute("position", new THREE.BufferAttribute(wavePositions, 3));
  const waveMat = new THREE.LineBasicMaterial({ color: 0xfde047, linewidth: 2 });
  const waveLine = new THREE.Line(waveGeo, waveMat);
  scene.add(waveLine);

  // Vector needle segments (from beam axis to wave envelope)
  const NEEDLE_COUNT = 70;
  const needlePositions = new Float32Array(NEEDLE_COUNT * 2 * 3);
  const needleGeo = new THREE.BufferGeometry();
  needleGeo.setAttribute("position", new THREE.BufferAttribute(needlePositions, 3));
  const needleMat = new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.6 });
  const needleLines = new THREE.LineSegments(needleGeo, needleMat);
  scene.add(needleLines);

  // Reflected Return E-Field Wave (for Double-Pass mode)
  const retPositions = new Float32Array(WAVE_SAMPLES * 3);
  const retGeo = new THREE.BufferGeometry();
  retGeo.setAttribute("position", new THREE.BufferAttribute(retPositions, 3));
  const retMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
  const retLine = new THREE.Line(retGeo, retMat);
  retLine.visible = false;
  scene.add(retLine);

  // LCP & RCP circular component helices
  const lcpPositions = new Float32Array(WAVE_SAMPLES * 3);
  const lcpGeo = new THREE.BufferGeometry();
  lcpGeo.setAttribute("position", new THREE.BufferAttribute(lcpPositions, 3));
  const lcpLine = new THREE.Line(lcpGeo, new THREE.LineBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.85 }));
  lcpLine.visible = false;
  scene.add(lcpLine);

  const rcpPositions = new Float32Array(WAVE_SAMPLES * 3);
  const rcpGeo = new THREE.BufferGeometry();
  rcpGeo.setAttribute("position", new THREE.BufferAttribute(rcpPositions, 3));
  const rcpLine = new THREE.Line(rcpGeo, new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.85 }));
  rcpLine.visible = false;
  scene.add(rcpLine);

  function getHalfCellSpan() {
    // Visual cell length scales between 0.8 and 1.65 half-width
    return 0.6 + (state.lengthCm / 25) * 0.95;
  }

  function updateSceneGeometry(phys, phase) {
    const halfSpan = getHalfCellSpan();
    const scaleL = halfSpan / 1.4;
    cellOuter.scale.y = scaleL;
    cellMedium.scale.y = scaleL;
    solenoidGroup.scale.x = scaleL;

    const showSolenoid = state.mode === "faraday" || state.mode === "combined";
    solenoidGroup.visible = showSolenoid;
    bArrowsGroup.visible = showSolenoid && Math.abs(state.bField) > 0.01;

    if (bArrowsGroup.visible) {
      const dir = state.bField >= 0 ? 1 : -1;
      const bColor = state.bField >= 0 ? 0x38bdf8 : 0xf43f5e;
      bArrowList.forEach((arr) => {
        arr.setDirection(new THREE.Vector3(dir, 0, 0));
        arr.position.x = dir > 0 ? -1.1 * scaleL : 1.1 * scaleL;
        arr.setLength(2.2 * scaleL, 0.22, 0.11);
        arr.setColor(bColor);
      });
      coilMat.emissive.setHex(state.bField >= 0 ? 0x0c4a6e : 0x7f1d1d);
      coilMat.emissiveIntensity = Math.min(0.65, Math.abs(state.bField) * 0.45);
    } else {
      coilMat.emissive.setHex(0x000000);
    }

    // Medium tint
    if (state.mode === "chiral") {
      const m = CHIRAL_MEDIA[state.chiralKey];
      cellMediumMat.color.setHex(m.color);
      cellMediumMat.opacity = m.opacity;
    } else if (state.mode === "faraday") {
      const m = FARADAY_MEDIA[state.faradayKey];
      cellMediumMat.color.setHex(m.color);
      cellMediumMat.opacity = m.opacity;
    } else {
      cellMediumMat.color.setHex(0x818cf8);
      cellMediumMat.opacity = 0.34;
    }

    // Laser color
    const laserHex = wavelengthToHex(state.wavelength);
    laserApertureMat.color.setHex(laserHex);
    beamCoreMat.color.setHex(laserHex);
    waveMat.color.setHex(laserHex);
    detectorSpotMat.color.setHex(laserHex);

    // Rotate Analyzer P2 in 3D
    const phiRad = (state.analyzerDeg * Math.PI) / 180;
    analyzerP2.userData.axisGroup.rotation.x = phiRad;

    // Detector spot brightness (Malus's Law)
    detectorSpotMat.opacity = 0.06 + 0.94 * phys.transmittance;
    const spotScale = 0.7 + 0.4 * phys.transmittance;
    detectorSpot.scale.set(1, spotScale, spotScale);

    // Mirror visibility
    mirrorGroup.visible = state.doublePass;
    retLine.visible = state.doublePass;
    lcpLine.visible = state.showLcpRcp;
    rcpLine.visible = state.showLcpRcp;

    // Update Forward Wave & Needles
    const thetaSingleRad = ((phys.thetaChiralSingle + phys.thetaFaradaySingle) * Math.PI) / 180;
    const thetaNetRad = (phys.thetaNet * Math.PI) / 180;
    const k = (2 * Math.PI) / 1.15 * (589 / state.wavelength);

    function angleAtXForward(x) {
      if (x < -halfSpan) return 0;
      if (x <= halfSpan) {
        const frac = (x + halfSpan) / (2 * halfSpan);
        return thetaSingleRad * frac;
      }
      return thetaSingleRad;
    }

    function ampAtX(x) {
      if (x > 3.5) {
        return 0.38 * Math.abs(Math.cos(phiRad - thetaNetRad));
      }
      return 0.38;
    }

    function polAtXAfterP2(x) {
      return x > 3.5 ? phiRad : angleAtXForward(x);
    }

    for (let i = 0; i < WAVE_SAMPLES; i++) {
      const t = i / (WAVE_SAMPLES - 1);
      const x = X_START + t * (X_END - X_START);

      if (x < -3.4) {
        // Before P1: gentle elliptical pre-polarizer oscillation
        const e = 0.34 * Math.sin(k * x - phase);
        const ez = 0.20 * Math.cos(k * x - phase);
        wavePositions[i * 3] = x;
        wavePositions[i * 3 + 1] = BEAM_Y + e;
        wavePositions[i * 3 + 2] = ez;
      } else {
        const pol = state.doublePass && x > 2.45 && x <= 3.5 ? thetaNetRad : polAtXAfterP2(x);
        const amp = ampAtX(x);
        const signedAmp = x > 3.5 ? 0.38 * Math.cos(phiRad - thetaNetRad) : amp;
        const e = signedAmp * Math.sin(k * x - phase);
        wavePositions[i * 3] = x;
        wavePositions[i * 3 + 1] = BEAM_Y + e * Math.cos(pol);
        wavePositions[i * 3 + 2] = e * Math.sin(pol);
      }

      if (state.showLcpRcp) {
        const pol = x < -3.4 ? 0 : angleAtXForward(x);
        const lcpPhase = k * x - phase + pol;
        const rcpPhase = k * x - phase - pol;
        const r = 0.22;
        lcpPositions[i * 3] = x;
        lcpPositions[i * 3 + 1] = BEAM_Y + r * Math.sin(lcpPhase);
        lcpPositions[i * 3 + 2] = r * Math.cos(lcpPhase);

        rcpPositions[i * 3] = x;
        rcpPositions[i * 3 + 1] = BEAM_Y + r * Math.sin(rcpPhase);
        rcpPositions[i * 3 + 2] = -r * Math.cos(rcpPhase);
      }

      if (state.doublePass) {
        // Return beam travels from mirror (x = 2.45) back through sample to x = -2.2, then routes visually to analyzer
        const xMirror = 2.45;
        let polRet = thetaSingleRad;
        if (x <= xMirror && x >= -halfSpan) {
          if (x <= halfSpan) {
            const backFrac = (halfSpan - x) / (2 * halfSpan); // 0 at +halfSpan -> 1 at -halfSpan
            const chiralBack = (phys.thetaChiralSingle * (1 - backFrac) * Math.PI) / 180;
            const faradayBack = (phys.thetaFaradaySingle * (1 + backFrac) * Math.PI) / 180;
            polRet = chiralBack + faradayBack;
          }
        } else if (x < -halfSpan) {
          polRet = thetaNetRad;
        } else {
          polRet = thetaNetRad;
        }
        const eRet = 0.28 * Math.sin(-k * x - phase);
        retPositions[i * 3] = x;
        retPositions[i * 3 + 1] = BEAM_Y + 0.14 + eRet * Math.cos(polRet);
        retPositions[i * 3 + 2] = 0.14 + eRet * Math.sin(polRet);
      }
    }

    waveGeo.attributes.position.needsUpdate = true;
    if (state.showLcpRcp) {
      lcpGeo.attributes.position.needsUpdate = true;
      rcpGeo.attributes.position.needsUpdate = true;
    }
    if (state.doublePass) {
      retGeo.attributes.position.needsUpdate = true;
    }

    // Needles
    for (let j = 0; j < NEEDLE_COUNT; j++) {
      const idx = Math.floor((j / (NEEDLE_COUNT - 1)) * (WAVE_SAMPLES - 1));
      const wx = wavePositions[idx * 3];
      const wy = wavePositions[idx * 3 + 1];
      const wz = wavePositions[idx * 3 + 2];
      needlePositions[j * 6] = wx;
      needlePositions[j * 6 + 1] = BEAM_Y;
      needlePositions[j * 6 + 2] = 0;
      needlePositions[j * 6 + 3] = wx;
      needlePositions[j * 6 + 4] = wy;
      needlePositions[j * 6 + 5] = wz;
    }
    needleGeo.attributes.position.needsUpdate = true;
  }

  // =========================================================================
  // 6. 2D POLARISCOPE INSET & ANALYSIS PLOTS
  // =========================================================================
  const insetCanvas = document.getElementById("polar-inset-canvas");
  const insetCtx = insetCanvas.getContext("2d");

  function drawPolariscopeInset(phys) {
    const w = insetCanvas.width;
    const h = insetCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = 48;

    insetCtx.clearRect(0, 0, w, h);

    // Dial ring
    insetCtx.strokeStyle = "#475569";
    insetCtx.lineWidth = 1.5;
    insetCtx.beginPath();
    insetCtx.arc(cx, cy, r, 0, Math.PI * 2);
    insetCtx.stroke();

    // Crosshairs
    insetCtx.strokeStyle = "rgba(148,163,184,0.25)";
    insetCtx.beginPath();
    insetCtx.moveTo(cx - r, cy);
    insetCtx.lineTo(cx + r, cy);
    insetCtx.moveTo(cx, cy - r);
    insetCtx.lineTo(cx, cy + r);
    insetCtx.stroke();

    // P1 reference (vertical = 0 deg)
    insetCtx.strokeStyle = "rgba(255,255,255,0.35)";
    insetCtx.setLineDash([3, 3]);
    insetCtx.beginPath();
    insetCtx.moveTo(cx, cy - r + 4);
    insetCtx.lineTo(cx, cy + r - 4);
    insetCtx.stroke();
    insetCtx.setLineDash([]);

    // Analyzer axis (blue dashed)
    const phiRad = (state.analyzerDeg * Math.PI) / 180;
    insetCtx.strokeStyle = "#38bdf8";
    insetCtx.lineWidth = 2;
    insetCtx.beginPath();
    insetCtx.moveTo(cx - (r - 4) * Math.sin(phiRad), cy + (r - 4) * Math.cos(phiRad));
    insetCtx.lineTo(cx + (r - 4) * Math.sin(phiRad), cy - (r - 4) * Math.cos(phiRad));
    insetCtx.stroke();

    // Net polarization vector (laser color)
    const thRad = (phys.thetaNet * Math.PI) / 180;
    insetCtx.strokeStyle = wavelengthToCss(state.wavelength);
    insetCtx.lineWidth = 3;
    insetCtx.beginPath();
    insetCtx.moveTo(cx - (r - 10) * Math.sin(thRad), cy + (r - 10) * Math.cos(thRad));
    insetCtx.lineTo(cx + (r - 10) * Math.sin(thRad), cy - (r - 10) * Math.cos(thRad));
    insetCtx.stroke();

    document.getElementById("inset-caption").textContent =
      `Net: ${phys.thetaNet >= 0 ? "+" : ""}${phys.thetaNet.toFixed(1)}° | φ: ${state.analyzerDeg.toFixed(1)}°`;
  }

  const plotCanvas = document.getElementById("plot-canvas");
  const plotCtx = plotCanvas.getContext("2d");

  function drawAnalysisPlot(phys) {
    const w = plotCanvas.width;
    const h = plotCanvas.height;
    const padL = 42, padR = 14, padT = 16, padB = 28;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    plotCtx.clearRect(0, 0, w, h);
    plotCtx.fillStyle = "#f8fafc";
    plotCtx.fillRect(0, 0, w, h);

    // Axes
    plotCtx.strokeStyle = "#94a3b8";
    plotCtx.lineWidth = 1;
    plotCtx.beginPath();
    plotCtx.moveTo(padL, padT);
    plotCtx.lineTo(padL, h - padB);
    plotCtx.lineTo(w - padR, h - padB);
    plotCtx.stroke();

    if (state.activePlot === "malus") {
      // Plot I/I0 vs phi (-180 to +180)
      plotCtx.strokeStyle = "#e2e8f0";
      [0.25, 0.5, 0.75, 1.0].forEach((gy) => {
        const y = h - padB - gy * ph;
        plotCtx.beginPath();
        plotCtx.moveTo(padL, y);
        plotCtx.lineTo(w - padR, y);
        plotCtx.stroke();
      });

      plotCtx.strokeStyle = "#2c99ce";
      plotCtx.lineWidth = 2;
      plotCtx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const phi = -180 + i * 2;
        const rad = ((phi - phys.thetaNet) * Math.PI) / 180;
        const val = Math.pow(Math.cos(rad), 2);
        const px = padL + ((phi + 180) / 360) * pw;
        const py = h - padB - val * ph;
        if (i === 0) plotCtx.moveTo(px, py);
        else plotCtx.lineTo(px, py);
      }
      plotCtx.stroke();

      // Current marker
      const curX = padL + ((state.analyzerDeg + 180) / 360) * pw;
      const curY = h - padB - phys.transmittance * ph;
      plotCtx.fillStyle = "#f37021";
      plotCtx.beginPath();
      plotCtx.arc(curX, curY, 5, 0, Math.PI * 2);
      plotCtx.fill();

      plotCtx.fillStyle = "#475569";
      plotCtx.font = "10px Segoe UI, sans-serif";
      plotCtx.fillText("1.0", 14, padT + 4);
      plotCtx.fillText("0.5", 14, padT + ph / 2 + 3);
      plotCtx.fillText("0", 26, h - padB + 3);
      plotCtx.fillText("-180°", padL - 10, h - 10);
      plotCtx.fillText("0°", padL + pw / 2 - 5, h - 10);
      plotCtx.fillText("+180°", w - padR - 26, h - 10);

      document.getElementById("plot-summary").innerHTML =
        `Malus's Law: I(&phi;) = I<sub>0</sub> cos&sup2;(${state.analyzerDeg.toFixed(1)}&deg; &minus; ${phys.thetaNet.toFixed(1)}&deg;) = <b>${(phys.transmittance * 100).toFixed(1)}%</b>`;
    } else {
      // Plot recorded observations (thetaNet vs concentration or B-field)
      const pts = state.observations.map((o) => ({
        x: state.mode === "faraday" ? o.bField : o.concentration,
        y: o.thetaNet
      }));

      plotCtx.fillStyle = "#475569";
      plotCtx.font = "10.5px Segoe UI, sans-serif";
      const xLabel = state.mode === "faraday" ? "Magnetic Field B (T)" : "Concentration c (g/mL)";
      plotCtx.fillText(xLabel, padL + pw / 2 - 48, h - 8);
      plotCtx.fillText("θ (°)", 6, padT + 10);

      if (pts.length === 0) {
        plotCtx.fillStyle = "#94a3b8";
        plotCtx.fillText("Log readings in Observation Table to plot calibration curve", padL + 16, padT + ph / 2);
        document.getElementById("plot-summary").textContent = "Record 2+ readings to compute experimental slope.";
        return;
      }

      const minX = state.mode === "faraday" ? -1.5 : 0;
      const maxX = state.mode === "faraday" ? 1.5 : 0.5;
      const ys = pts.map((p) => p.y);
      const maxAbsY = Math.max(20, ...ys.map((v) => Math.abs(v))) * 1.15;

      // Zero horizontal line
      const yZero = h - padB - (0.5 * ph);
      plotCtx.strokeStyle = "#cbd5e1";
      plotCtx.beginPath();
      plotCtx.moveTo(padL, yZero);
      plotCtx.lineTo(w - padR, yZero);
      plotCtx.stroke();

      // Points
      plotCtx.fillStyle = "#f37021";
      pts.forEach((p) => {
        const px = padL + ((p.x - minX) / (maxX - minX)) * pw;
        const py = yZero - (p.y / maxAbsY) * (ph / 2);
        plotCtx.beginPath();
        plotCtx.arc(px, py, 4.5, 0, Math.PI * 2);
        plotCtx.fill();
      });

      // Linear fit if 2+ points
      if (pts.length >= 2) {
        const n = pts.length;
        const sx = pts.reduce((a, b) => a + b.x, 0);
        const sy = pts.reduce((a, b) => a + b.y, 0);
        const sxx = pts.reduce((a, b) => a + b.x * b.x, 0);
        const sxy = pts.reduce((a, b) => a + b.x * b.y, 0);
        const denom = n * sxx - sx * sx;
        if (Math.abs(denom) > 1e-9) {
          const slope = (n * sxy - sx * sy) / denom;
          const intercept = (sy - slope * sx) / n;
          const x1 = minX, x2 = maxX;
          const y1 = slope * x1 + intercept;
          const y2 = slope * x2 + intercept;
          plotCtx.strokeStyle = "#2c99ce";
          plotCtx.lineWidth = 1.8;
          plotCtx.beginPath();
          plotCtx.moveTo(padL, yZero - (y1 / maxAbsY) * (ph / 2));
          plotCtx.lineTo(w - padR, yZero - (y2 / maxAbsY) * (ph / 2));
          plotCtx.stroke();
          document.getElementById("plot-summary").textContent =
            `Linear Fit Slope = ${slope.toFixed(2)}° per unit (${pts.length} pts)`;
          return;
        }
      }
      document.getElementById("plot-summary").textContent = `${pts.length} reading(s) plotted.`;
    }
  }

  // =========================================================================
  // 7. UI WIRING & EVENTS
  // =========================================================================
  function fmtDeg(val) {
    return `${val >= 0 ? "+" : ""}${val.toFixed(2)}°`;
  }

  function refreshUI() {
    const phys = computePhysics();

    document.getElementById("hud-theta-c").textContent = fmtDeg(phys.thetaChiralOut);
    document.getElementById("hud-theta-f").textContent = fmtDeg(phys.thetaFaradayOut);
    document.getElementById("hud-theta-net").textContent = fmtDeg(phys.thetaNet);
    document.getElementById("hud-phi").textContent = `${state.analyzerDeg.toFixed(1)}°`;
    document.getElementById("hud-power").textContent = `${phys.powerMw.toFixed(2)} mW (${(phys.transmittance * 100).toFixed(1)}%)`;
    document.getElementById("hud-meter-fill").style.width = `${(phys.transmittance * 100).toFixed(1)}%`;

    document.getElementById("val-lambda").textContent = `${state.wavelength} nm`;
    document.getElementById("val-conc").textContent =
      state.chiralKey === "unknown" ? "?? (Unknown)" : `${state.concentration.toFixed(2)} g/mL`;
    document.getElementById("val-bfield").textContent = `${state.bField >= 0 ? "+" : ""}${state.bField.toFixed(2)} T`;
    document.getElementById("val-length").textContent = `${state.lengthCm.toFixed(1)} cm (${(state.lengthCm / 10).toFixed(2)} dm)`;
    document.getElementById("val-analyzer").textContent = `${state.analyzerDeg.toFixed(1)}°`;

    document.getElementById("chiral-controls").classList.toggle("hidden", state.mode === "faraday");
    document.getElementById("faraday-controls").classList.toggle("hidden", state.mode === "chiral");
    document.getElementById("conc-group").classList.toggle("hidden", state.chiralKey === "unknown");
    document.getElementById("unknown-challenge").classList.toggle("hidden", state.chiralKey !== "unknown" || state.mode === "faraday");

    document.getElementById("legend-return").classList.toggle("hidden", !state.doublePass);
    document.getElementById("legend-lcp").classList.toggle("hidden", !state.showLcpRcp);
    document.getElementById("legend-rcp").classList.toggle("hidden", !state.showLcpRcp);

    drawPolariscopeInset(phys);
    drawAnalysisPlot(phys);
  }

  // Mode buttons
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.mode = btn.dataset.mode;
      refreshUI();
    });
  });

  // Camera presets
  const CAM_PRESETS = {
    iso: { pos: [5.2, 3.8, 7.2], target: [0, 0.9, 0] },
    top: { pos: [0, 9.8, 0.01], target: [0, 0.9, 0] },
    end: { pos: [8.8, 1.35, 0], target: [0, 1.1, 0] },
    sample: { pos: [1.6, 2.1, 3.3], target: [0, 1.1, 0] }
  };

  document.querySelectorAll(".cam-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".cam-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const preset = CAM_PRESETS[btn.dataset.cam];
      camera.position.set(...preset.pos);
      controls.target.set(...preset.target);
      controls.update();
    });
  });

  // Toggles
  document.getElementById("chk-double-pass").addEventListener("change", (e) => {
    state.doublePass = e.target.checked;
    refreshUI();
  });
  document.getElementById("chk-lcp-rcp").addEventListener("change", (e) => {
    state.showLcpRcp = e.target.checked;
    refreshUI();
  });
  document.getElementById("chk-animate-wave").addEventListener("change", (e) => {
    state.animateWave = e.target.checked;
  });

  // Wavelength
  const sliderLambda = document.getElementById("slider-lambda");
  sliderLambda.addEventListener("input", (e) => {
    state.wavelength = parseInt(e.target.value, 10);
    document.querySelectorAll(".chip[data-lambda]").forEach((c) => {
      c.classList.toggle("active", parseInt(c.dataset.lambda, 10) === state.wavelength);
    });
    refreshUI();
  });
  document.querySelectorAll(".chip[data-lambda]").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.wavelength = parseInt(chip.dataset.lambda, 10);
      sliderLambda.value = state.wavelength;
      document.querySelectorAll(".chip[data-lambda]").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      refreshUI();
    });
  });

  // Chiral controls
  document.getElementById("sel-chiral").addEventListener("change", (e) => {
    state.chiralKey = e.target.value;
    document.getElementById("unknown-feedback").textContent = "";
    refreshUI();
  });
  document.getElementById("slider-conc").addEventListener("input", (e) => {
    state.concentration = parseFloat(e.target.value);
    refreshUI();
  });

  // Unknown challenge
  document.getElementById("btn-check-unknown").addEventListener("click", () => {
    const guess = parseFloat(document.getElementById("inp-unknown-c").value);
    const fb = document.getElementById("unknown-feedback");
    if (Number.isNaN(guess)) {
      fb.textContent = "Enter a valid concentration in g/mL.";
      fb.style.color = "#b91c1c";
      return;
    }
    const err = Math.abs(guess - state.unknownConcentration);
    if (err <= 0.02) {
      fb.textContent = `Correct! True concentration = ${state.unknownConcentration.toFixed(2)} g/mL.`;
      fb.style.color = "#047857";
    } else {
      fb.textContent = `Off by ${err.toFixed(2)} g/mL. Check [α] at ${state.wavelength} nm and l = ${(state.lengthCm / 10).toFixed(2)} dm.`;
      fb.style.color = "#c2410c";
    }
  });

  document.getElementById("btn-new-unknown").addEventListener("click", () => {
    state.unknownConcentration = Math.round((0.10 + Math.random() * 0.35) * 100) / 100;
    document.getElementById("inp-unknown-c").value = "";
    document.getElementById("unknown-feedback").textContent = "New unknown sample loaded!";
    document.getElementById("unknown-feedback").style.color = "#0369a1";
    refreshUI();
  });

  // Faraday controls
  document.getElementById("sel-faraday").addEventListener("change", (e) => {
    state.faradayKey = e.target.value;
    refreshUI();
  });
  const sliderB = document.getElementById("slider-bfield");
  sliderB.addEventListener("input", (e) => {
    state.bField = parseFloat(e.target.value);
    refreshUI();
  });
  document.getElementById("btn-reverse-b").addEventListener("click", () => {
    state.bField = -state.bField;
    sliderB.value = state.bField;
    refreshUI();
  });
  document.getElementById("btn-zero-b").addEventListener("click", () => {
    state.bField = 0;
    sliderB.value = 0;
    refreshUI();
  });

  // Length
  document.getElementById("slider-length").addEventListener("input", (e) => {
    state.lengthCm = parseFloat(e.target.value);
    refreshUI();
  });

  // Analyzer controls
  const sliderPhi = document.getElementById("slider-analyzer");
  function setAnalyzer(val) {
    let wrapped = ((val + 180) % 360 + 360) % 360 - 180;
    state.analyzerDeg = Math.round(wrapped * 2) / 2;
    sliderPhi.value = state.analyzerDeg;
    refreshUI();
  }
  sliderPhi.addEventListener("input", (e) => {
    state.analyzerDeg = parseFloat(e.target.value);
    refreshUI();
  });
  document.getElementById("btn-phi-minus").addEventListener("click", () => setAnalyzer(state.analyzerDeg - 1));
  document.getElementById("btn-phi-plus").addEventListener("click", () => setAnalyzer(state.analyzerDeg + 1));
  document.getElementById("btn-snap-peak").addEventListener("click", () => {
    const phys = computePhysics();
    setAnalyzer(phys.thetaNet);
  });
  document.getElementById("btn-snap-null").addEventListener("click", () => {
    const phys = computePhysics();
    setAnalyzer(phys.thetaNet + 90);
  });

  // Plot tabs
  document.querySelectorAll(".plot-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".plot-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.activePlot = tab.dataset.plot;
      refreshUI();
    });
  });

  // Observation Table
  function renderObservations() {
    const tbody = document.getElementById("obs-tbody");
    document.getElementById("obs-count").textContent = state.observations.length;
    if (state.observations.length === 0) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="7">No readings logged yet. Click "Record Reading".</td></tr>`;
      return;
    }
    tbody.innerHTML = state.observations
      .map(
        (o, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${o.modeLabel}</td>
        <td>${o.wavelength}</td>
        <td>${o.paramLabel}</td>
        <td>${o.lengthCm}cm</td>
        <td><b>${fmtDeg(o.thetaNet)}</b></td>
        <td>${(o.transmittance * 100).toFixed(0)}%</td>
      </tr>`
      )
      .join("");
  }

  document.getElementById("btn-record").addEventListener("click", () => {
    const phys = computePhysics();
    const modeLabel = state.mode === "chiral" ? "Chiral" : state.mode === "faraday" ? "Faraday" : "Comb.";
    const paramLabel =
      state.mode === "chiral"
        ? `${state.chiralKey === "unknown" ? "?" : state.concentration.toFixed(2)} g/mL`
        : state.mode === "faraday"
        ? `${state.bField.toFixed(2)} T`
        : `${state.concentration.toFixed(2)} / ${state.bField.toFixed(2)}T`;

    state.observations.push({
      modeLabel,
      wavelength: state.wavelength,
      concentration: state.concentration,
      bField: state.bField,
      paramLabel,
      lengthCm: state.lengthCm,
      thetaNet: phys.thetaNet,
      transmittance: phys.transmittance
    });
    renderObservations();
    refreshUI();
  });

  document.getElementById("btn-clear-obs").addEventListener("click", () => {
    state.observations = [];
    renderObservations();
    refreshUI();
  });

  document.getElementById("btn-export-csv").addEventListener("click", () => {
    if (state.observations.length === 0) return;
    const header = "No,Mode,Wavelength_nm,Concentration_g_mL,BField_T,Length_cm,NetRotation_deg,Transmission_pct\n";
    const rows = state.observations
      .map(
        (o, i) =>
          `${i + 1},${o.modeLabel},${o.wavelength},${o.concentration},${o.bField},${o.lengthCm},${o.thetaNet.toFixed(3)},${(o.transmittance * 100).toFixed(2)}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "faraday_chiral_observations.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    state.wavelength = 589;
    state.concentration = 0.25;
    state.bField = 0.50;
    state.lengthCm = 15;
    state.analyzerDeg = 0;
    state.doublePass = false;
    state.showLcpRcp = false;
    sliderLambda.value = 589;
    document.getElementById("slider-conc").value = 0.25;
    sliderB.value = 0.50;
    document.getElementById("slider-length").value = 15;
    sliderPhi.value = 0;
    document.getElementById("chk-double-pass").checked = false;
    document.getElementById("chk-lcp-rcp").checked = false;
    document.querySelectorAll(".chip[data-lambda]").forEach((c) => c.classList.toggle("active", c.dataset.lambda === "589"));
    refreshUI();
  });

  // Resize handler
  function handleResize() {
    const w = container.clientWidth;
    const h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", handleResize);

  // Render Loop
  let phase = 0;
  function animate() {
    requestAnimationFrame(animate);
    if (state.animateWave) {
      phase += 0.085;
    }
    const phys = computePhysics();
    updateSceneGeometry(phys, phase);
    controls.update();
    renderer.render(scene, camera);
  }

  refreshUI();
  animate();
})();
