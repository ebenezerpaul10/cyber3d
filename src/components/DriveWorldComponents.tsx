import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine';

export interface DriveZone {
  id: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  color: string;
}

export const DRIVE_ZONES: DriveZone[] = [
  { id: 'Network & Recon', label: '01 RECON ZONE', sub: 'Nmap · Wireshark · tshark', x: -3.6, z: -2.9, color: '#38bdf8' },
  { id: 'SOC, Blue Team & DFIR', label: '02 SOC / DFIR', sub: 'Splunk · Wazuh · Volatility', x: 0.2, z: -3.6, color: '#b98a3d' },
  { id: 'Offensive & Web AppSec', label: '03 APPSEC LAB', sub: 'Burp · FFUF · SQLMap', x: 3.7, z: -2.4, color: '#f97316' },
  { id: 'Systems & Scripting', label: '04 OS & CODE', sub: 'Kali Hyprland · Python · C++', x: -3.3, z: 2.7, color: '#4ade80' },
  { id: 'Core Dump Field Notes', label: '05 CORE DUMP', sub: 'PCAP & Triage Playbooks', x: 3.3, z: 2.7, color: '#dec89f' },
];

export interface DriveControlState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export type RobotGait = 'Walk' | 'Run' | 'Jump' | 'Idle';

const GOLD = '#b98a3d';
const GOLD_LIGHT = '#dec89f';
const CYBER_ACCENT = '#38bdf8';

function chapterWeight(p: number, inStart: number, inEnd: number, outStart: number, outEnd: number): number {
  const enter = THREE.MathUtils.smoothstep(p, inStart, inEnd);
  const exit = 1 - THREE.MathUtils.smoothstep(p, outStart, outEnd);
  return Math.min(enter, exit);
}

// Ground-painted stencil texture helper (inspired by Bruno Simon IntroSection floor decals)
function createFloorDecalTexture(lines: string[], accent = '#dec89f'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.48;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.globalAlpha = 0.88;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => {
      ctx.font = i === 0 ? 'bold 48px monospace' : '600 28px monospace';
      const y = lines.length === 1 ? 128 : 96 + i * 64;
      ctx.fillText(line, 256, y);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// === POLY PIZZA CC0 SPORTS CAR WITH BRUNO SIMON SUSPENSION, SPRING ANTENNA & BRAKE LIGHTS ===
const SportsCarGLTF: React.FC<{
  speedRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  pitchRef: React.MutableRefObject<number>;
  rollRef: React.MutableRefObject<number>;
  brakingRef: React.MutableRefObject<boolean>;
}> = ({ speedRef, steerRef, pitchRef, rollRef, brakingRef }) => {
  const { scene } = useGLTF('./models/car.glb');
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const chassisRef = useRef<THREE.Group>(null);
  const antennaRef = useRef<THREE.Group>(null);
  const brakeLightRef = useRef<THREE.Mesh>(null);
  const wheelsRef = useRef<{ back?: THREE.Object3D; fl?: THREE.Object3D; fr?: THREE.Object3D }>({});
  const antState = useRef({ rx: 0, rz: 0, vx: 0, vz: 0 });

  useEffect(() => {
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
      if (obj.name.includes('BackWheels')) wheelsRef.current.back = obj;
      if (obj.name.includes('FrontLeftWheel')) wheelsRef.current.fl = obj;
      if (obj.name.includes('FrontRightWheel')) wheelsRef.current.fr = obj;
    });
  }, [cloned]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = speedRef.current * dt * 4.5;
    const steer = steerRef.current * 0.44;

    if (wheelsRef.current.back) wheelsRef.current.back.rotation.x += spin;
    if (wheelsRef.current.fl) {
      wheelsRef.current.fl.rotation.y = steer;
      wheelsRef.current.fl.rotation.x += spin;
    }
    if (wheelsRef.current.fr) {
      wheelsRef.current.fr.rotation.y = steer;
      wheelsRef.current.fr.rotation.x += spin;
    }

    if (chassisRef.current) {
      chassisRef.current.rotation.x = THREE.MathUtils.lerp(chassisRef.current.rotation.x, pitchRef.current, 0.16);
      chassisRef.current.rotation.z = THREE.MathUtils.lerp(chassisRef.current.rotation.z, rollRef.current, 0.16);
    }

    // Spring-damper antenna whip (inspired by Car.js setAntena)
    const ant = antState.current;
    const targetRx = THREE.MathUtils.clamp(-speedRef.current * 0.09, -0.55, 0.45);
    const targetRz = THREE.MathUtils.clamp(steerRef.current * speedRef.current * 0.08, -0.45, 0.45);
    ant.vx += (targetRx - ant.rx) * 65 * dt;
    ant.vz += (targetRz - ant.rz) * 65 * dt;
    ant.vx *= Math.pow(0.08, dt);
    ant.vz *= Math.pow(0.08, dt);
    ant.rx += ant.vx * dt;
    ant.rz += ant.vz * dt;
    if (antennaRef.current) {
      antennaRef.current.rotation.x = ant.rx;
      antennaRef.current.rotation.z = ant.rz;
    }

    if (brakeLightRef.current) {
      const mat = brakeLightRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = brakingRef.current ? 0.95 : 0.25;
    }
  });

  return (
    <group ref={chassisRef}>
      <primitive object={cloned} scale={0.44} />
      {/* Soft Drop Shadow Blob (Bruno Simon Shadows.js technique) */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.82, 24]} />
        <meshBasicMaterial color="#050302" transparent opacity={0.48} depthWrite={false} />
      </mesh>
      {/* Spring Whip Antenna */}
      <group ref={antennaRef} position={[0.16, 0.44, -0.56]}>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.006, 0.012, 0.48, 8]} />
          <meshStandardMaterial color={GOLD_LIGHT} metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.49, 0]}>
          <sphereGeometry args={[0.028, 10, 10]} />
          <meshStandardMaterial color={CYBER_ACCENT} emissive={CYBER_ACCENT} emissiveIntensity={2.2} />
        </mesh>
      </group>
      {/* Rear Brake Light Strip */}
      <mesh ref={brakeLightRef} position={[0, 0.27, -0.84]}>
        <boxGeometry args={[0.52, 0.06, 0.03]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.28} />
      </mesh>
    </group>
  );
};

// === POLY PIZZA CC0 ANIMATED RIGGED ROBOT (robot.glb by Quaternius) ===
export const AnimatedRobotMascot: React.FC<{
  activeAnim: RobotGait;
  onInteract?: () => void;
}> = ({ activeAnim, onInteract }) => {
  const { scene, animations } = useGLTF('./models/robot.glb');
  const groupRef = useRef<THREE.Group>(null);
  const bodyBobRef = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, groupRef);
  const [normScale, setNormScale] = React.useState(1);

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    setNormScale(2.15 / maxDim);
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
      }
    });
  }, [scene]);

  useEffect(() => {
    if (!actions) return;
    const key = Object.keys(actions).find((k) => k.endsWith(`|${activeAnim}`)) || Object.keys(actions)[0];
    if (!key) return;
    Object.values(actions).forEach((a) => a?.fadeOut(0.28));
    const act = actions[key];
    if (act) {
      act.timeScale = activeAnim === 'Run' ? 1.25 : activeAnim === 'Walk' ? 1.15 : 1.0;
      act.reset().fadeIn(0.28).play();
    }
  }, [actions, activeAnim]);

  useFrame(({ clock }) => {
    if (!bodyBobRef.current) return;
    const t = clock.getElapsedTime();
    if (activeAnim === 'Walk') {
      bodyBobRef.current.position.y = Math.abs(Math.sin(t * 7.2)) * 0.045;
      bodyBobRef.current.rotation.z = Math.sin(t * 3.6) * 0.035;
      bodyBobRef.current.rotation.x = 0.06;
    } else if (activeAnim === 'Run') {
      bodyBobRef.current.position.y = Math.abs(Math.sin(t * 10.4)) * 0.08;
      bodyBobRef.current.rotation.z = Math.sin(t * 5.2) * 0.05;
      bodyBobRef.current.rotation.x = 0.14;
    } else {
      bodyBobRef.current.position.y = THREE.MathUtils.lerp(bodyBobRef.current.position.y, 0, 0.12);
      bodyBobRef.current.rotation.z = THREE.MathUtils.lerp(bodyBobRef.current.rotation.z, 0, 0.12);
      bodyBobRef.current.rotation.x = THREE.MathUtils.lerp(bodyBobRef.current.rotation.x, 0, 0.12);
    }
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        soundEngine.playClick();
        onInteract?.();
      }}
    >
      <group ref={bodyBobRef}>
        <primitive object={scene} scale={normScale} />
      </group>
    </group>
  );
};

// Dynamic rigid-body prop definition for Smashable Brick Wall, Bowling Pins, Bowling Ball & Cones
interface DynamicProp {
  kind: 'brick' | 'pin' | 'ball' | 'cone';
  radius: number;
  halfH: number;
  mass: number;
  initPos: [number, number, number];
  initRot: [number, number, number];
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
}

function buildPlaygroundProps(): DynamicProp[] {
  const props: DynamicProp[] = [];

  // 1. Staggered Brick Wall (Bruno Simon Walls.js 'brick' formation: 5 wide x 4 high)
  const bw = 0.44;
  const bh = 0.22;
  const wallX = 1.65;
  const wallZ = 0.45;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const stagger = row % 2 === 0 ? bw * 0.5 : 0;
      const x = wallX + (col - 2) * (bw + 0.03) + stagger * 0.45;
      const y = bh * 0.5 + row * (bh + 0.01);
      const z = wallZ;
      props.push({
        kind: 'brick',
        radius: 0.24,
        halfH: bh * 0.5,
        mass: 0.7,
        initPos: [x, y, z],
        initRot: [0, (Math.random() - 0.5) * 0.08, 0],
        x, y, z,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        avx: 0, avy: 0, avz: 0,
      });
    }
  }

  // 2. Cyber Bowling Triangle (10 Pins) + Bowling Ball (PlaygroundSection.js)
  const pinStartX = -2.2;
  const pinStartZ = -0.85;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col <= row; col++) {
      const x = pinStartX + (col - row * 0.5) * 0.34;
      const z = pinStartZ - row * 0.32;
      const y = 0.24;
      props.push({
        kind: 'pin',
        radius: 0.14,
        halfH: 0.24,
        mass: 0.35,
        initPos: [x, y, z],
        initRot: [0, 0, 0],
        x, y, z,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        avx: 0, avy: 0, avz: 0,
      });
    }
  }

  // Heavy Metallic Gold Bowling Ball in front of the triangle
  props.push({
    kind: 'ball',
    radius: 0.26,
    halfH: 0.26,
    mass: 1.4,
    initPos: [-2.2, 0.26, 0.35],
    initRot: [0, 0, 0],
    x: -2.2, y: 0.26, z: 0.35,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    avx: 0, avy: 0, avz: 0,
  });

  // 3. 6 Interactive Cyber Traffic Cones
  const coneCoords: Array<[number, number]> = [
    [-1.4, 2.55],
    [-0.2, 2.55],
    [1.1, -1.6],
    [2.6, -0.7],
    [-1.1, -2.3],
    [1.7, 1.9],
  ];
  coneCoords.forEach(([cx, cz]) => {
    props.push({
      kind: 'cone',
      radius: 0.16,
      halfH: 0.22,
      mass: 0.3,
      initPos: [cx, 0.22, cz],
      initRot: [0, 0, 0],
      x: cx, y: 0.22, z: cz,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      avx: 0, avy: 0, avz: 0,
    });
  });

  return props;
}

// === ACT V: BRUNO SIMON-INSPIRED INTERACTIVE PHYSICS & SHADER CYBER DRIVE WORLD ===
export const BrunoRoverWorldChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  controlsRef: React.MutableRefObject<DriveControlState>;
  autopilotTarget: { x: number; z: number } | null;
  activeZoneId: string;
  onZoneEnter: (zoneId: string) => void;
  onAutopilotArrive: () => void;
  carWorldPosRef: React.MutableRefObject<THREE.Vector3>;
  resetPropsSignal: number;
}> = ({
  scrollRef,
  pointerRef,
  controlsRef,
  autopilotTarget,
  activeZoneId,
  onZoneEnter,
  onAutopilotArrive,
  carWorldPosRef,
  resetPropsSignal,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const carGroupRef = useRef<THREE.Group>(null);
  const fenceMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const borderMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const propMeshesRef = useRef<Array<THREE.Mesh | null>>([]);
  const wakeOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const wakeHistory = useRef<Array<{ x: number; y: number; z: number; life: number }>>(
    Array.from({ length: 22 }, () => ({ x: 0, y: 0.1, z: 0.8, life: 0 }))
  );
  const wakeCursor = useRef(0);

  const carState = useRef({ x: 0, y: 0, z: 1.05, vy: 0, heading: Math.PI, speed: 0, steer: 0, grounded: true });
  const speedValRef = useRef(0);
  const steerValRef = useRef(0);
  const pitchValRef = useRef(0);
  const rollValRef = useRef(0);
  const brakingValRef = useRef(false);
  const lastZoneRef = useRef(activeZoneId);
  const showBeaconsRef = useRef(false);
  const [showBeacons, setShowBeacons] = React.useState(false);

  const propsRef = useRef<DynamicProp[]>(buildPlaygroundProps());

  const resetPlayground = React.useCallback(() => {
    propsRef.current.forEach((p) => {
      [p.x, p.y, p.z] = p.initPos;
      [p.rx, p.ry, p.rz] = p.initRot;
      p.vx = 0; p.vy = 0; p.vz = 0;
      p.avx = 0; p.avy = 0; p.avz = 0;
    });
  }, []);

  useEffect(() => {
    if (resetPropsSignal > 0) {
      resetPlayground();
    }
  }, [resetPropsSignal, resetPlayground]);

  // Bruno Simon 4-corner gradient floor shader uniforms
  const floorUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTopLeft: { value: new THREE.Color('#22130c') },
      uTopRight: { value: new THREE.Color('#131b26') },
      uBottomLeft: { value: new THREE.Color('#2a180d') },
      uBottomRight: { value: new THREE.Color('#19131c') },
    }),
    []
  );

  // Ground decals (IntroSection style)
  const { wasdTex, rampTex, smashTex, strikeTex, resetTex } = useMemo(
    () => ({
      wasdTex: createFloorDecalTexture(['W A S D', 'TO DRIVE'], GOLD_LIGHT),
      rampTex: createFloorDecalTexture(['RAMP ↗'], '#f97316'),
      smashTex: createFloorDecalTexture(['SMASH'], GOLD_LIGHT),
      strikeTex: createFloorDecalTexture(['STRIKE'], CYBER_ACCENT),
      resetTex: createFloorDecalTexture(['RESET'], '#4ade80'),
    }),
    []
  );

  const lastResetPadTouch = useRef(0);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const w = chapterWeight(p, 3.55, 3.92, 4.5, 4.88);

    const nextShow = w > 0.52;
    if (nextShow !== showBeaconsRef.current) {
      showBeaconsRef.current = nextShow;
      setShowBeacons(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.62, 0.94, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(1.92, -0.56, 0);
      rootRef.current.rotation.x = 0.04 + pointerRef.current.y * 0.025;
      rootRef.current.rotation.y = -0.18 + pointerRef.current.x * 0.05;
    }

    floorUniforms.uTime.value = t;

    if (w <= 0.02) return;

    const st = carState.current;
    const ctrl = controlsRef.current;
    const manualInput = ctrl.up || ctrl.down || ctrl.left || ctrl.right;

    let accelInput = 0;
    if (manualInput) {
      accelInput = (ctrl.up ? 1 : 0) - (ctrl.down ? 0.8 : 0);
      st.speed = THREE.MathUtils.clamp(st.speed + accelInput * dt * 8.6, -3.6, 5.8);
      const steerDir = (ctrl.left ? 1 : 0) - (ctrl.right ? 1 : 0);
      st.steer = THREE.MathUtils.lerp(st.steer, steerDir, 0.2);
      if (Math.abs(st.speed) > 0.14) {
        st.heading += steerDir * Math.sign(st.speed) * dt * 2.55;
      }
      st.speed *= Math.pow(0.24, dt);
    } else if (autopilotTarget) {
      const dx = autopilotTarget.x - st.x;
      const dz = autopilotTarget.z - st.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.38) {
        const desired = Math.atan2(dx, dz);
        let diff = desired - st.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        st.heading += THREE.MathUtils.clamp(diff, -dt * 3.5, dt * 3.5);
        st.steer = THREE.MathUtils.clamp(diff, -1, 1);
        const targetSpd = Math.min(4.6, dist * 1.45);
        accelInput = targetSpd > st.speed ? 0.6 : -0.3;
        st.speed = THREE.MathUtils.lerp(st.speed, targetSpd, 0.12);
      } else {
        st.speed *= 0.82;
        st.steer *= 0.8;
        if (Math.abs(st.speed) < 0.08) onAutopilotArrive();
      }
    } else {
      st.speed *= Math.pow(0.08, dt);
      st.steer = THREE.MathUtils.lerp(st.steer, 0, 0.12);
    }

    const carVx = Math.sin(st.heading) * st.speed;
    const carVz = Math.cos(st.heading) * st.speed;
    st.x = THREE.MathUtils.clamp(st.x + carVx * dt, -5.2, 5.2);
    st.z = THREE.MathUtils.clamp(st.z + carVz * dt, -4.8, 4.6);

    // Interactive Jump Ramp Physics at (x: -0.8, z: 2.1, width: 1.15, length: 1.55)
    const onRampX = Math.abs(st.x - -0.8) < 0.65;
    const onRampZ = st.z > 1.35 && st.z < 2.85;
    let rampSurfaceY = 0;
    let rampSlopePitch = 0;
    if (onRampX && onRampZ) {
      const rampFrac = THREE.MathUtils.clamp((2.85 - st.z) / 1.5, 0, 1);
      rampSurfaceY = rampFrac * 0.56;
      rampSlopePitch = -0.32;
      if (rampFrac > 0.82 && Math.abs(st.speed) > 2.2 && st.grounded) {
        st.vy = Math.abs(st.speed) * 0.92;
        st.grounded = false;
        soundEngine.playClick();
      }
    }

    if (!st.grounded || st.y > rampSurfaceY + 0.005) {
      st.vy -= 14.5 * dt;
      st.y += st.vy * dt;
      if (st.y <= rampSurfaceY) {
        st.y = rampSurfaceY;
        if (st.vy < -1.5) soundEngine.playImpact(0.75);
        st.vy = 0;
        st.grounded = true;
      }
    } else {
      st.y = rampSurfaceY;
    }

    speedValRef.current = st.speed;
    steerValRef.current = st.steer;
    brakingValRef.current = ctrl.down || (st.speed < -0.2);
    pitchValRef.current = st.grounded
      ? rampSlopePitch - accelInput * 0.055
      : THREE.MathUtils.clamp(-st.vy * 0.085, -0.35, 0.35);
    rollValRef.current = -st.steer * Math.min(1, Math.abs(st.speed) / 4) * 0.095;

    if (carGroupRef.current) {
      carGroupRef.current.position.set(st.x, st.y + 0.02, st.z);
      carGroupRef.current.rotation.y = st.heading;
    }
    carWorldPosRef.current.set(st.x + 1.45, st.y, st.z);

    // Rigid-body prop collisions & tumbling (bricks, pins, bowling ball, cones)
    const props = propsRef.current;
    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      const dx = pr.x - st.x;
      const dz = pr.z - st.z;
      const dist = Math.hypot(dx, dz);
      const hitRadius = pr.radius + 0.58;
      if (dist < hitRadius && st.y < pr.y + 0.65) {
        const nx = dist > 0.001 ? dx / dist : Math.sin(st.heading);
        const nz = dist > 0.001 ? dz / dist : Math.cos(st.heading);
        const impactSpd = Math.max(2.2, Math.abs(st.speed) * 1.35);
        const invMass = 1 / pr.mass;
        pr.vx = nx * impactSpd * invMass * 0.65 + carVx * 0.55;
        pr.vz = nz * impactSpd * invMass * 0.65 + carVz * 0.55;
        pr.vy = Math.max(pr.vy, (1.4 + Math.random() * 1.4) * Math.min(1.6, invMass * 0.7));
        pr.avx = (Math.random() - 0.5) * 9;
        pr.avy = (Math.random() - 0.5) * 7;
        pr.avz = (Math.random() - 0.5) * 9;
        pr.x = st.x + nx * (hitRadius + 0.02);
        pr.z = st.z + nz * (hitRadius + 0.02);
        soundEngine.playImpact(Math.min(1, impactSpd * 0.16));
      }

      // Simple prop-to-prop cascade (so bowling ball knocks down pins!)
      if (Math.abs(pr.vx) + Math.abs(pr.vz) > 0.45) {
        for (let j = 0; j < props.length; j++) {
          if (i === j) continue;
          const other = props[j];
          const pdx = other.x - pr.x;
          const pdz = other.z - pr.z;
          const pdist = Math.hypot(pdx, pdz);
          const minD = pr.radius + other.radius;
          if (pdist < minD && pdist > 0.0001 && Math.abs(pr.y - other.y) < 0.45) {
            const pnx = pdx / pdist;
            const pnz = pdz / pdist;
            const transfer = (pr.mass / other.mass) * 0.65;
            other.vx += pnx * Math.hypot(pr.vx, pr.vz) * transfer;
            other.vz += pnz * Math.hypot(pr.vx, pr.vz) * transfer;
            other.vy = Math.max(other.vy, 1.3);
            other.avx += (Math.random() - 0.5) * 7;
            other.avz += (Math.random() - 0.5) * 7;
            soundEngine.playImpact(0.42);
          }
        }
      }

      // Integrate gravity, velocity, floor bounce & spin
      if (pr.y > pr.halfH + 0.002 || Math.abs(pr.vx) + Math.abs(pr.vy) + Math.abs(pr.vz) > 0.02) {
        pr.vy -= 14.0 * dt;
        pr.x = THREE.MathUtils.clamp(pr.x + pr.vx * dt, -5.6, 5.6);
        pr.y += pr.vy * dt;
        pr.z = THREE.MathUtils.clamp(pr.z + pr.vz * dt, -5.2, 5.0);
        pr.rx += pr.avx * dt;
        pr.ry += pr.avy * dt;
        pr.rz += pr.avz * dt;

        if (pr.y <= pr.halfH) {
          pr.y = pr.halfH;
          pr.vy = Math.abs(pr.vy) > 0.8 ? -pr.vy * 0.36 : 0;
          pr.vx *= Math.pow(0.06, dt);
          pr.vz *= Math.pow(0.06, dt);
          pr.avx *= Math.pow(0.04, dt);
          pr.avy *= Math.pow(0.04, dt);
          pr.avz *= Math.pow(0.04, dt);
        }
      }

      const mesh = propMeshesRef.current[i];
      if (mesh) {
        mesh.position.set(pr.x, pr.y, pr.z);
        mesh.rotation.set(pr.rx, pr.ry, pr.rz);
      }
    }

    // Drive-over Reset Pad check at (0.35, -1.15)
    if (Math.hypot(st.x - 0.35, st.z - -1.15) < 0.72 && t - lastResetPadTouch.current > 2.0) {
      lastResetPadTouch.current = t;
      soundEngine.playClick();
      resetPlayground();
    }

    // Tire wake trail
    if (Math.abs(st.speed) > 0.45 && st.grounded) {
      const idx = wakeCursor.current % wakeHistory.current.length;
      wakeCursor.current += 1;
      wakeHistory.current[idx] = {
        x: st.x - Math.sin(st.heading) * 0.72 + (Math.random() - 0.5) * 0.24,
        y: st.y + 0.08,
        z: st.z - Math.cos(st.heading) * 0.72 + (Math.random() - 0.5) * 0.24,
        life: 1.0,
      };
    }
    wakeHistory.current.forEach((pt, i) => {
      pt.life = Math.max(0, pt.life - dt * 1.4);
      const m = wakeOrbsRef.current[i];
      if (m) {
        m.position.set(pt.x, pt.y + (1 - pt.life) * 0.18, pt.z);
        m.scale.setScalar(Math.max(0.001, pt.life * 0.9));
        m.visible = pt.life > 0.03;
      }
    });

    // Zone proximity + Bruno Simon areaFence / areaFloorBorder uniforms
    for (let i = 0; i < DRIVE_ZONES.length; i++) {
      const z = DRIVE_ZONES[i];
      const inZone = Math.hypot(st.x - z.x, st.z - z.z) < 1.25;
      if (inZone && lastZoneRef.current !== z.id) {
        lastZoneRef.current = z.id;
        soundEngine.playClick();
        onZoneEnter(z.id);
      }
      const isActive = activeZoneId === z.id;
      const fMat = fenceMatsRef.current[i];
      if (fMat) {
        fMat.uniforms.uTime.value = t;
        fMat.uniforms.uStrikeAlpha.value = THREE.MathUtils.lerp(
          fMat.uniforms.uStrikeAlpha.value,
          isActive ? 0.34 : 0.14,
          0.1
        );
      }
      const bMat = borderMatsRef.current[i];
      if (bMat) {
        bMat.uniforms.uProgress.value = THREE.MathUtils.lerp(
          bMat.uniforms.uProgress.value,
          isActive ? 1.0 : 0.42,
          0.08
        );
      }
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.18} />
      <directionalLight position={[6, 10, 6]} intensity={2.0} color="#fff7eb" castShadow />
      <pointLight position={[-3, 3.5, 2]} intensity={2.8} color={GOLD_LIGHT} />
      <pointLight position={[3, 2.5, -2]} intensity={2.0} color={CYBER_ACCENT} />

      {/* Bruno Simon 4-Corner Bilinear Gradient Shader Floor + Grid */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 32]} />
        <shaderMaterial
          uniforms={floorUniforms}
          vertexShader={`
            varying vec2 vUv;
            varying vec3 vWorld;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorld = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform vec3 uTopLeft;
            uniform vec3 uTopRight;
            uniform vec3 uBottomLeft;
            uniform vec3 uBottomRight;
            varying vec2 vUv;
            varying vec3 vWorld;
            void main() {
              vec3 topMix = mix(uTopLeft, uTopRight, vUv.x);
              vec3 botMix = mix(uBottomLeft, uBottomRight, vUv.x);
              vec3 base = mix(botMix, topMix, vUv.y);

              // Subtle architectural grid lines
              vec2 g = abs(fract(vUv * 28.0 - 0.5) - 0.5) / fwidth(vUv * 28.0);
              float line = 1.0 - min(min(g.x, g.y), 1.0);
              vec3 gridCol = vec3(0.73, 0.54, 0.24);
              float distFade = smoothstep(15.5, 5.5, length(vUv - 0.5) * 32.0);
              vec3 col = mix(base, gridCol, line * 0.22 * distFade);
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Ground-Painted Decals (WASD, RAMP, SMASH, STRIKE, RESET) */}
      <mesh position={[0, 0.005, 1.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.45, 0.72]} />
        <meshBasicMaterial map={wasdTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-0.8, 0.005, 3.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.25, 0.6]} />
        <meshBasicMaterial map={rampTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[1.65, 0.005, 1.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.25, 0.6]} />
        <meshBasicMaterial map={smashTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-2.2, 0.005, 0.95]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.25, 0.6]} />
        <meshBasicMaterial map={strikeTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0.35, 0.006, -1.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.2, 0.58]} />
        <meshBasicMaterial map={resetTex} transparent depthWrite={false} />
      </mesh>

      {/* Interactive Launch Jump Ramp */}
      <group position={[-0.8, 0, 2.1]}>
        <mesh position={[0, 0.26, -0.05]} rotation={[0.35, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.25, 0.08, 1.62]} />
          <meshStandardMaterial color="#2a1e18" roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.31, -0.05]} rotation={[0.35, 0, 0]}>
          <boxGeometry args={[1.18, 0.015, 1.56]} />
          <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={0.85} />
        </mesh>
      </group>

      {/* Physics Playground Props (Bricks, Bowling Pins, Ball, Cones) */}
      {propsRef.current.map((pr, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            propMeshesRef.current[idx] = el;
          }}
          position={pr.initPos}
          rotation={pr.initRot}
          castShadow
        >
          {pr.kind === 'brick' && <boxGeometry args={[0.42, 0.22, 0.22]} />}
          {pr.kind === 'pin' && <cylinderGeometry args={[0.06, 0.11, 0.48, 12]} />}
          {pr.kind === 'ball' && <sphereGeometry args={[0.26, 20, 20]} />}
          {pr.kind === 'cone' && <coneGeometry args={[0.14, 0.44, 12]} />}

          {pr.kind === 'brick' && (
            <meshStandardMaterial
              color={idx % 3 === 0 ? '#b98a3d' : '#d97745'}
              roughness={0.4}
              metalness={0.35}
            />
          )}
          {pr.kind === 'pin' && (
            <meshStandardMaterial color="#f4efe8" emissive={CYBER_ACCENT} emissiveIntensity={0.22} roughness={0.25} />
          )}
          {pr.kind === 'ball' && (
            <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={0.55} metalness={0.85} roughness={0.18} />
          )}
          {pr.kind === 'cone' && (
            <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={0.45} roughness={0.35} />
          )}
        </mesh>
      ))}

      {/* Luminous Tire Drift Wake */}
      {wakeHistory.current.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            wakeOrbsRef.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.075, 8, 8]} />
          <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.68} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}

      {/* 5 Interactive Beacon Zones with Bruno Simon AreaFence & AreaFloorBorder Shaders */}
      {DRIVE_ZONES.map((zone, idx) => {
        const isCurrent = activeZoneId === zone.id;
        return (
          <group
            key={zone.id}
            position={[zone.x, 0.01, zone.z]}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playClick();
              onZoneEnter(zone.id);
            }}
          >
            {/* Bruno Simon Sweep Border Shader */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.92, 1.06, 48]} />
              <shaderMaterial
                ref={(el) => {
                  borderMatsRef.current[idx] = el;
                }}
                transparent
                depthWrite={false}
                uniforms={{
                  uColor: { value: new THREE.Color(zone.color) },
                  uAlpha: { value: 0.9 },
                  uProgress: { value: isCurrent ? 1.0 : 0.42 },
                }}
                vertexShader={`
                  varying vec3 vPos;
                  void main() {
                    vPos = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                  }
                `}
                fragmentShader={`
                  #define M_PI 3.14159265359
                  uniform vec3 uColor;
                  uniform float uAlpha;
                  uniform float uProgress;
                  varying vec3 vPos;
                  void main() {
                    float angle = atan(vPos.x, vPos.y);
                    float prog = step(1.0 - abs(angle / M_PI), uProgress);
                    gl_FragColor = vec4(uColor, uAlpha * (0.25 + prog * 0.75));
                  }
                `}
              />
            </mesh>

            {/* Bruno Simon Diagonal-Stripe Animated Area Fence */}
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.98, 0.98, 0.72, 32, 1, true]} />
              <shaderMaterial
                ref={(el) => {
                  fenceMatsRef.current[idx] = el;
                }}
                transparent
                depthWrite={false}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
                uniforms={{
                  uTime: { value: 0 },
                  uColor: { value: new THREE.Color(zone.color) },
                  uStrikeAlpha: { value: 0.16 },
                  uBorderAlpha: { value: 0.55 },
                }}
                vertexShader={`
                  varying vec3 vWorldPos;
                  varying vec2 vUv;
                  void main() {
                    vUv = uv;
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vWorldPos = wp.xyz;
                    gl_Position = projectionMatrix * viewMatrix * wp;
                  }
                `}
                fragmentShader={`
                  uniform float uTime;
                  uniform vec3 uColor;
                  uniform float uStrikeAlpha;
                  uniform float uBorderAlpha;
                  varying vec3 vWorldPos;
                  varying vec2 vUv;
                  void main() {
                    float strike = mod((vWorldPos.x + vWorldPos.y + vWorldPos.z - uTime * 1.1) * 2.2, 1.0);
                    strike = step(strike, 0.45) * uStrikeAlpha;
                    float edge = max(step(1.0 - vUv.y, 0.08), step(vUv.y, 0.08)) * uBorderAlpha;
                    gl_FragColor = vec4(uColor, max(strike, edge));
                  }
                `}
              />
            </mesh>

            <mesh position={[0, 0.52, 0]}>
              <octahedronGeometry args={[isCurrent ? 0.2 : 0.13, 0]} />
              <meshStandardMaterial
                color={zone.color}
                emissive={zone.color}
                emissiveIntensity={isCurrent ? 2.2 : 0.95}
              />
            </mesh>

            {showBeacons && (
              <Html position={[0, 1.08, 0]} center distanceFactor={11}>
                <button
                  type="button"
                  className={`drive-beacon-label ${isCurrent ? 'is-active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    onZoneEnter(zone.id);
                  }}
                >
                  {zone.label}
                </button>
              </Html>
            )}
          </group>
        );
      })}

      {/* Drivable Poly Pizza CC0 Car with Suspension & Spring Antenna */}
      <group ref={carGroupRef} position={[0, 0.02, 1.05]}>
        <Suspense
          fallback={
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.7, 0.35, 1.3]} />
              <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} />
            </mesh>
          }
        >
          <SportsCarGLTF
            speedRef={speedValRef}
            steerRef={steerValRef}
            pitchRef={pitchValRef}
            rollRef={rollValRef}
            brakingRef={brakingValRef}
          />
        </Suspense>
        <pointLight position={[0, 0.45, 0.92]} intensity={2.2} distance={4.8} color="#fff3d1" />
      </group>
    </group>
  );
};

useGLTF.preload('./models/car.glb');
useGLTF.preload('./models/robot.glb');
