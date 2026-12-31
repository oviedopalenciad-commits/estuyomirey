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
- Timeline con interpolación Hermite, simulación de resortes a pasos fijos, marcadores de clave arrastrables y transiciones configurables por fotograma.
- Biblioteca local de movimientos reutilizables; guardar una secuencia e insertarla en otra posición desplaza las claves posteriores.
- Se conservan los recursos visuales, los controles de expresión/gestos, la voz, el audio y la grabación audiovisual que ya tenía el editor base.

**Verificación automatizada:** commit `5ceac5b`, compilación aprobada y 14/14 pruebas E2E aprobadas en Chromium. Esto verifica los flujos automatizados descritos; no sustituye una revisión visual manual del movimiento y de las ilustraciones.

## Trabajo pendiente antes de considerar completa la integración

- Revisar visualmente el arrastre y la simulación con el personaje en movimiento, manteniendo intactos sus assets, proporciones y trazos.
- Migrar las capacidades de Mirey que aún no están integradas: manipulación directa de torso/cabeza/piernas, capas y controles adicionales del rig.
- Ampliar la composición de movimientos y la edición de timeline más allá de la inserción secuencial implementada.
- Resolver la persistencia de medios importados: las URLs `blob:` de audio/recursos no sobreviven a una recarga; se requiere almacenamiento persistente apropiado.
- Completar la revisión del flujo de proyecto y de los recursos antes de retirar el editor antiguo.

## Publicación: discrepancia verificada

En el repositorio, `index.html` de `main` redirige a `/nada-personal/index.html`. Sin embargo, una consulta nueva al Worker de producción `estuyomirey` sigue devolviendo en la raíz el título y el contenido de la aplicación antigua «Estudio Mirey — Animación 2D». Cloudflare muestra la versión 68 con el 100 % del tráfico asignado.

La rama del PR #7 no se ha fusionado ni desplegado. Por tanto, no debe afirmarse que estas capacidades estén publicadas ni que la raíz de producción ya sirva el editor unificado. La discrepancia entre el archivo raíz del repositorio y la respuesta del Worker sigue pendiente de resolver.

## Límites y repositorio de referencia

- La voz depende de las voces y capacidades SpeechSynthesis disponibles en el navegador.
- La grabación depende de MediaRecorder y los formatos soportados por el navegador.
- No se ha modificado el repositorio de referencia Claude.
- No se afirma que los recursos del prototipo de referencia tengan una licencia pública de redistribución.
