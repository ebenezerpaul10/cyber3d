import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const SurrealTransitionShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlur: { value: 0 },
    uChromatic: { value: 0 },
    uPortalGlow: { value: 0 },
    uTime: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uBlur;
    uniform float uChromatic;
    uniform float uPortalGlow;
    uniform float uTime;
    varying vec2 vUv;

    void main() {
      vec2 center = vec2(0.5, 0.5);
      vec2 toCenter = vUv - center;
      float radialDist = length(toCenter);
      vec2 dir = radialDist > 0.0001 ? toCenter / radialDist : vec2(0.0);

      // 7-tap radial dream zoom-blur + chromatic aberration during realm transitions
      vec3 accum = vec3(0.0);
      float totalWeight = 0.0;
      float blurAmount = uBlur * (0.012 + radialDist * 0.036);

      for (int i = -3; i <= 3; i++) {
        float fi = float(i) / 3.0;
        float w = 1.0 - abs(fi) * 0.55;
        vec2 sampleUv = clamp(vUv - dir * fi * blurAmount, 0.001, 0.999);

        vec2 chromaShift = dir * uChromatic * (0.004 + radialDist * 0.012);
        float r = texture2D(tDiffuse, clamp(sampleUv + chromaShift, 0.001, 0.999)).r;
        float g = texture2D(tDiffuse, sampleUv).g;
        float b = texture2D(tDiffuse, clamp(sampleUv - chromaShift, 0.001, 0.999)).b;

        accum += vec3(r, g, b) * w;
        totalWeight += w;
      }

      vec3 col = accum / totalWeight;

      // Subtle atmospheric portal shimmer & soft vignette during transitions
      float shimmer = sin(radialDist * 14.0 - uTime * 4.5) * 0.5 + 0.5;
      vec3 portalTint = mix(vec3(0.86, 0.67, 0.34), vec3(0.22, 0.74, 0.97), shimmer * 0.45);
      col = mix(col, col + portalTint * 0.14, uPortalGlow * smoothstep(0.15, 0.9, radialDist));

      float vig = smoothstep(1.18, 0.42, radialDist);
      col *= mix(1.0, 0.84 + vig * 0.16, 0.45 + uPortalGlow * 0.4);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export const PostProcessingEffects: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  theme: 'light' | 'dark';
}> = ({ scrollRef, theme }) => {
  const { gl, scene, camera, size } = useThree();
  const prevScrollRef = useRef(0);
  const smoothWarpRef = useRef(0);

  const { composer, bloomPass, transitionPass } = useMemo(() => {
    const comp = new EffectComposer(gl);
    const renderPass = new RenderPass(scene, camera);
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.34,
      0.58,
      0.8
    );
    const transition = new ShaderPass(SurrealTransitionShader);
    const outputPass = new OutputPass();

    comp.addPass(renderPass);
    comp.addPass(bloom);
    comp.addPass(transition);
    comp.addPass(outputPass);

    return { composer: comp, bloomPass: bloom, transitionPass: transition };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  useEffect(() => {
    const maxDpr = size.width < 768 ? 1.25 : 1.75;
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    composer.setSize(size.width, size.height);
    bloomPass.resolution.set(size.width, size.height);
  }, [composer, bloomPass, size.width, size.height]);

  useEffect(() => {
    bloomPass.strength = theme === 'dark' ? 0.36 : 0.11;
    bloomPass.threshold = theme === 'dark' ? 0.78 : 0.9;
  }, [bloomPass, theme]);

  useEffect(() => {
    return () => {
      composer.dispose();
    };
  }, [composer]);

  useFrame(({ clock }, delta) => {
    const p = scrollRef.current;
    const deltaP = Math.abs(p - prevScrollRef.current);
    const dp = deltaP > 0.04 ? deltaP / Math.max(delta, 0.016) : 0;
    prevScrollRef.current = p;

    const frac = Math.max(0, p) - Math.floor(Math.max(0, p));
    const edgeDist = Math.min(frac, 1 - frac);
    const portalT = THREE.MathUtils.clamp((edgeDist - 0.07) / 0.43, 0, 1);
    const portalMid = Math.pow(Math.sin(portalT * Math.PI * 0.5), 1.45);
    const velocityWarp = THREE.MathUtils.clamp(Math.max(0, dp - 0.35) * 0.2, 0, 0.72);
    const targetWarp = THREE.MathUtils.clamp(portalMid * 0.85 + velocityWarp * 0.55, 0, 1.1);

    smoothWarpRef.current = THREE.MathUtils.lerp(smoothWarpRef.current, targetWarp, 0.14);
    const w = smoothWarpRef.current < 0.008 ? 0 : smoothWarpRef.current;

    transitionPass.uniforms.uBlur.value = w;
    transitionPass.uniforms.uChromatic.value = w;
    transitionPass.uniforms.uPortalGlow.value = portalMid;
    transitionPass.uniforms.uTime.value = clock.getElapsedTime();

    composer.render();
  }, 1);

  return null;
};
