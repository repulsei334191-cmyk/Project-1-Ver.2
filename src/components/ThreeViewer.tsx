import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FileItem, CameraAngle, ModelTransform, MovementSettings } from '../types';
import { Play, RotateCw, RefreshCw, Eye, AlertCircle, Maximize2 } from 'lucide-react';

function extractModelVertices(group: THREE.Group): THREE.Vector3[] {
  const vertices: THREE.Vector3[] = [];
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const geom = mesh.geometry;
      if (geom && geom.attributes.position) {
        const posAttr = geom.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const tempV = new THREE.Vector3();
          tempV.fromBufferAttribute(posAttr, i);
          
          let parent: THREE.Object3D | null = mesh;
          while (parent && parent !== group) {
            tempV.applyMatrix4(parent.matrix);
            parent = parent.parent;
          }
          vertices.push(tempV);
        }
      }
    }
  });
  return vertices;
}

interface TriangleData {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  area: number;
}

function extractModelTriangles(group: THREE.Group): TriangleData[] {
  const triangles: TriangleData[] = [];
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const geom = mesh.geometry;
      if (geom && geom.attributes.position) {
        const posAttr = geom.attributes.position;
        const indexAttr = geom.index;
        
        const matrix = new THREE.Matrix4();
        let parent: THREE.Object3D | null = mesh;
        while (parent && parent !== group) {
          matrix.premultiply(parent.matrix);
          parent = parent.parent;
        }

        const getVertex = (idx: number): THREE.Vector3 => {
          const v = new THREE.Vector3().fromBufferAttribute(posAttr, idx);
          v.applyMatrix4(matrix);
          return v;
        };

        if (indexAttr) {
          const count = indexAttr.count;
          for (let i = 0; i < count; i += 3) {
            if (i + 2 >= count) break;
            const a = getVertex(indexAttr.getX(i));
            const b = getVertex(indexAttr.getX(i + 1));
            const c = getVertex(indexAttr.getX(i + 2));
            
            const tempAB = new THREE.Vector3().subVectors(b, a);
            const tempAC = new THREE.Vector3().subVectors(c, a);
            const cross = new THREE.Vector3().crossVectors(tempAB, tempAC);
            const area = cross.length() * 0.5;

            triangles.push({ a, b, c, area });
          }
        } else {
          const count = posAttr.count;
          for (let i = 0; i < count; i += 3) {
            if (i + 2 >= count) break;
            const a = getVertex(i);
            const b = getVertex(i + 1);
            const c = getVertex(i + 2);

            const tempAB = new THREE.Vector3().subVectors(b, a);
            const tempAC = new THREE.Vector3().subVectors(c, a);
            const cross = new THREE.Vector3().crossVectors(tempAB, tempAC);
            const area = cross.length() * 0.5;

            triangles.push({ a, b, c, area });
          }
        }
      }
    }
  });
  return triangles;
}

interface GradientStop {
  id: string;
  position: number; // 0 to 100
  color: string;
  opacity?: number; // 0 to 100
}

function hash1d(p: number): number {
  const x = Math.sin(p) * 43758.5453123;
  return x - Math.floor(x);
}

function getNoiseVal(t: number, index: number, accumulatedTime: number, resolution: number): number {
  let h = (index * 15973349 + Math.floor(t * resolution) * 38125441 + Math.floor(accumulatedTime * 1000) * 1610612741) | 0;
  h = Math.imul(h ^ (h >>> 15), h | 1);
  h ^= h + Math.imul(h ^ (h >>> 7), h | 61);
  return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
}

function getGradientColorAndOpacity(tColor: number, stops: GradientStop[]): { color: THREE.Color, opacity: number } {
  const color = new THREE.Color();
  if (!stops || stops.length === 0) {
    return { color: color.setHex(0xffffff), opacity: 1.0 };
  }
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  
  const t = Math.min(Math.max(tColor, 0), 1) * 100; // 0 to 100
  const getOp = (s: GradientStop) => s.opacity !== undefined ? s.opacity / 100 : 1.0;

  if (t <= sorted[0].position) {
    return {
      color: color.copy(new THREE.Color(sorted[0].color)),
      opacity: getOp(sorted[0])
    };
  }
  if (t >= sorted[sorted.length - 1].position) {
    return {
      color: color.copy(new THREE.Color(sorted[sorted.length - 1].color)),
      opacity: getOp(sorted[sorted.length - 1])
    };
  }
  
  for (let i = 0; i < sorted.length - 1; i++) {
    const sA = sorted[i];
    const sB = sorted[i + 1];
    if (t >= sA.position && t <= sB.position) {
      const range = sB.position - sA.position;
      const ratio = range === 0 ? 0 : (t - sA.position) / range;
      const colorA = new THREE.Color(sA.color);
      const colorB = new THREE.Color(sB.color);
      color.copy(colorA).lerp(colorB, ratio);
      const opA = getOp(sA);
      const opB = getOp(sB);
      const opacity = opA + (opB - opA) * ratio;
      return { color, opacity };
    }
  }
  return { color: color.setHex(0xffffff), opacity: 1.0 };
}

function getGradientColor(tColor: number, stops: GradientStop[]): THREE.Color {
  return getGradientColorAndOpacity(tColor, stops).color;
}

function createGradientTexture(stops: GradientStop[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1;
  const ctx = canvas.getContext('2d')!;
  
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  sorted.forEach((stop) => {
    const pos = stop.position / 100;
    const op = stop.opacity !== undefined ? stop.opacity / 100 : 1.0;
    const color = new THREE.Color(stop.color);
    grad.addColorStop(pos, `rgba(${Math.floor(color.r * 255)}, ${Math.floor(color.g * 255)}, ${Math.floor(color.b * 255)}, ${op})`);
  });
  
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 1);
  
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

interface ThreeViewerProps {
  files: FileItem[];
  selectedFileId: string;
  transformsMap: Record<string, ModelTransform>;
  movementMap: Record<string, MovementSettings>;
  showShaded: boolean;
  showWireframe: boolean;
  showVertices: boolean;
  cameraAngle: CameraAngle;
  onCameraAngleChange: (angle: CameraAngle) => void;
  onSelectFileId?: (id: string) => void;
  pointCloudEnabled: boolean;
  pointCloudCount: number;
  pointCloudSize: number;
  pointCloudGradientStops: GradientStop[];
  showGrid: boolean;
  noiseEnabled: boolean;
  noiseResolution: number;
  noiseOpacity: number;
  noisePaused: boolean;
  noiseFps: number;
  dispersalEnabled: boolean;
  dispersalRadius: number;
  dispersalHeight: number;
  paused?: boolean;
  onFpsUpdate?: (fps: number) => void;
  gaussianBlurEnabled?: boolean;
  gaussianBlurStrength?: number;
  baseGlowEnabled?: boolean;
  baseGlowIntensity?: number;
  baseGlowSize?: number;
  diffractionPetals?: number;
  diffractionGlow?: number;
  diffractionScale?: number;
  blurEnabled?: boolean;
  blurType?: 'gaussian' | 'box' | 'catmull-rom';
  filterSize?: number;
  filterScaleX?: number;
  filterScaleY?: number;
  sampleStep?: number;
  kernelRotation?: number;
  edgeHandling?: 'hold' | 'repeat' | 'mirror' | 'zero';
  ditheringEnabled?: boolean;
  blurPasses?: number;
  globalRotateEnabled?: boolean;
}

export default function ThreeViewer({
  files,
  selectedFileId,
  transformsMap,
  movementMap,
  showShaded,
  showWireframe,
  showVertices,
  cameraAngle,
  onCameraAngleChange,
  onSelectFileId,
  pointCloudEnabled,
  pointCloudCount,
  pointCloudSize,
  pointCloudGradientStops,
  showGrid,
  noiseEnabled,
  noiseResolution,
  noiseOpacity,
  noisePaused,
  noiseFps,
  dispersalEnabled,
  dispersalRadius,
  dispersalHeight,
  paused,
  onFpsUpdate,
  gaussianBlurEnabled,
  gaussianBlurStrength,
  baseGlowEnabled = true,
  baseGlowIntensity = 1.0,
  baseGlowSize = 0.0,
  diffractionPetals = 6,
  diffractionGlow = 0.4,
  diffractionScale = 1.0,
  blurEnabled = false,
  blurType = 'gaussian',
  filterSize = 7,
  filterScaleX = 1.0,
  filterScaleY = 1.0,
  sampleStep = 1.0,
  kernelRotation = 0.0,
  edgeHandling = 'hold',
  ditheringEnabled = false,
  blurPasses = 1,
  globalRotateEnabled = true,
}: ThreeViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Real-time FPS states & refs
  const [fps, setFps] = useState<number>(0);
  const fpsFrameCountRef = useRef<number>(0);
  const fpsLastTimeRef = useRef<number>(performance.now());
  const lastCameraPosRef = useRef<THREE.Vector3 | null>(null);
  const lastCameraRotRef = useRef<THREE.Euler | null>(null);
  const isAnyFrameDynamicInIntervalRef = useRef<boolean>(false);

  const onSelectFileIdRef = useRef(onSelectFileId);
  useEffect(() => {
    onSelectFileIdRef.current = onSelectFileId;
  }, [onSelectFileId]);

  const onFpsUpdateRef = useRef(onFpsUpdate);
  useEffect(() => {
    onFpsUpdateRef.current = onFpsUpdate;
  }, [onFpsUpdate]);

  // References to Three.js core system
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const orthoFrustumSizeRef = useRef<number>(10);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);

  const renderTarget1Ref = useRef<THREE.WebGLRenderTarget | null>(null);
  const renderTarget2Ref = useRef<THREE.WebGLRenderTarget | null>(null);
  const postSceneRef = useRef<THREE.Scene | null>(null);
  const postCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const postMaterialRef = useRef<THREE.ShaderMaterial | null>(null);

  // Keep all materials and meshes indexed to retrieve and update easily
  const originalMaterialsRef = useRef<Map<THREE.Object3D, THREE.Material | THREE.Material[]>>(new Map());

  // Record struct for loaded models
  interface LoadedModelRecord {
    fileId: string;
    outerGroup: THREE.Group;
    autoRotateGroup: THREE.Group;
    localAxesHelper: THREE.AxesHelper;
    wireframeLines: THREE.LineSegments[];
    vertexPoints: THREE.Points[];
    originalVertices?: THREE.Vector3[];
    originalTriangles?: TriangleData[];
    customPointCloud?: THREE.Points;
    gradientTexture?: THREE.CanvasTexture;
    minY?: number;
    maxY?: number;
  }
  const loadedModelsMapRef = useRef<Map<string, LoadedModelRecord>>(new Map());

  // Track each model's last self-rotation state to reset when changed or deactivated
  const lastAutoRotateStateRef = useRef<Map<string, { enabled: boolean; axis: 'x' | 'y' | 'z' }>>(new Map());

  // Track each model's LFO phase angle to ensure smooth continuous transition during frequency tuning
  const lfoPhaseMapRef = useRef<Map<string, number>>(new Map());

  // Refs for rendering logic without stale react states
  const filesRef = useRef(files);
  const transformsRef = useRef(transformsMap);
  const movementRef = useRef(movementMap);
  const selectedIdRef = useRef(selectedFileId);

  const pointCloudEnabledRef = useRef(pointCloudEnabled);
  const pointCloudCountRef = useRef(pointCloudCount);
  const pointCloudSizeRef = useRef(pointCloudSize);
  const pointCloudGradientStopsRef = useRef(pointCloudGradientStops);
  const showGridRef = useRef(showGrid);
  const noiseEnabledRef = useRef(noiseEnabled);
  const noiseResolutionRef = useRef(noiseResolution);
  const noiseOpacityRef = useRef(noiseOpacity);
  const noisePausedRef = useRef(noisePaused);
  const noiseFpsRef = useRef(noiseFps);
  const dispersalEnabledRef = useRef(dispersalEnabled);
  const dispersalRadiusRef = useRef(dispersalRadius);
  const dispersalHeightRef = useRef(dispersalHeight);
  const pausedRef = useRef(paused || false);
  const globalRotateEnabledRef = useRef(globalRotateEnabled);

  useEffect(() => {
    globalRotateEnabledRef.current = globalRotateEnabled;
  }, [globalRotateEnabled]);

   const gaussianBlurEnabledRef = useRef(gaussianBlurEnabled ?? false);
  const gaussianBlurStrengthRef = useRef(gaussianBlurStrength ?? 0.15);
  const forceNoiseUpdateRef = useRef<boolean>(true);
  const lastNoiseUpdateSecRef = useRef<number>(0);
  const accumulatedNoiseTimeRef = useRef<number>(0);
  const lastNoiseTimeRef = useRef<number>(performance.now() / 1000);

  useEffect(() => {
    pausedRef.current = paused || false;
  }, [paused]);

  useEffect(() => {
    dispersalEnabledRef.current = dispersalEnabled;
  }, [dispersalEnabled]);

  useEffect(() => {
    dispersalRadiusRef.current = dispersalRadius;
  }, [dispersalRadius]);

  useEffect(() => {
    dispersalHeightRef.current = dispersalHeight;
  }, [dispersalHeight]);

  useEffect(() => {
    gaussianBlurEnabledRef.current = gaussianBlurEnabled ?? false;
  }, [gaussianBlurEnabled]);

  useEffect(() => {
    gaussianBlurStrengthRef.current = gaussianBlurStrength ?? 0.15;
  }, [gaussianBlurStrength]);

  const blurEnabledRef = useRef(blurEnabled);
  const blurTypeRef = useRef(blurType);
  const filterSizeRef = useRef(filterSize);
  const filterScaleXRef = useRef(filterScaleX);
  const filterScaleYRef = useRef(filterScaleY);
  const sampleStepRef = useRef(sampleStep);
  const kernelRotationRef = useRef(kernelRotation);
  const edgeHandlingRef = useRef(edgeHandling);
  const ditheringEnabledRef = useRef(ditheringEnabled);
  const blurPassesRef = useRef(blurPasses);

  useEffect(() => { blurEnabledRef.current = blurEnabled; }, [blurEnabled]);
  useEffect(() => { blurTypeRef.current = blurType; }, [blurType]);
  useEffect(() => { filterSizeRef.current = filterSize; }, [filterSize]);
  useEffect(() => { filterScaleXRef.current = filterScaleX; }, [filterScaleX]);
  useEffect(() => { filterScaleYRef.current = filterScaleY; }, [filterScaleY]);
  useEffect(() => { sampleStepRef.current = sampleStep; }, [sampleStep]);
  useEffect(() => { kernelRotationRef.current = kernelRotation; }, [kernelRotation]);
  useEffect(() => { edgeHandlingRef.current = edgeHandling; }, [edgeHandling]);
  useEffect(() => { ditheringEnabledRef.current = ditheringEnabled; }, [ditheringEnabled]);
  useEffect(() => { blurPassesRef.current = blurPasses; }, [blurPasses]);

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  useEffect(() => {
    transformsRef.current = transformsMap;
  }, [transformsMap]);

  useEffect(() => {
    movementRef.current = movementMap;
  }, [movementMap]);

  useEffect(() => {
    selectedIdRef.current = selectedFileId;
  }, [selectedFileId]);

  useEffect(() => { pointCloudEnabledRef.current = pointCloudEnabled; forceNoiseUpdateRef.current = true; }, [pointCloudEnabled]);
  useEffect(() => { pointCloudCountRef.current = pointCloudCount; forceNoiseUpdateRef.current = true; }, [pointCloudCount]);
  useEffect(() => { pointCloudSizeRef.current = pointCloudSize; forceNoiseUpdateRef.current = true; }, [pointCloudSize]);
  useEffect(() => { pointCloudGradientStopsRef.current = pointCloudGradientStops; forceNoiseUpdateRef.current = true; }, [pointCloudGradientStops]);
  useEffect(() => { showGridRef.current = showGrid; }, [showGrid]);
  useEffect(() => { noiseEnabledRef.current = noiseEnabled; forceNoiseUpdateRef.current = true; }, [noiseEnabled]);
  useEffect(() => { noiseResolutionRef.current = noiseResolution; forceNoiseUpdateRef.current = true; }, [noiseResolution]);
  useEffect(() => { noiseOpacityRef.current = noiseOpacity; forceNoiseUpdateRef.current = true; }, [noiseOpacity]);
  useEffect(() => { noisePausedRef.current = noisePaused; forceNoiseUpdateRef.current = true; }, [noisePaused]);
  useEffect(() => { noiseFpsRef.current = noiseFps; forceNoiseUpdateRef.current = true; }, [noiseFps]);

  const applyCameraAngle = useCallback(() => {
    const persCamera = cameraRef.current;
    const orthoCamera = orthoCameraRef.current;
    const controls = controlsRef.current;
    if (!persCamera || !orthoCamera || !controls) return;

    let targetGroup: THREE.Group | null = null;
    const currentSelectedId = selectedIdRef.current;
    if (currentSelectedId) {
      const record = loadedModelsMapRef.current.get(currentSelectedId);
      if (record) targetGroup = record.outerGroup;
    }

    const box = new THREE.Box3();
    if (targetGroup) {
      box.setFromObject(targetGroup);
    } else if (loadedModelsMapRef.current.size > 0) {
      loadedModelsMapRef.current.forEach((model) => {
        box.expandByObject(model.outerGroup);
      });
    } else {
      box.setFromCenterAndSize(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 10, 10));
    }

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 10;
    const distance = Math.max(maxDim * 1.8, 12);

    controls.enableDamping = false;

    if (cameraAngle === 'perspective') {
      controls.object = persCamera;
      controls.enableRotate = true;
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      };
      persCamera.up.set(0, 1, 0);
      persCamera.position.set(center.x + distance * 0.7, center.y + distance * 0.6, center.z + distance);
      controls.target.copy(center);
      persCamera.updateProjectionMatrix();
    } else {
      controls.object = orthoCamera;
      controls.enableRotate = false;
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      };

      if (cameraAngle === 'front') {
        orthoCamera.up.set(0, 1, 0);
        orthoCamera.position.set(center.x, center.y, center.z + distance);
      } else if (cameraAngle === 'side') {
        orthoCamera.up.set(0, 1, 0);
        orthoCamera.position.set(center.x + distance, center.y, center.z);
      } else if (cameraAngle === 'top') {
        orthoCamera.up.set(0, 0, -1);
        orthoCamera.position.set(center.x, center.y + distance, center.z);
      }
      controls.target.copy(center);
      orthoCamera.updateProjectionMatrix();
    }

    controls.update();
    setTimeout(() => {
      if (controlsRef.current) {
        controlsRef.current.enableDamping = true;
        controlsRef.current.update();
      }
    }, 50);
  }, [cameraAngle]);

  // Initial setup of Three.js Scene and Renderer
  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    rendererRef.current = renderer;

    // Initialize post-processing render targets and shaders
    const rtParams = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    };
    const renderTarget1 = new THREE.WebGLRenderTarget(width, height, rtParams);
    const renderTarget2 = new THREE.WebGLRenderTarget(width, height, rtParams);
    renderTarget1Ref.current = renderTarget1;
    renderTarget2Ref.current = renderTarget2;

    const postScene = new THREE.Scene();
    postSceneRef.current = postScene;

    const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    postCameraRef.current = postCamera;

    const postMaterial = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uDirection;
        uniform int uBlurType;
        uniform int uFilterSize;
        uniform vec2 uFilterScale;
        uniform float uSampleStep;
        uniform int uEdgeHandling;
        uniform float uDitheringEnabled;
        uniform vec2 uResolution;

        varying vec2 vUv;

        float rand(vec2 co) {
            return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
        }

        float catmullRom(float x) {
            x = abs(x);
            if (x < 1.0) return 0.5 * (2.0 - 3.0*x*x + x*x*x);
            if (x < 2.0) return 0.5 * (4.0 - 8.0*x + 5.0*x*x - x*x*x);
            return 0.0;
        }

        vec4 sampleTexture(sampler2D tex, vec2 uv, int mode) {
            if (mode == 3) { // Zero
                if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
                    return vec4(0.0);
                }
                return texture2D(tex, uv);
            } else if (mode == 1) { // Repeat
                return texture2D(tex, fract(uv));
            } else if (mode == 2) { // Mirror
                vec2 m = abs(mod(uv - 1.0, 2.0) - 1.0);
                return texture2D(tex, m);
            } else { // Hold
                return texture2D(tex, clamp(uv, 0.0, 1.0));
            }
        }

        void main() {
            vec2 textelSize = 1.0 / uResolution;
            vec2 blurVec = uDirection * uSampleStep * textelSize;
            if (uDirection.x != 0.0 || uDirection.y != 0.0) {
                float scale = (abs(uDirection.x) > abs(uDirection.y)) ? uFilterScale.x : uFilterScale.y;
                blurVec *= scale;
            }

            vec4 sum = vec4(0.0);
            float totalWeight = 0.0;
            
            int halfSize = uFilterSize / 2;
            if (halfSize < 1) halfSize = 1;

            float centerWeight = 1.0;
            if (uBlurType == 0) { // Gaussian
                centerWeight = 1.0;
            } else if (uBlurType == 2) { // Catmull-Rom
                centerWeight = catmullRom(0.0);
            }
            sum += sampleTexture(tDiffuse, vUv, uEdgeHandling) * centerWeight;
            totalWeight += centerWeight;

            float sigma = float(halfSize) * 0.5;
            if (sigma <= 0.0) sigma = 0.5;

            for (int i = 1; i <= 32; i++) {
                if (i > halfSize) break;
                
                float weight = 1.0;
                float normDist = float(i) / float(halfSize);

                if (uBlurType == 0) { // Gaussian
                    weight = exp(- (float(i) * float(i)) / (2.0 * sigma * sigma));
                } else if (uBlurType == 1) { // Box
                    weight = 1.0;
                } else if (uBlurType == 2) { // Catmull-Rom
                    weight = catmullRom(normDist * 2.0);
                }

                vec2 offset = blurVec * float(i);
                
                sum += sampleTexture(tDiffuse, vUv + offset, uEdgeHandling) * weight;
                sum += sampleTexture(tDiffuse, vUv - offset, uEdgeHandling) * weight;
                totalWeight += weight * 2.0;
            }

            vec4 finalColor = sum / totalWeight;

            if (uDitheringEnabled > 0.5) {
                float noise = (rand(vUv) - 0.5) * (1.0 / 255.0);
                finalColor.rgb += vec3(noise);
            }

            gl_FragColor = finalColor;
        }
      `,
      uniforms: {
        tDiffuse: { value: null },
        uDirection: { value: new THREE.Vector2(1, 0) },
        uBlurType: { value: 0 },
        uFilterSize: { value: 7 },
        uFilterScale: { value: new THREE.Vector2(1.0, 1.0) },
        uSampleStep: { value: 1.0 },
        uEdgeHandling: { value: 0 },
        uDitheringEnabled: { value: 0.0 },
        uResolution: { value: new THREE.Vector2(width, height) },
      }
    });
    postMaterialRef.current = postMaterial;

    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
    postScene.add(postQuad);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000); // Pure black space
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 8000);
    camera.position.set(0, 5, 25);
    cameraRef.current = camera;

    const aspect = width / height;
    const frustumSize = 30;
    const orthoCamera = new THREE.OrthographicCamera(
      -frustumSize * aspect / 2,
      frustumSize * aspect / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      8000
    );
    orthoCameraRef.current = orthoCamera;

    // Grid System
    const gridHelper = new THREE.GridHelper(160, 80, 0x3b82f6, 0x2d2d31);
    gridHelper.position.y = -4;
    gridHelper.visible = showGrid;
    scene.add(gridHelper);
    gridHelperRef.current = gridHelper;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.85);
    dirLight1.position.set(40, 80, 50);
    dirLight1.castShadow = true;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.3);
    dirLight2.position.set(-40, 40, -40);
    scene.add(dirLight2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.rotateSpeed = 0.5;
    controls.panSpeed = 0.5;
    controls.zoomSpeed = 0.55;
    controls.maxDistance = 2000;
    controls.minDistance = 1.0;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    // Click Raycaster Picker trigger
    const canvas = canvasRef.current;
    const downPos = { x: 0, y: 0, time: 0 };
    
    const handlePointerDown = (e: PointerEvent) => {
      downPos.x = e.clientX;
      downPos.y = e.clientY;
      downPos.time = Date.now();
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dx = e.clientX - downPos.x;
      const dy = e.clientY - downPos.y;
      const dt = Date.now() - downPos.time;

      if (Math.sqrt(dx * dx + dy * dy) < 4 && dt < 250) {
        if (!canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        const raycaster = new THREE.Raycaster();
        raycaster.params.Points.threshold = 0.25; // Good size for clicking particles
        const activeCamera = controlsRef.current ? controlsRef.current.object : cameraRef.current;
        if (!activeCamera) return;

        raycaster.setFromCamera(new THREE.Vector2(x, y), activeCamera);

        const intersectableObjects: THREE.Object3D[] = [];
        loadedModelsMapRef.current.forEach((model) => {
          if (pointCloudEnabledRef.current && model.customPointCloud) {
            intersectableObjects.push(model.customPointCloud);
          } else {
            intersectableObjects.push(model.outerGroup);
          }
        });

        const intersects = raycaster.intersectObjects(intersectableObjects, true);

        if (intersects.length > 0) {
          let detectedFileId: string | null = null;
          for (let i = 0; i < intersects.length; i++) {
            let currentObj: THREE.Object3D | null = intersects[i].object;
            while (currentObj) {
              let foundId: string | null = null;
              loadedModelsMapRef.current.forEach((model, fileId) => {
                if (model.outerGroup === currentObj || model.customPointCloud === currentObj) {
                  foundId = fileId;
                }
              });
              if (foundId) {
                detectedFileId = foundId;
                break;
              }
              currentObj = currentObj.parent;
            }
            if (detectedFileId) break;
          }

          if (detectedFileId) {
            onSelectFileIdRef.current?.(detectedFileId);
          } else {
            onSelectFileIdRef.current?.('');
          }
        } else {
          onSelectFileIdRef.current?.('');
        }
      }
    };

    if (canvas) {
      canvas.addEventListener('pointerdown', handlePointerDown);
      canvas.addEventListener('pointerup', handlePointerUp);
    }

    // Animation Tick loop
    let animationFrameId: number;
    let lastTime = Date.now();
    let lastRenderTime = performance.now();

    const tick = () => {
      if (pausedRef.current) {
        animationFrameId = requestAnimationFrame(tick);
        return;
      }

      const nowMs = performance.now();
      const elapsedSinceLastRender = nowMs - lastRenderTime;
      if (elapsedSinceLastRender < 1000 / 120) {
        animationFrameId = requestAnimationFrame(tick);
        return;
      }
      lastRenderTime = nowMs;

      const now = Date.now();
      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      // Real-time Dynamic Frame Detection
      const hasRotation = Array.from(loadedModelsMapRef.current.keys()).some(fileId => movementRef.current[fileId]?.autoRotateEnabled);
      const hasLFO = Array.from(loadedModelsMapRef.current.keys()).some(fileId => movementRef.current[fileId]?.lfoEnabled);
      const hasNoise = pointCloudEnabledRef.current && noiseEnabledRef.current && !noisePausedRef.current;
      
      let hasDispersalAnimating = false;
      loadedModelsMapRef.current.forEach((model) => {
        if (model.customPointCloud && model.customPointCloud.geometry.userData) {
          const progress = model.customPointCloud.geometry.userData.dispersalProgress || 0.0;
          const target = dispersalEnabledRef.current ? 1.0 : 0.0;
          if (Math.abs(progress - target) > 0.001) {
            hasDispersalAnimating = true;
          }
        }
      });

      const cp = cameraRef.current?.position;
      const cr = cameraRef.current?.rotation;
      let cameraMoved = false;
      if (cp && cr) {
        if (lastCameraPosRef.current && lastCameraRotRef.current) {
          const posDist = cp.distanceToSquared(lastCameraPosRef.current);
          const rotDist = Math.abs(cr.x - lastCameraRotRef.current.x) + 
                          Math.abs(cr.y - lastCameraRotRef.current.y) + 
                          Math.abs(cr.z - lastCameraRotRef.current.z);
          if (posDist > 1e-6 || rotDist > 1e-5) {
            cameraMoved = true;
          }
        }
        if (!lastCameraPosRef.current) lastCameraPosRef.current = new THREE.Vector3();
        if (!lastCameraRotRef.current) lastCameraRotRef.current = new THREE.Euler();
        lastCameraPosRef.current.copy(cp);
        lastCameraRotRef.current.copy(cr);
      }
      
      const isCurrentFrameDynamic = loadedModelsMapRef.current.size > 0 && (hasRotation || hasNoise || hasLFO || cameraMoved || hasDispersalAnimating);
      if (isCurrentFrameDynamic) {
        isAnyFrameDynamicInIntervalRef.current = true;
      }

      // Real-time FPS Calculation Throttled to 1s
      fpsFrameCountRef.current++;
      const fpsNow = performance.now();
      const elapsed = fpsNow - fpsLastTimeRef.current;
      if (elapsed >= 1000) {
        let calculatedFps = 0;
        if (isAnyFrameDynamicInIntervalRef.current) {
          calculatedFps = Math.round((fpsFrameCountRef.current * 1000) / elapsed);
        }
        setFps(calculatedFps);
        onFpsUpdateRef.current?.(calculatedFps);
        
        // Reset interval stats
        fpsFrameCountRef.current = 0;
        fpsLastTimeRef.current = fpsNow;
        isAnyFrameDynamicInIntervalRef.current = false;
      }

      if (controlsRef.current) {
        controlsRef.current.update();
      }

      // Elapsed time for float mechanical vibrations
      const time = now * 0.001;

      // Noise time and FPS calculations
      const currentTime = performance.now() / 1000;
      const deltaTime = currentTime - lastNoiseTimeRef.current;
      lastNoiseTimeRef.current = currentTime;

      const fpsVal = noiseFpsRef.current !== undefined ? noiseFpsRef.current : 30;
      let shouldUpdateNoise = false;

      if (forceNoiseUpdateRef.current) {
        shouldUpdateNoise = true;
        lastNoiseUpdateSecRef.current = 0;
      } else if (fpsVal > 0) {
        const frameDuration = 1.0 / fpsVal;
        lastNoiseUpdateSecRef.current += deltaTime;
        if (lastNoiseUpdateSecRef.current >= frameDuration) {
          shouldUpdateNoise = true;
          lastNoiseUpdateSecRef.current = lastNoiseUpdateSecRef.current % frameDuration;
        }
      }

      if (shouldUpdateNoise && !noisePausedRef.current) {
        accumulatedNoiseTimeRef.current += 0.15;
      }

      // Animate each active loaded model
      loadedModelsMapRef.current.forEach((model, fileId) => {
        // Dynamic Point Cloud Size Scaling (so it scales with camera zoom in orthographic views)
        if (pointCloudEnabledRef.current && model.customPointCloud) {
          const mat = model.customPointCloud.material as THREE.PointsMaterial;
          if (mat) {
            const activeCamera = controlsRef.current?.object;
            const isOrtho = activeCamera instanceof THREE.OrthographicCamera;
            const zoomFactor = isOrtho ? (activeCamera.zoom || 1.0) : 1.0;
            const targetSize = pointCloudSizeRef.current * zoomFactor;
            if (mat.size !== targetSize) {
              mat.size = targetSize;
            }
          }
        }

        const moveSet = movementRef.current[fileId] || {
          autoRotateEnabled: false,
          autoRotateAxis: 'y',
          autoRotateSpeed: 0.25,
          showCoordinateSystem: false,
        };

        const trans = transformsRef.current[fileId] || {
          scale: 1.0,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
        };

        // Determine if rotation settings changed to reset to base local axis alignment
        const lastState = lastAutoRotateStateRef.current.get(fileId);
        const currentEnabled = moveSet.autoRotateEnabled;
        const currentAxis = moveSet.autoRotateAxis as 'x' | 'y' | 'z';

        if (lastState) {
          const axisChanged = lastState.axis !== currentAxis;
          const enabledChanged = lastState.enabled !== currentEnabled;

          if (axisChanged || (enabledChanged && currentEnabled) || !currentEnabled) {
            model.autoRotateGroup.rotation.set(0, 0, 0);
          }
        } else {
          if (!currentEnabled) {
            model.autoRotateGroup.rotation.set(0, 0, 0);
          }
        }
        lastAutoRotateStateRef.current.set(fileId, { enabled: currentEnabled, axis: currentAxis });

        // 1. Self-rotation processing (Reduced base rate to half of original 0.012 -> 0.006, frame-rate independent via delta)
        if (moveSet.autoRotateEnabled) {
          const speedFactor = 0.36 * moveSet.autoRotateSpeed * delta;
          const axis = moveSet.autoRotateAxis;
          if (axis === 'x') {
            model.autoRotateGroup.rotateX(speedFactor);
          } else if (axis === 'y') {
            model.autoRotateGroup.rotateY(speedFactor);
          } else if (axis === 'z') {
            model.autoRotateGroup.rotateZ(speedFactor);
          }
        }

        // Position alignment & LFO Oscillation
        let lfoOffset = 0;
        if (moveSet.lfoEnabled) {
          const lfoFreq = moveSet.lfoFrequency ?? 1.0;
          const lfoAmp = moveSet.lfoAmplitude ?? 0.5;

          let phase = lfoPhaseMapRef.current.get(fileId) ?? 0;
          phase += delta * lfoFreq * Math.PI * 2.0;
          phase = phase % (Math.PI * 2.0);
          lfoPhaseMapRef.current.set(fileId, phase);

          lfoOffset = Math.sin(phase) * lfoAmp;
          model.outerGroup.position.y = trans.position.y + lfoOffset;
        } else {
          model.outerGroup.position.y = trans.position.y;
        }

        // Particle Dispersal Position Interpolation
        if (pointCloudEnabledRef.current && model.customPointCloud) {
          const geom = model.customPointCloud.geometry;
          const posAttr = geom.attributes.position;
          
          if (posAttr && geom.userData && geom.userData.originalPositions && geom.userData.dispersalData) {
            const originalPos = geom.userData.originalPositions;
            const dispersalData = geom.userData.dispersalData;
            
            let progress = geom.userData.dispersalProgress || 0.0;
            const targetProgress = dispersalEnabledRef.current ? 1.0 : 0.0;
            
            let progressChanged = false;
            if (Math.abs(progress - targetProgress) > 0.001) {
              progress += (targetProgress - progress) * 0.08;
              geom.userData.dispersalProgress = progress;
              progressChanged = true;
            } else if (progress !== targetProgress) {
              progress = targetProgress;
              geom.userData.dispersalProgress = progress;
              progressChanged = true;
            }

            // We should always update positions if progress > 0 (or progressChanged is true, or if it is currently dispersed)
            // This is because radius or height might be updated in real-time, requiring positions to be recalculated.
            if (progress > 0.0 || progressChanged) {
              const posArr = posAttr.array as Float32Array;
              const rad = dispersalRadiusRef.current;
              const h = dispersalHeightRef.current;
              
              // To make the dispersal cylinder centered exactly on the ground grid (0, -4.0, 0)
              // regardless of any position offsets/auto-rotations on the outerGroup/modelGroup,
              // we calculate the target cylinder positions in absolute World Space and
              // transform them into the local space of model.customPointCloud.
              const worldToLocal = new THREE.Matrix4();
              model.customPointCloud.updateMatrixWorld(true);
              worldToLocal.copy(model.customPointCloud.matrixWorld).invert();
              
              const targetWorldPos = new THREE.Vector3();
              const targetLocalPos = new THREE.Vector3();
              
              for (let i = 0; i < posAttr.count; i++) {
                const origX = originalPos[i * 3];
                const origY = originalPos[i * 3 + 1];
                const origZ = originalPos[i * 3 + 2];
                
                const data = dispersalData[i];
                if (data) {
                  // World coordinates centered on ground grid (0, -4.0, 0)
                  const targetX = data.radiusRatio * rad * Math.cos(data.angle);
                  const targetY = -4.0 + (data.heightRatio - 0.5) * h + lfoOffset;
                  const targetZ = data.radiusRatio * rad * Math.sin(data.angle);
                  
                  targetWorldPos.set(targetX, targetY, targetZ);
                  targetLocalPos.copy(targetWorldPos).applyMatrix4(worldToLocal);
                  
                  posArr[i * 3]     = origX * (1.0 - progress) + targetLocalPos.x * progress;
                  posArr[i * 3 + 1] = origY * (1.0 - progress) + targetLocalPos.y * progress;
                  posArr[i * 3 + 2] = origZ * (1.0 - progress) + targetLocalPos.z * progress;
                }
              }
              posAttr.needsUpdate = true;
              geom.computeBoundingBox();
              geom.computeBoundingSphere();
            } else if (progress === 0.0 && progressChanged) {
              // Exact reset to original positions
              const posArr = posAttr.array as Float32Array;
              for (let i = 0; i < posAttr.count; i++) {
                posArr[i * 3]     = originalPos[i * 3];
                posArr[i * 3 + 1] = originalPos[i * 3 + 1];
                posArr[i * 3 + 2] = originalPos[i * 3 + 2];
              }
              posAttr.needsUpdate = true;
              geom.computeBoundingBox();
              geom.computeBoundingSphere();
            }
          }
        }

        // 3. Dynamic noise and real-time vertex transparency calculations on GPU via uniform updates
        if (pointCloudEnabledRef.current && model.customPointCloud) {
          const mat = model.customPointCloud.material as THREE.PointsMaterial;
          if (mat && mat.userData && mat.userData.uniforms) {
            mat.userData.uniforms.uAccumulatedNoiseTime.value = accumulatedNoiseTimeRef.current;
            mat.userData.uniforms.uNoiseEnabled.value = (noiseEnabledRef.current && !noisePausedRef.current) ? 1.0 : 0.0;
            mat.userData.uniforms.uNoiseResolution.value = noiseResolutionRef.current;
            mat.userData.uniforms.uNoiseOpacity.value = noiseOpacityRef.current;
            mat.userData.uniforms.uMinY.value = model.minY !== undefined ? model.minY : -4.0;
            mat.userData.uniforms.uMaxY.value = model.maxY !== undefined ? model.maxY : 12.0;
          }
        }
      });

      // Clear the forced update flag after processing models
      if (forceNoiseUpdateRef.current) {
        forceNoiseUpdateRef.current = false;
      }

      if (rendererRef.current && sceneRef.current && controlsRef.current) {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = controlsRef.current.object;

        if (blurEnabledRef.current && renderTarget1Ref.current && renderTarget2Ref.current && postSceneRef.current && postCameraRef.current && postMaterialRef.current) {
          const rt1 = renderTarget1Ref.current;
          const rt2 = renderTarget2Ref.current;
          const postScene = postSceneRef.current;
          const postCam = postCameraRef.current;
          const postMat = postMaterialRef.current;

          // 1. Render normal scene to rt1
          renderer.setRenderTarget(rt1);
          renderer.render(scene, camera);

          // 2. Set up uniforms
          let typeVal = 0;
          if (blurTypeRef.current === 'box') typeVal = 1;
          else if (blurTypeRef.current === 'catmull-rom') typeVal = 2;

          let edgeVal = 0;
          if (edgeHandlingRef.current === 'repeat') edgeVal = 1;
          else if (edgeHandlingRef.current === 'mirror') edgeVal = 2;
          else if (edgeHandlingRef.current === 'zero') edgeVal = 3;

          postMat.uniforms.uBlurType.value = typeVal;
          postMat.uniforms.uFilterSize.value = filterSizeRef.current;
          postMat.uniforms.uFilterScale.value.set(filterScaleXRef.current, filterScaleYRef.current);
          postMat.uniforms.uSampleStep.value = sampleStepRef.current;
          postMat.uniforms.uEdgeHandling.value = edgeVal;
          postMat.uniforms.uDitheringEnabled.value = ditheringEnabledRef.current ? 1.0 : 0.0;

          const rad = (kernelRotationRef.current * Math.PI) / 180.0;
          const passes = Math.max(1, Math.min(8, blurPassesRef.current));

          let currentSource = rt1;
          let currentDest = rt2;

          for (let pIdx = 0; pIdx < passes; pIdx++) {
            // Horizontal Pass along rotated X
            postMat.uniforms.tDiffuse.value = currentSource.texture;
            postMat.uniforms.uDirection.value.set(Math.cos(rad), Math.sin(rad));
            renderer.setRenderTarget(currentDest);
            renderer.render(postScene, postCam);

            // Swap Source/Dest
            let temp = currentSource;
            currentSource = currentDest;
            currentDest = temp;

            // Vertical Pass along rotated Y
            postMat.uniforms.tDiffuse.value = currentSource.texture;
            postMat.uniforms.uDirection.value.set(-Math.sin(rad), Math.cos(rad));
            
            // If it's the last pass and we are doing the vertical blur, render to screen!
            if (pIdx === passes - 1) {
              renderer.setRenderTarget(null);
              renderer.render(postScene, postCam);
            } else {
              renderer.setRenderTarget(currentDest);
              renderer.render(postScene, postCam);
              
              // Swap Source/Dest again for next multi-pass iteration
              temp = currentSource;
              currentSource = currentDest;
              currentDest = temp;
            }
          }
        } else {
          // Normal rendering directly to screen
          renderer.setRenderTarget(null);
          renderer.render(scene, camera);
        }
      }
      animationFrameId = requestAnimationFrame(tick);
    };

    tick();

    // Resize container observer
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width: w, height: h } = entries[0].contentRect;
      requestAnimationFrame(() => {
        if (rendererRef.current) {
          rendererRef.current.setSize(w, h);
        }
        if (renderTarget1Ref.current) renderTarget1Ref.current.setSize(w, h);
        if (renderTarget2Ref.current) renderTarget2Ref.current.setSize(w, h);
        if (postMaterialRef.current) {
          postMaterialRef.current.uniforms.uResolution.value.set(w, h);
        }
        const currentAspect = w / h;
        if (cameraRef.current) {
          cameraRef.current.aspect = currentAspect;
          cameraRef.current.updateProjectionMatrix();
        }
        if (orthoCameraRef.current) {
          const currentFrustum = orthoFrustumSizeRef.current;
          orthoCameraRef.current.left = -currentFrustum * currentAspect / 2;
          orthoCameraRef.current.right = currentFrustum * currentAspect / 2;
          orthoCameraRef.current.top = currentFrustum / 2;
          orthoCameraRef.current.bottom = -currentFrustum / 2;
          orthoCameraRef.current.updateProjectionMatrix();
        }
      });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      if (canvas) {
        canvas.removeEventListener('pointerdown', handlePointerDown);
        canvas.removeEventListener('pointerup', handlePointerUp);
      }
      renderer.dispose();
      if (renderTarget1) renderTarget1.dispose();
      if (renderTarget2) renderTarget2.dispose();
      if (postMaterial) postMaterial.dispose();
    };
  }, []);

  // Keyboard shortcut F for centering perspective viewport on target mesh
  const focusOnModelRef = useRef<() => void>(() => {});
  focusOnModelRef.current = () => {
    const persCamera = cameraRef.current;
    const orthoCamera = orthoCameraRef.current;
    const controls = controlsRef.current;
    if (!persCamera || !orthoCamera || !controls) return;

    let targetGroup: THREE.Group | null = null;
    if (selectedFileId) {
      const activeRecord = loadedModelsMapRef.current.get(selectedFileId);
      if (activeRecord) {
        targetGroup = activeRecord.outerGroup;
      }
    }

    const box = new THREE.Box3();
    if (targetGroup) {
      box.setFromObject(targetGroup);
    } else if (loadedModelsMapRef.current.size > 0) {
      // frame everything in scene
      loadedModelsMapRef.current.forEach((model) => {
        box.expandByObject(model.outerGroup);
      });
    } else {
      box.setFromCenterAndSize(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 10, 10));
    }

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 10;

    const activeCamera = controls.object;
    const direction = new THREE.Vector3();
    activeCamera.getWorldDirection(direction);

    // Frame zoom factor calculation
    let cameraZ = Math.abs(maxDim / 2 / Math.tan((persCamera.fov * Math.PI) / 360));
    cameraZ *= 1.8;

    controls.target.copy(center);
    activeCamera.position.copy(center).addScaledVector(direction, -cameraZ);

    if (activeCamera === orthoCamera) {
      const aspect = containerRef.current ? containerRef.current.clientWidth / containerRef.current.clientHeight : 1.0;
      const currentFrustum = Math.max(maxDim * 2.2, 4);
      orthoFrustumSizeRef.current = currentFrustum;
      orthoCamera.left = -currentFrustum * aspect / 2;
      orthoCamera.right = currentFrustum * aspect / 2;
      orthoCamera.top = currentFrustum / 2;
      orthoCamera.bottom = -currentFrustum / 2;
      orthoCamera.updateProjectionMatrix();
    } else {
      persCamera.updateProjectionMatrix();
    }
    controls.update();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        focusOnModelRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Listen to Alt key to allow panning with Left Mouse Button drag (Maya-style)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        e.preventDefault();
        if (controlsRef.current) {
          controlsRef.current.mouseButtons.LEFT = THREE.MOUSE.PAN;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        if (controlsRef.current) {
          controlsRef.current.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
        }
      }
    };

    const handleBlur = () => {
      if (controlsRef.current) {
        controlsRef.current.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Sync materials, selections and transform maps in scene
  const applyAllTransformsAndVisualStyles = () => {
    loadedModelsMapRef.current.forEach((model, fileId) => {
      const fileIdx = files.findIndex((f) => f.id === fileId);
      const defaultX = fileIdx >= 0 ? -25 + (fileIdx * 45) : 0;
      const defaultScale = fileId === 'lucky-coin-frog' ? 0.35 : 0.45;
      const defaultRotation = fileId === 'lucky-coin-frog' ? { x: 100, y: 0, z: 0 } : { x: 0, y: 0, z: 0 };

      const trans = transformsMap[fileId] || {
        scale: defaultScale,
        position: { x: defaultX, y: 0, z: 0 },
        rotation: defaultRotation,
      };

      const moveSet = movementMap[fileId] || {
        autoRotateEnabled: false,
        autoRotateAxis: 'y',
        autoRotateSpeed: 0.25,
        showCoordinateSystem: false,
      };

      // 1. Position handling
      model.outerGroup.position.x = trans.position.x;
      model.outerGroup.position.y = trans.position.y;
      model.outerGroup.position.z = trans.position.z;

      // 2. Scale
      model.outerGroup.scale.set(trans.scale, trans.scale, trans.scale);

      // 3. Rotation
      const rotX = THREE.MathUtils.degToRad(trans.rotation?.x || 0);
      const rotY = THREE.MathUtils.degToRad(trans.rotation?.y || 0);
      const rotZ = THREE.MathUtils.degToRad(trans.rotation?.z || 0);
      model.outerGroup.rotation.set(rotX, rotY, rotZ);

      // 4. Coordinates custom local axes representation
      model.localAxesHelper.visible = moveSet.showCoordinateSystem;

      // 5. Material shading or hiding meshes
      model.outerGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          if (pointCloudEnabled) {
            mesh.visible = false;
          } else {
            mesh.visible = true;
            if (showShaded) {
              mesh.material = new THREE.MeshStandardMaterial({
                color: 0x3a3a3d, // graphite cool gray
                roughness: 0.6,
                metalness: 0.2,
                side: THREE.DoubleSide,
              });
            } else {
              mesh.material = new THREE.MeshBasicMaterial({
                color: 0x000000,
                transparent: true,
                opacity: 0.0,
                depthWrite: false,
              });
            }
          }
        }
      });

      // 6. Highlight Selection Outline / Wireframes Display
      // "在右侧展示界面显示为相对应的选中对象的轮廓单独呈现荧光天蓝高亮，若在文件夹中进行了多选功能，则默认为没有选中物体"
      // "现在在非选中模式下的模型的线框显示为灰色，需要改回原来的荧光绿。同时，降低非选中对象的线框和顶点的亮度。"
      const isSelected = fileId === selectedFileId;
      model.wireframeLines.forEach((wireframeLine) => {
        if (pointCloudEnabled) {
          wireframeLine.visible = false;
        } else {
          if (isSelected) {
            // Glow select highlighted outline in fluorescent sky blue (0x00d2ff)
            wireframeLine.visible = true;
            if (Array.isArray(wireframeLine.material)) {
              wireframeLine.material.forEach((mat: any) => {
                mat.color.setHex(0x00d2ff);
                mat.opacity = 0.55; // Extremely fine and razor-thin appearance
              });
            } else if (wireframeLine.material) {
              (wireframeLine.material as any).color.setHex(0x00d2ff);
              (wireframeLine.material as any).opacity = 0.55; // Extremely fine and razor-thin appearance
            }
          } else {
            // Standard wireframe display obeying the general setting
            wireframeLine.visible = showWireframe;
            if (Array.isArray(wireframeLine.material)) {
              wireframeLine.material.forEach((mat: any) => {
                mat.color.setHex(0x00ff00); // 荧光绿
                mat.opacity = 0.12; // Lower brightness for non-selections
              });
            } else if (wireframeLine.material) {
              (wireframeLine.material as any).color.setHex(0x00ff00); // 荧光绿
              (wireframeLine.material as any).opacity = 0.12; // Lower brightness for non-selections
            }
          }
        }
      });

      // 7. Vertices Display
      model.vertexPoints.forEach((points) => {
        if (pointCloudEnabled) {
          points.visible = false;
        } else {
          points.visible = showVertices;
          // Apply dimming logic for non-selected vertices
          const targetOpacity = isSelected ? 0.9 : 0.15; // 默认 selected is 0.9, non-selected is dimmed to 0.15
          if (points.material) {
            (points.material as any).opacity = targetOpacity;
          }
        }
      });

      // 8. Point Cloud Management
      if (pointCloudEnabled) {
        let needsRebuild = !model.customPointCloud;
        if (model.customPointCloud) {
          const currentCount = model.customPointCloud.geometry.attributes.position.count;
          if (currentCount !== pointCloudCount) {
            needsRebuild = true;
          }
        }

        if (needsRebuild) {
          if (model.customPointCloud) {
            model.autoRotateGroup.remove(model.customPointCloud);
            model.customPointCloud.geometry.dispose();
            if (Array.isArray(model.customPointCloud.material)) {
              model.customPointCloud.material.forEach((m) => m.dispose());
            } else {
              model.customPointCloud.material.dispose();
            }
            model.customPointCloud = undefined;
          }

          const geom = new THREE.BufferGeometry();
          const posArray = new Float32Array(pointCloudCount * 3);
          const colArray = new Float32Array(pointCloudCount * 3);
          const alphaArray = new Float32Array(pointCloudCount);

          const tris = model.originalTriangles || [];
          let computedMinY = -1;
          let computedMaxY = 1;

          if (tris.length > 0) {
            // 1. Calculate Y bound sizes of original triangles to map gradient colors properly
            let minY = Infinity, maxY = -Infinity;
            tris.forEach((tri) => {
              const yVals = [tri.a.y, tri.b.y, tri.c.y];
              yVals.forEach((y) => {
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              });
            });
            if (minY === maxY) { minY = -1; maxY = 1; }
            computedMinY = minY;
            computedMaxY = maxY;

            // 2. Compute cumulative triangle areas for area-weighted sampling
            const cumulativeAreas: number[] = [];
            let totalArea = 0;
            for (let i = 0; i < tris.length; i++) {
              totalArea += tris[i].area;
              cumulativeAreas.push(totalArea);
            }

            for (let i = 0; i < pointCloudCount; i++) {
              // Pick triangle by random index according to probability density
              const r = Math.random() * totalArea;
              let low = 0;
              let high = tris.length - 1;
              let index = 0;
              while (low <= high) {
                const mid = (low + high) >> 1;
                if (cumulativeAreas[mid] >= r) {
                  index = mid;
                  high = mid - 1;
                } else {
                  low = mid + 1;
                }
              }
              const tri = tris[index];

              // Uniform barycentric point sampler
              const r1 = Math.random();
              const r2 = Math.random();
              const sqrtR1 = Math.sqrt(r1);
              const x = (1 - sqrtR1) * tri.a.x + (sqrtR1 * (1 - r2)) * tri.b.x + (sqrtR1 * r2) * tri.c.x;
              const y = (1 - sqrtR1) * tri.a.y + (sqrtR1 * (1 - r2)) * tri.b.y + (sqrtR1 * r2) * tri.c.y;
              const z = (1 - sqrtR1) * tri.a.z + (sqrtR1 * (1 - r2)) * tri.b.z + (sqrtR1 * r2) * tri.c.z;

              posArray[i * 3] = x;
              posArray[i * 3 + 1] = y;
              posArray[i * 3 + 2] = z;

              const tColor = (y - minY) / (maxY - minY);
              const { color: c, opacity: op } = getGradientColorAndOpacity(tColor, pointCloudGradientStops);
              colArray[i * 3] = c.r;
              colArray[i * 3 + 1] = c.g;
              colArray[i * 3 + 2] = c.b;
              alphaArray[i] = op;
            }
          } else {
            // Fallback to basic vertices placement if model contains no faces
            const verts = model.originalVertices || [];
            let minY = Infinity, maxY = -Infinity;
            verts.forEach((v) => {
              if (v.y < minY) minY = v.y;
              if (v.y > maxY) maxY = v.y;
            });
            if (minY === maxY) { minY = -1; maxY = 1; }
            computedMinY = minY;
            computedMaxY = maxY;

            for (let i = 0; i < pointCloudCount; i++) {
              let x = 0, y = 0, z = 0;
              if (verts.length > 0) {
                const idx = i % verts.length;
                x = verts[idx].x;
                y = verts[idx].y;
                z = verts[idx].z;
              }
              posArray[i * 3] = x;
              posArray[i * 3 + 1] = y;
              posArray[i * 3 + 2] = z;

              const tColor = (y - minY) / (maxY - minY);
              const { color: c, opacity: op } = getGradientColorAndOpacity(tColor, pointCloudGradientStops);
              colArray[i * 3] = c.r;
              colArray[i * 3 + 1] = c.g;
              colArray[i * 3 + 2] = c.b;
              alphaArray[i] = op;
            }
          }

          model.minY = computedMinY;
          model.maxY = computedMaxY;

          const originalPositions = new Float32Array(posArray);
          const dispersalData = [];
          for (let i = 0; i < pointCloudCount; i++) {
            dispersalData.push({
              radiusRatio: Math.sqrt(Math.random()),
              angle: Math.random() * Math.PI * 2,
              heightRatio: Math.random()
            });
          }
          geom.userData = {
            originalPositions,
            dispersalData,
            dispersalProgress: 0.0
          };

          const gradientTexture = createGradientTexture(pointCloudGradientStops);
          model.gradientTexture = gradientTexture;

          const indexArray = new Float32Array(pointCloudCount);
          for (let i = 0; i < pointCloudCount; i++) {
            indexArray[i] = i;
          }

          geom.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
          geom.setAttribute('color', new THREE.BufferAttribute(colArray, 3));
          geom.setAttribute('alpha', new THREE.BufferAttribute(alphaArray, 1));
          geom.setAttribute('aIndex', new THREE.BufferAttribute(indexArray, 1));

          const customUniforms = {
            uMinY: { value: computedMinY },
            uMaxY: { value: computedMaxY },
            uGradientTex: { value: gradientTexture },
            uNoiseEnabled: { value: noiseEnabled ? 1.0 : 0.0 },
            uNoiseResolution: { value: noiseResolution },
            uNoiseOpacity: { value: noiseOpacity },
            uAccumulatedNoiseTime: { value: accumulatedNoiseTimeRef.current },
            uGaussianBlurEnabled: { value: gaussianBlurEnabled ? 1.0 : 0.0 },
            uGaussianBlurStrength: { value: gaussianBlurStrength ?? 0.15 },
            uBaseGlowEnabled: { value: baseGlowEnabled ? 1.0 : 0.0 },
            uBaseGlowIntensity: { value: baseGlowIntensity ?? 1.0 },
            uBaseGlowSize: { value: baseGlowSize ?? 0.0 },
            uDiffractionPetals: { value: diffractionPetals ?? 6 },
            uDiffractionGlow: { value: diffractionGlow ?? 0.4 },
            uDiffractionScale: { value: diffractionScale ?? 1.0 }
          };

          const mat = new THREE.PointsMaterial({
            size: pointCloudSize,
            vertexColors: true,
            transparent: true,
            opacity: isSelected ? 1.0 : 0.45,
            sizeAttenuation: true,
            depthWrite: false,
            blending: baseGlowEnabled ? THREE.AdditiveBlending : THREE.NormalBlending,
          });

          mat.userData.uniforms = customUniforms;

          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uMinY = customUniforms.uMinY;
            shader.uniforms.uMaxY = customUniforms.uMaxY;
            shader.uniforms.uGradientTex = customUniforms.uGradientTex;
            shader.uniforms.uNoiseEnabled = customUniforms.uNoiseEnabled;
            shader.uniforms.uNoiseResolution = customUniforms.uNoiseResolution;
            shader.uniforms.uNoiseOpacity = customUniforms.uNoiseOpacity;
            shader.uniforms.uAccumulatedNoiseTime = customUniforms.uAccumulatedNoiseTime;

            shader.uniforms.uGaussianBlurEnabled = customUniforms.uGaussianBlurEnabled;
            shader.uniforms.uGaussianBlurStrength = customUniforms.uGaussianBlurStrength;
            shader.uniforms.uBaseGlowEnabled = customUniforms.uBaseGlowEnabled;
            shader.uniforms.uBaseGlowIntensity = customUniforms.uBaseGlowIntensity;
            shader.uniforms.uBaseGlowSize = customUniforms.uBaseGlowSize;
            shader.uniforms.uDiffractionPetals = customUniforms.uDiffractionPetals;
            shader.uniforms.uDiffractionGlow = customUniforms.uDiffractionGlow;
            shader.uniforms.uDiffractionScale = customUniforms.uDiffractionScale;

            shader.vertexShader = 
              'uniform float uGaussianBlurEnabled;\n' +
              'uniform float uGaussianBlurStrength;\n' +
              'uniform float uBaseGlowEnabled;\n' +
              'uniform float uBaseGlowSize;\n' +
              'attribute float alpha;\n' +
              'attribute float aIndex;\n' +
              'varying float vAlpha;\n' +
              'varying float vTColor;\n' +
              'varying float vIndex;\n' +
              'uniform float uMinY;\n' +
              'uniform float uMaxY;\n' +
              shader.vertexShader.replace(
                'void main() {',
                'void main() {\n' +
                '  vAlpha = alpha;\n' +
                '  vTColor = (position.y - uMinY) / (uMaxY - uMinY);\n' +
                '  vIndex = aIndex;\n'
              );

            shader.vertexShader = shader.vertexShader.replace(
              /#include <fog_vertex>/g,
              '#include <fog_vertex>\n' +
              '  if (uBaseGlowEnabled > 0.5) {\n' +
              '    if (uGaussianBlurEnabled > 0.5) {\n' +
              '      gl_PointSize *= (1.0 + uGaussianBlurStrength * 8.0);\n' +
              '    } else {\n' +
              '      gl_PointSize *= (1.0 + uBaseGlowSize * 2.0);\n' +
              '    }\n' +
              '  }'
            );

            shader.fragmentShader = 
              'uniform float uGaussianBlurEnabled;\n' +
              'uniform float uGaussianBlurStrength;\n' +
              'uniform float uBaseGlowEnabled;\n' +
              'uniform float uBaseGlowIntensity;\n' +
              'uniform float uBaseGlowSize;\n' +
              'uniform float uDiffractionPetals;\n' +
              'uniform float uDiffractionGlow;\n' +
              'uniform float uDiffractionScale;\n' +
              'varying float vAlpha;\n' +
              'varying float vTColor;\n' +
              'varying float vIndex;\n' +
              'uniform float uNoiseEnabled;\n' +
              'uniform float uNoiseResolution;\n' +
              'uniform float uNoiseOpacity;\n' +
              'uniform float uAccumulatedNoiseTime;\n' +
              'uniform sampler2D uGradientTex;\n' +
              'float getNoiseVal(float index, float t, float accumulatedTime, float resolution) {\n' +
              '  float val = index * 0.15973349 + floor(t * resolution) * 38.125441 + floor(accumulatedTime * 1000.0) * 16.10612741;\n' +
              '  return fract(sin(val) * 43758.5453123);\n' +
              '}\n' +
              shader.fragmentShader.replace(
                '#include <color_fragment>',
                ''
              ).replace(
                'vec4 diffuseColor = vec4( diffuse, opacity );',
                'vec2 p = gl_PointCoord - vec2(0.5);\n' +
                'float d = length(p);\n' +
                'float masterMask = smoothstep(0.5, 0.38, d);\n' +
                'vec4 gradSample = texture2D(uGradientTex, vec2(vTColor, 0.5));\n' +
                'vec3 baseColor = gradSample.rgb;\n' +
                'float baseOpacity = gradSample.a;\n' +
                'float noiseVal = 0.0;\n' +
                'float finalNoiseOp = 0.0;\n' +
                'if (uNoiseEnabled > 0.5) {\n' +
                '  noiseVal = getNoiseVal(vIndex, vTColor, uAccumulatedNoiseTime, uNoiseResolution);\n' +
                '  float nOp = uNoiseOpacity / 100.0;\n' +
                '  finalNoiseOp = nOp * (1.0 - baseOpacity);\n' +
                '}\n' +
                'vec3 activeColor = baseColor * baseOpacity + vec3(noiseVal) * finalNoiseOp;\n' +
                'float activeAlpha = max(baseOpacity, finalNoiseOp);\n' +
                'vec4 diffuseColor = vec4( activeColor, opacity * activeAlpha );\n' +
                'if (uBaseGlowEnabled > 0.5) {\n' +
                '  if (uGaussianBlurEnabled > 0.5) {\n' +
                '    float scaleFactor = 1.0 / (1.0 + uGaussianBlurStrength * 8.0);\n' +
                '    float baseScale = scaleFactor * uDiffractionScale;\n' +
                '    float core = smoothstep(0.5 * baseScale, 0.42 * baseScale, d);\n' +
                '    float R_offset = 0.55 * baseScale;\n' +
                '    float R_petal = 0.48 * baseScale * (1.0 + uGaussianBlurStrength * 1.5);\n' +
                '    float petals = 0.0;\n' +
                '    int maxPetals = int(clamp(uDiffractionPetals, 3.0, 12.0));\n' +
                '    for (int i = 0; i < 12; i++) {\n' +
                '      if (i >= maxPetals) break;\n' +
                '      float angle = float(i) * 6.2831853 / float(maxPetals);\n' +
                '      vec2 dir = vec2(cos(angle), sin(angle));\n' +
                '      petals += smoothstep(R_petal, R_petal * 0.1, length(p - dir * R_offset));\n' +
                '    }\n' +
                '    petals = (petals / float(maxPetals)) * 0.8 * clamp(uGaussianBlurStrength * 2.5, 0.0, 1.0);\n' +
                '    float sigma = 0.22;\n' +
                '    float glow = exp(-(d * d) / (2.0 * sigma * sigma)) * uDiffractionGlow * clamp(uGaussianBlurStrength * 2.5, 0.0, 1.0);\n' +
                '    float finalIntensity = clamp(core + petals + glow, 0.0, 1.0);\n' +
                '    diffuseColor.a *= finalIntensity * masterMask;\n' +
                '  } else {\n' +
                '    float glowScale = 1.0 + uBaseGlowSize * 2.0;\n' +
                '    float d_core = d * glowScale;\n' +
                '    float core = smoothstep(0.5, 0.42, d_core);\n' +
                '    float sigma = 0.15 + uBaseGlowSize * 0.25;\n' +
                '    float halo = exp(-(d_core * d_core) / (2.0 * sigma * sigma)) * uBaseGlowIntensity * 0.7;\n' +
                '    float finalIntensity = clamp(core + halo, 0.0, 1.0);\n' +
                '    diffuseColor.a *= finalIntensity * masterMask;\n' +
                '  }\n' +
                '} else {\n' +
                '  diffuseColor.a *= smoothstep(0.5, 0.45, d);\n' +
                '}'
              );
          };

          const pointsObj = new THREE.Points(geom, mat);
          model.autoRotateGroup.add(pointsObj);
          model.customPointCloud = pointsObj;
        } else if (model.customPointCloud) {
          const mat = model.customPointCloud.material as THREE.PointsMaterial;
          if (mat) {
            mat.size = pointCloudSize;
            mat.opacity = isSelected ? 1.0 : 0.45; // Dim non-selected point clouds!
            const targetBlending = baseGlowEnabled ? THREE.AdditiveBlending : THREE.NormalBlending;
            if (mat.blending !== targetBlending) {
              mat.blending = targetBlending;
            }
            mat.needsUpdate = true;

            // Generate and assign updated gradient texture on props sync
            if (model.gradientTexture) {
              model.gradientTexture.dispose();
            }
            const gradientTexture = createGradientTexture(pointCloudGradientStops);
            model.gradientTexture = gradientTexture;

            if (mat.userData && mat.userData.uniforms) {
              mat.userData.uniforms.uGaussianBlurEnabled.value = (baseGlowEnabled && gaussianBlurEnabled) ? 1.0 : 0.0;
              mat.userData.uniforms.uGaussianBlurStrength.value = gaussianBlurStrength ?? 0.15;
              mat.userData.uniforms.uBaseGlowEnabled.value = baseGlowEnabled ? 1.0 : 0.0;
              mat.userData.uniforms.uBaseGlowIntensity.value = baseGlowIntensity ?? 1.0;
              mat.userData.uniforms.uBaseGlowSize.value = baseGlowSize ?? 0.0;
              mat.userData.uniforms.uDiffractionPetals.value = diffractionPetals ?? 6;
              mat.userData.uniforms.uDiffractionGlow.value = diffractionGlow ?? 0.4;
              mat.userData.uniforms.uDiffractionScale.value = diffractionScale ?? 1.0;
              mat.userData.uniforms.uGradientTex.value = gradientTexture;
              mat.userData.uniforms.uNoiseEnabled.value = (noiseEnabled && !noisePaused) ? 1.0 : 0.0;
              mat.userData.uniforms.uNoiseResolution.value = noiseResolution;
              mat.userData.uniforms.uNoiseOpacity.value = noiseOpacity;
            }
          }
        }
      } else {
        if (model.customPointCloud) {
          model.autoRotateGroup.remove(model.customPointCloud);
          model.customPointCloud.geometry.dispose();
          if (Array.isArray(model.customPointCloud.material)) {
            model.customPointCloud.material.forEach((m) => m.dispose());
          } else {
            model.customPointCloud.material.dispose();
          }
          model.customPointCloud = undefined;
        }
        if (model.gradientTexture) {
          model.gradientTexture.dispose();
          model.gradientTexture = undefined;
        }
      }
    });
  };

  // Sync files list: load new models and clean up old ones
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const currentFileIds = new Set(files.map((f) => f.id));

    // Clear removed models
    loadedModelsMapRef.current.forEach((model, fileId) => {
      if (!currentFileIds.has(fileId)) {
        scene.remove(model.outerGroup);
        if (model.customPointCloud) {
          model.customPointCloud.geometry.dispose();
          if (Array.isArray(model.customPointCloud.material)) {
            model.customPointCloud.material.forEach((m) => m.dispose());
          } else {
            model.customPointCloud.material.dispose();
          }
        }
        if (model.gradientTexture) {
          model.gradientTexture.dispose();
        }
        loadedModelsMapRef.current.delete(fileId);
      }
    });

    // Populate and load new models dynamically in parallel
    files.forEach((file) => {
      if (loadedModelsMapRef.current.has(file.id)) return;

      setLoading(true);
      setLoadingProgress(0);

      const handleMeshLoadSuccess = (modelGroup: THREE.Group) => {
        const outerGroup = new THREE.Group();
        scene.add(outerGroup);

        // Put modelGroup inside to rotate and bounce properly
        outerGroup.add(modelGroup);
        modelGroup.position.set(0, 0, 0);

        // Compute model bounds size
        const box = new THREE.Box3().setFromObject(outerGroup);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 10;

        // Add Local AxesHelper inside modelGroup (represents local coords)
        const axesHelper = new THREE.AxesHelper(maxDim * 0.7);
        axesHelper.renderOrder = 999;
        if (Array.isArray(axesHelper.material)) {
          axesHelper.material.forEach((mat) => {
            mat.depthWrite = false;
            mat.depthTest = false;
            mat.transparent = true;
            mat.opacity = 0.9;
          });
        } else if (axesHelper.material) {
          axesHelper.material.depthWrite = false;
          axesHelper.material.depthTest = false;
          axesHelper.material.transparent = true;
          axesHelper.material.opacity = 0.9;
        }
        axesHelper.visible = false;
        modelGroup.add(axesHelper);

        const wireframeLines: THREE.LineSegments[] = [];
        const vertexPoints: THREE.Points[] = [];

        outerGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            originalMaterialsRef.current.set(mesh, mesh.material);

            // Wireframe / Contour glow helper
            const wireframeGeom = new THREE.WireframeGeometry(mesh.geometry);
            const wireframeMat = new THREE.LineBasicMaterial({
              color: 0x444446,
              linewidth: 1,
              transparent: true,
              opacity: 0.9,
              depthWrite: true,
            });
            const wireframeLine = new THREE.LineSegments(wireframeGeom, wireframeMat);
            wireframeLine.visible = false;
            mesh.add(wireframeLine);
            wireframeLines.push(wireframeLine);

            // Vertices helper
            const pointsMat = new THREE.PointsMaterial({
              color: 0xdf00ff,
              size: 0.05,
              sizeAttenuation: true,
              transparent: true,
              opacity: 0.9,
            });
            pointsMat.onBeforeCompile = (shader) => {
              shader.fragmentShader = shader.fragmentShader.replace(
                'vec4 diffuseColor = vec4( diffuse, opacity );',
                'vec4 diffuseColor = vec4( diffuse, opacity );\n' +
                'vec2 temp = gl_PointCoord - vec2(0.5);\n' +
                'float dist = length(temp);\n' +
                'if (dist > 0.5) discard;\n' +
                'diffuseColor.a *= smoothstep(0.5, 0.45, dist);\n'
              );
            };
            const points = new THREE.Points(mesh.geometry, pointsMat);
            points.visible = false;
            mesh.add(points);
            vertexPoints.push(points);
          }
        });

        // Register loaded model record
        loadedModelsMapRef.current.set(file.id, {
          fileId: file.id,
          outerGroup,
          autoRotateGroup: modelGroup,
          localAxesHelper: axesHelper,
          wireframeLines,
          vertexPoints,
          originalVertices: extractModelVertices(modelGroup),
          originalTriangles: extractModelTriangles(modelGroup),
        });

        // Perfect framing only on the very first loaded element to setup initial workspace nicely
        if (loadedModelsMapRef.current.size === 1) {
          const currentFrustum = Math.max(maxDim * 2.2, 4);
          orthoFrustumSizeRef.current = currentFrustum;

          const aspect = containerRef.current ? containerRef.current.clientWidth / containerRef.current.clientHeight : 1.0;
          if (orthoCameraRef.current) {
            orthoCameraRef.current.left = -currentFrustum * aspect / 2;
            orthoCameraRef.current.right = currentFrustum * aspect / 2;
            orthoCameraRef.current.top = currentFrustum / 2;
            orthoCameraRef.current.bottom = -currentFrustum / 2;
            orthoCameraRef.current.updateProjectionMatrix();
          }

          // Use the unified camera angle application to avoid inconsistent perspective/orthographic views
          applyCameraAngle();
        }

        applyAllTransformsAndVisualStyles();
        setLoading(false);
      };

      if (file.isDemo) {
        setTimeout(() => {
          try {
            const group = new THREE.Group();
            group.name = file.name;

            if (file.demoType === 'frog') {
              // Chinese high fidelity three-legged wealth frog
              const goldMat = new THREE.MeshStandardMaterial({
                color: 0xc5a059,
                roughness: 0.35,
                metalness: 0.4,
                side: THREE.DoubleSide,
              });
              const coinMat = new THREE.MeshStandardMaterial({
                color: 0xd4af37,
                roughness: 0.3,
                metalness: 0.7,
                side: THREE.DoubleSide,
              });
              const eyesMat = new THREE.MeshStandardMaterial({
                color: 0x111111,
                roughness: 0.1,
                metalness: 0.7,
              });
              const redMat = new THREE.MeshStandardMaterial({
                color: 0xcd1818,
                roughness: 0.2,
                metalness: 0.5,
              });

              const bodyGroup = new THREE.Group();
              group.add(bodyGroup);

              const bodyGeom = new THREE.SphereGeometry(1.2, 32, 24);
              bodyGeom.scale(1.24, 0.85, 1.45);
              const bodyMesh = new THREE.Mesh(bodyGeom, goldMat);
              bodyMesh.position.y = 1.0;
              bodyMesh.castShadow = true;
              bodyMesh.receiveShadow = true;
              bodyGroup.add(bodyMesh);

              const headGeom = new THREE.SphereGeometry(0.7, 24, 18);
              headGeom.scale(1.15, 0.7, 1.05);
              const headMesh = new THREE.Mesh(headGeom, goldMat);
              headMesh.position.set(0, 1.34, 0.75);
              bodyGroup.add(headMesh);

              const eyeGeom = new THREE.SphereGeometry(0.18, 16, 16);
              const rEye = new THREE.Mesh(eyeGeom, eyesMat);
              rEye.position.set(0.48, 1.62, 1.1);
              const lEye = new THREE.Mesh(eyeGeom, eyesMat);
              lEye.position.set(-0.48, 1.62, 1.1);
              bodyGroup.add(rEye);
              bodyGroup.add(lEye);

              const jewelGeom = new THREE.SphereGeometry(0.08, 12, 12);
              jewelGeom.scale(1, 1.4, 1);
              const rJewel = new THREE.Mesh(jewelGeom, redMat);
              rJewel.position.set(0.48, 1.76, 1.15);
              const lJewel = new THREE.Mesh(jewelGeom, redMat);
              lJewel.position.set(-0.48, 1.76, 1.15);
              bodyGroup.add(rJewel);
              bodyGroup.add(lJewel);

              const lipGeom = new THREE.BoxGeometry(0.68, 0.08, 0.44);
              const lip = new THREE.Mesh(lipGeom, goldMat);
              lip.position.set(0, 1.1, 1.35);
              bodyGroup.add(lip);

              const coinGeom = new THREE.CylinderGeometry(0.45, 0.45, 0.024, 24);
              coinGeom.rotateX(Math.PI / 2);
              const coinMesh = new THREE.Mesh(coinGeom, coinMat);
              coinMesh.position.set(0, 1.14, 1.6);
              bodyGroup.add(coinMesh);

              const squareHoleGeom = new THREE.BoxGeometry(0.12, 0.12, 0.04);
              const squareHole = new THREE.Mesh(squareHoleGeom, goldMat);
              squareHole.position.set(0, 1.14, 1.6);
              bodyGroup.add(squareHole);

              const legGeom = new THREE.SphereGeometry(0.44, 16, 16);
              legGeom.scale(1.2, 0.8, 1.0);
              const flLeg = new THREE.Mesh(legGeom, goldMat);
              flLeg.position.set(0.9, 0.45, 1.0);
              const frLeg = new THREE.Mesh(legGeom, goldMat);
              frLeg.position.set(-0.9, 0.45, 1.0);
              const rearLeg = new THREE.Mesh(legGeom, goldMat);
              rearLeg.position.set(0, 0.4, -1.0);
              bodyGroup.add(flLeg);
              bodyGroup.add(frLeg);
              bodyGroup.add(rearLeg);
            } else {
              let geometry;
              if (file.demoType === 'sphere') {
                geometry = new THREE.IcosahedronGeometry(1.5, 4);
              } else {
                geometry = new THREE.TorusKnotGeometry(1.0, 0.35, 120, 16);
              }
              const mat = new THREE.MeshStandardMaterial({
                color: 0x94a3b8,
                roughness: 0.5,
                metalness: 0.1,
              });
              const mesh = new THREE.Mesh(geometry, mat);
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              group.add(mesh);
            }

            handleMeshLoadSuccess(group);
          } catch (err: any) {
            setError(err.message || 'Procedural model generation error');
            setLoading(false);
          }
        }, 150);
      } else {
        // Real loaded user files
        if (file.type === 'glb') {
          const loader = new GLTFLoader();
          loader.load(
            file.url,
            (gltf) => {
              const group = new THREE.Group();
              group.add(gltf.scene);
              handleMeshLoadSuccess(group);
            },
            (xhr) => {
              if (xhr.total > 0) {
                setLoadingProgress(Math.round((xhr.loaded / xhr.total) * 100));
              }
            },
            (err) => {
              console.error(err);
              setError(`Failed to load GLB file "${file.name}".`);
              setLoading(false);
            }
          );
        } else if (file.type === 'fbx') {
          const loader = new FBXLoader();
          loader.load(
            file.url,
            (fbx) => {
              const group = new THREE.Group();
              group.add(fbx);
              handleMeshLoadSuccess(group);
            },
            (xhr) => {
              if (xhr.total > 0) {
                setLoadingProgress(Math.round((xhr.loaded / xhr.total) * 100));
              }
            },
            (err) => {
              console.error(err);
              setError(`Failed to parse FBX file "${file.name}".`);
              setLoading(false);
            }
          );
        }
      }
    });
  }, [files]);

  // Handle dynamically toggling grid visibility without rebuilding models
  useEffect(() => {
    if (gridHelperRef.current) {
      gridHelperRef.current.visible = showGrid;
    }
  }, [showGrid]);

  // Handle re-trigger updates when properties changed
  useEffect(() => {
    applyAllTransformsAndVisualStyles();
  }, [
    transformsMap,
    movementMap,
    selectedFileId,
    showShaded,
    showWireframe,
    showVertices,
    pointCloudEnabled,
    pointCloudCount,
    pointCloudSize,
    pointCloudGradientStops,
    showGrid,
    noiseEnabled,
    noiseResolution,
    noiseOpacity,
    noisePaused,
    gaussianBlurEnabled,
    gaussianBlurStrength,
    baseGlowEnabled,
    baseGlowIntensity,
    baseGlowSize,
    diffractionPetals,
    diffractionGlow,
    diffractionScale
  ]);

  // Handle Camera view preset adjustment
  useEffect(() => {
    applyCameraAngle();
  }, [cameraAngle, applyCameraAngle]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#161618] rounded-xl overflow-hidden border border-[#333] shadow-[0_0_100px_rgba(0,0,0,0.5)]">
      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 bg-[#09090A]/90 backdrop-blur-sm flex flex-col items-center justify-center z-25 text-center px-4">
          <div className="relative w-12 h-12 flex items-center justify-center">
            <RefreshCw className="w-8 h-8 text-blue-500 animate-spin" />
            <span className="absolute text-[9px] font-sans font-semibold text-blue-400">{loadingProgress}%</span>
          </div>
          <p className="mt-3 text-xs font-semibold uppercase text-slate-300 tracking-wider">正在加载3D模型...</p>
          <p className="text-[10px] text-zinc-500 font-sans mt-0.5">多模型流式并行构建中</p>
        </div>
      )}

      {/* Error Overlay */}
      {error && (
        <div className="absolute inset-0 bg-[#09090A]/95 flex flex-col items-center justify-center z-25 text-center px-6">
          <div className="w-10 h-10 rounded-full bg-red-950/30 flex items-center justify-center border border-red-900/30 text-red-400 mb-3">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h4 className="text-xs uppercase font-bold tracking-wider text-slate-300">模型解析失败</h4>
          <p className="text-[11px] text-[#888] mt-1 max-w-sm leading-relaxed">{error}</p>
          <button
            onClick={() => setError(null)}
            className="mt-4 px-3 py-1.5 bg-[#252528] hover:bg-[#2D2D31] text-xs font-sans text-slate-300 rounded border border-[#3A3A3E] transition-all cursor-pointer"
          >
            清除错误
          </button>
        </div>
      )}

      {/* Empty State */}
      {files.length === 0 && !loading && !error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-[#161618] z-20">
          <div className="w-12 h-12 rounded-xl bg-[#1E1E21] border border-[#2D2D31] flex items-center justify-center text-slate-500 mb-4 animate-pulse">
            <Play className="w-6 h-6 text-blue-500 fill-blue-500/10" />
          </div>
          <h3 className="text-xs font-semibold uppercase text-slate-300 tracking-wider">未导入任何模型</h3>
          <p className="text-[11px] text-[#666] mt-2 max-w-xs leading-relaxed font-sans">
            请在左侧文件浏览窗口里点击“导入文件”或直接将电脑上的 .FBX/.GLB 模型拖放到文件浏览器窗口。
          </p>
        </div>
      )}

      {/* Three.js canvas viewport */}
      <div ref={containerRef} className="w-full h-full flex-grow relative overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block cursor-grab active:cursor-grabbing" id="threejs-canvas" />
      </div>

      {/* Reticle / Coordinate Cross representation */}
      <div className="absolute bottom-4 right-4 pointer-events-none opacity-40">
        <div className="w-10 h-10 relative">
          <div className="absolute top-1/2 left-0 w-full h-[1px] bg-red-500/50"></div>
          <div className="absolute top-0 left-1/2 w-[1px] h-full bg-green-500/50"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full border border-blue-400"></div>
        </div>
      </div>
    </div>
  );
}
