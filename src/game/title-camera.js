// The title screen's camera: a slow circle around the sub at the spawn, looking at it.
// A pure function of time in seconds, so it never drifts, and passing 0 holds it still
// (the game does that under prefers-reduced-motion).
export function titleCameraPose(time, center, titleCamera) {
  const angle = titleCamera.startAngle + time * titleCamera.angularSpeed;
  return {
    position: {
      x: center.x + Math.cos(angle) * titleCamera.radius,
      y: center.y + titleCamera.height,
      z: center.z + Math.sin(angle) * titleCamera.radius,
    },
    target: { x: center.x, y: center.y + titleCamera.targetLift, z: center.z },
  };
}
