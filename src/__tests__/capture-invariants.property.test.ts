import { array, assert, double, property, record } from 'fast-check';

import { analyzeCaptureZone, validateCaptureZone } from '@/lib/capture-zone';
import { MIN_ORBIT_PATH_M, MIN_YAW_COVERAGE_DEG, MAP_ZONE_SOFT_MAX_M } from '@/lib/capture-zone-constants';
import { isPosesDocument, POSES_SCHEMA_VERSION } from '@/lib/poses';
import { makePoseFrame, makePosesDocument } from '@/__tests__/fixtures/poses';

const finite = double({ min: -5, max: 5, noNaN: true, noDefaultInfinity: true });

const frameArb = record({
  timestampSec: double({ min: 0, max: 30, noNaN: true, noDefaultInfinity: true }),
  x: finite,
  z: finite,
  yawDeg: double({ min: -360, max: 360, noNaN: true, noDefaultInfinity: true }),
}).map((sample) => makePoseFrame(sample.timestampSec, sample.x, sample.z, sample.yawDeg));

describe('capture invariants', () => {
  it('keeps zone metrics inside physical bounds for any pose track', () => {
    assert(
      property(array(frameArb, { maxLength: 48 }), (frames) => {
        const metrics = analyzeCaptureZone(frames);

        expect(Number.isFinite(metrics.pathLengthM)).toBe(true);
        expect(metrics.pathLengthM).toBeGreaterThanOrEqual(0);
        expect(metrics.maxHorizontalSpanM).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(metrics.yawCoverageDeg)).toBe(true);
        expect(metrics.yawCoverageDeg).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it('rejects a zone that breaks a limit and accepts one that meets every limit', () => {
    assert(
      property(
        record({
          pathLengthM: double({ min: 0, max: 3, noNaN: true, noDefaultInfinity: true }),
          horizontalSpanXM: double({ min: 0, max: 2, noNaN: true, noDefaultInfinity: true }),
          horizontalSpanZM: double({ min: 0, max: 2, noNaN: true, noDefaultInfinity: true }),
          yawCoverageDeg: double({ min: 0, max: 360, noNaN: true, noDefaultInfinity: true }),
          durationSec: double({ min: 0, max: 40, noNaN: true, noDefaultInfinity: true }),
        }),
        (sample) => {
          const metrics = {
            ...sample,
            maxHorizontalSpanM: Math.max(sample.horizontalSpanXM, sample.horizontalSpanZM),
          };
          const codes = validateCaptureZone(metrics, sample.durationSec).map((issue) => issue.code);
          const tooSmall = metrics.pathLengthM < MIN_ORBIT_PATH_M;
          const tooNarrow = metrics.yawCoverageDeg < MIN_YAW_COVERAGE_DEG;
          const tooWide = metrics.maxHorizontalSpanM > MAP_ZONE_SOFT_MAX_M;
          const tooShort = sample.durationSec < 10;

          expect(codes.includes('orbit_too_small')).toBe(tooSmall);
          expect(codes.includes('yaw_too_limited')).toBe(tooNarrow);
          expect(codes.includes('zone_too_large')).toBe(tooWide);
          expect(codes.includes('duration_short_for_zone')).toBe(tooShort);
        },
      ),
    );
  });

  it('round-trips only the published poses contract', () => {
    assert(
      property(array(frameArb, { minLength: 1, maxLength: 12 }), (frames) => {
        const document = makePosesDocument(frames);
        const restored = JSON.parse(JSON.stringify(document)) as unknown;

        expect(isPosesDocument(restored)).toBe(true);
        expect(isPosesDocument({ ...(restored as object), schema_version: '0.9.0' })).toBe(false);
        expect(document.schema_version).toBe(POSES_SCHEMA_VERSION);
        expect(document.coordinate_system.up_axis).toBe('Y');
        expect(document.coordinate_system.units).toBe('meters');
      }),
    );
  });

  it('scores a long track in under a second', () => {
    const frames = Array.from({ length: 4000 }, (_, index) => {
      const radians = index / 20;
      return makePoseFrame(index * 0.05, Math.sin(radians), Math.cos(radians), index * 3);
    });

    const started = performance.now();
    const metrics = analyzeCaptureZone(frames);
    const elapsedMs = performance.now() - started;

    expect(metrics.pathLengthM).toBeGreaterThan(0);
    expect(elapsedMs).toBeLessThan(1000);
  });
});
