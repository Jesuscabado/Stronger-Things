import SRD_IMAGES from "../data/bestiaryImages.json";

const withImage = new Set(SRD_IMAGES);

/** Imagen de un monstruo: la subida a Cloudinary o, si es del SRD, la ilustración de la app. */
export const monsterImage = (monster) =>
    monster?.image?.cloudinaryUrl
    || (monster?.srdIndex && withImage.has(monster.srdIndex)
        ? `${import.meta.env.BASE_URL}bestiario/${monster.srdIndex}.webp`
        : null);
