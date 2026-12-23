/** Kleine Cockpit-Anzeige im Flug: Höhe, Tempo, Tasten. */
export interface FlightHud {
  /** `landing`: passt die Stelle darunter? null = zu hoch, um es zu sagen. */
  update(visible: boolean, altitude: number, speed: number, approach: boolean, landing: boolean | null, braking?: boolean): void;
}

export function createFlightHud(root: HTMLElement): FlightHud {
  const el = document.createElement('div');
  el.style.cssText =
    'position:fixed;left:50%;top:64px;transform:translateX(-50%);display:none;text-align:center;' +
    'padding:8px 16px;background:rgba(8,12,24,0.75);color:#dfe8ff;border:1px solid #35b6ff;' +
    'border-radius:6px;font:13px/1.6 ui-monospace,monospace;pointer-events:none;z-index:6;white-space:nowrap';
  const values = document.createElement('div');
  values.style.fontWeight = '700';
  const keys = document.createElement('div');
  keys.style.opacity = '0.75';
  const site = document.createElement('div');
  site.style.fontWeight = '700';
  el.append(values, site, keys);
  root.append(el);
  return {
    update(visible, altitude, speed, approach, landing, braking) {
      el.style.display = visible ? 'block' : 'none';
      if (!visible) return;
      const alt = altitude >= 1000 ? `${(altitude / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(altitude))} m`;
      values.textContent = `Höhe ${alt} · Tempo ${Math.round(speed)} m/s${approach ? ' · Autolandung' : ''}${braking ? ' · gebremst, Gelände lädt' : ''}`;
      site.style.display = landing === null ? 'none' : 'block';
      site.style.color = landing ? '#7dff9a' : '#ff6b5a';
      site.textContent = landing ? 'Landen: passt' : 'Landen: zu uneben';
      keys.textContent = 'W/S Schub · Space/Shift hoch/runter · L hier landen · B zur Basis · E aussteigen';
    },
  };
}
