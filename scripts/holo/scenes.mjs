// What stands in the rooms of the profile. The camera fits each figure to its own canvas.
const figure = (w, h, model, height, plinth, yaw, sway, more) => ({ w, h, seconds: 7, quality: 38, rebuild: true, view: { fov: 20 }, items: [{ model, height, plinth, yaw, sway, ...more }] });
const icon = (w, item) => ({ w, h: w, seconds: 4, quality: 42, view: { fov: 20 }, items: [{ height: 2, max: 2.3, sway: 0.65, ...item }] });

// What each project is built with, checked against its own package.json, composer.json or requirements.txt.
export const STACKS = {
  sadar: [["React", "react"], ["Mapbox", "mapbox"], ["Express", "express"], ["PostgreSQL", "postgresql"]],
  bungkok: [["React", "react"], ["TypeScript", "typescript"], ["FastAPI", "fastapi"], ["MediaPipe", "mediapipe"]],
  akses: [["Next.js", "nextdotjs"], ["Mapbox", "mapbox"], ["Express", "express"], ["Prisma", "prisma"]],
  gki: [["Laravel", "laravel"], ["PHP", "php"], ["Tailwind", "tailwindcss"], ["Alpine.js", "alpinedotjs"]],
};

export const SCENES = {
  tugu: figure(210, 520, "tugu", 4.4, 0.24, 0, 0.9),
  rusa: figure(200, 270, "rusa", 2.35, 0.2, 0.5, 0.5),
  angkot: figure(300, 232, "angkot", 1.15, 0.22, -0.5, 0.45),
  logo: figure(360, 370, "logo", 2.4, 0.4, 0.35, 0.6),
  lawang: figure(470, 296, "lawang", 1.4, 0.3, -0.35, 0.35),
  mail: figure(400, 340, "mail", 1.75, 0.28, -0.5, 0.5),
  sadar: figure(400, 306, "vokasi", 1.5, 0.3, -0.45, 0.45),
  bungkok: figure(230, 300, "spine", 2.65, 0.2, -0.35, 0.8),
  akses: figure(300, 300, "pin", 2.4, 0.2, 0, 0.9),
  gki: figure(250, 300, "church", 2.55, 0.24, 0.55, 0.6),
  website: icon(110, { model: "globe", height: 2, y: -1, zoom: 0.7, bright: true }),
  email: icon(110, { icon: "mail", height: 1.7, phase: 0.6 }),
  linkedin: icon(110, { icon: "linkedin", phase: 1.2 }),
  instagram: icon(110, { icon: "instagram", phase: 1.8 }),
  ...Object.fromEntries(Object.values(STACKS).flatMap((stack) => stack.map(([, name], i) => [name, icon(96, { icon: name, phase: 0.6 + i * 0.5 })]))),
};
