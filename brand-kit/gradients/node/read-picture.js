import sharp from 'sharp';

/** Every pixel of a picture file, ready for engine/picture.js. */
export async function readPicture(path) {
  const { data, info } = await sharp(path)
    .ensureAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}
