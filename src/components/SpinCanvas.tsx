import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { CameraPreset, SpinResult, SpinSpeed, Student, WheelFinish } from '../types';
import { SpinSceneManager } from '../three/SpinSceneManager';

export interface SpinCanvasHandle {
  spin: () => boolean;
  setCameraPreset: (preset: CameraPreset) => void;
  celebrateBurst: () => void;
  reshufflePulse: () => void;
}

interface SpinCanvasProps {
  activeStudents: Student[];
  finish: WheelFinish;
  spinSpeed: SpinSpeed;
  customSpinSeconds: number;
  autoZoom: boolean;
  onSpinStart: () => void;
  onSpinComplete: (result: SpinResult) => void;
  onLiveStudentChange: (student: Student | null) => void;
  onSpinTimeRemaining?: (secondsLeft: number | null) => void;
}

export const SpinCanvas = forwardRef<SpinCanvasHandle, SpinCanvasProps>(function SpinCanvas(
  {
    activeStudents,
    finish,
    spinSpeed,
    customSpinSeconds,
    autoZoom,
    onSpinStart,
    onSpinComplete,
    onLiveStudentChange,
    onSpinTimeRemaining,
  },
  ref
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<SpinSceneManager | null>(null);
  const [webglError, setWebglError] = useState<string>('');

  const callbacksRef = useRef({
    onSpinStart,
    onSpinComplete,
    onLiveStudentChange,
    onSpinTimeRemaining,
  });
  callbacksRef.current = {
    onSpinStart,
    onSpinComplete,
    onLiveStudentChange,
    onSpinTimeRemaining,
  };

  const initialStudentsRef = useRef(activeStudents);
  const initialFinishRef = useRef(finish);
  const initialSpeedRef = useRef(spinSpeed);
  const initialCustomSecRef = useRef(customSpinSeconds);
  const initialAutoZoomRef = useRef(autoZoom);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let manager: SpinSceneManager | null = null;
    try {
      manager = new SpinSceneManager(
        container,
        initialStudentsRef.current,
        initialFinishRef.current,
        initialSpeedRef.current,
        initialCustomSecRef.current,
        initialAutoZoomRef.current,
        {
          onSpinStart: () => callbacksRef.current.onSpinStart(),
          onSpinComplete: (res) => callbacksRef.current.onSpinComplete(res),
          onLiveStudentChange: (st) => callbacksRef.current.onLiveStudentChange(st),
          onSpinTimeRemaining: (sec) => callbacksRef.current.onSpinTimeRemaining?.(sec),
          onWebglError: (msg) => setWebglError(msg),
        }
      );
      managerRef.current = manager;
    } catch {
      setWebglError('WebGL is unavailable in this browser environment.');
    }

    return () => {
      if (manager) {
        manager.dispose();
        managerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    managerRef.current?.updateStudents(activeStudents);
  }, [activeStudents]);

  useEffect(() => {
    managerRef.current?.setFinish(finish);
  }, [finish]);

  useEffect(() => {
    managerRef.current?.setSpinSpeed(spinSpeed);
  }, [spinSpeed]);

  useEffect(() => {
    managerRef.current?.setCustomSpinSeconds(customSpinSeconds);
  }, [customSpinSeconds]);

  useEffect(() => {
    managerRef.current?.setAutoZoom(autoZoom);
  }, [autoZoom]);

  useImperativeHandle(
    ref,
    () => ({
      spin: () => managerRef.current?.spin() ?? false,
      setCameraPreset: (preset: CameraPreset) => {
        managerRef.current?.setCameraPreset(preset);
      },
      celebrateBurst: () => {
        managerRef.current?.celebrateBurst();
      },
      reshufflePulse: () => {
        managerRef.current?.reshufflePulse();
      },
    }),
    []
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#16080c] touch-none">
      <div
        ref={mountRef}
        className="w-full h-full touch-none"
        aria-label="Interactive 3D Student Spinning Wheel"
      />

      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#16080c] p-6">
          <div className="max-w-md border border-white/10 bg-[#151923] rounded-xl p-6 text-center">
            <p
              className="text-lg font-semibold text-[#f3f4f6]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              3D Viewport Unavailable
            </p>
            <p className="mt-2 text-sm text-[#9ca3af] leading-relaxed">{webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
});
