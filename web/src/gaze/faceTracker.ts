// faceTracker.ts

// Goal: Run the webcam + MediaPipe and hand each frame's landmarks to whoever is listening.
// No UI here: the caller supplies the <video> element and decides what to do with each frame.

import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision' //FilesetResolver loads WebAssembly runtime, MediaPipe's compiled C++ code, FaceLandmarker is the model that finds the 478 face points
import type { Landmark, Blend } from './features'

// pose: MediaPipe's facial transformation matrix (4x4, column-major, 16 numbers): the head's rotation and
// position relative to the camera. null if MediaPipe didn't return one.
export type Frame = { lm: Landmark[]; bs: Blend; pose: number[] | null }

// Loads the model, starts the camera, then calls onFrame for every new video frame
// (with null when no face is found). Resolves to a stop() function that shuts everything down.
// Abort the signal to cancel while it's still starting up (e.g. the component unmounted).
export async function startFaceTracker(
    video: HTMLVideoElement,
    onFrame: (f: Frame | null) => void,
    signal?: AbortSignal,
) {
    const files = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.1.1/wasm') // match package.json
    const landmarker = await FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task' },
        runningMode: 'VIDEO', numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true, // head pose, for head-movement compensation (features.ts)
    })
    const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    })    
    if (signal?.aborted) { stream.getTracks().forEach(t => t.stop()); landmarker.close(); return () => {} }

    video.srcObject = stream
    await video.play().catch(() => {}) // play() rejects if srcObject is swapped mid-start; harmless

    let raf = 0, lastTime = -1
    const loop = () => {
        // requestAnimationFrame can run faster than the camera; only process new video frames
        if (video.currentTime !== lastTime) {
            lastTime = video.currentTime
            const res = landmarker.detectForVideo(video, performance.now())
            const lm = res.faceLandmarks[0]
            onFrame(lm ? {
                lm,
                bs: res.faceBlendshapes[0]?.categories ?? [],
                pose: res.facialTransformationMatrixes?.[0]?.data ?? null,
            } : null)
        }
        raf = requestAnimationFrame(loop)
    }
    loop()

    return () => {
        cancelAnimationFrame(raf)
        stream.getTracks().forEach(t => t.stop())
        landmarker.close()
    }
}
