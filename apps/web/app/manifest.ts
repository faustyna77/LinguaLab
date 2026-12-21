import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LinguaLab AI",
    short_name: "LinguaLab",
    description: "Angielski z Twoich własnych materiałów: dyktanda, rozmowa z avatarem, czytanie na głos i fiszki.",
    lang: "pl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f9fc",
    theme_color: "#2459df",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Rozmowa z avatarem", url: "/rozmowa", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Czytanie na głos", url: "/czytanie", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Słówka i fiszki", url: "/slowka", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
