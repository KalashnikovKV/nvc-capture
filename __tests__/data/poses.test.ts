import { makePoseFrame, makePosesDocument } from '../fixtures/poses';
import { findMaxPoseGap, hasUniqueTimestamps, isPosesDocument, sortPoseFrames } from '@/data/poses';

describe('poses', () => {
  it('rejects frames with a negative time or a broken transform', () => {
    const frame = makePoseFrame(0, 0, 0);
    const negative = makePosesDocument([{ timestamp_sec: -1, transform: frame.transform }]);
    const broken = makePosesDocument([
      {
        timestamp_sec: 0,
        transform: [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ] as never,
      },
    ]);
    expect(isPosesDocument(makePosesDocument([frame]))).toBe(true);
    expect(isPosesDocument(negative)).toBe(false);
    expect(isPosesDocument(broken)).toBe(false);
  });

  it('validates poses document schema', () => {
    const document = makePosesDocument([makePoseFrame(0, 0, 0), makePoseFrame(1, 0.1, 0)]);
    expect(isPosesDocument(document)).toBe(true);
    expect(isPosesDocument({ ...document, schema_version: '2.0.0' })).toBe(false);
  });

  it('sorts frames and finds max gap', () => {
    const frames = [makePoseFrame(2, 0, 0), makePoseFrame(0, 0, 0), makePoseFrame(1, 0.1, 0)];
    const sorted = sortPoseFrames(frames);
    expect(sorted.map((frame) => frame.timestamp_sec)).toEqual([0, 1, 2]);
    expect(findMaxPoseGap(sorted)).toBe(1);
  });

  it('detects duplicate timestamps', () => {
    const frames = [makePoseFrame(0, 0, 0), makePoseFrame(0, 0.1, 0)];
    expect(hasUniqueTimestamps(frames)).toBe(false);
    expect(hasUniqueTimestamps([makePoseFrame(0, 0, 0), makePoseFrame(1, 0.1, 0)])).toBe(true);
  });
});
