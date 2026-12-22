// Astronaut aus ELMOS SKY (src/player/avatar.ts), vereinfacht: nur Stehen, Gehen, Springen.
// Schaut entlang -Z, Füße bei y = 0.
import { CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshToonMaterial, SphereGeometry, TorusGeometry } from 'three';

const HIP = 0.44, CHEST = 0.78, SHOULDER = 0.96, HEAD = 1.44, HELMET_R = 0.36;

export class Avatar {
  readonly root = new Group();
  private body = new Group();
  private head = new Group();
  private eyes: Mesh[] = [];
  private antenna = new Group();
  private legs: Group[] = [];
  private arms: Group[] = [];
  private phase = 0;
  private air = 0;

  constructor() {
    const suit = new MeshToonMaterial({ color: 0xe6e0d2 });
    const accent = new MeshToonMaterial({ color: 0xe07a3a });
    const dark = new MeshToonMaterial({ color: 0x353a44 });
    const visor = new MeshToonMaterial({ color: 0x18222f });
    const glow = new MeshBasicMaterial({ color: 0x8ff0ff });
    const warm = new MeshBasicMaterial({ color: 0xffb36b });
    const blush = new MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: 0.55 });

    this.root.add(this.body);
    // a round little body, a dark belt and an orange badge on the chest
    const torso = new Mesh(new CapsuleGeometry(0.27, 0.18, 6, 14), suit);
    torso.position.y = CHEST;
    torso.scale.set(1.1, 1, 0.95);
    this.body.add(torso);
    const belt = new Mesh(new CylinderGeometry(0.3, 0.3, 0.07, 18), dark);
    belt.position.y = HIP + 0.08;
    this.body.add(belt);
    const badge = new Mesh(new CylinderGeometry(0.055, 0.055, 0.03, 14), accent);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.09, CHEST + 0.1, -0.27);
    this.body.add(badge);
    // a rounded backpack with a light strip
    const pack = new Mesh(new CapsuleGeometry(0.15, 0.16, 4, 12), dark);
    pack.scale.set(1.45, 1, 0.75);
    pack.position.set(0, CHEST + 0.02, 0.28);
    this.body.add(pack);
    const strip = new Mesh(new CapsuleGeometry(0.02, 0.18, 2, 6), glow);
    strip.rotation.z = Math.PI / 2;
    strip.position.set(0, CHEST + 0.1, 0.4);
    this.body.add(strip);

    // the big round helmet on a neck ring
    this.head.position.y = HEAD;
    this.body.add(this.head);
    const neck = new Mesh(new TorusGeometry(0.19, 0.045, 8, 20), accent);
    neck.rotation.x = Math.PI / 2;
    neck.position.y = -0.32;
    this.head.add(neck);
    const helmet = new Mesh(new SphereGeometry(HELMET_R, 24, 18), suit);
    this.head.add(helmet);
    // the visor: a dark rounded face, a little out of the helmet
    const face = new Mesh(new SphereGeometry(0.3, 24, 16), visor);
    face.scale.set(1, 0.82, 0.75);
    face.position.set(0, -0.01, -0.19);
    this.head.add(face);
    // two glowing eyes on it, and rosy cheeks below
    for (const x of [-0.1, 0.1]) {
      const eye = new Mesh(new SphereGeometry(0.055, 12, 10), glow);
      eye.scale.set(0.85, 1.35, 0.4);
      eye.position.set(x, 0.02, -0.412);
      this.eyes.push(eye);
      this.head.add(eye);
      const cheek = new Mesh(new SphereGeometry(0.035, 10, 8), blush);
      cheek.scale.set(1.3, 0.7, 0.3);
      cheek.position.set(x * 1.75, -0.08, -0.352);
      this.head.add(cheek);
    }
    // round "ears" on both sides
    for (const x of [-1, 1]) {
      const ear = new Mesh(new CylinderGeometry(0.08, 0.08, 0.07, 14), accent);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(x * (HELMET_R - 0.005), 0, 0.02);
      this.head.add(ear);
    }
    // the antenna on top: a thin stalk with a warm light, swinging about its foot
    this.antenna.position.set(0.1, HELMET_R - 0.03, 0.04);
    this.antenna.rotation.z = -0.25;
    this.head.add(this.antenna);
    const stalk = new Mesh(new CylinderGeometry(0.012, 0.016, 0.2, 6), dark);
    stalk.position.y = 0.1;
    const bulb = new Mesh(new SphereGeometry(0.045, 12, 10), warm);
    bulb.position.y = 0.22;
    this.antenna.add(stalk, bulb);

    // short legs with round boots
    for (const x of [-0.13, 0.13]) {
      const hip = new Group();
      hip.position.set(x, HIP, 0);
      const leg = new Mesh(new CapsuleGeometry(0.1, 0.14, 4, 10), suit);
      leg.position.y = -0.17;
      const boot = new Mesh(new SphereGeometry(0.13, 14, 10), dark);
      boot.scale.set(1, 0.65, 1.35);
      boot.position.set(0, -0.36, -0.04);
      hip.add(leg, boot);
      this.legs.push(hip);
      this.body.add(hip);
    }
    // short arms with orange shoulders and round mittens
    for (const x of [-0.33, 0.33]) {
      const sh = new Group();
      sh.position.set(x, SHOULDER, 0);
      const pad = new Mesh(new SphereGeometry(0.1, 12, 10), accent);
      const arm = new Mesh(new CapsuleGeometry(0.075, 0.22, 4, 8), suit);
      arm.position.y = -0.2;
      const mitten = new Mesh(new SphereGeometry(0.095, 12, 10), dark);
      mitten.position.y = -0.4;
      sh.add(pad, arm, mitten);
      this.arms.push(sh);
      this.body.add(sh);
    }
  }

  /** speed: Tempo über Grund in m/s. */
  animate(speed: number, pitch: number, airborne: boolean, dt: number): void {
    this.phase += (speed / (1 + speed * 0.1)) * dt * Math.PI;
    this.air += ((airborne ? 1 : 0) - this.air) * Math.min(1, dt * 10);
    const walk = Math.min(1, speed / 3.5) * (1 - this.air);
    const s = Math.sin(this.phase);
    this.legs[0].rotation.x = s * 0.8 * walk + this.air * 0.6;
    this.legs[1].rotation.x = -s * 0.8 * walk + this.air * 0.25;
    this.arms[0].rotation.set(-s * 0.7 * walk - this.air * 0.4, 0, -0.18 - this.air * 0.9);
    this.arms[1].rotation.set(s * 0.7 * walk - this.air * 0.4, 0, 0.18 + this.air * 0.9);
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.07 * walk;
    this.body.rotation.z = s * 0.07 * walk;
    this.head.rotation.x = Math.max(-0.5, Math.min(0.5, pitch * 0.6));
  }
}
