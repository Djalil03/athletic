import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { getFoodByBarcode, type FoodDto } from '@/shared/api';
import { errorDetails, errorText } from '@/shared/lib';
import { Button, ErrorNote, TextField } from '@/shared/ui';

/** The Barcode Detection API (Chrome on Android); not in the DOM typings yet. */
interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type DetectorClass = new (options: { formats: string[] }) => Detector;
const detectorClass = (): DetectorClass | null =>
  (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector ?? null;
const canScan = () =>
  typeof window !== 'undefined' &&
  detectorClass() !== null &&
  typeof navigator.mediaDevices?.getUserMedia === 'function';

const BARCODE = /^\d{8,14}$/;
const SCAN_EVERY_MS = 250;

/**
 * A food by its barcode (task 044, SPEC nutrition decision 4): the camera where the browser can
 * read barcodes, the digits by hand everywhere. Found — the amount; known to Open Food Facts but
 * without nutrients, or not known — an own food, with its name when there is one.
 */
export function BarcodeScan({
  onFound,
  onMissing,
}: {
  onFound: (food: FoodDto) => void;
  /** offFound: Open Food Facts has the product without nutrients; name — what it is called. */
  onMissing: (missing: { offFound: boolean; name: string | null }) => void;
}) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<'starting' | 'on' | 'off'>(canScan() ? 'starting' : 'off');
  const [digits, setDigits] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const looking = useRef(false);

  const lookup = async (code: string) => {
    if (looking.current) return;
    looking.current = true;
    setBusy(true);
    setError(null);
    try {
      onFound(await getFoodByBarcode(code));
    } catch (e) {
      const missing = errorDetails<{ offFound: boolean; name?: string | null }>(
        e,
        'food_not_found',
      );
      if (missing) onMissing({ offFound: missing.offFound, name: missing.name ?? null });
      else setError(e);
    } finally {
      looking.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    if (camera === 'off') return;
    const Detector = detectorClass();
    if (!Detector) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    void navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((track) => track.stop());
        stream = s;
        const el = video.current;
        if (!el) return;
        el.srcObject = s;
        await el.play();
        setCamera('on');
        timer = window.setInterval(() => {
          void detector
            .detect(el)
            .then((codes) => {
              const code = codes.map((c) => c.rawValue).find((v) => BARCODE.test(v));
              if (code) void lookup(code);
            })
            .catch(() => undefined);
        }, SCAN_EVERY_MS);
      })
      .catch(() => setCamera('off'));
    return () => {
      stopped = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    // Started once per opening; lookup reads only refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = digits.replace(/\D/g, '');
    if (BARCODE.test(code)) void lookup(code);
  };

  return (
    <div className="flex flex-col gap-4 px-1 pt-1">
      {camera !== 'off' ? (
        <div className="flex flex-col gap-2">
          {/* The live picture: nothing to caption, the hint below says what to do. */}
          <video
            ref={video}
            muted
            playsInline
            className="aspect-[4/3] w-full rounded-xl bg-surface-sunken object-cover"
          />
          <p className="body-sm m-0 text-ink-muted" role="status">
            {t('addFood.scanHint')}
          </p>
        </div>
      ) : (
        <p className="body-sm m-0 text-ink-muted">{t('addFood.cameraOff')}</p>
      )}
      <form onSubmit={submit} className="flex items-end gap-2">
        <TextField
          className="flex-1"
          label={t('addFood.barcode')}
          inputMode="numeric"
          autoComplete="off"
          autoFocus={camera === 'off'}
          maxLength={14}
          value={digits}
          onChange={(e) => setDigits(e.target.value)}
        />
        <Button
          type="submit"
          className="mb-1"
          loading={busy}
          disabled={!BARCODE.test(digits.replace(/\D/g, ''))}
        >
          {t('addFood.find')}
        </Button>
      </form>
      {error ? <ErrorNote>{errorText(t, error)}</ErrorNote> : null}
    </div>
  );
}
