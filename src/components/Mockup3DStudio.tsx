import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Film,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import {
  MOCKUP_3D_FINISHES,
  MOCKUP_3D_MODELS,
  MOCKUP_3D_THEMES,
  buildMockup3DGroup,
  createContactShadowTexture,
  disposeObject3D,
  type Mockup3DFinishId,
  type Mockup3DModelId,
  type Mockup3DThemeId,
} from "../lib/mockup3dEngine";

interface Mockup3DStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

type CameraPresetId = "hero" | "front" | "closeup";

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { label: "Góc 3/4", pos: [2.75, 2.05, 4.15], target: [0, 1.35, 0] },
  front: { label: "Chính diện", pos: [0, 1.48, 4.65], target: [0, 1.35, 0] },
  closeup: { label: "Cận cảnh", pos: [0.65, 1.62, 2.95], target: [0, 1.4, 0] },
};

// Module-level reusable math helpers (zero GC inside render loop)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function Mockup3DStudio({ logo, activeBrandName }: Mockup3DStudioProps) {
  const [model, setModel] = useState<Mockup3DModelId>("coffee-cup");
  const [theme, setTheme] = useState<Mockup3DThemeId>("studio-light");
  const [finish, setFinish] = useState<Mockup3DFinishId>("brand");
  const [autoSpin, setAutoSpin] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [recording, setRecording] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);

  // Refs to live Three.js objects so React state never tears down WebGL
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const productAnchorRef = useRef<THREE.Group | null>(null);
  const productGroupRef = useRef<THREE.Group | null>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);

  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const recordingRef = useRef(false);
  const camTransitionRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({ active: false, pos: [2.75, 2.05, 4.15], target: [0, 1.35, 0] });

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 300);

    const scene = new THREE.Scene();
    const initialTheme = MOCKUP_3D_THEMES[0];
    scene.background = new THREE.Color(initialTheme.bgHex);
    scene.fog = new THREE.FogExp2(initialTheme.fogHex, 0.042);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    camera.position.set(...CAMERA_PRESETS.hero.pos);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    rendererRef.current = renderer;

    // Mandatory procedural RoomEnvironment for PBR reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    // Balanced 3-point lighting rig (Warm Key + Cool Hemisphere Fill + Rim Backlight)
    const hemiLight = new THREE.HemisphereLight(
      initialTheme.hemiSky,
      initialTheme.hemiGround,
      initialTheme.hemiIntensity
    );
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const keyLight = new THREE.DirectionalLight(initialTheme.keyColor, initialTheme.keyIntensity);
    keyLight.position.set(4.2, 6.4, 4.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);
    keyLightRef.current = keyLight;

    const rimLight = new THREE.DirectionalLight(initialTheme.rimColor, initialTheme.rimIntensity);
    rimLight.position.set(-4.5, 3.8, -3.6);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    // Studio floor + soft contact shadow grounding plane
    const floorMat = new THREE.MeshStandardMaterial({
      color: initialTheme.floorHex,
      roughness: 0.85,
      metalness: 0.05,
    });
    floorMatRef.current = floorMat;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.002;
    scene.add(contactShadow);

    // Anchor group for active product
    const anchor = new THREE.Group();
    scene.add(anchor);
    productAnchorRef.current = anchor;

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.1;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();
    controlsRef.current = controls;

    // Cancel camera preset damping when user manually interacts
    const onControlStart = () => {
      camTransitionRef.current.active = false;
    };
    controls.addEventListener("start", onControlStart);

    // ResizeObserver for crisp layout transitions
    const ro = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 160);
      const h = Math.max(container.clientHeight, 160);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Paced animation loop (software WebGL safe with afterDraw!)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Turntable auto-rotation (faster smooth 360° spin during WebM recording)
      if (productAnchorRef.current) {
        if (recordingRef.current) {
          productAnchorRef.current.rotation.y += ((Math.PI * 2) / 4.0) * dt;
        } else if (autoSpinRef.current && !isSoftwareGl) {
          productAnchorRef.current.rotation.y += 0.48 * dt;
        }
      }

      // Smooth exponential camera preset transition
      if (camTransitionRef.current.active) {
        _targetPos.set(...camTransitionRef.current.pos);
        _targetLook.set(...camTransitionRef.current.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6, dt);
        if (
          camera.position.distanceTo(_targetPos) < 0.02 &&
          controls.target.distanceTo(_targetLook) < 0.02
        ) {
          camTransitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener("start", onControlStart);
      controls.dispose();
      if (productGroupRef.current) {
        disposeObject3D(productGroupRef.current);
      }
      shadowTex.dispose();
      envRT.dispose();
      floor.geometry.dispose();
      floorMat.dispose();
      contactShadow.geometry.dispose();
      (contactShadow.material as THREE.Material).dispose();
      renderer.dispose();
    };
  }, []);

  // Update lighting & environment theme without recreating WebGL context
  useEffect(() => {
    const scene = sceneRef.current;
    const t = MOCKUP_3D_THEMES.find((x) => x.id === theme) ?? MOCKUP_3D_THEMES[0];
    if (!scene) return;
    scene.background = new THREE.Color(t.bgHex);
    scene.fog = new THREE.FogExp2(t.fogHex, 0.042);
    if (floorMatRef.current) floorMatRef.current.color.setHex(t.floorHex);
    if (keyLightRef.current) {
      keyLightRef.current.color.setHex(t.keyColor);
      keyLightRef.current.intensity = t.keyIntensity;
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.setHex(t.hemiSky);
      hemiLightRef.current.groundColor.setHex(t.hemiGround);
      hemiLightRef.current.intensity = t.hemiIntensity;
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.setHex(t.rimColor);
      rimLightRef.current.intensity = t.rimIntensity;
    }
  }, [theme]);

  // Rebuild active 3D composite product when model/finish/theme/logo changes
  useEffect(() => {
    const anchor = productAnchorRef.current;
    const renderer = rendererRef.current;
    if (!anchor || !renderer) return;

    if (productGroupRef.current) {
      anchor.remove(productGroupRef.current);
      disposeObject3D(productGroupRef.current);
      productGroupRef.current = null;
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const built = buildMockup3DGroup(
      {
        model,
        theme,
        finish,
        brandName: activeBrandName || "ROAR COFFEE",
      },
      logo,
      maxAniso
    );
    anchor.add(built);
    productGroupRef.current = built;
  }, [model, finish, theme, logo, activeBrandName]);

  const applyCameraPreset = useCallback((id: CameraPresetId) => {
    const p = CAMERA_PRESETS[id];
    camTransitionRef.current = { active: true, pos: p.pos, target: p.target };
  }, []);

  const handleCapturePng = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `roar-mockup-3d-${model}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setStatusMsg("Đã chụp ảnh Mockup 3D HD (.PNG).");
    }, "image/png");
  }, [model]);

  const handleRecord360Webm = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer || recording) return;
    if (typeof MediaRecorder === "undefined" || !renderer.domElement.captureStream) {
      setStatusMsg("Trình duyệt hiện tại chưa hỗ trợ quay video WebM trực tiếp.");
      return;
    }

    setRecording(true);
    recordingRef.current = true;
    setStatusMsg("Đang quay vòng xoay 360° (4 giây)...");

    if (productAnchorRef.current) {
      productAnchorRef.current.rotation.y = 0;
    }

    const stream = renderer.domElement.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 4_500_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      recordingRef.current = false;
      setRecording(false);
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `roar-mockup-3d-360-${model}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setStatusMsg("Đã xuất video Mockup 3D xoay 360° (.WebM) thành công.");
    };

    recorder.start();
    window.setTimeout(() => {
      if (recorder.state !== "inactive") recorder.stop();
    }, 4000);
  }, [model, recording]);

  return (
    <div className="relative flex-1 min-h-[460px] lg:min-h-0 rounded-2xl overflow-hidden border border-[#E3E6E1] bg-[#141714]">
      {/* Dedicated empty mount container for WebGL Canvas */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Sân khấu Mockup 3D tương tác xoay 360 độ"
      />

      {/* Minimal Top-Left Spec Badge (No backdrop-blur over WebGL, no pulsating dots) */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <div className="px-3 py-1.5 rounded-xl bg-[#141714]/88 text-white border border-white/12 text-xs font-semibold">
          Mockup 3D Tương Tác · Kéo xoay 360° & Cuộn phóng to
        </div>
        {statusMsg && (
          <div className="px-3 py-1.5 rounded-xl bg-[#0D4F09]/95 text-white text-[11px] font-medium border border-white/15">
            {statusMsg}
          </div>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(940px,95%)] flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#141714]/92 text-white/90 hover:text-white text-[11px] font-medium border border-white/15 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? "Thu gọn bảng điều khiển 3D" : "Hiện bảng điều khiển 3D"}</span>
        </button>

        {dockOpen && (
          <div className="w-full rounded-2xl bg-[#141714]/94 text-white border border-white/14 p-3 flex flex-col gap-2.5 shadow-xl">
            {/* Row 1: 4 Models + 4 Finishes */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {MOCKUP_3D_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModel(m.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      model === m.id
                        ? "bg-[#0D4F09] text-white border border-[#4ADE80]/40"
                        : "bg-white/8 text-white/80 hover:bg-white/15 border border-transparent"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-white/60 uppercase tracking-wider">Chất liệu</span>
                {MOCKUP_3D_FINISHES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFinish(f.id)}
                    title={f.label}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      finish === f.id
                        ? "border-[#E5B857] bg-white/14 text-white"
                        : "border-white/12 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/40"
                      style={{ backgroundColor: f.swatch }}
                    />
                    <span className="hidden sm:inline">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Studio Lighting + Camera Presets + Spin + Exports */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-1.5">
                {MOCKUP_3D_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      theme === t.id
                        ? "border-[#E5B857] bg-[#E5B857]/20 text-[#F7DC94]"
                        : "border-white/10 bg-white/5 text-white/70 hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}

                <span className="hidden sm:inline text-white/25">|</span>

                {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => applyCameraPreset(cid)}
                    className="px-2 py-1 rounded-lg text-[11px] text-white/80 hover:text-white bg-white/6 hover:bg-white/14 cursor-pointer"
                  >
                    {CAMERA_PRESETS[cid].label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] bg-white/8 hover:bg-white/16 text-white cursor-pointer"
                >
                  {autoSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{autoSpin ? "Dừng xoay" : "Tự xoay"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (productAnchorRef.current) productAnchorRef.current.rotation.y = 0;
                    applyCameraPreset("hero");
                  }}
                  title="Đặt lại góc nhìn"
                  className="p-1.5 rounded-lg bg-white/8 hover:bg-white/16 text-white/80 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCapturePng}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/14 hover:bg-white/22 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Chụp PNG 3D</span>
                </button>
                <button
                  type="button"
                  disabled={recording}
                  onClick={handleRecord360Webm}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D4F09] hover:bg-[#136B0D] disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>{recording ? "Đang quay 360°..." : "Quay Video 360° (.WebM)"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
