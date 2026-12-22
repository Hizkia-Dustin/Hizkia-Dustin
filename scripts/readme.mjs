// Writes README.md. Every picture touches the next one, so the page reads as one descent: no spaces between tags.
import { existsSync, writeFileSync } from "node:fs";

const SITE = "https://hizkia-sitepu.vercel.app/";
const DIR = "assets/descent/";
const NIGHTLY = "https://raw.githubusercontent.com/Hizkia-Dustin/Hizkia-Dustin/output/"; // drawn by .github/workflows/year.yml
const file = (name) => {
  if (!existsSync(DIR + name)) throw new Error(`missing ${DIR + name}`);
  return DIR + name;
};
const picture = (name, alt, { width = "100%", still = false, phone } = {}) => {
  const sources = [
    still && `<source media="(prefers-reduced-motion: reduce)" srcset="${file(`${name}-still.webp`)}">`,
    phone && `<source media="(max-width: 767px)" srcset="${file(phone)}">`,
  ].filter(Boolean).join("");
  return `<picture>${sources}<img align="top" src="${file(`${name}.webp`)}" width="${width}" alt="${alt}"></picture>`;
};
const link = (href, inside) => `<a href="${href}">${inside}</a>`;
const half = (name, href, alt, still) => link(href, picture(name, alt, { width: "50%", still }));

writeFileSync("README.md", `<p>${[
  link(SITE, picture("hero", "Contour lines of Bogor. Tugu Kujang builds itself out of them, then the view dives to the word ABOUT. Open my portfolio.", { still: true, phone: "hero-m.webp" })),
  link(`${SITE}#about`, picture("bogor", "Holograms of Bogor: the IPB logo, the IPB rectorate, a palace deer, Tugu Kujang, an angkot, Lawang Salapan and Sekolah Vokasi IPB", { still: true, phone: "bogor-m.webp" })),
  half("work-sadar-edu", "https://sadar-edu.vercel.app/", "SADAR EDU, a map of where Bogor lacks junior high school seats"),
  half("work-bungkok", "https://bungkok-posture.vercel.app/", "BUNGKOK, a camera that tells you when you slouch"),
  link(`${SITE}#work`, picture("work", "Work")),
  half("work-akseskota", "https://akseskota.vercel.app/", "AKSESKOTA, walking routes in Bogor that fit how you move"),
  half("work-gki-pakuwon", "https://gkipakuwon.nue.dom.my.id/", "GKI PAKUWON, a church portal and dashboard"),
  picture("tools", "Tools: Three.js, React, Next.js, TypeScript, Tailwind CSS, Figma, Blender, Laravel", { still: true }),
  `<picture><source media="(max-width: 767px)" srcset="${NIGHTLY}year-m.svg"><img align="top" src="${NIGHTLY}year.svg" width="100%" alt="My GitHub contributions over the last year as a mountain range of contour lines"></picture>`,
  link(`${SITE}#contact`, picture("desk", "My desk. The computer says I am looking for an internship in front-end and UI/UX.")),
  half("link-email", "mailto:hizkiadustin471@gmail.com", "Email", true),
  half("link-linkedin", "https://www.linkedin.com/in/hizkia-dustin-sitepu-b77501312/", "LinkedIn", true),
  half("link-instagram", "https://www.instagram.com/hizkia_dst/", "Instagram", true),
  half("link-portfolio", SITE, "Portfolio", true),
].join("")}</p>\n`);
