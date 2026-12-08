// Carga Three.js r187 (copia local en vendor/three, sin depender de un CDN) y lo expone como
// window.THREE para los módulos clásicos de la app. Luego carga esos módulos EN ORDEN.
// vendor/three/three.min.js es un único archivo minificado con Three.js y SOLO los complementos
// que usa la app (OrbitControls, RoomEnvironment, EffectComposer, RenderPass, GTAOPass,
// SMAAPass, OutputPass, Sky, RoundedBoxGeometry). Ver README → "Actualizar dependencias".
import * as T from '../vendor/three/three.min.js';

window.THREE = Object.assign({}, T);

const APP_SCRIPTS = [
  '00-config', '01-core', '02-datos-auth', '03-instructor', '04-modales-empresa', '05-aprendiz',
  '06-motor3d-base', '06b-modelos3d', '07-fisica3d', '08-motor3d-sim', '09-editor3d', '10-guia-aprendiz', '11-guias-contenido', '11-guias', '12-secuencia', '13-equipos', '14-flota', '15-cargue', '16-ruta', '17-documentos', '18-operacion', '19-practica', '20-procesos', '21-despacho', '22-recibo', '23-alistamiento', '24-operacion-cedi', '25-cierre', '26-computador', '27-interventoria', '28-cuarto-frio', '29-senalizacion'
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
