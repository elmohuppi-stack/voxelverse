/**
 * Angedeutetes Cockpit für die 1. Person im Flug, als Überlagerung über dem Bild.
 * Bewusst kein 3D-Modell: die Near-Plane wächst mit der Flughöhe und würde es abschneiden.
 */
export interface Cockpit {
  show(visible: boolean): void;
}

export function createCockpit(canvas: HTMLElement): Cockpit {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:32vh;display:none;pointer-events:none';
  wrap.innerHTML = `
<svg viewBox="220 610 1160 290" preserveAspectRatio="xMidYMax meet" width="100%" height="100%">
  <path d="M250 900 C420 700 620 640 800 640 C980 640 1180 700 1350 900 Z" fill="#f0ebe0"/>
  <path d="M250 900 C420 700 620 640 800 640 C980 640 1180 700 1350 900" fill="none" stroke="#e2643c" stroke-width="46" stroke-linecap="round"/>
  <rect x="575" y="722" width="450" height="120" rx="60" fill="#353a44"/>
  <circle cx="665" cy="772" r="26" fill="#8ff0ff"/>
  <circle cx="800" cy="772" r="26" fill="#ffb36b"/>
  <circle cx="935" cy="772" r="26" fill="#8ff0ff"/>
</svg>`;
  // Direkt über dem Canvas, damit alle Anzeigen darüber bleiben.
  canvas.after(wrap);
  return {
    show(visible) {
      wrap.style.display = visible ? 'block' : 'none';
    },
  };
}
