// The "Get the files" window.
import { WEBSITE_FILES } from '../engine/website-files.js';
import { onePicture, recipeText, websiteFiles } from './download.js';

const $ = (id) => document.getElementById(id);
const SIZES = { raw: [2000, 2000], card: [880, 1100], hero: [2560, 1600] };

/** `current()` gives the recipe, pattern and colours to draw with. */
export function setUpFiles(current) {
  const dialog = $('files');
  const status = $('files-status');
  const buttons = ['get-website', 'get-picture', 'copy-recipe'].map($);

  const rows = WEBSITE_FILES.map(({ file, width, height }) => {
    const row = document.createElement('li');
    const size = document.createElement('span');
    size.textContent = `${width} × ${height}`;
    row.append(file, size);
    return row;
  });
  $('file-list').replaceChildren(...rows);

  async function run(work) {
    for (const button of buttons) button.disabled = true;
    try {
      status.textContent = await work((share) => {
        status.textContent = `Drawing, ${Math.round(share * 100)}%`;
      });
    } catch (error) {
      status.textContent = error.message;
    }
    for (const button of buttons) button.disabled = false;
  }

  $('get-website').addEventListener('click', () =>
    run(async (onProgress) => {
      const files = await websiteFiles({ ...current(), onProgress });
      const total = files.reduce((sum, { size }) => sum + size, 0);
      return `Saved to your downloads, ${Math.round(total / 1000)} KB.`;
    }),
  );
  $('one-picture').addEventListener('submit', (event) => {
    event.preventDefault();
    run(async (onProgress) => {
      const [width, height] = ['picture-width', 'picture-height'].map((id) => Number($(id).value));
      const shape = $('picture-shape').value;
      await onePicture({ ...current(), shape, width, height, onProgress });
      return 'Saved to your downloads.';
    });
  });
  $('picture-shape').addEventListener('change', (event) => {
    [$('picture-width').value, $('picture-height').value] = SIZES[event.target.value];
  });
  $('copy-recipe').addEventListener('click', () =>
    run(async () => {
      await navigator.clipboard.writeText(recipeText(current().recipe));
      return 'Copied.';
    }),
  );
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  return () => {
    status.textContent = '';
    dialog.showModal();
  };
}
