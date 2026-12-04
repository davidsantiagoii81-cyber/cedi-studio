// Carga Three.js r170 (copia local en vendor/three, sin depender de CDN) y lo expone como
// window.THREE para los módulos clásicos de la app. Luego carga esos módulos EN ORDEN.
import * as T from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from '../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from '../vendor/three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from '../vendor/three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from '../vendor/three/addons/postprocessing/OutputPass.js';
import { Sky } from '../vendor/three/addons/objects/Sky.js';
import { RoundedBoxGeometry } from '../vendor/three/addons/geometries/RoundedBoxGeometry.js';

window.THREE = Object.assign({}, T, {
  OrbitControls, RoomEnvironment, EffectComposer, RenderPass, GTAOPass,
  UnrealBloomPass, SMAAPass, OutputPass, Sky, RoundedBoxGeometry
});

const APP_SCRIPTS = [
  '00-config', '01-core', '02-datos-auth', '03-instructor', '04-modales-empresa', '05-aprendiz',
  '06-motor3d-base', '06b-modelos3d', '07-fisica3d', '08-motor3d-sim', '09-editor3d', '10-guia-aprendiz'
];

for (const name of APP_SCRIPTS) {
  await new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `js/${name}.js`;
    s.async = false;
    s.onload = resolve;
    s.onerror = () => reject(new Error('No se pudo cargar js/' + name + '.js'));
    document.body.appendChild(s);
  });
}
