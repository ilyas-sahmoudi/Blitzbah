import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useCosmetics, type BoardStyle, type PieceStyle } from '../store/shop';
import { parseFen, type BoardProps } from './boardUtils';
import { BASE_RADIUS, pieceGeometries } from './pieces3d';
import './Board3D.css';

const FILES = 'abcdefgh';
const sqName = (f: number, r: number) => FILES[f] + (r + 1);
const sqPos = (s: string) => new THREE.Vector3(FILES.indexOf(s[0]) - 3.5, 0, 3.5 - (Number(s[1]) - 1));

// ---------- Pièces (formes dans pieces3d.ts) ----------
const MAT = {
  w: new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.35, metalness: 0.05 }),
  b: new THREE.MeshStandardMaterial({ color: 0x2a1745, roughness: 0.3, metalness: 0.25 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.25, metalness: 0.9 }),
};

function makePiece(code: string) {
  const color = code[0] as 'w' | 'b';
  const type = code[1];
  const group = new THREE.Group();
  const add = (g: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true;
    group.add(m);
  };
  // un fin filet doré souligne le socle
  pieceGeometries(type).forEach((g) => add(g, MAT[color]));
  add(ringFor(type), MAT.gold);
  group.scale.setScalar(1.15);
  group.userData.code = code;
  return group;
}
const RINGS: Record<string, THREE.BufferGeometry> = {};
const ringFor = (type: string) =>
  (RINGS[type] ??= new THREE.TorusGeometry(BASE_RADIUS[type] - 0.024, 0.009, 8, 48).rotateX(Math.PI / 2).translate(0, 0.068, 0));

// ---------- Plateau ----------
function makeBoard() {
  const board = new THREE.Group();
  const light = new THREE.MeshStandardMaterial({ color: 0xefe4ff, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x8d6bc4, roughness: 0.55 });
  const sqGeo = new THREE.BoxGeometry(1, 0.1, 1);
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    const m = new THREE.Mesh(sqGeo, (f + r) % 2 ? light : dark);
    m.position.set(f - 3.5, -0.05, 3.5 - r);
    m.receiveShadow = true;
    m.userData.square = sqName(f, r);
    board.add(m);
  }
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b1260, roughness: 0.4, metalness: 0.2 });
  board.userData.mats = { light, dark, frameMat };
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 9), frameMat);
  frame.position.y = -0.2;
  frame.receiveShadow = true;
  board.add(frame);
  const rimMat = MAT.gold.clone();
  board.userData.mats.rimMat = rimMat;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(8.12, 0.06, 8.12), rimMat);
  rim.position.y = -0.07;
  board.add(rim);
  return board;
}

// Coordonnées dessinées sur le cadre
function makeLabels() {
  const group = new THREE.Group();
  const mk = (text: string) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 32, 34);
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    m.rotation.x = -Math.PI / 2;
    return m;
  };
  for (let i = 0; i < 8; i++) {
    const f = mk(FILES[i]); f.position.set(i - 3.5, -0.04, 4.25); group.add(f);
    const r = mk(String(i + 1)); r.position.set(-4.25, -0.04, 3.5 - i); group.add(r);
  }
  return group;
}

function applyBoard(board: THREE.Group, b: BoardStyle) {
  const m = board.userData.mats;
  m.light.color.set(b.light);
  m.dark.color.set(b.dark);
  m.frameMat.color.set(b.frame[0]);
  m.rimMat.color.set(b.rim);
}
function applyPieces(p: PieceStyle) {
  (['w', 'b'] as const).forEach((c) => {
    const spec = c === 'w' ? p.w3d : p.b3d;
    const mat = MAT[c];
    mat.color.setHex(spec.color);
    mat.metalness = spec.metal;
    mat.roughness = spec.rough;
    mat.emissive.setHex(spec.emissive ?? 0);
    mat.transparent = spec.opacity !== undefined;
    mat.opacity = spec.opacity ?? 1;
    mat.needsUpdate = true;
  });
}

const HL_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const DOT_GEO = new THREE.CircleGeometry(0.15, 24).rotateX(-Math.PI / 2);
const CAP_GEO = new THREE.RingGeometry(0.38, 0.47, 32).rotateX(-Math.PI / 2);

export default function Board3D({ fen, legal, lastMove, hint, check, flipped, interactive, onMove }: BoardProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const three = useRef<{
    renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
    pieces: THREE.Group; marks: THREE.Group; board: THREE.Group; render: () => void; animate: (ms: number) => void;
    yaw: number; pitch: number; dist: number; setCam: () => void;
  } | null>(null);
  const pieces = useMemo(() => parseFen(fen), [fen]);
  const turn = fen.split(' ')[1];
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const look = useCosmetics();

  // --- mise en place de la scène, une fois ---
  useEffect(() => {
    const mount = mountRef.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    scene.add(new THREE.HemisphereLight(0xd9c8ff, 0x1a0b33, 1.1));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(4, 10, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
    scene.add(sun);
    const rimLight = new THREE.PointLight(0xb06bff, 25, 20);
    rimLight.position.set(-5, 4, -5);
    scene.add(rimLight);

    const board = makeBoard();
    board.add(makeLabels());
    const piecesGroup = new THREE.Group();
    const marks = new THREE.Group();
    scene.add(board, marks, piecesGroup);

    const render = () => renderer.render(scene, camera);
    let animEnd = 0, raf = 0;
    const loop = () => {
      render();
      const now = performance.now();
      piecesGroup.children.forEach((p) => {
        const a = p.userData.anim;
        if (!a) return;
        const t = Math.min(1, (now - a.start) / a.dur);
        const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        p.position.lerpVectors(a.from, a.to, e);
        p.position.y = Math.sin(t * Math.PI) * 0.5;
        if (t >= 1) delete p.userData.anim;
      });
      raf = now < animEnd ? requestAnimationFrame(loop) : 0;
      if (!raf) render();
    };
    const animate = (ms: number) => {
      animEnd = Math.max(animEnd, performance.now() + ms);
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const state = { renderer, scene, camera, pieces: piecesGroup, marks, board, render, animate,
      yaw: 0, pitch: 0.92, dist: 14.5, setCam: () => {} };
    state.setCam = () => {
      const { yaw, pitch, dist } = state;
      camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
      camera.lookAt(Math.sin(yaw) * 0.5, -0.4, Math.cos(yaw) * 0.5);
    };
    three.current = state;

    const resize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      // assez de recul pour que tout le plateau tienne, même en portrait
      state.dist = w < h ? 14.5 * Math.min(1.6, h / w) : 14.5;
      camera.updateProjectionMatrix();
      state.setCam();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      three.current = null;
    };
  }, []);

  // --- habillage de la boutique ---
  useEffect(() => {
    const t = three.current!;
    applyBoard(t.board, look.board);
    applyPieces(look.pieces);
    t.render();
  }, [look.board, look.pieces]);

  // --- orientation (retourner le plateau) ---
  useEffect(() => {
    const t = three.current!;
    const target = flipped ? Math.PI : 0;
    const start = t.yaw, t0 = performance.now();
    if (Math.abs(start - target) < 1e-3) { t.yaw = target; t.setCam(); t.render(); return; }
    let id = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / 600);
      t.yaw = start + (target - start) * (1 - (1 - k) ** 3);
      t.setCam(); t.render();
      if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [flipped]);

  // --- pièces ---
  useEffect(() => {
    const t = three.current!;
    const previous = new Map<string, THREE.Object3D>();
    t.pieces.children.forEach((p) => previous.set(p.userData.square, p));
    t.pieces.clear();
    for (const [s, code] of Object.entries(pieces)) {
      const old = previous.get(s);
      const p = old && old.userData.code === code && !old.userData.anim ? old : makePiece(code);
      p.position.copy(sqPos(s));
      p.userData.square = s;
      // le cavalier montre son profil et regarde vers le centre du plateau
      if (code[1] === 'N') p.rotation.y = FILES.indexOf(s[0]) < 4 ? 0 : Math.PI;
      t.pieces.add(p);
    }
    if (lastMove) {
      const from = lastMove.slice(0, 2), to = lastMove.slice(2, 4);
      const moved = t.pieces.children.find((p) => p.userData.square === to);
      if (moved && previous.get(from)) {
        moved.userData.anim = { from: sqPos(from), to: sqPos(to), start: performance.now(), dur: 320 };
        moved.position.copy(sqPos(from));
        t.animate(340);
      }
    }
    t.render();
  }, [pieces, lastMove]);

  // --- marques : dernier coup, sélection, cibles, conseil, échec ---
  const targets = useMemo(
    () => (selected ? legal.filter((m) => m.startsWith(selected)).map((m) => m.slice(2, 4)) : []),
    [selected, legal],
  );
  useEffect(() => {
    const t = three.current!;
    t.marks.clear();
    const add = (geo: THREE.BufferGeometry, s: string, color: number, opacity: number, y = 0.003) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      m.position.copy(sqPos(s)); m.position.y = y;
      t.marks.add(m);
    };
    if (lastMove) { add(HL_GEO, lastMove.slice(0, 2), 0xf5c542, 0.45); add(HL_GEO, lastMove.slice(2, 4), 0xf5c542, 0.45); }
    if (hint) { add(HL_GEO, hint.slice(0, 2), 0x36d399, 0.5, 0.004); add(HL_GEO, hint.slice(2, 4), 0x36d399, 0.5, 0.004); }
    if (selected) add(HL_GEO, selected, 0xf5c542, 0.75, 0.005);
    if (check) {
      const k = Object.keys(pieces).find((s) => pieces[s] === turn + 'K');
      if (k) add(HL_GEO, k, 0xff3c50, 0.75, 0.006);
    }
    targets.forEach((s) => add(pieces[s] ? CAP_GEO : DOT_GEO, s, 0x2a1700, 0.5, 0.008));
    t.render();
  }, [lastMove, hint, selected, check, targets, pieces, turn]);

  useEffect(() => setSelected(null), [fen]);

  // --- clic sur une case ---
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const squareAt = (e: React.PointerEvent) => {
    const t = three.current!;
    const rect = t.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, t.camera);
    const hit = raycaster.intersectObjects([...t.pieces.children, ...t.board.children], true)[0];
    if (!hit) return null;
    let o: THREE.Object3D | null = hit.object;
    while (o && !o.userData.square) o = o.parent;
    return (o?.userData.square as string) ?? null;
  };

  const tryMove = (from: string, to: string) => {
    const options = legal.filter((m) => m.startsWith(from + to));
    if (!options.length) return false;
    if (options.length > 1) setPromotion({ from, to });
    else onMove(options[0]);
    setSelected(null);
    return true;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!interactive || promotion) return;
    const s = squareAt(e);
    if (!s) { setSelected(null); return; }
    if (selected && s !== selected && tryMove(selected, s)) return;
    setSelected(pieces[s]?.[0] === turn && s !== selected ? s : null);
  };

  return (
    <div className="board3d">
      <div className="board3d-canvas" ref={mountRef} onPointerUp={onPointerUp} />
      {promotion && (
        <div className="promotion">
          {['q', 'r', 'b', 'n'].map((p) => (
            <button key={p} onClick={() => { onMove(promotion.from + promotion.to + p); setPromotion(null); }}>
              <img src={`/pieces/${turn}${p.toUpperCase()}.svg`} alt={p} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
