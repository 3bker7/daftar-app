/* ============ قراية الباركود ============
   The camera hands the app a photo, and the decoder bundled in the app reads
   the code out of it. Nothing leaves the phone: no service, no upload.
   In the browser there is no camera bridge, so the app says it needs the phone. */
const Scan = (() => {
  const ready = () => typeof ZXing !== 'undefined' && typeof document !== 'undefined';

  const imageFrom = (base64) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = 'data:image/jpeg;base64,' + String(base64 || '').replace(/^data:[^,]*,/, '');
  });

  const decode = async (base64) => {
    if (!ready()) throw new Error('decoder');
    const img = await imageFrom(base64);
    /* a phone photo is much bigger than the decoder needs, and shrinking it
       first is what makes it fast enough to feel instant */
    const scale = Math.min(1, 1600 / Math.max(img.width || 1, img.height || 1));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.width || 1) * scale));
    c.height = Math.max(1, Math.round((img.height || 1) * scale));
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);

    const hints = new Map();
    hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
    const reader = new ZXing.MultiFormatReader();
    reader.setHints(hints);
    const source = new ZXing.HTMLCanvasElementLuminanceSource(c);
    const bitmap = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(source));
    const result = reader.decode(bitmap);
    return result.getText();
  };

  return { decode, ready };
})();
