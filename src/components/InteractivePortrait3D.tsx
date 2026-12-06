import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

interface InteractivePortrait3DProps {
  theme: 'light' | 'dark';
  accentRgb: string;
  photoUrl?: string;
}

function rgbStringToHex(rgb: string): string {
  const parts = rgb.split(',').map((n) => parseInt(n.trim(), 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '#00e5ff';
  return (
    '#' +
    parts
      .map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0'))
      .join('')
  );
}

// Tracks global cursor coordinates across the whole window (so the character watches you everywhere, like Stephane Willems' portfolio)
function useGlobalPointer() {
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return pointerRef;
}

// Photo-based 2.5D depth-parallax portrait (used automatically as soon as photoUrl is provided)
const PhotoPortrait25D: React.FC<{
  photoUrl: string;
  accentHex: string;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ photoUrl, accentHex, pointerRef }) => {
  const groupRef = useRef<THREE.Group>(null);
  const spotRef = useRef<THREE.PointLight>(null);

  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const tex = loader.load(photoUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [photoUrl]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        px * 0.34,
        0.08
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        -py * 0.22,
        0.08
      );
      groupRef.current.position.y = Math.sin(t * 1.4) * 0.04;
    }

    if (spotRef.current) {
      spotRef.current.position.x = THREE.MathUtils.lerp(spotRef.current.position.x, px * 3.2, 0.1);
      spotRef.current.position.y = THREE.MathUtils.lerp(spotRef.current.position.y, 1.2 + py * 2.0, 0.1);
    }
  });

  return (
    <>
      <ambientLight intensity={0.7} />
      <pointLight ref={spotRef} position={[0, 1.2, 3.2]} intensity={3.5} color="#ffffff" distance={10} />
      <pointLight position={[-2.6, 1.5, -1.5]} intensity={2.2} color={accentHex} distance={8} />

      <group ref={groupRef} position={[0.4, 0.15, 0]}>
        <mesh castShadow>
          <planeGeometry args={[2.6, 3.2, 48, 48]} />
          <meshStandardMaterial
            map={texture}
            roughness={0.45}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0, 0, -0.05]}>
          <ringGeometry args={[1.65, 1.7, 64]} />
          <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={1.2} />
        </mesh>
      </group>
    </>
  );
};

// Stylized 3D Cyber-Analyst Character Bust (Stephane Willems-inspired: dark sweater, collared shirt, cursor-tracking head & eyes)
const StylizedAnalystBust: React.FC<{
  theme: 'light' | 'dark';
  accentHex: string;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ theme, accentHex, pointerRef }) => {
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const keyLightRef = useRef<THREE.PointLight>(null);
  const haloRef = useRef<THREE.Mesh>(null);

  const isDark = theme === 'dark';

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    // Subtle shoulder/torso counter-sway
    if (torsoRef.current) {
      torsoRef.current.rotation.y = THREE.MathUtils.lerp(
        torsoRef.current.rotation.y,
        px * 0.14,
        0.05
      );
      torsoRef.current.position.y = -0.35 + Math.sin(t * 1.3) * 0.035;
    }

    // Smooth head tracking toward cursor
    if (headRef.current) {
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        px * 0.48,
        0.09
      );
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        -py * 0.28,
        0.09
      );
    }

    // Extra responsive eyeball tracking so you genuinely feel "watched"
    [leftEyeRef.current, rightEyeRef.current].forEach((eye) => {
      if (!eye) return;
      eye.rotation.y = THREE.MathUtils.lerp(eye.rotation.y, px * 0.42, 0.16);
      eye.rotation.x = THREE.MathUtils.lerp(eye.rotation.x, -py * 0.3, 0.16);
    });

    // Natural periodic eye blink every ~4s
    const blinkCycle = t % 4.2;
    const isBlinking = blinkCycle > 4.04;
    const lidScaleY = isBlinking ? 1.0 : 0.08;
    [leftLidRef.current, rightLidRef.current].forEach((lid) => {
      if (lid) {
        lid.scale.y = THREE.MathUtils.lerp(lid.scale.y, lidScaleY, 0.45);
      }
    });

    // Cursor-reactive studio key light
    if (keyLightRef.current) {
      keyLightRef.current.position.x = THREE.MathUtils.lerp(
        keyLightRef.current.position.x,
        1.1 + px * 2.6,
        0.08
      );
      keyLightRef.current.position.y = THREE.MathUtils.lerp(
        keyLightRef.current.position.y,
        1.3 + py * 1.6,
        0.08
      );
    }

    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.28;
    }
  });

  const skinColor = '#9b6b50';
  const hairColor = '#14161c';
  const sweaterColor = isDark ? '#111622' : '#1e2430';

  return (
    <>
      <ambientLight intensity={isDark ? 0.45 : 0.85} />
      <pointLight
        ref={keyLightRef}
        position={[1.1, 1.3, 3.6]}
        intensity={isDark ? 5.2 : 4.2}
        color="#fff7ed"
        distance={12}
      />
      <pointLight position={[-2.6, 1.8, -1.6]} intensity={2.4} color={accentHex} distance={10} />
      <directionalLight position={[0, 3, -3]} intensity={1.1} color={accentHex} />

      {/* Offset slightly right on desktop to pair cleanly beside left hero card */}
      <group ref={torsoRef} position={[1.15, -0.35, 0]}>
        {/* === TORSO & COLLARED SWEATER (Stephane Willems silhouette) === */}
        <mesh position={[0, -0.78, 0]} castShadow>
          <cylinderGeometry args={[0.78, 1.18, 1.45, 24]} />
          <meshStandardMaterial color={sweaterColor} roughness={0.78} />
        </mesh>
        {/* Shoulders */}
        <mesh position={[-0.75, -0.35, 0]} rotation={[0, 0, 0.35]} castShadow>
          <capsuleGeometry args={[0.28, 0.55, 8, 16]} />
          <meshStandardMaterial color={sweaterColor} roughness={0.78} />
        </mesh>
        <mesh position={[0.75, -0.35, 0]} rotation={[0, 0, -0.35]} castShadow>
          <capsuleGeometry args={[0.28, 0.55, 8, 16]} />
          <meshStandardMaterial color={sweaterColor} roughness={0.78} />
        </mesh>

        {/* Crisp white/ice shirt collar peeking out */}
        <mesh position={[0, -0.04, 0.1]} rotation={[0.22, 0, 0]}>
          <cylinderGeometry args={[0.27, 0.34, 0.22, 16]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
        </mesh>

        {/* Neck */}
        <mesh position={[0, 0.14, 0]} castShadow>
          <cylinderGeometry args={[0.19, 0.22, 0.34, 16]} />
          <meshStandardMaterial color={skinColor} roughness={0.62} />
        </mesh>

        {/* === HEAD GROUP (Tracks Cursor) === */}
        <group ref={headRef} position={[0, 0.62, 0]}>
          {/* Cranium / Face */}
          <mesh castShadow>
            <sphereGeometry args={[0.46, 32, 32]} />
            <meshStandardMaterial color={skinColor} roughness={0.58} />
          </mesh>
          {/* Jawline / Chin */}
          <mesh position={[0, -0.18, 0.11]} castShadow>
            <boxGeometry args={[0.46, 0.34, 0.44]} />
            <meshStandardMaterial color={skinColor} roughness={0.58} />
          </mesh>

          {/* Stylized Beard / Stubble contour */}
          <mesh position={[0, -0.22, 0.15]}>
            <boxGeometry args={[0.48, 0.27, 0.42]} />
            <meshStandardMaterial color={hairColor} roughness={0.9} />
          </mesh>

          {/* Sculpted Hair Crown */}
          <mesh position={[0, 0.26, -0.04]} rotation={[-0.12, 0, 0]} castShadow>
            <sphereGeometry args={[0.47, 24, 18, 0, Math.PI * 2, 0, 1.55]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.44, 0.08]} rotation={[0.2, 0, 0]} castShadow>
            <boxGeometry args={[0.64, 0.18, 0.56]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>

          {/* Ears */}
          <mesh position={[-0.46, -0.02, -0.02]}>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.62} />
          </mesh>
          <mesh position={[0.46, -0.02, -0.02]}>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.62} />
          </mesh>

          {/* Nose */}
          <mesh position={[0, -0.05, 0.46]} rotation={[0.2, 0, 0]}>
            <coneGeometry args={[0.065, 0.18, 8]} />
            <meshStandardMaterial color={skinColor} roughness={0.55} />
          </mesh>

          {/* Eyebrows */}
          <mesh position={[-0.16, 0.14, 0.42]} rotation={[0, 0, 0.06]}>
            <boxGeometry args={[0.15, 0.032, 0.04]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
          <mesh position={[0.16, 0.14, 0.42]} rotation={[0, 0, -0.06]}>
            <boxGeometry args={[0.15, 0.032, 0.04]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>

          {/* === LEFT EYE (Independent Cursor Tracking + Blink) === */}
          <group position={[-0.16, 0.05, 0.4]}>
            <group ref={leftEyeRef}>
              {/* Sclera */}
              <mesh>
                <sphereGeometry args={[0.068, 16, 16]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.15} />
              </mesh>
              {/* Iris */}
              <mesh position={[0, 0, 0.055]}>
                <sphereGeometry args={[0.034, 14, 14]} />
                <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={0.45} roughness={0.2} />
              </mesh>
              {/* Pupil */}
              <mesh position={[0, 0, 0.072]}>
                <sphereGeometry args={[0.018, 12, 12]} />
                <meshBasicMaterial color="#05070c" />
              </mesh>
            </group>
            {/* Eyelid */}
            <mesh ref={leftLidRef} position={[0, 0.045, 0.025]} scale={[1, 0.08, 1]}>
              <boxGeometry args={[0.15, 0.13, 0.11]} />
              <meshStandardMaterial color={skinColor} roughness={0.6} />
            </mesh>
          </group>

          {/* === RIGHT EYE (Independent Cursor Tracking + Blink) === */}
          <group position={[0.16, 0.05, 0.4]}>
            <group ref={rightEyeRef}>
              <mesh>
                <sphereGeometry args={[0.068, 16, 16]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.15} />
              </mesh>
              <mesh position={[0, 0, 0.055]}>
                <sphereGeometry args={[0.034, 14, 14]} />
                <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={0.45} roughness={0.2} />
              </mesh>
              <mesh position={[0, 0, 0.072]}>
                <sphereGeometry args={[0.018, 12, 12]} />
                <meshBasicMaterial color="#05070c" />
              </mesh>
            </group>
            <mesh ref={rightLidRef} position={[0, 0.045, 0.025]} scale={[1, 0.08, 1]}>
              <boxGeometry args={[0.15, 0.13, 0.11]} />
              <meshStandardMaterial color={skinColor} roughness={0.6} />
            </mesh>
          </group>
        </group>

        {/* Subtle cyber halo ring behind bust */}
        <mesh ref={haloRef} position={[0, 0.52, -0.7]}>
          <torusGeometry args={[1.38, 0.018, 14, 72]} />
          <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={1.1} />
        </mesh>
      </group>

      <Sparkles
        count={36}
        scale={[7, 5, 7]}
        size={1.8}
        speed={0.3}
        color={accentHex}
        opacity={0.5}
      />

      <ContactShadows
        position={[1.15, -1.75, 0]}
        opacity={isDark ? 0.42 : 0.22}
        scale={7}
        blur={2.4}
        far={4}
      />
    </>
  );
};

export const InteractivePortrait3D: React.FC<InteractivePortrait3DProps> = ({
  theme,
  accentRgb,
  photoUrl,
}) => {
  const accentHex = useMemo(() => rgbStringToHex(accentRgb), [accentRgb]);
  const pointerRef = useGlobalPointer();

  return (
    <div className="canvas-backdrop" aria-hidden="true">
      <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 0.35, 4.3], fov: 38 }} gl={{ antialias: true, alpha: true }}>
        {photoUrl ? (
          <PhotoPortrait25D
            photoUrl={photoUrl}
            accentHex={accentHex}
            pointerRef={pointerRef}
          />
        ) : (
          <StylizedAnalystBust
            theme={theme}
            accentHex={accentHex}
            pointerRef={pointerRef}
          />
        )}
      </Canvas>
    </div>
  );
};
