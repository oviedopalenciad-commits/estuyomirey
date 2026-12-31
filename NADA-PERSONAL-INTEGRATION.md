# Estado de integración de Nada Personal

## Objetivo y base elegida

El editor visual elegido como base es el animador de Nada Personal que vive en `public/nada-personal/`. Su personaje, ilustraciones y lenguaje visual se conservan. El repositorio de referencia `oviedopalenciad-commits/nada-personal-claude` permanece intacto.

El código antiguo de Estudio Mirey sigue en `src/main.ts`. La integración se realiza trasladando capacidades al editor elegido; no se considera integración colocar dos aplicaciones una junto a otra.

## Capacidades ya incorporadas en la rama de integración

La rama `feature/claude-editor-scenes-workspace`, PR #7, incorpora:

- Espacio de trabajo con escenas independientes: crear, duplicar, eliminar y cambiar de escena.
- Guardado local automático, importación/exportación del espacio de trabajo y compatibilidad con proyectos individuales anteriores.
- Historial de deshacer/rehacer por escena, incluidos Ctrl/Cmd+Z y Ctrl/Cmd+Y.
- Arrastre de muñecas con cinemática inversa de dos segmentos para ajustar hombro y codo.
- Manipulación directa de cabeza, torso, caderas, rodillas y pies mediante arrastre con límites articulares e IK; no cambia ni redibuja los assets del personaje.
- Capas de personaje, fondo personalizado y superposición frontal; importación PNG/JPEG/WebP, ajuste cubrir/contener y opacidad de la capa frontal.
- Almacenamiento de medios y ajustes por escena en IndexedDB; duplicar una escena copia sus medios y ajustes, y eliminarla limpia sus entradas.
- El JSON de espacio de trabajo incorpora exportación/restauración de fondos, superposiciones, audio y piezas de personaje importadas, junto con sus ajustes por escena; los medios se validan antes de importarlos.
- Audio, piezas de personaje (PNG/WebP/JPEG o ZIP) y capas se restauran al cambiar de escena; la biblioteca de movimientos sigue siendo local al navegador.
- Composición de movimientos por canales (rostro, tren superior, tren inferior o cuerpo completo), combinando claves y respetando las transiciones originales cuando coinciden.
- Timeline con interpolación Hermite, simulación de resortes a pasos fijos, marcadores de clave arrastrables y transiciones configurables por fotograma; acciones de parpadeo y seguimiento con sobrepaso/asentamiento.
- Biblioteca local de movimientos reutilizables; guardar una secuencia e insertarla en otra posición desplaza las claves posteriores, o superponerla en un canal seleccionado.
- Se conservan los recursos visuales, los controles de expresión/gestos, la voz, el audio y la grabación audiovisual que ya tenía el editor base.

**Verificación automatizada del HEAD `3431be0`:** compilación aprobada y 22/22 pruebas E2E Chromium aprobadas. La suite cubre escenas, import/export de medios, audio WAV decodificado, piezas personalizadas, duplicación/restauración, undo/redo, IK de brazos/cabeza/torso/piernas, composición por canales, parpadeo, seguimiento, timeline/easing y un smoke test de renderizado del canvas. Esto no sustituye la revisión visual manual.

## Trabajo pendiente antes de considerar completa la integración

- Revisar visualmente la IK de brazos, piernas, cabeza y torso en distintas poses, manteniendo intactos los assets, proporciones, paleta y trazos.
- Revisar la composición por canales y las acciones de parpadeo/seguimiento en secuencias largas.
- Comprobar visualmente la restauración de fondos, superposiciones, audio y piezas personalizadas al alternar varias escenas.
- Completar la revisión del flujo de proyecto y de los recursos antes de retirar el editor antiguo.

## Publicación: discrepancia verificada

En el repositorio, `index.html` de `main` redirige a `/nada-personal/index.html`. Sin embargo, una consulta nueva al Worker de producción `estuyomirey` sigue devolviendo en la raíz el título y el contenido de la aplicación antigua «Estudio Mirey — Animación 2D». Cloudflare muestra la versión 69 con el 100 % del tráfico asignado. `package.json` solo define `dev`, `build`, `preview` y `test:e2e`; el repositorio no contiene `wrangler.toml`, `wrangler.jsonc` ni un comando de despliegue. Por tanto, no hay un flujo de publicación reproducible desde esta rama y no se puede atribuir el Worker activo al build actual de GitHub.

La rama del PR #7 no se ha fusionado ni desplegado. Por tanto, no debe afirmarse que estas capacidades estén publicadas ni que la raíz de producción ya sirva el editor unificado. La discrepancia entre el archivo raíz del repositorio y la respuesta del Worker sigue pendiente de resolver.

## Límites y repositorio de referencia

- La voz depende de las voces y capacidades SpeechSynthesis disponibles en el navegador.
- La grabación depende de MediaRecorder y los formatos soportados por el navegador.
- No se ha modificado el repositorio de referencia Claude.
- No se afirma que los recursos del prototipo de referencia tengan una licencia pública de redistribución.
