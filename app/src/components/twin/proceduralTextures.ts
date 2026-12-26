import * as THREE from "three";

export interface CampusTextures {
  rackFrontMap: THREE.CanvasTexture;
  rackFrontEmissive: THREE.CanvasTexture;
  rackSideMap: THREE.CanvasTexture;
  pvCellMap: THREE.CanvasTexture;
  bessWallMap: THREE.CanvasTexture;
  raisedFloorMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  officeFacadeMap: THREE.CanvasTexture;
  officeFacadeEmissive: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function toTex(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Generate high-resolution procedural PBR CanvasTextures for realistic AIDC 3D assets. */
export function createCampusTextures(): CampusTextures {
  // 1. 42U Liquid-Cooled GPU Server Rack Front Face (Diffuse + Emissive LED map)
  const [rfCanvas, rf] = makeCanvas(256, 512);
  const [reCanvas, re] = makeCanvas(256, 512);

  rf.fillStyle = "#111827";
  rf.fillRect(0, 0, 256, 512);
  re.fillStyle = "#000000";
  re.fillRect(0, 0, 256, 512);

  // Outer anodized bezel + vertical mounting rails
  rf.strokeStyle = "#334155";
  rf.lineWidth = 10;
  rf.strokeRect(5, 5, 246, 502);
  rf.fillStyle = "#1e293b";
  rf.fillRect(14, 14, 14, 484);
  rf.fillRect(228, 14, 14, 484);

  // 10 compute/switch/power shelves (4U GPU trays + ToR switches + power shelf)
  for (let i = 0; i < 10; i++) {
    const y = 20 + i * 47;
    const isSwitch = i === 0 || i === 5;
    const isPower = i === 9;

    // Chassis face
    rf.fillStyle = isSwitch ? "#0f172a" : isPower ? "#1f2937" : "#182234";
    rf.fillRect(32, y, 192, 41);
    rf.strokeStyle = "#475569";
    rf.lineWidth = 1.5;
    rf.strokeRect(32, y, 192, 41);

    // Perforated honeycomb ventilation grille slots
    rf.fillStyle = "#090d16";
    for (let gx = 40; gx < 176; gx += 7) {
      for (let gy = y + 6; gy < y + 35; gy += 7) {
        rf.fillRect(gx, gy, 4, 4);
      }
    }

    // Blue & red liquid quick-disconnect (QD) manifold ports on GPU trays
    if (!isSwitch && !isPower) {
      rf.fillStyle = "#0284c7";
      rf.fillRect(184, y + 8, 8, 10);
      rf.fillStyle = "#e11d48";
      rf.fillRect(184, y + 23, 8, 10);

      // Emissive compute node activity LEDs
      re.fillStyle = "#38bdf8";
      re.fillRect(202, y + 10, 6, 4);
      re.fillStyle = i % 3 === 0 ? "#10b981" : "#6366f1";
      re.fillRect(212, y + 10, 6, 4);
      re.fillStyle = "#10b981";
      re.fillRect(202, y + 25, 14, 3);
    } else if (isSwitch) {
      // High-speed InfiniBand / RoCE QSFP optical transceivers glowing cyan
      for (let p = 0; p < 12; p++) {
        rf.fillStyle = "#334155";
        rf.fillRect(42 + p * 12, y + 14, 9, 13);
        re.fillStyle = p % 2 === 0 ? "#22d3ee" : "#34d399";
        re.fillRect(44 + p * 12, y + 10, 4, 3);
      }
    } else {
      // 48V DC power shelf amber/green LEDs
      re.fillStyle = "#10b981";
      re.fillRect(198, y + 16, 18, 6);
    }
  }

  // 2. Rack side panel (brushed dark steel + vertical louvre seam)
  const [rsCanvas, rs] = makeCanvas(128, 256);
  rs.fillStyle = "#172030";
  rs.fillRect(0, 0, 128, 256);
  rs.strokeStyle = "#293548";
  rs.lineWidth = 4;
  rs.strokeRect(4, 4, 120, 248);
  rs.fillStyle = "#0f172a";
  for (let y = 24; y < 230; y += 10) {
    rs.fillRect(18, y, 92, 4);
  }

  // 3. Monocrystalline Solar PV Module Texture (6x12 silicon wafer cells + silver busbars + Al frame)
  const [pvCanvas, pv] = makeCanvas(512, 256);
  pv.fillStyle = "#cbd5e1"; // outer aluminum frame
  pv.fillRect(0, 0, 512, 256);
  pv.fillStyle = "#0c2344"; // deep sapphire silicon backing
  pv.fillRect(10, 10, 492, 236);

  const cols = 12;
  const rows = 6;
  const cw = 492 / cols;
  const ch = 236 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = 10 + c * cw;
      const y = 10 + r * ch;
      const grad = pv.createLinearGradient(x, y, x + cw, y + ch);
      grad.addColorStop(0, "#102d5c");
      grad.addColorStop(0.5, "#153b75");
      grad.addColorStop(1, "#0b2144");
      pv.fillStyle = grad;
      pv.fillRect(x + 2, y + 2, cw - 4, ch - 4);

      // Fine silver horizontal busbars
      pv.fillStyle = "rgba(226, 232, 240, 0.35)";
      pv.fillRect(x + 2, y + ch * 0.33, cw - 4, 1);
      pv.fillRect(x + 2, y + ch * 0.66, cw - 4, 1);

      // Chamfered monocrystalline diamond corners
      pv.fillStyle = "#e2e8f0";
      pv.fillRect(x + 1, y + 1, 3, 3);
      pv.fillRect(x + cw - 4, y + 1, 3, 3);
    }
  }
  // Center module seam
  pv.fillStyle = "#94a3b8";
  pv.fillRect(254, 10, 4, 236);

  // 4. Corrugated Industrial LFP BESS Container Wall Texture
  const [bessCanvas, bc] = makeCanvas(512, 256);
  bc.fillStyle = "#e2e8f0";
  bc.fillRect(0, 0, 512, 256);
  // Corrugated vertical steel ribs
  for (let x = 0; x < 512; x += 16) {
    bc.fillStyle = "#cbd5e1";
    bc.fillRect(x, 12, 7, 232);
    bc.fillStyle = "#f8fafc";
    bc.fillRect(x + 7, 12, 4, 232);
  }
  // Top & bottom structural beams
  bc.fillStyle = "#334155";
  bc.fillRect(0, 0, 512, 16);
  bc.fillRect(0, 240, 512, 16);
  // Side HVAC louver door
  bc.fillStyle = "#1e293b";
  bc.fillRect(20, 32, 86, 188);
  bc.fillStyle = "#475569";
  for (let y = 44; y < 204; y += 10) bc.fillRect(28, y, 70, 5);
  // Safety emerald accent stripe + industrial stencil
  bc.fillStyle = "#059669";
  bc.fillRect(122, 198, 366, 14);
  bc.fillStyle = "#0f172a";
  bc.font = "700 28px ui-monospace, Menlo, monospace";
  bc.fillText("LFP BESS · 5MWh", 136, 72);
  bc.font = "600 16px ui-monospace, Menlo, monospace";
  bc.fillStyle = "#475569";
  bc.fillText("LIQUID-COOLED HV STORAGE", 136, 102);

  // 5. Data Center 600mm Raised Anti-Static Floor Tiles
  const [flCanvas, fl] = makeCanvas(256, 256);
  fl.fillStyle = "#cbd5e1";
  fl.fillRect(0, 0, 256, 256);
  fl.strokeStyle = "#94a3b8";
  fl.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    fl.beginPath();
    fl.moveTo(i, 0);
    fl.lineTo(i, 256);
    fl.stroke();
    fl.beginPath();
    fl.moveTo(0, i);
    fl.lineTo(256, i);
    fl.stroke();
  }
  // Subtle micro-speckle
  fl.fillStyle = "rgba(15, 23, 42, 0.08)";
  for (let x = 8; x < 256; x += 16) {
    for (let y = 8; y < 256; y += 16) {
      fl.fillRect(x, y, 3, 3);
    }
  }

  // 6. Architectural Concrete Apron with Expansion Joints
  const [cnCanvas, cn] = makeCanvas(256, 256);
  cn.fillStyle = "#334155";
  cn.fillRect(0, 0, 256, 256);
  cn.strokeStyle = "#1e293b";
  cn.lineWidth = 3;
  cn.strokeRect(2, 2, 124, 124);
  cn.strokeRect(130, 2, 124, 124);
  cn.strokeRect(2, 130, 124, 124);
  cn.strokeRect(130, 130, 124, 124);
  cn.fillStyle = "rgba(255,255,255,0.03)";
  for (let i = 0; i < 400; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    cn.fillRect(px, py, 2, 2);
  }

  const rackFrontMap = toTex(rfCanvas, 1, 1, true);
  const rackFrontEmissive = toTex(reCanvas, 1, 1, true);
  const rackSideMap = toTex(rsCanvas, 1, 1, true);
  const pvCellMap = toTex(pvCanvas, 2, 1, true);
  const bessWallMap = toTex(bessCanvas, 1, 1, true);
  const raisedFloorMap = toTex(flCanvas, 10, 7, true);
  const concreteMap = toTex(cnCanvas, 12, 12, true);

  // 7. Commercial Office Curtain-Wall Window Grid (Diffuse + Warm Occupied Emissive)
  const [ofCanvas, ofCtx] = makeCanvas(256, 512);
  const [oeCanvas, oeCtx] = makeCanvas(256, 512);
  ofCtx.fillStyle = "#16263a";
  ofCtx.fillRect(0, 0, 256, 512);
  oeCtx.fillStyle = "#000000";
  oeCtx.fillRect(0, 0, 256, 512);
  const winCols = 8;
  const winRows = 14;
  const ww = 256 / winCols;
  const wh = 512 / winRows;
  for (let r = 0; r < winRows; r++) {
    // Structural spandrel slab band
    ofCtx.fillStyle = "#334155";
    ofCtx.fillRect(0, r * wh, 256, 6);
    for (let c = 0; c < winCols; c++) {
      const wx = c * ww + 3;
      const wy = r * wh + 8;
      const litSeed = (r * 13 + c * 7) % 11;
      const grad = ofCtx.createLinearGradient(wx, wy, wx, wy + wh - 11);
      grad.addColorStop(0, litSeed < 6 ? "#3b6594" : "#1e3a5f");
      grad.addColorStop(1, litSeed < 6 ? "#1e3a5f" : "#0f2036");
      ofCtx.fillStyle = grad;
      ofCtx.fillRect(wx, wy, ww - 6, wh - 11);
      if (litSeed < 7) {
        oeCtx.fillStyle = litSeed % 3 === 0 ? "#fde68a" : litSeed % 2 === 0 ? "#bae6fd" : "#fed7aa";
        oeCtx.fillRect(wx + 2, wy + 2, ww - 10, wh - 15);
      }
    }
  }
  const officeFacadeMap = toTex(ofCanvas, 1, 1, true);
  const officeFacadeEmissive = toTex(oeCanvas, 1, 1, true);

  return {
    rackFrontMap,
    rackFrontEmissive,
    rackSideMap,
    pvCellMap,
    bessWallMap,
    raisedFloorMap,
    concreteMap,
    officeFacadeMap,
    officeFacadeEmissive,
    dispose: () => {
      rackFrontMap.dispose();
      rackFrontEmissive.dispose();
      rackSideMap.dispose();
      pvCellMap.dispose();
      bessWallMap.dispose();
      raisedFloorMap.dispose();
      concreteMap.dispose();
      officeFacadeMap.dispose();
      officeFacadeEmissive.dispose();
    },
  };
}
