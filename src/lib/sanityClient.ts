import { createClient } from "@sanity/client";
import createImageUrlBuilder from "@sanity/image-url";

export const sanityProjectId =
  import.meta.env.VITE_SANITY_PROJECT_ID || "y69fqvmv";
export const sanityDataset =
  import.meta.env.VITE_SANITY_DATASET || "production";

export const sanityClient = createClient({
  projectId: sanityProjectId,
  dataset: sanityDataset,
  apiVersion: "2025-01-01",
  useCdn: true,
  perspective: "published",
});

const imageBuilder = createImageUrlBuilder({
  projectId: sanityProjectId,
  dataset: sanityDataset,
});

export type SanityImageSource = Parameters<typeof imageBuilder.image>[0];

/**
 * Generates an optimized Sanity CDN image URL respecting hotspot and crop data.
 */
export function urlForSanityImage(source: SanityImageSource) {
  return imageBuilder.image(source).auto("format");
}
