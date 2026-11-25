import { MetadataRoute } from "next";

export default function manifest() {
  return {
    name: "Grind Zone Fitness Studio",
    short_name: "Grind Zone Fitness Studio",
    description: "Premium fitness experience.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#ffffff",
    background_color: "#ffffff",
    icons: [
      {
        src: "/icons/Grind_Zone_Fitness_Logo.png",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
