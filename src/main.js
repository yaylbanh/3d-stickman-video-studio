import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createVillageScene } from './scene/createVillageScene.js';
import './styles.css';

const renderMode = new URLSearchParams(window.location.search).has('render');
if (renderMode) document.body.classList.add('render-mode');

const stage = document.querySelector('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.domElement.setAttribute('aria-label', 'Interactive 3D stickman animation preview');
stage.appendChild(renderer.domElement);

const { scene, camera, updateScene, resetCamera } = createVillageScene(THREE);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.2, -0.6);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 10;
controls.maxDistance = 48;
controls.maxPolarAngle = Math.PI * 0.48;

const duration = 15;
let currentTime = 0;
let playing = false;
let lastTick = performance.now();
const scrubber = document.querySelector('#scrubber');
const timecode = document.querySelector('#timecode');
const playButton = document.querySelector('#play-toggle');

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  const hundredths = Math.floor((seconds - whole) * 100);
  return `00:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function renderAt(seconds) {
  currentTime = THREE.MathUtils.clamp(seconds, 0, duration);
  updateScene(currentTime);
  renderer.render(scene, camera);
  scrubber.value = String(currentTime);
  timecode.textContent = `${formatTime(currentTime)} / 00:15.00`;
  return currentTime;
}

window.renderAt = renderAt;
window.stickmanStudio = { scene, camera, renderer, renderAt };

function tick(now) {
  const delta = Math.min((now - lastTick) / 1000, 0.05);
  lastTick = now;
  if (playing) {
    currentTime += delta;
    if (currentTime >= duration) currentTime = 0;
    renderAt(currentTime);
  } else {
    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

playButton.addEventListener('click', () => {
  playing = !playing;
  playButton.textContent = playing ? 'Ⅱ' : '▶';
  lastTick = performance.now();
});
document.querySelector('#restart').addEventListener('click', () => {
  playing = false;
  playButton.textContent = '▶';
  renderAt(0);
});
scrubber.addEventListener('input', () => {
  playing = false;
  playButton.textContent = '▶';
  renderAt(Number(scrubber.value));
});
document.querySelector('#reset-camera').addEventListener('click', () => {
  resetCamera(camera, controls);
});
window.addEventListener('resize', () => {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});
renderAt(0);
